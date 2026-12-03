import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/tokens';
import { OrderItemStatus } from '@/api/types';

interface FulfillmentTrackerProps {
  status: OrderItemStatus;
  courierName?: string | null;
  trackingNumber?: string | null;
}

const STEPS: { key: OrderItemStatus; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: OrderItemStatus.PLACED, label: 'Placed', icon: 'receipt-outline' },
  { key: OrderItemStatus.PACKED, label: 'Packed', icon: 'cube-outline' },
  { key: OrderItemStatus.SHIPPED, label: 'Shipped', icon: 'airplane-outline' },
  { key: OrderItemStatus.DELIVERED, label: 'Delivered', icon: 'checkmark-circle-outline' },
];

export const FulfillmentTracker: React.FC<FulfillmentTrackerProps> = ({
  status,
  courierName,
  trackingNumber,
}) => {
  if (status === OrderItemStatus.CANCELLED || (status as any) === 'CANCELLED') {
    return (
      <View style={styles.cancelledContainer} testID="fulfillment-cancelled-badge">
        <Ionicons name="close-circle" size={18} color={colors.status.error} />
        <Text style={styles.cancelledText}>Order Item Cancelled</Text>
      </View>
    );
  }

  const getStepIndex = (st: OrderItemStatus | string): number => {
    switch (st) {
      case OrderItemStatus.PLACED:
      case 'PLACED':
        return 0;
      case OrderItemStatus.PACKED:
      case 'PACKED':
        return 1;
      case OrderItemStatus.SHIPPED:
      case 'SHIPPED':
        return 2;
      case OrderItemStatus.DELIVERED:
      case 'DELIVERED':
        return 3;
      default:
        return 0;
    }
  };

  const currentIdx = getStepIndex(status);

  return (
    <View style={styles.container} testID="fulfillment-tracker">
      <View style={styles.stepsRow}>
        {STEPS.map((step, idx) => {
          const isDone = idx <= currentIdx;
          const isCurrent = idx === currentIdx;

          return (
            <React.Fragment key={step.key}>
              {/* Step Node */}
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
                >
                  {step.label}
                </Text>
              </View>

              {/* Connecting Bar */}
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

      {/* Courier & Tracking badge when shipped or delivered */}
      {(status === 'SHIPPED' || status === 'DELIVERED') && (courierName || trackingNumber) && (
        <View style={styles.courierBanner} testID="courier-tracking-banner">
          <Ionicons name="bus-outline" size={15} color={colors.trust.olive} />
          <Text style={styles.courierText}>
            {courierName ? `${courierName} · ` : ''}AWB: {trackingNumber || 'Tracking Generated'}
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
    width: 60,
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
    fontSize: 11,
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
    backgroundColor: '#F3EFE6',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 10,
    gap: 6,
  },
  courierText: {
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    color: colors.text.primary,
  },
  cancelledContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDF2F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  cancelledText: {
    fontSize: 13,
    fontFamily: 'Outfit_600SemiBold',
    color: colors.status.error,
  },
});
