-- ======================================================================
-- GymBro: table for max tests ("massimali") shown on the Max page
-- Run AFTER supabase-protect-data.sql (it reuses its bulk-delete guard).
-- Paste into Supabase > SQL Editor and run once. Safe to run again.
--
-- One row per test: the weight and the reps done (e.g. 70 kg x 3). The app
-- turns it into an estimated 1-rep max. Tests can be added or deleted one at
-- a time from the app, not edited.
-- ======================================================================

begin;

create table if not exists public.maxes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  lift text not null,                                -- 'squat', 'bench', 'deadlift', 'ohp'
  weight numeric not null check (weight > 0),
  reps int not null check (reps between 1 and 10),
  date timestamptz not null default now()
);
create index if not exists idx_maxes_user on public.maxes(user_id);

alter table public.maxes enable row level security;

drop policy if exists "app read"   on public.maxes;
drop policy if exists "app insert" on public.maxes;
drop policy if exists "app delete" on public.maxes;
create policy "app read"   on public.maxes for select to anon, authenticated using (true);
create policy "app insert" on public.maxes for insert to anon, authenticated with check (true);
create policy "app delete" on public.maxes for delete to anon, authenticated using (true);

grant select, insert, delete on public.maxes to anon, authenticated;
revoke update, truncate on public.maxes from anon, authenticated;

drop trigger if exists block_bulk_delete on public.maxes;
create trigger block_bulk_delete after delete on public.maxes
  referencing old table as old_rows
  for each statement execute function public.block_bulk_changes();

commit;

-- Tell the API about the new table right away
notify pgrst, 'reload schema';
