# Multi-Vendor Clothing Marketplace — Frontend Implementation Plan (Mobile)

**Document Version:** 1.0.0  
**Target:** React Native / Expo (iOS & Android) with NativeWind v4  
**Design Identity:** Direction D (Warm Earthy Artisan & Family Apparel)  
**Backend API Target:** NestJS + Prisma (`/api/v1`)  
**Single Source of Truth:** `docs/SRS.md` (v1.2) & `docs/api/frontend-sync-guide.md`  
**Date Created:** 2026-10-16  

---

## 1. Architectural Baseline & Design Standards

### 1.1 Visual Identity (Direction D)
- **Canvas (`colors.canvas`):** `#FAF7F2` (Cream silk global background, softens smartphone photography).
- **Surface (`colors.surface`):** `#FFFFFF` (Elevated cards, modals, bottom sheets).
- **Primary Text (`colors.text.primary`):** `#231F1C` (Warm espresso, never pure `#000000`).
- **Secondary Text (`colors.text.secondary`):** `#6A635B` (Sandstone taupe for shop names and details).
- **Hairline Border (`colors.border`):** `#E8E2D8` (Natural linen 1px border preferred over drop shadows).
- **Primary CTA (`colors.brand.primary`):** `#C4593E` (Terracotta reserved exclusively for buying actions).
- **Trust Mark (`colors.trust.olive`):** `#5D6C52` (Olive leaf reserved for Verified Seller badges).
- **Sale / Urgency (`colors.sale.burgundy`):** `#73222B` (Deep burgundy reserved for discount pills and low stock).
- **Status Error (`colors.status.error`):** `#D92D20` (Ruby crimson, distinct from burgundy and terracotta).

### 1.2 Typography Governance
- **Headings:** `Fraunces_600SemiBold` only (from `@expo-google-fonts/fraunces`).
- **Body, UI, Prices, Buttons:** `Outfit` (`400Regular`, `500Medium`, `600SemiBold` from `@expo-google-fonts/outfit`).
- **Indic Script Fallback:** `NotoSansDevanagari_400Regular` & `NotoSansDevanagari_500Medium`.

### 1.3 Strict Image Rule
- **Aspect Ratio:** Strictly **3:4 vertical ratio** (`aspectRatio: 3 / 4`). Never 1:1 square.
- **Container Background:** Every apparel image sits on `#FAF7F2` with `resizeMode="cover"`.

### 1.4 API Normalization
- All database and API enumerations strictly adhere to `UPPER_SNAKE_CASE` (`ProductStatus`, `SellerStatus`, `OrderItemStatus`, `OrderStatus`, `PaymentStatus`).

---

## 2. Feature-by-Feature Implementation Roadmap

```mermaid
flowchart TD
    Phase0["Phase 0: Customer Auth & Secure Storage (Foundational Session)"]
    Phase1["Phase 1: Catalog Discovery & Storefront Feed (Shop & Categories Tabs)"]
    Phase2["Phase 2: Product Detail Page & Size x Color Variant Matrix"]
    Phase3["Phase 3: Multi-Vendor Shopping Cart & Tiered Shipping Nudges (Bag Tab)"]
    Phase4["Phase 4: Checkout, Address Selection & Order Placement"]
    Phase5["Phase 5: Split Fulfillment Tracking & Order History (Profile Tab)"]
    Phase6["Phase 6: 5-Day Returns & 7-Day Non-Delivery Disputes (SRS §5.3, §6)"]
    Phase7["Phase 7: Performance Polish, Offline Caching & Production Build"]
    Phase8["Phase 8: Artisan Seller Mobile Workspace (SRS §5.1, §6.2, §7.2, §9)"]
    Phase8_0["Phase 8.0: Dual-Role Workspace Shell & Role-Based Routing"]
    Phase8_1["Phase 8.1: Merchant Registration & KYC Verification Hub"]
    Phase8_2["Phase 8.2: Apparel Catalog & Size x Color Variant Matrix Studio"]
    Phase8_3["Phase 8.3: Split-Order Fulfillment & Dispute Response Desk"]
    Phase8_4["Phase 8.4: Returns Physical Inspection & Weekly Settlement Ledger"]

    Phase0 --> Phase1
    Phase1 --> Phase2
    Phase2 --> Phase3
    Phase3 --> Phase4
    Phase4 --> Phase5
    Phase5 --> Phase6
    Phase6 --> Phase7
    Phase7 --> Phase8
    Phase8 --> Phase8_0
    Phase8_0 --> Phase8_1
    Phase8_1 --> Phase8_2
    Phase8_2 --> Phase8_3
    Phase8_3 --> Phase8_4
```

---

### Phase 0: Customer Authentication & Secure Token Storage (Session Layer)
*Prerequisite to allow saving cart items, saving addresses, and placing orders on protected backend APIs.*

- **Backend Endpoints Consumed:**
  - `POST /api/v1/auth/login` (email/password or phone authentication)
  - `POST /api/v1/auth/register` (customer profile onboarding)
  - `POST /api/v1/auth/refresh` (refresh expired access tokens)
  - `GET /api/v1/customers/me` (fetch current customer profile)
- **UI & State Deliverables:**
  - Install `expo-secure-store` for safe encrypted token persistence.
  - Implement `AuthContext` and custom `useAuth()` hook managing `{ user, token, isAuthenticated, login, register, logout }`.
  - Wire `apiClient` request interceptor to pull and attach `Authorization: Bearer <token>` from storage.
  - Implement `<AuthModal />` (Warm artisan bottom-sheet dialog for quick sign-in or registration without leaving the shopping flow).
- **Acceptance Criteria & Tests:**
  - Token is securely saved on login and erased on logout.
  - Interceptor attaches valid JWT to requests.
  - Session persists across app restarts.
  - Jest unit test suite for auth context and interceptors passing.

---

