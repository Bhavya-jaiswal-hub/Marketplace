import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { Badge, BadgeVariant } from '@/components/Badge';
import { Button } from '@/components/Button';
import { useSeller } from '@/context/SellerContext';
import { useSellerOrders } from '@/api/seller';
import { OrderItemStatus, SellerOrderItemDto } from '@/api/types';
import { FulfillmentActionModal } from '@/components/seller/FulfillmentActionModal';
import { SellerCancelModal } from '@/components/seller/SellerCancelModal';
import { DisputeProofModal } from '@/components/seller/DisputeProofModal';

type OrderTab = 'NEW' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'DISPUTED';

const TAB_TO_STATUS: Record<OrderTab, OrderItemStatus> = {
  NEW: OrderItemStatus.PLACED,
  PACKED: OrderItemStatus.PACKED,
  SHIPPED: OrderItemStatus.SHIPPED,
  DELIVERED: OrderItemStatus.DELIVERED,
  DISPUTED: OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE,
};

function formatCurrency(amount: number): string {
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDestinationSummary(item: SellerOrderItemDto): string | null {
  const snap = item.order?.shippingAddressSnapshot;
  if (!snap || typeof snap !== 'object') return null;
  const parts: string[] = [];
  if (typeof snap.city === 'string' && snap.city.trim()) {
    parts.push(snap.city.trim());
  }
  if (typeof snap.state === 'string' && snap.state.trim()) {
    parts.push(snap.state.trim());
  }
  if (typeof snap.postalCode === 'string' && snap.postalCode.trim()) {
    parts.push(snap.postalCode.trim());
  }
  return parts.length > 0 ? parts.join(', ') : null;
}

function getStatusBadgeConfig(status: OrderItemStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case OrderItemStatus.PLACED:
      return { label: 'New Order', variant: 'brand' };
    case OrderItemStatus.PACKED:
      return { label: 'Ready to Ship', variant: 'warning' };
    case OrderItemStatus.SHIPPED:
      return { label: 'Dispatched', variant: 'neutral' };
    case OrderItemStatus.DELIVERED:
      return { label: 'Delivered', variant: 'verified' };
    case OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE:
      return { label: 'Disputed', variant: 'sale' };
    case OrderItemStatus.CANCELLED:
      return { label: 'Cancelled', variant: 'error' };
  }
}

