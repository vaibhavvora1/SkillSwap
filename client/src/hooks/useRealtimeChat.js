import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '../lib/socket';

export function useRealtimeChat({
  conversationId,
  userId,
  otherUserId,
  onMessage,
  onRead,
  onNotification,
  onConnected,
  onError,
}) {
  const callbacks = useRef({});
  const [typingState, setTypingState] = useState({ conversationId: null, value: false });
  const [presenceState, setPresenceState] = useState({ conversationId: null, value: false });
  const otherTyping = String(typingState.conversationId) === String(conversationId) && typingState.value;
  const otherOnline = String(presenceState.conversationId) === String(conversationId) && presenceState.value;

  useEffect(() => {
    callbacks.current = { onMessage, onRead, onNotification, onConnected, onError };
  }, [onMessage, onRead, onNotification, onConnected, onError]);

  useEffect(() => {
    if (!conversationId) return undefined;
    const socket = getSocket();
    const join = () => {
      socket.emit('chat:join', { conversationId }, (ack) => {
        if (!ack?.ok) callbacks.current.onError?.('Unable to join this conversation.');
        else callbacks.current.onConnected?.();
      });
    };
    const handleMessage = ({ message }) => {
      if (String(message?.conversationId) === String(conversationId)) callbacks.current.onMessage?.(message);
    };
    const handleRead = (receipt) => {
      if (!receipt?.conversationId || String(receipt.conversationId) === String(conversationId)) {
        callbacks.current.onRead?.(receipt);
      }
    };
    const handleTyping = (event) => {
      if (String(event?.conversationId) === String(conversationId) && String(event.userId) !== String(userId)) {
        setTypingState({ conversationId, value: Boolean(event.isTyping) });
      }
    };
    const handlePresence = (event) => {
      const presence = event?.users?.find((item) => String(item.userId) === String(otherUserId));
      if (presence) setPresenceState({ conversationId, value: Boolean(presence.online) });
      if (otherUserId && String(event?.userId) === String(otherUserId)) {
        setPresenceState({ conversationId, value: Boolean(event.online) });
      }
    };
    const handleNotification = ({ notification }) => {
      if (notification?.type === 'CHAT_MESSAGE') callbacks.current.onNotification?.(notification);
    };
    const handleSocketError = (event) => callbacks.current.onError?.(event?.message || 'Chat connection error.');

    socket.on('connect', join);
    socket.on('chat:message', handleMessage);
    socket.on('chat:read', handleRead);
    socket.on('chat:typing', handleTyping);
    socket.on('chat:presence', handlePresence);
    socket.on('notification:new', handleNotification);
    socket.on('chat:error', handleSocketError);
    if (socket.connected) join();
    return () => {
      socket.off('connect', join);
      socket.off('chat:message', handleMessage);
      socket.off('chat:read', handleRead);
      socket.off('chat:typing', handleTyping);
      socket.off('chat:presence', handlePresence);
      socket.off('notification:new', handleNotification);
      socket.off('chat:error', handleSocketError);
    };
  }, [conversationId, userId, otherUserId]);

  const sendTyping = useCallback((isTyping) => {
    if (conversationId && getSocket().connected) {
      getSocket().emit('chat:typing', { conversationId, isTyping });
    }
  }, [conversationId]);

  return { otherTyping, otherOnline, sendTyping };
}
