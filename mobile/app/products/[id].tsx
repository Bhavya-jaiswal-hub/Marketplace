import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { ProductImage } from '@/components/ProductImage';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { useCart } from '@/context/CartContext';

interface CatalogProduct {
  id: string;
  title: string;
  price: number;
  compareAtPrice: number;
  description: string;
  seller: {
    id: string;
    name: string;
    sinceYear: string;
    city: string;
    story: string;
    isVerified: boolean;
  };
  colors: Array<{ name: string; hex: string }>;
  sizes: Array<{ size: string; stock: number; isLowStock: boolean; isOutOfStock?: boolean }>;
  images: string[];
}

const CATALOG_PRODUCTS: Record<string, CatalogProduct> = {
  'artisan-1': {
    id: 'artisan-1',
    title: 'Handspun Khadi Cotton Kurta with Hand-Carved Wooden Buttons',
    price: 1499,
    compareAtPrice: 2199,
    description:
      'Woven on traditional pit-looms by master artisans in Varanasi using 100% natural organic cotton. Breathable, textured weave that softens with each wash. Features authentic wooden buttons and tailored side slits.',
    seller: {
      id: 'seller-1',
      name: 'Shree Radhey Handlooms',
      sinceYear: '1974',
      city: 'Varanasi, Uttar Pradesh',
      story: 'Serving generations of patrons for over 50 years with heirloom handlooms.',
      isVerified: true,
    },
    colors: [
      { name: 'Natural Ivory', hex: '#FAF5ED' },
      { name: 'Indigo Blue', hex: '#2A4365' },
      { name: 'Earthy Olive', hex: '#5D6C52' },
    ],
    sizes: [
      { size: 'S', stock: 8, isLowStock: false },
      { size: 'M', stock: 15, isLowStock: false },
      { size: 'L', stock: 2, isLowStock: true },
      { size: 'XL', stock: 0, isLowStock: false, isOutOfStock: true },
      { size: 'XXL', stock: 6, isLowStock: false },
    ],
    images: [
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?q=80&w=800&auto=format&fit=crop',
    ],
  },
  'artisan-2': {
    id: 'artisan-2',
    title: 'Chanderi Silk Saree with Zari Border & Contrast Pallu',
    price: 3499,
    compareAtPrice: 4899,
    description:
      'Woven from fine Chanderi silk and mercerized cotton yarn. Adorned with delicate gold zari booti motifs and an opulent contrast pallu hand-finished by master craftswomen.',
    seller: {
      id: 'seller-2',
      name: 'Malwa Heritage Weavers',
      sinceYear: '1988',
      city: 'Chanderi, Madhya Pradesh',
      story: 'Cooperative of 60 women weavers preserving 600-year-old Chanderi gossamer weaving techniques.',
      isVerified: true,
    },
    colors: [
      { name: 'Royal Purple & Gold', hex: '#4A154B' },
      { name: 'Crimson Maroon', hex: '#73222B' },
      { name: 'Peacock Teal', hex: '#1D5A64' },
    ],
    sizes: [
      { size: 'Free Size', stock: 10, isLowStock: false },
    ],
    images: [
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=800&auto=format&fit=crop',
    ],
  },
  'artisan-3': {
    id: 'artisan-3',
    title: "Pure Cotton Nehru Jacket with Mandarin Collar (Men's)",
    price: 1899,
    compareAtPrice: 2499,
    description:
      'Tailored from breathable, heavy-gauge cotton duck fabric with a crisp mandarin collar and horn-effect buttons. Cut for an effortless fit over kurtas or formal shirts.',
    seller: {
      id: 'seller-3',
      name: 'Gupta Cloth Emporium',
      sinceYear: '1992',
      city: 'Jaipur, Rajasthan',
      story: 'Traditional merchant family specializing in timeless Indian menswear silhouettes.',
      isVerified: true,
    },
    colors: [
      { name: 'Midnight Navy', hex: '#1C2833' },
      { name: 'Raw Silk Beige', hex: '#E5DCC5' },
      { name: 'Forest Green', hex: '#2D4A3E' },
    ],
    sizes: [
      { size: '38 (S)', stock: 5, isLowStock: false },
      { size: '40 (M)', stock: 8, isLowStock: false },
      { size: '42 (L)', stock: 3, isLowStock: true },
      { size: '44 (XL)', stock: 0, isLowStock: false, isOutOfStock: true },
    ],
    images: [
      'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=800&auto=format&fit=crop',
    ],
  },
  'artisan-4': {
    id: 'artisan-4',
    title: "Children's Hand-Block Printed Cotton Dhoti-Kurta Set",
    price: 1199,
    compareAtPrice: 1599,
    description:
      'Ultra-soft, combed organic cotton tailored specifically for tender skin. Hand-block printed with non-toxic herbal vegetable dyes. Gentle elastic waistband on dhoti pants.',
    seller: {
      id: 'seller-4',
      name: 'Bhavya Kids Artisan',
      sinceYear: '2004',
      city: 'Ahmedabad, Gujarat',
      story: 'Crafting celebratory festive wear designed with comfort, play, and heritage in mind.',
      isVerified: true,
    },
    colors: [
      { name: 'Mustard Haldi', hex: '#D4A017' },
      { name: 'Sky Blue', hex: '#7CB9E8' },
      { name: 'Rose Pink', hex: '#E6A8D7' },
    ],
    sizes: [
      { size: '2-3Y', stock: 6, isLowStock: false },
      { size: '4-5Y', stock: 12, isLowStock: false },
      { size: '6-7Y', stock: 4, isLowStock: true },
      { size: '8-9Y', stock: 2, isLowStock: true },
    ],
    images: [
      'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?q=80&w=800&auto=format&fit=crop',
    ],
  },
};

