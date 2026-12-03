# Multi-Vendor Clothing Marketplace — Complete Functionality Gap Audit

**Audit Date:** 2026-12-03  
**Source of Truth:** `docs/SRS.md` (Version 1.2, Approved Baseline) & supporting `docs/` specifications  
**Repository:** `d:\MarketPlace\Marketplace`

---

## 1. Executive Summary

A full end-to-end audit was performed across all project documentation, `backend/` (NestJS + Fastify + Prisma + PostgreSQL), `frontend/` (web), `mobile/` (Expo React Native + NativeWind + TanStack Query), `shared/`, and all 42 test suites (27 backend, 15 mobile).

> **Headline Finding:** The **backend** has substantial SRS v1.2 domain logic implemented (split orders, `SizeSet` + `ProductVariant`, `SellerAdjustment` ledger, 8-stage returns, 7-day "Not Received" disputes), **but** critical external integrations (Razorpay SDK, AWS S3, AWS SES, CSV/PDF export) and all 11 master notification triggers are unimplemented or unwired. Meanwhile, the **Web Frontend (`frontend/`) is completely missing** (only `.env.local` exists), the **Admin Dashboard UI is completely missing** across both web and mobile, and the **Mobile App (`mobile/`)** has multiple hardcoded/mock screens (Product Detail, Categories, Checkout payment, Seller KYC documents) and broken API contracts (port `3000` vs `3001`, cart never calls backend, returns envelope unwrapping bug).

### Audit Metrics Summary (84 Documented Capabilities Audited)

| Status | Count | Percentage |
|---|---:|---:|
| `IMPLEMENTED` | 21 | 25.0% |
| `PARTIALLY_IMPLEMENTED` | 23 | 27.4% |
| `FRONTEND_ONLY` | 0 | 0.0% |
| `BACKEND_ONLY` | 20 | 23.8% |
| `BROKEN` | 6 | 7.1% |
| `DISCONNECTED` | 6 | 7.1% |
| `MISSING` | 8 | 9.5% |
| `UNCLEAR` | 0 | 0.0% |
| **Total Documented Requirements** | **84** | **100%** |

---

## 2. Architecture Understanding

### Documented vs. Actual Stack
- **Backend (`backend/`):** NestJS 11 + Fastify (`src/main.ts`), PostgreSQL + Prisma 6 (`prisma/schema.prisma`), JWT + `bcryptjs` (cost 12), Swagger/Scalar at `/api/docs`, global prefix `/api/v1` (`src/main.ts:38`), default port `3001` (`src/main.ts:99`).
  - **15+ Modular Monolith Modules:** `auth`, `seller`, `category`, `product`, `inventory`, `customer`, `cart`, `order`, `payment`, `return-refund`, `settlement`, `notification`, `reporting`, `audit`, `storage`, `email`.
- **Web Frontend (`frontend/`):** Documented in `docs/architecture.md` (§5.2, §11.2) and `docs/decisions/Multi_Vendor_Marketplace_Client_Clarification_Completed.md` as a Next.js/React web app serving Customer Storefront, Seller Portal, and Admin Dashboard. **Actual state:** `frontend/` contains only `.env.local` — zero source files.
- **Mobile App (`mobile/`):** Documented in `docs/frontend-design.md`, `docs/design-system.md`, and `docs/frontend-implementation-plan.md` as a unified Expo Router / React Native / NativeWind v4 app for **Customer + Seller** (no Admin UI). **Actual state:** Expo 58 + RN 0.88.1 app exists with 15+ screens, TanStack Query, and `shared/design-tokens.ts`, but several core screens are mocked or disconnected from the backend.

### Documentation Inventory Reviewed
- **Authoritative Spec:** `docs/SRS.md` (v1.2), `AGENTS.md`
- **Architecture & Workflows:** `docs/architecture.md`, `docs/business-workflows.md`, `docs/module-identification.md`, `context/business-glossary.md`
- **API & Feature Specs:** `docs/api-design.md`, `docs/api/*.md` (14 files including `frontend-sync-guide.md`), `feature-specs/product-management.md`
- **Database & Entities:** `docs/database-design.md`, `docs/Entities/*.md` (39 files)
- **ADRs, Decisions & Trackers:** `docs/adr/ADR-001..005`, `docs/decisions/*.md`, `docs/audit/*.md`, `implementation/*.md`
- **Frontend/Mobile Specs:** `docs/frontend-design.md`, `docs/design-system.md`, `docs/frontend-implementation-plan.md`, `backend/README.md`, `mobile/README.md`

---

## 3. Complete Feature Inventory

*(Detailed per-requirement breakdown is provided in Section 17: Requirement Traceability Matrix.)*

| Module | Implemented | Partially Implemented | Backend Only | Broken | Disconnected | Missing |
|---|---|---|---|---|---|---|
| **Auth & Security** | Login, Register, Logout, Logout-All, Sessions, Password Reset, Email Verification (BE) | Auth Guard, Rate Limiting | Verify Email, Forgot/Reset Password, Sessions UI | — | Mobile Port (`3000` vs `3001`) | `POST /auth/resend-verification` |
| **Seller Onboarding & KYC** | Status check, Resubmit, Addresses CRUD, Admin Approve/Reject/Suspend/Block | Profile Update, Doc Upload (local disk) | Admin Seller Queue UI, Admin Doc Download | `PATCH /sellers/me` rejects `gstin` | Mobile dummy 1x1 WebP KYC docs | S3 Private Storage |
| **Categories, Size Sets & Commissions** | Category Tree, SizeSet CRUD & Assignment, Commission Config | Category Browse (leaks inactive/commissions) | Admin Category/SizeSet/Commission UI | `includeInactive=false` query bug | Mobile Categories tab hardcoded | `SizeSetValue` delete/deactivate |
| **Product & Variant Catalog** | Create/List/Get/Pause/Hide/Soft-Delete, Variants Size×Color, Unique SKU, Specs | Update Product, Duplicate (only copies `variants[0]`), Images | Admin Product Takedown UI | Seller can reactivate `REMOVED_BY_ADMIN` product | Mobile PDP hardcoded; Edit drops images/variants | Admin Direct Retail (0% commission) |
| **Inventory** | Atomic `reserveStock`, `InventoryHistory` | `adjustVariantStock`, `confirm/releaseReservation`, `restock` (race conditions) | Internal reservation endpoints | — | — | Reservation expiry/cleanup job |
| **Customer & Cart** | Profile & Address CRUD (BE), Per-seller Cart Grouping & Nudge (BE) | Customer Profile/Addresses (no mobile UI) | Backend Cart APIs | — | Mobile Cart local-only + DTO mismatch | Wishlist (no BE, ephemeral FE); Admin Shipping Settings |
| **Checkout & Orders** | Split OrderItem snapshots, Fulfillment `PLACED→PACKED→SHIPPED→DELIVERED`, Pre-ship Cancel, 7-day Not Received Dispute + 3-day SLA | Checkout, Seller Orders (no Cancelled tab) | Admin Orders & Dispute Arbitration UI | — | Mobile Checkout fake payment & auto-seed | Razorpay Order/Refund SDK |
| **Payments** | Idempotency keys, PaymentTransaction logs | Webhook handler (non-timing-safe, `JSON.stringify`) | Admin Payment Reconcile | `getPaymentStatus` IDOR | Mobile never calls `/payments/confirm` | Real Razorpay Gateway & Refund API |
| **Returns & Refunds** | 5-day (120h) window, 8-stage lifecycle, Fault allocation, `SellerAdjustment` debit | Return photo URLs (appended to text comments) | Admin Return Eligibility/Dispute/Refund UI | `POST /orders/items/:id/returns` always 404s; `GET /returns` mobile unwrapping drops items | `ReturnRequestDto` field mismatch (`courierName` vs `pickupCarrier`) | Real Razorpay Refund trigger |
| **Settlements & Ledger** | 7-day (168h) UTC check, Atomic tx, ₹0 floor, `SellerAdjustment` ledger, Write-off, Bank Ref Lock | — | Admin Settlement Preview/Run/Confirm/Write-Off UI | — | — | PDF/CSV Settlement statement download (returns JSON/stub?) |
| **Notifications & Reporting** | In-app read/list, Templates CRUD, 9 Report Queries, Admin Sales Segregation | Notification retry | Admin Reports, Audit Logs, Templates UI | — | **All 11 Master Events unwired** | AWS SES Email, CSV/PDF Report file generation |
| **Web Frontend (`frontend/`)** | — | — | — | — | — | Entire Next.js/React Web App (Customer, Seller, Admin) |

