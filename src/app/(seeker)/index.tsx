import React, { useState, useEffect, useCallback } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRole } from '@/contexts/RoleContext';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  StatusBadge,
  ServiceCategoryCard,
  LoadingIndicator,
  ErrorMessage,
  EmptyState,
  Button,
} from '@/components';
import { getServiceCategories, getCategoryIconName } from '@/services';
import { ServiceCategory } from '@/types';

// Preset sample repair diagnostic cases for interactive defense demonstration
interface DiagnosticPreset {
  id: string;
  title: string;
  categoryName: string;
  categoryIcon: keyof typeof Ionicons.glyphMap;
  description: string;
  urgency: 'high' | 'medium' | 'low';
  recommendation: string;
}

const DIAGNOSTIC_PRESETS: DiagnosticPreset[] = [
  {
    id: 'pipe-leak',
    title: 'PVC Pipe Joint Leakage',
    categoryName: 'Plumbing',
    categoryIcon: 'water-outline',
    description: 'Persistent water dripping from kitchen main PVC drain elbow joint with moisture pooling on floor.',
    urgency: 'medium',
    recommendation: 'Replace defective P-trap seal and re-cement 1.5-inch PVC joint.',
  },
  {
    id: 'circuit-spark',
    title: 'Scorched Wall Outlet & Breaker Trip',
    categoryName: 'Electrical',
    categoryIcon: 'flash-outline',
    description: 'Black carbon residue around 2-gang socket with repeated breaker trip upon appliance connection.',
    urgency: 'high',
    recommendation: 'Replace receptacle and test circuit wire insulation integrity.',
  },
  {
    id: 'door-hinge',
    title: 'Detached Wooden Cabinet Hinge',
    categoryName: 'Carpentry',
    categoryIcon: 'hammer-outline',
    description: 'Stripped screw holes in wooden frame causing cabinet door misalignment and sticking.',
    urgency: 'low',
    recommendation: 'Dowelling repair on screw holes and realignment of European concealed hinge.',
  },
];

