import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Image,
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
  AnimatedProgressBar,
  Avatar,
  BadgeStatus,
  Button,
  Card,
  ConfirmBottomSheet,
  Divider,
  ErrorMessage,
  Header,
  ImageLightboxModal,
  LoadingIndicator,
  PulseBeacon,
  RatingPromptCard,
  RouteMetrics,
  StatusBadge,
  TinagoMapView,
  ToastBanner,
} from '@/components';
import { useResponsiveMapHeight } from '@/hooks';
import { hapticSelection } from '@/utils/haptics';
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

const getStatusDescription = (status: ServiceRequestStatus): string => {
  switch (status) {
    case 'pending':
      return 'Your request has been sent and is waiting for the worker to confirm.';
    case 'accepted':
      return 'The worker accepted your request and is preparing for the appointment.';
    case 'on_the_way':
      return 'The technician is on the way to your address in Barangay Tinago.';
    case 'arrived':
      return 'The worker has arrived at your location.';
    case 'in_service':
      return 'Repair or installation work is currently underway.';
    case 'completed':
      return 'This service has been completed.';
    case 'rejected':
      return 'The worker was unable to take this request.';
    case 'cancelled':
      return 'This request was cancelled.';
    default:
      return 'Status update pending.';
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

const getStepProgress = (status: ServiceRequestStatus): number => {
  switch (status) {
    case 'pending':
      return 0.25;
    case 'accepted':
      return 0.5;
    case 'on_the_way':
    case 'arrived':
    case 'in_service':
      return 0.75;
    case 'completed':
      return 1;
    default:
      return 0;
  }
};

export default function SeekerRequestDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const trackingMapHeight = useResponsiveMapHeight('tracking');
  const { requestId } = useLocalSearchParams<{ requestId: string }>();

  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [workerInfo, setWorkerInfo] = useState<WorkerDiscoveryProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPreviewImageVisible, setIsPreviewImageVisible] = useState(false);
  const [isCancelSheetVisible, setIsCancelSheetVisible] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isMessageSheetVisible, setIsMessageSheetVisible] = useState(false);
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
        setIsCancelSheetVisible(false);
        return;
      }

      setRequest(updated);
      setIsCancelSheetVisible(false);
      setToastMessage('Service request cancelled');
    } finally {
      setCancelling(false);
    }
  };

  const handleMessagePress = () => {
    hapticSelection();
    if (request && isRequestChatVisible(request.status)) {
      router.push({
        pathname: '/(seeker)/chat',
        params: { requestId: request.id },
      });
      return;
    }
    setIsMessageSheetVisible(true);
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
      ? `${workerDisplayName} arrives in ~${etaMins} min`
      : request?.status === 'arrived'
      ? `${workerDisplayName} has arrived`
      : request?.status === 'in_service'
      ? 'Repair service in progress'
      : request?.status === 'accepted'
      ? `${workerDisplayName} accepted your request`
      : `Waiting for ${workerDisplayName}`;

  const renderStepper = () => (
    <View style={styles.stepperWrap}>
      {request ? (
        <AnimatedProgressBar
          progress={getStepProgress(request.status)}
          height={6}
          fillColor={request.status === 'completed' ? Colors.success : Colors.accent}
          accessibilityLabel="Service request stage progress"
          style={styles.stepperProgressBar}
        />
      ) : null}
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
              {idx < PROGRESS_STEPS.length - 1 ? (
                <View style={[styles.stepLine, idx < activeStepIdx && styles.stepLineDone]} />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );

  const sharedOverlays = (
    <>
      <ImageLightboxModal
        visible={isPreviewImageVisible}
        uri={diagnosticImageUri}
        title="Diagnostic Photo"
        onClose={() => setIsPreviewImageVisible(false)}
      />

      <ConfirmBottomSheet
        visible={isMessageSheetVisible}
        onClose={() => setIsMessageSheetVisible(false)}
        title="Chat Not Yet Active"
        subtitle={`Real-time messaging with ${workerDisplayName} unlocks automatically once they accept your service request.`}
        iconName="chatbubble-ellipses-outline"
        iconTone="accent"
        cancelLabel="Got It"
      />

      <ConfirmBottomSheet
        visible={isCancelSheetVisible}
        onClose={() => {
          if (!cancelling) setIsCancelSheetVisible(false);
        }}
        title="Cancel Service Request?"
        subtitle="Are you sure you want to cancel this pending request? This action cannot be undone."
        iconName="close-circle-outline"
        iconTone="error"
        cancelLabel="Keep Request"
        confirmLabel="Cancel Request"
        confirmVariant="danger"
        confirmLoading={cancelling}
        onConfirm={() => void handleConfirmCancel()}
      />

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />
    </>
  );

  // Active Live Map + Continuous-Curve Arrival Sheet
  if (!loading && !error && request && showLiveMapLayout && destCoords && workerCoords) {
    return (
      <View style={styles.liveScreenRoot}>
        <StatusBar style="dark" />

        <View style={[styles.liveMapHero, { height: trackingMapHeight }]}>
          {isEnRoute ? (
            <TinagoMapView
              mode="tracking"
              fullBleed
              height={trackingMapHeight}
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
              height={trackingMapHeight}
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

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={[styles.floatingBackBtn, { top: insets.top + 10, left: Spacing.lg }]}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
          </Pressable>

          <View style={[styles.floatingEtaPill, { top: insets.top + 12 }]}>
            <PulseBeacon tone={isEnRoute ? 'success' : 'accent'} size={8} />
            <Text style={styles.floatingEtaPillText} numberOfLines={1}>
              {isEnRoute
                ? `${hasLiveGps ? 'Live GPS' : 'En Route'} • ${formatDistanceLabel(distKm)}`
                : SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
            </Text>
          </View>
        </View>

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
            <View style={styles.arrivalHeaderRow}>
              <View style={styles.flexOne}>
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

            {/* Flat Inline Worker Row + 46x46 Circular Quick Actions */}
            <View style={styles.quickActionRow}>
              <View style={styles.quickWorkerLeft}>
                <Avatar
                  name={workerDisplayName}
                  source={workerInfo?.avatar_url ? { uri: workerInfo.avatar_url } : undefined}
                  size="lg"
                  isVerified={isVerifiedWorker}
                />
                <View style={styles.flexOne}>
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
                  style={({ pressed }) => [styles.circleActionItem, pressed && styles.pressedFade]}
                >
                  <View style={[styles.circleActionBtn, styles.circleActionBtnPrimary]}>
                    <Ionicons name="chatbubble-ellipses" size={20} color={Colors.textInverse} />
                  </View>
                  <Text style={styles.circleActionLabel}>Message</Text>
                </Pressable>

                {diagnosticImageUri ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="View attached photo"
                    onPress={() => {
                      hapticSelection();
                      setIsPreviewImageVisible(true);
                    }}
                    style={({ pressed }) => [styles.circleActionItem, pressed && styles.pressedFade]}
                  >
                    <View style={styles.circleActionBtn}>
                      <Ionicons name="image-outline" size={20} color={Colors.textPrimary} />
                    </View>
                    <Text style={styles.circleActionLabel}>Photo</Text>
                  </Pressable>
                ) : null}

                {request.status === 'pending' ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cancel request"
                    onPress={() => {
                      hapticSelection();
                      setCancelError(null);
                      setIsCancelSheetVisible(true);
                    }}
                    style={({ pressed }) => [styles.circleActionItem, pressed && styles.pressedFade]}
                  >
                    <View style={[styles.circleActionBtn, styles.circleActionBtnDanger]}>
                      <Ionicons name="close" size={20} color={Colors.error} />
                    </View>
                    <Text style={styles.circleActionLabel}>Cancel</Text>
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

            <Divider spacing={Spacing.md} />

            <Text style={styles.stepperSectionTitle}>Service Progress</Text>
            {renderStepper()}

            <Divider spacing={Spacing.md} />

            {/* Flat Summary Rows */}
            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="document-text-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Problem Description</Text>
              </View>
              <Text style={styles.bodyText}>{request.description}</Text>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="location-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Service Address</Text>
              </View>
              <Text style={styles.bodyText}>{request.service_address}</Text>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Preferred Schedule</Text>
              </View>
              <Text style={styles.bodyText}>{formatDateTime(request.preferred_schedule)}</Text>
            </View>

            {diagnosticImageUri ? (
              <>
                <Divider spacing={Spacing.md} />
                <View style={styles.sectionHeader}>
                  <Ionicons name="image-outline" size={16} color={Colors.accent} />
                  <Text style={styles.sectionTitle}>Attached Diagnostic Photo</Text>
                </View>
                <Pressable
                  onPress={() => setIsPreviewImageVisible(true)}
                  style={({ pressed }) => [styles.photoPreviewWrapper, pressed && styles.pressedFade]}
                >
                  <Image
                    source={{ uri: diagnosticImageUri }}
                    style={styles.attachedImage}
                    resizeMode="cover"
                  />
                  <View style={styles.photoOverlayBadge}>
                    <Ionicons name="expand-outline" size={14} color={Colors.textInverse} />
                    <Text style={styles.photoOverlayText}>Tap to Enlarge</Text>
                  </View>
                </Pressable>
              </>
            ) : null}

            <View style={styles.metaSection}>
              <Text style={styles.metaLine}>
                Request ID: #REQ-{request.id.slice(0, 8).toUpperCase()}
              </Text>
              <Text style={styles.metaLine}>Submitted: {formatDateTime(request.created_at)}</Text>
            </View>
          </ScrollView>
        </View>

        {sharedOverlays}
      </View>
    );
  }

  // Completed / Terminated / Loading / Error View
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <StatusBar style="dark" />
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
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + Spacing.xxl, Spacing.huge) },
          ]}
        >
          {request.status === 'completed' ? (
            <RatingPromptCard
              requestId={request.id}
              workerId={request.worker_id}
              workerName={workerDisplayName}
              existingReview={existingReview}
              onSubmitted={(rev) => {
                setExistingReview(rev);
                setToastMessage(`Submitted ${rev.rating}-star review for ${workerDisplayName}`);
              }}
            />
          ) : null}

          <Card variant="grouped" padding="lg">
            <View style={styles.statusHeaderRow}>
              <StatusBadge
                label={request.category?.name || 'Service Request'}
                status="accent"
                size="sm"
              />
              <StatusBadge
                label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
                status={getBadgeVariant(request.status)}
                size="sm"
                showDot
              />
            </View>

            <Text style={styles.statusDescription}>{getStatusDescription(request.status)}</Text>

            <Divider spacing={Spacing.md} />

            {isTerminated ? (
              <View style={styles.terminatedBanner}>
                <Ionicons
                  name={request.status === 'rejected' ? 'close-circle' : 'remove-circle'}
                  size={18}
                  color={Colors.error}
                />
                <Text style={styles.terminatedBannerText}>
                  Request {request.status === 'rejected' ? 'Declined by Worker' : 'Cancelled'}
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.stepperSectionTitle}>Service Progress</Text>
                {renderStepper()}
              </>
            )}

            <Divider spacing={Spacing.md} />

            <View style={styles.sectionHeader}>
              <Ionicons name="document-text-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Problem Description</Text>
            </View>
            <Text style={styles.bodyText}>{request.description}</Text>

            <Divider spacing={Spacing.md} />

            <View style={styles.sectionHeader}>
              <Ionicons name="location-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Service Address</Text>
            </View>
            <Text style={styles.bodyText}>{request.service_address}</Text>

            <Divider spacing={Spacing.md} />

            <View style={styles.sectionHeader}>
              <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
              <Text style={styles.sectionTitle}>Preferred Schedule</Text>
            </View>
            <Text style={styles.bodyText}>{formatDateTime(request.preferred_schedule)}</Text>

            {diagnosticImageUri ? (
              <>
                <Divider spacing={Spacing.md} />
                <View style={styles.sectionHeader}>
                  <Ionicons name="image-outline" size={16} color={Colors.accent} />
                  <Text style={styles.sectionTitle}>Attached Diagnostic Photo</Text>
                </View>
                <Pressable
                  onPress={() => setIsPreviewImageVisible(true)}
                  style={({ pressed }) => [styles.photoPreviewWrapper, pressed && styles.pressedFade]}
                >
                  <Image
                    source={{ uri: diagnosticImageUri }}
                    style={styles.attachedImage}
                    resizeMode="cover"
                  />
                  <View style={styles.photoOverlayBadge}>
                    <Ionicons name="expand-outline" size={14} color={Colors.textInverse} />
                    <Text style={styles.photoOverlayText}>Tap to Enlarge</Text>
                  </View>
                </Pressable>
              </>
            ) : null}

            <Divider spacing={Spacing.md} />

            {/* Flat Inline Assigned Worker Row */}
            <View style={styles.workerRow}>
              <Avatar
                name={workerDisplayName}
                source={workerInfo?.avatar_url ? { uri: workerInfo.avatar_url } : undefined}
                size="lg"
                isVerified={isVerifiedWorker}
              />
              <View style={styles.flexOne}>
                <Text style={styles.workerName}>{workerDisplayName}</Text>
                <Text style={styles.workerSub}>
                  {request.category?.name
                    ? `${request.category.name} Specialist`
                    : 'Skilled Technician'}
                </Text>
                {workerInfo?.service_area ? (
                  <Text style={styles.workerMeta}>{workerInfo.service_area}</Text>
                ) : null}
              </View>
              <Button
                title="Chat"
                variant="outline"
                size="sm"
                onPress={handleMessagePress}
              />
            </View>
          </Card>

          <View style={styles.metaSection}>
            <Text style={styles.metaLine}>
              Request ID: #REQ-{request.id.slice(0, 8).toUpperCase()}
            </Text>
            <Text style={styles.metaLine}>Submitted: {formatDateTime(request.created_at)}</Text>
            <Text style={styles.metaLine}>Last Updated: {formatDateTime(request.updated_at)}</Text>
          </View>
        </ScrollView>
      )}

      {sharedOverlays}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  stepperWrap: {
    gap: Spacing.sm,
  },
  stepperProgressBar: {
    marginBottom: 2,
  },
  pressedFade: {
    opacity: 0.85,
  },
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
    backgroundColor: Colors.surfaceMuted,
  },
  floatingBackBtn: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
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
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    ...Shadows.card,
  },
  liveTrackDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  floatingEtaPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  liveSheetOuter: {
    flex: 1,
    marginTop: -22,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderCurve: 'continuous',
    ...Shadows.sheet,
  },
  liveDragHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  liveDragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  liveSheetScroll: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xs,
  },
  arrivalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  arrivalTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.xl,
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
    paddingVertical: Spacing.xs,
  },
  quickWorkerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  circleActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  circleActionItem: {
    alignItems: 'center',
    gap: 4,
  },
  circleActionBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActionBtnPrimary: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  circleActionBtnDanger: {
    backgroundColor: Colors.errorLight,
    borderColor: Colors.errorBorder,
  },
  circleActionLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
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
  },
  statusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  statusDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginTop: Spacing.sm,
  },
  terminatedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  terminatedBannerText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.errorDark,
  },
  stepperSectionTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: Spacing.sm,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepNode: {
    alignItems: 'center',
    width: 64,
    gap: 5,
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
    fontSize: 10,
    fontWeight: Typography.weights.medium,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  stepLabelActive: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: Colors.border,
    marginBottom: 16,
  },
  stepLineDone: {
    backgroundColor: Colors.success,
  },
  summaryRow: {
    gap: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  bodyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.sm,
  },
  photoPreviewWrapper: {
    position: 'relative',
    marginTop: Spacing.xs,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
  },
  attachedImage: {
    width: '100%',
    height: 180,
  },
  photoOverlayBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.scrimHeavy,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
  },
  photoOverlayText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  workerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  workerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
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
  cancelErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
  },
  cancelErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
  metaSection: {
    marginTop: Spacing.lg,
    gap: 3,
    alignItems: 'center',
  },
  metaLine: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
});
