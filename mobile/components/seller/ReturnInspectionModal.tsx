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
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { SellerReturnRequestDto } from '@/api/types';
import {
  useVerifyReturnMutation,
  useRejectReturnInspectionMutation,
} from '@/api/seller';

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

export interface ReturnInspectionModalProps {
  visible: boolean;
  returnRequest: SellerReturnRequestDto | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ReturnInspectionModal: React.FC<ReturnInspectionModalProps> = ({
  visible,
  returnRequest,
  onClose,
  onSuccess,
}) => {
  const [unwashedChecked, setUnwashedChecked] = useState(false);
  const [tagsChecked, setTagsChecked] = useState(false);
  const [noDamageChecked, setNoDamageChecked] = useState(false);
  const [verifyComments, setVerifyComments] = useState('');
  const [isRejectMode, setIsRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectPhotoUrl, setRejectPhotoUrl] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const verifyMutation = useVerifyReturnMutation();
  const rejectMutation = useRejectReturnInspectionMutation();

  useEffect(() => {
    if (visible && returnRequest) {
      setUnwashedChecked(false);
      setTagsChecked(false);
      setNoDamageChecked(false);
      setVerifyComments('');
      setIsRejectMode(false);
      setRejectReason('');
      setRejectPhotoUrl('');
      setValidationError(null);
    }
  }, [visible, returnRequest]);

  if (!returnRequest) return null;

  const allChecklistConfirmed = unwashedChecked && tagsChecked && noDamageChecked;
  const isSubmitting = verifyMutation.isPending || rejectMutation.isPending;

  const handleVerify = async () => {
    setValidationError(null);
    if (!allChecklistConfirmed) {
      setValidationError(
        'Please confirm all 3 physical inspection checks before approving, or reject the return on inspection.'
      );
      return;
    }

    try {
      await verifyMutation.mutateAsync({
        returnRequestId: returnRequest.id,
        payload: verifyComments.trim() ? { comments: verifyComments.trim() } : {},
      });
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      Alert.alert(
        'Verification Failed',
        getErrorMessage(err, 'Unable to verify this return request.')
      );
    }
  };

  const handleReject = async () => {
    setValidationError(null);
    const trimmedReason = rejectReason.trim();
    if (!trimmedReason) {
      setValidationError(
        'A detailed explanation is required when rejecting a return on physical inspection.'
      );
      return;
    }

    const parsedPhotos = rejectPhotoUrl
      .split(',')
      .map((url) => url.trim())
      .filter((url) => url.length > 0);

    try {
      await rejectMutation.mutateAsync({
        returnRequestId: returnRequest.id,
        payload: {
          reason: trimmedReason,
          ...(parsedPhotos.length > 0 ? { photoUrls: parsedPhotos } : {}),
        },
      });
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      Alert.alert(
        'Rejection Failed',
        getErrorMessage(err, 'Unable to submit inspection rejection.')
      );
    }
  };

  const productName = returnRequest.orderItem?.productName || 'Returned Garment';
  const sku = returnRequest.orderItem?.sku || 'N/A';
  const customerPhotos = Array.isArray(returnRequest.photoUrls) ? returnRequest.photoUrls : [];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      testID="return-inspection-modal"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerMeta}>
              <Text style={styles.title}>Physical Return Inspection</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {productName} · SKU {sku} · Qty {returnRequest.returnQuantity}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close inspection modal"
              testID="close-inspection-modal"
            >
              <Ionicons name="close" size={22} color={colors.text.primary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Customer Reason & Photos */}
            <View style={styles.reasonBox}>
              <View style={styles.reasonTopRow}>
                <Text style={styles.reasonLabel}>Customer Return Reason</Text>
                {returnRequest.faultClassification && (
                  <Badge
                    variant={
                      returnRequest.faultClassification === 'SELLER_FAULT' ? 'warning' : 'neutral'
                    }
                    size="sm"
                    label={
                      returnRequest.faultClassification === 'SELLER_FAULT'
                        ? 'Seller Fault'
                        : 'Customer Fault'
                    }
                  />
                )}
              </View>
              <Text style={styles.reasonText}>{returnRequest.reason}</Text>
              {returnRequest.customerComments ? (
                <Text style={styles.customerComments}>
                  &ldquo;{returnRequest.customerComments}&rdquo;
                </Text>
              ) : null}

