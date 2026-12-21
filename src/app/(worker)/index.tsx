import React, { useState, useCallback, useEffect } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { StatusBadge, Button, Avatar, NotificationCenterSheet, ToastBanner } from '@/components';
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
      fetchStats();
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
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={fetchStats}
            tintColor={Colors.accent}
          />
        }
      >
        {/* Worker Hero Header */}
        <View style={styles.heroBanner}>
          <View style={styles.heroTopRow}>
            <View style={styles.statusIndicatorRow}>
              <View
                style={[
                  styles.statusLightDot,
                  isAvailable ? styles.statusLightOnline : styles.statusLightOffline,
                ]}
              />
              <Text style={styles.statusText}>
                {isAvailable ? 'Online • Accepting Tinago Jobs' : 'Offline • Unavailable'}
              </Text>
            </View>

            <View style={styles.heroTopRight}>
              <View
                style={[
                  styles.verificationPill,
                  isVerified ? styles.verificationPillVerified : styles.verificationPillPending,
                ]}
              >
                <Ionicons
                  name={isVerified ? 'shield-checkmark' : 'time-outline'}
                  size={13}
                  color={isVerified ? Colors.successDark : Colors.warningDark}
                />
                <Text
                  style={[
                    styles.verificationPillText,
                    isVerified ? styles.verificationPillTextVerified : styles.verificationPillTextPending,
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
                onPress={() => {
                  void loadNotifications();
                  setNotifSheetVisible(true);
                }}
                style={styles.heroBellBtn}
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

          <View style={styles.workerProfileRow}>
            <Avatar name={workerDisplayName} size="lg" isVerified={isVerified} />
            <View style={styles.workerProfileText}>
              <Text style={styles.workerRoleTag}>
                {isVerified ? 'Barangay Verified Worker' : 'Pending Barangay Verification'}
              </Text>
              <Text style={styles.workerName}>{workerDisplayName}</Text>
              <Text style={styles.workerTrade}>
                {workerProfile?.service_area || 'Barangay Tinago, Cebu City'}
                {ratingSummary.averageRating !== null
                  ? ` • ★ ${ratingSummary.averageRating.toFixed(1)} (${ratingSummary.reviewCount})`
                  : ''}
              </Text>
            </View>
          </View>

          {/* Online/Offline Toggle Button */}
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: isAvailable, busy: togglingAvailability }}
            disabled={togglingAvailability}
            onPress={handleToggleAvailability}
            style={[
              styles.availabilityToggleBar,
              isAvailable ? styles.availabilityOnline : styles.availabilityOffline,
            ]}
          >
            <View style={styles.toggleLeft}>
              <Ionicons
                name={isAvailable ? 'radio-button-on' : 'radio-button-off'}
                size={18}
                color={isAvailable ? Colors.success : Colors.textSecondary}
              />
              <Text style={styles.toggleTitle}>
                {isAvailable ? 'You are Available for Dispatch' : 'You are currently Offline'}
              </Text>
            </View>
            <Text style={styles.toggleActionText}>
              {isAvailable ? 'Go Offline' : 'Go Online'}
            </Text>
          </Pressable>

          {availabilityError ? (
            <Text style={styles.availabilityErrorText}>{availabilityError}</Text>
          ) : null}
        </View>

        {/* Stats Grid (100% live from Supabase service_requests) */}
        <View style={styles.statsSection}>
          <Pressable
            style={styles.statCard}
            onPress={() => router.push('/(worker)/requests')}
          >
            <Text style={styles.statValue}>{completedJobs.length}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </Pressable>
          <Pressable
            style={styles.statCard}
            onPress={() => router.push('/(worker)/requests')}
          >
            <Text style={[styles.statValue, { color: Colors.successDark }]}>
              {activeAssigned.length}
            </Text>
            <Text style={styles.statLabel}>Assigned</Text>
          </Pressable>
          <Pressable
            style={styles.statCard}
            onPress={() => router.push('/(worker)/requests')}
          >
            <Text style={[styles.statValue, { color: Colors.accent }]}>
              {pendingLeads.length}
            </Text>
            <Text style={styles.statLabel}>New Leads</Text>
          </Pressable>
        </View>

        {/* Pending Verification Notice Banner */}
        {!isVerified ? (
          <View style={styles.pendingBannerWrap}>
            <View style={styles.pendingBannerCard}>
              <View style={styles.pendingBannerHeader}>
                <Ionicons name="shield-half-outline" size={20} color={Colors.warningDark} />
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
                  ? 'All 4 clearances uploaded! Your application is now waiting for Barangay Tinago Admin approval.'
                  : `Upload your 4 required clearances (${docProgress.uploaded}/4 uploaded: Police, NBI, Residency, Valid ID) so Barangay Tinago Admins can verify your account.`}
              </Text>
              <Button
                title={
                  docProgress.allUploaded
                    ? `View Verification Documents (${docProgress.uploaded}/4)`
                    : `Upload 4 Documents (${docProgress.uploaded}/4)`
                }
                variant="primary"
                size="sm"
                onPress={() => router.push('/(worker)/documents')}
                style={styles.pendingBannerBtn}
              />
            </View>
          </View>
        ) : null}

        {/* Incoming Job Opportunity Card */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>Incoming Job Requests</Text>
            <StatusBadge
              label={`${pendingLeads.length} New Lead${pendingLeads.length === 1 ? '' : 's'}`}
              status={pendingLeads.length > 0 ? 'accent' : 'neutral'}
              size="sm"
            />
          </View>

          {latestLead ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(worker)/request-details',
                  params: { requestId: latestLead.id },
                })
              }
              style={({ pressed }) => [
                styles.incomingJobCard,
                pressed && { opacity: 0.95 },
              ]}
            >
              <View style={styles.jobBadgeRow}>
                <StatusBadge
                  label={latestLead.category?.name || 'Live Service Request'}
                  status="accent"
                  size="sm"
                  showDot
                />
                <Text style={styles.jobDistanceText}>Barangay Tinago</Text>
              </View>

              <Text style={styles.jobTitle} numberOfLines={2}>
                {latestLead.description}
              </Text>
              <Text style={styles.jobLocation}>
                <Ionicons name="location-outline" size={13} color={Colors.textSecondary} />{' '}
                {latestLead.service_address}
              </Text>
              <Text style={styles.jobNotes} numberOfLines={1}>
                Client: {latestLead.seeker?.full_name || latestLead.seeker?.username || 'Barangay Resident'}
              </Text>

              <View style={styles.jobDivider} />

              <View style={styles.jobActionButtons}>
                <Button
                  title="Review Lead Details"
                  variant="primary"
                  size="sm"
                  onPress={() =>
                    router.push({
                      pathname: '/(worker)/request-details',
                      params: { requestId: latestLead.id },
                    })
                  }
                  style={styles.actionBtnFull}
                />
              </View>
            </Pressable>
          ) : (
            <View style={styles.noLeadsBox}>
              <Ionicons name="mail-open-outline" size={32} color={Colors.textTertiary} />
              <Text style={styles.noLeadsTitle}>No Pending Leads</Text>
              <Text style={styles.noLeadsText}>
                When Barangay Tinago residents submit repair requests matching your services, they will appear here.
              </Text>
              <Button
                title="Open Job Orders"
                variant="outline"
                size="sm"
                onPress={() => router.push('/(worker)/requests')}
                style={styles.noLeadsButton}
              />
            </View>
          )}
        </View>

        {/* Active & Assigned Jobs (100% live from Supabase) */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>Active & Scheduled Jobs</Text>
            {activeAssigned.length > 0 ? (
              <Pressable onPress={() => router.push('/(worker)/requests')}>
                <Text style={styles.viewAllLink}>View All</Text>
              </Pressable>
            ) : null}
          </View>

          {activeAssigned.length > 0 ? (
            <View style={styles.activeJobsList}>
              {activeAssigned.slice(0, 3).map((job) => (
                <Pressable
                  key={job.id}
                  onPress={() =>
                    router.push({
                      pathname: '/(worker)/request-details',
                      params: { requestId: job.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.scheduleCard,
                    pressed && { opacity: 0.92 },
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
              ))}
            </View>
          ) : (
            <View style={styles.noLeadsBox}>
              <Ionicons name="calendar-outline" size={28} color={Colors.textTertiary} />
              <Text style={styles.noLeadsTitle}>No Active Jobs Yet</Text>
              <Text style={styles.noLeadsText}>
                Accepted jobs and ongoing repairs in Barangay Tinago will appear here.
              </Text>
            </View>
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
  viewAllLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  activeJobsList: {
    gap: Spacing.sm,
  },
  scheduleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: 2,
  },
  scrollContent: {
    paddingBottom: Spacing.huge,
  },
  heroBanner: {
    backgroundColor: Colors.heroDark,
    paddingTop: 52,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.huge,
    borderBottomLeftRadius: BorderRadius.xxl,
    borderBottomRightRadius: BorderRadius.xxl,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  statusIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  statusLightDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLightOnline: {
    backgroundColor: Colors.success,
  },
  statusLightOffline: {
    backgroundColor: Colors.error,
  },
  statusText: {
    color: '#CBD5E1',
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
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
  availabilityErrorText: {
    color: '#FCA5A5',
    fontSize: Typography.sizes.xxs,
    marginTop: Spacing.xs,
  },
  pendingBannerWrap: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  pendingBannerCard: {
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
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
    backgroundColor: Colors.surface,
  },
  workerProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  workerProfileText: {
    flex: 1,
  },
  workerRoleTag: {
    color: '#94A3B8',
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  workerName: {
    color: Colors.surface,
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    marginTop: 2,
  },
  workerTrade: {
    color: '#CBD5E1',
    fontSize: Typography.sizes.xs,
    marginTop: 2,
  },
  availabilityToggleBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  availabilityOnline: {
    borderColor: 'rgba(18, 183, 106, 0.4)',
  },
  availabilityOffline: {
    borderColor: 'rgba(240, 68, 56, 0.3)',
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  toggleTitle: {
    color: Colors.surface,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
  },
  toggleActionText: {
    color: Colors.surface,
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    textDecorationLine: 'underline',
  },
  statsSection: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: -24,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  statLabel: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionContainer: {
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  incomingJobCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1.5,
    borderColor: Colors.accentBorder,
    ...Shadows.card,
  },
  jobBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  jobDistanceText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.accent,
    fontWeight: Typography.weights.bold,
  },
  jobTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  jobLocation: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginVertical: 4,
  },
  jobNotes: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    backgroundColor: Colors.surfaceSecondary,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginVertical: Spacing.xs,
    lineHeight: 18,
  },
  jobDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.sm,
  },
  jobActionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  actionBtnFull: {
    width: '100%',
  },
  noLeadsBox: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  noLeadsTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.sm,
  },
  noLeadsText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  noLeadsButton: {
    minWidth: 160,
  },
  scheduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  scheduleTimeBox: {
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  scheduleTimeHour: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  scheduleTimePeriod: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semibold,
  },
  scheduleInfo: {
    flex: 1,
  },
  scheduleClient: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  scheduleJob: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  scheduleAddress: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  heroTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  heroBellBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  heroBellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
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
  },
});
