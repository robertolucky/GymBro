# GymBro

A fitness app for GymBros: a mobile-first workout tracker for two training partners who share one routine. Log your sets, follow the Day A / Day B plan, track your maxes and run the abs timer, all from a link on your phone.

## Features

- **Day A / Day B plan.** Each day is a list of numbered steps in training order. Exercises in the same step are alternatives ("pick 1 of 3"), so you can rotate or take whichever machine is free. Optional extras sit at the end. A progress bar fills as the steps get done. The rotation hint marks the alternative you have gone longest without doing.
- **Logging for one or both.** Save a set (weight × reps × sets) for yourself, your partner or both at once. Each card shows the last set, a freshness gauge, and a "try +2.5 kg" hint once you reach 12 reps.
- **Edit the plan in the app.** On any exercise, tap *Edit* to choose its day, switch between *Standard* and *Optional*, and pick its slot (same slot = alternatives). *Reorder* in the day view moves the steps.
- **Max page (massimali).** Record a 3-rep test (5 for the overhead press) for squat, bench, deadlift and overhead press. The app turns it into an estimated 1-rep max, shows the training weight at 80% (70–85% selectable), and includes a short guide on how to test safely. Before your first test, the max is estimated from your logged sets.
- **Stats.** Workouts since Monday for each of you, body composition over time (bodyweight, fat and muscle mass), and each exercise's history with its logged sets.
- **Abs timer.** Rest/work intervals with bell sounds. The screen stays awake while it runs, and the countdown follows the clock, so it stays right even if the phone suspends the page.
- **Celebrations.** Confetti and a trophy when a day is complete, a gold medal for a new max, a banner for a new PR, all triggered by what you save, never replayed. No confetti when your phone has "reduce motion" turned on.

## Tech stack

React 18, TypeScript and Vite, styled with Tailwind CSS and animated with Framer Motion. Data lives in [Supabase](https://supabase.com) (Postgres + REST API). Hosted on Vercel, which deploys every push to `main`.

## Getting started

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` in the project root with your Supabase project URL and its publishable (anon) key, from Supabase → Project Settings → API:

   ```bash
   VITE_SUPABASE_URL=https://<your-project>.supabase.co
   VITE_SUPABASE_ANON_KEY=<publishable key>
   ```

   `.env.local` is git-ignored.

3. Start the dev server:

   ```bash
   npm run dev
   ```

   Then open the URL Vite prints. To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the network URL it prints.

Other scripts: `npm run build` (production build into `dist/`), `npm run preview` (serve that build), `npm run lint`.

To preview the celebrations without logging anything, open the dev server with `?celebrate=day`, `?celebrate=max` or `?celebrate=pr`, or `/abs?celebrate=abs`. These links only work in development.

## Database setup

In Supabase → SQL Editor, run these scripts once, in this order. Each one is safe to run again.

| Script | What it does |
|---|---|
| `supabase-schema.sql` | Creates the tables (users, exercises, logs, biometric_logs, settings) with a starter user pair and exercise list. |
| `supabase-protect-data.sql` | Replaces the open policies with one policy per allowed action, and refuses any request that deletes or updates more than one row at once. |
| `supabase-maxes.sql` | Adds the `maxes` table for the Max page. Needs the previous script. |
| `supabase-routine.sql` | Adds `slot`, `optional` and `position` to exercises and fills in the default Day A/B plan. After that, the plan is edited in the app. |

The app has no login: it talks to Supabase with the publishable key, so anyone with the app link can use it. The protection script stops anyone from wiping the data in one go: users, settings and body measurements can't be deleted, and saved sets and max tests can't be edited. Entries can still be deleted one at a time from the app, so keep regular backups (for example a CSV export from the Supabase table editor). The `backups/` folder is git-ignored for that purpose.

## Project structure

```
src/
  pages/          Exercises (plan + logging), Stats, Maxes, AbsTimer, Settings
  components/     DayPlan, ExerciseModal, ExerciseCard, Celebration, Confetti,
                  AchievementWatcher, BottomNav, ...
  context/        GymContext: loads everything from Supabase and saves changes
  utils/          routine (plan building and editing), maxes (1RM maths and test
                  guide), overload (progression hints), useKeepAwake, dayLabel
public/           keep-awake videos used by the abs timer
supabase-*.sql    database scripts (see above)
vercel.json       serves the app for every page URL
```
