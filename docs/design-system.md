# Multi-Vendor Clothing & Apparel Marketplace - Mobile Design System & UI Specification

**Version:** 2.0.0 (Mobile-First / React Native)  
**Visual Identity:** Direction D — Warm Earthy Artisan & Family Apparel  
**Target Platform:** React Native / Expo (iOS & Android) with NativeWind v4  
**Audience:** Adults (18+): students and parents shopping for Men, Women, and Kids clothing  
**Sellers:** Long-standing local shopkeepers (not corporate brands) with phone-shot photography  

---

## 1. Visual Identity Rationale & Context

### 1.1 The Marketplace Reality
1. **The Merchant Context:** Our sellers are independent, multi-generational local shopkeepers. Their garment images will be taken on smartphones in diverse shop lighting. If placed against cold, stark white (`#FFFFFF`) with tech indigo buttons, the images look amateur and jarring. 
2. **The Quiet Gallery Canvas:** By framing products against a warm, cream silk canvas (`#FAF7F2`) with natural linen hairline borders (`#E8E2D8`), uneven phone-shot photography immediately feels intentional, organic, and grounded.
3. **Tone of Voice:** Warm, friendly, trustworthy, quiet. The UI is a restrained canvas; the fabrics, weaves, and garments are the hero.
4. **Family Demographics:** The marketplace serves Men, Women, and Kids. Earthy terracotta, olive, and warm espresso create an inviting, unisex, family-friendly space that avoids feeling either overly corporate or juvenile.

---

## 2. Color System & Semantic Tokens

### 2.1 Master Color Palette

