import { WarningCircle } from '@phosphor-icons/react';

export default function FormAlert({ title, items = [] }) {
  if (!title && items.length === 0) return null;

  return (
    <div
      role="alert"
      className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
    >
      <div className="flex items-start gap-2.5">
        <WarningCircle size={18} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          {title && <p className="font-semibold">{title}</p>}
          {items.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
              {items.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
