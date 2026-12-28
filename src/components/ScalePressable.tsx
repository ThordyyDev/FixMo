import React, { useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { MotionScalePress, MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { hapticLight, hapticSelection } from '@/utils/haptics';

export interface ScalePressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  /** Target scale on press-in (default: MotionScalePress.pressedScale = 0.96) */
  pressedScale?: number;
  /** Optional haptic feedback on press (default: 'none') */
  haptic?: 'none' | 'selection' | 'light';
  /** Style applied to the outer Animated.View wrapper */
  style?: StyleProp<ViewStyle>;
  /** Optional style applied to the inner Pressable */
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * FixMo V3 tactile spring-weighted pressable primitive for bento tiles, pills, and CTAs.
 * Pure RN Animated.spring with USE_NATIVE_DRIVER; respects disabled state and Reduced Motion.
 */
export const ScalePressable: React.FC<ScalePressableProps> = ({
  children,
  pressedScale = MotionScalePress.pressedScale,
  haptic = 'none',
  style,
  contentStyle,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}) => {
  const reducedMotion = useReducedMotion();
  const [scaleAnim] = useState(() => new Animated.Value(1));

  const animateTo = (toValue: number) => {
    if (reducedMotion) return;
    Animated.spring(scaleAnim, {
      toValue,
      useNativeDriver: USE_NATIVE_DRIVER,
      ...MotionSpring.press,
    }).start();
  };

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!disabled) {
      animateTo(pressedScale);
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    animateTo(1);
    onPressOut?.(event);
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (!disabled) {
      if (haptic === 'light') {
        hapticLight();
      } else if (haptic === 'selection') {
        hapticSelection();
      }
    }
    onPress?.(event);
  };

  return (
    <Animated.View
      style={[
        style,
        !reducedMotion && { transform: [{ scale: scaleAnim }] },
      ]}
    >
      <Pressable
        disabled={disabled}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={contentStyle}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};
