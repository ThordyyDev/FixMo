import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Platform,
  RefreshControl,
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
  Divider,
  PulseBeacon,
  SegmentedControl,
  StaggerReveal,
  TextInput,
  TinagoMapView,
  Button,
  EmptyState,
  ErrorMessage,
  SkeletonCard,
} from '@/components';
import { useFloatingTabClearance } from '@/hooks';
import { hapticSelection } from '@/utils/haptics';
import {
  calculateDistanceKm,
  formatDistanceLabel,
  getVerifiedWorkers,
  getServiceCategories,
  getCategoryIconName,
  getWorkerAvailabilityDisplay,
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

const VIEW_MODE_OPTIONS: { key: 'list' | 'map'; label: string }[] = [
  { key: 'list', label: 'List' },
  { key: 'map', label: 'Map' },
];

export default function SeekerSearchScreen() {
  const router = useRouter();
  const tabClearance = useFloatingTabClearance({ hasFabOverhang: true });
  const params = useLocalSearchParams<{
    categoryId?: string;
    aiCategoryName?: string;
    imagePath?: string;
    aiSummary?: string;
  }>();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(params.categoryId || 'All');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedMapWorkerId, setSelectedMapWorkerId] = useState<string | null>(null);
  const [mapCardDismissed, setMapCardDismissed] = useState(false);
  const [aiContextDismissed, setAiContextDismissed] = useState(false);

  // Supabase Data State
  const [workers, setWorkers] = useState<WorkerDiscoveryProfile[]>([]);
  const [ratingsMap, setRatingsMap] = useState<Record<string, WorkerRatingSummary>>({});
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Synchronize categoryId / aiCategoryName params and AI context on param or focus changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setAiContextDismissed(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [params.imagePath, params.aiSummary]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (params.categoryId) {
        setSelectedCategoryId(params.categoryId);
      } else if (params.aiCategoryName && categories.length > 0) {
        const matched = categories.find(
          (c) => c.name.toLowerCase() === params.aiCategoryName?.toLowerCase()
        );
        if (matched) {
          setSelectedCategoryId(matched.id);
        } else {
          setSelectedCategoryId('All');
        }
      } else if (!params.aiCategoryName) {
        setSelectedCategoryId('All');
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [params.categoryId, params.aiCategoryName, categories]);

  const hasAiContext = !aiContextDismissed && Boolean(params.imagePath || params.aiSummary);
  const activeImagePath = hasAiContext ? params.imagePath : undefined;
  const activeAiSummary = hasAiContext ? params.aiSummary : undefined;

  // Load verified workers & categories
  const loadData = useCallback(async (isPullToRefresh = false) => {
    if (!isPullToRefresh) {
      setLoading(true);
    }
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load worker directory.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadData(true);
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      if (params.categoryId) {
        setSelectedCategoryId(params.categoryId);
      } else if (!params.aiCategoryName) {
        setSelectedCategoryId('All');
      }
      loadData();
    }, [loadData, params.categoryId, params.aiCategoryName])
  );

  // Fast, responsive client-side filtering without refetch flicker
  const filteredWorkers = useMemo(() => {
    return filterVerifiedWorkers(workers, {
      searchQuery,
      categoryId: selectedCategoryId,
    });
  }, [workers, searchQuery, selectedCategoryId]);

  // Active worker shown in the floating Map preview card
  const activeMapWorker = useMemo(() => {
    if (filteredWorkers.length === 0) return null;
    if (selectedMapWorkerId) {
      const matched = filteredWorkers.find((w) => w.worker_id === selectedMapWorkerId);
      if (matched) return matched;
    }
    return filteredWorkers[0];
  }, [filteredWorkers, selectedMapWorkerId]);

  const navigateToProfile = (workerId: string) => {
    router.push({
      pathname: '/(seeker)/worker-profile',
      params: {
        workerId,
        categoryId: selectedCategoryId !== 'All' ? selectedCategoryId : undefined,
        imagePath: activeImagePath || undefined,
        aiSummary: activeAiSummary || undefined,
      },
    });
  };

  const navigateToBook = (worker: WorkerDiscoveryProfile) => {
    router.push({
      pathname: '/(seeker)/request',
      params: {
        workerId: worker.worker_id,
        categoryId:
          selectedCategoryId !== 'All' &&
          worker.services?.some((s) => s.category_id === selectedCategoryId)
            ? selectedCategoryId
            : undefined,
        imagePath: activeImagePath || undefined,
        aiSummary: activeAiSummary || undefined,
      },
    });
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      {/* Top Header & Search Area */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </Pressable>
          <View style={styles.headerTextGroup}>
            <Text style={styles.title} numberOfLines={1}>
              Find a Worker
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              Tinago Verified Workers
            </Text>
          </View>
          <SegmentedControl
            options={VIEW_MODE_OPTIONS}
            value={viewMode}
            onChange={setViewMode}
            style={styles.viewSegmented}
          />
        </View>

        {/* Search input */}
        <TextInput
          surface="subtle"
          placeholder="Search by worker name, skill, bio, or area..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          leftIcon={<Ionicons name="search" size={18} color={Colors.textSecondary} />}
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

        {/* Dismissible AI Scan Context Banner */}
        {hasAiContext ? (
          <View style={styles.aiContextBanner}>
            <Ionicons name="sparkles" size={15} color={Colors.accent} />
            <View style={styles.aiContextCopy}>
              <Text style={styles.aiContextTitle} numberOfLines={1}>
                AI Scan Attached
              </Text>
              {activeAiSummary ? (
                <Text style={styles.aiContextSub} numberOfLines={1}>
                  {activeAiSummary}
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Discard attached AI scan context"
              onPress={() => {
                hapticSelection();
                setAiContextDismissed(true);
              }}
              hitSlop={8}
              style={styles.aiContextCloseBtn}
            >
              <Ionicons name="close" size={15} color={Colors.accent} />
            </Pressable>
          </View>
        ) : null}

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
            onPress={() => {
              hapticSelection();
              setSelectedCategoryId('All');
            }}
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
                onPress={() => {
                  hapticSelection();
                  setSelectedCategoryId(category.id);
                }}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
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
            height="100%"
            style={styles.mapFlex}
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
            onSelectDirectoryPin={(workerId) => {
              hapticSelection();
              setSelectedMapWorkerId(workerId);
              setMapCardDismissed(false);
            }}
          />

          {/* Floating Top Status Pill over Map */}
          <View style={styles.floatingMapCountPill}>
            <PulseBeacon tone="success" size={8} />
            <Text style={styles.mapZoneBadgeText}>
              {filteredWorkers.length} Verified {filteredWorkers.length === 1 ? 'Worker' : 'Workers'} in
              Tinago
            </Text>
          </View>

          {/* Floating Bottom Worker Preview Card */}
          {activeMapWorker && !mapCardDismissed ? (() => {
            const mapWorkerAvail = getWorkerAvailabilityDisplay(
              activeMapWorker.availability_status
            );
            return (
              <View
                style={[
                  styles.floatingMapWorkerCard,
                  { bottom: tabClearance },
                ]}
              >
                <View style={styles.floatingWorkerTop}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`View profile of ${
                      activeMapWorker.full_name || activeMapWorker.username
                    }`}
                    onPress={() => {
                      hapticSelection();
                      navigateToProfile(activeMapWorker.worker_id);
                    }}
                    style={({ pressed }) => [
                      styles.floatingWorkerTapArea,
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <Avatar
                      name={activeMapWorker.full_name || activeMapWorker.username}
                      source={
                        activeMapWorker.avatar_url
                          ? { uri: activeMapWorker.avatar_url }
                          : undefined
                      }
                      size="md"
                      isVerified={activeMapWorker.verification_status === 'verified'}
                    />
                    <View style={styles.floatingWorkerInfo}>
                      <Text style={styles.floatingWorkerName} numberOfLines={1}>
                        {activeMapWorker.full_name || activeMapWorker.username}
                      </Text>
                      <View style={styles.floatingWorkerSubRow}>
                        <StatusBadge
                          label={mapWorkerAvail.label}
                          status={mapWorkerAvail.isAvailable ? 'success' : 'neutral'}
                          size="sm"
                          showDot
                        />
                        <Text style={styles.floatingWorkerSub} numberOfLines={1}>
                          {activeMapWorker.services?.[0]?.category?.name || 'Technician'} ·{' '}
                          {formatDistanceLabel(
                            calculateDistanceKm(
                              TINAGO_CENTER,
                              resolveFallbackTinagoCoords(activeMapWorker.service_area)
                            )
                          )}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss worker preview"
                    hitSlop={8}
                    onPress={() => {
                      hapticSelection();
                      setMapCardDismissed(true);
                    }}
                    style={({ pressed }) => [
                      styles.floatingDismissBtn,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Ionicons name="close" size={16} color={Colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.floatingWorkerActions}>
                  <Button
                    title="View Profile"
                    variant="outline"
                    size="sm"
                    onPress={() => navigateToProfile(activeMapWorker.worker_id)}
                    style={styles.floatingActionBtn}
                  />
                  <Button
                    title={mapWorkerAvail.isAvailable ? 'Book' : 'Offline'}
                    variant="primary"
                    size="sm"
                    disabled={!mapWorkerAvail.isAvailable}
                    onPress={() => navigateToBook(activeMapWorker)}
                    style={styles.floatingActionBtn}
                  />
                </View>
              </View>
            );
          })() : null}
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, { paddingBottom: tabClearance }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[Colors.accent]}
              tintColor={Colors.accent}
            />
          }
        >
          {/* Loading State */}
          {loading && (
            <View style={[styles.stateWrapper, { gap: Spacing.md }]}>
              <SkeletonCard lines={3} />
              <SkeletonCard lines={3} />
            </View>
          )}

          {/* Error State with Retry */}
          {!loading && error && (
            <View style={styles.stateWrapper}>
              <ErrorMessage message={error} onRetry={loadData} retryText="Try Again" />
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
                    onPress={() => {
                      hapticSelection();
                      setSelectedCategoryId('All');
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.clearFilterText}>Show All</Text>
                  </Pressable>
                )}
              </View>

              {filteredWorkers.map((worker, idx) => {
                const displayName = worker.full_name || worker.username;
                const availability = getWorkerAvailabilityDisplay(worker.availability_status);
                const ratingSummary = ratingsMap[worker.worker_id];
                const distanceLabel = formatDistanceLabel(
                  calculateDistanceKm(
                    TINAGO_CENTER,
                    resolveFallbackTinagoCoords(worker.service_area)
                  )
                );

                return (
                  <StaggerReveal key={worker.worker_id} index={Math.min(idx, 6)}>
                    <Card variant="outlined" style={styles.workerCard}>
                      {/* Tappable Top Row & Bio -> Worker Profile */}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View profile of ${displayName}`}
                        onPress={() => {
                          hapticSelection();
                          navigateToProfile(worker.worker_id);
                        }}
                        style={({ pressed }) => pressed && { opacity: 0.78 }}
                      >
                        <View style={styles.cardTopRow}>
                          <Avatar
                            name={displayName}
                            source={worker.avatar_url ? { uri: worker.avatar_url } : undefined}
                            size="lg"
                            isVerified={worker.verification_status === 'verified'}
                          />

                          <View style={styles.workerInfo}>
                            <View style={styles.nameStatusRow}>
                              <View style={styles.nameGroup}>
                                <Text style={styles.workerName} numberOfLines={1}>
                                  {displayName}
                                </Text>
                                <Text style={styles.workerHandle} numberOfLines={1}>
                                  @{worker.username}
                                </Text>
                              </View>

                              <StatusBadge
                                label={availability.label}
                                status={availability.isAvailable ? 'success' : 'neutral'}
                                size="sm"
                                showDot
                              />
                            </View>

                            {/* Crisp Inline Metadata Row (Direction A — No Mixed-Radius Badge Soup) */}
                            <View style={styles.inlineMetaRow}>
                              {ratingSummary?.averageRating ? (
                                <>
                                  <Ionicons name="star" size={12} color={Colors.warning} />
                                  <Text style={styles.inlineMetaRating}>
                                    {ratingSummary.averageRating.toFixed(1)} (
                                    {ratingSummary.reviewCount})
                                  </Text>
                                  <Text style={styles.inlineMetaDot}>·</Text>
                                </>
                              ) : null}
                              <Text style={styles.inlineMetaValue}>{distanceLabel}</Text>
                              <Text style={styles.inlineMetaDot}>·</Text>
                              <Ionicons
                                name="shield-checkmark"
                                size={12}
                                color={Colors.successDark}
                              />
                              <Text style={styles.inlineMetaVerified}>Verified</Text>
                            </View>
                          </View>
                        </View>

                        {/* Worker Bio (if provided) */}
                        {worker.bio ? (
                          <Text style={styles.bioText} numberOfLines={2}>
                            {worker.bio}
                          </Text>
                        ) : null}
                      </Pressable>

                    {/* Unified Full-Radius Category Chips */}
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

                    <Divider spacing={Spacing.sm} />

                    {/* Metadata Row: Experience & Service Area + View Profile link */}
                    <View style={styles.metaRow}>
                      <View style={styles.metaLeftGroup}>
                        {worker.experience_years !== null &&
                        worker.experience_years !== undefined ? (
                          <Text style={styles.metaText}>
                            {worker.experience_years} {worker.experience_years === 1 ? 'yr' : 'yrs'}{' '}
                            exp
                          </Text>
                        ) : null}
                        {worker.experience_years !== null &&
                        worker.experience_years !== undefined &&
                        worker.service_area ? (
                          <Text style={styles.metaDot}>·</Text>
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
                        onPress={() => navigateToProfile(worker.worker_id)}
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.viewProfileBtn,
                          pressed && { opacity: 0.7 },
                        ]}
                      >
                        <Text style={styles.viewProfileLink}>View Profile</Text>
                        <Ionicons name="chevron-forward" size={14} color={Colors.accent} />
                      </Pressable>
                    </View>

                    {/* Full-Width Request Service CTA */}
                    <Button
                      title={availability.ctaLabel}
                      variant={availability.isAvailable ? 'primary' : 'outline'}
                      size="md"
                      shape="pill"
                      fullWidth
                      disabled={!availability.isAvailable}
                      onPress={() => navigateToBook(worker)}
                    />
                    </Card>
                  </StaggerReveal>
                );
              })}
            </>
          )}
        </ScrollView>
      )}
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
    width: 38,
    height: 38,
    borderRadius: 19,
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
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  viewSegmented: {
    width: 108,
  },
  searchContainer: {
    marginBottom: Spacing.sm,
  },
  aiContextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    marginBottom: Spacing.sm,
  },
  aiContextCopy: {
    flex: 1,
    minWidth: 0,
  },
  aiContextTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  aiContextSub: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  aiContextCloseBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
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
    borderCurve: 'continuous',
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
    fontWeight: Typography.weights.semibold,
  },
  filterChipTextActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.bold,
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  fullBleedMapWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
  },
  mapFlex: {
    flex: 1,
  },
  floatingMapCountPill: {
    position: 'absolute',
    top: Spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    ...Shadows.card,
  },
  mapZoneBadgeText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  floatingMapWorkerCard: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    gap: Spacing.sm + 2,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    ...Shadows.elevated,
  },
  floatingWorkerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  floatingWorkerTapArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  floatingDismissBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingWorkerInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  floatingWorkerName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  floatingWorkerSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  floatingWorkerSub: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  floatingWorkerActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  floatingActionBtn: {
    flex: 1,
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
    fontVariant: ['tabular-nums'],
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
    ...Shadows.subtle,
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
    color: Colors.textTertiary,
    marginTop: 1,
  },
  inlineMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  inlineMetaRating: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  inlineMetaValue: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  inlineMetaDot: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  inlineMetaVerified: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  bioText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.sm,
  },
  servicesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  servicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  servicePillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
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
  metaText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semibold,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  viewProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewProfileLink: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
});