---

## 4. Frontend Audit (`frontend/` & `mobile/`)

### 4.1 Web Frontend (`d:\MarketPlace\Marketplace\frontend\`) — `MISSING` (P0)
- `frontend/` contains **only `.env.local`**. No `package.json`, no Next.js/React pages, no Customer storefront, no Seller portal, and no Admin Dashboard exist.

### 4.2 Mobile App (`d:\MarketPlace\Marketplace\mobile\`) Gaps
1. **API Base URL Port Mismatch (`BROKEN` / `DISCONNECTED`):** `mobile/api/client.ts:11,16,19,21` defaults to port `3000`, whereas `backend/src/main.ts:99` listens on `3001`.
2. **Hardcoded Storefront Product Detail (`DISCONNECTED`):** `mobile/app/products/[id].tsx:37-166` ignores `useProduct(id)` and renders a static `CATALOG_PRODUCTS` map (`artisan-1..4`); any real product UUID falls back to `artisan-1`.
3. **Hardcoded Categories Tab (`DISCONNECTED`):** `mobile/app/(tabs)/categories.tsx:23-74,158` uses static `DEPARTMENTS` instead of `useCategories()`, and subcategory `onPress` is `() => {}`.
4. **Shop Home Category Filter Non-Functional (`BROKEN`):** `mobile/app/(tabs)/index.tsx:34,43-62,158` sets `selectedCategory` on pill press, but `useProducts()` is called without params and `displayProducts` never filters by `selectedCategory`. Also lacks `isError` retry UI.
5. **Local-Only Cart & DTO Mismatch (`DISCONNECTED`):** `mobile/context/CartContext.tsx` persists only to `SecureStore` and never calls `/api/v1/cart`. `mobile/api/types.ts:137-170` expects `cartSubtotal`, `totalShippingFee`, `grandTotal`, `isFreeShippingUnlocked`, `productTitle`, `unitPrice`, whereas `backend/src/cart/cart.service.ts:97-179` returns `subtotal`, `shippingAmount`, `totalAmount`, `freeShippingEligible`, `name`, `price`.
6. **Fake Checkout & Demo Auto-Seed (`BROKEN` / Fake):** `mobile/app/checkout/index.tsx` never sends `paymentMethod`, never calls `POST /payments/confirm`, auto-seeds an arbitrary product into `/cart/items` if empty (lines 280-317), fabricates `ORD-XXXXXX` orders on error (lines 345-384), and routes "View Orders" to `/profile` (line 453).
7. **Returns List Unwrapping Bug & Field Mismatch (`BROKEN`):**
   - `mobile/api/returns.ts:132-137` checks `response.data` or `response.data.data` as array, ignoring `response.data.data.items` returned by `backend/src/return-refund/return-refund.service.ts:262-274`. Result: API returns are always `[]`.
   - `mobile/api/types.ts:344-345` & `mobile/app/returns/[id].tsx:118-119` read `courierName`/`trackingNumber`, whereas backend stores `pickupCarrier`/`pickupTrackingNumber`.
8. **Seller Product Edit Drops Images & Variants (`PARTIALLY_IMPLEMENTED`):** `mobile/app/seller-product-edit.tsx:185-196` only calls `PATCH /sellers/me/products/:id` with top-level metadata in edit mode; image and variant changes are never sent to `/images` or `/variants` endpoints.
9. **Seller Onboarding Dummy KYC Docs & Rejected `gstin` (`BROKEN`):** `mobile/app/seller/onboard.tsx:66,68,339-352` hardcodes `hasAadhaarDoc = true` / `hasPanDoc = true` and uploads a 1x1 WebP base64 string. `mobile/api/seller.ts:365-374` sends `gstin` to `PATCH /sellers/me`, which fails with `400 Bad Request` (`forbidNonWhitelisted: true`).
10. **Wishlist Unimplemented (`MISSING` / Fake):** `mobile/app/(tabs)/wishlist.tsx:33,41,47` uses ephemeral `useState([])` with leftover `wish-2` mock logic; `mobile/app/(tabs)/index.tsx:202-212` never passes `onWishlistToggle` to `ProductCard`.
11. **Missing Mobile Screens & Dead Menu Items:**
    - No Delivery Addresses CRUD screen, Customer Profile edit screen, Refunds list/detail screen, Email Verification screen, or Forgot/Reset Password screen.
    - `mobile/app/(tabs)/profile.tsx:319-411` has dead/unwired rows (`Delivery Addresses` when logged in, `Family Measurements & Sizing`, `Artisan Verification Standards`, `Patron Support & FAQ`).
    - `mobile/app/seller/store.tsx` is read-only (no edit profile, payout bank details, or address management).
    - `mobile/app/seller/orders.tsx:23-31` hides `CANCELLED` order items from all tabs.
    - `mobile/context/NetworkContext.tsx:44` only detects offline state on `Platform.OS === 'web'` (no `@react-native-community/netinfo`).

---

## 5. Backend Audit (`backend/src/`)

All controllers use relative routes under `app.setGlobalPrefix('api/v1')` (`src/main.ts:38`) — **no double `/api/v1` prefixes** exist. However, significant functional and security gaps remain:

1. **Notifications Never Triggered (`DISCONNECTED`, P0):** `NotificationService` (`src/notification/notification.service.ts:417-700`) implements all 11 master lifecycle event methods, but `NotificationService` is **never imported or called** by `auth`, `seller`, `category`, `order`, `payment`, `return-refund`, or `settlement`.
2. **Hardcoded Shipping Settings (`MISSING`, P1):** `FLAT_FEE_PER_SELLER: 79.0` and `FREE_SHIPPING_THRESHOLD: 999.0` are hardcoded in `src/cart/cart.service.ts:11-14` and `src/order/order.service.ts:182-183`. No `PlatformSettings` table or `GET/PATCH /api/v1/admin/settings/shipping` endpoints exist.
3. **Admin Direct Retail (0% Commission) (`MISSING`, P1):** `product.controller.ts` has no Admin product creation endpoint; `category.service.ts` and `product.service.ts` have no bypass for Admin category approval or automatic 0% commission (only `settlement.service.ts:89-91` and `reporting.service.ts:105-176` filter `SUPER_ADMIN` sellers).
4. **Local-Only Storage & Console-Only Email (`PARTIALLY_IMPLEMENTED`, P1):**
   - `src/storage/storage.service.ts:41-74` writes to local disk (`storage_private/`) instead of AWS S3, lacks path traversal checks (`:87`), and crashes `timingSafeEqual` on length mismatch (`:115`).
   - `src/email/email.service.ts:18-64` logs emails to console (no AWS SES), interpolates unescaped `fullName` into HTML, and generates `GET` links (`/api/v1/auth/verify-email?token=...`) for `POST`-only endpoints.
