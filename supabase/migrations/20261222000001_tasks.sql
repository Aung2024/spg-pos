-- One shared board for active shop staff. Deadlines are Yangon calendar dates.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160 and title ~ '[^[:space:]]'),
  notes text not null default '' check (char_length(notes) <= 2000),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date date,
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_assignee_idx on public.tasks (assignee_id);
alter table public.tasks enable row level security;
revoke all on public.tasks from public, anon, authenticated;
grant select, delete, insert (title, notes, status, assignee_id, due_date),
  update (title, notes, status, assignee_id, due_date) on public.tasks to authenticated;

create policy tasks_read on public.tasks for select to authenticated
  using (public.auth_role() is not null);
create policy tasks_create on public.tasks for insert to authenticated
  with check (public.auth_role() is not null and created_by = auth.uid());
create policy tasks_change on public.tasks for update to authenticated
  using (public.auth_role() is not null and
    (public.auth_role() = 'admin' or auth.uid() in (created_by, assignee_id)))
  with check (public.auth_role() is not null and
    (public.auth_role() = 'admin' or auth.uid() in (created_by, assignee_id)));
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.auth_role() is not null and (public.auth_role() = 'admin' or created_by = auth.uid()));

create function public.check_task_changes() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and auth.uid() is distinct from old.created_by
     and public.auth_role() is distinct from 'admin'
     and (new.title, new.notes, new.due_date, new.assignee_id)
         is distinct from (old.title, old.notes, old.due_date, old.assignee_id) then
    raise exception 'FORBIDDEN: assignees may only change status' using errcode = '42501';
  end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.profiles where id = new.assignee_id and active) then
    raise exception 'INACTIVE_ASSIGNEE';
  end if;
  return new;
end $$;
create trigger tasks_check before insert or update on public.tasks
  for each row execute function public.check_task_changes();
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();
