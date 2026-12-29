import { supabase } from './supabase';
import { AppNotification } from '@/types';

/**
 * Loads the logged-in user's persistent notifications ordered newest first.
 */
export const getUserNotifications = async (
  userId: string
): Promise<{ data: AppNotification[]; error: Error | null }> => {
  if (!userId) return { data: [], error: null };

  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, user_id, type, title, body, request_id, read_at, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(40);

    if (error) {
      return { data: [], error: new Error(error.message) };
    }

    return { data: (data as AppNotification[]) || [], error: null };
  } catch (err: unknown) {
    return {
      data: [],
      error: new Error(err instanceof Error ? err.message : 'Unable to load notifications.'),
    };
  }
};

/**
 * Marks a single notification as read.
 */
export const markNotificationRead = async (notificationId: string): Promise<void> => {
  if (!notificationId) return;
  try {
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .is('read_at', null);
  } catch {
    // non-fatal
  }
};

/**
 * Marks all unread notifications for the logged-in user as read.
 */
export const markAllNotificationsRead = async (userId: string): Promise<void> => {
  if (!userId) return;
  try {
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);
  } catch {
    // non-fatal
  }
};

let notifSubSeq = 0;

/**
 * Subscribes to live INSERT/UPDATE events on public.notifications for a user.
 */
export const subscribeToUserNotifications = (
  userId: string,
  onChange: () => void
): (() => void) => {
  const channel = supabase
    .channel(`fixmo-notifs-${userId}-${++notifSubSeq}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
};
