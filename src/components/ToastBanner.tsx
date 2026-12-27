import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { MotionDuration, MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export type ToastTone = 'success' | 'info' | 'error';

export interface ToastBannerProps {
  message: string | null;
  tone?: ToastTone;
  durationMs?: number;
  onHide: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({
  message,
  tone = 'success',
  durationMs = 2600,
  onHide,
}) => {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [translateY] = useState(() => new Animated.Value(-80));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!message) return;

    if (reducedMotion) {
      translateY.setValue(0);
      opacity.setValue(0);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 100,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    } else {
      translateY.setValue(-80);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
          ...MotionSpring.toast,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: MotionDuration.fast,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
    }

    const timer = setTimeout(() => {
      if (reducedMotion) {
        onHide();
        return;
      }
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -80,
          duration: MotionDuration.fast,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: MotionDuration.fast,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start(() => {
        onHide();
      });
    }, durationMs);

    return () => clearTimeout(timer);
  }, [message, durationMs, reducedMotion, onHide, translateY, opacity]);

  if (!message) return null;

  const badgeBg =
    tone === 'success'
      ? Colors.success
      : tone === 'error'
        ? Colors.error
        : Colors.accent;

  const iconName: keyof typeof Ionicons.glyphMap =
    tone === 'success'
      ? 'checkmark'
      : tone === 'error'
        ? 'alert'
        : 'information';

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { top: Math.max(insets.top + 10, 16) }]}
    >
      <Animated.View style={{ opacity, transform: [{ translateY }] }}>
        <Pressable onPress={onHide} style={styles.pill}>
          <View style={[styles.badge, { backgroundColor: badgeBg }]}>
            <Ionicons name={iconName} size={13} color={Colors.textInverse} />
          </View>
          <Text style={styles.text} numberOfLines={2}>
            {message}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    zIndex: 9998,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.heroDark,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: 10,
    maxWidth: '100%',
    ...Shadows.floating,
  },
  badge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
    flexShrink: 1,
  },
});
