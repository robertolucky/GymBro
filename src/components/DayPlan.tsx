import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, TrendingUp, ChevronUp, ChevronDown, ArrowUpDown } from 'lucide-react';
import { Exercise, useGym } from '../context/GymContext';
import { getOverloadSuggestion } from '../utils/overload';
import { buildDayPlan, moveSlot, PlannedSlot } from '../utils/routine';
import { dayLabel } from '../utils/dayLabel';
import { FreshnessGauge } from './ExerciseCard';

type DayPlanProps = {
  day: number;
  getSessionsMissed: (exerciseId: string) => number;
  onSelect: (exercise: Exercise) => void;
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/**
 * A routine day as numbered steps. Exercises in the same step are alternatives:
 * radio markers, an "or" between them, and once one is logged today the step is
 * done and the others fade. Optional exercises come last (checkbox markers).
 */
export function DayPlan({ day, getSessionsMissed, onSelect }: DayPlanProps) {
  const { state, updateExercise } = useGym();
  const [reordering, setReordering] = useState(false);
  const plan = buildDayPlan(day, state.exercises, state.routineEditable);
  const today = new Date().toDateString();
  const doneToday = new Set(
    state.logs
      .filter((l) => l.userId === state.activeUserId && new Date(l.date).toDateString() === today)
      .map((l) => l.exerciseId)
  );
  const steps = plan.slots.filter((s) => s.mode === 'one');
  const doneSteps = steps.filter((s) => s.exercises.some((e) => doneToday.has(e.id))).length;
  const complete = steps.length > 0 && doneSteps === steps.length;

  if (plan.slots.length === 0 && plan.more.length === 0) {
    return <p className="text-center text-zinc-500 py-12">No exercises on this day.</p>;
  }

  const move = (index: number, dir: -1 | 1) =>
    moveSlot(plan, index, dir).forEach((u) => updateExercise(u.id, u.data));

  let number = 0;
  return (
    <div className="space-y-5">
      <DayProgress day={day} done={doneSteps} total={steps.length} complete={complete} />

      <div className="flex items-start justify-between gap-3 px-1">
        <p className="text-xs text-zinc-500">
          {reordering
            ? 'Move steps with the arrows. Tap an exercise to change its slot or make it optional.'
            : 'One exercise per numbered step, in order. Exercises in the same step replace each other.'}
        </p>
        {state.routineEditable && (
          <button
            onClick={() => setReordering((v) => !v)}
            className={`flex-shrink-0 flex items-center gap-1 text-xs font-bold rounded-lg px-2.5 py-1.5 transition-colors ${reordering ? 'bg-lime-400 text-zinc-950' : 'bg-zinc-900 text-zinc-400 hover:text-white'}`}>
            <ArrowUpDown className="w-3.5 h-3.5" />
            {reordering ? 'Done' : 'Reorder'}
          </button>
        )}
      </div>

      {plan.slots.map((slot, i) => {
        const stepIndex = slot.mode === 'one' ? number++ : -1;
        return (
          <motion.div key={slot.key} layout transition={{ type: 'spring', damping: 26, stiffness: 300 }}>
            <SlotSection
              badge={slot.mode === 'one' ? String(stepIndex + 1) : '+'}
              slot={slot}
              doneToday={doneToday}
              getSessionsMissed={getSessionsMissed}
              onSelect={onSelect}
              controls={reordering && slot.mode === 'one' ? {
                up: stepIndex > 0 ? () => move(stepIndex, -1) : undefined,
                down: stepIndex < steps.length - 1 ? () => move(stepIndex, 1) : undefined,
              } : undefined}
              index={i} />
          </motion.div>
        );
      })}
      {plan.more.length > 0 && (
        <SlotSection
          badge="•"
          slot={{ key: 'more', label: 'More', mode: 'any', exercises: plan.more }}
          note="not in the plan"
          doneToday={doneToday}
          getSessionsMissed={getSessionsMissed}
          onSelect={onSelect}
          index={plan.slots.length} />
      )}
    </div>
  );
}

function DayProgress({ day, done, total, complete }: { day: number; done: number; total: number; complete: boolean }) {
  const pct = total > 0 ? (done / total) * 100 : 0;
  return (
    <div className={`rounded-2xl p-4 border transition-colors duration-500 ${complete ? 'border-amber-400/50 bg-amber-400/10' : 'border-zinc-800 bg-zinc-900'}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-bold text-white">
          {complete ? `Day ${dayLabel(day)} complete 🏆` : done > 0 ? `Day ${dayLabel(day)} · keep going` : `Day ${dayLabel(day)} · today`}
        </span>
        <motion.span
          key={done}
          initial={{ scale: 1.6 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', damping: 10, stiffness: 400 }}
          className={`text-sm font-black tabular-nums ${complete ? 'text-amber-300' : 'text-lime-400'}`}>
          {done}/{total}
        </motion.span>
      </div>
      <div className="relative h-2.5 bg-zinc-800 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${complete ? 'bg-gradient-to-r from-amber-300 to-amber-500' : 'bg-lime-400'}`}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', damping: 18, stiffness: 110 }} />
        {complete && (
          <motion.div
            className="absolute inset-y-0 w-12 bg-white/50 blur-[3px] -skew-x-12"
            initial={{ x: -60 }}
            animate={{ x: 420 }}
            transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }} />
        )}
      </div>
    </div>
  );
}

