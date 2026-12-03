-- Submissions inbox (3 Dec): file attachments on the public form, team review, deletes.
-- Run once in the Supabase SQL Editor. Safe to run again.

-- =========================================================
-- 1. Private bucket for files sent with the public form
--    Path: <upload_id>/<file name>. Anyone can upload (no overwrite),
--    only team members can read, only admins can delete.
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'submissions', 'submissions', false, 10485760,  -- 10 MB per file
  array[
    'image/png', 'image/jpeg', 'image/webp',
    'application/pdf',
    'model/stl', 'model/gltf-binary',
    'text/plain', 'text/csv', 'application/json',
    'application/zip'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "submissions: anyone uploads" on storage.objects;
create policy "submissions: anyone uploads" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'submissions'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[a-z0-9][a-z0-9._-]{0,99}$'
  );

drop policy if exists "submissions: team reads" on storage.objects;
create policy "submissions: team reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'submissions' and public.is_team_member());

drop policy if exists "submissions: admin deletes" on storage.objects;
create policy "submissions: admin deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'submissions' and public.is_admin());

-- =========================================================
-- 2. submissions: attached files, link to the blueprint made from it
-- =========================================================
alter table public.submissions
  add column if not exists files jsonb not null default '[]'::jsonb,
  add column if not exists blueprint_id uuid references public.blueprints (id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table public.submissions drop constraint if exists submissions_files_max;
alter table public.submissions
  add constraint submissions_files_max check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 5);

-- The public may only insert new, unlinked submissions; the team reads; admins change and delete.
drop policy if exists "anyone submits" on public.submissions;
create policy "anyone submits" on public.submissions
  for insert to anon, authenticated
  with check (status = 'new' and blueprint_id is null and reviewed_at is null);

drop policy if exists "team manages submissions" on public.submissions;
drop policy if exists "team reads submissions" on public.submissions;
drop policy if exists "admin updates submissions" on public.submissions;
drop policy if exists "admin deletes submissions" on public.submissions;
create policy "team reads submissions" on public.submissions
  for select to authenticated using (public.is_team_member());
create policy "admin updates submissions" on public.submissions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes submissions" on public.submissions
  for delete to authenticated using (public.is_admin());

-- Check
select id, public, file_size_limit from storage.buckets where id = 'submissions';
