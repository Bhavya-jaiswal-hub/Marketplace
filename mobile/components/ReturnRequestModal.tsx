import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Button } from './Button';
import { Badge } from './Badge';
import { OrderItemDto } from '@/api/types';
import { useCreateReturnRequest } from '@/api/returns';

interface ReturnRequestModalProps {
  visible: boolean;
  onClose: () => void;
  orderId: string;
  orderItem: OrderItemDto | null;
  onSubmitSuccess: () => void;
}

interface ReasonOption {
  key: string;
  label: string;
  category: string;
  fault: 'SELLER_FAULT' | 'CUSTOMER_FAULT';
  icon: keyof typeof Ionicons.glyphMap;
}

const REASON_OPTIONS: ReasonOption[] = [
  {
    key: 'size_mismatch',
    label: 'Size / Fit Mismatch',
    category: 'SIZE_FIT_ISSUE',
    fault: 'CUSTOMER_FAULT',
    icon: 'body-outline',
  },
  {
    key: 'defective',
    label: 'Defective or Damaged Fabric',
    category: 'DEFECTIVE',
    fault: 'SELLER_FAULT',
    icon: 'bandage-outline',
  },
  {
    key: 'wrong_item',
    label: 'Wrong Item or Color Sent',
    category: 'WRONG_ITEM',
    fault: 'SELLER_FAULT',
    icon: 'swap-horizontal-outline',
  },
  {
    key: 'fabric_quality',
    label: 'Fabric Not as Described',
    category: 'STYLE_COLOR_MISMATCH',
    fault: 'SELLER_FAULT',
    icon: 'color-palette-outline',
  },
  {
    key: 'changed_mind',
    label: 'Changed Mind',
    category: 'CHANGED_MIND',
    fault: 'CUSTOMER_FAULT',
    icon: 'heart-dislike-outline',
  },
];

