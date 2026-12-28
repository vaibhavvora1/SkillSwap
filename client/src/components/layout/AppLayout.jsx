import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../Navbar';
import Footer from '../Footer';

export default function AppLayout() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-brand focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-brand focus:shadow-focus focus:outline-none"
      >
        Skip to content
      </a>

      <Navbar />

      <main
        id="main"
        tabIndex={-1}
        className={isHome ? 'flex-1 outline-none' : 'flex-1 pt-[72px] outline-none'}
      >
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
