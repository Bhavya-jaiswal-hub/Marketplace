import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';

export interface ReturnWindowInfo {
  isEligible: boolean;
  totalHoursRemaining: number;
  days: number;
  hours: number;
  minutes: number;
  urgency: 'normal' | 'urgent' | 'expired';
  label: string;
}

export function getReturnWindowInfo(deliveredAt?: string | null): ReturnWindowInfo {
  if (!deliveredAt) {
    return {
      isEligible: false,
      totalHoursRemaining: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      urgency: 'expired',
      label: 'Delivery date not confirmed',
    };
  }

  const deliveryMs = new Date(deliveredAt).getTime();
  const maxReturnMs = deliveryMs + 120 * 60 * 60 * 1000; // 120 hours = 5 calendar days
  const nowMs = Date.now();
  const diffMs = maxReturnMs - nowMs;

  if (diffMs <= 0) {
    return {
      isEligible: false,
      totalHoursRemaining: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      urgency: 'expired',
      label: '5-day return window closed',
    };
  }

  const totalMinutes = Math.floor(diffMs / (60 * 1000));
  const totalHours = Math.floor(diffMs / (60 * 60 * 1000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const minutes = totalMinutes % 60;

  const urgency = totalHours < 24 ? 'urgent' : 'normal';
  const label =
    days > 0
      ? `${days}d ${hours}h left to return`
      : `${hours}h ${minutes}m left to return`;

  return {
    isEligible: true,
    totalHoursRemaining: totalHours,
    days,
    hours,
    minutes,
    urgency,
    label,
  };
}

export function getDisputeWindowInfo(deliveredAt?: string | null): {
  isEligible: boolean;
  totalHoursRemaining: number;
} {
  if (!deliveredAt) return { isEligible: false, totalHoursRemaining: 0 };
  const deliveryMs = new Date(deliveredAt).getTime();
  const maxDisputeMs = deliveryMs + 168 * 60 * 60 * 1000; // 168 hours = 7 calendar days
  const diffMs = maxDisputeMs - Date.now();
  return {
    isEligible: diffMs > 0,
    totalHoursRemaining: Math.max(0, Math.floor(diffMs / (60 * 60 * 1000))),
  };
}

interface ReturnWindowCountdownProps {
  deliveredAt?: string | null;
  compact?: boolean;
}

export const ReturnWindowCountdown: React.FC<ReturnWindowCountdownProps> = ({
  deliveredAt,
  compact = false,
}) => {
  const info = getReturnWindowInfo(deliveredAt);

  if (!info.isEligible) {
    return (
      <View style={[styles.container, styles.expiredContainer]} testID="return-countdown-expired">
        <Ionicons name="time-outline" size={13} color={colors.text.secondary} />
        <Text style={styles.expiredText}>{info.label}</Text>
      </View>
    );
  }

  const isUrgent = info.urgency === 'urgent';

  return (
    <View
      style={[
        styles.container,
        isUrgent ? styles.urgentContainer : styles.activeContainer,
        compact && styles.compactContainer,
      ]}
      testID="return-countdown-active"
    >
      <Ionicons
        name={isUrgent ? 'alert-circle-outline' : 'shield-checkmark-outline'}
        size={14}
        color={isUrgent ? colors.sale.burgundy : colors.trust.olive}
      />
      <Text
        style={[
          styles.activeText,
          isUrgent ? styles.urgentText : styles.normalText,
        ]}
      >
        {isUrgent ? `⚠️ Urgent: ${info.label}` : info.label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.sm,
    gap: 5,
    alignSelf: 'flex-start',
  },
  compactContainer: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  activeContainer: {
    backgroundColor: '#EEF3EC', // Soft sage/olive tint
    borderWidth: 1,
    borderColor: '#D4E0D1',
  },
  urgentContainer: {
    backgroundColor: '#FBF0EE', // Soft terracotta/burgundy tint
    borderWidth: 1,
    borderColor: '#F2D0C9',
  },
  expiredContainer: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activeText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
  },
  normalText: {
    color: colors.trust.olive,
  },
  urgentText: {
    color: colors.sale.burgundy,
  },
  expiredText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 11,
    color: colors.text.secondary,
  },
});
