import { Easing, Platform } from 'react-native';

/**
 * FixMo V2 Motion Tokens — Expo Go (Android/iOS) & Web Safe
 *
 * Uses pure React Native Animated primitives with USE_NATIVE_DRIVER guarded
 * for react-native-web compatibility (eliminates console fallback warnings).
 */
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const MotionDuration = {
  instant: 0,
  fast: 140,
  normal: 220,
  slow: 320,
} as const;

export const MotionSpring = {
  /** Snappy tactile press feedback for buttons, FABs, and cards */
  press: {
    stiffness: 420,
    damping: 24,
    mass: 0.8,
  },
  /** Critically damped bottom sheet entrance with zero bouncy overshoot */
  sheet: {
    stiffness: 260,
    damping: 28,
    mass: 0.85,
  },
  /** Crisp floating toast / notification pill entrance */
  toast: {
    stiffness: 280,
    damping: 24,
    mass: 0.8,
  },
} as const;

export const MotionEasing = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  decelerate: Easing.out(Easing.cubic),
  accelerate: Easing.in(Easing.cubic),
} as const;
