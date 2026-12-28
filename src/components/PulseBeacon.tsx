import React, { useEffect, useState } from 'react';
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '@/constants/theme';
import { MotionEasing, MotionPulse, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export type PulseBeaconTone = 'success' | 'accent' | 'warning' | 'error';

export interface PulseBeaconProps {
  /** Semantic color tone (default: 'success') */
  tone?: PulseBeaconTone;
  /** Custom hex color override for core dot and halo */
  color?: string;
  /** Core dot diameter in px (default: 8) */
  size?: number;
  /** Whether the pulsing halo is active (default: true; stops loop when false or reducedMotion) */
  active?: boolean;
  /** Optional accessibility label for screen readers */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const TONE_COLORS: Record<PulseBeaconTone, string> = {
  success: Colors.success,
  accent: Colors.accent,
  warning: Colors.warning,
  error: Colors.error,
};

/**
 * FixMo V3 live status pulse beacon (online worker, active job, live barangay location).
 * Renders a crisp core dot with an expanding native-driver halo ring.
 */
export const PulseBeacon: React.FC<PulseBeaconProps> = ({
  tone = 'success',
  color,
  size = 8,
  active = true,
  accessibilityLabel,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const [scaleAnim] = useState(() => new Animated.Value(MotionPulse.minScale));
  const [opacityAnim] = useState(() => new Animated.Value(0));

  const resolvedColor = color ?? TONE_COLORS[tone];
  const containerSize = Math.ceil(size * MotionPulse.maxScale);

  useEffect(() => {
    if (!active || reducedMotion) {
      scaleAnim.setValue(MotionPulse.minScale);
      opacityAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: MotionPulse.maxScale,
            duration: MotionPulse.duration,
            easing: MotionEasing.decelerate,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.sequence([
            Animated.timing(opacityAnim, {
              toValue: MotionPulse.startOpacity,
              duration: 160,
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
            Animated.timing(opacityAnim, {
              toValue: MotionPulse.endOpacity,
              duration: MotionPulse.duration - 160,
              easing: MotionEasing.decelerate,
              useNativeDriver: USE_NATIVE_DRIVER,
            }),
          ]),
        ]),
        Animated.delay(MotionPulse.pause),
        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: MotionPulse.minScale,
            duration: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(opacityAnim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]),
      ])
    );

    loop.start();
    return () => {
      loop.stop();
    };
  }, [active, opacityAnim, reducedMotion, scaleAnim]);

  return (
    <View
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        { width: containerSize, height: containerSize },
        style,
      ]}
    >
      {active && !reducedMotion ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: resolvedColor,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.dot,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: resolvedColor,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
  },
  dot: {
    zIndex: 1,
  },
});
