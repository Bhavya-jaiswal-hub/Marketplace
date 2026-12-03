import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Badge, BadgeVariant } from '@/components/Badge';
import { Button } from '@/components/Button';
import { ReturnRequestStatus, SellerReturnRequestDto } from '@/api/types';
import { useSellerReturns, useConfirmReturnReceiptMutation } from '@/api/seller';
import { ReturnInspectionModal } from '@/components/seller/ReturnInspectionModal';

type ReturnFilterKey =
  | 'ALL'
  | ReturnRequestStatus.IN_TRANSIT
  | ReturnRequestStatus.RECEIVED
  | ReturnRequestStatus.VERIFIED
  | ReturnRequestStatus.REJECTED_ON_INSPECTION
  | ReturnRequestStatus.REFUNDED;

const FILTER_TABS: Array<{ key: ReturnFilterKey; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: ReturnRequestStatus.IN_TRANSIT, label: 'In Transit' },
  { key: ReturnRequestStatus.RECEIVED, label: 'Received' },
  { key: ReturnRequestStatus.VERIFIED, label: 'Verified' },
  { key: ReturnRequestStatus.REJECTED_ON_INSPECTION, label: 'Rejected' },
  { key: ReturnRequestStatus.REFUNDED, label: 'Refunded' },
];

function getStatusBadgeConfig(status: ReturnRequestStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case ReturnRequestStatus.IN_TRANSIT:
    case ReturnRequestStatus.PICKUP_SCHEDULED:
      return { label: 'In Transit', variant: 'warning' };
    case ReturnRequestStatus.RECEIVED:
      return { label: 'Received · Inspect', variant: 'brand' };
    case ReturnRequestStatus.VERIFIED:
      return { label: 'Verified', variant: 'verified' };
    case ReturnRequestStatus.REJECTED_ON_INSPECTION:
    case ReturnRequestStatus.REJECTED:
      return { label: 'Inspection Rejected', variant: 'error' };
    case ReturnRequestStatus.REFUNDED:
    case ReturnRequestStatus.COMPLETED:
      return { label: 'Refunded', variant: 'verified' };
    default:
      return { label: status, variant: 'neutral' };
  }
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const record: { message?: unknown } = error;
    if (typeof record.message === 'string' && record.message.length > 0) {
      return record.message;
    }
  }
  return fallback;
}

