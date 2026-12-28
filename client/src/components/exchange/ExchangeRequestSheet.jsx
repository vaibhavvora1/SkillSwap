import { useEffect, useState } from 'react';
import { X } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';

function isMatchingSkill(first, second) {
  const normalize = (name = '') => name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  return normalize(first?.skillName) === normalize(second?.skillName);
}

export default function ExchangeRequestSheet({ offering, mySkills, requestType, onClose, onSent }) {
  const [targetSkills, setTargetSkills] = useState([]);
  const [loadingSkills, setLoadingSkills] = useState(true);
  const [offeredSkillId, setOfferedSkillId] = useState('');
  const [requestedSkillId, setRequestedSkillId] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const matchingSkill = mySkills.find((skill) => isMatchingSkill(skill, offering));

  useEffect(() => {
    let active = true;
    const targetSkillsRequest = requestType === 'will_teach'
      ? apiRequest(`/skills/offerings?ownerId=${encodeURIComponent(offering.userId)}&limit=50`)
      : Promise.resolve(null);
    targetSkillsRequest
      .then((response) => {
        if (active) setTargetSkills(response?.data?.items || []);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load this member’s skills.');
      })
      .finally(() => {
        if (active) setLoadingSkills(false);
      });
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [offering.userId, onClose, requestType]);

  const selectedOfferId = requestType === 'will_teach' ? matchingSkill?.id || '' : offeredSkillId;
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const body = {
        contextSkillId: offering.id,
        requestType,
        requestedSkillId: requestType === 'want_to_learn' ? offering.id : requestedSkillId,
        offeredSkillId: selectedOfferId,
        message: message.trim() || undefined,
      };
      const response = await apiRequest('/exchange-requests', { method: 'POST', body });
      onSent(response?.data?.request);
    } catch (err) {
      setError(err?.message || 'Unable to send your exchange request.');
    } finally {
      setSubmitting(false);
    }
  };

  const isReady = requestType === 'want_to_learn'
    ? Boolean(selectedOfferId)
    : Boolean(selectedOfferId && requestedSkillId);
  const ownerName = offering.teacherName || 'this member';

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(28,21,18,0.48)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="exchange-dialog-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[24px] border border-border bg-surface p-5 text-ink shadow-xl sm:rounded-[24px] sm:p-7"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-ink">
              {requestType === 'want_to_learn' ? 'Want to Learn' : 'I Will Teach'}
            </p>
            <h2 id="exchange-dialog-title" className="mt-1 font-display text-2xl">
              {requestType === 'want_to_learn' ? `Learn ${offering.skillName}` : `Teach ${offering.skillName}`}
            </h2>
            <p className="mt-1 text-sm text-ink-2">Propose a skill exchange with {ownerName}.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close request dialog" className="rounded-full p-2 text-ink-2 hover:bg-bg-subtle">
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-xl border border-border bg-bg-subtle p-4">
            <p className="text-xs font-medium text-ink-muted">Skill owner</p>
            <div className="mt-2 flex items-center gap-3">
              {offering.avatarUrl && <img src={offering.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />}
              <div>
                <p className="font-semibold">{ownerName}</p>
                <p className="text-sm text-ink-2">{offering.skillName} · {offering.category}</p>
                {offering.headline && <p className="text-xs text-ink-muted">{offering.headline}</p>}
              </div>
            </div>
          </div>

          {requestType === 'want_to_learn' ? (
            <label className="block text-sm font-medium">
              Skill you can teach in exchange
              <select required value={offeredSkillId} onChange={(event) => setOfferedSkillId(event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-border-input bg-bg px-3 text-sm">
                <option value="">Choose one of your active skills</option>
                {mySkills.map((skill) => <option key={skill.id} value={skill.id}>{skill.skillName}</option>)}
              </select>
            </label>
          ) : (
            <>
              <label className="block text-sm font-medium">
                Your teaching skill
                <select disabled value={selectedOfferId} className="mt-1.5 h-11 w-full rounded-lg border border-border-input bg-bg px-3 text-sm disabled:opacity-70">
                  <option value={selectedOfferId}>{matchingSkill?.skillName || 'Matching active listing required'}</option>
                </select>
              </label>
              <label className="block text-sm font-medium">
                Skill you want to learn from {ownerName}
                <select required value={requestedSkillId} onChange={(event) => setRequestedSkillId(event.target.value)} disabled={loadingSkills} className="mt-1.5 h-11 w-full rounded-lg border border-border-input bg-bg px-3 text-sm disabled:opacity-60">
                  <option value="">{loadingSkills ? 'Loading their skills…' : 'Choose one of their active skills'}</option>
                  {targetSkills.map((skill) => <option key={skill.id} value={skill.id}>{skill.skillName}</option>)}
                </select>
                <span className="mt-1 block text-xs text-ink-2">You’ll offer to teach the matching {offering.skillName} listing.</span>
              </label>
            </>
          )}

          {requestType === 'want_to_learn' && mySkills.length === 0 && (
            <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-ink">
              Add a skill you can teach before requesting an exchange. <Link to="/share-skills" onClick={onClose} className="font-semibold underline">Add a skill</Link>
            </p>
          )}
          {requestType === 'will_teach' && !matchingSkill && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              Add your own active {offering.skillName} listing before offering to teach it.
            </p>
          )}

          <label className="block text-sm font-medium">
            Introductory message <span className="font-normal text-ink-muted">(optional)</span>
            <textarea rows={3} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Share what you hope to exchange…" className="mt-1.5 w-full resize-y rounded-lg border border-border-input bg-bg p-3 text-sm" />
          </label>

          {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
          <button type="submit" disabled={submitting || !isReady || loadingSkills} className="inline-flex h-11 w-full items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60">
            {submitting ? 'Sending request…' : 'Send exchange request'}
          </button>
        </form>
      </section>
    </div>
  );
}
