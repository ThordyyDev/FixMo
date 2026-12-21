import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography } from '@/constants/theme';
import { ConfirmBottomSheet } from './ConfirmBottomSheet';
import { AppNotification } from '@/types';

export interface NotificationCenterSheetProps {
  visible: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onPressNotification: (notification: AppNotification) => void;
  onMarkAllRead: () => void;
}

const formatRelativeTime = (iso: string): string => {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  } catch {
    return '';
  }
};

const getNotifIcon = (
  type: AppNotification['type']
): { name: keyof typeof Ionicons.glyphMap; bg: string; fg: string } => {
  switch (type) {
    case 'review_received':
      return { name: 'star', bg: Colors.warningLight, fg: Colors.warning };
    case 'verification_update':
      return { name: 'shield-checkmark', bg: Colors.successLight, fg: Colors.success };
    case 'request_created':
      return { name: 'briefcase-outline', bg: Colors.accentLight, fg: Colors.accent };
    default:
      return { name: 'notifications-outline', bg: Colors.accentLight, fg: Colors.accent };
  }
};

export const NotificationCenterSheet: React.FC<NotificationCenterSheetProps> = ({
  visible,
  onClose,
  notifications,
  onPressNotification,
  onMarkAllRead,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const visibleItems =
    filter === 'unread' ? notifications.filter((n) => !n.read_at) : notifications;

  return (
    <ConfirmBottomSheet
      visible={visible}
      onClose={onClose}
      title="Notifications"
      subtitle={
        unreadCount > 0
          ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'} in Barangay Tinago`
          : 'You are all caught up'
      }
      iconName="notifications"
      iconTone="accent"
      cancelLabel="Close"
    >
      <View style={styles.controlsRow}>
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setFilter('all')}
            style={[styles.filterPill, filter === 'all' && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
              All ({notifications.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setFilter('unread')}
            style={[styles.filterPill, filter === 'unread' && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, filter === 'unread' && styles.filterTextActive]}>
              Unread ({unreadCount})
            </Text>
          </Pressable>
        </View>

        {unreadCount > 0 ? (
          <Pressable onPress={onMarkAllRead} hitSlop={8}>
            <Text style={styles.markAllText}>Mark all read</Text>
          </Pressable>
        ) : null}
      </View>

      {visibleItems.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="checkmark-circle-outline" size={28} color={Colors.success} />
          <Text style={styles.emptyTitle}>All Caught Up</Text>
          <Text style={styles.emptyDesc}>
            Booking status updates, reviews, and verification alerts will appear here automatically.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {visibleItems.slice(0, 15).map((item) => {
            const isUnread = !item.read_at;
            const icon = getNotifIcon(item.type);
            return (
              <Pressable
                key={item.id}
                onPress={() => onPressNotification(item)}
                style={({ pressed }) => [
                  styles.itemRow,
                  isUnread && styles.itemRowUnread,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: icon.bg }]}>
                  <Ionicons name={icon.name} size={16} color={icon.fg} />
                </View>
                <View style={styles.itemTextWrap}>
                  <View style={styles.itemHeaderRow}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.itemTime}>{formatRelativeTime(item.created_at)}</Text>
                  </View>
                  <Text style={styles.itemBody} numberOfLines={2}>
                    {item.body}
                  </Text>
                </View>
                {isUnread ? <View style={styles.unreadDot} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </ConfirmBottomSheet>
  );
};

const styles = StyleSheet.create({
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  filterPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceSecondary,
  },
  filterPillActive: {
    backgroundColor: Colors.accent,
  },
  filterText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: Colors.textInverse,
  },
  markAllText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.md,
    gap: 6,
  },
  emptyTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  emptyDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  list: {
    gap: Spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm + 2,
  },
  itemRowUnread: {
    backgroundColor: Colors.accentLight,
    borderColor: Colors.accentBorder,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTextWrap: {
    flex: 1,
  },
  itemHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  itemTitle: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  itemTime: {
    fontSize: 10,
    color: Colors.textTertiary,
  },
  itemBody: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accent,
    marginTop: 5,
  },
});
