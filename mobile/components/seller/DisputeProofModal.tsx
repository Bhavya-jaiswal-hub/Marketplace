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
import { SellerOrderItemDto } from '@/api/types';
import { useSubmitDisputeProofMutation } from '@/api/seller';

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

function getSlaRemainingLabel(reportedAt?: string | null): string {
  if (!reportedAt) return '3-Day Admin Arbitration SLA Active';
  const reportedMs = new Date(reportedAt).getTime();
  if (Number.isNaN(reportedMs)) return '3-Day Admin Arbitration SLA Active';
  const deadlineMs = reportedMs + 3 * 24 * 60 * 60 * 1000;
  const diffMs = deadlineMs - Date.now();
  if (diffMs <= 0) return 'Admin Arbitration SLA Due Now';
  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours >= 24) {
    const days = Math.ceil(hours / 24);
    return `${days}d Admin SLA Remaining`;
  }
  return `${hours}h Admin SLA Remaining`;
}

export interface DisputeProofModalProps {
  visible: boolean;
  orderItem: SellerOrderItemDto | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const DisputeProofModal: React.FC<DisputeProofModalProps> = ({
  visible,
  orderItem,
  onClose,
  onSuccess,
}) => {
  const [proofNotes, setProofNotes] = useState('');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [proofDocumentUrl, setProofDocumentUrl] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const submitProofMutation = useSubmitDisputeProofMutation();

  useEffect(() => {
    if (visible && orderItem) {
      setProofNotes(orderItem.sellerProofNotes ?? '');
      setCourierName(orderItem.courierName ?? orderItem.trackingCarrier ?? '');
      setTrackingNumber(orderItem.trackingNumber ?? '');
      setProofDocumentUrl(orderItem.sellerProofDocumentUrl ?? '');
      setValidationError(null);
    }
  }, [visible, orderItem]);

  if (!orderItem) return null;

  const handleSubmit = async () => {
    setValidationError(null);

    if (!proofNotes.trim()) {
      setValidationError('Delivery proof notes are required to defend this dispute.');
      return;
    }

    try {
      await submitProofMutation.mutateAsync({
        orderId: orderItem.orderId,
        orderItemId: orderItem.id,
        payload: {
          proofNotes: proofNotes.trim(),
          ...(courierName.trim() ? { courierName: courierName.trim() } : {}),
          ...(trackingNumber.trim() ? { trackingNumber: trackingNumber.trim() } : {}),
          ...(proofDocumentUrl.trim() ? { proofDocumentUrl: proofDocumentUrl.trim() } : {}),
        },
      });
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      Alert.alert(
        'Proof Submission Failed',
        getErrorMessage(err, 'Unable to submit delivery dispute proof.')
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      testID="dispute-proof-modal"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <Pressable style={styles.modalBackdropTap} onPress={onClose} />
        <View style={styles.sheetContainer}>
          <View style={styles.sheetHandle} />

          {/* Urgent Burgundy Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.headerTextWrap}>
              <View style={styles.slaBadgeRow}>
                <Badge
                  label="Non-Delivery Dispute"
                  variant="sale"
                  size="sm"
                />
                <Text style={styles.slaText}>
                  {getSlaRemainingLabel(orderItem.notReceivedReportedAt)}
                </Text>
              </View>
              <Text style={styles.sheetTitle}>Submit Delivery Proof (POD)</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeButton}
              testID="close-dispute-proof-modal"
            >
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Customer Claim Details */}
            <View style={styles.claimBox} testID="customer-claim-box">
              <View style={styles.claimHeader}>
                <Ionicons name="alert-circle-outline" size={18} color={colors.sale.burgundy} />
                <Text style={styles.claimTitle}>Patron Non-Delivery Claim</Text>
              </View>
              <Text style={styles.claimReason}>
                {orderItem.notReceivedReason || 'Patron reported parcel not received after delivery status.'}
              </Text>
              {orderItem.notReceivedNotes ? (
                <Text style={styles.claimNotes}>
                  Patron note: &ldquo;{orderItem.notReceivedNotes}&rdquo;
                </Text>
              ) : null}
            </View>

            {orderItem.sellerProofNotes ? (
              <View style={styles.existingProofBox}>
                <Ionicons name="checkmark-done" size={16} color={colors.trust.olive} />
                <Text style={styles.existingProofText}>
                  Proof already on file — submitting again will update the Admin review packet.
                </Text>
              </View>
            ) : null}

            {/* Proof Form */}
            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>Delivery Notes & Courier Contact *</Text>
              <TextInput
                style={[styles.textInput, styles.multilineInput]}
                value={proofNotes}
                onChangeText={(text) => {
                  setProofNotes(text);
                  setValidationError(null);
                }}
                placeholder="Describe delivery confirmation, OTP verification, or courier delivery executive contact..."
                placeholderTextColor={colors.text.muted}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                testID="dispute-proof-notes-input"
              />
            </View>

            <View style={styles.rowInputs}>
              <View style={[styles.inputGroup, styles.halfInput]}>
                <Text style={styles.fieldLabel}>Courier Partner</Text>
                <TextInput
                  style={styles.textInput}
                  value={courierName}
                  onChangeText={setCourierName}
                  placeholder="e.g., Blue Dart"
                  placeholderTextColor={colors.text.muted}
                  testID="dispute-courier-input"
                />
              </View>
              <View style={[styles.inputGroup, styles.halfInput]}>
                <Text style={styles.fieldLabel}>AWB Tracking #</Text>
                <TextInput
                  style={styles.textInput}
                  value={trackingNumber}
                  onChangeText={setTrackingNumber}
                  placeholder="AWB number"
                  placeholderTextColor={colors.text.muted}
                  autoCapitalize="characters"
                  testID="dispute-tracking-input"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.fieldLabel}>Signed POD / Dispatch Photo URL (Optional)</Text>
              <TextInput
                style={styles.textInput}
                value={proofDocumentUrl}
                onChangeText={setProofDocumentUrl}
                placeholder="https://... (signed delivery slip or courier POD)"
                placeholderTextColor={colors.text.muted}
                autoCapitalize="none"
                keyboardType="url"
                testID="dispute-pod-url-input"
              />
            </View>

            {validationError && (
              <View style={styles.errorBanner} testID="dispute-validation-error">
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
              testID="cancel-dispute-proof-btn"
            />
            <Button
              title="Submit to Admin"
              variant="primary"
              loading={submitProofMutation.isPending}
              onPress={handleSubmit}
              style={styles.footerBtnPrimary}
              testID="submit-dispute-proof-btn"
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
    maxHeight: '90%',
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
    backgroundColor: colors.sale.burgundyLight,
    borderBottomWidth: 1,
    borderBottomColor: '#F0D4D8',
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 12,
    gap: 6,
  },
  slaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  slaText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 11,
    color: colors.sale.burgundy,
  },
  sheetTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.sale.burgundyDeep,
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
    gap: 14,
  },
  claimBox: {
    backgroundColor: colors.sale.burgundyLight,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: '#F0D4D8',
    padding: 14,
    gap: 6,
  },
  claimHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  claimTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.sale.burgundy,
  },
  claimReason: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.primary,
    lineHeight: 19,
  },
  claimNotes: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    fontStyle: 'italic',
  },
  existingProofBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.trust.oliveLight,
    borderRadius: radii.md,
    padding: 10,
  },
  existingProofText: {
    flex: 1,
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.trust.oliveDeep,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  halfInput: {
    flex: 1,
  },
  inputGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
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
  multilineInput: {
    minHeight: 92,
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
