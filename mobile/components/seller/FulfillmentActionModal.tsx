import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { OrderItemStatus, SellerOrderItemDto } from '@/api/types';
import { useUpdateFulfillmentStatusMutation } from '@/api/seller';

export const COURIER_PARTNERS = [
  'Delhivery',
  'Blue Dart',
  'DTDC',
  'India Post',
  'Other',
] as const;

export function getNextFulfillmentStatus(
  status: OrderItemStatus
): OrderItemStatus | null {
  switch (status) {
    case OrderItemStatus.PLACED:
      return OrderItemStatus.PACKED;
    case OrderItemStatus.PACKED:
      return OrderItemStatus.SHIPPED;
    case OrderItemStatus.SHIPPED:
      return OrderItemStatus.DELIVERED;
    default:
      return null;
  }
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

export interface FulfillmentActionModalProps {
  visible: boolean;
  orderItem: SellerOrderItemDto | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const FulfillmentActionModal: React.FC<FulfillmentActionModalProps> = ({
  visible,
  orderItem,
  onClose,
  onSuccess,
}) => {
  const [selectedCourier, setSelectedCourier] = useState<string>(COURIER_PARTNERS[0]);
  const [customCourier, setCustomCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateMutation = useUpdateFulfillmentStatusMutation();

  useEffect(() => {
    if (visible) {
      setSelectedCourier(COURIER_PARTNERS[0]);
      setCustomCourier('');
      setTrackingNumber(orderItem?.trackingNumber ?? '');
      setValidationError(null);
    }
  }, [visible, orderItem]);

  if (!orderItem) return null;

  const nextStatus = getNextFulfillmentStatus(orderItem.status);
  if (!nextStatus) return null;

  const resolvedCourier =
    selectedCourier === 'Other' ? customCourier.trim() : selectedCourier;

  const handleConfirm = async () => {
    setValidationError(null);

    if (nextStatus === OrderItemStatus.SHIPPED) {
      if (!resolvedCourier) {
        setValidationError('Please select or enter a courier partner name.');
        return;
      }
      if (!trackingNumber.trim()) {
        setValidationError('AWB tracking number is required to dispatch parcel.');
        return;
      }
    }

    try {
      await updateMutation.mutateAsync({
        orderId: orderItem.orderId,
        orderItemId: orderItem.id,
        payload: {
          status: nextStatus,
          ...(nextStatus === OrderItemStatus.SHIPPED
            ? {
                courierName: resolvedCourier,
                trackingCarrier: resolvedCourier,
                trackingNumber: trackingNumber.trim(),
              }
            : {}),
        },
      });
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      Alert.alert(
        'Fulfillment Update Failed',
        getErrorMessage(err, 'Unable to update order item status.')
      );
    }
  };

  const titleByStatus =
    nextStatus === OrderItemStatus.PACKED
      ? 'Confirm Garment Packed'
      : nextStatus === OrderItemStatus.SHIPPED
        ? 'Dispatch Parcel with AWB'
        : 'Confirm Patron Delivery';

  const subtitleByStatus =
    nextStatus === OrderItemStatus.PACKED
      ? 'Step 1 of 3 · Quality Check & Boxing'
      : nextStatus === OrderItemStatus.SHIPPED
        ? 'Step 2 of 3 · Courier Handover'
        : 'Step 3 of 3 · Delivery & Return Window';

  const ctaByStatus =
    nextStatus === OrderItemStatus.PACKED
      ? 'Mark as Packed'
      : nextStatus === OrderItemStatus.SHIPPED
        ? 'Confirm Dispatch'
        : 'Mark as Delivered';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      testID="fulfillment-action-modal"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <Pressable style={styles.modalBackdropTap} onPress={onClose} />
        <View style={styles.sheetContainer}>
          <View style={styles.sheetHandle} />

          <View style={styles.sheetHeader}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.sheetTitle}>{titleByStatus}</Text>
              <Text style={styles.sheetSubtitle}>{subtitleByStatus}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeButton}
              testID="close-fulfillment-modal"
            >
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Item Summary */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryTopRow}>
                <Text style={styles.orderNumberText}>
                  {orderItem.order?.orderNumber || `Order #${orderItem.orderId.slice(0, 8)}`}
                </Text>
                <Badge label={`Qty ${orderItem.quantity}`} variant="neutral" size="sm" />
              </View>
              <Text style={styles.productNameText}>{orderItem.productName}</Text>
              <Text style={styles.variantMetaText}>
                SKU: {orderItem.sku}
                {orderItem.sizeSnapshot ? ` · Size ${orderItem.sizeSnapshot}` : ''}
                {orderItem.colorSnapshot ? ` · ${orderItem.colorSnapshot}` : ''}
              </Text>
            </View>

            {nextStatus === OrderItemStatus.PACKED && (
              <View style={styles.infoBox} testID="pack-checklist-box">
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color={colors.trust.olive}
                />
                <View style={styles.infoBoxTextWrap}>
                  <Text style={styles.infoBoxTitle}>Artisan Packing Checklist</Text>
                  <Text style={styles.infoBoxBody}>
                    Confirm this garment has been quality-inspected, steamed/ironed, tagged, and securely boxed for courier pickup.
                  </Text>
                </View>
              </View>
            )}

            {nextStatus === OrderItemStatus.SHIPPED && (
              <View style={styles.formSection}>
                <Text style={styles.fieldLabel}>Courier Partner *</Text>
                <View style={styles.courierGrid}>
                  {COURIER_PARTNERS.map((partner) => {
                    const isSelected = selectedCourier === partner;
                    return (
                      <Pressable
                        key={partner}
                        style={[
                          styles.courierPill,
                          isSelected && styles.courierPillActive,
                        ]}
                        onPress={() => {
                          setSelectedCourier(partner);
                          setValidationError(null);
                        }}
                        testID={`courier-option-${partner.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Text
                          style={[
                            styles.courierPillText,
                            isSelected && styles.courierPillTextActive,
                          ]}
                        >
                          {partner}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {selectedCourier === 'Other' && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.fieldLabel}>Custom Courier Name *</Text>
                    <TextInput
                      style={styles.textInput}
                      value={customCourier}
                      onChangeText={(text) => {
                        setCustomCourier(text);
                        setValidationError(null);
                      }}
                      placeholder="e.g., Shadowfax, Ecom Express"
                      placeholderTextColor={colors.text.muted}
                      testID="custom-courier-input"
                    />
                  </View>
                )}

                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>AWB Tracking Number *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={trackingNumber}
                    onChangeText={(text) => {
                      setTrackingNumber(text);
                      setValidationError(null);
                    }}
                    placeholder="Enter courier AWB / waybill number"
                    placeholderTextColor={colors.text.muted}
                    autoCapitalize="characters"
                    testID="tracking-number-input"
                  />
                </View>
              </View>
            )}

            {nextStatus === OrderItemStatus.DELIVERED && (
              <View style={styles.infoBox} testID="delivery-confirmation-box">
                <Ionicons
                  name="time-outline"
                  size={20}
                  color={colors.brand.primary}
                />
                <View style={styles.infoBoxTextWrap}>
                  <Text style={styles.infoBoxTitle}>UTC Delivery Timestamp & Escrow</Text>
                  <Text style={styles.infoBoxBody}>
                    Marking this parcel delivered stamps the current UTC timestamp, opens the patron 5-day return window, and starts the 7-day settlement countdown.
                  </Text>
                </View>
              </View>
            )}

            {validationError && (
              <View style={styles.errorBanner} testID="fulfillment-validation-error">
                <Ionicons name="alert-circle" size={16} color={colors.status.error} />
                <Text style={styles.errorBannerText}>{validationError}</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footerActions}>
            <Button
              title="Cancel"
              variant="outline"
              onPress={onClose}
              style={styles.footerBtn}
              testID="cancel-fulfillment-action-btn"
            />
            <Button
              title={ctaByStatus}
              variant="primary"
              loading={updateMutation.isPending}
              onPress={handleConfirm}
              style={styles.footerBtnPrimary}
              testID="confirm-fulfillment-action-btn"
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(35, 31, 28, 0.45)',
  },
  modalBackdropTap: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    maxHeight: '88%',
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  sheetTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  sheetSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  closeButton: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  summaryCard: {
    backgroundColor: colors.canvas,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 4,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orderNumberText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.brand.deep,
  },
  productNameText: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
    marginTop: 2,
  },
  variantMetaText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  infoBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  infoBoxTextWrap: {
    flex: 1,
    gap: 4,
  },
  infoBoxTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  infoBoxBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 19,
  },
  formSection: {
    gap: 12,
  },
  fieldLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  courierGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  courierPill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  courierPillActive: {
    backgroundColor: colors.brand.light,
    borderColor: colors.brand.primary,
  },
  courierPillText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.secondary,
  },
  courierPillTextActive: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.brand.deep,
  },
  inputGroup: {
    gap: 6,
  },
  textInput: {
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.primary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: radii.md,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.status.error,
  },
  footerActions: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  footerBtn: {
    flex: 1,
  },
  footerBtnPrimary: {
    flex: 1.5,
  },
});
