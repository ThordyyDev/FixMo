import React, { useState, useCallback, useEffect } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  Avatar,
  Button,
  Card,
  Divider,
  EmptyState,
  NotificationCenterSheet,
  SectionHeader,
  StatusBadge,
  ToastBanner,
} from '@/components';
import { useFloatingTabClearance } from '@/hooks';
import { hapticLight, hapticSelection } from '@/utils/haptics';
import {
  getWorkerServiceRequests,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { getWorkerProfile, updateWorkerProfile } from '@/services/workerProfile';
import { countUploadedWorkerDocuments } from '@/services/workerDocuments';
import { getReviewsForWorker } from '@/services/reviews';
import {
  getUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToUserNotifications,
} from '@/services/notifications';
import { AppNotification, ServiceRequest, WorkerProfile, WorkerRatingSummary } from '@/types';

export default function WorkerDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomClearance = useFloatingTabClearance({ hasFabOverhang: false });
  const { user, profile } = useAuth();

  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [ratingSummary, setRatingSummary] = useState<WorkerRatingSummary>({
    averageRating: null,
    reviewCount: 0,
  });
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifSheetVisible, setNotifSheetVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await getUserNotifications(user.id);
    setNotifications(data);
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
    const timer = setTimeout(() => {
      void loadNotifications();
    }, 0);
    const unsub = subscribeToUserNotifications(user.id, () => {
      void loadNotifications();
    });
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, [user, loadNotifications]);

  const fetchStats = useCallback(async () => {
    const userId = user?.id;
    if (!userId) return;
    setLoading(true);
    try {
      const [reqRes, wpRes, revRes] = await Promise.all([
        getWorkerServiceRequests(userId),
        getWorkerProfile(userId),
        getReviewsForWorker(userId),
      ]);
      if (reqRes.data) {
        setRequests(reqRes.data);
      }
      if (wpRes.data) {
        setWorkerProfile(wpRes.data);
        setIsAvailable(wpRes.data.availability_status === 'available');
      } else {
        setWorkerProfile(null);
      }
      if (!revRes.error) {
        setRatingSummary(revRes.summary);
      }
      void loadNotifications();
    } catch {
      // non-fatal for dashboard overview
    } finally {
      setLoading(false);
    }
  }, [user, loadNotifications]);

  const handleToggleAvailability = async () => {
    if (!user?.id || togglingAvailability) return;
    hapticLight();
    setAvailabilityError(null);
    const nextAvailable = !isAvailable;
    setIsAvailable(nextAvailable);
    setTogglingAvailability(true);

    try {
      const { error } = await updateWorkerProfile(user.id, {
        availability_status: nextAvailable ? 'available' : 'unavailable',
      });
      if (error) {
        setIsAvailable(!nextAvailable);
        setAvailabilityError(error.message);
      } else {
        setToastMessage(
          nextAvailable
            ? 'You are now Online — accepting Tinago jobs'
            : 'You are now Offline'
        );
      }
    } catch (err: unknown) {
      setIsAvailable(!nextAvailable);
      const msg = err instanceof Error ? err.message : 'Unable to update availability.';
      setAvailabilityError(msg);
    } finally {
      setTogglingAvailability(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      void fetchStats();
    }, [fetchStats])
  );

  const workerDisplayName =
    profile?.full_name || profile?.username || 'FixMo Skilled Worker';

  const isVerified = workerProfile?.verification_status === 'verified';
  const verificationStatus = workerProfile?.verification_status || 'pending';
  const docProgress = countUploadedWorkerDocuments(workerProfile);

  const pendingLeads = requests.filter((r) => r.status === 'pending');
  const activeAssigned = requests.filter((r) =>
    ['accepted', 'on_the_way', 'arrived', 'in_service'].includes(r.status)
  );
  const completedJobs = requests.filter((r) => r.status === 'completed');
  const unreadNotifCount = notifications.filter((n) => !n.read_at).length;

  const latestLead = pendingLeads.length > 0 ? pendingLeads[0] : null;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={fetchStats}
            tintColor={Colors.accent}
          />
        }
      >
        {/* Inset-Safe Decluttered 2-Row Worker Hero Header */}
        <View
          style={[
            styles.heroBanner,
            { paddingTop: Math.max(insets.top + 12, Spacing.xl) },
          ]}
        >
          {/* Row 1: Avatar + Name + Rating/Area Left, Verification Pill + Bell Right */}
          <View style={styles.heroHeaderRow}>
            <View style={styles.workerProfileLeft}>
              <Avatar name={workerDisplayName} size="md" isVerified={isVerified} />
              <View style={styles.workerProfileText}>
                <Text style={styles.workerName} numberOfLines={1}>
                  {workerDisplayName}
                </Text>
                <View style={styles.workerMetaRow}>
                  {ratingSummary.averageRating !== null ? (
                    <>
                      <Ionicons name="star" size={12} color={Colors.warning} />
                      <Text style={styles.workerMetaText}>
                        {ratingSummary.averageRating.toFixed(1)} ({ratingSummary.reviewCount}) •{' '}
                      </Text>
                    </>
                  ) : null}
                  <Text style={styles.workerMetaText} numberOfLines={1}>
                    {workerProfile?.service_area || 'Barangay Tinago'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.heroActionsRight}>
              <View
                style={[
                  styles.verificationPill,
                  isVerified ? styles.verificationPillVerified : styles.verificationPillPending,
                ]}
              >
                <Ionicons
                  name={isVerified ? 'shield-checkmark' : 'time-outline'}
                  size={12}
                  color={isVerified ? Colors.successDark : Colors.warningDark}
                />
                <Text
                  style={[
                    styles.verificationPillText,
                    isVerified
                      ? styles.verificationPillTextVerified
                      : styles.verificationPillTextPending,
                  ]}
                >
                  {isVerified
                    ? 'Verified'
                    : verificationStatus === 'rejected'
                    ? 'Rejected'
                    : verificationStatus === 'suspended'
                    ? 'Suspended'
                    : 'Pending'}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open worker notifications"
                hitSlop={6}
                onPress={() => {
                  hapticSelection();
                  void loadNotifications();
                  setNotifSheetVisible(true);
                }}
                style={({ pressed }) => [styles.heroBellBtn, pressed && styles.pressedFade]}
              >
                <Ionicons name="notifications-outline" size={18} color={Colors.textInverse} />
                {unreadNotifCount > 0 ? (
                  <View style={styles.heroBellBadge}>
                    <Text style={styles.heroBellBadgeText}>
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          </View>

          {/* Row 2: Single Clean Online/Offline Dispatch Switch Bar */}
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: isAvailable, busy: togglingAvailability }}
            disabled={togglingAvailability}
            onPress={() => void handleToggleAvailability()}
            style={({ pressed }) => [
              styles.availabilityToggleBar,
              isAvailable ? styles.availabilityOnline : styles.availabilityOffline,
              pressed && styles.pressedFade,
            ]}
          >
            <View style={styles.toggleLeft}>
              <View
                style={[
                  styles.statusDot,
                  isAvailable ? styles.statusDotOnline : styles.statusDotOffline,
                ]}
              />
              <Text style={styles.toggleTitle}>
                {isAvailable ? 'Online — Accepting Tinago Jobs' : 'Offline — Not Receiving Leads'}
              </Text>
            </View>
            <View
              style={[
                styles.toggleActionPill,
                isAvailable ? styles.toggleActionPillOnline : styles.toggleActionPillOffline,
              ]}
            >
              <Text style={styles.toggleActionText}>
                {isAvailable ? 'Go Offline' : 'Go Online'}
              </Text>
            </View>
          </Pressable>

          {availabilityError ? (
            <Text style={styles.availabilityErrorText}>{availabilityError}</Text>
          ) : null}
        </View>

        {/* 3 Clean KPI Tiles (Cleanly Separated Below Hero, Tabular Nums) */}
        <View style={styles.statsSection}>
          <Pressable
            style={({ pressed }) => [styles.statCard, pressed && styles.pressedFade]}
            onPress={() => {
              hapticSelection();
              router.push('/(worker)/requests');
            }}
          >
            <Text style={styles.statValue}>{completedJobs.length}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.statCard, pressed && styles.pressedFade]}
            onPress={() => {
              hapticSelection();
              router.push('/(worker)/requests');
            }}
          >
            <Text style={[styles.statValue, { color: Colors.successDark }]}>
              {activeAssigned.length}
            </Text>
            <Text style={styles.statLabel}>Assigned</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.statCard, pressed && styles.pressedFade]}
            onPress={() => {
              hapticSelection();
              router.push('/(worker)/requests');
            }}
          >
            <Text style={[styles.statValue, { color: Colors.accent }]}>
              {pendingLeads.length}
            </Text>
            <Text style={styles.statLabel}>New Leads</Text>
          </Pressable>
        </View>

        {/* Pending Verification Notice Banner */}
        {!isVerified ? (
          <View style={styles.sectionContainer}>
            <View style={styles.pendingBannerCard}>
              <View style={styles.pendingBannerHeader}>
                <Ionicons name="shield-half-outline" size={18} color={Colors.warningDark} />
                <Text style={styles.pendingBannerTitle}>
                  {verificationStatus === 'rejected'
                    ? 'Verification Not Approved'
                    : verificationStatus === 'suspended'
                    ? 'Account Suspended'
                    : 'Pending Barangay Verification'}
                </Text>
              </View>
              <Text style={styles.pendingBannerBody}>
                {verificationStatus === 'rejected'
                  ? workerProfile?.rejection_reason
                    ? `Admin feedback: ${workerProfile.rejection_reason}`
                    : 'Please review your verification documents or coordinate with the Barangay Tinago Hall Helpdesk.'
                  : docProgress.allUploaded
                  ? 'All 4 clearances uploaded. Your application is waiting for Barangay Tinago Admin approval.'
                  : `Upload your 4 required clearances (${docProgress.uploaded}/4 uploaded: Police, NBI, Residency, Valid ID) so Barangay Tinago Admins can verify your account.`}
              </Text>
              <Button
                title={
                  docProgress.allUploaded
                    ? `View Documents (${docProgress.uploaded}/4)`
                    : `Upload Documents (${docProgress.uploaded}/4)`
                }
                variant="primary"
                size="sm"
                onPress={() => router.push('/(worker)/documents')}
                style={styles.pendingBannerBtn}
              />
            </View>
          </View>
        ) : null}

        {/* Flattened Incoming Job Requests Section */}
        <View style={styles.sectionContainer}>
          <SectionHeader
            title="Incoming Job Requests"
            rightElement={
              <StatusBadge
                label={`${pendingLeads.length} New`}
                status={pendingLeads.length > 0 ? 'accent' : 'neutral'}
                size="sm"
              />
            }
          />

          {latestLead ? (
            <Card variant="elevated" padding="lg" style={styles.incomingJobCard}>
              <View style={styles.jobBadgeRow}>
                <StatusBadge
                  label={latestLead.category?.name || 'Service Request'}
                  status="accent"
                  size="sm"
                  showDot
                />
                <Text style={styles.jobAreaText}>Barangay Tinago</Text>
              </View>

              <Text style={styles.jobTitle} numberOfLines={2}>
                {latestLead.description}
              </Text>

              <View style={styles.jobMetaLine}>
                <Ionicons name="location-outline" size={14} color={Colors.textSecondary} />
                <Text style={styles.jobMetaText} numberOfLines={1}>
                  {latestLead.service_address}
                </Text>
              </View>

              <View style={styles.jobMetaLine}>
                <Ionicons name="person-outline" size={14} color={Colors.textSecondary} />
                <Text style={styles.jobMetaText} numberOfLines={1}>
                  {latestLead.seeker?.full_name || latestLead.seeker?.username || 'Barangay Resident'}
                </Text>
              </View>

              <Divider spacing={Spacing.md} />

              <Button
                title="Review Lead Details"
                variant="primary"
                size="sm"
                fullWidth
                onPress={() =>
                  router.push({
                    pathname: '/(worker)/request-details',
                    params: { requestId: latestLead.id },
                  })
                }
              />
            </Card>
          ) : (
            <EmptyState
              compact
              iconName="mail-open-outline"
              title="No Pending Leads"
              description="New repair requests from Barangay Tinago residents matching your trades will appear here."
              actionText="Open Job Orders"
              onActionPress={() => router.push('/(worker)/requests')}
            />
          )}
        </View>

        {/* Active & Scheduled Jobs (Flat Grouped List) */}
        <View style={styles.sectionContainer}>
          <SectionHeader
            title="Active & Scheduled Jobs"
            actionLabel={activeAssigned.length > 0 ? 'View All' : undefined}
            onActionPress={
              activeAssigned.length > 0 ? () => router.push('/(worker)/requests') : undefined
            }
          />

          {activeAssigned.length > 0 ? (
            <Card variant="grouped" padding="none">
              {activeAssigned.slice(0, 3).map((job, idx, list) => (
                <View key={job.id}>
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      router.push({
                        pathname: '/(worker)/request-details',
                        params: { requestId: job.id },
                      });
                    }}
                    style={({ pressed }) => [
                      styles.scheduleRow,
                      pressed && styles.scheduleRowPressed,
                    ]}
                  >
                    <View style={styles.scheduleInfo}>
                      <View style={styles.scheduleTopRow}>
                        <Text style={styles.scheduleClient} numberOfLines={1}>
                          {job.category?.name || 'Service'} •{' '}
                          {job.seeker?.full_name || job.seeker?.username || 'Resident'}
                        </Text>
                        <StatusBadge
                          label={SERVICE_REQUEST_STATUS_LABELS[job.status] || job.status}
                          status="accent"
                          size="sm"
                        />
                      </View>
                      <Text style={styles.scheduleJob} numberOfLines={1}>
                        {job.description}
                      </Text>
                      <Text style={styles.scheduleAddress} numberOfLines={1}>
                        {job.service_address}, Tinago
                        {job.preferred_schedule ? ` • ${job.preferred_schedule}` : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
                  </Pressable>
                  {idx < list.length - 1 ? <Divider insetLeft={Spacing.lg} /> : null}
                </View>
              ))}
            </Card>
          ) : (
            <EmptyState
              compact
              iconName="calendar-outline"
              title="No Active Jobs Yet"
              description="Accepted jobs and ongoing repairs in Barangay Tinago will appear here."
            />
          )}
        </View>
      </ScrollView>

      <NotificationCenterSheet
        visible={notifSheetVisible}
        onClose={() => setNotifSheetVisible(false)}
        notifications={notifications}
        onMarkAllRead={() => {
          if (!user?.id) return;
          setNotifications((prev) =>
            prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))
          );
          void markAllNotificationsRead(user.id);
        }}
        onPressNotification={(item) => {
          setNotifSheetVisible(false);
          if (!item.read_at) {
            setNotifications((prev) =>
              prev.map((n) =>
                n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n
              )
            );
            void markNotificationRead(item.id);
          }
          if (item.type === 'verification_update') {
            router.push('/(worker)/documents');
          } else if (item.request_id) {
            router.push({
              pathname: '/(worker)/request-details',
              params: { requestId: item.request_id },
            });
          } else {
            router.push('/(worker)/requests');
          }
        }}
      />

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    gap: Spacing.lg,
  },
  pressedFade: {
    opacity: 0.85,
  },
  heroBanner: {
    backgroundColor: Colors.heroDark,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    borderBottomLeftRadius: BorderRadius.xxl,
    borderBottomRightRadius: BorderRadius.xxl,
    borderCurve: 'continuous',
    gap: Spacing.md,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  workerProfileLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  workerProfileText: {
    flex: 1,
  },
  workerName: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
  },
  workerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  workerMetaText: {
    color: '#CBD5E1',
    fontSize: Typography.sizes.xs,
    flexShrink: 1,
  },
  heroActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  verificationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  verificationPillVerified: {
    backgroundColor: Colors.successLight,
  },
  verificationPillPending: {
    backgroundColor: Colors.warningLight,
  },
  verificationPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
  },
  verificationPillTextVerified: {
    color: Colors.successDark,
  },
  verificationPillTextPending: {
    color: Colors.warningDark,
  },
  heroBellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  heroBellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: Colors.heroDark,
  },
  heroBellBadgeText: {
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  availabilityToggleBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1,
  },
  availabilityOnline: {
    borderColor: 'rgba(18, 183, 106, 0.45)',
  },
  availabilityOffline: {
    borderColor: 'rgba(240, 68, 56, 0.35)',
  },
  toggleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  statusDotOnline: {
    backgroundColor: Colors.success,
  },
  statusDotOffline: {
    backgroundColor: Colors.error,
  },
  toggleTitle: {
    flex: 1,
    color: Colors.textInverse,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  toggleActionPill: {
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: 5,
  },
  toggleActionPillOnline: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  toggleActionPillOffline: {
    backgroundColor: Colors.accent,
  },
  toggleActionText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
  },
  availabilityErrorText: {
    color: '#FCA5A5',
    fontSize: Typography.sizes.xxs,
  },
  statsSection: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  statValue: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionContainer: {
    paddingHorizontal: Spacing.lg,
  },
  pendingBannerCard: {
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.xs + 2,
  },
  pendingBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  pendingBannerTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
  },
  pendingBannerBody: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 18,
  },
  pendingBannerBtn: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
  },
  incomingJobCard: {
    borderColor: Colors.accentBorder,
  },
  jobBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  jobAreaText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semibold,
  },
  jobTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.md,
    marginBottom: Spacing.xs,
  },
  jobMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginTop: 3,
  },
  jobMetaText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
  },
  scheduleRowPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  scheduleInfo: {
    flex: 1,
    gap: 2,
  },
  scheduleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: 2,
  },
  scheduleClient: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  scheduleJob: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  scheduleAddress: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 1,
  },
});
