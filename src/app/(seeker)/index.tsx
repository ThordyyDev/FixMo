import React, { useState, useEffect, useCallback } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
} from '@/constants/theme';
import {
  ConfirmBottomSheet,
  EmptyState,
  ErrorMessage,
  NotificationCenterSheet,
  SkeletonBox,
  StatusBadge,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import {
  getServiceCategories,
  getCategoryIconName,
  getSeekerServiceRequests,
  getUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  SERVICE_REQUEST_STATUS_LABELS,
  subscribeToUserNotifications,
} from '@/services';
import { AppNotification, ServiceCategory, ServiceRequest } from '@/types';

const getCategoryTint = (name: string): { bg: string; fg: string } => {
  const lower = name.toLowerCase();
  if (lower.includes('carpentry')) {
    return { bg: Colors.successLight, fg: Colors.success };
  }
  if (lower.includes('electrical')) {
    return { bg: Colors.warningLight, fg: Colors.warning };
  }
  if (lower.includes('plumbing')) {
    return { bg: Colors.skyLight, fg: Colors.sky };
  }
  return { bg: Colors.accentLight, fg: Colors.accent };
};

export default function SeekerHomeScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [activeRequests, setActiveRequests] = useState<ServiceRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [helpdeskModalVisible, setHelpdeskModalVisible] = useState<boolean>(false);
  const [notifSheetVisible, setNotifSheetVisible] = useState<boolean>(false);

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

  const unreadNotifCount = notifications.filter((n) => !n.read_at).length;

  const loadActiveRequests = useCallback(async () => {
    const { data } = await getSeekerServiceRequests();
    if (data) {
      const ongoing = data.filter(
        (r) => r.status !== 'completed' && r.status !== 'cancelled' && r.status !== 'rejected'
      );
      setActiveRequests(ongoing);
    }
  }, []);

  const loadCategories = useCallback(async (isPull = false) => {
    if (!isPull) setLoadingCategories(true);
    setCategoriesError(null);

    const { data, error } = await getServiceCategories();
    if (error) {
      setCategoriesError(error.message);
    } else {
      setCategories(data);
    }

    await loadActiveRequests();
    setLoadingCategories(false);
    setRefreshing(false);
  }, [loadActiveRequests]);

  useFocusEffect(
    useCallback(() => {
      void loadActiveRequests();
    }, [loadActiveRequests])
  );

  useEffect(() => {
    let active = true;
    void getServiceCategories().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setCategoriesError(error.message);
      } else {
        setCategories(data);
      }
      setLoadingCategories(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCategoryPress = (category: ServiceCategory) => {
    router.push({
      pathname: '/(seeker)/search',
      params: { categoryId: category.id },
    });
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadCategories(true);
            }}
            tintColor={Colors.accent}
            colors={[Colors.accent]}
          />
        }
      >
        {/* Top Bar (Draft v5: Tinago Location Pill + Notification Bell) */}
        <View style={styles.topPillsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Browse workers in Barangay Tinago, Cebu"
            onPress={() => router.push('/(seeker)/search')}
            style={({ pressed }) => [styles.locationPill, pressed && styles.pillPressed]}
          >
            <View style={styles.liveDot} />
            <Text style={styles.pillText}>Barangay Tinago, Cebu</Text>
            <Ionicons name="chevron-down" size={13} color={Colors.textSecondary} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
            onPress={() => {
              void loadNotifications();
              setNotifSheetVisible(true);
            }}
            style={({ pressed }) => [styles.bellButton, pressed && styles.pillPressed]}
          >
            <Ionicons name="notifications-outline" size={20} color={Colors.textPrimary} />
            {unreadNotifCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* Headline */}
        <Text style={styles.headline}>Need a repair in Tinago?</Text>

        {/* Search Pill Bar + AI Scan Shortcut */}
        <View style={styles.searchBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search verified skilled workers"
            onPress={() => router.push('/(seeker)/search')}
            style={styles.searchPressable}
          >
            <Ionicons name="search" size={18} color={Colors.accent} />
            <Text style={styles.searchPlaceholder}>Find a skilled worker...</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open AI Damage Scan"
            onPress={() => router.push('/(seeker)/scan')}
            style={({ pressed }) => [styles.scanChipBtn, pressed && styles.pillPressed]}
          >
            <Ionicons name="scan-outline" size={14} color={Colors.accent} />
            <Text style={styles.scanChipText}>AI Scan</Text>
          </Pressable>
        </View>

        {/* Cobalt AI Scan Hero Card (Draft v4) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan damage with AI"
          onPress={() => router.push('/(seeker)/scan')}
          style={({ pressed }) => [styles.aiHeroCard, pressed && styles.heroPressed]}
        >
          <Text style={styles.heroSparkle} accessible={false}>
            ✦
          </Text>
          <View style={styles.aiHeroIconBox}>
            <Ionicons name="camera-outline" size={22} color={Colors.textInverse} />
          </View>
          <Text style={styles.aiHeroTitle}>Scan Damage with AI</Text>
          <Text style={styles.aiHeroSubtitle}>Snap a photo for instant diagnosis</Text>
          <View style={styles.aiHeroCtaPill}>
            <Text style={styles.aiHeroCtaText}>Scan Now</Text>
            <Ionicons name="arrow-forward" size={13} color={Colors.accent} />
          </View>
        </Pressable>

        {/* 4-Column Service Categories Grid */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Service Categories</Text>
            <Pressable onPress={() => router.push('/(seeker)/search')} hitSlop={8}>
              <Text style={styles.seeAllLink}>See All</Text>
            </Pressable>
          </View>

          {loadingCategories ? (
            <View style={styles.categoriesRow}>
              {[0, 1, 2, 3].map((idx) => (
                <View key={idx} style={styles.categorySkeletonTile}>
                  <SkeletonBox width={38} height={38} borderRadius={BorderRadius.md} />
                  <SkeletonBox width="80%" height={11} style={{ marginTop: 8 }} />
                </View>
              ))}
            </View>
          ) : categoriesError ? (
            <ErrorMessage
              message={categoriesError}
              onRetry={() => loadCategories(false)}
              retryText="Try Again"
            />
          ) : categories.length === 0 ? (
            <EmptyState
              iconName="grid-outline"
              title="No Service Categories Found"
              description="Active services will appear here once verified in Barangay Tinago."
              actionText="Refresh"
              onActionPress={() => loadCategories(false)}
            />
          ) : (
            <View style={styles.categoriesRow}>
              {categories.map((cat) => {
                const tint = getCategoryTint(cat.name);
                const iconName = getCategoryIconName(cat.icon, cat.name);
                return (
                  <Pressable
                    key={cat.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Browse ${cat.name} workers`}
                    onPress={() => handleCategoryPress(cat)}
                    style={({ pressed }) => [
                      styles.categoryTile,
                      pressed && styles.categoryTilePressed,
                    ]}
                  >
                    <View style={[styles.categoryIconBox, { backgroundColor: tint.bg }]}>
                      <Ionicons name={iconName} size={20} color={tint.fg} />
                    </View>
                    <Text style={styles.categoryTileLabel} numberOfLines={2}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Grouped Barangay Tinago Desks Card (Draft v4) */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Barangay Tinago Desks</Text>
            <View style={styles.verifiedZonePill}>
              <Text style={styles.verifiedZonePillText}>4 Verified Zones</Text>
            </View>
          </View>

          <View style={styles.desksCard}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(seeker)/search')}
              style={({ pressed }) => [styles.deskRow, pressed && styles.deskRowPressed]}
            >
              <View style={styles.deskRowLeft}>
                <View style={[styles.deskIconBox, { backgroundColor: Colors.accentLight }]}>
                  <Ionicons name="home-outline" size={18} color={Colors.accent} />
                </View>
                <View style={styles.deskTextGroup}>
                  <Text style={styles.deskTitle}>Purok 1 & 2 Coverage</Text>
                  <Text style={styles.deskSubtitle}>Near Tinago Elem. School</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
            </Pressable>

            <View style={styles.deskDivider} />

            <Pressable
              accessibilityRole="button"
              onPress={() => setHelpdeskModalVisible(true)}
              style={({ pressed }) => [styles.deskRow, pressed && styles.deskRowPressed]}
            >
              <View style={styles.deskRowLeft}>
                <View style={[styles.deskIconBox, { backgroundColor: Colors.surfaceSecondary }]}>
                  <Ionicons name="business-outline" size={18} color={Colors.textPrimary} />
                </View>
                <View style={styles.deskTextGroup}>
                  <Text style={styles.deskTitle}>Barangay Hall Helpdesk</Text>
                  <Text style={styles.deskSubtitle}>Official Worker Verification</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
            </Pressable>
          </View>
        </View>

        {/* Quick-Track Active Job Pill (Wired to real active Supabase request) */}
        {activeRequests.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Track your active service request"
            onPress={() =>
              router.push({
                pathname: '/(seeker)/request-details',
                params: { requestId: activeRequests[0].id },
              })
            }
            style={({ pressed }) => [styles.quickTrackPill, pressed && styles.heroPressed]}
          >
            <View style={styles.quickTrackLeft}>
              <View style={styles.quickTrackPulseDot} />
              <View style={styles.quickTrackTextWrap}>
                <Text style={styles.quickTrackEyebrow}>
                  ACTIVE JOB •{' '}
                  {(
                    SERVICE_REQUEST_STATUS_LABELS[activeRequests[0].status] ||
                    activeRequests[0].status
                  ).toUpperCase()}
                </Text>
                <Text style={styles.quickTrackTitle} numberOfLines={1}>
                  {activeRequests[0].category?.name || 'Service Request'} —{' '}
                  {activeRequests[0].service_address}
                </Text>
              </View>
            </View>
            <View style={styles.quickTrackCta}>
              <Text style={styles.quickTrackCtaText}>Track</Text>
              <Ionicons name="arrow-forward" size={13} color={Colors.textInverse} />
            </View>
          </Pressable>
        ) : null}

        {/* Tinago Safety & Quality Standards */}
        <View style={styles.sectionBlock}>
          <View>
            <Text style={styles.sectionHeading}>Tinago Safety & Quality Standards</Text>
            <Text style={styles.sectionSubtext}>
              Barangay verified protocols & resident guidelines
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.standardsScroll}
          >
            <View style={styles.standardCard}>
              <StatusBadge label="Barangay Verified" status="success" size="sm" showDot />
              <Text style={styles.standardTitle}>Certified Local Technicians</Text>
              <Text style={styles.standardDesc}>
                All workers undergo barangay identity screening and trade evaluation prior to listing.
              </Text>
            </View>

            <View style={styles.standardCard}>
              <StatusBadge label="AI Diagnostic Tip" status="accent" size="sm" />
              <Text style={styles.standardTitle}>Clear Photo Quality</Text>
              <Text style={styles.standardDesc}>
                Take photos with good lighting within 1 meter of the damage for accurate classification.
              </Text>
            </View>

            <View style={styles.standardCard}>
              <StatusBadge label="Resident Protection" status="warning" size="sm" />
              <Text style={styles.standardTitle}>Transparent Requests</Text>
              <Text style={styles.standardDesc}>
                Track every job step from Pending to Completed with direct barangay oversight.
              </Text>
            </View>
          </ScrollView>
        </View>
      </ScrollView>

      {/* Barangay Hall Helpdesk Spring Bottom Sheet */}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
  },
  topPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accent,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  bellBadgeText: {
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  quickTrackPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.heroDark,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  quickTrackLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  quickTrackPulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.success,
  },
  quickTrackTextWrap: {
    flex: 1,
  },
  quickTrackEyebrow: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: '#93C5FD',
    letterSpacing: 0.4,
  },
  quickTrackTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
    marginTop: 1,
  },
  quickTrackCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  quickTrackCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  sheetInfoCard: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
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
  notifList: {
    gap: Spacing.xs,
  },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm + 2,
  },
  notifIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTextWrap: {
    flex: 1,
  },
  notifItemTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  notifItemSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  verifiedPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  pillPressed: {
    opacity: 0.85,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.success,
  },
  pillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  headline: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    ...Shadows.subtle,
  },
  searchPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 4,
  },
  searchPlaceholder: {
    fontSize: Typography.sizes.sm,
    color: Colors.textTertiary,
  },
  scanChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.md + 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  scanChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  aiHeroCard: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg + 2,
    overflow: 'hidden',
    position: 'relative',
    ...Shadows.card,
  },
  heroPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
  heroSparkle: {
    position: 'absolute',
    right: Spacing.lg,
    top: Spacing.md,
    fontSize: 28,
    color: 'rgba(255, 255, 255, 0.25)',
  },
  aiHeroIconBox: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md + 2,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  aiHeroTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  aiHeroSubtitle: {
    fontSize: Typography.sizes.xs,
    color: '#DBEAFE',
    marginTop: 2,
  },
  aiHeroCtaPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: 7,
    marginTop: Spacing.md,
  },
  aiHeroCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  sectionBlock: {
    gap: Spacing.sm + 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  seeAllLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  categoriesRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  categoryTile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.md,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    ...Shadows.subtle,
  },
  categoryTilePressed: {
    borderColor: Colors.accent,
    transform: [{ scale: 0.97 }],
  },
  categorySkeletonTile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    paddingVertical: Spacing.md,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  categoryIconBox: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTileLabel: {
    fontSize: Typography.sizes.xxs,
    lineHeight: Typography.lineHeights.xxs,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  verifiedZonePill: {
    backgroundColor: Colors.successLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
  },
  verifiedZonePillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  desksCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    ...Shadows.subtle,
  },
  deskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
  },
  deskRowPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  deskRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  deskIconBox: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deskTextGroup: {
    flex: 1,
  },
  deskTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  deskSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  deskDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginHorizontal: Spacing.md,
  },
  sectionSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  standardsScroll: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  standardCard: {
    width: 228,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md + 2,
    gap: Spacing.xs + 2,
    alignItems: 'flex-start',
    ...Shadows.subtle,
  },
  standardTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  standardDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 40, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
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
    marginBottom: Spacing.lg,
  },
});
