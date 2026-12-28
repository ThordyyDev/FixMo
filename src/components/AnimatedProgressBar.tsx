import React, { useEffect, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { BorderRadius, Colors } from '@/constants/theme';
import { MotionEasing, MotionProgress, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface AnimatedProgressBarProps {
  /** Normalized progress value from 0 to 1 (clamped internally) */
  progress: number;
  /** Track height in px (default: 8) */
  height?: number;
  /** Fill color (default: Colors.accent) */
  fillColor?: string;
  /** Track background color (default: Colors.surfaceMuted) */
  trackColor?: string;
  /** Animation duration in ms (default: MotionProgress.fillDuration = 360) */
  duration?: number;
  /** Optional accessibility label */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * FixMo V3 native-driver-safe animated horizontal progress bar.
 * Measures track width via onLayout and animates translateX on an inner 100%-wide fill
 * so USE_NATIVE_DRIVER works identically on Android, iOS, and Web with zero warnings.
 */
export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  progress,
  height = 8,
  fillColor = Colors.accent,
  trackColor = Colors.surfaceMuted,
  duration = MotionProgress.fillDuration,
  accessibilityLabel,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  const [trackWidth, setTrackWidth] = useState(0);
  const [progressAnim] = useState(() => new Animated.Value(reducedMotion ? clamped : 0));

  useEffect(() => {
    if (reducedMotion) {
      progressAnim.setValue(clamped);
      return;
    }

    const anim = Animated.timing(progressAnim, {
      toValue: clamped,
      duration,
      delay: MotionProgress.mountDelay,
      easing: MotionEasing.decelerate,
      useNativeDriver: USE_NATIVE_DRIVER,
    });

    anim.start();
    return () => {
      anim.stop();
    };
  }, [clamped, duration, progressAnim, reducedMotion]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - trackWidth) > 0.5) {
      setTrackWidth(nextWidth);
    }
  };

  const translateX =
    trackWidth > 0
      ? progressAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [-trackWidth, 0],
          extrapolate: 'clamp',
        })
      : 0;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      onLayout={handleLayout}
      style={[
        styles.track,
        {
          height,
          backgroundColor: trackColor,
        },
        style,
      ]}
    >
      {trackWidth > 0 ? (
        <Animated.View
          style={[
            styles.fill,
            {
              height,
              backgroundColor: fillColor,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    width: '100%',
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
  },
});
