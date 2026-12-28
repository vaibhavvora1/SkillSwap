import { useRef } from 'react';
import { ArrowClockwise, ShieldWarning } from '@phosphor-icons/react';
import { formatCredits } from '../../lib/format';
import { gsap, useGSAP } from '../../lib/gsap';
import { DUR, EASE } from '../../lib/motion';
import { useReducedMotionPreference } from '../../lib/useReducedMotionPreference';

export function AdminCard({ children, className = '' }) {
  return (
    <div className={`rounded-[20px] border border-border bg-surface p-5 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

const STATUS_CLASSES = {
  active: 'bg-success-soft text-success',
  approved: 'bg-success-soft text-success',
  settled: 'bg-success-soft text-success',
  resolved: 'bg-success-soft text-success',
  suspended: 'bg-danger-soft text-danger',
  disputed: 'bg-danger-soft text-danger',
  open: 'bg-warning-soft text-warning',
  pending: 'bg-warning-soft text-warning',
  requested: 'bg-credit-soft text-credit-ink',
  scheduled: 'bg-credit-soft text-credit-ink',
  dismissed: 'bg-bg-subtle text-ink-2',
  cancelled: 'bg-bg-subtle text-ink-2',
  declined: 'bg-bg-subtle text-ink-2',
};

export function StatusChip({ status }) {
  const cls = STATUS_CLASSES[status] || 'bg-bg-subtle text-ink-2';
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium capitalize ${cls}`}>
      {status}
    </span>
  );
}

export function CreditChip({ minutes, title }) {
  return (
    <span
      title={title}
      className="inline-flex h-7 items-center rounded-full bg-credit-soft px-2.5 font-mono text-xs font-medium text-credit-ink"
    >
      {formatCredits(minutes)}
    </span>
  );
}

export function SkillChip({ label }) {
  return (
    <span className="inline-flex h-6 items-center rounded-full bg-brand-soft px-2.5 text-xs font-medium text-brand-ink">
      {label}
    </span>
  );
}

export function CountUpValue({ value, suffix = '', isCredits = false }) {
  const ref = useRef(null);
  const reduced = useReducedMotionPreference();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      const obj = { v: 0 };
      gsap.to(obj, {
        v: value,
        duration: DUR.slow,
        ease: EASE.out,
        onUpdate: () => {
          if (!ref.current) return;
          const rounded = Math.round(obj.v);
          ref.current.textContent = isCredits
            ? formatCredits(rounded)
            : `${rounded.toLocaleString()}${suffix}`;
        },
      });
    },
    { dependencies: [value, reduced, isCredits, suffix] },
  );

  const initialText = isCredits
    ? formatCredits(value)
    : `${Number(value).toLocaleString()}${suffix}`;

  return <span ref={ref}>{initialText}</span>;
}

export function QueryState({ query, isEmpty, emptyTitle = 'Nothing here yet', emptyBody, children }) {
  if (query.isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading content">
        {[1, 2, 3].map((k) => (
          <div key={k} className="h-14 animate-pulse rounded-md bg-bg-subtle motion-reduce:animate-none" />
        ))}
      </div>
    );
  }

  if (query.isError) {
    const isForbidden = query.error?.status === 403;
    return (
      <AdminCard className="py-10 text-center">
        <ShieldWarning size={32} className="mx-auto text-danger" aria-hidden="true" />
        <p className="mt-3 font-display text-2xl text-ink">
          {isForbidden ? 'No permission' : 'Unable to load data'}
        </p>
        <p className="mt-1 text-sm text-ink-2">
          {isForbidden
            ? 'Your account does not have permission to view this resource.'
            : query.error?.message || 'Please check your connection and try again.'}
        </p>
        {!isForbidden && (
          <button
            type="button"
            onClick={() => query.refetch()}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
          >
            <ArrowClockwise size={16} aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
      </AdminCard>
    );
  }

  if (isEmpty) {
    return (
      <AdminCard className="py-10 text-center">
        <p className="font-display text-2xl text-ink">{emptyTitle}</p>
        {emptyBody && <p className="mt-1 text-sm text-ink-2">{emptyBody}</p>}
      </AdminCard>
    );
  }

  return children;
}
