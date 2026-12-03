import React, { useState } from 'react';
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
import { Button } from './Button';
import { OrderItemDto } from '@/api/types';
import { useReportNotReceived } from '@/api/orders';

interface NotReceivedDisputeModalProps {
  visible: boolean;
  onClose: () => void;
  orderId: string;
  orderItem: OrderItemDto | null;
  onSubmitSuccess: () => void;
}

const DISPUTE_REASONS = [
  'Marked delivered, but parcel never arrived',
  'Delivered to incorrect apartment or address',
  'No OTP or delivery call received from courier',
  'Parcel reported stolen or missing from doorstep',
  'Other delivery issue',
];

export const NotReceivedDisputeModal: React.FC<NotReceivedDisputeModalProps> = ({
  visible,
  onClose,
  orderId,
  orderItem,
  onSubmitSuccess,
}) => {
  const [selectedReason, setSelectedReason] = useState(DISPUTE_REASONS[0]);
  const [notes, setNotes] = useState('');
  const reportNotReceivedMutation = useReportNotReceived();

  if (!orderItem) return null;

  const handleSubmit = async () => {
    try {
      await reportNotReceivedMutation.mutateAsync({
        orderId,
        orderItemId: orderItem.id,
        payload: {
          reason: selectedReason,
          notes: notes.trim() || undefined,
        },
      });

      Alert.alert(
        'Dispute Registered',
        'Your non-delivery report has been escalated to the Super Admin (3 business days SLA target). Seller settlement payout for this item is temporarily frozen.',
        [{ text: 'OK', onPress: () => {
          onClose();
          onSubmitSuccess();
        }}]
      );
    } catch (err: any) {
      Alert.alert('Report Failed', err.message || 'Unable to submit non-delivery claim.');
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
      testID="not-received-dispute-modal"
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
              <Text style={styles.sheetTitle}>Report Parcel Not Received</Text>
              <Text style={styles.sheetSubtitle}>7-Day Customer Escrow Protection</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeButton}
              testID="close-dispute-modal"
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
                  Courier: {orderItem.courierName || 'Assigned Courier'} · AWB: {orderItem.trackingNumber || 'N/A'}
                </Text>
                <Text style={styles.itemPrice}>
                  ₹{Number(orderItem.unitPrice || 0).toLocaleString('en-IN')}
                </Text>
              </View>
            </View>

            {/* Escrow Protection Explanation */}
            <View style={styles.escrowNoticeBox}>
              <Ionicons name="shield-half-outline" size={20} color={colors.sale.burgundy} />
              <View style={styles.escrowNoticeTextWrapper}>
                <Text style={styles.escrowNoticeTitle}>Automatic Payout Freeze</Text>
                <Text style={styles.escrowNoticeBody}>
                  When you report non-delivery, the seller's weekly payout is frozen. The Super Admin reviews courier GPS & delivery proof within 3 business days SLA. If unverified, you will receive a 100% refund.
                </Text>
              </View>
            </View>

            {/* Select Reason */}
            <Text style={styles.sectionHeading}>Select Discrepancy Reason</Text>
            <View style={styles.reasonsList}>
              {DISPUTE_REASONS.map((reason) => {
                const isSelected = selectedReason === reason;
                return (
                  <Pressable
                    key={reason}
                    onPress={() => setSelectedReason(reason)}
                    style={[
                      styles.reasonOptionCard,
                      isSelected && styles.reasonOptionCardSelected,
                    ]}
                    testID={`dispute-reason-${reason.replace(/\s+/g, '-').toLowerCase()}`}
                  >
                    <Text
                      style={[
                        styles.reasonOptionLabel,
                        isSelected && styles.reasonOptionLabelSelected,
                      ]}
                    >
                      {reason}
                    </Text>
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={isSelected ? colors.brand.primary : colors.text.secondary}
                    />
                  </Pressable>
                );
              })}
            </View>

            {/* Additional Details */}
            <Text style={styles.sectionHeading}>Additional Details / What happened?</Text>
            <TextInput
              style={styles.notesInput}
              placeholder="e.g. Checked with security gate and neighbors, no parcel delivered..."
              placeholderTextColor={colors.text.secondary}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              testID="dispute-notes-input"
            />
          </ScrollView>

          {/* Sticky Footer */}
          <View style={styles.sheetFooter}>
            <Button
              title="Escalate Dispute to Admin"
              variant="primary"
              size="md"
              fullWidth
              loading={reportNotReceivedMutation.isPending}
              onPress={handleSubmit}
              testID="submit-dispute-button"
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
  escrowNoticeBox: {
    flexDirection: 'row',
    backgroundColor: '#FAF0F0',
    borderWidth: 1,
    borderColor: '#E8D0D0',
    padding: 12,
    borderRadius: radii.md,
    gap: 10,
  },
  escrowNoticeTextWrapper: {
    flex: 1,
  },
  escrowNoticeTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.sale.burgundy,
  },
  escrowNoticeBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 16,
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
  reasonOptionLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
    flex: 1,
  },
  reasonOptionLabelSelected: {
    color: colors.brand.primary,
    fontFamily: 'Outfit_600SemiBold',
  },
  notesInput: {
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
