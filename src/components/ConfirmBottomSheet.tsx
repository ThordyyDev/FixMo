import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Shadows, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { MotionDuration, MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { hapticLight } from '@/utils/haptics';
import { Button, ButtonVariant } from './Button';

export interface ConfirmBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  iconTone?: 'accent' | 'success' | 'warning' | 'error';
  confirmLabel?: string;
  confirmVariant?: ButtonVariant;
  onConfirm?: () => void;
  confirmLoading?: boolean;
  cancelLabel?: string;
  accentScheme?: 'seeker' | 'worker';
  children?: React.ReactNode;
}

const TONE_COLORS: Record<
  NonNullable<ConfirmBottomSheetProps['iconTone']>,
  { bg: string; fg: string }
> = {
  accent: { bg: Colors.accentLight, fg: Colors.accent },
  success: { bg: Colors.successLight, fg: Colors.success },
  warning: { bg: Colors.warningLight, fg: Colors.warning },
  error: { bg: Colors.errorLight, fg: Colors.error },
};

export const ConfirmBottomSheet: React.FC<ConfirmBottomSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  iconName,
  iconTone = 'accent',
  confirmLabel,
  confirmVariant = 'primary',
  onConfirm,
  confirmLoading = false,
  cancelLabel = 'Close',
  accentScheme = 'seeker',
  children,
}) => {
  const reducedMotion = useReducedMotion();
  const [translateY] = useState(() => new Animated.Value(360));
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

    translateY.setValue(360);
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
    if (confirmLoading || closingLock.size > 0) return;
    closingLock.add(1);
    if (reducedMotion) {
      onClose();
      return;
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 380,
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
  }, [confirmLoading, closingLock, reducedMotion, translateY, backdropOpacity, onClose]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          !confirmLoading && gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_evt, gesture) => {
          if (gesture.dy > 0) {
            translateY.setValue(gesture.dy);
          }
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dy > 90 || gesture.vy > 0.65) {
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
    [confirmLoading, translateY, handleAnimatedClose]
  );

  const handleConfirm = useCallback(() => {
    if (!onConfirm || confirmLoading) return;
    if (confirmVariant === 'danger') {
      hapticLight();
    }
    onConfirm();
  }, [onConfirm, confirmLoading, confirmVariant]);

  const tone =
    accentScheme === 'worker' && iconTone === 'accent'
      ? { bg: WorkerTheme.accentLight, fg: WorkerTheme.accent }
      : TONE_COLORS[iconTone];
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleAnimatedClose}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss bottom sheet"
            style={StyleSheet.absoluteFill}
            onPress={handleAnimatedClose}
          />
        </Animated.View>

        <Animated.View
          style={[styles.sheet, { transform: [{ translateY }] }]}
        >
          {/* 48dp Swipeable Drag Handle Hit Zone */}
          <View {...panResponder.panHandlers} style={styles.handleZone}>
            <View style={styles.dragHandle} />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: Math.max(insets.bottom + Spacing.lg, Spacing.xxl) },
            ]}
          >
            {iconName ? (
              <View style={[styles.iconBadge, { backgroundColor: tone.bg }]}>
                <Ionicons name={iconName} size={24} color={tone.fg} />
              </View>
            ) : null}

            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

            {children ? <View style={styles.bodySlot}>{children}</View> : null}

            {confirmLabel && onConfirm ? (
              <View style={styles.actionsRow}>
                <Button
                  title={cancelLabel}
                  variant="outline"
                  accentScheme={accentScheme}
                  size="md"
                  disabled={confirmLoading}
                  onPress={handleAnimatedClose}
                  style={styles.actionBtn}
                />
                <Button
                  title={confirmLabel}
                  variant={confirmVariant}
                  accentScheme={accentScheme}
                  size="md"
                  loading={confirmLoading}
                  disabled={confirmLoading}
                  onPress={handleConfirm}
                  style={styles.actionBtn}
                />
              </View>
            ) : (
              <View style={styles.singleActionWrap}>
                <Button
                  title={cancelLabel}
                  variant="secondary"
                  accentScheme={accentScheme}
                  size="md"
                  fullWidth
                  onPress={handleAnimatedClose}
                />
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </View>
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
    maxHeight: '86%',
    ...Shadows.sheet,
  },
  handleZone: {
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  sheetContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: 0,
    paddingBottom: Spacing.xxl,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginTop: 6,
  },
  bodySlot: {
    marginTop: Spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  actionBtn: {
    flex: 1,
  },
  singleActionWrap: {
    marginTop: Spacing.lg,
  },
});
