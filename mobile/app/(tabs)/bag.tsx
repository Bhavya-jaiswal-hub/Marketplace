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
import { CartSellerGroupDto } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';

export default function BagScreen() {
  const router = useRouter();
  const { isAuthenticated, openAuthModal } = useAuth();
  const {
    sellerGroups,
    totalItemsCount,
    grandTotal,
    updateQuantity,
    removeItem,
  } = useCart();

  const handleCheckout = () => {
    if (!isAuthenticated) {
      openAuthModal();
    } else {
      router.push('/checkout' as any);
    }
  };

  const cartSubtotal = sellerGroups.reduce((acc, g) => acc + g.sellerSubtotal, 0);
  const totalShippingFee = sellerGroups.reduce((acc, g) => acc + g.shippingFee, 0);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>MULTI-VENDOR CART</Text>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Shopping Bag</Text>
            <Badge
              variant="neutral"
              size="sm"
              label={`${totalItemsCount} ${totalItemsCount === 1 ? 'item' : 'items'}`}
            />
          </View>
          <Text style={styles.subtitle}>
            Independent fulfillment by each verified artisan seller
          </Text>
        </View>

        {sellerGroups.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="bag-outline"
                size={38}
                color={colors.text.secondary}
              />
            </View>
            <Text style={styles.emptyTitle}>Your Bag is Empty</Text>
            <Text style={styles.emptySubtitle}>
              Explore our artisan clothing collections for Men, Women, and Kids.
            </Text>
            <View style={styles.emptyButtonWrapper}>
              <Button
                title="Discover Catalog"
                variant="primary"
                onPress={() => router.push('/(tabs)')}
                fullWidth
              />
            </View>
          </View>
        ) : (
          <>
            {/* Multi-Vendor Seller Groups */}
            <View style={styles.groupsContainer}>
              {sellerGroups.map((group) => (
                <View key={group.sellerId} style={styles.sellerCard}>
                  {/* Seller Header */}
                  <View style={styles.sellerHeader}>
                    <View style={styles.sellerHeaderLeft}>
                      <Ionicons
                        name="storefront-outline"
                        size={18}
                        color={colors.text.primary}
                        style={{ marginRight: 6 }}
                      />
                      <Text style={styles.sellerName}>{group.sellerName}</Text>
                    </View>
                    <Badge variant="verified" size="sm" label="Artisan" />
                  </View>

                  {/* Free Shipping Nudge / Progress (SRS §4 / §11) */}
                  <View
                    style={[
                      styles.shippingNudge,
                      group.isFreeShippingUnlocked
                        ? styles.shippingNudgeUnlocked
                        : styles.shippingNudgeLocked,
                    ]}
                  >
                    <Ionicons
                      name={
                        group.isFreeShippingUnlocked
                          ? 'checkmark-circle'
                          : 'cube-outline'
                      }
                      size={16}
                      color={
                        group.isFreeShippingUnlocked
                          ? colors.trust.oliveDeep
                          : colors.sale.burgundy
                      }
                    />
                    <Text
                      style={[
                        styles.shippingNudgeText,
                        group.isFreeShippingUnlocked
                          ? styles.shippingNudgeTextUnlocked
                          : styles.shippingNudgeTextLocked,
                      ]}
                    >
                      {group.isFreeShippingUnlocked
                        ? 'Free Shipping Unlocked from this seller!'
                        : `Add ₹${group.amountRemainingForFreeShipping} more for Free Shipping (Flat ₹${group.shippingFee} otherwise)`}
                    </Text>
                  </View>

                  {/* Items list */}
                  <View style={styles.itemsList}>
                    {group.items.map((item) => (
                      <View key={item.id} style={styles.itemRow}>
                        <View style={styles.thumbnailContainer}>
                          <ProductImage
                            uri={item.imageUrl}
                            aspectRatio={3 / 4}
                            borderRadius={radii.sm}
                            alt={item.productTitle}
                          />
                        </View>
                        <View style={styles.itemDetails}>
                          <Text
                            style={styles.itemTitle}
                            numberOfLines={2}
                            ellipsizeMode="tail"
                          >
                            {item.productTitle}
                          </Text>
                          <Text style={styles.itemMeta}>
                            Size: {item.size} · Color: {item.color} · SKU: {item.sku}
                          </Text>
                          <Text style={styles.itemUnitPrice}>
                            ₹{item.unitPrice.toLocaleString('en-IN')}
                          </Text>

                          {/* Stepper Quantity Controller */}
                          <View style={styles.quantityRow}>
                            <View style={styles.stepper}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Decrease quantity"
                                onPress={() =>
                                  updateQuantity(group.sellerId, item.id, -1)
                                }
                                style={styles.stepperButton}
                              >
                                <Ionicons
                                  name="remove"
                                  size={16}
                                  color={colors.text.primary}
                                />
                              </Pressable>
                              <Text style={styles.stepperValue}>
                                {item.quantity}
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Increase quantity"
                                onPress={() =>
                                  updateQuantity(group.sellerId, item.id, 1)
                                }
                                style={styles.stepperButton}
                              >
                                <Ionicons
                                  name="add"
                                  size={16}
                                  color={colors.text.primary}
                                />
                              </Pressable>
                            </View>
                            <View style={styles.quantityRowRight}>
                              <Text style={styles.itemTotalAmount}>
                                ₹{item.itemTotal.toLocaleString('en-IN')}
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Remove item"
                                onPress={() => removeItem(group.sellerId, item.id)}
                                style={styles.trashIconButton}
                              >
                                <Ionicons
                                  name="trash-outline"
                                  size={16}
                                  color={colors.text.muted}
                                />
                              </Pressable>
                            </View>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>

                  {/* Seller Subtotal Footer */}
                  <View style={styles.sellerSubtotalRow}>
                    <Text style={styles.sellerSubtotalLabel}>Seller Subtotal</Text>
                    <Text style={styles.sellerSubtotalValue}>
                      ₹{group.sellerSubtotal.toLocaleString('en-IN')}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Bill Summary Card */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Price Breakdown</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Items Subtotal</Text>
                <Text style={styles.summaryValue}>
                  ₹{cartSubtotal.toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Estimated Shipping</Text>
                <Text style={styles.summaryValue}>
                  {totalShippingFee === 0
                    ? 'FREE'
                    : `₹${totalShippingFee.toLocaleString('en-IN')}`}
                </Text>
              </View>
              <View style={[styles.summaryRow, styles.grandTotalRow]}>
                <Text style={styles.grandTotalLabel}>Grand Total</Text>
                <Text style={styles.grandTotalValue}>
                  ₹{grandTotal.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Sticky Bottom Buying CTA Bar */}
      {sellerGroups.length > 0 && (
        <View style={styles.stickyBar}>
          <View>
            <Text style={styles.stickyBarTotalLabel}>Total Amount</Text>
            <Text style={styles.stickyBarTotalValue}>
              ₹{grandTotal.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.stickyBarButtonContainer}>
            <Button
              testID="proceed-to-checkout-button"
              title="Proceed to Checkout"
              variant="primary"
              size="md"
              fullWidth
              onPress={handleCheckout}
              rightIcon={
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={colors.text.inverse}
                />
              }
            />
          </View>
        </View>
      )}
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
  groupsContainer: {
    paddingHorizontal: 16,
    gap: 16,
  },
  sellerCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  sellerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.surfaceSubtle,
  },
  sellerHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sellerName: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  shippingNudge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: 8,
  },
  shippingNudgeUnlocked: {
    backgroundColor: colors.trust.oliveLight,
  },
  shippingNudgeLocked: {
    backgroundColor: colors.sale.burgundyLight,
  },
  shippingNudgeText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    lineHeight: 16,
  },
  shippingNudgeTextUnlocked: {
    color: colors.trust.oliveDeep,
  },
  shippingNudgeTextLocked: {
    color: colors.sale.burgundy,
  },
  itemsList: {
    padding: 14,
    gap: 14,
  },
  itemRow: {
    flexDirection: 'row',
  },
  thumbnailContainer: {
    width: 80,
  },
  itemDetails: {
    flex: 1,
    marginLeft: 12,
  },
  itemTitle: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    lineHeight: 18,
    color: colors.text.primary,
  },
  itemMeta: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  itemUnitPrice: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
    marginTop: 4,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  stepperButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSubtle,
  },
  stepperValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    paddingHorizontal: 12,
    color: colors.text.primary,
  },
  itemTotalAmount: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  quantityRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trashIconButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSubtle,
  },
  sellerSubtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surfaceSubtle,
  },
  sellerSubtotalLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.secondary,
  },
  sellerSubtotalValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
  },
  summaryTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  summaryLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  summaryValue: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
  },
  grandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 12,
    marginTop: 8,
  },
  grandTotalLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  grandTotalValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 18,
    color: colors.brand.primary,
  },
  stickyBar: {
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
    paddingVertical: 12,
    elevation: 10,
    shadowColor: '#231F1C',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  stickyBarTotalLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
  },
  stickyBarTotalValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 20,
    color: colors.text.primary,
    letterSpacing: -0.2,
  },
  stickyBarButtonContainer: {
    minWidth: 180,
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
