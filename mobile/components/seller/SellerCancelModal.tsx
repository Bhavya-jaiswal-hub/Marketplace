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
import { OrderItemStatus, SellerOrderItemDto } from '@/api/types';
import { useUpdateFulfillmentStatusMutation } from '@/api/seller';

const CANCEL_REASONS = [
  'Garment damaged during final inspection',
  'Size / color stock discrepancy in workshop',
  'Artisan weaving delay beyond dispatch SLA',
  'Other pre-shipment issue',
] as const;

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

export interface SellerCancelModalProps {
  visible: boolean;
  orderItem: SellerOrderItemDto | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const SellerCancelModal: React.FC<SellerCancelModalProps> = ({
  visible,
  orderItem,
  onClose,
  onSuccess,
}) => {
  const [selectedReason, setSelectedReason] = useState<string>(CANCEL_REASONS[0]);
  const [notes, setNotes] = useState('');
  const updateMutation = useUpdateFulfillmentStatusMutation();

  useEffect(() => {
    if (visible) {
      setSelectedReason(CANCEL_REASONS[0]);
      setNotes('');
    }
  }, [visible, orderItem]);

  if (!orderItem) return null;

  const canCancel =
    orderItem.status === OrderItemStatus.PLACED ||
    orderItem.status === OrderItemStatus.PACKED;

  if (!canCancel) return null;

  const handleConfirmCancel = async () => {
    try {
      await updateMutation.mutateAsync({
        orderId: orderItem.orderId,
        orderItemId: orderItem.id,
        payload: {
          status: OrderItemStatus.CANCELLED,
        },
      });
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      Alert.alert(
        'Cancellation Failed',
        getErrorMessage(err, 'Unable to cancel this order item.')
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      testID="seller-cancel-modal"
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
              <Text style={styles.sheetTitle}>Cancel Before Shipment</Text>
              <Text style={styles.sheetSubtitle}>
                Pre-Dispatch Stock & Fulfillment Exception
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeButton}
              testID="close-seller-cancel-modal"
            >
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Refund Warning */}
            <View style={styles.warningBox} testID="cancel-refund-warning">
              <Ionicons name="warning-outline" size={20} color={colors.sale.burgundy} />
              <View style={styles.warningTextWrap}>
                <Text style={styles.warningTitle}>Immediate 100% Customer Refund</Text>
                <Text style={styles.warningBody}>
                  Cancelling this item refunds 100% of the item price plus applicable shipping share to the patron immediately and releases reserved workshop stock.
                </Text>
              </View>
            </View>

            {/* Item Snapshot */}
            <View style={styles.itemCard}>
              <Text style={styles.orderNumberText}>
                {orderItem.order?.orderNumber || `Order #${orderItem.orderId.slice(0, 8)}`}
              </Text>
              <Text style={styles.productNameText}>{orderItem.productName}</Text>
              <Text style={styles.variantMetaText}>
                Qty {orderItem.quantity} · ₹{Number(orderItem.totalAmount).toLocaleString('en-IN')}
              </Text>
            </View>

            {/* Reason Picker */}
            <View style={styles.reasonSection}>
              <Text style={styles.fieldLabel}>Stock / Fulfillment Reason *</Text>
              {CANCEL_REASONS.map((reason) => {
                const isSelected = selectedReason === reason;
                return (
                  <Pressable
                    key={reason}
                    style={[
                      styles.reasonOption,
                      isSelected && styles.reasonOptionActive,
                    ]}
                    onPress={() => setSelectedReason(reason)}
                  >
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color={isSelected ? colors.sale.burgundy : colors.text.muted}
                    />
                    <Text
                      style={[
                        styles.reasonText,
                        isSelected && styles.reasonTextActive,
                      ]}
                    >
                      {reason}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>Internal Workshop Notes (Optional)</Text>
              <TextInput
                style={[styles.textInput, styles.multilineInput]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Note for your inventory log..."
                placeholderTextColor={colors.text.muted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                testID="seller-cancel-notes-input"
              />
            </View>
          </ScrollView>

          <View style={styles.footerActions}>
            <Button
              title="Keep Order"
              variant="outline"
              onPress={onClose}
              style={styles.footerBtn}
              testID="keep-order-btn"
            />
            <Button
              title="Confirm Cancel"
              variant="danger"
              loading={updateMutation.isPending}
              onPress={handleConfirmCancel}
              style={styles.footerBtnPrimary}
              testID="confirm-seller-cancel-btn"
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
  warningBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.sale.burgundyLight,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: '#F0D4D8',
    padding: 14,
  },
  warningTextWrap: {
    flex: 1,
    gap: 4,
  },
  warningTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.sale.burgundy,
  },
  warningBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
    lineHeight: 19,
  },
  itemCard: {
    backgroundColor: colors.canvas,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 4,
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
  },
  variantMetaText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
  reasonSection: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  reasonOptionActive: {
    backgroundColor: colors.sale.burgundyLight,
    borderColor: colors.sale.burgundy,
  },
  reasonText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
  },
  reasonTextActive: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.sale.burgundy,
  },
  inputGroup: {
    gap: 6,
  },
  textInput: {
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
  multilineInput: {
    minHeight: 80,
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
