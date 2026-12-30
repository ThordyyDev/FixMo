import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
} from '@/constants/theme';
import { ADMIN_NAV_META, AdminNavSection } from './adminTypes';

export interface AdminTopBarProps {
  activeSection: AdminNavSection;
  pendingCount: number;
  loading: boolean;
  onJumpToPending: () => void;
  onRefresh: () => void;
  isDesktop: boolean;
}

export const AdminTopBar: React.FC<AdminTopBarProps> = ({
  activeSection,
  pendingCount,
  loading,
  onJumpToPending,
  onRefresh,
  isDesktop,
}) => {
  const meta = ADMIN_NAV_META[activeSection];

  return (
    <View style={[styles.bar, !isDesktop && styles.barNarrow]}>
      <View style={styles.titleBlock}>
        <Text style={styles.title} numberOfLines={1}>
          {meta.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {meta.subtitle}
        </Text>
      </View>

      <View style={styles.actionsRow}>
        {pendingCount > 0 && activeSection !== 'pending' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Review ${pendingCount} pending applications`}
            onPress={onJumpToPending}
            style={({ pressed }) => [
              styles.pendingChip,
              pressed && styles.pendingChipPressed,
            ]}
          >
            <View style={styles.pendingDot} />
            <Text style={styles.pendingChipText}>
              {pendingCount} Pending
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh dashboard data"
          disabled={loading}
          onPress={onRefresh}
          style={({ pressed }) => [
            styles.refreshBtn,
            pressed && styles.refreshBtnPressed,
            loading && styles.refreshBtnDisabled,
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={Colors.accent} />
          ) : (
            <Ionicons name="refresh-outline" size={16} color={Colors.textSecondary} />
          )}
          {isDesktop ? (
            <Text style={styles.refreshBtnText}>
              {loading ? 'Refreshing...' : 'Refresh'}
            </Text>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    minHeight: 64,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.bentoBorder,
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  barNarrow: {
    paddingHorizontal: Spacing.lg,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pendingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
  },
  pendingChipPressed: {
    opacity: 0.82,
  },
  pendingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.warning,
  },
  pendingChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
    fontVariant: ['tabular-nums'],
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
  },
  refreshBtnPressed: {
    backgroundColor: Colors.surfaceSecondary,
  },
  refreshBtnDisabled: {
    opacity: 0.75,
  },
  refreshBtnText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
});
