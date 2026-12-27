import React, { useState, useEffect, useCallback } from 'react';
import {
  Platform,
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
  Card,
  ConfirmBottomSheet,
  EmptyState,
  ErrorMessage,
  ListItem,
  NotificationCenterSheet,
  SectionHeader,
  SkeletonBox,
  StatusBadge,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import { hapticLight, hapticSelection } from '@/utils/haptics';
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
    return { bg: Colors.successLight, fg: Colors.successDark };
  }
  if (lower.includes('electrical')) {
    return { bg: Colors.warningLight, fg: Colors.warningDark };
  }
  if (lower.includes('plumbing')) {
    return { bg: Colors.skyLight, fg: Colors.sky };
  }
  return { bg: Colors.accentLight, fg: Colors.accent };
};

export default function SeekerHomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const bottomClearance = useFloatingTabClearance({ hasFabOverhang: true });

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

  const loadCategories = useCallback(
    async (isPull = false) => {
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
    },
    [loadActiveRequests]
  );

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
    hapticSelection();
    router.push({
      pathname: '/(seeker)/search',
      params: { categoryId: category.id },
    });
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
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
        {/* Top Bar: Clean Tinago Location Pin Pill + 40x40 Notification Bell */}
        <View style={styles.topPillsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Browse workers in Barangay Tinago, Cebu"
            onPress={() => {
              hapticSelection();
              router.push('/(seeker)/search');
            }}
            style={({ pressed }) => [styles.locationPill, pressed && styles.pillPressed]}
          >
            <Ionicons name="location" size={14} color={Colors.accent} />
            <Text style={styles.pillText}>Barangay Tinago, Cebu</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
            hitSlop={6}
            onPress={() => {
              hapticSelection();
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

        {/* Search Trigger Bar */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search verified plumbers, electricians, and carpenters"
          onPress={() => {
            hapticSelection();
            router.push('/(seeker)/search');
          }}
          style={({ pressed }) => [styles.searchBar, pressed && styles.pillPressed]}
        >
          <Ionicons name="search" size={18} color={Colors.accent} />
          <Text style={styles.searchPlaceholder}>
            Search verified plumbers, electricians...
          </Text>
        </Pressable>

        {/* Compact Horizontal Dark-Navy AI Scan Banner (~86px tall) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan damage with AI"
          onPress={() => {
            hapticLight();
            router.push('/(seeker)/scan');
          }}
          style={({ pressed }) => [styles.aiBanner, pressed && styles.heroPressed]}
        >
          <View style={styles.aiBannerIconBox}>
            <Ionicons name="camera" size={22} color={Colors.textInverse} />
          </View>
          <View style={styles.aiBannerCopy}>
            <Text style={styles.aiBannerTitle} numberOfLines={1}>
              Scan Damage with AI
            </Text>
            <Text style={styles.aiBannerSubtitle} numberOfLines={1}>
              Snap a photo for instant diagnosis
            </Text>
          </View>
          <View style={styles.aiBannerCtaPill}>
            <Text style={styles.aiBannerCtaText}>Scan</Text>
          </View>
        </Pressable>

        {/* 2x2 Service Categories Grid */}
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
            <View style={styles.categoryGrid}>
              {[0, 1, 2, 3].map((idx) => (
                <View key={idx} style={styles.categorySkeletonCard}>
                  <SkeletonBox width={40} height={40} borderRadius={BorderRadius.md} />
                  <SkeletonBox width="76%" height={13} style={{ marginTop: 10 }} />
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
              compact
              iconName="grid-outline"
              title="No Services Available"
              description="Verified Barangay Tinago repair categories will appear here."
              actionText="Refresh"
              onActionPress={() => loadCategories(false)}
            />
          ) : (
            <View style={styles.categoryGrid}>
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
                      styles.categoryCard,
                      pressed && styles.categoryCardPressed,
                    ]}
                  >
                    <View style={[styles.categoryIconBox, { backgroundColor: tint.bg }]}>
                      <Ionicons name={iconName} size={22} color={tint.fg} />
                    </View>
                    <Text style={styles.categoryCardTitle} numberOfLines={1}>
                      {cat.name}
                    </Text>
                    <Text style={styles.categoryCardSub} numberOfLines={1}>
                      Verified pros nearby
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Active Job Quick-Track Strip (Right Below Categories) */}
        {activeRequests.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Track your active service request"
            onPress={() => {
              hapticSelection();
              router.push({
                pathname: '/(seeker)/request-details',
                params: { requestId: activeRequests[0].id },
              });
            }}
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
            </View>
          </Pressable>
        ) : null}

        {/* Barangay Tinago Desks (Grouped Flat ListItem Card) */}
        <View style={styles.sectionBlock}>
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
        </View>

        {/* Tinago Safety & Quality Standards */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title="Tinago Safety & Standards"
            subtitle="Barangay-verified protocols for residents"
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.standardsScroll}
          >
            <View style={styles.standardCard}>
              <StatusBadge label="Barangay Verified" status="success" size="sm" showDot />
              <Text style={styles.standardTitle}>Certified Local Technicians</Text>
              <Text style={styles.standardDesc} numberOfLines={3}>
                Every worker completes barangay identity screening and trade review before listing.
              </Text>
            </View>

            <View style={styles.standardCard}>
              <StatusBadge label="AI Scan Tip" status="accent" size="sm" />
              <Text style={styles.standardTitle}>Clear Photo Quality</Text>
              <Text style={styles.standardDesc} numberOfLines={3}>
                Snap in good lighting within 1 meter of the issue for accurate category matching.
              </Text>
            </View>

            <View style={styles.standardCard}>
              <StatusBadge label="Resident Protection" status="warning" size="sm" />
              <Text style={styles.standardTitle}>Transparent Requests</Text>
              <Text style={styles.standardDesc} numberOfLines={3}>
                Follow every job step from Pending to Completed with direct barangay oversight.
              </Text>
            </View>
          </ScrollView>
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
    gap: Spacing.lg,
  },
  topPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    paddingVertical: 8,
  },
  pillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  bellButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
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
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  pillPressed: {
    opacity: 0.84,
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
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    minHeight: 46,
    gap: Spacing.sm,
    ...Shadows.subtle,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.textTertiary,
  },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 84,
    backgroundColor: Colors.heroDark,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.md,
    ...Shadows.card,
  },
  heroPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.985 }],
  },
  aiBannerIconBox: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md + 2,
    borderCurve: 'continuous',
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBannerCopy: {
    flex: 1,
  },
  aiBannerTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  aiBannerSubtitle: {
    fontSize: Typography.sizes.xs,
    color: '#CBD5E1',
    marginTop: 2,
  },
  aiBannerCtaPill: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  aiBannerCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  sectionBlock: {
    gap: Spacing.xs,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm + 2,
  },
  categoryCard: {
    width: '48.2%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    ...Shadows.subtle,
  },
  categoryCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  categorySkeletonCard: {
    width: '48.2%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  categoryIconBox: {
    width: 42,
    height: 42,
    borderRadius: BorderRadius.md + 2,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  categoryCardTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  categoryCardSub: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  quickTrackPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.heroDark,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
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
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  quickTrackCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  standardsScroll: {
    gap: Spacing.sm + 2,
    paddingRight: Spacing.md,
  },
  standardCard: {
    width: 240,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.xs + 2,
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
    lineHeight: Typography.lineHeights.xs + 2,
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
