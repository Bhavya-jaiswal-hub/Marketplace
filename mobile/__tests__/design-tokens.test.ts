import {
  colors,
  typography,
  spacing,
  touchTarget,
  radii,
  productImage,
  contrastAudit,
} from '@/constants/tokens';

describe('Design Tokens & Direction D Identity', () => {
  test('Canvas & Surface Palette matches specification', () => {
    expect(colors.canvas).toBe('#FAF7F2'); // Cream silk global background
    expect(colors.surface).toBe('#FFFFFF'); // Clean white surface
    expect(colors.border).toBe('#E8E2D8'); // Natural linen hairline border
    expect(colors.text.primary).toBe('#231F1C'); // Warm espresso (never pure black)
    expect(colors.text.secondary).toBe('#6A635B'); // Sandstone taupe
  });

  test('Semantic Color Tokens are strictly separated', () => {
    // Primary Brand CTA (Terracotta)
    expect(colors.brand.primary).toBe('#C4593E');
    expect(colors.brand.deep).toBe('#B04A30');

    // Trust & Verification (Olive)
    expect(colors.trust.olive).toBe('#5D6C52');

    // Sale & Discounts (Burgundy)
    expect(colors.sale.burgundy).toBe('#73222B');

    // System Status Error (Ruby Crimson - distinct from burgundy)
    expect(colors.status.error).toBe('#D92D20');
    expect(colors.status.error).not.toBe(colors.sale.burgundy);
    expect(colors.status.error).not.toBe(colors.brand.primary);
  });

  test('Typography specifies Fraunces 600 SemiBold and Outfit', () => {
    expect(typography.fontFamily.heading).toBe('Fraunces_600SemiBold');
    expect(typography.fontFamily.body).toBe('Outfit_400Regular');
    expect(typography.fontFamily.bodyMedium).toBe('Outfit_500Medium');
    expect(typography.fontFamily.bodySemiBold).toBe('Outfit_600SemiBold');
  });

  test('Product Image enforces strict 3:4 vertical ratio', () => {
    expect(productImage.aspectRatio).toBe(3 / 4);
    expect(productImage.aspectRatio).not.toBe(1);
    expect(productImage.backgroundColor).toBe('#FAF7F2');
    expect(productImage.resizeMode).toBe('cover');
  });

  test('Tactile Touch Target enforces minimum 48px', () => {
    expect(touchTarget.minHeight).toBeGreaterThanOrEqual(48);
    expect(touchTarget.minWidth).toBeGreaterThanOrEqual(48);
  });

  test('Radii contains standard card and button radiuses', () => {
    expect(radii.card).toBe(12);
    expect(radii.button).toBe(12);
    expect(radii.full).toBe(9999);
  });

  test('Contrast audit confirms WCAG compliance levels', () => {
    expect(contrastAudit['text.primary on canvas'].level).toBe('AAA');
    expect(contrastAudit['text.primary on surface'].level).toBe('AAA');
    expect(contrastAudit['text.secondary on canvas'].level).toBe('AA');
    expect(contrastAudit['trust.olive on canvas'].level).toBe('AA');
    expect(contrastAudit['sale.burgundy on canvas'].level).toBe('AAA');
    expect(contrastAudit['white on brand.deep (#B04A30)'].level).toBe('AA (All text sizes)');
  });
});
