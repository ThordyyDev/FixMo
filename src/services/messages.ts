import { supabase } from './supabase';
import { getSeekerServiceRequests, getWorkerServiceRequests } from './serviceRequests';
import { ChatMessage, ConversationSummary, ServiceRequestStatus } from '@/types';

export const CHAT_ACTIVE_STATUSES: ServiceRequestStatus[] = [
  'accepted',
  'on_the_way',
  'arrived',
  'in_service',
];

export const CHAT_VISIBLE_STATUSES: ServiceRequestStatus[] = [
  'accepted',
  'on_the_way',
  'arrived',
  'in_service',
  'completed',
];

export const isRequestChatWritable = (status?: ServiceRequestStatus | null): boolean => {
  if (!status) return false;
  return CHAT_ACTIVE_STATUSES.includes(status);
};

export const isRequestChatVisible = (status?: ServiceRequestStatus | null): boolean => {
  if (!status) return false;
  return CHAT_VISIBLE_STATUSES.includes(status);
};

/**
 * Loads all real conversations (accepted -> completed service requests) for a Seeker or Worker,
 * enriched with the latest message and unread count from public.messages.
 */
export const getUserConversations = async (
  userId: string,
  role: 'seeker' | 'worker'
): Promise<{ data: ConversationSummary[]; error: Error | null }> => {
  if (!userId) {
    return { data: [], error: new Error('Authentication required.') };
  }

  try {
    const reqRes =
      role === 'worker'
        ? await getWorkerServiceRequests(userId)
        : await getSeekerServiceRequests(userId);

    if (reqRes.error) {
      return { data: [], error: reqRes.error };
    }

    const eligibleRequests = (reqRes.data || []).filter((r) => isRequestChatVisible(r.status));
    if (eligibleRequests.length === 0) {
      return { data: [], error: null };
    }

    const requestIds = eligibleRequests.map((r) => r.id);

    // Fetch messages for all eligible requests in one query
    const { data: messagesRows, error: msgError } = await supabase
      .from('messages')
      .select('id, request_id, sender_id, body, created_at, read_at')
      .in('request_id', requestIds)
      .order('created_at', { ascending: true });

    if (msgError) {
      const lower = msgError.message.toLowerCase();
      if (lower.includes('relation') && lower.includes('messages')) {
        return {
          data: [],
          error: new Error(
            'Messages table not found. Please run migration 20261221130000_realtime_messages.sql in Supabase.'
          ),
        };
      }
      return { data: [], error: new Error(msgError.message) };
    }

    // Group messages by request_id
    const messagesByRequest = new Map<string, ChatMessage[]>();
    for (const row of (messagesRows || []) as ChatMessage[]) {
      const list = messagesByRequest.get(row.request_id) || [];
      list.push(row);
      messagesByRequest.set(row.request_id, list);
    }

    // For seeker view, also resolve worker display names from worker_discovery view
    const workerInfoMap = new Map<
      string,
      { full_name: string | null; username: string; avatar_url: string | null; verified: boolean }
    >();

    if (role === 'seeker') {
      const workerIds = Array.from(new Set(eligibleRequests.map((r) => r.worker_id)));
      const { data: workerRows } = await supabase
        .from('worker_discovery')
        .select('worker_id, username, full_name, avatar_url, verification_status')
        .in('worker_id', workerIds);

      for (const w of (workerRows || []) as any[]) {
        workerInfoMap.set(w.worker_id, {
          full_name: w.full_name ?? null,
          username: w.username || 'worker',
          avatar_url: w.avatar_url ?? null,
          verified: w.verification_status === 'verified',
        });
      }
    }

    const conversations: ConversationSummary[] = eligibleRequests.map((req) => {
      const msgs = messagesByRequest.get(req.id) || [];
      const lastMessage = msgs.length > 0 ? msgs[msgs.length - 1] : null;
      const unreadCount = msgs.filter((m) => m.sender_id !== userId && !m.read_at).length;

      if (role === 'worker') {
        const seekerName =
          req.seeker?.full_name || req.seeker?.username || 'Barangay Tinago Resident';
        return {
          requestId: req.id,
          requestStatus: req.status,
          categoryName: req.category?.name || 'Service Request',
          serviceAddress: req.service_address,
          description: req.description,
          counterpartId: req.seeker_id,
          counterpartName: seekerName,
          counterpartUsername: req.seeker?.username || 'resident',
          counterpartAvatarUrl: req.seeker?.avatar_url ?? null,
          counterpartVerified: false,
          lastMessage,
          unreadCount,
          updatedAt: lastMessage?.created_at || req.updated_at || req.created_at,
        };
      }

      const wInfo = workerInfoMap.get(req.worker_id);
      return {
        requestId: req.id,
        requestStatus: req.status,
        categoryName: req.category?.name || 'Service Request',
        serviceAddress: req.service_address,
        description: req.description,
        counterpartId: req.worker_id,
        counterpartName: wInfo?.full_name || wInfo?.username || 'Verified Worker',
        counterpartUsername: wInfo?.username || 'worker',
        counterpartAvatarUrl: wInfo?.avatar_url ?? null,
        counterpartVerified: wInfo?.verified ?? false,
        lastMessage,
        unreadCount,
        updatedAt: lastMessage?.created_at || req.updated_at || req.created_at,
      };
    });

    conversations.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    return { data: conversations, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to load conversations.';
    return { data: [], error: new Error(message) };
  }
};

/**
 * Fetches all messages for a single service request ordered oldest -> newest.
 */
export const getMessagesForRequest = async (
  requestId: string
): Promise<{ data: ChatMessage[]; error: Error | null }> => {
  if (!requestId) {
    return { data: [], error: new Error('Request ID is required.') };
  }

  try {
    const { data, error } = await supabase
      .from('messages')
      .select('id, request_id, sender_id, body, created_at, read_at')
      .eq('request_id', requestId)
      .order('created_at', { ascending: true });

    if (error) {
      return { data: [], error: new Error(error.message) };
    }

    return { data: (data as ChatMessage[]) || [], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to load messages.';
    return { data: [], error: new Error(message) };
  }
};

/**
 * Sends a chat message on an active service request.
 */
export const sendChatMessage = async (
  requestId: string,
  senderId: string,
  body: string
): Promise<{ data: ChatMessage | null; error: Error | null }> => {
  const trimmed = body.trim();
  if (!trimmed) {
    return { data: null, error: new Error('Message cannot be empty.') };
  }
  if (trimmed.length > 2000) {
    return { data: null, error: new Error('Message cannot exceed 2000 characters.') };
  }

  try {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        request_id: requestId,
        sender_id: senderId,
        body: trimmed,
      })
      .select('id, request_id, sender_id, body, created_at, read_at')
      .single();

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('row-level security') || msg.includes('permission denied')) {
        return {
          data: null,
          error: new Error('Messaging is only available while this job order is active.'),
        };
      }
      return { data: null, error: new Error(error.message) };
    }

    return { data: data as ChatMessage, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to send message.';
    return { data: null, error: new Error(message) };
  }
};

