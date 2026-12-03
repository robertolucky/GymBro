import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, animate, motion, useReducedMotion } from 'framer-motion';
import { Flame, Medal, Timer, Trophy, LucideIcon } from 'lucide-react';
import { Confetti, ConfettiStyle } from './Confetti';

export type CelebrationEvent =
  | { kind: 'day'; day: string; exercises: number; sets: number; volume: number; prs: number; unit: string }
  | { kind: 'max'; lift: string; from: number | null; to: number; train: number; percent: number; unit: string }
  | { kind: 'pr'; exercise: string; detail: string; who: string }
  | { kind: 'abs'; rounds: number; minutes: number };

type Toast = { id: number; event: Extract<CelebrationEvent, { kind: 'pr' | 'abs' }> };
type Overlay = { id: number; event: Extract<CelebrationEvent, { kind: 'day' | 'max' }> };
type Burst = { id: number; style: ConfettiStyle; palette: 'lime' | 'gold' };

const CelebrationContext = createContext<{ celebrate: (e: CelebrationEvent) => void }>({
  celebrate: () => undefined,
});
export const useCelebration = () => useContext(CelebrationContext);

const HYPE = [
  'Gains secured. 💾',
  'Beast mode: complete.',
  'Your future self says thanks.',
  "That's how it's done.",
  'Muscles: notified.',
  'Consistency beats motivation.',
  'Another brick in the wall. 🧱',
  'Now eat, sleep, repeat.',
];

let nextId = 1;

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);

  const confetti = useCallback((style: ConfettiStyle, palette: 'lime' | 'gold') => {
    if (reduceMotion) return;
    setBursts((b) => [...b, { id: nextId++, style, palette }]);
  }, [reduceMotion]);

  const celebrate = useCallback((event: CelebrationEvent) => {
    const big = event.kind === 'day' || event.kind === 'max';
    navigator.vibrate?.(big ? [40, 60, 40, 60, 140] : [35]);
    if (event.kind === 'day' || event.kind === 'max') {
      setOverlays((o) => [...o, { id: nextId++, event }]);
      confetti(event.kind === 'day' ? 'cannons' : 'burst', event.kind === 'day' ? 'lime' : 'gold');
    } else {
      setToasts((t) => [...t, { id: nextId++, event }]);
      if (event.kind === 'abs') confetti('burst', 'lime');
    }
  }, [confetti]);

  const closeOverlay = () => setOverlays((o) => o.slice(1));
  const dropToast = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));
  const current = overlays[0];

  return (
    <CelebrationContext.Provider value={{ celebrate }}>
      {children}
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {current && (
            <OverlayShell key={current.id} onClose={closeOverlay}>
              {current.event.kind === 'day'
                ? <DayComplete event={current.event} onClose={closeOverlay} />
                : <NewMax event={current.event} onClose={closeOverlay} />}
            </OverlayShell>
          )}
        </AnimatePresence>
        <div className="fixed top-3 inset-x-0 z-[65] flex flex-col items-center gap-2 pointer-events-none px-4">
          <AnimatePresence>
            {toasts.map((t) => <ToastCard key={t.id} toast={t} onDone={() => dropToast(t.id)} />)}
          </AnimatePresence>
        </div>
      </MotionConfig>
      {bursts.map((b) => (
        <Confetti key={b.id} style={b.style} palette={b.palette}
          onDone={() => setBursts((all) => all.filter((x) => x.id !== b.id))} />
      ))}
    </CelebrationContext.Provider>
  );
}

// ---------- overlays ----------

