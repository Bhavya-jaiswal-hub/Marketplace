import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { ProductImage } from '@/components/ProductImage';
import {
  VariantMatrixTable,
  VariantMatrixRow,
  getAllowedSizesFromSizeSet,
  validateVariantMatrix,
} from '@/components/seller/VariantMatrixTable';
import { useSeller } from '@/context/SellerContext';
import {
  useSellerApprovedCategories,
  useSellerProduct,
  useCreateProductMutation,
  useUpdateProductMutation,
} from '@/api/seller';
import { ProductStatus, SellerCategoryItemDto } from '@/api/types';

const MAX_GALLERY_IMAGES = 5;

export default function SellerProductEditScreen() {
  const router = useRouter();
  const { productId } = useLocalSearchParams<{ productId?: string }>();
  const isEditMode = Boolean(productId);

  const { sellerProfile } = useSeller();
  const {
    data: approvedCategories = [],
    isLoading: loadingCategories,
    isError: categoriesError,
    error: categoriesErrorObj,
    refetch: refetchCategories,
  } = useSellerApprovedCategories(true);
  const { data: existingProduct, isLoading: loadingProduct } =
    useSellerProduct(productId);

  const createMutation = useCreateProductMutation();
  const updateMutation = useUpdateProductMutation();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mrpInput, setMrpInput] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [status, setStatus] = useState<ProductStatus>(ProductStatus.ACTIVE);
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [variants, setVariants] = useState<VariantMatrixRow[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate form when editing an existing product
  useEffect(() => {
    if (isEditMode && existingProduct && !hydrated) {
      setTitle(existingProduct.name || existingProduct.title || '');
      setDescription(existingProduct.description || '');
      setPriceInput(existingProduct.price != null ? String(existingProduct.price) : '');
      const mrpVal = existingProduct.compareAtPrice ?? existingProduct.mrp;
      setMrpInput(mrpVal != null ? String(mrpVal) : '');
      setSelectedCategoryId(
        existingProduct.categoryId || existingProduct.subcategoryId || ''
      );
      setStatus(existingProduct.status || ProductStatus.ACTIVE);
      const existingImgs = (existingProduct.images || []).map((img) => img.imageUrl);
      if (existingImgs.length === 0 && existingProduct.primaryImage) {
        existingImgs.push(existingProduct.primaryImage);
      }
      setImages(existingImgs);
      setVariants(
        (existingProduct.variants || []).map((v) => ({
          id: v.id,
          size: v.size,
          color: v.color,
          sku: v.sku,
          stockQuantity: v.stockQuantity ?? 0,
          lowStockThreshold: v.lowStockThreshold ?? 5,
          priceOverride: v.priceOverride ?? undefined,
        }))
      );
      setHydrated(true);
    }
  }, [isEditMode, existingProduct, hydrated]);

  // Flatten categories so subcategories (with SizeSets) are directly selectable
  const selectableCategories: SellerCategoryItemDto[] = useMemo(() => {
    return approvedCategories;
  }, [approvedCategories]);

  const activeCategory = useMemo(
    () =>
      selectableCategories.find(
        (c) => (c.id || c.categoryId) === selectedCategoryId
      ) || null,
    [selectableCategories, selectedCategoryId]
  );

  const activeSizeSet = activeCategory?.sizeSet || null;
  const allowedSizes = useMemo(
    () => getAllowedSizesFromSizeSet(activeSizeSet),
    [activeSizeSet]
  );

  const numericPrice = parseFloat(priceInput);
  const numericMrp = parseFloat(mrpInput);
  const discountPercent = useMemo(() => {
    if (
      !Number.isNaN(numericMrp) &&
      !Number.isNaN(numericPrice) &&
      numericMrp > numericPrice &&
      numericPrice > 0
    ) {
      return Math.round(((numericMrp - numericPrice) / numericMrp) * 100);
    }
    return 0;
  }, [numericMrp, numericPrice]);

  const handleAddImage = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (images.length >= MAX_GALLERY_IMAGES) {
      setErrorMessage(`You can upload up to ${MAX_GALLERY_IMAGES} 3:4 lookbook photos.`);
      return;
    }
    setImages((prev) => [...prev, trimmed]);
    setImageUrlInput('');
    setErrorMessage(null);
  };

  const handleMoveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const temp = next[index];
    next[index] = next[target];
    next[target] = temp;
    setImages(next);
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async () => {
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage('Garment title is required.');
      return;
    }
    if (!selectedCategoryId) {
      setErrorMessage('Please select an approved apparel subcategory.');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      setErrorMessage('Selling price must be greater than ₹0.');
      return;
    }
    if (!Number.isNaN(numericMrp) && numericMrp > 0 && numericPrice > numericMrp) {
      setErrorMessage('Selling price cannot exceed MRP.');
      return;
    }

    const matrixCheck = validateVariantMatrix(variants, allowedSizes);
    if (!matrixCheck.valid) {
      setErrorMessage(matrixCheck.error || 'Please add at least one valid variant.');
      return;
    }

    try {
      if (isEditMode && productId) {
        await updateMutation.mutateAsync({
          productId,
          payload: {
            name: title.trim(),
            description: description.trim() || undefined,
            price: numericPrice,
            compareAtPrice: !Number.isNaN(numericMrp) && numericMrp > 0 ? numericMrp : undefined,
            categoryId: selectedCategoryId,
            status,
          },
        });
      } else {
        await createMutation.mutateAsync({
          name: title.trim(),
          description: description.trim() || undefined,
          price: numericPrice,
          compareAtPrice: !Number.isNaN(numericMrp) && numericMrp > 0 ? numericMrp : undefined,
          categoryId: selectedCategoryId,
          images: images.map((url, idx) => ({
            imageUrl: url,
            isPrimary: idx === 0,
            displayOrder: idx,
          })),
          variants: variants.map((v) => ({
            size: v.size,
            color: v.color,
            sku: v.sku.trim(),
            stockQuantity: v.stockQuantity,
            lowStockThreshold: v.lowStockThreshold,
            priceOverride: v.priceOverride,
          })),
        });
      }
      router.replace('/seller/catalog');
    } catch (err: any) {
      setErrorMessage(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to save garment. Please check your inputs.'
      );
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  if (isEditMode && loadingProduct) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
        <Text style={styles.loadingText}>Loading garment studio...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container} testID="product-editor-studio">
      {/* Top Header */}
      <View style={styles.headerBar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          testID="editor-back-button"
          accessibilityLabel="Back to catalog"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <View style={styles.headerTextGroup}>
          <Text style={styles.headerTitle}>
            {isEditMode ? 'Edit Apparel' : 'Add Apparel'}
          </Text>
          <Text style={styles.headerSubtitle}>
            3:4 Lookbook · Size Set · Variant Matrix
          </Text>
        </View>
        <Button
          title={isSaving ? 'Saving...' : 'Save'}
          variant="primary"
          size="sm"
          loading={isSaving}
          onPress={handleSave}
          testID="save-product-button"
        />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Validation Error Banner */}
        {errorMessage && (
          <View style={styles.errorBanner} testID="product-editor-error">
            <Ionicons name="alert-circle" size={18} color={colors.status.error} />
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        )}

        {/* 1. 3:4 Portrait Lookbook Image Gallery */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>3:4 Lookbook Gallery</Text>
            <Text style={styles.cardCounter}>
              {images.length}/{MAX_GALLERY_IMAGES}
            </Text>
          </View>
          <Text style={styles.cardHint}>
            Strict 3:4 portrait aspect ratio on warm #FAF7F2 canvas. First photo is your primary cover.
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.galleryRow}
          >
            {images.map((uri, idx) => (
              <View
                key={`${uri}-${idx}`}
                style={styles.galleryItem}
                testID={`gallery-image-${idx}`}
              >
                <View style={styles.galleryFrame}>
                  <ProductImage
                    uri={uri}
                    aspectRatio={3 / 4}
                    borderRadius={radii.md}
                    testID={`gallery-product-image-${idx}`}
                  />
                  {idx === 0 && (
                    <View style={styles.primaryTag}>
                      <Text style={styles.primaryTagText}>Primary</Text>
                    </View>
                  )}
                </View>
                <View style={styles.galleryActions}>
                  <Pressable
                    onPress={() => handleMoveImage(idx, -1)}
                    disabled={idx === 0}
                    style={[styles.iconBtn, idx === 0 && styles.iconBtnDisabled]}
                    testID={`gallery-move-left-${idx}`}
                  >
                    <Ionicons name="chevron-back" size={14} color={colors.text.primary} />
                  </Pressable>
                  <Pressable
                    onPress={() => handleMoveImage(idx, 1)}
                    disabled={idx === images.length - 1}
                    style={[
                      styles.iconBtn,
                      idx === images.length - 1 && styles.iconBtnDisabled,
                    ]}
                    testID={`gallery-move-right-${idx}`}
                  >
                    <Ionicons name="chevron-forward" size={14} color={colors.text.primary} />
                  </Pressable>
                  <Pressable
                    onPress={() => handleRemoveImage(idx)}
                    style={styles.iconBtn}
                    testID={`gallery-remove-${idx}`}
                  >
                    <Ionicons name="close" size={14} color={colors.status.error} />
                  </Pressable>
                </View>
              </View>
            ))}

            {images.length === 0 && (
              <View style={styles.emptyGalleryPlaceholder} testID="gallery-empty-placeholder">
                <Ionicons name="camera-outline" size={28} color={colors.text.muted} />
                <Text style={styles.emptyGalleryText}>3:4 Portrait</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.addImageRow}>
            <TextInput
              value={imageUrlInput}
              onChangeText={setImageUrlInput}
              placeholder="Paste lookbook image URL (https://...)"
              placeholderTextColor={colors.text.muted}
              style={styles.inputFlex}
              autoCapitalize="none"
              testID="image-url-input"
            />
            <Button
              title="Add"
              variant="secondary"
              size="sm"
              onPress={handleAddImage}
              testID="add-image-button"
            />
          </View>
        </View>

        {/* 2. General Information & Pricing */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Garment Details & Pricing</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Garment Title *</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Handwoven Chanderi Cotton Kurta"
              placeholderTextColor={colors.text.muted}
              style={styles.input}
              testID="product-title-input"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Fabric & Care Story</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Describe weave, GSM, silhouette, and wash care..."
              placeholderTextColor={colors.text.muted}
              style={[styles.input, styles.textArea]}
              multiline
              numberOfLines={3}
              testID="product-description-input"
            />
          </View>

          <View style={styles.priceRow}>
            <View style={styles.priceCol}>
              <Text style={styles.label}>MRP (₹)</Text>
              <TextInput
                value={mrpInput}
                onChangeText={setMrpInput}
                placeholder="2499"
                placeholderTextColor={colors.text.muted}
                keyboardType="numeric"
                style={styles.input}
                testID="product-mrp-input"
              />
            </View>
            <View style={styles.priceCol}>
              <Text style={styles.label}>Selling Price (₹) *</Text>
              <TextInput
                value={priceInput}
                onChangeText={setPriceInput}
                placeholder="1799"
                placeholderTextColor={colors.text.muted}
                keyboardType="numeric"
                style={styles.input}
                testID="product-price-input"
              />
            </View>
          </View>

          {discountPercent > 0 && (
            <View style={styles.discountRow} testID="discount-preview-badge">
              <Badge variant="sale" size="sm" label={`${discountPercent}% OFF`} />
              <Text style={styles.discountHint}>
                Shown to shoppers against ₹{numericMrp} MRP
              </Text>
            </View>
          )}
        </View>

        {/* 3. Subcategory & Size Set Binding */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Apparel Subcategory & Size Set *</Text>
          <Text style={styles.cardHint}>
            Selecting an approved subcategory binds its Admin-managed Size Set to your variant matrix.
          </Text>

          {loadingCategories ? (
            <ActivityIndicator size="small" color={colors.brand.primary} />
          ) : categoriesError ? (
            <View style={styles.errorBanner} testID="categories-error-banner">
              <Ionicons name="alert-circle" size={18} color={colors.status.error} />
              <Text style={styles.errorBannerText}>
                {(categoriesErrorObj as any)?.message ||
                  'Could not load approved categories. Please check your session and retry.'}
              </Text>
              <Button
                title="Retry"
                variant="secondary"
                size="sm"
                onPress={() => refetchCategories()}
                testID="retry-categories-button"
              />
            </View>
          ) : selectableCategories.length === 0 ? (
            <View style={styles.emptyNotice}>
              <Text style={styles.emptyNoticeText}>
                No approved categories found. Request category access in Store settings.
              </Text>
            </View>
          ) : (
            <View style={styles.categoryWrap}>
              {selectableCategories.map((cat, idx) => {
                const catId = cat.id || cat.categoryId || '';
                const isSelected = Boolean(
                  selectedCategoryId && catId && selectedCategoryId === catId
                );
                return (
                  <Pressable
                    key={catId || cat.sellerCategoryId || `cat-${idx}`}
                    onPress={() => {
                      if (catId) setSelectedCategoryId(catId);
                    }}
                    style={[
                      styles.categoryChip,
                      isSelected && styles.categoryChipActive,
                    ]}
                    testID={`category-option-${catId || idx}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        isSelected && styles.categoryChipTextActive,
                      ]}
                    >
                      {cat.name}
                    </Text>
                    {cat.sizeSet && (
                      <Text style={styles.categorySizeSetSub}>
                        {cat.sizeSet.name}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* 4. Size x Color Variant Matrix Generator */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Size × Color Variant Matrix</Text>
          <VariantMatrixTable
            sizeSet={activeSizeSet}
            productTitle={title}
            storePrefix={sellerProfile?.displayName || 'ARTISAN'}
            variants={variants}
            onChange={setVariants}
          />
        </View>

        {/* 5. Visibility Controls */}
        <View style={styles.card}>
          <View style={styles.visibilityRow}>
            <View style={styles.visibilityText}>
              <Text style={styles.cardTitle}>Listing Visibility</Text>
              <Text style={styles.cardHint}>
                {status === ProductStatus.PAUSED
                  ? 'Currently unavailable to shoppers (PAUSED)'
                  : 'Live on storefront for shoppers (ACTIVE)'}
              </Text>
            </View>
            <Switch
              value={status === ProductStatus.ACTIVE}
              onValueChange={(val) =>
                setStatus(val ? ProductStatus.ACTIVE : ProductStatus.PAUSED)
              }
              trackColor={{ false: colors.border, true: colors.trust.olive }}
              thumbColor={colors.surface}
              testID="visibility-status-switch"
            />
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.secondary,
  },
  headerBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextGroup: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: colors.status.error,
    borderRadius: radii.md,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.status.error,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  cardCounter: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.text.secondary,
  },
  cardHint: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  galleryRow: {
    gap: 12,
    paddingVertical: 4,
  },
  galleryItem: {
    width: 96,
    gap: 6,
  },
  galleryFrame: {
    width: 96,
    aspectRatio: 3 / 4,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  primaryTag: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: colors.brand.primary,
    borderRadius: radii.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  primaryTagText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 10,
    color: colors.text.inverse,
  },
  galleryActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDisabled: {
    opacity: 0.35,
  },
  emptyGalleryPlaceholder: {
    width: 96,
    aspectRatio: 3 / 4,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  emptyGalleryText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.text.muted,
  },
  addImageRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inputFlex: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    paddingHorizontal: 12,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    paddingHorizontal: 12,
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.primary,
  },
  textArea: {
    height: 84,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  priceRow: {
    flexDirection: 'row',
    gap: 12,
  },
  priceCol: {
    flex: 1,
    gap: 6,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  discountHint: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  categoryChipActive: {
    backgroundColor: colors.brand.light,
    borderColor: colors.brand.primary,
  },
  categoryChipText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  categoryChipTextActive: {
    color: colors.brand.deep,
  },
  categorySizeSetSub: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
    marginTop: 2,
  },
  emptyNotice: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.md,
    padding: 12,
  },
  emptyNoticeText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  visibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  visibilityText: {
    flex: 1,
    gap: 2,
  },
  bottomSpacer: {
    height: 32,
  },
});