### Phase 1: Catalog Discovery & Storefront Browsing (Shop & Categories Tabs)
*Public API exploration for Men, Women, Kids apparel with quiet gallery presentation.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/products` (faceted filters: `subcategoryId`, `search`, `minPrice`, `maxPrice`, pagination)
  - `GET /api/v1/categories` (all root categories and subcategories)
- **UI & Interaction Deliverables:**
  - Connect `mobile/app/(tabs)/index.tsx` to live `useProducts()` TanStack Query hook.
  - Search input with debounce querying products in real time.
  - Horizontal quick category pills filtering the main product grid dynamically.
  - Infinite scroll pagination and pull-to-refresh (`RefreshControl`).
  - Connect `mobile/app/(tabs)/categories.tsx` to `useCategories()`, displaying Men, Women, Kids, and Fabric yardage departments.
- **Acceptance Criteria & Tests:**
  - 3:4 product images render correctly with cream background placeholders.
  - Filter parameters cleanly trigger API refetches.
  - Passing Jest tests for product feed rendering and category selection.

---

### Phase 2: Product Detail Page (PDP) & Size × Color Variant Selection
*Core apparel matrix governance enforcing SRS FR-3, BR-3 data-driven size sets.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/products/:id` (returns title, price, compareAtPrice, variants array, images, seller info)
- **UI & Interaction Deliverables:**
  - In `mobile/app/products/[id].tsx`:
    - Full-width 3:4 vertical paging image carousel.
    - 36px circular Color Swatches; tapping a swatch updates the active gallery to match the selected garment color.
    - Size Selector Pills with strict **48px minimum touch targets**:
      - Available: 1px linen border, espresso text.
      - Selected: Filled espresso `#231F1C` background, white text.
      - Low Stock: Burgundy text (*"Only 2 left"*).
      - Out of Stock: Dimmed opacity, strikethrough diagonal line, non-selectable.
    - "About This Shop" trust card displaying seller years in business (*"Serving patrons for 28 years"*) and Olive Verified badge.
    - Sticky bottom bar with live price and Terracotta "Add to Bag" button.
- **Acceptance Criteria & Tests:**
  - Selected size and color map to a specific valid `variantId` and `sku`.
  - Out-of-stock variants cannot be added to the bag.
  - Passing component tests for variant selection and low-stock warnings.

---

### Phase 3: Multi-Vendor Shopping Cart & Tiered Shipping Nudges (Bag Tab) — `COMPLETED`
*Multi-seller line item grouping, dynamic free shipping progress, persistent storage, and reactive cart badge.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/cart` (retrieves active multi-vendor cart grouped by seller)
  - `POST /api/v1/cart/items` (payload: `{ variantId: string, quantity: number }`)
  - `PATCH /api/v1/cart/items/:id` (payload: `{ quantity: number }`)
  - `DELETE /api/v1/cart/items/:id` (remove line item)
  - `POST /api/v1/cart/validate` (revalidate variant stock and prices)
- **UI & Business Logic Deliverables:**
  - In `mobile/app/(tabs)/bag.tsx`:
    - Display cart items grouped by `sellerId`.
    - Dynamic Free-Shipping Nudge per seller:
      - Subtotal $\ge$ ₹999: Olive trust badge (*"Free Shipping Unlocked from this seller!"*).
      - Subtotal $<$ ₹999: Burgundy warning (*"Add ₹X more for Free Shipping (Flat ₹79 otherwise)"*).
    - Stepper quantity controls (`-` / `+`) with optimistic updates.
    - Global cart badge counter synced in the bottom tab bar.
    - Sticky bottom bar with live total and tactile Terracotta "Proceed to Checkout →" CTA.
  - In `mobile/context/CartContext.tsx` & `mobile/services/storage.ts`:
    - Clean deduplication by `productId + size + color`.
    - Automatic persistent storage across app restarts.
    - Automatic purge of legacy mock items.
- **Acceptance Criteria & Tests:**
  - Adding an item checks available stock and updates cart atomically.
  - Multi-seller shipping fees and subtotals compute accurately per SRS rules.
  - Button styling fixed for NativeWind v4 compatibility (static style array with reactive press state).
  - All Jest unit test suites passing clean (`cart.test.tsx`, `components.test.tsx`, 35/35 passing, 0 TypeScript errors).

---

### Phase 4: Checkout, Delivery Addresses & Order Placement — `COMPLETED`
*Order compilation, immutable variant snapshots, atomic inventory reservation, and split multi-vendor fulfillment.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/customers/me/addresses` (fetch saved shipping addresses)
  - `POST /api/v1/customers/me/addresses` (add new address: name, phone, addressLine, city, state, postalCode)
  - `POST /api/v1/orders/checkout` (create split order items and lock variant inventory for 15 minutes)
- **UI & Flow Deliverables (Approved Design Decisions):**
  - **Guest Checkout (Option A):** When tapping *"Proceed to Checkout →"* in the Bag, if unauthenticated, prompt `<AuthModal />` immediately so session & tokens are secured before address input.
  - In `mobile/app/checkout/index.tsx`:
    - Saved address card selector with active radio indicators and default badge.
    - **Add Address Bottom Sheet (Option A):** Clean slide-up sheet with Name, Phone, Street, City, State, and Pincode inputs.
    - Multi-vendor fulfillment explanation banner (informing customer that items arrive in separate parcels from independent shopkeepers).
    - **All Payment Options:** Radio list containing Instant UPI (GPay/PhonePe/Paytm), Credit/Debit Card, Net Banking, and Cash on Delivery (COD).
    - Live Price Breakdown: Subtotal, per-seller shipping fees (or FREE if $\ge$ ₹999), and Grand Total.
    - Sticky "Place Order" Terracotta button (`#C4593E`) with tactile loading spinner.
- **Acceptance Criteria & Tests:**
  - Calling `POST /api/v1/orders/checkout` reserves inventory and transitions cart items into orders with `status: PLACED`.
  - Unit test suite `__tests__/checkout.test.tsx` verifying address selection, payment selection, and payload generation.
  - Clean TypeScript build (`tsc --noEmit`, 0 errors) and 100% passing test suites (7/7 suites, 46/46 tests passing).

---

