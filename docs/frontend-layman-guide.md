# The Marketplace — Plain Language Guide & Mental Model

**Welcome to our Multi-Vendor Apparel Marketplace.**  
This document explains the entire mobile application in simple, everyday language—using real-world shopping analogies—so anyone can instantly understand what we are building, why we are building it in this order, and what is happening behind the scenes on both the phone and the backend.

---

## 1. The Big Picture: What Are We Building?

Think of our marketplace as a **digital bazaar of authentic Indian clothing**:
- **Our Customers:** Adults (18+), college students, and parents shopping for the whole family (Men, Women, and Kids).
- **Our Sellers:** Independent, multi-generational local shopkeepers and master weavers (e.g., from Varanasi, Chanderi, Jaipur). They take photos of their garments on their smartphones inside their shops.
- **Our Design (Direction D - Warm Earthy Artisan):** Instead of cold, stark tech white with blue buttons, we use a warm, cream silk canvas (`#FAF7F2`) and natural linen borders (`#E8E2D8`). This acts like an art gallery frame that makes smartphone photos look authentic, grounded, and premium.
- **Our Rule on Images:** Strict 3:4 vertical ratio (like a portrait photo). Apparel hangs vertically; square photos cut off kurtas and sarees.

---

## 2. The 8 Steps Explained in Plain Everyday Language

Here is the exact thought process and rationale behind each feature step:

```
Step 0: The Digital Key & Locker  ──► Customer signs in & gets a private badge
Step 1: The Market Street        ──► Browsing kurtas, sarees & kids collections
Step 2: Picking Size & Color     ──► Selecting Medium & Blue; checking stock
Step 3: The Multi-Shop Bag       ──► Items grouped by shopkeeper with free delivery nudges
Step 4: The Cashier & Address    ──► Locking items, setting delivery location & payment
Step 5: Delivery Tracking        ──► Watching each seller pack and dispatch your parcel
Step 6: Fitting & Peace of Mind  ──► 5-day return window & 7-day non-delivery dispute
Step 7: Final Polish & Speed     ──► Instant offline loading and smooth animations
Step 8: The Artisan Workshop     ──► Artisans open shop, list kurtas, pack parcels & track earnings
```

---

### Step 0: The Digital Key & Private Vault (Customer Authentication)
> **The Real-World Analogy:**  
> When you walk into a private shopping club, you can glance at the windows for free. But before you can put garments into your personal bag or ask the shop to deliver to your house, the store needs to give you your personalized membership badge and a private locker key.

- **Why must this happen first?**  
  Browsing products is public, but saving an item to a cart, adding a delivery address, or making a payment belongs to a specific person. If we build the cart or checkout first without authentication, the backend won't know *whose* cart it is.
- **What happens on your phone screen?**  
  A warm cream-colored slide-up card appears where you can quickly type your email/phone and password to log in or create a new account in 10 seconds without losing the page you were looking at.
- **What happens behind the scenes?**  
  1. The backend verifies your password and issues a secure digital passport (called a JWT token).
  2. Your phone locks this digital passport into an encrypted hardware safe (`expo-secure-store`).
  3. Every time your phone asks the backend for your personal bag or past orders, it automatically flashes this digital passport so the server instantly knows: *"This is Bhavya's request."*

---

### Step 1: The Market Street & Windows (Catalog Browsing & Discovery)
> **The Real-World Analogy:**  
> Walking down a vibrant marketplace street where artisan shops line both sides. You see clear signboards for Men, Women, Kids, and Unstitched Fabrics, and you can search for whatever you need.

- **What happens on your phone screen?**  
  - You scroll smoothly through a two-column gallery of kurtas, sarees, and kids wear.
  - Tapping chips like *"Men's Classic"* or *"Women's Artisan"* immediately filters the collection.
  - Typing in the search bar instantly narrows down the feed.
  - Pulling down on the screen refreshes the market with newly added garments.
