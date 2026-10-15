/**
 * Multi-Vendor Clothing & Apparel Marketplace - Master Design Tokens
 * Visual Identity: Direction D (Warm Earthy Artisan & Family Apparel)
 * Target: React Native / Expo Mobile App (iOS & Android) with NativeWind v4
 */

export const colors = {
  // Canvas & Surfaces
  canvas: '#FAF7F2',        // Cream silk, warm app background (never cold white)
  surface: '#FFFFFF',       // Clean white for cards, bottom sheets, elevated modals
  surfaceSubtle: '#F5F0E6', // Soft cream container / secondary background
  
  // Dividers & Borders (prefer 1px hairline over heavy drop shadows)
  border: '#E8E2D8',        // Natural linen border
  borderSubtle: '#F0ECE4',  // Light divider
  
  // Neutral Typography (warm espresso hierarchy, never harsh pure black)
  text: {
    primary: '#231F1C',     // Warm espresso (15.2:1 AAA on canvas, 16.2:1 AAA on surface)
    secondary: '#6A635B',   // Sandstone taupe (5.6:1 AA on canvas, 6.0:1 AA on surface)
    muted: '#9C948A',       // Placeholder / disabled text
    inverse: '#FFFFFF',     // Pure white for high-contrast buttons & pills
  },

  // Primary Brand & Buying CTAs (Terracotta)
  brand: {
    primary: '#C4593E',     // Terracotta - reserved for buying actions ("Add to Bag", checkout)
    deep: '#B04A30',        // Pressed states & small text on terracotta (5.4:1 AA on white)
    light: '#FAECE8',       // Terracotta subtle tint for pills and badges
    subtle: '#FDF7F5',      // Background highlight
  },

  // Trust & Merchant Verification (Olive)
  trust: {
    olive: '#5D6C52',       // Verified Seller badge, artisan trust marks (5.3:1 AA on canvas)
    oliveLight: '#F0F3EE',  // Olive badge background tint
    oliveDeep: '#4A5741',   // High-contrast olive text
  },

  // Sale, Discounts & Urgency (Burgundy - strictly distinct from terracotta)
  sale: {
    burgundy: '#73222B',    // Discount tags ("30% OFF"), sale price, low-stock warning (9.9:1 AAA)
    burgundyLight: '#F9ECEE',// Sale pill background
    burgundyDeep: '#5A1920', // High-contrast pressed state
  },

  // System Status & Feedback (Distinct ruby crimson, clearly separated from burgundy and terracotta)
  status: {
    error: '#D92D20',       // Clean ruby crimson for input validation errors & network failures
    errorLight: '#FEF3F2',  // Error container background
    warning: '#B54708',     // Warm amber warning
    warningLight: '#FFFAEB',// Warning container
    success: '#027A48',     // Confirmation emerald
    successLight: '#ECFDF3',// Success container
  },
} as const;

export const typography = {
  fontFamily: {
    // Loaded at weight 600 only via @expo-google-fonts/fraunces (prevents heavy variable font bloat)
    heading: 'Fraunces_600SemiBold',
    // Loaded via @expo-google-fonts/outfit (400, 500, 600)
    body: 'Outfit_400Regular',
    bodyMedium: 'Outfit_500Medium',
    bodySemiBold: 'Outfit_600SemiBold',
    // Fallback for Indic scripts (Hindi, Marathi, etc.)
    fallbackIndic: 'NotoSansDevanagari_400Regular',
    fallbackIndicMedium: 'NotoSansDevanagari_500Medium',
    mono: 'JetBrainsMono_500Medium',
  },
  fontSize: {
    display: [32, { lineHeight: 38, fontWeight: '600' as const, letterSpacing: -0.5 }],
    h1: [26, { lineHeight: 32, fontWeight: '600' as const, letterSpacing: -0.4 }],
    h2: [22, { lineHeight: 28, fontWeight: '600' as const, letterSpacing: -0.2 }],
    h3: [18, { lineHeight: 24, fontWeight: '600' as const, letterSpacing: 0 }],
    body: [16, { lineHeight: 22, fontWeight: '400' as const }],
    bodySmall: [14, { lineHeight: 20, fontWeight: '400' as const }],
    caption: [12, { lineHeight: 16, fontWeight: '500' as const, letterSpacing: 0.2 }],
    price: [20, { lineHeight: 24, fontWeight: '600' as const, letterSpacing: -0.2 }],
    button: [16, { lineHeight: 22, fontWeight: '600' as const }],
  },
} as const;

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  12: 48, // Minimum tactile touch target
  16: 64,
  20: 80,
} as const;

export const touchTarget = {
  minHeight: 48,
  minWidth: 48,
} as const;

export const radii = {
  none: 0,
  sm: 4,
  md: 8,
  card: 12,    // Soft card corners
  button: 12,  // Friendly tactile button corners
  lg: 16,
  sheet: 20,   // Bottom sheet top corners
  full: 9999,  // Size pills, circular swatches, badges
} as const;

export const shadows = {
  // Ultra-light shadows; marketplace prefers clean 1px borders in `colors.border`
  subtle: {
    shadowColor: '#231F1C',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  card: {
    shadowColor: '#231F1C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  bottomSheet: {
    shadowColor: '#231F1C',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

export const productImage = {
  aspectRatio: 3 / 4,           // Strict 3:4 vertical apparel ratio (never 1:1)
  backgroundColor: '#FAF7F2',   // Canvas cream background masks uneven seller lighting
  resizeMode: 'cover' as const, // Prevents letterbox distortion
} as const;

/**
 * WCAG 2.1 Contrast Matrix Reference
 */
export const contrastAudit = {
  'text.primary on canvas': { ratio: '15.2:1', level: 'AAA' },
  'text.primary on surface': { ratio: '16.2:1', level: 'AAA' },
  'text.secondary on canvas': { ratio: '5.6:1', level: 'AA' },
  'text.secondary on surface': { ratio: '6.0:1', level: 'AA' },
  'white on brand.primary (#C4593E)': { 
    ratio: '4.35:1', 
    level: 'AA (Large/Bold text >= 16px semibold/bold only)',
    rule: 'Use #B04A30 (brand.deep) for labels under 16px or non-bold'
  },
  'white on brand.deep (#B04A30)': { ratio: '5.44:1', level: 'AA (All text sizes)' },
  'trust.olive on canvas': { ratio: '5.33:1', level: 'AA' },
  'trust.olive on surface': { ratio: '5.70:1', level: 'AA' },
  'sale.burgundy on canvas': { ratio: '9.93:1', level: 'AAA' },
  'status.error on surface': { ratio: '4.65:1', level: 'AA' },
} as const;
