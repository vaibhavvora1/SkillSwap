import { useAuthStore } from '../store/authStore';

export function useAuthCta(intent = 'default') {
  const status = useAuthStore((s) => s.status);

  if (status === 'idle' || status === 'loading') {
    return { loading: true, isAuthed: false, to: null };
  }

  if (status === 'authenticated') {
    if (intent === 'mentor') return { loading: false, isAuthed: true, to: '/become-a-mentor' };
    if (intent === 'share') return { loading: false, isAuthed: true, to: '/share-skills' };
    if (intent === 'messages') return { loading: false, isAuthed: true, to: '/messages' };
    if (intent === 'dashboard') return { loading: false, isAuthed: true, to: '/dashboard' };
    return { loading: false, isAuthed: true, to: '/explore' };
  }

  if (intent === 'login') {
    return { loading: false, isAuthed: false, to: '/login' };
  }
  return { loading: false, isAuthed: false, to: '/signup' };
}