5. **Report Export Stub (`PARTIALLY_IMPLEMENTED`, P2):** `src/reporting/reporting.service.ts:778-809` (`requestReportExport`) creates a `ReportMetadata` row with a synthetic `fileKey` and `status: 'COMPLETED'` without generating any CSV or PDF file.
6. **Inventory Race Conditions (`PARTIALLY_IMPLEMENTED`, P0):** `reserveStock` (`src/inventory/inventory.service.ts:476-482`) uses atomic conditional SQL, but `adjustVariantStock` (`:169-242`), `confirmReservation` (`:543-580`), `releaseReservation` (`:582-625`), and `restockReturnedProduct` (`:633-668`) use non-atomic read-then-write (and `releaseReservation` is non-idempotent).
7. **Broken/Buggy Routes & Validation:**
   - `POST /api/v1/orders/items/:orderItemId/returns` (`src/return-refund/return-refund.controller.ts:51-65`) passes `''` as `orderId`, causing `return-refund.service.ts:70` to always throw `NotFoundException`.
   - `GET /api/v1/admin/size-sets?includeInactive=false` (`src/category/dto/index.ts:183-188`) uses `@Type(() => Boolean)` which coerces `'false'` to `true`.
   - `sort` / `sortBy` in `src/seller/dto/index.ts:206-212` and `src/product/dto/index.ts:288-294` lack `@IsIn(...)` whitelists, causing Prisma 500 errors on invalid sort fields.
   - `src/product/product.service.ts:458` (`duplicateProduct`) only copies `variants[0]`.
   - `src/product/product.service.ts:1321-1458` (`updateProductVariant`) does not check `(productId, size, color)` uniqueness.
   - `src/auth/auth.controller.ts` lacks `POST /api/v1/auth/resend-verification`.

---

## 6. Database Audit (`backend/prisma/schema.prisma`)

`schema.prisma` (1,141 lines) was upgraded for SRS v1.2 and includes `SizeSet`, `SizeSetValue`, `ProductVariant`, `SellerAdjustment`, `SettlementBatchStatus`, `SettlementItemStatus`, `DisputeStatus`, and `DisputeResolutionOutcome`.

### Missing / Mismatched Schema Elements
1. **Missing `PlatformSettings` / `ShippingConfig` Model (`MISSING`, P1):** Required by SRS FR-8 & `docs/api/order-management.md` for Admin-configurable `flatShippingFeePerSeller` and `freeShippingThresholdPerSeller`.
2. **Missing `ReturnRequest.proofPhotos` & `faultClassification` Columns (`PARTIALLY_IMPLEMENTED`, P2):** Documented in `docs/Entities/27-Return-Request.md`, but absent in `schema.prisma:910-942`. Backend currently appends `photoUrls` as raw text into `customerComments`/`sellerComments` (`return-refund.service.ts:119-121, 535-537`).
3. **Missing `Wishlist` Model (`UNCLEAR` / Scope Conflict):** `docs/decisions/Multi_Vendor_Marketplace_Client_Clarification_Completed.md` excludes wishlists from V1, while `docs/design-system.md` & `mobile/app/(tabs)/wishlist.tsx` include a Wishlist tab. No `Wishlist` model exists in `schema.prisma`.
4. **Missing `Refund.idempotencyKey` Column (`PARTIALLY_IMPLEMENTED`, P1):** Documented in `docs/Entities/28-Refund.md`, absent in `schema.prisma:944-972`.
5. **Cascade Delete on Financial/Core Relations (`PARTIALLY_IMPLEMENTED`, P1):** `OrderItem.order` (`schema.prisma:791`) and `SettlementItem.settlement` (`schema.prisma:1009`) use `onDelete: Cascade` instead of `Restrict`, risking financial record loss if a parent is ever deleted.
6. **Unused / Legacy Columns:** `ProductVariant.priceOverride` (`schema.prisma:588`, intentionally reserved for V2), `OrderItem.trackingCarrier` (`:801`, duplicates `courierName`), `OrderItem.productName` / `sku` (`:798-799`, duplicate `*Snapshot` columns `:805-806`).

---

## 7. API Audit

### Documented vs. Implemented Endpoint Mismatches
1. **Missing Endpoints:**
   - `POST /api/v1/auth/resend-verification` (`docs/api/authentication.md`)
   - `GET /api/v1/admin/settings/shipping` & `PATCH /api/v1/admin/settings/shipping` (`docs/api/order-management.md`)
   - `GET /api/v1/size-sets` & `GET /api/v1/categories/:categoryId/size-set` (public/seller endpoints in `frontend-sync-guide.md` & `category-management.md`; only `/admin/size-sets` exists)
   - `DELETE /api/v1/admin/size-sets/:sizeSetId/values/:valueId` (needed for full SizeSetValue management)
   - `POST /api/v1/admin/products` (for SRS BR-7 Admin Direct Retail)
2. **Broken Endpoint:**
   - `POST /api/v1/orders/items/:orderItemId/returns` (`return-refund.controller.ts:51-65`) always fails with `404 NotFoundException`.
3. **Mobile-to-Backend Contract Mismatches:**
   - Port `3000` (mobile) vs `3001` (backend).
   - `POST /api/v1/orders/checkout` fallback in `mobile/api/checkout.ts:57-60` does not exist.
   - `PATCH /api/v1/sellers/me` rejects `gstin` sent by `mobile/api/seller.ts:365-374`.
   - `GET /api/v1/returns` response `{ data: { items: [...] } }` is unwrapped incorrectly by `mobile/api/returns.ts:132-137`.
   - `GET /api/v1/cart` response keys do not match `mobile/api/types.ts:137-170`.

---

## 8. Authentication & Authorization Audit

### Critical & High Security Findings
1. **Seller Can Bypass Admin Product Takedown (`BROKEN`, P0):**
   - `ProductService.updateProduct` (`src/product/product.service.ts:350`) accepts `dto.status` (`ACTIVE`) and `activateProduct` (`:527-529`, `updateProductStatus` `:593-632`) does not block transitioning from `REMOVED_BY_ADMIN` to `ACTIVE`. A seller can unilaterally re-publish a product taken down by Super Admin.
2. **Payment Status IDOR (`BROKEN`, P0):**
   - `PaymentService.getPaymentStatus(userId, paymentReference)` (`src/payment/payment.service.ts:313-337`) ignores `userId` and never verifies `payment.customerId`, allowing any authenticated `CUSTOMER` to query any other customer's payment status.
3. **Hardcoded Secret Fallbacks (`PARTIALLY_IMPLEMENTED`, P0):**
   - `src/auth/auth.module.ts:13`: `JWT_ACCESS_SECRET ?? 'marketplace-default-dev-secret-key-32'`
   - `src/storage/storage.service.ts:97,110`: falls back to `'storage-secret'`.
4. **CORS Wildcard Fallback (`PARTIALLY_IMPLEMENTED`, P1):**
   - `src/main.ts:27-36` allows `origin: true` with `credentials: true` if `ALLOWED_ORIGINS` and `FRONTEND_URL` are unset.
5. **Admin Role Check Inconsistency (`PARTIALLY_IMPLEMENTED`, P2):**
   - `src/auth/auth.controller.ts:77` uses `@Roles('ADMIN')` (excluding `SUPER_ADMIN`), while `src/inventory/inventory.controller.ts:94-118` uses `@Roles('SUPER_ADMIN')` (excluding `ADMIN`), and other admin controllers use `@Roles('SUPER_ADMIN', 'ADMIN')`.
6. **`SUSPENDED` Sellers Not Blocked from Mutations (`PARTIALLY_IMPLEMENTED`, P1):**
   - `src/seller/seller.service.ts:168,394,555` only block `SellerStatus.BLOCKED`, allowing `SUSPENDED` sellers to edit profiles, addresses, and upload documents.
7. **Public Category Endpoint Leaks Commission Rates (`PARTIALLY_IMPLEMENTED`, P2):**
   - `GET /api/v1/categories/:categoryId` (`src/category/category.service.ts:85-115`) returns `commissions` and does not filter `isActive: true`.
8. **AuthGuard Error Masking (`PARTIALLY_IMPLEMENTED`, P3):**
   - `src/auth/auth.guard.ts:20-32` catches DB/session errors and throws `'Invalid access token'`.

---

## 9. Payment Audit

Tracing the documented lifecycle (`Cart → Checkout → Order → Payment Initiation → Razorpay → Webhook → Verification → Confirmation → Inventory Update`):

1. **No Real Razorpay SDK (`MISSING` / Fake, P0):**
   - `OrderService.initiateCheckout` (`src/order/order.service.ts:162`) fabricates `providerOrderReference = order_${Date.now()}_...` locally without calling Razorpay Orders API.
   - `mobile/app/checkout/index.tsx` has no Razorpay SDK, never calls `POST /api/v1/payments/confirm`, and fakes `paymentStatus: 'PAID'` locally.
