import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import NotFound from '../../pages/NotFound';
import { useAuthStore } from '../../store/authStore';

export default function RequireAdmin() {
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const bootstrapAuth = useAuthStore((s) => s.bootstrapAuth);

  useEffect(() => {
    if (status === 'idle') {
      bootstrapAuth();
    }
  }, [status, bootstrapAuth]);

  // Never flash admin content while loading
  if (status === 'idle' || status === 'loading') {
    return null;
  }

  // Non-admins and logged-out visitors see the normal 404 page
  if (status !== 'authenticated' || !['admin', 'owner'].includes(user?.role)) {
    return <NotFound />;
  }

  return <Outlet />;
}
