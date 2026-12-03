import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { SizeSetDto } from '@/api/types';

export interface ColorSwatchOption {
  name: string;
  hex: string;
}

export const APPAREL_COLOR_PALETTE: ColorSwatchOption[] = [
  { name: 'Ivory', hex: '#F4EFE6' },
  { name: 'Terracotta', hex: '#C4593E' },
  { name: 'Navy', hex: '#1E293B' },
  { name: 'Olive', hex: '#5D6C52' },
  { name: 'Mustard', hex: '#D97706' },
  { name: 'Burgundy', hex: '#73222B' },
  { name: 'Charcoal', hex: '#231F1C' },
  { name: 'Rose', hex: '#BE185D' },
  { name: 'Sage', hex: '#84A98C' },
  { name: 'Sand', hex: '#D6C7B2' },
];

export interface VariantMatrixRow {
  id?: string;
  size: string;
  color: string;
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
  priceOverride?: number;
}

function sanitizeSkuSegment(input: string, fallback: string): string {
  const cleaned = input
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export function generateVariantSku(
  storePrefix: string,
  productTitle: string,
  color: string,
  size: string
): string {
  const storePart = sanitizeSkuSegment(storePrefix, 'ARTISAN').slice(0, 8);
  const titlePart = sanitizeSkuSegment(productTitle, 'GARMENT').slice(0, 10);
  const colorPart = sanitizeSkuSegment(color, 'CLR').slice(0, 8);
  const sizePart = sanitizeSkuSegment(size, 'SZ').slice(0, 6);
  return `${storePart}-${titlePart}-${colorPart}-${sizePart}`;
}

export function getAllowedSizesFromSizeSet(sizeSet?: SizeSetDto | null): string[] {
  if (!sizeSet) return [];
  if (Array.isArray(sizeSet.values) && sizeSet.values.length > 0) {
    return [...sizeSet.values]
      .filter((v) => v.isActive !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((v) => v.value);
  }
  if (Array.isArray(sizeSet.sizes) && sizeSet.sizes.length > 0) {
    return sizeSet.sizes;
  }
  return [];
}

export function validateVariantMatrix(
  variants: VariantMatrixRow[],
  allowedSizes?: string[]
): { valid: boolean; error?: string } {
  if (!variants || variants.length === 0) {
    return {
      valid: false,
      error: 'Add at least one Size × Color variant with a valid SKU before saving.',
    };
  }

  const seenSkus = new Set<string>();
  for (const variant of variants) {
    if (!variant.size?.trim() || !variant.color?.trim() || !variant.sku?.trim()) {
      return {
        valid: false,
        error: 'Every variant must have a non-empty Size, Color, and SKU.',
      };
    }

    if (allowedSizes && allowedSizes.length > 0 && !allowedSizes.includes(variant.size)) {
      return {
        valid: false,
        error: `Size "${variant.size}" is not permitted in the selected category's Size Set.`,
      };
    }

    const normalizedSku = variant.sku.trim().toUpperCase();
    if (seenSkus.has(normalizedSku)) {
      return {
        valid: false,
        error: `Duplicate SKU detected: "${variant.sku}". Each variant SKU must be unique.`,
      };
    }
    seenSkus.add(normalizedSku);

    if (variant.stockQuantity < 0 || Number.isNaN(variant.stockQuantity)) {
      return {
        valid: false,
        error: `Stock quantity for ${variant.size} / ${variant.color} cannot be negative.`,
      };
    }
  }

  return { valid: true };
}

export interface VariantMatrixTableProps {
  sizeSet?: SizeSetDto | null;
  productTitle: string;
  storePrefix?: string;
  variants: VariantMatrixRow[];
  onChange: (nextVariants: VariantMatrixRow[]) => void;
}

export const VariantMatrixTable: React.FC<VariantMatrixTableProps> = ({
  sizeSet,
  productTitle,
  storePrefix = 'STORE',
  variants,
  onChange,
}) => {
  const allowedSizes = useMemo(() => getAllowedSizesFromSizeSet(sizeSet), [sizeSet]);

  const [selectedSizes, setSelectedSizes] = useState<string[]>(() =>
    Array.from(new Set(variants.map((v) => v.size)))
  );
  const [selectedColors, setSelectedColors] = useState<string[]>(() =>
    Array.from(new Set(variants.map((v) => v.color)))
  );
  const [customColorInput, setCustomColorInput] = useState('');

  // Keep selections synced if variants are hydrated asynchronously in edit mode
  useEffect(() => {
    if (variants.length > 0 && selectedSizes.length === 0 && selectedColors.length === 0) {
      setSelectedSizes(Array.from(new Set(variants.map((v) => v.size))));
      setSelectedColors(Array.from(new Set(variants.map((v) => v.color))));
    }
  }, [variants, selectedSizes.length, selectedColors.length]);

  // Filter out sizes that are no longer in the new subcategory's size set
  useEffect(() => {
    if (allowedSizes.length === 0) return;
    const validSelectedSizes = selectedSizes.filter((s) => allowedSizes.includes(s));
    if (validSelectedSizes.length !== selectedSizes.length) {
      setSelectedSizes(validSelectedSizes);
      const filteredVariants = variants.filter((v) => allowedSizes.includes(v.size));
      onChange(filteredVariants);
    }
  }, [allowedSizes]);

  const rebuildMatrix = (nextSizes: string[], nextColors: string[]) => {
    const existingByKey = new Map<string, VariantMatrixRow>();
    for (const v of variants) {
      existingByKey.set(`${v.size}::${v.color}`, v);
    }

    const nextRows: VariantMatrixRow[] = [];
    for (const color of nextColors) {
      for (const size of nextSizes) {
        const key = `${size}::${color}`;
        const existing = existingByKey.get(key);
        if (existing) {
          nextRows.push(existing);
        } else {
          nextRows.push({
            size,
            color,
            sku: generateVariantSku(storePrefix, productTitle, color, size),
            stockQuantity: 10,
            lowStockThreshold: 5,
          });
        }
      }
    }
    onChange(nextRows);
  };

  const toggleSize = (size: string) => {
    const nextSizes = selectedSizes.includes(size)
      ? selectedSizes.filter((s) => s !== size)
      : [...selectedSizes, size];
    setSelectedSizes(nextSizes);
    rebuildMatrix(nextSizes, selectedColors);
  };

  const toggleColor = (colorName: string) => {
    const nextColors = selectedColors.includes(colorName)
      ? selectedColors.filter((c) => c !== colorName)
      : [...selectedColors, colorName];
    setSelectedColors(nextColors);
    rebuildMatrix(selectedSizes, nextColors);
  };

  const handleAddCustomColor = () => {
    const trimmed = customColorInput.trim();
    if (!trimmed) return;
    if (!selectedColors.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      const nextColors = [...selectedColors, trimmed];
      setSelectedColors(nextColors);
      rebuildMatrix(selectedSizes, nextColors);
    }
    setCustomColorInput('');
  };

  const updateRowField = (
    index: number,
    patch: Partial<VariantMatrixRow>
  ) => {
    const updated = variants.map((row, idx) =>
      idx === index ? { ...row, ...patch } : row
    );
    onChange(updated);
  };

  const removeRow = (index: number) => {
    const updated = variants.filter((_, idx) => idx !== index);
    onChange(updated);
  };

  const getColorHex = (colorName: string) => {
    const match = APPAREL_COLOR_PALETTE.find(
      (c) => c.name.toLowerCase() === colorName.toLowerCase()
    );
    return match?.hex || '#9C948A';
  };

  return (
    <View style={styles.container} testID="variant-matrix-table">
      {/* Step 1: Size Set Selector */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>1. Select Sizes</Text>
          {sizeSet && (
            <View style={styles.sizeSetBadge} testID="active-size-set-badge">
              <Text style={styles.sizeSetBadgeText}>{sizeSet.name}</Text>
            </View>
          )}
        </View>

        {allowedSizes.length === 0 ? (
          <View style={styles.emptyNotice} testID="no-sizeset-notice">
            <Ionicons name="resize-outline" size={18} color={colors.text.muted} />
            <Text style={styles.emptyNoticeText}>
              Select an approved apparel subcategory above to load its assigned Size Set.
            </Text>
          </View>
        ) : (
          <View style={styles.chipGrid}>
            {allowedSizes.map((size) => {
              const isSelected = selectedSizes.includes(size);
              return (
                <Pressable
                  key={size}
                  onPress={() => toggleSize(size)}
                  style={[styles.sizePill, isSelected && styles.sizePillActive]}
                  testID={`size-pill-${size}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    style={[
                      styles.sizePillText,
                      isSelected && styles.sizePillTextActive,
                    ]}
                  >
                    {size}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Step 2: Color Swatch Picker */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionLabel}>2. Select Colors</Text>
        <View style={styles.chipGrid}>
          {APPAREL_COLOR_PALETTE.map((swatch) => {
            const isSelected = selectedColors.includes(swatch.name);
            return (
              <Pressable
                key={swatch.name}
                onPress={() => toggleColor(swatch.name)}
                style={[styles.colorChip, isSelected && styles.colorChipActive]}
                testID={`color-swatch-${swatch.name.toLowerCase()}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <View
                  style={[
                    styles.colorDot,
                    { backgroundColor: swatch.hex },
                  ]}
                />
                <Text
                  style={[
                    styles.colorChipText,
                    isSelected && styles.colorChipTextActive,
                  ]}
                >
                  {swatch.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Custom Color Input */}
        <View style={styles.customColorRow}>
          <TextInput
            value={customColorInput}
            onChangeText={setCustomColorInput}
            placeholder="Custom color (e.g. Banarasi Gold)"
            placeholderTextColor={colors.text.muted}
            style={styles.customColorInput}
            testID="custom-color-input"
          />
          <Pressable
            onPress={handleAddCustomColor}
            style={styles.customColorBtn}
            testID="add-custom-color-button"
          >
            <Text style={styles.customColorBtnText}>Add</Text>
          </Pressable>
        </View>
      </View>

      {/* Step 3: Generated Variant Matrix Rows */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>
            3. Variant SKU & Stock Matrix ({variants.length})
          </Text>
        </View>

        {variants.length === 0 ? (
          <View style={styles.emptyNotice} testID="empty-matrix-notice">
            <Text style={styles.emptyNoticeText}>
              Pick at least one Size and one Color above to generate your SKU matrix.
            </Text>
          </View>
        ) : (
          <View style={styles.matrixList}>
            {variants.map((variant, index) => (
              <View
                key={`${variant.size}-${variant.color}-${index}`}
                style={styles.matrixRowCard}
                testID={`variant-row-${index}`}
              >
                <View style={styles.matrixRowHeader}>
                  <View style={styles.variantIdentity}>
                    <View
                      style={[
                        styles.colorDot,
                        { backgroundColor: getColorHex(variant.color) },
                      ]}
                    />
                    <Text style={styles.variantIdentityText}>
                      {variant.color} · Size {variant.size}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => removeRow(index)}
                    hitSlop={8}
                    testID={`variant-remove-${index}`}
                    accessibilityLabel={`Remove ${variant.color} ${variant.size}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.status.error} />
                  </Pressable>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>SKU</Text>
                  <TextInput
                    value={variant.sku}
                    onChangeText={(text) => updateRowField(index, { sku: text })}
                    style={styles.skuInput}
                    autoCapitalize="characters"
                    testID={`variant-sku-${index}`}
                  />
                </View>

                <View style={styles.stockRow}>
                  <View style={styles.stockCol}>
                    <Text style={styles.fieldLabel}>Stock Qty</Text>
                    <View style={styles.stepper}>
                      <Pressable
                        onPress={() =>
                          updateRowField(index, {
                            stockQuantity: Math.max(0, variant.stockQuantity - 1),
                          })
                        }
                        style={styles.stepperBtn}
                        testID={`variant-stock-dec-${index}`}
                      >
                        <Ionicons name="remove" size={16} color={colors.text.primary} />
                      </Pressable>
                      <TextInput
                        value={String(variant.stockQuantity)}
                        onChangeText={(val) => {
                          const parsed = parseInt(val.replace(/[^0-9]/g, ''), 10);
                          updateRowField(index, {
                            stockQuantity: Number.isNaN(parsed) ? 0 : parsed,
                          });
                        }}
                        keyboardType="numeric"
                        style={styles.stepperInput}
                        testID={`variant-stock-${index}`}
                      />
                      <Pressable
                        onPress={() =>
                          updateRowField(index, {
                            stockQuantity: variant.stockQuantity + 1,
                          })
                        }
                        style={styles.stepperBtn}
                        testID={`variant-stock-inc-${index}`}
                      >
                        <Ionicons name="add" size={16} color={colors.text.primary} />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.thresholdCol}>
                    <Text style={styles.fieldLabel}>Low-Stock Alert</Text>
                    <TextInput
                      value={String(variant.lowStockThreshold)}
                      onChangeText={(val) => {
                        const parsed = parseInt(val.replace(/[^0-9]/g, ''), 10);
                        updateRowField(index, {
                          lowStockThreshold: Number.isNaN(parsed) ? 0 : parsed,
                        });
                      }}
                      keyboardType="numeric"
                      style={styles.thresholdInput}
                      testID={`variant-threshold-${index}`}
                    />
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  sizeSetBadge: {
    backgroundColor: colors.trust.oliveLight,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  sizeSetBadgeText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.trust.oliveDeep,
  },
  emptyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  emptyNoticeText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sizePill: {
    minWidth: 48,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizePillActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  sizePillText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  sizePillTextActive: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.inverse,
  },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  colorChipActive: {
    backgroundColor: colors.brand.light,
    borderColor: colors.brand.primary,
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  colorChipText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.primary,
  },
  colorChipTextActive: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.deep,
  },
  customColorRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  customColorInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
  },
  customColorBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customColorBtnText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  matrixList: {
    gap: 10,
  },
  matrixRowCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 10,
  },
  matrixRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  variantIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  variantIdentityText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  fieldGroup: {
    gap: 4,
  },
  fieldLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.text.secondary,
  },
  skuInput: {
    height: 38,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    paddingHorizontal: 10,
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  stockRow: {
    flexDirection: 'row',
    gap: 12,
  },
  stockCol: {
    flex: 1.3,
    gap: 4,
  },
  thresholdCol: {
    flex: 0.9,
    gap: 4,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
  },
  stepperBtn: {
    width: 34,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  thresholdInput: {
    height: 38,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    paddingHorizontal: 10,
    textAlign: 'center',
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
});
