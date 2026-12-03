import { useState } from 'react';
import { motion } from 'framer-motion';
import { Users, ChevronDown, Trash2 } from 'lucide-react';
import { useGym } from '../context/GymContext';
import {
  LIFTS,
  TEST_PROTOCOL,
  Lift,
  oneRepMax,
  repsAt,
  roundTo,
  latestTest,
  estimateFromLogs,
} from '../utils/maxes';

const PERCENTS = [70, 75, 80, 85];
const DEFAULT_PERCENT = 80; // what the trainer recommends

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function Maxes() {
  const { state, setActiveUser } = useGym();
  const [percent, setPercent] = useState(DEFAULT_PERCENT);
  const [showProtocol, setShowProtocol] = useState(false);
  const activeUser = state.users.find((u) => u.id === state.activeUserId);

  const toggleUser = () => {
    const currentIndex = state.users.findIndex((u) => u.id === state.activeUserId);
    const nextIndex = (currentIndex + 1) % state.users.length;
    setActiveUser(state.users[nextIndex].id);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="pb-24 pt-6 px-4 sm:px-6 max-w-md mx-auto w-full min-h-screen">

      <header className="flex justify-between items-center mb-2">
        <h1 className="text-3xl font-black text-white tracking-tight">
          Massi<span className="text-lime-400">mali</span>
        </h1>
        <button
          onClick={toggleUser}
          className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-full py-1.5 px-3 hover:bg-zinc-800 transition-colors">
          <div className={`w-3 h-3 rounded-full ${activeUser?.color}`} />
          <span className="text-sm font-medium text-white">{activeUser?.name}</span>
          <Users className="w-4 h-4 text-zinc-500 ml-1" />
        </button>
      </header>
      <p className="text-zinc-500 text-sm mb-6">
        Your max on the big lifts, and the weight to train with.
      </p>

      {!state.maxesAvailable && (
        <div className="bg-amber-400/10 border border-amber-400/30 text-amber-200 text-sm rounded-2xl p-4 mb-6">
          To save tests, run <code className="text-amber-100">supabase-maxes.sql</code> in the
          Supabase SQL Editor. The estimates from your logged sets already work.
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-zinc-400">Train at</span>
        <div className="flex gap-2">
          {PERCENTS.map((p) => (
            <button
              key={p}
              onClick={() => setPercent(p)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${percent === p ? 'bg-lime-400 text-zinc-950' : 'bg-zinc-900 text-zinc-400 hover:text-white'}`}>
              {p}%
            </button>
          ))}
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl mb-6 overflow-hidden">
        <button
          onClick={() => setShowProtocol((v) => !v)}
          className="w-full p-4 flex items-center justify-between text-white font-medium">
          How to test your max
          <ChevronDown className={`w-5 h-5 text-zinc-500 transition-transform ${showProtocol ? 'rotate-180' : ''}`} />
        </button>
        {showProtocol && (
          <div className="px-4 pb-4 text-sm text-zinc-400 space-y-3">
            <p>
              You don't need a true 1-rep max: it is the riskiest set you can do and takes
              practice. Do the heaviest clean <b className="text-zinc-200">3 reps</b> (5 for the
              overhead press) and the app works out your 1RM from it, within a few kg.
            </p>
            <ol className="list-decimal pl-5 space-y-1.5">
              {TEST_PROTOCOL.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {LIFTS.map((lift) => (
          <LiftCard key={lift.key} lift={lift} percent={percent} />
        ))}
      </div>
    </motion.div>
  );
}

function LiftCard({ lift, percent }: { lift: Lift; percent: number }) {
  const { state, addMax, deleteMax } = useGym();
  const userId = state.activeUserId;
  const unit = state.units;
  const step = unit === 'kg' ? 2.5 : 5;

  const [recording, setRecording] = useState(false);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState(String(lift.testReps));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showTips, setShowTips] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const test = latestTest(state.maxes, userId, lift.key);
  const estimate = test ? null : estimateFromLogs(lift, state.exercises, state.logs, userId);
  const oneRm = test ? oneRepMax(test.weight, test.reps) : estimate?.oneRm ?? null;
  const train = oneRm ? roundTo((oneRm * percent) / 100, step) : null;
  const maxReps = oneRm && train ? repsAt(oneRm, train) : null;
  const history = state.maxes
    .filter((m) => m.userId === userId && m.lift === lift.key)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weight);
    const r = parseInt(reps, 10);
    if (saving || !(w > 0) || !(r >= 1 && r <= 10)) return;
    setSaving(true);
    setError('');
    const ok = await addMax({ userId, lift: lift.key, weight: w, reps: r });
    setSaving(false);
    if (ok) {
      setRecording(false);
      setWeight('');
      setReps(String(lift.testReps));
    } else {
      setError('Could not save the test. Has supabase-maxes.sql been run?');
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-white font-bold text-lg">{lift.name}</h3>
        <span className="text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-400 px-2 py-1 rounded-md">
          Test: {lift.testReps} reps
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-zinc-800/60 rounded-xl p-3">
          <div className="text-xs text-zinc-500">Max (1RM)</div>
          <div className="text-2xl font-black text-white">
            {oneRm ? `${test?.reps === 1 ? fmt(oneRm) : Math.round(oneRm)} ${unit}` : '—'}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            {test
              ? `test ${fmt(test.weight)} × ${test.reps} · ${shortDate(test.date)}`
              : estimate
                ? `estimate from ${fmt(estimate.weight)} × ${estimate.reps} · ${shortDate(estimate.date)}`
                : 'no data yet'}
          </div>
        </div>
        <div className="bg-lime-400/10 border border-lime-400/20 rounded-xl p-3">
          <div className="text-xs text-lime-400/80">Train at {percent}%</div>
          <div className="text-2xl font-black text-lime-400">{train ? `${fmt(train)} ${unit}` : '—'}</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">
            {maxReps && maxReps > 2
              ? `≈${maxReps} reps max · sets of ${maxReps - 2}–${maxReps - 1}`
              : maxReps
                ? `≈${maxReps} reps max`
                : 'record a test'}
          </div>
        </div>
      </div>
      {!test && estimate && (
        <p className="text-[11px] text-amber-300/80 mt-2">
          Estimated from your training sets. Record a test for a precise number.
        </p>
      )}

      <div className="flex gap-2 mt-3">
        <button
          onClick={() => setShowTips((v) => !v)}
          className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium rounded-xl py-2 transition-colors">
          {showTips ? 'Hide tips' : 'Test tips'}
        </button>
        <button
          disabled={!state.maxesAvailable}
          onClick={() => { setRecording((v) => !v); setError(''); }}
          className="flex-1 bg-lime-400 hover:bg-lime-500 text-zinc-950 text-sm font-bold rounded-xl py-2 transition-colors disabled:opacity-40 disabled:hover:bg-lime-400">
          {recording ? 'Cancel' : 'Record test'}
        </button>
      </div>

      {showTips && (
        <ul className="mt-3 text-sm text-zinc-400 space-y-1.5 list-disc pl-5">
          <li>
            Test: the heaviest weight you can lift for {lift.testReps} clean reps.
          </li>
          {lift.tips.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
      )}

      {recording && (
        <form onSubmit={save} className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <label className="block">
            <span className="block text-[10px] font-medium text-zinc-500 mb-1 uppercase tracking-wider">
              Weight ({unit})
            </span>
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-lime-400"
              placeholder="0"
              required
              autoFocus />
          </label>
          <label className="block">
            <span className="block text-[10px] font-medium text-zinc-500 mb-1 uppercase tracking-wider">
              Reps done
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={10}
              value={reps}
              onChange={(e) => setReps(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-lime-400"
              required />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="bg-lime-400 hover:bg-lime-500 text-zinc-950 font-bold rounded-xl px-4 py-2 disabled:opacity-50">
            {saving ? '…' : 'Save'}
          </button>
          {weight && parseFloat(weight) > 0 && parseInt(reps, 10) >= 1 && (
            <p className="col-span-3 text-xs text-zinc-500">
              → 1RM ≈ {Math.round(oneRepMax(parseFloat(weight), parseInt(reps, 10)))} {unit}
            </p>
          )}
          {error && <p className="col-span-3 text-xs text-rose-400">{error}</p>}
        </form>
      )}

      {history.length > 0 && (
        <div className="mt-3 pt-3 border-t border-zinc-800 space-y-1.5">
          {history.map((m) => (
            <div key={m.id} className="flex items-center justify-between text-sm">
              <span className="text-zinc-500 w-16">{shortDate(m.date)}</span>
              <span className="text-zinc-300 flex-1">
                {fmt(m.weight)} × {m.reps} → {Math.round(oneRepMax(m.weight, m.reps))} {unit}
              </span>
              {confirmDeleteId === m.id ? (
                <button
                  onClick={() => { deleteMax(m.id); setConfirmDeleteId(null); }}
                  className="text-xs font-bold text-white bg-rose-500 rounded-lg px-2 py-1">
                  Delete?
                </button>
              ) : (
                <button
                  onClick={() => setConfirmDeleteId(m.id)}
                  aria-label="Delete test"
                  className="p-1 text-zinc-600 hover:text-rose-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
