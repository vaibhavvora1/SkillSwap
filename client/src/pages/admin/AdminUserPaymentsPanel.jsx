import { useState } from 'react';
import { AdminCard, QueryState, StatusChip } from '../../components/admin/AdminUI';
import { useAdminUserPayments } from '../../features/admin/hooks';
import { formatCredits, formatDateTime } from '../../lib/format';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const inr = (paise = 0) => money.format((Number(paise) || 0) / 100);

export default function AdminUserPaymentsPanel({ userId }) {
  const [page, setPage] = useState(1);
  const query = useAdminUserPayments(userId, { page, limit: 20 });
  const data = query.data;
  const summary = data?.summary;

  return (
    <QueryState query={query} isEmpty={!data} emptyTitle="Payment history unavailable">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Gross spend', inr(summary.totalSpentPaise)],
            ['Refunded', inr(summary.totalRefundedPaise)],
            ['Net spend', inr(summary.netSpentPaise)],
            ['Successful purchases', summary.successfulPurchases],
            ['Hours purchased', `${summary.hoursPurchased.toFixed(1)} h`],
            ['Purchased credits left', formatCredits(summary.purchasedCreditsRemainingMinutes)],
            ['Purchased credits held', formatCredits(summary.purchasedCreditsHeldMinutes)],
            ['Latest payment', formatDateTime(summary.latestPaymentAt)],
          ].map(([label, value]) => <AdminCard key={label} className="p-4"><p className="text-[11px] text-ink-muted">{label}</p><p className="mt-1 font-mono text-sm font-semibold text-ink">{value}</p></AdminCard>)}
        </div>

        <AdminCard>
          <h3 className="font-semibold text-ink">Free allowance</h3>
          <p className="mt-1 text-sm text-ink-2">Granted {formatCredits(summary.freeAllowanceMinutes)} · Used {formatCredits(summary.freeUsedMinutes)} · Remaining {formatCredits(summary.freeRemainingMinutes)}</p>
          <p className="mt-1 text-xs text-ink-muted">Free usage is tracked separately from purchased credits.</p>
        </AdminCard>

        <AdminCard className="overflow-x-auto p-0">
          <div className="border-b border-border px-4 py-3"><h3 className="font-semibold text-ink">Payment transactions</h3></div>
          {data.payments.items.length ? <table className="w-full min-w-[850px] text-left text-xs">
            <thead className="bg-bg-subtle text-ink-muted"><tr><th className="px-4 py-2.5">Transaction</th><th className="px-4 py-2.5">Package</th><th className="px-4 py-2.5">Amount</th><th className="px-4 py-2.5">Credits</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Refund</th><th className="px-4 py-2.5">Date</th></tr></thead>
            <tbody className="divide-y divide-border">{data.payments.items.map((payment) => <tr key={payment.id}><td className="px-4 py-3 font-mono" title={payment.internalOrderId}>{payment.transactionId || payment.internalOrderId}</td><td className="px-4 py-3">{payment.packageName}</td><td className="px-4 py-3 font-mono">{inr(payment.amountPaise)}</td><td className="px-4 py-3">{payment.hoursPurchased.toFixed(1)} h</td><td className="px-4 py-3"><StatusChip status={payment.status.toLowerCase()} /></td><td className="px-4 py-3">{payment.refundStatus === 'NONE' ? '—' : `${payment.refundStatus.replaceAll('_', ' ').toLowerCase()} · ${inr(payment.refundedAmountPaise)}`}</td><td className="whitespace-nowrap px-4 py-3">{formatDateTime(payment.paidAt || payment.createdAt)}</td></tr>)}</tbody>
          </table> : <p className="px-4 py-8 text-center text-sm text-ink-muted">No payment transactions.</p>}
          {data.payments.meta.pages > 1 && <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs"><span>Page {page} of {data.payments.meta.pages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" disabled={page >= data.payments.meta.pages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40">Next</button></div></div>}
        </AdminCard>

        <AdminCard>
          <h3 className="font-semibold text-ink">Refund history</h3>
          {data.refunds.items.length ? <div className="mt-3 divide-y divide-border">{data.refunds.items.map((refund) => <div key={refund.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"><div><p className="font-medium text-ink">{inr(refund.amountPaise)} · {refund.status.toLowerCase()}</p><p className="mt-1 font-mono text-ink-muted">{refund.razorpayRefundId}</p></div><div className="text-right text-ink-2"><p>{formatDateTime(refund.createdAt)}</p><p className="mt-1">Credits reversed {formatCredits(refund.creditRemovedMinutes)}{refund.creditShortfallMinutes ? ` · unavailable ${formatCredits(refund.creditShortfallMinutes)}` : ''}</p></div></div>)}</div> : <p className="mt-3 text-sm text-ink-muted">No refunds recorded.</p>}
        </AdminCard>
      </div>
    </QueryState>
  );
}
