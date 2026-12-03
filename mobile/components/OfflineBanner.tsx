import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { colors, radii, shadows } from '@/constants/tokens';
import { useNetworkStatus } from '@/context/NetworkContext';

export interface OfflineBannerProps {
  style?: StyleProp<ViewStyle>;
  testID?: string;
  forceShow?: boolean;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  style,
  testID = 'offline-banner',
  forceShow = false,
}) => {
  const { isOffline } = useNetworkStatus();

  if (!isOffline && !forceShow) {
    return null;
  }

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.badge}>
        <Text style={styles.badgeDot}>✦</Text>
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title} testID="offline-banner-text">
          You are browsing offline — showing saved artisan collections
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    ...shadows.subtle,
    zIndex: 999,
  },
  badge: {
    width: 22,
    height: 22,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  badgeDot: {
    color: colors.text.secondary,
    fontSize: 11,
    lineHeight: 14,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.text.secondary,
    letterSpacing: 0.1,
  },
});
