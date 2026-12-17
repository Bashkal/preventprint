-- Site v2 (17 Dec): "Was this useful?" box at the end of every blueprint page (survey request).
-- Anonymous: no name, e-mail or IP is stored. Anyone may insert; only team members read; admins delete.
-- Also evidence for target T7 (user feedback).

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references public.blueprints(id) on delete cascade,
  useful boolean not null,
  comment text check (comment is null or char_length(comment) <= 1000),
  lang text not null check (lang in ('en', 'tr')),
  created_at timestamptz not null default now()
);

create index if not exists feedback_blueprint_created on public.feedback (blueprint_id, created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "anyone gives feedback" on public.feedback;
create policy "anyone gives feedback" on public.feedback
  for insert to anon, authenticated with check (true);

drop policy if exists "team reads feedback" on public.feedback;
create policy "team reads feedback" on public.feedback
  for select to authenticated using (public.is_team_member());

drop policy if exists "admins delete feedback" on public.feedback;
create policy "admins delete feedback" on public.feedback
  for delete to authenticated using (public.is_admin());