- **What happens behind the scenes?**  
  The phone calls the backend (`GET /api/v1/products`) asking for active garments. The app only downloads the first batch of clothes to save mobile data, and loads more as you scroll down (infinite scroll).

---

### Step 2: Picking Your Size & Color (Product Detail Page & Variant Matrix)
> **The Real-World Analogy:**  
> You take a kurta off the rack. You check the fabric tag, ask the shopkeeper if they have it in Medium and Sky Blue, and the shopkeeper checks the backroom shelf to see if there are any left.

- **Why is clothing sizing special here?**  
  Independent sellers often have random sizing labels. Our marketplace enforces standardized **Size Sets** (e.g., standard apparel curve XS, S, M, L, XL, XXL) so that a Medium from a shop in Varanasi fits the same as a Medium from a shop in Jaipur.
- **What happens on your phone screen?**  
  - Tapping a color circle (e.g., Navy Blue) instantly flips the photo carousel to show the garment in that color.
  - You see size chips that are large and comfortable to tap (minimum 48px).
  - If a size only has 2 left, a gentle burgundy warning says *"Only 2 left"*.
  - If a size is sold out, it is neatly crossed out so you can't accidentally order something the merchant cannot deliver.
  - A warm trust card tells you about the seller: *"Shree Radhey Handlooms · Serving patrons for 50 years in Varanasi"*.
- **What happens behind the scenes?**  
  Every specific combination (e.g. Size M + Color Blue) has its own unique SKU code and inventory count tracked in the backend database.

---

### Step 3: The Multi-Vendor Shopping Bag (Bag Tab)
> **The Real-World Analogy:**  
> In a traditional shopping mall, if you buy a shirt from Shop A and a dress from Shop B, you are buying from two different independent merchants. Each merchant packs their own box and ships it separately.

- **What makes our bag different from standard single-brand stores?**  
  Items in your bag are neatly divided into sections by **Seller**:
  - Section 1: *Gupta Cloth Emporium*
  - Section 2: *Malwa Heritage Weavers*
- **The Free Delivery Nudge (Platform Business Rule):**  
  Each seller has their own delivery threshold (flat ₹79 fee, or **FREE** if you spend ₹999+ with that specific shop). The bag gives you a helpful hint: *"Add ₹150 more from Gupta Cloth Emporium to unlock Free Delivery!"*
- **What happens on your phone screen?**  
  You can increase or decrease quantities with simple `+` and `-` buttons. The subtotal, shipping fees, and grand total calculate live right before your eyes.

---

### Step 4: The Cashier & Delivery Address (Checkout)
> **The Real-World Analogy:**  
> You reach the checkout counter. You confirm your home address and decide whether to pay online via UPI/Card/NetBanking or with Cash on Delivery.

- **What happens on your phone screen?**  
  - **1. Seamless Sign-In Check (Guest Checkout Option A):**  
    If you are not logged in yet, tapping *"Proceed to Checkout →"* in your bag immediately opens the warm cream sign-in bottom sheet (`<AuthModal />`). You enter your credentials or register in seconds, and your bag stays completely intact.
  - **2. Saved Address Selection & Add Address (Option A):**  
    Your saved delivery addresses appear as neat cards. Tapping *"+ Add New Address"* slides up a clean bottom sheet where you enter your Name, Phone Number, Street, City, State, and Pincode without ever leaving the page.
  - **3. Artisan Parcel Transparency Banner:**  
    A gentle olive trust badge reminds you: *"Your order will arrive in separate parcels directly from independent artisan workshops to preserve fabric integrity."*
  - **4. All Payment Methods Available:**  
    Choose freely from all supported options:
    - **Instant UPI** (Google Pay, PhonePe, Paytm, BHIM)
    - **Credit / Debit Cards** (Visa, Mastercard, RuPay)
    - **Net Banking** (All major Indian banks)
    - **Cash on Delivery (COD)** (Pay when parcel arrives at your door)
  - **5. Order Finalization:**  
    You tap the bold Terracotta *"Place Order"* button. A loading spinner activates while the order is verified.