### Phase 5: Split Fulfillment Tracking & Order History (Profile Tab) — `COMPLETED`
*Lifecycle state progression tracking per seller item, multi-vendor parcel grouping, courier tracking badges, and pre-shipment cancellation.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/orders` (customer order history with pagination & status filters)
  - `GET /api/v1/orders/:orderId` (order details with split line items and shipment tracking)
  - `POST /api/v1/orders/:orderId/cancel` (pre-shipment item cancellation with reason and restock)
- **UI & Flow Deliverables:**
  - `mobile/components/FulfillmentTracker.tsx`:
    - 4-step progressive tactile timeline (`PLACED` $\to$ `PACKED` $\to$ `SHIPPED` $\to$ `DELIVERED`).
    - Verified courier badge with AWB Tracking number (appears when shipped or delivered).
    - Cancelled status indicator tag.
  - `mobile/app/orders/index.tsx`:
    - Comprehensive Order History screen with filter tabs (`All Orders`, `In Progress`, `Delivered`, `Cancelled`).
    - Artisan garment thumbnails, order item counts, total price in INR, and quick navigation.
    - Pull-to-refresh and empty-state guidance with "Explore Catalog" CTA.
  - `mobile/app/orders/[id].tsx`:
    - Split fulfillment packages grouped by independent artisan workshop (`sellerId`).
    - Granular garment line items with size snapshot, color snapshot, unit price, and subtotal.
    - Pre-shipment "Cancel Item" button available strictly for `PLACED` or `PACKED` items (disabled when `SHIPPED`).
    - Pre-shipment cancellation bottom-sheet modal with selectable reasons (`Changed my mind`, `Ordered wrong size or color`, etc.).
  - `mobile/app/(tabs)/profile.tsx`:
    - Direct entry point to "My Orders" with active orders badge count.
  - Resilient hybrid storage: merges remote backend orders with locally placed orders for seamless demo testing.
- **Acceptance Criteria & Tests:**
  - Status transitions strictly conform to SRS §8.1 & §8.2.
  - Passing unit & component tests in `mobile/__tests__/orders.test.tsx`.
  - 100% test pass rate (8/8 test suites, 55/55 tests passing) and 0 TypeScript errors (`tsc --noEmit`).

---

### Phase 6: 5-Day Returns & 7-Day Non-Delivery Disputes — `READY FOR IMPLEMENTATION`
*Customer post-delivery protection, inspection countdown timer, return request workflow, return parcel shipment dispatch, and non-delivery dispute arbitration adhering strictly to SRS §8.3, FR-9, FR-10, FR-11, BR-10, BR-11.*

```mermaid
flowchart TD
    DeliveredItem["Delivered Order Item (deliveredAt timestamp)"] --> CheckWindows{"Check Post-Delivery Windows"}
    
    CheckWindows -->|"now <= deliveredAt + 120h (5 Days)"| ReturnActive["Return Window Active (ReturnWindowCountdown)"]
    CheckWindows -->|"now <= deliveredAt + 168h (7 Days)"| DisputeActive["Non-Delivery Dispute Active (Report Not Received)"]
    CheckWindows -->|"now > deliveredAt + 168h"| WindowsClosed["Windows Expired (Eligible for Weekly Settlement)"]
    
    ReturnActive -->|"Tap 'Request Return'"| ReturnModal["ReturnRequestModal (Reason, Category, Comments, Photos)"]
    ReturnModal -->|"POST /orders/:orderId/items/:orderItemId/returns"| ReturnCreated["Return Created (Status: REQUESTED)"]
    ReturnCreated -->|"Admin Approves"| ReturnApproved["Status: APPROVED"]
    ReturnApproved -->|"Tap 'Dispatch Return'"| ShipModal["ReturnShipmentModal (Courier Name, Tracking AWB)"]
    ShipModal -->|"POST /returns/:id/ship"| ReturnShipped["Status: IN_TRANSIT"]
    ReturnShipped -->|"Seller Verified & Admin Approved"| ReturnRefunded["Status: REFUNDED (Gateway Refund Triggered)"]

    DisputeActive -->|"Tap 'Report Not Received'"| DisputeModal["NotReceivedDisputeModal (Reason & Explanation)"]
    DisputeModal -->|"POST /orders/:orderId/items/:orderItemId/not-received"| DisputeRaised["Status: NOT_RECEIVED_UNDER_DISPUTE"]
    DisputeRaised --> EscrowFrozen["Seller Payout Frozen in settlement.service.ts + 3-Day SLA Ticket"]
```

#### 1. Backend Endpoints Consumed
- `POST /api/v1/orders/:orderId/items/:orderItemId/returns`:
  - Body: `{ returnQuantity?: number, reason: string, reasonCategory?: string, faultClassification?: 'SELLER_FAULT' | 'CUSTOMER_FAULT', customerComments?: string, photoUrls?: string[] }`.
  - Enforces `now <= deliveredAt + 120 hours`. Creates `ReturnRequest` entity (`status: REQUESTED`).
- `POST /api/v1/returns/:returnRequestId/ship`:
  - Body: `{ courierName: string, trackingNumber: string }`.
  - Enforces `returnRequest.status === APPROVED`. Updates status to `IN_TRANSIT` with tracking timestamp.
- `GET /api/v1/returns`:
  - Query: `{ page?: number, limit?: number, status?: string }`.
  - Fetches customer's return requests with item snapshots, pagination, and timestamps.
- `GET /api/v1/returns/:returnRequestId`:
  - Returns complete return lifecycle detail, audit timeline, and seller notes.
- `POST /api/v1/orders/:orderId/items/:orderItemId/not-received`:
  - Body: `{ reason: string, notes?: string }`.
  - Enforces `now <= deliveredAt + 168 hours`. Sets `OrderItem.status = NOT_RECEIVED_UNDER_DISPUTE`, re-derives `Order.orderStatus = UNDER_DISPUTE`, sets 3-day SLA, and locks settlement eligibility.

#### 2. Data Models & API Types (`mobile/api/types.ts`)
- `ReturnRequestStatus`:
  `'PENDING' | 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'IN_TRANSIT' | 'PICKUP_SCHEDULED' | 'RECEIVED' | 'VERIFIED' | 'REJECTED_ON_INSPECTION' | 'REFUNDED' | 'COMPLETED' | 'CANCELLED'`
- `CreateReturnRequestDto`, `CustomerShipReturnDto`, `ReportNotReceivedDto`, `ReturnRequestDto`.

#### 3. New API Client & Hooks (`mobile/api/returns.ts`)
- `returnsApi.createReturnRequest(orderId, orderItemId, payload)`
- `returnsApi.shipReturn(returnRequestId, payload)`
- `returnsApi.fetchCustomerReturns(query?)`
- `returnsApi.fetchReturnById(returnRequestId)`
- `ordersApi.reportNotReceived(orderId, orderItemId, payload)` (added to `mobile/api/orders.ts`)
- React Query hooks: `useCreateReturnRequest()`, `useShipReturn()`, `useCustomerReturns()`, `useCustomerReturn(id)`, `useReportNotReceived()`.

#### 4. UI Components & Screen Enhancements
1. **`mobile/components/ReturnWindowCountdown.tsx`**:
   - Computes dynamic hours/minutes remaining from `deliveredAt`.
   - Displays reassuring trust banner: *"Return Window Active · 4 days 12h remaining"* (trust olive/green).
   - Changes to urgency amber when `< 24h` remaining.
   - Gracefully renders *"Inspection window closed"* once `> 120h`.
2. **`mobile/components/ReturnRequestModal.tsx`**:
   - Slide-up bottom sheet adhering to Direction D (`#FAF7F2` canvas, `#231F1C` text, `#C4593E` CTA).
   - Reason pills with categorization:
     - *Size / Fit Mismatch* (`SIZE_FIT_ISSUE`, Customer Discretion)
     - *Defective / Damaged Garment* (`DEFECTIVE`, Seller Fault)
     - *Wrong Item or Color Sent* (`WRONG_ITEM`, Seller Fault)
     - *Fabric / Quality Not as Described* (`STYLE_COLOR_MISMATCH`, Seller Fault)
     - *Changed Mind* (`CHANGED_MIND`, Customer Discretion)
   - Real-time fault indicator: transparently clarifies shipping fault allocation per SRS FR-10.
   - Text input for comments/flaws and photo attachment support.
