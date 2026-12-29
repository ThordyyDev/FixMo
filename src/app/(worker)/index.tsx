import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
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
  AnimatedProgressBar,
  Avatar,
  EmptyState,
  ImageLightboxModal,
  NotificationCenterSheet,
  PulseBeacon,
  QuickProfileData,
  QuickProfileSheet,
  RecentReviewsSheet,
  ScalePressable,
  SectionHeader,
  StaggerReveal,
  StatusBadge,
  ToastBanner,
} from '@/components';
import { useFloatingTabClearance } from '@/hooks';
import { resolveDiagnosticImageUri } from '@/utils';
import { hapticLight, hapticSelection } from '@/utils/haptics';
import {
  formatTinagoAddress,
  getServiceRequestProgress,
  getWorkerServiceRequests,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { isRequestChatVisible } from '@/services/messages';
import { Coordinates, resolveFallbackTinagoCoords } from '@/services/location';
import { getWorkerProfile, updateWorkerProfile } from '@/services/workerProfile';
import { countUploadedWorkerDocuments } from '@/services/workerDocuments';
import { getWorkerServices } from '@/services/workerServices';
import { getReviewsForWorker } from '@/services/reviews';
import {
  getUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToUserNotifications,
} from '@/services/notifications';
import {
  AppNotification,
  ServiceRequest,
  WorkerProfile,
  WorkerRatingSummary,
  WorkerReview,
} from '@/types';

function getCategoryAccent(categoryName?: string | null): {
  stripe: string;
  bg: string;
  border: string;
  text: string;
} {
  const lower = (categoryName || '').toLowerCase();
  if (lower.includes('plumb')) {
    return {
      stripe: Colors.categoryPlumbingText,
      bg: Colors.categoryPlumbingBg,
      border: Colors.categoryPlumbingBorder,
      text: Colors.categoryPlumbingText,
    };
  }
  if (lower.includes('electr')) {
    return {
      stripe: Colors.categoryElectricalText,
      bg: Colors.categoryElectricalBg,
      border: Colors.categoryElectricalBorder,
      text: Colors.categoryElectricalText,
    };
  }
  if (lower.includes('carpent') || lower.includes('wood')) {
    return {
      stripe: Colors.categoryCarpentryText,
      bg: Colors.categoryCarpentryBg,
      border: Colors.categoryCarpentryBorder,
      text: Colors.categoryCarpentryText,
    };
  }
  if (lower.includes('applianc') || lower.includes('aircon') || lower.includes('ac')) {
    return {
      stripe: Colors.categoryApplianceText,
      bg: Colors.categoryApplianceBg,
      border: Colors.categoryApplianceBorder,
      text: Colors.categoryApplianceText,
    };
  }
  return {
    stripe: Colors.categoryGeneralText,
    bg: Colors.categoryGeneralBg,
    border: Colors.categoryGeneralBorder,
    text: Colors.categoryGeneralText,
  };
}

function formatShortSchedule(isoString?: string | null): string | null {
  if (!isoString) return null;
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export default function WorkerDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomClearance = useFloatingTabClearance({ hasFabOverhang: false });
  const { user, profile } = useAuth();

  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [servicesCount, setServicesCount] = useState<number>(0);
  const [isAvailable, setIsAvailable] = useState(true);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [ratingSummary, setRatingSummary] = useState<WorkerRatingSummary>({
    averageRating: null,
    reviewCount: 0,
  });
  const [reviews, setReviews] = useState<WorkerReview[]>([]);
  const [reviewsSheetVisible, setReviewsSheetVisible] = useState(false);
  const [quickProfileTarget, setQuickProfileTarget] = useState<{
    profile: QuickProfileData;
    requestId: string;
    canMessage: boolean;
    coords: Coordinates;
  } | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ uri: string; title: string } | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifSheetVisible, setNotifSheetVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await getUserNotifications(user.id);
    if (isMountedRef.current) {
      setNotifications(data);
    }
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
      const [reqRes, wpRes, revRes, svcRes] = await Promise.all([
        getWorkerServiceRequests(userId),
        getWorkerProfile(userId),
        getReviewsForWorker(userId),
        getWorkerServices(userId),
      ]);
      if (!isMountedRef.current) return;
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
        setReviews(revRes.data);
      }
      if (!svcRes.error) {
        setServicesCount(svcRes.data.length);
      }
      void loadNotifications();
    } catch {
      // non-fatal for dashboard overview
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [user, loadNotifications]);

  const handleToggleAvailability = async () => {
    if (!user?.id || togglingAvailability || !isVerified) return;
    hapticLight();
    setAvailabilityError(null);
    const nextAvailable = !isAvailable;
    setIsAvailable(nextAvailable);
    setTogglingAvailability(true);

    try {
      const { error } = await updateWorkerProfile(user.id, {
        availability_status: nextAvailable ? 'available' : 'unavailable',
      });
      if (!isMountedRef.current) return;
      if (error) {
        setIsAvailable(!nextAvailable);
        setAvailabilityError(error.message);
      } else {
        setToastMessage(
          nextAvailable
            ? 'You are now Online — accepting Tinago jobs'
            : 'You are now Offline — dispatch paused'
        );
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setIsAvailable(!nextAvailable);
      const msg = err instanceof Error ? err.message : 'Unable to update availability.';
      setAvailabilityError(msg);
    } finally {
      if (isMountedRef.current) {
        setTogglingAvailability(false);
      }
    }
  };

  useFocusEffect(
    useCallback(() => {
      isMountedRef.current = true;
      void fetchStats();
      return () => {
        isMountedRef.current = false;
      };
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

  const openClientQuickProfile = useCallback((req: ServiceRequest) => {
    hapticSelection();
    const clientName = req.seeker?.full_name || req.seeker?.username || 'Barangay Resident';
    const coords: Coordinates =
      req.service_latitude && req.service_longitude
        ? { latitude: req.service_latitude, longitude: req.service_longitude }
        : resolveFallbackTinagoCoords(req.service_address);
    setQuickProfileTarget({
      profile: {
        role: 'client',
        name: clientName,
        subtitle: req.seeker?.username
          ? `@${req.seeker.username}`
          : 'Barangay Tinago Resident',
        avatarUrl: req.seeker?.avatar_url ?? null,
        phone: req.seeker?.phone ?? null,
        address: formatTinagoAddress(req.service_address),
      },
      requestId: req.id,
      canMessage: isRequestChatVisible(req.status),
      coords,
    });
  }, []);

  const avatarSource = profile?.avatar_url ? { uri: profile.avatar_url } : undefined;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={fetchStats}
            tintColor={WorkerTheme.accent}
          />
        }
      >
        {/* V3.6 Distinct Bright Operational Top Bar */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top, Spacing.md) + Spacing.sm },
          ]}
        >
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Open worker profile"
            haptic="selection"
            onPress={() => router.push('/(worker)/profile')}
            style={styles.workerProfileTouch}
            contentStyle={styles.workerProfileLeft}
          >
            <Avatar
              name={workerDisplayName}
              source={avatarSource}
              size="md"
              isVerified={isVerified}
            />
            <View style={styles.workerProfileText}>
              <Text style={styles.workerName} numberOfLines={1}>
                {workerDisplayName}
              </Text>
              <View style={styles.workerMetaRow}>
                <Ionicons name="location-outline" size={12} color={Colors.textSecondary} />
                <Text style={styles.workerMetaText} numberOfLines={1}>
                  {workerProfile?.service_area || 'Barangay Tinago'}
                </Text>
              </View>
            </View>
          </ScalePressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open worker notifications"
            hitSlop={8}
            onPress={() => {
              hapticSelection();
              void loadNotifications();
              setNotifSheetVisible(true);
            }}
            style={({ pressed }) => [styles.topBellBtn, pressed && styles.pressedFade]}
          >
            <Ionicons name="notifications-outline" size={20} color={Colors.textPrimary} />
            {unreadNotifCount > 0 ? (
              <View style={styles.topBellBadge}>
                <Text style={styles.topBellBadgeText}>
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* V3.6 Inset Dark-Slate Live Duty Hero Card */}
        <View style={styles.dutyCardWrap}>
          <View
            style={[
              styles.dutyHeroCard,
              isVerified && isAvailable ? styles.dutyHeroCardOnline : styles.dutyHeroCardOffline,
            ]}
          >
            <View style={styles.dutyTopRow}>
              <View style={styles.dutyStatusLeft}>
                <PulseBeacon
                  tone={
                    !isVerified
                      ? verificationStatus === 'rejected' || verificationStatus === 'suspended'
                        ? 'error'
                        : 'warning'
                      : isAvailable
                      ? 'success'
                      : 'error'
                  }
                  size={9}
                  active={isVerified && isAvailable}
                  accessibilityLabel={
                    !isVerified
                      ? 'Verification required before going live'
                      : isAvailable
                      ? 'Online status active'
                      : 'Offline status'
                  }
                />
                <View style={styles.dutyTextWrap}>
                  <Text style={styles.dutyTitle} numberOfLines={1}>
                    {!isVerified
                      ? verificationStatus === 'rejected'
                        ? 'Verification Rejected'
                        : verificationStatus === 'suspended'
                        ? 'Account Suspended'
                        : 'Hidden Until Verified'
                      : isAvailable
                      ? 'Online — Accepting Jobs'
                      : 'Offline — Paused'}
                  </Text>
                  <Text style={styles.dutySubtitle} numberOfLines={2}>
                    {!isVerified
                      ? verificationStatus === 'rejected'
                        ? 'Review admin feedback and re-upload your clearances'
                        : verificationStatus === 'suspended'
                        ? 'Contact the Barangay Tinago Hall Helpdesk'
                        : docProgress.allUploaded
                        ? 'All 4 clearances uploaded • Waiting for Admin approval'
                        : 'Complete your 4 Barangay clearances to receive jobs'
                      : isAvailable
                      ? 'Dispatch live • Visible in Barangay Tinago'
                      : 'Switch online to receive new leads'}
                  </Text>
                </View>
              </View>

              {isVerified ? (
                <ScalePressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: isAvailable, busy: togglingAvailability }}
                  accessibilityLabel={isAvailable ? 'Switch to Offline' : 'Switch to Online'}
                  disabled={togglingAvailability}
                  haptic="light"
                  onPress={() => void handleToggleAvailability()}
                  contentStyle={[
                    styles.dutyToggleBtn,
                    isAvailable ? styles.dutyToggleBtnOnline : styles.dutyToggleBtnOffline,
                  ]}
                >
                  <Text style={styles.dutyToggleText}>
                    {isAvailable ? 'Go Offline' : 'Go Online'}
                  </Text>
                </ScalePressable>
              ) : (
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="Complete Verification"
                  haptic="selection"
                  onPress={() => router.push('/(worker)/documents')}
                  contentStyle={[styles.dutyToggleBtn, styles.dutyToggleBtnOffline]}
                >
                  <Text style={styles.dutyToggleText}>Complete Verification</Text>
                </ScalePressable>
              )}
            </View>

            <View style={styles.dutyDivider} />

            <View style={styles.dutyMetaRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open verification documents"
                hitSlop={6}
                onPress={() => {
                  hapticSelection();
                  router.push('/(worker)/documents');
                }}
                style={({ pressed }) => [
                  styles.dutyMetaPill,
                  isVerified ? styles.dutyMetaPillVerified : styles.dutyMetaPillPending,
                  pressed && styles.pressedFade,
                ]}
              >
                <Ionicons
                  name={isVerified ? 'shield-checkmark' : 'time-outline'}
                  size={12}
                  color={isVerified ? '#6CE9A6' : '#FDE68A'}
                />
                <Text
                  style={[
                    styles.dutyMetaPillText,
                    isVerified ? styles.dutyMetaTextVerified : styles.dutyMetaTextPending,
                  ]}
                >
                  {isVerified
                    ? 'Verified Worker'
                    : verificationStatus === 'rejected'
                    ? 'Action Needed'
                    : verificationStatus === 'suspended'
                    ? 'Suspended'
                    : 'Pending Review'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View recent resident reviews"
                hitSlop={6}
                onPress={() => {
                  hapticSelection();
                  setReviewsSheetVisible(true);
                  if (user?.id) {
                    void getReviewsForWorker(user.id).then((res) => {
                      if (!res.error && isMountedRef.current) {
                        setReviews(res.data);
                        setRatingSummary(res.summary);
                      }
                    });
                  }
                }}
                style={({ pressed }) => [
                  styles.dutyRatingPill,
                  pressed && styles.pressedFade,
                ]}
              >
                <Ionicons name="star" size={12} color={Colors.warning} />
                <Text style={styles.dutyRatingText}>
                  {ratingSummary.averageRating !== null
                    ? `${ratingSummary.averageRating.toFixed(1)} (${ratingSummary.reviewCount})`
                    : 'New Worker'}
                </Text>
              </Pressable>
            </View>
          </View>

          {availabilityError ? (
            <Text style={styles.availabilityErrorText}>{availabilityError}</Text>
          ) : null}
        </View>

        {/* Precision Bento KPI Strip (3 Workbench Tiles with Top Accent Bars) */}
        <View style={styles.statsSection}>
          <StaggerReveal index={0} style={styles.kpiCell}>
            <ScalePressable
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="selection"
              onPress={() =>
                router.push({ pathname: '/(worker)/requests', params: { tab: 'completed' } })
              }
              contentStyle={styles.kpiCard}
            >
              <View style={[styles.kpiTopAccent, { backgroundColor: WorkerTheme.accentBright }]} />
              <View style={[styles.kpiIconBadge, { backgroundColor: WorkerTheme.accentLight }]}>
                <Ionicons name="checkmark-done-outline" size={18} color={WorkerTheme.accent} />
              </View>
              <Text style={[styles.kpiValue, { color: WorkerTheme.accent }]} numberOfLines={1}>
                {completedJobs.length}
              </Text>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                Completed
              </Text>
            </ScalePressable>
          </StaggerReveal>

          <StaggerReveal index={1} style={styles.kpiCell}>
            <ScalePressable
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="selection"
              onPress={() =>
                router.push({ pathname: '/(worker)/requests', params: { tab: 'assigned' } })
              }
              contentStyle={styles.kpiCard}
            >
              <View style={[styles.kpiTopAccent, { backgroundColor: WorkerTheme.headerBg }]} />
              <View style={[styles.kpiIconBadge, { backgroundColor: WorkerTheme.canvas }]}>
                <Ionicons name="construct-outline" size={18} color={WorkerTheme.headerBg} />
              </View>
              <Text style={styles.kpiValue} numberOfLines={1}>
                {activeAssigned.length}
              </Text>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                Assigned
              </Text>
            </ScalePressable>
          </StaggerReveal>

          <StaggerReveal index={2} style={styles.kpiCell}>
            <ScalePressable
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="selection"
              onPress={() =>
                router.push({ pathname: '/(worker)/requests', params: { tab: 'leads' } })
              }
              contentStyle={styles.kpiCard}
            >
              <View style={[styles.kpiTopAccent, { backgroundColor: WorkerTheme.leadAccent }]} />
              <View style={[styles.kpiIconBadge, { backgroundColor: WorkerTheme.leadLight }]}>
                <Ionicons name="flash-outline" size={18} color={WorkerTheme.leadAccent} />
              </View>
              <Text style={[styles.kpiValue, { color: WorkerTheme.leadAccent }]} numberOfLines={1}>
                {pendingLeads.length}
              </Text>
              <Text style={styles.kpiLabel} numberOfLines={1}>
                New Leads
              </Text>
            </ScalePressable>
          </StaggerReveal>
        </View>

        {/* Technician Quick Tools Bento Row (2 Compact Cards) */}
        <View style={styles.toolsRow}>
          <StaggerReveal index={3} style={styles.toolCell}>
            <ScalePressable
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="selection"
              onPress={() => router.push('/(worker)/profile')}
              contentStyle={styles.toolCard}
            >
              <View style={styles.toolTopRow}>
                <View style={[styles.toolIconBadge, { backgroundColor: WorkerTheme.headerBg }]}>
                  <Ionicons name="briefcase-outline" size={17} color={WorkerTheme.accentBright} />
                </View>
                <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
              </View>
              <Text style={styles.toolTitle} numberOfLines={1}>
                My Services
              </Text>
              <Text style={styles.toolSubtitle} numberOfLines={1}>
                {servicesCount === 0
                  ? 'Add your trades'
                  : `${servicesCount} Active ${servicesCount === 1 ? 'Trade' : 'Trades'}`}
              </Text>
            </ScalePressable>
          </StaggerReveal>

          <StaggerReveal index={4} style={styles.toolCell}>
            <ScalePressable
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="selection"
              onPress={() => router.push('/(worker)/documents')}
              contentStyle={styles.toolCard}
            >
              <View style={styles.toolTopRow}>
                <View
                  style={[
                    styles.toolIconBadge,
                    {
                      backgroundColor: docProgress.allUploaded
                        ? WorkerTheme.accentLight
                        : WorkerTheme.leadLight,
                    },
                  ]}
                >
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={18}
                    color={
                      docProgress.allUploaded ? WorkerTheme.accent : WorkerTheme.leadAccent
                    }
                  />
                </View>
                <Text style={styles.toolCountPill}>
                  {docProgress.uploaded}/{docProgress.total} Docs
                </Text>
              </View>
              <Text style={styles.toolTitle} numberOfLines={1}>
                Verification
              </Text>
              <AnimatedProgressBar
                progress={docProgress.uploaded / docProgress.total}
                height={6}
                fillColor={WorkerTheme.accent}
                style={styles.toolProgress}
                accessibilityLabel={`Verification documents ${docProgress.uploaded} of ${docProgress.total}`}
              />
            </ScalePressable>
          </StaggerReveal>
        </View>

        {/* Pending Verification Notice Banner */}
        {!isVerified ? (
          <StaggerReveal index={5} style={styles.sectionContainer}>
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
              <ScalePressable
                pressedScale={MotionScalePress.pressedScale}
                haptic="selection"
                onPress={() => router.push('/(worker)/documents')}
                style={styles.pendingBannerBtn}
                contentStyle={styles.pendingBannerCta}
              >
                <Ionicons name="cloud-upload-outline" size={15} color={Colors.textInverse} />
                <Text style={styles.pendingBannerCtaText}>
                  {docProgress.allUploaded
                    ? `View Documents (${docProgress.uploaded}/4)`
                    : `Upload Documents (${docProgress.uploaded}/4)`}
                </Text>
              </ScalePressable>
            </View>
          </StaggerReveal>
        ) : null}

        {/* Rich Actionable Incoming Leads Feed */}
        <View style={styles.sectionContainer}>
          <SectionHeader
            title="Incoming Job Requests"
            accentScheme="worker"
            actionLabel={pendingLeads.length > 1 ? 'See All' : undefined}
            onActionPress={
              pendingLeads.length > 1
                ? () =>
                    router.push({ pathname: '/(worker)/requests', params: { tab: 'leads' } })
                : undefined
            }
            rightElement={
              pendingLeads.length <= 1 ? (
                <StatusBadge
                  label={`${pendingLeads.length} New`}
                  status={pendingLeads.length > 0 ? 'warning' : 'neutral'}
                  accentScheme="worker"
                  size="sm"
                />
              ) : undefined
            }
          />

          {pendingLeads.length > 0 ? (
            <View style={styles.cardsStack}>
              {pendingLeads.slice(0, 3).map((lead, idx) => {
                const catAccent = getCategoryAccent(lead.category?.name);
                const seekerName =
                  lead.seeker?.full_name || lead.seeker?.username || 'Barangay Resident';
                const scheduleLabel = formatShortSchedule(lead.preferred_schedule);
                const jobCode = `#REQ-${lead.id.slice(0, 8).toUpperCase()}`;
                const leadPhotoUri = resolveDiagnosticImageUri(lead.image_path);

                return (
                  <StaggerReveal key={lead.id} index={idx}>
                    <ScalePressable
                      pressedScale={MotionScalePress.cardPressedScale}
                      haptic="selection"
                      onPress={() =>
                        router.push({
                          pathname: '/(worker)/request-details',
                          params: { requestId: lead.id },
                        })
                      }
                      contentStyle={styles.leadCard}
                    >
                      <View
                        style={[
                          styles.leadAccentStripe,
                          { backgroundColor: WorkerTheme.leadAccent },
                        ]}
                      />
                      <View style={styles.leadBody}>
                        <View style={styles.leadTopRow}>
                          <View style={styles.leadTopLeft}>
                            <View
                              style={[
                                styles.categoryPill,
                                {
                                  backgroundColor: catAccent.bg,
                                  borderColor: catAccent.border,
                                },
                              ]}
                            >
                              <Text
                                style={[styles.categoryPillText, { color: catAccent.text }]}
                                numberOfLines={1}
                              >
                                {lead.category?.name || 'Service Request'}
                              </Text>
                            </View>
                          </View>

                          {lead.image_path ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Preview diagnostic photo"
                              hitSlop={6}
                              onPress={(e) => {
                                e?.stopPropagation?.();
                                if (leadPhotoUri) {
                                  hapticSelection();
                                  setPreviewPhoto({
                                    uri: leadPhotoUri,
                                    title: lead.category?.name || 'Diagnostic Photo',
                                  });
                                } else {
                                  router.push({
                                    pathname: '/(worker)/request-details',
                                    params: { requestId: lead.id },
                                  });
                                }
                              }}
                              style={({ pressed }) => [
                                styles.photoAttachBadge,
                                pressed && styles.pressedFade,
                              ]}
                            >
                              <Ionicons name="image-outline" size={12} color={WorkerTheme.accent} />
                              <Text style={styles.photoAttachText}>Photo</Text>
                            </Pressable>
                          ) : null}
                        </View>

                        <Text style={styles.leadDescription} numberOfLines={2}>
                          {lead.description}
                        </Text>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`View ${seekerName} quick info`}
                          hitSlop={4}
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            openClientQuickProfile(lead);
                          }}
                          style={({ pressed }) => [
                            styles.leadSeekerRow,
                            pressed && styles.pressedFade,
                          ]}
                        >
                          <Avatar
                            name={seekerName}
                            source={
                              lead.seeker?.avatar_url
                                ? { uri: lead.seeker.avatar_url }
                                : undefined
                            }
                            size="sm"
                          />
                          <View style={styles.leadSeekerMeta}>
                            <Text style={styles.leadSeekerName} numberOfLines={1}>
                              {seekerName}
                            </Text>
                            <Text style={styles.leadAddressText} numberOfLines={1}>
                              {jobCode} • {formatTinagoAddress(lead.service_address)}
                            </Text>
                          </View>
                        </Pressable>

                        {scheduleLabel ? (
                          <View style={styles.leadScheduleRow}>
                            <Ionicons
                              name="calendar-outline"
                              size={13}
                              color={Colors.textSecondary}
                            />
                            <Text style={styles.leadScheduleText} numberOfLines={1}>
                              Preferred: {scheduleLabel}
                            </Text>
                          </View>
                        ) : null}

                        <View style={styles.leadDispatchCta}>
                          <Text style={styles.leadDispatchCtaText}>Review Lead & Dispatch</Text>
                        </View>
                      </View>
                    </ScalePressable>
                  </StaggerReveal>
                );
              })}
            </View>
          ) : (
            <EmptyState
              compact
              accentScheme="worker"
              iconName="mail-open-outline"
              title="No Pending Leads"
              description="New repair requests from Barangay Tinago residents matching your trades will appear here."
              actionText="Open Job Orders"
              onActionPress={() => router.push('/(worker)/requests')}
            />
          )}
        </View>

        {/* Active & Scheduled Jobs Section */}
        <View style={styles.sectionContainer}>
          <SectionHeader
            title="Active & Scheduled Jobs"
            accentScheme="worker"
            actionLabel={activeAssigned.length > 0 ? 'View All' : undefined}
            onActionPress={
              activeAssigned.length > 0
                ? () =>
                    router.push({ pathname: '/(worker)/requests', params: { tab: 'assigned' } })
                : undefined
            }
          />

          {activeAssigned.length > 0 ? (
            <View style={styles.cardsStack}>
              {activeAssigned.slice(0, 3).map((job, idx) => {
                const seekerName =
                  job.seeker?.full_name || job.seeker?.username || 'Resident';
                const progress = getServiceRequestProgress(job.status);

                return (
                  <StaggerReveal key={job.id} index={idx}>
                    <ScalePressable
                      pressedScale={MotionScalePress.cardPressedScale}
                      haptic="selection"
                      onPress={() =>
                        router.push({
                          pathname: '/(worker)/request-details',
                          params: { requestId: job.id },
                        })
                      }
                      contentStyle={styles.activeJobCard}
                    >
                      <View
                        style={[
                          styles.leadAccentStripe,
                          { backgroundColor: WorkerTheme.accentBright },
                        ]}
                      />
                      <View style={styles.activeJobInner}>
                        <View style={styles.activeJobTopRow}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`View ${seekerName} quick info`}
                            hitSlop={4}
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              openClientQuickProfile(job);
                            }}
                            style={({ pressed }) => [
                              styles.activeJobSeekerLeft,
                              pressed && styles.pressedFade,
                            ]}
                          >
                            <Avatar
                              name={seekerName}
                              source={
                                job.seeker?.avatar_url
                                  ? { uri: job.seeker.avatar_url }
                                  : undefined
                              }
                              size="sm"
                            />
                            <View style={styles.activeJobTextWrap}>
                              <Text style={styles.activeJobClient} numberOfLines={1}>
                                {job.category?.name || 'Service'} • {seekerName}
                              </Text>
                              <Text style={styles.activeJobCode} numberOfLines={1}>
                                #REQ-{job.id.slice(0, 8).toUpperCase()} • {job.description}
                              </Text>
                            </View>
                          </Pressable>

                          <View style={styles.activeStatusWrap}>
                            <PulseBeacon tone="success" size={7} active />
                            <StatusBadge
                              label={SERVICE_REQUEST_STATUS_LABELS[job.status] || job.status}
                              status="success"
                              accentScheme="worker"
                              size="sm"
                            />
                          </View>
                        </View>

                        <View style={styles.activeJobProgressWrap}>
                          <AnimatedProgressBar
                            progress={progress}
                            height={6}
                            fillColor={WorkerTheme.accent}
                            accessibilityLabel={`Job progress ${Math.round(progress * 100)}%`}
                          />
                        </View>

                        <View style={styles.activeJobBottomRow}>
                          <View style={styles.activeJobAddressWrap}>
                            <Ionicons
                              name="location-outline"
                              size={13}
                              color={Colors.textTertiary}
                            />
                            <Text style={styles.activeJobAddress} numberOfLines={1}>
                              {formatTinagoAddress(job.service_address)}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={WorkerTheme.accent} />
                        </View>
                      </View>
                    </ScalePressable>
                  </StaggerReveal>
                );
              })}
            </View>
          ) : (
            <EmptyState
              compact
              accentScheme="worker"
              iconName="calendar-outline"
              title="No Active Jobs Yet"
              description="Accepted jobs and ongoing repairs in Barangay Tinago will appear here."
            />
          )}
        </View>
      </ScrollView>

      <NotificationCenterSheet
        visible={notifSheetVisible}
        accentScheme="worker"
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

      <RecentReviewsSheet
        visible={reviewsSheetVisible}
        onClose={() => setReviewsSheetVisible(false)}
        reviews={reviews}
        averageRating={ratingSummary.averageRating}
        reviewCount={ratingSummary.reviewCount}
        accentScheme="worker"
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: WorkerTheme.canvas,
  },
  scrollContent: {
    gap: Spacing.lg,
  },
  pressedFade: {
    opacity: 0.82,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    backgroundColor: WorkerTheme.canvas,
  },
  workerProfileTouch: {
    flex: 1,
    minWidth: 0,
  },
  workerProfileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  workerProfileText: {
    flex: 1,
    minWidth: 0,
  },
  workerName: {
    color: Colors.textPrimary,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
  },
  workerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  workerMetaText: {
    color: Colors.textSecondary,
    fontSize: Typography.sizes.xs,
    flexShrink: 1,
  },
  topBellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    flexShrink: 0,
    ...Shadows.subtle,
  },
  topBellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  topBellBadgeText: {
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  dutyCardWrap: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
  dutyHeroCard: {
    backgroundColor: WorkerTheme.headerBg,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    borderWidth: 1,
    ...Shadows.elevated,
  },
  dutyHeroCardOnline: {
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  dutyHeroCardOffline: {
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  dutyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  dutyStatusLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  dutyTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  dutyTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  dutySubtitle: {
    fontSize: Typography.sizes.xxs,
    color: '#94A3B8',
    marginTop: 2,
  },
  dutyToggleBtn: {
    borderRadius: WorkerTheme.radiusPill,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 4,
    flexShrink: 0,
  },
  dutyToggleBtnOnline: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  dutyToggleBtnOffline: {
    backgroundColor: WorkerTheme.accent,
  },
  dutyToggleText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  dutyDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    marginVertical: Spacing.md,
  },
  dutyMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  dutyMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  dutyMetaPillVerified: {
    backgroundColor: 'rgba(18, 183, 106, 0.16)',
    borderColor: 'rgba(18, 183, 106, 0.35)',
  },
  dutyMetaPillPending: {
    backgroundColor: 'rgba(247, 144, 9, 0.16)',
    borderColor: 'rgba(247, 144, 9, 0.35)',
  },
  dutyMetaPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
  },
  dutyMetaTextVerified: {
    color: '#A6F4C5',
  },
  dutyMetaTextPending: {
    color: '#FEDF89',
  },
  dutyRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  dutyRatingText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
  },
  availabilityErrorText: {
    color: Colors.errorDark,
    fontSize: Typography.sizes.xxs,
    paddingHorizontal: Spacing.xs,
  },
  statsSection: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  kpiCell: {
    flex: 1,
    minWidth: 0,
  },
  kpiCard: {
    backgroundColor: WorkerTheme.surface,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    overflow: 'hidden',
    position: 'relative',
    ...Shadows.subtle,
    gap: 4,
  },
  kpiTopAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  kpiIconBadge: {
    width: 32,
    height: 32,
    borderRadius: WorkerTheme.radiusPill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.headerBg,
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  toolsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  toolCell: {
    flex: 1,
    minWidth: 0,
  },
  toolCard: {
    backgroundColor: WorkerTheme.surface,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    minHeight: 110,
    justifyContent: 'space-between',
    ...Shadows.subtle,
    gap: Spacing.xs,
  },
  toolTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  toolIconBadge: {
    width: 34,
    height: 34,
    borderRadius: WorkerTheme.radiusPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolCountPill: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  toolTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  toolSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  toolProgress: {
    marginTop: 4,
  },
  sectionContainer: {
    paddingHorizontal: Spacing.lg,
  },
  pendingBannerCard: {
    backgroundColor: WorkerTheme.leadLight,
    borderWidth: 1,
    borderColor: WorkerTheme.leadBorder,
    borderRadius: WorkerTheme.radiusCard,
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
    color: WorkerTheme.leadAccent,
    flexShrink: 1,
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
  pendingBannerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: WorkerTheme.headerBg,
    borderRadius: WorkerTheme.radiusPill,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
  },
  pendingBannerCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
  },
  cardsStack: {
    gap: Spacing.md,
  },
  leadCard: {
    flexDirection: 'row',
    backgroundColor: WorkerTheme.surface,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    overflow: 'hidden',
    ...Shadows.card,
  },
  leadAccentStripe: {
    width: 4,
  },
  leadBody: {
    flex: 1,
    minWidth: 0,
    padding: Spacing.md,
    gap: Spacing.xs + 2,
  },
  leadTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  leadTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  categoryPill: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: WorkerTheme.radiusPill,
    borderWidth: 1,
    flexShrink: 1,
  },
  categoryPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
  },
  photoAttachBadge: {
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
  photoAttachText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: WorkerTheme.accent,
  },
  leadDescription: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.md,
  },
  leadSeekerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 2,
  },
  leadSeekerMeta: {
    flex: 1,
    minWidth: 0,
  },
  leadSeekerName: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  leadAddressText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  leadScheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  leadScheduleText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
    flexShrink: 1,
  },
  leadDispatchCta: {
    marginTop: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: WorkerTheme.accent,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
  },
  leadDispatchCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  activeJobCard: {
    flexDirection: 'row',
    backgroundColor: WorkerTheme.surface,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    overflow: 'hidden',
    ...Shadows.subtle,
  },
  activeJobInner: {
    flex: 1,
    minWidth: 0,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  activeJobTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  activeJobSeekerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  activeJobTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  activeJobClient: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  activeJobCode: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  activeStatusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  activeJobProgressWrap: {
    paddingVertical: 2,
  },
  activeJobBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  activeJobAddressWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activeJobAddress: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    flexShrink: 1,
  },
});
