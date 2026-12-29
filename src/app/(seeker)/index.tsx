import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
} from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  AnimatedProgressBar,
  AtmosphericHeader,
  Avatar,
  Card,
  ConfirmBottomSheet,
  EmptyState,
  ErrorMessage,
  ListItem,
  NotificationCenterSheet,
  PulseBeacon,
  ScalePressable,
  SectionHeader,
  SkeletonBox,
  StaggerReveal,
  StatusBadge,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import { hapticSelection } from '@/utils/haptics';
import {
  getCategoryIconName,
  getSeekerServiceRequests,
  getServiceCategories,
  getServiceRequestProgress,
  getUserNotifications,
  getVerifiedWorkers,
  getWorkerAvailabilityDisplay,
  getWorkerRatingSummariesMap,
  markAllNotificationsRead,
  markNotificationRead,
  SERVICE_REQUEST_STATUS_LABELS,
  subscribeToUserNotifications,
} from '@/services';
import {
  AppNotification,
  ServiceCategory,
  ServiceRequest,
  WorkerDiscoveryProfile,
  WorkerRatingSummary,
} from '@/types';

const getTimeOfDayGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

const getShortCategoryLabel = (name: string): string => {
  const lower = name.toLowerCase();
  if (lower.includes('plumb')) return 'Plumbing';
  if (lower.includes('electr')) return 'Electrical';
  if (lower.includes('carpent')) return 'Carpentry';
  if (lower.includes('applianc')) return 'Appliances';
  return name;
};

const getCategoryV3Style = (
  name: string
): { bg: string; border: string; fg: string } => {
  const lower = name.toLowerCase();
  if (lower.includes('plumb')) {
    return {
      bg: Colors.categoryPlumbingBg,
      border: Colors.categoryPlumbingBorder,
      fg: Colors.categoryPlumbingText,
    };
  }
  if (lower.includes('electr')) {
    return {
      bg: Colors.categoryElectricalBg,
      border: Colors.categoryElectricalBorder,
      fg: Colors.categoryElectricalText,
    };
  }
  if (lower.includes('carpent')) {
    return {
      bg: Colors.categoryCarpentryBg,
      border: Colors.categoryCarpentryBorder,
      fg: Colors.categoryCarpentryText,
    };
  }
  if (lower.includes('applianc')) {
    return {
      bg: Colors.categoryApplianceBg,
      border: Colors.categoryApplianceBorder,
      fg: Colors.categoryApplianceText,
    };
  }
  return {
    bg: Colors.categoryGeneralBg,
    border: Colors.categoryGeneralBorder,
    fg: Colors.categoryGeneralText,
  };
};