export default function SellerReturnsScreen() {
  const [selectedFilter, setSelectedFilter] = useState<ReturnFilterKey>('ALL');
  const [inspectingReturn, setInspectingReturn] = useState<SellerReturnRequestDto | null>(null);

  const returnsQuery = useSellerReturns({ limit: 50 });
  const confirmReceiptMutation = useConfirmReturnReceiptMutation();

  const allReturns = useMemo(
    () => returnsQuery.data?.items ?? [],
    [returnsQuery.data?.items]
  );

  const filteredReturns = useMemo(() => {
    if (selectedFilter === 'ALL') return allReturns;
    return allReturns.filter((item) => item.status === selectedFilter);
  }, [allReturns, selectedFilter]);

  const pendingActionCount = useMemo(
    () =>
      allReturns.filter(
        (item) =>
          item.status === ReturnRequestStatus.IN_TRANSIT ||
          item.status === ReturnRequestStatus.RECEIVED
      ).length,
    [allReturns]
  );

  const handleMarkReceived = async (returnRequestId: string) => {
    try {
      await confirmReceiptMutation.mutateAsync(returnRequestId);
    } catch (err: unknown) {
      Alert.alert(
        'Receipt Confirmation Failed',
        getErrorMessage(err, 'Could not mark parcel as received.')
      );
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={returnsQuery.isRefetching}
            onRefresh={() => {
              void returnsQuery.refetch();
            }}
            tintColor={colors.brand.primary}
          />
        }
      >
        <View style={styles.headerBlock}>
          <Text style={styles.headerTitle}>Returns Inspection Desk</Text>
          <Text style={styles.headerSubtitle}>
            Confirm courier parcel arrival and inspect tag & garment integrity before refund release.
          </Text>
        </View>

        {pendingActionCount > 0 ? (
          <View style={styles.alertBanner} testID="returns-pending-banner">
            <Ionicons name="cube-outline" size={18} color={colors.brand.primary} />
            <Text style={styles.alertBannerText}>
              {pendingActionCount} return{pendingActionCount === 1 ? '' : 's'} awaiting receipt or physical inspection
            </Text>
          </View>
        ) : null}

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_TABS.map((tab) => {
            const active = selectedFilter === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setSelectedFilter(tab.key)}
                testID={`return-filter-${tab.key}`}
                accessibilityRole="button"
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {returnsQuery.isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.brand.primary} />
            <Text style={styles.emptySubtext}>Loading return parcels...</Text>
          </View>
        ) : returnsQuery.isError ? (
          <View style={styles.emptyCard}>
            <Ionicons name="alert-circle-outline" size={32} color={colors.status.error} />
            <Text style={styles.emptyTitle}>Unable to load returns</Text>
            <Button title="Retry" variant="outline" size="sm" onPress={() => returnsQuery.refetch()} />
          </View>
        ) : filteredReturns.length === 0 ? (
          <View style={styles.emptyCard} testID="returns-empty-state">
            <Ionicons name="checkmark-done-circle-outline" size={36} color={colors.text.muted} />
            <Text style={styles.emptyTitle}>No return requests in this view</Text>
            <Text style={styles.emptySubtext}>
              Customer return parcels in transit or awaiting physical inspection will appear here.
            </Text>
          </View>
        ) : (
          filteredReturns.map((item) => {
            const badge = getStatusBadgeConfig(item.status);
            const carrier = item.pickupCarrier || item.courierName;
            const tracking = item.pickupTrackingNumber || item.trackingNumber;
            const customerName = [item.customer?.firstName, item.customer?.lastName]
              .filter(Boolean)
              .join(' ');

            return (
              <View
                key={item.id}
                style={styles.card}
                testID={`return-card-${item.id}`}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.cardTitleGroup}>
                    <Text style={styles.productTitle} numberOfLines={1}>
                      {item.orderItem?.productName || 'Apparel Return'}
                    </Text>
                    <Text style={styles.metaText}>
                      SKU {item.orderItem?.sku || 'N/A'} · Qty {item.returnQuantity}
                      {customerName ? ` · ${customerName}` : ''}
                    </Text>
                  </View>
                  <Badge variant={badge.variant} size="sm" label={badge.label} />
                </View>

                <View style={styles.reasonStrip}>
                  <Text style={styles.reasonText}>Reason: {item.reason}</Text>
                  {item.createdAt ? (
                    <Text style={styles.dateText}>Requested {formatShortDate(item.createdAt)}</Text>
                  ) : null}
                </View>

                {(carrier || tracking) ? (
                  <View style={styles.trackingBox}>
                    <Ionicons name="airplane-outline" size={16} color={colors.text.secondary} />
                    <Text style={styles.trackingText}>
                      {carrier ? `${carrier} · ` : ''}
                      AWB: {tracking || 'Pending'}
                    </Text>
                  </View>
                ) : null}

                {item.status === ReturnRequestStatus.IN_TRANSIT ? (
                  <View style={styles.actionRow}>
                    <Button
                      title={
                        confirmReceiptMutation.isPending
                          ? 'Confirming Receipt...'
                          : 'Mark Parcel Received'
                      }
                      variant="primary"
                      size="sm"
                      onPress={() => handleMarkReceived(item.id)}
                      disabled={confirmReceiptMutation.isPending}
                      testID={`mark-received-button-${item.id}`}
                    />
                  </View>
                ) : null}

                {item.status === ReturnRequestStatus.RECEIVED ? (
                  <View style={styles.actionRow}>
                    <Button
                      title="Inspect & Decide"
                      variant="primary"
                      size="sm"
                      onPress={() => setInspectingReturn(item)}
                      testID={`inspect-return-button-${item.id}`}
                    />
                  </View>
                ) : null}

                {item.status === ReturnRequestStatus.VERIFIED ? (
                  <View style={styles.verifiedStrip}>
                    <Ionicons name="shield-checkmark" size={16} color={colors.trust.olive} />
                    <Text style={styles.verifiedStripText}>
                      Condition verified & inventory restocked · Ready for refund settlement
                    </Text>
                  </View>
                ) : null}

                {item.status === ReturnRequestStatus.REJECTED_ON_INSPECTION ? (
                  <View style={styles.rejectedStrip}>
                    <Ionicons name="alert-circle" size={16} color={colors.status.error} />
                    <Text style={styles.rejectedStripText}>
                      Escalated to Admin: {item.rejectionReason || item.sellerComments || 'Failed inspection'}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <ReturnInspectionModal
        visible={Boolean(inspectingReturn)}
        returnRequest={inspectingReturn}
        onClose={() => setInspectingReturn(null)}
        onSuccess={() => returnsQuery.refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollArea: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    gap: 14,
  },
  headerBlock: {
    marginTop: 4,
  },
  headerTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 22,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 3,
    lineHeight: 18,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.brand.subtle,
    borderWidth: 1,
    borderColor: colors.brand.light,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  alertBannerText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.brand.primary,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: touchTarget.minHeight - 8,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  filterChipText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  filterChipTextActive: {
    color: colors.text.inverse,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
    textAlign: 'center',
  },
  emptySubtext: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.muted,
    textAlign: 'center',
    maxWidth: 260,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardTitleGroup: {
    flex: 1,
  },
  productTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 16,
    color: colors.text.primary,
  },
  metaText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  reasonStrip: {
    gap: 2,
  },
  reasonText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
  },
  dateText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.muted,
  },
  trackingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.canvas,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  trackingText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  actionRow: {
    marginTop: 2,
  },
  verifiedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.trust.oliveLight,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  verifiedStripText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.trust.olive,
  },
  rejectedStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.status.errorLight,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  rejectedStripText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.status.error,
  },
});
