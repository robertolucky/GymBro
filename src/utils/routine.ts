import { Exercise } from '../context/GymContext';

/**
 * A routine day is a list of slots, in training order:
 *  - mode 'one': standard step. Exercises in the same slot are alternatives —
 *    do ONE of them (rotate, or take the one whose machine is free);
 *  - mode 'any': the optional extras at the end — add any if there is time.
 *
 * The plan lives in the exercises table (slot / optional / position, added by
 * supabase-routine.sql) and is edited in the app. Until that script has run,
 * DEFAULT_ROUTINE below is used instead (it is also what the script seeds).
 */
export type SlotMode = 'one' | 'any';
export type SlotDef = { label: string; mode: SlotMode; exercises: string[] };

export const OPTIONAL_LABEL = 'Optional';

export const DEFAULT_ROUTINE: Record<number, SlotDef[]> = {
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
    { label: OPTIONAL_LABEL, mode: 'any', exercises: ['Leg close', 'Leg open', 'Glute Machine'] },
  ],
};

export type PlannedSlot = { key: string; label: string; mode: SlotMode; exercises: Exercise[] };
export type DayPlan = { slots: PlannedSlot[]; more: Exercise[] };

const norm = (name: string) => name.trim().toLowerCase();
const pos = (e: Exercise) => e.position ?? Number.MAX_SAFE_INTEGER;
const byPosition = (a: Exercise, b: Exercise) => pos(a) - pos(b) || a.name.localeCompare(b.name);

export function buildDayPlan(day: number, exercises: Exercise[], fromData: boolean): DayPlan {
  return fromData ? planFromData(day, exercises) : planFromDefaults(day, exercises);
}

function planFromData(day: number, exercises: Exercise[]): DayPlan {
  const onDay = exercises.filter((e) => e.days?.includes(day));
  const groups = new Map<string, Exercise[]>();
  for (const e of onDay.filter((x) => !x.optional)) {
    // no slot name: a step of its own
    const key = e.slot?.trim() ? `slot:${norm(e.slot)}` : `solo:${e.id}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const slots: PlannedSlot[] = Array.from(groups.entries())
    .map(([key, list]) => {
      list.sort(byPosition);
      return { key, label: list[0].slot?.trim() || list[0].name, mode: 'one' as const, exercises: list };
    })
    .sort((a, b) => pos(a.exercises[0]) - pos(b.exercises[0]) || a.label.localeCompare(b.label));
  const optional = onDay.filter((e) => e.optional).sort(byPosition);
  if (optional.length > 0) slots.push({ key: 'optional', label: OPTIONAL_LABEL, mode: 'any', exercises: optional });
  return { slots, more: [] };
}

function planFromDefaults(day: number, exercises: Exercise[]): DayPlan {
  const onDay = exercises.filter((e) => e.days?.includes(day));
  const used = new Set<string>();
  const slots: PlannedSlot[] = [];
  for (const def of DEFAULT_ROUTINE[day] ?? []) {
    const list = def.exercises
      .map((name) => onDay.find((e) => norm(e.name) === norm(name) && !used.has(e.id)))
      .filter((e): e is Exercise => Boolean(e));
    list.forEach((e) => used.add(e.id));
    if (list.length > 0) slots.push({ key: def.label, label: def.label, mode: def.mode, exercises: list });
  }
  return { slots, more: onDay.filter((e) => !used.has(e.id)) };
}

export type ExerciseUpdate = { id: string; data: Partial<Pick<Exercise, 'slot' | 'optional' | 'position'>> };

/**
 * Positions that put the day's slots in `ordered` order: slot k gets k*10,
 * k*10+1, ... and the optional extras 1000+. Returns only what changes.
 */
export function renumber(ordered: PlannedSlot[]): ExerciseUpdate[] {
  const updates: ExerciseUpdate[] = [];
  let k = 0;
  for (const slot of ordered) {
    const base = slot.mode === 'any' ? 1000 : ++k * 10;
    slot.exercises.forEach((e, j) => {
      if (e.position !== base + j) updates.push({ id: e.id, data: { position: base + j } });
    });
  }
  return updates;
}

/** Move standard slot `index` one place up (-1) or down (+1); extras stay last. */
export function moveSlot(plan: DayPlan, index: number, dir: -1 | 1): ExerciseUpdate[] {
  const standard = plan.slots.filter((s) => s.mode === 'one');
  const target = index + dir;
  if (target < 0 || target >= standard.length) return [];
  const ordered = [...standard];
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  return renumber([...ordered, ...plan.slots.filter((s) => s.mode === 'any')]);
}

/**
 * Where `exercise` goes in the plan of `day`: optional, or standard in slot
 * `slot` (an existing one makes it an alternative there; a new name, or null,
 * makes a step of its own at the end).
 */
export function placeExercise(
  exercise: Exercise, day: number, exercises: Exercise[], placement: { optional: boolean; slot: string | null }
): ExerciseUpdate['data'] {
  const others = exercises.filter((e) => e.id !== exercise.id && e.days?.includes(day));
  const maxPos = (list: Exercise[], floor: number) =>
    Math.max(floor, ...list.map((e) => e.position ?? floor));
  if (placement.optional) {
    return { optional: true, slot: exercise.slot ?? null, position: maxPos(others.filter((e) => e.optional), 1000) + 1 };
  }
  const name = placement.slot?.trim() || null;
  const mates = name ? others.filter((e) => !e.optional && norm(e.slot ?? '') === norm(name)) : [];
  const position = mates.length > 0
    ? maxPos(mates, 0) + 1                                         // join that slot
    : maxPos(others.filter((e) => !e.optional && (e.position ?? 0) < 1000), 0) + 10; // new step at the end
  return { optional: false, slot: name, position };
}

/** Slot names used by standard exercises on a day (for the slot picker). */
export function slotNames(day: number, exercises: Exercise[]): string[] {
  const names = new Map<string, string>();
  exercises
    .filter((e) => e.days?.includes(day) && !e.optional && e.slot?.trim())
    .sort(byPosition)
    .forEach((e) => names.set(norm(e.slot as string), (e.slot as string).trim()));
  return Array.from(names.values());
}
