import { useState } from 'react';
import { AdminCard } from './AdminUI';

export function SimpleLineChart({ title, data, valueKey = 'value', unit = '' }) {
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  const w = 320;
  const h = 120;
  const pad = 16;

  const points = data
    .map((d, i) => {
      const x = pad + (i * (w - pad * 2)) / Math.max(1, data.length - 1);
      const y = h - pad - ((d[valueKey] / max) * (h - pad * 2));
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <AdminCard>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="text-xs font-medium text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
        >
          {showTable ? 'Show chart' : 'Data table'}
        </button>
      </div>

      {showTable ? (
        <table className="mt-3 w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-ink-muted">
              <th scope="col" className="py-1.5 font-medium">Period</th>
              <th scope="col" className="py-1.5 text-right font-medium">Value</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-b border-border/60">
                <td className="py-1.5 text-ink-2">{d.label}</td>
                <td className="py-1.5 text-right font-mono text-ink">{d[valueKey]}{unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="mt-3">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full" role="img" aria-label={title}>
            <polyline
              fill="none"
              stroke="var(--brand)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
            />
            {data.map((d, i) => {
              const x = pad + (i * (w - pad * 2)) / Math.max(1, data.length - 1);
              const y = h - pad - ((d[valueKey] / max) * (h - pad * 2));
              return (
                <circle key={d.label} cx={x} cy={y} r="3.5" fill="var(--brand)" />
              );
            })}
          </svg>
          <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
            {data.map((d) => (
              <span key={d.label}>{d.label}</span>
            ))}
          </div>
        </div>
      )}
    </AdminCard>
  );
}

export function SimpleBarChart({ title, data, keys = ['earned', 'spent'] }) {
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(
    1,
    ...data.flatMap((d) => keys.map((k) => Number(d[k]) || 0)),
  );

  return (
    <AdminCard>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="text-xs font-medium text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
        >
          {showTable ? 'Show chart' : 'Data table'}
        </button>
      </div>

      {showTable ? (
        <table className="mt-3 w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-ink-muted">
              <th scope="col" className="py-1.5 font-medium">Label</th>
              {keys.map((k) => (
                <th key={k} scope="col" className="py-1.5 text-right font-medium capitalize">{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((d, idx) => (
              <tr key={d.label || d.status || idx} className="border-b border-border/60">
                <td className="py-1.5 text-ink-2 capitalize">{d.label || d.status}</td>
                {keys.map((k) => (
                  <td key={k} className="py-1.5 text-right font-mono text-ink">{d[k]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="mt-4 flex h-32 items-end gap-3" role="img" aria-label={title}>
          {data.map((d, idx) => (
            <div key={d.label || d.status || idx} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="flex h-24 w-full items-end justify-center gap-1">
                {keys.map((k, ki) => {
                  const pct = Math.max(6, Math.round(((Number(d[k]) || 0) / max) * 100));
                  return (
                    <div
                      key={k}
                      title={`${k}: ${d[k]}`}
                      style={{ height: `${pct}%` }}
                      className={`w-3 rounded-t ${ki === 0 ? 'bg-brand' : 'bg-credit'}`}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] text-ink-muted capitalize">{d.label || d.status}</span>
            </div>
          ))}
        </div>
      )}
    </AdminCard>
  );
}