3. **`mobile/components/NotReceivedDisputeModal.tsx`**:
   - Bottom sheet for claims within 168 hours post-delivery.
   - Explains the escrow hold and 3-day Admin SLA target.
   - Reason and notes input fields with validation.
4. **`mobile/components/ReturnShipmentModal.tsx`**:
   - Active when return request is `APPROVED`.
   - Courier partner selector (*Delhivery*, *BlueDart*, *India Post*, *DTDC*, *Other*) and tracking AWB input.
5. **`mobile/components/ReturnTracker.tsx`**:
   - 5-step return lifecycle tracker: `Requested` $\to$ `Approved` $\to$ `In Transit` $\to$ `Verified` $\to$ `Refunded`.
6. **Order Details Screen Update (`mobile/app/orders/[id].tsx`)**:
   - For `DELIVERED` items, injects `ReturnWindowCountdown`, *"Request Return"* button, and *"Report Not Received"* dispute shield.
   - Displays active return badge or dispute badge if a claim is underway.
7. **Customer Returns Screens (`mobile/app/returns/index.tsx` & `mobile/app/returns/[id].tsx`)**:
   - Standalone returns management screens linked from Profile tab.

#### 5. Automated Unit & Integration Test Suite (`mobile/__tests__/returns.test.tsx`)
- Test 1: Countdown calculation verifies active window for `< 120h` and expired state for `> 120h`.
- Test 2: Dispute window validation verifies active for `< 168h` and blocks when `> 168h`.
- Test 3: `createReturnRequest` mutation sends correct payload to `POST /orders/:orderId/items/:orderItemId/returns`.
- Test 4: `customerShipReturn` mutation sends courier details to `POST /returns/:id/ship`.
- Test 5: `reportNotReceived` mutation sends claim payload to `POST /orders/:orderId/items/:orderItemId/not-received`.
- Test 6: `ReturnRequestModal` and `NotReceivedDisputeModal` render and validate required fields.
- Test 7: Target: 100% pass across all 9 test suites and 0 TypeScript compilation errors (`tsc --noEmit`).

**Status:** ✅ **COMPLETED** (75/75 tests passing across 9 test suites, 0 `tsc --noEmit` errors).

---

### Phase 7: Performance Polish, Offline Caching & Production Readiness

**Objective:** Lock, harden, and finalize the Customer Mobile Storefront baseline with memory-safe apparel image caching, local data cache persistence, seamless offline browsing with reconnection banners, 100% automated test coverage, and verified production bundle export.

#### 1. Apparel Image Caching & Memory Polish (`mobile/components/ProductImage.tsx`)
- **Technology:** `expo-image` (already installed in `package.json`).
- **Memory & Disk Caching:** Configure `<Image />` from `expo-image` with:
  - `cachePolicy="memory-disk"` to store decoded bitmaps in memory and cache raw image assets on device disk.
  - `contentFit="cover"` to adhere to garment photography guidelines.
  - `transition={200}` for smooth, jitter-free crossfade transitions without blank white flickers.
  - Strict **3:4 vertical aspect ratio** (`aspectRatio: 3 / 4`) on `#FAF7F2` canvas background.
- **Warm Silk Shimmer & Fallback:**
  - Warm skeleton loading indicator on `#FAF7F2` canvas with natural linen border (`#E8E2D8`).
  - Fallback placeholder with artisan icon `✦` and *"Apparel Preview"* label if URL is missing or request fails.
- **Jest Mocking:** Ensure `expo-image` is cleanly mocked in `mobile/jest.setup.js` to support `react-test-renderer` snapshot/tree traversal.

#### 2. Query Cache Persistence & Offline Hydration (`mobile/api/query-client.ts`, `mobile/services/queryCacheSync.ts`)
- **Configuration:**
  - `staleTime: 1000 * 60 * 5` (5 minutes) for fresh client data.
  - `gcTime: 1000 * 60 * 60 * 24` (24 hours) to preserve inactive queries across background sessions.
  - `refetchOnReconnect: true` to automatically revalidate queries when connection is restored.
- **Storage Persistence:**
  - Implement lightweight dehydration/hydration utility using `@tanstack/react-query` native `dehydrate` and `hydrate` functions integrated with `storage` (`mobile/services/storage.ts`).
  - Automatically persist query state snapshot under key `marketplace_query_cache` on cache updates.
  - Rehydrate stored query cache upon initial app bootstrap before rendering screens.

#### 3. Network Monitoring & Graceful Offline Banner (`mobile/context/NetworkContext.tsx`, `mobile/components/OfflineBanner.tsx`)
- **Network State Management:**
  - Create `NetworkContext` and custom `useNetworkStatus()` hook managing `{ isConnected, isInternetReachable, isOffline }`.
  - Wire network connectivity directly into TanStack Query's `onlineManager.setOnline(isOnline)` to halt unnecessary network retries when disconnected.
- **Artisan Offline Banner (`<OfflineBanner />`):**
  - Rendered globally inside `mobile/app/_layout.tsx` when `isOffline === true`.
  - Styling strictly adheres to **Direction D**:
    - Background: `#FAF7F2` (cream silk canvas) with `#E8E2D8` linen hairline border.
    - Text: `#6A635B` (sandstone taupe) with font `Outfit_500Medium`.
    - Message: *"You are browsing offline — showing saved artisan collections"*.
    - Reassuring, non-blocking floating toast layout that does not obscure checkout or navigation actions.