export default function SellerOrdersScreen() {
  const { sellerProfile } = useSeller();
  const [activeTab, setActiveTab] = useState<OrderTab>('NEW');
  const [fulfillmentItem, setFulfillmentItem] = useState<SellerOrderItemDto | null>(null);
  const [cancelItem, setCancelItem] = useState<SellerOrderItemDto | null>(null);
  const [disputeItem, setDisputeItem] = useState<SellerOrderItemDto | null>(null);

  const {
    data,
    isLoading,
    isRefetching,
    isError,
    error,
    refetch,
  } = useSellerOrders({ limit: 100 }, Boolean(sellerProfile));

  const allItems = useMemo(() => data?.items ?? [], [data]);

  const counts = useMemo(() => {
    const map: Record<OrderTab, number> = {
      NEW: 0,
      PACKED: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      DISPUTED: 0,
    };
    for (const item of allItems) {
      if (item.status === OrderItemStatus.PLACED) map.NEW += 1;
      else if (item.status === OrderItemStatus.PACKED) map.PACKED += 1;
      else if (item.status === OrderItemStatus.SHIPPED) map.SHIPPED += 1;
      else if (item.status === OrderItemStatus.DELIVERED) map.DELIVERED += 1;
      else if (item.status === OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE) map.DISPUTED += 1;
    }
    return map;
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const targetStatus = TAB_TO_STATUS[activeTab];
    return allItems.filter((item) => item.status === targetStatus);
  }, [allItems, activeTab]);

  const tabs: Array<{
    key: OrderTab;
    label: string;
    count: number;
    badgeVariant?: BadgeVariant;
  }> = [
    { key: 'NEW', label: 'New', count: counts.NEW },
    { key: 'PACKED', label: 'Ready', count: counts.PACKED },
    { key: 'SHIPPED', label: 'Dispatched', count: counts.SHIPPED },
    { key: 'DELIVERED', label: 'Delivered', count: counts.DELIVERED },
    { key: 'DISPUTED', label: 'Disputes', count: counts.DISPUTED, badgeVariant: 'error' },
  ];

  return (
    <View style={styles.container}>
      {/* Segmented Fulfillment Bar */}
      <View style={styles.tabBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScrollContent}
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[
                  styles.segmentChip,
                  isSelected && styles.segmentChipActive,
                ]}
                onPress={() => setActiveTab(tab.key)}
                testID={`orders-segment-${tab.key.toLowerCase()}`}
              >
                <Text
                  style={[
                    styles.segmentText,
                    isSelected && styles.segmentTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
                {tab.count > 0 && (
                  <Badge
                    variant={tab.badgeVariant || (isSelected ? 'brand' : 'neutral')}
                    size="sm"
                    label={String(tab.count)}
                    testID={`orders-count-${tab.key.toLowerCase()}`}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content Area */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            colors={[colors.brand.primary]}
            tintColor={colors.brand.primary}
          />
        }
      >
        <View style={styles.overviewCard}>
          <View style={styles.overviewIconContainer}>
            <Ionicons name="cube-outline" size={24} color={colors.brand.primary} />
          </View>
          <View style={styles.overviewMeta}>
            <Text style={styles.overviewTitle}>Split Fulfillment Hub</Text>
            <Text style={styles.overviewSubtitle}>
              Orders for {sellerProfile?.displayName || 'your workshop'} are managed independently from other sellers.
            </Text>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingCard} testID="seller-orders-loading">
            <ActivityIndicator size="large" color={colors.brand.primary} />
            <Text style={styles.loadingText}>Loading workshop orders...</Text>
          </View>
        ) : isError ? (
          <View style={styles.errorCard} testID="seller-orders-error">
            <Ionicons name="alert-circle-outline" size={32} color={colors.status.error} />
            <Text style={styles.errorTitle}>Unable to Load Orders</Text>
            <Text style={styles.errorDescription}>
              {error instanceof Error ? error.message : 'Please check your connection and try again.'}
            </Text>
            <Button
              title="Retry"
              variant="outline"
              size="sm"
              onPress={() => {
                void refetch();
              }}
              testID="retry-seller-orders-btn"
            />
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyStateCard} testID="seller-orders-empty">
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name={
                  activeTab === 'DISPUTED'
                    ? 'shield-checkmark-outline'
                    : 'file-tray-outline'
                }
                size={36}
                color={activeTab === 'DISPUTED' ? colors.trust.olive : colors.text.muted}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {activeTab === 'NEW' && 'No Pending Orders'}
              {activeTab === 'PACKED' && 'No Parcels Awaiting Courier'}
              {activeTab === 'SHIPPED' && 'No Parcels In Transit'}
              {activeTab === 'DELIVERED' && 'No Recently Delivered Orders'}
              {activeTab === 'DISPUTED' && 'Zero Active Disputes'}
            </Text>
            <Text style={styles.emptyDescription}>
              {activeTab === 'NEW' &&
                'When patrons order your handcrafted garments, they will appear here ready to pack.'}
              {activeTab === 'PACKED' &&
                'Garments boxed and waiting for pickup by Delhivery, Blue Dart, or India Post.'}
              {activeTab === 'SHIPPED' &&
                'Parcels currently travelling to patron doorsteps with AWB tracking.'}
              {activeTab === 'DELIVERED' &&
                'Orders marked delivered start the patron 5-day return window and 7-day settlement countdown.'}
              {activeTab === 'DISPUTED' &&
                'All delivery dispute claims have been resolved. Excellent service record!'}
            </Text>
          </View>
        ) : (
          filteredItems.map((item) => {
            const badgeCfg = getStatusBadgeConfig(item.status);
            const destination = getDestinationSummary(item);
            const primaryImage = item.product?.images?.[0]?.imageUrl;
            const courier = item.courierName || item.trackingCarrier;

            return (
              <View
                key={item.id}
                style={[
                  styles.orderCard,
                  item.status === OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE &&
                    styles.disputedOrderCard,
                ]}
                testID={`seller-order-card-${item.id}`}
              >
                {/* Header Row */}
                <View style={styles.cardHeaderRow}>
                  <View style={styles.orderIdBlock}>
                    <Text style={styles.orderNumber}>
                      {item.order?.orderNumber || `Order #${item.orderId.slice(0, 8)}`}
                    </Text>
                    <Text style={styles.orderDate}>
                      {formatShortDate(item.order?.createdAt || item.createdAt)}
                    </Text>
                  </View>
                  <Badge
                    label={badgeCfg.label}
                    variant={badgeCfg.variant}
                    size="sm"
                  />
                </View>

                {/* Garment Row */}
                <View style={styles.garmentRow}>
                  {primaryImage ? (
                    <Image
                      source={{ uri: primaryImage }}
                      style={styles.garmentThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.garmentThumbPlaceholder}>
                      <Ionicons name="shirt-outline" size={22} color={colors.text.muted} />
                    </View>
                  )}
                  <View style={styles.garmentMeta}>
                    <Text style={styles.garmentName} numberOfLines={2}>
                      {item.productName}
                    </Text>
                    <Text style={styles.garmentVariant}>
                      SKU: {item.sku}
                      {item.sizeSnapshot ? ` · Size ${item.sizeSnapshot}` : ''}
                      {item.colorSnapshot ? ` · ${item.colorSnapshot}` : ''}
                    </Text>
                    <View style={styles.priceQtyRow}>
                      <Text style={styles.priceText}>
                        {formatCurrency(item.totalAmount)}
                      </Text>
                      <Text style={styles.qtyText}>Qty: {item.quantity}</Text>
                    </View>
                  </View>
                </View>

                {/* Destination */}
                {destination ? (
                  <View style={styles.metaStrip}>
                    <Ionicons name="location-outline" size={14} color={colors.text.secondary} />
                    <Text style={styles.metaStripText}>Ship to: {destination}</Text>
                  </View>
                ) : null}

                {/* Tracking */}
                {courier && item.trackingNumber ? (
                  <View style={styles.metaStrip}>
                    <Ionicons name="airplane-outline" size={14} color={colors.brand.deep} />
                    <Text style={styles.trackingText}>
                      {courier} · AWB: {item.trackingNumber}
                    </Text>
                  </View>
                ) : null}

                {/* Dispute Box */}
                {item.status === OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE ? (
                  <View style={styles.disputeAlertBox}>
                    <Text style={styles.disputeAlertTitle}>
                      Patron Non-Delivery Claim
                    </Text>
                    <Text style={styles.disputeAlertBody}>
                      {item.notReceivedReason || 'Patron reported parcel not received.'}
                    </Text>
                    {item.sellerProofNotes ? (
                      <Text style={styles.proofSubmittedTag}>
                        ✓ Delivery proof submitted to Admin
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {/* Delivered Window */}
                {item.status === OrderItemStatus.DELIVERED && item.deliveredAt ? (
                  <View style={styles.deliveredBox}>
                    <Ionicons name="checkmark-circle" size={15} color={colors.trust.olive} />
                    <Text style={styles.deliveredBoxText}>
                      Delivered on {formatShortDate(item.deliveredAt)} · 5-day return window active
                    </Text>
                  </View>
                ) : null}

                {/* Actions */}
                {item.status === OrderItemStatus.PLACED && (
                  <View style={styles.cardActionsRow}>
                    <Button
                      title="Cancel"
                      variant="outline"
                      size="sm"
                      onPress={() => setCancelItem(item)}
                      style={styles.actionBtnSecondary}
                      testID={`cancel-order-btn-${item.id}`}
                    />
                    <Button
                      title="Mark as Packed"
                      variant="primary"
                      size="sm"
                      onPress={() => setFulfillmentItem(item)}
                      style={styles.actionBtnPrimary}
                      testID={`pack-order-btn-${item.id}`}
                    />
                  </View>
                )}

                {item.status === OrderItemStatus.PACKED && (
                  <View style={styles.cardActionsRow}>
                    <Button
                      title="Cancel"
                      variant="outline"
                      size="sm"
                      onPress={() => setCancelItem(item)}
                      style={styles.actionBtnSecondary}
                      testID={`cancel-order-btn-${item.id}`}
                    />
                    <Button
                      title="Dispatch & Add AWB"
                      variant="primary"
                      size="sm"
                      onPress={() => setFulfillmentItem(item)}
                      style={styles.actionBtnPrimary}
                      testID={`ship-order-btn-${item.id}`}
                    />
                  </View>
                )}

                {item.status === OrderItemStatus.SHIPPED && (
                  <View style={styles.cardActionsRow}>
                    <Button
                      title="Confirm Delivery"
                      variant="primary"
                      size="sm"
                      fullWidth
                      onPress={() => setFulfillmentItem(item)}
                      testID={`deliver-order-btn-${item.id}`}
                    />
                  </View>
                )}

                {item.status === OrderItemStatus.NOT_RECEIVED_UNDER_DISPUTE && (
                  <View style={styles.cardActionsRow}>
                    <Button
                      title={
                        item.sellerProofNotes
                          ? 'Update Delivery Proof'
                          : 'Submit Delivery Proof'
                      }
                      variant="danger"
                      size="sm"
                      fullWidth
                      onPress={() => setDisputeItem(item)}
                      testID={`dispute-proof-btn-${item.id}`}
                    />
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modals */}
      <FulfillmentActionModal
        visible={Boolean(fulfillmentItem)}
        orderItem={fulfillmentItem}
        onClose={() => setFulfillmentItem(null)}
        onSuccess={() => {
          void refetch();
        }}
      />

      <SellerCancelModal
        visible={Boolean(cancelItem)}
        orderItem={cancelItem}
        onClose={() => setCancelItem(null)}
        onSuccess={() => {
          void refetch();
        }}
      />

      <DisputeProofModal
        visible={Boolean(disputeItem)}
        orderItem={disputeItem}
        onClose={() => setDisputeItem(null)}
        onSuccess={() => {
          void refetch();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  tabBarContainer: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 10,
  },
  tabScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: 'row',
  },
  segmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentChipActive: {
    backgroundColor: colors.brand.light,
    borderColor: colors.brand.primary,
  },
  segmentText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.secondary,
  },
  segmentTextActive: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.primary,
  },
  scrollArea: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  overviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  overviewIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brand.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewMeta: {
    flex: 1,
  },
  overviewTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  overviewSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  loadingCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  loadingText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  errorCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: '#FECDCA',
    padding: 24,
    gap: 10,
  },
  errorTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  errorDescription: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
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
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyDescription: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  orderCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  disputedOrderCard: {
    borderColor: colors.sale.burgundy,
    backgroundColor: '#FFFBFB',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  orderIdBlock: {
    gap: 2,
  },
  orderNumber: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  orderDate: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.muted,
  },
  garmentRow: {
    flexDirection: 'row',
    gap: 12,
  },
  garmentThumb: {
    width: 60,
    height: 80,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
  },
  garmentThumbPlaceholder: {
    width: 60,
    height: 80,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  garmentMeta: {
    flex: 1,
    justifyContent: 'space-between',
  },
  garmentName: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  garmentVariant: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  priceQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  priceText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
  },
  qtyText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  metaStripText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  trackingText: {
    flex: 1,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.brand.deep,
  },
  disputeAlertBox: {
    backgroundColor: colors.sale.burgundyLight,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#F0D4D8',
    padding: 12,
    gap: 4,
  },
  disputeAlertTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.sale.burgundy,
  },
  disputeAlertBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.primary,
  },
  proofSubmittedTag: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 11,
    color: colors.trust.oliveDeep,
    marginTop: 2,
  },
  deliveredBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.trust.oliveLight,
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  deliveredBoxText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.trust.oliveDeep,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 4,
  },
  actionBtnSecondary: {
    flex: 1,
  },
  actionBtnPrimary: {
    flex: 1.6,
  },
});
