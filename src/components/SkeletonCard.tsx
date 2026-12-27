import React, { useEffect, useState } from 'react';
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width = '100%',
  height,
  borderRadius = BorderRadius.md,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0.6));

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(0.65);
      return;
    }

    opacity.setValue(0.45);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reducedMotion]);

  return (
    <Animated.View
      style={[
        styles.box,
        { width, height, borderRadius, opacity },
        style,
      ]}
    />
  );
};

export interface SkeletonCardProps {
  lines?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ lines = 3, style }) => {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <SkeletonBox width={88} height={20} borderRadius={BorderRadius.full} />
        <SkeletonBox width={72} height={20} borderRadius={BorderRadius.full} />
      </View>
      <SkeletonBox width="82%" height={16} style={styles.lineSpacing} />
      {lines >= 2 ? <SkeletonBox width="60%" height={13} style={styles.lineSpacing} /> : null}
      {lines >= 3 ? (
        <View style={styles.footerRow}>
          <SkeletonBox width={36} height={36} borderRadius={18} />
          <View style={styles.footerText}>
            <SkeletonBox width="50%" height={13} />
            <SkeletonBox width="70%" height={11} style={{ marginTop: 6 }} />
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.surfaceMuted,
    borderCurve: 'continuous',
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lineSpacing: {
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  footerText: {
    flex: 1,
  },
});