export default function ProductDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addToCart, totalItemsCount } = useCart();

  const rawId = Array.isArray(id) ? id[0] : id;
  const currentProductId = rawId && CATALOG_PRODUCTS[rawId] ? rawId : 'artisan-1';
  const product = CATALOG_PRODUCTS[currentProductId];

  const [selectedColor, setSelectedColor] = useState(
    product.colors[0]?.name || 'Standard'
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    product.sizes.find((s) => !s.isOutOfStock)?.size || product.sizes[0]?.size || 'M'
  );
  const [addedToBag, setAddedToBag] = useState(false);

  // Synchronize color & size selection whenever product ID route changes
  useEffect(() => {
    if (product) {
      setSelectedColor(product.colors[0]?.name || 'Standard');
      const firstAvailable =
        product.sizes.find((s) => !s.isOutOfStock)?.size ||
        product.sizes[0]?.size ||
        'Standard';
      setSelectedSize(firstAvailable);
    }
  }, [currentProductId]);

  const discountPercent = product.compareAtPrice
    ? Math.round(
        ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
      )
    : 0;

  const handleAdd = () => {
    addToCart({
      productId: product.id,
      productTitle: product.title,
      size: selectedSize,
      color: selectedColor,
      unitPrice: product.price,
      imageUrl: product.images[0],
      sellerId: product.seller.id,
      sellerName: product.seller.name,
      freeShippingThreshold: 999,
      quantity: 1,
    });

    setAddedToBag(true);
    setTimeout(() => {
      setAddedToBag(false);
      router.push('/bag');
    }, 400);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={styles.navIconButton}
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color={colors.text.primary}
          />
        </Pressable>
        <Text style={styles.navTitle} numberOfLines={1}>
          {product.title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Shopping Bag, ${totalItemsCount} items`}
          onPress={() => router.push('/bag')}
          style={styles.navIconButton}
        >
          <Ionicons
            name="bag-handle-outline"
            size={22}
            color={colors.text.primary}
          />
          {totalItemsCount > 0 && (
            <View style={styles.topBagBadge}>
              <Text style={styles.topBagBadgeText}>{totalItemsCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: insets.bottom > 0 ? 110 + insets.bottom : 136,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Strict 3:4 Vertical Product Gallery */}
        <View style={styles.imageGalleryContainer}>
          <ProductImage
            uri={product.images[0]}
            aspectRatio={3 / 4}
            borderRadius={0}
            alt={product.title}
          />
          {discountPercent > 0 && (
            <View style={styles.floatingDiscountPill}>
              <Badge
                variant="sale"
                size="md"
                label={`${discountPercent}% OFF`}
              />
            </View>
          )}
        </View>

        {/* Product Details Section */}
        <View style={styles.detailsContent}>
          {/* Quiet Merchant Line */}
          <View style={styles.merchantHeader}>
            <Text style={styles.merchantName}>
              Sold by {product.seller.name} · Since {product.seller.sinceYear}
            </Text>
            {product.seller.isVerified && (
              <Badge variant="verified" size="sm" label="Verified Seller" />
            )}
          </View>

          {/* Product Title (Fraunces Heading 2) */}
          <Text style={styles.productTitle}>{product.title}</Text>

          {/* Pricing Row */}
          <View style={styles.priceRow}>
            <Text style={styles.sellingPrice}>
              ₹{product.price.toLocaleString('en-IN')}
            </Text>
            {product.compareAtPrice && (
              <Text style={styles.comparePrice}>
                ₹{product.compareAtPrice.toLocaleString('en-IN')}
              </Text>
            )}
            <Badge
              variant="sale"
              size="sm"
              label={`Save ₹${(product.compareAtPrice! - product.price).toLocaleString('en-IN')}`}
            />
          </View>

          {/* Color Swatches */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionLabel}>
              Color: <Text style={styles.activeSelectionText}>{selectedColor}</Text>
            </Text>
            <View style={styles.swatchRow}>
              {product.colors.map((c) => {
                const isSelected = selectedColor === c.name;
                return (
                  <Pressable
                    key={c.name}
                    onPress={() => setSelectedColor(c.name)}
                    style={[
                      styles.colorSwatchRing,
                      isSelected && styles.colorSwatchRingActive,
                    ]}
                  >
                    <View
                      style={[
                        styles.colorSwatchCircle,
                        { backgroundColor: c.hex },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Size Selector Pills (Strict min 48px touch targets) */}
          <View style={styles.sectionBlock}>
            <View style={styles.sizeHeaderRow}>
              <Text style={styles.sectionLabel}>
                Size: <Text style={styles.activeSelectionText}>{selectedSize}</Text>
              </Text>
              <Text style={styles.sizeGuideLink}>Size Guide (Apparel Curve)</Text>
            </View>
            <View style={styles.sizeRow}>
              {product.sizes.map((s) => {
                const isSelected = selectedSize === s.size;
                const isOOS = Boolean(s.isOutOfStock);
                return (
                  <View key={s.size} style={styles.sizePillContainer}>
                    <Pressable
                      disabled={isOOS}
                      onPress={() => setSelectedSize(s.size)}
                      style={[
                        styles.sizePill,
                        isSelected && styles.sizePillActive,
                        isOOS && styles.sizePillOOS,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sizePillText,
                          isSelected && styles.sizePillTextActive,
                          isOOS && styles.sizePillTextOOS,
                        ]}
                      >
                        {s.size}
                      </Text>
                    </Pressable>
                    {s.isLowStock && (
                      <Text style={styles.lowStockWarning}>Only {s.stock} left</Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* Product Description */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionLabel}>Fabric & Artisan Weave</Text>
            <Text style={styles.descriptionText}>{product.description}</Text>
          </View>

          {/* "About This Shop" Trust Block */}
          <View style={styles.trustCard}>
            <View style={styles.trustHeader}>
              <View style={styles.shopAvatar}>
                <Ionicons
                  name="storefront"
                  size={20}
                  color={colors.trust.oliveDeep}
                />
              </View>
              <View style={styles.shopInfo}>
                <Text style={styles.shopCardName}>{product.seller.name}</Text>
                <Text style={styles.shopLocation}>{product.seller.city}</Text>
              </View>
              <Badge variant="verified" size="sm" label="Heirloom" />
            </View>
            <Text style={styles.shopStory}>{product.seller.story}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Action Bar with 48px Terracotta Primary Button */}
      <View
        style={[
          styles.stickyFooter,
          {
            paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 32,
          },
        ]}
      >
        <View style={styles.footerPriceBlock}>
          <Text style={styles.footerPriceLabel}>Total Price</Text>
          <Text style={styles.footerPriceValue}>
            ₹{product.price.toLocaleString('en-IN')}
          </Text>
        </View>
        <View style={styles.footerButtonWrapper}>
          <Button
            title={addedToBag ? 'Added to Bag ✓' : 'Add to Bag'}
            variant="primary"
            size="md"
            fullWidth
            style={{ backgroundColor: colors.brand.primary }}
            onPress={handleAdd}
            leftIcon={
              <Ionicons
                name="bag-add-outline"
                size={18}
                color={colors.text.inverse}
              />
            }
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  navIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topBagBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: colors.brand.primary,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  topBagBadgeText: {
    color: colors.text.inverse,
    fontSize: 10,
    fontFamily: 'Outfit_600SemiBold',
    lineHeight: 12,
  },
  navTitle: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
    textAlign: 'center',
    marginHorizontal: 10,
  },
  imageGalleryContainer: {
    position: 'relative',
    width: '100%',
    backgroundColor: colors.canvas,
  },
  floatingDiscountPill: {
    position: 'absolute',
    bottom: 12,
    left: 12,
  },
  detailsContent: {
    padding: 16,
  },
  merchantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  merchantName: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  productTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 22,
    lineHeight: 28,
    color: colors.text.primary,
    marginBottom: 10,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sellingPrice: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 22,
    color: colors.text.primary,
  },
  comparePrice: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 15,
    color: colors.text.secondary,
    textDecorationLine: 'line-through',
  },
  sectionBlock: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
    marginBottom: 8,
  },
  activeSelectionText: {
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
  sizeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sizeGuideLink: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.brand.primary,
    textDecorationLine: 'underline',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 12,
  },
  colorSwatchRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatchRingActive: {
    borderColor: colors.text.primary, // Outer ring in #231F1C
  },
  colorSwatchCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sizeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sizePillContainer: {
    alignItems: 'center',
  },
  sizePill: {
    minHeight: touchTarget.minHeight, // Strict 48px minimum tactile touch target
    minWidth: touchTarget.minWidth,
    paddingHorizontal: 16,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizePillActive: {
    backgroundColor: colors.text.primary, // #231F1C
    borderColor: colors.text.primary,
  },
  sizePillOOS: {
    backgroundColor: colors.surfaceSubtle,
    borderColor: colors.borderSubtle,
    opacity: 0.5,
  },
  sizePillText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  sizePillTextActive: {
    color: colors.text.inverse,
  },
  sizePillTextOOS: {
    color: colors.text.muted,
    textDecorationLine: 'line-through',
  },
  lowStockWarning: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 10,
    color: colors.sale.burgundy, // Burgundy urgency pill
    marginTop: 4,
  },
  descriptionText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 22,
    color: colors.text.secondary,
  },
  trustCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 16,
    marginTop: 10,
  },
  trustHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  shopAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.trust.oliveLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  shopInfo: {
    flex: 1,
  },
  shopCardName: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  shopLocation: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  shopStory: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    elevation: 12,
    zIndex: 999,
    shadowColor: '#231F1C',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  footerPriceBlock: {
    marginRight: 16,
    minWidth: 80,
  },
  footerPriceLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
  },
  footerPriceValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 20,
    color: colors.text.primary,
  },
  footerButtonWrapper: {
    flex: 1,
    minHeight: 48,
  },
});
