# Stage 2 Implementation Plan — Core Backend Capabilities & Integrations

**Project:** Multi-Vendor Clothing Marketplace (`d:\MarketPlace\Marketplace`)  
**Source of Truth:** `docs/SRS.md` (v1.2), `docs/api/*.md`, `docs/FUNCTIONALITY_AUDIT.md`  
**Prerequisite:** Stage 1 (Security, Concurrency, Route/DTO Fixes) — Complete (27/27 non-DB Jest suites, 189/189 tests passing).

---

## Confirmed Scope & Architecture Decisions
- **Mobile App (`mobile/`):** Customer + Seller (Wishlist removed for V1).
- **Web App (`frontend/`):** Super Admin Dashboard only.
- **Backend (`backend/`):** NestJS 11 + Fastify (`rawBody: true`, port `3001`, global prefix `/api/v1`), Prisma 6 + PostgreSQL.

---

## Stage 1 Guardrails (Must Not Be Broken)
1. **Mock-Safe Prisma Guards:** Existing unit/integration tests mock `PrismaService` with in-memory `Map`s. Any new Prisma model/method calls inside existing services (`cart`, `order`, `seller`, `category`, `product`, `return-refund`, `settlement`) **must** guard optional mock methods (e.g., `if (this.prisma.platformSettings?.findFirst)`) or update affected test providers cleanly.
2. **Secondary Failure Rule (`docs/api-design.md`):** Notification/Email failures must **never** roll back primary business transactions (`order`, `payment`, `return-refund`, `settlement`, `seller`, `category`). Always wrap `NotificationService` calls in `try/catch` with logger warnings.
3. **Existing Security Fixes:** Preserve `REMOVED_BY_ADMIN` lock in `product.service.ts`, `getPaymentStatus` IDOR check & `timingSafeEqualStr` + `rawBody` in `payment.service.ts`, `SUSPENDED` seller blocks in `seller.service.ts`, and production secret checks in `auth.module.ts` & `storage.service.ts`.

---

## Stage 2 Tasks

### Task 2.1 — Admin-Configurable Shipping Settings
- **Schema (`backend/prisma/schema.prisma`):**
  - Add `PlatformSettings` model (`id`, `key` unique e.g. `'SHIPPING'`, `flatShippingFeePerSeller` Decimal(10,2) default `79.00`, `freeShippingThresholdPerSeller` Decimal(10,2) default `999.00`, `currency` String default `'INR'`, `updatedById` UUID?, `updatedAt`, `createdAt`).
  - Run `npx prisma generate` (and `npx prisma migrate dev --name add_platform_settings` if PostgreSQL is running).
- **Backend (`backend/src/order/` or dedicated `settings` service):**
  - Add `GET /api/v1/admin/settings/shipping` (`@Roles('SUPER_ADMIN', 'ADMIN')`) and `PATCH /api/v1/admin/settings/shipping` (`@Roles('SUPER_ADMIN')`, logs `AuditLog`).
  - Add `getShippingConfig()` helper (returns `{ flatFee: 79, freeThreshold: 999 }` fallback if DB row absent or mocked).
  - Replace hardcoded `79.0` / `999.0` in `cart.service.ts:11-14` and `order.service.ts:182-183` with `getShippingConfig()`.

### Task 2.2 — Admin Direct Retail (0% Commission & Category Bypass)
- **Backend (`backend/src/product/` & `backend/src/order/`):**
  - Add `POST /api/v1/admin/products` (`@Roles('SUPER_ADMIN', 'ADMIN')`) in `product.controller.ts` using `CreateProductDto`.
  - In `product.service.ts`, allow Admin to auto-create/reuse an approved `SellerProfile` linked to the Admin `userId`, and **bypass** `SellerCategory` approval checks.
  - In `order.service.ts` (checkout commission calculation), check if the product's `seller.user.role.name` (or `accountType`) is `SUPER_ADMIN` / `ADMIN`; if so, force `commissionRate = 0` and `commissionAmount = 0`.

