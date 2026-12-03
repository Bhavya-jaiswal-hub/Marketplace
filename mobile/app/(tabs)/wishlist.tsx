import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radii } from '@/constants/tokens';
import { ProductImage } from '@/components/ProductImage';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { useCart } from '@/context/CartContext';

interface WishlistItem {
  id: string;
  title: string;
  price: number;
  compareAtPrice?: number;
  imageUrl: string;
  shopName: string;
  sinceYear: string;
  size: string;
  color: string;
}

export default function WishlistScreen() {
  const router = useRouter();
  const { addToCart } = useCart();
  const [items, setItems] = useState<WishlistItem[]>([]);

  const handleRemove = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMoveToBag = (item: WishlistItem) => {
    addToCart({
      productId: item.id.replace('wish-', 'artisan-'),
      productTitle: item.title,
      size: item.size,
      color: item.color,
      unitPrice: item.price,
      imageUrl: item.imageUrl,
      sellerId: item.id === 'wish-2' ? 'seller-2' : 'seller-1',
      sellerName: item.shopName,
      quantity: 1,
    });
    handleRemove(item.id);
    router.push('/bag');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>YOUR SAVED PIECES</Text>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Wishlist</Text>
            <Badge
              variant="neutral"
              size="sm"
              label={`${items.length} ${items.length === 1 ? 'item' : 'items'}`}
            />
          </View>
          <Text style={styles.subtitle}>
            Artisan garments you have saved for yourself or family
          </Text>
        </View>

        {items.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="heart-dislike-outline"
                size={36}
                color={colors.text.secondary}
              />
            </View>
            <Text style={styles.emptyTitle}>Your Wishlist is Empty</Text>
            <Text style={styles.emptySubtitle}>
              Save authentic apparel from independent shopkeepers while exploring
              the catalog.
            </Text>
            <View style={styles.emptyButtonWrapper}>
              <Button
                title="Explore Shop"
                variant="primary"
                onPress={() => router.push('/(tabs)')}
                fullWidth
              />
            </View>
          </View>
        ) : (
          <View style={styles.itemsList}>
            {items.map((item) => {
              const hasDiscount = Boolean(
                item.compareAtPrice && item.compareAtPrice > item.price
              );
              return (
                <View key={item.id} style={styles.itemCard}>
                  {/* Left: 3:4 thumbnail */}
                  <View style={styles.thumbnailContainer}>
                    <ProductImage
                      uri={item.imageUrl}
                      aspectRatio={3 / 4}
                      borderRadius={radii.md}
                      alt={item.title}
                    />
                  </View>

                  {/* Right: Info + Actions */}
                  <View style={styles.itemInfo}>
                    <View style={styles.itemTopRow}>
                      <Text style={styles.itemShop}>
                        Sold by {item.shopName}
                      </Text>
                      <Pressable
                        onPress={() => handleRemove(item.id)}
                        hitSlop={8}
                        accessibilityLabel="Remove from wishlist"
                      >
                        <Ionicons
                          name="close"
                          size={20}
                          color={colors.text.muted}
                        />
                      </Pressable>
                    </View>

                    <Text
                      style={styles.itemTitle}
                      numberOfLines={2}
                      ellipsizeMode="tail"
                    >
                      {item.title}
                    </Text>

                    <Text style={styles.itemVariant}>
                      Selected: {item.size} · {item.color}
                    </Text>

                    <View style={styles.priceRow}>
                      <Text style={styles.currentPrice}>
                        ₹{item.price.toLocaleString('en-IN')}
                      </Text>
                      {hasDiscount && (
                        <Text style={styles.originalPrice}>
                          ₹{item.compareAtPrice!.toLocaleString('en-IN')}
                        </Text>
                      )}
                    </View>

                    <View style={styles.actionRow}>
                      <Button
                        title="Move to Bag"
                        variant="primary"
                        size="sm"
                        onPress={() => handleMoveToBag(item)}
                        leftIcon={
                          <Ionicons
                            name="bag-add-outline"
                            size={16}
                            color={colors.text.inverse}
                          />
                        }
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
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
    paddingBottom: 24,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  eyebrow: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 26,
    lineHeight: 32,
    color: colors.text.primary,
  },
  subtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.secondary,
    marginTop: 4,
  },
  itemsList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 12,
  },
  thumbnailContainer: {
    width: 90,
  },
  itemInfo: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'space-between',
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemShop: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.text.secondary,
  },
  itemTitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    lineHeight: 18,
    color: colors.text.primary,
    marginTop: 2,
  },
  itemVariant: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 4,
  },
  currentPrice: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  originalPrice: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    textDecorationLine: 'line-through',
  },
  actionRow: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 20,
    color: colors.text.primary,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyButtonWrapper: {
    width: '100%',
    maxWidth: 240,
  },
});
