import React, { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  Avatar,
  Divider,
  EmptyState,
  ErrorMessage,
  PulseBeacon,
  QuickProfileData,
  QuickProfileSheet,
  ScalePressable,
  SegmentedControl,
  SkeletonCard,
  StaggerReveal,
  StatusBadge,
} from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { useFloatingTabClearance } from '@/hooks';
import {
  Coordinates,
  formatTinagoAddress,
  getUserConversations,
  resolveFallbackTinagoCoords,
  SERVICE_REQUEST_STATUS_LABELS,
  supabase,
} from '@/services';
import { hapticSelection } from '@/utils/haptics';
import { ConversationSummary } from '@/types';

let workerInboxSeq = 0;

type MessageTab = 'active' | 'completed';

function formatConversationTime(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export default function WorkerMessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const tabClearance = useFloatingTabClearance({ hasFabOverhang: false });

  const [activeTab, setActiveTab] = useState<MessageTab>('active');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickProfileTarget, setQuickProfileTarget] = useState<{
    profile: QuickProfileData;
    requestId: string;
    counterpartId: string;
    coords: Coordinates;
  } | null>(null);

  const loadConversations = useCallback(
    async (isPull = false) => {
      const userId = user?.id;
      if (!userId) {
        setLoading(false);
        return;
      }

      if (!isPull) setLoading(true);
      setError(null);

      try {
        const { data, error: fetchErr } = await getUserConversations(userId, 'worker');
        if (fetchErr) {
          setError(fetchErr.message);
        } else {
          setConversations(data);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user]
  );

  useFocusEffect(
    useCallback(() => {
      void loadConversations(false);
    }, [loadConversations])
  );

  // Live refresh inbox when new messages arrive or are read
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`fixmo-worker-inbox-list-${user.id}-${++workerInboxSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => {
          void loadConversations(true);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, loadConversations]);

  const openClientQuickProfile = useCallback((chat: ConversationSummary) => {
    hapticSelection();
    const coords = resolveFallbackTinagoCoords(chat.serviceAddress);
    const counterpartId = chat.counterpartId;
    setQuickProfileTarget({
      profile: {
        role: 'client',
        name: chat.counterpartName,
        subtitle: chat.counterpartUsername
          ? `@${chat.counterpartUsername}`
          : 'Barangay Tinago Resident',
        avatarUrl: chat.counterpartAvatarUrl,
        phone: null,
        address: formatTinagoAddress(chat.serviceAddress),
      },
      requestId: chat.requestId,
      counterpartId,
      coords,
    });

    if (counterpartId) {
      void supabase
        .from('profiles')
        .select('phone')
        .eq('id', counterpartId)
        .maybeSingle()
        .then(({ data }) => {
          const phone = (data as { phone?: string | null } | null)?.phone ?? null;
          if (!phone) return;
          setQuickProfileTarget((prev) => {
            if (!prev || prev.counterpartId !== counterpartId) return prev;
            return {
              ...prev,
              profile: {
                ...prev.profile,
                phone,
              },
            };
          });
        });
    }
  }, []);

  const activeChats = conversations.filter((c) => c.requestStatus !== 'completed');
  const completedChats = conversations.filter((c) => c.requestStatus === 'completed');
  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const visibleChats = activeTab === 'active' ? activeChats : completedChats;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <Text style={styles.screenTitle}>Messages</Text>
          {totalUnread > 0 ? (
            <View style={styles.headerUnreadPill}>
              <PulseBeacon tone="error" size={7} active />
              <Text style={styles.headerUnreadText}>{totalUnread} Unread</Text>
            </View>
          ) : null}
        </View>

        <SegmentedControl<MessageTab>
          value={activeTab}
          onChange={setActiveTab}
          accentScheme="worker"
          options={[
            { key: 'active', label: 'Active Clients', count: activeChats.length },
            { key: 'completed', label: 'Completed', count: completedChats.length },
          ]}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollList, { paddingBottom: tabClearance }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadConversations(true);
            }}
            tintColor={WorkerTheme.accent}
          />
        }
      >
        {loading ? (
          <View style={styles.skeletonWrap}>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : error ? (
          <View style={styles.padWrap}>
            <ErrorMessage message={error} onRetry={() => void loadConversations(false)} />
          </View>
        ) : visibleChats.length === 0 ? (
          <View style={styles.padWrap}>
            <EmptyState
              accentScheme="worker"
              iconName="chatbubble-ellipses-outline"
              title={activeTab === 'active' ? 'No Active Client Chats' : 'No Completed Chats'}
              description={
                activeTab === 'active'
                  ? 'Accept a job order from Barangay Tinago residents to start chatting directly here.'
                  : 'Conversations from your completed jobs will remain here for reference.'
              }
              actionText={activeTab === 'active' ? 'Open Job Orders' : undefined}
              onActionPress={
                activeTab === 'active' ? () => router.push('/(worker)/requests') : undefined
              }
            />
          </View>
        ) : (
          <View style={styles.listSurface}>
            {visibleChats.map((chat, idx) => (
              <StaggerReveal key={chat.requestId} index={idx}>
                <ScalePressable
                  pressedScale={MotionScalePress.cardPressedScale}
                  haptic="selection"
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/(worker)/chat',
                      params: { requestId: chat.requestId },
                    })
                  }
                  contentStyle={[
                    styles.chatRow,
                    chat.unreadCount > 0 && styles.chatRowUnread,
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`View ${chat.counterpartName} quick info`}
                    hitSlop={6}
                    onPress={(e) => {
                      e?.stopPropagation?.();
                      openClientQuickProfile(chat);
                    }}
                    style={({ pressed }) => [
                      styles.avatarSpacing,
                      pressed && styles.pressedFade,
                    ]}
                  >
                    <Avatar
                      name={chat.counterpartName}
                      source={
                        chat.counterpartAvatarUrl
                          ? { uri: chat.counterpartAvatarUrl }
                          : undefined
                      }
                      size="md"
                    />
                  </Pressable>

                  <View style={styles.chatInfo}>
                    <View style={styles.chatNameRow}>
                      <Text style={styles.chatName} numberOfLines={1}>
                        {chat.counterpartName}
                      </Text>
                      <Text style={styles.chatDate}>
                        {formatConversationTime(chat.updatedAt)}
                      </Text>
                    </View>

                    <View style={styles.metaRow}>
                      <Text style={styles.chatCategory} numberOfLines={1}>
                        {chat.categoryName} • {chat.serviceAddress}
                      </Text>
                      <StatusBadge
                        label={
                          SERVICE_REQUEST_STATUS_LABELS[chat.requestStatus] || chat.requestStatus
                        }
                        status={chat.requestStatus === 'completed' ? 'success' : 'accent'}
                        accentScheme="worker"
                        size="sm"
                      />
                    </View>

                    <View style={styles.previewRow}>
                      <Text
                        style={[
                          styles.chatLastMessage,
                          chat.unreadCount > 0 && styles.chatLastMessageUnread,
                        ]}
                        numberOfLines={1}
                      >
                        {chat.lastMessage
                          ? chat.lastMessage.body
                          : 'Tap to message your client about arrival & tools...'}
                      </Text>
                      {chat.unreadCount > 0 ? (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadBadgeText}>
                            {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                          </Text>
                        </View>
                      ) : (
                        <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                      )}
                    </View>
                  </View>
                </ScalePressable>
                {idx < visibleChats.length - 1 ? <Divider insetLeft={68} /> : null}
              </StaggerReveal>
            ))}
          </View>
        )}
      </ScrollView>

      <QuickProfileSheet
        visible={quickProfileTarget !== null}
        onClose={() => setQuickProfileTarget(null)}
        profile={quickProfileTarget?.profile ?? null}
        accentScheme="worker"
        onMessage={
          quickProfileTarget
            ? () => {
                const reqId = quickProfileTarget.requestId;
                setQuickProfileTarget(null);
                router.push({
                  pathname: '/(worker)/chat',
                  params: { requestId: reqId },
                });
              }
            : undefined
        }
        onDirections={
          quickProfileTarget
            ? () => {
                const { latitude, longitude } = quickProfileTarget.coords;
                setQuickProfileTarget(null);
                const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
                void Linking.openURL(url).catch(() => {});
              }
            : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: WorkerTheme.canvas,
  },
  header: {
    backgroundColor: WorkerTheme.surface,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: WorkerTheme.border,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  headerUnreadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: WorkerTheme.leadLight,
    borderWidth: 1,
    borderColor: WorkerTheme.leadBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  headerUnreadText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.leadAccent,
    fontVariant: ['tabular-nums'],
  },
  screenTitle: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  scrollList: {
    flexGrow: 1,
  },
  skeletonWrap: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  padWrap: {
    padding: Spacing.lg,
    paddingTop: Spacing.xl,
  },
  listSurface: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: WorkerTheme.surface,
    borderRadius: WorkerTheme.radiusCard,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    overflow: 'hidden',
    ...Shadows.subtle,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WorkerTheme.surface,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.md,
  },
  chatRowUnread: {
    backgroundColor: WorkerTheme.accentLight,
  },
  avatarSpacing: {
    marginRight: Spacing.md,
  },
  pressedFade: {
    opacity: 0.78,
  },
  chatInfo: {
    flex: 1,
    gap: 3,
  },
  chatNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  chatName: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  chatDate: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    fontVariant: ['tabular-nums'],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  chatCategory: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: WorkerTheme.accent,
    fontWeight: Typography.weights.semibold,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: 2,
  },
  chatLastMessage: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  chatLastMessageUnread: {
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semibold,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: WorkerTheme.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadBadgeText: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  },
});
