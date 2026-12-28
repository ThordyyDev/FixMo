import React, { useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { Colors, Spacing, BorderRadius, Typography, Layout, WorkerTheme } from '@/constants/theme';
import { MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { hapticLight } from '@/utils/haptics';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonShape = 'rounded' | 'pill';
export type ButtonAccentScheme = 'seeker' | 'worker';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  accentScheme?: ButtonAccentScheme;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  shape = 'rounded',
  accentScheme = 'seeker',
  disabled = false,
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  textStyle,
  testID,
}) => {
  const isWorker = accentScheme === 'worker';
  const isInteractive = !disabled && !loading;
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  const handlePressIn = () => {
    if (!isInteractive || reducedMotion) return;
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.press,
    }).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.press,
    }).start();
  };

  const handlePress = () => {
    if (!isInteractive) return;
    if (variant === 'primary' || variant === 'danger') {
      hapticLight();
    }
    onPress();
  };

  return (
    <Animated.View
      style={[
        fullWidth && styles.fullWidth,
        !reducedMotion && { transform: [{ scale }] },
        style,
      ]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ disabled: !isInteractive, busy: loading }}
        onPress={isInteractive ? handlePress : undefined}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        hitSlop={size === 'sm' ? 6 : undefined}
        style={({ pressed }) => [
          styles.base,
          shape === 'pill' && styles.pill,
          sizeStyles[size],
          variantStyles[variant],
          isWorker && workerVariantStyles[variant],
          fullWidth && styles.fullWidth,
          pressed && isInteractive && (isWorker ? workerPressedStyles[variant] : pressedStyles[variant]),
          disabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={
              variant === 'primary' || variant === 'danger'
                ? Colors.textInverse
                : isWorker
                ? WorkerTheme.accent
                : Colors.accent
            }
          />
        ) : (
          <View style={styles.contentContainer}>
            {leftIcon && <View style={styles.leftIconContainer}>{leftIcon}</View>}
            <Text
              style={[
                styles.textBase,
                textSizeStyles[size],
                textVariantStyles[variant],
                isWorker && workerTextVariantStyles[variant],
                disabled && styles.textDisabled,
                textStyle,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {title}
            </Text>
            {rightIcon && <View style={styles.rightIconContainer}>{rightIcon}</View>}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
};

export const SecondaryButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => {
  return <Button {...props} variant="secondary" />;
};

const styles = StyleSheet.create({
  base: {
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    borderRadius: BorderRadius.full,
  },
  fullWidth: {
    width: '100%',
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftIconContainer: {
    marginRight: Spacing.sm,
  },
  rightIconContainer: {
    marginLeft: Spacing.sm,
  },
  disabled: {
    backgroundColor: Colors.disabled,
    borderColor: Colors.disabledBorder,
  },
  textBase: {
    fontWeight: Typography.weights.semibold,
    textAlign: 'center',
  },
  textDisabled: {
    color: Colors.disabledText,
  },
});

const sizeStyles = StyleSheet.create<Record<ButtonSize, ViewStyle>>({
  sm: {
    height: Layout.buttonHeightSm,
    paddingHorizontal: Spacing.md,
  },
  md: {
    height: Layout.buttonHeightMd,
    paddingHorizontal: Spacing.lg,
  },
  lg: {
    height: Layout.buttonHeightLg,
    paddingHorizontal: Spacing.xl,
  },
});

const variantStyles = StyleSheet.create<Record<ButtonVariant, ViewStyle>>({
  primary: {
    backgroundColor: Colors.accent,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  secondary: {
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  outline: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  danger: {
    backgroundColor: Colors.error,
    borderWidth: 1,
    borderColor: Colors.error,
  },
});

const pressedStyles = StyleSheet.create<Record<ButtonVariant, ViewStyle>>({
  primary: {
    backgroundColor: Colors.accentPressed,
    borderColor: Colors.accentPressed,
  },
  secondary: {
    backgroundColor: Colors.border,
  },
  outline: {
    backgroundColor: Colors.surfaceSecondary,
    borderColor: Colors.accent,
  },
  ghost: {
    backgroundColor: Colors.accentLight,
  },
  danger: {
    backgroundColor: Colors.errorDark,
    borderColor: Colors.errorDark,
  },
});

const textSizeStyles = StyleSheet.create<Record<ButtonSize, TextStyle>>({
  sm: {
    fontSize: Typography.sizes.sm,
  },
  md: {
    fontSize: Typography.sizes.md,
  },
  lg: {
    fontSize: Typography.sizes.lg,
  },
});

const textVariantStyles = StyleSheet.create<Record<ButtonVariant, TextStyle>>({
  primary: {
    color: Colors.textInverse,
  },
  secondary: {
    color: Colors.textPrimary,
  },
  outline: {
    color: Colors.textPrimary,
  },
  ghost: {
    color: Colors.accent,
  },
  danger: {
    color: Colors.textInverse,
  },
});

const workerVariantStyles = StyleSheet.create<Partial<Record<ButtonVariant, ViewStyle>>>({
  primary: {
    backgroundColor: WorkerTheme.accent,
    borderColor: WorkerTheme.accent,
  },
  secondary: {
    backgroundColor: WorkerTheme.accentLight,
    borderColor: WorkerTheme.accentBorder,
  },
  outline: {
    backgroundColor: Colors.surface,
    borderColor: WorkerTheme.accentBorder,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
});

const workerPressedStyles = StyleSheet.create<Record<ButtonVariant, ViewStyle>>({
  primary: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  secondary: {
    backgroundColor: '#D1FAE5',
    borderColor: WorkerTheme.accent,
  },
  outline: {
    backgroundColor: WorkerTheme.accentLight,
    borderColor: WorkerTheme.accent,
  },
  ghost: {
    backgroundColor: WorkerTheme.accentLight,
  },
  danger: {
    backgroundColor: Colors.errorDark,
    borderColor: Colors.errorDark,
  },
});

const workerTextVariantStyles = StyleSheet.create<Partial<Record<ButtonVariant, TextStyle>>>({
  secondary: {
    color: WorkerTheme.accent,
  },
  ghost: {
    color: WorkerTheme.accent,
  },
});
