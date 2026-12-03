-- ======================================================================
-- GymBro: protect the data without adding a login (2026-12-03)
-- Paste into Supabase > SQL Editor and run once. Safe to run again.
--
-- The app keeps working from the plain browser link (public key, no login),
-- but through that key:
--   * nothing can be wiped in one go: a delete or update that touches more
--     than one row in a single request is refused;
--   * users, settings and body measurements can never be deleted;
--   * logged sets and body measurements can't be edited after saving;
--   * single sets and single exercises can still be deleted from the app
--     (deleting an exercise also removes its sets, as before).
-- Someone with the link could still delete entries one at a time, so keep
-- taking backups.
-- ======================================================================

begin;

-- 1. Replace the "allow everything" policies with one policy per allowed action
drop policy if exists "Allow all for anon" on public.users;
drop policy if exists "Allow all for anon" on public.exercises;
drop policy if exists "Allow all for anon" on public.logs;
drop policy if exists "Allow all for anon" on public.biometric_logs;
drop policy if exists "Allow all for anon" on public.settings;

drop policy if exists "app read"   on public.users;
drop policy if exists "app update" on public.users;
create policy "app read"   on public.users for select to anon, authenticated using (true);
create policy "app update" on public.users for update to anon, authenticated using (true) with check (true);

drop policy if exists "app read"   on public.settings;
drop policy if exists "app update" on public.settings;
create policy "app read"   on public.settings for select to anon, authenticated using (true);
create policy "app update" on public.settings for update to anon, authenticated using (true) with check (true);

drop policy if exists "app read"   on public.exercises;
drop policy if exists "app insert" on public.exercises;
drop policy if exists "app update" on public.exercises;
drop policy if exists "app delete" on public.exercises;
create policy "app read"   on public.exercises for select to anon, authenticated using (true);
create policy "app insert" on public.exercises for insert to anon, authenticated with check (true);
create policy "app update" on public.exercises for update to anon, authenticated using (true) with check (true);
create policy "app delete" on public.exercises for delete to anon, authenticated using (true);

drop policy if exists "app read"   on public.logs;
drop policy if exists "app insert" on public.logs;
drop policy if exists "app delete" on public.logs;
create policy "app read"   on public.logs for select to anon, authenticated using (true);
create policy "app insert" on public.logs for insert to anon, authenticated with check (true);
create policy "app delete" on public.logs for delete to anon, authenticated using (true);

drop policy if exists "app read"   on public.biometric_logs;
drop policy if exists "app insert" on public.biometric_logs;
create policy "app read"   on public.biometric_logs for select to anon, authenticated using (true);
create policy "app insert" on public.biometric_logs for insert to anon, authenticated with check (true);

-- Table-level backstop for the actions no policy allows
revoke truncate on public.users, public.exercises, public.logs, public.biometric_logs, public.settings
  from anon, authenticated;
revoke delete on public.users, public.settings, public.biometric_logs from anon, authenticated;

-- 2. Refuse multi-row deletes/updates sent directly (the app always changes one
--    row per request). Sets removed because their exercise was deleted (the
--    foreign-key cascade) are not counted, so deleting one exercise still works.
create or replace function public.block_bulk_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  affected bigint;
begin
  if tg_table_name = 'logs' then
    select count(*) into affected
    from old_rows o
    where exists (select 1 from public.exercises e where e.id = o.exercise_id);
  else
    select count(*) into affected from old_rows;
  end if;
  if affected > 1 then
    raise exception 'GymBro: % of % rows in "%" refused, change one row at a time',
      tg_op, affected, tg_table_name;
  end if;
  return null;
end;
$$;

drop trigger if exists block_bulk_delete on public.logs;
create trigger block_bulk_delete after delete on public.logs
  referencing old table as old_rows
  for each statement execute function public.block_bulk_changes();

drop trigger if exists block_bulk_delete on public.exercises;
create trigger block_bulk_delete after delete on public.exercises
  referencing old table as old_rows
  for each statement execute function public.block_bulk_changes();

drop trigger if exists block_bulk_update on public.exercises;
create trigger block_bulk_update after update on public.exercises
  referencing old table as old_rows
  for each statement execute function public.block_bulk_changes();

drop trigger if exists block_bulk_update on public.users;
create trigger block_bulk_update after update on public.users
  referencing old table as old_rows
  for each statement execute function public.block_bulk_changes();

commit;

-- Check: should list read/insert/update/delete policies as described above
select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by 1, 2;