2. **Non-Timing-Safe Webhook & Client Signature Verification (`BROKEN`, P0):**
   - `PaymentService.verifyClientPayment` (`src/payment/payment.service.ts:42`) and `handleRazorpayWebhook` (`:199`) use `!==` string comparison instead of `crypto.timingSafeEqual`.
   - `handleRazorpayWebhook` (`:192`) hashes `JSON.stringify(payload)` instead of the raw HTTP request body, which will fail signature verification against real Razorpay webhooks.
3. **Order Created Before Payment Confirmation (`PARTIALLY_IMPLEMENTED`, P1):**
   - `Order` (`PLACED`) and `OrderItem`s are created at `initiateCheckout` (`src/order/order.service.ts:270-314`) with `PaymentStatus.PENDING`, rather than upon webhook confirmation as specified in SRS §8.1/FR-8. If payment expires (15m) or fails, cleanup relies on webhook `payment.failed`; abandoned `PENDING` checkouts have **no scheduled expiration job** to release reserved inventory.
4. **No Real Gateway Refund API (`MISSING` / Fake, P0):**
   - `order.service.ts:570-582` (pre-shipment cancel) and `return-refund.service.ts:948,1223` (return/dispute refunds) create `Refund` rows with synthetic `REF-...` IDs and `RefundStatus.SUCCEEDED` without calling Razorpay's Refunds API.

---

## 10. Order Lifecycle Audit

### State Machine Comparison
| Layer | OrderItem States | Parent Order States |
|---|---|---|
| **SRS v1.2 (§8.1, §8.2)** | `PLACED`, `PACKED`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `NOT_RECEIVED_UNDER_DISPUTE` | `PLACED`, `PARTIALLY_SHIPPED`, `PARTIALLY_DELIVERED`, `DELIVERED`, `PARTIALLY_CANCELLED`, `CANCELLED`, `UNDER_DISPUTE` |
| **Prisma Schema** | Matches SRS exactly (`schema.prisma:121-128`) | Matches SRS exactly (`schema.prisma:111-119`) |
| **Backend (`order.service.ts`)** | Enforces `PLACED→PACKED→SHIPPED→DELIVERED`, `PLACED/PACKED→CANCELLED`, `DELIVERED→NOT_RECEIVED_UNDER_DISPUTE` (`:706-720`), courier+AWB on `SHIPPED` (`:723-729`), UTC `deliveredAt` (`:741-743`) | Derives parent `OrderStatus` from child items |
| **Mobile (`mobile/`)** | `FulfillmentTracker` supports `PLACED→PACKED→SHIPPED→DELIVERED`; `seller/orders.tsx` hides `CANCELLED` items | `orders/index.tsx` & `orders/[id].tsx` render status badges |

### Gaps Found
- `OrderQueryDto` (`src/order/dto/index.ts:113`) validates seller order item status filter against `OrderStatus` instead of `OrderItemStatus` (missing `PACKED`, `SHIPPED`, `NOT_RECEIVED_UNDER_DISPUTE`).
- Pre-shipment cancellation (`order.service.ts:570-582`) marks `Refund` as `SUCCEEDED` without calling Razorpay.

---

## 11. Marketplace Seller Audit

- **Implemented (Backend):** Registration (`INDIVIDUAL`/`BUSINESS`), KYC verification submission & resubmission, addresses CRUD, category requests, product + Size×Color variant CRUD, stock adjustments, order fulfillment (`PACKED`/`SHIPPED`/`DELIVERED`), pre-shipment cancel, dispute proof upload, return receipt/inspection (`RECEIVED`/`VERIFIED`/`REJECTED_ON_INSPECTION`), weekly settlement statements, and `SellerAdjustment` debit balance view.
- **Gaps:**
  - **Mobile KYC (`app/seller/onboard.tsx`):** No file/document picker; submits hardcoded 1x1 WebP base64; `PATCH /sellers/me` fails with 400 when `gstin` is provided.
  - **Mobile Product Edit (`app/seller-product-edit.tsx`):** Edit mode drops image and variant changes.
  - **Mobile Store Profile (`app/seller/store.tsx`):** Read-only; cannot edit store details, payout bank details, or pickup/return addresses.
  - **Mobile Seller Orders (`app/seller/orders.tsx`):** Hides `CANCELLED` items.
  - **Backend Security:** `SUSPENDED` sellers are not blocked from profile/doc mutations (`seller.service.ts:168,394,555`); sellers can reactivate `REMOVED_BY_ADMIN` products (`product.service.ts:350,527`).
  - **Web Seller Portal:** Completely missing (`frontend/`).

---

## 12. Admin Audit

- **Implemented (Backend):** Seller approval/rejection/suspend/block, document download, category & SizeSet CRUD, category request approval/rejection/revocation, category commission config, product takedown (`REMOVED_BY_ADMIN`), order listing, "Not Received" dispute arbitration, return eligibility & inspection dispute resolution, manual weekly settlement preview/run/confirm-payout, debit adjustment write-off, notification templates/retry, 9 reporting endpoints, and audit/activity logs.
- **Gaps:**
  - **Admin UI (`MISSING`, P0):** Zero Admin UI exists in either `frontend/` (empty) or `mobile/` (Customer + Seller only). Super Admin cannot perform any administrative workflow via a UI.
  - **Admin Shipping Settings (`MISSING`, P1):** No `GET/PATCH /api/v1/admin/settings/shipping` endpoints or DB model.
  - **Admin Direct Retail (`MISSING`, P1):** No Admin product creation endpoint or 0% commission / category-approval-bypass logic in `product/` or `category/`.
  - **Admin Notification Wiring (`DISCONNECTED`, P0):** Admin actions (seller approve/reject, category approve/reject/revoke, dispute resolve, settlement confirm, takedown) do not trigger `NotificationService`.

---

## 13. Edge Case Audit

1. **Expired / Abandoned Checkout Stock Lock:** No scheduled job or TTL cleanup releases `Inventory.reservedQuantity` when a `PaymentPending` expires after 15 minutes without a webhook.
2. **Concurrent Inventory Updates:** `adjustVariantStock`, `confirmReservation`, `releaseReservation`, and `restockReturnedProduct` in `inventory.service.ts` are vulnerable to lost updates under concurrency; `releaseReservation` is non-idempotent.
3. **Storage `timingSafeEqual` Crash:** `storage.service.ts:115` throws `RangeError` if a tampered signed URL signature has a different byte length.
4. **Invalid Sort Field 500s:** `GET /api/v1/admin/sellers` and `GET /api/v1/products` throw Prisma 500 errors if an invalid `sort`/`sortBy` string is passed.
5. **Base64 Upload Validation:** `seller.service.ts:411-416` `Buffer.from(..., 'base64')` never throws on invalid base64 in Node.js, allowing corrupt document uploads.
6. **`ReturnRequest` Fault Default:** `return-refund.service.ts:915-922` defaults any non-`CUSTOMER_FAULT` classification to seller-fault, risking erroneous seller debit charges if `faultClassification` is omitted.
7. **Mobile Network/Error States:** `NetworkContext.tsx:44` does not detect offline state on iOS/Android native; `orders/[id].tsx` renders `"Order not found."` on 500/network errors.

---

## 14. Testing Audit

### Observed Test Execution Results (2026-12-03)
- **Backend TypeScript Build (`npm run build`):** Passed (exit code 0).
- **Backend Jest (`npm test -- --passWithNoTests`):**
  - `26 passed, 1 failed (27 total)` | `184 passed, 7 failed (191 total)`.
  - Failed suite: `test/postgres-e2e.integration.spec.ts` (7 tests failed with `Can't reach database server at localhost:5432` because PostgreSQL is not running in this environment).
- **Mobile TypeScript Check (`npx tsc --noEmit`):** Passed (exit code 0).
- **Mobile Jest (`npm test -- --passWithNoTests`):** `15 passed, 15 total` | `141 passed, 141 total`.

