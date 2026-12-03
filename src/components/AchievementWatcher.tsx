import { useEffect, useRef } from 'react';
import { Log, MaxTest, useGym } from '../context/GymContext';
import { useCelebration } from './Celebration';
import { buildDayPlan } from '../utils/routine';
import { dayLabel } from '../utils/dayLabel';
import { LIFTS, oneRepMax, roundTo } from '../utils/maxes';

const TRAIN_PERCENT = 80;

/**
 * Watches sets and max tests saved during this visit and fires celebrations:
 * a PR banner when a set beats the best so far on that exercise, the day
 * overlay when the last numbered slot of Day A/B is done, and the max overlay
 * when a test beats the previous one. What is already there on load is ignored.
 */
export function AchievementWatcher() {
  const { state } = useGym();
  const { celebrate } = useCelebration();
  const stateRef = useRef(state);
  stateRef.current = state;

  const seenLogs = useRef<Set<string> | null>(null);
  const seenMaxes = useRef<Set<string> | null>(null);
  const pending = useRef<Log[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  // New sets: wait briefly so both of a "Both" save are judged together
  useEffect(() => {
    const seen = seenLogs.current;
    if (seen === null) {
      seenLogs.current = new Set(state.logs.map((l) => l.id));
      return;
    }
    const fresh = state.logs.filter((l) => !seen.has(l.id));
    if (fresh.length === 0) return;
    fresh.forEach((l) => seen.add(l.id));
    pending.current.push(...fresh);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const batch = pending.current.splice(0);
      checkPrs(batch);
      checkDayComplete(batch);
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.logs]);

  // New max tests
  useEffect(() => {
    const seen = seenMaxes.current;
    if (seen === null) {
      seenMaxes.current = new Set(state.maxes.map((m) => m.id));
      return;
    }
    const fresh = state.maxes.filter((m) => !seen.has(m.id));
    fresh.forEach((m) => { seen.add(m.id); checkMax(m); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.maxes]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Development only: /?celebrate=day|max|pr|abs plays a sample of each animation
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const demo = new URLSearchParams(window.location.search).get('celebrate');
    const unit = stateRef.current.units;
    if (demo === 'day') celebrate({ kind: 'day', day: 'A', exercises: 7, sets: 22, volume: 7340, prs: 2, unit });
    if (demo === 'max') celebrate({ kind: 'max', lift: 'Squat', from: 80, to: 85, train: 67.5, percent: TRAIN_PERCENT, unit });
    if (demo === 'pr') celebrate({ kind: 'pr', exercise: 'Overhead Press', detail: `50${unit} × 8`, who: 'Rob & Luc' });
    if (demo === 'abs') celebrate({ kind: 'abs', rounds: 12, minutes: 13 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function checkPrs(batch: Log[]) {
    const { logs, exercises, users, units } = stateRef.current;
    const batchIds = new Set(batch.map((l) => l.id));
    const byExercise = new Map<string, { log: Log; who: string[] }>();
    for (const log of batch) {
      if (!isPr(log, logs.filter((l) => !batchIds.has(l.id)))) continue;
      const name = users.find((u) => u.id === log.userId)?.name ?? '';
      const entry = byExercise.get(log.exerciseId) ?? { log, who: [] };
      entry.who.push(name);
      byExercise.set(log.exerciseId, entry);
    }
    byExercise.forEach(({ log, who }) => {
      const exercise = exercises.find((e) => e.id === log.exerciseId)?.name ?? 'Exercise';
      const detail = log.weight > 0 ? `${log.weight}${units} × ${log.reps}` : `${log.reps} reps`;
      celebrate({ kind: 'pr', exercise, detail, who: who.join(' & ') });
    });
  }

  function checkDayComplete(batch: Log[]) {
    const { logs, exercises, activeUserId, routineDays, units } = stateRef.current;
    if (!batch.some((l) => l.userId === activeUserId)) return;
    const today = new Date().toDateString();
    const todays = logs.filter((l) => l.userId === activeUserId && new Date(l.date).toDateString() === today);
    const batchIds = new Set(batch.map((l) => l.id));
    const doneNow = new Set(todays.map((l) => l.exerciseId));
    const doneBefore = new Set(todays.filter((l) => !batchIds.has(l.id)).map((l) => l.exerciseId));

    for (let day = 1; day <= routineDays; day++) {
      const slots = buildDayPlan(day, exercises, stateRef.current.routineEditable).slots.filter((s) => s.mode === 'one');
      if (slots.length === 0) continue;
      const complete = (done: Set<string>) => slots.every((s) => s.exercises.some((e) => done.has(e.id)));
      if (!complete(doneNow) || complete(doneBefore)) continue;
      const key = `gymbro:celebrated:${activeUserId}:${today}:${day}`;
      if (localStorage.getItem(key)) continue;
      localStorage.setItem(key, '1');
      const earlier = logs.filter((l) => !todays.includes(l));
      celebrate({
        kind: 'day',
        day: dayLabel(day),
        exercises: doneNow.size,
        sets: todays.reduce((n, l) => n + (l.sets || 1), 0),
        volume: Math.round(todays.reduce((v, l) => v + l.weight * l.reps * (l.sets || 1), 0)),
        prs: todays.filter((l) => isPr(l, earlier)).length,
        unit: units,
      });
    }
  }

  function checkMax(test: MaxTest) {
    const { maxes, units } = stateRef.current;
    const lift = LIFTS.find((l) => l.key === test.lift);
    const previous = maxes.filter((m) => m.id !== test.id && m.userId === test.userId && m.lift === test.lift);
    const best = previous.length ? Math.max(...previous.map((m) => oneRepMax(m.weight, m.reps))) : null;
    const now = oneRepMax(test.weight, test.reps);
    if (best !== null && now <= best) return;
    celebrate({
      kind: 'max',
      lift: lift?.name ?? test.lift,
      from: best === null ? null : Math.round(best),
      to: Math.round(now),
      train: roundTo((now * TRAIN_PERCENT) / 100, units === 'kg' ? 2.5 : 5),
      percent: TRAIN_PERCENT,
      unit: units,
    });
  }

  return null;
}

/** Beats every earlier set of this person on this exercise (first time ever doesn't count). */
function isPr(log: Log, earlierLogs: Log[]): boolean {
  const history = earlierLogs.filter(
    (l) => l.userId === log.userId && l.exerciseId === log.exerciseId && new Date(l.date) < new Date(log.date)
  );
  if (history.length === 0) return false;
  if (log.weight > 0) {
    const best = Math.max(...history.map((l) => oneRepMax(l.weight, l.reps)));
    return oneRepMax(log.weight, log.reps) > best + 0.01;
  }
  // bodyweight (e.g. pull-ups): more reps than ever
  const bodyweight = history.filter((l) => l.weight === 0);
  return bodyweight.length > 0 && log.reps > Math.max(...bodyweight.map((l) => l.reps));
}
