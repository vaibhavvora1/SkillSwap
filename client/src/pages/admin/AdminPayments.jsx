import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, DownloadSimple, MagnifyingGlass } from '@phosphor-icons/react';
import AdminDialog from '../../components/admin/AdminDialog';
import { AdminCard, QueryState } from '../../components/admin/AdminUI';
import { downloadAdminPayments } from '../../features/admin/api';
import {
  useAdminPaymentDetail,
  useAdminPayments,
  useAdminRevenueAnalytics,
  useAdminRevenueOverview,
  useAdminRevenuePackages,
} from '../../features/admin/hooks';
import { formatDateTime } from '../../lib/format';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

function inr(paise = 0) {
  return money.format((Number(paise) || 0) / 100);
}

function statusLabel(status) {
  return ({
    CREATED: 'Created',
    PENDING: 'Pending',
    AUTHORIZED: 'Authorized',
    PAID: 'Captured',
    FAILED: 'Failed',
    REFUNDED: 'Refunded',
    PARTIALLY_REFUNDED: 'Partially refunded',
    NONE: 'None',
  })[status] || status || '—';
}

function StatusBadge({ status }) {
  const tone = ['PAID', 'REFUNDED'].includes(status)
    ? 'bg-success-soft text-success'
    : ['FAILED'].includes(status)
      ? 'bg-danger-soft text-danger'
      : ['PARTIALLY_REFUNDED', 'PENDING', 'AUTHORIZED', 'CREATED'].includes(status)
        ? 'bg-warning-soft text-warning'
        : 'bg-bg-subtle text-ink-2';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone}`}>{statusLabel(status)}</span>;
}

function StatCard({ label, value, detail, tone = 'text-ink' }) {
  return (
    <AdminCard className="min-h-[112px] p-4">
      <p className="text-xs font-medium text-ink-muted">{label}</p>
      <p className={`mt-2 font-display text-2xl ${tone}`}>{value}</p>
      {detail && <p className="mt-1 text-[11px] text-ink-muted">{detail}</p>}
    </AdminCard>
  );
}

function Bars({ data = [], valueKey = 'revenuePaise', format = inr, label = 'chart' }) {
  const max = Math.max(1, ...data.map((item) => Number(item[valueKey] || 0)));
  if (!data.length) return <p className="py-12 text-center text-sm text-ink-muted">No data in this date range.</p>;
  return (
    <div className="flex h-40 items-end gap-1 overflow-x-auto px-1 pb-1" role="img" aria-label={label}>
      {data.map((item, index) => {
        const value = Number(item[valueKey] || 0);
        const height = value > 0 ? Math.max(4, (value / max) * 100) : 1;
        return (
          <div className="flex h-full min-w-4 flex-1 items-end" key={`${item.date || item.label || item.status || item.method}-${index}`}>
            <div
              className="w-full rounded-t-md bg-brand transition-[height] hover:bg-brand-hover"
              style={{ height: `${height}%` }}
              title={`${item.label || item.status || item.method || 'Value'}: ${format(value)}`}
              aria-label={`${item.label || item.status || item.method || 'Value'}: ${format(value)}`}
            />
          </div>
        );
      })}
    </div>
  );
}

function ChartCard({ title, subtitle, data, valueKey, format, label }) {
  return (
    <AdminCard>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-ink">{title}</h3>
          {subtitle && <p className="mt-1 text-xs text-ink-muted">{subtitle}</p>}
        </div>
      </div>
      <Bars data={data} valueKey={valueKey} format={format} label={label || title} />
      {data?.length > 0 && (
        <div className="flex justify-between gap-3 text-[10px] text-ink-muted">
          <span>{data[0].label || data[0].status || data[0].method}</span>
          <span>{data[data.length - 1].label || data[data.length - 1].status || data[data.length - 1].method}</span>
        </div>
      )}
    </AdminCard>
  );
}

function PaymentDetail({ paymentId, onClose }) {
  const query = useAdminPaymentDetail(paymentId);
  const data = query.data;
  return (
    <AdminDialog open={Boolean(paymentId)} onClose={onClose} title="Payment details" description="Verified order, customer, credit allocation, and webhook history.">
      <div className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
        <QueryState query={query} isEmpty={!data?.payment} emptyTitle="Payment not found">
          {data?.payment ? <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-bg-subtle p-4">
              <div>
                <p className="text-xs text-ink-muted">{data.payment.packageName || 'Unknown package'} · {data.payment.amountPaise == null ? '—' : inr(data.payment.amountPaise)}</p>
                <p className="mt-1 font-mono text-sm text-ink">{data.payment.internalOrderId || '—'}</p>
              </div>
              <StatusBadge status={data.payment.status} />
            </div>

            <section className="space-y-2 text-sm">
              <h3 className="font-semibold text-ink">Customer</h3>
              <p className="text-ink-2">{data.customer?.name || 'Unknown customer'} · {data.customer?.email || '—'}</p>
            </section>

            <section className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              {[
                ['Transaction ID', data.payment.transactionId],
                ['Internal order ID', data.payment.internalOrderId],
                ['Razorpay order ID', data.payment.razorpayOrderId],
                ['Razorpay payment ID', data.payment.razorpayPaymentId],
                ['Package', data.payment.packageName],
                ['Credits purchased', data.payment.hoursPurchased == null ? '—' : `${number.format(data.payment.hoursPurchased)} hours`],
                ['Payment method', data.payment.paymentMethod],
                ['Provider status', data.payment.providerStatus],
                ['Refund status', statusLabel(data.payment.refundStatus)],
                ['Refunded', inr(data.payment.refundedAmountPaise)],
                ['Created', formatDateTime(data.payment.createdAt)],
                ['Paid', formatDateTime(data.payment.paidAt)],
                ['Signature verified', data.payment.signatureVerified ? 'Yes' : 'No'],
                ['Webhook verified', data.payment.webhookVerified ? 'Yes' : 'No'],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-xl border border-border p-3">
                  <p className="text-ink-muted">{label}</p>
                  <p className="mt-1 break-all font-medium text-ink">{value || '—'}</p>
                </div>
              ))}
            </section>

            <section>
              <h3 className="mb-2 font-semibold text-ink">Credit allocation ledger</h3>
              {data.creditAllocations.length ? data.creditAllocations.map((entry, index) => (
                <div key={`${entry.transactionId || entry.type}-${index}`} className="mb-2 rounded-xl border border-border p-3 text-xs">
                  <div className="flex flex-wrap justify-between gap-2"><strong>{entry.type}</strong><span>{formatDateTime(entry.createdAt)}</span></div>
                  <p className="mt-1 text-ink-2">{entry.direction} · {number.format(entry.creditsMinutes)} minutes · balance {entry.balanceBefore ?? '—'} → {entry.balanceAfter ?? '—'}</p>
                  <p className="mt-1 break-all font-mono text-ink-muted">{entry.transactionId || 'No transaction ID'}</p>
                </div>
              )) : <p className="text-sm text-ink-muted">No credit allocation recorded.</p>}
            </section>

            <section>
              <h3 className="mb-2 font-semibold text-ink">Refund records</h3>
              {data.refunds.length ? data.refunds.map((refund) => (
                <div key={refund.id} className="mb-2 rounded-xl border border-border p-3 text-xs">
                  <div className="flex flex-wrap justify-between gap-2"><strong>{inr(refund.amountPaise)} · {statusLabel(refund.status)}</strong><span>{formatDateTime(refund.createdAt)}</span></div>
                  <p className="mt-1 break-all font-mono text-ink-muted">{refund.razorpayRefundId || 'No provider refund ID'}</p>
                  <p className="mt-1 text-ink-2">Credits reversed: {refund.creditRemovedMinutes ?? 0} min · unavailable: {refund.creditShortfallMinutes ?? 0} min</p>
                </div>
              )) : <p className="text-sm text-ink-muted">No refunds recorded.</p>}
            </section>

            <section>
              <h3 className="mb-2 font-semibold text-ink">Webhook events</h3>
              {data.webhookEvents.length ? data.webhookEvents.map((event, index) => (
                <div key={event.eventId || `${event.eventType}-${index}`} className="mb-2 flex flex-wrap justify-between gap-2 rounded-xl border border-border p-3 text-xs">
                  <span className="font-medium">{event.eventType || 'Unknown event'}</span><span>{formatDateTime(event.receivedAt)}</span>
                </div>
              )) : <p className="text-sm text-ink-muted">No matching webhook events recorded.</p>}
            </section>
          </> : null}
        </QueryState>
      </div>
    </AdminDialog>
  );
}

export default function AdminPayments() {
  const [range, setRange] = useState('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [period, setPeriod] = useState('daily');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [exportError, setExportError] = useState('');

  const dateParams = useMemo(() => range === 'custom' ? { range, from, to } : { range }, [range, from, to]);
  const rangeReady = range !== 'custom' || Boolean(from && to);
  const overviewQuery = useAdminRevenueOverview(dateParams, rangeReady);
  const analyticsQuery = useAdminRevenueAnalytics(dateParams, rangeReady);
  const packageQuery = useAdminRevenuePackages(dateParams, rangeReady);
  const tableParams = useMemo(() => ({ ...dateParams, q: search, status, page, limit: 20 }), [dateParams, search, status, page]);
  const paymentsQuery = useAdminPayments(tableParams, rangeReady);
  const overview = overviewQuery.data;
  const analytics = analyticsQuery.data;
  const payments = paymentsQuery.data?.items || [];
  const pageMeta = paymentsQuery.data?.meta;
  const series = analytics?.[period] || [];
  const packages = packageQuery.data || [];

  const handleExport = async () => {
    setExportError('');
    try {
      const blob = await downloadAdminPayments({ ...dateParams, q: search, status });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'skillswap-payments.csv';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(error.message || 'Could not export payment records.');
    }
  };

  const changeRange = (value) => {
    setRange(value);
    setPage(1);
    if (value !== 'custom') {
      setFrom('');
      setTo('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm text-ink-2">Verified captures, refunds, and credit sales from the payment ledger.</p>
          <p className="mt-1 text-xs text-ink-muted">Revenue totals exclude failed, pending, and unverified payments.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-[11px] font-medium text-ink-muted">
            Date range
            <select value={range} onChange={(event) => changeRange(event.target.value)} className="h-10 rounded-xl border border-border-input bg-surface px-3 text-xs text-ink">
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="this-month">This month</option>
              <option value="last-month">Last month</option>
              <option value="this-year">This year</option>
              <option value="custom">Custom dates</option>
            </select>
          </label>
          {range === 'custom' && <>
            <label className="grid gap-1 text-[11px] font-medium text-ink-muted">From<input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} className="h-10 rounded-xl border border-border-input bg-surface px-3 text-xs text-ink" /></label>
            <label className="grid gap-1 text-[11px] font-medium text-ink-muted">To<input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} className="h-10 rounded-xl border border-border-input bg-surface px-3 text-xs text-ink" /></label>
          </>}
        </div>
      </div>

      {range === 'custom' && (!from || !to) && <p className="text-xs text-warning">Choose both dates to load the custom range.</p>}

      <QueryState query={overviewQuery} isEmpty={!overview} emptyTitle="Revenue data unavailable">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Captured revenue" value={inr(overview?.totalRevenuePaise)} detail="Verified payments" />
          <StatCard label="Net revenue" value={inr(overview?.netRevenuePaise)} detail="Captured less refunds" tone="text-success" />
          <StatCard label="Today’s revenue" value={inr(overview?.todayRevenuePaise)} />
          <StatCard label="This month" value={inr(overview?.monthRevenuePaise)} />
          <StatCard label="Successful payments" value={number.format(overview?.successfulPayments || 0)} />
          <StatCard label="Failed payments" value={number.format(overview?.failedPayments || 0)} tone="text-danger" />
          <StatCard label="Refunded amount" value={inr(overview?.totalRefundedPaise)} tone="text-warning" />
          <StatCard label="Pending payments" value={number.format(overview?.pendingPayments || 0)} />
          <StatCard label="Credits sold" value={`${number.format(overview?.creditsSoldHours || 0)} h`} />
          <StatCard label="Average transaction" value={inr(overview?.averageTransactionPaise)} />
        </div>
      </QueryState>

      <section className="grid gap-4 xl:grid-cols-2">
        <AdminCard>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="font-display text-xl text-ink">Revenue trend</h2><p className="mt-1 text-xs text-ink-muted">Captured and refunded amounts in INR.</p></div>
            <div className="flex rounded-full border border-border p-1" role="tablist" aria-label="Revenue chart interval">
              {['daily', 'weekly', 'monthly', 'yearly'].map((item) => <button key={item} type="button" role="tab" aria-selected={period === item} onClick={() => setPeriod(item)} className={`rounded-full px-3 py-1.5 text-[11px] capitalize ${period === item ? 'bg-brand text-on-brand' : 'text-ink-2 hover:bg-bg-subtle'}`}>{item}</button>)}
            </div>
          </div>
          {analyticsQuery.isLoading ? <div className="mt-4 h-40 animate-pulse rounded-xl bg-bg-subtle" /> : analyticsQuery.isError ? <p className="mt-5 text-sm text-danger">{analyticsQuery.error.message}</p> : <Bars data={series} valueKey="netPaise" format={inr} label={`${period} net revenue`} />}
          {series.length > 0 && <div className="flex justify-between text-[10px] text-ink-muted"><span>{series[0].label}</span><span>Net after refunds</span><span>{series[series.length - 1].label}</span></div>}
        </AdminCard>
        <ChartCard title="Successful vs failed" subtitle="Captured payments are only counted after verification." data={(() => {
          const statusRows = analytics?.statuses || [];
          const count = (wanted) => statusRows.filter((row) => wanted.includes(row.status)).reduce((sum, row) => sum + row.count, 0);
          return [
            { status: 'Successful', count: count(['PAID', 'REFUNDED']) },
            { status: 'Failed', count: count(['FAILED']) },
            { status: 'Pending', count: count(['CREATED', 'PENDING']) },
          ];
        })()} valueKey="count" format={(value) => number.format(value)} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard title="Revenue by payment method" data={analytics?.paymentMethods || []} valueKey="revenuePaise" format={inr} />
        <ChartCard title="Refund trend" data={analytics?.refundTrends || []} valueKey="amountPaise" format={inr} />
        <ChartCard title="New paying customers" data={analytics?.newPayingCustomers || []} valueKey="customers" format={(value) => number.format(value)} />
      </section>

      <AdminCard>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-display text-xl text-ink">Package performance</h2><p className="mt-1 text-xs text-ink-muted">Revenue is based on verified captured payments; free grants come from signup bonus ledger entries.</p></div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-border text-ink-muted"><tr><th className="px-3 py-2">Package</th><th className="px-3 py-2">Price</th><th className="px-3 py-2">Purchases</th><th className="px-3 py-2">Revenue</th><th className="px-3 py-2">Hours sold</th><th className="px-3 py-2">Share</th><th className="px-3 py-2">Average</th></tr></thead>
            <tbody className="divide-y divide-border">{packages.map((item) => <tr key={item.id}><td className="px-3 py-3 font-medium text-ink">{item.name}</td><td className="px-3 py-3">{inr(item.pricePaise)}</td><td className="px-3 py-3 font-mono">{number.format(item.purchases)}</td><td className="px-3 py-3 font-mono">{inr(item.revenuePaise)}</td><td className="px-3 py-3 font-mono">{number.format(item.hoursSold)} h</td><td className="px-3 py-3 font-mono">{number.format(item.purchaseSharePercent)}%</td><td className="px-3 py-3 font-mono">{inr(item.averageRevenuePaise)}</td></tr>)}</tbody>
          </table>
        </div>
        {packageQuery.isError && <p className="mt-3 text-sm text-danger">{packageQuery.error.message}</p>}
      </AdminCard>

      <AdminCard>
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div><h2 className="font-display text-xl text-ink">Payment transactions</h2><p className="mt-1 text-xs text-ink-muted">Search customers and provider IDs, filter status and dates, and open any row for verification details.</p></div>
          <div className="flex flex-wrap gap-2">
            <label className="relative min-w-56 flex-1"><span className="sr-only">Search payments</span><MagnifyingGlass size={16} className="absolute top-3 left-3 text-ink-muted" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Name, email, order or payment ID" className="h-10 w-full rounded-xl border border-border-input bg-surface pr-3 pl-9 text-xs" /></label>
            <select aria-label="Filter payments by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-10 rounded-xl border border-border-input bg-surface px-3 text-xs">
              <option value="ALL">All statuses</option><option value="CREATED">Created</option><option value="PENDING">Pending</option><option value="AUTHORIZED">Authorized</option><option value="CAPTURED">Captured / successful</option><option value="FAILED">Failed</option><option value="PARTIALLY_REFUNDED">Partially refunded</option><option value="REFUNDED">Refunded</option>
            </select>
            <button type="button" onClick={handleExport} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-bg-subtle"><DownloadSimple size={16} /> Export CSV</button>
          </div>
        </div>
        {exportError && <p className="mt-3 text-sm text-danger" role="alert">{exportError}</p>}
        <QueryState query={paymentsQuery} isEmpty={payments.length === 0} emptyTitle="No payments found" emptyBody="Try a different date range, status, or search term.">
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[1450px] text-left text-[11px]">
              <thead className="border-b border-border bg-bg-subtle text-ink-muted"><tr>
                {['Transaction ID', 'Internal order', 'Razorpay order', 'Razorpay payment', 'Customer', 'Package', 'Amount', 'Hours', 'Method', 'Status', 'Refund', 'Payment date'].map((label) => <th key={label} scope="col" className="whitespace-nowrap px-3 py-2.5 font-medium">{label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-border">{payments.map((payment) => <tr key={payment.id} className="cursor-pointer hover:bg-bg-subtle" onClick={() => setSelectedPayment(payment.id)}>
                <td className="px-3 py-3 font-mono" title={payment.transactionId || ''}>{payment.transactionId ? `${payment.transactionId.slice(0, 12)}…` : '—'}</td>
                <td className="px-3 py-3 font-mono" title={payment.internalOrderId}>{`${payment.internalOrderId.slice(0, 12)}…`}</td>
                <td className="px-3 py-3 font-mono" title={payment.razorpayOrderId || ''}>{payment.razorpayOrderId ? `${payment.razorpayOrderId.slice(0, 14)}…` : '—'}</td>
                <td className="px-3 py-3 font-mono" title={payment.razorpayPaymentId || ''}>{payment.razorpayPaymentId ? `${payment.razorpayPaymentId.slice(0, 14)}…` : '—'}</td>
                <td className="px-3 py-3"><p className="font-medium text-ink">{payment.customer?.name || 'Unknown'}</p><p className="text-ink-muted">{payment.customer?.email || '—'}</p></td>
                <td className="px-3 py-3">{payment.packageName}</td><td className="px-3 py-3 font-mono">{inr(payment.amountPaise)}</td><td className="px-3 py-3 font-mono">{number.format(payment.hoursPurchased)} h</td><td className="px-3 py-3">{payment.paymentMethod || '—'}</td><td className="px-3 py-3"><StatusBadge status={payment.status} /></td><td className="px-3 py-3">{statusLabel(payment.refundStatus)}</td><td className="whitespace-nowrap px-3 py-3">{formatDateTime(payment.paidAt || payment.createdAt)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </QueryState>
        {pageMeta?.pages > 1 && <div className="mt-4 flex items-center justify-between text-xs text-ink-2"><span>Page {pageMeta.page} of {pageMeta.pages} · {pageMeta.total} records</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 disabled:opacity-40"><ArrowLeft size={14} />Previous</button><button type="button" disabled={page >= pageMeta.pages} onClick={() => setPage((value) => value + 1)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 disabled:opacity-40">Next<ArrowRight size={14} /></button></div></div>}
      </AdminCard>

      <PaymentDetail paymentId={selectedPayment} onClose={() => setSelectedPayment(null)} />
    </div>
  );
}