/**
 * Marks all incoming unread messages on a request as read.
 */
export const markRequestMessagesRead = async (
  requestId: string,
  currentUserId: string
): Promise<void> => {
  if (!requestId || !currentUserId) return;
  try {
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('request_id', requestId)
      .neq('sender_id', currentUserId)
      .is('read_at', null);
  } catch {
    // non-fatal
  }
};

export interface ChatThreadSubscription {
  sendTyping: (isTyping: boolean) => void;
  unsubscribe: () => void;
}

let chatSubSeq = 0;

/**
 * Subscribes to live INSERT + UPDATE (read receipts) and typing Broadcast events
 * on a specific service request's chat channel.
 */
export const subscribeToChatThread = (
  requestId: string,
  currentUserId: string,
  callbacks: {
    onNewMessage: (message: ChatMessage) => void;
    onMessageUpdated?: (message: ChatMessage) => void;
    onTypingChange?: (isTyping: boolean) => void;
  }
): ChatThreadSubscription => {
  const dbChannel = supabase
    .channel(`fixmo-chat-db-${requestId}-${++chatSubSeq}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `request_id=eq.${requestId}`,
      },
      (payload) => {
        if (payload.new) {
          callbacks.onNewMessage(payload.new as ChatMessage);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `request_id=eq.${requestId}`,
      },
      (payload) => {
        if (payload.new && callbacks.onMessageUpdated) {
          callbacks.onMessageUpdated(payload.new as ChatMessage);
        }
      }
    )
    .subscribe();

  const typingTopic = `fixmo-chat-typing-${requestId}`;
  const staleTypingChannels = supabase
    .getChannels()
    .filter((ch) => ch.topic === `realtime:${typingTopic}` || ch.topic === typingTopic);
  for (const stale of staleTypingChannels) {
    void supabase.removeChannel(stale);
  }

  const typingChannel = supabase
    .channel(typingTopic, {
      config: {
        broadcast: { self: false },
      },
    })
    .on('broadcast', { event: 'typing' }, (payload) => {
      const data = payload.payload as { userId?: string; isTyping?: boolean } | undefined;
      if (!data || data.userId === currentUserId) return;
      callbacks.onTypingChange?.(Boolean(data.isTyping));
    })
    .subscribe();

  return {
    sendTyping: (isTyping: boolean) => {
      void typingChannel.send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId: currentUserId, isTyping },
      });
    },
    unsubscribe: () => {
      void supabase.removeChannel(dbChannel);
      void supabase.removeChannel(typingChannel);
    },
  };
};

/**
 * Backwards-compatible wrapper for subscribing only to new INSERT messages.
 */
export const subscribeToRequestMessages = (
  requestId: string,
  onNewMessage: (message: ChatMessage) => void
): (() => void) => {
  const sub = subscribeToChatThread(requestId, '', { onNewMessage });
  return sub.unsubscribe;
};
