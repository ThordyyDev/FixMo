import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
} from '@/constants/theme';
import {
  Button,
  EmptyState,
  ErrorMessage,
  SkeletonBox,
  StatusBadge,
} from '@/components';
import { useRole } from '@/contexts/RoleContext';
import { getServiceCategories, getCategoryIconName } from '@/services';
import { ServiceCategory } from '@/types';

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
  const { switchToWorker } = useRole();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [helpdeskModalVisible, setHelpdeskModalVisible] = useState<boolean>(false);

  const loadCategories = useCallback(async (isPull = false) => {
    if (!isPull) setLoadingCategories(true);
    setCategoriesError(null);

    const { data, error } = await getServiceCategories();
    if (error) {
      setCategoriesError(error.message);
    } else {
      setCategories(data);
    }

    setLoadingCategories(false);
    setRefreshing(false);
  }, []);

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
        {/* Top Bar Pills (Draft v4) */}
        <View style={styles.topPillsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Browse workers in Barangay Tinago, Cebu"
            onPress={() => router.push('/(seeker)/search')}
            style={({ pressed }) => [styles.locationPill, pressed && styles.pillPressed]}
          >
            <View style={styles.liveDot} />
            <Text style={styles.pillText}>Barangay Tinago, Cebu</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Switch to Worker Mode"
            onPress={switchToWorker}
            style={({ pressed }) => [styles.rolePill, pressed && styles.pillPressed]}
          >
            <Text style={styles.pillText}>Worker Mode</Text>
            <View style={styles.miniSwitchTrack}>
              <View style={styles.miniSwitchThumb} />
            </View>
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
              <Text style={styles.seeAllLink}>See All →</Text>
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

      {/* Helpdesk Info Modal */}
      <Modal
        visible={helpdeskModalVisible}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setHelpdeskModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Barangay Tinago Helpdesk</Text>
            <Text style={styles.modalBody}>
              All skilled workers listed on FixMo are reviewed and verified by Barangay Tinago administrators.{'\n\n'}
              Desk Hours: Monday–Saturday, 8:00 AM – 5:00 PM at Barangay Tinago Hall, Cebu City.
            </Text>
            <Button
              title="Close"
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => setHelpdeskModalVisible(false)}
            />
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
    gap: Spacing.sm,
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
  rolePill: {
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
  miniSwitchTrack: {
    width: 24,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#E2E8F0',
    padding: 2,
    justifyContent: 'center',
  },
  miniSwitchThumb: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.surface,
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
