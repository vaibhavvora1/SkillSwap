import { useEffect, useRef } from 'react';
import { X } from '@phosphor-icons/react';
import { gsap, useGSAP } from '../../lib/gsap';
import { DIST, DUR, EASE } from '../../lib/motion';
import { useReducedMotionPreference } from '../../lib/useReducedMotionPreference';

export default function AdminDialog({ open, onClose, title, description, children }) {
  const panelRef = useRef(null);
  const previousFocusRef = useRef(null);
  const reduced = useReducedMotionPreference();

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(() => {
      const firstInput = panelRef.current?.querySelector('input, textarea, select, button');
      firstInput?.focus();
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  useGSAP(
    () => {
      if (!open || reduced || !panelRef.current) return;
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: DIST.sm },
        { opacity: 1, y: 0, duration: DUR.fast, ease: EASE.out, clearProps: 'transform,opacity' },
      );
    },
    { dependencies: [open, reduced] },
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(28,21,18,0.45)] p-4 backdrop-blur-[8px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-dialog-title"
        className="w-full max-w-[480px] rounded-[28px] border border-border bg-surface p-6 shadow-lg"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="admin-dialog-title" className="font-display text-2xl text-ink">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink-2 hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
