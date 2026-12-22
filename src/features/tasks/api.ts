import { isDemo } from '@/demo/mode';
import { fetchAll, supabase, unwrap } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

export const statuses = ['todo', 'doing', 'done'] as const;
export type Status = typeof statuses[number];
export interface TaskFields {
  title: string;
  notes: string;
  status: Status;
  assignee_id: string | null;
  due_date: string | null;
}
export interface Task extends TaskFields {
  id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}
export type Change =
  | { kind: 'create'; fields: TaskFields }
  | { kind: 'edit'; task: Task; fields: TaskFields }
  | { kind: 'move'; task: Task; fields: Pick<TaskFields, 'status'> }
  | { kind: 'delete'; task: Task };

export function canEdit(task: Task, user: Profile) {
  return user.role === 'admin' || task.created_by === user.id;
}

export function canMove(task: Task, user: Profile) {
  return canEdit(task, user) || task.assignee_id === user.id;
}

export async function loadBoard(user: Profile) {
  if (isDemo()) return JSON.parse(localStorage.getItem('spg-demo-tasks-' + user.id) ?? '[]') as Task[];
  return fetchAll<Task>((from, to) => supabase.from('tasks').select('*').order('id').range(from, to));
}

export async function saveChange(user: Profile, change: Change) {
  if (isDemo()) {
    const tasks = await loadBoard(user);
    const now = new Date().toISOString();
    if (change.kind === 'create') {
      tasks.push({ ...change.fields, id: crypto.randomUUID(), created_by: user.id, created_at: now, updated_at: now });
    } else {
      const idx = tasks.findIndex((t) => t.id === change.task.id && t.updated_at === change.task.updated_at);
      if (idx < 0) throw new Error('TASK_CHANGED');
      if (change.kind === 'delete') tasks.splice(idx, 1);
      else tasks[idx] = { ...tasks[idx], ...change.fields, updated_at: now };
    }
    localStorage.setItem('spg-demo-tasks-' + user.id, JSON.stringify(tasks));
    return;
  }
  if (change.kind === 'create') {
    unwrap(await supabase.from('tasks').insert(change.fields));
    return;
  }
  const query = change.kind === 'delete' ? supabase.from('tasks').delete() : supabase.from('tasks').update(change.fields);
  const result = unwrap(await query.eq('id', change.task.id).eq('updated_at', change.task.updated_at).select('id').maybeSingle());
  if (!result) throw new Error('TASK_CHANGED');
}
