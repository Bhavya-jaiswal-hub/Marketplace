import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Switch,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { ProductImage } from '@/components/ProductImage';
import {
  useSellerProducts,
  useToggleProductStatusMutation,
  useDeleteProductMutation,
  useDuplicateProductMutation,
  useAdjustVariantStockMutation,
} from '@/api/seller';
import { ProductDto, ProductStatus } from '@/api/types';

type CatalogFilter = 'ALL' | 'ACTIVE' | 'PAUSED' | 'LOW_STOCK' | 'DRAFTS';

function getTotalStock(product: ProductDto): number {
  if (product.variants && product.variants.length > 0) {
    return product.variants.reduce((sum, v) => sum + (v.stockQuantity ?? 0), 0);
  }
  return product.availableQuantity ?? 0;
}

function hasLowStockVariant(product: ProductDto): boolean {
  if (product.variants && product.variants.length > 0) {
    return product.variants.some(
      (v) => (v.stockQuantity ?? 0) <= (v.lowStockThreshold ?? 5)
    );
  }
  return Boolean(product.isLowStock);
}

export default function SellerCatalogScreen() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<CatalogFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const {
    data: products = [],
    isLoading,
    isError,
    error,
    isRefetching,
    refetch,
  } = useSellerProducts();
  const toggleStatusMutation = useToggleProductStatusMutation();
  const deleteMutation = useDeleteProductMutation();
  const duplicateMutation = useDuplicateProductMutation();
  const adjustStockMutation = useAdjustVariantStockMutation();

  const filters: Array<{ key: CatalogFilter; label: string }> = [
    { key: 'ALL', label: 'All' },
    { key: 'ACTIVE', label: 'Active' },
    { key: 'PAUSED', label: 'Paused' },
    { key: 'LOW_STOCK', label: 'Low Stock' },
    { key: 'DRAFTS', label: 'Drafts' },
  ];

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activeFilter === 'ACTIVE' && p.status !== ProductStatus.ACTIVE) {
        return false;
      }
      if (activeFilter === 'PAUSED' && p.status !== ProductStatus.PAUSED) {
        return false;
      }
      if (activeFilter === 'LOW_STOCK' && !hasLowStockVariant(p)) {
        return false;
      }
      if (activeFilter === 'DRAFTS' && p.status !== ProductStatus.HIDDEN) {
        return false;
      }
      if (q) {
        const titleMatch = (p.name || p.title || '').toLowerCase().includes(q);
        const skuMatch = (p.variants || []).some((v) =>
          v.sku.toLowerCase().includes(q)
        );
        return titleMatch || skuMatch;
      }
      return true;
    });
  }, [products, activeFilter, searchQuery]);

  const handleToggleStatus = (product: ProductDto) => {
    const nextStatus = product.status === ProductStatus.ACTIVE ? 'PAUSED' : 'ACTIVE';
    toggleStatusMutation.mutate({ productId: product.id, nextStatus });
  };

  const handleQuickStockAdjust = (variantId: string, delta: number, currentStock: number) => {
    const nextQty = Math.max(0, currentStock + delta);
    adjustStockMutation.mutate({
      variantId,
      payload: {
        quantity: nextQty,
        mode: 'SET',
        reason: delta > 0 ? 'Quick stock increment' : 'Quick stock decrement',
      },
    });
  };

  const handleDuplicate = (product: ProductDto) => {
    const baseSku = product.sku || product.variants?.[0]?.sku || 'SKU';
    const newSku = `${baseSku}-COPY-${Date.now().toString().slice(-4)}`;
    duplicateMutation.mutate({
      productId: product.id,
      payload: {
        newSku,
        name: `${product.name || product.title} (Copy)`,
      },
    });
  };

  const handleArchive = (productId: string) => {
    deleteMutation.mutate(productId);
  };

  return (
    <View style={styles.container} testID="seller-catalog-screen">
      {/* Top Action Bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarTextContainer}>
          <Text style={styles.topBarTitle}>Apparel Catalog</Text>
          <Text style={styles.topBarSubtitle}>
            Manage 3:4 portrait lookbooks, size sets & live inventory
          </Text>
        </View>
        <Button
          title="+ Add Apparel"
          variant="primary"
          size="sm"
          onPress={() => router.push('/seller-product-edit' as any)}
          testID="seller-add-apparel-button"
        />
      </View>

      {/* Search Bar */}
      <View style={styles.searchBarContainer}>
        <View style={styles.searchInputWrapper}>
          <Ionicons name="search-outline" size={16} color={colors.text.muted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search garment title or variant SKU..."
            placeholderTextColor={colors.text.muted}
            style={styles.searchInput}
            testID="catalog-search-input"
          />
        </View>
      </View>

      {/* Filter Chips Bar */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {filters.map((f) => {
            const isSelected = activeFilter === f.key;
            return (
              <Pressable
                key={f.key}
                style={[
                  styles.filterChip,
                  isSelected && styles.filterChipActive,
                ]}
                onPress={() => setActiveFilter(f.key)}
                testID={`catalog-filter-${f.key.toLowerCase()}`}
              >
                <Text
                  style={[
                    styles.filterText,
                    isSelected && styles.filterTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Catalog Content Area */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={colors.brand.primary}
          />
        }
      >
        {isLoading ? (
          <View style={styles.loadingState} testID="catalog-loading">
            <ActivityIndicator size="large" color={colors.brand.primary} />
            <Text style={styles.loadingText}>Loading your garments...</Text>
          </View>
        ) : isError ? (
          <View style={styles.emptyStateCard} testID="catalog-error-state">
            <View style={styles.emptyIconCircle}>
              <Ionicons name="alert-circle-outline" size={40} color={colors.status.error} />
            </View>
            <Text style={styles.emptyTitle}>Could Not Load Catalog</Text>
            <Text style={styles.emptyDescription}>
              {(error as any)?.status === 429 ||
              String((error as any)?.message || '')
                .toLowerCase()
                .includes('too many requests')
                ? 'Rate limit reached (Too Many Requests). Please wait 15–30 seconds and tap Retry.'
                : (error as any)?.message ||
                  'Your session may have expired or the server is unreachable. Please sign in again or retry.'}
            </Text>
            <View style={styles.emptyActionWrapper}>
              <Button
                title="Retry"
                variant="primary"
                size="md"
                onPress={() => refetch()}
                testID="catalog-retry-button"
              />
            </View>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyStateCard} testID="catalog-empty-state">
            <View style={styles.emptyIconCircle}>
              <Ionicons name="shirt-outline" size={40} color={colors.text.muted} />
            </View>
            <Text style={styles.emptyTitle}>Your Craft Collection</Text>
            <Text style={styles.emptyDescription}>
              Add clothing items with high-resolution 3:4 portrait photos, fabric story, and variant SKU inventory matrix.
            </Text>
            <View style={styles.emptyActionWrapper}>
              <Button
                title="Add Your First Garment"
                variant="primary"
                size="md"
                onPress={() => router.push('/seller-product-edit' as any)}
                leftIcon={<Ionicons name="add" size={18} color={colors.text.inverse} />}
                testID="empty-add-apparel-button"
              />
            </View>
          </View>
        ) : (
          <View style={styles.productList}>
            {filteredProducts.map((product) => {
              const displayTitle = product.name || product.title;
              const thumbUrl =
                product.primaryImage || product.images?.[0]?.imageUrl || null;
              const totalStock = getTotalStock(product);
              const isLowStock = hasLowStockVariant(product);
              const isPaused = product.status === ProductStatus.PAUSED;
              const leadVariant = product.variants?.[0];

              return (
                <View
                  key={product.id}
                  style={styles.garmentCard}
                  testID={`catalog-product-card-${product.id}`}
                >
                  <View style={styles.garmentMainRow}>
                    <View style={styles.thumbnailFrame}>
                      <ProductImage
                        uri={thumbUrl}
                        aspectRatio={3 / 4}
                        borderRadius={radii.md}
                        testID={`catalog-thumbnail-${product.id}`}
                      />
                    </View>

                    <View style={styles.garmentInfo}>
                      <View style={styles.titleRow}>
                        <Text style={styles.garmentTitle} numberOfLines={2}>
                          {displayTitle}
                        </Text>
                        <Switch
                          value={product.status === ProductStatus.ACTIVE}
                          onValueChange={() => handleToggleStatus(product)}
                          trackColor={{ false: colors.border, true: colors.trust.olive }}
                          thumbColor={colors.surface}
                          testID={`catalog-status-switch-${product.id}`}
                        />
                      </View>

                      <Text style={styles.subcategoryLabel}>
                        {product.category?.name || 'Apparel'} ·{' '}
                        {product.variants?.length ?? product.variantCount ?? 0} variants
                      </Text>

                      <View style={styles.priceBadgeRow}>
                        <Text style={styles.priceText}>₹{product.price}</Text>
                        {product.compareAtPrice && product.compareAtPrice > product.price ? (
                          <Text style={styles.mrpText}>₹{product.compareAtPrice}</Text>
                        ) : null}
                        {isPaused && (
                          <Badge
                            variant="warning"
                            size="sm"
                            label="Paused"
                            testID={`catalog-paused-badge-${product.id}`}
                          />
                        )}
                        {isLowStock && (
                          <Badge
                            variant="sale"
                            size="sm"
                            label="Low Stock"
                            testID={`catalog-low-stock-badge-${product.id}`}
                          />
                        )}
                      </View>

                      {isPaused && (
                        <Text style={styles.pausedNotice}>
                          Currently unavailable to shoppers
                        </Text>
                      )}

                      <View style={styles.stockSummaryRow}>
                        <Text style={styles.stockSummaryText}>
                          Total Stock: {totalStock}
                        </Text>
                        {leadVariant && (
                          <View style={styles.quickStockControls}>
                            <Pressable
                              onPress={() =>
                                handleQuickStockAdjust(
                                  leadVariant.id,
                                  -1,
                                  leadVariant.stockQuantity
                                )
                              }
                              style={styles.quickStockBtn}
                              testID={`quick-stock-dec-${leadVariant.id}`}
                            >
                              <Ionicons name="remove" size={14} color={colors.text.primary} />
                            </Pressable>
                            <Text style={styles.quickStockLabel} testID={`quick-stock-val-${leadVariant.id}`}>
                              {leadVariant.size}/{leadVariant.color}: {leadVariant.stockQuantity}
                            </Text>
                            <Pressable
                              onPress={() =>
                                handleQuickStockAdjust(
                                  leadVariant.id,
                                  1,
                                  leadVariant.stockQuantity
                                )
                              }
                              style={styles.quickStockBtn}
                              testID={`quick-stock-inc-${leadVariant.id}`}
                            >
                              <Ionicons name="add" size={14} color={colors.text.primary} />
                            </Pressable>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>

                  {/* Quick Actions Footer */}
                  <View style={styles.actionsFooter}>
                    <Pressable
                      onPress={() =>
                        router.push(`/seller-product-edit?productId=${product.id}` as any)
                      }
                      style={styles.actionPill}
                      testID={`catalog-edit-${product.id}`}
                    >
                      <Ionicons name="create-outline" size={15} color={colors.text.primary} />
                      <Text style={styles.actionPillText}>Edit</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDuplicate(product)}
                      style={styles.actionPill}
                      testID={`catalog-duplicate-${product.id}`}
                    >
                      <Ionicons name="copy-outline" size={15} color={colors.text.primary} />
                      <Text style={styles.actionPillText}>Duplicate</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleArchive(product.id)}
                      style={styles.actionPill}
                      testID={`catalog-archive-${product.id}`}
                    >
                      <Ionicons name="archive-outline" size={15} color={colors.status.error} />
                      <Text style={[styles.actionPillText, { color: colors.status.error }]}>
                        Archive
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  topBar: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  topBarTextContainer: {
    flex: 1,
  },
  topBarTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  topBarSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  searchBarContainer: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
  },
  filterBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 8,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: 'row',
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.brand.light,
    borderColor: colors.brand.primary,
  },
  filterText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.secondary,
  },
  filterTextActive: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.primary,
  },
  scrollArea: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  loadingState: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  emptyStateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 48,
    paddingHorizontal: 24,
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 20,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyDescription: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  emptyActionWrapper: {
    minWidth: 200,
  },
  productList: {
    gap: 12,
  },
  garmentCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 10,
  },
  garmentMainRow: {
    flexDirection: 'row',
    gap: 12,
  },
  thumbnailFrame: {
    width: 84,
    aspectRatio: 3 / 4,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  garmentInfo: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  garmentTitle: {
    flex: 1,
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  subcategoryLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  priceBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  priceText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  mrpText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.muted,
    textDecorationLine: 'line-through',
  },
  pausedNotice: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.status.warning,
  },
  stockSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  stockSummaryText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  quickStockControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.canvas,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  quickStockBtn: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickStockLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.text.primary,
  },
  actionsFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionPillText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.primary,
  },
});