- **What happens behind the scenes?**  
  The backend endpoint `POST /api/v1/orders/checkout` executes atomic operations:
  1. **Locks and reserves the garment inventory for 15 minutes** so no one else can purchase the last kurta while your transaction finishes.
  2. **Captures an immutable snapshot** of your unit prices, SKU, size, and color so your invoice never changes even if merchant prices adjust later.
  3. **Splits order items per artisan seller** under status `PLACED`.
  4. Automatically clears your active bag and redirects you to track your new order.

---

### Step 5: Watching Your Garments Get Packed & Shipped (Profile & Orders)
> **The Real-World Analogy:**  
> You can look through a transparent window into each merchant's workshop to see exactly where your clothes are.

- **What happens on your phone screen?**  
  Inside your Profile tab under *"My Orders"*, you see every item tracked individually through 4 clear stages:
  1. `PLACED` (Order received by the merchant)
  2. `PACKED` (Merchant has ironed and boxed your garment)
  3. `SHIPPED` (Courier picked it up; you get a tracking number)
  4. `DELIVERED` (Parcel handed to you at your doorstep)
- **Pre-Shipment Cancellation:**  
  If you change your mind while the item is still `PLACED` or `PACKED`, you can tap *"Cancel Item"* with one click. Once it has been handed to the courier (`SHIPPED`), cancellation closes to protect the merchant from lost transit costs.

---

### Step 6: Fitting & Peace of Mind (5-Day Returns & 7-Day Non-Delivery Disputes)

> **The Real-World Dilemma:**  
> When you buy clothes online, two big worries always haunt you:  
> 1. *"What if the kurta arrives, but the sleeves are too tight or the fabric has a defect?"*  
> 2. *"What if the delivery agent clicks 'Delivered' on his phone, but never actually came to my house?"*  
> 
> Phase 6 is the customer's safety shield. It gives the customer clear rights while treating honest artisan shopkeepers fairly.

---

#### 🌟 Part A: The Kurta Fits Wrong or Has a Flaw (The 5-Day Return Window)

**The Everyday Story:**
- Ramesh buys an embroidered kurta from *Shree Radhey Handlooms* in Varanasi for ₹1,499.
- The delivery courier knocks on his door on Monday at 2:00 PM and hands him the package.
- The seller marks the item as **`DELIVERED`** on the platform.
- Ramesh's phone starts a **5-Day Inspection Clock (120 hours)**:  
  *"You have until Saturday 2:00 PM to try on your kurta and check the stitching."*
- On Wednesday evening, Ramesh tries it on. The chest fits well, but the sleeves are too tight around his forearms.
- Ramesh opens the app $\to$ **Profile** $\to$ **My Orders** $\to$ taps on this order.
- Beside the kurta, he sees a green badge: **"Return Window Active · 2 days 18 hours remaining"**.
- He taps **"Request Return"**:
  - **Reason Dropdown:** He selects *"Size / Fit Mismatch"* (or *"Defective / Damaged Fabric"*, *"Wrong Item Sent"*, *"Changed Mind"*).
  - **Explanation Box:** He types *"Sleeves are too tight for comfortable movement"*.
  - **Optional Photos:** He snaps a quick picture.
- Ramesh taps **"Submit Return Request"**.

**What Happens Next in the Lifecycle?**
1. **Admin Approval:** The marketplace Admin validates that the request was submitted within the 120-hour window and approves it (`Requested` $\to$ `Approved`).
2. **Customer Sends Parcel Back (`In Transit`):** Ramesh books a return courier (or uses the designated pickup) and types the courier name (*Delhivery*) and tracking code into the app.
3. **Seller Inspection (`Received` $\to$ `Verified`):** The Varanasi merchant receives the returned package, opens the box, verifies that the tags are on and the garment is unwashed, and marks it **`Verified`**.
4. **Refund to Ramesh's Account (`Refunded`):** The payment gateway sends the ₹1,499 back to Ramesh's original UPI/card.