function SlotSection({
  badge, slot, note, doneToday, getSessionsMissed, onSelect, controls, index,
}: {
  badge: string;
  slot: PlannedSlot;
  note?: string;
  doneToday: Set<string>;
  getSessionsMissed: (exerciseId: string) => number;
  onSelect: (exercise: Exercise) => void;
  controls?: { up?: () => void; down?: () => void };
  index: number;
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
    : note ?? (isChoice ? `pick 1 of ${slot.exercises.length}` : slot.mode === 'any' ? 'any, if there is time' : '');

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 10) * 0.04 }}>
      <div className="flex items-center justify-between mb-2 px-1">
        <div className="flex items-center gap-2">
          <motion.span
            key={slotDone ? 'done' : 'todo'}
            initial={slotDone ? { scale: 0.3, rotate: -90 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', damping: 9, stiffness: 300 }}
            className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${slotDone ? 'bg-lime-400 text-zinc-950' : 'bg-zinc-800 text-zinc-300'}`}>
            {slotDone ? <Check className="w-3.5 h-3.5" strokeWidth={3.5} /> : badge}
          </motion.span>
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">{slot.label}</h3>
        </div>
        {controls ? (
          <div className="flex gap-1">
            <ArrowButton onClick={controls.up} label="Move up"><ChevronUp className="w-4 h-4" /></ArrowButton>
            <ArrowButton onClick={controls.down} label="Move down"><ChevronDown className="w-4 h-4" /></ArrowButton>
          </div>
        ) : (
          <span className={`text-xs font-medium ${slotDone ? 'text-lime-400' : isChoice ? 'text-amber-300' : 'text-zinc-500'}`}>
            {status}
          </span>
        )}
      </div>

      <div className={`bg-zinc-900 border rounded-2xl overflow-hidden transition-colors duration-500 ${slotDone ? 'border-lime-400/40' : 'border-zinc-800'}`}>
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
                className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-zinc-800/50 transition duration-500 ${faded ? 'opacity-40' : ''}`}>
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
    </motion.section>
  );
}

function ArrowButton({ onClick, label, children }: { onClick?: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      aria-label={label}
      className="w-8 h-8 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 flex items-center justify-center disabled:opacity-25 transition-colors">
      {children}
    </button>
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
      className={`relative w-5 h-5 flex-shrink-0 flex items-center justify-center border-2 transition-colors duration-300 ${round} ${checked ? 'bg-lime-400 border-lime-400' : 'border-zinc-600'}`}>
      <AnimatePresence>
        {checked && (
          <motion.span
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', damping: 8, stiffness: 400, delay: 0.1 }}>
            <Check className="w-3.5 h-3.5 text-zinc-950" strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
      {checked && (
        // ripple when the check lands
        <motion.span
          className={`absolute inset-0 ${round} border-2 border-lime-400`}
          initial={{ scale: 1, opacity: 0.8 }}
          animate={{ scale: 2.4, opacity: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }} />
      )}
    </span>
  );
}
