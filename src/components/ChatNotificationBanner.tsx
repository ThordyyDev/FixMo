import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { MotionDuration, MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { IncomingChatNotification } from '@/hooks/useChatNotifications';

interface ChatNotificationBannerProps {
  notification: IncomingChatNotification | null;
  onPress: (requestId: string) => void;
  onDismiss: () => void;
  accentScheme?: 'seeker' | 'worker';
}

export const ChatNotificationBanner: React.FC<ChatNotificationBannerProps> = ({
  notification,
  onPress,
  onDismiss,
  accentScheme = 'seeker',
}) => {
  const isWorker = accentScheme === 'worker';
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [translateX] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(-110));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!notification) return;
    translateX.setValue(0);

    if (reducedMotion) {
      translateY.setValue(0);
      opacity.setValue(0);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 100,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
      return;
    }

    translateY.setValue(-110);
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
  }, [notification, reducedMotion, translateX, translateY, opacity]);

  const dismissAnimated = useCallback(
    (direction: 'up' | 'left' | 'right') => {
      if (reducedMotion) {
        onDismiss();
        return;
      }

      const targetX = direction === 'left' ? -360 : direction === 'right' ? 360 : 0;
      const targetY = direction === 'up' ? -140 : 0;

      Animated.parallel([
        Animated.timing(translateX, {
          toValue: targetX,
          duration: MotionDuration.fast,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(translateY, {
          toValue: targetY,
          duration: MotionDuration.fast,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: MotionDuration.fast,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start(() => {
        onDismiss();
      });
    },
    [reducedMotion, translateX, translateY, opacity, onDismiss]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gestureState) => {
          const absX = Math.abs(gestureState.dx);
          const absY = Math.abs(gestureState.dy);
          return absX > 8 || (gestureState.dy < -8 && absY > 8);
        },
        onPanResponderMove: (_evt, gestureState) => {
          if (Math.abs(gestureState.dx) >= Math.abs(gestureState.dy)) {
            translateX.setValue(gestureState.dx);
            translateY.setValue(0);
          } else {
            translateX.setValue(0);
            translateY.setValue(gestureState.dy < 0 ? gestureState.dy : gestureState.dy * 0.2);
          }
        },
        onPanResponderRelease: (_evt, gestureState) => {
          if (gestureState.dy < -28 || gestureState.vy < -0.5) {
            dismissAnimated('up');
            return;
          }
          if (gestureState.dx < -60 || gestureState.vx < -0.5) {
            dismissAnimated('left');
            return;
          }
          if (gestureState.dx > 60 || gestureState.vx > 0.5) {
            dismissAnimated('right');
            return;
          }
          Animated.parallel([
            Animated.spring(translateX, {
              toValue: 0,
              useNativeDriver: USE_NATIVE_DRIVER,
              ...MotionSpring.toast,
            }),
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: USE_NATIVE_DRIVER,
              ...MotionSpring.toast,
            }),
          ]).start();
        },
      }),
    [translateX, translateY, dismissAnimated]
  );

  if (!notification) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { top: Math.max(insets.top + 8, 14) }]}
    >
      <Animated.View
        {...panResponder.panHandlers}
        style={{
          opacity,
          transform: [{ translateX }, { translateY }],
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`New message from ${notification.senderName}`}
          onPress={() => {
            const reqId = notification.requestId;
            onDismiss();
            onPress(reqId);
          }}
          style={({ pressed }) => [
            styles.banner,
            isWorker && styles.bannerWorker,
            pressed && { opacity: 0.94 },
          ]}
        >
          <View style={[styles.iconCircle, isWorker && styles.iconCircleWorker]}>
            <Ionicons name="chatbubble-ellipses" size={18} color={Colors.textInverse} />
          </View>
          <View style={styles.textWrap}>
            <View style={styles.topRow}>
              <Text style={styles.senderName} numberOfLines={1}>
                {notification.senderName}
              </Text>
              <Text
                style={[styles.categoryTag, isWorker && styles.categoryTagWorker]}
                numberOfLines={1}
              >
                {notification.categoryName}
              </Text>
            </View>
            <Text style={styles.bodyPreview} numberOfLines={2}>
              {notification.body}
            </Text>
            <Text style={styles.swipeHint}>Tap to reply • Swipe to dismiss</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss notification"
            hitSlop={10}
            onPress={(e) => {
              e.stopPropagation();
              dismissAnimated('up');
            }}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={16} color={Colors.textTertiary} />
          </Pressable>
        </Pressable>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 9999,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    ...Shadows.floating,
  },
  bannerWorker: {
    borderColor: WorkerTheme.accentBorder,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleWorker: {
    backgroundColor: WorkerTheme.accent,
  },
  textWrap: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: 2,
  },
  senderName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  categoryTag: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
  },
  categoryTagWorker: {
    color: WorkerTheme.accent,
    backgroundColor: WorkerTheme.accentLight,
  },
  bodyPreview: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  swipeHint: {
    fontSize: 10,
    color: Colors.textTertiary,
    marginTop: 3,
  },
  closeBtn: {
    padding: 4,
  },
});
