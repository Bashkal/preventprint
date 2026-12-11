-- Faculty review shown on each blueprint (target T6), 11 Dec.
-- Run once in the Supabase SQL Editor. Safe to run again.
-- Admins fill these in the blueprint editor; the public page shows a "Reviewed by faculty" badge.

alter table public.blueprints
  add column if not exists reviewed_by text check (reviewed_by is null or length(trim(reviewed_by)) between 1 and 160),
  add column if not exists reviewed_on date;

-- Check
select slug, reviewed_by, reviewed_on from public.blueprints order by slug;
