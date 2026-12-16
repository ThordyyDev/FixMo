import React, { useState, useCallback, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  RefreshControl,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  StatusBadge,
  BadgeStatus,
  Button,
  Avatar,
  LoadingIndicator,
  ErrorMessage,
  EmptyState,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import {
  getWorkerServiceRequests,
  getPrimaryNextWorkerTransition,
  updateWorkerServiceRequestStatus,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { ServiceRequest, ServiceRequestStatus } from '@/types';

type TabType = 'leads' | 'assigned' | 'completed';

/**
 * Maps database service request status to StatusBadge visual variant.
 */
const getBadgeVariant = (status: ServiceRequestStatus): BadgeStatus => {
  switch (status) {
    case 'completed':
      return 'success';
    case 'pending':
      return 'warning';
    case 'accepted':
    case 'on_the_way':
    case 'arrived':
    case 'in_service':
      return 'accent';
    case 'rejected':
      return 'error';
    case 'cancelled':
      return 'neutral';
    default:
      return 'neutral';
  }
};

/**
 * Formats ISO date string into human-readable label.
 */
const formatRequestDate = (isoString?: string | null): string => {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

export default function WorkerRequestsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<TabType>('leads');
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    job: ServiceRequest;
    nextStatus: ServiceRequestStatus;
    title: string;
    body: string;
    confirmLabel: string;
    variant: 'primary' | 'danger';
  } | null>(null);

  const isMountedRef = useRef<boolean>(true);

  const fetchRequests = useCallback(
    async (isPullToRefresh = false) => {
      if (!isPullToRefresh) {
        setLoading(true);
      }
      setError(null);

      try {
        const { data, error: fetchErr } = await getWorkerServiceRequests(user?.id);

        if (!isMountedRef.current) return;

        if (fetchErr) {
          setError(fetchErr.message);
          setRequests([]);
          return;
        }

        setRequests(data);
      } catch (err: unknown) {
        if (!isMountedRef.current) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load assigned requests.';
        setError(message);
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [user?.id]
  );

  // Reload data whenever screen comes into focus
  useFocusEffect(
    useCallback(() => {
      isMountedRef.current = true;
      fetchRequests();
      return () => {
        isMountedRef.current = false;
      };
    }, [fetchRequests])
  );

  const handleSelectTab = (tab: TabType) => {
    setActiveTab(tab);
    setActionError(null);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchRequests(true);
  }, [fetchRequests]);

  // Tab categorization
  const leads = requests.filter((req) => req.status === 'pending');
  const assigned = requests.filter(
    (req) =>
      req.status === 'accepted' ||
      req.status === 'on_the_way' ||
      req.status === 'arrived' ||
      req.status === 'in_service'
  );
  const history = requests.filter(
    (req) =>
      req.status === 'completed' ||
      req.status === 'cancelled' ||
      req.status === 'rejected'
  );

  const displayedRequests =
    activeTab === 'leads' ? leads : activeTab === 'assigned' ? assigned : history;

  const applyStatusUpdate = useCallback(
    async (job: ServiceRequest, nextStatus: ServiceRequestStatus) => {
      setUpdatingId(job.id);
      setActionError(null);
      try {
        const { data: updated, error: updateErr } = await updateWorkerServiceRequestStatus(
          job.id,
          nextStatus,
          job.status
        );

        if (!isMountedRef.current) return;

        if (updateErr || !updated) {
          const msg =
            updateErr?.message || 'Unable to update job status. Please try again.';
          setActionError(msg);
          return;
        }

        setRequests((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      } finally {
        if (isMountedRef.current) {
          setUpdatingId(null);
        }
      }
    },
    []
  );

  const handleDeclineJob = useCallback((job: ServiceRequest) => {
    setConfirmModal({
      job,
      nextStatus: 'rejected',
      title: 'Decline Job Request?',
      body: 'Are you sure you want to decline this service request? This cannot be undone.',
      confirmLabel: 'Decline',
      variant: 'danger',
    });
  }, []);

  const handleAcceptJob = useCallback(
    (job: ServiceRequest) => {
      void applyStatusUpdate(job, 'accepted');
    },
    [applyStatusUpdate]
  );

  const handlePrimaryNextStep = useCallback(
    (job: ServiceRequest) => {
      const next = getPrimaryNextWorkerTransition(job.status);
      if (!next) return;
      if (next.confirmRequired) {
        setConfirmModal({
          job,
          nextStatus: next.nextStatus,
          title: 'Complete This Job?',
          body: 'Confirm that the repair service has been finished for this resident.',
          confirmLabel: 'Complete Job',
          variant: 'primary',
        });
      } else {
        void applyStatusUpdate(job, next.nextStatus);
      }
    },
    [applyStatusUpdate]
  );

  const handleViewDetails = useCallback(
    (req: ServiceRequest) => {
      router.push({
        pathname: '/(worker)/request-details',
        params: { requestId: req.id },
      });
    },
    [router]
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Job Orders & Leads</Text>
        <Text style={styles.subtitle}>Requests from Barangay Tinago residents</Text>

        <View style={styles.tabSwitcher}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'leads' }}
            onPress={() => handleSelectTab('leads')}
            style={[styles.tabButton, activeTab === 'leads' && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, activeTab === 'leads' && styles.tabTextActive]}>
              New Leads{leads.length > 0 ? ` (${leads.length})` : ''}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'assigned' }}
            onPress={() => handleSelectTab('assigned')}
            style={[styles.tabButton, activeTab === 'assigned' && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, activeTab === 'assigned' && styles.tabTextActive]}>
              Assigned{assigned.length > 0 ? ` (${assigned.length})` : ''}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'completed' }}
            onPress={() => handleSelectTab('completed')}
            style={[styles.tabButton, activeTab === 'completed' && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>
              History{history.length > 0 ? ` (${history.length})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <LoadingIndicator size="large" message="Loading job orders & leads..." />
        </View>
      ) : error ? (
        <View style={styles.errorWrapper}>
          <ErrorMessage
            title="Failed to Load Job Orders"
            message={error}
            onRetry={() => fetchRequests(false)}
            retryText="Try Again"
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[Colors.accent]}
              tintColor={Colors.accent}
            />
          }
        >
          {actionError ? (
            <View style={styles.actionErrorBanner}>
              <Ionicons name="alert-circle" size={16} color={Colors.error} />
              <Text style={styles.actionErrorText}>{actionError}</Text>
              <Pressable onPress={() => setActionError(null)} hitSlop={8}>
                <Ionicons name="close" size={16} color={Colors.error} />
              </Pressable>
            </View>
          ) : null}

          {displayedRequests.length > 0 ? (
            displayedRequests.map((job) => {
              const clientName =
                job.seeker?.full_name || job.seeker?.username || 'Resident';
              const categoryName = job.category?.name || 'General Service';
              const formattedDate = formatRequestDate(job.created_at);
              const formattedSchedule = formatRequestDate(job.preferred_schedule);

              return (
                <View key={job.id} style={styles.card}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="View job order details"
                    onPress={() => handleViewDetails(job)}
                  >
                    <View style={styles.cardHeader}>
                      <View style={styles.categoryBadge}>
                        <Text style={styles.categoryBadgeText}>{categoryName}</Text>
                      </View>
                      <StatusBadge
                        label={SERVICE_REQUEST_STATUS_LABELS[job.status] || job.status}
                        status={getBadgeVariant(job.status)}
                        size="sm"
                        showDot
                      />
                    </View>

                    <Text style={styles.issueText}>{job.description}</Text>

                    {job.image_path ? (
                      <View style={styles.photoIndicatorRow}>
                        <Ionicons name="image-outline" size={13} color={Colors.accent} />
                        <Text style={styles.photoIndicatorText}>Diagnostic Photo Attached</Text>
                      </View>
                    ) : null}

                    {formattedSchedule ? (
                      <Text style={styles.scheduleText}>
                        <Ionicons name="calendar-outline" size={12} color={Colors.accent} />{' '}
                        Preferred Schedule: {formattedSchedule}
                      </Text>
                    ) : null}

                    <View style={styles.clientRow}>
                      <Avatar name={clientName} size="sm" />
                      <View style={styles.clientInfo}>
                        <Text style={styles.clientName}>{clientName}</Text>
                        <Text style={styles.clientMeta}>
                          <Ionicons
                            name="location-outline"
                            size={12}
                            color={Colors.textSecondary}
                          />{' '}
                          {job.service_address}, Tinago • {formattedDate}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={Colors.textTertiary}
                      />
                    </View>
                  </Pressable>

                  <View style={styles.cardDivider} />

                  <View style={styles.actionsRow}>
                    {activeTab === 'leads' ? (
                      <>
                        <Button
                          title="Decline"
                          variant="outline"
                          size="sm"
                          disabled={updatingId === job.id}
                          onPress={() => handleDeclineJob(job)}
                          style={styles.actionBtn}
                        />
                        <Button
                          title="Accept Job"
                          variant="primary"
                          size="sm"
                          loading={updatingId === job.id}
                          disabled={updatingId === job.id}
                          onPress={() => handleAcceptJob(job)}
                          style={styles.actionBtn}
                        />
                      </>
                    ) : activeTab === 'assigned' ? (
                      <>
                        <Button
                          title="View Details"
                          variant="outline"
                          size="sm"
                          disabled={updatingId === job.id}
                          onPress={() => handleViewDetails(job)}
                          style={styles.actionBtn}
                        />
                        {getPrimaryNextWorkerTransition(job.status) ? (
                          <Button
                            title={getPrimaryNextWorkerTransition(job.status)!.buttonLabel}
                            variant="primary"
                            size="sm"
                            loading={updatingId === job.id}
                            disabled={updatingId === job.id}
                            onPress={() => handlePrimaryNextStep(job)}
                            style={styles.actionBtn}
                          />
                        ) : null}
                      </>
                    ) : (
                      <Button
                        title="View Details"
                        variant="secondary"
                        size="sm"
                        onPress={() => handleViewDetails(job)}
                        style={styles.fullAction}
                      />
                    )}
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyWrapper}>
              <EmptyState
                title={
                  activeTab === 'leads'
                    ? 'No New Leads'
                    : activeTab === 'assigned'
                    ? 'No Assigned Jobs'
                    : 'No Job History'
                }
                description={
                  activeTab === 'leads'
                    ? 'New incoming service requests from Barangay Tinago residents will appear here.'
                    : activeTab === 'assigned'
                    ? 'Jobs you accept and are actively servicing will appear here.'
                    : 'Closed, cancelled, or completed service requests will appear here.'
                }
                iconName={
                  activeTab === 'leads'
                    ? 'mail-unread-outline'
                    : activeTab === 'assigned'
                    ? 'construct-outline'
                    : 'time-outline'
                }
                actionText="Refresh"
                onActionPress={() => fetchRequests(false)}
              />
            </View>
          )}
        </ScrollView>
      )}
      {/* Confirmation Modal for Decline / Complete Job (cross-platform) */}
      <Modal
        visible={confirmModal !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => {
          if (!updatingId) setConfirmModal(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{confirmModal?.title}</Text>
            <Text style={styles.modalBody}>{confirmModal?.body}</Text>
            <View style={styles.modalRowActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                disabled={Boolean(updatingId)}
                onPress={() => setConfirmModal(null)}
                style={styles.modalRowBtn}
              />
              <Button
                title={confirmModal?.confirmLabel || 'Confirm'}
                variant={confirmModal?.variant || 'primary'}
                size="sm"
                loading={Boolean(confirmModal && updatingId === confirmModal.job.id)}
                disabled={Boolean(updatingId)}
                onPress={() => {
                  if (!confirmModal) return;
                  const { job, nextStatus } = confirmModal;
                  setConfirmModal(null);
                  void applyStatusUpdate(job, nextStatus);
                }}
                style={styles.modalRowBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: Typography.sizes.display,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: Spacing.md,
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.full,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
  },
  tabButtonActive: {
    backgroundColor: Colors.surface,
    ...Shadows.subtle,
  },
  actionErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  actionErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
    lineHeight: Typography.lineHeights.xs,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  modalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  modalBody: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.md,
  },
  modalRowActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  modalRowBtn: {
    flex: 1,
  },
  modalStackActions: {
    gap: Spacing.sm,
  },
  detailModalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  detailModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  detailModalId: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  detailModalScroll: {
    marginBottom: Spacing.md,
  },
  detailTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  detailSectionLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  detailBox: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: 4,
  },
  detailPrimaryText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.sm,
  },
  detailSecondaryText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
  },
  detailPhoto: {
    width: '100%',
    height: 180,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceSecondary,
  },
  detailModalFooter: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tabText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  tabTextActive: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.bold,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.huge,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  errorWrapper: {
    padding: Spacing.lg,
  },
  emptyWrapper: {
    paddingTop: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  categoryBadge: {
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.xs,
  },
  categoryBadgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  issueText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  photoIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.xs,
    alignSelf: 'flex-start',
    marginBottom: Spacing.xs,
  },
  photoIndicatorText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  scheduleText: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
    marginBottom: Spacing.sm,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSecondary,
    padding: Spacing.sm,
    borderRadius: BorderRadius.lg,
    gap: Spacing.sm,
    marginTop: Spacing.xxs,
  },
  clientInfo: {
    flex: 1,
  },
  clientName: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  clientMeta: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  cardDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  fullAction: {
    width: '100%',
  },
});
