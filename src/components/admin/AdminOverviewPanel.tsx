import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from '@/constants/theme';
import { Avatar, Button, StatusBadge } from '@/components';
import { countUploadedWorkerDocuments } from '@/services/workerDocuments';
import { AdminDashboardStats, AdminWorkerItem, ServiceCategory } from '@/types';
import {
  formatAdminDate,
  getCategoryVisualMeta,
  getWorkerDisplayName,
} from './adminTypes';
import { AdminKpiStrip } from './AdminKpiStrip';

export interface AdminOverviewPanelProps {
  stats: AdminDashboardStats | null;
  workers: AdminWorkerItem[];
  pendingWorkers: AdminWorkerItem[];
  categories: ServiceCategory[];
  isDesktop: boolean;
  isTablet: boolean;
  onReviewWorker: (worker: AdminWorkerItem) => void;
  onViewQueue: () => void;
  onManageTrades: () => void;
}

export const AdminOverviewPanel: React.FC<AdminOverviewPanelProps> = ({
  stats,
  workers,
  pendingWorkers,
  categories,
  isDesktop,
  isTablet,
  onReviewWorker,
  onViewQueue,
  onManageTrades,
}) => {
  const previewPending = pendingWorkers.slice(0, 5);
  const totalWorkers = stats?.totalWorkers ?? workers.length;
  const verifiedWorkers =
    stats?.verifiedWorkers ??
    workers.filter((w) => w.verification_status === 'verified').length;
  const suspendedOrRejected =
    stats?.suspendedOrRejectedWorkers ??
    workers.filter(
      (w) =>
        w.verification_status === 'rejected' ||
        w.verification_status === 'suspended'
    ).length;

  const verificationPct =
    totalWorkers > 0 ? Math.round((verifiedWorkers / totalWorkers) * 100) : 0;

  const activeCategories = categories.filter((c) => c.is_active);
  const hiddenCategoriesCount = categories.length - activeCategories.length;

  return (
    <View style={styles.container}>
      <AdminKpiStrip
        stats={stats}
        pendingCount={pendingWorkers.length}
        totalWorkersCount={workers.length}
        isDesktop={isDesktop}
        isTablet={isTablet}
      />

      <View style={[styles.bentoRow, isDesktop ? styles.bentoRowDesktop : styles.bentoRowStacked]}>
        {/* Left: Pending Applications Preview */}
        <View style={[styles.bentoCard, isDesktop && styles.leftColumn]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleGroup}>
              <Text style={styles.cardTitle}>Pending Applications</Text>
              <Text style={styles.cardSubtitle}>
                {pendingWorkers.length > 0
                  ? `${pendingWorkers.length} applicant${pendingWorkers.length === 1 ? '' : 's'} waiting for document verification`
                  : 'All worker clearance applications have been reviewed'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={onViewQueue}
              style={({ pressed }) => [styles.headerLinkBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.headerLinkText}>View Queue</Text>
            </Pressable>
          </View>

          {previewPending.length === 0 ? (
            <View style={styles.allClearBox}>
              <View style={styles.allClearIcon}>
                <Ionicons
                  name="checkmark-done-circle-outline"
                  size={28}
                  color={Colors.successDark}
                />
              </View>
              <Text style={styles.allClearTitle}>Verification Queue Clear</Text>
              <Text style={styles.allClearDesc}>
                No pending skilled worker applications in Barangay Tinago right now.
              </Text>
            </View>
          ) : (
            <View style={styles.pendingList}>
              {previewPending.map((worker, index) => {
                const displayName = getWorkerDisplayName(worker);
                const docStats = countUploadedWorkerDocuments(worker);

                return (
                  <View
                    key={worker.id}
                    style={[
                      styles.pendingRow,
                      index > 0 && styles.pendingRowDivider,
                    ]}
                  >
                    <Avatar
                      name={displayName}
                      source={
                        worker.profile?.avatar_url
                          ? { uri: worker.profile.avatar_url }
                          : undefined
                      }
                      size="md"
                    />
                    <View style={styles.pendingInfo}>
                      <View style={styles.pendingNameRow}>
                        <Text style={styles.pendingName} numberOfLines={1}>
                          {displayName}
                        </Text>
                        <StatusBadge
                          label={`${docStats.uploaded}/4 Docs`}
                          status={docStats.allUploaded ? 'success' : 'warning'}
                          size="sm"
                        />
                      </View>
                      <Text style={styles.pendingMeta} numberOfLines={1}>
                        {worker.service_area || 'Barangay Tinago'} · Applied{' '}
                        {formatAdminDate(worker.created_at)}
                      </Text>
                    </View>
                    <Button
                      title="Review"
                      variant="secondary"
                      size="sm"
                      onPress={() => onReviewWorker(worker)}
                    />
                  </View>
                );
              })}

              {pendingWorkers.length > previewPending.length ? (
                <View style={styles.moreFooter}>
                  <Text style={styles.moreFooterText}>
                    +{pendingWorkers.length - previewPending.length} more pending in the queue
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        {/* Right: Platform Health & Trade Coverage */}
        <View style={[styles.bentoCard, isDesktop && styles.rightColumn]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleGroup}>
              <Text style={styles.cardTitle}>Platform Health & Trade Coverage</Text>
              <Text style={styles.cardSubtitle}>
                Workforce verification ratio and active service trades
              </Text>
            </View>
          </View>

          {/* Verification Progress */}
          <View style={styles.healthSection}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Verified Workforce</Text>
              <Text style={styles.progressValue}>
                {verifiedWorkers} / {totalWorkers} ({verificationPct}%)
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.min(100, Math.max(0, verificationPct))}%` },
                ]}
              />
            </View>

            {suspendedOrRejected > 0 ? (
              <View style={styles.flaggedSummary}>
                <Ionicons
                  name="alert-circle-outline"
                  size={15}
                  color={Colors.errorDark}
                />
                <Text style={styles.flaggedSummaryText}>
                  {suspendedOrRejected} worker{suspendedOrRejected === 1 ? '' : 's'} currently rejected or suspended
                </Text>
              </View>
            ) : null}
          </View>

          {/* Active Categories Summary */}
          <View style={styles.tradesSection}>
            <View style={styles.tradesHeader}>
              <Text style={styles.tradesTitle}>
                Active Trades ({activeCategories.length}/{categories.length})
              </Text>
              {hiddenCategoriesCount > 0 ? (
                <Text style={styles.tradesHiddenMeta}>
                  {hiddenCategoriesCount} hidden
                </Text>
              ) : null}
            </View>

            {activeCategories.length === 0 ? (
              <Text style={styles.noTradesText}>
                No active service categories configured.
              </Text>
            ) : (
              <View style={styles.tradeChipsWrap}>
                {activeCategories.map((cat) => {
                  const visual = getCategoryVisualMeta(cat.name);
                  return (
                    <View
                      key={cat.id}
                      style={[
                        styles.tradeChip,
                        {
                          backgroundColor: visual.bg,
                          borderColor: visual.border,
                        },
                      ]}
                    >
                      <Ionicons name={visual.icon} size={13} color={visual.color} />
                      <Text
                        style={[styles.tradeChipText, { color: visual.color }]}
                        numberOfLines={1}
                      >
                        {cat.name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.healthFooter}>
            <Button
              title="Manage Trades"
              variant="outline"
              size="sm"
              fullWidth
              onPress={onManageTrades}
              leftIcon={<Ionicons name="grid-outline" size={15} color={Colors.textPrimary} />}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: Spacing.lg,
  },
  bentoRow: {
    gap: Spacing.lg,
  },
  bentoRowDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bentoRowStacked: {
    flexDirection: 'column',
  },
  leftColumn: {
    flex: 1.35,
  },
  rightColumn: {
    flex: 1,
  },
  bentoCard: {
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.subtle,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  cardTitleGroup: {
    flex: 1,
  },
  cardTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  cardSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerLinkBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  headerLinkText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  allClearBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.bentoSubtle,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    gap: Spacing.xs,
  },
  allClearIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  allClearTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  allClearDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  pendingList: {
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.bentoBase,
  },
  pendingRowDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  pendingInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  pendingNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  pendingName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  pendingMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  moreFooter: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.bentoSubtle,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    alignItems: 'center',
  },
  moreFooterText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  healthSection: {
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  progressLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  progressValue: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.success,
  },
  flaggedSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  flaggedSummaryText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
    fontWeight: Typography.weights.medium,
  },
  tradesSection: {
    gap: Spacing.sm,
  },
  tradesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tradesTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tradesHiddenMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  noTradesText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  tradeChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  tradeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  tradeChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  healthFooter: {
    paddingTop: Spacing.xs,
  },
});
