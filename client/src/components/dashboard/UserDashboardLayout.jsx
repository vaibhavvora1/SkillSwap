import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowsLeftRight,
  Bell,
  BookOpen,
  CaretLeft,
  CaretRight,
  ChalkboardTeacher,
  ChatCircle,
  Compass,
  Coins,
  GearSix,
  Lifebuoy,
  List,
  SignOut,
  Sparkle,
  SquaresFour,
  X,
} from '@phosphor-icons/react';
import { useAuthStore } from '../../store/authStore';

const NAV_GROUPS = [
  {
    title: 'MAIN',
    items: [
      { to: '/dashboard', label: 'Overview', icon: SquaresFour, end: true },
      { to: '/explore', label: 'Explore Skills', icon: Compass },
      { to: '/share-skills', label: 'My Skills', icon: Sparkle },
      { to: '/dashboard/learning', label: 'My Learning', icon: BookOpen },
      { to: '/dashboard/teaching', label: 'My Teaching', icon: ChalkboardTeacher },
      { to: '/dashboard/billing', label: 'Credits & Billing', icon: Coins },
      { to: '/exchange-requests', label: 'Skill Exchange', icon: ArrowsLeftRight },
    ],
  },
  {
    title: 'ACTIVITY',
    items: [
      { to: '/messages', label: 'Messages / Chat', icon: ChatCircle },
      { to: '/dashboard/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    title: 'ACCOUNT',
    items: [
      { to: '/dashboard/settings', label: 'Profile & Settings', icon: GearSix },
      { to: '/support', label: 'Help & Support', icon: Lifebuoy },
    ],
  },
];

const TITLES = [
  { match: '/dashboard/billing', title: 'Credits & Billing' },
  { match: '/dashboard/learning', title: 'My Learning' },
  { match: '/dashboard/teaching', title: 'My Teaching' },
  { match: '/dashboard/notifications', title: 'Notifications' },
  { match: '/dashboard/settings', title: 'Profile & Settings' },
  { match: '/dashboard', title: 'Dashboard' },
];

export default function UserDashboardLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuBtnRef = useRef(null);

  const pageTitle = TITLES.find((t) => pathname.startsWith(t.match))?.title || 'Dashboard';

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && drawerOpen) {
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

  const renderGroups = (isRail) => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          {!isRail && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-ink-muted">
              {group.title}
            </p>
          )}
          <ul className="space-y-1">
            {group.items.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  title={isRail ? label : undefined}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:shadow-focus focus-visible:outline-none ${
                      isActive
                        ? 'border-l-2 border-brand bg-brand-soft text-brand-ink'
                        : 'text-ink-2 hover:bg-bg-subtle hover:text-ink'
                    }`
                  }
                >
                  <Icon size={18} weight="regular" className="shrink-0" aria-hidden="true" />
                  {!isRail && <span className="truncate">{label}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-3">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <img src="/logo-mark.png" alt="" width="32" height="32" className="h-8 w-8 shrink-0" />
            {!collapsed && <span className="truncate font-display text-xl text-ink">SkillSwap</span>}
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

        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto p-3">
          {renderGroups(collapsed)}
        </nav>

        <div className="border-t border-border p-3 text-xs">
          {!collapsed && <p className="mb-2 truncate font-medium text-ink">{user?.name || 'Member'}</p>}
          <Link
            to="/"
            title={collapsed ? 'Back to site' : undefined}
            className="flex h-9 items-center gap-2.5 rounded-md px-2.5 text-ink-2 hover:bg-bg-subtle hover:text-ink"
          >
            <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
            {!collapsed && <span>Back to site</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Log out' : undefined}
            className="mt-1 flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-ink-2 hover:bg-bg-subtle hover:text-danger"
          >
            <SignOut size={16} className="shrink-0" aria-hidden="true" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[70] flex bg-[rgba(28,21,18,0.45)] backdrop-blur-[6px] lg:hidden"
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
            aria-label="Workspace navigation"
            className="flex h-full w-[260px] flex-col border-r border-border bg-surface"
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="font-display text-xl text-ink">SkillSwap</span>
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
            <nav className="flex-1 overflow-y-auto p-3">{renderGroups(false)}</nav>
            <div className="border-t border-border p-3 text-xs">
              <p className="mb-2 truncate font-medium text-ink">{user?.name || 'Member'}</p>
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

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open workspace menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-ink lg:hidden"
            >
              <List size={20} />
            </button>
            <h1 className="font-display text-2xl text-ink">{pageTitle}</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard/notifications"
              aria-label="Notifications"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-bg text-ink-2 hover:text-brand"
            >
              <Bell size={18} />
            </Link>
            <Link
              to="/dashboard/settings"
              className="inline-flex h-9 items-center rounded-full border border-border bg-bg px-3.5 text-xs font-semibold text-ink hover:bg-bg-subtle"
            >
              {user?.name?.split(' ')[0] || 'Account'}
            </Link>
          </div>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
