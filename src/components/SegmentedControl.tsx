import React from 'react';
import {
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { BorderRadius, Colors, Shadows, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { hapticSelection } from '@/utils/haptics';

export interface SegmentedOption<T extends string = string> {
  key: T;
  label: string;
  count?: number;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (nextValue: T) => void;
  accentScheme?: 'seeker' | 'worker';
  style?: StyleProp<ViewStyle>;
}

/**
 * Clean tactile segmented tab switcher with haptic selection ticks and tabular counts.
 */
export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  accentScheme = 'seeker',
  style,
}: SegmentedControlProps<T>) {
  const isWorker = accentScheme === 'worker';
  return (
    <View style={[styles.track, style]} accessibilityRole="tablist">
      {options.map((opt) => {
        const isActive = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (!isActive) {
                hapticSelection();
                onChange(opt.key);
              }
            }}
            style={({ pressed }) => [
              styles.segment,
              isActive && styles.segmentActive,
              pressed && !isActive && styles.segmentPressed,
            ]}
          >
            <Text
              style={[styles.label, isActive && styles.labelActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {opt.label}
            </Text>
            {typeof opt.count === 'number' && opt.count > 0 ? (
              <View
                style={[
                  styles.countPill,
                  isActive && (isWorker ? styles.countPillActiveWorker : styles.countPillActive),
                ]}
              >
                <Text
                  style={[
                    styles.countText,
                    isActive && (isWorker ? styles.countTextActiveWorker : styles.countTextActive),
                  ]}
                >
                  {opt.count > 99 ? '99+' : opt.count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md + 1,
    borderCurve: 'continuous',
  },
  segmentActive: {
    backgroundColor: Colors.surface,
    ...Shadows.subtle,
  },
  segmentPressed: {
    opacity: 0.78,
  },
  label: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  labelActive: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.bold,
  },
  countPill: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillActive: {
    backgroundColor: Colors.accentLight,
  },
  countPillActiveWorker: {
    backgroundColor: WorkerTheme.accentLight,
  },
  countText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  countTextActive: {
    color: Colors.accent,
  },
  countTextActiveWorker: {
    color: WorkerTheme.accent,
  },
});
