-- PreventPrint – 3D models for the Mechanical design and Spatial placement sections
-- Run once in Supabase > SQL Editor, after 20261127000000_team_roles.sql.
--
-- The team uploads STL (SketchUp: File > Export > 3D Model > STL). The browser converts it to
-- GLB, which the site shows in a 3D viewer.
--   * mechanical_design: GLB for viewing + the original STL, downloadable for 3D printing
--   * spatial_placement: GLB only (how it sits in the room; nothing to download)
-- Files live in the public Storage bucket "models" at <blueprint_id>/<section_type>/<file>.

-- =========================================================
-- 1. Storage bucket (public read, 50 MB per file = free plan limit)
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('models', 'models', true, 52428800)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit;

-- =========================================================
-- 2. Model metadata
-- =========================================================
create table if not exists public.section_assets (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references public.blueprints (id) on delete cascade,
  section_type public.section_type not null
    check (section_type in ('mechanical_design', 'spatial_placement')),
  title text not null check (length(trim(title)) between 1 and 120),
  display_path text not null,             -- .glb shown in the viewer
  source_path text,                       -- original .stl for printing (mechanical only)
  display_bytes integer,
  source_bytes integer,
  sort_order integer not null default 0,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (source_path is null or section_type = 'mechanical_design')
);

create index if not exists section_assets_blueprint on public.section_assets (blueprint_id, section_type, sort_order);

alter table public.section_assets enable row level security;

drop policy if exists "public reads models" on public.section_assets;
create policy "public reads models" on public.section_assets
  for select using (true);

drop policy if exists "owners add models" on public.section_assets;
create policy "owners add models" on public.section_assets
  for insert to authenticated with check (public.can_edit_section(section_type));

drop policy if exists "owners change models" on public.section_assets;
create policy "owners change models" on public.section_assets
  for update to authenticated
  using (public.can_edit_section(section_type))
  with check (public.can_edit_section(section_type));

drop policy if exists "owners remove models" on public.section_assets;
create policy "owners remove models" on public.section_assets
  for delete to authenticated using (public.can_edit_section(section_type));

-- =========================================================
-- 3. Who may write which file path in the bucket
--    <blueprint_id>/<section_type>/<name>.glb   (both sections)
--    <blueprint_id>/<section_type>/<name>.stl   (mechanical_design only)
-- =========================================================
create or replace function public.can_write_model_path(path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parts text[] := string_to_array(path, '/');
  bp uuid;
begin
  if array_length(parts, 1) <> 3 then return false; end if;
  if parts[2] not in ('mechanical_design', 'spatial_placement') then return false; end if;
  if lower(parts[3]) !~ '^[a-z0-9-]+\.(glb|stl)$' then return false; end if;
  if lower(parts[3]) like '%.stl' and parts[2] <> 'mechanical_design' then return false; end if;
  begin
    bp := parts[1]::uuid;
  exception when others then
    return false;
  end;
  if not exists (select 1 from public.blueprints where id = bp) then return false; end if;
  return public.can_edit_section(parts[2]::public.section_type);
end;
$$;

drop policy if exists "models: public read" on storage.objects;
create policy "models: public read" on storage.objects
  for select using (bucket_id = 'models');

drop policy if exists "models: owners upload" on storage.objects;
create policy "models: owners upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'models' and public.can_write_model_path(name));

drop policy if exists "models: owners replace" on storage.objects;
create policy "models: owners replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'models' and public.can_write_model_path(name))
  with check (bucket_id = 'models' and public.can_write_model_path(name));

drop policy if exists "models: owners delete" on storage.objects;
create policy "models: owners delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'models' and public.can_write_model_path(name));

-- Check
select id, public, file_size_limit from storage.buckets where id = 'models';
