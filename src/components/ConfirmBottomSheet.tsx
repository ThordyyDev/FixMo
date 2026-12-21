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
import { Colors, Shadows, Spacing, Typography } from '@/constants/theme';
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
  children,
}) => {
  const [translateY] = useState(() => new Animated.Value(360));
  const [backdropOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    translateY.setValue(360);
    backdropOpacity.setValue(0);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 26,
        stiffness: 240,
        mass: 0.85,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, translateY, backdropOpacity]);

  const handleAnimatedClose = useCallback(() => {
    if (confirmLoading) return;
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 380,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  }, [confirmLoading, translateY, backdropOpacity, onClose]);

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
            useNativeDriver: true,
            damping: 26,
            stiffness: 240,
          }).start();
        },
      }),
    [confirmLoading, translateY, handleAnimatedClose]
  );

  const tone = TONE_COLORS[iconTone];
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
          {/* Swipeable Drag Handle Area */}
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
                  size="md"
                  disabled={confirmLoading}
                  onPress={handleAnimatedClose}
                  style={styles.actionBtn}
                />
                <Button
                  title={confirmLabel}
                  variant={confirmVariant}
                  size="md"
                  loading={confirmLoading}
                  disabled={confirmLoading}
                  onPress={onConfirm}
                  style={styles.actionBtn}
                />
              </View>
            ) : (
              <View style={styles.singleActionWrap}>
                <Button
                  title={cancelLabel}
                  variant="secondary"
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
    backgroundColor: 'rgba(11, 21, 40, 0.48)',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: 'continuous',
    maxHeight: '86%',
    ...Shadows.elevated,
  },
  handleZone: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  sheetContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xs,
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
    lineHeight: 20,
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
