import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import AdminDialog from '../../components/admin/AdminDialog';
import { AdminCard, QueryState, StatusChip } from '../../components/admin/AdminUI';
import { useToast } from '../../components/admin/toastContext';
import { mergeAdminSkills, updateAdminSkill } from '../../features/admin/api';
import { useAdminMutation, useAdminSkills } from '../../features/admin/hooks';
import { editSkillFormSchema } from '../../features/admin/schemas';

export default function AdminSkills() {
  const { pushToast } = useToast();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [editing, setEditing] = useState(null);
  const [merging, setMerging] = useState(null);
  const [mergeIntoId, setMergeIntoId] = useState('');

  const skillsQuery = useAdminSkills({ q, category });
  const updateMut = useAdminMutation(({ id, payload }) => updateAdminSkill(id, payload));
  const mergeMut = useAdminMutation(({ id, intoId }) => mergeAdminSkills(id, intoId));

  const skills = skillsQuery.data || [];
  const pending = skills.filter((s) => s.status === 'pending');
  const approved = skills.filter((s) => s.status === 'approved');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(editSkillFormSchema),
  });

  const openEdit = (sk) => {
    setEditing(sk);
    reset({
      name: sk.name,
      category: sk.category,
      aliasesText: sk.aliases.join(', '),
      status: sk.status,
    });
  };

  const onEditSubmit = handleSubmit(async (values) => {
    try {
      await updateMut.mutateAsync({
        id: editing.id,
        payload: {
          name: values.name,
          category: values.category,
          aliases: values.aliasesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          status: values.status,
        },
      });
      setEditing(null);
      pushToast({ message: 'Skill updated.' });
    } catch (err) {
      pushToast({ type: 'error', message: err.message || 'Update failed.' });
    }
  });

  const handleApprove = async (sk, status) => {
    try {
      await updateMut.mutateAsync({ id: sk.id, payload: { status } });
      pushToast({ message: status === 'approved' ? `${sk.name} approved.` : `${sk.name} updated.` });
    } catch (err) {
      pushToast({ type: 'error', message: err.message || 'Action failed.' });
    }
  };

  const handleMerge = async () => {
    if (!merging || !mergeIntoId) return;
    try {
      await mergeMut.mutateAsync({ id: merging.id, intoId: mergeIntoId });
      setMerging(null);
      setMergeIntoId('');
      pushToast({ message: 'Skill merged.' });
    } catch (err) {
      pushToast({ type: 'error', message: err.message || 'Merge failed.' });
    }
  };

  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <AdminCard className="border-brand-soft bg-surface-pink">
          <h2 className="font-display text-2xl text-ink">Pending suggestions ({pending.length})</h2>
          <ul className="mt-3 divide-y divide-border">
            {pending.map((sk) => (
              <li key={sk.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-ink">{sk.name}</p>
                  <p className="text-xs text-ink-2">
                    {sk.category} • Aliases: {sk.aliases.join(', ') || 'none'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleApprove(sk, 'approved')}
                    className="h-9 rounded-full bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(sk)}
                    className="h-9 rounded-full border border-border-strong bg-surface px-4 text-xs font-medium text-ink"
                  >
                    Edit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </AdminCard>
      )}

      <AdminCard className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search skills or aliases..."
          aria-label="Search skills"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-10 min-w-[220px] flex-1 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
        />
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-xs"
        >
          <option value="all">All categories</option>
          <option value="Coding & Web">Coding & Web</option>
          <option value="Music & Arts">Music & Arts</option>
          <option value="Languages">Languages</option>
          <option value="Design">Design</option>
          <option value="Communication">Communication</option>
        </select>
      </AdminCard>

      <QueryState query={skillsQuery} isEmpty={skills.length === 0} emptyTitle="No skills found">
        <AdminCard className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg-subtle text-xs font-medium uppercase text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Skill</th>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Aliases</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Offering</th>
                <th scope="col" className="px-4 py-3">Wanting</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {skills.map((sk) => (
                <tr key={sk.id}>
                  <td className="px-4 py-3 font-medium text-ink">{sk.name}</td>
                  <td className="px-4 py-3 text-xs text-ink-2">{sk.category}</td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{sk.aliases.join(', ') || '—'}</td>
                  <td className="px-4 py-3"><StatusChip status={sk.status} /></td>
                  <td className="px-4 py-3 font-mono text-xs">{sk.offeringCount}</td>
                  <td className="px-4 py-3 font-mono text-xs">{sk.wantingCount}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(sk)}
                        className="text-xs font-medium text-brand hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMerging(sk);
                          setMergeIntoId(approved.find((a) => a.id !== sk.id)?.id || '');
                        }}
                        className="text-xs font-medium text-ink-2 hover:underline"
                      >
                        Merge
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      </QueryState>

      <AdminDialog open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit skill">
        <form onSubmit={onEditSubmit} className="space-y-4">
          <div>
            <label htmlFor="sk-name" className="block text-sm font-medium text-ink">Name</label>
            <input id="sk-name" {...register('name')} className="mt-1 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm" />
            {errors.name && <p className="mt-1 text-xs text-danger">{errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="sk-cat" className="block text-sm font-medium text-ink">Category</label>
            <input id="sk-cat" {...register('category')} className="mt-1 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="sk-aliases" className="block text-sm font-medium text-ink">Aliases (comma-separated)</label>
            <input id="sk-aliases" {...register('aliasesText')} className="mt-1 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm" />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setEditing(null)} className="h-10 rounded-full border border-border-strong px-5 text-sm">Cancel</button>
            <button type="submit" disabled={updateMut.isPending} className="h-10 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand">Save</button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        open={Boolean(merging)}
        onClose={() => setMerging(null)}
        title={`Merge "${merging?.name}"`}
        description={`This affects ${((merging?.offeringCount || 0) + (merging?.wantingCount || 0))} user skill entries.`}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="merge-target" className="block text-sm font-medium text-ink">Merge into</label>
            <select
              id="merge-target"
              value={mergeIntoId}
              onChange={(e) => setMergeIntoId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            >
              {approved
                .filter((a) => a.id !== merging?.id)
                .map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setMerging(null)} className="h-10 rounded-full border border-border-strong px-5 text-sm">Cancel</button>
            <button type="button" onClick={handleMerge} disabled={mergeMut.isPending} className="h-10 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand">Confirm merge</button>
          </div>
        </div>
      </AdminDialog>
    </div>
  );
}
