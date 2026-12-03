import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { ReturnRequestStatus } from '@/api/types';

interface ReturnTrackerProps {
  status: ReturnRequestStatus | string;
  courierName?: string | null;
  trackingNumber?: string | null;
  refundAmount?: number | null;
}

interface ReturnStep {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const STEPS: ReturnStep[] = [
  { key: 'REQUESTED', label: 'Requested', icon: 'document-text-outline' },
  { key: 'APPROVED', label: 'Approved', icon: 'shield-checkmark-outline' },
  { key: 'IN_TRANSIT', label: 'In Transit', icon: 'cube-outline' },
  { key: 'VERIFIED', label: 'Verified', icon: 'checkmark-circle-outline' },
  { key: 'REFUNDED', label: 'Refunded', icon: 'wallet-outline' },
];

export const ReturnTracker: React.FC<ReturnTrackerProps> = ({
  status,
  courierName,
  trackingNumber,
  refundAmount,
}) => {
  const normStatus = (status || '').toUpperCase();

  if (normStatus === 'REJECTED' || normStatus === 'REJECTED_ON_INSPECTION') {
    return (
      <View style={styles.rejectedContainer} testID="return-rejected-badge">
        <Ionicons name="alert-circle" size={18} color={colors.sale.burgundy} />
        <View style={styles.alertTextWrap}>
          <Text style={styles.rejectedTitle}>Return Request Rejected</Text>
          <Text style={styles.rejectedSub}>
            {normStatus === 'REJECTED_ON_INSPECTION'
              ? 'Garment arrived damaged, worn, or with tags detached during QC inspection.'
              : 'Return request did not meet policy conditions.'}
          </Text>
        </View>
      </View>
    );
  }

  if (normStatus === 'CANCELLED') {
    return (
      <View style={styles.cancelledContainer} testID="return-cancelled-badge">
        <Ionicons name="close-circle-outline" size={18} color={colors.text.secondary} />
        <Text style={styles.cancelledText}>Return request was cancelled.</Text>
      </View>
    );
  }

  const getStepIndex = (st: string): number => {
    switch (st) {
      case 'PENDING':
      case 'REQUESTED':
        return 0;
      case 'APPROVED':
        return 1;
      case 'IN_TRANSIT':
      case 'PICKUP_SCHEDULED':
      case 'RECEIVED':
        return 2;
      case 'VERIFIED':
        return 3;
      case 'REFUNDED':
      case 'COMPLETED':
        return 4;
      default:
        return 0;
    }
  };

  const currentIdx = getStepIndex(normStatus);

  return (
    <View style={styles.container} testID="return-tracker">
      <View style={styles.stepsRow}>
        {STEPS.map((step, idx) => {
          const isDone = idx <= currentIdx;
          const isCurrent = idx === currentIdx;

          return (
            <React.Fragment key={step.key}>
              <View style={styles.stepNodeContainer}>
                <View
                  style={[
                    styles.stepCircle,
                    isDone && styles.stepCircleDone,
                    isCurrent && styles.stepCircleCurrent,
                  ]}
                >
                  <Ionicons
                    name={isDone ? (idx < currentIdx ? 'checkmark' : step.icon) : step.icon}
                    size={14}
                    color={isDone ? '#FFFFFF' : colors.text.secondary}
                  />
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    isDone && styles.stepLabelDone,
                    isCurrent && styles.stepLabelCurrent,
                  ]}
                  numberOfLines={1}
                >
                  {step.label}
                </Text>
              </View>

              {idx < STEPS.length - 1 && (
                <View
                  style={[
                    styles.connectingBar,
                    idx < currentIdx && styles.connectingBarDone,
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>

      {/* Courier dispatch information if shipped or later */}
      {currentIdx >= 2 && (courierName || trackingNumber) && (
        <View style={styles.courierBanner} testID="return-courier-banner">
          <Ionicons name="bus-outline" size={15} color={colors.trust.olive} />
          <Text style={styles.courierText}>
            Return Courier: {courierName ? `${courierName} · ` : ''}AWB: {trackingNumber || 'Pending'}
          </Text>
        </View>
      )}

      {/* Refund processed banner */}
      {currentIdx >= 4 && (
        <View style={styles.refundBanner} testID="return-refund-banner">
          <Ionicons name="checkmark-circle" size={16} color={colors.trust.olive} />
          <Text style={styles.refundText}>
            {refundAmount != null && refundAmount > 0
              ? `₹${Number(refundAmount).toLocaleString('en-IN')} Refund settled to your original payment method`
              : 'Refund settled to your original payment method'}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepNodeContainer: {
    alignItems: 'center',
    width: 58,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EAE5DC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  stepCircleDone: {
    backgroundColor: colors.trust.olive,
  },
  stepCircleCurrent: {
    backgroundColor: colors.brand.primary,
  },
  stepLabel: {
    fontSize: 10,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.secondary,
    textAlign: 'center',
  },
  stepLabelDone: {
    color: colors.text.primary,
  },
  stepLabelCurrent: {
    color: colors.brand.primary,
    fontFamily: 'Outfit_600SemiBold',
  },
  connectingBar: {
    flex: 1,
    height: 2,
    backgroundColor: '#EAE5DC',
    marginBottom: 16,
    marginHorizontal: -4,
  },
  connectingBarDone: {
    backgroundColor: colors.trust.olive,
  },
  courierBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF3EC',
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 10,
    gap: 6,
  },
  courierText: {
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    color: colors.trust.olive,
  },
  refundBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF3EC',
    borderWidth: 1,
    borderColor: '#D4E0D1',
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
    gap: 8,
  },
  refundText: {
    fontSize: 12,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.trust.olive,
    flex: 1,
  },
  rejectedContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FBF0EE',
    borderWidth: 1,
    borderColor: '#F2D0C9',
    borderRadius: radii.md,
    padding: 10,
    gap: 8,
  },
  alertTextWrap: {
    flex: 1,
  },
  rejectedTitle: {
    fontSize: 13,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.sale.burgundy,
  },
  rejectedSub: {
    fontSize: 11,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
    marginTop: 2,
  },
  cancelledContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 10,
    gap: 8,
  },
  cancelledText: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    color: colors.text.secondary,
  },
});