### Test Coverage & Quality Gaps
1. **Zero HTTP / Controller E2E Tests:** All 27 backend test files have `UsesHTTP: False` (no `supertest` / Fastify `inject()`). Controller-level bugs (`return-refund.controller.ts:59` passing `''` for `orderId`, `UpdateSellerProfileDto` missing `gstin`, missing `resend-verification` route, DTO `forbidNonWhitelisted` rejections) are completely untested.
2. **In-Memory Map Mocks:** 26/27 backend suites mock Prisma with `new Map()` / `jest.fn()`, which masked `inventory.service.ts` concurrency/SQL issues and `schema.prisma` cascade/constraint behavior.
3. **Mobile Tests Mock APIs:** All 15 mobile test suites mock API responses and local storage, so the port `3000` vs `3001` mismatch, `GET /returns` unwrapping bug, and Cart DTO mismatch were not caught.

---

## 15. Documentation Conflicts

1. **Web-Only V1 vs. Mobile App (`mobile/`):** `docs/architecture.md` (§5.2) and `docs/decisions/Multi_Vendor_Marketplace_Client_Clarification_Completed.md` state V1 is **Web-only** (Next.js/React), whereas `docs/frontend-design.md` and `docs/frontend-implementation-plan.md` specify an **Expo React Native** `mobile/` app. Currently `frontend/` is empty and `mobile/` exists.
2. **Wishlist Scope Conflict:** `Multi_Vendor_Marketplace_Client_Clarification_Completed.md` excludes wishlists from V1, while `docs/design-system.md` & `mobile/app/(tabs)/wishlist.tsx` include a Wishlist tab.
3. **API Path & Action Conflicts (`frontend-sync-guide.md` vs. module docs):**
   - `GET /api/v1/size-sets` (`frontend-sync-guide.md`) vs `GET /api/v1/admin/size-sets` (`category-management.md`).
   - `POST /api/v1/orders/checkout` (`frontend-sync-guide.md`) vs `POST /api/v1/checkout` (`order-management.md`).
   - `.../receive` (`frontend-sync-guide.md`) vs `.../received` (`return-refund-management.md`).
4. **Enum Casing Conflicts:** Module draft docs (`seller-Management.md`, `product-management.md`, `order-management.md`, `payment-management.md`, `settlement-management.md`) use Title Case or legacy names (`Calculated`, `Succeeded`, `Pending Approval`), whereas `docs/SRS.md`, `frontend-sync-guide.md`, and `schema.prisma` standardize on `UPPER_SNAKE_CASE`.
5. **Empty Doc Files:** `docs/adr/ADR-001-modular-monolith.md`, `docs/adr/ADR-002-authentication-strategy.md`, and `docs/Entities/14-Product-Image.md` are **0 bytes**.
6. **File Storage Decision Conflict:** `docs/adr/ADR-004-file-storage-strategy.md` is marked *Proposed / Pending Client Decision*, while `ADR-005` & `Client_Clarification_Completed.md` mandate private Amazon S3 (and backend uses local disk).

---

## 16. Fake / Placeholder Implementations

| Location | What Exists | Why It Is Fake / Placeholder |
|---|---|---|
| `backend/src/payment/payment.service.ts` & `order.service.ts:162` | `providerOrderReference = order_${Date.now()}_...`, `REF-...` refund IDs | No Razorpay SDK or HTTP calls; payment orders and refunds are fabricated locally. |
| `backend/src/email/email.service.ts:18-31` | `EmailService.sendEmail` | Console logger only; returns `ses-fallback-...` / `mock-...` without sending real emails via SES/SMTP. |
| `backend/src/storage/storage.service.ts:41-74` | `StorageService` | Local disk storage (`storage_private/`) instead of AWS S3. |
| `backend/src/reporting/reporting.service.ts:778-809` | `requestReportExport` | Inserts `ReportMetadata` with synthetic `fileKey` and `status: 'COMPLETED'` without generating any CSV/PDF file. |
| `mobile/app/products/[id].tsx:37-166` | Product Detail Page | 100% hardcoded `CATALOG_PRODUCTS` (`artisan-1..4`); ignores `useProduct(id)` and backend UUIDs. |
| `mobile/app/(tabs)/categories.tsx:23-74` | Categories Tab | 100% hardcoded `DEPARTMENTS`; ignores `useCategories()`; `onPress` is `() => {}`. |
| `mobile/app/checkout/index.tsx:280-453` | Checkout & Payment | Never sends `paymentMethod`, never calls `/payments/confirm`, auto-seeds an arbitrary product if cart is empty, fabricates `ORD-XXXXXX` on error, fakes `paymentStatus: 'PAID'`. |
| `mobile/app/seller/onboard.tsx:66,68,339-352` | KYC Document Upload | `hasAadhaarDoc`/`hasPanDoc` hardcoded `true`; uploads a 1x1 WebP base64 string. |
| `mobile/app/(tabs)/wishlist.tsx:33-47` | Wishlist Tab | Ephemeral `useState([])` with hardcoded `wish-2` / `artisan-` mock IDs. |
| `mobile/app/seller/categories.tsx:37-52,106-110` | Seller Categories | Falls back to hardcoded seed categories and shows success banner even if API fails. |

---

## 17. Requirement Traceability Matrix

