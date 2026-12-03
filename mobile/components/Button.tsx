import React from 'react';
import {
  Pressable,
  Text,
  ActivityIndicator,
  View,
  StyleSheet,
  ViewStyle,
  StyleProp,
  TextStyle,
} from 'react-native';
import { colors, radii, touchTarget } from '@/constants/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  className = '',
  style,
  textStyle,
  testID = 'custom-button',
}) => {
  const isInteractive = !disabled && !loading;
  const [isPressed, setIsPressed] = React.useState(false);

  const containerVariantStyle = getVariantContainerStyle(
    variant,
    isPressed,
    disabled
  );

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !isInteractive, busy: loading }}
      onPress={isInteractive ? onPress : undefined}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      style={[
        styles.base,
        fullWidth ? styles.fullWidth : null,
        sizeStyles[size],
        containerVariantStyle,
        style,
      ]}
      className={className}
    >
      {loading ? (
        <ActivityIndicator
          testID="button-loading"
          size="small"
          color={getSpinnerColor(variant)}
        />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon && <View style={styles.leftIconContainer}>{leftIcon}</View>}
          {title ? (
            <Text
              style={[
                styles.baseText,
                getTextStyleForSize(size),
                getVariantTextStyle(variant),
                textStyle,
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
          ) : (
            children
          )}
          {rightIcon && <View style={styles.rightIconContainer}>{rightIcon}</View>}
        </View>
      )}
    </Pressable>
  );
};

const getVariantContainerStyle = (
  variant: ButtonVariant,
  pressed: boolean,
  disabled: boolean
): ViewStyle => {
  if (disabled) {
    return {
      backgroundColor: variant === 'ghost' ? 'transparent' : colors.surfaceSubtle,
      borderColor: colors.border,
      opacity: 0.6,
    };
  }

  switch (variant) {
    case 'primary':
      return {
        backgroundColor: pressed ? colors.brand.deep : colors.brand.primary, // #B04A30 on pressed, #C4593E default
        borderColor: 'transparent',
      };
    case 'secondary':
      return {
        backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
      };
    case 'outline':
      return {
        backgroundColor: pressed ? colors.brand.light : 'transparent',
        borderColor: colors.brand.primary,
        borderWidth: 1.5,
      };
    case 'ghost':
      return {
        backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
        borderColor: 'transparent',
      };
    case 'danger':
      return {
        backgroundColor: pressed ? '#B42318' : colors.status.error,
        borderColor: 'transparent',
      };
  }
};

const getVariantTextStyle = (variant: ButtonVariant): TextStyle => {
  switch (variant) {
    case 'primary':
    case 'danger':
      return { color: colors.text.inverse }; // #FFFFFF
    case 'secondary':
      return { color: colors.text.primary }; // #231F1C
    case 'outline':
      return { color: colors.brand.primary }; // #C4593E
    case 'ghost':
      return { color: colors.text.secondary }; // #6A635B
  }
};

const getSpinnerColor = (variant: ButtonVariant): string => {
  switch (variant) {
    case 'primary':
    case 'danger':
      return colors.text.inverse;
    default:
      return colors.brand.primary;
  }
};

const getTextStyleForSize = (size: ButtonSize): TextStyle => {
  switch (size) {
    case 'sm':
      return { fontSize: 14, lineHeight: 20 };
    case 'md':
      return { fontSize: 16, lineHeight: 22 };
    case 'lg':
      return { fontSize: 18, lineHeight: 24 };
  }
};

const sizeStyles = StyleSheet.create({
  sm: {
    minHeight: touchTarget.minHeight, // Strict 48px tactile touch minimum
    minWidth: touchTarget.minWidth,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  md: {
    minHeight: touchTarget.minHeight, // Strict 48px tactile touch minimum
    minWidth: touchTarget.minWidth,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  lg: {
    minHeight: 54,
    minWidth: 54,
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
});

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.button, // 12px
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    backgroundColor: colors.brand.primary,
    overflow: 'hidden',
  },
  fullWidth: {
    width: '100%',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  baseText: {
    fontFamily: 'Outfit_600SemiBold',
    textAlign: 'center',
    letterSpacing: -0.1,
  },
  leftIconContainer: {
    marginRight: 8,
  },
  rightIconContainer: {
    marginLeft: 8,
  },
});