export default function SeekerHomeScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const bottomClearance = useFloatingTabClearance({ hasFabOverhang: true });

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [verifiedWorkers, setVerifiedWorkers] = useState<WorkerDiscoveryProfile[]>([]);
  const [ratingsMap, setRatingsMap] = useState<Record<string, WorkerRatingSummary>>({});
  const [loadingCategories, setLoadingCategories] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [activeRequests, setActiveRequests] = useState<ServiceRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [helpdeskModalVisible, setHelpdeskModalVisible] = useState<boolean>(false);
  const [notifSheetVisible, setNotifSheetVisible] = useState<boolean>(false);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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

  const unreadNotifCount = notifications.filter((n) => !n.read_at).length;

  const loadActiveRequests = useCallback(async () => {
    const { data } = await getSeekerServiceRequests();
    if (!isMountedRef.current) return;
    if (data) {
      const ongoing = data.filter(
        (r) => r.status !== 'completed' && r.status !== 'cancelled' && r.status !== 'rejected'
      );
      setActiveRequests(ongoing);
    }
  }, []);

  const refreshWorkersSilently = useCallback(async () => {
    const workersRes = await getVerifiedWorkers();
    if (!isMountedRef.current) return;
    if (!workersRes.error && workersRes.data) {
      setVerifiedWorkers(workersRes.data);
      const ids = workersRes.data.map((w) => w.worker_id);
      if (ids.length > 0) {
        const rMap = await getWorkerRatingSummariesMap(ids);
        if (isMountedRef.current) {
          setRatingsMap(rMap);
        }
      }
    }
  }, []);

  const loadHomeData = useCallback(
    async (isPull = false) => {
      if (!isPull) setLoadingCategories(true);
      setCategoriesError(null);

      const [catRes, workersRes] = await Promise.all([
        getServiceCategories(),
        getVerifiedWorkers(),
      ]);

      if (!isMountedRef.current) return;

      if (catRes.error) {
        setCategoriesError(catRes.error.message);
      } else {
        setCategories(catRes.data);
      }

      if (!workersRes.error && workersRes.data) {
        setVerifiedWorkers(workersRes.data);
        const ids = workersRes.data.map((w) => w.worker_id);
        if (ids.length > 0) {
          const rMap = await getWorkerRatingSummariesMap(ids);
          if (isMountedRef.current) {
            setRatingsMap(rMap);
          }
        }
      }

      await loadActiveRequests();
      if (isMountedRef.current) {
        setLoadingCategories(false);
        setRefreshing(false);
      }
    },
    [loadActiveRequests]
  );

  useFocusEffect(
    useCallback(() => {
      void loadActiveRequests();
      void refreshWorkersSilently();
    }, [loadActiveRequests, refreshWorkersSilently])
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadHomeData(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadHomeData]);

  const categoryWorkerCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const worker of verifiedWorkers) {
      const seenForWorker = new Set<string>();
      for (const ws of worker.services || []) {
        if (ws.category_id && !seenForWorker.has(ws.category_id)) {
          seenForWorker.add(ws.category_id);
          counts[ws.category_id] = (counts[ws.category_id] || 0) + 1;
        }
      }
    }
    return counts;
  }, [verifiedWorkers]);

  const topRatedWorkers = useMemo(() => {
    return [...verifiedWorkers]
      .sort((a, b) => {
        const aAvail = a.availability_status === 'available' ? 1 : 0;
        const bAvail = b.availability_status === 'available' ? 1 : 0;
        if (aAvail !== bAvail) return bAvail - aAvail;
        const aRating = ratingsMap[a.worker_id]?.averageRating ?? 0;
        const bRating = ratingsMap[b.worker_id]?.averageRating ?? 0;
        return bRating - aRating;
      })
      .slice(0, 8);
  }, [verifiedWorkers, ratingsMap]);

  const handleCategoryPress = (category: ServiceCategory) => {
    hapticSelection();
    router.push({
      pathname: '/(seeker)/search',
      params: { categoryId: category.id },
    });
  };

  const displayName =
    profile?.full_name ||
    profile?.username ||
    user?.user_metadata?.username ||
    (user?.email ? user.email.split('@')[0] : 'Resident');
  const firstName = displayName.trim().split(/\s+/)[0] || 'Resident';
  const greetingTitle = `${getTimeOfDayGreeting()}, ${firstName}`;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomClearance },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadHomeData(true);
            }}
            tintColor={Colors.accent}
            colors={[Colors.accent]}
          />
        }
      >
        {/* Atmospheric Navy Header with Floating Search Bar Bridge */}
        <AtmosphericHeader
          tone="navy"
          eyebrow={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Browse workers in Barangay Tinago, Cebu"
              onPress={() => {
                hapticSelection();
                router.push('/(seeker)/search');
              }}
              style={({ pressed }) => [
                styles.locationPill,
                pressed && styles.locationPillPressed,
              ]}
            >
              <PulseBeacon tone="success" size={7} />
              <Text style={styles.locationPillText} numberOfLines={1}>
                Barangay Tinago, Cebu
              </Text>
            </Pressable>
          }
          title={greetingTitle}
          subtitle="Verified neighborhood technicians ready to help"
          rightAction={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open notifications"
              hitSlop={8}
              onPress={() => {
                hapticSelection();
                void loadNotifications();
                setNotifSheetVisible(true);
              }}
              style={({ pressed }) => [
                styles.bellButton,
                pressed && styles.locationPillPressed,
              ]}
            >
              <Ionicons name="notifications-outline" size={20} color={Colors.textInverse} />
              {unreadNotifCount > 0 ? (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          }
          overlapSlot={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search verified plumbers, electricians, and carpenters"
              onPress={() => {
                hapticSelection();
                router.push('/(seeker)/search');
              }}
              style={({ pressed }) => [
                styles.searchBridge,
                pressed && styles.pillPressed,
              ]}
            >
              <Ionicons name="search" size={18} color={Colors.accent} />
              <Text style={styles.searchPlaceholder} numberOfLines={1}>
                Search verified plumbers, electricians...
              </Text>
            </Pressable>
          }
        />

        {/* Body Content */}
        <View style={styles.bodyContent}>
          {/* Expressive Bento Spotlight: AI Damage Scan */}
          <StaggerReveal index={0}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Open AI Damage Scan"
              pressedScale={MotionScalePress.cardPressedScale}
              haptic="light"
              onPress={() => router.push('/(seeker)/scan')}
              contentStyle={styles.aiBentoCard}
            >
              <View style={styles.aiBentoIconBox}>
                <Ionicons name="camera" size={22} color={Colors.textInverse} />
              </View>
              <View style={styles.aiBentoCopy}>
                <Text style={styles.aiBentoTitle} numberOfLines={1}>
                  AI Damage Scan
                </Text>
                <Text style={styles.aiBentoSubtitle} numberOfLines={2}>
                  Snap a photo to diagnose & find verified workers
                </Text>
              </View>
              <View style={styles.aiBentoPill}>
                <Text style={styles.aiBentoPillText}>Scan Now</Text>
              </View>
            </ScalePressable>
          </StaggerReveal>

          {/* Expressive Bento Spotlight: Active Job Tracker */}
          {activeRequests.length > 0 ? (
            <StaggerReveal index={1}>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Track your active service request"
                pressedScale={MotionScalePress.cardPressedScale}
                haptic="selection"
                onPress={() =>
                  router.push({
                    pathname: '/(seeker)/request-details',
                    params: { requestId: activeRequests[0].id },
                  })
                }
                contentStyle={styles.activeJobCard}
              >
                <View style={styles.activeJobTopRow}>
                  <View style={styles.activeJobStatusRow}>
                    <PulseBeacon tone="success" size={8} />
                    <Text style={styles.activeJobEyebrow} numberOfLines={1}>
                      ACTIVE JOB •{' '}
                      {(
                        SERVICE_REQUEST_STATUS_LABELS[activeRequests[0].status] ||
                        activeRequests[0].status
                      ).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.activeJobCtaGroup}>
                    {activeRequests.length > 1 ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View ${activeRequests.length - 1} more active requests`}
                        hitSlop={6}
                        onPress={() => {
                          hapticSelection();
                          router.push('/(seeker)/requests');
                        }}
                        style={styles.activeJobMorePill}
                      >
                        <Text style={styles.activeJobMoreText}>
                          +{activeRequests.length - 1} more
                        </Text>
                      </Pressable>
                    ) : null}
                    <View style={styles.activeJobCta}>
                      <Text style={styles.activeJobCtaText}>Track</Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.activeJobTitle} numberOfLines={1}>
                  {activeRequests[0].category?.name || 'Service Request'} —{' '}
                  {activeRequests[0].service_address}
                </Text>

                <AnimatedProgressBar
                  progress={getServiceRequestProgress(activeRequests[0].status)}
                  height={6}
                  fillColor={Colors.success}
                  trackColor={Colors.heroSurface}
                  accessibilityLabel="Active service request progress"
                />
              </ScalePressable>
            </StaggerReveal>
          ) : null}

          {/* Service Categories Compact 4-Column Bento Launcher */}
          <View style={styles.sectionBlock}>
            <SectionHeader
              title="Service Categories"
              actionLabel="See All"
              onActionPress={() => {
                hapticSelection();
                router.push('/(seeker)/search');
              }}
            />

            {loadingCategories ? (
              <View style={styles.categoryLauncherCard}>
                <View style={styles.categoryLauncherGrid}>
                  {[0, 1, 2, 3].map((idx) => (
                    <View key={idx} style={styles.categoryLauncherCell}>
                      <SkeletonBox width={50} height={50} borderRadius={16} />
                      <SkeletonBox width={52} height={11} borderRadius={4} style={{ marginTop: 8 }} />
                      <SkeletonBox width={38} height={10} borderRadius={999} style={{ marginTop: 5 }} />
                    </View>
                  ))}
                </View>
              </View>
            ) : categoriesError ? (
              <ErrorMessage
                message={categoriesError}
                onRetry={() => void loadHomeData(false)}
                retryText="Try Again"
              />
            ) : categories.length === 0 ? (
              <EmptyState
                compact
                iconName="grid-outline"
                title="No Services Available"
                description="Verified Barangay Tinago repair categories will appear here."
                actionText="Refresh"
                onActionPress={() => void loadHomeData(false)}
              />
            ) : (
              <StaggerReveal index={2}>
                <View style={styles.categoryLauncherCard}>
                  <View style={styles.categoryLauncherGrid}>
                    {categories.map((cat) => {
                      const tint = getCategoryV3Style(cat.name);
                      const iconName = getCategoryIconName(cat.icon, cat.name);
                      const shortLabel = getShortCategoryLabel(cat.name);
                      const workerCount = categoryWorkerCounts[cat.id] || 0;
                      const countLabel =
                        workerCount === 0
                          ? 'Available'
                          : workerCount === 1
                          ? '1 worker'
                          : `${workerCount} workers`;

                      return (
                        <View key={cat.id} style={styles.categoryLauncherCell}>
                          <ScalePressable
                            accessibilityRole="button"
                            accessibilityLabel={`Browse ${cat.name} workers`}
                            pressedScale={0.94}
                            haptic="selection"
                            onPress={() => handleCategoryPress(cat)}
                            contentStyle={styles.categoryLauncherPressable}
                          >
                            <View
                              style={[
                                styles.categoryIconBadge,
                                {
                                  backgroundColor: tint.bg,
                                  borderColor: tint.border,
                                },
                              ]}
                            >
                              <Ionicons name={iconName} size={23} color={tint.fg} />
                            </View>
                            <Text style={styles.categoryLauncherLabel} numberOfLines={2}>
                              {shortLabel}
                            </Text>
                            <View style={styles.categoryCountChip}>
                              <Text style={styles.categoryCountText} numberOfLines={1}>
                                {countLabel}
                              </Text>
                            </View>
                          </ScalePressable>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </StaggerReveal>
            )}
          </View>

          {/* Top-Rated Workers Horizontal Carousel */}
          {topRatedWorkers.length > 0 ? (
            <StaggerReveal index={4} style={styles.sectionBlock}>
              <SectionHeader
                title="Top-Rated Workers"
                actionLabel="Browse All"
                onActionPress={() => {
                  hapticSelection();
                  router.push('/(seeker)/search');
                }}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.prosScroll}
              >
                {topRatedWorkers.map((worker) => {
                  const workerName = worker.full_name || worker.username;
                  const primaryTrade =
                    worker.services?.[0]?.category?.name || 'Skilled Technician';
                  const ratingSummary = ratingsMap[worker.worker_id];
                  const availability = getWorkerAvailabilityDisplay(worker.availability_status);

                  return (
                    <ScalePressable
                      key={worker.worker_id}
                      accessibilityRole="button"
                      accessibilityLabel={`View profile of ${workerName}`}
                      pressedScale={MotionScalePress.cardPressedScale}
                      haptic="selection"
                      onPress={() =>
                        router.push({
                          pathname: '/(seeker)/worker-profile',
                          params: { workerId: worker.worker_id },
                        })
                      }
                      contentStyle={styles.proCard}
                    >
                      <View style={styles.proCardTop}>
                        <Avatar
                          name={workerName}
                          size="md"
                          source={worker.avatar_url ? { uri: worker.avatar_url } : undefined}
                          isVerified={worker.verification_status === 'verified'}
                        />
                        <View style={styles.proStatusPill}>
                          <PulseBeacon
                            tone={availability.isAvailable ? 'success' : 'accent'}
                            size={6}
                            active={availability.isAvailable}
                          />
                          <Text style={styles.proStatusText} numberOfLines={1}>
                            {availability.label}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.proName} numberOfLines={1}>
                        {workerName}
                      </Text>

                      <View style={styles.proTradeChip}>
                        <Text style={styles.proTradeChipText} numberOfLines={1}>
                          {primaryTrade}
                        </Text>
                      </View>

                      <View style={styles.proFooterRow}>
                        {ratingSummary?.averageRating ? (
                          <>
                            <Ionicons name="star" size={12} color={Colors.warning} />
                            <Text style={styles.proRatingText}>
                              {ratingSummary.averageRating.toFixed(1)} ({ratingSummary.reviewCount})
                            </Text>
                          </>
                        ) : (
                          <>
                            <Ionicons
                              name="shield-checkmark"
                              size={12}
                              color={Colors.successDark}
                            />
                            <Text style={styles.proVerifiedText}>Tinago Verified</Text>
                          </>
                        )}
                      </View>
                    </ScalePressable>
                  );
                })}
              </ScrollView>
            </StaggerReveal>
          ) : null}

          {/* Barangay Tinago Quick Coverage / Helpdesk Strip */}
          <StaggerReveal index={5} style={styles.sectionBlock}>
            <SectionHeader
              title="Barangay Tinago Desks"
              rightElement={<StatusBadge label="4 Verified Zones" status="success" size="sm" />}
            />

            <Card variant="grouped" padding="none">
              <ListItem
                leftIcon="home-outline"
                tone="accent"
                title="Purok 1 & 2 Coverage"
                subtitle="Near Tinago Elem. School"
                showChevron
                onPress={() => {
                  hapticSelection();
                  router.push('/(seeker)/search');
                }}
              />
              <ListItem
                leftIcon="business-outline"
                title="Barangay Hall Helpdesk"
                subtitle="Official worker verification & support"
                showChevron
                isLast
                onPress={() => {
                  hapticSelection();
                  setHelpdeskModalVisible(true);
                }}
              />
            </Card>
          </StaggerReveal>
        </View>
      </ScrollView>

      {/* Barangay Hall Helpdesk Bottom Sheet */}
      <ConfirmBottomSheet
        visible={helpdeskModalVisible}
        onClose={() => setHelpdeskModalVisible(false)}
        title="Barangay Tinago Helpdesk"
        subtitle="Official Worker Verification & Resident Support"
        iconName="shield-checkmark"
        iconTone="success"
        cancelLabel="Got It"
      >
        <View style={styles.sheetInfoCard}>
          <View style={styles.sheetInfoRow}>
            <Ionicons name="location-outline" size={16} color={Colors.accent} />
            <Text style={styles.sheetInfoText}>Barangay Tinago Hall, Cebu City</Text>
          </View>
          <View style={styles.sheetInfoRow}>
            <Ionicons name="time-outline" size={16} color={Colors.accent} />
            <Text style={styles.sheetInfoText}>Monday–Saturday, 8:00 AM – 5:00 PM</Text>
          </View>
          <View style={styles.sheetInfoRow}>
            <Ionicons name="document-text-outline" size={16} color={Colors.accent} />
            <Text style={styles.sheetInfoText}>
              All listed technicians submit Police Clearance, NBI Clearance, Certificate of
              Residency, and a Valid ID for Barangay Admin approval.
            </Text>
          </View>
        </View>
      </ConfirmBottomSheet>

      {/* Persistent In-App Notification Center Sheet */}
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
          if (item.request_id) {
            router.push({
              pathname: '/(seeker)/request-details',
              params: { requestId: item.request_id },
            });
          } else {
            router.push('/(seeker)/requests');
          }
        }}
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
    flexGrow: 1,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  locationPillPressed: {
    backgroundColor: Colors.heroSurfaceHover,
  },
  locationPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: Colors.heroNavy,
  },
  bellBadgeText: {
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  pillPressed: {
    opacity: 0.84,
  },
  searchBridge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    minHeight: 52,
    gap: Spacing.sm,
    ...Shadows.floating,
  },
  searchPlaceholder: {
    flex: 1,
    flexShrink: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.textTertiary,
  },
  bodyContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.lg,
  },
  aiBentoCard: {
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 86,
    backgroundColor: Colors.heroIndigo,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.md,
    ...Shadows.elevated,
  },
  aiBentoIconBox: {
    width: 46,
    height: 46,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.glowAccent,
  },
  aiBentoCopy: {
    flex: 1,
    minWidth: 0,
  },
  aiBentoTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  aiBentoSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.heroTextSubtle,
    marginTop: 2,
  },
  aiBentoPill: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    flexShrink: 0,
  },
  aiBentoPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  activeJobCard: {
    backgroundColor: Colors.heroNavy,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    padding: Spacing.md + 2,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  activeJobTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  activeJobStatusRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  activeJobEyebrow: {
    flex: 1,
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: '#93C5FD',
    letterSpacing: 0.4,
  },
  activeJobTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  activeJobCtaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexShrink: 0,
  },
  activeJobMorePill: {
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
  },
  activeJobMoreText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.heroTextSubtle,
    fontVariant: ['tabular-nums'],
  },
  activeJobCta: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    flexShrink: 0,
  },
  activeJobCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  sectionBlock: {
    gap: Spacing.xs,
  },
  categoryLauncherCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
    ...Shadows.card,
  },
  categoryLauncherGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    rowGap: Spacing.md,
  },
  categoryLauncherCell: {
    width: '25%',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: Spacing.xs,
  },
  categoryLauncherPressable: {
    width: '100%',
    alignItems: 'center',
  },
  categoryIconBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLauncherLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    textAlign: 'center',
    lineHeight: 15,
    marginTop: 7,
  },
  categoryCountChip: {
    marginTop: 4,
    backgroundColor: Colors.bentoSubtle,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  categoryCountText: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
    color: Colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
  prosScroll: {
    gap: Spacing.sm + 2,
    paddingRight: Spacing.md,
  },
  proCard: {
    width: 168,
    backgroundColor: Colors.bentoBase,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.xs + 2,
    ...Shadows.subtle,
  },
  proCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.xs,
    marginBottom: 2,
  },
  proStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  proStatusText: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  proName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  proTradeChip: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.bentoTinted,
    borderWidth: 1,
    borderColor: Colors.bentoBorderActive,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  proTradeChipText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  proFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  proRatingText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  proVerifiedText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  sheetInfoCard: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  sheetInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  sheetInfoText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
});
