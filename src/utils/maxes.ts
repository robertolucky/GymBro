import { Exercise, Log, MaxTest } from '../context/GymContext';

export type Lift = {
  key: string;
  name: string;
  /** exercise names (lower case) whose logged sets feed the estimate */
  exerciseNames: string[];
  /** reps to do in the max test: a 3- or 5-rep max is safer than a true single */
  testReps: number;
  tips: string[];
};

export const LIFTS: Lift[] = [
  {
    key: 'squat',
    name: 'Squat',
    exerciseNames: ['squat'],
    testReps: 3,
    tips: [
      'In a rack, with the safety bars just below your lowest position.',
      'Same depth on every rep: hip crease at least level with the knee.',
      'Stop the test if your knees cave in or your hips rise before your chest.',
    ],
  },
  {
    key: 'bench',
    name: 'Bench Press',
    exerciseNames: ['bench barbell press', 'bench press'],
    testReps: 3,
    tips: [
      'With a spotter (or safety arms set just above your chest).',
      'Touch the chest on every rep, no bounce; glutes stay on the bench.',
      'A rep only counts if you lock it out without help.',
    ],
  },
  {
    key: 'deadlift',
    name: 'Deadlift',
    exerciseNames: ['deadlift'],
    testReps: 3,
    tips: [
      'Put the bar down and reset before each rep, no bouncing off the floor.',
      'Stop the moment your lower back starts to round: that rep does not count.',
      'Bar stays close to the legs all the way up; finish standing tall, no leaning back.',
    ],
  },
  {
    key: 'ohp',
    name: 'Overhead Press',
    exerciseNames: ['overhead press'],
    testReps: 5,
    tips: [
      '5 reps rather than 3: heavy presses quickly turn into a lower-back arch.',
      'Strict: no knee dip or leg drive; squeeze glutes and abs.',
      'Bar finishes over the middle of the foot, head through the arms.',
    ],
  },
];

export const TEST_PROTOCOL = [
  'Test fresh: at the start of a session, after your usual warm-up, not after other heavy work.',
  'Warm up with the bar ×10, then about 50% ×5, 70% ×3 and 85% ×1 of the max you expect.',
  'Then up to 3 attempts at the test reps, adding 2.5–5 kg each time, resting 3–5 min between them.',
  'Only clean reps count. Stop when form breaks or a rep turns into a grind: no failed reps.',
  'Retest every 6–8 weeks, or when the training weight starts to feel easy.',
];

/** Estimated 1-rep max (Epley). Accurate for tests of 1–5 reps, rougher above ~10. */
export function oneRepMax(weight: number, reps: number): number {
  return reps <= 1 ? weight : weight * (1 + reps / 30);
}

/** How many reps one can do at `weight` given a 1RM (inverse Epley). */
export function repsAt(oneRm: number, weight: number): number {
  return weight >= oneRm ? 1 : Math.floor(30 * (oneRm / weight - 1));
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function latestTest(maxes: MaxTest[], userId: string, liftKey: string): MaxTest | undefined {
  return maxes
    .filter((m) => m.userId === userId && m.lift === liftKey)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

export type LogEstimate = { oneRm: number; weight: number; reps: number; date: string };

/** Best estimated 1RM from the user's logged sets of this lift in the last `days` days. */
export function estimateFromLogs(
  lift: Lift,
  exercises: Exercise[],
  logs: Log[],
  userId: string,
  days = 90
): LogEstimate | null {
  const ids = new Set(
    exercises.filter((e) => lift.exerciseNames.includes(e.name.trim().toLowerCase())).map((e) => e.id)
  );
  const since = Date.now() - days * 24 * 3600 * 1000;
  let best: LogEstimate | null = null;
  for (const l of logs) {
    if (l.userId !== userId || !ids.has(l.exerciseId) || l.weight <= 0) continue;
    if (new Date(l.date).getTime() < since) continue;
    const est = oneRepMax(l.weight, l.reps);
    if (!best || est > best.oneRm) best = { oneRm: est, weight: l.weight, reps: l.reps, date: l.date };
  }
  return best;
}