| Token Key | Hex Value | Name | Semantic Role & Rules |
|---|---|---|---|
| `colors.canvas` | `#FAF7F2` | Cream Silk | Global app background; softens phone photography. |
| `colors.surface` | `#FFFFFF` | Pure White | Elevated card canvases, bottom sheets, search inputs. |
| `colors.surfaceSubtle` | `#F5F0E6` | Soft Linen Tint | Secondary container fills, chip backgrounds. |
| `colors.border` | `#E8E2D8` | Natural Linen | 1px hairline card & section dividers (preferred over shadows). |
| `colors.borderSubtle` | `#F0ECE4` | Hairline Muted | Table rows, inactive input borders. |
| `colors.text.primary` | `#231F1C` | Warm Espresso | Headers, product titles, prices (**Never use pure #000000**). |
| `colors.text.secondary` | `#6A635B` | Sandstone Taupe | "Sold by...", fabric details, delivery dates. |
| `colors.text.muted` | `#9C948A` | Stone Muted | Inactive icons, placeholder hints. |
| `colors.brand.primary` | `#C4593E` | Terracotta | Reserved strictly for buying CTAs (*"Add to Bag"*, *Checkout*). |
| `colors.brand.deep` | `#B04A30` | Terracotta Deep | Pressed states & small text badges to guarantee WCAG AA 4.5:1+. |
| `colors.trust.olive` | `#5D6C52` | Olive Leaf | Reserved strictly for trust, ratings & *"Verified Seller"* badges. |
| `colors.sale.burgundy` | `#73222B` | Deep Burgundy | Reserved for discount badges (*"30% OFF"*), sale prices, low stock. |
| `colors.status.error` | `#D92D20` | Ruby Crimson | Distinct validation error color (never confuse with sale or brand). |

### 2.2 Semantic Color Separation Rule
- **Terracotta (`#C4593E` / `#B04A30`)** = Action & Purchase.
- **Olive (`#5D6C52`)** = Trust & Merchant Longevity (*"Since 1984"*).
- **Burgundy (`#73222B`)** = Financial Advantage & Urgency (*"30% OFF"*, *"Only 2 left"*).
- **Ruby Crimson (`#D92D20`)** = Validation Errors / System Alerts (completely separated from Burgundy discounts).

---

## 3. WCAG 2.1 Contrast Audit & Accessibility Rules

| Text & Element Pair | Foreground | Background | Contrast Ratio | Compliance Status | Rule & Usage Requirement |
|---|---|---|---|---|---|
| Primary Text on Canvas | `#231F1C` | `#FAF7F2` | **15.2:1** | **PASS AAA** | Safe for all text sizes. |
| Primary Text on Surface | `#231F1C` | `#FFFFFF` | **16.2:1** | **PASS AAA** | Safe for all card & modal text. |
| Secondary Text on Canvas | `#6A635B` | `#FAF7F2` | **5.59:1** | **PASS AA** | Exceeds 4.5:1 standard for body text. |
| Secondary Text on Surface | `#6A635B` | `#FFFFFF` | **5.97:1** | **PASS AA** | Safe for metadata and shop details. |
| White Text on Primary CTA | `#FFFFFF` | `#C4593E` | **4.35:1** | **PASS AA (Large/Bold)** | **Rule:** Allowed **only** for bold/large labels ($\ge$16px semibold, e.g. "Add to Bag"). |
| White Text on Brand Deep | `#FFFFFF` | `#B04A30` | **5.44:1** | **PASS AA (All)** | **Rule:** Must be used for small badges, pills, or pressed states. |
| Olive on Canvas | `#5D6C52` | `#FAF7F2` | **5.33:1** | **PASS AA** | Safe for Verified Seller icons & text. |
| Burgundy on Canvas | `#73222B` | `#FAF7F2` | **9.93:1** | **PASS AAA** | Exceptionally legible for discount pills. |
| Error Red on White | `#D92D20` | `#FFFFFF` | **4.65:1** | **PASS AA** | High visibility for form errors. |

---

## 4. Typography System (React Native Optimized)

### 4.1 Fonts Loaded
To ensure 60fps performance and avoid memory bloat in React Native:
1. **Headings & Brand:** `Fraunces_600SemiBold` only (from `@expo-google-fonts/fraunces`). Variable font weights are excluded to prevent binary bloat.
2. **Body, UI, Prices, Buttons:** `Outfit` (loaded strictly in `400Regular`, `500Medium`, `600SemiBold` via `@expo-google-fonts/outfit`).
3. **Indic Script Fallback:** `NotoSansDevanagari_400Regular` & `NotoSansDevanagari_500Medium` for seamless bilingual English + Hindi support.

### 4.2 Type Scale

| Scale Token | Size (px) | Line Height (px) | Weight | Font Family | Usage |
|---|---|---|---|---|---|
| `display` | 32 | 38 | 600 | Fraunces | Hero banners, seasonal collection headers |
| `h1` | 26 | 32 | 600 | Fraunces | Screen titles, category landing headers |
| `h2` | 22 | 28 | 600 | Fraunces | Product title (PDP), section titles |
| `h3` | 18 | 24 | 600 | Fraunces | Drawer headers, seller shop names |
| `price` | 20 | 24 | 600 | Outfit | Selling price (terracotta or espresso) |
| `button` | 16 | 22 | 600 | Outfit | "Add to Bag", checkout actions |
| `body` | 16 | 22 | 400 | Outfit | Product descriptions, delivery terms |
| `bodySmall`| 14 | 20 | 400 / 500 | Outfit | Size details, filter options |
| `caption` | 12 | 16 | 500 | Outfit | "Sold by ...", SKU, stock badges |

---

## 5. Product Image Governance (3:4 Vertical Ratio)

Marketplace consistency depends entirely on image standardization:

1. **Aspect Ratio:** **Strictly 3:4 vertical ratio** (e.g., 300px $\times$ 400px, 600px $\times$ 800px). **Never 1:1 square.**
2. **Container Background:** Every image container sits on `#FAF7F2` with `overflow: 'hidden'`.
3. **Shared Component `<ProductImage />`:**
   - Enforces 3:4 ratio via aspect-ratio styling.
   - Applies `resizeMode="cover"` to ensure full-bleed presentation.
   - Shows a subtle warm shimmer skeleton while loading.
4. **Seller In-App Upload Tool:**
   - Pre-upload cropping tool locked to 3:4 ratio.
   - Seller guidelines embedded in upload flow: *"Photograph in natural daylight, plain background, one garment per photo."*

---

## 6. Component Rules & Interaction Specifications

### 6.1 Product Card (Grid / Feed)
- **Image:** 3:4 ratio `<ProductImage />` with rounded top corners (`radii.card = 12px`).
- **Wishlist Heart:** Floating circular pill top-right with soft haptic feedback.
- **Product Title:** Warm espresso (`#231F1C`), Outfit 500, max 2 lines with ellipsis.
- **Pricing Line:**
  - Active Price: Large `price` token in warm espresso or burgundy if on sale.
  - Original MRP: Strikethrough in `text.secondary` (`#6A635B`).
  - Discount Badge: Burgundy pill (`#F9ECEE` bg, `#73222B` text) e.g., *"25% OFF"*.
- **Quiet Merchant Line:**
  - *"Sold by Gupta Cloth Emporium · Since 1994"* in `text.secondary` (12px caption).

### 6.2 Product Detail Page (PDP)
- **Image Carousel:** Full-width 3:4 paging carousel with dot indicators.
- **Color Swatches:**
  - 36px circular swatches showing actual fabric colors.
  - Active swatch features an outer ring in `#231F1C` with 2px padding, immediately updating the active image carousel.
- **Size Selector Pills:**
  - Minimum **48px touch targets** (`minHeight: 48, minWidth: 48`).
  - Available: Outlined with 1px `colors.border` (`#E8E2D8`), text in `#231F1C`.
  - Selected: Filled background `#231F1C`, text `#FFFFFF`.
  - Low Stock: Subtle burgundy text below chip (*"Only 2 left"*).
  - Out of Stock: Strikethrough diagonal line with dimmed text (`#9C948A`).
- **"About This Shop" Trust Block:**
  - Surface white card with 1px `#E8E2D8` border.
  - Shop name, years in business (*"Serving patrons for 28 years"*), local city.
  - Verified Seller badge in Olive (`#5D6C52`) with checkmark shield icon.
- **Sticky Bottom Action Bar:**
  - Positioned above the home indicator / safe area.
  - Left side: Price summary.
  - Right side: Full-width Terracotta CTA button (`#C4593E`, 16px semibold white text, 48px height) with *"Add to Bag"*.

---

## 7. Mobile Navigation Structure (Expo Router)

```
app/
  (tabs)/
    _layout.tsx        // Tab bar with 5 icons + warm active indicator
    index.tsx          // Shop (Feed, Curated Collections, Hero)
    categories.tsx     // Categories (Men, Women, Kids, Fabrics)
    wishlist.tsx       // Saved items
    bag.tsx            // Shopping Cart & Multi-vendor breakdown
    profile.tsx        // Orders, Addresses, Returns, Settings
  products/
    [id].tsx           // Product Detail Page (PDP)
  checkout/
    index.tsx          // Checkout & Address selector
```

- **Tab Bar Styling:**
  - Background: Pure White (`#FFFFFF`) or Cream Silk (`#FAF7F2`) with 1px top border in `#E8E2D8`.
  - Active Tab: Terracotta (`#C4593E`) icon + label.
  - Inactive Tab: Taupe (`#6A635B`).

---

## 8. NativeWind v4 Tailwind Configuration Template

```typescript
// mobile/tailwind.config.js
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF7F2',
        surface: {
          DEFAULT: '#FFFFFF',
          subtle: '#F5F0E6',
        },
        border: {
          DEFAULT: '#E8E2D8',
          subtle: '#F0ECE4',
        },
        espresso: {
          DEFAULT: '#231F1C',
          light: '#6A635B',
          muted: '#9C948A',
        },
        terracotta: {
          DEFAULT: '#C4593E',
          deep: '#B04A30',
          light: '#FAECE8',
        },
        olive: {
          DEFAULT: '#5D6C52',
          light: '#F0F3EE',
          deep: '#4A5741',
        },
        burgundy: {
          DEFAULT: '#73222B',
          light: '#F9ECEE',
          deep: '#5A1920',
        },
        status: {
          error: '#D92D20',
          errorLight: '#FEF3F2',
        },
      },
      fontFamily: {
        serif: ['Fraunces_600SemiBold'],
        sans: ['Outfit_400Regular'],
        'sans-medium': ['Outfit_500Medium'],
        'sans-semibold': ['Outfit_600SemiBold'],
        indic: ['NotoSansDevanagari_400Regular'],
      },
      borderRadius: {
        card: '12px',
        button: '12px',
        sheet: '20px',
      },
      aspectRatio: {
        '3/4': '3 / 4',
      },
    },
  },
  plugins: [],
};
```
