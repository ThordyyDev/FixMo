import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
  WorkerTheme,
} from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  Avatar,
  BadgeStatus,
  ConfirmBottomSheet,
  Divider,
  EmptyState,
  ErrorMessage,
  ImageLightboxModal,
  LoadingIndicator,
  PulseBeacon,
  QuickProfileData,
  QuickProfileSheet,
  ScalePressable,
  SegmentedControl,
  StaggerReveal,
  StatusBadge,
  ToastBanner,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import {
  formatTinagoAddress,
  getWorkerServiceRequests,
  getPrimaryNextWorkerTransition,
  updateWorkerServiceRequestStatus,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { isRequestChatVisible } from '@/services/messages';
import { Coordinates, resolveFallbackTinagoCoords } from '@/services/location';
import { copyToClipboard, resolveDiagnosticImageUri } from '@/utils';
import { hapticSelection, hapticSuccess } from '@/utils/haptics';
import { ServiceRequest, ServiceRequestStatus } from '@/types';

type TabType = 'leads' | 'assigned' | 'completed';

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

const getDispatchStripeColor = (
  status: ServiceRequestStatus,
  categoryName?: string | null
): string => {
  if (status === 'pending') return WorkerTheme.leadAccent;
  if (
    status === 'accepted' ||
    status === 'on_the_way' ||
    status === 'arrived' ||
    status === 'in_service'
  ) {
    return WorkerTheme.accentBright;
  }
  const lower = (categoryName || '').toLowerCase();
  if (lower.includes('plumb')) return Colors.categoryPlumbingText;
  if (lower.includes('electr')) return Colors.categoryElectricalText;
  if (lower.includes('carpent') || lower.includes('wood')) return Colors.categoryCarpentryText;
  if (lower.includes('applianc') || lower.includes('aircon') || lower.includes('ac')) {
    return Colors.categoryApplianceText;
  }
  return WorkerTheme.borderStrong;
};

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
  const params = useLocalSearchParams<{ tab?: string }>();
  const { user } = useAuth();
  const tabClearance = useFloatingTabClearance({ hasFabOverhang: false });

  const initialTab: TabType =
    params.tab === 'assigned' || params.tab === 'completed' ? params.tab : 'leads';

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickProfileTarget, setQuickProfileTarget] = useState<{
    profile: QuickProfileData;
    requestId: string;
    canMessage: boolean;
    coords: Coordinates;
  } | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ uri: string; title: string } | null>(null);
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
    [user]
  );

  // Sync tab ONLY when the route param itself changes (prevents tab snap-back on back navigation)
  useEffect(() => {
    if (params.tab === 'leads' || params.tab === 'assigned' || params.tab === 'completed') {
      const nextTab = params.tab;
      const timer = setTimeout(() => {
        setActiveTab(nextTab);
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [params.tab]);

  // Reload data whenever screen comes into focus
  useFocusEffect(
    useCallback(() => {
      isMountedRef.current = true;
      void fetchRequests();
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
    void fetchRequests(true);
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
        hapticSuccess();
        setToastMessage(
          `Job updated to ${SERVICE_REQUEST_STATUS_LABELS[nextStatus] || nextStatus}`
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
      const next = getPrimaryNextWorkerTransition(job.status, job.service_mode);
      if (!next) return;
      if (next.confirmRequired) {
        setConfirmModal({
          job,
          nextStatus: next.nextStatus,
          title: next.confirmTitle || 'Complete This Job?',
          body:
            next.confirmMessage ||
            'Confirm that the repair service has been finished for this resident.',
          confirmLabel: next.buttonLabel,
          variant: 'primary',
        });
      } else {
        void applyStatusUpdate(job, next.nextStatus);
      }
    },
    [applyStatusUpdate]
  );

  const openClientQuickProfile = useCallback((job: ServiceRequest) => {
    hapticSelection();
    const clientName = job.seeker?.full_name || job.seeker?.username || 'Resident';
    const coords: Coordinates =
      job.service_latitude && job.service_longitude
        ? { latitude: job.service_latitude, longitude: job.service_longitude }
        : resolveFallbackTinagoCoords(job.service_address);
    setQuickProfileTarget({
      profile: {
        role: 'client',
        name: clientName,
        subtitle: job.seeker?.username
          ? `@${job.seeker.username}`
          : 'Barangay Tinago Resident',
        avatarUrl: job.seeker?.avatar_url ?? null,
        phone: job.seeker?.phone ?? null,
        address: formatTinagoAddress(job.service_address),
      },
      requestId: job.id,
      canMessage: isRequestChatVisible(job.status),
      coords,
    });
  }, []);

  const handleCopyJobCode = useCallback(async (jobCode: string) => {
    const ok = await copyToClipboard(jobCode);
    if (ok) {
      setToastMessage(`Copied ${jobCode}`);
    }
  }, []);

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
        <Text style={styles.title}>Job Orders</Text>
        <Text style={styles.subtitle}>Requests from Barangay Tinago residents</Text>

        <SegmentedControl<TabType>
          value={activeTab}
          onChange={handleSelectTab}
          accentScheme="worker"
          options={[
            { key: 'leads', label: 'New Leads', count: leads.length },
            { key: 'assigned', label: 'Assigned', count: assigned.length },
            { key: 'completed', label: 'History', count: history.length },
          ]}
        />
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <LoadingIndicator
            size="large"
            color={WorkerTheme.accent}
            message="Loading job orders & leads..."
          />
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
          contentContainerStyle={[styles.content, { paddingBottom: tabClearance }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[WorkerTheme.accent]}
              tintColor={WorkerTheme.accent}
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
            displayedRequests.map((job, idx) => {
              const clientName =
                job.seeker?.full_name || job.seeker?.username || 'Resident';
              const categoryName = job.category?.name || 'General Service';
              const formattedDate = formatRequestDate(job.created_at);
              const formattedSchedule = formatRequestDate(job.preferred_schedule);
              const nextStep = getPrimaryNextWorkerTransition(job.status, job.service_mode);
              const isLiveAssigned =
                job.status === 'accepted' ||
                job.status === 'on_the_way' ||
                job.status === 'arrived' ||
                job.status === 'in_service';
              const stripeColor = getDispatchStripeColor(job.status, categoryName);
              const jobCode = `#REQ-${job.id.slice(0, 8).toUpperCase()}`;
              const jobPhotoUri = resolveDiagnosticImageUri(job.image_path);

              return (
                <StaggerReveal key={job.id} index={idx}>
                  <View style={styles.cardOuter}>
                    <View style={[styles.cardStripe, { backgroundColor: stripeColor }]} />
                    <View style={styles.cardBody}>
                      <ScalePressable
                        pressedScale={MotionScalePress.cardPressedScale}
                        haptic="selection"
                        accessibilityRole="button"
                        accessibilityLabel="View job order details"
                        onPress={() => handleViewDetails(job)}
                      >
                        <View style={styles.cardHeader}>
                          <View style={styles.cardHeaderLeft}>
                            <StatusBadge
                              label={categoryName}
                              status="neutral"
                              accentScheme="worker"
                              size="sm"
                            />
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Copy job code ${jobCode}`}
                              hitSlop={6}
                              onPress={(e) => {
                                e?.stopPropagation?.();
                                void handleCopyJobCode(jobCode);
                              }}
                              style={({ pressed }) => [
                                styles.jobCodePill,
                                pressed && styles.pressedFade,
                              ]}
                            >
                              <Text style={styles.jobCodeText}>{jobCode}</Text>
                            </Pressable>
                          </View>
                          <View style={styles.statusPillGroup}>
                            {isLiveAssigned ? <PulseBeacon tone="success" size={7} active /> : null}
                            <StatusBadge
                              label={SERVICE_REQUEST_STATUS_LABELS[job.status] || job.status}
                              status={getBadgeVariant(job.status)}
                              accentScheme="worker"
                              size="sm"
                              showDot={!isLiveAssigned}
                            />
                          </View>
                        </View>

                        <Text style={styles.issueText} numberOfLines={2}>
                          {job.description}
                        </Text>

                        {job.image_path || formattedSchedule ? (
                          <View style={styles.metaPillsRow}>
                            {job.image_path ? (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Preview attached diagnostic photo"
                                hitSlop={6}
                                onPress={(e) => {
                                  e?.stopPropagation?.();
                                  if (jobPhotoUri) {
                                    hapticSelection();
                                    setPreviewPhoto({
                                      uri: jobPhotoUri,
                                      title: categoryName,
                                    });
                                  } else {
                                    handleViewDetails(job);
                                  }
                                }}
                                style={({ pressed }) => [
                                  styles.photoIndicatorRow,
                                  pressed && styles.pressedFade,
                                ]}
                              >
                                <Ionicons
                                  name="image-outline"
                                  size={13}
                                  color={WorkerTheme.accent}
                                />
                                <Text style={styles.photoIndicatorText}>Photo Attached</Text>
                              </Pressable>
                            ) : null}
                            {formattedSchedule ? (
                              <View style={styles.schedulePill}>
                                <Ionicons
                                  name="calendar-outline"
                                  size={12}
                                  color={Colors.textSecondary}
                                />
                                <Text style={styles.scheduleText} numberOfLines={1}>
                                  {formattedSchedule}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}

                        <Divider spacing={Spacing.sm} />

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`View ${clientName} quick info`}
                          hitSlop={4}
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            openClientQuickProfile(job);
                          }}
                          style={({ pressed }) => [
                            styles.clientRow,
                            pressed && styles.pressedFade,
                          ]}
                        >
                          <Avatar
                            name={clientName}
                            source={
                              job.seeker?.avatar_url
                                ? { uri: job.seeker.avatar_url }
                                : undefined
                            }
                            size="sm"
                          />
                          <View style={styles.clientInfo}>
                            <Text style={styles.clientName} numberOfLines={1}>
                              {clientName}
                            </Text>
                            <Text style={styles.clientMeta} numberOfLines={1}>
                              {formatTinagoAddress(job.service_address)} • {formattedDate}
                            </Text>
                          </View>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={Colors.textTertiary}
                          />
                        </Pressable>
                      </ScalePressable>

                      <Divider spacing={Spacing.sm} />

                      <View style={styles.actionsRow}>
                        {activeTab === 'leads' ? (
                          <>
                            <ScalePressable
                              pressedScale={MotionScalePress.pressedScale}
                              haptic="selection"
                              accessibilityRole="button"
                              disabled={updatingId === job.id}
                              onPress={() => handleDeclineJob(job)}
                              style={styles.actionBtn}
                              contentStyle={[
                                styles.workerBtnBase,
                                styles.workerBtnOutline,
                                updatingId === job.id && styles.workerBtnDisabled,
                              ]}
                            >
                              <Text style={styles.workerBtnOutlineText}>Decline</Text>
                            </ScalePressable>
                            <ScalePressable
                              pressedScale={MotionScalePress.pressedScale}
                              haptic="light"
                              accessibilityRole="button"
                              disabled={updatingId === job.id}
                              onPress={() => handleAcceptJob(job)}
                              style={styles.actionBtn}
                              contentStyle={[
                                styles.workerBtnBase,
                                styles.workerBtnEmerald,
                                updatingId === job.id && styles.workerBtnDisabled,
                              ]}
                            >
                              <Text style={styles.workerBtnPrimaryText}>
                                {updatingId === job.id ? 'Accepting...' : 'Accept Job'}
                              </Text>
                            </ScalePressable>
                          </>
                        ) : activeTab === 'assigned' ? (
                          <>
                            <ScalePressable
                              pressedScale={MotionScalePress.pressedScale}
                              haptic="selection"
                              accessibilityRole="button"
                              disabled={updatingId === job.id}
                              onPress={() => handleViewDetails(job)}
                              style={styles.actionBtn}
                              contentStyle={[
                                styles.workerBtnBase,
                                styles.workerBtnOutline,
                                updatingId === job.id && styles.workerBtnDisabled,
                              ]}
                            >
                              <Text style={styles.workerBtnOutlineText}>View Details</Text>
                            </ScalePressable>
                            {nextStep ? (
                              <ScalePressable
                                pressedScale={MotionScalePress.pressedScale}
                                haptic="light"
                                accessibilityRole="button"
                                disabled={updatingId === job.id}
                                onPress={() => handlePrimaryNextStep(job)}
                                style={styles.actionBtn}
                                contentStyle={[
                                  styles.workerBtnBase,
                                  nextStep.nextStatus === 'completed'
                                    ? styles.workerBtnEmerald
                                    : styles.workerBtnCarbon,
                                  updatingId === job.id && styles.workerBtnDisabled,
                                ]}
                              >
                                <Text style={styles.workerBtnPrimaryText}>
                                  {updatingId === job.id ? 'Updating...' : nextStep.buttonLabel}
                                </Text>
                              </ScalePressable>
                            ) : null}
                          </>
                        ) : (
                          <ScalePressable
                            pressedScale={MotionScalePress.pressedScale}
                            haptic="selection"
                            accessibilityRole="button"
                            onPress={() => handleViewDetails(job)}
                            style={styles.fullAction}
                            contentStyle={[styles.workerBtnBase, styles.workerBtnSubtle]}
                          >
                            <Text style={styles.workerBtnOutlineText}>View Details</Text>
                          </ScalePressable>
                        )}
                      </View>
                    </View>
                  </View>
                </StaggerReveal>
              );
            })
          ) : (
            <View style={styles.emptyWrapper}>
              <EmptyState
                accentScheme="worker"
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

      <ConfirmBottomSheet
        visible={confirmModal !== null}
        accentScheme="worker"
        onClose={() => {
          if (!updatingId) setConfirmModal(null);
        }}
        title={confirmModal?.title || 'Confirm Action'}
        subtitle={confirmModal?.body}
        iconName={
          confirmModal?.variant === 'danger'
            ? 'close-circle-outline'
            : 'checkmark-circle-outline'
        }
        iconTone={confirmModal?.variant === 'danger' ? 'error' : 'accent'}
        cancelLabel="Cancel"
        confirmLabel={confirmModal?.confirmLabel || 'Confirm'}
        confirmVariant={confirmModal?.variant || 'primary'}
        confirmLoading={Boolean(confirmModal && updatingId === confirmModal.job.id)}
        onConfirm={() => {
          if (!confirmModal) return;
          const { job, nextStatus } = confirmModal;
          setConfirmModal(null);
          void applyStatusUpdate(job, nextStatus);
        }}
      />

      <QuickProfileSheet
        visible={quickProfileTarget !== null}
        onClose={() => setQuickProfileTarget(null)}
        profile={quickProfileTarget?.profile ?? null}
        accentScheme="worker"
        onMessage={
          quickProfileTarget?.canMessage
            ? () => {
                const reqId = quickProfileTarget.requestId;
                setQuickProfileTarget(null);
                router.push({
                  pathname: '/(worker)/chat',
                  params: { requestId: reqId },
                });
              }
            : undefined
        }
        onDirections={
          quickProfileTarget
            ? () => {
                const { latitude, longitude } = quickProfileTarget.coords;
                setQuickProfileTarget(null);
                const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
                void Linking.openURL(url).catch(() => {});
              }
            : undefined
        }
      />

      <ImageLightboxModal
        visible={previewPhoto !== null}
        uri={previewPhoto?.uri}
        title={previewPhoto?.title}
        onClose={() => setPreviewPhoto(null)}
      />

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: WorkerTheme.canvas,
  },
  pressedFade: {
    opacity: 0.78,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: WorkerTheme.surface,
    borderBottomWidth: 1,
    borderBottomColor: WorkerTheme.border,
  },
  title: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: Spacing.md,
  },
  actionErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  actionErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
    lineHeight: Typography.lineHeights.xs,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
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
  cardOuter: {
    flexDirection: 'row',
    backgroundColor: WorkerTheme.surface,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    overflow: 'hidden',
    ...Shadows.subtle,
  },
  cardStripe: {
    width: 4,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    padding: Spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  jobCodePill: {
    backgroundColor: WorkerTheme.canvas,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  jobCodeText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.headerBg,
    fontVariant: ['tabular-nums'],
  },
  statusPillGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  issueText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.md,
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  photoIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: WorkerTheme.radiusPill,
  },
  photoIndicatorText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: WorkerTheme.accent,
  },
  schedulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  scheduleText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
    flexShrink: 1,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  clientInfo: {
    flex: 1,
    minWidth: 0,
  },
  clientName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  clientMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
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
  workerBtnBase: {
    minHeight: 38,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  workerBtnEmerald: {
    backgroundColor: WorkerTheme.accent,
  },
  workerBtnCarbon: {
    backgroundColor: WorkerTheme.headerBg,
  },
  workerBtnOutline: {
    backgroundColor: WorkerTheme.surface,
    borderWidth: 1,
    borderColor: WorkerTheme.borderStrong,
  },
  workerBtnSubtle: {
    backgroundColor: WorkerTheme.canvas,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
  },
  workerBtnDisabled: {
    opacity: 0.55,
  },
  workerBtnPrimaryText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  workerBtnOutlineText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
});
