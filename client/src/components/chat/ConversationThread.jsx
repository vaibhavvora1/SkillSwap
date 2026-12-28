import { PaperPlaneRight } from '@phosphor-icons/react';
import ChatMessageList from './ChatMessageList';

export default function ConversationThread({
  conversationId,
  activeConversation,
  userId,
  wallet,
  otherTyping,
  otherOnline,
  messages,
  loading,
  nextCursor,
  onLoadOlder,
  onSend,
  onTextChange,
  text,
  sending,
  error,
  sessionActionBusy,
  onSessionAction,
}) {
  const session = activeConversation?.session;
  const exchange = activeConversation?.exchange;
  const isTeacher = session && String(session.teacherId) === String(userId);
  const ownConfirmationKey = isTeacher ? 'teacher' : 'learner';
  const ownConfirmed = Boolean(session?.confirmations?.[ownConfirmationKey]);
  const otherConfirmed = Boolean(session?.confirmations?.[isTeacher ? 'learner' : 'teacher']);

  if (!conversationId) {
    return (
      <section className="flex min-h-[540px] flex-col rounded-[20px] border border-border bg-surface">
        <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-ink-2">
          Select a conversation to view messages and manage your skill exchange.
        </div>
      </section>
    );
  }

  return (
    <section className="flex h-[calc(100vh-140px)] min-h-[540px] max-h-[760px] flex-col rounded-[20px] border border-border bg-surface">
      <header className="border-b border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">{activeConversation?.otherUser?.name || 'Conversation'}</h2>
            <p className="text-xs text-ink-2">{otherOnline ? 'Online' : 'Offline'}</p>
            {session && (
              <p className="text-xs text-ink-2">
                Session status: <span className="font-semibold capitalize text-ink">{session.status.replace('_', ' ')}</span> · {session.durationMin} min
              </p>
            )}
            {session && (
              <p className="mt-1 text-xs text-ink-2">
                {wallet ? `Available credits: ${wallet.available}` : 'Credit balance loading'} · 1 learner credit transfers to the tutor after both confirm.
              </p>
            )}
            {session && ['scheduled', 'in_progress', 'completed'].includes(session.status) && (
              <p className="mt-1 text-xs text-ink-2">
                Your confirmation: {ownConfirmed ? 'confirmed' : 'waiting'} · Partner: {otherConfirmed ? 'confirmed' : 'waiting'}
              </p>
            )}
            {exchange && (
              <p className="mt-1 text-xs text-ink-2">
                Exchange: {exchange.offeredSkill?.skillName} ↔ {exchange.requestedSkill?.skillName} · {exchange.status}
              </p>
            )}
          </div>
          {session && (
            <div className="flex flex-wrap gap-2">
              {session.status === 'requested' && isTeacher && (
                <>
                  <button type="button" disabled={sessionActionBusy} onClick={() => onSessionAction('accept')} className="h-9 rounded-full bg-brand px-4 text-xs font-semibold text-on-brand disabled:opacity-60">Accept</button>
                  <button type="button" disabled={sessionActionBusy} onClick={() => onSessionAction('decline')} className="h-9 rounded-full border border-border-strong bg-bg px-4 text-xs font-semibold text-ink disabled:opacity-60">Decline</button>
                </>
              )}
              {['requested', 'scheduled'].includes(session.status) && (
                <button type="button" disabled={sessionActionBusy} onClick={() => onSessionAction('cancel', { reason: 'Cancelled in chat' })} className="h-9 rounded-full border border-border-strong bg-bg px-4 text-xs font-semibold text-ink disabled:opacity-60">Cancel</button>
              )}
              {['scheduled', 'in_progress', 'completed'].includes(session.status) && (
                <button type="button" disabled={sessionActionBusy || ownConfirmed} onClick={() => onSessionAction('confirm')} className="h-9 rounded-full bg-brand px-4 text-xs font-semibold text-on-brand disabled:opacity-60">
                  {ownConfirmed ? 'Waiting for other confirmation' : 'Confirm completed'}
                </button>
              )}
              {session.status === 'settled' && <span className="self-center text-xs font-semibold text-brand-ink">Both confirmed · 1 credit settled</span>}
            </div>
          )}
        </div>
      </header>

      <ChatMessageList
        messages={messages}
        userId={userId}
        lastReadAtByOther={activeConversation?.lastReadAtByOther}
        loading={loading}
        nextCursor={nextCursor}
        onLoadOlder={onLoadOlder}
        otherTyping={otherTyping}
        otherName={activeConversation?.otherUser?.name}
      />
      {error && <div role="alert" className="mx-4 mb-2 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">{error}</div>}
      <form onSubmit={onSend} className="flex gap-2 border-t border-border p-4">
        <label htmlFor="chat-input" className="sr-only">Message</label>
        <input
          id="chat-input"
          type="text"
          maxLength={2000}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          placeholder="Write a message..."
          className="h-11 flex-1 rounded-full border border-border-input bg-bg px-4 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:shadow-focus focus:outline-none"
        />
        <button type="submit" disabled={sending || !text.trim()} aria-label={sending ? 'Sending message' : 'Send message'} className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60">
          <PaperPlaneRight size={18} aria-hidden="true" />
          {sending && <span>Sending...</span>}
        </button>
      </form>
    </section>
  );
}
