import { useEffect, useRef } from 'react';

export default function ChatMessageList({
  messages,
  userId,
  lastReadAtByOther,
  loading,
  nextCursor,
  onLoadOlder,
  otherTyping,
  otherName,
}) {
  const bottomRef = useRef(null);
  const newestMessageId = messages.length ? String(messages[messages.length - 1]._id || messages[messages.length - 1].id) : '';
  const previousNewestId = useRef('');
  const lastOwnMessage = [...messages].reverse().find((message) => String(message.senderId) === String(userId));

  useEffect(() => {
    if (newestMessageId && newestMessageId !== previousNewestId.current) {
      bottomRef.current?.scrollIntoView({ block: 'end' });
    }
    previousNewestId.current = newestMessageId;
  }, [newestMessageId]);

  const readAt = lastReadAtByOther ? new Date(lastReadAtByOther).getTime() : 0;
  return (
    <div aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
      {nextCursor && (
        <div className="text-center">
          <button type="button" onClick={onLoadOlder} className="rounded-full border border-border px-3 py-1 text-xs text-ink-2 hover:bg-bg-subtle">
            Load older messages
          </button>
        </div>
      )}
      {loading && messages.length === 0 && <p className="text-sm text-ink-2">Loading messages...</p>}
      {!loading && messages.length === 0 && (
        <p className="py-8 text-center text-sm text-ink-2">
          No messages yet. Start a conversation and exchange your knowledge!
        </p>
      )}
      {messages.map((message) => {
        const senderId = typeof message.senderId === 'object' ? message.senderId?._id : message.senderId;
        const isMine = String(senderId) === String(userId);
        const isLastOwn = isMine && String(message._id || message.id) === String(lastOwnMessage?._id || lastOwnMessage?.id);
        const seen = isLastOwn && readAt >= new Date(message.createdAt).getTime();
        const senderLabel = isMine ? 'You' : (message.senderName || otherName || 'SkillSwap Member');
        return (
          <div key={message._id || message.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
            <span className="mb-1 px-1 text-[11px] font-medium text-ink-muted">{senderLabel}</span>
            <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${isMine ? 'bg-brand-soft text-brand-ink' : 'border border-border bg-bg text-ink'}`}>
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
              <p className={`mt-1 text-right text-[10px] ${isMine ? 'text-brand-ink/70' : 'text-ink-muted'}`}>
                {new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                {seen ? ' · Seen' : ''}
              </p>
            </div>
          </div>
        );
      })}
      {otherTyping && <p className="text-xs text-ink-muted">{otherName || 'They'} is typing…</p>}
      <div ref={bottomRef} />
    </div>
  );
}
