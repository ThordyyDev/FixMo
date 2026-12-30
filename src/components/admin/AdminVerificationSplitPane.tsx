import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
} from 'react-native';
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
  LoadingIndicator,
  StatusBadge,
} from '@/components';
import {
  countUploadedWorkerDocuments,
  getSignedWorkerDocumentUrl,
  WORKER_DOCUMENT_DEFINITIONS,
} from '@/services/workerDocuments';
import {
  AdminWorkerItem,
  WorkerDocumentKey,
  WorkerVerificationStatus,
} from '@/types';
import {
  formatAdminDate,
  getWorkerDisplayName,
  ZoomedDocState,
} from './adminTypes';

export interface AdminVerificationSplitPaneProps {
  pendingWorkers: AdminWorkerItem[];
  selectedWorkerId: string | null;
  onSelectWorker: (workerId: string) => void;
  loadingData: boolean;
  processingWorkerId: string | null;
  isDesktop: boolean;
  containerWidth?: number;
  onRefresh: () => void;
  onOpenDocumentInspector: (worker: AdminWorkerItem) => void;
  onOpenDecisionModal: (
    worker: AdminWorkerItem,
    decision: WorkerVerificationStatus
  ) => void;
  onZoomDocument: (doc: ZoomedDocState) => void;
}

export const AdminVerificationSplitPane: React.FC<
  AdminVerificationSplitPaneProps