              {customerPhotos.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.photoRow}
                  contentContainerStyle={styles.photoRowContent}
                >
                  {customerPhotos.map((uri, idx) => (
                    <Image
                      key={`${uri}-${idx}`}
                      source={{ uri }}
                      style={styles.customerPhoto}
                      resizeMode="cover"
                    />
                  ))}
                </ScrollView>
              ) : (
                <Text style={styles.noPhotosText}>No customer photos attached.</Text>
              )}
            </View>

            {!isRejectMode ? (
              <>
                <Text style={styles.sectionHeading}>Garment Condition Checklist</Text>
                <Pressable
                  style={styles.checkRow}
                  onPress={() => setUnwashedChecked((prev) => !prev)}
                  testID="checklist-unwashed"
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: unwashedChecked }}
                >
                  <Ionicons
                    name={unwashedChecked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={unwashedChecked ? colors.trust.olive : colors.text.secondary}
                  />
                  <Text style={styles.checkLabel}>
                    Garment is unwashed, unworn, and in original condition
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.checkRow}
                  onPress={() => setTagsChecked((prev) => !prev)}
                  testID="checklist-tags"
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: tagsChecked }}
                >
                  <Ionicons
                    name={tagsChecked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={tagsChecked ? colors.trust.olive : colors.text.secondary}
                  />
                  <Text style={styles.checkLabel}>
                    Original brand labels and price tags are intact
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.checkRow}
                  onPress={() => setNoDamageChecked((prev) => !prev)}
                  testID="checklist-no-damage"
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: noDamageChecked }}
                >
                  <Ionicons
                    name={noDamageChecked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={noDamageChecked ? colors.trust.olive : colors.text.secondary}
                  />
                  <Text style={styles.checkLabel}>
                    No physical tear, stain, alteration, or strong odor
                  </Text>
                </Pressable>

                <Text style={styles.inputLabel}>Inspection Notes (Optional)</Text>
                <TextInput
                  style={styles.textArea}
                  value={verifyComments}
                  onChangeText={setVerifyComments}
                  placeholder="Optional condition notes before restocking..."
                  placeholderTextColor={colors.text.muted}
                  multiline
                  numberOfLines={2}
                  testID="verify-comments-input"
                />

                {validationError ? (
                  <Text style={styles.errorText} testID="inspection-validation-error">
                    {validationError}
                  </Text>
                ) : null}

                <View style={styles.actionsColumn}>
                  <Pressable
                    style={[
                      styles.verifyButton,
                      (!allChecklistConfirmed || isSubmitting) && styles.verifyButtonMuted,
                    ]}
                    onPress={handleVerify}
                    disabled={isSubmitting}
                    testID="verify-return-button"
                    accessibilityRole="button"
                  >
                    <Ionicons name="checkmark-circle" size={18} color={colors.text.inverse} />
                    <Text style={styles.verifyButtonText}>
                      {verifyMutation.isPending ? 'Verifying...' : 'Approve & Verify Return'}
                    </Text>
                  </Pressable>

                  <Button
                    title="Reject Return on Inspection"
                    variant="outline"
                    onPress={() => {
                      setValidationError(null);
                      setIsRejectMode(true);
                    }}
                    disabled={isSubmitting}
                    testID="toggle-reject-inspection-button"
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.rejectBanner}>
                  <Ionicons name="warning" size={18} color={colors.status.error} />
                  <Text style={styles.rejectBannerText}>
                    Rejecting escalates this return to Super Admin arbitration. Provide a clear explanation and evidence photo URL if damaged/tampered.
                  </Text>
                </View>

                <Text style={styles.inputLabel}>Rejection Explanation *</Text>
                <TextInput
                  style={styles.textArea}
                  value={rejectReason}
                  onChangeText={setRejectReason}
                  placeholder="Describe missing tags, stains, wear, or wrong item returned..."
                  placeholderTextColor={colors.text.muted}
                  multiline
                  numberOfLines={3}
                  testID="reject-reason-input"
                />

                <Text style={styles.inputLabel}>Defect / Evidence Photo URL (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={rejectPhotoUrl}
                  onChangeText={setRejectPhotoUrl}
                  placeholder="https://... (comma-separated for multiple)"
                  placeholderTextColor={colors.text.muted}
                  autoCapitalize="none"
                  testID="reject-photo-url-input"
                />

                {validationError ? (
                  <Text style={styles.errorText} testID="inspection-validation-error">
                    {validationError}
                  </Text>
                ) : null}

                <View style={styles.actionsColumn}>
                  <Pressable
                    style={[styles.rejectConfirmButton, isSubmitting && styles.verifyButtonMuted]}
                    onPress={handleReject}
                    disabled={isSubmitting}
                    testID="confirm-reject-inspection-button"
                    accessibilityRole="button"
                  >
                    <Ionicons name="alert-circle" size={18} color={colors.text.inverse} />
                    <Text style={styles.verifyButtonText}>
                      {rejectMutation.isPending
                        ? 'Submitting Rejection...'
                        : 'Confirm Rejection & Escalate'}
                    </Text>
                  </Pressable>

                  <Button
                    title="Back to Inspection Checklist"
                    variant="ghost"
                    onPress={() => {
                      setValidationError(null);
                      setIsRejectMode(false);
                    }}
                    disabled={isSubmitting}
                    testID="back-to-checklist-button"
                  />
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(35, 31, 28, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    maxHeight: '90%',
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerMeta: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 18,
    color: colors.text.primary,
  },
  subtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  closeButton: {
    width: touchTarget.minWidth,
    height: touchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: 20,
    gap: 14,
  },
  reasonBox: {
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
  },
  reasonTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reasonLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  reasonText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  customerComments: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.secondary,
    fontStyle: 'italic',
  },
  photoRow: {
    marginTop: 6,
  },
  photoRowContent: {
    gap: 8,
  },
  customerPhoto: {
    width: 68,
    height: 68,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noPhotosText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.muted,
    marginTop: 2,
  },
  sectionHeading: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 15,
    color: colors.text.primary,
    marginTop: 2,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    minHeight: touchTarget.minHeight,
  },
  checkLabel: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
    lineHeight: 19,
  },
  inputLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 4,
  },
  input: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
    minHeight: touchTarget.minHeight,
  },
  textArea: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.text.primary,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  rejectBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: colors.status.error,
    borderRadius: radii.md,
    padding: 12,
    alignItems: 'flex-start',
  },
  rejectBannerText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.status.error,
    lineHeight: 18,
  },
  errorText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.status.error,
  },
  actionsColumn: {
    gap: 10,
    marginTop: 6,
    marginBottom: 8,
  },
  verifyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.trust.olive,
    borderRadius: radii.md,
    paddingVertical: 14,
    minHeight: touchTarget.minHeight,
  },
  verifyButtonMuted: {
    opacity: 0.65,
  },
  verifyButtonText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.inverse,
  },
  rejectConfirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.status.error,
    borderRadius: radii.md,
    paddingVertical: 14,
    minHeight: touchTarget.minHeight,
  },
});
