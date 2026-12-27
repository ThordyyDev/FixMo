import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Image,
  Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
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
  LoadingIndicator,
  ErrorMessage,
  RatingPromptCard,
  RouteMetrics,
  TinagoMapView,
  ToastBanner,
} from '@/components';
import {
  getServiceRequestById,
  cancelSeekerServiceRequest,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { getVerifiedWorkerById } from '@/services/workerDiscovery';
import { isRequestChatVisible } from '@/services/messages';
import { getReviewForRequest } from '@/services/reviews';
import {
  calculateDistanceKm,
  estimateArrivalMinutes,
  formatDistanceLabel,
  resolveFallbackTinagoCoords,
  subscribeToRequestUpdates,
} from '@/services/location';
import { resolveDiagnosticImageUri } from '@/utils';
import {
  ServiceRequest,
  ServiceRequestStatus,
  WorkerDiscoveryProfile,
  WorkerReview,
} from '@/types';

/**
 * Maps database service request status to StatusBadge variant.
 */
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

/**
 * Returns a human-friendly narrative for each status.
 */
const getStatusDescription = (status: ServiceRequestStatus): string => {
  switch (status) {
    case 'pending':
      return 'Your request has been submitted and is awaiting confirmation from the worker.';
    case 'accepted':
      return 'The worker has accepted your request and is preparing for the appointment.';
    case 'on_the_way':
      return 'The technician is traveling to your service address in Barangay Tinago.';
    case 'arrived':
      return 'The worker has arrived at your location.';
    case 'in_service':
      return 'Repair or installation work is currently in progress.';
    case 'completed':
      return 'The service has been completed and verified.';
    case 'rejected':
      return 'The worker was unable to accept this request at this time.';
    case 'cancelled':
      return 'This request was cancelled.';
    default:
      return 'Status update pending.';
  }
};

/**
 * Formats ISO timestamp strings into readable dates.
 */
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

interface StepItem {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const PROGRESS_STEPS: StepItem[] = [
  { id: 'submitted', label: 'Submitted', icon: 'document-text' },
  { id: 'accepted', label: 'Accepted', icon: 'checkmark-circle' },
  { id: 'in_service', label: 'In Service', icon: 'hammer' },
  { id: 'completed', label: 'Completed', icon: 'shield-checkmark' },
];

const getStepIndex = (status: ServiceRequestStatus): number => {
  switch (status) {
    case 'pending':
      return 0;
    case 'accepted':
      return 1;
    case 'on_the_way':
    case 'arrived':
    case 'in_service':
      return 2;
    case 'completed':
      return 3;
    case 'rejected':
    case 'cancelled':
      return -1;
    default:
      return 0;
  }
};

export default function SeekerRequestDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { requestId } = useLocalSearchParams<{ requestId: string }>();

  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [workerInfo, setWorkerInfo] = useState<WorkerDiscoveryProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPreviewImageVisible, setIsPreviewImageVisible] = useState(false);
  const [isCancelModalVisible, setIsCancelModalVisible] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isMessageModalVisible, setIsMessageModalVisible] = useState(false);
  const [existingReview, setExistingReview] = useState<WorkerReview | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchDetails = useCallback(async () => {
    if (!requestId || typeof requestId !== 'string') {
      setError('Invalid or missing service request ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: reqError } = await getServiceRequestById(requestId);

      if (reqError) {
        setError(reqError.message);
        setLoading(false);
        return;
      }

      if (!data) {
        setError('Service request not found or you do not have permission to view it.');
        setLoading(false);
        return;
      }

      setRequest(data);

      // Attempt to load rich worker discovery profile for name & avatar
      if (data.worker_id) {
        const { data: workerData } = await getVerifiedWorkerById(data.worker_id);
        if (workerData) {
          setWorkerInfo(workerData);
        }
      }

      if (data.status === 'completed') {
        const { data: rev } = await getReviewForRequest(data.id);
        setExistingReview(rev);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to load request details.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchDetails();
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [fetchDetails]);

  // Subscribe to live worker GPS & status updates for this request
  useEffect(() => {
    if (!requestId || typeof requestId !== 'string') return;
    return subscribeToRequestUpdates(requestId, (partial) => {
      setRequest((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: (partial.status as ServiceRequestStatus) || prev.status,
          worker_latitude:
            partial.worker_latitude !== undefined
              ? partial.worker_latitude
              : prev.worker_latitude,
          worker_longitude:
            partial.worker_longitude !== undefined
              ? partial.worker_longitude
              : prev.worker_longitude,
          worker_location_updated_at:
            partial.worker_location_updated_at !== undefined
              ? partial.worker_location_updated_at
              : prev.worker_location_updated_at,
        };
      });
    });
  }, [requestId]);

  const handleConfirmCancel = async () => {
    if (!request || cancelling) return;
    setCancelling(true);
    setCancelError(null);

    try {
      const { data: updated, error: cancelErr } = await cancelSeekerServiceRequest(request.id);
      if (cancelErr || !updated) {
        setCancelError(cancelErr?.message || 'Unable to cancel this request.');
        setIsCancelModalVisible(false);
        return;
      }

      setRequest(updated);
      setIsCancelModalVisible(false);
    } finally {
      setCancelling(false);
    }
  };

  const handleMessagePress = () => {
    if (request && isRequestChatVisible(request.status)) {
      router.push({
        pathname: '/(seeker)/chat',
        params: { requestId: request.id },
      });
      return;
    }
    setIsMessageModalVisible(true);
  };

  const diagnosticImageUri = resolveDiagnosticImageUri(request?.image_path);

  const workerDisplayName =
    workerInfo?.full_name ||
    workerInfo?.username ||
    (request?.worker ? 'Assigned Worker' : 'Technician');

  const isVerifiedWorker =
    workerInfo?.verification_status === 'verified' ||
    request?.worker?.verification_status === 'verified';

  const activeStepIdx = request ? getStepIndex(request.status) : 0;
  const isTerminated = request?.status === 'rejected' || request?.status === 'cancelled';
  const showLiveMapLayout = Boolean(request && !isTerminated && request.status !== 'completed');

  const destCoords = request
    ? request.service_latitude && request.service_longitude
      ? { latitude: request.service_latitude, longitude: request.service_longitude }
      : resolveFallbackTinagoCoords(request.service_address)
    : null;
  const workerCoords = request
    ? request.worker_latitude && request.worker_longitude
      ? { latitude: request.worker_latitude, longitude: request.worker_longitude }
      : resolveFallbackTinagoCoords(workerInfo?.service_area)
    : null;
  const isEnRoute = request?.status === 'on_the_way';
  const distKm =
    destCoords && workerCoords
      ? routeMetrics
        ? routeMetrics.distanceMeters / 1000
        : calculateDistanceKm(workerCoords, destCoords)
      : 0;
  const etaMins = routeMetrics
    ? Math.max(1, Math.round(routeMetrics.durationSeconds / 60))
    : estimateArrivalMinutes(distKm);
  const hasLiveGps = Boolean(request?.worker_latitude && request?.worker_longitude);

  const arrivalHeadline =
    request?.status === 'on_the_way'
      ? `${workerDisplayName} is arriving in ~${etaMins} min`
      : request?.status === 'arrived'
      ? `${workerDisplayName} has arrived`
      : request?.status === 'in_service'
      ? 'Repair service in progress'
      : request?.status === 'accepted'
      ? `${workerDisplayName} accepted your request`
      : `Waiting for ${workerDisplayName}`;

  if (!loading && !error && request && showLiveMapLayout && destCoords && workerCoords) {
    const mapHeroHeight = 290 + insets.top;

    return (
      <View style={styles.liveScreenRoot}>
        <StatusBar style="dark" />

        {/* Full-Bleed Live Route / Pin Map (inDrive Style) */}
        <View style={[styles.liveMapHero, { height: mapHeroHeight }]}>
          {isEnRoute ? (
            <TinagoMapView
              mode="tracking"
              fullBleed
              height={mapHeroHeight}
              selectedCoords={destCoords}
              workerCoords={workerCoords}
              workerLabel={workerDisplayName}
              destinationLabel={
                request.service_mode === 'visit_technician' ? 'Workshop' : 'Your Home'
              }
              onRouteCalculated={setRouteMetrics}
            />
          ) : (
            <TinagoMapView
              mode="directory"
              fullBleed
              height={mapHeroHeight}
              selectedCoords={destCoords}
              directoryPins={[
                {
                  id: request.id,
                  label: request.service_mode === 'visit_technician' ? 'Workshop' : 'Service Pin',
                  available: true,
                  latitude: destCoords.latitude,
                  longitude: destCoords.longitude,
                },
              ]}
            />
          )}

          {/* Floating Back Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={[styles.floatingBackBtn, { top: insets.top + 10, left: Spacing.lg }]}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
          </Pressable>

          {/* Floating Top Status / ETA Pill */}
          <View style={[styles.floatingEtaPill, { top: insets.top + 12 }]}>
            <View
              style={[
                styles.liveTrackGreenDot,
                { backgroundColor: isEnRoute ? Colors.success : Colors.accent },
              ]}
            />
            <Text style={styles.floatingEtaPillText} numberOfLines={1}>
              {isEnRoute
                ? `${hasLiveGps ? 'Live GPS' : 'En Route'} • ${formatDistanceLabel(distKm)}`
                : SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
            </Text>
          </View>
        </View>

        {/* Floating White Arrival & Details Sheet */}
        <View style={styles.liveSheetOuter}>
          <View style={styles.liveDragHandleWrap}>
            <View style={styles.liveDragHandle} />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.liveSheetScroll,
              { paddingBottom: Math.max(insets.bottom + Spacing.xl, Spacing.xxl) },
            ]}
          >
            {/* Bold Arrival Headline */}
            <View style={styles.arrivalHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.arrivalTitle}>{arrivalHeadline}</Text>
                <Text style={styles.arrivalSubtitle}>
                  {request.category?.name || 'Service'} •{' '}
                  {request.service_mode === 'visit_technician'
                    ? 'Visit Technician'
                    : 'Home Service'}
                </Text>
              </View>
              <StatusBadge
                label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
                status={getBadgeVariant(request.status)}
                size="sm"
                showDot
              />
            </View>

            {/* Worker & Circular Quick Actions Row (inDrive Style) */}
            <View style={styles.quickActionRow}>
              <View style={styles.quickWorkerLeft}>
                <Avatar name={workerDisplayName} size="lg" isVerified={isVerifiedWorker} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.workerName} numberOfLines={1}>
                    {workerDisplayName}
                  </Text>
                  <Text style={styles.workerSub} numberOfLines={1}>
                    {workerInfo?.experience_years
                      ? `${workerInfo.experience_years} yrs exp • Verified`
                      : 'Barangay Verified'}
                  </Text>
                </View>
              </View>

              <View style={styles.circleActionsGroup}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Message worker"
                  onPress={handleMessagePress}
                  style={styles.circleActionItem}
                >
                  <View style={[styles.circleActionBtn, styles.circleActionBtnPrimary]}>
                    <Ionicons name="chatbubble-ellipses" size={20} color={Colors.textInverse} />
                  </View>
                  <Text style={styles.circleActionLabel}>Message</Text>
                </Pressable>

                {request.status === 'pending' ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cancel request"
                    onPress={() => {
                      setCancelError(null);
                      setIsCancelModalVisible(true);
                    }}
                    style={styles.circleActionItem}
                  >
                    <View style={[styles.circleActionBtn, styles.circleActionBtnDanger]}>
                      <Ionicons name="close" size={20} color={Colors.error} />
                    </View>
                    <Text style={styles.circleActionLabel}>Cancel</Text>
                  </Pressable>
                ) : diagnosticImageUri ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="View attached photo"
                    onPress={() => setIsPreviewImageVisible(true)}
                    style={styles.circleActionItem}
                  >
                    <View style={styles.circleActionBtn}>
                      <Ionicons name="image-outline" size={20} color={Colors.textPrimary} />
                    </View>
                    <Text style={styles.circleActionLabel}>Photo</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {cancelError ? (
              <View style={styles.cancelErrorBanner}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.cancelErrorText}>{cancelError}</Text>
              </View>
            ) : null}

            <View style={styles.summaryDivider} />

            {/* 4-Step Progress Stepper */}
            <Text style={styles.stepperSectionTitle}>Service Progress</Text>
            <View style={styles.stepperRow}>
              {PROGRESS_STEPS.map((step, idx) => {
                const isDone = idx < activeStepIdx;
                const isCurrent = idx === activeStepIdx;
                return (
                  <React.Fragment key={step.id}>
                    <View style={styles.stepNode}>
                      <View
                        style={[
                          styles.stepCircle,
                          isDone && styles.stepCircleDone,
                          isCurrent && styles.stepCircleCurrent,
                        ]}
                      >
                        <Ionicons
                          name={isDone ? 'checkmark' : step.icon}
                          size={14}
                          color={isDone || isCurrent ? Colors.surface : Colors.textTertiary}
                        />
                      </View>
                      <Text
                        style={[
                          styles.stepLabel,
                          (isDone || isCurrent) && styles.stepLabelActive,
                        ]}
                        numberOfLines={1}
                      >
                        {step.label}
                      </Text>
                    </View>
                    {idx < PROGRESS_STEPS.length - 1 && (
                      <View
                        style={[styles.stepLine, idx < activeStepIdx && styles.stepLineDone]}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </View>

            <View style={styles.summaryDivider} />

            {/* Flat Details Rows (Zero Card Soup) */}
            <View style={styles.sectionHeader}>
              <Ionicons name="document-text-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Problem Description</Text>
            </View>
            <Text style={styles.bodyText}>{request.description}</Text>

            <View style={styles.summaryDivider} />

            <View style={styles.sectionHeader}>
              <Ionicons name="location-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Service Address</Text>
            </View>
            <Text style={styles.bodyText}>{request.service_address}</Text>

            <View style={styles.summaryDivider} />

            <View style={styles.sectionHeader}>
              <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Preferred Schedule</Text>
            </View>
            <Text style={styles.bodyText}>{formatDateTime(request.preferred_schedule)}</Text>

            {diagnosticImageUri ? (
              <>
                <View style={styles.summaryDivider} />
                <View style={styles.sectionHeader}>
                  <Ionicons name="image-outline" size={16} color={Colors.accent} />
                  <Text style={styles.sectionTitle}>Attached Diagnostic Photo</Text>
                </View>
                <Pressable
                  onPress={() => setIsPreviewImageVisible(true)}
                  style={styles.photoPreviewWrapper}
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
              </>
            ) : null}

            <View style={styles.metaSection}>
              <Text style={styles.metaLine}>Request ID: #REQ-{request.id.slice(0, 8).toUpperCase()}</Text>
              <Text style={styles.metaLine}>Submitted: {formatDateTime(request.created_at)}</Text>
            </View>
          </ScrollView>
        </View>

        {/* Modals & Toast */}
        {diagnosticImageUri && (
          <Modal
            visible={isPreviewImageVisible}
            transparent
            statusBarTranslucent
            animationType="fade"
            onRequestClose={() => setIsPreviewImageVisible(false)}
          >
            <View style={styles.imageModalBackdrop}>
              <View style={styles.imageModalContainer}>
                <View style={styles.imageModalHeader}>
                  <Text style={styles.imageModalTitle}>Diagnostic Photo</Text>
                  <Pressable
                    onPress={() => setIsPreviewImageVisible(false)}
                    style={styles.imageModalCloseBtn}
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
        )}

        <Modal
          visible={isMessageModalVisible}
          transparent
          statusBarTranslucent
          animationType="fade"
          onRequestClose={() => setIsMessageModalVisible(false)}
        >
          <View style={styles.cancelModalBackdrop}>
            <View style={styles.cancelModalCard}>
              <Text style={styles.cancelModalTitle}>Chat Not Yet Active</Text>
              <Text style={styles.cancelModalBody}>
                Real-time messaging with {workerDisplayName} unlocks automatically once they accept
                your service request.
              </Text>
              <Button
                title="Got It"
                variant="primary"
                size="sm"
                fullWidth
                onPress={() => setIsMessageModalVisible(false)}
              />
            </View>
          </View>
        </Modal>

        <Modal
          visible={isCancelModalVisible}
          transparent
          statusBarTranslucent
          animationType="fade"
          onRequestClose={() => {
            if (!cancelling) setIsCancelModalVisible(false);
          }}
        >
          <View style={styles.cancelModalBackdrop}>
            <View style={styles.cancelModalCard}>
              <Text style={styles.cancelModalTitle}>Cancel Service Request?</Text>
              <Text style={styles.cancelModalBody}>
                Are you sure you want to cancel this pending request? This action cannot be undone.
              </Text>
              <View style={styles.cancelModalActions}>
                <Button
                  title="Keep Request"
                  variant="outline"
                  size="sm"
                  disabled={cancelling}
                  onPress={() => setIsCancelModalVisible(false)}
                  style={styles.cancelModalBtn}
                />
                <Button
                  title="Confirm Cancel"
                  variant="danger"
                  size="sm"
                  loading={cancelling}
                  disabled={cancelling}
                  onPress={handleConfirmCancel}
                  style={styles.cancelModalBtn}
                />
              </View>
            </View>
          </View>
        </Modal>

        <ToastBanner
          message={toastMessage}
          tone="success"
          onHide={() => setToastMessage(null)}
        />
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <Header
        title="Request Details"
        subtitle={requestId ? `#REQ-${requestId.slice(0, 8).toUpperCase()}` : undefined}
        onBack={() => router.back()}
        showBorder
      />

      {loading ? (
        <View style={styles.centerContainer}>
          <LoadingIndicator size="large" message="Loading request details..." />
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <ErrorMessage
            title="Unable to Load Request"
            message={error}
            onRetry={fetchDetails}
            retryText="Retry"
          />
        </View>
      ) : !request ? (
        <View style={styles.errorContainer}>
          <ErrorMessage
            title="Request Not Found"
            message="This service request does not exist or may have been removed."
            onRetry={() => router.back()}
            retryText="Go Back"
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* Live GPS Tracking Map (On the Way) OR Pinned Service Location Map (Pending -> In Service) */}
          {!isTerminated && request.status !== 'completed' ? (() => {
            const destCoords =
              request.service_latitude && request.service_longitude
                ? { latitude: request.service_latitude, longitude: request.service_longitude }
                : resolveFallbackTinagoCoords(request.service_address);
            const isEnRoute = request.status === 'on_the_way';

            if (!isEnRoute) {
              return (
                <View style={styles.liveTrackCard}>
                  <View style={styles.liveTrackMapHeader}>
                    <View style={styles.liveTrackTopRow}>
                      <View style={styles.liveTrackBadge}>
                        <Ionicons name="location" size={12} color={Colors.accent} />
                        <Text style={styles.liveTrackBadgeText}>
                          {request.service_mode === 'visit_technician'
                            ? 'TECHNICIAN WORKSHOP LOCATION'
                            : 'PINNED SERVICE LOCATION'}
                        </Text>
                      </View>
                      <StatusBadge
                        label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
                        status={getBadgeVariant(request.status)}
                        size="sm"
                      />
                    </View>

                    <TinagoMapView
                      mode="directory"
                      height={190}
                      selectedCoords={destCoords}
                      directoryPins={[
                        {
                          id: request.id,
                          label:
                            request.service_mode === 'visit_technician' ? 'Workshop' : 'Your Pin',
                          available: true,
                          latitude: destCoords.latitude,
                          longitude: destCoords.longitude,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            }

            const workerCoords =
              request.worker_latitude && request.worker_longitude
                ? { latitude: request.worker_latitude, longitude: request.worker_longitude }
                : resolveFallbackTinagoCoords(workerInfo?.service_area);
            const distKm = routeMetrics
              ? routeMetrics.distanceMeters / 1000
              : calculateDistanceKm(workerCoords, destCoords);
            const etaMins = routeMetrics
              ? Math.max(1, Math.round(routeMetrics.durationSeconds / 60))
              : estimateArrivalMinutes(distKm);
            const hasLiveGps = Boolean(request.worker_latitude && request.worker_longitude);

            return (
              <View style={styles.liveTrackCard}>
                <View style={styles.liveTrackMapHeader}>
                  <View style={styles.liveTrackTopRow}>
                    <View style={styles.liveTrackBadge}>
                      <View style={styles.liveTrackGreenDot} />
                      <Text style={styles.liveTrackBadgeText}>
                        {hasLiveGps ? 'LIVE GPS TRACKING' : 'EN ROUTE IN TINAGO'}
                      </Text>
                    </View>
                    <View style={styles.liveTrackEtaPill}>
                      <Text style={styles.liveTrackEtaText}>
                        ~{etaMins} min{etaMins === 1 ? '' : 's'} • {formatDistanceLabel(distKm)}
                      </Text>
                    </View>
                  </View>

                  <TinagoMapView
                    mode="tracking"
                    height={210}
                    selectedCoords={destCoords}
                    workerCoords={workerCoords}
                    workerLabel={workerDisplayName}
                    destinationLabel={
                      request.service_mode === 'visit_technician' ? 'Workshop' : 'Your Home'
                    }
                    onRouteCalculated={setRouteMetrics}
                  />
                </View>

                <View style={styles.liveTrackFooter}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.liveTrackFooterTitle}>
                      {workerDisplayName} is on the way
                    </Text>
                    <Text style={styles.liveTrackFooterSub}>
                      {request.service_mode === 'visit_technician'
                        ? 'Visit Technician mode'
                        : 'Home Service • Live tracking stops on arrival'}
                    </Text>
                  </View>
                  <Button
                    title="Message"
                    variant="primary"
                    size="sm"
                    onPress={handleMessagePress}
                  />
                </View>
              </View>
            );
          })() : null}

          {/* Post-Job 1-5 Star Rating Prompt once Completed */}
          {request.status === 'completed' ? (
            <RatingPromptCard
              requestId={request.id}
              workerId={request.worker_id}
              workerName={workerDisplayName}
              existingReview={existingReview}
              onSubmitted={(rev) => {
                setExistingReview(rev);
                setToastMessage(`Submitted ${rev.rating}★ review for ${workerDisplayName}`);
              }}
            />
          ) : null}

          {/* Status Progression Stepper */}
          <Card style={styles.stepperCard}>
            <Text style={styles.stepperSectionTitle}>Service Progress</Text>
            {isTerminated ? (
              <View style={styles.terminatedBanner}>
                <Ionicons
                  name={request.status === 'rejected' ? 'close-circle' : 'remove-circle'}
                  size={20}
                  color={Colors.error}
                />
                <Text style={styles.terminatedBannerText}>
                  Request {request.status === 'rejected' ? 'Declined by Worker' : 'Cancelled'}
                </Text>
              </View>
            ) : (
              <View style={styles.stepperRow}>
                {PROGRESS_STEPS.map((step, idx) => {
                  const isDone = idx < activeStepIdx;
                  const isCurrent = idx === activeStepIdx;
                  return (
                    <React.Fragment key={step.id}>
                      <View style={styles.stepNode}>
                        <View
                          style={[
                            styles.stepCircle,
                            isDone && styles.stepCircleDone,
                            isCurrent && styles.stepCircleCurrent,
                          ]}
                        >
                          <Ionicons
                            name={isDone ? 'checkmark' : step.icon}
                            size={14}
                            color={
                              isDone || isCurrent ? Colors.surface : Colors.textTertiary
                            }
                          />
                        </View>
                        <Text
                          style={[
                            styles.stepLabel,
                            (isDone || isCurrent) && styles.stepLabelActive,
                          ]}
                          numberOfLines={1}
                        >
                          {step.label}
                        </Text>
                      </View>
                      {idx < PROGRESS_STEPS.length - 1 && (
                        <View
                          style={[
                            styles.stepLine,
                            idx < activeStepIdx && styles.stepLineDone,
                          ]}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </View>
            )}
          </Card>

          {/* Unified Request Summary Card (Status + Problem + Address + Schedule) */}
          <Card style={styles.sectionCard}>
            <View style={styles.statusHeaderRow}>
              <View style={styles.categoryBadge}>
                <Ionicons name="pricetag-outline" size={11} color={Colors.accent} />
                <Text style={styles.categoryBadgeText}>
                  {request.category?.name || 'Service Request'}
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
              {getStatusDescription(request.status)}
            </Text>

            <View style={styles.summaryDivider} />

            <View style={styles.sectionHeader}>
              <Ionicons name="document-text-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Problem Description</Text>
            </View>
            <Text style={styles.bodyText}>{request.description}</Text>

            <View style={styles.summaryDivider} />

            <View style={styles.sectionHeader}>
              <Ionicons name="location-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Service Address</Text>
            </View>
            <Text style={styles.bodyText}>{request.service_address}</Text>
            <View style={styles.locationFooterRow}>
              <Ionicons name="shield-checkmark-outline" size={13} color={Colors.textSecondary} />
              <Text style={styles.subText}>Barangay Tinago, Cebu City Coverage Area</Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.sectionHeader}>
              <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Preferred Schedule</Text>
            </View>
            <Text style={styles.bodyText}>
              {formatDateTime(request.preferred_schedule)}
            </Text>
          </Card>

          {/* Attached Damage / Repair Photo */}
          {diagnosticImageUri ? (
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Ionicons name="image-outline" size={18} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Attached Diagnostic Photo</Text>
              </View>
              <Pressable
                onPress={() => setIsPreviewImageVisible(true)}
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
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Ionicons name="image-outline" size={18} color={Colors.textSecondary} />
                <Text style={styles.sectionTitle}>Diagnostic Attachment</Text>
              </View>
              <Text style={styles.subText}>
                Photo reference attached ({request.image_path}), preview unavailable on this device.
              </Text>
            </Card>
          ) : null}

          {/* Assigned Worker Card */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="person-outline" size={18} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Assigned Worker</Text>
            </View>

            <View style={styles.workerRow}>
              <Avatar
                name={workerDisplayName}
                size="lg"
                isVerified={isVerifiedWorker}
              />
              <View style={styles.workerInfo}>
                <View style={styles.workerNameRow}>
                  <Text style={styles.workerName}>{workerDisplayName}</Text>
                  {isVerifiedWorker && (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={Colors.accent}
                      style={styles.verifiedIcon}
                    />
                  )}
                </View>
                <Text style={styles.workerSub}>
                  {request.category?.name
                    ? `${request.category.name} Specialist`
                    : 'Skilled Technician'}
                </Text>
                {workerInfo?.service_area && (
                  <Text style={styles.workerMeta}>
                    Area: {workerInfo.service_area}
                  </Text>
                )}
                {workerInfo?.experience_years !== null &&
                  workerInfo?.experience_years !== undefined && (
                    <Text style={styles.workerMeta}>
                      {workerInfo.experience_years} years experience
                    </Text>
                  )}
              </View>
            </View>

            <View style={styles.workerActions}>
              <Button
                title="Message Worker"
                variant="outline"
                size="sm"
                onPress={handleMessagePress}
                style={styles.fullWidth}
              />
              {request.status === 'pending' ? (
                <Button
                  title="Cancel Request"
                  variant="danger"
                  size="sm"
                  onPress={() => {
                    setCancelError(null);
                    setIsCancelModalVisible(true);
                  }}
                  style={styles.fullWidth}
                />
              ) : null}
            </View>

            {cancelError ? (
              <View style={styles.cancelErrorBanner}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.cancelErrorText}>{cancelError}</Text>
              </View>
            ) : null}
          </Card>

          {/* Timestamps & Technical Reference */}
          <View style={styles.metaSection}>
            <Text style={styles.metaLine}>
              Request ID: {request.id}
            </Text>
            <Text style={styles.metaLine}>
              Submitted: {formatDateTime(request.created_at)}
            </Text>
            <Text style={styles.metaLine}>
              Last Updated: {formatDateTime(request.updated_at)}
            </Text>
          </View>
        </ScrollView>
      )}

      {/* Modal for full photo preview */}
      {diagnosticImageUri && (
        <Modal
          visible={isPreviewImageVisible}
          transparent
          statusBarTranslucent
          animationType="fade"
          onRequestClose={() => setIsPreviewImageVisible(false)}
        >
          <View style={styles.imageModalBackdrop}>
            <View style={styles.imageModalContainer}>
              <View style={styles.imageModalHeader}>
                <Text style={styles.imageModalTitle}>Diagnostic Photo</Text>
                <Pressable
                  onPress={() => setIsPreviewImageVisible(false)}
                  style={styles.imageModalCloseBtn}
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
      )}

      {/* Modal for messaging info */}
      <Modal
        visible={isMessageModalVisible}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setIsMessageModalVisible(false)}
      >
        <View style={styles.cancelModalBackdrop}>
          <View style={styles.cancelModalCard}>
            <Text style={styles.cancelModalTitle}>Chat Not Yet Active</Text>
            <Text style={styles.cancelModalBody}>
              Real-time messaging with {workerDisplayName} unlocks automatically once they accept your service request.
            </Text>
            <Button
              title="Got It"
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => setIsMessageModalVisible(false)}
            />
          </View>
        </View>
      </Modal>
      {/* Modal for cancel request confirmation */}
      <Modal
        visible={isCancelModalVisible}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => {
          if (!cancelling) setIsCancelModalVisible(false);
        }}
      >
        <View style={styles.cancelModalBackdrop}>
          <View style={styles.cancelModalCard}>
            <Text style={styles.cancelModalTitle}>Cancel Service Request?</Text>
            <Text style={styles.cancelModalBody}>
              Are you sure you want to cancel this pending request? This action cannot be undone.
            </Text>
            <View style={styles.cancelModalActions}>
              <Button
                title="Keep Request"
                variant="outline"
                size="sm"
                disabled={cancelling}
                onPress={() => setIsCancelModalVisible(false)}
                style={styles.cancelModalBtn}
              />
              <Button
                title="Confirm Cancel"
                variant="danger"
                size="sm"
                loading={cancelling}
                disabled={cancelling}
                onPress={handleConfirmCancel}
                style={styles.cancelModalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
    backgroundColor: Colors.background,
  },
  liveScreenRoot: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  liveMapHero: {
    width: '100%',
    position: 'relative',
    backgroundColor: '#EEF2F6',
  },
  floatingBackBtn: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  floatingEtaPill: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    ...Shadows.card,
  },
  floatingEtaPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  liveSheetOuter: {
    flex: 1,
    marginTop: -22,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderCurve: 'continuous',
    ...Shadows.elevated,
  },
  liveDragHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  liveDragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  liveSheetScroll: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  arrivalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  arrivalTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: 26,
  },
  arrivalSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  quickWorkerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  circleActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  circleActionItem: {
    alignItems: 'center',
    gap: 4,
  },
  circleActionBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActionBtnPrimary: {
    backgroundColor: Colors.accent,
    ...Shadows.subtle,
  },
  circleActionBtnDanger: {
    backgroundColor: Colors.errorLight,
  },
  circleActionLabel: {
    fontSize: 11,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  cancelErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
  },
  cancelErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
  cancelModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  cancelModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.elevated,
  },
  cancelModalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  cancelModalBody: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.lg,
  },
  cancelModalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  cancelModalBtn: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  errorContainer: {
    padding: Spacing.lg,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxxl + Spacing.md,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.md,
  },
  statusCard: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  statusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  categoryBadge: {
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.xs,
  },
  categoryBadgeText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  statusDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginTop: Spacing.xs,
  },
  sectionCard: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  bodyText: {
    fontSize: Typography.sizes.md,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  subText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  workerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSecondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    gap: Spacing.md,
  },
  workerInfo: {
    flex: 1,
  },
  workerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  workerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  verifiedIcon: {
    marginLeft: 2,
  },
  workerSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  workerMeta: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  workerActions: {
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  fullWidth: {
    width: '100%',
  },
  metaSection: {
    paddingVertical: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  metaLine: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  stepperCard: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.subtle,
  },
  stepperSectionTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  stepNode: {
    alignItems: 'center',
    width: 68,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  stepCircleDone: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  stepCircleCurrent: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  stepLabel: {
    fontSize: 10.5,
    fontWeight: Typography.weights.medium,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  stepLabelActive: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.bold,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.divider,
    marginHorizontal: 2,
    marginBottom: 18,
  },
  stepLineDone: {
    backgroundColor: Colors.success,
  },
  terminatedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  terminatedBannerText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.errorDark,
  },
  locationFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  photoPreviewWrapper: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    position: 'relative',
    marginTop: Spacing.xs,
  },
  attachedImage: {
    width: '100%',
    height: 180,
    backgroundColor: Colors.surfaceSecondary,
  },
  photoOverlayBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  photoOverlayText: {
    fontSize: Typography.sizes.xxs,
    color: '#FFFFFF',
    fontWeight: Typography.weights.semibold,
  },
  imageModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  imageModalContainer: {
    width: '100%',
    maxHeight: '80%',
    backgroundColor: '#0F172A',
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  imageModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  imageModalTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: '#FFFFFF',
  },
  imageModalCloseBtn: {
    padding: 4,
  },
  fullPreviewImage: {
    width: '100%',
    height: 320,
    backgroundColor: '#000000',
  },
  liveTrackCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    ...Shadows.card,
  },
  liveTrackMapHeader: {
    backgroundColor: '#EBF2FE',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  liveTrackTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  liveTrackBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  liveTrackGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.success,
  },
  liveTrackBadgeText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    letterSpacing: 0.3,
  },
  liveTrackEtaPill: {
    backgroundColor: Colors.heroDark,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  liveTrackEtaText: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  liveTrackRouteVisual: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  livePinGroup: {
    alignItems: 'center',
    gap: 4,
    maxWidth: 100,
  },
  liveWorkerPin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.surface,
    ...Shadows.subtle,
  },
  liveHomePin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.surface,
    ...Shadows.subtle,
  },
  livePinLabel: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  liveRouteDashedLine: {
    flex: 1,
    height: 2,
    borderStyle: 'dashed',
    borderWidth: 1.5,
    borderColor: Colors.accent,
    marginBottom: 18,
  },
  liveTrackFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
  },
  liveTrackFooterTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  liveTrackFooterSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
