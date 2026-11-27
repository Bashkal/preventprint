-- PreventPrint – team sign-up, approval and per-section editing rights
-- Run once in Supabase > SQL Editor, after the two migrations of 13 Nov.
--
-- How it works
--   * Anyone can register (Auth > Sign In / Providers > Email > "Allow new users to sign up" ON).
--     A row in public.profiles is created for every new account.
--   * A registered person can edit nothing until an admin approves them, which adds a
--     row to public.team_members with the sections they own.
--   * Members edit only the section types listed in team_members.sections.
--     Admins edit every section and the blueprint details (title, cost, status...).

-- =========================================================
-- 1. Profiles: one row per account, created automatically
-- =========================================================
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  email text not null,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already exist (e.g. created before this migration)
insert into public.profiles (user_id, display_name, email)
select u.id, coalesce(nullif(trim(u.raw_user_meta_data ->> 'display_name'), ''), split_part(u.email, '@', 1)), u.email
from auth.users u
on conflict (user_id) do nothing;

-- =========================================================
-- 2. Team members: admin flag and owned sections
-- =========================================================
alter table public.team_members
  add column if not exists is_admin boolean not null default false,
  add column if not exists sections public.section_type[] not null default '{}';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.team_members where user_id = auth.uid() and is_admin);
$$;

create or replace function public.can_edit_section(s public.section_type)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = auth.uid() and (is_admin or s = any (sections))
  );
$$;

-- =========================================================
-- 3. Row Level Security
-- =========================================================
alter table public.profiles enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles" on public.profiles
  for delete to authenticated using (public.is_admin());

-- team_members: a member sees the team (to show who owns which section); only admins change it
drop policy if exists "team reads team" on public.team_members;
create policy "team reads team" on public.team_members
  for select to authenticated using (user_id = auth.uid() or public.is_team_member());

drop policy if exists "admin manages team" on public.team_members;
create policy "admin manages team" on public.team_members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- blueprints: details and status are for admins only
drop policy if exists "team writes blueprints" on public.blueprints;
drop policy if exists "admin writes blueprints" on public.blueprints;
create policy "admin writes blueprints" on public.blueprints
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- blueprint_sections: each member writes only the section types they own
drop policy if exists "team writes sections" on public.blueprint_sections;
drop policy if exists "owners insert sections" on public.blueprint_sections;
drop policy if exists "owners update sections" on public.blueprint_sections;
drop policy if exists "owners delete sections" on public.blueprint_sections;
create policy "owners insert sections" on public.blueprint_sections
  for insert to authenticated with check (public.can_edit_section(section_type));
create policy "owners update sections" on public.blueprint_sections
  for update to authenticated
  using (public.can_edit_section(section_type))
  with check (public.can_edit_section(section_type));
create policy "owners delete sections" on public.blueprint_sections
  for delete to authenticated using (public.can_edit_section(section_type));

-- Who last saved a section (shown on the edit page)
alter table public.blueprint_sections
  add column if not exists updated_by uuid references auth.users (id) on delete set null;

-- =========================================================
-- 4. First admin
-- After you register on the site, run this once with your own email:
--
--   insert into public.team_members (user_id, display_name, is_admin, sections)
--   select user_id, display_name, true, '{}'::public.section_type[]
--   from public.profiles where email = 'YOUR_EMAIL'
--   on conflict (user_id) do update set is_admin = true;
--
-- Everyone else is approved from the site at /team/members.
-- =========================================================

-- Check
select count(*) as profiles from public.profiles;
