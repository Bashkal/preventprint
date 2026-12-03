-- Cost and adoption: parts table (quantity, part, unit price in TL) with a total (3 Dec).
-- Run once in the Supabase SQL Editor. Safe to run again.
-- Whoever may write the cost_adoption section may edit the table. The total is copied to
-- blueprints.cost_try automatically, so cards and the budget filter use it.

create table if not exists public.cost_items (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references public.blueprints (id) on delete cascade,
  position integer not null default 0,
  qty numeric(10, 2) not null check (qty > 0 and qty <= 10000),
  name text not null check (length(trim(name)) between 1 and 120),
  unit_price numeric(12, 2) not null check (unit_price >= 0 and unit_price <= 10000000),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

create index if not exists cost_items_blueprint on public.cost_items (blueprint_id, position);

alter table public.cost_items enable row level security;

drop policy if exists "public reads cost items" on public.cost_items;
create policy "public reads cost items" on public.cost_items for select using (true);

drop policy if exists "owners write cost items" on public.cost_items;
create policy "owners write cost items" on public.cost_items
  for all to authenticated
  using (public.can_edit_section('cost_adoption'))
  with check (public.can_edit_section('cost_adoption'));

-- Keep blueprints.cost_try equal to the table total (rounded to whole TL).
-- With no rows left, cost_try is kept as it was (an admin may have entered it by hand).
create or replace function public.sync_cost_total()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  bp uuid := coalesce(new.blueprint_id, old.blueprint_id);
  total numeric;
begin
  select round(sum(qty * unit_price)) into total from public.cost_items where blueprint_id = bp;
  if total is not null then
    update public.blueprints set cost_try = total where id = bp;
  end if;
  return null;
end;
$$;

drop trigger if exists cost_items_total on public.cost_items;
create trigger cost_items_total
  after insert or update or delete on public.cost_items
  for each row execute function public.sync_cost_total();

-- Check
select count(*) as cost_rows from public.cost_items;
