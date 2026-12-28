import React, { useEffect, useState } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { MotionEasing, MotionStagger, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface StaggerRevealProps {
  children: React.ReactNode;
  /** Zero-based index used to compute stagger delay (clamped at MotionStagger.maxDelay) */
  index?: number;
  /** Override base delay step in ms (default: MotionStagger.delayStep = 45) */
  delayStep?: number;
  /** Additional initial delay before stagger starts in ms (default: 0) */
  initialDelay?: number;
  /** Vertical slide distance in px (default: MotionStagger.translateY = 12) */
  translateY?: number;
  /** Animation duration in ms (default: MotionStagger.duration = 280) */
  duration?: number;
  /** Optional style applied to the Animated.View wrapper */
  style?: StyleProp<ViewStyle>;
}

/**
 * FixMo V3 staggered entrance choreography primitive.
 * Pure RN Animated with USE_NATIVE_DRIVER; collapses to instant render when Reduced Motion is active.
 */
export const StaggerReveal: React.FC<StaggerRevealProps> = ({
  children,
  index = 0,
  delayStep = MotionStagger.delayStep,
  initialDelay = 0,
  translateY = MotionStagger.translateY,
  duration = MotionStagger.duration,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const [opacityAnim] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const [translateAnim] = useState(() => new Animated.Value(reducedMotion ? 0 : translateY));

  useEffect(() => {
    if (reducedMotion) {
      opacityAnim.setValue(1);
      translateAnim.setValue(0);
      return;
    }

    const delay = initialDelay + Math.min(Math.max(0, index) * delayStep, MotionStagger.maxDelay);

    const anim = Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration,
        delay,
        easing: MotionEasing.decelerate,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateAnim, {
        toValue: 0,
        duration,
        delay,
        easing: MotionEasing.decelerate,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);

    anim.start();
    return () => {
      anim.stop();
    };
  }, [delayStep, duration, index, initialDelay, opacityAnim, reducedMotion, translateAnim]);

  return (
    <Animated.View
      style={[
        style,
        !reducedMotion && {
          opacity: opacityAnim,
          transform: [{ translateY: translateAnim }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};
