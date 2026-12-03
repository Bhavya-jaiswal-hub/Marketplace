import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import * as crypto from 'crypto';
import {
  OrderItemStatus,
  OrderStatus,
  PaymentStatus,
  PaymentTransactionStatus,
  PaymentTransactionType,
} from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notification/notification.service';
import { ConfirmPaymentDto, ReconcilePaymentDto } from './dto';

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly razorpayKeySecret =
    process.env.RAZORPAY_KEY_SECRET || 'rzp_test_secret_12345';
  private readonly razorpayWebhookSecret =
    process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_webhook_secret_12345';

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly audit: AuditService,
    @Optional() private readonly notificationService?: NotificationService,
  ) {}

  private async dispatchOrderPlacedNotification(
    order: { id: string; orderNumber: string; customerId: string; orderItems: Array<{ sellerId: string }> },
    customerUserId?: string,
  ): Promise<void> {
    if (!this.notificationService) return;
    try {
      let targetCustomerUserId = customerUserId;
      if (!targetCustomerUserId) {
        const cust = await (this.prisma as any).customerProfile?.findUnique?.({
          where: { id: order.customerId },
        });
        targetCustomerUserId = cust?.userId;
      }
      if (!targetCustomerUserId) return;

      const sellerIds = Array.from(new Set(order.orderItems.map((i) => i.sellerId)));
      const sellers =
        sellerIds.length > 0
          ? await (this.prisma as any).sellerProfile?.findMany?.({
              where: { id: { in: sellerIds } },
            })
          : [];
      const sellerUserIds = (sellers || [])
        .map((s: any) => s.userId)
        .filter(Boolean);

      await this.notificationService.notifyOrderPlaced(
        targetCustomerUserId,
        order.id,
        order.orderNumber,
        sellerUserIds,
      );
    } catch (err) {
      this.logger.warn(
        `Failed to send order placed notification: ${(err as Error).message}`,
      );
    }
  }

  private timingSafeEqualStr(a: string, b: string): boolean {
    if (!a || !b) return false;
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  async verifyClientPayment(userId: string, dto: ConfirmPaymentDto) {
    // 1. Verify Razorpay cryptographic signature
    const expectedSignature = crypto
      .createHmac('sha256', this.razorpayKeySecret)
      .update(`${dto.razorpayOrderId}|${dto.razorpayPaymentId}`)
      .digest('hex');

    if (!this.timingSafeEqualStr(expectedSignature, dto.razorpaySignature)) {
      this.logger.warn(
        `Invalid Razorpay signature for payment reference: ${dto.paymentReference}`,
      );
      throw new BadRequestException('Invalid Razorpay payment signature');
    }

    // 2. Fetch payment attempt and associated order
    const paymentPending = await this.prisma.paymentPending.findUnique({
      where: { paymentReference: dto.paymentReference },
      include: {
        order: {
          include: {
            orderItems: true,
          },
        },
      },
    });

    if (!paymentPending) {
      throw new NotFoundException('Payment record not found');
    }

    // Idempotency: if already confirmed, return success immediately
    if (paymentPending.status === PaymentStatus.PAID) {
      return {
        success: true,
        data: {
          paymentReference: paymentPending.paymentReference,
          orderId: paymentPending.orderId,
          orderNumber: paymentPending.order.orderNumber,
          status: 'PAID',
          amount: Number(paymentPending.amount),
          currency: paymentPending.currency,
        },
        message: 'Payment has already been confirmed',
      };
    }

    // Check expiration
    if (new Date() > paymentPending.expiresAt) {
      // Mark as failed/expired and release reserved inventory
      await this.prisma.paymentPending.update({
        where: { id: paymentPending.id },
        data: { status: PaymentStatus.FAILED },
      });

      // Release reserved inventory in batch
      await this.inventoryService.releaseReservation({
        reservationId: paymentPending.order.orderNumber,
        items: paymentPending.order.orderItems.map((item) => ({
          variantId: item.variantId,
          productId: item.productId,
          quantity: item.quantity,
        })),
      });

      throw new BadRequestException(
        'Payment attempt has expired. Inventory reservation released.',
      );
    }

    // 3. Authoritative confirmation workflow
    // Confirm stock reservations in batch using variantId
    await this.inventoryService.confirmReservation({
      reservationId: paymentPending.order.orderNumber,
      items: paymentPending.order.orderItems.map((item) => ({
        variantId: item.variantId,
        productId: item.productId,
        quantity: item.quantity,
      })),
    });

    // Update PaymentPending to PAID
    await this.prisma.paymentPending.update({
      where: { id: paymentPending.id },
      data: { status: PaymentStatus.PAID },
    });

    // Record immutable PaymentTransaction
    const paymentTransaction = await this.prisma.paymentTransaction.create({
      data: {
        orderId: paymentPending.orderId,
        customerId: paymentPending.customerId,
        paymentReference: paymentPending.paymentReference,
        providerTransactionId: dto.razorpayPaymentId,
        amount: paymentPending.amount,
        currency: paymentPending.currency,
        paymentMethod: 'RAZORPAY',
        status: PaymentTransactionStatus.SUCCEEDED,
        transactionType: PaymentTransactionType.PAYMENT,
      },
    });

    // Update Order to PLACED and PAID
    await this.prisma.order.update({
      where: { id: paymentPending.orderId },
      data: {
        orderStatus: OrderStatus.PLACED,
        paymentStatus: PaymentStatus.PAID,
      },
    });

    // Update all OrderItems to PLACED
    for (const item of paymentPending.order.orderItems) {
      await this.prisma.orderItem.update({
        where: { id: item.id },
        data: { status: OrderItemStatus.PLACED },
      });

      await this.prisma.orderItemHistory.create({
        data: {
          orderItemId: item.id,
          previousStatus: item.status,
          newStatus: OrderItemStatus.PLACED,
          eventType: 'Status Changed',
          reason: `Payment confirmed via Razorpay (Payment ID: ${dto.razorpayPaymentId})`,
          changedBy: userId,
        },
      });
    }

    await this.audit.logAction({
      userId,
      action: 'PAYMENT_CONFIRMED',
      resourceType: 'PaymentTransaction',
      resourceId: paymentTransaction.id,
      newValue: {
        paymentReference: paymentPending.paymentReference,
        providerTransactionId: dto.razorpayPaymentId,
        amount: Number(paymentPending.amount),
      },
    });

    await this.dispatchOrderPlacedNotification(paymentPending.order, userId);

    return {
      success: true,
      data: {
        paymentReference: paymentPending.paymentReference,
        orderId: paymentPending.orderId,
        orderNumber: paymentPending.order.orderNumber,
        status: 'PAID',
        amount: Number(paymentPending.amount),
        currency: paymentPending.currency,
      },
      message: 'Payment confirmed and order placed successfully',
    };
  }

  async handleRazorpayWebhook(
    payload: any,
    signature: string,
    rawBody?: string | Buffer,
  ) {
    const rawPayloadString = rawBody
      ? typeof rawBody === 'string'
        ? rawBody
        : rawBody.toString('utf8')
      : typeof payload === 'string'
        ? payload
        : JSON.stringify(payload);

    const expectedSignature = crypto
      .createHmac('sha256', this.razorpayWebhookSecret)
      .update(rawPayloadString)
      .digest('hex');

    if (!this.timingSafeEqualStr(expectedSignature, signature)) {
      this.logger.warn('Rejected Razorpay webhook with invalid signature');
      throw new BadRequestException('Invalid webhook signature');
    }

    const event = typeof payload === 'string' ? JSON.parse(payload) : payload;
    const eventType = event.event;

    this.logger.log(`Received verified Razorpay webhook event: ${eventType}`);

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = event.payload?.payment?.entity;
      const razorpayPaymentId = paymentEntity?.id;
      const razorpayOrderId = paymentEntity?.order_id;
      const paymentReference =
        paymentEntity?.notes?.paymentReference ||
        paymentEntity?.description;

      if (razorpayPaymentId) {
        // Idempotency: check if transaction already recorded
        const existingTx = await this.prisma.paymentTransaction.findUnique({
          where: { providerTransactionId: razorpayPaymentId },
        });

        if (existingTx) {
          return { received: true, message: 'Already processed' };
        }

        if (paymentReference) {
          const paymentPending = await this.prisma.paymentPending.findUnique({
            where: { paymentReference },
            include: { order: { include: { orderItems: true } } },
          });

          if (paymentPending && paymentPending.status !== PaymentStatus.PAID) {
            // Confirm stock reservations in batch using variantId
            await this.inventoryService.confirmReservation({
              reservationId: paymentPending.order.orderNumber,
              items: paymentPending.order.orderItems.map((item) => ({
                variantId: item.variantId,
                quantity: item.quantity,
              })),
            });

            await this.prisma.paymentPending.update({
              where: { id: paymentPending.id },
              data: { status: PaymentStatus.PAID },
            });

            await this.prisma.paymentTransaction.create({
              data: {
                orderId: paymentPending.orderId,
                customerId: paymentPending.customerId,
                paymentReference,
                providerTransactionId: razorpayPaymentId,
                amount: paymentPending.amount,
                currency: paymentPending.currency,
                paymentMethod: 'RAZORPAY',
                status: PaymentTransactionStatus.SUCCEEDED,
                transactionType: PaymentTransactionType.PAYMENT,
                rawWebhookPayload: event,
              },
            });

            await this.prisma.order.update({
              where: { id: paymentPending.orderId },
              data: {
                orderStatus: OrderStatus.PLACED,
                paymentStatus: PaymentStatus.PAID,
              },
            });

            for (const item of paymentPending.order.orderItems) {
              await this.prisma.orderItem.update({
                where: { id: item.id },
                data: { status: OrderItemStatus.PLACED },
              });
            }

            await this.dispatchOrderPlacedNotification(paymentPending.order);
          }
        }
      }
    } else if (eventType === 'payment.failed') {
      const paymentEntity = event.payload?.payment?.entity;
      const paymentReference =
        paymentEntity?.notes?.paymentReference ||
        paymentEntity?.description;

      if (paymentReference) {
        const paymentPending = await this.prisma.paymentPending.findUnique({
          where: { paymentReference },
          include: { order: { include: { orderItems: true } } },
        });

        if (paymentPending && paymentPending.status === PaymentStatus.PENDING) {
          await this.prisma.paymentPending.update({
            where: { id: paymentPending.id },
            data: { status: PaymentStatus.FAILED },
          });

          // Release reservations in batch using variantId
          await this.inventoryService.releaseReservation({
            reservationId: paymentPending.order.orderNumber,
            items: paymentPending.order.orderItems.map((item) => ({
              variantId: item.variantId,
              quantity: item.quantity,
            })),
          });
        }
      }
    }

    return { received: true };
  }

  async releaseExpiredReservations(now: Date = new Date()): Promise<{
    releasedCount: number;
    releasedOrderIds: string[];
  }> {
    const expired = await (this.prisma as any).paymentPending?.findMany?.({
      where: {
        status: PaymentStatus.PENDING,
        expiresAt: { lt: now },
      },
      include: {
        order: {
          include: { orderItems: true },
        },
      },
    });

    if (!expired || expired.length === 0) {
      return { releasedCount: 0, releasedOrderIds: [] };
    }

    const releasedOrderIds: string[] = [];
    for (const pending of expired) {
      await this.prisma.paymentPending.update({
        where: { id: pending.id },
        data: { status: PaymentStatus.FAILED },
      });

      if (pending.order) {
        await this.inventoryService.releaseReservation({
          reservationId: pending.order.orderNumber,
          items: (pending.order.orderItems || []).map((item: any) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        });

        await this.prisma.order.update({
          where: { id: pending.order.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            orderStatus: OrderStatus.CANCELLED,
          },
        });
        releasedOrderIds.push(pending.order.id);
      }
    }

    this.logger.log(
      `Released ${releasedOrderIds.length} expired checkout reservation(s)`,
    );
    return {
      releasedCount: releasedOrderIds.length,
      releasedOrderIds,
    };
  }

  async getPaymentStatus(userId: string, paymentReference: string) {
    const customer = await this.prisma.customerProfile.findUnique({
      where: { userId },
    });

    const payment = await this.prisma.paymentPending.findUnique({
      where: { paymentReference },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            orderStatus: true,
            paymentStatus: true,
            totalAmount: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment attempt not found');
    }

    if (!customer || payment.customerId !== customer.id) {
      throw new ForbiddenException(
        'You are not authorized to view this payment status',
      );
    }

    return {
      success: true,
      data: payment,
    };
  }

  async reconcilePayment(paymentReference: string, dto: ReconcilePaymentDto) {
    const payment = await this.prisma.paymentPending.findUnique({
      where: { paymentReference },
      include: { order: true },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    await this.audit.logAction({
      action: 'PAYMENT_RECONCILED',
      resourceType: 'PaymentPending',
      resourceId: payment.id,
      newValue: {
        notes: dto.notes,
        paymentReference,
      },
    });

    return {
      success: true,
      message: 'Payment reconciliation record created',
      data: payment,
    };
  }
}
