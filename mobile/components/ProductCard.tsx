import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { colors, radii, shadows } from '@/constants/tokens';
import { ProductImage } from './ProductImage';
import { Badge } from './Badge';

export interface ProductCardProps {
  id: string;
  title: string;
  price: number;
  compareAtPrice?: number | null;
  imageUrl?: string | null;
  shopName?: string;
  sinceYear?: number | string;
  isVerifiedSeller?: boolean;
  isWishlisted?: boolean;
  onPress?: () => void;
  onWishlistToggle?: (wishlisted: boolean) => void;
  style?: StyleProp<ViewStyle>;
  className?: string;
  testID?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  id,
  title,
  price,
  compareAtPrice,
  imageUrl,
  shopName = 'Artisan Guild',
  sinceYear = '1994',
  isVerifiedSeller = true,
  isWishlisted: initialWishlisted = false,
  onPress,
  onWishlistToggle,
  style,
  className = '',
  testID = `product-card-${id}`,
}) => {
  const [wishlisted, setWishlisted] = useState(initialWishlisted);

  const hasDiscount = Boolean(
    compareAtPrice && compareAtPrice > price
  );

  const discountPercent = hasDiscount
    ? Math.round(((compareAtPrice! - price) / compareAtPrice!) * 100)
    : 0;

  const handleWishlistPress = (e: any) => {
    e?.stopPropagation?.();
    const nextState = !wishlisted;
    setWishlisted(nextState);
    onWishlistToggle?.(nextState);
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}, Price: ₹${price}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
        style,
      ]}
      className={`bg-surface overflow-hidden ${className}`}
    >
      {/* 3:4 Vertical Aspect Ratio Image with rounded top corners */}
      <View style={styles.imageContainer}>
        <ProductImage
          uri={imageUrl}
          aspectRatio={3 / 4}
          borderRadius={0}
          alt={title}
          testID={`${testID}-image`}
        />

        {/* Floating Wishlist Heart */}
        <Pressable
          testID={`${testID}-wishlist`}
          accessibilityRole="button"
          accessibilityLabel={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          onPress={handleWishlistPress}
          style={({ pressed }) => [
            styles.wishlistPill,
            pressed && styles.wishlistPressed,
          ]}
        >
          <Text
            style={[
              styles.heartIcon,
              wishlisted && styles.heartActive,
            ]}
          >
            {wishlisted ? '♥' : '♡'}
          </Text>
        </Pressable>

        {/* Floating Discount Pill if on sale */}
        {hasDiscount && (
          <View style={styles.floatingDiscountPill}>
            <Badge
              variant="sale"
              size="sm"
              label={`${discountPercent}% OFF`}
              testID={`${testID}-discount-badge`}
            />
          </View>
        )}
      </View>

      {/* Card Details Body */}
      <View style={styles.content}>
        {/* Product Title (Espresso, Outfit 500/600, max 2 lines) */}
        <Text
          style={styles.title}
          numberOfLines={2}
          ellipsizeMode="tail"
          testID={`${testID}-title`}
        >
          {title}
        </Text>

        {/* Pricing Line */}
        <View style={styles.priceRow}>
          <Text
            style={[
              styles.currentPrice,
              hasDiscount && styles.salePriceColor,
            ]}
            testID={`${testID}-price`}
          >
            ₹{price.toLocaleString('en-IN')}
          </Text>
          {hasDiscount && (
            <Text
              style={styles.originalPrice}
              testID={`${testID}-compare-at-price`}
            >
              ₹{compareAtPrice!.toLocaleString('en-IN')}
            </Text>
          )}
        </View>

        {/* Quiet Merchant Line: "Sold by [Shop] · Since [Year]" */}
        <View style={styles.merchantRow}>
          <Text
            style={styles.merchantText}
            numberOfLines={1}
            ellipsizeMode="tail"
            testID={`${testID}-merchant-text`}
          >
            Sold by {shopName} · Since {sinceYear}
          </Text>
          {isVerifiedSeller && (
            <View style={styles.verifiedTag}>
              <Badge
                variant="verified"
                size="sm"
                label="Verified"
                testID={`${testID}-verified-badge`}
              />
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, // Clean white surface
    borderRadius: radii.card,        // 12px
    borderWidth: 1,
    borderColor: colors.border,       // Natural linen 1px hairline
    overflow: 'hidden',
    ...shadows.subtle,
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    aspectRatio: 3 / 4,
    backgroundColor: colors.canvas,
    overflow: 'hidden',
  },
  wishlistPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    zIndex: 10,
    ...shadows.subtle,
  },
  wishlistPressed: {
    backgroundColor: colors.surfaceSubtle,
    transform: [{ scale: 0.92 }],
  },
  heartIcon: {
    fontSize: 16,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  heartActive: {
    color: colors.sale.burgundy, // Burgundy active heart
  },
  floatingDiscountPill: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    zIndex: 5,
  },
  content: {
    padding: 12,
  },
  title: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    lineHeight: 19,
    color: colors.text.primary, // Warm espresso (#231F1C)
    marginBottom: 6,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  currentPrice: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 17,
    lineHeight: 22,
    color: colors.text.primary,
    marginRight: 6,
    letterSpacing: -0.2,
  },
  salePriceColor: {
    color: colors.sale.burgundy, // Burgundy sale price
  },
  originalPrice: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
    textDecorationLine: 'line-through',
  },
  merchantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  merchantText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    lineHeight: 15,
    color: colors.text.secondary, // Sandstone taupe
    marginRight: 6,
  },
  verifiedTag: {
    flexShrink: 0,
  },
});