**How is Money & Shipping Fault Handled? (Fair Play Rules):**
- **Seller-Fault Return** (garment was defective, damaged, or wrong size sent by mistake): Ramesh gets a **100% full refund** (including delivery fees), and the merchant covers the return courier cost via their settlement adjustment.
- **Customer-Discretion Return** (Ramesh just changed his mind or picked the wrong size): Ramesh gets his garment money back, but the original delivery fee is kept by the seller, and Ramesh covers his return parcel dispatch.

---

#### 🛡️ Part B: The Mystery Delivery (7-Day Non-Delivery Dispute)

**The Everyday Story:**
- Priya orders a silk saree from a Jaipur merchant.
- On Friday at 5:00 PM, she receives an alert on her phone: *"Your order has been marked Delivered!"*
- But Priya is sitting right in her living room. The doorbell never rang, no delivery boy called, and there is no package at the apartment gate.
- Maybe the delivery boy clicked "Delivered" by mistake to meet his daily quota, or dropped it at the wrong building.
- Priya does **not** panic, because the marketplace gives her a **7-Day Non-Delivery Shield (168 hours)**.
- Under the saree in her order details, she sees a protective button: **"Report Parcel Not Received"**.
- Priya taps it and writes: *"I was home all day. No delivery agent arrived, no OTP was requested, package is missing."*

**What Happens Behind the Scenes Instantly? (The Escrow Freeze):**
1. **The Item Status Freezes:** The saree immediately turns to **`Not Received - Under Dispute`**.
2. **The Seller's Payout is Locked:** Normally, the marketplace pays the merchant their weekly sales after 7 days. But the moment Priya raises this dispute, the backend **completely freezes the seller's money for this saree**. The merchant cannot be paid until the customer's parcel is accounted for!
3. **Admin Escalation (3-Day SLA Target):** A high-priority red dispute ticket lands on the Super Admin's dashboard.
4. **Seller Must Provide Proof:** The seller is asked to upload official courier proof (signed Proof of Delivery slip, delivery photo, or GPS courier confirmation).
5. **Resolution:**
   - **If the parcel was truly lost:** Admin upholds Priya's claim $\to$ Priya receives a **100% full refund immediately**, and the seller is debited.
   - **If the courier legitimately delivered it to Priya's watchman/family member with proof:** Admin shares the proof with Priya and closes the dispute, allowing the seller to receive their payment.

---

#### 💻 Technical Mapping: Layman Words $\to$ Engineering Architecture

| What Happens in Real Life | What Happens in the Code & Database |
| :--- | :--- |
| **"5-Day Return Clock"** | Calculated by comparing the device's clock with `deliveredAt` in UTC: `now <= deliveredAt + 120 * 3600 * 1000`. If expired, the return button is hidden. |
| **"Ramesh submits return form"** | Calls backend API: `POST /api/v1/orders/:orderId/items/:orderItemId/returns` with `{ reason, reasonCategory, description, images }`. Creates a record in the `ReturnRequest` database table. |
| **"Ramesh enters return courier tracking"** | Calls backend API: `POST /api/v1/returns/:returnRequestId/ship` with `{ courierName, trackingNumber }`. Status moves to `IN_TRANSIT`. |
| **"Customer tracks return steps"** | Calls `GET /api/v1/returns` and renders a multi-step timeline: `Requested` $\to$ `Approved` $\to$ `In Transit` $\to$ `Received` $\to$ `Verified` $\to$ `Refunded`. |
| **"Priya flags missing package"** | Calls backend API: `POST /api/v1/orders/:orderId/items/:orderItemId/not-received` with `{ reason, notes }`. |
| **"Freezing the seller's money"** | Updates `OrderItem.status = OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE` and `Order.orderStatus = OrderStatus.UNDER_DISPUTE`. In `settlement.service.ts`, items under dispute are blocked from weekly bank payouts. |
| **"Admin resolves dispute"** | If upheld: gateway triggers automated refund to customer; shortfall is debited to the seller via `SellerAdjustment` ledger. |

