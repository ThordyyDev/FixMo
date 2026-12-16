import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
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
import { Button } from '@/components';
import { getServiceCategories } from '@/services';
import { ServiceCategory } from '@/types';

interface DiagnosticPreset {
  id: string;
  label: string;
  categoryName: string;
  categoryIcon: keyof typeof Ionicons.glyphMap;
  confidence: number;
  summary: string;
}

const DIAGNOSTIC_PRESETS: DiagnosticPreset[] = [
  {
    id: 'plumbing-leak',
    label: 'PVC Pipe Joint Leakage',
    categoryName: 'Plumbing',
    categoryIcon: 'water-outline',
    confidence: 94.6,
    summary: 'Detected moisture buildup and loose P-trap compression nut under sink.',
  },
  {
    id: 'electrical-outlet',
    label: 'Scorched Wall Outlet',
    categoryName: 'Electrical Repair',
    categoryIcon: 'flash-outline',
    confidence: 91.2,
    summary: 'Detected heat discoloration around outlet terminal; requires licensed inspection.',
  },
  {
    id: 'carpentry-hinge',
    label: 'Detached Cabinet Hinge',
    categoryName: 'Carpentry',
    categoryIcon: 'hammer-outline',
    confidence: 89.8,
    summary: 'Detected stripped hinge screw mounting on wooden cabinet door frame.',
  },
  {
    id: 'appliance-ac',
    label: 'Aircon Unit Not Cooling',
    categoryName: 'Appliance Repair',
    categoryIcon: 'construct-outline',
    confidence: 88.4,
    summary: 'Detected frosted evaporator coils indicating airflow or refrigerant service need.',
  },
];

type ScanStep = 'viewfinder' | 'confirm' | 'analyzing' | 'result';