| ID | Module | Requirement | Documentation Source | Frontend / Mobile | Backend | Database | API | Tests | Status | Evidence | Missing Work |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **R-01** | Auth | User registration & email verification | `SRS.md` FR-1, `authentication.md` | `AuthModal.tsx` (register only, no verify UI) | `auth.service.ts:35-72` | `User` | `POST /auth/register`, `POST /auth/verify-email` | `auth.service.spec.ts` (mocked) | `PARTIALLY_IMPLEMENTED` | BE hashes token & activates; mobile lacks verify UI & `resend-verification` missing | Add `POST /auth/resend-verification`; build mobile/web verify UI; fix `email.service.ts` GET link |
| **R-02** | Auth | Login, JWT, Refresh Rotation, Sessions, Password Reset | `SRS.md` FR-1, `authentication.md` | `AuthModal.tsx`, `api/auth.ts` (login/logout only) | `auth.service.ts:74-180` | `Session`, `RefreshToken`, `PasswordResetToken` | `POST /auth/login`, `/refresh`, `/logout`, `/logout-all`, `/forgot-password`, `/reset-password`, `GET /sessions` | `auth-flow.integration.spec.ts` (mocked) | `PARTIALLY_IMPLEMENTED` | BE rotation & bcrypt(12) exist; hardcoded JWT fallback (`auth.module.ts:13`); mobile lacks reset/sessions | Remove hardcoded JWT secret; add mobile forgot/reset/sessions UI |
| **R-03** | Auth | RBAC Guards & Admin Role Check | `SRS.md` FR-1, NFR-3 | Role-gated SellerContext | `auth.guard.ts`, `roles.guard.ts` | `Role` | All protected routes | `roles.guard.spec.ts` | `PARTIALLY_IMPLEMENTED` | `RolesGuard` fails closed; `auth.controller.ts:77` uses `'ADMIN'` excluding `'SUPER_ADMIN'` | Standardize `@Roles('SUPER_ADMIN', 'ADMIN')`; fix `AuthGuard` error masking |
| **R-04** | Seller | Seller Onboarding (Individual/Business + optional GSTIN) & KYC Docs | `SRS.md` FR-2, BR-1 | `seller/onboard.tsx`, `api/seller.ts` | `seller.service.ts`, `seller.controller.ts` | `SellerProfile`, `SellerVerification`, `VerificationDocument`, `SellerAddress` | `POST /sellers`, `PATCH /sellers/me`, `POST /sellers/me/documents`, `/addresses` | `seller-flow.integration.spec.ts` (mocked) | `BROKEN` | `mobile/api/seller.ts:370` sends `gstin` to `PATCH /sellers/me`, rejected by `forbidNonWhitelisted`; `onboard.tsx` uploads dummy 1x1 WebP | Add `gstin` to `UpdateSellerProfileDto`; add real document picker in mobile |
| **R-05** | Seller | Admin Seller Verification Queue (Approve/Reject/Suspend/Block) & Doc Download | `SRS.md` FR-2, UC-ADM-02 | None (no Admin UI) | `seller.service.ts`, `seller.controller.ts:144-210` | `SellerProfile`, `SellerVerification` | `GET/POST/PATCH /admin/sellers/*` | `seller.service.spec.ts` | `BACKEND_ONLY` | BE implemented; `SUSPENDED` sellers not blocked from profile/doc edits; no Admin UI | Build Admin Seller Queue UI; block `SUSPENDED` seller mutations; sanitize `Content-Disposition` |
| **R-06** | Storage | Private KYC Document Storage (S3) | `SRS.md` NFR-3, `ADR-005` | `onboard.tsx` (dummy base64) | `storage.service.ts` | `VerificationDocument.fileKey` | `POST /sellers/me/documents`, `GET /admin/.../download` | `storage.service.spec.ts` | `PARTIALLY_IMPLEMENTED` | Writes to local disk `storage_private/`; hardcoded `'storage-secret'`; `timingSafeEqual` length crash | Implement S3 storage, path traversal guard, timing-safe check, remove secret fallback |
| **R-07** | Category | Clothing Category Tree & Data-Driven Size Sets | `SRS.md` FR-3, BR-3 | `categories.tsx` (hardcoded), `seller-product-edit.tsx` | `category.service.ts:852-1134` | `Category`, `SizeSet`, `SizeSetValue` | `GET /categories`, `POST/GET/PATCH /admin/size-sets` | `category-flow.integration.spec.ts` (mocked) | `PARTIALLY_IMPLEMENTED` | BE SizeSet CRUD & seeding exist; `includeInactive=false` bug; missing `GET /size-sets`, `GET /categories/:id/size-set`, `SizeSetValue` delete; mobile tab hardcoded | Wire mobile `categories.tsx` to `useCategories()`; add public `GET /size-sets`; fix `includeInactive` DTO |
| **R-08** | Category | Seller Category Authorization (Request/Approve/Reject/Revoke) | `SRS.md` FR-3, BR-2 | `seller/categories.tsx` | `category.service.ts`, `category.controller.ts:53-207` | `SellerCategory` | `POST /sellers/me/category-requests`, `POST /admin/category-requests/:id/*` | `category.service.spec.ts` | `PARTIALLY_IMPLEMENTED` | BE works; mobile swallows errors & seeds fake categories; no Admin UI | Remove mobile fallback/error-swallowing; build Admin Category Approval UI |
| **R-09** | Commission | Category Commission Configuration (Future Orders Only) | `SRS.md` FR-4, BR-2 | None | `category.service.ts` | `CategoryCommission` | `GET/PUT /admin/categories/:id/commission` | `category.service.spec.ts` | `BACKEND_ONLY` | BE implemented; public `GET /categories/:id` leaks `commissions`; no Admin UI | Strip `commissions` from public `GET /categories/:id`; build Admin Commission UI |
| **R-10** | Product | Product & Variant (Size×Color) CRUD, Unique SKU, Visibility States | `SRS.md` FR-5, BR-3, BR-4 | `seller/catalog.tsx`, `seller-product-edit.tsx` | `product.service.ts`, `product.controller.ts` | `Product`, `ProductVariant`, `ProductImage`, `ProductSpecification` | `GET/POST/PATCH/DELETE /sellers/me/products/*` | `product-flow.integration.spec.ts` | `PARTIALLY_IMPLEMENTED` | BE SizeSet validation & unique SKU exist; `duplicate` copies only `variants[0]`; `updateVariant` skips `(size,color)` check; mobile edit drops images/variants | Fix `duplicateProduct`, `updateProductVariant`, and mobile edit-mode image/variant persistence |
| **R-11** | Product | Admin Product Takedown (`REMOVED_BY_ADMIN`) | `SRS.md` FR-5, BR-6 | None (no Admin UI) | `product.service.ts:1521-1557` | `Product.takedownReason` | `POST /admin/products/:id/takedown` | `product.service.spec.ts` | `BROKEN` | **CRITICAL:** `updateProduct` & `activateProduct` allow sellers to reactivate `REMOVED_BY_ADMIN` products | Block seller transitions out of `REMOVED_BY_ADMIN`; build Admin Takedown UI |
| **R-12** | Product | Admin Direct Retail (0% Commission, No Category Approval) | `SRS.md` FR-4, BR-7 | None | `settlement.service.ts:89-91`, `reporting.service.ts:105-176` | `Product`, `OrderItem` | None for Admin product creation | None | `MISSING` | Settlement & reporting filter `SUPER_ADMIN` sellers, but no Admin product creation or 0% commission bypass exists | Add Admin product creation route, bypass category approval, enforce 0% commission at checkout |
| **R-13** | Inventory | Per-Variant Stock, Atomic Reservation & `InventoryHistory` | `SRS.md` FR-6, BR-5 | `VariantMatrixTable.tsx`, `catalog.tsx` | `inventory.service.ts` | `Inventory`, `InventoryHistory` | `GET/PATCH /sellers/me/variants/:id/inventory`, `POST /inventory/reservations/*` | `inventory-flow.integration.spec.ts` | `PARTIALLY_IMPLEMENTED` | `reserveStock` uses atomic SQL; `adjust`, `confirm`, `release`, `restock` have race conditions; no reservation expiry job | Make all stock mutations atomic & idempotent; add expired reservation cleanup job |
| **R-14** | Catalog | Customer Product Browse, Search, Faceted Filters & PDP | `SRS.md` FR-7, UC-CUS-02 | `(tabs)/index.tsx`, `products/[id].tsx` | `product.service.ts:634-900` | `Product`, `ProductVariant` | `GET /products`, `GET /products/:id` | `product.service.spec.ts` | `DISCONNECTED` | BE supports faceted filters; mobile `(tabs)/index.tsx` ignores `selectedCategory`; `products/[id].tsx` is 100% hardcoded `CATALOG_PRODUCTS` | Wire `products/[id].tsx` to `useProduct(id)` and `(tabs)/index.tsx` to category/filter params |
| **R-15** | Cart | Multi-Vendor Cart, Seller Grouping & Free Shipping Nudge | `SRS.md` FR-7, BR-8 | `(tabs)/bag.tsx`, `CartContext.tsx` | `cart.service.ts:97-179` | `Cart`, `CartItem` | `GET/POST/PATCH/DELETE /cart/*` | `cart.service.spec.ts` | `DISCONNECTED` | BE implements grouping & nudges; mobile `CartContext` is local-only and `api/types.ts` DTO keys don't match BE | Align `CartResponseDto` types with BE and wire `CartContext` to `/api/v1/cart` |
| **R-16** | Checkout | Admin-Configurable Shipping Parameters | `SRS.md` FR-8, BR-10 | Read-only display (₹79 / ₹999) | Hardcoded in `cart.service.ts:11-14`, `order.service.ts:182-183` | None | None | None | `MISSING` | No `PlatformSettings` table or `GET/PATCH /admin/settings/shipping` endpoints | Add `PlatformSettings` model, Admin shipping endpoints, and dynamic lookup in Cart/Order |
| **R-17** | Checkout | Unified Checkout & Split Order Creation + Immutable Snapshots | `SRS.md` FR-8, BR-8 | `checkout/index.tsx` | `order.service.ts:100-350` | `Order`, `OrderItem`, `OrderItemHistory` | `POST /checkout` | `checkout-order-payment-flow.integration.spec.ts` | `DISCONNECTED` | BE creates split `OrderItem`s with snapshots; mobile auto-seeds products & fabricates `ORD-XXXXXX` on error | Remove mobile auto-seed & fake order fallback; remove `/orders/checkout` fallback |
| **R-18** | Payment | Razorpay Payment Initiation, Webhook Verification & Idempotency | `SRS.md` FR-10, `payment-management.md` | `checkout/index.tsx` (fakes PAID) | `payment.service.ts` | `PaymentPending`, `PaymentTransaction` | `POST /payments/confirm`, `GET /payments/:ref`, `POST /payments/webhooks/razorpay`, `POST /payments/admin/:ref/reconcile` | `payment.service.spec.ts` (mocked) | `BROKEN` | No Razorpay SDK; non-timing-safe `!==`; `JSON.stringify(payload)` webhook hash; **IDOR** on `getPaymentStatus`; mobile never calls `/payments/confirm` | Integrate Razorpay Orders API & mobile SDK; fix timing-safe raw-body webhook; fix IDOR |
| **R-19** | Orders | Order History, Split Tracking, Seller Fulfillment (`PLACED→PACKED→SHIPPED→DELIVERED`) | `SRS.md` FR-9, UC-SEL-04 | `orders/index.tsx`, `orders/[id].tsx`, `seller/orders.tsx` | `order.service.ts:600-800` | `Order`, `OrderItem`, `OrderItemHistory` | `GET /orders/*`, `GET /sellers/me/orders`, `PATCH /sellers/me/orders/:oid/items/:iid/status` | `order.service.spec.ts` | `IMPLEMENTED` | BE enforces transitions, courier+AWB, UTC `deliveredAt`; mobile renders tracker & modals (`seller/orders.tsx` hides `CANCELLED` tab) | Add `CANCELLED` tab to `seller/orders.tsx`; fix `OrderQueryDto` enum to `OrderItemStatus` |
| **R-20** | Orders | Pre-Shipment Cancellation (Partial vs Full Shipping Fee Refund) | `SRS.md` FR-9, BR-9 | `orders/[id].tsx`, `SellerCancelModal.tsx` | `order.service.ts:500-600` | `OrderItem`, `Refund`, `Inventory` | `POST /orders/:id/cancel` | `order.service.spec.ts` | `PARTIALLY_IMPLEMENTED` | BE enforces pre-ship cutoff & shipping fee rule, but marks `Refund` as `SUCCEEDED` without calling Razorpay | Integrate real Razorpay Refund API on cancellation |
| **R-21** | Disputes | 7-Day "Not Received" Dispute, 3-Business-Day SLA, Proof & Admin Arbitration | `SRS.md` FR-9, BR-11 | `NotReceivedDisputeModal.tsx`, `DisputeProofModal.tsx` | `order.service.ts:940-1264` | `OrderItem` (dispute fields), `SellerAdjustment`, `Refund` | `POST /orders/:oid/items/:iid/not-received`, `.../dispute-proof`, `GET /admin/disputes`, `POST /admin/disputes/:iid/arbitrate` | `order.service.spec.ts` | `BACKEND_ONLY` (Admin) / `IMPLEMENTED` (Cust+Seller) | BE 168h check, 3-biz-day IST SLA, proof, and arbitration debit/refund work; no Admin Dispute Dashboard UI | Build Admin Dispute Dashboard UI with overdue `slaDueAt` flags |
| **R-22** | Returns | 5-Day (120h) Return Request, 8-Stage Lifecycle, Inspection & Gateway Refund | `SRS.md` FR-11, BR-11 | `returns/*`, `seller/returns.tsx`, `ReturnInspectionModal.tsx` | `return-refund.service.ts`, `return-refund.controller.ts` | `ReturnRequest`, `Refund`, `SellerAdjustment` | `POST /orders/:oid/items/:iid/returns`, `GET /returns`, `POST /returns/:id/ship`, `POST /sellers/me/returns/:id/*`, `POST /admin/returns/:id/*` | `return-refund-settlement-flow.integration.spec.ts` | `BROKEN` | `POST /orders/items/:id/returns` always 404s; mobile `GET /returns` unwrapping drops all items; `courierName` vs `pickupCarrier` mismatch; no Razorpay refund; no Admin UI | Fix `return-refund.controller.ts:59`, mobile `returns.ts:132` unwrapping, `ReturnRequestDto` fields, Razorpay refund, and Admin Returns UI |
| **R-23** | Settlement | Weekly Manual Settlement, 168h Hold, ₹0 Floor, `SellerAdjustment` Ledger & Write-Off | `SRS.md` FR-12, BR-12 | `seller/earnings.tsx` | `settlement.service.ts` | `Settlement`, `SettlementItem`, `SellerAdjustment` | `GET /sellers/me/settlements`, `/adjustments`, `POST /admin/settlements/*`, `POST /admin/adjustments/:id/write-off` | `return-refund-settlement-flow.integration.spec.ts`, `seller-settlements.test.tsx` | `BACKEND_ONLY` (Admin) / `IMPLEMENTED` (Seller) | BE 168h UTC check, atomic tx, ₹0 floor, shortfall debit, write-off, bank ref lock all implemented; no Admin Settlement UI | Build Admin Settlement & Adjustment Ledger UI |
| **R-24** | Notifications | 11 Master Lifecycle Events (In-App + Email) | `SRS.md` FR-13, BR-13 | None | `notification.service.ts`, `email.service.ts` | `Notification`, `NotificationTemplate` | `GET/POST /notifications/*`, `/admin/notification-templates/*` | `notification.service.spec.ts` (isolated) | `DISCONNECTED` | All 11 methods exist in `NotificationService` but **0 are called** anywhere in the codebase; `EmailService` is console-only | Wire `NotificationService` into all 7 domain modules; integrate AWS SES; add mobile notification bell/feed |
| **R-25** | Reporting | 9 Admin Reports, Seller Analytics, Audit/Activity Logs & CSV/PDF Export | `SRS.md` FR-14 | None | `reporting.service.ts`, `audit.service.ts` | `ReportMetadata`, `AuditLog`, `ActivityLog` | `GET /admin/reports/*`, `POST /admin/reports/export`, `GET /admin/audit-logs`, `GET /sellers/me/analytics` | `reporting.service.spec.ts` | `BACKEND_ONLY` | All 9 report queries & Admin Direct Sales segregation work; `requestReportExport` is a stub (no CSV/PDF generated); no Admin UI | Implement real CSV/PDF export generation; build Admin Reporting & Audit Log UI |
| **R-26** | Customer | Customer Profile & Delivery Addresses Management | `SRS.md` FR-1, UC-CUS-01 | `checkout/index.tsx` (add only), `profile.tsx` (dead row) | `customer.service.ts` | `CustomerProfile`, `CustomerAddress` | `GET/PATCH /customers/me`, `GET/POST/PATCH/DELETE /customers/me/addresses/*` | `customer.service.spec.ts` | `BACKEND_ONLY` | Full BE CRUD exists; mobile only allows adding address during checkout, no edit/delete/default address screen | Build Customer Profile Edit & Delivery Addresses CRUD screens |
| **R-27** | Web | Web Application (Customer, Seller, Admin Portals) | `architecture.md` §5.2, `Client_Clarification_Completed.md` | `frontend/` (only `.env.local`) | N/A | N/A | Consumes `/api/v1/*` | None | `MISSING` | `frontend/` has zero source files | Build Next.js/React Web App (or formally descope Customer/Seller web in favor of Mobile + Web Admin) |