function OverlayShell({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 9000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-zinc-950/85 backdrop-blur-sm flex items-center justify-center p-6">
      <motion.div
        initial={{ scale: 0.6, opacity: 0, y: 40 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, transition: { duration: 0.2 } }}
        transition={{ type: 'spring', damping: 14, stiffness: 180 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm text-center">
        {children}
      </motion.div>
    </motion.div>
  );
}

function DayComplete({ event, onClose }: { event: Extract<CelebrationEvent, { kind: 'day' }>; onClose: () => void }) {
  const [hype] = useState(() => HYPE[Math.floor(Math.random() * HYPE.length)]);
  return (
    <>
      <Emblem Icon={Trophy} tone="lime" />
      <PopTitle text={`Day ${event.day} complete`} />
      <motion.p
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}
        className="text-zinc-400 mt-2">
        {hype}
      </motion.p>
      <div className="grid grid-cols-3 gap-2 mt-6">
        <Stat value={event.exercises} label="exercises" delay={0.9} />
        <Stat value={event.sets} label="sets" delay={1.0} />
        <Stat value={event.volume} label={`${event.unit} lifted`} delay={1.1} />
      </div>
      {event.prs > 0 && (
        <motion.div
          initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2.1, type: 'spring', damping: 9 }}
          className="inline-flex items-center gap-1.5 mt-4 bg-amber-400/15 text-amber-300 text-sm font-bold rounded-full px-3 py-1">
          <Flame className="w-4 h-4" /> {event.prs} PR{event.prs > 1 ? 's' : ''} today
        </motion.div>
      )}
      <CloseButton onClose={onClose} label="Let's go 💪" />
    </>
  );
}

function NewMax({ event, onClose }: { event: Extract<CelebrationEvent, { kind: 'max' }>; onClose: () => void }) {
  const first = event.from === null;
  const delta = first ? 0 : event.to - (event.from as number);
  return (
    <>
      <Emblem Icon={Medal} tone="gold" />
      <PopTitle text={first ? 'First max!' : 'New max!'} />
      <p className="text-zinc-400 mt-1 font-medium">{event.lift}</p>
      <div className="mt-5 flex items-end justify-center gap-2">
        <span className="text-6xl font-black text-white tabular-nums">
          <CountUp from={event.from ?? 0} to={event.to} delay={0.7} duration={1.4} />
        </span>
        <span className="text-xl font-bold text-zinc-400 mb-2">{event.unit}</span>
      </div>
      {!first && delta > 0 && (
        <motion.div
          initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 2.2, type: 'spring', damping: 8, stiffness: 260 }}
          className="inline-block mt-2 bg-amber-400 text-zinc-950 font-black rounded-full px-3 py-1">
          +{Math.round(delta * 10) / 10} {event.unit}
        </motion.div>
      )}
      <motion.p
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }}
        className="text-sm text-zinc-400 mt-4">
        New training weight at {event.percent}%: <b className="text-lime-400">{event.train} {event.unit}</b>
      </motion.p>
      <CloseButton onClose={onClose} label="Stronger 💪" />
    </>
  );
}

