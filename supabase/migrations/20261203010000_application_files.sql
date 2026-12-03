-- Application and code section: wiring images, code files and a Wokwi simulation (3 Dec).
-- Run once in the Supabase SQL Editor, after 20261127010000_section_models.sql. Safe to run again.
--
-- section_assets now holds four kinds:
--   model  – 3D model (mechanical_design, spatial_placement), as before
--   image  – PNG/JPG/WEBP shown in the section (application_code)
--   code   – .ino/.cpp/.h/.c/.py/.txt/.json shown with line numbers, downloadable (application_code)
--   wokwi  – link or embed address of a Wokwi project, no file (application_code)
-- `lang` limits an asset to one language page (e.g. a Turkish-labelled diagram); null = both.

alter table public.section_assets drop constraint if exists section_assets_section_type_check;
alter table public.section_assets
  add constraint section_assets_section_type_check
  check (section_type in ('application_code', 'mechanical_design', 'spatial_placement'));

alter table public.section_assets
  add column if not exists kind text not null default 'model',
  add column if not exists lang text,
  add column if not exists url text,
  add column if not exists embed boolean not null default false;  -- wokwi: show inside the page (from Wokwi's embed code)

alter table public.section_assets alter column display_path drop not null;

alter table public.section_assets drop constraint if exists section_assets_kind_check;
alter table public.section_assets
  add constraint section_assets_kind_check check (
    case kind
      when 'model' then section_type in ('mechanical_design', 'spatial_placement') and display_path is not null and url is null
      when 'image' then section_type = 'application_code' and display_path is not null and url is null
      when 'code'  then section_type = 'application_code' and display_path is not null and url is null
      when 'wokwi' then section_type = 'application_code' and display_path is null and source_path is null
                        and url ~ '^https://wokwi\.com/projects/[0-9]+[^"''<>[:space:]]*$'
      else false
    end
  );

alter table public.section_assets drop constraint if exists section_assets_lang_check;
alter table public.section_assets
  add constraint section_assets_lang_check check (lang is null or lang in ('en', 'tr'));

-- Who may write which file path in the "models" bucket
--   <blueprint_id>/mechanical_design/<name>.glb|.stl
--   <blueprint_id>/spatial_placement/<name>.glb
--   <blueprint_id>/application_code/<name>.png|.jpg|.jpeg|.webp|.ino|.cpp|.c|.h|.py|.txt|.json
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
  file text;
begin
  if array_length(parts, 1) <> 3 then return false; end if;
  file := lower(parts[3]);
  if parts[2] = 'application_code' then
    if file !~ '^[a-z0-9-]+\.(png|jpg|jpeg|webp|ino|cpp|c|h|py|txt|json)$' then return false; end if;
  elsif parts[2] in ('mechanical_design', 'spatial_placement') then
    if file !~ '^[a-z0-9-]+\.(glb|stl)$' then return false; end if;
    if file like '%.stl' and parts[2] <> 'mechanical_design' then return false; end if;
  else
    return false;
  end if;
  begin
    bp := parts[1]::uuid;
  exception when others then
    return false;
  end;
  if not exists (select 1 from public.blueprints where id = bp) then return false; end if;
  return public.can_edit_section(parts[2]::public.section_type);
end;
$$;

-- Check
select kind, count(*) from public.section_assets group by kind;
