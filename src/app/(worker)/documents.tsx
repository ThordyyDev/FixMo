import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { Button, ErrorMessage, Header, LoadingIndicator, StatusBadge } from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import {
  countUploadedWorkerDocuments,
  getSignedWorkerDocumentUrl,
  getWorkerProfile,
  resubmitWorkerVerification,
  uploadWorkerVerificationDocument,
  WORKER_DOCUMENT_DEFINITIONS,
} from '@/services';
import { WorkerDocumentKey, WorkerProfile } from '@/types';

export default function WorkerDocumentsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [signedUrls, setSignedUrls] = useState<Partial<Record<WorkerDocumentKey, string>>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<WorkerDocumentKey | null>(null);
  const [resubmitting, setResubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);

  const loadSignedPreviews = useCallback(async (wp: WorkerProfile) => {
    const entries = await Promise.all(
      WORKER_DOCUMENT_DEFINITIONS.map(async (def) => {
        const path = wp[def.key];
        if (!path) return [def.key, ''] as const;
        const { url } = await getSignedWorkerDocumentUrl(path, 3600);
        return [def.key, url || ''] as const;
      })
    );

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
        setLoading(false);
        return;
      }

      if (!isPull) setLoading(true);
      setErrorMessage(null);

      try {
        const { data, error } = await getWorkerProfile(userId);
        if (error) {
          setErrorMessage(error.message);
        } else if (data) {
          setWorkerProfile(data);
          await loadSignedPreviews(data);
        } else {
          setWorkerProfile(null);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, loadSignedPreviews]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handlePickAndUpload = async (
    docKey: WorkerDocumentKey,
    source: 'camera' | 'gallery'
  ) => {
    if (!user?.id || uploadingKey) return;
    setErrorMessage(null);
    setSuccessMessage(null);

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
      setSuccessMessage(`${meta?.title || 'Document'} uploaded securely.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to upload document photo.';
      setErrorMessage(msg);
    } finally {
      setUploadingKey(null);
    }
  };

  const handleResubmit = async () => {
    if (resubmitting) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setResubmitting(true);

    try {
      const { success, error } = await resubmitWorkerVerification();
      if (error || !success) {
        setErrorMessage(error?.message || 'Unable to resubmit verification.');
        return;
      }

      setSuccessMessage(
        'Your 4 verification documents have been resubmitted for Barangay Tinago Admin review.'
      );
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
          <LoadingIndicator size="large" message="Loading your verification documents..." />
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
            onPress={() => router.replace('/(worker)/profile')}
            style={{ marginTop: Spacing.md }}
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData(true);
              }}
              tintColor={Colors.accent}
            />
          }
        >
          {/* Progress Summary Card */}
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
                size="sm"
                showDot
              />
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${(docStats.uploaded / docStats.total) * 100}%` },
                  docStats.allUploaded && styles.progressFillComplete,
                ]}
              />
            </View>
          </View>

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

          {/* Feedback Banners */}
          {errorMessage ? <ErrorMessage message={errorMessage} /> : null}
          {successMessage ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={18} color={Colors.successDark} />
              <Text style={styles.successText}>{successMessage}</Text>
            </View>
          ) : null}

          {/* 4 Required Document Upload Cards */}
          {WORKER_DOCUMENT_DEFINITIONS.map((doc, idx) => {
            const path = workerProfile[doc.key];
            const isUploaded = Boolean(path);
            const previewUrl = signedUrls[doc.key];
            const isUploading = uploadingKey === doc.key;

            return (
              <View key={doc.key} style={styles.docCard}>
                <View style={styles.docHeader}>
                  <View
                    style={[
                      styles.docIndexBadge,
                      isUploaded ? styles.docIndexUploaded : styles.docIndexPending,
                    ]}
                  >
                    {isUploaded ? (
                      <Ionicons name="checkmark" size={16} color={Colors.textInverse} />
                    ) : (
                      <Text style={styles.docIndexText}>{idx + 1}</Text>
                    )}
                  </View>
                  <View style={styles.docHeaderText}>
                    <Text style={styles.docTitle}>{doc.title}</Text>
                    <Text style={styles.docSubtitle}>{doc.subtitle}</Text>
                  </View>
                  <StatusBadge
                    label={isUploaded ? 'Uploaded' : 'Required'}
                    status={isUploaded ? 'success' : 'neutral'}
                    size="sm"
                  />
                </View>

                {previewUrl ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Preview ${doc.title}`}
                    onPress={() => setPreviewDoc({ title: doc.title, url: previewUrl })}
                    style={styles.previewWrap}
                  >
                    <Image
                      source={{ uri: previewUrl }}
                      style={styles.previewImage}
                      resizeMode="cover"
                    />
                    <View style={styles.previewBadge}>
                      <Ionicons name="expand-outline" size={13} color={Colors.textInverse} />
                      <Text style={styles.previewBadgeText}>Tap to inspect</Text>
                    </View>
                  </Pressable>
                ) : null}

                <View style={styles.docActionsRow}>
                  {Platform.OS !== 'web' ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={Boolean(uploadingKey)}
                      onPress={() => handlePickAndUpload(doc.key, 'camera')}
                      style={({ pressed }) => [
                        styles.uploadBtn,
                        styles.uploadBtnPrimary,
                        pressed && styles.pressed,
                        Boolean(uploadingKey) && styles.disabled,
                      ]}
                    >
                      {isUploading ? (
                        <ActivityIndicator size="small" color={Colors.textInverse} />
                      ) : (
                        <Ionicons name="camera-outline" size={16} color={Colors.textInverse} />
                      )}
                      <Text style={styles.uploadBtnPrimaryText}>
                        {isUploading ? 'Uploading...' : isUploaded ? 'Retake Photo' : 'Take Photo'}
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    accessibilityRole="button"
                    disabled={Boolean(uploadingKey)}
                    onPress={() => handlePickAndUpload(doc.key, 'gallery')}
                    style={({ pressed }) => [
                      styles.uploadBtn,
                      styles.uploadBtnOutline,
                      pressed && styles.pressed,
                      Boolean(uploadingKey) && styles.disabled,
                    ]}
                  >
                    <Ionicons name="images-outline" size={16} color={Colors.accent} />
                    <Text style={styles.uploadBtnOutlineText}>
                      {isUploaded ? 'Replace File' : 'Upload Photo'}
                    </Text>
                  </Pressable>
                </View>
              </View>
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

      {/* Full-Size Image Lightbox Modal */}
      <Modal
        visible={previewDoc !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setPreviewDoc(null)}
      >
        <View style={styles.lightboxBackdrop}>
          <View style={styles.lightboxHeader}>
            <Text style={styles.lightboxTitle}>{previewDoc?.title}</Text>
            <Pressable onPress={() => setPreviewDoc(null)} style={styles.lightboxCloseBtn}>
              <Ionicons name="close" size={24} color={Colors.textInverse} />
            </Pressable>
          </View>
          {previewDoc?.url ? (
            <Image
              source={{ uri: previewDoc.url }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
          ) : null}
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
    backgroundColor: Colors.heroDark,
    borderRadius: BorderRadius.xl,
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
  },
  summarySubtitle: {
    fontSize: Typography.sizes.xs,
    color: '#CBD5E1',
    marginTop: 4,
    lineHeight: 18,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.accent,
  },
  progressFillComplete: {
    backgroundColor: Colors.success,
  },
  rejectionCard: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.xl,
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
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  successText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.successDark,
    fontWeight: Typography.weights.medium,
  },
  docCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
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
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docIndexUploaded: {
    backgroundColor: Colors.success,
  },
  docIndexPending: {
    backgroundColor: Colors.accentLight,
  },
  docIndexText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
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
  previewWrap: {
    position: 'relative',
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSecondary,
    height: 150,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(11, 21, 40, 0.75)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  previewBadgeText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
  },
  docActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  uploadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: BorderRadius.lg,
  },
  uploadBtnPrimary: {
    backgroundColor: Colors.accent,
  },
  uploadBtnPrimaryText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  uploadBtnOutline: {
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  uploadBtnOutlineText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  pressed: {
    opacity: 0.85,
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
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 21, 40, 0.94)',
    paddingTop: Spacing.huge,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  lightboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  lightboxTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  lightboxCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImage: {
    flex: 1,
    width: '100%',
  },
});
