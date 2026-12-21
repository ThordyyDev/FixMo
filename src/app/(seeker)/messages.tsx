import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { Avatar, EmptyState, ErrorMessage, SkeletonCard, StatusBadge } from '@/components';
import { useAuth } from '@/contexts/AuthContext';
import { getUserConversations, SERVICE_REQUEST_STATUS_LABELS, supabase } from '@/services';
import { ConversationSummary } from '@/types';

function formatConversationTime(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
      return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export default function SeekerMessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'active' | 'completed'>('active');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        const { data, error: fetchErr } = await getUserConversations(userId, 'seeker');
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
      .channel(`fixmo-seeker-inbox-list-${user.id}`)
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
              <View style={styles.headerUnreadDot} />
              <Text style={styles.headerUnreadText}>
                {totalUnread} Unread
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.pillRow}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'active' }}
            onPress={() => setActiveTab('active')}
            style={[
              styles.pillButton,
              activeTab === 'active' ? styles.pillButtonActive : styles.pillButtonInactive,
            ]}
          >
            <Text
              style={[
                styles.pillText,
                activeTab === 'active' ? styles.pillTextActive : styles.pillTextInactive,
              ]}
            >
              Active Jobs ({activeChats.length})
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'completed' }}
            onPress={() => setActiveTab('completed')}
            style={[
              styles.pillButton,
              activeTab === 'completed' ? styles.pillButtonActive : styles.pillButtonInactive,
            ]}
          >
            <Text
              style={[
                styles.pillText,
                activeTab === 'completed' ? styles.pillTextActive : styles.pillTextInactive,
              ]}
            >
              Completed ({completedChats.length})
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadConversations(true);
            }}
            tintColor={Colors.accent}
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
              iconName="chatbubble-ellipses-outline"
              title={activeTab === 'active' ? 'No Active Chats Yet' : 'No Past Conversations'}
              description={
                activeTab === 'active'
                  ? 'Once a verified Barangay Tinago worker accepts your service request, your live chat will appear here.'
                  : 'Conversations from your completed service requests will be archived here.'
              }
              actionText={activeTab === 'active' ? 'View My Requests' : undefined}
              onActionPress={
                activeTab === 'active' ? () => router.push('/(seeker)/requests') : undefined
              }
            />
          </View>
        ) : (
          visibleChats.map((chat) => (
            <Pressable
              key={chat.requestId}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(seeker)/chat',
                  params: { requestId: chat.requestId },
                })
              }
              style={({ pressed }) => [
                styles.chatRow,
                chat.unreadCount > 0 && styles.chatRowUnread,
                pressed && styles.chatRowPressed,
              ]}
            >
              <Avatar
                name={chat.counterpartName}
                size="lg"
                isVerified={chat.counterpartVerified}
                style={styles.avatarSpacing}
              />

              <View style={styles.chatInfo}>
                <View style={styles.chatNameRow}>
                  <Text style={styles.chatName} numberOfLines={1}>
                    {chat.counterpartName}
                  </Text>
                  <Text style={styles.chatDate}>{formatConversationTime(chat.updatedAt)}</Text>
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.chatCategory} numberOfLines={1}>
                    {chat.categoryName}
                  </Text>
                  <StatusBadge
                    label={SERVICE_REQUEST_STATUS_LABELS[chat.requestStatus] || chat.requestStatus}
                    status={chat.requestStatus === 'completed' ? 'success' : 'accent'}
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
                      : 'Tap to start coordinating with your worker...'}
                  </Text>
                  {chat.unreadCount > 0 ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>
                        Unread ({chat.unreadCount})
                      </Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                  )}
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  headerUnreadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  headerUnreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.error,
  },
  headerUnreadText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.errorDark,
  },
  chatRowUnread: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accentBorder,
  },
  screenTitle: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  pillRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  pillButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
  },
  pillButtonActive: {
    backgroundColor: Colors.accent,
  },
  pillButtonInactive: {
    backgroundColor: Colors.surfaceSecondary,
  },
  pillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  pillTextActive: {
    color: Colors.textInverse,
  },
  pillTextInactive: {
    color: Colors.textSecondary,
  },
  scrollList: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
    gap: Spacing.sm,
  },
  skeletonWrap: {
    gap: Spacing.sm,
  },
  padWrap: {
    paddingTop: Spacing.lg,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    ...Shadows.subtle,
  },
  chatRowPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  avatarSpacing: {
    marginRight: Spacing.md,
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
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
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
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadBadgeText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
});
