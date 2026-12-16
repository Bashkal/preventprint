-- Interactive tools in the Application and code section (16 Dec).
-- Run once in the Supabase SQL Editor, after 20261203010000_application_files.sql. Safe to run again.
--
-- New section_assets kind:
--   tool – one of the site's own single-file HTML pages in public/tools/ (served by Vercel), no Storage file.
--          url is the site address, e.g. /tools/bp2-cabinet-sheet.html. Shown inside the page with
--          "Open full screen" and "Download" buttons. Supabase Storage serves .html as plain text, so tools
--          are never uploaded there.

alter table public.section_assets drop constraint if exists section_assets_kind_check;
alter table public.section_assets
  add constraint section_assets_kind_check check (
    case kind
      when 'model' then section_type in ('mechanical_design', 'spatial_placement') and display_path is not null and url is null
      when 'image' then section_type = 'application_code' and display_path is not null and url is null
      when 'code'  then section_type = 'application_code' and display_path is not null and url is null
      when 'wokwi' then section_type = 'application_code' and display_path is null and source_path is null
                        and url ~ '^https://wokwi\.com/projects/[0-9]+[^"''<>[:space:]]*$'
      when 'tool'  then section_type = 'application_code' and display_path is null and source_path is null
                        and url ~ '^/tools/[a-z0-9-]+\.html$'
      else false
    end
  );

-- Check
select kind, count(*) from public.section_assets group by kind;
