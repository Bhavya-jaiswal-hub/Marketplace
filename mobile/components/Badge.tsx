import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  StyleProp,
  TextStyle,
} from 'react-native';
import { colors, radii } from '@/constants/tokens';

export type BadgeVariant = 'verified' | 'sale' | 'error' | 'warning' | 'neutral' | 'brand';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps {
  label?: string;
  children?: React.ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: React.ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  children,
  variant = 'neutral',
  size = 'md',
  icon,
  className = '',
  style,
  textStyle,
  testID = 'badge',
}) => {
  const variantConfig = getVariantStyle(variant);

  return (
    <View
      testID={testID}
      style={[
        styles.base,
        size === 'sm' ? styles.sizeSm : styles.sizeMd,
        {
          backgroundColor: variantConfig.backgroundColor,
          borderColor: variantConfig.borderColor,
        },
        style,
      ]}
      className={className}
    >
      {icon ? (
        <View style={styles.iconContainer}>{icon}</View>
      ) : variant === 'verified' ? (
        <Text style={[styles.defaultCheckmark, { color: variantConfig.textColor }]}>
          ✓{' '}
        </Text>
      ) : null}
      {label ? (
        <Text
          testID={`${testID}-text`}
          style={[
            styles.baseText,
            size === 'sm' ? styles.textSm : styles.textMd,
            { color: variantConfig.textColor },
            textStyle,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      ) : (
        children
      )}
    </View>
  );
};

const getVariantStyle = (
  variant: BadgeVariant
): { backgroundColor: string; borderColor: string; textColor: string } => {
  switch (variant) {
    case 'verified':
      // Olive leaf trust badge per Design Tokens
      return {
        backgroundColor: colors.trust.oliveLight, // #F0F3EE
        borderColor: '#D4DEC9',
        textColor: colors.trust.oliveDeep,       // #4A5741 (exceeds WCAG AA 5.3:1)
      };
    case 'sale':
      // Deep burgundy urgency/sale badge per Design Tokens
      return {
        backgroundColor: colors.sale.burgundyLight, // #F9ECEE
        borderColor: '#F0D4D8',
        textColor: colors.sale.burgundy,            // #73222B (9.9:1 AAA contrast)
      };
    case 'error':
      return {
        backgroundColor: colors.status.errorLight, // #FEF3F2
        borderColor: '#FECDCA',
        textColor: colors.status.error,            // #D92D20
      };
    case 'warning':
      return {
        backgroundColor: colors.status.warningLight, // #FFFAEB
        borderColor: '#FEDF89',
        textColor: colors.status.warning,            // #B54708
      };
    case 'brand':
      return {
        backgroundColor: colors.brand.light, // #FAECE8
        borderColor: '#F4D2C9',
        textColor: colors.brand.deep,        // #B04A30 (5.4:1 AA)
      };
    case 'neutral':
    default:
      return {
        backgroundColor: colors.surfaceSubtle, // #F5F0E6
        borderColor: colors.borderSubtle,
        textColor: colors.text.secondary,      // #6A635B
      };
  }
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.full, // 9999 pill shape
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  sizeSm: {
    paddingVertical: 2,
    paddingHorizontal: 8,
  },
  sizeMd: {
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  baseText: {
    fontFamily: 'Outfit_600SemiBold',
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  textSm: {
    fontSize: 11,
    lineHeight: 14,
  },
  textMd: {
    fontSize: 12,
    lineHeight: 16,
  },
  iconContainer: {
    marginRight: 4,
  },
  defaultCheckmark: {
    fontSize: 11,
    fontWeight: '700',
    marginRight: 2,
  },
});
