import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  BorderRadius,
  Colors,
  Spacing,
  Typography,
} from '@/constants/theme';
import {
  AnimatedProgressBar,
  Button,
  ConfirmBottomSheet,
  ImageLightboxModal,
} from '@/components';
import { hapticLight, hapticSelection, hapticSuccess } from '@/utils/haptics';
import { useAuth } from '@/contexts/AuthContext';
import {
  AI_CONFIDENCE_THRESHOLD,
  AiDiagnosticResult,
  classifyRepairPhoto,
  FixMoRepairCategory,
  formatFriendlyAiError,
  getServiceCategories,
  uploadDiagnosticPhoto,
} from '@/services';
import { ServiceCategory } from '@/types';

const FALLBACK_CATEGORIES: {
  name: FixMoRepairCategory;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { name: 'Plumbing', icon: 'water-outline' },
  { name: 'Electrical Repair', icon: 'flash-outline' },
  { name: 'Carpentry', icon: 'hammer-outline' },
  { name: 'Appliance Repair', icon: 'construct-outline' },
];

type ScanStep = 'viewfinder' | 'confirm' | 'analyzing' | 'result';

interface CapturedPhoto {
  uri: string;
  base64?: string;
  mimeType: string;
}

export default function SeekerScanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { user } = useAuth();
  const cameraRef = useRef<any>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [step, setStep] = useState<ScanStep>('viewfinder');
  const [flashOn, setFlashOn] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedPhoto | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [result, setResult] = useState<AiDiagnosticResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('Preparing photo...');
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [isPhotoLightboxOpen, setIsPhotoLightboxOpen] = useState(false);

  // Concurrency, abort, and lifecycle refs
  const isMountedRef = useRef(true);
  const analyzingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const progressTickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const needsResetOnFocusRef = useRef(false);

  const clearProgressTick = useCallback(() => {
    if (progressTickRef.current !== null) {
      clearInterval(progressTickRef.current);
      progressTickRef.current = null;
    }
  }, []);

  const abortInFlightAnalysis = useCallback(() => {
    clearProgressTick();
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    analyzingRef.current = false;
  }, [clearProgressTick]);

  useEffect(() => {
    isMountedRef.current = true;
    void getServiceCategories().then(({ data }) => {
      if (isMountedRef.current && data) setCategories(data);
    });
    return () => {
      isMountedRef.current = false;
      abortInFlightAnalysis();
    };
  }, [abortInFlightAnalysis]);

  useFocusEffect(
    useCallback(() => {
      if (needsResetOnFocusRef.current) {
        needsResetOnFocusRef.current = false;
        abortInFlightAnalysis();
        setCapturedPhoto(null);
        setUploadedImageUrl(null);
        setResult(null);
        setAnalysisError(null);
        setUploadWarning(null);
        setProgressPct(0);
        setIsPhotoLightboxOpen(false);
        setStep('viewfinder');
      }

      return () => {
        abortInFlightAnalysis();
        needsResetOnFocusRef.current = true;
      };
    }, [abortInFlightAnalysis])
  );

  const handleCaptureFromCamera = async () => {
    if (capturing) return;

    // On Web, use ImagePicker directly
    if (Platform.OS === 'web') {
      await handlePickFromGallery();
      return;
    }

    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setAnalysisError('Camera permission is required to capture damage photos.');
        return;
      }
    }

    hapticLight();
    setCapturing(true);
    setAnalysisError(null);
    try {
      if (cameraRef.current?.takePictureAsync) {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.4,
          base64: false,
        });
        if (photo?.uri) {
          setCapturedPhoto({
            uri: photo.uri,
            mimeType: 'image/jpeg',
          });
          setStep('confirm');
          return;
        }
      }
      // Fallback to native camera sheet if CameraView ref isn't ready
      const pickerRes = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.4,
        base64: false,
      });
      if (!pickerRes.canceled && pickerRes.assets?.[0]?.uri) {
        const asset = pickerRes.assets[0];
        setCapturedPhoto({
          uri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
        });
        setStep('confirm');
      }
    } catch {
      setAnalysisError('Unable to capture photo. Please try again or pick from Gallery.');
    } finally {
      setCapturing(false);
    }
  };

  const handlePickFromGallery = async () => {
    setAnalysisError(null);
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setAnalysisError('Gallery permission is required to select a repair photo.');
          return;
        }
      }

      const pickerRes = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.45,
        base64: Platform.OS === 'web',
      });

      if (!pickerRes.canceled && pickerRes.assets?.[0]?.uri) {
        const asset = pickerRes.assets[0];
        hapticLight();
        setCapturedPhoto({
          uri: asset.uri,
          base64: asset.base64 || undefined,
          mimeType: asset.mimeType || 'image/jpeg',
        });
        setStep('confirm');
      }
    } catch {
      setAnalysisError('Unable to open gallery. Please try again.');
    }
  };

  const handleAnalyze = async () => {
    if (!capturedPhoto || analyzingRef.current) return;

    analyzingRef.current = true;
    abortInFlightAnalysis();
    analyzingRef.current = true;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStep('analyzing');
    setAnalysisError(null);
    setUploadWarning(null);
    setResult(null);
    setUploadedImageUrl(null);
    setProgressPct(15);
    setProgressLabel('Optimizing photo size...');

    try {
      // Step 1: Resize to 640px JPEG (~35-65KB) and get verified native JPEG base64 for Gemini
      let optimizedUri = capturedPhoto.uri;
      let optimizedBase64 = capturedPhoto.base64 || '';

      try {
        const manipulated = await ImageManipulator.manipulateAsync(
          capturedPhoto.uri,
          [{ resize: { width: 640 } }],
          {
            compress: 0.55,
            format: ImageManipulator.SaveFormat.JPEG,
            base64: true,
          }
        );
        if (manipulated.uri) optimizedUri = manipulated.uri;
        if (manipulated.base64) optimizedBase64 = manipulated.base64;
      } catch {
        // Continues cleanly with Storage upload fallback
      }

      if (!isMountedRef.current || controller.signal.aborted) return;

      // Step 2: Upload real binary JPEG photo to Supabase Storage so it attaches to the repair request
      let publicUrl: string | null = null;
      if (user?.id) {
        setProgressPct(38);
        setProgressLabel('Uploading repair photo...');
        const uploadRes = await uploadDiagnosticPhoto(
          user.id,
          optimizedUri,
          'image/jpeg',
          optimizedBase64 || undefined
        );
        if (!isMountedRef.current || controller.signal.aborted) return;
        if (uploadRes.publicUrl) {
          publicUrl = uploadRes.publicUrl;
          setUploadedImageUrl(uploadRes.publicUrl);
        } else {
          setUploadWarning(
            'Photo upload failed — diagnosis still works, and you can re-attach a photo on the booking screen.'
          );
        }
      }

      if (!publicUrl && !optimizedBase64) {
        setAnalysisError(
          'Could not prepare repair photo. Please retake or pick a photo from Gallery.'
        );
        setStep('result');
        return;
      }

      // Step 3: Call Gemini Vision via classify-repair Edge Function
      // Send compact 640px base64 (~50KB) directly when available for guaranteed valid JPEG bytes
      setProgressPct(68);
      setProgressLabel('Analyzing damage with Gemini Vision...');

      clearProgressTick();
      progressTickRef.current = setInterval(() => {
        if (!isMountedRef.current || controller.signal.aborted) {
          clearProgressTick();
          return;
        }
        setProgressPct((prev) => (prev < 92 ? prev + 3 : prev));
      }, 400);

      let classifyRes: { data: AiDiagnosticResult | null; error: Error | null };
      try {
        const useInlineBase64 =
          Boolean(optimizedBase64) && optimizedBase64.length < 450_000;
        classifyRes = await classifyRepairPhoto({
          imageBase64: useInlineBase64 ? optimizedBase64 : undefined,
          imageUrl: useInlineBase64 ? undefined : publicUrl,
          mimeType: 'image/jpeg',
          signal: controller.signal,
        });
      } finally {
        clearProgressTick();
      }

      if (!isMountedRef.current || controller.signal.aborted) return;

      setProgressPct(100);
      setProgressLabel('Diagnosis complete!');

      if (classifyRes.error || !classifyRes.data) {
        setAnalysisError(formatFriendlyAiError(classifyRes.error?.message));
        setStep('result');
        return;
      }

      if (
        classifyRes.data.isRepairIssue &&
        classifyRes.data.confidence >= AI_CONFIDENCE_THRESHOLD
      ) {
        hapticSuccess();
      }
      setResult(classifyRes.data);
      setStep('result');
    } catch (err: unknown) {
      if (!isMountedRef.current || controller.signal.aborted) return;
      setAnalysisError(
        formatFriendlyAiError(err instanceof Error ? err.message : undefined)
      );
      setStep('result');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      analyzingRef.current = false;
    }
  };

  const handleReset = () => {
    hapticSelection();
    abortInFlightAnalysis();
    setCapturedPhoto(null);
    setUploadedImageUrl(null);
    setResult(null);
    setAnalysisError(null);
    setUploadWarning(null);
    setProgressPct(0);
    setIsPhotoLightboxOpen(false);
    setStep('viewfinder');
  };

  const handleMatchWorkers = (categoryName: string) => {
    hapticSelection();
    const matched = categories.find(
      (c) => c.name.toLowerCase() === categoryName.toLowerCase()
    );
    const isValidAiMatch = Boolean(
      result && result.isRepairIssue && result.confidence >= AI_CONFIDENCE_THRESHOLD
    );

    let aiSummaryText: string | undefined;
    if (isValidAiMatch && result?.summary) {
      const baseSummary = `${result.issueTitle}: ${result.summary}`;
      aiSummaryText =
        result.suggestedTools && result.suggestedTools.length > 0
          ? `${baseSummary}\nSuggested tools: ${result.suggestedTools.join(', ')}`
          : baseSummary;
    }

    needsResetOnFocusRef.current = true;
    router.push({
      pathname: '/(seeker)/search',
      params: {
        categoryId: matched ? matched.id : undefined,
        aiCategoryName: categoryName,
        imagePath: uploadedImageUrl || undefined,
        aiSummary: aiSummaryText,
      },
    });
  };

  const isLowConfidence =
    !result || !result.isRepairIssue || result.confidence < AI_CONFIDENCE_THRESHOLD;

  const canRenderLiveCamera =
    Platform.OS !== 'web' && step === 'viewfinder' && Boolean(permission?.granted);

  const reticleSize = Math.min(210, Math.round(windowHeight * 0.27));
  const showReticle = step === 'viewfinder' || step === 'analyzing';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <StatusBar style="light" />

      {/* Live Native Camera Backdrop when in Viewfinder step */}
      {canRenderLiveCamera ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={flashOn}
        />
      ) : null}

      {/* Captured Photo Preview Backdrop on Confirm / Analyzing / Result */}
      {step !== 'viewfinder' && capturedPhoto?.uri ? (
        <Image
          source={{ uri: capturedPhoto.uri }}
          style={[StyleSheet.absoluteFill, { opacity: step === 'analyzing' ? 0.55 : 0.85 }]}
          resizeMode="cover"
        />
      ) : null}

      {/* Subtle Dark Scrim for Readability */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: canRenderLiveCamera ? 'rgba(2, 6, 23, 0.28)' : 'rgba(2, 6, 23, 0.55)' },
        ]}
      />

      {/* Top Bar */}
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

      {/* Center Viewfinder Reticle / Permission Prompt / Analyzing */}
      <View style={styles.viewfinderArea}>
        {step === 'viewfinder' && Platform.OS !== 'web' && !permission?.granted ? (
          <View style={styles.permissionCard}>
            <Ionicons name="camera-outline" size={32} color="#60A5FA" />
            <Text style={styles.permissionTitle}>Enable Camera to Scan</Text>
            <Text style={styles.permissionDesc}>
              Point your camera at a leak, broken outlet, hinge, or appliance for instant AI
              diagnosis.
            </Text>
            <Button
              title="Allow Camera Access"
              variant="primary"
              size="md"
              shape="pill"
              onPress={() => void requestPermission()}
            />
          </View>
        ) : showReticle ? (
          <View style={[styles.reticleBox, { width: reticleSize, height: reticleSize }]}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            {step === 'analyzing' ? (
              <View style={styles.reticleContent}>
                <ActivityIndicator size="large" color="#60A5FA" />
                <Text style={styles.progressPctBig}>{progressPct}%</Text>
                <Text style={styles.analyzingText}>{progressLabel}</Text>
              </View>
            ) : (
              <View style={styles.reticlePill}>
                <Text style={styles.reticlePillText}>
                  {Platform.OS === 'web'
                    ? 'Tap shutter or Gallery to upload a repair photo'
                    : 'Point at leak, outlet, hinge, or appliance'}
                </Text>
              </View>
            )}
          </View>
        ) : (step === 'confirm' || step === 'result') && capturedPhoto?.uri ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Inspect captured repair photo full-screen"
            onPress={() => {
              hapticSelection();
              setIsPhotoLightboxOpen(true);
            }}
            style={({ pressed }) => [
              styles.photoPreviewTapArea,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={styles.photoInspectPill}>
              <Ionicons name="expand-outline" size={14} color={Colors.textInverse} />
              <Text style={styles.photoInspectPillText}>Tap photo to inspect</Text>
            </View>
          </Pressable>
        ) : null}

        {step === 'viewfinder' ? (
          <Text style={styles.viewfinderHint}>
            Good lighting within 1 meter gives the highest accuracy
          </Text>
        ) : null}

        {/* Camera Controls */}
        {step === 'viewfinder' ? (
          <View style={styles.controlsRow}>
            {Platform.OS !== 'web' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  hapticSelection();
                  setFlashOn((prev) => !prev);
                }}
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
            ) : (
              <View style={styles.sideControlSpacer} />
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Capture damage photo"
              disabled={capturing}
              onPress={() => void handleCaptureFromCamera()}
              style={({ pressed }) => [
                styles.shutterOuter,
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
            >
              <View style={styles.shutterInner}>
                {capturing ? (
                  <ActivityIndicator size="small" color={Colors.accent} />
                ) : null}
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => void handlePickFromGallery()}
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

      {/* Bottom Slide-Up Sheet */}
      <View
        style={[
          styles.bottomSheet,
          { paddingBottom: Math.max(insets.bottom + Spacing.md, Spacing.lg) },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.sheetScrollInner}
        >
          {step === 'viewfinder' ? (
            <View style={styles.sheetBody}>
              <Text style={styles.sheetEyebrow}>4 SUPPORTED REPAIR CATEGORIES</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryChipsRow}
              >
                {FALLBACK_CATEGORIES.map((item) => (
                  <Pressable
                    key={item.name}
                    onPress={() => handleMatchWorkers(item.name)}
                    style={styles.quickCategoryChip}
                  >
                    <Ionicons name={item.icon} size={14} color={Colors.accent} />
                    <Text style={styles.quickCategoryText}>{item.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              {analysisError ? (
                <Text style={styles.inlineError}>{analysisError}</Text>
              ) : null}
            </View>
          ) : step === 'confirm' ? (
            <View style={styles.sheetBody}>
              <Text style={styles.sheetEyebrow}>PHOTO CONFIRMATION</Text>
              <Text style={styles.sheetTitle}>Ready to Diagnose</Text>
              <Text style={styles.sheetDesc}>
                Your photo will be classified by Gemini Vision and attached to your repair request.
              </Text>
              <View style={styles.sheetActionsRow}>
                <Button
                  title="Retake"
                  variant="outline"
                  size="md"
                  shape="pill"
                  onPress={handleReset}
                  style={styles.flexBtn}
                />
                <Button
                  title="Analyze with AI"
                  variant="primary"
                  size="md"
                  shape="pill"
                  onPress={() => void handleAnalyze()}
                  style={styles.flexBtn}
                />
              </View>
            </View>
          ) : step === 'analyzing' ? (
            <View style={styles.sheetBody}>
              <Text style={styles.sheetEyebrow}>GEMINI VISION PIPELINE</Text>
              <AnimatedProgressBar
                progress={progressPct / 100}
                height={8}
                fillColor={Colors.accent}
                accessibilityLabel="AI scan progress"
              />
              <View style={styles.pipelineRow}>
                {[
                  { label: 'Optimize photo', done: progressPct >= 38, active: progressPct < 38 },
                  { label: 'Upload', done: progressPct >= 68, active: progressPct >= 38 && progressPct < 68 },
                  { label: 'Gemini Vision', done: progressPct >= 100, active: progressPct >= 68 && progressPct < 100 },
                ].map((stage) => (
                  <View key={stage.label} style={styles.pipelineStep}>
                    <Ionicons
                      name={
                        stage.done
                          ? 'checkmark-circle'
                          : stage.active
                          ? 'radio-button-on'
                          : 'ellipse-outline'
                      }
                      size={14}
                      color={
                        stage.done
                          ? Colors.success
                          : stage.active
                          ? Colors.accent
                          : Colors.textTertiary
                      }
                    />
                    <Text
                      style={[
                        styles.pipelineStepText,
                        (stage.done || stage.active) && styles.pipelineStepTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {stage.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : !isLowConfidence && result ? (
            <View style={styles.sheetBody}>
              <View style={styles.resultHeaderRow}>
                <Text style={styles.sheetEyebrow}>
                  AI DIAGNOSIS · {result.category.toUpperCase()}
                </Text>
                <View style={styles.confidenceBadge}>
                  <Text style={styles.confidenceBadgeText}>{result.confidence}% Match</Text>
                </View>
              </View>
              <AnimatedProgressBar
                progress={result.confidence / 100}
                height={6}
                fillColor={Colors.success}
                accessibilityLabel="AI diagnosis confidence"
              />
              <Text style={styles.sheetTitle}>{result.issueTitle}</Text>
              <Text style={styles.sheetDesc}>{result.summary}</Text>

              {uploadWarning ? (
                <View style={styles.uploadWarningBanner}>
                  <Ionicons name="alert-circle-outline" size={15} color={Colors.warningDark} />
                  <Text style={styles.uploadWarningText}>{uploadWarning}</Text>
                </View>
              ) : null}

              {result.suggestedTools.length > 0 ? (
                <View style={styles.toolsRow}>
                  {result.suggestedTools.map((tool) => (
                    <View key={tool} style={styles.toolChip}>
                      <Text style={styles.toolChipText}>{tool}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.sheetActionsRow}>
                <Button
                  title="Scan Again"
                  variant="outline"
                  size="md"
                  shape="pill"
                  onPress={handleReset}
                  style={styles.flexBtn}
                />
                <Button
                  title="Find Workers"
                  variant="primary"
                  size="md"
                  shape="pill"
                  onPress={() => handleMatchWorkers(result.category)}
                  style={styles.flexBtn}
                />
              </View>
            </View>
          ) : (
            <View style={styles.sheetBody}>
              <View style={styles.resultHeaderRow}>
                <Text style={styles.sheetEyebrow}>MANUAL CATEGORY SELECTION</Text>
                {result ? (
                  <View style={styles.lowConfBadge}>
                    <Text style={styles.lowConfBadgeText}>{result.confidence}% Low Confidence</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.sheetTitle}>
                {analysisError
                  ? 'Could Not Auto-Classify Photo'
                  : result && !result.isRepairIssue
                  ? 'No Clear Household Damage Detected'
                  : 'Low Confidence Match'}
              </Text>
              <Text style={styles.sheetDesc}>
                {analysisError ||
                  result?.summary ||
                  'Tap the repair category that best fits your issue — your photo will still be attached.'}
              </Text>

              {uploadWarning ? (
                <View style={styles.uploadWarningBanner}>
                  <Ionicons name="alert-circle-outline" size={15} color={Colors.warningDark} />
                  <Text style={styles.uploadWarningText}>{uploadWarning}</Text>
                </View>
              ) : null}

              <View style={styles.fallbackGrid}>
                {FALLBACK_CATEGORIES.map((item) => (
                  <Pressable
                    key={item.name}
                    onPress={() => handleMatchWorkers(item.name)}
                    style={({ pressed }) => [styles.fallbackBtn, pressed && { opacity: 0.78 }]}
                  >
                    <Ionicons name={item.icon} size={15} color={Colors.accent} />
                    <Text style={styles.fallbackBtnText} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.sheetActionsRow}>
                <Button
                  title="Retake Photo"
                  variant="outline"
                  size="md"
                  shape="pill"
                  onPress={handleReset}
                  style={styles.flexBtn}
                />
                {analysisError ? (
                  <Button
                    title="Retry AI Scan"
                    variant="primary"
                    size="md"
                    shape="pill"
                    onPress={() => void handleAnalyze()}
                    style={styles.flexBtn}
                  />
                ) : null}
              </View>
            </View>
          )}
        </ScrollView>
      </View>

      <ConfirmBottomSheet
        visible={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        title="How AI Damage Scan Works"
        subtitle="Capture or upload a clear, well-lit photo of your household repair issue. FixMo uses Gemini Vision to classify Plumbing, Electrical Repair, Carpentry, or Appliance Repair and attaches your photo directly to your booking."
        iconName="scan-outline"
        iconTone="accent"
        cancelLabel="Got It"
      />

      <ImageLightboxModal
        visible={isPhotoLightboxOpen}
        uri={capturedPhoto?.uri}
        title="Captured Repair Photo"
        caption={
          result && result.isRepairIssue
            ? `${result.category}: ${result.issueTitle}`
            : undefined
        }
        onClose={() => setIsPhotoLightboxOpen(false)}
      />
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
    paddingBottom: Spacing.sm,
    zIndex: 2,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlePill: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  titlePillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  viewfinderArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    zIndex: 2,
  },
  photoPreviewTapArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: Spacing.md,
  },
  photoInspectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  photoInspectPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: 'rgba(11, 21, 40, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.35)',
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  permissionTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  permissionDesc: {
    fontSize: Typography.sizes.xs,
    color: 'rgba(255,255,255,0.78)',
    textAlign: 'center',
    lineHeight: 18,
  },
  reticleBox: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: '#60A5FA',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 14,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 14,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 14,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 14,
  },
  reticleContent: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  reticlePill: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
  },
  reticlePillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
    textAlign: 'center',
  },
  analyzingText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    textAlign: 'center',
  },
  progressPctBig: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: '#93C5FD',
    fontVariant: ['tabular-nums'],
  },
  viewfinderHint: {
    fontSize: Typography.sizes.xs,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xxl,
    marginTop: Spacing.lg,
  },
  sideControlSpacer: {
    width: 44,
    height: 44,
  },
  sideControlBtn: {
    alignItems: 'center',
    gap: 6,
  },
  sideControlCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideControlCircleActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  sideControlLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: Colors.textInverse,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  shutterInner: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
    backgroundColor: Colors.textInverse,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheet: {
    maxHeight: '56%',
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    zIndex: 3,
  },
  sheetScrollInner: {
    paddingBottom: Spacing.xs,
  },
  sheetBody: {
    gap: Spacing.xs + 2,
  },
  pipelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  pipelineStep: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pipelineStepText: {
    flexShrink: 1,
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.semibold,
  },
  pipelineStepTextActive: {
    color: Colors.textPrimary,
  },
  uploadWarningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
  },
  uploadWarningText: {
    flex: 1,
    fontSize: Typography.sizes.xxs,
    color: Colors.warningDark,
    lineHeight: 16,
  },
  sheetEyebrow: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    letterSpacing: 0.6,
  },
  sheetTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  sheetDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  categoryChipsRow: {
    gap: Spacing.xs,
    paddingVertical: 4,
  },
  quickCategoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  quickCategoryText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  inlineError: {
    fontSize: Typography.sizes.xs,
    color: Colors.error,
    marginTop: 2,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  confidenceBadge: {
    backgroundColor: Colors.successLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  confidenceBadgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.successDark,
    fontVariant: ['tabular-nums'],
  },
  lowConfBadge: {
    backgroundColor: Colors.warningLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  lowConfBadgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
    fontVariant: ['tabular-nums'],
  },
  toolsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  toolChip: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  toolChipText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  sheetActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  fallbackGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.xs + 2,
    marginTop: 4,
  },
  fallbackBtn: {
    width: '48.5%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 9,
  },
  fallbackBtnText: {
    flexShrink: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
});
