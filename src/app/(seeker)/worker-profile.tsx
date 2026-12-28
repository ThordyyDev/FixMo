import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import {
  Avatar,
  Button,
  Divider,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  PulseBeacon,
  SectionHeader,
  SegmentedControl,
  StaggerReveal,
  StatusBadge,
} from '@/components';
import { hapticSelection } from '@/utils/haptics';
import {
  calculateDistanceKm,
  formatDistanceLabel,
  getCategoryIconName,
  getReviewsForWorker,
  getVerifiedWorkerById,
  resolveFallbackTinagoCoords,
  TINAGO_CENTER,
} from '@/services';
import { WorkerDiscoveryProfile, WorkerRatingSummary, WorkerReview } from '@/types';

type ReviewFilter = 'all' | 'highest' | 'written';

export default function SeekerPublicWorkerProfileScreen() {
  const router = useRouter();
  const { workerId, categoryId, imagePath, aiSummary } = useLocalSearchParams<{
    workerId?: string;
    categoryId?: string;
    imagePath?: string;
    aiSummary?: string;
  }>();

  const [worker, setWorker] = useState<WorkerDiscoveryProfile | null>(null);
  const [reviews, setReviews] = useState<WorkerReview[]>([]);
  const [ratingSummary, setRatingSummary] = useState<WorkerRatingSummary>({
    averageRating: null,
    reviewCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  const loadWorker = useCallback(async () => {
    if (!workerId) {
      setError('Worker ID is missing.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [workerRes, revRes] = await Promise.all([
        getVerifiedWorkerById(workerId),
        getReviewsForWorker(workerId),
      ]);
      if (workerRes.error) {
        setError(workerRes.error.message);
      } else if (!workerRes.data) {
        setError('This worker profile was not found or is no longer verified.');
      } else {
        setWorker(workerRes.data);
      }
      if (!revRes.error) {
        setReviews(revRes.data);
        setRatingSummary(revRes.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [workerId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWorker();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWorker]);

  const displayName = worker?.full_name || worker?.username || 'Verified Worker';
  const firstName = displayName.split(' ')[0] || displayName;
  const isAvailable = worker?.availability_status === 'available';

  const primaryServices =
    worker?.services
      ?.map((s) => s.category?.name)
      .filter(Boolean)
      .join(' & ') || 'Skilled Trades';

  const distanceText = worker
    ? formatDistanceLabel(
        calculateDistanceKm(TINAGO_CENTER, resolveFallbackTinagoCoords(worker.service_area))
      )
    : null;

  const writtenCount = useMemo(
    () => reviews.filter((r) => Boolean(r.comment && r.comment.trim())).length,
    [reviews]
  );

  const reviewFilterOptions = useMemo(
    () => [
      { key: 'all' as const, label: 'All', count: reviews.length },
      { key: 'highest' as const, label: 'Highest' },
      { key: 'written' as const, label: 'Written', count: writtenCount },
    ],
    [reviews.length, writtenCount]
  );

  const filteredReviews = useMemo(() => {
    if (reviewFilter === 'highest') {
      return [...reviews].sort((a, b) => b.rating - a.rating);
    }
    if (reviewFilter === 'written') {
      return reviews.filter((r) => Boolean(r.comment && r.comment.trim()));
    }
    return reviews;
  }, [reviews, reviewFilter]);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      {loading ? (
        <SafeAreaView style={styles.centerState}>
          <LoadingIndicator size="large" message="Loading worker profile..." />
        </SafeAreaView>
      ) : error || !worker ? (
        <SafeAreaView style={styles.centerState}>
          <ErrorMessage
            message={error || 'Worker profile unavailable.'}
            onRetry={() => void loadWorker()}
            retryText="Try Again"
          />
          <Button
            title="Go Back"
            variant="outline"
            size="sm"
            onPress={() => router.back()}
            style={{ marginTop: Spacing.md }}
          />
        </SafeAreaView>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Civic Cobalt Hero Header */}
            <View style={styles.heroBanner}>
              <SafeAreaView edges={['top', 'left', 'right']}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  onPress={() => {
                    hapticSelection();
                    router.back();
                  }}
                  style={({ pressed }) => [
                    styles.heroBackBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                  hitSlop={8}
                >
                  <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
                </Pressable>
              </SafeAreaView>
            </View>

            {/* Profile Body */}
            <View style={styles.bodyContainer}>
              {/* Overlapping Rounded Hero Avatar */}
              <View style={styles.avatarOverlapFrame}>
                <Avatar
                  name={displayName}
                  source={worker.avatar_url ? { uri: worker.avatar_url } : undefined}
                  size="xl"
                  shape="rounded"
                  isVerified={worker.verification_status === 'verified'}
                />
              </View>

              {/* Name + Verified Badge */}
              <View style={styles.nameRow}>
                <Text style={styles.workerName}>{displayName}</Text>
                <StatusBadge label="Verified" status="success" size="sm" showDot />
              </View>

              <Text style={styles.workerSubtitle}>
                {primaryServices} · {worker.service_area || 'Barangay Tinago, Cebu'}
                {distanceText ? ` · ${distanceText}` : ''}
              </Text>

              {/* 3-Column Stats Card (Rating | Status | Experience) */}
              <StaggerReveal index={0}>
                <View style={styles.statsCard}>
                  <View style={styles.statCol}>
                    <View style={styles.statValueRow}>
                      <Text style={styles.statValue}>
                        {ratingSummary.averageRating !== null
                          ? ratingSummary.averageRating.toFixed(1)
                          : 'New'}
                      </Text>
                      <Ionicons name="star" size={14} color={Colors.warning} />
                    </View>
                    <Text style={styles.statLabel}>
                      {ratingSummary.reviewCount > 0
                        ? `Rating (${ratingSummary.reviewCount})`
                        : 'Rating'}
                    </Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statCol}>
                    <View style={styles.statValueRow}>
                      {isAvailable ? <PulseBeacon tone="success" size={7} /> : null}
                      <Text
                        style={[
                          styles.statValue,
                          { color: isAvailable ? Colors.successDark : Colors.textSecondary },
                        ]}
                      >
                        {isAvailable ? 'Online' : 'Offline'}
                      </Text>
                    </View>
                    <Text style={styles.statLabel}>Availability</Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statCol}>
                    <Text style={styles.statValue}>
                      {worker.experience_years !== null && worker.experience_years !== undefined
                        ? `${worker.experience_years} yrs`
                        : 'Local'}
                    </Text>
                    <Text style={styles.statLabel}>Experience</Text>
                  </View>
                </View>
              </StaggerReveal>

              {/* About / Bio */}
              {worker.bio ? (
                <View style={styles.sectionBlock}>
                  <SectionHeader title="About" />
                  <View style={styles.infoCard}>
                    <Text style={styles.bioText}>{worker.bio}</Text>
                  </View>
                </View>
              ) : null}

              {/* Offered Services */}
              {worker.services && worker.services.length > 0 ? (
                <View style={styles.servicesWrap}>
                  {worker.services.map((ws) => (
                    <View key={ws.id} style={styles.serviceChip}>
                      <Ionicons
                        name={getCategoryIconName(ws.category?.icon, ws.category?.name)}
                        size={13}
                        color={Colors.accent}
                      />
                      <Text style={styles.serviceChipText}>
                        {ws.category?.name || 'Service'}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <Divider spacing={Spacing.md} />

              {/* Resident Reviews Section */}
              <View style={styles.reviewsSection}>
                <SectionHeader
                  title="Resident Reviews"
                  subtitle={
                    ratingSummary.reviewCount > 0
                      ? `${ratingSummary.reviewCount} verified Barangay Tinago ${
                          ratingSummary.reviewCount === 1 ? 'review' : 'reviews'
                        }`
                      : undefined
                  }
                />

                <SegmentedControl
                  options={reviewFilterOptions}
                  value={reviewFilter}
                  onChange={setReviewFilter}
                />

                {filteredReviews.length === 0 ? (
                  <EmptyState
                    compact
                    iconName="star-outline"
                    title={reviews.length === 0 ? 'No Resident Reviews Yet' : 'No Matching Reviews'}
                    description="Verified Barangay Tinago ratings and written feedback will appear here once residents rate completed jobs."
                  />
                ) : (
                  <View style={styles.reviewsList}>
                    {filteredReviews.map((rev, idx) => (
                      <View key={rev.id}>
                        <View style={styles.reviewRow}>
                          <View style={styles.reviewCardTop}>
                            <Text style={styles.reviewerName}>
                              {rev.reviewer_name || 'Barangay Tinago Resident'}
                            </Text>
                            <View style={styles.reviewStarsRow}>
                              {Array.from({ length: rev.rating }).map((_, starIdx) => (
                                <Ionicons
                                  key={starIdx}
                                  name="star"
                                  size={12}
                                  color={Colors.warning}
                                />
                              ))}
                            </View>
                          </View>
                          {rev.tags && rev.tags.length > 0 ? (
                            <View style={styles.reviewTagsRow}>
                              {rev.tags.map((tag) => (
                                <View key={tag} style={styles.reviewTagPill}>
                                  <Text style={styles.reviewTagText}>{tag}</Text>
                                </View>
                              ))}
                            </View>
                          ) : null}
                          {rev.comment ? (
                            <Text style={styles.reviewComment}>&ldquo;{rev.comment}&rdquo;</Text>
                          ) : null}
                        </View>
                        {idx < filteredReviews.length - 1 ? <Divider /> : null}
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>
          </ScrollView>

          {/* Sticky Bottom CTA Bar */}
          <SafeAreaView edges={['bottom']} style={styles.stickyFooter}>
            <View style={styles.footerRow}>
              <View style={styles.footerPriceCol}>
                <Text style={styles.footerLabel}>Barangay Verified</Text>
                <Text style={styles.footerSubValue}>
                  {isAvailable ? 'Ready for Tinago jobs' : 'Currently unavailable'}
                </Text>
              </View>
              <Button
                title={isAvailable ? `Request ${firstName}` : 'Unavailable'}
                variant={isAvailable ? 'primary' : 'outline'}
                size="md"
                shape="pill"
                disabled={!isAvailable}
                onPress={() =>
                  router.push({
                    pathname: '/(seeker)/request',
                    params: {
                      workerId: worker.worker_id,
                      categoryId: categoryId || undefined,
                      imagePath: imagePath || undefined,
                      aiSummary: aiSummary || undefined,
                    },
                  })
                }
                style={styles.footerCtaBtn}
              />
            </View>
          </SafeAreaView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  scrollContent: {
    paddingBottom: Spacing.xxl,
  },
  heroBanner: {
    backgroundColor: Colors.accent,
    height: 132,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  heroBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
    ...Shadows.subtle,
  },
  bodyContainer: {
    paddingHorizontal: Spacing.lg,
  },
  avatarOverlapFrame: {
    alignSelf: 'flex-start',
    padding: 4,
    borderRadius: BorderRadius.xl + 4,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
    marginTop: -40,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  workerName: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  workerSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: Spacing.lg,
    fontVariant: ['tabular-nums'],
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.lg,
    ...Shadows.subtle,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.divider,
  },
  sectionBlock: {
    marginBottom: Spacing.md,
  },
  infoCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  bioText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.sm,
  },
  servicesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  serviceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  serviceChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
  reviewsSection: {
    gap: Spacing.sm,
  },
  reviewsList: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  reviewRow: {
    padding: Spacing.md,
    gap: 6,
  },
  reviewCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewerName: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  reviewStarsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  reviewTagPill: {
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  reviewTagText: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  reviewComment: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  stickyFooter: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm + 2,
    paddingBottom: Spacing.sm,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  footerPriceCol: {
    flex: 1,
  },
  footerLabel: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
  },
  footerSubValue: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: 1,
  },
  footerCtaBtn: {
    minWidth: 168,
  },
});