> = ({
  pendingWorkers,
  selectedWorkerId,
  onSelectWorker,
  loadingData,
  processingWorkerId,
  isDesktop,
  containerWidth,
  onRefresh,
  onOpenDocumentInspector,
  onOpenDecisionModal,
  onZoomDocument,
}) => {
  const selectedWorker =
    pendingWorkers.find((w) => w.id === selectedWorkerId) ??
    pendingWorkers[0] ??
    null;

  const selectedWorkerIdResolved = selectedWorker?.id ?? null;
  const policePath = selectedWorker?.police_clearance_path ?? null;
  const nbiPath = selectedWorker?.nbi_clearance_path ?? null;
  const residencyPath = selectedWorker?.residency_certificate_path ?? null;
  const validIdPath = selectedWorker?.valid_id_path ?? null;

  const [docFetchState, setDocFetchState] = useState<{
    workerId: string | null;
    urls: Partial<Record<WorkerDocumentKey, string>>;
  }>({ workerId: null, urls: {} });

  const isLoadedForSelected =
    selectedWorkerIdResolved !== null &&
    docFetchState.workerId === selectedWorkerIdResolved;
  const loadingDocs =
    isDesktop && selectedWorkerIdResolved !== null && !isLoadedForSelected;
  const docUrls = isLoadedForSelected ? docFetchState.urls : {};

  useEffect(() => {
    if (!isDesktop || !selectedWorkerIdResolved) {
      return;
    }

    let cancelled = false;
    const pathMap: Record<WorkerDocumentKey, string | null> = {
      police_clearance_path: policePath,
      nbi_clearance_path: nbiPath,
      residency_certificate_path: residencyPath,
      valid_id_path: validIdPath,
    };

    const fetchSignedUrls = async () => {
      try {
        const pairs = await Promise.all(
          WORKER_DOCUMENT_DEFINITIONS.map(async (def) => {
            const path = pathMap[def.key];
            if (!path) return [def.key, ''] as const;
            const { url } = await getSignedWorkerDocumentUrl(path, 3600);
            return [def.key, url || ''] as const;
          })
        );

        if (cancelled) return;

        const urlMap: Partial<Record<WorkerDocumentKey, string>> = {};
        for (const [k, u] of pairs) {
          if (u) urlMap[k] = u;
        }
        setDocFetchState({
          workerId: selectedWorkerIdResolved,
          urls: urlMap,
        });
      } catch {
        if (cancelled) return;
        setDocFetchState({
          workerId: selectedWorkerIdResolved,
          urls: {},
        });
      }
    };

    void fetchSignedUrls();

    return () => {
      cancelled = true;
    };
  }, [
    isDesktop,
    selectedWorkerIdResolved,
    policePath,
    nbiPath,
    residencyPath,
    validIdPath,
  ]);

  if (loadingData && pendingWorkers.length === 0) {
    return (
      <View style={styles.stateBox}>
        <LoadingIndicator
          size="large"
          message="Loading pending applications..."
        />
      </View>
    );
  }

  if (pendingWorkers.length === 0) {
    return (
      <EmptyState
        iconName="checkmark-done-circle-outline"
        title="Verification Queue Clear"
        description="All pending skilled worker applications in Barangay Tinago have been reviewed."
        actionText="Refresh Queue"
        onActionPress={onRefresh}
        style={styles.emptyState}
      />
    );
  }

  // Narrow / Tablet stacked cards layout
  if (!isDesktop) {
    return (
      <View style={styles.narrowList}>
        {pendingWorkers.map((worker) => {
          const displayName = getWorkerDisplayName(worker);
          const username = worker.profile?.username
            ? `@${worker.profile.username}`
            : '';
          const docStats = countUploadedWorkerDocuments(worker);
          const isProcessing = processingWorkerId === worker.id;

          return (
            <View key={worker.id} style={styles.narrowCard}>
              <View style={styles.narrowCardHeader}>
                <Avatar
                  name={displayName}
                  source={
                    worker.profile?.avatar_url
                      ? { uri: worker.profile.avatar_url }
                      : undefined
                  }
                  size="lg"
                />
                <View style={styles.narrowCardInfo}>
                  <View style={styles.narrowTitleRow}>
                    <Text style={styles.workerName}>{displayName}</Text>
                    <StatusBadge
                      label={`${docStats.uploaded}/4 Docs`}
                      status={docStats.allUploaded ? 'success' : 'warning'}
                      size="sm"
                    />
                  </View>
                  <Text style={styles.workerHandle}>
                    {username}
                    {worker.profile?.age ? ` · Age ${worker.profile.age}` : ''}
                    {worker.profile?.phone ? ` · ${worker.profile.phone}` : ''}
                  </Text>
                </View>
              </View>

              <View style={styles.metaStrip}>
                <View style={styles.metaItem}>
                  <Ionicons
                    name="briefcase-outline"
                    size={14}
                    color={Colors.textSecondary}
                  />
                  <Text style={styles.metaText}>
                    {worker.experience_years ?? 0}{' '}
                    {worker.experience_years === 1 ? 'year' : 'years'} exp
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons
                    name="location-outline"
                    size={14}
                    color={Colors.textSecondary}
                  />
                  <Text style={styles.metaText}>
                    {worker.service_area || 'Barangay Tinago'}
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons
                    name="calendar-outline"
                    size={14}
                    color={Colors.textSecondary}
                  />
                  <Text style={styles.metaText}>
                    Applied {formatAdminDate(worker.created_at)}
                  </Text>
                </View>
              </View>

              {worker.bio ? (
                <Text style={styles.bioText} numberOfLines={3}>
                  {worker.bio}
                </Text>
              ) : null}

              <View style={styles.narrowActions}>
                <Button
                  title={`Inspect Documents (${docStats.uploaded}/4)`}
                  variant="secondary"
                  size="sm"
                  onPress={() => onOpenDocumentInspector(worker)}
                  leftIcon={
                    <Ionicons
                      name="document-text-outline"
                      size={15}
                      color={Colors.accent}
                    />
                  }
                />
                <Button
                  title="Reject"
                  variant="outline"
                  size="sm"
                  disabled={isProcessing}
                  onPress={() => onOpenDecisionModal(worker, 'rejected')}
                  style={styles.rejectBtn}
                />
                <Button
                  title={isProcessing ? 'Processing...' : 'Approve'}
                  variant="primary"
                  size="sm"
                  loading={isProcessing}
                  disabled={isProcessing}
                  onPress={() => onOpenDecisionModal(worker, 'verified')}
                />
              </View>
            </View>
          );
        })}
      </View>
    );
  }

  // Desktop Master-Detail Split Pane
  const activeWorker = selectedWorker ?? pendingWorkers[0];
  const activeDisplayName = getWorkerDisplayName(activeWorker);
  const activeDocStats = countUploadedWorkerDocuments(activeWorker);
  const isProcessingActive = processingWorkerId === activeWorker.id;
  const isCompactDesktop = (containerWidth ?? 1200) < 960;

  return (
    <View style={styles.splitContainer}>
      {/* Left Rail: Pending Applicants Queue */}
      <View
        style={[
          styles.leftRail,
          isCompactDesktop && styles.leftRailCompact,
        ]}
      >
        <View style={styles.railHeader}>
          <Text style={styles.railTitle}>Applicants</Text>
          <StatusBadge
            label={`${pendingWorkers.length} Pending`}
            status="warning"
            size="sm"
          />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.railList}
        >
          {pendingWorkers.map((worker) => {
            const isSelected = worker.id === activeWorker.id;
            const displayName = getWorkerDisplayName(worker);
            const docStats = countUploadedWorkerDocuments(worker);

            return (
              <Pressable
                key={worker.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelectWorker(worker.id)}
                style={({ pressed }) => [
                  styles.railItem,
                  isSelected && styles.railItemSelected,
                  pressed && !isSelected && styles.railItemPressed,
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
                <View style={styles.railItemBody}>
                  <View style={styles.railItemTop}>
                    <Text
                      style={[
                        styles.railItemName,
                        isSelected && styles.railItemNameSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {displayName}
                    </Text>
                    <StatusBadge
                      label={`${docStats.uploaded}/4 Docs`}
                      status={docStats.allUploaded ? 'success' : 'warning'}
                      size="sm"
                    />
                  </View>
                  {worker.profile?.username ? (
                    <Text style={styles.railItemHandle} numberOfLines={1}>
                      @{worker.profile.username}
                    </Text>
                  ) : null}
                  <Text style={styles.railItemMeta} numberOfLines={1}>
                    {worker.service_area || 'Barangay Tinago'} ·{' '}
                    {formatAdminDate(worker.created_at)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Right Inspector Pane */}
      <View style={styles.inspectorPane}>
        {/* Applicant Identity Header */}
        <View style={styles.inspectorHeader}>
          <View style={styles.identityRow}>
            <Avatar
              name={activeDisplayName}
              source={
                activeWorker.profile?.avatar_url
                  ? { uri: activeWorker.profile.avatar_url }
                  : undefined
              }
              size="lg"
            />
            <View style={styles.identityText}>
              <View style={styles.identityTopLine}>
                <Text style={styles.inspectorName}>{activeDisplayName}</Text>
                <StatusBadge
                  label="Pending Review"
                  status="warning"
                  size="sm"
                  showDot
                />
                <StatusBadge
                  label={`${activeDocStats.uploaded}/4 Clearances`}
                  status={activeDocStats.allUploaded ? 'success' : 'warning'}
                  size="sm"
                />
              </View>
              <Text style={styles.inspectorHandle}>
                {activeWorker.profile?.username
                  ? `@${activeWorker.profile.username}`
                  : 'Worker Applicant'}
                {activeWorker.profile?.age
                  ? ` · Age ${activeWorker.profile.age}`
                  : ''}
                {activeWorker.profile?.phone
                  ? ` · ${activeWorker.profile.phone}`
                  : ''}
              </Text>
            </View>
          </View>

          <View style={styles.metaStrip}>
            <View style={styles.metaItem}>
              <Ionicons
                name="briefcase-outline"
                size={14}
                color={Colors.textSecondary}
              />
              <Text style={styles.metaText}>
                Experience: {activeWorker.experience_years ?? 0}{' '}
                {activeWorker.experience_years === 1 ? 'year' : 'years'}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons
                name="location-outline"
                size={14}
                color={Colors.textSecondary}
              />
              <Text style={styles.metaText}>
                Area: {activeWorker.service_area || 'Barangay Tinago'}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons
                name="calendar-outline"
                size={14}
                color={Colors.textSecondary}
              />
              <Text style={styles.metaText}>
                Applied: {formatAdminDate(activeWorker.created_at)}
              </Text>
            </View>
          </View>

          {activeWorker.bio ? (
            <View style={styles.bioBox}>
              <Text style={styles.bioLabel}>Applicant Bio & Specialties</Text>
              <Text style={styles.bioText}>{activeWorker.bio}</Text>
            </View>
          ) : null}
        </View>

        {/* 2x2 Clearance Document Grid */}
        <View style={styles.docsSection}>
          <View style={styles.docsSectionHeader}>
            <Text style={styles.docsSectionTitle}>
              Barangay Tinago Clearance Documents
            </Text>
            <Text style={styles.docsSectionHint}>
              Click any uploaded clearance to inspect full size
            </Text>
          </View>

          {loadingDocs ? (
            <View style={styles.docsLoadingBox}>
              <LoadingIndicator
                size="large"
                message="Loading private signed document URLs..."
              />
            </View>
          ) : (
            <View style={styles.docsGrid}>
              {WORKER_DOCUMENT_DEFINITIONS.map((def) => {
                const hasPath = Boolean(activeWorker[def.key]);
                const url = docUrls[def.key];

                return (
                  <View key={def.key} style={styles.docTile}>
                    <View style={styles.docTileHeader}>
                      <View style={styles.docTileTitles}>
                        <Text style={styles.docTileTitle} numberOfLines={1}>
                          {def.title}
                        </Text>
                        <Text style={styles.docTileSub} numberOfLines={1}>
                          {def.subtitle}
                        </Text>
                      </View>
                      <StatusBadge
                        label={hasPath ? 'Uploaded' : 'Missing'}
                        status={hasPath ? 'success' : 'error'}
                        size="sm"
                      />
                    </View>

                    {url ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Zoom ${def.title}`}
                        onPress={() =>
                          onZoomDocument({ title: def.title, url })
                        }
                        style={({ pressed }) => [
                          styles.docImageBox,
                          pressed && { opacity: 0.9 },
                        ]}
                      >
                        <Image
                          source={{ uri: url }}
                          style={styles.docImage}
                          resizeMode="cover"
                        />
                        <View style={styles.zoomPill}>
                          <Ionicons
                            name="expand-outline"
                            size={12}
                            color={Colors.textInverse}
                          />
                          <Text style={styles.zoomPillText}>Zoom</Text>
                        </View>
                      </Pressable>
                    ) : (
                      <View style={styles.missingDocBox}>
                        <Ionicons
                          name="document-outline"
                          size={26}
                          color={Colors.textTertiary}
                        />
                        <Text style={styles.missingDocText}>
                          {hasPath
                            ? 'Unable to load preview'
                            : 'Not uploaded yet'}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Bottom Sticky Decision Bar */}
        <View style={styles.decisionBar}>
          <View style={styles.readinessInfo}>
            <Ionicons
              name={
                activeDocStats.allUploaded
                  ? 'checkmark-circle'
                  : 'alert-circle-outline'
              }
              size={18}
              color={
                activeDocStats.allUploaded
                  ? Colors.successDark
                  : Colors.warningDark
              }
            />
            <Text style={styles.readinessText}>
              {activeDocStats.allUploaded
                ? 'All 4 required clearances uploaded — ready for decision.'
                : `${activeDocStats.uploaded} of 4 clearances uploaded (${4 - activeDocStats.uploaded} missing).`}
            </Text>
          </View>

          <View style={styles.decisionButtons}>
            <Button
              title="Reject"
              variant="outline"
              size="sm"
              disabled={isProcessingActive}
              onPress={() => onOpenDecisionModal(activeWorker, 'rejected')}
              style={styles.rejectBtn}
            />
            <Button
              title={isProcessingActive ? 'Processing...' : 'Approve Worker'}
              variant="primary"
              size="sm"
              loading={isProcessingActive}
              disabled={isProcessingActive}
              onPress={() => onOpenDecisionModal(activeWorker, 'verified')}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stateBox: {
    paddingVertical: Spacing.huge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    marginTop: Spacing.md,
  },
  // Desktop Split Pane
  splitContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.lg,
  },
  leftRail: {
    width: 340,
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    maxHeight: 760,
    ...Shadows.subtle,
  },
  leftRailCompact: {
    width: 264,
  },
  railHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.bentoBorder,
    backgroundColor: Colors.bentoSubtle,
  },
  railTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  railList: {
    paddingVertical: Spacing.xs,
  },
  railItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  railItemSelected: {
    backgroundColor: Colors.bentoTinted,
    borderLeftColor: Colors.accent,
  },
  railItemPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  railItemBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  railItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  railItemName: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  railItemNameSelected: {
    color: Colors.accentPressed,
  },
  railItemHandle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  railItemMeta: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
  },
  // Right Inspector
  inspectorPane: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    ...Shadows.subtle,
  },
  inspectorHeader: {
    padding: Spacing.lg,
    gap: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.bentoBorder,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  identityTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  inspectorName: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginRight: Spacing.xs,
  },
  inspectorHandle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 3,
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.medium,
  },
  bioBox: {
    gap: 4,
  },
  bioLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  bioText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 19,
  },
  docsSection: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  docsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  docsSectionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  docsSectionHint: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  docsLoadingBox: {
    paddingVertical: Spacing.huge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  docTile: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 196,
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  docTileHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  docTileTitles: {
    flex: 1,
    minWidth: 0,
  },
  docTileTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  docTileSub: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 1,
  },
  docImageBox: {
    position: 'relative',
    height: 168,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
  },
  docImage: {
    width: '100%',
    height: '100%',
  },
  zoomPill: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.scrim,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  zoomPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  missingDocBox: {
    height: 168,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.bentoBase,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  missingDocText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  decisionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.bentoSubtle,
    borderTopWidth: 1,
    borderTopColor: Colors.bentoBorder,
  },
  readinessInfo: {
    flex: 1,
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  readinessText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  decisionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rejectBtn: {
    borderColor: Colors.errorBorder,
  },
  // Narrow stacked cards
  narrowList: {
    gap: Spacing.md,
  },
  narrowCard: {
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.subtle,
  },
  narrowCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  narrowCardInfo: {
    flex: 1,
    minWidth: 0,
  },
  narrowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  workerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  workerHandle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  narrowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
});
