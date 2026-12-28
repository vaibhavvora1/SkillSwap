import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CaretDown, CaretUp, DownloadSimple, Funnel, MagnifyingGlass } from '@phosphor-icons/react';
import AdminDialog from '../../components/admin/AdminDialog';
import { AdminCard, CreditChip, QueryState, SkillChip, StatusChip } from '../../components/admin/AdminUI';
import { useToast } from '../../components/admin/toastContext';
import { fetchAdminUsers } from '../../features/admin/api';
import { useAdminUsers } from '../../features/admin/hooks';
import { formatDate, getInitials } from '../../lib/format';

const COLUMNS = [
  { key: 'email', label: 'Email', defaultVisible: true },
  { key: 'role', label: 'Role', defaultVisible: true },
  { key: 'status', label: 'Status', defaultVisible: true },
  { key: 'verified', label: 'Verified', defaultVisible: true },
  { key: 'credits', label: 'Credits', defaultVisible: true, sortField: 'credits' },
  { key: 'offered', label: 'Skills offered', defaultVisible: true },
  { key: 'wanted', label: 'Skills wanted', defaultVisible: true },
  { key: 'sessions', label: 'Taught / Learned', defaultVisible: true },
  { key: 'rating', label: 'Rating', defaultVisible: true, sortField: 'rating' },
  { key: 'joined', label: 'Joined', defaultVisible: true, sortField: 'joined' },
  { key: 'lastActive', label: 'Last active', defaultVisible: true, sortField: 'lastActive' },
];

