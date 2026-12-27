import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  description?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  customIcon?: React.ReactNode;
  actionText?: string;
  onActionPress?: () => void;
  compact?: boolean;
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
  style,
}) => {
  return (
    <View style={[styles.container, compact && styles.containerCompact, style]}>
      <View style={[styles.iconCircle, compact && styles.iconCircleCompact]}>
        {customIcon ? (
          customIcon
        ) : (
          <Ionicons
            name={iconName}
            size={compact ? 24 : 34}
            color={Colors.textSecondary}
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
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  containerCompact: {
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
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