- **Automatic Reconnection:**
  - When connection is re-established, the banner automatically dismisses.
  - `onlineManager` triggers immediate background revalidation for active queries (catalog feed, cart, order statuses, disputes).

#### 4. Automated Regression & Unit Test Suite (`mobile/__tests__/offline-cache.test.tsx`)
- **Test 1: Image Component Caching Attributes:** Validates that `<ProductImage />` enforces 3:4 aspect ratio, `#FAF7F2` background, and `expo-image` cache policy.
- **Test 2: Image Error & Fallback Rendering:** Validates that `<ProductImage />` renders the warm artisan fallback when `uri` is null or fails.
- **Test 3: Offline Banner State Visibility:** Validates that `<OfflineBanner />` displays the reassuring message when `isOffline: true` and unmounts/hides when `isOffline: false`.
- **Test 4: Query Cache Dehydration & Hydration:** Validates that dehydrated queries are saved to and successfully rehydrated from `storage`.
- **Test 5: TanStack Query Online Manager Synchronization:** Validates that network state transitions correctly update `onlineManager`.
- **Test 6: Full Regression Suite Pass:** Ensure 100% pass across all 10 test suites (75 existing tests + new Phase 7 tests = 80+ tests passing).

#### 5. Verification Commands
- `npx tsc --noEmit` in `mobile/`: Zero TypeScript compilation errors.
- `npm test` in `mobile/`: All 10 test suites passing 100%.
- `npx expo export` in `mobile/`: Production static bundle compiles cleanly with 0 asset or packaging errors.

**Status:** ✅ **COMPLETED** (84/84 tests passing across 10 test suites, 0 `tsc --noEmit` errors, verified production bundle export `dist/`).

---

### Phase 8: Artisan Seller Mobile Workspace (SRS §5.1, §6.2, §7.2, §8, §9)

**Platform Strategic Architecture:**
The platform operates a **unified mobile application** (`mobile/`) serving both Customers (Patrons) and Artisan Sellers (Merchants). Artisans use their smartphones directly from their weaving looms, craft studios, and retail shops to manage products, pack orders, and track earnings without requiring a desktop computer.

Phase 8 is divided into **5 sequential sub-phases**:
- **Phase 8.0: Dual-Role Workspace Shell, Seller Context & Navigation Switcher**
- **Phase 8.1: Seller Onboarding, KYC Document Verification & Category Authorization Hub**
- **Phase 8.2: Apparel Catalog & Size $\times$ Color Variant Matrix Studio**
- **Phase 8.3: Merchant Split-Order Fulfillment & Dispute Response Desk**
- **Phase 8.4: Returns Physical Inspection & Weekly Settlement Ledger Dashboard**

---

#### Phase 8.0: Dual-Role Workspace Shell, Seller Context & Navigation Switcher
*Foundation for switching between Customer Storefront and Artisan Merchant Workspace.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/sellers/me` (fetch current seller profile, verification status, and permissions)
- **UI & State Deliverables:**
  - **`SellerContext` & `useSeller()` hook (`mobile/context/SellerContext.tsx`):**
    - State: `{ sellerProfile, isSeller, activeWorkspace: 'CUSTOMER' | 'SELLER', switchWorkspace, refreshSellerProfile }`.
    - Persists active workspace preference in local storage.
  - **Profile Workspace Switcher Card in [`mobile/app/(tabs)/profile.tsx`](file:///d:/MarketPlace/Marketplace/mobile/app/\(tabs\)/profile.tsx):**
    - Warm terracotta action card: *"Switch to Artisan Workspace"* / *"Become an Artisan Seller"*.
    - If user is approved seller: transitions navigation to the Merchant Workspace stack.
    - If user is not yet a seller: opens the Onboarding flow.
  - **Merchant Navigation Layout (`mobile/app/seller/_layout.tsx`):**
    - Dedicated merchant bottom tab bar with 4 core hubs:
      1. 📦 **Orders** (`mobile/app/seller/orders.tsx`)
      2. 🏷️ **Catalog** (`mobile/app/seller/catalog.tsx`)
      3. 💰 **Earnings** (`mobile/app/seller/earnings.tsx`)
      4. ⚙️ **Store Profile** (`mobile/app/seller/store.tsx`)
    - Direction D warm styling: `#FAF7F2` canvas, active tab tint `#C4593E` (terracotta), inactive `#6A635B` (sandstone taupe), `#E8E2D8` linen top border.
    - Persistent top bar with shop badge, verification status pill, and *"Switch to Customer"* shortcut.
- **Acceptance Criteria & Tests:**
  - Role switcher toggles active workspace seamlessly without session drop.
  - Non-seller users are directed to onboarding.
  - Unit tests in `mobile/__tests__/seller-workspace.test.tsx` verifying navigation guard and workspace toggle.

**Status:** ✅ **COMPLETED** (18/18 Phase 8.0 tests passing, 102/102 full regression suite passing across 11 test suites, 0 `tsc --noEmit` errors).

---

#### Phase 8.1: Seller Onboarding, KYC Document Verification & Category Authorization Hub (SRS §5.1, §7.2, §9.2, §9.3)
*Complete administrative vendor onboarding, multi-step KYC capture, document upload, account status management, and clothing category permissions.*

- **Backend Endpoints Consumed:**
  - `POST /api/v1/sellers` (create initial seller profile: `sellerType`, `displayName`, `businessName`, `businessDescription`, `contactEmail`, `contactMobile`)
  - `POST /api/v1/sellers/me/addresses` (register doorstep workshop pickup address: `addressType: 'BUSINESS'`, `addressLine1`, `addressLine2`, `city`, `state`, `postalCode`, `country: 'IN'`, `isPrimary: true`)
  - `POST /api/v1/sellers/me/documents` (submit KYC document payload: `documentType: 'AADHAAR' | 'PAN' | 'GST'`, `fileName`, `mimeType`, `fileBase64`)
  - `PATCH /api/v1/sellers/me` (update seller profile and payout bank account details: `payoutDetails: { accountHolderName, bankAccountNumber, ifscCode, bankName, accountType }`, `businessName`, `businessDescription`, `contactMobile`)
  - `GET /api/v1/sellers/me` (retrieve full seller profile, addresses, documents, verification status, and rejection reason)
  - `GET /api/v1/sellers/me/status` (fetch lightweight status summary: `status`, `rejectionReason`, `isVerified`)
  - `POST /api/v1/sellers/me/verification/resubmit` (trigger re-review after fixing rejected documents)
  - `GET /api/v1/sellers/me/categories/available` (fetch category tree with current seller permission status per subcategory)
  - `POST /api/v1/sellers/me/category-requests` (submit batch authorization request for selected clothing categories: `{ categoryIds: string[] }`)
  - `GET /api/v1/sellers/me/categories` (list currently approved categories for product creation)

