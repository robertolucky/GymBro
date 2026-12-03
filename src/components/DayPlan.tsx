import { Check, TrendingUp } from 'lucide-react';
import { Exercise, useGym } from '../context/GymContext';
import { getOverloadSuggestion } from '../utils/overload';
import { buildDayPlan, PlannedSlot } from '../utils/routine';
import { FreshnessGauge } from './ExerciseCard';

type DayPlanProps = {
  day: number;
  getSessionsMissed: (exerciseId: string) => number;
  onSelect: (exercise: Exercise) => void;
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/**
 * A routine day as numbered slots. Exercises in the same slot are alternatives:
 * radio markers, an "or" between them, and once one is logged today the slot is
 * done and the others fade. Extras are optional (checkbox markers).
 */
export function DayPlan({ day, getSessionsMissed, onSelect }: DayPlanProps) {
  const { state } = useGym();
  const plan = buildDayPlan(day, state.exercises);
  const today = new Date().toDateString();
  const doneToday = new Set(
    state.logs
      .filter((l) => l.userId === state.activeUserId && new Date(l.date).toDateString() === today)
      .map((l) => l.exerciseId)
  );
  let number = 0;

  if (plan.slots.length === 0 && plan.more.length === 0) {
    return <p className="text-center text-zinc-500 py-12">No exercises on this day.</p>;
  }

  return (
    <div className="space-y-5">
      <p className="text-xs text-zinc-500 px-1">
        Do one exercise from each numbered slot, in order. Exercises in the same slot replace each other.
      </p>
      {plan.slots.map((slot, i) => {
        const label = slot.mode === 'one' ? String(++number) : '+';
        return (
          <SlotSection
            key={`${i}-${slot.label}`}
            badge={label}
            slot={slot}
            doneToday={doneToday}
            getSessionsMissed={getSessionsMissed}
            onSelect={onSelect} />
        );
      })}
      {plan.more.length > 0 && (
        <SlotSection
          badge="•"
          slot={{ label: 'More', mode: 'any', exercises: plan.more }}
          note="not in a slot"
          doneToday={doneToday}
          getSessionsMissed={getSessionsMissed}
          onSelect={onSelect} />
      )}
    </div>
  );
}

function SlotSection({
  badge, slot, note, doneToday, getSessionsMissed, onSelect,
}: {
  badge: string;
  slot: PlannedSlot;
  note?: string;
  doneToday: Set<string>;
  getSessionsMissed: (exerciseId: string) => number;
  onSelect: (exercise: Exercise) => void;
}) {
  const { state } = useGym();
  const isChoice = slot.mode === 'one' && slot.exercises.length > 1;
  const chosen = slot.exercises.find((e) => doneToday.has(e.id));
  const slotDone = slot.mode === 'one' && Boolean(chosen);
  // Rotation hint: the alternative left alone the longest
  const next = isChoice && !slotDone
    ? slot.exercises.reduce((a, b) => (getSessionsMissed(b.id) > getSessionsMissed(a.id) ? b : a))
    : null;

  const status = slotDone
    ? '✓ done'
    : note ?? (isChoice ? `pick 1 of ${slot.exercises.length}` : slot.mode === 'any' ? 'optional' : '');

  return (
    <section>
      <div className="flex items-center justify-between mb-2 px-1">
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${slotDone ? 'bg-lime-400 text-zinc-950' : 'bg-zinc-800 text-zinc-300'}`}>
            {badge}
          </span>
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">{slot.label}</h3>
        </div>
        <span className={`text-xs font-medium ${slotDone ? 'text-lime-400' : isChoice ? 'text-amber-300' : 'text-zinc-500'}`}>
          {status}
        </span>
      </div>

      <div className={`bg-zinc-900 border rounded-2xl overflow-hidden ${slotDone ? 'border-lime-400/40' : 'border-zinc-800'}`}>
        {slot.exercises.map((exercise, i) => {
          const last = state.logs
            .filter((l) => l.exerciseId === exercise.id && l.userId === state.activeUserId)
            .sort((a, b) => b.date.localeCompare(a.date))[0];
          const suggestion = getOverloadSuggestion(exercise.id, state.activeUserId, state.logs, state.units);
          const done = doneToday.has(exercise.id);
          const faded = slotDone && !done;
          return (
            <div key={exercise.id}>
              {i > 0 && (isChoice ? <OrDivider /> : <div className="h-px bg-zinc-800 mx-4" />)}
              <button
                onClick={() => onSelect(exercise)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-zinc-800/50 transition ${faded ? 'opacity-40' : ''}`}>
                <Marker shape={slot.mode === 'any' ? 'square' : 'circle'} checked={done} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                    <span className="text-white font-semibold leading-snug">{exercise.name}</span>
                    {next?.id === exercise.id && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-lime-400 border border-lime-400/40 rounded px-1.5 py-px">
                        next
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span>
                      {last
                        ? `${last.weight}${state.units} × ${last.reps} × ${last.sets} · ${shortDate(last.date)}`
                        : 'No logs yet'}
                    </span>
                    {suggestion && (
                      <span className="flex items-center gap-0.5 text-lime-400 font-bold">
                        <TrendingUp className="w-3 h-3" /> try {suggestion.suggestedWeight}{state.units}
                      </span>
                    )}
                  </div>
                </div>
                <FreshnessGauge sessionsMissed={getSessionsMissed(exercise.id)} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function OrDivider() {
  return (
    <div className="relative h-px bg-zinc-800 mx-4">
      <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 bg-zinc-900 px-2 text-[10px] font-black tracking-widest text-amber-300/80">
        OR
      </span>
    </div>
  );
}

function Marker({ shape, checked }: { shape: 'circle' | 'square'; checked: boolean }) {
  const round = shape === 'circle' ? 'rounded-full' : 'rounded-md';
  return (
    <span
      className={`w-5 h-5 flex-shrink-0 flex items-center justify-center border-2 ${round} ${checked ? 'bg-lime-400 border-lime-400' : 'border-zinc-600'}`}>
      {checked && <Check className="w-3.5 h-3.5 text-zinc-950" strokeWidth={3} />}
    </span>
  );
}
