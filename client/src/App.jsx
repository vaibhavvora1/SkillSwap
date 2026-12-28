import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import GuestOnly from './components/auth/GuestOnly';
import RequireAuth from './components/auth/RequireAuth';
import RequireAdmin from './components/admin/RequireAdmin';
import UserDashboardLayout from './components/dashboard/UserDashboardLayout';
import AppLayout from './components/layout/AppLayout';
import LandingPage from './pages/LandingPage';
import { initLenis, destroyLenis, getLenis } from './lib/lenis';
import { ScrollTrigger } from './lib/gsap';
import { refreshSession } from './lib/api';
import { getSocket } from './lib/socket';
import { useAuthStore } from './store/authStore';

const About = lazy(() => import('./pages/About'));
const Explore = lazy(() => import('./pages/Explore'));
const PublicProfile = lazy(() => import('./pages/PublicProfile'));
const SkillDetail = lazy(() => import('./pages/SkillDetail'));
const Messages = lazy(() => import('./pages/Messages'));
const ExchangeRequests = lazy(() => import('./pages/ExchangeRequests'));
const BecomeMentor = lazy(() => import('./pages/BecomeMentor'));
const ShareSkills = lazy(() => import('./pages/ShareSkills'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const CommunityPage = lazy(() => import('./pages/CommunityPage'));
const ResourcesPage = lazy(() => import('./pages/ResourcesPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const Contact = lazy(() => import('./pages/Contact'));
const Auth = lazy(() => import('./pages/Auth'));
const CheckEmail = lazy(() => import('./pages/CheckEmail'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const BillingPage = lazy(() => import('./pages/BillingPage'));
const MyLearningPage = lazy(() =>
  import('./pages/DashboardSection').then((m) => ({ default: m.MyLearningPage })),
);
const MyTeachingPage = lazy(() =>
  import('./pages/DashboardSection').then((m) => ({ default: m.MyTeachingPage })),
);
const NotificationsPage = lazy(() =>
  import('./pages/DashboardSection').then((m) => ({ default: m.NotificationsPage })),
);
const ProfileSettingsPage = lazy(() =>
  import('./pages/DashboardSection').then((m) => ({ default: m.ProfileSettingsPage })),
);
const InfoPage = lazy(() => import('./pages/InfoPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Lazy-loaded admin shell and pages (never fetched for non-admins)
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminUserDetail = lazy(() => import('./pages/admin/AdminUserDetail'));
const AdminCredits = lazy(() => import('./pages/admin/AdminCredits'));
const AdminSkills = lazy(() => import('./pages/admin/AdminSkills'));
const AdminSessions = lazy(() => import('./pages/admin/AdminSessions'));
const AdminReports = lazy(() => import('./pages/admin/AdminReports'));
const AdminAuditLog = lazy(() => import('./pages/admin/AdminAuditLog'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminPayments = lazy(() => import('./pages/admin/AdminPayments'));

function ScrollHandler() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    initLenis();
    return () => destroyLenis();
  }, []);

  useEffect(() => {
    const lenis = getLenis();
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        if (lenis) lenis.scrollTo(target, { offset: -72 });
        else target.scrollIntoView({ behavior: 'auto' });
        const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
        return () => cancelAnimationFrame(raf);
      }
    }

    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);

    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(raf);
  }, [pathname, hash]);

  return null;
}

export default function App() {
  const status = useAuthStore((s) => s.status);
  const userId = useAuthStore((s) => s.user?.id);
  const bootstrapAuth = useAuthStore((s) => s.bootstrapAuth);

  useEffect(() => {
    if (status === 'idle') bootstrapAuth();
  }, [status, bootstrapAuth]);

  useEffect(() => {
    if (status !== 'authenticated' || !userId) return undefined;
    const socket = getSocket();
    let active = true;
    const onExpired = async () => {
      if (await refreshSession()) {
        if (active) socket.connect();
        return;
      }
      if (active) useAuthStore.setState({ user: null, status: 'unauthenticated' });
    };
    socket.on('auth:expired', onExpired);
    socket.connect();
    return () => {
      active = false;
      socket.off('auth:expired', onExpired);
      socket.disconnect();
    };
  }, [status, userId]);

  return (
    <>
      <ScrollHandler />
      <Suspense fallback={<div className="min-h-screen bg-bg" />}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/profiles/:id" element={<PublicProfile />} />
            <Route path="/become-a-mentor" element={<BecomeMentor />} />
            <Route path="/share-skills" element={<ShareSkills />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<Auth mode="login" />} />
              <Route path="/signup" element={<Auth mode="signup" />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route path="/check-email" element={<CheckEmail />} />
              <Route path="/skills/:id" element={<SkillDetail />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/messages/:conversationId" element={<Messages />} />
              <Route path="/exchange-requests" element={<ExchangeRequests />} />
            </Route>
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/help" element={<InfoPage pageKey="help" />} />
            <Route path="/safety" element={<InfoPage pageKey="safety" />} />
            <Route path="/community-guidelines" element={<InfoPage pageKey="community-guidelines" />} />
            <Route path="/privacy" element={<InfoPage pageKey="privacy" />} />
            <Route path="/terms" element={<InfoPage pageKey="terms" />} />
            <Route path="/cookies" element={<InfoPage pageKey="cookies" />} />
            <Route path="/accessibility" element={<InfoPage pageKey="accessibility" />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route path="/dashboard" element={<UserDashboardLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="learning" element={<MyLearningPage />} />
              <Route path="teaching" element={<MyTeachingPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<ProfileSettingsPage />} />
            </Route>
          </Route>

          <Route path="/admin" element={<RequireAdmin />}>
            <Route element={<AdminLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="users/:id" element={<AdminUserDetail />} />
              <Route path="credits" element={<AdminCredits />} />
              <Route path="skills" element={<AdminSkills />} />
              <Route path="sessions" element={<AdminSessions />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="audit-log" element={<AdminAuditLog />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
