import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  AdjustmentStatus,
  AdjustmentType,
  CommissionStatus,
  DisputeResolutionOutcome,
  DisputeStatus,
  LedgerDirection,
  OrderItemStatus,
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  RefundStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { CustomerService } from '../customer/customer.service';
import { InventoryService } from '../inventory/inventory.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notification/notification.service';
import { RazorpayClient } from '../payment/razorpay.client';
import {
  ArbitrateDisputeDto,
  CancelOrderDto,
  DisputeQueryDto,
  InitiateCheckoutDto,
  OrderQueryDto,
  ReportNotReceivedDto,
  SubmitDisputeProofDto,
  UpdateFulfillmentStatusDto,
  UpdateShippingSettingsDto,
} from './dto';

export function calculateSlaDueAt(startDate: Date = new Date()): Date {
  const result = new Date(startDate.getTime());
  let daysAdded = 0;
  while (daysAdded < 3) {
    result.setDate(result.getDate() + 1);
    const dayOfWeek = result.getDay(); // 0 is Sunday, 6 is Saturday
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      daysAdded++;
    }
  }
  return result;
}


@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly customerService: CustomerService,
    private readonly inventoryService: InventoryService,
    private readonly audit: AuditService,
    @Optional() private readonly notificationService?: NotificationService,
  ) {}

  private async resolveCustomerUserId(customerId: string): Promise<string | null> {
    try {
      const cust = await (this.prisma as any).customerProfile?.findUnique?.({
        where: { id: customerId },
      });
      return cust?.userId ?? null;
    } catch {
      return null;
    }
  }

  private async resolveSellerUserId(sellerId: string): Promise<string | null> {
    try {
      const seller = await (this.prisma as any).sellerProfile?.findUnique?.({
        where: { id: sellerId },
      });
      return seller?.userId ?? null;
    } catch {
      return null;
    }
  }

  private async resolveAdminUserId(): Promise<string | null> {
    try {
      const admin = await (this.prisma as any).user?.findFirst?.({
        where: { accountType: 'SUPER_ADMIN' },
      });
      return admin?.id ?? null;
    } catch {
      return null;
    }
  }

  async getShippingConfig(): Promise<{
    flatFee: number;
    freeThreshold: number;
    currency: string;
    row?: any;
  }> {
    const fallback = { flatFee: 79, freeThreshold: 999, currency: 'INR' };
    try {
      const settings = await (
        this.prisma as any
      ).platformSettings?.findUnique?.({
        where: { key: 'SHIPPING' },
      });
      if (!settings) return fallback;
      return {
        flatFee: Number(settings.flatShippingFeePerSeller ?? 79),
        freeThreshold: Number(settings.freeShippingThresholdPerSeller ?? 999),
        currency: settings.currency || 'INR',
        row: settings,
      };
    } catch {
      return fallback;
    }
  }

  async getShippingSettings() {
    const cfg = await this.getShippingConfig();
    return {
      success: true,
      data: {
        key: 'SHIPPING',
        flatShippingFeePerSeller: cfg.flatFee,
        freeShippingThresholdPerSeller: cfg.freeThreshold,
        currency: cfg.currency,
        updatedById: cfg.row?.updatedById ?? null,
        updatedAt: cfg.row?.updatedAt ?? null,
      },
    };
  }

  async updateShippingSettings(
    adminUserId: string,
    dto: UpdateShippingSettingsDto,
  ) {
    const current = await this.getShippingConfig();
    const flatShippingFeePerSeller =
      dto.flatShippingFeePerSeller !== undefined
        ? Number(dto.flatShippingFeePerSeller)
        : current.flatFee;
    const freeShippingThresholdPerSeller =
      dto.freeShippingThresholdPerSeller !== undefined
        ? Number(dto.freeShippingThresholdPerSeller)
        : current.freeThreshold;
    const currency = dto.currency ?? current.currency;

    if (flatShippingFeePerSeller < 0 || freeShippingThresholdPerSeller < 0) {
      throw new BadRequestException('Shipping amounts must be non-negative');
    }

    const updated = await (this.prisma as any).platformSettings.upsert({
      where: { key: 'SHIPPING' },
      update: {
        flatShippingFeePerSeller,
        freeShippingThresholdPerSeller,
        currency,
        updatedById: adminUserId,
      },
      create: {
        key: 'SHIPPING',
        flatShippingFeePerSeller,
        freeShippingThresholdPerSeller,
        currency,
        updatedById: adminUserId,
      },
    });

    await this.audit.logAction({
      userId: adminUserId,
      action: 'SHIPPING_SETTINGS_UPDATED',
      resourceType: 'PlatformSettings',
      resourceId: updated.id,
      previousValue: {
        flatShippingFeePerSeller: current.flatFee,
        freeShippingThresholdPerSeller: current.freeThreshold,
        currency: current.currency,
      },
      newValue: {
        flatShippingFeePerSeller: Number(updated.flatShippingFeePerSeller),
        freeShippingThresholdPerSeller: Number(
          updated.freeShippingThresholdPerSeller,
        ),
        currency: updated.currency,
      },
    });

    return {
      success: true,
      data: {
        id: updated.id,
        key: updated.key,
        flatShippingFeePerSeller: Number(updated.flatShippingFeePerSeller),
        freeShippingThresholdPerSeller: Number(
          updated.freeShippingThresholdPerSeller,
        ),
        currency: updated.currency,
        updatedById: updated.updatedById,
        updatedAt: updated.updatedAt,
      },
    };
  }

  async initiateCheckout(userId: string, dto: InitiateCheckoutDto) {
    const profileRes = await this.customerService.getOrCreateProfile(userId);
    const customer = profileRes.data;

    // Validate shipping address
    const shippingAddress = await this.prisma.customerAddress.findFirst({
      where: {
        id: dto.shippingAddressId,
        customerId: customer.id,
        isActive: true,
      },
    });

    if (!shippingAddress) {
      throw new BadRequestException(
        'Valid active shipping address is required for checkout',
      );
    }

    // Retrieve active cart with variants and products
    const cart = await this.prisma.cart.findFirst({
      where: {
        customerId: customer.id,
        status: 'ACTIVE',
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                seller: {
                  include: {
                    user: {
                      include: {
                        role: true,
                      },
                    },
                  },
                },
                category: {
                  include: {
                    commissions: {
                      where: { status: CommissionStatus.ACTIVE },
                      orderBy: { effectiveFrom: 'desc' },
                      take: 1,
                    },
                  },
                },
              },
            },
            variant: {
              include: {
                inventory: true,
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Shopping cart is empty');
    }

    // Check idempotency if key provided
    if (dto.idempotencyKey) {
      const existingPayment = await this.prisma.paymentPending.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: { order: true },
      });
      if (existingPayment) {
        return {
          success: true,
          data: {
            orderId: existingPayment.orderId,
            orderNumber: existingPayment.order.orderNumber,
            paymentReference: existingPayment.paymentReference,
            providerOrderReference: existingPayment.providerOrderReference,
            amount: Number(existingPayment.amount),
            currency: existingPayment.currency,
            expiresAt: existingPayment.expiresAt,
          },
        };
      }
    }

    // Validate each cart item and variant inventory
    for (const item of cart.items) {
      const product = item.product;
      const variant = item.variant;

      if (!variant || !variant.isActive) {
        throw new BadRequestException(
          `Product variant for "${product.name}" is no longer active`,
        );
      }

      if (product.deletedAt || product.status !== ProductStatus.ACTIVE) {
        throw new BadRequestException(
          `Product "${product.name}" is no longer available for purchase`,
        );
      }

      const availableStock = variant.inventory?.availableQuantity ?? variant.stockQuantity ?? 0;
      if (availableStock < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for "${product.name}" (${variant.size} / ${variant.color}). Available: ${availableStock}, Requested: ${item.quantity}`,
        );
      }
    }

    const orderNumber = `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const paymentReference = `PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes expiration

    // Atomically reserve inventory for all items in batch using variantId
    await this.inventoryService.reserveStock({
      reservationId: orderNumber,
      items: cart.items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    });

    // Group items by seller for platform shipping fee calculation (FR-8)
    const sellerItemsMap = new Map<string, any[]>();
    for (const item of cart.items) {
      const sId = item.product.sellerId;
      if (!sellerItemsMap.has(sId)) sellerItemsMap.set(sId, []);
      sellerItemsMap.get(sId)!.push(item);
    }

    const shippingConfig = await this.getShippingConfig();
    const FLAT_FEE_PER_SELLER = shippingConfig.flatFee;
    const FREE_SHIPPING_THRESHOLD = shippingConfig.freeThreshold;

    let totalShippingAmount = 0;
    const sellerShippingMap = new Map<string, number>();

    for (const [sellerId, items] of sellerItemsMap.entries()) {
      const sellerSubtotal = items.reduce((sum, item) => {
        const unitPrice = item.variant?.priceOverride
          ? Number(item.variant.priceOverride)
          : Number(item.product.price);
        return sum + unitPrice * item.quantity;
      }, 0);

      const fee = sellerSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_FEE_PER_SELLER;
      sellerShippingMap.set(sellerId, fee);
      totalShippingAmount += fee;
    }

    // Calculate item and order totals with snapshots
    let orderSubtotal = 0;
    const orderItemsData = cart.items.map((item) => {
      const product = item.product;
      const variant = item.variant;
      const unitPrice = variant?.priceOverride
        ? Number(variant.priceOverride)
        : Number(product.price);
      const subtotal = unitPrice * item.quantity;
      orderSubtotal += subtotal;

      // Item shipping share within its seller shipment
      const sellerItems = sellerItemsMap.get(product.sellerId) || [];
      const sellerFee = sellerShippingMap.get(product.sellerId) || 0;
      const sellerSubtotal = sellerItems.reduce((sum, it) => {
        const up = it.variant?.priceOverride
          ? Number(it.variant.priceOverride)
          : Number(it.product.price);
        return sum + up * it.quantity;
      }, 0);
      const shippingFeeShare =
        sellerSubtotal > 0 ? Number(((subtotal / sellerSubtotal) * sellerFee).toFixed(2)) : 0;

      const sellerRole =
        product.seller?.user?.role?.name || product.seller?.user?.accountType;
      const isAdminSeller =
        sellerRole === 'SUPER_ADMIN' || sellerRole === 'ADMIN';
      const commissionRate = isAdminSeller
        ? 0.0
        : product.category?.commissions?.[0]?.commissionRate !== undefined
          ? Number(product.category.commissions[0].commissionRate)
          : 0.0;
      const commissionAmount = Number(((subtotal * commissionRate) / 100).toFixed(2));
      const sellerEarnings = Number((subtotal - commissionAmount + shippingFeeShare).toFixed(2));

      return {
        productId: product.id,
        variantId: variant.id,
        sellerId: product.sellerId,
        productName: product.name,
        sku: variant.sku,
        productNameSnapshot: product.name,
        skuSnapshot: variant.sku,
        sizeSnapshot: variant.size,
        colorSnapshot: variant.color,
        unitPrice,
        quantity: item.quantity,
        subtotal,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: subtotal,
        commissionRate,
        commissionAmount,
        shippingFeeShare,
        sellerEarnings,
        status: OrderItemStatus.PLACED,
      };
    });

    const shippingAddressSnapshot = {
      fullName: shippingAddress.fullName,
      phoneNumber: shippingAddress.phoneNumber,
      addressLine1: shippingAddress.addressLine1,
      addressLine2: shippingAddress.addressLine2,
      city: shippingAddress.city,
      state: shippingAddress.state,
      postalCode: shippingAddress.postalCode,
      country: shippingAddress.country,
      addressType: shippingAddress.addressType,
    };

    const totalAmount = Number((orderSubtotal + totalShippingAmount).toFixed(2));

    let providerOrderReference: string;
    try {
      const rzpOrder = await RazorpayClient.createOrder({
        amountInRupees: totalAmount,
        currency: 'INR',
        receipt: orderNumber,
        notes: { paymentReference, orderNumber },
      });
      providerOrderReference = rzpOrder.id;
    } catch (err) {
      await this.inventoryService
        .releaseReservation({
          reservationId: orderNumber,
          items: cart.items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        })
        .catch(() => undefined);
      throw new BadRequestException(
        `Unable to initiate payment gateway order: ${(err as Error).message}`,
      );
    }

    // Create Order and items
    const order = await this.prisma.order.create({
      data: {
        customerId: customer.id,
        orderNumber,
        shippingAddressId: shippingAddress.id,
        shippingAddressSnapshot,
        orderStatus: OrderStatus.PLACED,
        paymentStatus: PaymentStatus.PENDING,
        currency: 'INR',
        subtotal: orderSubtotal,
        shippingAmount: totalShippingAmount,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount,
        orderItems: {
          create: orderItemsData.map((item) => ({
            ...item,
            history: {
              create: {
                newStatus: OrderItemStatus.PLACED,
                eventType: 'Created',
                reason: 'Order placed by customer',
                changedBy: userId,
              },
            },
          })),
        },
      },
    });

    // Create Payment Pending record
    const paymentPending = await this.prisma.paymentPending.create({
      data: {
        orderId: order.id,
        customerId: customer.id,
        paymentReference,
        providerOrderReference,
        amount: totalAmount,
        currency: 'INR',
        status: PaymentStatus.PENDING,
        attemptNumber: 1,
        idempotencyKey: dto.idempotencyKey || null,
        expiresAt,
      },
    });

    // Clear customer cart
    await this.prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    await this.audit.logAction({
      userId,
      action: 'ORDER_INITIATED',
      resourceType: 'Order',
      resourceId: order.id,
      newValue: {
        orderNumber,
        totalAmount,
        itemCount: orderItemsData.length,
      },
    });

    return {
      success: true,
      data: {
        orderId: order.id,
        orderNumber,
        paymentReference,
        providerOrderReference,
        amount: totalAmount,
        currency: 'INR',
        expiresAt,
      },
      message: 'Checkout initiated and inventory reserved for 15 minutes',
    };
  }

  async listCustomerOrders(userId: string, query: OrderQueryDto) {
    const profileRes = await this.customerService.getOrCreateProfile(userId);
    const customer = profileRes.data;

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      customerId: customer.id,
      ...(query.status && { orderStatus: query.status }),
      ...(query.paymentStatus && { paymentStatus: query.paymentStatus }),
      ...(query.startDate &&
        query.endDate && {
          createdAt: {
            gte: new Date(query.startDate),
            lte: new Date(query.endDate),
          },
        }),
    };

    const [total, orders] = await Promise.all([
      this.prisma.order.count({ where: whereClause }),
      this.prisma.order.findMany({
        where: whereClause,
        include: {
          orderItems: {
            include: {
              product: {
                include: {
                  images: {
                    where: { isPrimary: true },
                    take: 1,
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      success: true,
      data: orders,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getCustomerOrder(userId: string, orderId: string) {
    const profileRes = await this.customerService.getOrCreateProfile(userId);
    const customer = profileRes.data;

    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        customerId: customer.id,
      },
      include: {
        orderItems: {
          include: {
            product: {
              include: {
                images: {
                  orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }],
                },
              },
            },
            history: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        paymentsPending: true,
        paymentTransactions: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return {
      success: true,
      data: order,
    };
  }

  async cancelOrder(userId: string, orderId: string, dto: CancelOrderDto) {
    const profileRes = await this.customerService.getOrCreateProfile(userId);
    const customer = profileRes.data;

    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        customerId: customer.id,
      },
      include: {
        orderItems: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (
      order.orderStatus === OrderStatus.CANCELLED ||
      order.orderStatus === OrderStatus.DELIVERED
    ) {
      throw new BadRequestException(
        `Order in status "${order.orderStatus}" cannot be cancelled`,
      );
    }

    const itemsToCancel = dto.orderItemIds?.length
      ? order.orderItems.filter((i) => dto.orderItemIds!.includes(i.id))
      : order.orderItems;

    if (itemsToCancel.length === 0) {
      throw new BadRequestException('No order items selected for cancellation');
    }

    for (const item of itemsToCancel) {
      if (
        item.status === OrderItemStatus.SHIPPED ||
        item.status === OrderItemStatus.DELIVERED
      ) {
        throw new BadRequestException(
          `Cannot cancel item "${item.productName}" because it has already been shipped or delivered`,
        );
      }

      if (item.status === OrderItemStatus.CANCELLED) {
        throw new BadRequestException(
          `Item "${item.productName}" is already cancelled`,
        );
      }

      await this.prisma.orderItem.update({
        where: { id: item.id },
        data: {
          status: OrderItemStatus.CANCELLED,
          cancelledAt: new Date(),
          cancellationReason: dto.reason,
        },
      });

      await this.prisma.orderItemHistory.create({
        data: {
          orderItemId: item.id,
          previousStatus: item.status,
          newStatus: OrderItemStatus.CANCELLED,
          eventType: 'Cancelled',
          reason: dto.reason,
          changedBy: userId,
        },
      });

      // Restock inventory if paid
      if (order.paymentStatus === PaymentStatus.PAID) {
        await this.inventoryService.adjustVariantStock(userId, item.variantId, {
          mode: 'ADD' as any,
          quantity: item.quantity,
          reason: `Restock cancelled order item ${item.id}`,
        });
      }
    }

    // If payment was not yet captured, release reservations for all cancelled items in batch
    if (order.paymentStatus !== PaymentStatus.PAID) {
      await this.inventoryService.releaseReservation({
        reservationId: order.orderNumber,
        items: itemsToCancel.map((i) => ({
          variantId: i.variantId,
          productId: i.productId,
          quantity: i.quantity,
        })),
      });
    }

    // Fetch all items to re-derive order status and check shipping fee refund per seller (BR-9)
    const allOrderItems = await this.prisma.orderItem.findMany({
      where: { orderId: order.id },
    });

    const cancelledSellerIds = new Set(itemsToCancel.map((i) => i.sellerId));
    let totalRefundAmount = 0;

    for (const sellerId of cancelledSellerIds) {
      const sellerItems = allOrderItems.filter((i) => i.sellerId === sellerId);
      const allSellerItemsCancelled = sellerItems.every(
        (i) => i.status === OrderItemStatus.CANCELLED,
      );
      const cancelledItemsForSeller = itemsToCancel.filter(
        (i) => i.sellerId === sellerId,
      );

      const itemsPriceRefund = cancelledItemsForSeller.reduce(
        (sum, i) => sum + Number(i.totalAmount),
        0,
      );

      let shippingRefund = 0;
      if (allSellerItemsCancelled) {
        shippingRefund = sellerItems.reduce(
          (sum, i) => sum + Number(i.shippingFeeShare),
          0,
        );
      }

      totalRefundAmount += itemsPriceRefund + shippingRefund;
    }

    let cancelRefundProviderId: string | null = null;
    let cancelRefundSucceeded = false;

    if (order.paymentStatus === PaymentStatus.PAID && totalRefundAmount > 0) {
      const paymentTx = await (this.prisma as any).paymentTransaction?.findFirst?.({
        where: {
          orderId: order.id,
          transactionType: 'PAYMENT',
          status: 'SUCCEEDED',
        },
      });

      const refundRes = await RazorpayClient.createRefund({
        paymentId: paymentTx?.providerTransactionId,
        amountInRupees: totalRefundAmount,
        idempotencyKey: `cancel-${order.id}-${itemsToCancel.map((i: any) => i.id).join('-')}`,
        notes: { orderNumber: order.orderNumber, reason: dto.reason },
      });

      cancelRefundProviderId = refundRes.id;
      cancelRefundSucceeded = refundRes.status === 'SUCCEEDED';

      await this.prisma.refund.create({
        data: {
          orderId: order.id,
          customerId: customer.id,
          paymentTransactionId: paymentTx?.id || null,
          refundAmount: totalRefundAmount,
          currency: order.currency,
          refundReason: `Cancellation: ${dto.reason}`,
          status: cancelRefundSucceeded ? RefundStatus.SUCCEEDED : RefundStatus.FAILED,
          providerRefundId: cancelRefundProviderId,
          processedAt: cancelRefundSucceeded ? new Date() : null,
          rawResponse: refundRes.raw || (refundRes.error ? { error: refundRes.error } : undefined),
        },
      });
    }

    const derivedStatus = this.deriveOrderStatus(allOrderItems);
    await this.prisma.order.update({
      where: { id: order.id },
      data: { orderStatus: derivedStatus },
    });

    await this.audit.logAction({
      userId,
      action: 'ORDER_CANCELLED',
      resourceType: 'Order',
      resourceId: order.id,
      newValue: {
        reason: dto.reason,
        cancelledItemCount: itemsToCancel.length,
        derivedStatus,
        totalRefundAmount,
      },
    });

    try {
      const firstSellerId = itemsToCancel[0]?.sellerId;
      const sellerUserId = firstSellerId
        ? await this.resolveSellerUserId(firstSellerId)
        : null;
      await this.notificationService?.notifyOrderCancelled(
        userId,
        sellerUserId,
        order.orderNumber,
        dto.reason,
      );
      if (order.paymentStatus === PaymentStatus.PAID && totalRefundAmount > 0 && cancelRefundSucceeded) {
        await this.notificationService?.notifyRefundCompleted(
          userId,
          totalRefundAmount,
          cancelRefundProviderId || `CANCEL-${order.orderNumber}`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Failed to send order cancellation notification: ${(err as Error).message}`,
      );
    }

    return this.getCustomerOrder(userId, orderId);
  }

  async listSellerOrders(userId: string, query: OrderQueryDto) {
    const seller = await this.prisma.sellerProfile.findUnique({
      where: { userId },
    });

    if (!seller) {
      throw new ForbiddenException('Seller profile is required');
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      sellerId: seller.id,
      ...(query.status && { status: query.status }),
      ...(query.startDate &&
        query.endDate && {
          createdAt: {
            gte: new Date(query.startDate),
            lte: new Date(query.endDate),
          },
        }),
    };

    const [total, items] = await Promise.all([
      this.prisma.orderItem.count({ where: whereClause }),
      this.prisma.orderItem.findMany({
        where: whereClause,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              orderStatus: true,
              paymentStatus: true,
              shippingAddressSnapshot: true,
              createdAt: true,
            },
          },
          product: {
            include: {
              images: {
                where: { isPrimary: true },
                take: 1,
              },
            },
          },
          history: {
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      success: true,
      data: items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateSellerOrderItemStatus(
    userId: string,
    orderId: string,
    orderItemId: string,
    dto: UpdateFulfillmentStatusDto,
  ) {
    const seller = await this.prisma.sellerProfile.findUnique({
      where: { userId },
    });

    if (!seller) {
      throw new ForbiddenException('Seller profile is required');
    }

    const item = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        orderId,
        sellerId: seller.id,
      },
      include: {
        order: true,
      },
    });

    if (!item) {
      throw new NotFoundException('Order item not found for this seller');
    }

    // Validate status transitions per SRS Section 8.1
    const validTransitions: Record<string, string[]> = {
      [OrderItemStatus.PLACED]: [OrderItemStatus.PACKED, OrderItemStatus.CANCELLED],
      [OrderItemStatus.PACKED]: [OrderItemStatus.SHIPPED, OrderItemStatus.CANCELLED],
      [OrderItemStatus.SHIPPED]: [OrderItemStatus.DELIVERED],
      [OrderItemStatus.DELIVERED]: [OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE],
      [OrderItemStatus.CANCELLED]: [],
      [OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE]: [],
    };

    const allowed = validTransitions[item.status] || [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Invalid status transition from "${item.status}" to "${dto.status}"`,
      );
    }

    const carrier = dto.courierName || dto.trackingCarrier;
    if (dto.status === OrderItemStatus.SHIPPED) {
      if (!carrier || !dto.trackingNumber) {
        throw new BadRequestException(
          'Courier/carrier name and tracking number are required when shipping an order item',
        );
      }
    }

    const updated = await this.prisma.orderItem.update({
      where: { id: orderItemId },
      data: {
        status: dto.status,
        ...(dto.status === OrderItemStatus.SHIPPED && {
          shippedAt: new Date(),
          courierName: carrier,
          trackingCarrier: carrier,
          trackingNumber: dto.trackingNumber,
        }),
        ...(dto.status === OrderItemStatus.DELIVERED && {
          deliveredAt: new Date(),
        }),
        ...(dto.status === OrderItemStatus.CANCELLED && {
          cancelledAt: new Date(),
          cancellationReason: 'Cancelled by seller before shipping',
        }),
      },
    });

    await this.prisma.orderItemHistory.create({
      data: {
        orderItemId,
        previousStatus: item.status,
        newStatus: dto.status,
        eventType: 'Status Changed',
        reason: `Status updated to ${dto.status} by seller`,
        changedBy: userId,
      },
    });

    if (dto.status === OrderItemStatus.CANCELLED) {
      if (item.order.paymentStatus !== PaymentStatus.PAID) {
        await this.inventoryService.releaseReservation({
          reservationId: item.order.orderNumber,
          items: [
            {
              variantId: item.variantId,
              productId: item.productId,
              quantity: item.quantity,
            },
          ],
        });
      } else {
        await this.inventoryService.adjustVariantStock(userId, item.variantId, {
          mode: 'ADD' as any,
          quantity: item.quantity,
          reason: `Seller cancelled order item ${item.id}`,
        });
      }
    }

    // Check if overall parent Order status can be updated per SRS Section 8.2
    const allOrderItems = await this.prisma.orderItem.findMany({
      where: { orderId },
    });

    const derivedStatus = this.deriveOrderStatus(allOrderItems);
    await this.prisma.order.update({
      where: { id: orderId },
      data: { orderStatus: derivedStatus },
    });

    await this.audit.logAction({
      userId,
      action: 'ORDER_ITEM_FULFILLMENT_UPDATED',
      resourceType: 'OrderItem',
      resourceId: orderItemId,
      previousValue: { status: item.status },
      newValue: {
        status: dto.status,
        courierName: carrier,
        trackingCarrier: carrier,
        trackingNumber: dto.trackingNumber,
      },
    });

    try {
      const customerUserId = await this.resolveCustomerUserId(item.order.customerId);
      if (customerUserId) {
        if (dto.status === OrderItemStatus.SHIPPED) {
          await this.notificationService?.notifyOrderShipped(
            customerUserId,
            item.order.orderNumber,
            carrier || 'Courier',
            dto.trackingNumber || '',
          );
        } else if (dto.status === OrderItemStatus.DELIVERED) {
          await this.notificationService?.notifyOrderDelivered(
            customerUserId,
            item.order.orderNumber,
            item.productNameSnapshot || item.productName || 'Item',
          );
        } else if (dto.status === OrderItemStatus.CANCELLED) {
          await this.notificationService?.notifyOrderCancelled(
            customerUserId,
            userId,
            item.order.orderNumber,
            'Seller cancelled prior to shipment',
          );
        }
      }
    } catch (err) {
      this.logger.warn(
        `Failed to send order fulfillment notification: ${(err as Error).message}`,
      );
    }

    return {
      success: true,
      data: updated,
      message: `Order item status updated to ${dto.status}`,
    };
  }

  async listAdminOrders(query: OrderQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      ...(query.status && { orderStatus: query.status }),
      ...(query.paymentStatus && { paymentStatus: query.paymentStatus }),
      ...(query.startDate &&
        query.endDate && {
          createdAt: {
            gte: new Date(query.startDate),
            lte: new Date(query.endDate),
          },
        }),
    };

    const [total, orders] = await Promise.all([
      this.prisma.order.count({ where: whereClause }),
      this.prisma.order.findMany({
        where: whereClause,
        include: {
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phoneNumber: true,
              user: {
                select: { email: true },
              },
            },
          },
          orderItems: {
            include: {
              seller: {
                select: {
                  id: true,
                  displayName: true,
                  businessName: true,
                },
              },
            },
          },
          paymentTransactions: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      success: true,
      data: orders,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getAdminOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: {
          include: {
            user: {
              select: { id: true, email: true, fullName: true },
            },
          },
        },
        orderItems: {
          include: {
            seller: true,
            product: true,
            history: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        paymentsPending: true,
        paymentTransactions: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return {
      success: true,
      data: order,
    };
  }

  async reportNotReceived(
    userId: string,
    orderId: string,
    orderItemId: string,
    dto: ReportNotReceivedDto,
  ) {
    const customer = await this.customerService.getOrCreateProfile(userId);
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        customerId: customer.data.id,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const item = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        orderId,
      },
    });

    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    if (item.status !== OrderItemStatus.DELIVERED) {
      throw new BadRequestException(
        'Only delivered items can be reported as not received',
      );
    }

    if (!item.deliveredAt) {
      throw new BadRequestException('Delivery timestamp missing for this item');
    }

    // Verify 7 calendar days (168 hours) window from deliveredAt per SRS FR-9 / BR-11
    const hoursSinceDelivery =
      (Date.now() - new Date(item.deliveredAt).getTime()) / (1000 * 60 * 60);

    if (hoursSinceDelivery > 168) {
      throw new BadRequestException(
        'Reporting not received is only permitted within 7 calendar days (168 hours) of delivery confirmation',
      );
    }

    if (item.disputeStatus !== DisputeStatus.NONE) {
      throw new BadRequestException(
        'This order item is already under dispute or has been resolved',
      );
    }

    const now = new Date();
    const slaDueAt = calculateSlaDueAt(now);

    const updated = await this.prisma.orderItem.update({
      where: { id: orderItemId },
      data: {
        status: OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE,
        disputeStatus: DisputeStatus.OPEN,
        notReceivedReportedAt: now,
        slaDueAt,
      },
    });

    await this.prisma.orderItemHistory.create({
      data: {
        orderItemId,
        previousStatus: item.status,
        newStatus: OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE,
        eventType: 'Dispute Raised',
        reason: dto.reason || 'Customer reported item not received',
        changedBy: userId,
      },
    });

    // Update parent order status
    const allOrderItems = await this.prisma.orderItem.findMany({
      where: { orderId },
    });
    const derivedStatus = this.deriveOrderStatus(allOrderItems);
    await this.prisma.order.update({
      where: { id: orderId },
      data: { orderStatus: derivedStatus },
    });

    await this.audit.logAction({
      userId,
      action: 'ORDER_ITEM_NOT_RECEIVED_DISPUTE_RAISED',
      resourceType: 'OrderItem',
      resourceId: orderItemId,
      newValue: {
        reason: dto.reason,
        notes: dto.notes,
        slaDueAt,
      },
    });

    try {
      const [adminUserId, sellerUserId] = await Promise.all([
        this.resolveAdminUserId(),
        this.resolveSellerUserId(item.sellerId),
      ]);
      await this.notificationService?.notifyDisputeRaised(
        adminUserId,
        sellerUserId || '',
        order.orderNumber,
        orderItemId,
        dto.reason,
      );
    } catch (err) {
      this.logger.warn(
        `Failed to send dispute raised notification: ${(err as Error).message}`,
      );
    }

    return {
      success: true,
      data: updated,
      message:
        '"Not received" dispute raised successfully and escalated to Super Admin',
    };
  }

  async submitDisputeProof(
    userId: string,
    orderId: string,
    orderItemId: string,
    dto: SubmitDisputeProofDto,
  ) {
    const seller = await this.prisma.sellerProfile.findUnique({
      where: { userId },
    });

    if (!seller) {
      throw new ForbiddenException('Seller profile is required');
    }

    const item = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        orderId,
        sellerId: seller.id,
      },
    });

    if (!item) {
      throw new NotFoundException('Order item not found for this seller');
    }

    if (
      item.disputeStatus !== DisputeStatus.OPEN &&
      item.status !== OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE
    ) {
      throw new BadRequestException(
        'Order item is not currently under an active dispute',
      );
    }

    const updated = await this.prisma.orderItem.update({
      where: { id: orderItemId },
      data: {
        sellerProofNotes: dto.proofNotes,
        sellerProofDocumentUrl: dto.proofDocumentUrl,
        ...(dto.courierName && { courierName: dto.courierName }),
        ...(dto.trackingNumber && { trackingNumber: dto.trackingNumber }),
      },
    });

    await this.prisma.orderItemHistory.create({
      data: {
        orderItemId,
        previousStatus: item.status,
        newStatus: item.status,
        eventType: 'Dispute Proof Submitted',
        reason: `Seller submitted delivery proof: ${dto.proofNotes}`,
        changedBy: userId,
      },
    });

    await this.audit.logAction({
      userId,
      action: 'ORDER_ITEM_DISPUTE_PROOF_SUBMITTED',
      resourceType: 'OrderItem',
      resourceId: orderItemId,
      newValue: {
        proofNotes: dto.proofNotes,
        proofDocumentUrl: dto.proofDocumentUrl,
      },
    });

    return {
      success: true,
      data: updated,
      message: 'Dispute delivery proof submitted successfully',
    };
  }

  async arbitrateDispute(
    adminUserId: string,
    orderItemId: string,
    dto: ArbitrateDisputeDto,
  ) {
    const item = await this.prisma.orderItem.findUnique({
      where: { id: orderItemId },
      include: {
        order: true,
        seller: true,
      },
    });

    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    if (
      item.disputeStatus !== DisputeStatus.OPEN &&
      item.status !== OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE
    ) {
      throw new BadRequestException(
        'Order item is not currently under an active dispute',
      );
    }

    const now = new Date();

    if (dto.outcome === DisputeResolutionOutcome.CUSTOMER_REFUND_UPHELD) {
      const refundAmount = Number(
        (Number(item.totalAmount) + Number(item.shippingFeeShare)).toFixed(2),
      );

      // 1. Create SellerAdjustment debit record per SRS FR-9 / BR-11
      await this.prisma.sellerAdjustment.create({
        data: {
          sellerId: item.sellerId,
          type: AdjustmentType.DISPUTE_CHARGE_DEBIT,
          direction: LedgerDirection.DEBIT,
          amount: refundAmount,
          reason:
            dto.adminNotes ||
            'Dispute upheld for non-delivery claim: customer refunded',
          orderItemId: item.id,
          status: AdjustmentStatus.PENDING,
        },
      });

      // 2. Create Refund record if order was paid
      let disputeRefundProviderId: string | null = null;
      let disputeRefundSucceeded = false;

      if (item.order.paymentStatus === PaymentStatus.PAID) {
        const paymentTx = await (this.prisma as any).paymentTransaction?.findFirst?.({
          where: {
            orderId: item.orderId,
            transactionType: 'PAYMENT',
            status: 'SUCCEEDED',
          },
        });

        const refundRes = await RazorpayClient.createRefund({
          paymentId: paymentTx?.providerTransactionId,
          amountInRupees: refundAmount,
          idempotencyKey: `dispute-${item.id}`,
          notes: { orderNumber: item.order.orderNumber, orderItemId: item.id },
        });

        disputeRefundProviderId = refundRes.id;
        disputeRefundSucceeded = refundRes.status === 'SUCCEEDED';

        await this.prisma.refund.create({
          data: {
            orderId: item.orderId,
            orderItemId: item.id,
            customerId: item.order.customerId,
            paymentTransactionId: paymentTx?.id || null,
            refundAmount,
            currency: item.order.currency,
            refundReason: `Dispute upheld: ${dto.adminNotes}`,
            status: disputeRefundSucceeded ? RefundStatus.SUCCEEDED : RefundStatus.FAILED,
            providerRefundId: disputeRefundProviderId,
            processedById: adminUserId,
            processedAt: disputeRefundSucceeded ? now : null,
            rawResponse: refundRes.raw || (refundRes.error ? { error: refundRes.error } : undefined),
          },
        });
      }

      // 3. Update order item dispute status
      const updated = await this.prisma.orderItem.update({
        where: { id: orderItemId },
        data: {
          disputeStatus: DisputeStatus.RESOLVED_REFUNDED,
          resolutionOutcome: DisputeResolutionOutcome.CUSTOMER_REFUND_UPHELD,
          resolvedById: adminUserId,
          resolvedAt: now,
          disputeAdminNotes: dto.adminNotes,
        },
      });

      await this.prisma.orderItemHistory.create({
        data: {
          orderItemId,
          previousStatus: item.status,
          newStatus: item.status,
          eventType: 'Dispute Resolved: Customer Refund Upheld',
          reason: dto.adminNotes,
          changedBy: adminUserId,
        },
      });

      // Re-derive parent order status
      const allOrderItems = await this.prisma.orderItem.findMany({
        where: { orderId: item.orderId },
      });
      const derivedStatus = this.deriveOrderStatus(allOrderItems);
      await this.prisma.order.update({
        where: { id: item.orderId },
        data: { orderStatus: derivedStatus },
      });

      await this.audit.logAction({
        userId: adminUserId,
        action: 'ORDER_DISPUTE_ARBITRATED',
        resourceType: 'OrderItem',
        resourceId: orderItemId,
        newValue: {
          outcome: dto.outcome,
          refundAmount,
          adminNotes: dto.adminNotes,
        },
      });

      try {
        const customerUserId = await this.resolveCustomerUserId(item.order.customerId);
        const sellerUserId =
          (item as any).seller?.userId ||
          (await this.resolveSellerUserId(item.sellerId));
        if (customerUserId) {
          await this.notificationService?.notifyDisputeResolved(
            customerUserId,
            sellerUserId || '',
            item.order.orderNumber,
            'Customer Refund Upheld',
            dto.adminNotes,
          );
          if (item.order.paymentStatus === PaymentStatus.PAID && disputeRefundSucceeded) {
            await this.notificationService?.notifyRefundCompleted(
              customerUserId,
              refundAmount,
              disputeRefundProviderId || `DISPUTE-${item.order.orderNumber}`,
            );
          }
        }
      } catch (err) {
        this.logger.warn(
          `Failed to send dispute resolution notification: ${(err as Error).message}`,
        );
      }

      return {
        success: true,
        data: updated,
        message: 'Dispute resolved: Customer refund upheld and seller debited',
      };
    } else {
      // DISPUTE_REJECTED: Revert item status to DELIVERED
      const updated = await this.prisma.orderItem.update({
        where: { id: orderItemId },
        data: {
          status: OrderItemStatus.DELIVERED,
          disputeStatus: DisputeStatus.RESOLVED_DELIVERED,
          resolutionOutcome: DisputeResolutionOutcome.DISPUTE_REJECTED,
          resolvedById: adminUserId,
          resolvedAt: now,
          disputeAdminNotes: dto.adminNotes,
        },
      });

      await this.prisma.orderItemHistory.create({
        data: {
          orderItemId,
          previousStatus: item.status,
          newStatus: OrderItemStatus.DELIVERED,
          eventType: 'Dispute Resolved: Claim Rejected',
          reason: dto.adminNotes,
          changedBy: adminUserId,
        },
      });

      // Re-derive parent order status
      const allOrderItems = await this.prisma.orderItem.findMany({
        where: { orderId: item.orderId },
      });
      const derivedStatus = this.deriveOrderStatus(allOrderItems);
      await this.prisma.order.update({
        where: { id: item.orderId },
        data: { orderStatus: derivedStatus },
      });

      await this.audit.logAction({
        userId: adminUserId,
        action: 'ORDER_DISPUTE_ARBITRATED',
        resourceType: 'OrderItem',
        resourceId: orderItemId,
        newValue: {
          outcome: dto.outcome,
          adminNotes: dto.adminNotes,
        },
      });

      try {
        const customerUserId = await this.resolveCustomerUserId(item.order.customerId);
        const sellerUserId =
          (item as any).seller?.userId ||
          (await this.resolveSellerUserId(item.sellerId));
        if (customerUserId) {
          await this.notificationService?.notifyDisputeResolved(
            customerUserId,
            sellerUserId || '',
            item.order.orderNumber,
            'Dispute Rejected',
            dto.adminNotes,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Failed to send dispute rejection notification: ${(err as Error).message}`,
        );
      }

      return {
        success: true,
        data: updated,
        message:
          'Dispute resolved: Claim rejected and item returned to DELIVERED status',
      };
    }
  }

  async listAdminDisputes(query: DisputeQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      ...(query.status
        ? { disputeStatus: query.status }
        : {
            OR: [
              { disputeStatus: { not: DisputeStatus.NONE } },
              { status: OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE },
            ],
          }),
    };

    const [total, items] = await Promise.all([
      this.prisma.orderItem.count({ where: whereClause }),
      this.prisma.orderItem.findMany({
        where: whereClause,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              orderStatus: true,
              paymentStatus: true,
              customer: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  user: { select: { email: true } },
                },
              },
            },
          },
          seller: {
            select: {
              id: true,
              displayName: true,
              businessName: true,
            },
          },
          product: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    const now = new Date();
    const formatted = items.map((item: any) => ({
      ...item,
      isOverdue:
        item.disputeStatus === DisputeStatus.OPEN && item.slaDueAt
          ? now > new Date(item.slaDueAt)
          : false,
    }));

    return {
      success: true,
      data: formatted,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  deriveOrderStatus(items: Array<{ status: OrderItemStatus }>): OrderStatus {
    if (!items || items.length === 0) {
      return OrderStatus.PLACED;
    }

    if (items.some((i) => i.status === OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE)) {
      return OrderStatus.UNDER_DISPUTE;
    }

    if (items.every((i) => i.status === OrderItemStatus.CANCELLED)) {
      return OrderStatus.CANCELLED;
    }

    const nonCancelled = items.filter((i) => i.status !== OrderItemStatus.CANCELLED);
    if (nonCancelled.length > 0 && nonCancelled.every((i) => i.status === OrderItemStatus.DELIVERED)) {
      return OrderStatus.DELIVERED;
    }

    if (items.some((i) => i.status === OrderItemStatus.DELIVERED)) {
      return OrderStatus.PARTIALLY_DELIVERED;
    }

    if (items.some((i) => i.status === OrderItemStatus.SHIPPED)) {
      return OrderStatus.PARTIALLY_SHIPPED;
    }

    if (items.some((i) => i.status === OrderItemStatus.CANCELLED)) {
      return OrderStatus.PARTIALLY_CANCELLED;
    }

    return OrderStatus.PLACED;
  }
}

