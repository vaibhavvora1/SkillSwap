import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ExchangeRequestCard from '../components/exchange/ExchangeRequestCard';
import { apiRequest } from '../lib/api';
import { getSocket } from '../lib/socket';
import { usePageMeta } from '../lib/usePageMeta';
import { useAuthStore } from '../store/authStore';

export default function ExchangeRequests() {
  usePageMeta('Skill Exchanges | SkillSwap');
  const userId = useAuthStore((state) => state.user?.id);
  const [direction, setDirection] = useState('received');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiRequest(`/exchange-requests/${direction}?limit=50`);
      setItems(result?.data?.items || []);
      setError('');
    } catch (err) {
      setError(err?.message || 'Unable to load exchange requests.');
    } finally {
      setLoading(false);
    }
  }, [direction]);

  useEffect(() => {
    const timer = setTimeout(() => void loadRequests(), 0);
    const socket = getSocket();
    socket.on('exchange:request:new', loadRequests);
    socket.on('exchange:request:updated', loadRequests);
    return () => {
      clearTimeout(timer);
      socket.off('exchange:request:new', loadRequests);
      socket.off('exchange:request:updated', loadRequests);
    };
  }, [loadRequests]);

  const handleAction = async (id, action) => {
    if (busyId) return;
    setBusyId(id);
    setError('');
    try {
      const response = await apiRequest(`/exchange-requests/${id}/${action}`, { method: 'POST' });
      const updated = response?.data?.request;
      if (updated) setItems((current) => current.map((item) => item.id === id ? updated : item));
    } catch (err) {
      setError(err?.message || 'Unable to update this exchange request.');
    } finally {
      setBusyId('');
    }
  };

  const visibleItems = items.filter((item) => (
    direction === 'received' ? item.receiver.id === userId : item.sender.id === userId
  ));

  return (
    <div className="min-h-screen bg-bg px-4 py-12 text-ink md:px-6 md:py-16">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-ink">Skill exchange</p>
            <h1 className="mt-2 font-display text-4xl">Your exchange requests</h1>
            <p className="mt-2 text-sm text-ink-2">Review proposals, agree on a swap, and chat once you accept.</p>
          </div>
          <Link to="/explore" className="inline-flex h-10 items-center rounded-full border border-border-strong bg-surface px-5 text-sm font-semibold text-ink hover:bg-bg-subtle">Explore skills</Link>
        </header>

        <div role="tablist" aria-label="Exchange request direction" className="mt-7 inline-flex rounded-full border border-border bg-surface p-1">
          {['received', 'sent'].map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={direction === tab} onClick={() => setDirection(tab)} className={`rounded-full px-5 py-2 text-sm font-semibold capitalize ${direction === tab ? 'bg-brand text-on-brand' : 'text-ink-2 hover:bg-bg-subtle'}`}>
              {tab} requests
            </button>
          ))}
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}
        {loading ? (
          <div className="mt-5 space-y-3" aria-label="Loading requests">
            {[0, 1, 2].map((item) => <div key={item} className="h-40 animate-pulse rounded-[20px] border border-border bg-surface" />)}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="mt-5 rounded-[20px] border border-border bg-surface p-8 text-center">
            <h2 className="font-display text-2xl">No {direction} requests yet</h2>
            <p className="mt-2 text-sm text-ink-2">{direction === 'received' ? 'New proposals from the community will appear here.' : 'Explore skills and send a thoughtful exchange proposal.'}</p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {visibleItems.map((request) => (
              <ExchangeRequestCard
                key={request.id}
                request={request}
                direction={direction}
                userId={userId}
                busy={busyId === request.id}
                onAction={handleAction}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
