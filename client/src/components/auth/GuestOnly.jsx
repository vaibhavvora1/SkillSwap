import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

export default function GuestOnly() {
  const status = useAuthStore((s) => s.status);

  if (status === 'idle' || status === 'loading') {
    return <div className="min-h-screen bg-bg" />;
  }

  if (status === 'authenticated') {
    return <Navigate to="/explore" replace />;
  }

  return <Outlet />;
}
