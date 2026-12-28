import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ExchangeRequestSheet from './ExchangeRequestSheet';

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function normalize(value = '') {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export default function SkillOfferingCard({ offering, user, mySkills, request, onRequested }) {
  const navigate = useNavigate();
  const [requestType, setRequestType] = useState(null);
  const isOwner = String(user?.id) === String(offering.userId);
  const matchingSkill = mySkills.find((skill) => normalize(skill.skillName) === normalize(offering.skillName));
  const locked = request?.status === 'pending';
  const closeRequest = useCallback(() => setRequestType(null), []);

  const openRequest = (type) => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!isOwner && !locked) setRequestType(type);
  };

  const handleRequested = (created) => {
    setRequestType(null);
    onRequested(created);
  };

  return (
    <article className="flex flex-col rounded-[20px] border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full bg-surface-pink px-3 py-1 text-[11px] font-semibold text-brand-ink">{offering.category}</span>
        <span className="text-xs text-ink-muted">{offering.preferredFormat}</span>
      </div>
      <h3 className="mt-3 font-display text-xl text-ink">{offering.skillName}</h3>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-2">{offering.description}</p>
      <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
        <span className="rounded-full border border-border px-2.5 py-1 text-ink-2">{offering.experienceLevel}</span>
        {offering.teachingExperience && <span className="rounded-full border border-border px-2.5 py-1 text-ink-2">{offering.teachingExperience}</span>}
        {offering.availableDays.slice(0, 3).map((day) => <span key={day} className="rounded-full border border-border px-2.5 py-1 text-ink-2">{day}</span>)}
        {offering.availableDays.length > 3 && <span className="px-1 py-1 text-ink-muted">+{offering.availableDays.length - 3}</span>}
      </div>
      <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
        {offering.avatarUrl ? (
          <img src={offering.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">{initials(offering.teacherName)}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{offering.teacherName}</p>
          {offering.headline && <p className="truncate text-xs text-ink-2">{offering.headline}</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link to={`/profiles/${offering.userId}`} className="text-xs font-semibold text-brand-ink hover:underline">View Profile</Link>
        <span className="text-[11px] text-ink-muted">Exchange: {offering.exchangeWant}</span>
      </div>
      {request && (
        <div className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-xs font-semibold text-brand-ink">
          Request {request.status}
          {request.status === 'accepted' && request.conversationId && (
            <Link to={`/messages/${request.conversationId}`} className="ml-2 underline">Start chat</Link>
          )}
        </div>
      )}
      {!request?.status || ['rejected', 'cancelled'].includes(request.status) ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" disabled={isOwner} onClick={() => openRequest('want_to_learn')} className="min-h-10 rounded-full bg-brand px-3 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50">
            Want to Learn
          </button>
          <button type="button" disabled={isOwner || !matchingSkill} title={!matchingSkill ? `Add an active ${offering.skillName} skill to teach` : undefined} onClick={() => openRequest('will_teach')} className="min-h-10 rounded-full border border-brand bg-surface px-3 text-xs font-semibold text-brand-ink hover:bg-brand-soft disabled:opacity-50">
            I Will Teach
          </button>
        </div>
      ) : null}
      {requestType && (
        <ExchangeRequestSheet
          offering={offering}
          mySkills={mySkills}
          requestType={requestType}
          onClose={closeRequest}
          onSent={handleRequested}
        />
      )}
    </article>
  );
}
