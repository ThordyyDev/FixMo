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
import {
  Avatar,
  Button,
  EmptyState,
  StatusBadge,
  TextInput,
} from '@/components';
import { countUploadedWorkerDocuments } from '@/services/workerDocuments';
import { AdminWorkerItem, WorkerVerificationStatus } from '@/types';
import {
  formatAdminDate,
  getWorkerDisplayName,
  getWorkerStatusBadgeMeta,
  WorkerStatusFilter,
} from './adminTypes';

export interface AdminWorkerDirectoryProps {
  workers: AdminWorkerItem[];
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  statusFilter: WorkerStatusFilter;
  onChangeStatusFilter: (filter: WorkerStatusFilter) => void;
  processingWorkerId: string | null;
  containerWidth: number;
  onOpenDocumentInspector: (worker: AdminWorkerItem) => void;
  onOpenDecisionModal: (
    worker: AdminWorkerItem,
    decision: WorkerVerificationStatus
  ) => void;
}

const FILTER_OPTIONS: { key: WorkerStatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'verified', label: 'Verified' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'suspended', label: 'Suspended' },
];

export const AdminWorkerDirectory: React.FC<AdminWorkerDirectoryProps> = ({
  workers,
  searchQuery,
  onChangeSearchQuery,
  statusFilter,
  onChangeStatusFilter,
  processingWorkerId,
  containerWidth,
  onOpenDocumentInspector,
  onOpenDecisionModal,
}) => {
  const isTableLayout = containerWidth >= 960;

  return (
    <View style={styles.container}>
      {/* Toolbar */}
      <View
        style={[
          styles.toolbar,
          isTableLayout ? styles.toolbarDesktop : styles.toolbarNarrow,
        ]}
      >
        <View
          style={[
            styles.searchWrap,
            isTableLayout && styles.searchWrapDesktop,
          ]}
        >
          <TextInput
            placeholder="Search worker by name, @username, or area..."
            value={searchQuery}
            onChangeText={onChangeSearchQuery}
            leftIcon={
              <Ionicons name="search" size={16} color={Colors.textTertiary} />
            }
          />
        </View>

        <View style={styles.filterPillsRow}>
          {FILTER_OPTIONS.map((opt) => {
            const isActive = statusFilter === opt.key;
            return (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                onPress={() => onChangeStatusFilter(opt.key)}
                style={({ pressed }) => [
                  styles.filterPill,
                  isActive && styles.filterPillActive,
                  pressed && !isActive && styles.filterPillPressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    isActive && styles.filterPillTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Empty State */}
      {workers.length === 0 ? (
        <EmptyState
          iconName="people-outline"
          title="No Workers Found"
          description="No managed workers match the selected status filter or search query."
          style={styles.emptyState}
        />
      ) : isTableLayout ? (
        /* Desktop Table Card */
        <View style={styles.tableCard}>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.thText, styles.colWorker]}>Worker</Text>
            <Text style={[styles.thText, styles.colArea]}>Area & Exp</Text>
            <Text style={[styles.thText, styles.colDocs]}>Clearances</Text>
            <Text style={[styles.thText, styles.colStatus]}>Status</Text>
            <Text style={[styles.thText, styles.colApplied]}>Applied</Text>
            <Text style={[styles.thText, styles.colActions, styles.textRight]}>
              Actions
            </Text>
          </View>

          {workers.map((worker, index) => {
            const displayName = getWorkerDisplayName(worker);
            const username = worker.profile?.username
              ? `@${worker.profile.username}`
              : '';
            const docStats = countUploadedWorkerDocuments(worker);
            const statusMeta = getWorkerStatusBadgeMeta(
              worker.verification_status
            );
            const isProcessing = processingWorkerId === worker.id;

            return (
              <View
                key={worker.id}
                style={[styles.tableRowWrap, index > 0 && styles.rowBorderTop]}
              >
                <View style={styles.tableRow}>
                  {/* Worker */}
                  <View style={[styles.colWorker, styles.workerCell]}>
                    <Avatar
                      name={displayName}
                      source={
                        worker.profile?.avatar_url
                          ? { uri: worker.profile.avatar_url }
                          : undefined
                      }
                      size="sm"
                      isVerified={worker.verification_status === 'verified'}
                    />
                    <View style={styles.workerCellText}>
                      <Text style={styles.cellName} numberOfLines={1}>
                        {displayName}
                      </Text>
                      <Text style={styles.cellSub} numberOfLines={1}>
                        {username}
                        {worker.profile?.phone
                          ? ` · ${worker.profile.phone}`
                          : ''}
                      </Text>
                    </View>
                  </View>

                  {/* Area & Exp */}
                  <View style={styles.colArea}>
                    <Text style={styles.cellPrimary} numberOfLines={1}>
                      {worker.service_area || 'Barangay Tinago'}
                    </Text>
                    <Text style={styles.cellSub} numberOfLines={1}>
                      {worker.experience_years ?? 0}{' '}
                      {worker.experience_years === 1 ? 'year' : 'years'} exp
                    </Text>
                  </View>

                  {/* Clearances */}
                  <View style={styles.colDocs}>
                    <StatusBadge
                      label={`${docStats.uploaded}/4 Docs`}
                      status={docStats.allUploaded ? 'success' : 'warning'}
                      size="sm"
                    />
                  </View>

                  {/* Status */}
                  <View style={styles.colStatus}>
                    <StatusBadge
                      label={statusMeta.label}
                      status={statusMeta.status}
                      size="sm"
                      showDot
                    />
                  </View>

                  {/* Applied */}
                  <View style={styles.colApplied}>
                    <Text style={styles.cellDate} numberOfLines={1}>
                      {formatAdminDate(worker.created_at)}
                    </Text>
                  </View>

                  {/* Actions */}
                  <View style={[styles.colActions, styles.actionsCell]}>
                    <Button
                      title="Docs"
                      variant="secondary"
                      size="sm"
                      onPress={() => onOpenDocumentInspector(worker)}
                    />
                    {worker.verification_status === 'verified' ? (
                      <Button
                        title="Suspend"
                        variant="outline"
                        size="sm"
                        disabled={isProcessing}
                        onPress={() => onOpenDecisionModal(worker, 'suspended')}
                        style={styles.rejectBtn}
                      />
                    ) : (
                      <Button
                        title={isProcessing ? 'Saving...' : 'Re-Verify'}
                        variant="primary"
                        size="sm"
                        loading={isProcessing}
                        disabled={isProcessing}
                        onPress={() => onOpenDecisionModal(worker, 'verified')}
                      />
                    )}
                  </View>
                </View>

                {worker.rejection_reason ? (
                  <View style={styles.reasonSubRow}>
                    <Ionicons
                      name="information-circle-outline"
                      size={14}
                      color={Colors.errorDark}
                    />
                    <Text style={styles.reasonSubText} numberOfLines={2}>
                      Reason: {worker.rejection_reason}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : (
        /* Narrow Stacked Worker Cards */
        <View style={styles.cardsList}>
          {workers.map((worker) => {
            const displayName = getWorkerDisplayName(worker);
            const username = worker.profile?.username
              ? `@${worker.profile.username}`
              : '';
            const docStats = countUploadedWorkerDocuments(worker);
            const statusMeta = getWorkerStatusBadgeMeta(
              worker.verification_status
            );
            const isProcessing = processingWorkerId === worker.id;

            return (
              <View key={worker.id} style={styles.narrowCard}>
                <View style={styles.narrowHeader}>
                  <Avatar
                    name={displayName}
                    source={
                      worker.profile?.avatar_url
                        ? { uri: worker.profile.avatar_url }
                        : undefined
                    }
                    size="md"
                    isVerified={worker.verification_status === 'verified'}
                  />
                  <View style={styles.narrowHeaderInfo}>
                    <View style={styles.narrowTitleRow}>
                      <Text style={styles.cellName}>{displayName}</Text>
                      <StatusBadge
                        label={statusMeta.label}
                        status={statusMeta.status}
                        size="sm"
                        showDot
                      />
                      <StatusBadge
                        label={`${docStats.uploaded}/4 Docs`}
                        status={docStats.allUploaded ? 'success' : 'warning'}
                        size="sm"
                      />
                    </View>
                    <Text style={styles.cellSub}>
                      {username}
                      {worker.profile?.phone
                        ? ` · ${worker.profile.phone}`
                        : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.narrowMetaRow}>
                  <Text style={styles.cellSub}>
                    {worker.service_area || 'Barangay Tinago'} ·{' '}
                    {worker.experience_years ?? 0}{' '}
                    {worker.experience_years === 1 ? 'yr' : 'yrs'} exp · Applied{' '}
                    {formatAdminDate(worker.created_at)}
                  </Text>
                </View>

                {worker.rejection_reason ? (
                  <View style={styles.reasonBox}>
                    <Ionicons
                      name="information-circle-outline"
                      size={15}
                      color={Colors.errorDark}
                    />
                    <Text style={styles.reasonSubText}>
                      Reason: {worker.rejection_reason}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.narrowActionsRow}>
                  <Button
                    title={`Docs (${docStats.uploaded}/4)`}
                    variant="secondary"
                    size="sm"
                    onPress={() => onOpenDocumentInspector(worker)}
                  />
                  {worker.verification_status === 'verified' ? (
                    <Button
                      title="Suspend"
                      variant="outline"
                      size="sm"
                      disabled={isProcessing}
                      onPress={() => onOpenDecisionModal(worker, 'suspended')}
                      style={styles.rejectBtn}
                    />
                  ) : (
                    <Button
                      title={isProcessing ? 'Saving...' : 'Re-Verify'}
                      variant="primary"
                      size="sm"
                      loading={isProcessing}
                      disabled={isProcessing}
                      onPress={() => onOpenDecisionModal(worker, 'verified')}
                    />
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  toolbar: {
    gap: Spacing.md,
  },
  toolbarDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolbarNarrow: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  searchWrap: {
    flex: 1,
  },
  searchWrapDesktop: {
    maxWidth: 420,
  },
  filterPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  filterPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
  },
  filterPillActive: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accent,
  },
  filterPillPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  filterPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  filterPillTextActive: {
    color: Colors.accent,
  },
  emptyState: {
    marginTop: Spacing.md,
  },
  // Desktop Table
  tableCard: {
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    ...Shadows.subtle,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bentoSubtle,
    borderBottomWidth: 1,
    borderBottomColor: Colors.bentoBorder,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.md,
  },
  thText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  textRight: {
    textAlign: 'right',
  },
  tableRowWrap: {
    backgroundColor: Colors.bentoBase,
  },
  rowBorderTop: {
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  colWorker: {
    flex: 2.2,
    minWidth: 200,
  },
  colArea: {
    flex: 1.4,
    minWidth: 130,
  },
  colDocs: {
    flex: 0.9,
    minWidth: 96,
  },
  colStatus: {
    flex: 1.0,
    minWidth: 108,
  },
  colApplied: {
    flex: 0.9,
    minWidth: 96,
  },
  colActions: {
    flex: 1.4,
    minWidth: 168,
  },
  workerCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  workerCellText: {
    flex: 1,
    minWidth: 0,
  },
  cellName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  cellPrimary: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  cellSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  cellDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  actionsCell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.xs + 2,
  },
  reasonSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs + 2,
    backgroundColor: Colors.errorLight,
    borderTopWidth: 1,
    borderTopColor: Colors.errorBorder,
  },
  reasonSubText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
  rejectBtn: {
    borderColor: Colors.errorBorder,
  },
  // Narrow Stacked Cards
  cardsList: {
    gap: Spacing.md,
  },
  narrowCard: {
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
    ...Shadows.subtle,
  },
  narrowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  narrowHeaderInfo: {
    flex: 1,
    minWidth: 0,
  },
  narrowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  narrowMetaRow: {
    backgroundColor: Colors.bentoSubtle,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  reasonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
  },
  narrowActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
});
