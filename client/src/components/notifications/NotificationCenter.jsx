import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowsLeftRight,
  Bell,
  CalendarCheck,
  ChatCircleText,
  Check,
  Clock,
  Coins,
} from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuthStore } from '../../store/authStore';

const LABELS = {
  SKILL_EXCHANGE_REQUESTED: 'New skill exchange request',
  SKILL_EXCHANGE_ACCEPTED: 'Your exchange was accepted',
  SKILL_EXCHANGE_REJECTED: 'Your exchange was declined',
  SKILL_EXCHANGE_CANCELLED: 'An exchange request was cancelled',
  SKILL_EXCHANGE_COMPLETION_CONFIRMATION: 'Confirm your exchange is complete',
  SKILL_EXCHANGE_COMPLETED: 'Your exchange is complete',
  CHAT_MESSAGE: 'New chat message',
  SESSION_REQUESTED: 'New session request',
  SESSION_SCHEDULED: 'Session scheduled',
  SESSION_DECLINED: 'Session request declined',
  SESSION_CANCELLED: 'Session cancelled',
  SESSION_COMPLETED: 'Session completed',
  SESSION_DISPUTED: 'Session marked as disputed',
  SESSION_REMINDER: 'Upcoming session reminder',
  WALLET_HELD: 'Credits reserved for session',
  WALLET_CREDITED: 'Credits added to your wallet',
  WALLET_DEBITED: 'Credits transferred for session',
  WALLET_REFUNDED: 'Reserved credits refunded',
};

function notificationIcon(type = '') {
  if (type === 'CHAT_MESSAGE') return ChatCircleText;
  if (type === 'SESSION_REMINDER') return Clock;
  if (type.startsWith('SESSION_')) return CalendarCheck;
  if (type.startsWith('WALLET_')) return Coins;
  if (type.startsWith('SKILL_EXCHANGE_')) return ArrowsLeftRight;
  return Bell;
}

function notificationSummary(notification) {
  const type = String(notification?.type || '');
  const data = notification?.data || {};
  if (type === 'CHAT_MESSAGE') return 'Open conversation to reply';
  if (type.startsWith('WALLET_') && data.amountMin) {
    return `${(Number(data.amountMin) / 60).toFixed(1)} h`;
  }
  if (type.startsWith('SESSION_') && data.startsAt) {
    const when = new Date(data.startsAt).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    const who = data.otherUserName ? ` with ${data.otherUserName}` : '';
    const dur = data.durationMin ? ` · ${data.durationMin} min` : '';
    return `${when}${who}${dur}`;
  }
  return '';
}

function notificationId(notification) {
  return String(notification.id || notification._id);
}

function destination(notification) {
  const conversationId = notification.data?.conversationId;
  if (notification.type === 'CHAT_MESSAGE' && conversationId) return `/messages/${conversationId}`;
  if (notification.type === 'SESSION_REQUESTED' && conversationId) return `/messages/${conversationId}`;
  if (notification.type?.startsWith('SESSION_')) return '/dashboard';
  if (notification.type?.startsWith('WALLET_')) return '/dashboard';
  if (notification.type?.startsWith('SKILL_EXCHANGE_')) return '/exchange-requests';
  return null;
}

export default function NotificationCenter() {
  const navigate = useNavigate();
  const authStatus = useAuthStore((state) => state.status);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const seenIds = useRef(new Set());

  const loadNotifications = useCallback(async () => {
    try {
      const result = await apiRequest('/notifications?limit=10');
      const nextItems = result?.data?.items || [];
      seenIds.current = new Set(nextItems.map(notificationId));
      setItems(nextItems);
      setUnread(result?.data?.unread || 0);
      setError('');
    } catch (err) {
      setError(err?.message || 'Unable to load notifications.');
    }
  }, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined;
    const timer = setTimeout(() => void loadNotifications(), 0);
    const socket = getSocket();
    const onNotification = ({ notification }) => {
      if (!notification) return;
      const id = notificationId(notification);
      if (seenIds.current.has(id)) return;
      seenIds.current.add(id);
      setItems((current) => [notification, ...current.filter((item) => notificationId(item) !== id)].slice(0, 10));
      setUnread((current) => current + (notification.readAt ? 0 : 1));
    };
    const onNotificationRead = () => void loadNotifications();
    socket.on('notification:new', onNotification);
    socket.on('notification:read', onNotificationRead);
    socket.on('connect', loadNotifications);
    return () => {
      clearTimeout(timer);
      socket.off('notification:new', onNotification);
      socket.off('notification:read', onNotificationRead);
      socket.off('connect', loadNotifications);
    };
  }, [authStatus, loadNotifications]);

  const handleSelect = async (notification) => {
    const id = notificationId(notification);
    if (!notification.readAt) {
      try {
        await apiRequest(`/notifications/${id}/read`, { method: 'POST' });
        setItems((current) => current.map((item) => (
          notificationId(item) === id ? { ...item, readAt: new Date().toISOString() } : item
        )));
        setUnread((current) => Math.max(0, current - 1));
      } catch (err) {
        setError(err?.message || 'Unable to mark this notification as read.');
        return;
      }
    }
    setOpen(false);
    const to = destination(notification);
    if (to) navigate(to);
  };

  const handleReadAll = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      setItems((current) => current.map((item) => ({ ...item, readAt: new Date().toISOString() })));
      setUnread(0);
      setError('');
    } catch (err) {
      setError(err?.message || 'Unable to mark notifications as read.');
    }
  };

  if (authStatus !== 'authenticated') return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-bg-subtle"
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-on-brand">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <section className="absolute right-0 top-12 z-[80] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-3 text-ink shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-2 pb-2">
            <h2 className="font-semibold">Notifications</h2>
            <button type="button" onClick={handleReadAll} disabled={!unread} className="text-xs font-semibold text-brand-ink disabled:opacity-50">
              Mark all read
            </button>
          </div>
          {error && <p role="alert" className="px-2 pt-2 text-xs text-danger">{error}</p>}
          {items.length === 0 ? (
            <p className="px-2 py-5 text-sm text-ink-2">You're all caught up.</p>
          ) : (
            <ul className="mt-1 max-h-80 space-y-1 overflow-y-auto">
              {items.map((item) => {
                const Icon = notificationIcon(item.type);
                const summary = notificationSummary(item);
                return (
                  <li key={notificationId(item)}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item)}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-2 py-2.5 text-left hover:bg-bg-subtle ${item.readAt ? '' : 'bg-brand-soft/50'}`}
                    >
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bg-subtle text-brand">
                        {item.readAt ? <Check size={14} className="text-ink-muted" /> : <Icon size={14} aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{LABELS[item.type] || 'SkillSwap notification'}</span>
                        {summary && <span className="mt-0.5 block truncate text-xs text-ink-2">{summary}</span>}
                        <span className="mt-0.5 block text-[11px] text-ink-muted">{new Date(item.createdAt).toLocaleString()}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
