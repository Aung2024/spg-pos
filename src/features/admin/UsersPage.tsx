import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, useToast } from '@/components/ui';
import { qk, useProfiles } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { Profile, Role } from '@/lib/types';

const ROLES: Role[] = ['admin', 'account', 'sales'];

/** Calls the admin-create-user Edge Function (service-role work stays server-side). */
async function adminAction(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-create-user', { body });
  if (error) {
    // Surface the function's JSON error message when present.
    const ctx = (error as { context?: Response }).context;
    const msg = ctx && typeof ctx.json === 'function' ? (await ctx.json().catch(() => null))?.error : null;
    throw new Error(msg ?? error.message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export function UsersPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const { profile: me } = useAuth();
  const profiles = useProfiles();
  const [createOpen, setCreateOpen] = useState(false);
  const [pwFor, setPwFor] = useState<Profile | null>(null);

  const refresh = () => void qc.invalidateQueries({ queryKey: qk.profiles });

  const setRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: Role }) => {
      const { error } = await supabase.from('profiles').update({ role }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => { toast(errorMessage(e), 'error'); refresh(); },
  });

  const setActive = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => adminAction({ action: 'set_active', user_id: id, active }),
    onSuccess: refresh,
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  return (
    <div>
      <PageHeader title={t('users.title')}>
        <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />{t('users.add')}</Button>
      </PageHeader>
      <p className="mb-3 text-xs text-slate-500">{t('users.functionHelp')}</p>
      <Card>
        {profiles.isLoading ? <Loading /> : profiles.error ? <ErrorBox error={profiles.error} /> : (
          <>
          <ul className="divide-y divide-slate-100 md:hidden">
            {(profiles.data ?? []).map((p) => (
              <li key={p.id} className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="break-words font-medium">{p.full_name} {p.id === me?.id && <span className="text-xs text-slate-400">({t('users.you')})</span>}</div>
                    <div className="text-sm text-slate-500">{p.username}</div>
                  </div>
                  {p.active ? <Badge color="green">{t('common.active')}</Badge> : <Badge color="gray">{t('common.inactive')}</Badge>}
                </div>
                <Select value={p.role} onChange={(e) => setRole.mutate({ id: p.id, role: e.target.value as Role })}>
                  {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                </Select>
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setPwFor(p)}><KeyRound className="h-4 w-4" />{t('users.resetPassword')}</Button>
                  {p.id !== me?.id && (
                    <Button variant={p.active ? 'ghost' : 'secondary'} size="sm" loading={setActive.isPending && setActive.variables?.id === p.id}
                      onClick={() => setActive.mutate({ id: p.id, active: !p.active })}>
                      {p.active ? t('users.deactivate') : t('users.activate')}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2">{t('users.fullName')}</th>
                <th className="px-4 py-2">{t('users.username')}</th>
                <th className="px-4 py-2">{t('users.role')}</th>
                <th className="px-4 py-2">{t('common.status')}</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(profiles.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2 font-medium">{p.full_name} {p.id === me?.id && <span className="text-xs text-slate-400">({t('users.you')})</span>}</td>
                  <td className="px-4 py-2 text-slate-600">{p.username}</td>
                  <td className="px-4 py-2">
                    <Select className="w-auto py-1" value={p.role} onChange={(e) => setRole.mutate({ id: p.id, role: e.target.value as Role })}>
                      {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                    </Select>
                  </td>
                  <td className="px-4 py-2">{p.active ? <Badge color="green">{t('common.active')}</Badge> : <Badge color="gray">{t('common.inactive')}</Badge>}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setPwFor(p)}><KeyRound className="h-4 w-4" />{t('users.resetPassword')}</Button>
                    {p.id !== me?.id && (
                      <Button variant={p.active ? 'ghost' : 'secondary'} size="sm" loading={setActive.isPending && setActive.variables?.id === p.id}
                        onClick={() => setActive.mutate({ id: p.id, active: !p.active })}>
                        {p.active ? t('users.deactivate') : t('users.activate')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          </>
        )}
      </Card>
      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreated={refresh} />
      <PasswordDialog user={pwFor} onClose={() => setPwFor(null)} />
    </div>
  );
}

function CreateUserDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState({ full_name: '', username: '', password: '', role: 'sales' as Role });
  const create = useMutation({
    mutationFn: () => adminAction({ action: 'create', ...f }),
    onSuccess: () => {
      toast(t('users.created'));
      setF({ full_name: '', username: '', password: '', role: 'sales' });
      onCreated();
      onClose();
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  const valid = f.full_name.trim() && f.username.trim().length >= 3 && f.password.length >= 8;
  return (
    <Modal open={open} onClose={onClose} title={t('users.add')}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!valid}>{t('common.save')}</Button>
      </>}>
      <div className="space-y-3">
        <Field label={t('users.fullName')}><Input autoFocus value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
        <Field label={t('users.username')} hint="a-z, 0-9, . _ -"><Input autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase().replace(/\s/g, '') })} /></Field>
        <Field label={t('users.password')} hint="8+"><Input type="text" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Field label={t('users.role')}>
          <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
          </Select>
        </Field>
      </div>
    </Modal>
  );
}

function PasswordDialog({ user, onClose }: { user: Profile | null; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const save = useMutation({
    mutationFn: () => adminAction({ action: 'set_password', user_id: user!.id, password: pw }),
    onSuccess: () => { toast(t('settings.saved')); setPw(''); onClose(); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <Modal open={!!user} onClose={onClose} title={`${t('users.resetPassword')} · ${user?.full_name ?? ''}`} size="sm"
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={pw.length < 8}>{t('common.save')}</Button>
      </>}>
      <Field label={t('users.newPassword')} hint="8+"><Input autoFocus type="text" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
    </Modal>
  );
}
