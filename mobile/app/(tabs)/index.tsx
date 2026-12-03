import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radii } from '@/constants/tokens';
import { ProductCard } from '@/components/ProductCard';
import { Badge } from '@/components/Badge';
import { useProducts } from '@/api/services';
import { useCart } from '@/context/CartContext';

const QUICK_CATEGORIES = [
  { id: 'all', label: 'All Apparel' },
  { id: 'men', label: "Men's Classic" },
  { id: 'women', label: "Women's Artisan" },
  { id: 'kids', label: 'Kids & Family' },
  { id: 'fabrics', label: 'Handloom Khadi' },
];

export default function ShopScreen() {
  const router = useRouter();
  const { totalItemsCount } = useCart();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const { data: apiProducts, isLoading, refetch } = useProducts();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch().catch(() => {});
    setRefreshing(false);
  };

  const displayProducts = (apiProducts || [])
    .map((p) => ({
      id: p.id,
      title: p.name || p.title,
      price: Number(p.price),
      compareAtPrice: p.compareAtPrice != null ? Number(p.compareAtPrice) : null,
      imageUrl:
        p.primaryImage ||
        p.images?.[0]?.imageUrl ||
        p.variants?.[0]?.images?.[0]?.imageUrl ||
        null,
      shopName: p.seller?.displayName || 'Local Shopkeeper',
      sinceYear: p.seller?.sinceYear || '1995',
      isVerifiedSeller: p.seller?.isVerified ?? true,
    }))
    .filter((p) =>
      searchQuery.trim()
        ? p.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
        : true
    );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand.primary}
          />
        }
      >
        {/* Marketplace Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>WARM EARTHY ARTISAN & APPAREL</Text>
            <Text style={styles.brandTitle}>The Marketplace</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Shopping Bag, ${totalItemsCount} items`}
            onPress={() => router.push('/bag')}
            style={styles.bagIconButton}
          >
            <Ionicons
              name="bag-handle-outline"
              size={22}
              color={colors.text.primary}
            />
            {totalItemsCount > 0 && (
              <View style={styles.bagBadge}>
                <Text style={styles.bagBadgeText}>{totalItemsCount}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* Quiet Gallery Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons
            name="search-outline"
            size={18}
            color={colors.text.secondary}
            style={styles.searchIcon}
          />
          <TextInput
            placeholder="Search kurtas, sarees, jackets, kids wear..."
            placeholderTextColor={colors.text.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')}>
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.text.muted}
              />
            </Pressable>
          )}
        </View>

        {/* Artisan Story / Quiet Gallery Banner */}
        <View style={styles.heroBanner}>
          <View style={styles.bannerBadgeRow}>
            <Badge
              variant="verified"
              label="Local Shopkeepers & Weavers"
              size="sm"
            />
          </View>
          <Text style={styles.bannerTitle}>
            Authentic weaves from multi-generational shopkeepers
          </Text>
          <Text style={styles.bannerSubtitle}>
            Quiet gallery craftsmanship for Men, Women & Kids. Framed to let pure
            fabrics shine.
          </Text>
        </View>

        {/* Quick Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesRow}
        >
          {QUICK_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={[
                  styles.categoryPill,
                  isSelected && styles.categoryPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    isSelected && styles.categoryPillTextActive,
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Section Heading */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Curated Collections</Text>
          <Text style={styles.sectionSubtitle}>
            Phone-shot gallery frame · 3:4 apparel ratio
          </Text>
        </View>

        {/* Product Cards 2-Column Grid */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.brand.primary} />
            <Text style={styles.loadingText}>Fetching artisan apparel...</Text>
          </View>
        ) : displayProducts.length === 0 ? (
          <View style={styles.loadingContainer}>
            <Ionicons name="shirt-outline" size={36} color={colors.text.muted} />
            <Text style={styles.loadingText}>
              No garments found. Pull down to refresh.
            </Text>
          </View>
        ) : (
          <View style={styles.productGrid}>
            {displayProducts.map((product) => (
              <View key={product.id} style={styles.gridItem}>
                <ProductCard
                  id={product.id}
                  title={product.title}
                  price={product.price}
                  compareAtPrice={product.compareAtPrice}
                  imageUrl={product.imageUrl}
                  shopName={product.shopName}
                  sinceYear={product.sinceYear}
                  isVerifiedSeller={product.isVerifiedSeller}
                  onPress={() => router.push(`/products/${product.id}` as any)}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas, // #FAF7F2 Cream silk
  },
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    paddingBottom: 36,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  eyebrow: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    color: colors.text.secondary,
    marginBottom: 2,
  },
  brandTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 26,
    lineHeight: 32,
    color: colors.text.primary,
    letterSpacing: -0.4,
  },
  bagIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  bagBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: colors.brand.primary,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bagBadgeText: {
    color: colors.text.inverse,
    fontSize: 10,
    fontFamily: 'Outfit_600SemiBold',
    lineHeight: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 14,
    paddingHorizontal: 12,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.primary,
    height: '100%',
  },
  heroBanner: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    marginHorizontal: 16,
    padding: 16,
    marginBottom: 16,
  },
  bannerBadgeRow: {
    marginBottom: 8,
  },
  bannerTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    lineHeight: 24,
    color: colors.text.primary,
    marginBottom: 6,
  },
  bannerSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
  },
  categoriesRow: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 8,
  },
  categoryPill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryPillActive: {
    backgroundColor: colors.text.primary, // Deep espresso pill for active filter
    borderColor: colors.text.primary,
  },
  categoryPillText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  categoryPillTextActive: {
    color: colors.text.inverse, // Pure white text
  },
  sectionHeader: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 20,
    lineHeight: 26,
    color: colors.text.primary,
  },
  sectionSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
    marginTop: 2,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
  },
  gridItem: {
    width: '50%',
    padding: 4,
  },
  loadingContainer: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 8,
  },
});
