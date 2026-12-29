import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Image,
  Linking,
  Platform,
} from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '@/contexts/AuthContext';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
  WorkerTheme,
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
  DraggableMapSheet,
  ErrorMessage,
  Header,
  ImageLightboxModal,
  LoadingIndicator,
  PulseBeacon,
  QuickProfileData,
  QuickProfileSheet,
  RouteMetrics,
  ScalePressable,
  StatusBadge,
  TinagoMapView,
  ToastBanner,
} from '@/components';
import { hapticSelection, hapticSuccess } from '@/utils/haptics';
import {
  formatTinagoAddress,
  getServiceRequestById,
  getServiceRequestProgress,
  updateWorkerServiceRequestStatus,
  getPrimaryNextWorkerTransition,
  SERVICE_REQUEST_STATUS_LABELS,
} from '@/services/serviceRequests';
import { isRequestChatVisible } from '@/services/messages';
import { getReviewForRequest } from '@/services/reviews';
import {
  Coordinates,
  calculateDistanceKm,
  estimateArrivalMinutes,
  formatDistanceLabel,
  hasForegroundLocationPermission,
  requestCurrentCoordinates,
  resolveFallbackTinagoCoords,
  subscribeToRequestUpdates,
  updateWorkerLiveLocation,
} from '@/services/location';
import { copyToClipboard, resolveDiagnosticImageUri } from '@/utils';
import { ServiceMode, ServiceRequest, ServiceRequestStatus, WorkerReview } from '@/types';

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
  serviceMode?: ServiceMode | null,
  etaMins?: number
): string => {
  const isShopVisit = serviceMode === 'visit_technician';
  switch (status) {
    case 'pending':
      return isShopVisit
        ? `New shop visit lead from ${clientName}`
        : `New lead from ${clientName}`;
    case 'accepted':
      return isShopVisit
        ? 'Accepted — awaiting shop drop-off'
        : 'Accepted — ready to head out';
    case 'on_the_way':
      return etaMins ? `En route • ~${etaMins} min away` : 'On the way to client';
    case 'arrived':
      return 'Arrived at service address';
    case 'in_service':
      return isShopVisit ? 'Shop repair in progress' : 'Repair service in progress';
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

const getWorkerStatusHint = (
  status: ServiceRequestStatus,
  serviceMode?: ServiceMode | null
): string => {
  const isShopVisit = serviceMode === 'visit_technician';
  switch (status) {
    case 'pending':
      return isShopVisit
        ? 'The resident wants to bring the item to your shop. Review details and accept or decline.'
        : 'Review the resident request details and accept or decline this lead.';
    case 'accepted':
      return isShopVisit
        ? 'The resident will visit your workshop. Tap Start Shop Service once they arrive.'
        : 'You accepted this job. Mark On the Way when heading to Barangay Tinago.';
    case 'on_the_way':
      return 'Your live GPS is sharing with the resident. Mark Arrived once on site.';
    case 'arrived':
      return 'You have arrived on site. Tap Start Service when work begins.';
    case 'in_service':
      return isShopVisit
        ? 'Workshop repair is underway. Tap Complete Job once ready for pickup.'
        : 'Repair work is underway. Tap Complete Job once finished.';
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
  const { user } = useAuth();
  const { requestId } = useLocalSearchParams<{ requestId: string }>();

  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [review, setReview] = useState<WorkerReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [workerLiveCoords, setWorkerLiveCoords] = useState<Coordinates | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [isDiagnosticSheetVisible, setIsDiagnosticSheetVisible] = useState(false);
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [quickProfileVisible, setQuickProfileVisible] = useState(false);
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

  // Subscribe to live status updates (e.g., resident cancellation)
  useEffect(() => {
    const activeRequestId = request?.id;
    if (!activeRequestId) return;

    const unsubscribe = subscribeToRequestUpdates(activeRequestId, (partial) => {
      if (!isMountedRef.current) return;
      setRequest((prev) => {
        if (!prev) return prev;
        const nextStatus = (partial.status as ServiceRequestStatus | undefined) ?? prev.status;
        return {
          ...prev,
          status: nextStatus,
          worker_latitude:
            partial.worker_latitude !== undefined ? partial.worker_latitude : prev.worker_latitude,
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

    return () => {
      unsubscribe();
    };
  }, [request?.id]);

  // Load resident review when job is completed
  useEffect(() => {
    const completedId = request?.status === 'completed' ? request.id : null;
    if (!completedId) return;

    let isActive = true;
    void getReviewForRequest(completedId).then(({ data }) => {
      if (isActive) {
        setReview(data);
      }
    });

    return () => {
      isActive = false;
    };
  }, [request?.id, request?.status]);

  // Share live GPS while worker is 'on_the_way' on a home_service job (stops cleanly on blur/unmount/status change)
  useFocusEffect(
    useCallback(() => {
      const activeId = request?.id;
      const activeStatus = request?.status;
      const activeMode = request?.service_mode;
      const workerId = user?.id;

      if (!activeId || activeStatus !== 'on_the_way' || activeMode === 'visit_technician') {
        return undefined;
      }

      let isActive = true;
      let subscription: Location.LocationSubscription | null = null;
      let webTimer: ReturnType<typeof setTimeout> | null = null;

      const startTracking = async () => {
        const alreadyGranted = await hasForegroundLocationPermission();
        if (!isActive) return;

        if (!alreadyGranted) {
          if (Platform.OS === 'web') return;
          try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted' || !isActive) return;
          } catch {
            return;
          }
        }

        if (Platform.OS !== 'web') {
          try {
            const sub = await Location.watchPositionAsync(
              {
                accuracy: Location.Accuracy.Balanced,
                timeInterval: 6000,
                distanceInterval: 10,
              },
              (position) => {
                if (!isActive) return;
                const coords: Coordinates = {
                  latitude: position.coords.latitude,
                  longitude: position.coords.longitude,
                };
                setWorkerLiveCoords(coords);
                void updateWorkerLiveLocation(activeId, coords, workerId);
              }
            );
            if (!isActive) {
              sub.remove();
            } else {
              subscription = sub;
            }
          } catch {
            // non-fatal if GPS unavailable
          }
        } else {
          const pollWeb = async () => {
            if (!isActive) return;
            const { coords } = await requestCurrentCoordinates();
            if (!isActive) return;
            if (coords) {
              setWorkerLiveCoords(coords);
              void updateWorkerLiveLocation(activeId, coords, workerId);
            }
            if (isActive) {
              webTimer = setTimeout(() => {
                void pollWeb();
              }, 6000);
            }
          };
          void pollWeb();
        }
      };

      void startTracking();

      return () => {
        isActive = false;
        if (subscription) {
          subscription.remove();
          subscription = null;
        }
        if (webTimer) {
          clearTimeout(webTimer);
          webTimer = null;
        }
      };
    }, [request?.id, request?.status, request?.service_mode, user?.id])
  );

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
  const isShopVisit = request?.service_mode === 'visit_technician';
  const nextTransition = request
    ? getPrimaryNextWorkerTransition(request.status, request.service_mode)
    : null;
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

  const isEnRoute = request?.status === 'on_the_way' && !isShopVisit;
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

  const jobCode = request ? `#REQ-${request.id.slice(0, 8).toUpperCase()}` : '';

  const handleCopyJobCode = () => {
    if (!jobCode) return;
    void copyToClipboard(jobCode).then((ok) => {
      if (ok) {
        setToastMessage(`Copied ${jobCode}`);
      }
    });
  };

  const handlePressAddress = () => {
    if (!request) return;
    if (clientPin) {
      handleOpenDirections();
      return;
    }
    const formattedAddress = formatTinagoAddress(request.service_address);
    void copyToClipboard(formattedAddress).then((ok) => {
      if (ok) {
        setToastMessage('Address copied');
      }
    });
  };

  const clientQuickProfile: QuickProfileData | null = request
    ? {
        role: 'client',
        name: clientName,
        subtitle: clientUsername || 'Barangay Tinago Resident',
        avatarUrl: request.seeker?.avatar_url ?? null,
        phone: clientPhone,
        address: formatTinagoAddress(request.service_address),
      }
    : null;

  const renderProgressBar = () => {
    const progressValue = getServiceRequestProgress(request?.status);

    return (
      <View style={styles.progressBarWrap}>
        <AnimatedProgressBar
          progress={progressValue}
          height={8}
          fillColor={WorkerTheme.accent}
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
            <Ionicons name="image-outline" size={16} color={WorkerTheme.accent} />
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
              <Ionicons name="scan-outline" size={18} color={WorkerTheme.accent} />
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

  const renderDispatchFooter = () => {
    if (!request) return null;
    if (request.status !== 'pending' && !nextTransition) return null;

    if (request.status === 'pending') {
      return (
        <View style={styles.stickyFooterRow}>
          <ScalePressable
            pressedScale={MotionScalePress.pressedScale}
            haptic="selection"
            accessibilityRole="button"
            accessibilityLabel="Decline job request"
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
            contentStyle={[
              styles.dispatchBtnBase,
              styles.dispatchBtnOutline,
              updating && styles.dispatchBtnDisabled,
            ]}
          >
            <Text style={styles.dispatchBtnOutlineText}>Decline</Text>
          </ScalePressable>

          <ScalePressable
            pressedScale={MotionScalePress.pressedScale}
            haptic="light"
            accessibilityRole="button"
            accessibilityLabel="Accept job request"
            disabled={updating}
            onPress={() => void applyTransition('accepted')}
            style={styles.footerBtn}
            contentStyle={[
              styles.dispatchBtnBase,
              styles.dispatchBtnEmerald,
              updating && styles.dispatchBtnDisabled,
            ]}
          >
            <Ionicons name="checkmark-circle-outline" size={17} color={Colors.textInverse} />
            <Text style={styles.dispatchBtnPrimaryText}>
              {updating ? 'Accepting...' : 'Accept Job'}
            </Text>
          </ScalePressable>
        </View>
      );
    }

    if (!nextTransition) return null;
    const isFinalComplete = nextTransition.nextStatus === 'completed';

    return (
      <ScalePressable
        pressedScale={MotionScalePress.pressedScale}
        haptic="light"
        accessibilityRole="button"
        accessibilityLabel={nextTransition.buttonLabel}
        disabled={updating}
        onPress={() => {
          if (nextTransition.confirmRequired) {
            setConfirmModal({
              title: nextTransition.confirmTitle || 'Complete This Job?',
              body:
                nextTransition.confirmMessage ||
                'Confirm that the repair service has been finished for this resident.',
              confirmLabel: nextTransition.buttonLabel,
              variant: 'primary',
              nextStatus: nextTransition.nextStatus,
            });
          } else {
            void applyTransition(nextTransition.nextStatus);
          }
        }}
        style={styles.fullWidthBtn}
        contentStyle={[
          styles.dispatchBtnBase,
          isFinalComplete ? styles.dispatchBtnEmerald : styles.dispatchBtnCarbon,
          updating && styles.dispatchBtnDisabled,
        ]}
      >
        <Ionicons
          name={isFinalComplete ? 'checkmark-done-outline' : 'navigate-outline'}
          size={17}
          color={isFinalComplete ? Colors.textInverse : WorkerTheme.accentBright}
        />
        <Text style={styles.dispatchBtnPrimaryText}>
          {updating ? 'Updating...' : nextTransition.buttonLabel}
        </Text>
      </ScalePressable>
    );
  };

  const sharedOverlays = (
    <>
      <ConfirmBottomSheet
        visible={confirmModal !== null}
        accentScheme="worker"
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
        accentScheme="worker"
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
              {formatTinagoAddress(request.service_address)}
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

      <QuickProfileSheet
        visible={quickProfileVisible && Boolean(request)}
        onClose={() => setQuickProfileVisible(false)}
        profile={clientQuickProfile}
        accentScheme="worker"
        onCall={
          clientPhone
            ? () => {
                setQuickProfileVisible(false);
                handleCallClient();
              }
            : undefined
        }
        onMessage={
          request && isRequestChatVisible(request.status)
            ? () => {
                setQuickProfileVisible(false);
                handleMessageClient();
              }
            : undefined
        }
        onDirections={
          clientPin
            ? () => {
                setQuickProfileVisible(false);
                handleOpenDirections();
              }
            : undefined
        }
      />

      <ToastBanner
        message={toastMessage}
        tone="success"
        onHide={() => setToastMessage(null)}
      />
    </>
  );

  // Active Map-First View (pending -> in_service) using 3-Detent DraggableMapSheet
  if (!loading && !error && request && showActiveMapLayout && clientPin) {
    return (
      <View style={styles.liveScreenRoot}>
        <StatusBar style="dark" />

        <DraggableMapSheet
          variant="worker"
          initialSnap="mid"
          mapContent={
            isEnRoute ? (
              <TinagoMapView
                key={isEnRoute ? 'tracking' : 'directory'}
                mode="tracking"
                fullBleed
                height="100%"
                selectedCoords={clientPin}
                workerCoords={activeWorkerCoords}
                workerLabel="You"
                destinationLabel={clientName}
                onRouteCalculated={setRouteMetrics}
              />
            ) : (
              <TinagoMapView
                key={isEnRoute ? 'tracking' : 'directory'}
                mode="directory"
                fullBleed
                height="100%"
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
            )
          }
          topOverlay={
            <View pointerEvents="box-none" style={styles.topOverlayRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => router.back()}
                style={({ pressed }) => [
                  styles.floatingBackBtn,
                  pressed && styles.pressedFade,
                ]}
                hitSlop={8}
              >
                <Ionicons name="chevron-back" size={22} color={Colors.textInverse} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Google Maps directions"
                onPress={handleOpenDirections}
                style={({ pressed }) => [
                  styles.floatingDirectionsPill,
                  pressed && styles.pressedFade,
                ]}
              >
                <Ionicons name="navigate" size={14} color={WorkerTheme.accentBright} />
                <Text style={styles.floatingDirectionsText}>
                  {isEnRoute && distKm !== null
                    ? `Directions • ${formatDistanceLabel(distKm)}`
                    : 'Directions'}
                </Text>
              </Pressable>
            </View>
          }
          headerContent={
            <View style={styles.sheetHeaderRow}>
              <View style={styles.flexOne}>
                <Text style={styles.sheetTitle} numberOfLines={1}>
                  {getWorkerStatusHeadline(
                    request.status,
                    clientName,
                    request.service_mode,
                    etaMins
                  )}
                </Text>
                <View style={styles.sheetSubRow}>
                  <Text style={styles.sheetSubtitle} numberOfLines={1}>
                    {request.category?.name || 'General Service'} •
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Copy job code ${jobCode}`}
                    hitSlop={6}
                    onPress={handleCopyJobCode}
                    style={({ pressed }) => [
                      styles.jobCodeCopyBtn,
                      pressed && styles.pressedFade,
                    ]}
                  >
                    <Text style={styles.jobCodeCopyText}>{jobCode}</Text>
                    <Ionicons name="copy-outline" size={11} color={WorkerTheme.accent} />
                  </Pressable>
                  {isShopVisit ? (
                    <View style={styles.shopVisitPill}>
                      <Ionicons name="storefront-outline" size={11} color={WorkerTheme.accent} />
                      <Text style={styles.shopVisitPillText}>Shop Visit</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <View style={styles.liveStatusPillRow}>
                {isLiveProgress ? <PulseBeacon tone="success" size={8} active /> : null}
                <StatusBadge
                  label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
                  status={getBadgeVariant(request.status)}
                  accentScheme="worker"
                  size="sm"
                  showDot={!isLiveProgress}
                />
              </View>
            </View>
          }
          footerContent={renderDispatchFooter()}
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

          <Text style={styles.statusDescription}>
            {getWorkerStatusHint(request.status, request.service_mode)}
          </Text>

          {/* Client Contact Card with WorkerTheme Workbench Styling */}
          <View style={styles.clientContactCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${clientName} quick info`}
              hitSlop={4}
              onPress={() => {
                hapticSelection();
                setQuickProfileVisible(true);
              }}
              style={({ pressed }) => [
                styles.quickClientLeft,
                pressed && styles.pressedFade,
              ]}
            >
              <Avatar name={clientName} source={clientAvatarSource} size="lg" />
              <View style={styles.flexOne}>
                <Text style={styles.clientName} numberOfLines={1}>
                  {clientName}
                </Text>
                <Text style={styles.clientSub} numberOfLines={1}>
                  {clientPhone || clientUsername || 'Barangay Tinago Resident'}
                </Text>
              </View>
            </Pressable>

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
                    <Ionicons name="chatbubble-ellipses" size={19} color={Colors.textInverse} />
                  </View>
                  <Text style={styles.circleActionLabel}>Chat</Text>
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
                    <Ionicons name="call-outline" size={19} color={WorkerTheme.headerBg} />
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
              <Ionicons name="document-text-outline" size={16} color={WorkerTheme.accent} />
              <Text style={styles.sectionTitle}>Issue Description</Text>
            </View>
            <Text style={styles.bodyText}>{request.description}</Text>
          </View>

          <Divider spacing={Spacing.md} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              clientPin ? 'Open directions to service address' : 'Copy service address'
            }
            onPress={handlePressAddress}
            style={({ pressed }) => [styles.summaryRow, pressed && styles.pressedFade]}
          >
            <View style={styles.addressHeaderRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="location-outline" size={16} color={WorkerTheme.accent} />
                <Text style={styles.sectionTitle}>
                  {isShopVisit ? 'Workshop / Drop-off Address' : 'Service Address'}
                </Text>
              </View>
              <View style={styles.addressActionHint}>
                <Ionicons
                  name={clientPin ? 'navigate-outline' : 'copy-outline'}
                  size={13}
                  color={WorkerTheme.accent}
                />
                <Text style={styles.addressActionText}>
                  {clientPin ? 'Directions' : 'Copy'}
                </Text>
              </View>
            </View>
            <Text style={styles.bodyText}>
              {formatTinagoAddress(request.service_address)}
            </Text>
          </Pressable>

          <Divider spacing={Spacing.md} />

          <View style={styles.summaryRow}>
            <View style={styles.sectionHeader}>
              <Ionicons name="calendar-outline" size={16} color={WorkerTheme.accent} />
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
        </DraggableMapSheet>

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
          <LoadingIndicator
            size="large"
            color={WorkerTheme.accent}
            message="Loading job order details..."
          />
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

          <Card variant="grouped" padding="lg" style={styles.completedSummaryCard}>
            <View style={styles.statusHeaderRow}>
              <View style={styles.completedHeaderLeft}>
                <StatusBadge
                  label={request.category?.name || 'General Service'}
                  status="neutral"
                  accentScheme="worker"
                  size="sm"
                />
                {isShopVisit ? (
                  <View style={styles.shopVisitPill}>
                    <Ionicons name="storefront-outline" size={11} color={WorkerTheme.accent} />
                    <Text style={styles.shopVisitPillText}>Shop Visit</Text>
                  </View>
                ) : null}
              </View>
              <StatusBadge
                label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
                status={getBadgeVariant(request.status)}
                accentScheme="worker"
                size="sm"
                showDot
              />
            </View>

            <Text style={styles.statusDescription}>
              {getWorkerStatusHint(request.status, request.service_mode)}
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View ${clientName} quick info`}
                hitSlop={4}
                onPress={() => {
                  hapticSelection();
                  setQuickProfileVisible(true);
                }}
                style={({ pressed }) => [
                  styles.quickClientLeft,
                  pressed && styles.pressedFade,
                ]}
              >
                <Avatar name={clientName} source={clientAvatarSource} size="md" />
                <View style={styles.flexOne}>
                  <Text style={styles.clientName} numberOfLines={1}>
                    {clientName}
                  </Text>
                  <Text style={styles.clientSub} numberOfLines={1}>
                    {clientPhone || clientUsername || 'Barangay Tinago Resident'}
                  </Text>
                </View>
              </Pressable>
              {isRequestChatVisible(request.status) ? (
                <Button
                  title="Chat"
                  variant="outline"
                  accentScheme="worker"
                  size="sm"
                  onPress={handleMessageClient}
                />
              ) : null}
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="document-text-outline" size={16} color={WorkerTheme.accent} />
                <Text style={styles.sectionTitle}>Issue Description</Text>
              </View>
              <Text style={styles.bodyText}>{request.description}</Text>
            </View>

            <Divider spacing={Spacing.md} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                clientPin ? 'Open directions to service address' : 'Copy service address'
              }
              onPress={handlePressAddress}
              style={({ pressed }) => [styles.summaryRow, pressed && styles.pressedFade]}
            >
              <View style={styles.addressHeaderRow}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="location-outline" size={16} color={WorkerTheme.accent} />
                  <Text style={styles.sectionTitle}>
                    {isShopVisit ? 'Workshop / Drop-off Address' : 'Service Address'}
                  </Text>
                </View>
                <View style={styles.addressActionHint}>
                  <Ionicons
                    name={clientPin ? 'navigate-outline' : 'copy-outline'}
                    size={13}
                    color={WorkerTheme.accent}
                  />
                  <Text style={styles.addressActionText}>
                    {clientPin ? 'Directions' : 'Copy'}
                  </Text>
                </View>
              </View>
              <Text style={styles.bodyText}>
                {formatTinagoAddress(request.service_address)}
              </Text>
            </Pressable>

            <Divider spacing={Spacing.md} />

            <View style={styles.summaryRow}>
              <View style={styles.sectionHeader}>
                <Ionicons name="calendar-outline" size={16} color={WorkerTheme.accent} />
                <Text style={styles.sectionTitle}>Preferred Schedule</Text>
              </View>
              <Text style={styles.bodyText}>{formatDateTime(request.preferred_schedule)}</Text>
            </View>

            {renderDiagnosticSection()}
          </Card>

          {/* Resident Review Card for Completed Jobs */}
          {request.status === 'completed' && review && review.request_id === request.id ? (
            <Card variant="grouped" padding="lg" style={styles.reviewCard}>
              <View style={styles.reviewHeaderRow}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="star" size={16} color={Colors.warning} />
                  <Text style={styles.sectionTitle}>Resident Review</Text>
                </View>
                <Text style={styles.reviewScoreText}>{review.rating.toFixed(1)} / 5</Text>
              </View>

              <View style={styles.reviewStarsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Ionicons
                    key={star}
                    name={star <= review.rating ? 'star' : 'star-outline'}
                    size={18}
                    color={star <= review.rating ? Colors.warning : Colors.borderStrong}
                  />
                ))}
                <Text style={styles.reviewDateText}>{formatDateTime(review.created_at)}</Text>
              </View>

              {Array.isArray(review.tags) && review.tags.length > 0 ? (
                <View style={styles.reviewTagsRow}>
                  {review.tags.map((tag) => (
                    <View key={tag} style={styles.reviewTagPill}>
                      <Text style={styles.reviewTagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {review.comment ? (
                <Text style={styles.reviewCommentText}>&ldquo;{review.comment}&rdquo;</Text>
              ) : null}
            </Card>
          ) : null}

          <View style={styles.metaList}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Copy request ID ${jobCode}`}
              hitSlop={6}
              onPress={handleCopyJobCode}
              style={({ pressed }) => [styles.metaCopyRow, pressed && styles.pressedFade]}
            >
              <Text style={styles.metaLine}>Request ID: {jobCode}</Text>
              <Ionicons name="copy-outline" size={12} color={WorkerTheme.accent} />
            </Pressable>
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
    backgroundColor: WorkerTheme.canvas,
  },
  completedSummaryCard: {
    borderRadius: WorkerTheme.radiusCard,
    borderColor: WorkerTheme.border,
  },
  liveScreenRoot: {
    flex: 1,
    backgroundColor: WorkerTheme.canvas,
  },
  topOverlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  floatingBackBtn: {
    width: 42,
    height: 42,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    backgroundColor: WorkerTheme.headerBg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  floatingDirectionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: WorkerTheme.headerBg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    ...Shadows.elevated,
  },
  floatingDirectionsText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sheetTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.lg,
    fontVariant: ['tabular-nums'],
  },
  sheetSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  sheetSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  jobCodeCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  jobCodeCopyText: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.accent,
    fontVariant: ['tabular-nums'],
  },
  addressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  addressActionHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addressActionText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.accent,
  },
  metaCopyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  completedHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  shopVisitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
    borderRadius: WorkerTheme.radiusPill,
    paddingHorizontal: Spacing.xs + 3,
    paddingVertical: 2,
  },
  shopVisitPillText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.accent,
  },
  reviewCard: {
    borderRadius: WorkerTheme.radiusCard,
    borderColor: WorkerTheme.border,
    gap: Spacing.sm,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  reviewScoreText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.accent,
    fontVariant: ['tabular-nums'],
  },
  reviewStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  reviewDateText: {
    marginLeft: Spacing.sm,
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
  reviewTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  reviewTagPill: {
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
    borderRadius: WorkerTheme.radiusPill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  reviewTagText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: WorkerTheme.accent,
  },
  reviewCommentText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
    lineHeight: Typography.lineHeights.md,
    fontStyle: 'italic',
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
  clientContactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginTop: Spacing.md,
    backgroundColor: WorkerTheme.surfaceSubtle,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    padding: Spacing.md,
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
    gap: Spacing.sm + 2,
  },
  circleActionItem: {
    alignItems: 'center',
    gap: 4,
  },
  circleActionBtn: {
    width: 44,
    height: 44,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    backgroundColor: WorkerTheme.surface,
    borderWidth: 1,
    borderColor: WorkerTheme.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActionBtnPrimary: {
    backgroundColor: WorkerTheme.accent,
    borderColor: WorkerTheme.accent,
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
  progressBarLabel: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
    textAlign: 'center',
  },
  progressBarLabelActive: {
    color: WorkerTheme.accent,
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
    borderRadius: WorkerTheme.radiusTile,
    backgroundColor: WorkerTheme.accentLight,
    borderWidth: 1,
    borderColor: WorkerTheme.accentBorder,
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
    fontVariant: ['tabular-nums'],
  },
  stickyFooterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  footerBtn: {
    flex: 1,
  },
  fullWidthBtn: {
    width: '100%',
  },
  dispatchBtnBase: {
    minHeight: 46,
    borderRadius: WorkerTheme.radiusTile,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.md,
  },
  dispatchBtnEmerald: {
    backgroundColor: WorkerTheme.accent,
  },
  dispatchBtnCarbon: {
    backgroundColor: WorkerTheme.headerBg,
  },
  dispatchBtnOutline: {
    backgroundColor: WorkerTheme.surface,
    borderWidth: 1,
    borderColor: WorkerTheme.borderStrong,
  },
  dispatchBtnDisabled: {
    opacity: 0.55,
  },
  dispatchBtnPrimaryText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  dispatchBtnOutlineText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  diagSheetBody: {
    backgroundColor: WorkerTheme.canvas,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusTile,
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
    color: WorkerTheme.accent,
    fontWeight: Typography.weights.medium,
  },
});
