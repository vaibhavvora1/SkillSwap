import { Link } from 'react-router-dom';

function formatTimestamp(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  return sameDay
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ConversationList({
  conversations,
  conversationId,
  loading,
  onlineUserIds = new Set(),
}) {
  return (
    <aside className="rounded-[20px] border border-border bg-surface p-4">
      <h1 className="px-2 font-display text-2xl text-ink">Messages</h1>
      {loading ? (
        <p className="mt-4 px-2 text-sm text-ink-2">Loading conversations...</p>
      ) : conversations.length === 0 ? (
        <div className="mt-4 rounded-xl border border-border bg-bg-subtle p-4 text-sm text-ink-2">
          <p>No conversations yet.</p>
          <Link to="/explore" className="mt-2 inline-block font-semibold text-brand hover:underline">
            Explore skills to start an exchange
          </Link>
        </div>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {conversations.map((conversation) => {
            const id = conversation.id || conversation._id;
            const active = id === conversationId;
            const otherUser = conversation.otherUser;
            const otherId = otherUser?.id ? String(otherUser.id) : '';
            const isOnline = otherId ? onlineUserIds.has(otherId) : false;
            const timestamp = formatTimestamp(conversation.lastMessage?.at || conversation.updatedAt);

            return (
              <li key={id}>
                <Link
                  to={`/messages/${id}`}
                  className={`flex items-center justify-between gap-3 rounded-xl px-3 py-3 transition-colors ${
                    active ? 'bg-brand-soft text-brand-ink' : 'hover:bg-bg-subtle'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="relative shrink-0">
                      {otherUser?.avatarUrl ? (
                        <img
                          src={otherUser.avatarUrl}
                          alt={otherUser.name || 'SkillSwap Member'}
                          className="h-10 w-10 rounded-full border border-border object-cover"
                        />
                      ) : (
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-bg-subtle text-xs font-bold text-ink">
                          {getInitials(otherUser?.name)}
                        </span>
                      )}
                      <span
                        title={isOnline ? 'Online' : 'Offline'}
                        aria-label={isOnline ? 'Online' : 'Offline'}
                        className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface ${
                          isOnline ? 'bg-success' : 'bg-ink-faint'
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">
                          {otherUser?.name || 'SkillSwap Member'}
                        </span>
                        {timestamp && (
                          <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                            {timestamp}
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 block truncate text-xs text-ink-2">
                        {conversation.lastMessage?.text || 'No messages yet'}
                      </span>
                      {conversation.exchange && (
                        <span className="mt-1 block truncate text-[10px] text-brand-ink">
                          Skill exchange
                        </span>
                      )}
                    </div>
                  </div>

                  {conversation.unread > 0 && (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 font-mono text-[11px] font-semibold text-on-brand">
                      {conversation.unread}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
