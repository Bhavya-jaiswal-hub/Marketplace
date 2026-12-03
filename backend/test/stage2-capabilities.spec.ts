import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import {
  AccountStatus,
  PaymentStatus,
  Prisma,
  ProductStatus,
  SellerCategoryStatus,
  SellerStatus,
  SettlementBatchStatus,
  VerificationStatus,
} from '@prisma/client';
import { AuthController } from '../src/auth/auth.controller';
import { AuthGuard } from '../src/auth/auth.guard';
import { AuthService } from '../src/auth/auth.service';
import { RolesGuard } from '../src/auth/roles.guard';
import { AuditService } from '../src/audit/audit.service';
import { CategoryController } from '../src/category/category.controller';
import { CategoryService } from '../src/category/category.service';
import { CustomerService } from '../src/customer/customer.service';
import { EmailService } from '../src/email/email.service';
import { InventoryService } from '../src/inventory/inventory.service';
import { NotificationService } from '../src/notification/notification.service';
import { OrderController } from '../src/order/order.controller';
import { OrderService } from '../src/order/order.service';
import { PaymentService } from '../src/payment/payment.service';
import { PrismaService } from '../src/prisma.service';
import { ProductController } from '../src/product/product.controller';
import { ProductService } from '../src/product/product.service';
import { ReportingController } from '../src/reporting/reporting.controller';
import { ReportingService } from '../src/reporting/reporting.service';
import { SellerService } from '../src/seller/seller.service';
import { SettlementService } from '../src/settlement/settlement.service';
import { StorageService } from '../src/storage/storage.service';

