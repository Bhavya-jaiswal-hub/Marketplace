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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { Button } from './Button';
import { ReturnRequestDto } from '@/api/types';
import { useShipReturn } from '@/api/returns';

interface ReturnShipmentModalProps {
  visible: boolean;
  onClose: () => void;
  returnRequest: ReturnRequestDto | null;
  onSubmitSuccess: () => void;
}

const COURIER_SUGGESTIONS = ['Delhivery', 'Blue Dart', 'India Post Speed Post', 'DTDC', 'Shadowfax'];

export const ReturnShipmentModal: React.FC<ReturnShipmentModalProps> = ({
  visible,
  onClose,
  returnRequest,
  onSubmitSuccess,
}) => {
  const [courierName, setCourierName] = useState(COURIER_SUGGESTIONS[0]);
  const [trackingNumber, setTrackingNumber] = useState('');
  const shipReturnMutation = useShipReturn();

  if (!returnRequest) return null;

  const handleSubmit = async () => {
    if (!courierName.trim() || !trackingNumber.trim()) {
      Alert.alert('Missing Details', 'Please provide both the courier name and tracking AWB number.');
      return;
    }

    try {
      await shipReturnMutation.mutateAsync({
        returnRequestId: returnRequest.id,
        payload: {
          courierName: courierName.trim(),
          trackingNumber: trackingNumber.trim(),
        },
      });

      Alert.alert(
        'Return Dispatched',
        'Courier tracking details recorded. The merchant will inspect the garment upon receipt.',
        [{ text: 'OK', onPress: () => {
          onClose();
          onSubmitSuccess();
        }}]
      );
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Unable to record return shipment.');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      testID="return-shipment-modal"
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
              <Text style={styles.sheetTitle}>Enter Return Tracking</Text>
              <Text style={styles.sheetSubtitle}>Attach courier proof for return parcel</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeButton}
              testID="close-shipment-modal"
            >
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
            {/* Courier partner suggestions */}
            <Text style={styles.sectionHeading}>Courier Partner</Text>
            <View style={styles.suggestionsRow}>
              {COURIER_SUGGESTIONS.map((sug) => {
                const isSelected = courierName === sug;
                return (
                  <Pressable
                    key={sug}
                    onPress={() => setCourierName(sug)}
                    style={[
                      styles.suggestionChip,
                      isSelected && styles.suggestionChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.suggestionText,
                        isSelected && styles.suggestionTextSelected,
                      ]}
                    >
                      {sug}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              style={styles.input}
              placeholder="Or enter other courier name..."
              placeholderTextColor={colors.text.secondary}
              value={courierName}
              onChangeText={setCourierName}
              testID="courier-name-input"
            />

            {/* Tracking AWB */}
            <Text style={styles.sectionHeading}>AWB / Tracking Number *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. DLV8899001122"
              placeholderTextColor={colors.text.secondary}
              value={trackingNumber}
              onChangeText={setTrackingNumber}
              autoCapitalize="characters"
              testID="tracking-number-input"
            />
          </ScrollView>

          {/* Footer */}
          <View style={styles.sheetFooter}>
            <Button
              title="Confirm Return Dispatch"
              variant="primary"
              size="md"
              fullWidth
              loading={shipReturnMutation.isPending}
              onPress={handleSubmit}
              testID="submit-shipment-button"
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
    maxHeight: '80%',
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
    gap: 14,
  },
  sectionHeading: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.text.primary,
  },
  suggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  suggestionChipSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: '#FAF2EF',
  },
  suggestionText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
  },
  suggestionTextSelected: {
    color: colors.brand.primary,
    fontFamily: 'Outfit_600SemiBold',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.primary,
    backgroundColor: colors.surface,
  },
  sheetFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