export const ReturnRequestModal: React.FC<ReturnRequestModalProps> = ({
  visible,
  onClose,
  orderId,
  orderItem,
  onSubmitSuccess,
}) => {
  const [selectedReason, setSelectedReason] = useState<ReasonOption>(REASON_OPTIONS[0]);
  const [comments, setComments] = useState('');
  const createReturnMutation = useCreateReturnRequest();

  if (!orderItem) return null;

  const isSellerFault = selectedReason.fault === 'SELLER_FAULT';

  const handleSubmit = async () => {
    if (!comments.trim()) {
      Alert.alert('Explanation Required', 'Please provide a brief description of the return reason.');
      return;
    }

    try {
      await createReturnMutation.mutateAsync({
        orderId,
        orderItemId: orderItem.id,
        payload: {
          returnQuantity: orderItem.quantity || 1,
          reason: selectedReason.label,
          reasonCategory: selectedReason.category,
          faultClassification: selectedReason.fault,
          customerComments: comments.trim(),
        },
        itemSnapshot: orderItem,
      });

      Alert.alert(
        'Return Request Submitted',
        'Your request has been submitted for Super Admin review. You will receive an approval notification shortly.',
        [{ text: 'OK', onPress: () => {
          onClose();
          onSubmitSuccess();
        }}]
      );
    } catch (err: any) {
      Alert.alert('Submission Failed', err.message || 'Unable to submit return request.');
    }
  };

  const img =
    orderItem.product?.images?.[0]?.imageUrl ||
    (orderItem as any).imageUrl ||
    'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=300';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      testID="return-request-modal"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <Pressable style={styles.modalBackdropTap} onPress={onClose} />
        <View style={styles.sheetContainer}>
          <View style={styles.sheetHandle} />

          {/* Header */}
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.sheetTitle}>Request Garment Return</Text>
              <Text style={styles.sheetSubtitle}>5-Day Post-Delivery Inspection Policy</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeButton}
              testID="close-return-modal"
            >
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
            {/* Garment Snapshot */}
            <View style={styles.itemSummaryCard}>
              <Image source={{ uri: img }} style={styles.itemImage} resizeMode="cover" />
              <View style={styles.itemInfo}>
                <Text style={styles.itemName} numberOfLines={2}>
                  {orderItem.productName}
                </Text>
                <Text style={styles.itemMeta}>
                  Size: {orderItem.sizeSnapshot || 'Standard'} · Color: {orderItem.colorSnapshot || 'Standard'}
                </Text>
                <Text style={styles.itemPrice}>
                  ₹{Number(orderItem.unitPrice || 0).toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            {/* Select Reason */}
            <Text style={styles.sectionHeading}>Why are you returning this item?</Text>
            <View style={styles.reasonsList}>
              {REASON_OPTIONS.map((opt) => {
                const isSelected = selectedReason.key === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setSelectedReason(opt)}
                    style={[
                      styles.reasonOptionCard,
                      isSelected && styles.reasonOptionCardSelected,
                    ]}
                    testID={`reason-option-${opt.key}`}
                  >
                    <View style={styles.reasonOptionLeft}>
                      <Ionicons
                        name={opt.icon}
                        size={18}
                        color={isSelected ? colors.brand.primary : colors.text.secondary}
                      />
                      <Text
                        style={[
                          styles.reasonOptionLabel,
                          isSelected && styles.reasonOptionLabelSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </View>
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={isSelected ? colors.brand.primary : colors.text.secondary}
                    />
                  </Pressable>
                );
              })}
            </View>

            {/* Fair Play Policy Disclosure */}
            <View
              style={[
                styles.policyNoticeBox,
                isSellerFault ? styles.policySellerFault : styles.policyCustomerFault,
              ]}
            >
              <Ionicons
                name={isSellerFault ? 'shield-checkmark' : 'information-circle-outline'}
                size={18}
                color={isSellerFault ? colors.trust.olive : colors.text.primary}
              />
              <View style={styles.policyNoticeTextWrapper}>
                <Text style={styles.policyNoticeTitle}>
                  {isSellerFault ? 'Seller-Fault Return Policy' : 'Customer-Discretion Return Policy'}
                </Text>
                <Text style={styles.policyNoticeBody}>
                  {isSellerFault
                    ? 'Full refund of item price + shipping. Return courier expense is reimbursed by the seller.'
                    : 'Full refund of item price paid. Original shipping fee is retained and return courier is customer-arranged.'}
                </Text>
              </View>
            </View>

            {/* Comment Notes */}
            <Text style={styles.sectionHeading}>Additional Details / Notes *</Text>
            <TextInput
              style={styles.commentsInput}
              placeholder="Please describe why this garment is being returned..."
              placeholderTextColor={colors.text.secondary}
              value={comments}
              onChangeText={setComments}
              multiline
              numberOfLines={3}
              testID="return-comments-input"
            />
          </ScrollView>

          {/* Sticky Footer */}
          <View style={styles.sheetFooter}>
            <Button
              title="Submit Return Request"
              variant="primary"
              size="md"
              fullWidth
              loading={createReturnMutation.isPending}
              onPress={handleSubmit}
              testID="submit-return-button"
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
    backgroundColor: 'rgba(35, 31, 28, 0.45)',
    justifyContent: 'flex-end',
  },
  modalBackdropTap: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollBody: {
    flexGrow: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  itemSummaryCard: {
    flexDirection: 'row',
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  itemImage: {
    width: 60,
    height: 80,
    borderRadius: radii.sm,
    backgroundColor: '#EAE5DF',
  },
  itemInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  itemName: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
  },
  itemMeta: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  itemPrice: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.brand.primary,
    marginTop: 4,
  },
  sectionHeading: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  reasonsList: {
    gap: 8,
  },
  reasonOptionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  reasonOptionCardSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: '#FAF2EF',
  },
  reasonOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  reasonOptionLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
  },
  reasonOptionLabelSelected: {
    color: colors.brand.primary,
    fontFamily: 'Outfit_600SemiBold',
  },
  policyNoticeBox: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: radii.md,
    gap: 10,
    borderWidth: 1,
  },
  policySellerFault: {
    backgroundColor: '#EEF3EC',
    borderColor: '#D4E0D1',
  },
  policyCustomerFault: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
  },
  policyNoticeTextWrapper: {
    flex: 1,
  },
  policyNoticeTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    color: colors.text.primary,
  },
  policyNoticeBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
    marginTop: 2,
  },
  commentsInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.primary,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  sheetFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
