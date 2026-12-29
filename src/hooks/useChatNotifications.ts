import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { getUserConversations, supabase } from '@/services';
import { ChatMessage, ConversationSummary } from '@/types';

let inboxBannerSubSeq = 0;

export interface IncomingChatNotification {
  id: string;
  requestId: string;
  senderName: string;
  categoryName: string;
  body: string;
}

/**
 * Subscribes to live incoming messages strictly for the logged-in user's connected
 * service requests, maintaining a live unread badge count and an in-app notification banner.
 */
export const useChatNotifications = (role: 'seeker' | 'worker') => {
  const { user } = useAuth();
  const pathname = usePathname();
  const globalParams = useGlobalSearchParams<{ requestId?: string }>();

  const [unreadCount, setUnreadCount] = useState(0);
  const [notification, setNotification] = useState<IncomingChatNotification | null>(null);

  const conversationsRef = useRef<Map<string, ConversationSummary>>(new Map());
  const pathnameRef = useRef(pathname);
  const activeRequestIdRef = useRef(globalParams.requestId);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
    activeRequestIdRef.current =
      typeof globalParams.requestId === 'string' ? globalParams.requestId : undefined;
  }, [pathname, globalParams.requestId]);

  const dismissNotification = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    setNotification(null);
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!user?.id) {
      setUnreadCount(0);
      conversationsRef.current = new Map();
      return;
    }

    const { data, error } = await getUserConversations(user.id, role);
    if (error) return;

    const map = new Map<string, ConversationSummary>();
    let total = 0;
    for (const convo of data) {
      map.set(convo.requestId, convo);
      total += convo.unreadCount;
    }
    conversationsRef.current = map;
    setUnreadCount(total);
  }, [user, role]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshUnread();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshUnread]);

  // Re-sync unread count when navigating back from a chat screen or returning to foreground
  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshUnread();
    }, 150);
    return () => clearTimeout(timer);
  }, [pathname, refreshUnread]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshUnread();
      }
    });
    return () => subscription.remove();
  }, [refreshUnread]);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`fixmo-user-inbox-${role}-${user.id}-${++inboxBannerSubSeq}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        async (payload) => {
          const msg = payload.new as ChatMessage | undefined;
          if (!msg || msg.sender_id === user.id) return;

          // Ensure this message belongs strictly to one of the user's connected requests
          let convo = conversationsRef.current.get(msg.request_id);
          if (!convo) {
            await refreshUnread();
            convo = conversationsRef.current.get(msg.request_id);
          } else {
            void refreshUnread();
          }

          if (!convo) return;

          // Do not pop a toast if the user is already viewing this exact chat thread
          const isViewingThisChat =
            pathnameRef.current.endsWith('/chat') &&
            activeRequestIdRef.current === msg.request_id;

          if (isViewingThisChat) return;

          // Optimistically bump badge count right away so the tab badge is instant
          setUnreadCount((prev) => prev + 1);

          if (dismissTimerRef.current) {
            clearTimeout(dismissTimerRef.current);
          }

          setNotification({
            id: msg.id,
            requestId: msg.request_id,
            senderName: convo.counterpartName,
            categoryName: convo.categoryName,
            body: msg.body,
          });

          dismissTimerRef.current = setTimeout(() => {
            setNotification(null);
            dismissTimerRef.current = null;
          }, 4500);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
        },
        () => {
          void refreshUnread();
        }
      )
      .subscribe();

    return () => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }
      void supabase.removeChannel(channel);
    };
  }, [user, role, refreshUnread]);

  return {
    unreadCount,
    notification,
    dismissNotification,
    refreshUnread,
  };
};