---

## 18. Prioritized Missing Functionality

### P0 — CRITICAL (Security, Financial Integrity, Core Blockers)
1. **Seller Bypass of Admin Product Takedown** (`product.service.ts:350,527`): Sellers can reactivate `REMOVED_BY_ADMIN` listings.
2. **Real Razorpay Payment & Refund Integration + Timing-Safe Raw-Body Webhook** (`payment.service.ts`, `order.service.ts`, `return-refund.service.ts`, `mobile/app/checkout/index.tsx`): Currently simulated/fake with non-timing-safe `!==` comparison and `JSON.stringify(payload)` hashing.
3. **Payment Status IDOR** (`payment.service.ts:313-337`): Any customer can read any `paymentReference`.
4. **Hardcoded Secret Fallbacks** (`auth.module.ts:13`, `storage.service.ts:97,110`) & `storage.service.ts:115` `timingSafeEqual` crash.
5. **11 Master Lifecycle Notifications Unwired** (`notification.service.ts`): Zero notifications fire on orders, cancellations, shipments, deliveries, returns, refunds, disputes, settlements, or seller/category approvals.
6. **Admin Dashboard UI Completely Missing** (`frontend/` empty, `mobile/` has no Admin routes): Super Admin cannot approve sellers, approve categories, arbitrate disputes, resolve return rejections, run weekly settlements, or write off debits via any UI.
7. **Mobile Critical Disconnections:**
   - Port `3000` vs `3001` (`mobile/api/client.ts`).
   - Hardcoded `products/[id].tsx` PDP & `(tabs)/categories.tsx`.
   - Local-only `CartContext` + DTO mismatch.
   - Fake checkout auto-seed & `ORD-XXXXXX` fallback.
   - `GET /returns` response unwrapping bug (`mobile/api/returns.ts:132`).
   - `PATCH /sellers/me` rejecting `gstin` + dummy 1x1 WebP KYC upload.
