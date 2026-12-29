import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { USE_NATIVE_DRIVER } from '@/constants/motion';
import { ErrorMessage } from './ErrorMessage';
import { Header } from './Header';
import { LoadingIndicator } from './LoadingIndicator';
import { QuickProfileData, QuickProfileSheet } from './QuickProfileSheet';
import { StatusBadge } from './StatusBadge';
import { ToastBanner } from './ToastBanner';
import { useAuth } from '@/contexts/AuthContext';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { copyToClipboard } from '@/utils/clipboard';
import { hapticSelection } from '@/utils/haptics';
import {
  ChatThreadSubscription,
  getMessagesForRequest,
  getProfile,
  getServiceRequestById,
  getVerifiedWorkerById,
  getWorkerRatingSummariesMap,
  isRequestChatWritable,
  markRequestMessagesRead,
  sendChatMessage,
  SERVICE_REQUEST_STATUS_LABELS,
  subscribeToChatThread,
  subscribeToRequestUpdates,
} from '@/services';
import { ChatMessage, ServiceRequest } from '@/types';

const WORKER_QUICK_REPLIES = [
  'On my way now to your address.',
  'I have arrived at Barangay Tinago.',
  'Starting the repair service now.',
  'Can you share a landmark near your house?',
];

const SEEKER_QUICK_REPLIES = [
  'I am at home now.',
  'Please message or call when you are near.',
  'Thank you! See you soon.',
  'How long will the repair take?',
];

/**
 * Animated three-dot typing bubble shown when the connected counterpart is typing.
 */
const TypingIndicatorBubble: React.FC<{ name: string; isWorker?: boolean }> = ({
  name,
  isWorker = false,
}) => {
  const reducedMotion = useReducedMotion();
  const [dot1] = useState(() => new Animated.Value(reducedMotion ? 0.75 : 0.3));
  const [dot2] = useState(() => new Animated.Value(reducedMotion ? 0.75 : 0.3));
  const [dot3] = useState(() => new Animated.Value(reducedMotion ? 0.75 : 0.3));

  useEffect(() => {
    if (reducedMotion) {
      dot1.setValue(0.75);
      dot2.setValue(0.75);
      dot3.setValue(0.75);
      return;
    }

    const pulse = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 320,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(val, {
            toValue: 0.3,
            duration: 320,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.delay(240),
        ])
      );

    const a1 = pulse(dot1, 0);
    const a2 = pulse(dot2, 160);
    const a3 = pulse(dot3, 320);
    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [dot1, dot2, dot3, reducedMotion]);

  return (
    <View style={[styles.bubbleRow, styles.bubbleRowTheirs, styles.typingRowWrap]}>
      <View style={[styles.bubble, styles.bubbleTheirs, styles.typingBubble]}>
        <View style={styles.typingDotsRow}>
          <Animated.View
            style={[styles.typingDot, isWorker && styles.typingDotWorker, { opacity: dot1 }]}
          />
          <Animated.View
            style={[styles.typingDot, isWorker && styles.typingDotWorker, { opacity: dot2 }]}
          />
          <Animated.View
            style={[styles.typingDot, isWorker && styles.typingDotWorker, { opacity: dot3 }]}
          />
        </View>
        <Text style={styles.typingLabel} numberOfLines={1}>
          {name} is typing...
        </Text>
      </View>
    </View>
  );
};

export interface ChatThreadScreenProps {
  role: 'seeker' | 'worker';
}

