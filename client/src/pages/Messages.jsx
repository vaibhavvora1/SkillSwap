import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import ConversationList from '../components/chat/ConversationList';
import ConversationThread from '../components/chat/ConversationThread';
import { apiRequest } from '../lib/api';
import { getSocket } from '../lib/socket';
import { usePageMeta } from '../lib/usePageMeta';
import { useRealtimeChat } from '../hooks/useRealtimeChat';
import { useAuthStore } from '../store/authStore';

function mergeMessages(existing, incoming) {
  const map = new Map(existing.map((message) => [String(message._id || message.id), message]));
  for (const message of incoming) map.set(String(message._id || message.id), message);
  return Array.from(map.values()).sort(
    (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime(),
  );
}

function applyIncomingToConversations(list, message, currentUserId, activeConversationId) {
  const convId = String(message.conversationId);
  const idx = list.findIndex((item) => String(item.id || item._id) === convId);
  if (idx === -1) return null;

  const existing = list[idx];
  const isFromOther = String(message.senderId) !== String(currentUserId);
  const isActive = convId === String(activeConversationId || '');
  const updated = {
    ...existing,
    lastMessage: {
      text: message.text,
      at: message.createdAt,
      senderId: String(message.senderId),
    },
    unread: isFromOther && !isActive ? (existing.unread || 0) + 1 : isActive ? 0 : existing.unread || 0,
    updatedAt: message.createdAt,
  };
  return [updated, ...list.filter((_, i) => i !== idx)];
}

export default function Messages() {
  usePageMeta('Messages | SkillSwap');
  const { conversationId } = useParams();
  const me = useAuthStore((state) => state.user);
  const typingTimer = useRef(null);
  const activeConvRef = useRef(conversationId);
  const [conversations, setConversations] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [messages, setMessages] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [text, setText] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    activeConvRef.current = conversationId;
  }, [conversationId]);

  const loadConversations = useCallback(async () => {
    try {
      const result = await apiRequest('/conversations');
      setConversations(result?.data?.items || result?.data?.conversations || []);
    } catch (err) {
      setError(err?.message || 'Unable to load conversations.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadWallet = useCallback(async () => {
    try {
      const result = await apiRequest('/wallet/me');
      setWallet(result?.data?.wallet || null);
    } catch {
      // The chat remains usable when wallet details are temporarily unavailable.
    }
  }, []);

  const loadMessages = useCallback(async (id, { append = false, cursor = null } = {}) => {
    if (!id) return;
    if (!append) setLoadingThread(true);
    try {
      const query = cursor ? `?limit=40&cursor=${encodeURIComponent(cursor)}` : '?limit=40';
      const result = await apiRequest(`/conversations/${id}/messages${query}`);
      if (String(activeConvRef.current) !== String(id)) return;
      const incoming = result?.data?.items || result?.data?.messages || [];
      setNextCursor(result?.data?.nextCursor || null);
      setMessages((current) => mergeMessages(append ? current : [], append ? incoming : [...incoming, ...current]));
    } catch (err) {
      if (String(activeConvRef.current) === String(id)) {
        setError(err?.message || 'Unable to load messages.');
      }
    } finally {
      if (String(activeConvRef.current) === String(id)) {
        setLoadingThread(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void loadConversations(), 0);
    return () => clearTimeout(timer);
  }, [loadConversations]);

  useEffect(() => {
    if (!conversationId) {
      const timer = setTimeout(() => {
        setMessages([]);
        setNextCursor(null);
      }, 0);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setMessages([]);
      setNextCursor(null);
      setText('');
      setError('');
      void loadMessages(conversationId);
      apiRequest(`/conversations/${conversationId}/read`, { method: 'POST' })
        .then(() => {
          setConversations((current) =>
            current.map((item) =>
              String(item.id || item._id) === String(conversationId) ? { ...item, unread: 0 } : item,
            ),
          );
        })
        .catch((err) => setError(err?.message || 'Unable to mark messages as read.'));
    }, 0);
    return () => {
      clearTimeout(timer);
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, [conversationId, loadMessages]);

  useEffect(() => {
    const timer = setTimeout(() => void loadWallet(), 0);
    return () => clearTimeout(timer);
  }, [loadWallet]);

  useEffect(() => {
    const socket = getSocket();
    const syncPresence = () => {
      if (socket.connected) socket.emit('presence:sync');
    };
    const onWalletUpdated = (nextWallet) => {
      if (nextWallet && typeof nextWallet.balance === 'number') setWallet(nextWallet);
    };
    const onUserOnline = (payload) => {
      setOnlineUserIds((current) => {
        const next = new Set(current);
        if (payload?.userId) next.add(String(payload.userId));
        if (Array.isArray(payload?.userIds)) {
          for (const id of payload.userIds) next.add(String(id));
        }
        return next;
      });
    };
    const onUserOffline = (payload) => {
      if (!payload?.userId) return;
      setOnlineUserIds((current) => {
        const next = new Set(current);
        next.delete(String(payload.userId));
        return next;
      });
    };
    const onMessageReceived = ({ message }) => {
      if (!message) return;
      if (conversationId && String(message.conversationId) === String(conversationId)) {
        setMessages((current) => mergeMessages(current, [message]));
      }
      setConversations((current) => {
        const updated = applyIncomingToConversations(current, message, me?.id, conversationId);
        if (!updated) {
          void loadConversations();
          return current;
        }
        return updated;
      });
      if (
        conversationId &&
        String(message.conversationId) === String(conversationId) &&
        String(message.senderId) !== String(me?.id)
      ) {
        apiRequest(`/conversations/${conversationId}/read`, { method: 'POST' }).catch(() => {});
      }
    };
    const onSessionUpdated = () => void loadConversations();

    socket.on('connect', syncPresence);
    socket.on('user:online', onUserOnline);
    socket.on('user:offline', onUserOffline);
    socket.on('message:received', onMessageReceived);
    socket.on('session:updated', onSessionUpdated);
    socket.on('wallet:updated', onWalletUpdated);
    if (socket.connected) syncPresence();

    return () => {
      socket.off('connect', syncPresence);
      socket.off('user:online', onUserOnline);
      socket.off('user:offline', onUserOffline);
      socket.off('message:received', onMessageReceived);
      socket.off('session:updated', onSessionUpdated);
      socket.off('wallet:updated', onWalletUpdated);
    };
  }, [conversationId, loadConversations, loadWallet, me?.id]);

  const activeConversation = conversations.find((item) => item.id === conversationId || item._id === conversationId);
  const session = activeConversation?.session;
  const handleIncomingMessage = useCallback((message) => {
    if (!message || String(message.conversationId) !== String(activeConvRef.current || '')) return;
    setMessages((current) => mergeMessages(current, [message]));
  }, []);
  const refreshConversations = useCallback(() => void loadConversations(), [loadConversations]);
  const handleConnected = useCallback(() => {
    if (conversationId) void loadMessages(conversationId);
    void loadConversations();
    void loadWallet();
  }, [conversationId, loadConversations, loadMessages, loadWallet]);
  const handleSocketError = useCallback((message) => setError(message), []);
  const { otherTyping, otherOnline, sendTyping } = useRealtimeChat({
    conversationId,
    userId: me?.id,
    otherUserId: activeConversation?.otherUser?.id,
    onMessage: handleIncomingMessage,
    onRead: refreshConversations,
    onNotification: refreshConversations,
    onConnected: handleConnected,
    onError: handleSocketError,
  });

  const handleTextChange = (value) => {
    setText(value);
    sendTyping(Boolean(value.trim()));
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => sendTyping(false), 1200);
  };

  const handleSend = async (event) => {
    event.preventDefault();
    if (!conversationId || !text.trim() || sending) return;
    setError('');
    setSending(true);
    try {
      const clientMessageId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const result = await apiRequest(`/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: { text: text.trim(), clientMessageId },
      });
      if (result?.data?.message) {
        const saved = result.data.message;
        setMessages((current) => mergeMessages(current, [saved]));
        setConversations((current) =>
          applyIncomingToConversations(current, saved, me?.id, conversationId) || current,
        );
      }
      setText('');
      sendTyping(false);
    } catch (err) {
      setError(err?.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSessionAction = async (action, body = {}) => {
    if (!session || actionBusy) return;
    setActionBusy(true);
    setError('');
    try {
      await apiRequest(`/sessions/${session.id || session._id}/${action}`, { method: 'POST', body });
      await Promise.all([loadConversations(), loadWallet()]);
    } catch (err) {
      setError(err?.message || `Could not ${action} session.`);
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-72px)] bg-bg px-4 py-8 text-ink md:px-6">
      <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-[320px_1fr]">
        <ConversationList
          conversations={conversations}
          conversationId={conversationId}
          loading={loadingList}
          onlineUserIds={onlineUserIds}
        />
        <ConversationThread
          conversationId={conversationId}
          activeConversation={activeConversation}
          userId={me?.id}
          wallet={wallet}
          otherTyping={otherTyping}
          otherOnline={otherOnline || (activeConversation?.otherUser?.id ? onlineUserIds.has(String(activeConversation.otherUser.id)) : false)}
          messages={messages}
          loading={loadingThread}
          nextCursor={nextCursor}
          onLoadOlder={() => nextCursor && loadMessages(conversationId, { append: true, cursor: nextCursor })}
          onSend={handleSend}
          onTextChange={handleTextChange}
          text={text}
          sending={sending}
          error={error}
          sessionActionBusy={actionBusy}
          onSessionAction={handleSessionAction}
        />
      </div>
    </div>
  );
}
