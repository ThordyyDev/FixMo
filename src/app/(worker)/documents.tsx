import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
  WorkerTheme,
} from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import {
  AnimatedProgressBar,
  Button,
  ErrorMessage,
  FormBottomSheet,
  Header,
  ImageLightboxModal,
  LoadingIndicator,
  ScalePressable,
  StaggerReveal,
  StatusBadge,
  ToastBanner,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import {
  countUploadedWorkerDocuments,
  getSignedWorkerDocumentUrl,
  getWorkerProfile,
  resubmitWorkerVerification,
  uploadWorkerVerificationDocument,
  WORKER_DOCUMENT_DEFINITIONS,
} from '@/services';
import { hapticLight, hapticSelection, hapticSuccess } from '@/utils/haptics';
import { WorkerDocumentKey, WorkerProfile } from '@/types';

export default function WorkerDocumentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [signedUrls, setSignedUrls] = useState<Partial<Record<WorkerDocumentKey, string>>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<WorkerDocumentKey | null>(null);
  const [resubmitting, setResubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);
  const [replaceDoc, setReplaceDoc] = useState<{
    key: WorkerDocumentKey;
    title: string;
  } | null>(null);

  const isMountedRef = useRef(true);

  const loadSignedPreviews = useCallback(async (wp: WorkerProfile) => {
    const entries = await Promise.all(
      WORKER_DOCUMENT_DEFINITIONS.map(async (def) => {
        const path = wp[def.key];
        if (!path) return [def.key, ''] as const;
        const { url } = await getSignedWorkerDocumentUrl(path, 3600);
        return [def.key, url || ''] as const;
      })
    );

    if (!isMountedRef.current) return;
    const nextMap: Partial<Record<WorkerDocumentKey, string>> = {};
    for (const [key, url] of entries) {
      if (url) nextMap[key] = url;
    }
    setSignedUrls(nextMap);
  }, []);

  const loadData = useCallback(
    async (isPull = false) => {
      const userId = user?.id;
      if (!userId) {
        if (isMountedRef.current) setLoading(false);
        return;
      }

      if (!isPull) setLoading(true);
      setErrorMessage(null);

      try {
        const { data, error } = await getWorkerProfile(userId);
        if (!isMountedRef.current) return;
        if (error) {
          setErrorMessage(error.message);
        } else if (data) {
          setWorkerProfile(data);
          await loadSignedPreviews(data);
        } else {
          setWorkerProfile(null);
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [user, loadSignedPreviews]
  );

  useFocusEffect(
    useCallback(() => {
      isMountedRef.current = true;
      void loadData(false);
      return () => {
        isMountedRef.current = false;
      };
    }, [loadData])
  );

  const handlePickAndUpload = async (
    docKey: WorkerDocumentKey,
    source: 'camera' | 'gallery'
  ) => {
    if (!user?.id || uploadingKey) return;
    hapticLight();
    setErrorMessage(null);

    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrorMessage('Camera permission is required to photograph your clearance document.');
          return;
        }
      } else if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setErrorMessage('Photo library permission is required to choose a document image.');
          return;
        }
      }

      const pickerOptions: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.75,
      };

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(pickerOptions)
          : await ImagePicker.launchImageLibraryAsync(pickerOptions);

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      if (!asset?.uri) return;

      setUploadingKey(docKey);
      const { data, storagePath, error } = await uploadWorkerVerificationDocument(
        user.id,
        docKey,
        asset.uri,
        asset.mimeType
      );

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (data) {
        setWorkerProfile(data);
      }

      if (storagePath) {
        const { url } = await getSignedWorkerDocumentUrl(storagePath, 3600);
        if (url) {
          setSignedUrls((prev) => ({ ...prev, [docKey]: url }));
        }
      }

      const meta = WORKER_DOCUMENT_DEFINITIONS.find((d) => d.key === docKey);
      hapticSuccess();
      setToastMessage(`${meta?.title || 'Document'} uploaded securely.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to upload document photo.';
      setErrorMessage(msg);
    } finally {
      setUploadingKey(null);
    }
  };

  const handleResubmit = async () => {
    if (resubmitting) return;
    hapticLight();
    setErrorMessage(null);
    setResubmitting(true);

    try {
      const { success, error } = await resubmitWorkerVerification();
      if (error || !success) {
        setErrorMessage(error?.message || 'Unable to resubmit verification.');
        return;
      }

      hapticSuccess();
      setToastMessage('Documents resubmitted for Barangay Tinago Admin review.');
      await loadData(true);
    } finally {
      setResubmitting(false);
    }
  };

  const docStats = countUploadedWorkerDocuments(workerProfile);
  const status = workerProfile?.verification_status || 'pending';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <Header
        title="Verification Documents"
        subtitle="Barangay Tinago Worker Clearances"
        onBack={() => router.back()}
        showBorder
      />

      {loading ? (
        <View style={styles.centerBox}>
          <LoadingIndicator
            size="large"
            color={WorkerTheme.accent}
            message="Loading your verification documents..."
          />
        </View>
      ) : !workerProfile ? (
        <View style={styles.centerBox}>
          <Ionicons name="document-text-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyTitle}>Worker Profile Required</Text>
          <Text style={styles.emptyText}>
            Please set up your Worker Profile first before uploading Barangay verification
            documents.
          </Text>
          <Button
            title="Go to Worker Profile"
            variant="primary"
            accentScheme="worker"
            onPress={() => router.replace('/(worker)/profile')}
            style={{ marginTop: Spacing.md }}
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.lg },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData(true);
              }}
              tintColor={WorkerTheme.accent}
            />
          }
        >
          {/* Progress Summary Card */}
          <StaggerReveal index={0}>
            <View style={styles.summaryCard}>
              <View style={styles.summaryTopRow}>
                <View style={styles.summaryTextWrap}>
                  <Text style={styles.summaryTitle}>
                    {docStats.uploaded} of {docStats.total} Documents Uploaded
                  </Text>
                  <Text style={styles.summarySubtitle}>
                    All 4 clearances are stored privately and visible only to you and Barangay Tinago
                    Admins.
                  </Text>
                </View>
                <StatusBadge
                  label={
                    status === 'verified'
                      ? 'Verified'
                      : status === 'rejected'
                      ? 'Rejected'
                      : status === 'suspended'
                      ? 'Suspended'
                      : 'Pending'
                  }
                  status={
                    status === 'verified'
                      ? 'success'
                      : status === 'rejected' || status === 'suspended'
                      ? 'error'
                      : 'warning'
                  }
                  accentScheme="worker"
                  size="sm"
                  showDot
                />
              </View>

              <AnimatedProgressBar
                progress={docStats.uploaded / docStats.total}
                height={8}
                fillColor={WorkerTheme.accentBright}
                trackColor="rgba(255,255,255,0.16)"
                accessibilityLabel={`${docStats.uploaded} of ${docStats.total} documents uploaded`}
              />
            </View>
          </StaggerReveal>

          {/* Rejection Reason Banner */}
          {workerProfile.rejection_reason ? (
            <View style={styles.rejectionCard}>
              <View style={styles.rejectionHeader}>
                <Ionicons name="alert-circle" size={18} color={Colors.error} />
                <Text style={styles.rejectionTitle}>Admin Feedback</Text>
              </View>
              <Text style={styles.rejectionBody}>{workerProfile.rejection_reason}</Text>
              <Text style={styles.rejectionHint}>
                Re-upload the affected document(s) below, then tap Resubmit for Review.
              </Text>
            </View>
          ) : null}

          {/* Error Feedback */}
          {errorMessage ? <ErrorMessage message={errorMessage} /> : null}

          {/* 4 Required Document Upload Cards */}
          {WORKER_DOCUMENT_DEFINITIONS.map((doc, idx) => {
            const path = workerProfile[doc.key];
            const isUploaded = Boolean(path);
            const previewUrl = signedUrls[doc.key];
            const isUploading = uploadingKey === doc.key;

            if (isUploaded) {
              return (
                <StaggerReveal key={doc.key} index={idx + 1}>
                  <View style={styles.compactDocCard}>
                    <ScalePressable
                      pressedScale={MotionScalePress.cardPressedScale}
                      haptic="selection"
                      accessibilityRole="button"
                      accessibilityLabel={`Preview ${doc.title}`}
                      disabled={!previewUrl}
                      onPress={() => {
                        if (previewUrl) {
                          setPreviewDoc({ title: doc.title, url: previewUrl });
                        }
                      }}
                      style={styles.compactDocMain}
                      contentStyle={styles.compactDocMainContent}
                    >
                      <View style={styles.compactThumbWrap}>
                        {previewUrl ? (
                          <Image
                            source={{ uri: previewUrl }}
                            style={styles.compactThumbImage}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.compactThumbPlaceholder}>
                            <Ionicons name="checkmark" size={18} color={WorkerTheme.accent} />
                          </View>
                        )}
                      </View>

                      <View style={styles.compactDocInfo}>
                        <Text style={styles.docTitle} numberOfLines={1}>
                          {doc.title}
                        </Text>
                        <View style={styles.compactMetaRow}>
                          <StatusBadge
                            label="Uploaded"
                            status="success"
                            accentScheme="worker"
                            size="sm"
                          />
                          {previewUrl ? (
                            <Text style={styles.compactTapHint} numberOfLines={1}>
                              Tap to view
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </ScalePressable>

                    <ScalePressable
                      pressedScale={MotionScalePress.pressedScale}
                      haptic="selection"
                      accessibilityRole="button"
                      accessibilityLabel={`Replace ${doc.title}`}
                      disabled={Boolean(uploadingKey)}
                      onPress={() => {
                        hapticSelection();
                        setReplaceDoc({ key: doc.key, title: doc.title });
                      }}
                      contentStyle={[
                        styles.compactReplaceBtn,
                        Boolean(uploadingKey) && styles.disabled,
                      ]}
                    >
                      {isUploading ? (
                        <ActivityIndicator size="small" color={WorkerTheme.accent} />
                      ) : (
                        <Text style={styles.compactReplaceText}>Replace</Text>
                      )}
                    </ScalePressable>
                  </View>
                </StaggerReveal>
              );
            }

            return (
              <StaggerReveal key={doc.key} index={idx + 1}>
                <View style={styles.docCard}>
                  <View style={styles.docHeader}>
                    <View style={[styles.docIndexBadge, styles.docIndexPending]}>
                      <Text style={styles.docIndexText}>{idx + 1}</Text>
                    </View>
                    <View style={styles.docHeaderText}>
                      <Text style={styles.docTitle}>{doc.title}</Text>
                      <Text style={styles.docSubtitle}>{doc.subtitle}</Text>
                    </View>
                    <StatusBadge
                      label="Required"
                      status="neutral"
                      accentScheme="worker"
                      size="sm"
                    />
                  </View>

                  <View style={styles.docActionsRow}>
                    {Platform.OS !== 'web' ? (
                      <ScalePressable
                        pressedScale={MotionScalePress.pressedScale}
                        haptic="light"
                        accessibilityRole="button"
                        disabled={Boolean(uploadingKey)}
                        onPress={() => void handlePickAndUpload(doc.key, 'camera')}
                        style={styles.uploadBtnFlex}
                        contentStyle={[
                          styles.uploadBtn,
                          styles.uploadBtnPrimary,
                          Boolean(uploadingKey) && styles.disabled,
                        ]}
                      >
                        {isUploading ? (
                          <ActivityIndicator size="small" color={Colors.textInverse} />
                        ) : (
                          <Ionicons name="camera-outline" size={16} color={Colors.textInverse} />
                        )}
                        <Text style={styles.uploadBtnPrimaryText}>
                          {isUploading ? 'Uploading...' : 'Take Photo'}
                        </Text>
                      </ScalePressable>
                    ) : null}

                    <ScalePressable
                      pressedScale={MotionScalePress.pressedScale}
                      haptic="light"
                      accessibilityRole="button"
                      disabled={Boolean(uploadingKey)}
                      onPress={() => void handlePickAndUpload(doc.key, 'gallery')}
                      style={styles.uploadBtnFlex}
                      contentStyle={[
                        styles.uploadBtn,
                        styles.uploadBtnOutline,
                        Boolean(uploadingKey) && styles.disabled,
                      ]}
                    >
                      <Ionicons name="images-outline" size={16} color={WorkerTheme.accent} />
                      <Text style={styles.uploadBtnOutlineText}>Upload Photo</Text>
                    </ScalePressable>
                  </View>
                </View>
              </StaggerReveal>
            );
          })}

          {/* Resubmit CTA for Rejected Workers */}
          {status === 'rejected' ? (
            <Button
              title={
                resubmitting
                  ? 'Resubmitting...'
                  : docStats.allUploaded
                  ? 'Resubmit for Barangay Review'
                  : `Upload All 4 Documents to Resubmit (${docStats.uploaded}/4)`
              }
              variant="primary"
              accentScheme="worker"
              size="lg"
              fullWidth
              loading={resubmitting}
              disabled={!docStats.allUploaded || resubmitting}
              onPress={handleResubmit}
              style={{ marginTop: Spacing.xs }}
            />
          ) : null}

          <View style={styles.privacyFooter}>
            <Ionicons name="lock-closed-outline" size={15} color={Colors.textTertiary} />
            <Text style={styles.privacyFooterText}>
              Protected by FixMo private storage & Row-Level Security. Never shared with residents.
            </Text>
          </View>
        </ScrollView>
      )}

      {/* Replace Document Source Picker Sheet */}
      <FormBottomSheet
        visible={replaceDoc !== null}
        accentScheme="worker"
        onClose={() => {
          if (!uploadingKey) setReplaceDoc(null);
        }}
        title={replaceDoc ? `Replace ${replaceDoc.title}` : 'Replace Document'}
        subtitle="Choose how you would like to upload an updated clearance photo."
        secondaryLabel="Cancel"
        onSecondaryPress={() => {
          if (!uploadingKey) setReplaceDoc(null);
        }}
      >
        <View style={styles.replaceSheetActions}>
          {Platform.OS !== 'web' ? (
            <ScalePressable
              haptic="selection"
              disabled={Boolean(uploadingKey)}
              onPress={() => {
                if (!replaceDoc) return;
                const key = replaceDoc.key;
                setReplaceDoc(null);
                void handlePickAndUpload(key, 'camera');
              }}
              contentStyle={styles.replaceOptionBtn}
            >
              <View style={[styles.replaceOptionIcon, { backgroundColor: WorkerTheme.headerBg }]}>
                <Ionicons name="camera-outline" size={20} color={WorkerTheme.accentBright} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.replaceOptionTitle}>Take Photo</Text>
                <Text style={styles.replaceOptionSub}>
                  Capture a fresh photo of your document
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
            </ScalePressable>
          ) : null}

          <ScalePressable
            haptic="selection"
            disabled={Boolean(uploadingKey)}
            onPress={() => {
              if (!replaceDoc) return;
              const key = replaceDoc.key;
              setReplaceDoc(null);
              void handlePickAndUpload(key, 'gallery');
            }}
            contentStyle={styles.replaceOptionBtn}
          >
            <View style={[styles.replaceOptionIcon, { backgroundColor: WorkerTheme.accentLight }]}>
              <Ionicons name="images-outline" size={20} color={WorkerTheme.accent} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.replaceOptionTitle}>Upload Photo</Text>
              <Text style={styles.replaceOptionSub}>
                Select an existing image from your device
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
          </ScalePressable>
        </View>
      </FormBottomSheet>

      <ImageLightboxModal
        visible={previewDoc !== null}
        uri={previewDoc?.url}
        title={previewDoc?.title}
        onClose={() => setPreviewDoc(null)}
      />

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: WorkerTheme.canvas,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.md,
  },
  emptyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    lineHeight: 20,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
    gap: Spacing.md,
  },
  summaryCard: {
    backgroundColor: WorkerTheme.headerBg,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  summaryTextWrap: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
  },
  summarySubtitle: {
    fontSize: Typography.sizes.xs,
    color: '#CBD5E1',
    marginTop: 4,
    lineHeight: 18,
  },
  rejectionCard: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  rejectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  rejectionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.errorDark,
  },
  rejectionBody: {
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  rejectionHint: {
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  compactDocCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: WorkerTheme.surface,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    padding: Spacing.md,
    ...Shadows.subtle,
  },
  compactDocMain: {
    flex: 1,
    minWidth: 0,
  },
  compactDocMainContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  compactThumbWrap: {
    width: 52,
    height: 52,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    backgroundColor: WorkerTheme.canvas,
    flexShrink: 0,
  },
  compactThumbImage: {
    width: '100%',
    height: '100%',
  },
  compactThumbPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: WorkerTheme.accentLight,
  },
  compactDocInfo: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  compactMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  compactTapHint: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    flexShrink: 1,
  },
  compactReplaceBtn: {
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  compactReplaceText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.accent,
  },
  replaceSheetActions: {
    gap: Spacing.sm,
  },
  replaceOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: WorkerTheme.surfaceSubtle,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  replaceOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replaceOptionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  replaceOptionSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  docCard: {
    backgroundColor: WorkerTheme.surface,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.md,
    ...Shadows.subtle,
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  docIndexBadge: {
    width: 28,
    height: 28,
    borderRadius: WorkerTheme.radiusPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docIndexPending: {
    backgroundColor: WorkerTheme.leadLight,
    borderWidth: 1,
    borderColor: WorkerTheme.leadBorder,
  },
  docIndexText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.leadAccent,
    fontVariant: ['tabular-nums'],
  },
  docHeaderText: {
    flex: 1,
  },
  docTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  docSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  docActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  uploadBtnFlex: {
    flex: 1,
    minWidth: 0,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 10,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
  },
  uploadBtnPrimary: {
    backgroundColor: WorkerTheme.accent,
  },
  uploadBtnPrimaryText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  uploadBtnOutline: {
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
  },
  uploadBtnOutlineText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: WorkerTheme.accent,
  },
  disabled: {
    opacity: 0.5,
  },
  privacyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
  },
  privacyFooterText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    flex: 1,
  },
});