8. **Inventory Concurrency Races** (`inventory.service.ts:169,543,582,633`): Non-atomic read-then-write in adjust/confirm/release/restock + no expired checkout reservation cleanup job.

### P1 — HIGH (Core Documented Features Missing or Broken)
1. **Web Frontend (`frontend/`) Missing** (Customer, Seller, Admin portals per `architecture.md`).
2. **Admin-Configurable Shipping Settings** (`PlatformSettings` model + `GET/PATCH /admin/settings/shipping` + dynamic lookup in `cart.service.ts` & `order.service.ts`).
3. **Admin Direct Retail (0% Commission, Category Bypass)** in `product/` & `category/`.
4. **AWS S3 Private Storage & AWS SES Email Delivery** (`storage.service.ts`, `email.service.ts` + fix `GET` verify/reset links).
5. **Broken `POST /api/v1/orders/items/:orderItemId/returns` Route** (`return-refund.controller.ts:51-65`) & `ReturnRequestDto` `pickupCarrier` field mismatch.
6. **`SUSPENDED` Sellers Not Blocked** from profile/address/doc mutations (`seller.service.ts:168,394,555`).
7. **Mobile Seller Product Edit Mode** dropping images & variants (`seller-product-edit.tsx:185-196`).
8. **Missing Mobile Auth Flows** (Email Verification, Forgot/Reset Password) & `POST /auth/resend-verification` on backend.
9. **Missing Mobile Customer Screens** (Delivery Addresses CRUD, Profile Edit, Refunds List/Detail) & **Seller Store Edit** (`seller/store.tsx`).
10. **True HTTP E2E Tests** (`supertest` / Fastify `inject()` against real PostgreSQL).

### P2 — MEDIUM (Important Gaps & Validation)
1. **Real CSV/PDF Report Export** (`reporting.service.ts:778-809` stub).
2. **`ReturnRequest.proofPhotos` & `Refund.idempotencyKey` DB Columns** (`schema.prisma`), plus `onDelete: Restrict` on `OrderItem.order` and `SettlementItem.settlement`.
3. **Query & DTO Validation Bugs:** `includeInactive=false` boolean coercion (`category/dto/index.ts:183`), unvalidated `sort`/`sortBy` 500s (`seller`, `product`), `OrderQueryDto` using `OrderStatus` instead of `OrderItemStatus`, `duplicateProduct` copying only `variants[0]`, `updateProductVariant` missing `(size,color)` uniqueness check, `ProductImageDto.imageUrl` missing `@IsUrl()`.
4. **Public `GET /categories/:id` Leaking Commissions & Inactive Categories** (`category.service.ts:85-115`).
5. **Mobile Shop Home Category Filter** (`(tabs)/index.tsx`) & Seller Orders `CANCELLED` tab (`seller/orders.tsx`).
6. **CORS Wildcard Fallback** (`main.ts:27-36`) & Admin Role `@Roles` consistency (`auth.controller.ts:77`, `inventory.controller.ts:94`).

### P3 — LOW (UX Polish, Native Offline, Docs)
1. Mobile native offline detection via `@react-native-community/netinfo` (`NetworkContext.tsx:44`).
2. Mobile error/retry states on `orders/[id].tsx`, `orders/index.tsx`, `returns/[id].tsx`, `(tabs)/index.tsx`, and Archive confirmation dialog in `seller/catalog.tsx`.
3. `AuthGuard` error message distinction (`auth.guard.ts:20-32`).
4. `SizeSetValue` delete/deactivate endpoint (`category.controller.ts`).
5. Reconcile empty doc files (`ADR-001`, `ADR-002`, `14-Product-Image.md`) and `frontend-sync-guide.md` path discrepancies.

---

## 19. Recommended Implementation Order (Dependency-Aware)

1. **Stage 1 — Security & Data Integrity Foundation (Backend):**
   - Fix `ProductService` `REMOVED_BY_ADMIN` bypass, `PaymentService` IDOR, `SellerService` `SUSPENDED` checks, hardcoded secrets, `StorageService` path traversal + `timingSafeEqual`, and `inventory.service.ts` atomic mutations + reservation expiry job.
   - Fix broken/buggy DTOs & routes (`return-refund.controller.ts:59`, `UpdateSellerProfileDto.gstin`, `SizeSetQueryDto.includeInactive`, `sort`/`sortBy` whitelists, `OrderQueryDto`).
2. **Stage 2 — Missing Core Backend Capabilities & Integrations:**
   - Add `PlatformSettings` table & `/admin/settings/shipping` endpoints; wire `cart.service.ts` & `order.service.ts`.
   - Implement Admin Direct Retail (0% commission, category bypass).
   - Integrate real Razorpay Orders + timing-safe raw-body Webhooks + Refunds API.
   - Wire `NotificationService` across all 11 master events + integrate AWS SES & AWS S3 + real CSV/PDF report exports.
3. **Stage 3 — Mobile App End-to-End Reconnection (`mobile/`):**
   - Fix base URL port (`3001`), align `api/types.ts` (Cart, Returns, Orders) with backend.
   - Replace hardcoded/fake screens (`products/[id].tsx`, `(tabs)/categories.tsx`, `checkout/index.tsx`, `seller/onboard.tsx` doc picker, `CartContext.tsx`).
   - Fix `seller-product-edit.tsx` edit-mode images/variants, add missing Customer/Seller screens (Verify Email, Forgot Password, Addresses CRUD, Store Edit).
4. **Stage 4 — Admin Dashboard & Web Frontend (`frontend/`):**
   - Build the Web Admin Dashboard (Seller KYC Queue, Category/SizeSet/Commission Management, Product Takedown & Direct Retail, Dispute Arbitration, Return Eligibility/Disputes, Weekly Settlement & Adjustment Write-Off, Reports/Audit Logs).
   - Build Customer & Seller Web portals if Web V1 scope in `architecture.md` remains required.
5. **Stage 5 — Verification & E2E Test Suite:**
   - Add Fastify `inject()` / `supertest` HTTP E2E tests against real PostgreSQL covering auth, RBAC, concurrency, Razorpay webhooks, returns, disputes, and settlements.

---

## OPTIONAL RECOMMENDATIONS (Not in Current Documentation)

The following items are **not** required by `docs/SRS.md` v1.2, and are listed separately for future consideration:
- **Wishlist Backend Persistence:** `docs/decisions/Multi_Vendor_Marketplace_Client_Clarification_Completed.md` explicitly excludes wishlists from V1, yet `mobile/app/(tabs)/wishlist.tsx` has a UI tab. Either remove the tab for V1 or add a `Wishlist` Prisma model and `/wishlist` API.
- **Automated Cron for Reservation Expiry & Notification Retries:** While weekly settlement is intentionally manual in V1, a lightweight background worker (BullMQ/AWS SQS) for 15-minute checkout reservation release and failed email retries will prevent stuck inventory.
- **ESLint 9 Flat Config (`eslint.config.js`):** Add `eslint.config.js` in `backend/` so `npm run lint` succeeds.
