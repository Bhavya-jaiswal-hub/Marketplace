import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { FulfillmentTracker } from '@/components/FulfillmentTracker';
import {
  ReturnWindowCountdown,
  getReturnWindowInfo,
  getDisputeWindowInfo,
  ReturnRequestModal,
  NotReceivedDisputeModal,
} from '@/components';
import { useOrder, useCancelOrder, OrderItemDto, OrderItemStatus } from '@/api/orders';

interface SellerOrderGroup {
  sellerId: string;
  sellerName: string;
  status: OrderItemStatus;
  courierName?: string | null;
  trackingNumber?: string | null;
  items: OrderItemDto[];
}

const CANCEL_REASONS = [
  'Changed my mind',
  'Ordered wrong size or color',
  'Delivery time is too long',
  'Found a better alternative',
  'Other reasons',
];

export default function OrderDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: order, isLoading, refetch } = useOrder(id || '');
  const cancelOrderMutation = useCancelOrder();

  // Cancel item modal state
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [itemToCancel, setItemToCancel] = useState<OrderItemDto | null>(null);
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  // Phase 6 Return & Dispute modal state
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [itemToReturn, setItemToReturn] = useState<OrderItemDto | null>(null);
  const [disputeModalVisible, setDisputeModalVisible] = useState(false);
  const [itemToDispute, setItemToDispute] = useState<OrderItemDto | null>(null);

  // Group items by seller for split fulfillment tracking
  const sellerGroups = useMemo<SellerOrderGroup[]>(() => {
    if (!order || !order.orderItems) return [];

    const map = new Map<string, SellerOrderGroup>();
    for (const item of order.orderItems) {
      const sId = item.sellerId || item.seller?.id || 'artisan-merchant';
      const sName =
        item.sellerName ||
        item.seller?.displayName ||
        item.seller?.businessName ||
        'Artisan Workshop';

      if (!map.has(sId)) {
        map.set(sId, {
          sellerId: sId,
          sellerName: sName,
          status: item.status,
          courierName: item.courierName,
          trackingNumber: item.trackingNumber,
          items: [],
        });
      }

      const group = map.get(sId)!;
      group.items.push(item);

      // Group overall status priority
      if (item.status === OrderItemStatus.SHIPPED || (item.status as any) === 'SHIPPED') group.status = OrderItemStatus.SHIPPED;
      else if (item.status === OrderItemStatus.DELIVERED || (item.status as any) === 'DELIVERED') group.status = OrderItemStatus.DELIVERED;
      if (item.courierName) group.courierName = item.courierName;
      if (item.trackingNumber) group.trackingNumber = item.trackingNumber;
    }

    return Array.from(map.values());
  }, [order]);

  const handleOpenCancelModal = (item: OrderItemDto) => {
    setItemToCancel(item);
    setSelectedReason(CANCEL_REASONS[0]);
    setCustomReason('');
    setCancelModalVisible(true);
  };

  const handleConfirmCancel = async () => {
    if (!itemToCancel || !order) return;
    const finalReason = selectedReason === 'Other reasons' ? customReason.trim() || 'Other' : selectedReason;

    setIsSubmittingCancel(true);
    try {
      await cancelOrderMutation.mutateAsync({
        orderId: order.id,
        reason: finalReason,
        orderItemIds: [itemToCancel.id],
      });

      setCancelModalVisible(false);
      setItemToCancel(null);
      refetch();

      Alert.alert(
        'Item Cancelled',
        `"${itemToCancel.productName}" has been cancelled. If paid, your refund will be processed immediately.`
      );
    } catch (err: any) {
      Alert.alert('Cancellation Failed', err.message || 'Unable to cancel this item. Please try again.');
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const handleOpenReturnModal = (item: OrderItemDto) => {
    setItemToReturn(item);
    setReturnModalVisible(true);
  };

  const handleOpenDisputeModal = (item: OrderItemDto) => {
    setItemToDispute(item);
    setDisputeModalVisible(true);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.brand.primary} />
          <Text style={styles.loadingText}>Loading order details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
          </Pressable>
          <Text style={styles.headerTitle}>Order Details</Text>
          <View style={styles.headerRightPlaceholder} />
        </View>
        <View style={styles.notFoundContainer}>
          <Text style={styles.notFoundText}>Order not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const dateFormatted = new Date(order.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const address = order.shippingAddressSnapshot as any;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']} testID="order-details-screen">
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Orders"
          onPress={() => router.back()}
          style={styles.backButton}
          testID="order-details-back-button"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>Order #{order.orderNumber}</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Order Status Banner */}
        <View style={styles.overviewCard}>
          <View style={styles.overviewRow}>
            <View>
              <Text style={styles.orderPlacedOnText}>Placed on {dateFormatted}</Text>
              <Text style={styles.totalAmountBanner}>
                Total: ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
              </Text>
            </View>
            <Badge
              variant={
                order.orderStatus === 'DELIVERED'
                  ? 'verified'
                  : order.orderStatus === 'CANCELLED'
                  ? 'sale'
                  : 'neutral'
              }
              label={order.orderStatus}
            />
          </View>
          <Text style={styles.paymentMethodNotice}>
            Payment: {order.paymentStatus === 'PAID' ? 'Online Paid (Escrow Protected)' : 'Cash on Delivery (Pending)'}
          </Text>
        </View>

        {/* Split Multi-Vendor Fulfillment Packages */}
        <Text style={styles.sectionTitle}>
          Artisan Packages ({sellerGroups.length} {sellerGroups.length === 1 ? 'Workshop' : 'Workshops'})
        </Text>

        <View style={styles.packagesList}>
          {sellerGroups.map((group, gIdx) => (
            <View key={group.sellerId || gIdx} style={styles.packageCard} testID={`seller-package-${group.sellerId}`}>
              {/* Workshop Title */}
              <View style={styles.workshopHeader}>
                <Ionicons name="storefront-outline" size={18} color={colors.text.primary} />
                <Text style={styles.workshopName}>{group.sellerName}</Text>
                <Badge variant="verified" size="sm" label="Verified Seller" />
              </View>

              {/* Step Tracker */}
              <FulfillmentTracker
                status={group.status}
                courierName={group.courierName}
                trackingNumber={group.trackingNumber}
              />

              {/* Items in this package */}
              <View style={styles.packageItemsList}>
                {group.items.map((item) => {
                  const isPreShipment = item.status === 'PLACED' || item.status === 'PACKED';
                  const isDelivered = item.status === 'DELIVERED';
                  const isDisputed =
                    item.status === 'NOT_RECEIVED_UNDER_DISPUTE' ||
                    item.disputeStatus === 'OPEN';
                  const deliveredAt = item.deliveredAt || (order as any).deliveredAt;
                  const returnWindow = getReturnWindowInfo(deliveredAt);
                  const disputeWindow = getDisputeWindowInfo(deliveredAt);
                  const hasReturn = !!(
                    item.returnRequestId ||
                    item.returnStatus ||
                    (item.returnRequests && item.returnRequests.length > 0)
                  );
                  const returnReqId = item.returnRequestId || item.returnRequests?.[0]?.id;

                  const img =
                    item.product?.images?.[0]?.imageUrl ||
                    (item as any).imageUrl ||
                    'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=300';

                  return (
                    <View key={item.id} style={styles.itemRow} testID={`order-item-${item.id}`}>
                      <Image source={{ uri: img }} style={styles.itemImage} resizeMode="cover" />
                      <View style={styles.itemInfo}>
                        <Text style={styles.itemTitle} numberOfLines={2}>
                          {item.productName}
                        </Text>
                        <Text style={styles.itemVariantDetails}>
                          Size: {item.sizeSnapshot || 'Standard'} · Color: {item.colorSnapshot || 'Standard'} · Qty: {item.quantity}
                        </Text>
                        <Text style={styles.itemPrice}>
                          ₹{Number(item.unitPrice || 0).toLocaleString('en-IN')}
                        </Text>

                        {/* Pre-Shipment Cancellation Button per SRS FR-9, BR-9 */}
                        {isPreShipment && (
                          <Pressable
                            style={styles.cancelItemButton}
                            onPress={() => handleOpenCancelModal(item)}
                            testID={`cancel-button-${item.id}`}
                          >
                            <Ionicons name="trash-outline" size={14} color={colors.status.error} />
                            <Text style={styles.cancelItemButtonText}>Cancel Item</Text>
                          </Pressable>
                        )}

                        {item.status === 'CANCELLED' && (
                          <View style={styles.itemCancelledBadge}>
                            <Text style={styles.itemCancelledText}>Item Cancelled</Text>
                          </View>
                        )}

                        {/* Active Dispute Banner */}
                        {isDisputed && (
                          <View style={styles.disputeNoticeCard} testID={`dispute-banner-${item.id}`}>
                            <Ionicons name="shield-half-outline" size={16} color={colors.sale.burgundy} />
                            <View style={styles.disputeNoticeTextWrap}>
                              <Text style={styles.disputeNoticeTitle}>Non-Delivery Dispute Active</Text>
                              <Text style={styles.disputeNoticeBody}>
                                Super Admin investigating with courier (3-day SLA). Seller payout is frozen.
                              </Text>
                            </View>
                          </View>
                        )}

                        {/* Active Return Status Banner & Tracking Link */}
                        {hasReturn && (
                          <View style={styles.returnStatusRow} testID={`return-status-badge-${item.id}`}>
                            <Badge
                              variant="sale"
                              size="sm"
                              label={`Return: ${item.returnStatus || item.returnRequests?.[0]?.status || 'REQUESTED'}`}
                            />
                            {returnReqId && (
                              <Pressable
                                style={styles.trackReturnButton}
                                onPress={() => router.push(`/returns/${returnReqId}` as any)}
                                testID={`track-return-button-${item.id}`}
                              >
                                <Text style={styles.trackReturnButtonText}>Track Return →</Text>
                              </Pressable>
                            )}
                          </View>
                        )}

                        {/* Delivered Item Actions: 5-Day Return & 7-Day Dispute */}
                        {isDelivered && !hasReturn && !isDisputed && (
                          <View style={styles.deliveredSectionWrap}>
                            <ReturnWindowCountdown deliveredAt={deliveredAt} compact />
                            <View style={styles.deliveredActionsRow}>
                              {returnWindow.isEligible && (
                                <Pressable
                                  style={styles.returnActionButton}
                                  onPress={() => handleOpenReturnModal(item)}
                                  testID={`request-return-button-${item.id}`}
                                >
                                  <Ionicons name="arrow-undo-outline" size={13} color={colors.brand.primary} />
                                  <Text style={styles.returnActionButtonText}>Request Return</Text>
                                </Pressable>
                              )}
                              {disputeWindow.isEligible && (
                                <Pressable
                                  style={styles.disputeActionButton}
                                  onPress={() => handleOpenDisputeModal(item)}
                                  testID={`report-not-received-button-${item.id}`}
                                >
                                  <Ionicons name="shield-outline" size={13} color={colors.sale.burgundy} />
                                  <Text style={styles.disputeActionButtonText}>Did Not Receive</Text>
                                </Pressable>
                              )}
                            </View>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        {/* Delivery Address Card */}
        {address && (
          <View style={styles.addressCard}>
            <View style={styles.addressCardHeader}>
              <Ionicons name="location-outline" size={18} color={colors.text.primary} />
              <Text style={styles.addressCardTitle}>Delivery Address</Text>
            </View>
            <Text style={styles.addressName}>{address.fullName}</Text>
            <Text style={styles.addressLines}>
              {address.addressLine1}
              {address.addressLine2 ? `, ${address.addressLine2}` : ''}
            </Text>
            <Text style={styles.addressLines}>
              {address.city}, {address.state} - {address.postalCode}
            </Text>
            <Text style={styles.addressPhone}>Phone: {address.phoneNumber}</Text>
          </View>
        )}

        {/* Financial Summary */}
        <View style={styles.priceSummaryCard}>
          <Text style={styles.priceSummaryTitle}>Payment Summary</Text>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Items Subtotal</Text>
            <Text style={styles.priceValue}>₹{Number(order.subtotal || 0).toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Delivery Charges</Text>
            <Text style={styles.priceValue}>
              {order.shippingAmount === 0 ? 'FREE' : `₹${order.shippingAmount}`}
            </Text>
          </View>
          <View style={[styles.priceRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total Paid</Text>
            <Text style={styles.totalValue}>₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Cancellation Modal Dialog */}
      <Modal
        visible={cancelModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCancelModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet} testID="cancellation-modal">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cancel Garment</Text>
              <Pressable onPress={() => setCancelModalVisible(false)} style={styles.closeModalButton}>
                <Ionicons name="close" size={22} color={colors.text.primary} />
              </Pressable>
            </View>

            <Text style={styles.modalSubtitle}>
              Please select a reason for cancelling "{itemToCancel?.productName}":
            </Text>

            <View style={styles.reasonsList}>
              {CANCEL_REASONS.map((reason) => {
                const isSelected = selectedReason === reason;
                return (
                  <Pressable
                    key={reason}
                    style={styles.reasonRadioRow}
                    onPress={() => setSelectedReason(reason)}
                  >
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                    <Text style={styles.reasonText}>{reason}</Text>
                  </Pressable>
                );
              })}
            </View>

            {selectedReason === 'Other reasons' && (
              <TextInput
                style={styles.reasonTextInput}
                placeholder="Type your cancellation reason here..."
                placeholderTextColor={colors.text.secondary}
                value={customReason}
                onChangeText={setCustomReason}
              />
            )}

            <View style={styles.modalActions}>
              <Button
                variant="outline"
                onPress={() => setCancelModalVisible(false)}
                title="Keep Item"
                style={styles.modalKeepButton}
              />
              <Button
                variant="primary"
                onPress={handleConfirmCancel}
                loading={isSubmittingCancel}
                title="Confirm Cancellation"
                style={styles.modalConfirmButton}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Return Request Modal */}
      <ReturnRequestModal
        visible={returnModalVisible}
        onClose={() => setReturnModalVisible(false)}
        orderId={order.id}
        orderItem={itemToReturn}
        onSubmitSuccess={() => {
          refetch();
        }}
      />

      {/* Non-Delivery Dispute Modal */}
      <NotReceivedDisputeModal
        visible={disputeModalVisible}
        onClose={() => setDisputeModalVisible(false)}
        orderId={order.id}
        orderItem={itemToDispute}
        onSubmitSuccess={() => {
          refetch();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backButton: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  headerRightPlaceholder: {
    width: touchTarget.minWidth,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
  notFoundContainer: {
    padding: 30,
    alignItems: 'center',
  },
  notFoundText: {
    fontSize: 16,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.secondary,
  },
  overviewCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
  },
  overviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderPlacedOnText: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
  totalAmountBanner: {
    fontSize: 18,
    fontFamily: 'Fraunces_600SemiBold',
    color: colors.text.primary,
    marginTop: 4,
  },
  paymentMethodNotice: {
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    color: colors.trust.olive,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Fraunces_600SemiBold',
    color: colors.text.primary,
  },
  packagesList: {
    gap: 14,
  },
  packageCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  workshopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EFE6',
  },
  workshopName: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  packageItemsList: {
    marginTop: 12,
    gap: 12,
  },
  itemRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 8,
  },
  itemImage: {
    width: 60,
    height: 80,
    borderRadius: 6,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.primary,
    lineHeight: 18,
  },
  itemVariantDetails: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 15,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
    marginTop: 4,
  },
  cancelItemButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: '#FDF2F2',
  },
  cancelItemButtonText: {
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    color: colors.status.error,
  },
  itemCancelledBadge: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: '#FDF2F2',
    borderRadius: 4,
  },
  itemCancelledText: {
    fontSize: 11,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.status.error,
  },
  addressCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 4,
  },
  addressCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  addressCardTitle: {
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  addressName: {
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  addressLines: {
    fontSize: 13,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    lineHeight: 18,
  },
  addressPhone: {
    fontSize: 13,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    marginTop: 4,
  },
  priceSummaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  priceSummaryTitle: {
    fontSize: 15,
    fontFamily: 'Fraunces_600SemiBold',
    color: colors.text.primary,
    marginBottom: 4,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  priceLabel: {
    fontSize: 13,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
  priceValue: {
    fontSize: 13,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.primary,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: '#F3EFE6',
    paddingTop: 8,
    marginTop: 4,
  },
  totalLabel: {
    fontSize: 15,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  totalValue: {
    fontSize: 17,
    fontFamily: 'Fraunces_600SemiBold',
    color: colors.text.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Fraunces_600SemiBold',
    color: colors.text.primary,
  },
  closeModalButton: {
    minWidth: 32,
    minHeight: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSubtitle: {
    fontSize: 13,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    lineHeight: 18,
  },
  reasonsList: {
    gap: 10,
    marginVertical: 4,
  },
  reasonRadioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircleSelected: {
    borderColor: colors.brand.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand.primary,
  },
  reasonText: {
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.primary,
  },
  reasonTextInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: 10,
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.primary,
    backgroundColor: colors.canvas,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  modalKeepButton: {
    flex: 1,
  },
  modalConfirmButton: {
    flex: 1,
  },
  disputeNoticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FAF0F0',
    borderWidth: 1,
    borderColor: '#E8D0D0',
    borderRadius: radii.sm,
    padding: 8,
    marginTop: 6,
    gap: 6,
  },
  disputeNoticeTextWrap: {
    flex: 1,
  },
  disputeNoticeTitle: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.sale.burgundy,
  },
  disputeNoticeBody: {
    fontSize: 11,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 15,
  },
  returnStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  trackReturnButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.sm,
    backgroundColor: '#FAF2EF',
  },
  trackReturnButtonText: {
    fontSize: 11,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.primary,
  },
  deliveredSectionWrap: {
    marginTop: 8,
    gap: 6,
  },
  deliveredActionsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  returnActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.brand.primary,
    backgroundColor: '#FAF2EF',
  },
  returnActionButtonText: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.primary,
  },
  disputeActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  disputeActionButtonText: {
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    color: colors.sale.burgundy,
  },
});