describe('Stage 2 Capabilities (Unit + Fastify HTTP Tests)', () => {
  let app: NestFastifyApplication;
  let jwtService: JwtService;
  let mockPrisma: any;
  let mockAudit: any;
  let mockNotification: any;
  let mockEmail: any;
  let mockInventory: any;
  let storageService: StorageService;
  let tmpStorageDir: string;

  beforeAll(async () => {
    tmpStorageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-stage2-'));
    jwtService = new JwtService({ secret: 'stage2-test-secret' });

    mockAudit = { logAction: jest.fn().mockResolvedValue(undefined) };
    mockNotification = {
      notifySellerRegistration: jest.fn().mockResolvedValue(undefined),
      notifyCategoryDecision: jest.fn().mockResolvedValue(undefined),
      notifyOrderPlaced: jest.fn().mockResolvedValue(undefined),
      notifyOrderCancelled: jest.fn().mockResolvedValue(undefined),
      notifyOrderShipped: jest.fn().mockResolvedValue(undefined),
      notifyOrderDelivered: jest.fn().mockResolvedValue(undefined),
      notifyReturnLifecycle: jest.fn().mockResolvedValue(undefined),
      notifyRefundCompleted: jest.fn().mockResolvedValue(undefined),
      notifyDisputeRaised: jest.fn().mockResolvedValue(undefined),
      notifyDisputeResolved: jest.fn().mockResolvedValue(undefined),
      notifySettlementCompleted: jest.fn().mockResolvedValue(undefined),
    };
    mockEmail = {
      sendVerificationEmail: jest.fn().mockResolvedValue({ success: true }),
      sendPasswordResetEmail: jest.fn().mockResolvedValue({ success: true }),
    };
    mockInventory = {
      reserveStock: jest.fn().mockResolvedValue(undefined),
      confirmReservation: jest.fn().mockResolvedValue(undefined),
      releaseReservation: jest.fn().mockResolvedValue(undefined),
    };

    const reportsStore = new Map<string, any>();

    mockPrisma = {
      $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
      session: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'sess-1',
          userId: 'admin-1',
          status: 'ACTIVE',
          expiresAt: new Date(Date.now() + 60000),
        }),
      },
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      platformSettings: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      sellerProfile: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      sellerCategory: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      category: {
        findUnique: jest.fn(),
      },
      sizeSet: {
        findMany: jest.fn(),
      },
      product: {
        create: jest.fn(),
      },
      productVariant: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      inventory: {
        create: jest.fn(),
      },
      inventoryHistory: {
        create: jest.fn(),
      },
      customerAddress: {
        findFirst: jest.fn(),
      },
      cart: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      cartItem: {
        deleteMany: jest.fn(),
      },
      order: {
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 0 }, _count: 0 }),
      },
      orderItem: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        update: jest.fn(),
        aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 0, commissionAmount: 0 } }),
      },
      orderItemHistory: {
        create: jest.fn(),
      },
      paymentPending: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      paymentTransaction: {
        findFirst: jest.fn(),
      },
      reportMetadata: {
        create: jest.fn(async ({ data }: any) => {
          const row = { id: `rep-${reportsStore.size + 1}`, ...data, createdAt: new Date() };
          reportsStore.set(row.id, row);
          return row;
        }),
        findUnique: jest.fn(async ({ where }: any) => reportsStore.get(where.id) || null),
      },
    };

    const configStub = {
      get: jest.fn((key: string, defaultValue?: any) => {
        if (key === 'STORAGE_BASE_DIR') return tmpStorageDir;
        if (key === 'STORAGE_PROVIDER') return 'local';
        if (key === 'EMAIL_PROVIDER') return 'logger';
        if (key === 'FRONTEND_URL') return 'https://shop.example.com';
        return defaultValue;
      }),
    } as unknown as ConfigService;

    storageService = new StorageService(configStub);

    const moduleRef = await Test.createTestingModule({
      controllers: [
        OrderController,
        ProductController,
        CategoryController,
        AuthController,
        ReportingController,
      ],
      providers: [
        AuthGuard,
        RolesGuard,
        { provide: JwtService, useValue: jwtService },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
        { provide: NotificationService, useValue: mockNotification },
        { provide: EmailService, useValue: mockEmail },
        { provide: InventoryService, useValue: mockInventory },
        { provide: StorageService, useValue: storageService },
        {
          provide: CustomerService,
          useValue: {
            getOrCreateProfile: jest.fn().mockResolvedValue({
              success: true,
              data: { id: 'cust-1', userId: 'cust-user-1' },
            }),
          },
        },
        OrderService,
        ProductService,
        CategoryService,
        AuthService,
        ReportingService,
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
    fs.rmSync(tmpStorageDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const signToken = (sub: string, role: string) =>
    jwtService.sign({ sub, role, sessionId: 'sess-1' });

  it('Task 2.1: GET/PATCH /api/v1/admin/settings/shipping updates shipping config and enforces SUPER_ADMIN on PATCH', async () => {
    const adminToken = signToken('admin-1', 'SUPER_ADMIN');
    const sellerToken = signToken('seller-1', 'SELLER');

    mockPrisma.platformSettings.findUnique.mockResolvedValueOnce(null);
    const getRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/settings/shipping',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().data.flatShippingFeePerSeller).toBe(79);
    expect(getRes.json().data.freeShippingThresholdPerSeller).toBe(999);

    const forbiddenRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/settings/shipping',
      headers: { authorization: `Bearer ${sellerToken}` },
      payload: { flatShippingFeePerSeller: 50 },
    });
    expect(forbiddenRes.statusCode).toBe(403);

    mockPrisma.platformSettings.findUnique.mockResolvedValueOnce(null);
    mockPrisma.platformSettings.upsert.mockResolvedValueOnce({
      id: 'set-ship-1',
      key: 'SHIPPING',
      flatShippingFeePerSeller: 49,
      freeShippingThresholdPerSeller: 499,
      currency: 'INR',
      updatedById: 'admin-1',
      updatedAt: new Date(),
    });

    const patchRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/settings/shipping',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { flatShippingFeePerSeller: 49, freeShippingThresholdPerSeller: 499 },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().data.flatShippingFeePerSeller).toBe(49);
    expect(patchRes.json().data.freeShippingThresholdPerSeller).toBe(499);
    expect(mockAudit.logAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SHIPPING_SETTINGS_UPDATED' }),
    );
  });

  it('Task 2.2: POST /api/v1/admin/products provisions admin SellerProfile, bypasses category approval, and checkout applies 0% commission', async () => {
    const adminToken = signToken('admin-1', 'SUPER_ADMIN');

    mockPrisma.sellerProfile.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'admin-1',
      fullName: 'Super Admin',
      email: 'admin@marketplace.local',
    });
    mockPrisma.sellerProfile.create.mockResolvedValueOnce({
      id: 'admin-seller-1',
      userId: 'admin-1',
      status: SellerStatus.APPROVED,
    });
    mockPrisma.category.findUnique.mockResolvedValueOnce({
      id: 'cat-1',
      name: 'Shirts',
      sizeSet: { values: [{ id: 'sz-1', value: 'M' }] },
    });
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([]);
    mockPrisma.product.create.mockResolvedValueOnce({
      id: 'prod-admin-1',
      sellerId: 'admin-seller-1',
      name: 'Official Tee',
      price: new Prisma.Decimal(500),
      compareAtPrice: null,
      status: ProductStatus.ACTIVE,
    });
    mockPrisma.productVariant.create.mockResolvedValueOnce({
      id: 'var-admin-1',
      sku: 'ADM-TEE-M',
      size: 'M',
      color: 'Black',
    });
    mockPrisma.inventory.create.mockResolvedValueOnce({ id: 'inv-1' });

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/products',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        categoryId: '11111111-1111-4111-8111-111111111111',
        name: 'Official Tee',
        description: 'Official admin cotton tee',
        price: 500,
        variants: [{ sku: 'ADM-TEE-M', size: 'M', color: 'Black', stockQuantity: 10 }],
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(mockPrisma.sellerProfile.create).toHaveBeenCalled();

    // Verify 0% commission in OrderService.initiateCheckout for ADMIN/SUPER_ADMIN seller
    const orderService = app.get(OrderService);
    mockPrisma.customerAddress.findFirst.mockResolvedValueOnce({
      id: 'addr-1',
      fullName: 'Buyer',
      phoneNumber: '9999999999',
      addressLine1: '123 St',
      city: 'Mumbai',
      state: 'MH',
      postalCode: '400001',
      country: 'India',
      addressType: 'HOME',
    });
    mockPrisma.cart.findFirst.mockResolvedValueOnce({
      id: 'cart-1',
      items: [
        {
          productId: 'prod-admin-1',
          variantId: 'var-admin-1',
          quantity: 1,
          product: {
            id: 'prod-admin-1',
            sellerId: 'admin-seller-1',
            name: 'Official Tee',
            price: 500,
            status: ProductStatus.ACTIVE,
            deletedAt: null,
            seller: { user: { role: { name: 'SUPER_ADMIN' }, accountType: 'SUPER_ADMIN' } },
            category: { commissions: [{ commissionRate: 15 }] },
          },
          variant: {
            id: 'var-admin-1',
            sku: 'ADM-TEE-M',
            size: 'M',
            color: 'Black',
            isActive: true,
            inventory: { availableQuantity: 10 },
          },
        },
      ],
    });
    mockPrisma.platformSettings.findUnique.mockResolvedValueOnce(null);
    let capturedOrderData: any;
    mockPrisma.order.create.mockImplementationOnce(async ({ data }: any) => {
      capturedOrderData = data;
      return { id: 'ord-1', orderNumber: data.orderNumber };
    });

    await orderService.initiateCheckout('cust-user-1', { shippingAddressId: 'addr-1' });
    expect(capturedOrderData.orderItems.create[0].commissionRate).toBe(0);
    expect(capturedOrderData.orderItems.create[0].commissionAmount).toBe(0);
  });

  it('Task 2.3: Lifecycle notifications fire and notification errors never roll back primary transactions', async () => {
    const sellerService = new SellerService(
      mockPrisma,
      mockAudit,
      storageService,
      mockNotification,
    );
    mockPrisma.sellerProfile.findUnique.mockResolvedValueOnce({
      id: 'sel-1',
      userId: 'sel-user-1',
      status: SellerStatus.PENDING_APPROVAL,
      addresses: [{ id: 'a1' }],
      verifications: [{ id: 'ver-1', status: VerificationStatus.PENDING, verificationDocuments: [{ id: 'd1' }] }],
    });
    mockPrisma.sellerVerification = { update: jest.fn() };
    mockPrisma.verificationDocument = { updateMany: jest.fn() };
    mockNotification.notifySellerRegistration.mockRejectedValueOnce(new Error('SMTP down'));

    const res = await sellerService.approveSeller('admin-1', 'sel-1', { notes: 'OK' });
    expect(res.success).toBe(true);
    expect(mockNotification.notifySellerRegistration).toHaveBeenCalledWith('sel-user-1', true);

    const settlementService = new SettlementService(mockPrisma, mockAudit, mockNotification);
    mockPrisma.settlement = {
      findUnique: jest.fn().mockResolvedValueOnce({
        id: 'set-1',
        sellerId: 'sel-1',
        settlementNumber: 'STL-001',
        status: SettlementBatchStatus.GENERATED,
        netSettlementAmount: 1500,
        items: [],
      }),
      update: jest.fn().mockResolvedValueOnce({ id: 'set-1', status: SettlementBatchStatus.SETTLED }),
    };
    mockPrisma.settlementItem = { updateMany: jest.fn() };
    mockPrisma.sellerProfile.findUnique.mockResolvedValueOnce({ id: 'sel-1', userId: 'sel-user-1' });

    const stlRes = await settlementService.confirmPayout('admin-1', 'set-1', {
      bankTransactionReference: 'UTR-998877',
    });
    expect(stlRes.success).toBe(true);
    expect(mockNotification.notifySettlementCompleted).toHaveBeenCalledWith(
      'sel-user-1',
      'STL-001',
      1500,
      'UTR-998877',
    );
  });

  it('Task 2.4: PaymentService.releaseExpiredReservations marks expired PENDING payments as FAILED and releases stock', async () => {
    const paymentService = new PaymentService(mockPrisma, mockInventory, mockAudit, mockNotification);
    mockPrisma.paymentPending.findMany.mockResolvedValueOnce([
      {
        id: 'pp-exp-1',
        status: PaymentStatus.PENDING,
        order: {
          id: 'ord-exp-1',
          orderNumber: 'ORD-EXP-1',
          orderItems: [{ variantId: 'var-1', quantity: 2 }],
        },
      },
    ]);

    const result = await paymentService.releaseExpiredReservations();
    expect(result.releasedCount).toBe(1);
    expect(mockPrisma.paymentPending.update).toHaveBeenCalledWith({
      where: { id: 'pp-exp-1' },
      data: { status: PaymentStatus.FAILED },
    });
    expect(mockInventory.releaseReservation).toHaveBeenCalledWith({
      reservationId: 'ORD-EXP-1',
      items: [{ variantId: 'var-1', quantity: 2 }],
    });
  });

  it('Task 2.5: POST /api/v1/auth/resend-verification is privacy-preserving & EmailService escapes HTML + uses FRONTEND_URL', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    const unknownRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/resend-verification',
      payload: { email: 'nobody@example.com' },
    });
    expect(unknownRes.statusCode).toBe(200);
    expect(unknownRes.json().success).toBe(true);
    expect(mockEmail.sendVerificationEmail).not.toHaveBeenCalled();

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-unverified',
      email: 'pending@example.com',
      fullName: 'Pending User',
      emailVerified: false,
      accountStatus: AccountStatus.PENDING,
    });
    const validRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/resend-verification',
      payload: { email: 'pending@example.com' },
    });
    expect(validRes.statusCode).toBe(200);
    expect(mockPrisma.user.update).toHaveBeenCalled();
    expect(mockEmail.sendVerificationEmail).toHaveBeenCalledWith(
      'pending@example.com',
      expect.any(String),
      'Pending User',
    );

    // EmailService HTML escaping and FRONTEND_URL check
    const realEmail = new EmailService({
      get: (k: string, d?: string) =>
        k === 'FRONTEND_URL' ? 'https://app.example.com' : k === 'EMAIL_PROVIDER' ? 'logger' : d,
    } as unknown as ConfigService);
    const spy = jest.spyOn(realEmail, 'sendEmail').mockResolvedValue({ success: true, messageId: 'm1' });
    await realEmail.sendVerificationEmail('a@b.com', 'tok-1', '<script>alert(1)</script>');
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('&lt;script&gt;alert(1)&lt;/script&gt;'),
        text: expect.stringContaining('https://app.example.com/verify-email?token=tok-1'),
      }),
    );
  });

  it('Task 2.6: Public /size-sets, /categories/:id/size-set, and real CSV report export + download', async () => {
    mockPrisma.sizeSet.findMany.mockResolvedValueOnce([
      { id: 'ss-1', name: 'Alpha', code: 'ALPHA', isActive: true, values: [{ value: 'M' }] },
    ]);
    const ssRes = await app.inject({ method: 'GET', url: '/api/v1/size-sets' });
    expect(ssRes.statusCode).toBe(200);
    expect(ssRes.json().data.sizeSets).toHaveLength(1);

    mockPrisma.category.findUnique.mockResolvedValueOnce({
      id: 'cat-1',
      name: 'Shirts',
      isActive: true,
      sizeSet: { id: 'ss-1', name: 'Alpha', values: [{ value: 'M' }] },
    });
    const catSsRes = await app.inject({
      method: 'GET',
      url: '/api/v1/categories/cat-1/size-set',
    });
    expect(catSsRes.statusCode).toBe(200);
    expect(catSsRes.json().data.sizeSet.name).toBe('Alpha');

    const adminToken = signToken('admin-1', 'SUPER_ADMIN');
    const exportRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/reports/export',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        reportName: 'Monthly Sales',
        reportType: 'SALES',
        reportFormat: 'CSV',
      },
    });
    expect(exportRes.statusCode).toBe(201);
    const reportId = exportRes.json().data.id;

    const dlRes = await app.inject({
      method: 'GET',
      url: `/api/v1/reports/${reportId}/download`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(dlRes.statusCode).toBe(200);
    expect(dlRes.headers['content-type']).toContain('text/csv');
    expect(dlRes.body).toContain('metric,value');
  });
});
