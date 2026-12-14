import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { StatusBadge, Button } from '@/components';
import { getServiceCategories } from '@/services';
import { ServiceCategory } from '@/types';

interface DiagnosticPreset {
  id: string;
  title: string;
  categoryName: string;
  categoryIcon: keyof typeof Ionicons.glyphMap;
  description: string;
  urgency: 'low' | 'medium' | 'high';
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

export default function SeekerScanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [diagnosticStep, setDiagnosticStep] = useState<'capture' | 'preview' | 'analyzing' | 'result'>('capture');
  const [selectedPreset, setSelectedPreset] = useState<DiagnosticPreset>(DIAGNOSTIC_PRESETS[0]);

  useEffect(() => {
    getServiceCategories().then(({ data }) => {
      if (data) setCategories(data);
    });
  }, []);

  const handleSelectSample = (preset: DiagnosticPreset) => {
    setSelectedPreset(preset);
    setDiagnosticStep('preview');
  };

  const handleRunAnalysis = () => {
    setDiagnosticStep('analyzing');
    setTimeout(() => {
      setDiagnosticStep('result');
    }, 1400);
  };

  const handleMatchWorkers = () => {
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
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconCircle}>
            <Ionicons name="camera" size={20} color={Colors.surface} />
          </View>
          <View>
            <Text style={styles.headerTitle}>AI Damage Diagnostic</Text>
            <Text style={styles.headerSubtitle}>Barangay Tinago Computer Vision</Text>
          </View>
        </View>

        <View style={styles.headerBadge}>
          <Ionicons name="sparkles" size={12} color={Colors.accent} />
          <Text style={styles.headerBadgeText}>AI Active</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom + 24, 40) }]}
      >
        {/* STEP 1: CAPTURE / SELECT REPAIR PHOTO */}
        {diagnosticStep === 'capture' && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepSubtitle}>
              Point your camera at home damage or pick a sample repair case to simulate instant AI classification:
            </Text>

            {/* Live Camera Viewfinder Box */}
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
          </View>
        )}

        {/* STEP 2: PREVIEW PHOTO */}
        {diagnosticStep === 'preview' && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepSubtitle}>Photo Captured Successfully</Text>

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
          <View style={styles.stepContainer}>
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
                title="Scan Another Issue"
                variant="outline"
                size="md"
                fullWidth
                onPress={() => setDiagnosticStep('capture')}
                style={{ marginTop: Spacing.sm }}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  headerBadgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  stepContainer: {
    flex: 1,
  },
  stepSubtitle: {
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
    ...Shadows.subtle,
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
  },
  sampleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  sampleCardPressed: {
    backgroundColor: Colors.surfaceSecondary,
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
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
    ...Shadows.subtle,
  },
  previewImageMock: {
    backgroundColor: Colors.surfaceSecondary,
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
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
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
    marginTop: Spacing.xs,
    lineHeight: 18,
    maxWidth: 280,
  },
  resultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.md,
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
    marginTop: 2,
  },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
    ...Shadows.subtle,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  resultLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  resultTitleText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  resultDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  resultCategoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.accentLight,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  resultCategoryPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  resultRecommendationText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    lineHeight: 20,
    marginTop: Spacing.xs,
  },
  resultActions: {
    gap: Spacing.xs,
  },
});
