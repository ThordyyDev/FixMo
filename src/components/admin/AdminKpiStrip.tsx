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
import { AdminDashboardStats } from '@/types';

export interface AdminKpiStripProps {
  stats: AdminDashboardStats | null;
  pendingCount: number;
  totalWorkersCount: number;
  isDesktop: boolean;
  isTablet: boolean;
}

interface KpiCardItem {
  key: string;
  label: string;
  value: string;
  meta: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  iconBorder: string;
  valueColor: string;
}

export const AdminKpiStrip: React.FC<AdminKpiStripProps> = ({
  stats,
  pendingCount,
  totalWorkersCount,
  isDesktop,
  isTablet,
}) => {
  const pending = stats?.pendingWorkers ?? pendingCount;
  const verified = stats?.verifiedWorkers ?? 0;
  const totalWorkers = stats?.totalWorkers ?? totalWorkersCount;
  const seekers = stats?.totalSeekers ?? 0;
  const activeJobs = stats?.activeRequests ?? 0;
  const totalJobs = stats?.totalRequests ?? 0;
  const completedJobs = stats?.completedRequests ?? 0;

  const verifiedPct =
    totalWorkers > 0 ? Math.round((verified / totalWorkers) * 100) : 0;
  const completedPct =
    totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0;

  const cards: KpiCardItem[] = [
    {
      key: 'pending',
      label: 'Pending Review',
      value: String(pending),
      meta: pending > 0 ? 'Clearances awaiting check' : 'Queue is all clear',
      icon: 'time-outline',
      iconColor: Colors.warningDark,
      iconBg: Colors.warningLight,
      iconBorder: Colors.warningBorder,
      valueColor: pending > 0 ? Colors.warningDark : Colors.textPrimary,
    },
    {
      key: 'verified',
      label: 'Verified Workers',
      value: String(verified),
      meta: `${verifiedPct}% of ${totalWorkers} total workers`,
      icon: 'shield-checkmark-outline',
      iconColor: Colors.successDark,
      iconBg: Colors.successLight,
      iconBorder: Colors.successBorder,
      valueColor: Colors.successDark,
    },
    {
      key: 'seekers',
      label: 'Registered Seekers',
      value: String(seekers),
      meta: 'Barangay Tinago residents',
      icon: 'people-outline',
      iconColor: Colors.accent,
      iconBg: Colors.accentLight,
      iconBorder: Colors.accentBorder,
      valueColor: Colors.accent,
    },
    {
      key: 'jobs',
      label: 'Active / Total Jobs',
      value: `${activeJobs} / ${totalJobs}`,
      meta: `${completedPct}% completed (${completedJobs})`,
      icon: 'briefcase-outline',
      iconColor: Colors.sky,
      iconBg: Colors.skyLight,
      iconBorder: Colors.accentBorder,
      valueColor: Colors.textPrimary,
    },
  ];

  const cardWidthStyle = isDesktop
    ? styles.cardDesktop
    : isTablet
    ? styles.cardTablet
    : styles.cardNarrow;

  return (
    <View style={styles.grid}>
      {cards.map((card) => (
        <View key={card.key} style={[styles.card, cardWidthStyle]}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardLabel} numberOfLines={1}>
              {card.label}
            </Text>
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: card.iconBg,
                  borderColor: card.iconBorder,
                },
              ]}
            >
              <Ionicons name={card.icon} size={17} color={card.iconColor} />
            </View>
          </View>

          <Text
            style={[styles.cardValue, { color: card.valueColor }]}
            numberOfLines={1}
          >
            {card.value}
          </Text>
          <Text style={styles.cardMeta} numberOfLines={1}>
            {card.meta}
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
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
    gap: Spacing.xs,
    ...Shadows.subtle,
  },
  cardDesktop: {
    flex: 1,
    minWidth: 160,
  },
  cardTablet: {
    width: '48.5%',
    minWidth: 220,
  },
  cardNarrow: {
    width: '100%',
    minWidth: 180,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardLabel: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardValue: {
    fontSize: Typography.sizes.display,
    fontWeight: Typography.weights.bold,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  cardMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
});