- **Data Models & Types (`mobile/api/types.ts`):**
  - `BusinessType`: `'INDIVIDUAL' | 'BUSINESS'`
  - `DocumentType`: `'AADHAAR' | 'PAN' | 'GST' | 'PHOTOGRAPH' | 'OTHER'`
  - `SellerStatus`: `'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'BLOCKED'`
  - `SellerCategoryStatus`: `'NOT_REQUESTED' | 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'REVOKED'`
  - `SellerCategoryItemDto`: `{ id: string; name: string; slug: string; description?: string; parentCategoryId?: string | null; sellerStatus: SellerCategoryStatus; sellerCategoryId?: string | null }`
  - `SellerKycDraft`:
    ```typescript
    export interface SellerKycDraft {
      step: number;
      businessType: BusinessType;
      displayName: string;
      businessName?: string;
      businessDescription?: string;
      contactEmail: string;
      contactMobile?: string;
      addressLine1: string;
      addressLine2?: string;
      city: string;
      state: string;
      postalCode: string;
      aadhaarNumber: string;
      panNumber: string;
      gstin?: string;
      bankAccountNumber: string;
      confirmBankAccountNumber: string;
      ifscCode: string;
      accountHolderName: string;
      documents?: Array<{
        documentType: DocumentType;
        fileName: string;
        mimeType: string;
        fileBase64: string;
      }>;
    }
    ```
  - `CreateSellerProfileDto`: `{ sellerType: BusinessType; displayName: string; businessName?: string; businessDescription?: string; contactEmail: string; contactMobile?: string }`
  - `CreateSellerAddressDto`: `{ addressType: 'BUSINESS'; addressLine1: string; addressLine2?: string; city: string; state: string; postalCode: string; country?: string; isPrimary?: boolean }`
  - `SubmitDocumentDto`: `{ documentType: DocumentType; fileName: string; mimeType: string; fileBase64: string }`
  - `UpdateSellerPayoutDto`: `{ payoutDetails: { accountHolderName: string; bankAccountNumber: string; ifscCode: string; bankName?: string; accountType?: string } }`

