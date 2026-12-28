import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Coins, Receipt } from '@phosphor-icons/react';
import PricingSection from '../components/payments/PricingSection';
import { apiRequest } from '../lib/api';
import { usePageMeta } from '../lib/usePageMeta';

function formatMinutes(value = 0) {
  const minutes = Math.max(0, Number(value) || 0);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours}h ${remainder ? `${remainder}m` : ''}`.trim() : `${remainder}m`;
}

function paymentStatus(status) {
  return String(status || 'PENDING').toLowerCase();
}

export default function BillingPage() {
  usePageMeta('Credits & Billing | SkillSwap', 'Review SkillSwap time credits, payment history, and billing options.');
  const [credits, setCredits] = useState(null);
  const [payments, setPayments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBilling = useCallback(async () => {
    try {
      const [balanceResult, paymentResult, transactionResult] = await Promise.all([
        apiRequest('/credits/balance'),
        apiRequest('/payments/history?limit=10'),
        apiRequest('/credits/transactions?limit=10'),
      ]);
      setCredits(balanceResult?.data?.credits || null);
      setPayments(paymentResult?.data?.payments || []);
      setTransactions(transactionResult?.data?.entries || []);
      setError('');
    } catch (loadError) {
      setError(loadError?.message || 'Could not load your billing details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void loadBilling(), 0);
    const refreshCredits = () => void loadBilling();
    window.addEventListener('skillswap:credits-updated', refreshCredits);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('skillswap:credits-updated', refreshCredits);
    };
  }, [loadBilling]);

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-12"><div className="h-48 animate-pulse rounded-3xl border border-border bg-surface" /></div>;
  }

  return (
    <div className="min-h-screen bg-bg px-4 py-8 text-ink md:px-6 md:py-12">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
              <ArrowLeft size={14} /> Back to dashboard
            </Link>
            <h2 className="mt-2 font-display text-4xl">Credits & Billing</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-2">Your SkillSwap wallet tracks minutes used to book learning sessions.</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm">
            <Coins size={17} className="text-credit" />
            <span>Available: <strong>{formatMinutes(credits?.totalCredits)}</strong></span>
          </div>
        </header>

        {error && <div role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div>}

        <section aria-label="Credit balance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Free usage</p>
            <p className="mt-3 font-display text-3xl">{formatMinutes(credits?.freeUsageRemaining)}</p>
            <p className="mt-2 text-xs text-ink-2">{formatMinutes(credits?.initialFreeAllowance)} allowance · {formatMinutes(credits?.freeUsageConsumed)} used</p>
            {credits?.pendingFreeAllowance > 0 && <p className="mt-1 text-xs font-medium text-brand-ink">{formatMinutes(credits.pendingFreeAllowance)} pending email verification</p>}
          </article>
          <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Purchased credits</p>
            <p className="mt-3 font-display text-3xl">{formatMinutes(credits?.purchasedCredits)}</p>
            <p className="mt-2 text-xs text-ink-2">Available purchased learning time</p>
          </article>
          <article className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Total available</p>
            <p className="mt-3 font-display text-3xl">{formatMinutes(credits?.totalCredits)}</p>
            <p className="mt-2 text-xs text-ink-2">{formatMinutes(credits?.heldCredits)} currently reserved for sessions</p>
          </article>
        </section>

        <section className="rounded-3xl border border-border bg-surface p-5 md:p-7">
          <div className="mb-6 flex items-center gap-2">
            <Clock size={19} className="text-brand" />
            <div>
              <h3 className="font-display text-2xl">Buy more learning time</h3>
              <p className="mt-1 text-xs text-ink-2">₹99 per hour at the standard rate. Bundle savings are shown on each offer.</p>
            </div>
          </div>
          <PricingSection compact />
        </section>

        <section className="rounded-3xl border border-border bg-surface p-5 md:p-7">
          <div className="mb-4 flex items-center gap-2"><Receipt size={19} className="text-brand" /><h3 className="font-display text-2xl">Payment history</h3></div>
          {payments.length === 0 ? <p className="text-sm text-ink-2">No payments yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wide text-ink-muted">
                  <tr><th className="py-3 pr-4">Package</th><th className="py-3 pr-4">Amount</th><th className="py-3 pr-4">Order ID</th><th className="py-3 pr-4">Date</th><th className="py-3">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payments.map((payment) => (
                    <tr key={payment.internalOrderId}>
                      <td className="py-3 pr-4 font-medium">{payment.packageName}</td>
                      <td className="py-3 pr-4">₹{(payment.amount / 100).toFixed(2)}</td>
                      <td className="py-3 pr-4 font-mono text-xs">{payment.internalOrderId}</td>
                      <td className="py-3 pr-4 text-xs text-ink-2">{new Date(payment.createdAt).toLocaleDateString()}</td>
                      <td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${paymentStatus(payment.status) === 'paid' ? 'bg-success/10 text-success' : 'bg-bg-subtle text-ink-2'}`}>{paymentStatus(payment.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-border bg-surface p-5 md:p-7">
          <div className="mb-4 flex items-center gap-2"><Coins size={19} className="text-brand" /><h3 className="font-display text-2xl">Credit history</h3></div>
          {transactions.length === 0 ? <p className="text-sm text-ink-2">Your credit transactions will appear here.</p> : (
            <ul className="divide-y divide-border">
              {transactions.map((entry) => {
                const isCredit = ['credit', 'unhold'].includes(entry.direction);
                return (
                  <li key={entry.idempotencyKey} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div><p className="font-medium">{entry.reason || String(entry.type).replace(/_/g, ' ')}</p><p className="mt-1 text-xs text-ink-muted">{new Date(entry.createdAt).toLocaleString()}</p></div>
                    <span className={`font-mono font-semibold ${isCredit ? 'text-success' : 'text-ink-2'}`}>{isCredit ? '+' : '−'}{formatMinutes(entry.amount)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