---

### Step 7: Performance Polish, Offline Caching & Production Readiness

> **The Real-World Dilemma:**  
> Imagine visiting a bustling Indian heritage textile bazaar on a weekend. You are walking from stall to stall admiring embroidered Chanderi kurtas, handloom sarees, and festive kids wear.
>
> Now imagine if:
> 1. Every time you turn your head back to an artisan stall you just visited 10 seconds ago, the shopkeeper hides the clothes behind a curtain, forcing you to wait 5 seconds while they hang them up all over again. (That's what scrolling through an uncached app feels like: white screen flickers, jumpy scrolling, and lag).
> 2. You step into the basement floor or hop on the metro train where cellular signal drops. Suddenly, the security guard rips the catalog right out of your hands, turns off all the lights, and tells you: *"You have no internet! Go home!"* (That's what apps do when they crash or show a blank error screen when you go offline).
> 3. When you walk back into the sunlight and signal returns, nothing refreshes unless you vigorously shake the stall door.
>
> Phase 7 is the grand master-craftsman polish. It transforms our marketplace into a buttery-smooth, resilient, and dependable bazaar that feels like a physical heirloom catalog in your hands—whether you have blazing 5G or zero bars in an elevator.

---

#### 🖼️ Part A: The Pocket Lookbook (Apparel Image Caching & Memory Polish)

**The Everyday Story:**
- Priya is scrolling through the *Women's Artisan* collection feed looking at 40 different handloom kurtas.
- In ordinary mobile apps, as you scroll down and back up, images constantly flicker, flash blank white boxes, and redownload the same high-resolution pictures over and over, draining your mobile data package and heating up your phone battery.
- In our marketplace, the first time Priya's screen displays a photo of a silk kurta, the phone quietly stores an optimized version in its private memory and fast local disk vault (`expo-image`).
- **The Warm Silk Shimmer:** While a photo is loading for the very first time over cellular data, Priya never sees an ugly harsh white gap. Instead, she sees a gentle, warm cream silk placeholder (`#FAF7F2`) with a subtle artisan loading pulse that matches the warm aesthetic of the marketplace.
- When Priya scrolls back up, the photos are already there—instant, crisp, and zero flicker!
- **Memory Safety:** When Priya browses 200 items, the app intelligently manages its memory cache so the phone never runs out of memory or stutters on older Android or iOS devices.

---

#### 📶 Part B: The Offline Catalogue in the Metro (Offline Resilience & Data Persistence)

**The Everyday Story:**
- Rahul is on his evening commute on the Delhi Metro. As the train goes underground between stations, his mobile network drops from 5G to "No Service".
- In standard apps, tapping the screen immediately triggers annoying alert popups: *"Network error: Check your connection"*, or wipes out your screen completely.
- In our marketplace:
  - **Saved Collections Remain Visible:** Rahul can still browse the kurtas, check prices, inspect sizing curves, view his shopping bag, and see his previous orders. The app holds onto the latest information using local cache persistence (TanStack Query + storage).
  - **The Reassuring Offline Banner:** At the top of the screen, a polite, discreet artisan banner appears:  
    *"You are browsing offline — showing saved artisan collections."*  
    It doesn't panic or block the screen; it simply reassures Rahul that what he is seeing is safely saved on his phone.
  - **No Accidental Broken Purchases:** If Rahul tries to tap *"Place Order"* while offline, the app politely explains: *"Please connect to the internet to verify your order and reserve artisan inventory."*

---

#### ⚡ Part C: The Automatic Reconnect (Background Revalidation)

**The Everyday Story:**
- The metro emerges above ground, and Rahul's phone reconnects to 4G/5G.
- Rahul doesn't need to close the app, kill the task, or aggressively pull-to-refresh.
- The app's smart network radar immediately detects the restored connection:
  1. The offline banner gracefully slides away.
  2. The app silently checks with the backend server in the background: *"Has any merchant updated stock or prices while we were offline? Has Ramesh's return status changed from Requested to Approved?"*
  3. If there are updates, the screen seamlessly refreshes with the latest live data without interrupting what Rahul is reading.

---

#### 🛡️ Part D: The Master Inspector's Seal of Quality (Production Build Readiness)

**The Everyday Story:**
- Before a heritage fabric store opens its doors to festival shoppers, the master tailor checks every single seam, tests every zipper, and sweeps the floor.
- In code, this means:
  - **Zero TypeScript Errors (`tsc --noEmit`):** Every single line of code is strictly typed, leaving no hidden runtime crashes.
  - **100% Automated Safety Tests Passing (`npm test`):** All 75 tests across all 9 test suites (Authentication, Catalog, Sizing Matrix, Multi-Vendor Bag, Checkout, Order Tracking, Returns, and Disputes) continue to pass flawlessly.
  - **Production Bundle Export (`npx expo export`):** The entire application is compiled and bundled cleanly with zero asset resolution errors or broken font paths, ready to be deployed to the Google Play Store and Apple App Store.

---

#### 💻 Technical Mapping: Layman Words $\to$ Engineering Architecture

| What Happens in Real Life | What Happens in the Code & Database |
| :--- | :--- |
| **"The Pocket Lookbook"** | `<ProductImage />` utilizes `expo-image` with `cachePolicy="memory-disk"`, smooth crossfade transition, and strict 3:4 aspect ratio. |
| **"Warm Silk Shimmer"** | Renders a skeleton placeholder on `#FAF7F2` canvas with `#E8E2D8` linen hairline borders while images fetch. |
| **"Memory Safety"** | `expo-image` natively manages memory pressure, clearing stale bitmaps and caching on disk without UI thread jank. |
| **"Offline Catalogue in the Metro"** | TanStack React Query cache configured with `staleTime`, `gcTime`, and offline cache persistence using storage persister. |
| **"Reassuring Offline Banner"** | `<OfflineBanner />` component listens to network connectivity, rendering a subtle sandstone taupe toast on `#FAF7F2` canvas when disconnected. |
| **"Automatic Reconnect"** | TanStack Query `onlineManager` automatically triggers background refetching and revalidation the moment network connectivity is re-established. |
| **"Master Inspector's Seal"** | Automated validation scripts: `npx tsc --noEmit` (0 errors), `npm test` (100% pass across test suites), and `npx expo export` (clean static bundle). |

---

### Step 8: The Artisan Workshop (The Merchant Workspace)

> **The Real-World Dilemma:**  
> A great clothing marketplace cannot exist without the passionate independent weavers, master tailors, and family cloth merchants who create authentic garments.
>
> In many digital platforms, sellers are forced to use confusing desktop spreadsheets or complex corporate enterprise software just to list a kurta or confirm a parcel delivery. But an artisan weaver in Varanasi or a boutique owner in Jaipur runs their business entirely from their smartphone inside their shop.
>
> Phase 8 transforms our mobile app into a **dual-role companion**: with one tap, you can switch from browsing as a family shopper to managing your artisan workshop behind the counter.

---

#### 🏪 Part A: Flipping the Signboard (The Dual-Role Workspace Switcher)

**The Everyday Story:**
- Vikram runs *Varanasi Heritage Weavers*. In the morning, he browses the marketplace to buy a birthday kurta for his son (acting as a Customer).
- Once he arrives at his shop, he opens his **Profile** screen and taps a warm terracotta button: **"Switch to Artisan Workspace"**.
- Instantly, the customer shopping tabs transform into the **Merchant Dashboard**:
  1. 📦 **Orders & Fulfillment** (Pack & ship customer orders)
  2. 🏷️ **Catalog & Inventory** (Take photos, set sizes, track stock)
  3. 💰 **Earnings & Payouts** (Track sales, commissions, and bank deposits)
  4. ⚙️ **Store Profile & KYC** (Business details and verification badge)
- Whenever Vikram wants to shop again, he simply taps *"Switch to Customer Store"* to return to the shopping feed.

---

#### 📜 Part B: The Trade License & Shop Sign (KYC Onboarding & Category Authorization)

**The Everyday Story:**
- Before Vikram can sell handloom sarees to thousands of families across India, the marketplace protects customer trust by ensuring every seller is an authentic, verified artisan.
- **Submitting Documents:** Inside the app, Vikram selects whether he is an **Individual Craftsman** or a **Registered Business**. He enters his Store Name, pickup address, Aadhaar number, PAN number, and Bank Account (with IFSC) for direct payouts, plus an optional GSTIN if registered.
- **The Status Card:**
  - **`Pending Approval`** (Warm amber badge): Vikram sees *"Your workshop application is under review by the marketplace verification team."*
  - **`Approved`** (Trust olive leaf badge): Vikram is now a verified merchant with a trust badge beside his shop name!
  - **`Rejected`** (Ruby red badge with helpful feedback): If a photo was blurry, the Admin explains: *"Please re-upload a clearer photo of your PAN card"*. Vikram can fix and resubmit with one tap.
- **Category Stamps:** Vikram asks for permission to sell in *Women's Ethnic Wear* and *Men's Kurtas*. Once the Admin approves, he is cleared to list garments in those departments.

---

#### ✂️ Part C: The Tailor's Cutting Table (Product Catalog & Size $\times$ Color Variant Matrix)

**The Everyday Story:**
- Vikram has sewn 15 new embroidered Chanderi silk kurtas: 5 in Navy Blue (sizes M, L, XL) and 10 in Maroon (sizes S, M, L).
- He taps **"+ Add New Apparel"** on his phone:
  1. **Smartphone Photos (Strict 3:4 Vertical Framing):** He snaps portrait photos of the kurta hanging on the wooden shop rack. Because the marketplace enforces a 3:4 vertical ratio on `#FAF7F2` cream canvas, his smartphone photos look like high-end designer lookbooks.
  2. **Subcategory & Standardized Size Sets:** He selects *Women's Ethnic Kurtas*. The app automatically binds the standardized **Alpha Size Set** (`XS`, `S`, `M`, `L`, `XL`, `XXL`, `3XL`). Vikram doesn't have to guess or type random measurements—every size chip is standardized across the entire bazaar.
  3. **The Size $\times$ Color Matrix:** In a few taps, Vikram selects his colors (Navy Blue, Maroon) and sizes (S, M, L, XL). The app automatically creates individual SKU cubbies with their own live stock counters:
     - `KURTA-BLU-M` $\to$ 2 in stock
     - `KURTA-BLU-L` $\to$ 2 in stock
     - `KURTA-BLU-XL` $\to$ 1 in stock
     - `KURTA-MAR-S` $\to$ 3 in stock
     - `KURTA-MAR-M` $\to$ 4 in stock
     - `KURTA-MAR-L` $\to$ 3 in stock
  4. **Pricing:** He sets MRP ₹2,499 and Selling Price ₹1,499.
  5. **Visibility Switch:** If Vikram runs low on silk fabric, he can toggle the listing to **`Paused`** (*"Currently unavailable"*) so customers can't order what he can't fulfill, without losing his listing or reviews.

---

#### 📦 Part D: The Shipping Counter & Courier Dispatch (Order Fulfillment & Dispute Defense)

**The Everyday Story:**
- When Ananya in Mumbai buys one of Vikram's Navy Blue kurtas, Vikram's phone receives an order alert.
- In his **Orders** tab, Vikram sees Ananya's package in **`PLACED`**.
- He takes the kurta off the hanger, inspects the embroidery, irons it, and folds it into an artisan parcel box.
- He taps **"Mark as Packed"** $\to$ status moves to **`PACKED`**.
- When the courier arrives, Vikram taps **"Mark as Shipped"**:
  - He selects the courier partner (*Delhivery*, *Blue Dart*, *India Post*, etc.) and types or scans the **AWB Tracking Number**.
- When the courier confirms handover at Ananya's doorstep, Vikram marks **`DELIVERED`**. This officially starts Ananya's 5-day inspection window and starts the 7-day settlement countdown.
- **Defending Delivery Disputes:** If Ananya reports *"Parcel not received"*, the item freezes under dispute. Vikram doesn't panic—he simply taps **"Submit Delivery Proof"** in his order card, types the courier delivery note and uploads the signed slip, allowing the Admin to verify and release his payout.

---

#### 💰 Part E: Return Inspections & The Weekly Settlement Ledger (Fair Play & Bank Payouts)

**The Everyday Story:**
- **Inspecting a Return:** If a customer returns a kurta within 5 days, Vikram sees the package in **`In Transit`**. Once it arrives at his shop, he marks **`Received`**, unboxes it, and checks that tags are intact. If all is good, he taps **"Verify & Accept Return"** $\to$ customer gets their refund.
- **The Weekly Bank Deposit (Settlement):** Every Wednesday, the Super Admin calculates Vikram's weekly earnings:
  $$\text{Net Payout} = \text{Eligible Delivered Sales} - \text{Platform Commission} - \text{Return Deductions}$$
- Vikram opens his **Earnings** tab:
  - He sees his gross sales, transparent commission deductions, and net amount.
  - When the Super Admin transfers the money via bank/UPI, Vikram sees the official **Bank Reference Number (UTR)**.
- **The Debit Ledger (Fair Shield):** If Vikram had high returns in a festival week where deductions exceeded new sales, the marketplace **never** creates confusing negative bank charges. Instead, it holds a clean debit balance in his **Seller Adjustment Ledger**, gently carrying it forward to offset against next week's sales.

---

#### 💻 Technical Mapping: Layman Words $\to$ Engineering Architecture

| What Happens in Real Life | What Happens in the Code & Database |
| :--- | :--- |
| **"Switching from Shopper to Merchant"** | Workspace state toggled in `AuthContext` / `SellerContext`, rendering dedicated navigation stack in `mobile/app/seller/`. |
| **"Submitting Trade Documents"** | API `POST /api/v1/sellers/onboard` capturing `{ businessType, storeName, pan, aadhaar, bankAccount, ifsc, gstin }`. |
| **"Verification Badges"** | Displayed via `SellerAccountStatus`: `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `SUSPENDED`, `BLOCKED`. |
| **"Requesting Category Permission"** | API `POST /api/v1/sellers/categories/request` linking seller ID to authorized subcategories. |
| **"Size Set Binding"** | System reads data-driven `SizeSet` assigned to subcategory (Alpha, Waist, Kids, Free Size) to populate variant chips. |
| **"Size x Color Variant Grid"** | Creates unique `ProductVariant` records with `sku`, `size`, `color`, and atomic `stockQuantity`. |
| **"Pausing a Product"** | Updates `Product.status = ProductStatus.PAUSED` ("Currently unavailable" on storefront, cannot be added to cart). |
| **"Packing & Shipping Parcel"** | API `PATCH /api/v1/orders/:orderId/items/:itemId/status` advancing `PLACED` $\to$ `PACKED` $\to$ `SHIPPED` (requires `{ courierName, trackingNumber }`) $\to$ `DELIVERED`. |
| **"Submitting Dispute Proof"** | API `POST /api/v1/orders/:orderId/items/:itemId/dispute-proof` attaching courier delivery notes/POD. |
| **"Inspecting Return Parcel"** | Updates `ReturnRequest.status = VERIFIED` or `REJECTED_ON_INSPECTION` with mandatory explanation. |
| **"Weekly Bank Settlement"** | Reads `GET /api/v1/sellers/settlements` computing Net Payable with live `SellerAdjustment` carried-forward debit ledger. |

---

## 3. Summary of How We Work Together
Before we build any phase, we refer back to this mental model. We build the user interface, connect the live backend API, and run automated tests to prove it works before declaring it complete.
