import { ValidationPipe } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ProductStatus, SellerStatus, OrderItemStatus } from '@prisma/client';
import { AuthGuard } from '../src/auth/auth.guard';
import { RolesGuard } from '../src/auth/roles.guard';
import { PrismaService } from '../src/prisma.service';
import { ProductController } from '../src/product/product.controller';
import { ProductService } from '../src/product/product.service';
import { PaymentController } from '../src/payment/payment.controller';
import { PaymentService } from '../src/payment/payment.service';
import { SellerController } from '../src/seller/seller.controller';
import { SellerService } from '../src/seller/seller.service';
import { ReturnRefundController } from '../src/return-refund/return-refund.controller';
import { ReturnRefundService } from '../src/return-refund/return-refund.service';
import { CategoryController } from '../src/category/category.controller';
import { CategoryService } from '../src/category/category.service';
import { InventoryService } from '../src/inventory/inventory.service';
import { AuditService } from '../src/audit/audit.service';
import { StorageService } from '../src/storage/storage.service';

describe('Stage 1 Security & Route Regression HTTP Tests', () => {
  let app: NestFastifyApplication;
  let jwtService: JwtService;
  let mockPrisma: any;
  let mockAudit: any;

  beforeAll(async () => {
    jwtService = new JwtService({ secret: 'test-secret' });
    mockAudit = { logAction: jest.fn().mockResolvedValue(undefined) };

    mockPrisma = {
      $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
      session: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'sess-1',
          userId: 'user-1',
          status: 'ACTIVE',
          expiresAt: new Date(Date.now() + 60000),
        }),
      },
      sellerProfile: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      product: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      customerProfile: {
        findUnique: jest.fn(),
      },
      paymentPending: {
        findUnique: jest.fn(),
      },
      orderItem: {
        findUnique: jest.fn(),
      },
      orderItemHistory: {
        create: jest.fn(),
      },
      returnRequest: {
        create: jest.fn(),
      },
      category: {
        findUnique: jest.fn(),
      },
      sizeSet: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [
        ProductController,
        PaymentController,
        SellerController,
        ReturnRefundController,
        CategoryController,
      ],
      providers: [
        AuthGuard,
        RolesGuard,
        { provide: JwtService, useValue: jwtService },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
        { provide: InventoryService, useValue: { confirmReservation: jest.fn(), releaseReservation: jest.fn() } },
        { provide: StorageService, useValue: {} },
        ProductService,
        PaymentService,
        SellerService,
        ReturnRefundService,
        CategoryService,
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
  });

  const signToken = (sub: string, role: string) =>
    jwtService.sign({ sub, role, sessionId: 'sess-1' });

  it('blocks seller from reactivating a REMOVED_BY_ADMIN product via PATCH or activate', async () => {
    const token = signToken('seller-user-1', 'SELLER');
    mockPrisma.sellerProfile.findUnique.mockResolvedValue({
      id: 'seller-1',
      userId: 'seller-user-1',
      status: SellerStatus.APPROVED,
    });
    mockPrisma.product.findUnique.mockResolvedValue({
      id: 'prod-1',
      sellerId: 'seller-1',
      categoryId: 'cat-1',
      status: ProductStatus.REMOVED_BY_ADMIN,
    });

    const patchRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/sellers/me/products/prod-1',
      headers: { authorization: `Bearer ${token}` },
      payload: { status: ProductStatus.ACTIVE },
    });
    expect(patchRes.statusCode).toBe(403);

    const activateRes = await app.inject({
      method: 'POST',
      url: '/api/v1/sellers/me/products/prod-1/activate',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(activateRes.statusCode).toBe(403);
  });

  it('blocks IDOR on GET /api/v1/payments/:paymentReference for another customer', async () => {
    const token = signToken('cust-user-2', 'CUSTOMER');
    mockPrisma.customerProfile.findUnique.mockResolvedValue({
      id: 'cust-2',
      userId: 'cust-user-2',
    });
    mockPrisma.paymentPending.findUnique.mockResolvedValue({
      id: 'pp-1',
      paymentReference: 'PAY-123',
      customerId: 'cust-1',
      order: { id: 'ord-1', orderNumber: 'ORD-1' },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/payments/PAY-123',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('accepts gstin on PATCH /api/v1/sellers/me and blocks SUSPENDED sellers', async () => {
    const token = signToken('seller-user-1', 'SELLER');
    mockPrisma.sellerProfile.findUnique.mockResolvedValue({
      id: 'seller-1',
      userId: 'seller-user-1',
      status: SellerStatus.SUSPENDED,
    });

    const suspendedRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/sellers/me',
      headers: { authorization: `Bearer ${token}` },
      payload: { gstin: '27ABCDE1234F1Z5' },
    });
    expect(suspendedRes.statusCode).toBe(403);
  });

  it('routes POST /api/v1/orders/items/:orderItemId/returns without empty orderId 404 bug', async () => {
    const token = signToken('cust-user-1', 'CUSTOMER');
    mockPrisma.customerProfile.findUnique.mockResolvedValue({
      id: 'cust-1',
      userId: 'cust-user-1',
    });
    mockPrisma.orderItem.findUnique.mockResolvedValue({
      id: 'oi-1',
      orderId: 'ord-1',
      sellerId: 'seller-1',
      status: OrderItemStatus.DELIVERED,
      deliveredAt: new Date(),
      order: { id: 'ord-1', customerId: 'cust-1' },
      seller: { id: 'seller-1' },
      returnRequests: [],
    });
    mockPrisma.returnRequest.create.mockResolvedValue({
      id: 'ret-1',
      orderId: 'ord-1',
      orderItemId: 'oi-1',
      status: 'REQUESTED',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/orders/items/oi-1/returns',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        reason: 'Wrong size delivered',
        faultClassification: 'SELLER_FAULT',
      },
    });
    expect(res.statusCode).toBe(201);
  });

  it('correctly parses includeInactive=false on GET /api/v1/admin/size-sets', async () => {
    const token = signToken('admin-1', 'SUPER_ADMIN');
    mockPrisma.sizeSet.findMany.mockResolvedValue([]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/size-sets?includeInactive=false',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(mockPrisma.sizeSet.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true },
      }),
    );
  });
});