- **UI & Interaction Deliverables:**
  - **4-Step KYC Onboarding Wizard (`mobile/app/seller/onboard.tsx`):**
    - Step header with visual progress bar (Steps 1–4) and step titles.
    - **Step 1 (Workshop Identity):**
      - Business Type selector: `INDIVIDUAL` (Independent Craftsman / Artisan) vs `BUSINESS` (Registered Apparel Firm / Brand).
      - Store Display Name (required, min 3 chars).
      - Business Legal Name (required for `BUSINESS`, optional for `INDIVIDUAL`).
      - Artisan Story / Bio (textarea, markdown supported).
      - Contact Mobile (10-digit validation).
      - Doorstep Pickup Address: Address Line 1, Address Line 2, City, State, PIN code (6 digits `^\d{6}$`).
    - **Step 2 (Government IDs):**
      - Aadhaar Number: 12 numeric digits (`^\d{12}$`), formatted display (`XXXX XXXX XXXX`), real-time error banner.
      - Aadhaar Document Attachment: simulated/mocked photo upload with file details badge.
      - PAN Card Number: 10 alphanumeric chars (`^[A-Z]{5}[0-9]{4}[A-Z]{1}$`, auto-capitalization).
      - PAN Document Attachment: simulated/mocked photo upload with file details badge.
      - Optional GSTIN (15 characters: `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$`).
    - **Step 3 (Payout Bank Account):**
      - Bank Account Number (9 to 18 digits).
      - Confirm Bank Account Number (real-time equality check; shows error if mismatched).
      - IFSC Code (11 alphanumeric chars `^[A-Z]{4}0[A-Z0-9]{6}$`, auto-capitalization).
      - Account Holder Name (required).
    - **Step 4 (Review & Submit):**
      - Grouped summary cards (Identity, Documents, Bank Account) with edit shortcuts.
      - Declaration of authenticity checkbox.
      - Compound submission pipeline: `POST /sellers` $\to$ `POST /sellers/me/addresses` $\to$ `POST /sellers/me/documents` $\to$ `PATCH /sellers/me`.
      - On success: clears local draft, triggers `refreshSellerProfile()`, transitions to `PENDING_APPROVAL`, and renders `SellerStatusCard`.
    - **Draft Persistence Engine (`mobile/services/storage.ts`):**
      - `saveKycDraft(draft)`: automatically saves form state to storage on every step change.
      - `getKycDraft()`: restores previous progress when returning to wizard.
      - `clearKycDraft()`: removes cached draft on final submission.

  - **Account Status Banner & Feedback Card (`mobile/components/seller/SellerStatusCard.tsx`):**
    - `PENDING_APPROVAL`: Warm amber card (`#FFFAEB`, border `#B54708`), hourglass icon, reassurance note (*"Application under review by marketplace verification team, usually 24-48 business hours"*), submitted details preview.
    - `APPROVED`: Trust olive leaf badge & card (`#F0F3EE`, border `#5D6C52`), shield-checkmark icon (*"Verified Artisan Merchant"*), shortcut to Catalog and Orders.
    - `REJECTED`: Ruby crimson card (`#FEF3F2`, border `#D92D20`), warning icon, Super Admin's rejection reason displayed prominently, and 1-click *"Update & Resubmit KYC"* CTA opening the wizard pre-filled.
    - `SUSPENDED` / `BLOCKED`: Notice explaining policy restrictions and support contact.

  - **Category Permission Hub (`mobile/app/seller/categories.tsx`):**
    - Browse Clothing Category Tree (Men's, Women's, Kids' clothing departments).
    - Status pills per subcategory:
      - `APPROVED`: Trust olive badge with green checkmark.
      - `REQUESTED`: Amber badge with clock icon ("Under Review").
      - `NOT_REQUESTED`: Linen border pill with "+ Request Permission" checkbox toggle.
      - `REJECTED` / `REVOKED`: Error badge with retry action.
    - Sticky bottom multi-select submission bar: displays count of selected subcategories and triggers batch request (`POST /api/v1/sellers/me/category-requests`).
    - Immediate query invalidation and optimistic status pill update.

- **Acceptance Criteria & Automated Tests (`mobile/__tests__/seller-kyc.test.tsx`):**
  - **Validation Rules:**
    - Aadhaar format: strictly 12 digits, rejects letters or length $\ne 12$.
    - PAN format: strictly `[A-Z]{5}[0-9]{4}[A-Z]{1}`, rejects invalid pattern.
    - IFSC format: strictly `^[A-Z]{4}0[A-Z0-9]{6}$`, rejects missing 5th char '0' or length $\ne 11$.
    - PIN code: strictly 6 digits.
    - Bank Account: rejects when confirmation account number does not match.
  - **Navigation & Draft Persistence:**
    - Step forwards/backwards navigation correctly guarded by field validation.
    - Draft state is written to `storage.saveKycDraft` and restored on mount.
    - Draft is purged upon successful submission.
  - **Submission & Status Flow:**
    - Compound API submission successfully creates profile and transitions to `PENDING_APPROVAL`.
    - `SellerStatusCard` renders amber review banner for `PENDING_APPROVAL`.
    - `SellerStatusCard` renders ruby card with Admin reason for `REJECTED` and triggers pre-filled resubmission on click.
    - `SellerStatusCard` renders olive leaf badge for `APPROVED`.
  - **Category Permission Hub:**
    - Renders clothing departments and subcategories with status pills.
    - Multi-selects subcategories and executes `requestCategories` mutation with category IDs.
    - Status pills transition to `REQUESTED`.
  - **Quality Gates:**
    - `npx tsc --noEmit` in `mobile/`: 0 TypeScript errors.
    - `npm test` in `mobile/`: 100% pass across all 12 test suites (102 existing + 15+ new KYC tests = 117+ tests passing).

**Status:** ✅ **COMPLETED** (16/16 Phase 8.1 tests passing, 118/118 full regression suite passing across 12 test suites, 0 `tsc --noEmit` errors).

---

#### Phase 8.2: Apparel Catalog & Size $\times$ Color Variant Matrix Studio (SRS §5.1, §7.2, §9.4, §9.5, §9.6)
*Manage clothing products, 3:4 portrait photo gallery, data-driven Size Sets, and variant-level SKU/inventory matrix.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/sellers/products` (seller's product catalog with status & stock filters)
  - `POST /api/v1/sellers/products` (create apparel product with variant matrix)
  - `PATCH /api/v1/sellers/products/:id` (update product details, prices, or visibility status)
  - `DELETE /api/v1/sellers/products/:id` (soft-delete / archive product)
  - `PATCH /api/v1/sellers/products/:id/variants/:variantId/stock` (quick stock count adjustment)
  - `GET /api/v1/size-sets` (fetch Admin-managed Size Sets: Alpha, Men's Waist, Women's Waist, Kids, Free Size)
- **Data Models & Types (`mobile/api/types.ts`):**
  - `ProductVisibilityStatus`: `'ACTIVE' | 'PAUSED' | 'HIDDEN' | 'SOFT_DELETED' | 'REMOVED_BY_ADMIN'`
  - `SizeSetDto`: `{ id, name, sizes: string[] }`
  - `CreateProductDto`: `{ title, description, subcategoryId, mrp, price, images: string[], variants: { size, color, sku, stockQuantity, lowStockThreshold }[] }`
- **UI & Interaction Deliverables:**
  - **Artisan Product Feed Screen (`mobile/app/seller/catalog.tsx`):**
    - Filter chips: `All`, `Active`, `Paused`, `Low Stock`, `Drafts`.
    - Garment card: 3:4 thumbnail, title, subcategory, price, total stock, active/paused status switch.
    - Swipe actions: Quick pause/resume toggle, quick stock increment, duplicate, archive.
  - **Apparel Product Editor Studio (`mobile/app/seller/products/edit.tsx`):**
    - **3:4 Image Gallery Manager:** Upload / reorder up to 5 photos, enforcing strict 3:4 portrait crop on `#FAF7F2` canvas.
    - **General Information:** Garment Title, Fabric & Care Story, MRP, Selling Price (with automatic discount % calculation).
    - **Subcategory & Size Set Binding:** Selecting a subcategory automatically pulls its assigned Size Set:
      - *Alpha:* `XS`, `S`, `M`, `L`, `XL`, `XXL`, `3XL`
      - *Men's Waist:* `28`, `30`, `32`, `34`, `36`, `38`, `40`, `42`
      - *Women's Waist:* `26`, `28`, `30`, `32`, `34`, `36`, `38`
      - *Kids' Age Brackets:* `0-3M`, `3-6M`, `6-12M`, `1-2Y` $\dots$ `12-13Y`
      - *Free Size:* `Free Size` / `One Size`
    - **Variant Matrix Generator (`mobile/components/seller/VariantMatrixTable.tsx`):**
      - Select one or more Colors (with color swatch picker).
      - Select one or more Sizes from the subcategory's Size Set.
      - Generates permutation rows with auto-generated unique SKUs (e.g. `STORE-KURTA-NAVY-M`), initial stock quantity input, and low-stock warning threshold.
    - **Visibility Controls:** Toggle `ACTIVE` vs `PAUSED` ("Currently unavailable" disclosure).
- **Acceptance Criteria & Tests:**
  - Products cannot be saved without at least one valid variant with size, color, and SKU.
  - Sizes can only be selected from the subcategory's assigned Size Set.
  - Toggling `PAUSED` updates backend and updates UI indicator.
  - Atomic stock updates reflect in real time.

---

#### Phase 8.3: Merchant Split-Order Fulfillment & Dispute Response Desk (SRS §5.1, §7.2, §9.7)
*Manage incoming split-order items, advance fulfillment stages, capture courier AWB numbers, and defend non-delivery disputes.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/sellers/orders` (orders assigned to this merchant with status filters)
  - `PATCH /api/v1/orders/:orderId/items/:itemId/status` (advance status: `PLACED` $\to$ `PACKED` $\to$ `SHIPPED` $\to$ `DELIVERED`)
  - `POST /api/v1/orders/:orderId/items/:itemId/cancel` (pre-shipment merchant cancellation with mandatory stock reason)
  - `POST /api/v1/orders/:orderId/items/:itemId/dispute-proof` (submit delivery proof for contested disputes)
- **UI & Interaction Deliverables:**
  - **Merchant Orders Screen (`mobile/app/seller/orders.tsx`):**
    - Segmented tabs by fulfillment lifecycle:
      - `New Orders` (`PLACED` — waiting for packing)
      - `Ready to Ship` (`PACKED` — boxed, awaiting courier pickup)
      - `Dispatched` (`SHIPPED` — in transit with tracking AWB)
      - `Delivered` (`DELIVERED` — 5-day return window active)
      - `Disputed` (`NOT_RECEIVED_UNDER_DISPUTE` — urgent attention required)
  - **Fulfillment Action Modal (`mobile/components/seller/FulfillmentActionModal.tsx`):**
    - Action `PACKED`: Confirms garment is inspected, ironed, and boxed.
    - Action `SHIPPED`: Courier Partner picker (*Delhivery, Blue Dart, DTDC, India Post, Other*) + AWB Tracking Number input + optional dispatch photo.
    - Action `DELIVERED`: Confirms customer delivery (records UTC `delivered_at` timestamp).
  - **Pre-Shipment Item Cancellation Modal (`mobile/components/seller/SellerCancelModal.tsx`):**
    - Allows merchant to cancel before `SHIPPED` if stock is unexpectedly damaged/unavailable.
    - Alerts merchant that 100% item price + applicable shipping is refunded immediately to the customer.
  - **Dispute Defense Sheet (`mobile/components/seller/DisputeProofModal.tsx`):**
    - Highlighted in urgent burgundy for claims under `NOT_RECEIVED_UNDER_DISPUTE`.
    - Shows customer claim notes and target 3-day Admin SLA countdown.
    - Input fields for delivery notes, courier delivery boy contact, and signed Proof of Delivery (POD) image upload.
- **Acceptance Criteria & Tests:**
  - Advancing to `SHIPPED` strictly requires Courier Name and AWB Tracking Number.
  - Advancing to `DELIVERED` stamps UTC timestamp and starts 5-day return window.
  - Dispute proof submission attaches proof and informs the Admin review queue.
  - Unit tests covering fulfillment progression and validation.

---

#### Phase 8.4: Returns Physical Inspection & Weekly Settlement Ledger Dashboard (SRS §5.1, §7.2, §9.9, §9.10)
*Inspect physical returned parcels, confirm tag integrity, and review weekly financial settlement breakdowns with live debit ledger.*

- **Backend Endpoints Consumed:**
  - `GET /api/v1/sellers/returns` (customer return packages in transit or received)
  - `POST /api/v1/returns/:returnRequestId/receive` (seller confirms physical parcel arrival: `IN_TRANSIT` $\to$ `RECEIVED`)
  - `POST /api/v1/returns/:returnRequestId/verify` (seller accepts return: `RECEIVED` $\to$ `VERIFIED`)
  - `POST /api/v1/returns/:returnRequestId/reject` (seller rejects return: `RECEIVED` $\to$ `REJECTED_ON_INSPECTION` with mandatory reason)
  - `GET /api/v1/sellers/settlements` (weekly settlement statements & net payout history)
  - `GET /api/v1/sellers/settlements/live-balance` (live outstanding debit balance from `SellerAdjustment` ledger)
- **UI & Interaction Deliverables:**
  - **Merchant Returns Station (`mobile/app/seller/returns.tsx`):**
    - Package tracking cards showing return courier partner and tracking AWB.
    - Action *"Mark Parcel Received"* upon courier dropoff at shop.
    - **Return Inspection Modal (`mobile/components/seller/ReturnInspectionModal.tsx`):**
      - View customer stated reason (*"Size / Fit Mismatch"*, *"Defective"*, etc.) and customer photos.
      - Inspection Checklist: garment unwashed, original tags attached, no physical tear/odor.
      - Decision Buttons:
        - Primary Trust Olive CTA: *"Approve & Verify Return"* (triggers refund flow).
        - Secondary Urgency Button: *"Reject Return on Inspection"* (requires mandatory defect photo & detailed explanation, escalating case to Admin).
  - **Earnings & Settlement Hub (`mobile/app/seller/earnings.tsx`):**
    - **Live Summary Cards:**
      - *Gross Delivered Sales* (orders delivered > 7 days without dispute)
      - *Platform Commissions* (itemized category commissions)
      - *Return & Shipping Deductions* (seller-fault return debits)
      - *Net Payable Payout* (calculated positive payout)
    - **Outstanding Debit Balance Card (`SellerAdjustment` Ledger):**
      - Displays live carried-forward debit balance if returns exceeded sales in previous cycles.
      - Transparently explains: *"Debit balance will be automatically offset against future delivered sales. No direct debit from your bank account."*
    - **Payout History List:**
      - Historical weekly settlements with settlement date, gross sales, deductions, net paid, and **Bank Transaction Reference Number (UTR/NEFT)**.
      - Downloadable/viewable itemized settlement invoice summary.
- **Acceptance Criteria & Tests:**
  - Verifying a return triggers `VERIFIED` and restocks inventory.
  - Rejecting a return mandates an explanation and escalates to `REJECTED_ON_INSPECTION`.
  - Earnings dashboard displays Net Payable and live carried-forward debits cleanly adhering to Direction D.
  - Comprehensive unit test suite in `mobile/__tests__/seller-settlements.test.tsx`.

---

#### 5. Verification Commands for Phase 8
- `npx tsc --noEmit` in `mobile/`: Zero TypeScript compilation errors.
- `npm test` in `mobile/`: All test suites passing 100%.
- `npx expo export` in `mobile/`: Production static bundle compiles cleanly with 0 asset or packaging errors.

**Status:** ⏳ **READY FOR IMPLEMENTATION (Awaiting User Flag)**

---

## 3. Strict Development Rule Reference (AGENTS.md)
1. `docs/SRS.md` is the single source of truth.
2. Never mark any task or phase done without passing automated tests.
3. Never edit `/backend`, `prisma/schema.prisma`, or migrations unless explicitly instructed.
4. All UI designs must comply with Direction D (Warm Earthy Artisan & Family Apparel).
