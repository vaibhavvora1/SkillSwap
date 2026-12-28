import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  CaretLeft,
  CaretRight,
  ChartLineUp,
  ClipboardText,
  Coins,
  Flag,
  GearSix,
  List,
  MagnifyingGlass,
  SignOut,
  SquaresFour,
  Tag,
  Users,
  X,
} from '@phosphor-icons/react';
import { useAdminStats, useAdminUsers } from '../../features/admin/hooks';
import { useAuthStore } from '../../store/authStore';
import AdminDialog from './AdminDialog';
import { ToastProvider } from './ToastProvider';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: SquaresFour, end: true },
  { to: '/admin/payments', label: 'Revenue & Payments', icon: ChartLineUp },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/credits', label: 'Credits', icon: Coins },
  { to: '/admin/skills', label: 'Skills', icon: Tag },
  { to: '/admin/sessions', label: 'Sessions', icon: CalendarCheck },
  { to: '/admin/reports', label: 'Reports', icon: Flag, badgeKey: 'openReports' },
  { to: '/admin/audit-log', label: 'Audit log', icon: ClipboardText },
  { to: '/admin/settings', label: 'Settings', icon: GearSix },
];

const TITLES = [
  { match: '/admin/users/', title: 'User Detail' },
  { match: '/admin/payments', title: 'Revenue & Payments' },
  { match: '/admin/users', title: 'Users' },
  { match: '/admin/credits', title: 'Credits' },
  { match: '/admin/skills', title: 'Skills' },
  { match: '/admin/sessions', title: 'Sessions' },
  { match: '/admin/reports', title: 'Reports' },
  { match: '/admin/audit-log', title: 'Audit Log' },
  { match: '/admin/settings', title: 'Settings' },
  { match: '/admin', title: 'Overview' },
];

function getPageTitle(pathname) {
  return TITLES.find((t) => pathname.startsWith(t.match))?.title || 'Admin';
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { data: stats } = useAdminStats();

  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const menuBtnRef = useRef(null);

  const openReports = stats?.openReports || 0;
  const pageTitle = getPageTitle(pathname);

  const searchResultsQuery = useAdminUsers({ q: searchQuery, limit: 6 });

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (!inInput && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderNavLinks = (isRail) => (
    <ul className="space-y-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end, badgeKey }) => {
        const badge = badgeKey === 'openReports' ? openReports : 0;
        return (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              title={isRail ? label : undefined}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:shadow-focus focus-visible:outline-none ${
                  isActive
                    ? 'border-l-2 border-brand bg-brand-soft text-brand-ink'
                    : 'text-ink-2 hover:bg-bg-subtle hover:text-ink'
                }`
              }
            >
              <Icon size={18} weight="regular" className="shrink-0" aria-hidden="true" />
              {!isRail && <span className="flex-1 truncate">{label}</span>}
              {!isRail && badge > 0 && (
                <span className="rounded-full bg-brand px-2 py-0.5 font-mono text-[11px] font-medium text-on-brand">
                  {badge}
                </span>
              )}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-bg text-ink">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex ${
            collapsed ? 'w-[72px]' : 'w-[260px]'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-border px-3">
            <Link to="/admin" className="flex items-center gap-2.5 overflow-hidden">
              <img src="/logo-mark.png" alt="" width="32" height="32" className="h-8 w-8 shrink-0" />
              {!collapsed && (
                <span className="truncate font-display text-xl text-ink">SkillSwap Admin</span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-bg-subtle hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
            >
              {collapsed ? <CaretRight size={16} /> : <CaretLeft size={16} />}
            </button>
          </div>

          <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto p-3">
            {renderNavLinks(collapsed)}
          </nav>

          <div className="border-t border-border p-3 text-xs">
            {!collapsed && (
              <p className="mb-2 truncate font-medium text-ink">{user?.name || 'Admin'}</p>
            )}
            <Link
              to="/"
              title={collapsed ? 'Back to site' : undefined}
              className="flex h-9 items-center gap-2.5 rounded-md px-2.5 text-ink-2 hover:bg-bg-subtle hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
            >
              <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
              {!collapsed && <span>Back to site</span>}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title={collapsed ? 'Log out' : undefined}
              className="mt-1 flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-ink-2 hover:bg-bg-subtle hover:text-danger focus-visible:shadow-focus focus-visible:outline-none"
            >
              <SignOut size={16} className="shrink-0" aria-hidden="true" />
              {!collapsed && <span>Log out</span>}
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div
            className="fixed inset-0 z-[70] flex bg-[rgba(28,21,18,0.45)] backdrop-blur-[8px] lg:hidden"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                setDrawerOpen(false);
                menuBtnRef.current?.focus();
              }
            }}
          >
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Admin navigation"
              className="flex h-full w-[260px] flex-col border-r border-border bg-surface"
            >
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <span className="font-display text-xl text-ink">SkillSwap Admin</span>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    menuBtnRef.current?.focus();
                  }}
                  aria-label="Close menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-ink"
                >
                  <X size={16} />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3">{renderNavLinks(false)}</nav>
              <div className="border-t border-border p-3 text-xs">
                <p className="mb-2 truncate font-medium text-ink">{user?.name || 'Admin'}</p>
                <Link to="/" className="flex h-9 items-center gap-2 px-2 text-ink-2 hover:text-ink">
                  <ArrowLeft size={16} /> <span>Back to site</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex h-9 w-full items-center gap-2 px-2 text-ink-2 hover:text-danger"
                >
                  <SignOut size={16} /> <span>Log out</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Shell */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 md:px-6">
            <div className="flex items-center gap-3">
              <button
                ref={menuBtnRef}
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open admin menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-ink lg:hidden"
              >
                <List size={20} />
              </button>
              <h1 className="font-display text-2xl tracking-[-0.01em] text-ink md:text-3xl">
                {pageTitle}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-xs text-ink-muted hover:border-brand focus-visible:shadow-focus focus-visible:outline-none"
              >
                <MagnifyingGlass size={16} aria-hidden="true" />
                <span className="hidden sm:inline">Search users...</span>
                <kbd className="hidden rounded bg-bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-2 sm:inline">
                  /
                </kbd>
              </button>

              <Link
                to="/admin/reports"
                aria-label={openReports > 0 ? `${openReports} open reports` : 'Reports'}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink-2 hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
              >
                <Bell size={18} aria-hidden="true" />
                {openReports > 0 && (
                  <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-brand" />
                )}
              </Link>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-6">
            <Outlet />
          </main>
        </div>

        {/* Global User Search Dialog */}
        <AdminDialog
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          title="Quick user search"
          description="Search by name or email to jump directly to a user profile."
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type name or email..."
            aria-label="Search users by name or email"
            className="h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:shadow-focus focus:outline-none"
          />
          <ul className="mt-4 max-h-64 divide-y divide-border overflow-y-auto">
            {(searchResultsQuery.data?.items || []).map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate(`/admin/users/${u.id}`);
                  }}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
                >
                  <div>
                    <p className="font-medium text-ink">{u.name}</p>
                    <p className="text-xs text-ink-muted">{u.email}</p>
                  </div>
                  <span className="font-mono text-xs text-credit-ink">{u.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </AdminDialog>
      </div>
    </ToastProvider>
  );
}
