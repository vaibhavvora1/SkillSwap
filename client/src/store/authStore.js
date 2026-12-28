import { create } from 'zustand';
import { apiRequest, clearCsrfToken, setSessionLostHandler } from '../lib/api';

export const useAuthStore = create((set, get) => ({
  user: null,
  status: 'idle', // 'idle' | 'loading' | 'authenticated' | 'unauthenticated'

  setUser(user) {
    set({
      user: user || null,
      status: user ? 'authenticated' : 'unauthenticated',
    });
  },

  async bootstrapAuth() {
    if (get().status === 'loading') return;
    set({ status: 'loading' });
    try {
      const res = await apiRequest('/auth/me');
      const user = res?.data?.user || null;
      set({
        user,
        status: user ? 'authenticated' : 'unauthenticated',
      });
    } catch {
      clearCsrfToken();
      set({ user: null, status: 'unauthenticated' });
    }
  },

  async logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear client state regardless
    }
    clearCsrfToken();
    set({ user: null, status: 'unauthenticated' });
  },
}));

setSessionLostHandler(() => {
  useAuthStore.setState({ user: null, status: 'unauthenticated' });
});
