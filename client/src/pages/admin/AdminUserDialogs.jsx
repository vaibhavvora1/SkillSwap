import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import AdminDialog from '../../components/admin/AdminDialog';
import { adjustCreditsFormSchema, reasonFormSchema } from '../../features/admin/schemas';
import { formatCredits } from '../../lib/format';

export function ReasonConfirmDialog({ open, onClose, title, confirmLabel, onConfirm, isPending }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(reasonFormSchema),
    mode: 'onBlur',
    defaultValues: { reason: '' },
  });

  const submit = handleSubmit(async (values) => {
    await onConfirm(values.reason);
    reset();
  });

  return (
    <AdminDialog
      open={open}
      onClose={() => { reset(); onClose(); }}
      title={title}
      description="This action is logged in the audit log."
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="admin-reason" className="block text-sm font-medium text-ink">
            Reason (min 10 characters)
          </label>
          <textarea
            id="admin-reason"
            rows={3}
            {...register('reason')}
            aria-invalid={Boolean(errors.reason)}
            className="mt-1.5 w-full rounded-md border-[1.5px] border-border-input bg-surface p-3 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
          />
          {errors.reason && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.reason.message}</p>
          )}
        </div>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => { reset(); onClose(); }}
            className="h-10 rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="h-10 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60"
          >
            {isPending ? 'Saving...' : confirmLabel}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}

export function AdjustCreditsDialog({ open, onClose, user, onConfirm, isPending }) {
  const {
    register,
    watch,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adjustCreditsFormSchema),
    mode: 'onBlur',
    defaultValues: { amountMin: 60, direction: 'add', reason: '', confirmEmail: '' },
  });

  const amountMin = Number(watch('amountMin')) || 0;
  const direction = watch('direction');
  const needsEmailConfirm = amountMin > 600;
  const currentBalance = user?.wallet?.balance ?? 0;
  const nextBalance =
    direction === 'add' ? currentBalance + amountMin : Math.max(0, currentBalance - amountMin);

  const submit = handleSubmit(async (values) => {
    if (values.amountMin > 600 && values.confirmEmail !== user.email) {
      setError('confirmEmail', { message: `Type ${user.email} to confirm large adjustment.` });
      return;
    }
    await onConfirm({
      amountMin: values.amountMin,
      direction: values.direction,
      reason: values.reason,
    });
    reset();
  });

  return (
    <AdminDialog
      open={open}
      onClose={() => { reset(); onClose(); }}
      title="Adjust credits"
      description="This action is logged in the audit log."
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="adj-dir" className="block text-sm font-medium text-ink">Action</label>
            <select
              id="adj-dir"
              {...register('direction')}
              className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm text-ink"
            >
              <option value="add">Add credits</option>
              <option value="remove">Remove credits</option>
            </select>
          </div>
          <div>
            <label htmlFor="adj-min" className="block text-sm font-medium text-ink">Minutes</label>
            <input
              id="adj-min"
              type="number"
              {...register('amountMin')}
              aria-invalid={Boolean(errors.amountMin)}
              className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm text-ink"
            />
            {errors.amountMin && (
              <p className="mt-1 text-xs font-medium text-danger">{errors.amountMin.message}</p>
            )}
          </div>
        </div>

        <div className="rounded-md bg-bg-subtle px-3.5 py-2.5 text-xs text-ink-2">
          Balance preview: <span className="font-mono font-medium text-ink">{formatCredits(currentBalance)}</span>
          {' → '}
          <span className="font-mono font-medium text-ink">{formatCredits(nextBalance)}</span>
        </div>

        {needsEmailConfirm && (
          <div>
            <label htmlFor="adj-email" className="block text-sm font-medium text-ink">
              Type <span className="font-mono">{user?.email}</span> to confirm (&gt; 600 min)
            </label>
            <input
              id="adj-email"
              type="email"
              {...register('confirmEmail')}
              className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm text-ink"
            />
            {errors.confirmEmail && (
              <p className="mt-1 text-xs font-medium text-danger">{errors.confirmEmail.message}</p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="adj-reason" className="block text-sm font-medium text-ink">
            Reason (min 10 characters)
          </label>
          <textarea
            id="adj-reason"
            rows={3}
            {...register('reason')}
            aria-invalid={Boolean(errors.reason)}
            className="mt-1.5 w-full rounded-md border-[1.5px] border-border-input bg-surface p-3 text-sm text-ink"
          />
          {errors.reason && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.reason.message}</p>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => { reset(); onClose(); }}
            className="h-10 rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="h-10 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60"
          >
            {isPending ? 'Applying...' : 'Apply adjustment'}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}
