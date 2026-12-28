import { Easing, Platform } from 'react-native';

/**
 * FixMo V3 Motion Tokens — Expo Go (Android/iOS) & Web Safe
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
  /** Crisp zero-bounce floating pill tab indicator pop/settle (V3) */
  tabIndicator: {
    stiffness: 360,
    damping: 28,
    mass: 0.75,
  },
} as const;

export const MotionStagger = {
  /** Per-item entrance delay in ms */
  delayStep: 45,
  /** Cap total stagger delay so long lists stay responsive */
  maxDelay: 270,
  /** Subtle vertical entrance offset (px) */
  translateY: 12,
  /** Entrance animation duration (ms) */
  duration: 280,
} as const;

export const MotionPulse = {
  /** Full halo expansion cycle duration (ms) */
  duration: 1800,
  /** Pause between pulse cycles (ms) */
  pause: 300,
  /** Scale range for expanding beacon ring */
  minScale: 1,
  maxScale: 1.9,
  /** Opacity fade from peak to transparent */
  startOpacity: 0.55,
  endOpacity: 0,
} as const;

export const MotionProgress = {
  /** Smooth progress bar fill transition (ms) */
  fillDuration: 360,
  /** Initial mount fill delay (ms) */
  mountDelay: 60,
} as const;

export const MotionScalePress = {
  /** Default tactile press-in scale */
  pressedScale: 0.96,
  /** Subtle press-in scale for large bento cards */
  cardPressedScale: 0.98,
  /** Pronounced press-in scale for circular FABs / icon buttons */
  fabPressedScale: 0.92,
} as const;

export const MotionEasing = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  decelerate: Easing.out(Easing.cubic),
  accelerate: Easing.in(Easing.cubic),
} as const;
