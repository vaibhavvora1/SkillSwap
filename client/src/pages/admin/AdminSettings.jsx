import { AdminCard, QueryState } from '../../components/admin/AdminUI';
import { useAdminSettings } from '../../features/admin/hooks';
import { formatCredits } from '../../lib/format';

export default function AdminSettings() {
  const settingsQuery = useAdminSettings();
  const s = settingsQuery.data;

  return (
    <QueryState query={settingsQuery} isEmpty={!s}>
      {s && (
        <div className="max-w-[720px] space-y-4">
          <AdminCard>
            <h2 className="font-display text-2xl text-ink">Credit &amp; session rules</h2>
            <p className="mt-1 text-sm text-ink-2">
              Read-only platform configuration returned by the API.
            </p>

            <dl className="mt-6 divide-y divide-border text-sm">
              <div className="flex justify-between py-3">
                <dt className="text-ink-2">Signup bonus (after email verification)</dt>
                <dd className="font-mono font-medium text-ink">
                  {formatCredits(s.signupBonusMinutes)} ({s.signupBonusMinutes} min)
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-ink-2">Daily earn cap per user</dt>
                <dd className="font-mono font-medium text-ink">
                  {formatCredits(s.dailyEarnCapMinutes)} ({s.dailyEarnCapMinutes} min)
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-ink-2">Allowed session durations</dt>
                <dd className="font-mono font-medium text-ink">
                  {s.sessionDurations.map((m) => `${m} min`).join(', ')}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-ink-2">Auto-complete window</dt>
                <dd className="font-mono font-medium text-ink">{s.autoCompleteHours} hours</dd>
              </div>
            </dl>
          </AdminCard>
        </div>
      )}
    </QueryState>
  );
}