export const ChatThreadScreen: React.FC<ChatThreadScreenProps> = ({ role }) => {
  const router = useRouter();
  const { user } = useAuth();
  const { requestId } = useLocalSearchParams<{ requestId?: string }>();

  const isWorker = role === 'worker';
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const threadSubRef = useRef<ChatThreadSubscription | null>(null);
  const isMountedRef = useRef(true);
  const sendingRef = useRef(false);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const localTypingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remoteTypingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [counterpartName, setCounterpartName] = useState<string>(
    role === 'worker' ? 'Barangay Resident' : 'Skilled Worker'
  );
  const [counterpartProfile, setCounterpartProfile] = useState<QuickProfileData | null>(null);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [counterpartTyping, setCounterpartTyping] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, []);

  const scrollToEnd = useCallback(() => {
    if (scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
      scrollTimerRef.current = null;
    }, 60);
  }, []);

  const loadThread = useCallback(
    async (silent = false) => {
      if (!requestId) {
        if (isMountedRef.current) {
          setLoadError('Missing service request ID.');
          setLoading(false);
        }
        return;
      }

      if (!silent && isMountedRef.current) {
        setLoading(true);
        setLoadError(null);
      }

      try {
        const [reqRes, msgRes] = await Promise.all([
          getServiceRequestById(requestId),
          getMessagesForRequest(requestId),
        ]);

        if (!isMountedRef.current) return;

        if (reqRes.error || !reqRes.data) {
          if (!silent) {
            setLoadError(reqRes.error?.message || 'Unable to load this service request.');
            setLoading(false);
          }
          return;
        }

        const req = reqRes.data;

        // Strict privacy check: only the connected Seeker and Worker can open this chat
        if (user?.id && req.seeker_id !== user.id && req.worker_id !== user.id) {
          setLoadError('Only the connected seeker and assigned worker can access this chat.');
          setLoading(false);
          return;
        }

        setRequest(req);

        if (role === 'worker') {
          const clientName =
            req.seeker?.full_name || req.seeker?.username || 'Barangay Tinago Resident';
          setCounterpartName(clientName);
          setCounterpartProfile({
            role: 'client',
            name: clientName,
            subtitle: req.seeker?.username
              ? `@${req.seeker.username}`
              : 'Barangay Tinago Resident',
            avatarUrl: req.seeker?.avatar_url ?? null,
            phone: req.seeker?.phone ?? null,
            address: req.service_address || null,
          });
        } else {
          const [wRes, profileRes, ratingsMap] = await Promise.all([
            getVerifiedWorkerById(req.worker_id),
            getProfile(req.worker_id).catch(() => ({ data: null, error: null })),
            getWorkerRatingSummariesMap([req.worker_id]).catch(() => ({})),
          ]);
          if (!isMountedRef.current) return;
          const w = wRes.data;
          const wProfile = profileRes.data;
          const ratingSummary = (ratingsMap as Record<string, { averageRating: number | null; reviewCount: number }>)[
            req.worker_id
          ];
          const workerName = w?.full_name || w?.username || 'Verified Worker';
          setCounterpartName(workerName);
          setCounterpartProfile({
            role: 'worker',
            name: workerName,
            subtitle: req.category?.name
              ? `${req.category.name} Specialist`
              : w?.username
              ? `@${w.username}`
              : 'Verified Worker',
            avatarUrl: w?.avatar_url ?? wProfile?.avatar_url ?? null,
            isVerified: w?.verification_status === 'verified',
            rating: ratingSummary?.averageRating ?? null,
            reviewCount: ratingSummary?.reviewCount ?? 0,
            phone: wProfile?.phone ?? null,
            address: w?.service_area ?? 'Barangay Tinago, Cebu City',
            bio: w?.bio ?? null,
          });
        }

        if (msgRes.error) {
          if (!silent) setLoadError(msgRes.error.message);
        } else {
          setMessages(msgRes.data);
        }

        if (user?.id) {
          void markRequestMessagesRead(requestId, user.id);
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    },
    [requestId, role, user]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadThread(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadThread]);

  // Refresh request status & messages whenever screen regains focus
  useFocusEffect(
    useCallback(() => {
      if (requestId) {
        void loadThread(true);
      }
    }, [loadThread, requestId])
  );

  // Subscribe to live service_request status updates so composer locks immediately on completion
  useEffect(() => {
    if (!requestId) return;
    const unsubscribe = subscribeToRequestUpdates(requestId, (partial) => {
      if (!isMountedRef.current) return;
      if (partial.status) {
        setRequest((prev) =>
          prev
            ? { ...prev, status: partial.status as ServiceRequest['status'] }
            : prev
        );
      }
    });
    return unsubscribe;
  }, [requestId]);

  // Subscribe to Supabase Realtime INSERT, UPDATE (Seen receipts), and typing Broadcast
  useEffect(() => {
    if (!requestId || !user?.id) return;

    const sub = subscribeToChatThread(requestId, user.id, {
      onNewMessage: (incoming) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        if (incoming.sender_id !== user.id) {
          // Clear typing bubble as soon as their message lands
          setCounterpartTyping(false);
          if (remoteTypingTimeoutRef.current) {
            clearTimeout(remoteTypingTimeoutRef.current);
            remoteTypingTimeoutRef.current = null;
          }
          void markRequestMessagesRead(requestId, user.id);
        }
        scrollToEnd();
      },
      onMessageUpdated: (updated) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
        );
      },
      onTypingChange: (isTyping) => {
        setCounterpartTyping(isTyping);
        if (remoteTypingTimeoutRef.current) {
          clearTimeout(remoteTypingTimeoutRef.current);
          remoteTypingTimeoutRef.current = null;
        }
        if (isTyping) {
          scrollToEnd();
          // Auto-clear after 3.5s in case the other person closes the app mid-typing
          remoteTypingTimeoutRef.current = setTimeout(() => {
            setCounterpartTyping(false);
            remoteTypingTimeoutRef.current = null;
          }, 3500);
        }
      },
    });

    threadSubRef.current = sub;

    return () => {
      if (localTypingTimeoutRef.current) {
        clearTimeout(localTypingTimeoutRef.current);
        localTypingTimeoutRef.current = null;
      }
      if (remoteTypingTimeoutRef.current) {
        clearTimeout(remoteTypingTimeoutRef.current);
        remoteTypingTimeoutRef.current = null;
      }
      sub.sendTyping(false);
      sub.unsubscribe();
      threadSubRef.current = null;
    };
  }, [requestId, user, scrollToEnd]);

  const handleDraftChange = (text: string) => {
    setDraft(text);

    const sub = threadSubRef.current;
    if (!sub) return;

    if (localTypingTimeoutRef.current) {
      clearTimeout(localTypingTimeoutRef.current);
      localTypingTimeoutRef.current = null;
    }

    if (!text.trim()) {
      sub.sendTyping(false);
      return;
    }

    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1100) {
      lastTypingEmitRef.current = now;
      sub.sendTyping(true);
    }

    localTypingTimeoutRef.current = setTimeout(() => {
      threadSubRef.current?.sendTyping(false);
      localTypingTimeoutRef.current = null;
    }, 2400);
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText ?? draft).trim();
    if (!textToSend || !requestId || !user?.id || sendingRef.current || sending) return;

    sendingRef.current = true;
    if (localTypingTimeoutRef.current) {
      clearTimeout(localTypingTimeoutRef.current);
      localTypingTimeoutRef.current = null;
    }
    threadSubRef.current?.sendTyping(false);

    setSendError(null);
    setSending(true);
    if (!overrideText) setDraft('');
    else setShowQuickReplies(false);

    try {
      const { data, error } = await sendChatMessage(requestId, user.id, textToSend);
      if (!isMountedRef.current) return;
      if (error) {
        setSendError(error.message);
        if (!overrideText) setDraft(textToSend);
        return;
      }

      if (data) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === data.id)) return prev;
          return [...prev, data];
        });
        scrollToEnd();
      }
    } finally {
      sendingRef.current = false;
      if (isMountedRef.current) {
        setSending(false);
      }
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  // Identify the latest message sent by the current user for the Seen / Sent footer receipt
  const lastMyMessageId = useMemo(() => {
    if (!user?.id) return null;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender_id === user.id) {
        return messages[i].id;
      }
    }
    return null;
  }, [messages, user]);

  const canSend = isRequestChatWritable(request?.status);
  const quickReplies = isWorker ? WORKER_QUICK_REPLIES : SEEKER_QUICK_REPLIES;
  const shouldShowQuickReplies = messages.length === 0 || showQuickReplies;

  const handleCallCounterpart = () => {
    const phone = counterpartProfile?.phone;
    if (!phone) return;
    hapticSelection();
    const cleaned = phone.replace(/[^\d+]/g, '');
    if (cleaned) {
      void Linking.openURL(`tel:${cleaned}`);
    }
  };

  const handleCopyMessage = async (body: string) => {
    const ok = await copyToClipboard(body);
    if (ok) {
      setToastMessage('Message copied');
    }
  };

  const handleOpenRequestDetails = () => {
    if (!request?.id) return;
    hapticSelection();
    router.push({
      pathname: isWorker ? '/(worker)/request-details' : '/(seeker)/request-details',
      params: { requestId: request.id },
    });
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[styles.screen, isWorker && styles.screenWorker]}
    >
      <Header
        title={counterpartName}
        subtitle={
          counterpartTyping
            ? 'Typing...'
            : request?.category?.name || 'Live Chat'
        }
        onBack={() => router.back()}
        onPressTitle={counterpartProfile ? () => setProfileSheetOpen(true) : undefined}
        titleAccessibilityLabel={`View ${counterpartName} quick profile`}
        rightAction={
          counterpartProfile?.phone ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Call ${counterpartName}`}
              onPress={handleCallCounterpart}
              hitSlop={8}
              style={({ pressed }) => [
                styles.headerCallBtn,
                isWorker && styles.headerCallBtnWorker,
                pressed && { opacity: 0.72 },
              ]}
            >
              <Ionicons
                name="call-outline"
                size={18}
                color={isWorker ? WorkerTheme.accent : Colors.accent}
              />
            </Pressable>
          ) : undefined
        }
        showBorder
      />

      {/* Job Context Strip */}
      {request ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View service request details"
          onPress={handleOpenRequestDetails}
          style={({ pressed }) => [
            styles.contextStrip,
            pressed && styles.contextStripPressed,
          ]}
        >
          <Ionicons
            name="location-outline"
            size={14}
            color={isWorker ? WorkerTheme.accent : Colors.accent}
          />
          <Text style={styles.contextText} numberOfLines={1}>
            {request.service_address}
          </Text>
          <StatusBadge
            label={SERVICE_REQUEST_STATUS_LABELS[request.status] || request.status}
            status={request.status === 'completed' ? 'success' : 'accent'}
            accentScheme={isWorker ? 'worker' : 'seeker'}
            size="sm"
          />
          <Ionicons
            name="chevron-forward"
            size={14}
            color={Colors.textTertiary}
          />
        </Pressable>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {loading ? (
          <View style={styles.centerBox}>
            <LoadingIndicator size="large" message="Loading conversation..." />
          </View>
        ) : loadError ? (
          <View style={styles.centerBox}>
            <ErrorMessage
              message={loadError}
              onRetry={() => void loadThread(false)}
              retryText="Try Again"
            />
          </View>
        ) : (
          <>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messagesList}
              onContentSizeChange={scrollToEnd}
              ListEmptyComponent={
                <View style={styles.emptyChatBox}>
                  <View
                    style={[
                      styles.emptyChatIcon,
                      isWorker && styles.emptyChatIconWorker,
                    ]}
                  >
                    <Ionicons
                      name="chatbubbles-outline"
                      size={28}
                      color={isWorker ? WorkerTheme.accent : Colors.accent}
                    />
                  </View>
                  <Text style={styles.emptyChatTitle}>
                    {!canSend ? 'No Messages Sent' : 'Start the Conversation'}
                  </Text>
                  <Text style={styles.emptyChatSubtitle}>
                    {!canSend
                      ? request?.status === 'completed'
                        ? `No messages were exchanged with ${counterpartName} for this completed job.`
                        : 'Messaging is unavailable for this request.'
                      : `Private chat between you and ${counterpartName}. Coordinate arrival time, landmarks in Barangay Tinago, and repair details in real time.`}
                  </Text>
                </View>
              }
              ListFooterComponent={
                counterpartTyping ? (
                  <TypingIndicatorBubble name={counterpartName} isWorker={isWorker} />
                ) : undefined
              }
              renderItem={({ item }) => {
                const isMine = item.sender_id === user?.id;
                const isLastMine = isMine && item.id === lastMyMessageId;
                const isSeen = Boolean(item.read_at);

                return (
                  <View style={styles.messageBlock}>
                    <View
                      style={[
                        styles.bubbleRow,
                        isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs,
                      ]}
                    >
                      <Pressable
                        onLongPress={() => void handleCopyMessage(item.body)}
                        delayLongPress={320}
                        style={({ pressed }) => [
                          styles.bubble,
                          isMine
                            ? isWorker
                              ? styles.bubbleMineWorker
                              : styles.bubbleMine
                            : styles.bubbleTheirs,
                          pressed && { opacity: 0.88 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.bubbleText,
                            isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs,
                          ]}
                        >
                          {item.body}
                        </Text>
                        <View style={styles.bubbleMetaRow}>
                          <Text
                            style={[
                              styles.bubbleTime,
                              isMine ? styles.bubbleTimeMine : styles.bubbleTimeTheirs,
                            ]}
                          >
                            {formatTime(item.created_at)}
                          </Text>
                          {isMine ? (
                            <Ionicons
                              name={isSeen ? 'checkmark-done' : 'checkmark'}
                              size={13}
                              color={
                                isSeen
                                  ? isWorker
                                    ? '#A7F3D0'
                                    : '#BFDBFE'
                                  : 'rgba(255,255,255,0.72)'
                              }
                            />
                          ) : null}
                        </View>
                      </Pressable>
                    </View>

                    {isLastMine ? (
                      <View style={styles.receiptRow}>
                        <Ionicons
                          name={isSeen ? 'checkmark-done' : 'checkmark'}
                          size={13}
                          color={
                            isSeen
                              ? isWorker
                                ? WorkerTheme.accent
                                : Colors.accent
                              : Colors.textTertiary
                          }
                        />
                        <Text
                          style={[
                            styles.receiptText,
                            isSeen &&
                              (isWorker
                                ? styles.receiptTextSeenWorker
                                : styles.receiptTextSeen),
                          ]}
                        >
                          {isSeen && item.read_at
                            ? `Seen ${formatTime(item.read_at)}`
                            : 'Sent'}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                );
              }}
            />

            {sendError ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss error message"
                onPress={() => setSendError(null)}
                style={({ pressed }) => [
                  styles.sendErrorBar,
                  pressed && { opacity: 0.78 },
                ]}
              >
                <Ionicons name="alert-circle" size={15} color={Colors.error} />
                <Text style={styles.sendErrorText}>{sendError}</Text>
                <Ionicons name="close" size={15} color={Colors.errorDark} />
              </Pressable>
            ) : null}

            {canSend ? (
              <View style={styles.composerWrap}>
                {shouldShowQuickReplies ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.quickRepliesRow}
                  >
                    {quickReplies.map((reply) => (
                      <Pressable
                        key={reply}
                        onPress={() => {
                          hapticSelection();
                          void handleSend(reply);
                        }}
                        disabled={sending}
                        style={({ pressed }) => [
                          styles.quickReplyChip,
                          isWorker && styles.quickReplyChipWorker,
                          pressed && { opacity: 0.75 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.quickReplyText,
                            isWorker && styles.quickReplyTextWorker,
                          ]}
                        >
                          {reply}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}

                <View style={styles.inputRow}>
                  {messages.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        showQuickReplies ? 'Hide quick replies' : 'Show quick replies'
                      }
                      onPress={() => {
                        hapticSelection();
                        setShowQuickReplies((prev) => !prev);
                      }}
                      style={({ pressed }) => [
                        styles.quickToggleBtn,
                        showQuickReplies &&
                          (isWorker
                            ? styles.quickToggleBtnActiveWorker
                            : styles.quickToggleBtnActive),
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <Ionicons
                        name={showQuickReplies ? 'flash' : 'flash-outline'}
                        size={18}
                        color={
                          showQuickReplies
                            ? isWorker
                              ? WorkerTheme.accent
                              : Colors.accent
                            : Colors.textSecondary
                        }
                      />
                    </Pressable>
                  ) : null}

                  <RNTextInput
                    style={styles.textInput}
                    placeholder="Type a message..."
                    placeholderTextColor={Colors.textTertiary}
                    value={draft}
                    onChangeText={handleDraftChange}
                    multiline
                    maxLength={2000}
                    editable={!sending}
                    onSubmitEditing={() => {
                      if (Platform.OS === 'web') void handleSend();
                    }}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send message"
                    disabled={!draft.trim() || sending}
                    onPress={() => void handleSend()}
                    style={({ pressed }) => [
                      styles.sendBtn,
                      isWorker && styles.sendBtnWorker,
                      (!draft.trim() || sending) && styles.sendBtnDisabled,
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    {sending ? (
                      <ActivityIndicator size="small" color={Colors.textInverse} />
                    ) : (
                      <Ionicons name="send" size={18} color={Colors.textInverse} />
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.readOnlyBar}>
                <Ionicons name="lock-closed-outline" size={16} color={Colors.textSecondary} />
                <Text style={styles.readOnlyText}>
                  {request?.status === 'completed'
                    ? 'This job is completed. Conversation history is read-only.'
                    : 'Messaging opens once the worker accepts this service request.'}
                </Text>
              </View>
            )}
          </>
        )}
      </KeyboardAvoidingView>

      <QuickProfileSheet
        visible={profileSheetOpen}
        onClose={() => setProfileSheetOpen(false)}
        profile={counterpartProfile}
        accentScheme={isWorker ? 'worker' : 'seeker'}
        onViewFullProfile={
          !isWorker && request?.worker_id
            ? () => {
                setProfileSheetOpen(false);
                router.push({
                  pathname: '/(seeker)/worker-profile',
                  params: { workerId: request.worker_id },
                });
              }
            : undefined
        }
      />

      <ToastBanner
        message={toastMessage}
        tone="info"
        durationMs={1800}
        onHide={() => setToastMessage(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  screenWorker: {
    backgroundColor: WorkerTheme.canvas,
  },
  headerCallBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCallBtnWorker: {
    backgroundColor: WorkerTheme.accentLight,
    borderColor: WorkerTheme.accentBorder,
  },
  contextStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  contextStripPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  contextText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  messagesList: {
    padding: Spacing.lg,
    gap: Spacing.sm,
    flexGrow: 1,
  },
  emptyChatBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.huge,
    paddingHorizontal: Spacing.xl,
  },
  emptyChatIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  emptyChatIconWorker: {
    backgroundColor: WorkerTheme.accentLight,
  },
  emptyChatTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  emptyChatSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    lineHeight: 19,
  },
  messageBlock: {
    gap: 3,
  },
  bubbleRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  bubbleRowMine: {
    justifyContent: 'flex-end',
  },
  bubbleRowTheirs: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  bubbleMine: {
    backgroundColor: Colors.accent,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 4,
    ...Shadows.subtle,
  },
  bubbleText: {
    fontSize: Typography.sizes.sm,
    lineHeight: 20,
  },
  bubbleTextMine: {
    color: Colors.textInverse,
  },
  bubbleTextTheirs: {
    color: Colors.textPrimary,
  },
  bubbleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  bubbleTime: {
    fontSize: 10,
  },
  bubbleTimeMine: {
    color: 'rgba(255,255,255,0.78)',
  },
  bubbleTimeTheirs: {
    color: Colors.textTertiary,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingRight: 4,
  },
  receiptText: {
    fontSize: 11,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
  },
  receiptTextSeen: {
    color: Colors.accent,
  },
  typingRowWrap: {
    marginTop: Spacing.xs,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  typingDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.accent,
  },
  typingDotWorker: {
    backgroundColor: WorkerTheme.accent,
  },
  typingLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  sendErrorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.errorLight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  sendErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
  },
  composerWrap: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  quickRepliesRow: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  quickReplyChip: {
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  quickReplyText: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  quickToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickToggleBtnActive: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accentBorder,
  },
  quickToggleBtnActiveWorker: {
    backgroundColor: WorkerTheme.accentLight,
    borderColor: WorkerTheme.accentBorder,
  },
  textInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnWorker: {
    backgroundColor: WorkerTheme.accent,
  },
  bubbleMineWorker: {
    backgroundColor: WorkerTheme.accent,
    borderBottomRightRadius: 4,
  },
  receiptTextSeenWorker: {
    color: WorkerTheme.accent,
    fontWeight: Typography.weights.semibold,
  },
  quickReplyChipWorker: {
    backgroundColor: WorkerTheme.accentLight,
    borderColor: WorkerTheme.accentBorder,
  },
  quickReplyTextWorker: {
    color: WorkerTheme.accent,
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  readOnlyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surfaceSecondary,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: Spacing.md,
  },
  readOnlyText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
});
