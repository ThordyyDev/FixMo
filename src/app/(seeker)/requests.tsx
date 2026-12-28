import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from '@/constants/theme';
import {
  Avatar,
  ConfirmBottomSheet,
  Divider,
  PulseBeacon,
  SegmentedControl,
  StaggerReveal,
  StatusBadge,
  BadgeStatus,
  Button,
  EmptyState,
  ErrorMessage,
  SkeletonCard,
  ToastBanner,
} from '@/components';
import { useFloatingTabClearance } from '@/hooks';
import { hapticSuccess } from '@/utils/haptics';
import { useAuth } from '@/contexts/AuthContext';
import {
  getSeekerServiceRequests,
  cancelSeekerServiceRequest,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { getWorkersByIds } from '@/services/workerDiscovery';
import { isRequestChatVisible } from '@/services/messages';
import { getReviewedRequestIdsForSeeker } from '@/services/reviews';
import {
  ServiceRequest,
  ServiceRequestStatus,
  WorkerDiscoveryProfile,
} from '@/types';

type FilterTab = 'active' | 'completed' | 'closed';

/**
 * Maps database service request status to StatusBadge variant.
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
 * Formats ISO timestamp string into a readable date label.
 */
const formatRequestDate = (isoString: string): string => {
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

export default function SeekerRequestsScreen() {
  const router = useRouter();
  const tabClearance = useFloatingTabClearance({ hasFabOverhang: true });
  const { user } = useAuth();

  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [workersMap, setWorkersMap] = useState<Record<string, WorkerDiscoveryProfile>>({});
  const [reviewedMap, setReviewedMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('active');
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ServiceRequest | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [messageInfoName, setMessageInfoName] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  const fetchRequests = useCallback(
    async (isPullToRefresh = false) => {
      if (!isPullToRefresh) {
        setLoading(true);
      }
      setError(null);

      try {
        const { data, error: reqError } = await getSeekerServiceRequests();

        if (!isMountedRef.current) return;

        if (reqError) {
          setError(reqError.message);
          setRequests([]);
          return;
        }

        setRequests(data);

        if (user?.id) {
          const revMap = await getReviewedRequestIdsForSeeker(user.id);
          if (isMountedRef.current) {
            setReviewedMap(revMap);
          }
        }

        // Collect unique worker IDs to batch fetch public profiles
        const workerIds = Array.from(new Set(data.map((r) => r.worker_id).filter(Boolean)));
        if (workerIds.length > 0) {
          const profileMap = await getWorkersByIds(workerIds);
          if (isMountedRef.current) {
            setWorkersMap(profileMap);
          }
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load service requests.';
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

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchRequests(true);
  }, [fetchRequests]);

  const handleMessagePress = (req: ServiceRequest, workerName?: string) => {
    if (isRequestChatVisible(req.status)) {
      router.push({
        pathname: '/(seeker)/chat',
        params: { requestId: req.id },
      });
      return;
    }
    setMessageInfoName(workerName || 'this worker');
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancellingId) return;
    const target = cancelTarget;
    setCancellingId(target.id);
    setActionError(null);
    try {
      const { data: updated, error: cancelErr } = await cancelSeekerServiceRequest(target.id);
      if (!isMountedRef.current) return;
      if (cancelErr || !updated) {
        setActionError(cancelErr?.message || 'Unable to cancel this request.');
        setCancelTarget(null);
        return;
      }
      hapticSuccess();
      setRequests((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setCancelTarget(null);
      setToastMessage('Service request cancelled');
    } finally {
      if (isMountedRef.current) {
        setCancellingId(null);
      }
    }
  };

  const handleDetailsPress = (requestId: string) => {
    router.push({
      pathname: '/(seeker)/request-details',
      params: { requestId },
    });
  };

  // Tab buckets
  const activeRequests = useMemo(
    () =>
      requests.filter(
        (req) =>
          req.status !== 'completed' && req.status !== 'rejected' && req.status !== 'cancelled'
      ),
    [requests]
  );
  const completedRequests = useMemo(
    () => requests.filter((req) => req.status === 'completed'),
    [requests]
  );
  const closedRequests = useMemo(
    () => requests.filter((req) => req.status === 'cancelled' || req.status === 'rejected'),
    [requests]
  );

  const tabOptions = useMemo(
    () => [
      { key: 'active' as const, label: 'Active', count: activeRequests.length },
      { key: 'completed' as const, label: 'Completed', count: completedRequests.length },
      { key: 'closed' as const, label: 'Closed', count: closedRequests.length },
    ],
    [activeRequests.length, completedRequests.length, closedRequests.length]
  );

  const displayedRequests =
    filter === 'active'
      ? activeRequests
      : filter === 'completed'
      ? completedRequests
      : closedRequests;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Service Requests</Text>
        <Text style={styles.subtitle}>Track repair appointments in Barangay Tinago</Text>

        <SegmentedControl
          options={tabOptions}
          value={filter}
          onChange={setFilter}
        />
      </View>

      {loading && !refreshing ? (
        <View style={[styles.content, { gap: Spacing.md }]}>
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </View>
      ) : error ? (
        <View style={styles.errorWrapper}>
          <ErrorMessage
            title="Failed to Load Requests"
            message={error}
            onRetry={() => fetchRequests(false)}
            retryText="Try Again"
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: tabClearance + 28 }]}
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
            displayedRequests.map((req, idx) => {
              const workerInfo = workersMap[req.worker_id];
              const workerName =
                workerInfo?.full_name ||
                workerInfo?.username ||
                (req.worker ? 'Assigned Worker' : undefined);

              const isWorkerVerified =
                workerInfo?.verification_status === 'verified' ||
                req.worker?.verification_status === 'verified';

              const workerTrade = req.category?.name
                ? `${req.category.name} Specialist`
                : 'Skilled Worker';

              const formattedDate = formatRequestDate(req.created_at);
              const isOngoing =
                req.status !== 'completed' &&
                req.status !== 'cancelled' &&
                req.status !== 'rejected';

              return (
                <StaggerReveal key={req.id} index={Math.min(idx, 6)}>
                  <View style={styles.card}>
                    {/* Category Pill & Status Badge */}
                    <View style={styles.cardHeader}>
                      <View style={styles.categoryPill}>
                        <Text style={styles.categoryPillText}>
                          {req.category?.name || 'General Service'}
                        </Text>
                      </View>
                      <View style={styles.statusCluster}>
                        {isOngoing ? (
                          <PulseBeacon
                            tone={req.status === 'on_the_way' ? 'success' : 'accent'}
                            size={7}
                          />
                        ) : null}
                        <StatusBadge
                          label={SERVICE_REQUEST_STATUS_LABELS[req.status] || req.status}
                          status={getBadgeVariant(req.status)}
                          size="sm"
                          showDot={!isOngoing}
                        />
                      </View>
                    </View>

                  {/* Problem Description */}
                  <Text style={styles.issueTitle} numberOfLines={3}>
                    {req.description}
                  </Text>

                  {req.image_path ? (
                    <View style={styles.photoIndicatorRow}>
                      <Ionicons name="image-outline" size={13} color={Colors.accent} />
                      <Text style={styles.photoIndicatorText}>Diagnostic Photo Attached</Text>
                    </View>
                  ) : null}

                  {/* Location & Submission Date */}
                  <View style={styles.metaLine}>
                    <Ionicons name="location-outline" size={13} color={Colors.textSecondary} />
                    <Text style={styles.metaLocation} numberOfLines={2}>
                      {req.service_address}, Barangay Tinago · {formattedDate}
                    </Text>
                  </View>

                  {/* Preferred Schedule if specified */}
                  {req.preferred_schedule ? (
                    <View style={styles.metaLine}>
                      <Ionicons name="calendar-outline" size={13} color={Colors.accent} />
                      <Text style={styles.metaSchedule}>
                        Preferred: {formatRequestDate(req.preferred_schedule)}
                      </Text>
                    </View>
                  ) : null}

                  {/* Flat Inline Assigned Worker Row (No nested gray box) */}
                  {workerName ? (
                    <>
                      <Divider spacing={Spacing.sm} />
                      <View style={styles.workerRowFlat}>
                        <Avatar
                          name={workerName}
                          source={workerInfo?.avatar_url ? { uri: workerInfo.avatar_url } : undefined}
                          size="md"
                          isVerified={isWorkerVerified}
                        />
                        <View style={styles.workerInfo}>
                          <Text style={styles.workerName} numberOfLines={1}>
                            {workerName}
                          </Text>
                          <Text style={styles.workerTrade} numberOfLines={1}>
                            {workerTrade}
                          </Text>
                        </View>
                        <Button
                          title="Message"
                          variant="outline"
                          size="sm"
                          onPress={() => handleMessagePress(req, workerName)}
                        />
                      </View>
                    </>
                  ) : null}

                  <Divider spacing={Spacing.sm} />

                  {/* Card Actions */}
                  <View style={styles.cardActions}>
                    {req.status === 'pending' ? (
                      <>
                        <Button
                          title="Cancel"
                          variant="outline"
                          size="sm"
                          disabled={cancellingId === req.id}
                          onPress={() => {
                            setActionError(null);
                            setCancelTarget(req);
                          }}
                          textStyle={{ color: Colors.error }}
                          style={[styles.halfAction, { borderColor: Colors.errorBorder }]}
                        />
                        <Button
                          title="View Details"
                          variant="secondary"
                          size="sm"
                          onPress={() => handleDetailsPress(req.id)}
                          style={styles.halfAction}
                        />
                      </>
                    ) : req.status === 'on_the_way' ? (
                      <Button
                        title="Track Live"
                        variant="primary"
                        size="sm"
                        onPress={() => handleDetailsPress(req.id)}
                        leftIcon={
                          <Ionicons name="locate-outline" size={14} color={Colors.textInverse} />
                        }
                        style={styles.fullAction}
                      />
                    ) : req.status === 'completed' ? (
                      reviewedMap[req.id] ? (
                        <>
                          <View style={styles.ratedPill}>
                            <Ionicons name="star" size={13} color={Colors.warning} />
                            <Text style={styles.ratedPillText}>
                              Rated {reviewedMap[req.id]}/5
                            </Text>
                          </View>
                          <Button
                            title="View Details"
                            variant="secondary"
                            size="sm"
                            onPress={() => handleDetailsPress(req.id)}
                            style={styles.halfAction}
                          />
                        </>
                      ) : (
                        <Button
                          title="Rate Service"
                          variant="primary"
                          size="sm"
                          onPress={() => handleDetailsPress(req.id)}
                          leftIcon={
                            <Ionicons name="star" size={14} color={Colors.textInverse} />
                          }
                          style={styles.fullAction}
                        />
                      )
                    ) : (
                      <Button
                        title="View Details"
                        variant="secondary"
                        size="sm"
                        onPress={() => handleDetailsPress(req.id)}
                        style={styles.fullAction}
                      />
                    )}
                  </View>
                  </View>
                </StaggerReveal>
              );
            })
          ) : (
            <EmptyState
              title={
                filter === 'active'
                  ? 'No Active Requests'
                  : filter === 'completed'
                  ? 'No Completed Requests'
                  : 'No Closed Requests'
              }
              description={
                filter === 'active'
                  ? "You don't have any ongoing repair requests in Barangay Tinago."
                  : filter === 'completed'
                  ? 'Finished service jobs will be archived here with receipts and ratings.'
                  : 'Cancelled or declined service requests will appear here.'
              }
              iconName={
                filter === 'active'
                  ? 'receipt-outline'
                  : filter === 'completed'
                  ? 'checkmark-done-circle-outline'
                  : 'archive-outline'
              }
              actionText={filter === 'active' ? 'Find a Worker' : undefined}
              onActionPress={
                filter === 'active' ? () => router.push('/(seeker)/search') : undefined
              }
            />
          )}
        </ScrollView>
      )}

      {/* Cancel Confirmation Spring Bottom Sheet */}
      <ConfirmBottomSheet
        visible={cancelTarget !== null}
        onClose={() => {
          if (!cancellingId) setCancelTarget(null);
        }}
        title="Cancel Service Request?"
        subtitle="Are you sure you want to cancel this pending request? This action cannot be undone."
        iconName="alert-circle"
        iconTone="error"
        confirmLabel="Confirm Cancel"
        confirmVariant="danger"
        confirmLoading={Boolean(cancelTarget && cancellingId === cancelTarget.id)}
        onConfirm={() => void handleConfirmCancel()}
        cancelLabel="Keep Request"
      />

      {/* Messaging Notice Bottom Sheet */}
      <ConfirmBottomSheet
        visible={messageInfoName !== null}
        onClose={() => setMessageInfoName(null)}
        title="Chat Not Yet Active"
        subtitle={`Real-time messaging with ${messageInfoName} unlocks automatically once they accept your service request.`}
        iconName="chatbubble-ellipses-outline"
        iconTone="accent"
        cancelLabel="Got It"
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
  errorWrapper: {
    padding: Spacing.lg,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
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
  statusCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryPill: {
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
  },
  categoryPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  issueTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
    lineHeight: Typography.lineHeights.md,
  },
  photoIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    alignSelf: 'flex-start',
    marginBottom: Spacing.xs,
  },
  photoIndicatorText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 3,
  },
  metaLocation: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
    fontVariant: ['tabular-nums'],
  },
  metaSchedule: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
    fontVariant: ['tabular-nums'],
  },
  workerRowFlat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    paddingVertical: 2,
  },
  workerInfo: {
    flex: 1,
  },
  workerName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  workerTrade: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  cardActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  halfAction: {
    flex: 1,
  },
  fullAction: {
    width: '100%',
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
  ratedPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    minHeight: 36,
  },
  ratedPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
});
