import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  Avatar,
  StatusBadge,
  Card,
  ConfirmBottomSheet,
  TextInput,
  TinagoMapView,
  Button,
  EmptyState,
  ErrorMessage,
  SkeletonCard,
} from '@/components';
import {
  calculateDistanceKm,
  formatDistanceLabel,
  getVerifiedWorkers,
  getServiceCategories,
  getCategoryIconName,
  filterVerifiedWorkers,
  getWorkerRatingSummariesMap,
  resolveFallbackTinagoCoords,
  TINAGO_CENTER,
} from '@/services';
import {
  WorkerDiscoveryProfile,
  WorkerRatingSummary,
  ServiceCategory,
} from '@/types';

export default function SeekerSearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    categoryId?: string;
    imagePath?: string;
    aiSummary?: string;
  }>();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(params.categoryId || 'All');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedWorker, setSelectedWorker] = useState<WorkerDiscoveryProfile | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | '5star'>('all');

  // Synchronize categoryId param from Home or AI diagnostic navigation
  useEffect(() => {
    if (!params.categoryId) return;
    const timer = setTimeout(() => {
      setSelectedCategoryId(params.categoryId as string);
    }, 0);
    return () => clearTimeout(timer);
  }, [params.categoryId]);

  // Supabase Data State
  const [workers, setWorkers] = useState<WorkerDiscoveryProfile[]>([]);
  const [ratingsMap, setRatingsMap] = useState<Record<string, WorkerRatingSummary>>({});
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load verified workers & categories
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [workersRes, categoriesRes] = await Promise.all([
        getVerifiedWorkers(),
        getServiceCategories(),
      ]);

      if (workersRes.error) {
        setError(workersRes.error.message);
      } else {
        setWorkers(workersRes.data);
        const ids = workersRes.data.map((w) => w.worker_id);
        if (ids.length > 0) {
          const rMap = await getWorkerRatingSummariesMap(ids);
          setRatingsMap(rMap);
        }
      }

      if (categoriesRes.data) {
        setCategories(categoriesRes.data);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load worker directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Fast, responsive client-side filtering without refetch flicker
  const filteredWorkers = useMemo(() => {
    return filterVerifiedWorkers(workers, {
      searchQuery,
      categoryId: selectedCategoryId,
    });
  }, [workers, searchQuery, selectedCategoryId]);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      {/* Top Header & Search Area */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </Pressable>
          <View style={styles.headerTextGroup}>
            <Text style={styles.title} numberOfLines={1}>Find a Worker</Text>
            <Text style={styles.subtitle} numberOfLines={1}>Tinago Verified Pros</Text>
          </View>
          <View style={styles.viewToggle}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: viewMode === 'list' }}
              onPress={() => setViewMode('list')}
              style={[styles.viewToggleBtn, viewMode === 'list' && styles.viewToggleBtnActive]}
            >
              <Text
                style={[
                  styles.viewToggleText,
                  viewMode === 'list' && styles.viewToggleTextActive,
                ]}
              >
                List
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: viewMode === 'map' }}
              onPress={() => setViewMode('map')}
              style={[styles.viewToggleBtn, viewMode === 'map' && styles.viewToggleBtnActive]}
            >
              <Text
                style={[
                  styles.viewToggleText,
                  viewMode === 'map' && styles.viewToggleTextActive,
                ]}
              >
                Map
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Search input */}
        <TextInput
          placeholder="Search by worker name, skill, bio, or area..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          leftIcon={<Ionicons name="search" size={20} color={Colors.textSecondary} />}
          rightIcon={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search text"
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={{ opacity: searchQuery.length > 0 ? 1 : 0 }}
              pointerEvents={searchQuery.length > 0 ? 'auto' : 'none'}
            >
              <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
            </Pressable>
          }
          containerStyle={styles.searchContainer}
        />

        {/* Dynamic Category Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filtersScroll}
        >
          {/* "All" Option */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filter by all categories"
            onPress={() => setSelectedCategoryId('All')}
            style={[
              styles.filterChip,
              selectedCategoryId === 'All' && styles.filterChipActive,
            ]}
          >
            <Ionicons
              name="grid-outline"
              size={14}
              color={selectedCategoryId === 'All' ? Colors.textInverse : Colors.textSecondary}
            />
            <Text
              style={[
                styles.filterChipText,
                selectedCategoryId === 'All' && styles.filterChipTextActive,
              ]}
            >
              All Categories
            </Text>
          </Pressable>

          {/* Dynamic Categories from Supabase */}
          {categories.map((category) => {
            const isActive = selectedCategoryId === category.id;
            const iconName = getCategoryIconName(category.icon, category.name);

            return (
              <Pressable
                key={category.id}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${category.name}`}
                onPress={() => setSelectedCategoryId(category.id)}
                style={[
                  styles.filterChip,
                  isActive && styles.filterChipActive,
                ]}
              >
                <Ionicons
                  name={iconName}
                  size={14}
                  color={isActive ? Colors.textInverse : Colors.textSecondary}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    isActive && styles.filterChipTextActive,
                  ]}
                >
                  {category.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content Area: Full-Bleed Map View vs Scrollable Worker List */}
      {!loading && !error && filteredWorkers.length > 0 && viewMode === 'map' ? (
        <View style={styles.fullBleedMapWrap}>
          <TinagoMapView
            mode="directory"
            fullBleed
            height={560}
            directoryPins={filteredWorkers.map((worker, idx) => {
              const base = resolveFallbackTinagoCoords(worker.service_area);
              const offset = (idx % 5) * 0.00035;
              return {
                id: worker.worker_id,
                label: worker.full_name || worker.username,
                available: worker.availability_status === 'available',
                latitude: base.latitude + offset,
                longitude: base.longitude + (idx % 2 === 0 ? offset : -offset),
              };
            })}
            onSelectDirectoryPin={(workerId) =>
              router.push({
                pathname: '/(seeker)/worker-profile',
                params: {
                  workerId,
                  categoryId: selectedCategoryId !== 'All' ? selectedCategoryId : undefined,
                  imagePath: params.imagePath || undefined,
                  aiSummary: params.aiSummary || undefined,
                },
              })
            }
          />

          {/* Floating Top Status Pill over Map */}
          <View style={styles.floatingMapCountPill}>
            <View style={styles.mapLiveDot} />
            <Text style={styles.mapZoneBadgeText}>
              {filteredWorkers.length} Verified {filteredWorkers.length === 1 ? 'Pro' : 'Pros'} in
              Tinago
            </Text>
          </View>

          {/* Floating Bottom Worker Preview Card (Airbnb / Grab Style) */}
          {filteredWorkers[0] ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(seeker)/worker-profile',
                  params: {
                    workerId: filteredWorkers[0].worker_id,
                    categoryId: selectedCategoryId !== 'All' ? selectedCategoryId : undefined,
                    imagePath: params.imagePath || undefined,
                    aiSummary: params.aiSummary || undefined,
                  },
                })
              }
              style={styles.floatingMapWorkerCard}
            >
              <Avatar
                name={filteredWorkers[0].full_name || filteredWorkers[0].username}
                size="md"
                isVerified={filteredWorkers[0].verification_status === 'verified'}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.floatingWorkerName} numberOfLines={1}>
                  {filteredWorkers[0].full_name || filteredWorkers[0].username}
                </Text>
                <Text style={styles.floatingWorkerSub} numberOfLines={1}>
                  {filteredWorkers[0].services?.[0]?.category?.name || 'Skilled Technician'} •{' '}
                  {filteredWorkers[0].availability_status === 'available'
                    ? 'Available Now'
                    : 'Busy'}
                </Text>
              </View>
              <View style={styles.floatingWorkerCta}>
                <Text style={styles.floatingWorkerCtaText}>View</Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : (
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {/* Loading State (Draft v4 Skeletons) */}
        {loading && (
          <View style={[styles.stateWrapper, { gap: Spacing.md }]}>
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
          </View>
        )}

        {/* Error State with Retry */}
        {!loading && error && (
          <View style={styles.stateWrapper}>
            <ErrorMessage
              message={error}
              onRetry={loadData}
              retryText="Try Again"
            />
          </View>
        )}

        {/* Empty State: No Workers in Entire Directory */}
        {!loading && !error && workers.length === 0 && (
          <View style={styles.stateWrapper}>
            <EmptyState
              iconName="people-outline"
              title="No Verified Workers Found"
              description="Skilled workers will appear here once officially verified by Barangay Tinago administrators."
              actionText="Refresh Directory"
              onActionPress={loadData}
            />
          </View>
        )}

        {/* Empty State: Filter Returned No Results */}
        {!loading && !error && workers.length > 0 && filteredWorkers.length === 0 && (
          <View style={styles.stateWrapper}>
            <EmptyState
              iconName="search-outline"
              title="No Matching Workers Found"
              description="No verified workers matched your selected category or search keyword in Barangay Tinago."
              actionText="Reset Filters"
              onActionPress={() => {
                setSearchQuery('');
                setSelectedCategoryId('All');
              }}
            />
          </View>
        )}

        {!loading && !error && filteredWorkers.length > 0 && viewMode === 'list' && (
          <>
            <View style={styles.resultsCountRow}>
              <Text style={styles.resultsCount}>
                Verified Workers in Tinago ({filteredWorkers.length})
              </Text>
              {selectedCategoryId !== 'All' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear category filter"
                  onPress={() => setSelectedCategoryId('All')}
                >
                  <Text style={styles.clearFilterText}>Show All</Text>
                </Pressable>
              )}
            </View>

            {filteredWorkers.map((worker) => {
              const displayName = worker.full_name || worker.username;
              const isAvailable = worker.availability_status === 'available';

              return (
                <Card key={worker.worker_id} variant="outlined" style={styles.workerCard}>
                  {/* Top Row: Avatar & Profile Info */}
                  <View style={styles.cardTopRow}>
                    <Avatar
                      name={displayName}
                      size="lg"
                      isVerified={worker.verification_status === 'verified'}
                    />

                    <View style={styles.workerInfo}>
                      <View style={styles.nameStatusRow}>
                        <View style={styles.nameGroup}>
                          <Text style={styles.workerName} numberOfLines={1}>
                            {displayName}
                          </Text>
                          <Text style={styles.workerHandle}>@{worker.username}</Text>
                        </View>

                        {/* Availability Status Badge */}
                        <StatusBadge
                          label={isAvailable ? 'Available' : 'Unavailable'}
                          status={isAvailable ? 'success' : 'neutral'}
                          size="sm"
                          showDot
                        />
                      </View>

                      {/* Verification Status + Live Rating + Distance Badge */}
                      <View style={styles.verificationBadgeRow}>
                        <View style={styles.barangayVerifiedPill}>
                          <Ionicons name="shield-checkmark" size={12} color={Colors.successDark} />
                          <Text style={styles.barangayVerifiedText}>Barangay Verified</Text>
                        </View>
                        {ratingsMap[worker.worker_id]?.averageRating ? (
                          <View style={styles.ratingMiniPill}>
                            <Ionicons name="star" size={11} color={Colors.warning} />
                            <Text style={styles.ratingMiniText}>
                              {ratingsMap[worker.worker_id].averageRating?.toFixed(1)} (
                              {ratingsMap[worker.worker_id].reviewCount})
                            </Text>
                          </View>
                        ) : null}
                        <View style={styles.distanceMiniPill}>
                          <Ionicons name="navigate-outline" size={11} color={Colors.accent} />
                          <Text style={styles.distanceMiniText}>
                            {formatDistanceLabel(
                              calculateDistanceKm(
                                TINAGO_CENTER,
                                resolveFallbackTinagoCoords(worker.service_area)
                              )
                            )}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* Worker Bio (if provided) */}
                  {worker.bio ? (
                    <Text style={styles.bioText} numberOfLines={3}>
                      {worker.bio}
                    </Text>
                  ) : null}

                  {/* Offered Services / Categories */}
                  {worker.services && worker.services.length > 0 ? (
                    <View style={styles.servicesRow}>
                      {worker.services.map((ws) => (
                        <View key={ws.id} style={styles.servicePill}>
                          <Ionicons
                            name={getCategoryIconName(ws.category?.icon, ws.category?.name)}
                            size={12}
                            color={Colors.accent}
                          />
                          <Text style={styles.servicePillText}>
                            {ws.category?.name || 'Service'}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {/* Divider */}
                  <View style={styles.cardDivider} />

                  {/* Metadata Row: Experience & Service Area + View Profile link */}
                  <View style={styles.metaRow}>
                    <View style={styles.metaLeftGroup}>
                      {worker.experience_years !== null && worker.experience_years !== undefined ? (
                        <Text style={styles.metaText}>
                          {worker.experience_years} {worker.experience_years === 1 ? 'yr' : 'yrs'} exp
                        </Text>
                      ) : null}
                      {worker.experience_years !== null &&
                      worker.experience_years !== undefined &&
                      worker.service_area ? (
                        <Text style={styles.metaDot}>•</Text>
                      ) : null}
                      {worker.service_area ? (
                        <Text style={styles.metaText} numberOfLines={1}>
                          {worker.service_area}
                        </Text>
                      ) : null}
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`View profile of ${displayName}`}
                      onPress={() =>
                        router.push({
                          pathname: '/(seeker)/worker-profile',
                          params: {
                            workerId: worker.worker_id,
                            categoryId: selectedCategoryId !== 'All' ? selectedCategoryId : undefined,
                            imagePath: params.imagePath || undefined,
                            aiSummary: params.aiSummary || undefined,
                          },
                        })
                      }
                      hitSlop={8}
                    >
                      <Text style={styles.viewProfileLink}>View Profile ›</Text>
                    </Pressable>
                  </View>

                  {/* Full-Width Pill Request Service CTA (v5 Mockup) */}
                  <View style={styles.cardActionRow}>
                    <Button
                      title={isAvailable ? 'Request Service' : 'Worker Unavailable'}
                      variant={isAvailable ? 'primary' : 'outline'}
                      size="md"
                      fullWidth
                      disabled={!isAvailable}
                      onPress={() => {
                        router.push({
                          pathname: '/(seeker)/request',
                          params: {
                            workerId: worker.worker_id,
                            categoryId:
                              selectedCategoryId !== 'All' &&
                              worker.services?.some((s) => s.category_id === selectedCategoryId)
                                ? selectedCategoryId
                                : undefined,
                            imagePath: params.imagePath || undefined,
                            aiSummary: params.aiSummary || undefined,
                          },
                        });
                      }}
                      style={styles.requestPillBtn}
                    />
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </ScrollView>
      )}

      {/* Public Worker Profile + Reviews Bottom Sheet */}
      <ConfirmBottomSheet
        visible={selectedWorker !== null}
        onClose={() => setSelectedWorker(null)}
        title={selectedWorker?.full_name || selectedWorker?.username || 'Verified Worker'}
        subtitle={
          selectedWorker
            ? `@${selectedWorker.username} • ${selectedWorker.service_area || 'Barangay Tinago, Cebu'}`
            : undefined
        }
        confirmLabel={
          selectedWorker?.availability_status === 'available'
            ? 'Request Service'
            : undefined
        }
        onConfirm={
          selectedWorker?.availability_status === 'available'
            ? () => {
                const target = selectedWorker;
                setSelectedWorker(null);
                router.push({
                  pathname: '/(seeker)/request',
                  params: {
                    workerId: target.worker_id,
                    categoryId:
                      selectedCategoryId !== 'All' &&
                      target.services?.some((s) => s.category_id === selectedCategoryId)
                        ? selectedCategoryId
                        : undefined,
                  },
                });
              }
            : undefined
        }
        cancelLabel="Close"
      >
        {selectedWorker ? (
          <View style={styles.profileSheetBody}>
            <View style={styles.profileSheetBadges}>
              <StatusBadge
                label="Barangay Verified"
                status="success"
                size="sm"
                showDot
              />
              <StatusBadge
                label={
                  selectedWorker.availability_status === 'available'
                    ? 'Available Now'
                    : 'Unavailable'
                }
                status={
                  selectedWorker.availability_status === 'available' ? 'accent' : 'neutral'
                }
                size="sm"
              />
              {selectedWorker.experience_years !== null &&
              selectedWorker.experience_years !== undefined ? (
                <View style={styles.expChip}>
                  <Text style={styles.expChipText}>
                    {selectedWorker.experience_years} yrs exp
                  </Text>
                </View>
              ) : null}
            </View>

            {selectedWorker.bio ? (
              <Text style={styles.profileSheetBio}>{selectedWorker.bio}</Text>
            ) : null}

            {selectedWorker.services && selectedWorker.services.length > 0 ? (
              <View style={styles.servicesRow}>
                {selectedWorker.services.map((ws) => (
                  <View key={ws.id} style={styles.servicePill}>
                    <Ionicons
                      name={getCategoryIconName(ws.category?.icon, ws.category?.name)}
                      size={12}
                      color={Colors.accent}
                    />
                    <Text style={styles.servicePillText}>
                      {ws.category?.name || 'Service'}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Resident Reviews Preview (Ready for Upcoming Ratings Feature) */}
            <View style={styles.reviewsSection}>
              <View style={styles.reviewsHeaderRow}>
                <Text style={styles.reviewsTitle}>Resident Reviews</Text>
                <View style={styles.reviewFilterRow}>
                  <Pressable
                    onPress={() => setReviewFilter('all')}
                    style={[
                      styles.reviewFilterPill,
                      reviewFilter === 'all' && styles.reviewFilterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.reviewFilterText,
                        reviewFilter === 'all' && styles.reviewFilterTextActive,
                      ]}
                    >
                      All
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setReviewFilter('5star')}
                    style={[
                      styles.reviewFilterPill,
                      reviewFilter === '5star' && styles.reviewFilterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.reviewFilterText,
                        reviewFilter === '5star' && styles.reviewFilterTextActive,
                      ]}
                    >
                      5 ★
                    </Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.reviewsPlaceholderCard}>
                <Ionicons name="star-outline" size={18} color={Colors.warning} />
                <Text style={styles.reviewsPlaceholderText}>
                  No resident reviews yet. Verified ratings from completed Barangay Tinago jobs
                  will appear here.
                </Text>
              </View>
            </View>
          </View>
        ) : null}
      </ConfirmBottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextGroup: {
    flex: 1,
  },
  title: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  searchContainer: {
    marginBottom: Spacing.sm,
  },
  filtersScroll: {
    paddingVertical: 2,
    gap: Spacing.xs,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: Spacing.xs,
  },
  filterChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
    ...Shadows.subtle,
  },
  filterChipText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  filterChipTextActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.bold,
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxxl + Spacing.lg,
  },
  fullBleedMapWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#EEF2F6',
  },
  floatingMapCountPill: {
    position: 'absolute',
    top: Spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    ...Shadows.card,
  },
  floatingMapWorkerCard: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    ...Shadows.elevated,
  },
  floatingWorkerName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  floatingWorkerSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  floatingWorkerCta: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  floatingWorkerCtaText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  stateWrapper: {
    paddingVertical: Spacing.xxl,
  },
  resultsCountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
    paddingHorizontal: 2,
  },
  resultsCount: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  clearFilterText: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },
  workerCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  workerInfo: {
    flex: 1,
  },
  nameStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  nameGroup: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  workerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  workerHandle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  verificationBadgeRow: {
    marginTop: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  ratingMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.warningLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ratingMiniText: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
  },
  distanceMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  distanceMiniText: {
    fontSize: 11,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  barangayVerifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.successLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.xs,
    borderWidth: 1,
    borderColor: Colors.successBorder,
  },
  barangayVerifiedText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.successDark,
  },
  bioText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.sm,
  },
  servicesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  servicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  servicePillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.accent,
  },
  cardDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  metaLeftGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaDot: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  viewProfileLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
    flexShrink: 1,
  },
  cardActionRow: {
    marginTop: Spacing.xs,
  },
  requestPillBtn: {
    borderRadius: BorderRadius.full,
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    padding: 3,
    gap: 2,
  },
  viewToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  viewToggleBtnActive: {
    backgroundColor: Colors.accent,
  },
  viewToggleText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  viewToggleTextActive: {
    color: Colors.textInverse,
  },
  mapPreviewCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadows.card,
  },
  mapCanvas: {
    backgroundColor: '#EBF2FE',
    padding: Spacing.lg,
    gap: Spacing.md,
    minHeight: 260,
    justifyContent: 'space-between',
  },
  mapZoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mapLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.success,
  },
  mapZoneBadgeText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  mapPinsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  mapWorkerPin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    ...Shadows.subtle,
  },
  mapWorkerPinMuted: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mapWorkerPinText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    maxWidth: 140,
  },
  mapWorkerPinTextMuted: {
    color: Colors.textSecondary,
  },
  mapHelperText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  profileSheetBody: {
    gap: Spacing.md,
  },
  profileSheetBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  expChip: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  expChipText: {
    fontSize: 11,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  profileSheetBio: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  reviewsSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  reviewsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewsTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  reviewFilterRow: {
    flexDirection: 'row',
    gap: 6,
  },
  reviewFilterPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceSecondary,
  },
  reviewFilterPillActive: {
    backgroundColor: Colors.accentLight,
  },
  reviewFilterText: {
    fontSize: 11,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  reviewFilterTextActive: {
    color: Colors.accent,
  },
  reviewsPlaceholderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  reviewsPlaceholderText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 17,
  },
});
