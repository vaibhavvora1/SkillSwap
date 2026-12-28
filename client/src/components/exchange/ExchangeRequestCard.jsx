import { Link } from 'react-router-dom';

const STATUS_LABELS = {
  pending: 'Awaiting response',
  accepted: 'Accepted',
  rejected: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

export default function ExchangeRequestCard({ request, direction, userId, busy, onAction }) {
  const isIncoming = direction === 'received';
  const otherPerson = isIncoming ? request.sender : request.receiver;
  const confirmedByMe = request.completionConfirmedBy.includes(String(userId));
  const confirmedCount = request.completionConfirmedBy.length;

  return (
    <article className="rounded-[20px] border border-border bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {otherPerson.avatarUrl ? (
            <img src={otherPerson.avatarUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-ink">
              {otherPerson.name?.slice(0, 1).toUpperCase() || 'S'}
            </span>
          )}
          <div>
            <p className="font-semibold text-ink">{otherPerson.name}</p>
            <p className="text-xs text-ink-2">{request.requestType === 'want_to_learn' ? 'Want to Learn' : 'I Will Teach'} · {new Date(request.createdAt).toLocaleDateString()}</p>
          </div>
        </div>
        <span className="rounded-full bg-bg-subtle px-3 py-1 text-xs font-semibold capitalize text-ink-2">
          {STATUS_LABELS[request.status] || request.status}
        </span>
      </header>

      <div className="mt-4 rounded-xl bg-bg-subtle p-4 text-sm">
        <p><span className="font-semibold">{isIncoming ? `${otherPerson.name} offers to teach` : 'You offer to teach'}:</span> {request.offeredSkill?.skillName}</p>
        <p className="mt-1"><span className="font-semibold">{isIncoming ? 'They want to learn' : `${otherPerson.name} can teach`}:</span> {request.requestedSkill?.skillName}</p>
      </div>
      {request.message && <p className="mt-3 text-sm leading-relaxed text-ink-2">“{request.message}”</p>}
      {request.status === 'accepted' && (
        <p className="mt-3 text-xs text-ink-2">
          Completion confirmations: {confirmedCount}/2
          {confirmedByMe ? ' · You confirmed' : ''}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {isIncoming && request.status === 'pending' && (
          <>
            <button type="button" disabled={busy} onClick={() => onAction(request.id, 'accept')} className="h-10 rounded-full bg-brand px-5 text-xs font-semibold text-on-brand disabled:opacity-60">Accept</button>
            <button type="button" disabled={busy} onClick={() => onAction(request.id, 'reject')} className="h-10 rounded-full border border-border-strong px-5 text-xs font-semibold text-ink disabled:opacity-60">Decline</button>
          </>
        )}
        {!isIncoming && request.status === 'pending' && (
          <button type="button" disabled={busy} onClick={() => onAction(request.id, 'cancel')} className="h-10 rounded-full border border-border-strong px-5 text-xs font-semibold text-ink disabled:opacity-60">Cancel request</button>
        )}
        {request.status === 'accepted' && request.conversationId && (
          <Link to={`/messages/${request.conversationId}`} className="inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-on-brand">Start Chat</Link>
        )}
        {request.status === 'accepted' && !confirmedByMe && (
          <button type="button" disabled={busy} onClick={() => onAction(request.id, 'complete')} className="h-10 rounded-full border border-brand px-5 text-xs font-semibold text-brand-ink disabled:opacity-60">Confirm completed</button>
        )}
        {request.status === 'completed' && request.conversationId && (
          <Link to={`/messages/${request.conversationId}`} className="inline-flex h-10 items-center rounded-full border border-border-strong px-5 text-xs font-semibold text-ink">Open conversation</Link>
        )}
      </div>
    </article>
  );
}
