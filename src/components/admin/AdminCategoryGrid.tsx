import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from '@/constants/theme';
import { Button, EmptyState, StatusBadge } from '@/components';
import { ServiceCategory } from '@/types';
import { formatAdminDate, getCategoryVisualMeta } from './adminTypes';

export interface AdminCategoryGridProps {
  categories: ServiceCategory[];
  togglingCategoryId: string | null;
  containerWidth: number;
  onToggleCategory: (category: ServiceCategory) => void;
}

export const AdminCategoryGrid: React.FC<AdminCategoryGridProps> = ({
  categories,
  togglingCategoryId,
  containerWidth,
  onToggleCategory,
}) => {
  const isTwoCol = containerWidth >= 840;

  if (categories.length === 0) {
    return (
      <EmptyState
        iconName="grid-outline"
        title="No Service Categories"
        description="No repair trade categories are currently configured."
        style={styles.emptyState}
      />
    );
  }

  return (
    <View style={styles.grid}>
      {categories.map((cat) => {
        const visual = getCategoryVisualMeta(cat.name);
        const isToggling = togglingCategoryId === cat.id;

        return (
          <View
            key={cat.id}
            style={[
              styles.card,
              isTwoCol ? styles.cardTwoCol : styles.cardOneCol,
              !cat.is_active && styles.cardInactive,
            ]}
          >
            <View style={styles.cardTop}>
              <View
                style={[
                  styles.iconSquare,
                  {
                    backgroundColor: visual.bg,
                    borderColor: visual.border,
                  },
                ]}
              >
                <Ionicons name={visual.icon} size={20} color={visual.color} />
              </View>

              <View style={styles.cardTitleBlock}>
                <View style={styles.titleRow}>
                  <Text style={styles.categoryName} numberOfLines={1}>
                    {cat.name}
                  </Text>
                  <StatusBadge
                    label={cat.is_active ? 'Active' : 'Hidden'}
                    status={cat.is_active ? 'success' : 'neutral'}
                    size="sm"
                    showDot
                  />
                </View>

                <Text style={styles.categoryDesc} numberOfLines={2}>
                  {cat.description ||
                    'Available repair category for Barangay Tinago residents.'}
                </Text>
              </View>
            </View>

            <View style={styles.cardFooter}>
              <Text style={styles.updatedText}>
                Updated {formatAdminDate(cat.updated_at || cat.created_at)}
              </Text>

              <Button
                title={
                  isToggling
                    ? 'Saving...'
                    : cat.is_active
                    ? 'Disable'
                    : 'Enable'
                }
                variant={cat.is_active ? 'outline' : 'primary'}
                size="sm"
                loading={isToggling}
                disabled={Boolean(togglingCategoryId)}
                onPress={() => onToggleCategory(cat)}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  emptyState: {
    marginTop: Spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    justifyContent: 'space-between',
    gap: Spacing.md,
    ...Shadows.subtle,
  },
  cardTwoCol: {
    width: '48.8%',
  },
  cardOneCol: {
    width: '100%',
  },
  cardInactive: {
    backgroundColor: Colors.bentoSubtle,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  iconSquare: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  categoryName: {
    flex: 1,
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  categoryDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  updatedText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
});
