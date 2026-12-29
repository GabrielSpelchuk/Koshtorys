-- Схема хмарної синхронізації застосунку «Кошторис».
-- Виконайте цей скрипт один раз у Supabase: Dashboard → SQL Editor → New query → Run.

create table if not exists public.koshtorys_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('settings', 'work', 'material', 'estimate')),
  id text not null,
  data jsonb,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, kind, id)
);

-- Доступ лише до власних записів (кожен акаунт бачить тільки свої дані).
alter table public.koshtorys_items enable row level security;

drop policy if exists "koshtorys_select_own" on public.koshtorys_items;
create policy "koshtorys_select_own" on public.koshtorys_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "koshtorys_insert_own" on public.koshtorys_items;
create policy "koshtorys_insert_own" on public.koshtorys_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "koshtorys_update_own" on public.koshtorys_items;
create policy "koshtorys_update_own" on public.koshtorys_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "koshtorys_delete_own" on public.koshtorys_items;
create policy "koshtorys_delete_own" on public.koshtorys_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.koshtorys_items to authenticated;
