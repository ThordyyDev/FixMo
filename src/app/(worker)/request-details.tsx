import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Image,
  Modal,
  Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from '@/constants/theme';
import {
  Header,
  StatusBadge,
  BadgeStatus,
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  LoadingIndicator,
  ErrorMessage,
  TinagoMapView,
  ToastBanner,
} from '@/components';
import {
  getServiceRequestById,
  updateWorkerServiceRequestStatus,
  getPrimaryNextWorkerTransition,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { isRequestChatVisible } from '@/services/messages';
import {
  Coordinates,
  requestCurrentCoordinates,
  resolveFallbackTinagoCoords,
  updateWorkerLiveLocation,
} from '@/services/location';
import { resolveDiagnosticImageUri } from '@/utils';
import { ServiceRequest, ServiceRequestStatus } from '@/types';

const getBadgeVariant = (status: ServiceRequestStatus): BadgeStatus => {
  switch (status) {
    case 'completed':
      return 'success';
    case 'pending':
      return 'warning';
    case 'accepted':
    case 'on_the_way':
    case 'arrived':
    case 'in_service':
      return 'accent';
    case 'rejected':
      return 'error';
    case 'cancelled':
      return 'neutral';
    default:
      return 'neutral';
  }
};

const getWorkerStatusHint = (status: ServiceRequestStatus): string => {
  switch (status) {
    case 'pending':
      return 'Review the resident request details and accept or decline this lead.';
    case 'accepted':
      return 'You accepted this job. Mark On the Way when heading to Barangay Tinago.';
    case 'on_the_way':
      return 'You are en route to the service address. Mark Arrived once on site.';
    case 'arrived':
      return 'You have arrived on site. Tap Start Service when work begins.';
    case 'in_service':
      return 'Repair work is underway. Tap Complete Job once finished.';
    case 'completed':
      return 'This job order has been completed.';
    case 'rejected':
      return 'You declined this job request.';
    case 'cancelled':
      return 'The resident cancelled this request.';
    default:
      return '';
  }
};

const formatDateTime = (isoString?: string | null): string => {
  if (!isoString) return 'Flexible / ASAP';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

const WORKER_STEPS: { id: ServiceRequestStatus; label: string }[] = [
  { id: 'accepted', label: 'Accepted' },
  { id: 'on_the_way', label: 'On Way' },
  { id: 'arrived', label: 'Arrived' },
  { id: 'in_service', label: 'Service' },
  { id: 'completed', label: 'Done' },
];

const getWorkerStepIndex = (status: ServiceRequestStatus): number => {
  switch (status) {
    case 'accepted':
      return 0;
    case 'on_the_way':
      return 1;
    case 'arrived':
      return 2;
    case 'in_service':
      return 3;
    case 'completed':
      return 4;
    default:
      return -1;
  }
};

export default function WorkerRequestDetailsScreen() {
  const router = useRouter();
  const { requestId } = useLocalSearchParams<{ requestId: string }>();

  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [workerLiveCoords, setWorkerLiveCoords] = useState<Coordinates | null>(null);
  const [isDiagnosticSheetVisible, setIsDiagnosticSheetVisible] = useState(false);
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    body: string;
    confirmLabel: string;
    variant: 'primary' | 'danger';
    nextStatus: ServiceRequestStatus;
  } | null>(null);

  const isMountedRef = useRef(true);

  const fetchDetails = useCallback(async () => {
    if (!requestId || typeof requestId !== 'string') {
      setError('Invalid or missing job order ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: reqError } = await getServiceRequestById(requestId);
      if (!isMountedRef.current) return;

      if (reqError) {
        setError(reqError.message);
        return;
      }

      if (!data) {
        setError('Job order not found or you do not have permission to view it.');
        return;
      }

      setRequest(data);
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load job order details.');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [requestId]);

  useFocusEffect(
    useCallback(() => {
      isMountedRef.current = true;
      void fetchDetails();
      return () => {
        isMountedRef.current = false;
      };
    }, [fetchDetails])
  );

  // Share live GPS pin automatically every 6 seconds while worker is 'on_the_way'
  useEffect(() => {
    if (!request || request.status !== 'on_the_way') return;

    const pushLocation = async () => {
      const { coords } = await requestCurrentCoordinates();
      if (coords) {
        setWorkerLiveCoords(coords);
        void updateWorkerLiveLocation(request.id, coords);
      }
    };

    void pushLocation();
    const interval = setInterval(() => {
      void pushLocation();
    }, 6000);

    return () => clearInterval(interval);
  }, [request]);

  const applyTransition = async (nextStatus: ServiceRequestStatus) => {
    if (!request || updating) return;
    setUpdating(true);
    setActionError(null);

    try {
      const { data: updated, error: updateErr } = await updateWorkerServiceRequestStatus(
        request.id,
        nextStatus,
        request.status
      );

      if (!isMountedRef.current) return;

      if (updateErr || !updated) {
        setActionError(updateErr?.message || 'Unable to update job status. Please try again.');
        return;
      }

      setRequest(updated);
      setToastMessage(
        `Status updated to ${SERVICE_REQUEST_STATUS_LABELS[nextStatus] || nextStatus}`
      );
    } finally {
      if (isMountedRef.current) {
        setUpdating(false);
      }
    }
  };

  const handleCallClient = () => {
    const phone = request?.seeker?.phone;
    if (!phone) {
      setActionError('Phone number is not available for this resident.');
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      setActionError(`Unable to initiate call to ${phone}.`);
    });
  };

  const clientName =
    request?.seeker?.full_name || request?.seeker?.username || 'Barangay Resident';
  const clientUsername = request?.seeker?.username ? `@${request.seeker.username}` : null;
  const clientPhone = request?.seeker?.phone || null;
  const diagnosticImageUri = resolveDiagnosticImageUri(request?.image_path);
  const nextTransition = request ? getPrimaryNextWorkerTransition(request.status) : null;
  const activeStepIdx = request ? getWorkerStepIndex(request.status) : -1;
  const isTerminated = request?.status === 'rejected' || request?.status === 'cancelled';

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      <Header
        title="Job Order Details"
        subtitle={requestId ? `#REQ-${requestId.slice(0, 8).toUpperCase()}` : undefined}
        onBack={() => router.back()}
        showBorder
      />

      {loading ? (
        <View style={styles.centerContainer}>
          <LoadingIndicator size="large" message="Loading job order details..." />
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <ErrorMessage
            title="Unable to Load Job Order"
            message={error}
            onRetry={fetchDetails}
            retryText="Retry"
          />
        </View>
      ) : !request ? (
        <View style={styles.errorContainer}>
          <ErrorMessage
            title="Job Order Not Found"
            message="This job order does not exist or is no longer assigned to you."
            onRetry={() => router.back()}
            retryText="Go Back"
          />
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {actionError ? (
              <View style={styles.actionErrorBanner}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.actionErrorText}>{actionError}</Text>
                <Pressable onPress={() => setActionError(null)} hitSlop={8}>
                  <Ionicons name="close" size={16} color={Colors.error} />
                </Pressable>
              </View>
            ) : null}

            {/* Job Progress Stepper */}
            <Card style={styles.sectionCard}>
              <View style={styles.statusHeaderRow}>
                <View style={styles.categoryBadge}>
                  <Ionicons name="pricetag-outline" size={11} color={Colors.accent} />
                  <Text style={styles.categoryBadgeText}>
                    {request.category?.name || 'General Service'}
                  </Text>
                </View>
                <StatusBadge
                  label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
                  status={getBadgeVariant(request.status)}
                  size="md"
                  showDot
                />
              </View>

              <Text style={styles.statusDescription}>
                {getWorkerStatusHint(request.status)}
              </Text>

              {isTerminated ? (
                <View style={styles.terminatedBanner}>
                  <Ionicons
                    name={request.status === 'rejected' ? 'close-circle' : 'ban-outline'}
                    size={18}
                    color={request.status === 'rejected' ? Colors.error : Colors.textSecondary}
                  />
                  <Text style={styles.terminatedText}>
                    {request.status === 'rejected'
                      ? 'This request was declined.'
                      : 'This request was cancelled by the resident.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.progressBarGrid}>
                  {WORKER_STEPS.map((step, index) => {
                    const isCompleted = index <= activeStepIdx;
                    return (
                      <View key={step.id} style={styles.progressBarCol}>
                        <View
                          style={[
                            styles.progressSegment,
                            isCompleted && styles.progressSegmentActive,
                          ]}
                        />
                        <Text
                          style={[
                            styles.progressBarLabel,
                            isCompleted && styles.progressBarLabelActive,
                          ]}
                          numberOfLines={1}
                        >
                          {step.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>

            {/* Seeker Pinned Location Map (Always visible on Pending -> In Service; live OSRM route while On the Way) */}
            {!isTerminated && request.status !== 'completed' ? (() => {
              const clientPin =
                request.service_latitude && request.service_longitude
                  ? {
                      latitude: request.service_latitude,
                      longitude: request.service_longitude,
                    }
                  : resolveFallbackTinagoCoords(request.service_address);
              const isEnRoute = request.status === 'on_the_way';

              return (
                <Card style={styles.sectionCard}>
                  <View style={styles.mapHeaderRow}>
                    <View style={styles.sectionHeader}>
                      <Ionicons
                        name={isEnRoute ? 'navigate' : 'location'}
                        size={18}
                        color={Colors.accent}
                      />
                      <Text style={styles.sectionTitle}>
                        {isEnRoute ? 'Live Route to Client' : 'Client Pinned Location'}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const url = `https://www.google.com/maps/dir/?api=1&destination=${clientPin.latitude},${clientPin.longitude}`;
                        void Linking.openURL(url).catch(() => {});
                      }}
                      style={styles.directionsPill}
                    >
                      <Ionicons name="navigate-outline" size={13} color={Colors.accent} />
                      <Text style={styles.directionsPillText}>Directions</Text>
                    </Pressable>
                  </View>

                  {isEnRoute ? (
                    <TinagoMapView
                      mode="tracking"
                      height={210}
                      selectedCoords={clientPin}
                      workerCoords={
                        workerLiveCoords ||
                        (request.worker_latitude && request.worker_longitude
                          ? {
                              latitude: request.worker_latitude,
                              longitude: request.worker_longitude,
                            }
                          : null)
                      }
                      workerLabel="You"
                      destinationLabel={clientName}
                    />
                  ) : (
                    <TinagoMapView
                      mode="directory"
                      height={190}
                      selectedCoords={clientPin}
                      directoryPins={[
                        {
                          id: request.id,
                          label: clientName,
                          available: true,
                          latitude: clientPin.latitude,
                          longitude: clientPin.longitude,
                        },
                      ]}
                    />
                  )}
                </Card>
              );
            })() : null}

            {/* Unified Client, Issue & Schedule Card (Draft v4) */}
            <View style={styles.unifiedCard}>
              <View style={styles.unifiedSection}>
                <View style={styles.clientRow}>
                  <Avatar name={clientName} size="md" />
                  <View style={styles.clientInfo}>
                    <Text style={styles.clientName}>{clientName}</Text>
                    {clientUsername ? (
                      <Text style={styles.clientHandle}>{clientUsername}</Text>
                    ) : null}
                    <Text style={styles.clientMeta}>
                      {request.service_address}, Barangay Tinago
                    </Text>
                  </View>
                  <View style={styles.clientActionsRow}>
                    {isRequestChatVisible(request.status) ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Message ${clientName}`}
                        onPress={() =>
                          router.push({
                            pathname: '/(worker)/chat',
                            params: { requestId: request.id },
                          })
                        }
                        style={styles.messageCircleBtn}
                      >
                        <Ionicons name="chatbubble-ellipses-outline" size={18} color={Colors.accent} />
                      </Pressable>
                    ) : null}
                    {clientPhone ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Call ${clientName}`}
                        onPress={handleCallClient}
                        style={styles.callCircleBtn}
                      >
                        <Ionicons name="call-outline" size={18} color={Colors.accent} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
                {clientPhone ? (
                  <Text style={styles.phoneInlineText}>Phone: {clientPhone}</Text>
                ) : null}
              </View>

              <View style={styles.unifiedDivider} />

              <View style={styles.unifiedSection}>
                <Text style={styles.unifiedEyebrow}>ISSUE DESCRIPTION</Text>
                <Text style={styles.bodyText}>{request.description}</Text>
              </View>

              <View style={styles.unifiedDivider} />

              <View style={styles.unifiedRow}>
                <Text style={styles.unifiedRowLabel}>Preferred Schedule</Text>
                <Text style={styles.unifiedRowValue}>
                  {formatDateTime(request.preferred_schedule)}
                </Text>
              </View>

              <View style={styles.unifiedDivider} />

              <View style={styles.unifiedRow}>
                <Text style={styles.unifiedRowLabel}>Submitted</Text>
                <Text style={styles.unifiedRowValue}>
                  {formatDateTime(request.created_at)}
                </Text>
              </View>
            </View>

            {/* Diagnostic Photo (only render <Image> for valid URIs) */}
            {diagnosticImageUri ? (
              <Card style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="image-outline" size={18} color={Colors.accent} />
                  <Text style={styles.sectionTitle}>Diagnostic Photo</Text>
                </View>
                <Pressable
                  onPress={() => setIsPhotoModalVisible(true)}
                  style={({ pressed }) => [
                    styles.photoPreviewWrapper,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <Image
                    source={{ uri: diagnosticImageUri }}
                    style={styles.attachedImage}
                    resizeMode="cover"
                  />
                  <View style={styles.photoOverlayBadge}>
                    <Ionicons name="expand-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.photoOverlayText}>Tap to Enlarge</Text>
                  </View>
                </Pressable>
              </Card>
            ) : request.image_path ? (
              <Pressable onPress={() => setIsDiagnosticSheetVisible(true)}>
                <Card style={styles.sectionCard}>
                  <View style={styles.sectionHeader}>
                    <Ionicons name="scan-outline" size={18} color={Colors.accent} />
                    <Text style={styles.sectionTitle}>Diagnostic / AI Scan Attached</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={Colors.textTertiary}
                      style={{ marginLeft: 'auto' }}
                    />
                  </View>
                  <Text style={styles.subText}>
                    Tap to inspect attached repair diagnosis & resident notes.
                  </Text>
                </Card>
              </Pressable>
            ) : null}

            {/* Compact Reference Footer */}
            <View style={styles.metaList}>
              <Text style={styles.metaLine}>
                Last Updated: {formatDateTime(request.updated_at)}
              </Text>
              <Text style={styles.metaLine}>Request ID: {request.id}</Text>
            </View>
          </ScrollView>

          {/* Sticky Primary Action Footer */}
          {request.status === 'pending' ? (
            <View style={styles.stickyFooter}>
              <Button
                title="Decline"
                variant="outline"
                size="md"
                disabled={updating}
                onPress={() =>
                  setConfirmModal({
                    title: 'Decline Job Request?',
                    body: 'Are you sure you want to decline this service request? This cannot be undone.',
                    confirmLabel: 'Decline',
                    variant: 'danger',
                    nextStatus: 'rejected',
                  })
                }
                style={styles.footerBtn}
              />
              <Button
                title="Accept Job"
                variant="primary"
                size="md"
                loading={updating}
                disabled={updating}
                onPress={() => void applyTransition('accepted')}
                style={styles.footerBtn}
              />
            </View>
          ) : nextTransition ? (
            <View style={styles.stickyFooter}>
              <Button
                title={nextTransition.buttonLabel}
                variant="primary"
                size="md"
                loading={updating}
                disabled={updating}
                fullWidth
                onPress={() => {
                  if (nextTransition.confirmRequired) {
                    setConfirmModal({
                      title: 'Complete This Job?',
                      body: 'Confirm that the repair service has been finished for this resident.',
                      confirmLabel: 'Complete Job',
                      variant: 'primary',
                      nextStatus: nextTransition.nextStatus,
                    });
                  } else {
                    void applyTransition(nextTransition.nextStatus);
                  }
                }}
              />
            </View>
          ) : null}
        </>
      )}

      {/* Confirmation Spring Bottom Sheet */}
      <ConfirmBottomSheet
        visible={confirmModal !== null}
        onClose={() => {
          if (!updating) setConfirmModal(null);
        }}
        title={confirmModal?.title || 'Confirm Action'}
        subtitle={confirmModal?.body}
        iconName={confirmModal?.variant === 'danger' ? 'alert-circle' : 'checkmark-circle'}
        iconTone={confirmModal?.variant === 'danger' ? 'error' : 'accent'}
        confirmLabel={confirmModal?.confirmLabel || 'Confirm'}
        confirmVariant={confirmModal?.variant || 'primary'}
        confirmLoading={updating}
        onConfirm={() => {
          if (!confirmModal) return;
          const target = confirmModal.nextStatus;
          setConfirmModal(null);
          void applyTransition(target);
        }}
        cancelLabel="Cancel"
      />

      {/* Diagnostic / AI Scan Inspection Bottom Sheet */}
      <ConfirmBottomSheet
        visible={isDiagnosticSheetVisible}
        onClose={() => setIsDiagnosticSheetVisible(false)}
        title="Diagnostic Attachment Details"
        subtitle={request?.category?.name || 'Service Request'}
        iconName="scan-outline"
        iconTone="accent"
        cancelLabel="Close"
      >
        {request ? (
          <View style={styles.diagSheetBody}>
            <Text style={styles.diagSheetLabel}>RESIDENT ISSUE DESCRIPTION</Text>
            <Text style={styles.diagSheetValue}>{request.description}</Text>
            <Text style={styles.diagSheetLabel}>ATTACHMENT REFERENCE</Text>
            <Text style={styles.diagSheetMeta}>{request.image_path}</Text>
            <Text style={styles.diagSheetLabel}>SERVICE LOCATION</Text>
            <Text style={styles.diagSheetValue}>
              {request.service_address}, Barangay Tinago
            </Text>
          </View>
        ) : null}
      </ConfirmBottomSheet>

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />

      {/* Fullscreen Photo Preview Modal */}
      {diagnosticImageUri ? (
        <Modal
          visible={isPhotoModalVisible}
          transparent
          statusBarTranslucent
          animationType="fade"
          onRequestClose={() => setIsPhotoModalVisible(false)}
        >
          <View style={styles.photoModalBackdrop}>
            <View style={styles.photoModalContainer}>
              <View style={styles.photoModalHeader}>
                <Text style={styles.photoModalTitle}>Diagnostic Photo</Text>
                <Pressable
                  onPress={() => setIsPhotoModalVisible(false)}
                  style={styles.photoModalCloseBtn}
                >
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </Pressable>
              </View>
              <Image
                source={{ uri: diagnosticImageUri }}
                style={styles.fullPreviewImage}
                resizeMode="contain"
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  errorContainer: {
    flex: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  actionErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  actionErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
    lineHeight: Typography.lineHeights.xs,
  },
  sectionCard: {
    padding: Spacing.lg,
  },
  statusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  categoryBadgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    textTransform: 'uppercase',
  },
  statusDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.md,
  },
  terminatedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceSecondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  terminatedText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  progressBarGrid: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: Spacing.xs,
  },
  progressBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  progressSegment: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  progressSegmentActive: {
    backgroundColor: Colors.accent,
  },
  progressBarLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  progressBarLabelActive: {
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },
  unifiedCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    ...Shadows.subtle,
  },
  unifiedSection: {
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  unifiedDivider: {
    height: 1,
    backgroundColor: Colors.divider,
  },
  unifiedEyebrow: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    letterSpacing: 0.4,
  },
  unifiedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  unifiedRowLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  unifiedRowValue: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  callCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  messageCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneInlineText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  stepItem: {
    alignItems: 'center',
    width: 56,
  },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepCircleCompleted: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  stepCircleCurrent: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accentBorder,
    borderWidth: 2,
  },
  stepLabel: {
    fontSize: 10,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  stepLabelCompleted: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.border,
    marginBottom: 16,
  },
  stepConnectorCompleted: {
    backgroundColor: Colors.accent,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  clientInfo: {
    flex: 1,
  },
  clientName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  clientHandle: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    marginTop: 1,
  },
  clientMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceSecondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  addressTextWrap: {
    flex: 1,
  },
  addressPrimary: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  addressSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  bodyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.md,
  },
  subText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
  },
  photoPreviewWrapper: {
    position: 'relative',
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceSecondary,
  },
  attachedImage: {
    width: '100%',
    height: 200,
  },
  photoOverlayBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 24, 40, 0.72)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  photoOverlayText: {
    fontSize: Typography.sizes.xxs,
    color: '#FFFFFF',
    fontWeight: Typography.weights.semibold,
  },
  metaList: {
    gap: 4,
  },
  metaLine: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
  },
  stickyFooter: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerBtn: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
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
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  photoModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  photoModalContainer: {
    width: '100%',
    height: '80%',
  },
  photoModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  photoModalTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: '#FFFFFF',
  },
  photoModalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullPreviewImage: {
    flex: 1,
    width: '100%',
  },
  diagSheetBody: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: 6,
  },
  diagSheetLabel: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.textTertiary,
    letterSpacing: 0.5,
    marginTop: 4,
  },
  diagSheetValue: {
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  diagSheetMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
  },
  mapHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  directionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  directionsPillText: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
});
