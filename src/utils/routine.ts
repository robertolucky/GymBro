import { Exercise } from '../context/GymContext';

/**
 * The A/B routine as slots, in the order to train them. Each slot is one job:
 *  - 'one': the exercises are alternatives — do ONE of them (rotate, or take the
 *    one whose machine is free);
 *  - 'any': optional extras — add any of them if there is time.
 * Exercises are matched by name. An exercise shows in a slot only while its
 * training days (editable in the app) include that day; anything else planned
 * for the day appears under "More".
 */
export type SlotMode = 'one' | 'any';
export type SlotDef = { label: string; mode: SlotMode; exercises: string[] };

export const ROUTINE: Record<number, SlotDef[]> = {
  1: [
    { label: 'Legs', mode: 'one', exercises: ['Squat', 'Leg Press'] },
    { label: 'Chest press', mode: 'one', exercises: ['Bench barbell press', 'Dumbbell Press', 'Wide chest press'] },
    { label: 'Row', mode: 'one', exercises: ['Cable Row'] },
    { label: 'Shoulder press', mode: 'one', exercises: ['Overhead Press'] },
    { label: 'Quads', mode: 'one', exercises: ['Leg Extension'] },
    { label: 'Hamstrings', mode: 'one', exercises: ['Leg Curl'] },
    { label: 'Rear delts', mode: 'one', exercises: ['Face Pull'] },
    { label: 'Biceps', mode: 'one', exercises: ['Bicep Curls'] },
  ],
  2: [
    { label: 'Hinge', mode: 'one', exercises: ['Deadlift', 'Romanian Deadlift'] },
    { label: 'Upper chest', mode: 'one', exercises: ['Incline Dumbbell Press', 'Chest Fly'] },
    { label: 'Vertical pull', mode: 'one', exercises: ['Lat Pulldown', 'Pull-ups'] },
    { label: 'Traps', mode: 'one', exercises: ['Shrug'] },
    { label: 'Side delts', mode: 'one', exercises: ['Lateral Raises'] },
    { label: 'Front delts', mode: 'one', exercises: ['Front Raises'] },
    { label: 'Triceps', mode: 'one', exercises: ['Triceps Machine', 'French Press', 'Triceps Cable'] },
    { label: 'Extras', mode: 'any', exercises: ['Leg close', 'Leg open', 'Glute Machine'] },
  ],
};

export type PlannedSlot = { label: string; mode: SlotMode; exercises: Exercise[] };
export type DayPlan = { slots: PlannedSlot[]; more: Exercise[] };

const norm = (name: string) => name.trim().toLowerCase();

export function buildDayPlan(day: number, exercises: Exercise[]): DayPlan {
  const onDay = exercises.filter((e) => e.days?.includes(day));
  const used = new Set<string>();
  const slots: PlannedSlot[] = [];
  for (const def of ROUTINE[day] ?? []) {
    const list = def.exercises
      .map((name) => onDay.find((e) => norm(e.name) === norm(name) && !used.has(e.id)))
      .filter((e): e is Exercise => Boolean(e));
    list.forEach((e) => used.add(e.id));
    if (list.length > 0) slots.push({ label: def.label, mode: def.mode, exercises: list });
  }
  return { slots, more: onDay.filter((e) => !used.has(e.id)) };
}
