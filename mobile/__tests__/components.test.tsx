import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { ProductImage } from '@/components/ProductImage';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { ProductCard } from '@/components/ProductCard';
import { colors, touchTarget } from '@/constants/tokens';

describe('Shared Base Components (Direction D & Design System)', () => {
  describe('<ProductImage />', () => {
    test('enforces strict 3:4 vertical aspect ratio and cream canvas background', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<ProductImage uri="https://example.com/test.jpg" />);
      });
      const json = tree!.toJSON() as any;

      expect(json).toBeDefined();
      const flatStyle = Array.isArray(json.props.style)
        ? Object.assign({}, ...json.props.style.filter(Boolean))
        : json.props.style;

      expect(flatStyle.aspectRatio).toBe(3 / 4);
      expect(flatStyle.backgroundColor).toBe(colors.canvas);
    });

    test('renders cream placeholder when uri is absent', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<ProductImage uri={null} />);
      });
      const root = tree!.root;
      const placeholder = root.findByProps({ testID: 'product-image-placeholder' });
      expect(placeholder).toBeDefined();
    });
  });

  describe('<Button />', () => {
    test('renders primary terracotta CTA with minimum 48px touch target', () => {
      const handlePress = jest.fn();
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <Button title="Add to Bag" variant="primary" onPress={handlePress} />
        );
      });
      const json = tree!.toJSON() as any;
      const flatStyle = Array.isArray(json.props.style)
        ? Object.assign({}, ...json.props.style.filter(Boolean))
        : json.props.style;

      // Primary terracotta color
      expect(flatStyle.backgroundColor).toBe(colors.brand.primary); // #C4593E
      // Touch target min 48px
      expect(flatStyle.minHeight).toBeGreaterThanOrEqual(touchTarget.minHeight);
      expect(flatStyle.minWidth).toBeGreaterThanOrEqual(touchTarget.minWidth);
    });

    test('renders loading indicator when loading is true', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<Button title="Add to Bag" loading={true} />);
      });
      const root = tree!.root;
      const spinner = root.findByProps({ testID: 'button-loading' });
      expect(spinner).toBeDefined();
    });
  });

  describe('<Badge />', () => {
    test('renders verified olive badge with AA contrast compliance', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<Badge variant="verified" label="Verified Seller" />);
      });
      const json = tree!.toJSON() as any;
      const flatStyle = Array.isArray(json.props.style)
        ? Object.assign({}, ...json.props.style.filter(Boolean))
        : json.props.style;

      expect(flatStyle.backgroundColor).toBe(colors.trust.oliveLight); // #F0F3EE

      const root = tree!.root;
      const text = root.findByProps({ testID: 'badge-text' });
      const flatTextStyle = Array.isArray(text.props.style)
        ? Object.assign({}, ...text.props.style.filter(Boolean))
        : text.props.style;

      expect(flatTextStyle.color).toBe(colors.trust.oliveDeep); // #4A5741
      expect(text.props.children).toBe('Verified Seller');
    });

    test('renders burgundy sale urgency badge with AAA contrast compliance', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<Badge variant="sale" label="30% OFF" />);
      });
      const json = tree!.toJSON() as any;
      const flatStyle = Array.isArray(json.props.style)
        ? Object.assign({}, ...json.props.style.filter(Boolean))
        : json.props.style;

      expect(flatStyle.backgroundColor).toBe(colors.sale.burgundyLight); // #F9ECEE

      const root = tree!.root;
      const text = root.findByProps({ testID: 'badge-text' });
      const flatTextStyle = Array.isArray(text.props.style)
        ? Object.assign({}, ...text.props.style.filter(Boolean))
        : text.props.style;

      expect(flatTextStyle.color).toBe(colors.sale.burgundy); // #73222B
      expect(text.props.children).toBe('30% OFF');
    });

    test('renders ruby crimson error badge distinct from burgundy and terracotta', () => {
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<Badge variant="error" label="Out of Stock" />);
      });
      const root = tree!.root;
      const text = root.findByProps({ testID: 'badge-text' });
      const flatTextStyle = Array.isArray(text.props.style)
        ? Object.assign({}, ...text.props.style.filter(Boolean))
        : text.props.style;

      expect(flatTextStyle.color).toBe(colors.status.error); // #D92D20
    });
  });

  describe('<ProductCard />', () => {
    test('renders 3:4 image, title, price, discount, and quiet merchant line', () => {
      const onWishlistToggle = jest.fn();
      let tree: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <ProductCard
            id="item-test-1"
            title="Handspun Khadi Kurta"
            price={1499}
            compareAtPrice={2199}
            shopName="Gupta Cloth Emporium"
            sinceYear="1994"
            isVerifiedSeller={true}
            onWishlistToggle={onWishlistToggle}
          />
        );
      });
      const root = tree!.root;

      // Title
      const title = root.findByProps({ testID: 'product-card-item-test-1-title' });
      expect(title.props.children).toBe('Handspun Khadi Kurta');

      // Price
      const price = root.findByProps({ testID: 'product-card-item-test-1-price' });
      expect(price.props.children).toContain('1,499');

      // Compare At Price (MRP)
      const comparePrice = root.findByProps({
        testID: 'product-card-item-test-1-compare-at-price',
      });
      expect(comparePrice.props.children).toContain('2,199');

      // Quiet merchant line
      const merchantText = root.findByProps({
        testID: 'product-card-item-test-1-merchant-text',
      });
      expect(merchantText.props.children).toEqual([
        'Sold by ',
        'Gupta Cloth Emporium',
        ' · Since ',
        '1994',
      ]);

      // Verified badge
      const verified = root.findByProps({
        testID: 'product-card-item-test-1-verified-badge',
      });
      expect(verified).toBeDefined();

      // Discount badge
      const discount = root.findByProps({
        testID: 'product-card-item-test-1-discount-badge',
      });
      expect(discount.props.label).toBe('32% OFF');
    });
  });
});
