import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { MotionDuration, MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { Button, ButtonVariant } from './Button';

export interface FormBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  primaryLabel?: string;
  primaryVariant?: ButtonVariant;
  onPrimaryPress?: () => void;
  primaryLoading?: boolean;
  primaryDisabled?: boolean;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
  accentScheme?: 'seeker' | 'worker';
  maxHeightRatio?: number;
  children: React.ReactNode;
}

/**
 * Keyboard-aware, swipe-to-dismiss bottom sheet for multi-field forms & pickers.
 * Replaces legacy centered form `Modal`s across Seeker and Worker modes.
 */
export const FormBottomSheet: React.FC<FormBottomSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  primaryLabel,
  primaryVariant = 'primary',
  onPrimaryPress,
  primaryLoading = false,
  primaryDisabled = false,
  secondaryLabel,
  onSecondaryPress,
  accentScheme = 'seeker',
  maxHeightRatio = 0.9,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [translateY] = useState(() => new Animated.Value(420));
  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const [closingLock] = useState(() => new Set<number>());

  useEffect(() => {
    if (!visible) {
      closingLock.clear();
      return;
    }
    closingLock.clear();

    if (reducedMotion) {
      translateY.setValue(0);
      backdropOpacity.setValue(0);
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 100,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
      return;
    }

    translateY.setValue(420);
    backdropOpacity.setValue(0);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: USE_NATIVE_DRIVER,
        ...MotionSpring.sheet,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: MotionDuration.normal,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [visible, reducedMotion, translateY, backdropOpacity, closingLock]);

  const handleAnimatedClose = useCallback(() => {
    if (primaryLoading || closingLock.size > 0) return;
    closingLock.add(1);
    if (reducedMotion) {
      onClose();
      return;
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 440,
        duration: MotionDuration.fast,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: MotionDuration.fast,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(() => {
      onClose();
    });
  }, [primaryLoading, closingLock, reducedMotion, translateY, backdropOpacity, onClose]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          !primaryLoading && gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_evt, gesture) => {
          if (gesture.dy > 0) {
            translateY.setValue(gesture.dy);
          }
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dy > 96 || gesture.vy > 0.65) {
            handleAnimatedClose();
            return;
          }
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
            ...MotionSpring.sheet,
          }).start();
        },
      }),
    [primaryLoading, translateY, handleAnimatedClose]
  );

  const hasPrimary = Boolean(primaryLabel && onPrimaryPress);
  const hasSecondary = Boolean(secondaryLabel && onSecondaryPress);
  const hasFooter = hasPrimary || hasSecondary;
  const clampedMaxHeight = `${Math.round(Math.min(0.94, Math.max(0.5, maxHeightRatio)) * 100)}%` as `${number}%`;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleAnimatedClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss form sheet"
            style={StyleSheet.absoluteFill}
            onPress={handleAnimatedClose}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            { maxHeight: clampedMaxHeight, transform: [{ translateY }] },
          ]}
        >
          {/* Swipeable Drag Handle Zone */}
          <View {...panResponder.panHandlers} style={styles.handleZone}>
            <View style={styles.dragHandle} />
          </View>

          {/* Header with 44x44 Close Button */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={2}>
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              disabled={primaryLoading}
              onPress={handleAnimatedClose}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.divider} />

          {/* Scrollable Form Body */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
            contentContainerStyle={[
              styles.bodyContent,
              !hasFooter && { paddingBottom: Math.max(insets.bottom + Spacing.lg, Spacing.xxl) },
            ]}
          >
            {children}
          </ScrollView>

          {/* Sticky Primary / Secondary CTA Footer */}
          {hasFooter ? (
            <View
              style={[
                styles.footer,
                { paddingBottom: Math.max(insets.bottom + Spacing.md, Spacing.lg) },
              ]}
            >
              {hasSecondary && secondaryLabel && onSecondaryPress ? (
                <Button
                  title={secondaryLabel}
                  variant="outline"
                  accentScheme={accentScheme}
                  size="md"
                  disabled={primaryLoading}
                  onPress={onSecondaryPress}
                  fullWidth={!hasPrimary}
                  style={hasPrimary ? styles.footerSecondaryBtn : undefined}
                />
              ) : null}
              {hasPrimary && primaryLabel && onPrimaryPress ? (
                <Button
                  title={primaryLabel}
                  variant={primaryVariant}
                  accentScheme={accentScheme}
                  size="md"
                  loading={primaryLoading}
                  disabled={primaryDisabled || primaryLoading}
                  onPress={onPrimaryPress}
                  fullWidth={!hasSecondary}
                  style={hasSecondary ? styles.footerPrimaryBtn : undefined}
                />
              ) : null}
            </View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: Colors.scrim,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderCurve: 'continuous',
    ...Shadows.sheet,
  },
  handleZone: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: Typography.lineHeights.xs,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: Colors.surfaceSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
  },
  bodyContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    backgroundColor: Colors.surface,
  },
  footerSecondaryBtn: {
    flex: 1,
  },
  footerPrimaryBtn: {
    flex: 1.5,
  },
});