export default function AdminUsers() {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [rawSearch, setRawSearch] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('all');
  const [verified, setVerified] = useState('all');
  const [role, setRole] = useState('all');
  const [noSkills, setNoSkills] = useState('all');
  const [minCredits, setMinCredits] = useState('');
  const [maxCredits, setMaxCredits] = useState('');
  const [sort, setSort] = useState('joined_desc');
  const [limit, setLimit] = useState(20);
  const [cursor, setCursor] = useState(undefined);
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState(() =>
    Object.fromEntries(COLUMNS.map((c) => [c.key, c.defaultVisible])),
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(rawSearch);
      setCursor(undefined);
    }, 300);
    return () => clearTimeout(t);
  }, [rawSearch]);

  const queryParams = {
    q: debouncedQ,
    status,
    verified,
    role,
    noSkills,
    minCredits,
    maxCredits,
    sort,
    limit,
    cursor,
  };
  const usersQuery = useAdminUsers(queryParams);
  const items = usersQuery.data?.items || [];

  const toggleSort = (field) => {
    setCursor(undefined);
    setSort((prev) => (prev === `${field}_desc` ? `${field}_asc` : `${field}_desc`));
  };

  const handleExportCsv = async () => {
    try {
      const data = await fetchAdminUsers({ ...queryParams, cursor: undefined, limit: 1000 });
      const rows = (data.items || []).slice(0, 1000);
      const header = ['Name', 'Email', 'Role', 'Status', 'Verified', 'AvailableMin', 'HeldMin', 'BalanceMin', 'Joined'];
      const csvLines = [
        header.join(','),
        ...rows.map((u) =>
          [
            `"${u.name.replace(/"/g, '""')}"`,
            `"${u.email.replace(/"/g, '""')}"`,
            u.role,
            u.status,
            u.emailVerified,
            u.wallet.available,
            u.wallet.held,
            u.wallet.balance,
            u.createdAt,
          ].join(','),
        ),
      ];
      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `skillswap-users-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setExportOpen(false);
      pushToast({ message: `Exported ${rows.length} user rows.` });
    } catch (err) {
      pushToast({ type: 'error', message: err.message || 'Export failed.' });
    }
  };

  const renderSkills = (list) => {
    if (!list.length) return <span className="text-xs text-ink-muted">None</span>;
    const shown = list.slice(0, 3);
    const extra = list.length - shown.length;
    return (
      <div className="flex flex-wrap gap-1">
        {shown.map((s) => (
          <SkillChip key={s.id} label={s.name} />
        ))}
        {extra > 0 && <span className="text-xs font-medium text-ink-muted">+{extra}</span>}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <MagnifyingGlass size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={rawSearch}
              onChange={(e) => setRawSearch(e.target.value)}
              placeholder="Search name or email..."
              aria-label="Search users"
              className="h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:shadow-focus focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setCursor(undefined); }}
            className="h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-xs text-ink"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>

          <select
            aria-label="Filter by verification"
            value={verified}
            onChange={(e) => { setVerified(e.target.value); setCursor(undefined); }}
            className="h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-xs text-ink"
          >
            <option value="all">All verified</option>
            <option value="true">Verified only</option>
            <option value="false">Unverified only</option>
          </select>

          <select
            aria-label="Filter by role"
            value={role}
            onChange={(e) => { setRole(e.target.value); setCursor(undefined); }}
            className="h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-xs text-ink"
          >
            <option value="all">All roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>

          <label className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-3 text-xs text-ink-2">
            <input
              type="checkbox"
              checked={noSkills === 'true'}
              onChange={(e) => { setNoSkills(e.target.checked ? 'true' : 'all'); setCursor(undefined); }}
              className="accent-brand"
            />
            <span>No skills offered</span>
          </label>

          <input
            type="number"
            placeholder="Min min"
            aria-label="Minimum available credit minutes"
            value={minCredits}
            onChange={(e) => { setMinCredits(e.target.value); setCursor(undefined); }}
            className="h-10 w-24 rounded-md border-[1.5px] border-border-input bg-surface px-2.5 text-xs text-ink"
          />
          <input
            type="number"
            placeholder="Max min"
            aria-label="Maximum available credit minutes"
            value={maxCredits}
            onChange={(e) => { setMaxCredits(e.target.value); setCursor(undefined); }}
            className="h-10 w-24 rounded-md border-[1.5px] border-border-input bg-surface px-2.5 text-xs text-ink"
          />

          <div className="relative">
            <button
              type="button"
              onClick={() => setColMenuOpen((o) => !o)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 text-xs font-medium text-ink hover:bg-bg-subtle"
            >
              <Funnel size={14} /> <span>Columns</span>
            </button>
            {colMenuOpen && (
              <div className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-border bg-surface p-2 shadow-md">
                {COLUMNS.map((c) => (
                  <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-ink hover:bg-bg-subtle">
                    <input
                      type="checkbox"
                      checked={visibleCols[c.key]}
                      onChange={(e) => setVisibleCols((p) => ({ ...p, [c.key]: e.target.checked }))}
                      className="accent-brand"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 text-xs font-medium text-ink hover:bg-bg-subtle"
          >
            <DownloadSimple size={15} /> <span>Export CSV</span>
          </button>
        </div>
      </AdminCard>

      <QueryState
        query={usersQuery}
        isEmpty={items.length === 0}
        emptyTitle="No matching users"
        emptyBody="Try adjusting your search or filter criteria."
      >
        <AdminCard className="overflow-hidden p-0">
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-20 bg-bg-subtle text-xs font-medium uppercase tracking-[0.04em] text-ink-muted">
                <tr>
                  <th scope="col" className="sticky left-0 z-30 bg-bg-subtle px-4 py-3">
                    <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 font-medium text-ink">
                      Name {sort.startsWith('name') && (sort.endsWith('asc') ? <CaretUp size={12} /> : <CaretDown size={12} />)}
                    </button>
                  </th>
                  {COLUMNS.filter((c) => visibleCols[c.key]).map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={
                        c.sortField && sort.startsWith(c.sortField)
                          ? sort.endsWith('asc')
                            ? 'ascending'
                            : 'descending'
                          : undefined
                      }
                      className="px-4 py-3 whitespace-nowrap"
                    >
                      {c.sortField ? (
                        <button type="button" onClick={() => toggleSort(c.sortField)} className="inline-flex items-center gap-1 font-medium text-ink">
                          {c.label}
                          {sort.startsWith(c.sortField) && (sort.endsWith('asc') ? <CaretUp size={12} /> : <CaretDown size={12} />)}
                        </button>
                      ) : (
                        c.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => navigate(`/admin/users/${u.id}`)}
                    className="cursor-pointer bg-surface transition-colors hover:bg-surface-hover"
                  >
                    <td className="sticky left-0 z-10 bg-surface px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-bg-subtle text-xs font-semibold text-ink">
                          {getInitials(u.name)}
                        </span>
                        <span className="font-medium text-ink">{u.name}</span>
                      </div>
                    </td>
                    {visibleCols.email && <td className="px-4 py-3 text-xs text-ink-2">{u.email}</td>}
                    {visibleCols.role && <td className="px-4 py-3 text-xs capitalize text-ink-2">{u.role}</td>}
                    {visibleCols.status && <td className="px-4 py-3"><StatusChip status={u.status} /></td>}
                    {visibleCols.verified && (
                      <td className="px-4 py-3 text-xs text-ink-2">{u.emailVerified ? 'Yes' : 'No'}</td>
                    )}
                    {visibleCols.credits && (
                      <td className="px-4 py-3">
                        <CreditChip
                          minutes={u.wallet.available}
                          title={`Balance: ${u.wallet.balance} min | Held: ${u.wallet.held} min`}
                        />
                      </td>
                    )}
                    {visibleCols.offered && <td className="px-4 py-3">{renderSkills(u.skills.offered)}</td>}
                    {visibleCols.wanted && <td className="px-4 py-3">{renderSkills(u.skills.wanted)}</td>}
                    {visibleCols.sessions && (
                      <td className="px-4 py-3 font-mono text-xs text-ink-2">
                        {u.stats.sessionsTaught} / {u.stats.sessionsLearned}
                      </td>
                    )}
                    {visibleCols.rating && (
                      <td className="px-4 py-3 font-mono text-xs text-ink-2">
                        {u.stats.ratingAvg} ({u.stats.ratingCount})
                      </td>
                    )}
                    {visibleCols.joined && <td className="px-4 py-3 text-xs text-ink-muted whitespace-nowrap">{formatDate(u.createdAt)}</td>}
                    {visibleCols.lastActive && <td className="px-4 py-3 text-xs text-ink-muted whitespace-nowrap">{formatDate(u.lastActiveAt)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-ink-2">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                aria-label="Rows per page"
                value={limit}
                onChange={(e) => { setLimit(Number(e.target.value)); setCursor(undefined); }}
                className="h-8 rounded border border-border-input bg-surface px-2"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!cursor}
                onClick={() => setCursor(undefined)}
                className="h-8 rounded-full border border-border-strong px-3 disabled:opacity-40"
              >
                First page
              </button>
              <button
                type="button"
                disabled={!usersQuery.data?.nextCursor}
                onClick={() => setCursor(usersQuery.data?.nextCursor || undefined)}
                className="h-8 rounded-full border border-border-strong px-3 disabled:opacity-40"
              >
                Next page
              </button>
            </div>
          </div>
        </AdminCard>
      </QueryState>

      <AdminDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export users CSV"
        description="This file contains personal data (names, emails, credit balances). Never share it publicly."
      >
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setExportOpen(false)}
            className="h-10 rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-brand-hover"
          >
            Confirm export
          </button>
        </div>
      </AdminDialog>
    </div>
  );
}
