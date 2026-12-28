import { Link } from 'react-router-dom';
import { ArrowRight, WarningCircle } from '@phosphor-icons/react';
import { SimpleBarChart, SimpleLineChart } from '../../components/admin/AdminCharts';
import { AdminCard, CountUpValue, QueryState } from '../../components/admin/AdminUI';
import { useAdminStats } from '../../features/admin/hooks';

export default function AdminOverview() {
  const statsQuery = useAdminStats();
  const s = statsQuery.data;

  const statCards = s
    ? [
        { label: 'Total users', value: s.totalUsers },
        { label: 'New this week', value: s.newThisWeek },
        { label: 'Verified', value: s.verifiedPct, suffix: '%' },
        { label: 'Active (7 days)', value: s.activeLast7Days },
        { label: 'Credits in circulation', value: s.creditsInCirculation, isCredits: true },
        { label: 'Credits in escrow', value: s.creditsInEscrow, isCredits: true },
        { label: 'Sessions this week', value: s.sessionsThisWeek },
        { label: 'Open reports', value: s.openReports },
        { label: 'Open disputes', value: s.openDisputes },
      ]
    : [];

  return (
    <QueryState query={statsQuery} isEmpty={!s}>
      {s && (
        <div className="space-y-6">
          {/* Stat cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {statCards.map((item) => (
              <AdminCard key={item.label}>
                <p className="text-xs font-medium uppercase tracking-[0.06em] text-ink-muted">
                  {item.label}
                </p>
                <p className="mt-2 font-mono text-2xl font-medium text-ink">
                  <CountUpValue
                    value={item.value}
                    suffix={item.suffix || ''}
                    isCredits={Boolean(item.isCredits)}
                  />
                </p>
              </AdminCard>
            ))}
          </div>

          {/* Charts */}
          <div className="grid gap-4 lg:grid-cols-3">
            <SimpleLineChart title="Sign-ups (30 days)" data={s.signupsSeries} valueKey="value" />
            <SimpleBarChart title="Credits earned vs spent" data={s.creditsSeries} keys={['earned', 'spent']} />
            <SimpleBarChart title="Sessions by status" data={s.sessionsByStatus} keys={['count']} />
          </div>

          {/* Needs attention */}
          <AdminCard>
            <h2 className="font-display text-2xl text-ink">Needs attention</h2>
            {s.attention.length === 0 ? (
              <p className="mt-3 text-sm text-ink-2">No urgent items right now.</p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {s.attention.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={item.to}
                      className="flex items-center justify-between gap-4 py-3 hover:bg-bg-subtle/60 focus-visible:shadow-focus focus-visible:outline-none"
                    >
                      <div className="flex items-start gap-3">
                        <WarningCircle size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-medium text-ink">{item.title}</p>
                          <p className="text-xs text-ink-muted">{item.detail}</p>
                        </div>
                      </div>
                      <ArrowRight size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>
        </div>
      )}
    </QueryState>
  );
}