function Emblem({ Icon, tone }: { Icon: LucideIcon; tone: 'lime' | 'gold' }) {
  const c = tone === 'gold'
    ? { disc: 'from-amber-200 via-amber-400 to-amber-600', ring: 'border-amber-300', ray: 'rgba(251,191,36,0.22)', glow: 'shadow-[0_0_70px_rgba(251,191,36,0.5)]' }
    : { disc: 'from-lime-200 via-lime-400 to-lime-600', ring: 'border-lime-400', ray: 'rgba(163,230,53,0.2)', glow: 'shadow-[0_0_70px_rgba(163,230,53,0.5)]' };
  const mask = 'radial-gradient(circle, black 25%, transparent 68%)';
  return (
    <div className="relative mx-auto w-44 h-44 flex items-center justify-center">
      {/* slowly turning sun rays */}
      <motion.div
        className="absolute -inset-16 rounded-full"
        style={{
          background: `repeating-conic-gradient(${c.ray} 0deg 8deg, transparent 8deg 18deg)`,
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
        initial={{ opacity: 0, rotate: 0 }}
        animate={{ opacity: 1, rotate: 360 }}
        transition={{ opacity: { duration: 0.6 }, rotate: { duration: 16, repeat: Infinity, ease: 'linear' } }} />
      {/* pulse rings */}
      {[0, 0.7, 1.4].map((d) => (
        <motion.div
          key={d}
          className={`absolute w-28 h-28 rounded-full border-2 ${c.ring}`}
          initial={{ scale: 1, opacity: 0.7 }}
          animate={{ scale: 2, opacity: 0 }}
          transition={{ duration: 2.1, delay: 0.4 + d, repeat: Infinity, ease: 'easeOut' }} />
      ))}
      <motion.div
        className={`relative w-28 h-28 rounded-full bg-gradient-to-br ${c.disc} ${c.glow} flex items-center justify-center overflow-hidden`}
        initial={{ scale: 0, rotate: -200 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', damping: 10, stiffness: 110, delay: 0.1 }}>
        <Icon className="w-14 h-14 text-zinc-950 relative z-10" strokeWidth={2.2} />
        {/* glint sweeping across the disc */}
        <motion.div
          className="absolute top-[-20%] bottom-[-20%] w-7 bg-white/50 blur-[2px] -skew-x-12"
          initial={{ x: -90 }}
          animate={{ x: 150 }}
          transition={{ duration: 1.1, delay: 0.9, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }} />
      </motion.div>
    </div>
  );
}

function PopTitle({ text }: { text: string }) {
  return (
    <h2 className="text-3xl font-black text-white tracking-tight mt-2" aria-label={text}>
      {text.split('').map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="inline-block"
          initial={{ y: 26, opacity: 0, scale: 0.4 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ delay: 0.35 + i * 0.035, type: 'spring', damping: 11, stiffness: 320 }}>
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      ))}
    </h2>
  );
}

function Stat({ value, label, delay }: { value: number; label: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}
      className="bg-zinc-900 border border-zinc-800 rounded-2xl py-3">
      <div className="text-2xl font-black text-lime-400 tabular-nums">
        <CountUp to={value} delay={delay + 0.1} />
      </div>
      <div className="text-[11px] text-zinc-500 font-medium">{label}</div>
    </motion.div>
  );
}

function CountUp({ from = 0, to, delay = 0, duration = 1.2 }: { from?: number; to: number; delay?: number; duration?: number }) {
  const [value, setValue] = useState(from);
  const decimals = Number.isInteger(to) ? 0 : 1;
  useEffect(() => {
    const controls = animate(from, to, { duration, delay, ease: 'easeOut', onUpdate: setValue });
    return () => controls.stop();
  }, [from, to, delay, duration]);
  return <>{value.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

function CloseButton({ onClose, label }: { onClose: () => void; label: string }) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }}
      whileTap={{ scale: 0.96 }}
      onClick={onClose}
      className="mt-8 w-full bg-lime-400 hover:bg-lime-500 text-zinc-950 font-black text-lg py-4 rounded-2xl">
      {label}
    </motion.button>
  );
}

// ---------- toasts ----------

function ToastCard({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => done.current(), 4000);
    return () => clearTimeout(t);
  }, []);
  const e = toast.event;
  const isPr = e.kind === 'pr';
  const Icon = isPr ? Flame : Timer;
  return (
    <motion.div
      layout
      initial={{ y: -90, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -60, opacity: 0, scale: 0.95 }}
      transition={{ type: 'spring', damping: 18, stiffness: 260 }}
      onClick={onDone}
      className={`pointer-events-auto w-full max-w-sm flex items-center gap-3 bg-zinc-900/95 backdrop-blur border rounded-2xl px-4 py-3 shadow-2xl ${isPr ? 'border-amber-400/50 shadow-amber-500/10' : 'border-lime-400/50 shadow-lime-500/10'}`}>
      <motion.div
        animate={{ rotate: [0, -14, 14, -9, 9, 0], scale: [1, 1.25, 1] }}
        transition={{ duration: 0.9, delay: 0.25 }}
        className={`w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center ${isPr ? 'bg-amber-400/15 text-amber-400' : 'bg-lime-400/15 text-lime-400'}`}>
        <Icon className="w-5 h-5" />
      </motion.div>
      <div className="flex-1 min-w-0 text-left">
        <div className={`text-[11px] font-black uppercase tracking-widest ${isPr ? 'text-amber-300' : 'text-lime-400'}`}>
          {isPr ? 'New PR 🔥' : 'Abs done'}
        </div>
        <div className="text-white font-bold truncate">
          {isPr ? e.exercise : `${e.rounds} rounds · ${e.minutes} min`}
        </div>
        {isPr && <div className="text-zinc-400 text-xs truncate">{e.detail} · {e.who}</div>}
      </div>
    </motion.div>
  );
}