export default function SeekerScanScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [step, setStep] = useState<ScanStep>('viewfinder');
  const [flashOn, setFlashOn] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<DiagnosticPreset>(DIAGNOSTIC_PRESETS[0]);
  const [showHelpModal, setShowHelpModal] = useState(false);

  useEffect(() => {
    void getServiceCategories().then(({ data }) => {
      if (data) setCategories(data);
    });
  }, []);

  const handleTriggerCapture = (preset: DiagnosticPreset = selectedPreset) => {
    setSelectedPreset(preset);
    setStep('confirm');
  };

  const handleAnalyze = () => {
    setStep('analyzing');
    setTimeout(() => {
      setStep('result');
    }, 1100);
  };

  const handleMatchWorkers = (categoryName: string) => {
    const matched = categories.find(
      (c) => c.name.toLowerCase() === categoryName.toLowerCase()
    );
    router.push({
      pathname: '/(seeker)/search',
      params: matched ? { categoryId: matched.id } : {},
    });
  };

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.screen}>
      {/* Grab-style Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close AI Scan"
          onPress={() => router.back()}
          style={styles.iconCircleBtn}
          hitSlop={8}
        >
          <Ionicons name="close" size={20} color={Colors.textInverse} />
        </Pressable>

        <View style={styles.titlePill}>
          <Text style={styles.titlePillText}>FixMo AI Damage Scan</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AI Scan help"
          onPress={() => setShowHelpModal(true)}
          style={styles.iconCircleBtn}
          hitSlop={8}
        >
          <Ionicons name="help" size={18} color={Colors.textInverse} />
        </Pressable>
      </View>

      {/* Dark Viewfinder / Confirmation / Analyzing Center */}
      <View style={styles.viewfinderArea}>
        <View style={styles.reticleBox}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />

          {step === 'analyzing' ? (
            <View style={styles.reticleContent}>
              <ActivityIndicator size="large" color="#60A5FA" />
              <Text style={styles.analyzingText}>Classifying repair category...</Text>
            </View>
          ) : (
            <View style={styles.reticleContent}>
              <View style={styles.reticleIconBadge}>
                <Ionicons
                  name={selectedPreset.categoryIcon}
                  size={28}
                  color="#60A5FA"
                />
              </View>
              <View style={styles.reticlePill}>
                <Text style={styles.reticlePillText}>
                  {step === 'viewfinder'
                    ? 'Point at leak, outlet, or damage'
                    : selectedPreset.label}
                </Text>
              </View>
            </View>
          )}
        </View>

        <Text style={styles.viewfinderHint}>
          {step === 'viewfinder'
            ? 'Stay within 1 meter for accurate 4-category classification'
            : step === 'confirm'
            ? 'Review your captured sample before running AI analysis'
            : step === 'analyzing'
            ? 'Checking Plumbing, Electrical, Carpentry, and Appliance categories...'
            : `${selectedPreset.confidence}% match · ${selectedPreset.categoryName}`}
        </Text>

        {/* Grab-style Camera Control Row */}
        {step === 'viewfinder' ? (
          <View style={styles.controlsRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setFlashOn((prev) => !prev)}
              style={styles.sideControlBtn}
            >
              <View
                style={[
                  styles.sideControlCircle,
                  flashOn && styles.sideControlCircleActive,
                ]}
              >
                <Ionicons
                  name={flashOn ? 'flash' : 'flash-outline'}
                  size={18}
                  color={Colors.textInverse}
                />
              </View>
              <Text style={styles.sideControlLabel}>{flashOn ? 'Flash On' : 'Flash'}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Capture repair photo"
              onPress={() => handleTriggerCapture(selectedPreset)}
              style={({ pressed }) => [
                styles.shutterBtn,
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
            >
              <Ionicons name="camera" size={26} color={Colors.textInverse} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => handleTriggerCapture(DIAGNOSTIC_PRESETS[3])}
              style={styles.sideControlBtn}
            >
              <View style={styles.sideControlCircle}>
                <Ionicons name="images-outline" size={18} color={Colors.textInverse} />
              </View>
              <Text style={styles.sideControlLabel}>Gallery</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Rounded White Bottom Sheet (Draft v4) */}
      <View style={styles.bottomSheet}>
        <View style={styles.sheetHandle} />

        {step === 'viewfinder' ? (
          <View style={styles.sheetContent}>
            <View style={styles.sheetTopRow}>
              <Text style={styles.sheetEyebrow}>SAMPLE DEMO CASES (4 CATEGORIES)</Text>
              <Text style={styles.sheetBadge}>T-03 Camera Ready</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presetsRow}
            >
              {DIAGNOSTIC_PRESETS.map((preset) => {
                const isSelected = preset.id === selectedPreset.id;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => handleTriggerCapture(preset)}
                    style={[
                      styles.presetChip,
                      isSelected && styles.presetChipActive,
                    ]}
                  >
                    <Ionicons
                      name={preset.categoryIcon}
                      size={15}
                      color={isSelected ? Colors.accent : Colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.presetChipText,
                        isSelected && styles.presetChipTextActive,
                      ]}
                    >
                      {preset.categoryName}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : step === 'confirm' ? (
          <View style={styles.sheetContent}>
            <Text style={styles.sheetEyebrow}>PHOTO CAPTURE CONFIRMATION</Text>
            <Text style={styles.sheetTitle}>{selectedPreset.label}</Text>
            <Text style={styles.sheetDesc}>
              Ready to classify into Plumbing, Electrical Repair, Carpentry, or Appliance Repair.
            </Text>
            <View style={styles.sheetActionsRow}>
              <Button
                title="Retake"
                variant="outline"
                size="sm"
                onPress={() => setStep('viewfinder')}
                style={styles.flexBtn}
              />
              <Button
                title="Analyze with AI"
                variant="primary"
                size="sm"
                onPress={handleAnalyze}
                style={styles.flexBtn}
              />
            </View>
          </View>
        ) : step === 'analyzing' ? (
          <View style={styles.sheetContent}>
            <Text style={styles.sheetEyebrow}>AI CLASSIFICATION IN PROGRESS</Text>
            <Text style={styles.sheetTitle}>Evaluating visual features...</Text>
            <Text style={styles.sheetDesc}>
              Decision-support classification only — final diagnosis is confirmed by a verified worker.
            </Text>
          </View>
        ) : (
          <View style={styles.sheetContent}>
            <View style={styles.sheetTopRow}>
              <Text style={styles.sheetEyebrow}>
                MATCH · {selectedPreset.categoryName.toUpperCase()}
              </Text>
              <View style={styles.confidenceBadge}>
                <Text style={styles.confidenceBadgeText}>
                  {selectedPreset.confidence}% Match
                </Text>
              </View>
            </View>
            <Text style={styles.sheetTitle}>{selectedPreset.label}</Text>
            <Text style={styles.sheetDesc}>{selectedPreset.summary}</Text>
            <View style={styles.sheetActionsRow}>
              <Button
                title="Scan Again"
                variant="outline"
                size="sm"
                onPress={() => setStep('viewfinder')}
                style={styles.flexBtn}
              />
              <Button
                title="Match Pro →"
                variant="primary"
                size="sm"
                onPress={() => handleMatchWorkers(selectedPreset.categoryName)}
                style={styles.flexBtn}
              />
            </View>
          </View>
        )}
      </View>

      {/* Help Modal */}
      <Modal
        visible={showHelpModal}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setShowHelpModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>How AI Damage Scan Works</Text>
            <Text style={styles.modalBody}>
              Capture or upload a clear, well-lit photo of your household repair issue. FixMo classifies it into Plumbing, Electrical Repair, Carpentry, or Appliance Repair to match you with verified Barangay Tinago workers.
            </Text>
            <Button
              title="Got It"
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => setShowHelpModal(false)}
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
    backgroundColor: '#020617',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: 6,
  },
  titlePillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  viewfinderArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  reticleBox: {
    width: 230,
    height: 230,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderColor: '#3B82F6',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 18,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 18,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 18,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 18,
  },
  reticleContent: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  reticleIconBadge: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticlePill: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
  },
  reticlePillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
    textAlign: 'center',
  },
  analyzingText: {
    fontSize: Typography.sizes.xs,
    color: '#CBD5E1',
    fontWeight: Typography.weights.medium,
  },
  viewfinderHint: {
    fontSize: Typography.sizes.xs,
    color: '#CBD5E1',
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xxl,
    marginTop: Spacing.xl,
  },
  sideControlBtn: {
    alignItems: 'center',
    gap: 5,
  },
  sideControlCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideControlCircleActive: {
    backgroundColor: Colors.accent,
  },
  sideControlLabel: {
    fontSize: Typography.sizes.xxs,
    color: '#CBD5E1',
  },
  shutterBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.accent,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  bottomSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm + 2,
    paddingBottom: Spacing.xl,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  sheetContent: {
    gap: Spacing.xs + 2,
  },
  sheetTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetEyebrow: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    letterSpacing: 0.4,
  },
  sheetBadge: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  sheetTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  sheetDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
    marginBottom: Spacing.xs,
  },
  presetsRow: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetChipActive: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accent,
  },
  presetChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  presetChipTextActive: {
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },
  confidenceBadge: {
    backgroundColor: Colors.successLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
  },
  confidenceBadgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  sheetActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  flexBtn: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 40, 0.6)',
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
