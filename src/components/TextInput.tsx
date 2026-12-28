import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput as RNTextInput,
  TextInputProps as RNTextInputProps,
  View,
  Pressable,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography, Layout, WorkerTheme } from '@/constants/theme';

export type TextInputSurface = 'default' | 'subtle';

export interface TextInputProps extends RNTextInputProps {
  label?: string;
  helperText?: string;
  errorText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  isPassword?: boolean;
  /** 'default' = pure white surface (Auth/Admin); 'subtle' = #F4F7FB canvas fill for inputs inside white sheets/cards */
  surface?: TextInputSurface;
  accentScheme?: 'seeker' | 'worker';
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  wrapperStyle?: StyleProp<ViewStyle>;
  required?: boolean;
}

type RNTextInputRef = React.ComponentRef<typeof RNTextInput>;

export const TextInput = React.forwardRef<RNTextInputRef, TextInputProps>(({
  label,
  helperText,
  errorText,
  leftIcon,
  rightIcon,
  isPassword = false,
  surface = 'default',
  accentScheme = 'seeker',
  containerStyle,
  inputStyle,
  wrapperStyle,
  required = false,
  editable = true,
  value,
  onFocus,
  onBlur,
  ...rest
}, ref) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const innerRef = React.useRef<RNTextInputRef>(null);

  React.useImperativeHandle(ref, () => innerRef.current as RNTextInputRef);

  const hasError = !!errorText;
  const isSecure = isPassword && !showPassword;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <View style={styles.labelContainer}>
          <Text style={styles.label}>
            {label}
            {required && <Text style={styles.requiredAsterisk}> *</Text>}
          </Text>
        </View>
      )}

      <Pressable
        onPress={() => {
          if (editable) {
            innerRef.current?.focus();
          }
        }}
        style={[
          styles.inputWrapper,
          surface === 'subtle' && styles.inputWrapperSubtle,
          wrapperStyle,
          isFocused &&
            (accentScheme === 'worker'
              ? styles.inputWrapperFocusedWorker
              : styles.inputWrapperFocused),
          hasError && styles.inputWrapperError,
          !editable && styles.inputWrapperDisabled,
        ]}
      >
        {leftIcon && (
          <View style={styles.iconLeft} pointerEvents="none">
            {leftIcon}
          </View>
        )}

        <RNTextInput
          ref={innerRef}
          value={value}
          editable={editable}
          secureTextEntry={isSecure}
          placeholderTextColor={Colors.textTertiary}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            rest.multiline ? styles.inputMultiline : null,
            !editable && styles.inputDisabled,
            inputStyle,
          ]}
          {...rest}
        />

        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword(!showPassword)}
            style={styles.iconRight}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={Colors.textSecondary}
            />
          </Pressable>
        ) : rightIcon ? (
          <View style={styles.iconRight}>{rightIcon}</View>
        ) : null}
      </Pressable>

      {hasError ? (
        <View style={styles.feedbackRow}>
          <Ionicons name="alert-circle-outline" size={14} color={Colors.error} />
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
});

TextInput.displayName = 'TextInput';

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
    width: '100%',
  },
  labelContainer: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  requiredAsterisk: {
    color: Colors.error,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    minHeight: Layout.inputHeight,
    paddingHorizontal: Spacing.md,
  },
  inputWrapperSubtle: {
    backgroundColor: Colors.background,
  },
  inputWrapperFocused: {
    borderColor: Colors.accent,
    backgroundColor: Colors.surface,
  },
  inputWrapperFocusedWorker: {
    borderColor: WorkerTheme.accent,
    backgroundColor: Colors.surface,
  },
  inputWrapperError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  inputWrapperDisabled: {
    backgroundColor: Colors.disabled,
    borderColor: Colors.disabledBorder,
  },
  input: {
    flex: 1,
    height: '100%',
    minHeight: Layout.inputHeight - 4,
    fontSize: Typography.sizes.md,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  inputMultiline: {
    height: undefined,
    minHeight: 80,
    paddingVertical: Spacing.sm,
    textAlignVertical: 'top',
  },
  inputDisabled: {
    color: Colors.disabledText,
  },
  iconLeft: {
    marginRight: Spacing.sm,
  },
  iconRight: {
    marginLeft: Spacing.sm,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
    gap: 4,
  },
  errorText: {
    fontSize: Typography.sizes.xs,
    color: Colors.error,
    fontWeight: Typography.weights.medium,
  },
  helperText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
});
