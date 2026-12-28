import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  description?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  customIcon?: React.ReactNode;
  actionText?: string;
  onActionPress?: () => void;
  compact?: boolean;
  accentScheme?: 'seeker' | 'worker';
  style?: StyleProp<ViewStyle>;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  iconName = 'file-tray-outline',
  customIcon,
  actionText,
  onActionPress,
  compact = false,
  accentScheme = 'seeker',
  style,
}) => {
  const isWorker = accentScheme === 'worker';

  return (
    <View
      style={[
        styles.container,
        isWorker && styles.containerWorker,
        compact && styles.containerCompact,
        style,
      ]}
    >
      <View
        style={[
          styles.iconCircle,
          isWorker ? styles.iconCircleWorker : styles.iconCircleSeeker,
          compact && styles.iconCircleCompact,
        ]}
      >
        {customIcon ? (
          customIcon
        ) : (
          <Ionicons
            name={iconName}
            size={compact ? 24 : 30}
            color={isWorker ? WorkerTheme.accent : Colors.accent}
          />
        )}
      </View>

      <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>

      {description && (
        <Text style={[styles.description, compact && styles.descriptionCompact]}>
          {description}
        </Text>
      )}

      {actionText && onActionPress && (
        <View style={[styles.actionContainer, compact && styles.actionContainerCompact]}>
          <Button
            title={actionText}
            onPress={onActionPress}
            size={compact ? 'sm' : 'md'}
            variant="outline"
            accentScheme={accentScheme}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  containerWorker: {
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusCard,
  },
  containerCompact: {
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  iconCircleSeeker: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accentBorder,
  },
  iconCircleWorker: {
    backgroundColor: WorkerTheme.accentLight,
    borderColor: WorkerTheme.accentBorder,
  },
  iconCircleCompact: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  titleCompact: {
    fontSize: Typography.sizes.md,
  },
  description: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  descriptionCompact: {
    fontSize: Typography.sizes.xs,
    lineHeight: 18,
    maxWidth: 260,
  },
  actionContainer: {
    marginTop: Spacing.lg,
  },
  actionContainerCompact: {
    marginTop: Spacing.md,
  },
});