### Task 2.3 — Wire All 11 Master Lifecycle Notifications
- **Backend (`backend/src/notification/` & domain modules):**
  - Export `NotificationService` from `NotificationModule` and import `NotificationModule` into `SellerModule`, `CategoryModule`, `OrderModule`, `PaymentModule`, `ReturnRefundModule`, and `SettlementModule` (use `@Optional()` on injected `NotificationService` in service constructors so existing isolated unit tests that don't provide `NotificationService` continue to pass).
  - Wire all 11 SRS FR-13 events:
    1. Seller approval / rejection (`seller.service.ts`)
    2. Category approval / rejection / revocation (`category.service.ts`)
    3. Order placed — customer & each affected seller (`payment.service.ts` / `order.service.ts`)
    4. Order cancelled pre-shipment (`order.service.ts`)
    5. Order shipped with courier & AWB (`order.service.ts`)
    6. Order delivered (`order.service.ts`)
    7. Return requested / approved / rejected (`return-refund.service.ts`)
    8. Refund completed (`return-refund.service.ts` / `order.service.ts`)
    9. Dispute raised — "Not received" (`order.service.ts`)
    10. Dispute resolved (`order.service.ts`)
    11. Settlement completed with bank ref (`settlement.service.ts`)

### Task 2.4 — Real Razorpay Orders & Refunds + Expired Reservation Cleanup
- **Backend (`backend/src/payment/`, `order/`, `return-refund/`):**
  - Create a lightweight Razorpay client helper using Node `fetch` / `https` (Basic Auth with `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET`).
  - When `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set, `order.service.ts` calls `POST https://api.razorpay.com/v1/orders` (amount in paise) to get a real `providerOrderReference`, and `order.service.ts` / `return-refund.service.ts` call `POST https://api.razorpay.com/v1/payments/:id/refund` with `Idempotency-Key` to create real refunds. When env vars are absent (dev/test), fall back cleanly to deterministic dev references with a warning log.
  - Add `releaseExpiredReservations()` in `payment.service.ts` / `order.service.ts` to mark expired `PENDING` `PaymentPending` records as `FAILED` and release reserved stock.

### Task 2.5 — Auth `resend-verification`, Real Email (SES/SMTP) & S3 Storage
- **Auth (`backend/src/auth/`):**
  - Add `POST /api/v1/auth/resend-verification` (`@Throttle({ auth: { limit: 3, ttl: 900000 } })`, privacy-preserving response even if email doesn't exist or is already verified).
- **Email (`backend/src/email/email.service.ts`):**
  - Fix verification/reset links to point to `FRONTEND_URL` / deep-link token flow instead of `GET /api/v1/auth/verify-email?token=...` (and HTML-escape `fullName`).
  - Support real AWS SES / SMTP transport when `EMAIL_PROVIDER=ses` or `smtp` and credentials are configured; keep logger fallback for dev/test.
- **Storage (`backend/src/storage/storage.service.ts`):**
  - Support AWS S3 (`STORAGE_PROVIDER=s3`, `AWS_S3_BUCKET`) when configured; keep local `storage_private/` fallback for dev/test.

### Task 2.6 — Public Size Sets & Real CSV/PDF Report Exports
- **Category (`backend/src/category/category.controller.ts`):**
  - Add public `GET /api/v1/size-sets` (active Size Sets + values) and `GET /api/v1/categories/:categoryId/size-set` (for mobile seller product studio).
- **Reporting (`backend/src/reporting/`):**
  - In `requestReportExport` (`POST /api/v1/admin/reports/export`), query the requested report data (`SALES`, `ADMIN_SALES`, `COMMISSION`, `SETTLEMENTS`, `SELLERS`, `PRODUCTS`, `INVENTORY`, `VERIFICATIONS`), generate a real CSV (or PDF/printable report) buffer, store it via `StorageService` (or return download stream via `GET /api/v1/reports/:reportId/download`), and save `fileKey` on `ReportMetadata`.

---

## Verification Checklist
1. `npx prisma validate` passes.
2. `npm run build` passes with 0 TypeScript errors.
3. `npx jest --runInBand --testPathIgnorePatterns=postgres-e2e.integration.spec.ts` passes all existing 27 suites + new Stage 2 unit & Fastify `inject()` HTTP tests.
4. No regressions in Stage 1 security tests (`stage1-security-routes.spec.ts`).
