import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { CalendarDays, CheckCircle2, Circle, CircleDot, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Button, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { useProfiles } from '@/hooks/data';
import { errorMessage } from '@/lib/errors';
import { yangonToday } from '@/lib/format';
import type { Profile } from '@/lib/types';
import { canEdit, canMove, loadBoard, saveChange, statuses, type Change, type Status, type Task, type TaskFields } from './api';

const lanes = {
  todo: { Icon: Circle, color: 'text-slate-500', bg: 'bg-slate-100' },
  doing: { Icon: CircleDot, color: 'text-navy-600', bg: 'bg-navy-50' },
  done: { Icon: CheckCircle2, color: 'text-emerald-700', bg: 'bg-emerald-50' },
};

const staffName = (p: Profile) => p.full_name || p.username || p.id;
const byDeadline = (a: Task, b: Task) => (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31')
  || b.created_at.localeCompare(a.created_at);

export function TasksPage() {
  const { profile, demo } = useAuth();
  return profile ? <Board key={profile.id} user={profile} demo={demo} /> : <Loading />;
}

function Board({ user, demo }: { user: Profile; demo: boolean }) {
  const { t, i18n } = useTranslation();
  const profiles = useProfiles();
  const qc = useQueryClient();
  const toast = useToast();
  const key = ['tasks', user.id, demo];
  const board = useQuery({ queryKey: key, queryFn: () => loadBoard(user), refetchInterval: 30_000 });
  const [mine, setMine] = useState(false);
  const [editor, setEditor] = useState<{ status: Status; task?: Task } | null>(null);
  const [drag, setDrag] = useState<Task | null>(null);
  const [over, setOver] = useState<Status | null>(null);
  const save = useMutation({
    mutationFn: (change: Change) => saveChange(user, change),
    onSuccess: () => setEditor(null),
    onError: (e) => {
      if (e.message === 'TASK_CHANGED') setEditor(null);
      toast(e.message === 'TASK_CHANGED' ? t('tasks.changed') :
        e.message === 'INACTIVE_ASSIGNEE' ? t('tasks.inactive') : errorMessage(e), 'error');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  if (board.error || profiles.error) return <ErrorBox error={board.error ?? profiles.error}
    onRetry={() => { void profiles.refetch(); void board.refetch(); }} />;
  if (!board.data || !profiles.data) return <Loading />;

  const staff = new Map(profiles.data.map((person) => [person.id, staffName(person)]));
  const tasks = board.data.filter((task) => !mine || task.assignee_id === user.id).sort(byDeadline);
  const today = yangonToday();
  const dateFormat = new Intl.DateTimeFormat(i18n.language === 'my' ? 'my-MM' : 'en-GB',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  function move(task: Task, status: Status) {
    if (!save.isPending && canMove(task, user) && status !== task.status) {
      save.mutate({ kind: 'move', task, fields: { status } });
    }
  }

  return (
    <div>
      <PageHeader title={t('tasks.title')}>
        <Button variant="gold" onClick={() => setEditor({ status: 'todo' })}>
          <Plus className="h-4 w-4" />{t('tasks.add')}
        </Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-slate-200 bg-white p-1 text-sm">
          {[false, true].map((personal) => (
            <button key={String(personal)} aria-pressed={mine === personal} onClick={() => setMine(personal)}
              className={clsx('rounded-md px-3 py-1.5 font-medium', mine === personal ? 'bg-navy-800 text-white' : 'text-slate-600 hover:bg-slate-50')}>
              {t(personal ? 'tasks.mine' : 'tasks.all')}
            </button>
          ))}
        </div>
        {demo && <span className="text-xs text-amber-800">{t('tasks.local')}</span>}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {statuses.map((status) => {
          const cards = tasks.filter((task) => task.status === status);
          const { Icon, color, bg } = lanes[status];
          return (
            <section key={status} aria-label={t(`tasks.${status}`)}
              className={clsx('min-w-0 rounded-xl border border-slate-200/70 p-3 md:min-h-72', bg,
                drag && over === status && 'ring-2 ring-gold-500')}
              onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(status); } }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag) move(drag, status);
                setDrag(null);
                setOver(null);
              }}>
              <div className="mb-3 flex items-center gap-2">
                <Icon className={clsx('h-4 w-4 shrink-0', color)} />
                <h2 className="font-semibold text-navy-900">{t(`tasks.${status}`)}</h2>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium tabular text-slate-600">{cards.length}</span>
                <button aria-label={`${t('tasks.add')} · ${t(`tasks.${status}`)}`} onClick={() => setEditor({ status })}
                  className="ml-auto rounded-md p-2 text-slate-600 hover:bg-white"><Plus className="h-4 w-4" /></button>
              </div>
              <div className="space-y-3">
                {!cards.length && <p className="rounded-lg border border-dashed border-slate-300 py-5 text-center text-sm text-slate-500">{t('tasks.empty')}</p>}
                {cards.map((task) => {
                  const editable = canEdit(task, user);
                  const movable = canMove(task, user);
                  const due = task.due_date;
                  const overdue = status !== 'done' && due && due < today;
                  const dueToday = due === today && status !== 'done';
                  return (
                    <article key={task.id} draggable={movable && !save.isPending}
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', task.id); setDrag(task); }}
                      onDragEnd={() => { setDrag(null); setOver(null); }}
                      className={clsx('rounded-lg border border-slate-200 bg-white p-3 shadow-sm', movable && 'cursor-grab', drag?.id === task.id && 'opacity-50')}>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className={clsx('min-w-0 break-words font-semibold', status === 'done' ? 'text-slate-500 line-through' : 'text-navy-900')}>{task.title}</h3>
                        {editable && <button className="-mr-1 -mt-1 shrink-0 rounded-md p-2 text-slate-500 hover:bg-slate-100"
                          aria-label={`${t('common.edit')} ${task.title}`} onClick={() => setEditor({ status, task })}>
                          <Pencil className="h-4 w-4" />
                        </button>}
                      </div>
                      {task.notes && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{task.notes}</p>}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-1.5 break-words text-slate-700">
                          <UserRound className="h-4 w-4 shrink-0" />{staff.get(task.assignee_id ?? '') ?? t('tasks.unassigned')}
                        </span>
                        <span className={clsx('inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-medium',
                          overdue ? 'bg-red-50 text-red-700' : dueToday ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-600')}>
                          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                          {overdue && t('tasks.overdue') + ' · '}
                          {dueToday ? t('common.today') : due ? dateFormat.format(new Date(due)) : t('tasks.noDate')}
                        </span>
                      </div>
                      {movable && <Select className="mt-3 py-1.5 text-sm" aria-label={t('tasks.move', { title: task.title })}
                        value={task.status} disabled={save.isPending} onChange={(e) => move(task, e.target.value as Status)}>
                        {statuses.map((s) => <option key={s} value={s}>{t(`tasks.${s}`)}</option>)}
                      </Select>}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      {editor && <TaskEditor {...editor} profiles={profiles.data} user={user} busy={save.isPending}
        close={() => { if (!save.isPending) setEditor(null); }}
        submit={(change) => {
          if (change.kind === 'create' && change.fields.assignee_id !== user.id) setMine(false);
          save.mutate(change);
        }} />}
    </div>
  );
}

function TaskEditor({ task, status, profiles, user, busy, close, submit }: {
  task?: Task; status: Status; profiles: Profile[]; user: Profile; busy: boolean; close: () => void; submit: (c: Change) => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(task?.title ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [person, setPerson] = useState(task ? task.assignee_id ?? '' : user.id);
  const [due, setDue] = useState(task?.due_date ?? '');
  const [stage, setStage] = useState(status);
  return (
    <Modal open onClose={close} title={t(task ? 'tasks.edit' : 'tasks.add')}
      footer={<>
        {task && <Button variant="ghost" className="mr-auto text-red-700" disabled={busy} onClick={() => {
          if (window.confirm(t('tasks.remove', { title: task.title }))) submit({ kind: 'delete', task });
        }}><Trash2 className="h-4 w-4" />{t('common.delete')}</Button>}
        <Button variant="secondary" disabled={busy} onClick={close}>{t('common.cancel')}</Button>
        <Button variant="gold" type="submit" form="task-editor" disabled={!title.trim()} loading={busy}>{t('common.save')}</Button>
      </>}>
      <form id="task-editor" className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim() || busy) return;
        const fields: TaskFields = { title: title.trim(), notes: notes.trim(), due_date: due || null, assignee_id: person || null, status: stage };
        submit(task ? { kind: 'edit', task, fields } : { kind: 'create', fields });
      }}>
        <Field label={t('tasks.name')}><Input autoFocus required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label={t('tasks.notes')}><Textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('tasks.assignee')}>
            <Select value={person} onChange={(e) => setPerson(e.target.value)}>
              <option value="">{t('tasks.unassigned')}</option>
              {profiles.filter((p) => p.active || p.id === task?.assignee_id).map((p) => (
                <option value={p.id} key={p.id} disabled={!p.active}>{staffName(p)}{!p.active && ` (${t('common.inactive')})`}</option>
              ))}
            </Select>
          </Field>
          <Field label={t('tasks.due')}><Input type="date" max="9999-12-31" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        <Field label={t('common.status')}>
          <Select value={stage} onChange={(e) => setStage(e.target.value as Status)}>
            {statuses.map((s) => <option key={s} value={s}>{t(`tasks.${s}`)}</option>)}
          </Select>
        </Field>
      </form>
    </Modal>
  );
}
