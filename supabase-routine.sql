-- ======================================================================
-- GymBro: make the Day A/B plan editable in the app (2026-12-03)
-- Paste into Supabase > SQL Editor and run once. Safe to run again: it only
-- fills in exercises that have no position yet, so it never undoes changes
-- made in the app.
--
-- slot     : standard exercises with the same slot (on the same day) are
--            alternatives - do one of them
-- optional : true = shown under "Optional" at the end of the day
-- position : order of the slots in the day (and of exercises in a slot)
-- ======================================================================

begin;

alter table public.exercises add column if not exists slot text;
alter table public.exercises add column if not exists optional boolean not null default false;
alter table public.exercises add column if not exists position int;

-- Day A
update public.exercises set slot = 'Legs', optional = false, position = 10 where name = 'Squat' and position is null;
update public.exercises set slot = 'Legs', optional = false, position = 11 where name = 'Leg Press' and position is null;
update public.exercises set slot = 'Chest press', optional = false, position = 20 where name = 'Bench barbell press' and position is null;
update public.exercises set slot = 'Chest press', optional = false, position = 21 where name = 'Dumbbell Press' and position is null;
update public.exercises set slot = 'Chest press', optional = false, position = 22 where name = 'Wide chest press' and position is null;
update public.exercises set slot = 'Row', optional = false, position = 30 where name = 'Cable Row' and position is null;
update public.exercises set slot = 'Shoulder press', optional = false, position = 40 where name = 'Overhead Press' and position is null;
update public.exercises set slot = 'Quads', optional = false, position = 50 where name = 'Leg Extension' and position is null;
update public.exercises set slot = 'Hamstrings', optional = false, position = 60 where name = 'Leg Curl' and position is null;
update public.exercises set slot = 'Rear delts', optional = false, position = 70 where name = 'Face Pull' and position is null;
update public.exercises set slot = 'Biceps', optional = false, position = 80 where name = 'Bicep Curls' and position is null;

-- Day B
update public.exercises set slot = 'Hinge', optional = false, position = 10 where name = 'Deadlift' and position is null;
update public.exercises set slot = 'Hinge', optional = false, position = 11 where name = 'Romanian Deadlift' and position is null;
update public.exercises set slot = 'Upper chest', optional = false, position = 20 where name = 'Incline Dumbbell Press' and position is null;
update public.exercises set slot = 'Upper chest', optional = false, position = 21 where name = 'Chest Fly' and position is null;
update public.exercises set slot = 'Vertical pull', optional = false, position = 30 where name = 'Lat Pulldown' and position is null;
update public.exercises set slot = 'Vertical pull', optional = false, position = 31 where name = 'Pull-ups' and position is null;
update public.exercises set slot = 'Traps', optional = false, position = 40 where name = 'Shrug' and position is null;
update public.exercises set slot = 'Side delts', optional = false, position = 50 where name = 'Lateral Raises' and position is null;
update public.exercises set slot = 'Front delts', optional = false, position = 60 where name = 'Front Raises' and position is null;
update public.exercises set slot = 'Triceps', optional = false, position = 70 where name = 'Triceps Machine' and position is null;
update public.exercises set slot = 'Triceps', optional = false, position = 71 where name = 'French Press' and position is null;
update public.exercises set slot = 'Triceps', optional = false, position = 72 where name = 'Triceps Cable' and position is null;
update public.exercises set slot = null, optional = true, position = 1000 where name = 'Leg close' and position is null;
update public.exercises set slot = null, optional = true, position = 1001 where name = 'Leg open' and position is null;
update public.exercises set slot = null, optional = true, position = 1002 where name = 'Glute Machine' and position is null;

commit;

-- Tell the API about the new columns right away
notify pgrst, 'reload schema';
