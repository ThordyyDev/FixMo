import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { Divider } from './Divider';

export type ListItemTone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  value?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  tone?: ListItemTone;
  accentScheme?: 'seeker' | 'worker';
  destructive?: boolean;
  showChevron?: boolean;
  isLast?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

const TONE_MAP: Record<ListItemTone, { bg: string; fg: string }> = {
  default: { bg: Colors.background, fg: Colors.textPrimary },
  accent: { bg: Colors.accentLight, fg: Colors.accent },
  success: { bg: Colors.successLight, fg: Colors.successDark },
  warning: { bg: Colors.warningLight, fg: Colors.warningDark },
  danger: { bg: Colors.errorLight, fg: Colors.error },
};

/**
 * Clean flat grouped list row for Profile settings, Job info rows, and inline menus.
 */
export const ListItem: React.FC<ListItemProps> = ({
  title,
  subtitle,
  value,
  leftIcon,
  leftElement,
  rightElement,
  tone = 'default',
  accentScheme = 'seeker',
  destructive = false,
  showChevron = false,
  isLast = false,
  disabled = false,
  onPress,
  style,
}) => {
  const effectiveTone: ListItemTone = destructive ? 'danger' : tone;
  const palette =
    accentScheme === 'worker' && (effectiveTone === 'default' || effectiveTone === 'accent')
      ? { bg: WorkerTheme.accentLight, fg: WorkerTheme.accent }
      : TONE_MAP[effectiveTone];
  const hasLeading = Boolean(leftElement || leftIcon);

  const rowContent = (
    <View style={[styles.row, disabled && styles.rowDisabled, style]}>
      {leftElement ? (
        <View style={styles.leftSlot}>{leftElement}</View>
      ) : leftIcon ? (
        <View style={[styles.iconCircle, { backgroundColor: palette.bg }]}>
          <Ionicons name={leftIcon} size={18} color={palette.fg} />
        </View>
      ) : null}

      <View style={styles.textBlock}>
        <Text
          style={[styles.title, destructive && styles.titleDestructive]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {value ? (
        <Text style={styles.value} numberOfLines={1}>
          {value}
        </Text>
      ) : null}

      {rightElement ? <View style={styles.rightSlot}>{rightElement}</View> : null}

      {showChevron ? (
        <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
      ) : null}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [
            styles.rowBase,
            pressed && !disabled && styles.rowPressed,
          ]}
        >
          {rowContent}
        </Pressable>
      ) : (
        <View style={styles.rowBase}>{rowContent}</View>
      )}
      {!isLast ? <Divider insetLeft={hasLeading ? 64 : Spacing.lg} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  rowBase: {
    backgroundColor: Colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 54,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  rowPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  rowDisabled: {
    opacity: 0.55,
  },
  leftSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
  },
  title: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  titleDestructive: {
    color: Colors.error,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: Typography.lineHeights.xs,
  },
  value: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
    maxWidth: 120,
  },
  rightSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