export default function SeekerHomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { switchToWorker } = useRole();

  // Supabase service categories state
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  // Camera & AI Diagnostic Modal State
  const [isDiagnosticModalVisible, setIsDiagnosticModalVisible] = useState<boolean>(false);
  const [diagnosticStep, setDiagnosticStep] = useState<'capture' | 'preview' | 'analyzing' | 'result'>('capture');
  const [selectedPreset, setSelectedPreset] = useState<DiagnosticPreset>(DIAGNOSTIC_PRESETS[0]);

  const loadCategories = useCallback(async () => {
    setLoadingCategories(true);
    setCategoriesError(null);

    const { data, error } = await getServiceCategories();

    if (error) {
      setCategoriesError(error.message);
    } else {
      setCategories(data);
    }

    setLoadingCategories(false);
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Navigate to search screen with selected category
  const handleCategoryPress = (category: ServiceCategory) => {
    setSelectedCategoryId(category.id);
    router.push({
      pathname: '/(seeker)/search',
      params: { categoryId: category.id },
    });
  };

  // Open interactive AI camera diagnostic modal
  const handleOpenDiagnostic = () => {
    setDiagnosticStep('capture');
    setIsDiagnosticModalVisible(true);
  };

  // Select a diagnostic sample and advance to preview
  const handleSelectSample = (preset: DiagnosticPreset) => {
    setSelectedPreset(preset);
    setDiagnosticStep('preview');
  };

  // Run the simulated AI scan
  const handleRunAnalysis = () => {
    setDiagnosticStep('analyzing');
    setTimeout(() => {
      setDiagnosticStep('result');
    }, 1400);
  };

  // Match with workers from diagnostic result
  const handleMatchWorkers = () => {
    setIsDiagnosticModalVisible(false);
    // Find matching category ID from loaded Supabase categories if available
    const matchedCategory = categories.find(
      (c) => c.name.toLowerCase() === selectedPreset.categoryName.toLowerCase()
    );

    router.push({
      pathname: '/(seeker)/search',
      params: {
        categoryId: matchedCategory?.id,
      },
    });
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Top Hero Banner */}
        <View style={styles.heroBanner}>
          <View style={styles.heroTopRow}>
            <View style={styles.locationContainer}>
              <View style={styles.locationDot} />
              <Ionicons name="location" size={15} color={Colors.surface} />
              <Text style={styles.locationText}>Barangay Tinago, Cebu City</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch to skilled worker mode"
              onPress={switchToWorker}
              style={({ pressed }) => [
                styles.workerModePill,
                pressed && styles.workerModePillPressed,
              ]}
            >
              <Ionicons name="construct" size={13} color={Colors.accent} />
              <Text style={styles.workerModePillText}>Worker Mode</Text>
            </Pressable>
          </View>

          <View style={styles.heroContentRow}>
            <View style={styles.heroTextColumn}>
              <View style={styles.badgeOfficial}>
                <Ionicons name="shield-checkmark" size={12} color="#93C5FD" />
                <Text style={styles.badgeOfficialText}>Official Barangay Utility</Text>
              </View>
              <Text style={styles.heroTitle}>Need a repair in Tinago?</Text>
              <Text style={styles.heroSubtitle}>
                Snap a photo for AI damage diagnosis or match directly with certified barangay workers.
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search certified skilled workers in Tinago"
              onPress={() => router.push('/(seeker)/search')}
              style={({ pressed }) => [
                styles.heroIconCircle,
                pressed && styles.heroIconCirclePressed,
              ]}
            >
              <Ionicons name="search" size={24} color={Colors.surface} />
              <View style={styles.cameraPillIndicator}>
                <Text style={styles.cameraPillIndicatorText}>SEARCH</Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* Search Bar (Navigates to Search Tab) */}
        <View style={styles.searchCardContainer}>
          <View style={styles.searchCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search skilled workers in Tinago"
              onPress={() => router.push('/(seeker)/search')}
              style={({ pressed }) => [
                styles.searchContentPressable,
                pressed && styles.searchCardPressed,
              ]}
            >
              <View style={styles.searchIconCircle}>
                <Ionicons name="search" size={20} color={Colors.accent} />
              </View>
              <View style={styles.searchPlaceholderBox}>
                <Text style={styles.searchPlaceholderTitle}>Find a skilled worker...</Text>
                <Text style={styles.searchPlaceholderSubtitle}>Plumbers, electricians, carpenters in Tinago</Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AI diagnostic scanner shortcut"
              onPress={() => router.push('/(seeker)/scan')}
              style={({ pressed }) => [
                styles.aiTagPill,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons name="scan" size={13} color={Colors.accent} />
              <Text style={styles.aiTagPillText}>AI Scan</Text>
            </Pressable>
          </View>
        </View>

        {/* Service Categories Section */}
        <View style={styles.categoriesSection}>
          <View style={styles.sectionHeaderRow}>
            <View>
              <Text style={styles.sectionHeading}>Service Categories</Text>
              <Text style={styles.sectionSubtext}>Select a category to browse certified workers</Text>
            </View>
            {categories.length > 0 && (
              <Text style={styles.categoryCountBadge}>{categories.length} Verified</Text>
            )}
          </View>

          {/* Loading State */}
          {loadingCategories && (
            <View style={styles.stateWrapper}>
              <LoadingIndicator size="small" message="Loading categories..." />
            </View>
          )}

          {/* Error State with Retry */}
          {!loadingCategories && categoriesError && (
            <View style={styles.stateWrapper}>
              <ErrorMessage
                message={categoriesError}
                onRetry={loadCategories}
                retryText="Try Again"
              />
            </View>
          )}

          {/* Empty State */}
          {!loadingCategories && !categoriesError && categories.length === 0 && (
            <View style={styles.stateWrapper}>
              <EmptyState
                iconName="grid-outline"
                title="No Service Categories Found"
                description="Active services will appear here once verified in Barangay Tinago."
                actionText="Refresh"
                onActionPress={loadCategories}
              />
            </View>
          )}

          {/* Loaded Categories Grid */}
          {!loadingCategories && !categoriesError && categories.length > 0 && (
            <View style={styles.categoriesGrid}>
              {categories.map((cat) => (
                <View key={cat.id} style={styles.gridItemContainer}>
                  <ServiceCategoryCard
                    title={cat.name}
                    subtitle={cat.description || undefined}
                    iconName={getCategoryIconName(cat.icon, cat.name)}
                    isSelected={selectedCategoryId === cat.id}
                    onPress={() => handleCategoryPress(cat)}
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Frequent Barangay Locations */}
        <View style={styles.placesSection}>
          <Text style={styles.sectionHeading}>Barangay Tinago Desks & Coverage</Text>
          <Text style={styles.sectionSubtext}>Verified service zones in Barangay Tinago</Text>

          <Pressable
            style={styles.placeRow}
            onPress={() => {
              router.push({
                pathname: '/(seeker)/search',
                params: {},
              });
            }}
          >
            <View style={styles.placeIconBox}>
              <Ionicons name="home" size={18} color={Colors.accent} />
            </View>
            <View style={styles.placeInfo}>
              <Text style={styles.placeTitle}>Purok 1 & Purok 2 Coverage Zone</Text>
              <Text style={styles.placeSubtitle}>Near Tinago Elementary School & Day Care</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
          </Pressable>

          <View style={styles.placeDivider} />

          <Pressable
            style={styles.placeRow}
            onPress={() => {
              Alert.alert(
                'Barangay Tinago Community Desk',
                'Located at Barangay Tinago Hall. Certified worker verification and community assistance desk open Mon–Fri 8:00 AM – 5:00 PM.',
                [{ text: 'Close' }]
              );
            }}
          >
            <View style={styles.placeIconBox}>
              <Ionicons name="business" size={18} color={Colors.textPrimary} />
            </View>
            <View style={styles.placeInfo}>
              <Text style={styles.placeTitle}>Barangay Tinago Hall Helpdesk</Text>
              <Text style={styles.placeSubtitle}>Official Worker Verification & Oversight Desk</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
          </Pressable>
        </View>

        {/* Community Notices */}
        <View style={styles.highlightsSection}>
          <View style={styles.highlightsHeader}>
            <Text style={styles.sectionHeading}>Tinago Safety & Quality Standards</Text>
            <Text style={styles.sectionSubtext}>Barangay verified protocols & resident guidelines</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalCardsScroll}
          >
            <View style={styles.highlightCard}>
              <View style={styles.highlightBadgeRow}>
                <StatusBadge label="Barangay Verified" status="success" size="sm" showDot />
              </View>
              <Text style={styles.highlightCardTitle}>Certified Local Technicians</Text>
              <Text style={styles.highlightCardDesc}>
                All workers undergo barangay identity screening and trade evaluation prior to listing.
              </Text>
            </View>

            <View style={styles.highlightCard}>
              <View style={styles.highlightBadgeRow}>
                <StatusBadge label="AI Diagnostic Tip" status="accent" size="sm" />
              </View>
              <Text style={styles.highlightCardTitle}>Clear Photo Quality</Text>
              <Text style={styles.highlightCardDesc}>
                Take photos with good lighting within 1 meter of the damage for precise classification.
              </Text>
            </View>

            <View style={styles.highlightCard}>
              <View style={styles.highlightBadgeRow}>
                <StatusBadge label="Fair Pricing" status="neutral" size="sm" />
              </View>
              <Text style={styles.highlightCardTitle}>Direct Worker Coordination</Text>
              <Text style={styles.highlightCardDesc}>
                FixMo charges zero resident service markup. Repair agreements are made directly with workers.
              </Text>
            </View>
          </ScrollView>
        </View>
      </ScrollView>

      {/* Interactive AI Camera & Damage Diagnostic Modal */}
      <Modal
        visible={isDiagnosticModalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setIsDiagnosticModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsDiagnosticModalVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Dismiss diagnostic modal"
          />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom + 16, 28) }]}>
            {/* Modal Header */}
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalHeaderTitleGroup}>
                <Ionicons name="camera" size={20} color={Colors.accent} />
                <Text style={styles.modalHeaderTitle}>FixMo AI Damage Diagnostic</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close diagnostic modal"
                onPress={() => setIsDiagnosticModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>

            {/* STEP 1: CAPTURE / SELECT REPAIR PHOTO */}
            {diagnosticStep === 'capture' && (
              <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBodyScroll}>
                <Text style={styles.modalStepSubtitle}>
                  Snap a live photo or choose a sample repair case to simulate AI classification:
                </Text>

                <View style={styles.cameraBoxPreview}>
                  <View style={styles.cameraReticle}>
                    <Ionicons name="scan-outline" size={54} color={Colors.accent} />
                  </View>
                  <Text style={styles.cameraGuideText}>Point camera at the damage or leak</Text>
                  <Text style={styles.cameraSubGuideText}>Ensure adequate lighting for AI recognition</Text>

                  <Button
                    title="Simulate Camera Snapshot"
                    variant="primary"
                    size="md"
                    onPress={() => handleSelectSample(DIAGNOSTIC_PRESETS[0])}
                    leftIcon={<Ionicons name="camera" size={16} color={Colors.textInverse} />}
                    style={{ marginTop: Spacing.md }}
                  />
                </View>

                <Text style={styles.sampleHeader}>Or Select a Sample Case:</Text>

                <View style={styles.samplesList}>
                  {DIAGNOSTIC_PRESETS.map((preset) => (
                    <Pressable
                      key={preset.id}
                      onPress={() => handleSelectSample(preset)}
                      style={({ pressed }) => [
                        styles.sampleCard,
                        pressed && styles.sampleCardPressed,
                      ]}
                    >
                      <View style={styles.sampleIconBox}>
                        <Ionicons name={preset.categoryIcon} size={20} color={Colors.accent} />
                      </View>
                      <View style={styles.sampleTextInfo}>
                        <Text style={styles.sampleTitle}>{preset.title}</Text>
                        <Text style={styles.sampleCategory}>Category: {preset.categoryName}</Text>
                      </View>
                      <Ionicons name="arrow-forward" size={16} color={Colors.textTertiary} />
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            )}

            {/* STEP 2: PREVIEW PHOTO */}
            {diagnosticStep === 'preview' && (
              <View style={styles.modalBody}>
                <Text style={styles.modalStepSubtitle}>Photo Captured Successfully</Text>

                <View style={styles.previewCard}>
                  <View style={styles.previewImageMock}>
                    <Ionicons name={selectedPreset.categoryIcon} size={48} color={Colors.accent} />
                    <Text style={styles.previewImageLabel}>{selectedPreset.title}</Text>
                    <View style={styles.previewPill}>
                      <Text style={styles.previewPillText}>Ready for AI Inspection</Text>
                    </View>
                  </View>

                  <Text style={styles.previewDescText}>{selectedPreset.description}</Text>
                </View>

                <View style={styles.modalActionsRow}>
                  <Button
                    title="Retake Photo"
                    variant="outline"
                    size="md"
                    onPress={() => setDiagnosticStep('capture')}
                    style={styles.modalActionHalf}
                  />
                  <Button
                    title="Analyze with AI"
                    variant="primary"
                    size="md"
                    onPress={handleRunAnalysis}
                    leftIcon={<Ionicons name="sparkles" size={16} color={Colors.textInverse} />}
                    style={styles.modalActionHalf}
                  />
                </View>
              </View>
            )}

            {/* STEP 3: ANALYZING SPINNER */}
            {diagnosticStep === 'analyzing' && (
              <View style={styles.analyzingContainer}>
                <ActivityIndicator size="large" color={Colors.accent} />
                <Text style={styles.analyzingTitle}>Running FixMo AI Model...</Text>
                <Text style={styles.analyzingSubtext}>
                  Analyzing surface defects, edge fractures, and matching certified trades in Barangay Tinago
                </Text>
              </View>
            )}

            {/* STEP 4: DIAGNOSTIC RESULT */}
            {diagnosticStep === 'result' && (
              <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBodyScroll}>
                <View style={styles.resultBanner}>
                  <Ionicons name="checkmark-circle" size={28} color={Colors.success} />
                  <View style={styles.resultBannerText}>
                    <Text style={styles.resultBannerTitle}>Issue Diagnosed</Text>
                    <Text style={styles.resultBannerConfidence}>Confidence Score: 94.6% Match</Text>
                  </View>
                </View>

                <View style={styles.resultCard}>
                  <View style={styles.resultHeaderRow}>
                    <Text style={styles.resultLabel}>Identified Damage</Text>
                    <StatusBadge
                      label={selectedPreset.urgency === 'high' ? 'High Urgency' : 'Normal Urgency'}
                      status={selectedPreset.urgency === 'high' ? 'warning' : 'accent'}
                      size="sm"
                      showDot
                    />
                  </View>
                  <Text style={styles.resultTitleText}>{selectedPreset.title}</Text>

                  <View style={styles.resultDivider} />

                  <Text style={styles.resultLabel}>Recommended Trade</Text>
                  <View style={styles.resultCategoryPill}>
                    <Ionicons name={selectedPreset.categoryIcon} size={16} color={Colors.accent} />
                    <Text style={styles.resultCategoryPillText}>{selectedPreset.categoryName} Services</Text>
                  </View>

                  <View style={styles.resultDivider} />

                  <Text style={styles.resultLabel}>Diagnostic Assessment</Text>
                  <Text style={styles.resultRecommendationText}>{selectedPreset.recommendation}</Text>
                </View>

                <View style={styles.resultActions}>
                  <Button
                    title={`Find ${selectedPreset.categoryName} Workers in Tinago`}
                    variant="primary"
                    size="lg"
                    fullWidth
                    onPress={handleMatchWorkers}
                    leftIcon={<Ionicons name="search" size={18} color={Colors.textInverse} />}
                  />
                  <Button
                    title="Done"
                    variant="outline"
                    size="md"
                    fullWidth
                    onPress={() => setIsDiagnosticModalVisible(false)}
                    style={{ marginTop: Spacing.sm }}
                  />
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingBottom: Spacing.huge,
  },
  heroBanner: {
    backgroundColor: '#0F172A',
    paddingTop: 54,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 44,
    borderBottomLeftRadius: BorderRadius.xxl,
    borderBottomRightRadius: BorderRadius.xxl,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  locationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  locationText: {
    color: Colors.surface,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
  },
  workerModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  workerModePillPressed: {
    opacity: 0.85,
  },
  workerModePillText: {
    color: Colors.accent,
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
  },
  heroContentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroTextColumn: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  badgeOfficial: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  badgeOfficialText: {
    color: '#93C5FD',
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroTitle: {
    color: Colors.surface,
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    marginBottom: 4,
    lineHeight: 28,
  },
  heroSubtitle: {
    color: '#94A3B8',
    fontSize: Typography.sizes.xs,
    lineHeight: 18,
  },
  heroIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  heroIconCirclePressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  cameraPillIndicator: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: Colors.accent,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
  },
  cameraPillIndicatorText: {
    color: Colors.surface,
    fontSize: 8,
    fontWeight: Typography.weights.bold,
  },
  searchCardContainer: {
    marginTop: -24,
    paddingHorizontal: Spacing.lg,
  },
  searchCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.md,
    paddingVertical: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    ...Shadows.elevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchContentPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  searchCardPressed: {
    opacity: 0.7,
  },
  searchIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  searchPlaceholderBox: {
    flex: 1,
  },
  searchPlaceholderTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  searchPlaceholderSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  aiTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  aiTagPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  categoriesSection: {
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  sectionHeading: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  sectionSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  categoryCountBadge: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.xs,
  },
  stateWrapper: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  gridItemContainer: {
    width: '47.5%',
  },
  placesSection: {
    marginTop: Spacing.xl,
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    ...Shadows.subtle,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  placeIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  placeInfo: {
    flex: 1,
  },
  placeTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  placeSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  placeDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.xs,
  },
  highlightsSection: {
    marginTop: Spacing.xxl,
    marginBottom: Spacing.xl,
  },
  highlightsHeader: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  horizontalCardsScroll: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  highlightCard: {
    width: 265,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    ...Shadows.subtle,
  },
  highlightBadgeRow: {
    alignSelf: 'flex-start',
    marginBottom: Spacing.sm,
  },
  highlightCardTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  highlightCardDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  // Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    maxHeight: '92%',
    ...Shadows.elevated,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  modalHeaderTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  modalCloseBtn: {
    padding: Spacing.xs,
  },
  modalBody: {
    paddingVertical: Spacing.md,
  },
  modalBodyScroll: {
    paddingVertical: Spacing.md,
  },
  modalStepSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    lineHeight: 18,
  },
  cameraBoxPreview: {
    backgroundColor: '#0F172A',
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  cameraReticle: {
    width: 90,
    height: 90,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.accent,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  cameraGuideText: {
    color: Colors.surface,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    textAlign: 'center',
  },
  cameraSubGuideText: {
    color: '#94A3B8',
    fontSize: Typography.sizes.xs,
    textAlign: 'center',
    marginTop: 2,
  },
  sampleHeader: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  samplesList: {
    gap: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  sampleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sampleCardPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  sampleIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  sampleTextInfo: {
    flex: 1,
  },
  sampleTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  sampleCategory: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  previewCard: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  previewImageMock: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  previewImageLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.xs,
  },
  previewPill: {
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.xs,
  },
  previewPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  previewDescText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  modalActionHalf: {
    flex: 1,
  },
  analyzingContainer: {
    paddingVertical: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyzingTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.md,
  },
  analyzingSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    marginTop: 4,
    lineHeight: 18,
  },
  resultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  resultBannerText: {
    flex: 1,
  },
  resultBannerTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.successDark,
  },
  resultBannerConfidence: {
    fontSize: Typography.sizes.xs,
    color: Colors.successDark,
    marginTop: 1,
  },
  resultCard: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  resultLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  resultTitleText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  resultDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.sm,
  },
  resultCategoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    alignSelf: 'flex-start',
    marginTop: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  resultCategoryPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  resultRecommendationText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 18,
    marginTop: 4,
  },
  resultActions: {
    paddingBottom: Spacing.lg,
  },
});
