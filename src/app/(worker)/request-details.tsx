import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Image,
  Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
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
import { MotionScalePress } from '@/constants/motion';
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
  RouteMetrics,
  ScalePressable,
  StatusBadge,
  TinagoMapView,
  ToastBanner,
} from '@/components';
import { useResponsiveMapHeight } from '@/hooks';
import { hapticSelection, hapticSuccess } from '@/utils/haptics';
import {
  getServiceRequestById,
  updateWorkerServiceRequestStatus,
  getPrimaryNextWorkerTransition,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { isRequestChatVisible } from '@/services/messages';
import {
  Coordinates,
  calculateDistanceKm,
  estimateArrivalMinutes,
  formatDistanceLabel,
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

const getWorkerStatusHeadline = (
  status: ServiceRequestStatus,
  clientName: string,
  etaMins?: number
): string => {
  switch (status) {
    case 'pending':
      return `New lead from ${clientName}`;
    case 'accepted':
      return `Accepted — ready to head out`;
    case 'on_the_way':
      return etaMins ? `En route • ~${etaMins} min away` : 'On the way to client';
    case 'arrived':
      return 'Arrived at service address';
    case 'in_service':
      return 'Repair service in progress';
    case 'completed':
      return 'Job order completed';
    case 'rejected':
      return 'Job request declined';
    case 'cancelled':
      return 'Cancelled by resident';
    default:
      return 'Job Order';
  }
};

const getWorkerStatusHint = (status: ServiceRequestStatus): string => {
  switch (status) {
    case 'pending':
      return 'Review the resident request details and accept or decline this lead.';
    case 'accepted':
      return 'You accepted this job. Mark On the Way when heading to Barangay Tinago.';
    case 'on_the_way':
      return 'Your live GPS is sharing with the resident. Mark Arrived once on site.';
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
  const insets = useSafeAreaInsets();
  const trackingMapHeight = useResponsiveMapHeight('tracking');
  const { requestId } = useLocalSearchParams<{ requestId: string }>();

  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [workerLiveCoords, setWorkerLiveCoords] = useState<Coordinates | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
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
      hapticSuccess();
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
    hapticSelection();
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

  const handleMessageClient = () => {
    if (!request) return;
    hapticSelection();
    router.push({
      pathname: '/(worker)/chat',
      params: { requestId: request.id },
    });
  };

  const clientName =
    request?.seeker?.full_name || request?.seeker?.username || 'Barangay Resident';
  const clientUsername = request?.seeker?.username ? `@${request.seeker.username}` : null;
  const clientPhone = request?.seeker?.phone || null;
  const clientAvatarSource = request?.seeker?.avatar_url
    ? { uri: request.seeker.avatar_url }
    : undefined;
  const diagnosticImageUri = resolveDiagnosticImageUri(request?.image_path);
  const nextTransition = request ? getPrimaryNextWorkerTransition(request.status) : null;
  const activeStepIdx = request ? getWorkerStepIndex(request.status) : -1;
  const isLiveProgress = Boolean(
    request &&
      ['accepted', 'on_the_way', 'arrived', 'in_service'].includes(request.status)
  );
  const isTerminated = request?.status === 'rejected' || request?.status === 'cancelled';
  const showActiveMapLayout = Boolean(request && !isTerminated && request.status !== 'completed');

  const clientPin: Coordinates | null = request
    ? request.service_latitude && request.service_longitude
      ? { latitude: request.service_latitude, longitude: request.service_longitude }
      : resolveFallbackTinagoCoords(request.service_address)
    : null;

  const activeWorkerCoords: Coordinates | null =
    workerLiveCoords ||
    (request?.worker_latitude && request?.worker_longitude
      ? { latitude: request.worker_latitude, longitude: request.worker_longitude }
      : null);

  const isEnRoute = request?.status === 'on_the_way';
  const distKm =
    clientPin && activeWorkerCoords
      ? routeMetrics
        ? routeMetrics.distanceMeters / 1000
        : calculateDistanceKm(activeWorkerCoords, clientPin)
      : null;
  const etaMins = routeMetrics
    ? Math.max(1, Math.round(routeMetrics.durationSeconds / 60))
    : distKm !== null
    ? estimateArrivalMinutes(distKm)
    : undefined;

  const handleOpenDirections = () => {
    if (!clientPin) return;
    hapticSelection();
    const url = `https://www.google.com/maps/dir/?api=1&destination=${clientPin.latitude},${clientPin.longitude}`;
    void Linking.openURL(url).catch(() => {});
  };

  const renderProgressBar = () => {
    const progressValue =
      activeStepIdx >= 0 ? (activeStepIdx + 1) / WORKER_STEPS.length : 0.12;
    const isCompletedJob = request?.status === 'completed';

    return (
      <View style={styles.progressBarWrap}>
        <AnimatedProgressBar
          progress={progressValue}
          height={8}
          fillColor={isCompletedJob ? Colors.success : Colors.accent}
          accessibilityLabel={`Job progress ${Math.round(progressValue * 100)}%`}
        />
        <View style={styles.progressBarGrid}>
          {WORKER_STEPS.map((step, index) => {
            const isCompleted = index <= activeStepIdx;
            return (
              <View key={step.id} style={styles.progressBarCol}>
                <Text
                  style={[
                    styles.progressBarLabel,
                    isCompleted && styles.progressBarLabelActive,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {step.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderDiagnosticSection = () => {
    if (diagnosticImageUri) {
      return (
        <>
          <Divider spacing={Spacing.md} />
          <View style={styles.sectionHeader}>
            <Ionicons name="image-outline" size={16} color={Colors.accent} />
            <Text style={styles.sectionTitle}>Diagnostic Photo</Text>
          </View>
          <ScalePressable
            pressedScale={MotionScalePress.cardPressedScale}
            haptic="selection"
            accessibilityRole="button"
            accessibilityLabel="Enlarge diagnostic photo"
            onPress={() => setIsPhotoModalVisible(true)}
            contentStyle={styles.photoPreviewWrapper}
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
          </ScalePressable>
        </>
      );
    }

    if (request?.image_path) {
      return (
        <>
          <Divider spacing={Spacing.md} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              hapticSelection();
              setIsDiagnosticSheetVisible(true);
            }}
            style={({ pressed }) => [styles.diagRowPressable, pressed && styles.pressedFade]}
          >
            <View style={styles.diagIconWell}>
              <Ionicons name="scan-outline" size={18} color={Colors.accent} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.sectionTitle}>Diagnostic / AI Scan Attached</Text>
              <Text style={styles.subText}>
                Tap to inspect attached repair diagnosis & resident notes.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
          </Pressable>
        </>
      );
    }

    return null;
  };

  const renderStickyCtaBar = () => {
    if (!request) return null;
    if (request.status !== 'pending' && !nextTransition) return null;

    return (
      <View
        style={[
          styles.stickyFooter,
          { paddingBottom: Math.max(insets.bottom + Spacing.sm, Spacing.md) },
        ]}
      >
        {request.status === 'pending' ? (
          <>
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
          </>
        ) : nextTransition ? (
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
        ) : null}
      </View>
    );
  };

  const sharedOverlays = (
    <>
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

      <ImageLightboxModal
        visible={isPhotoModalVisible}
        uri={diagnosticImageUri}
        title="Diagnostic Photo"
        onClose={() => setIsPhotoModalVisible(false)}
      />

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />
    </>
  );

  // Active Map-First View (pending -> in_service)
  if (!loading && !error && request && showActiveMapLayout && clientPin) {
    return (
      <View style={styles.liveScreenRoot}>
        <StatusBar style="dark" />

        <View style={[styles.liveMapHero, { height: trackingMapHeight }]}>
          {isEnRoute ? (
            <TinagoMapView
              mode="tracking"
              fullBleed
              height={trackingMapHeight}
              selectedCoords={clientPin}
              workerCoords={activeWorkerCoords}
              workerLabel="You"
              destinationLabel={clientName}
              onRouteCalculated={setRouteMetrics}
            />
          ) : (
            <TinagoMapView
              mode="directory"
              fullBleed
              height={trackingMapHeight}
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

          {/* Floating Back Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.floatingBackBtn,
              { top: insets.top + 10, left: Spacing.lg },
              pressed && styles.pressedFade,
            ]}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
          </Pressable>

          {/* Floating Directions Pill */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Google Maps directions"
            onPress={handleOpenDirections}
            style={({ pressed }) => [
              styles.floatingDirectionsPill,
              { top: insets.top + 12, right: Spacing.lg },
              pressed && styles.pressedFade,
            ]}
          >
            <Ionicons name="navigate" size={14} color={Colors.accent} />
            <Text style={styles.floatingDirectionsText}>
              {isEnRoute && distKm !== null
                ? `Directions • ${formatDistanceLabel(distKm)}`
                : 'Directions'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.liveSheetOuter}>
          <View style={styles.liveDragHandleWrap}>
            <View style={styles.liveDragHandle} />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.liveSheetScroll}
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

            {/* Bold Status Header */}
            <View style={styles.sheetHeaderRow}>
              <View style={styles.flexOne}>
                <Text style={styles.sheetTitle}>
                  {getWorkerStatusHeadline(request.status, clientName, etaMins)}
                </Text>
                <Text style={styles.sheetSubtitle}>
                  {request.category?.name || 'General Service'} • #REQ-
                  {request.id.slice(0, 8).toUpperCase()}
                </Text>
              </View>
              <View style={styles.liveStatusPillRow}>
                {isLiveProgress ? <PulseBeacon tone="accent" size={8} active /> : null}
                <StatusBadge
                  label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
                  status={getBadgeVariant(request.status)}
                  size="sm"
                  showDot={!isLiveProgress}
                />
              </View>
            </View>

            <Text style={styles.statusDescription}>
              {getWorkerStatusHint(request.status)}
            </Text>

            {/* Flat Inline Client Row + 46x46 Circular Message & Call Buttons */}
            <View style={styles.quickActionRow}>
              <View style={styles.quickClientLeft}>
                <Avatar name={clientName} source={clientAvatarSource} size="lg" />
                <View style={styles.flexOne}>
                  <Text style={styles.clientName} numberOfLines={1}>
                    {clientName}
                  </Text>
                  <Text style={styles.clientSub} numberOfLines={1}>
                    {clientPhone || clientUsername || 'Barangay Tinago Resident'}
                  </Text>
                </View>
              </View>

              <View style={styles.circleActionsGroup}>
                {isRequestChatVisible(request.status) ? (
                  <ScalePressable
                    pressedScale={MotionScalePress.fabPressedScale}
                    haptic="selection"
                    accessibilityRole="button"
                    accessibilityLabel={`Message ${clientName}`}
                    onPress={handleMessageClient}
                    contentStyle={styles.circleActionItem}
                  >
                    <View style={[styles.circleActionBtn, styles.circleActionBtnPrimary]}>
                      <Ionicons name="chatbubble-ellipses" size={20} color={Colors.textInverse} />
                    </View>
                    <Text style={styles.circleActionLabel}>Message</Text>
                  </ScalePressable>
                ) : null}

                {clientPhone ? (
                  <ScalePressable
                    pressedScale={MotionScalePress.fabPressedScale}
                    haptic="selection"
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${clientName}`}
                    onPress={handleCallClient}
                    contentStyle={styles.circleActionItem}
                  >
                    <View style={styles.circleActionBtn}>
                      <Ionicons name="call-outline" size={20} color={Colors.textPrimary} />
                    </View>
                    <Text style={styles.circleActionLabel}>Call</Text>
                  </ScalePressable>
                ) : null}
              </View>
            </View>

            <Divider spacing={Spacing.md} />

            {/* Clean Readable Step Progress */}
            <Text style={styles.stepperSectionTitle}>Job Progress</Text>
            {renderProgressBar()}

            <Divider spacing={Spacing.md} />

            {/* Flat Summary Rows */}
            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="document-text-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Issue Description</Text>
              </View>
              <Text style={styles.bodyText}>{request.description}</Text>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="location-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Service Address</Text>
              </View>
              <Text style={styles.bodyText}>
                {request.service_address}, Barangay Tinago
              </Text>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Preferred Schedule</Text>
              </View>
              <Text style={styles.bodyText}>{formatDateTime(request.preferred_schedule)}</Text>
            </View>

            {renderDiagnosticSection()}

            <View style={styles.metaList}>
              <Text style={styles.metaLine}>
                Submitted: {formatDateTime(request.created_at)}
              </Text>
              <Text style={styles.metaLine}>
                Last Updated: {formatDateTime(request.updated_at)}
              </Text>
            </View>
          </ScrollView>

          {renderStickyCtaBar()}
        </View>

        {sharedOverlays}
      </View>
    );
  }

  // Completed / Closed / Loading / Error View
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <StatusBar style="dark" />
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
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + Spacing.xxl, Spacing.huge) },
          ]}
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

          <Card variant="grouped" padding="lg">
            <View style={styles.statusHeaderRow}>
              <StatusBadge
                label={request.category?.name || 'General Service'}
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

            <Text style={styles.statusDescription}>
              {getWorkerStatusHint(request.status)}
            </Text>

            <Divider spacing={Spacing.md} />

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
              <>
                <Text style={styles.stepperSectionTitle}>Job Progress</Text>
                {renderProgressBar()}
              </>
            )}

            <Divider spacing={Spacing.md} />

            {/* Flat Inline Client Row */}
            <View style={styles.completedClientRow}>
              <Avatar name={clientName} source={clientAvatarSource} size="md" />
              <View style={styles.flexOne}>
                <Text style={styles.clientName} numberOfLines={1}>
                  {clientName}
                </Text>
                <Text style={styles.clientSub} numberOfLines={1}>
                  {clientPhone || clientUsername || 'Barangay Tinago Resident'}
                </Text>
              </View>
              {isRequestChatVisible(request.status) ? (
                <Button
                  title="Chat"
                  variant="outline"
                  size="sm"
                  onPress={handleMessageClient}
                />
              ) : null}
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="document-text-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Issue Description</Text>
              </View>
              <Text style={styles.bodyText}>{request.description}</Text>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="location-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Service Address</Text>
              </View>
              <Text style={styles.bodyText}>
                {request.service_address}, Barangay Tinago
              </Text>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
                <Text style={styles.sectionTitle}>Preferred Schedule</Text>
              </View>
              <Text style={styles.bodyText}>{formatDateTime(request.preferred_schedule)}</Text>
            </View>

            {renderDiagnosticSection()}
          </Card>

          <View style={styles.metaList}>
            <Text style={styles.metaLine}>
              Request ID: #REQ-{request.id.slice(0, 8).toUpperCase()}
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

      {sharedOverlays}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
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
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  floatingDirectionsPill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    ...Shadows.elevated,
  },
  floatingDirectionsText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    fontVariant: ['tabular-nums'],
  },
  liveSheetOuter: {
    flex: 1,
    marginTop: -24,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    borderCurve: 'continuous',
    ...Shadows.sheet,
  },
  liveDragHandleWrap: {
    alignItems: 'center',
    paddingTop: Spacing.sm + 2,
    paddingBottom: Spacing.xs,
  },
  liveDragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderStrong,
  },
  liveSheetScroll: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  sheetTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.xl,
    fontVariant: ['tabular-nums'],
  },
  sheetSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  liveStatusPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  progressBarWrap: {
    gap: Spacing.xs + 2,
  },
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  quickClientLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  clientName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  clientSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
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
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActionBtnPrimary: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  circleActionLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  completedClientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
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
    gap: Spacing.md,
  },
  actionErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  actionErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
    lineHeight: Typography.lineHeights.xs,
  },
  statusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  statusDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
  },
  terminatedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceSecondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
  },
  terminatedText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  stepperSectionTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: Spacing.sm,
  },
  progressBarGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  progressBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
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
  progressSegmentCurrent: {
    backgroundColor: Colors.accentPressed,
  },
  progressBarLabel: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
    textAlign: 'center',
  },
  progressBarLabelActive: {
    color: Colors.accent,
    fontWeight: Typography.weights.bold,
  },
  summaryRow: {
    gap: Spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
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
    marginTop: 2,
  },
  photoPreviewWrapper: {
    position: 'relative',
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: Colors.surfaceSecondary,
    marginTop: Spacing.xs,
  },
  attachedImage: {
    width: '100%',
    height: 190,
  },
  photoOverlayBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(11, 21, 40, 0.74)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  photoOverlayText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
  },
  diagRowPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  diagIconWell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaList: {
    marginTop: Spacing.lg,
    gap: 4,
  },
  metaLine: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    lineHeight: Typography.lineHeights.xs,
  },
  stickyFooter: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerBtn: {
    flex: 1,
  },
  diagSheetBody: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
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
});
