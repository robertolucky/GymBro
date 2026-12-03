import React, { useEffect, useRef, useState, createContext, useContext, ReactNode } from 'react';
import { supabase } from '../supabaseClient';

export type User = {
  id: string;
  name: string;
  color: string;
  weight: number;
  height: number;
  bodyFat: number;
  muscleMass: number;
};
export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  iconName: string;
  days: number[];
  // Place in the day's plan (columns from supabase-routine.sql). Standard
  // exercises sharing a slot are alternatives; optional ones are extras.
  slot?: string | null;
  optional?: boolean;
  position?: number | null;
};
export type Log = {
  id: string;
  exerciseId: string;
  userId: string;
  weight: number;
  reps: number;
  sets: number;
  date: string;
};
export type BiometricLog = {
  id: string;
  userId: string;
  weight: number;
  bodyFat: number;
  muscleMass: number;
  date: string;
};
export type MaxTest = {
  id: string;
  userId: string;
  lift: string;
  weight: number;
  reps: number;
  date: string;
};
type GymState = {
  users: User[];
  activeUserId: string;
  exercises: Exercise[];
  logs: Log[];
  biometricLogs: BiometricLog[];
  maxes: MaxTest[];
  // false until supabase-maxes.sql has been run (the table doesn't exist yet)
  maxesAvailable: boolean;
  // true once supabase-routine.sql added slot/optional/position to exercises
  routineEditable: boolean;
  units: 'kg' | 'lbs';
  routineDays: number;
};
type GymContextType = {
  state: GymState;
  setActiveUser: (id: string) => void;
  updateUser: (id: string, data: Partial<User>) => void;
  addLog: (log: Omit<Log, 'id' | 'date'>) => void;
  deleteLog: (id: string) => void;
  addBiometricLog: (log: Omit<BiometricLog, 'id' | 'date'>) => void;
  setUnits: (units: 'kg' | 'lbs') => void;
  addExercise: (exercise: Omit<Exercise, 'id'>) => void;
  updateExercise: (id: string, data: Partial<Omit<Exercise, 'id'>>) => void;
  deleteExercise: (id: string) => void;
  setRoutineDays: (days: number) => void;
  addMax: (test: Omit<MaxTest, 'id' | 'date'>) => Promise<boolean>;
  deleteMax: (id: string) => void;
};
const emptyState: GymState = {
  users: [],
  activeUserId: '',
  exercises: [],
  logs: [],
  biometricLogs: [],
  maxes: [],
  maxesAvailable: false,
  routineEditable: false,
  units: 'kg',
  routineDays: 3
};

const GymContext = createContext<GymContextType | undefined>(undefined);

// Identical sets saved closer together than this are treated as a double-tap.
const DUPLICATE_WINDOW_MS = 3000;

// Helper to map Supabase snake_case rows to our camelCase types
const mapUser = (r: any): User => ({
  id: r.id,
  name: r.name,
  color: r.color,
  weight: Number(r.weight),
  height: Number(r.height),
  bodyFat: Number(r.body_fat),  muscleMass: Number(r.muscle_mass ?? 0),});
const mapExercise = (r: any): Exercise => ({
  id: r.id,
  name: r.name,
  muscleGroup: r.muscle_group,
  iconName: r.icon_name,
  days: r.days ?? [],
  slot: r.slot ?? null,
  optional: Boolean(r.optional),
  position: r.position ?? null,
});
const mapLog = (r: any): Log => ({
  id: r.id,
  exerciseId: r.exercise_id,
  userId: r.user_id,
  weight: Number(r.weight),
  reps: Number(r.reps),
  sets: Number(r.sets ?? 1),
  date: r.date,
});
const mapBiometricLog = (r: any): BiometricLog => ({
  id: r.id,
  userId: r.user_id,
  weight: Number(r.weight),
  bodyFat: Number(r.body_fat ?? 0),
  muscleMass: Number(r.muscle_mass ?? 0),
  date: r.date,
});
const mapMax = (r: any): MaxTest => ({
  id: r.id,
  userId: r.user_id,
  lift: r.lift,
  weight: Number(r.weight),
  reps: Number(r.reps),
  date: r.date,
});

export const GymProvider: React.FC<{
  children: ReactNode;
}> = ({ children }) => {
  const [state, setState] = useState<GymState>(emptyState);
  const [loading, setLoading] = useState(true);
  const recentLogKeys = useRef(new Map<string, number>());

  // ---- Fetch everything from Supabase on mount ----
  useEffect(() => {
    async function fetchAll() {
      const [usersRes, exercisesRes, logsRes, bioRes, settingsRes, maxesRes] =
        await Promise.all([
          supabase.from('users').select('*'),
          supabase.from('exercises').select('*'),
          supabase.from('logs').select('*').order('date', { ascending: true }),
          supabase.from('biometric_logs').select('*').order('date', { ascending: true }),
          supabase.from('settings').select('*').single(),
          supabase.from('maxes').select('*').order('date', { ascending: true }),
        ]);

      setState({
        users: (usersRes.data ?? []).map(mapUser),
        exercises: (exercisesRes.data ?? []).map(mapExercise),
        logs: (logsRes.data ?? []).map(mapLog),
        biometricLogs: (bioRes.data ?? []).map(mapBiometricLog),
        maxes: (maxesRes.data ?? []).map(mapMax),
        maxesAvailable: !maxesRes.error,
        routineEditable: (exercisesRes.data ?? []).some((r) => 'optional' in r),
        activeUserId: settingsRes.data?.active_user_id ?? '',
        units: settingsRes.data?.units ?? 'kg',
        routineDays: settingsRes.data?.routine_days ?? 3,
      });
      setLoading(false);
    }
    fetchAll();
  }, []);
  // ---- Mutations that persist to Supabase ----
  const setActiveUser = async (id: string) => {
    setState((prev) => ({ ...prev, activeUserId: id }));
    await supabase.from('settings').update({ active_user_id: id }).eq('id', 1);
  };

  const updateUser = async (id: string, data: Partial<User>) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? { ...u, ...data } : u)),
    }));
    const mapped: Record<string, unknown> = {};
    if (data.weight !== undefined) mapped.weight = data.weight;
    if (data.height !== undefined) mapped.height = data.height;
    if (data.bodyFat !== undefined) mapped.body_fat = data.bodyFat;
    if (data.muscleMass !== undefined) mapped.muscle_mass = data.muscleMass;
    if (data.name !== undefined) mapped.name = data.name;
    if (data.color !== undefined) mapped.color = data.color;
    await supabase.from('users').update(mapped).eq('id', id);
  };

  const addLog = async (log: Omit<Log, 'id' | 'date'>) => {
    // Drop an identical set for the same person/exercise saved moments ago
    // (double-tap on "Save Set" used to create duplicate rows).
    const key = `${log.userId}|${log.exerciseId}|${log.weight}|${log.reps}|${log.sets}`;
    const now = Date.now();
    const last = recentLogKeys.current.get(key);
    if (last !== undefined && now - last < DUPLICATE_WINDOW_MS) return;
    recentLogKeys.current.set(key, now);

    const { data, error } = await supabase
      .from('logs')
      .insert({
        exercise_id: log.exerciseId,
        user_id: log.userId,
        weight: log.weight,
        reps: log.reps,
        sets: log.sets,
      })
      .select()
      .single();
    if (!error && data) {
      setState((prev) => ({ ...prev, logs: [...prev.logs, mapLog(data)] }));
    }
  };

  const deleteLog = async (id: string) => {
    setState((prev) => ({ ...prev, logs: prev.logs.filter((l) => l.id !== id) }));
    await supabase.from('logs').delete().eq('id', id);
  };

  const addBiometricLog = async (log: Omit<BiometricLog, 'id' | 'date'>) => {
    const { data, error } = await supabase
      .from('biometric_logs')
      .insert({ user_id: log.userId, weight: log.weight, body_fat: log.bodyFat, muscle_mass: log.muscleMass })
      .select()
      .single();
    if (!error && data) {
      setState((prev) => ({
        ...prev,
        biometricLogs: [...prev.biometricLogs, mapBiometricLog(data)],
      }));
    }
  };

  const setUnits = async (units: 'kg' | 'lbs') => {
    setState((prev) => ({ ...prev, units }));
    await supabase.from('settings').update({ units }).eq('id', 1);
  };

  const addExercise = async (exercise: Omit<Exercise, 'id'>) => {
    const { data, error } = await supabase
      .from('exercises')
      .insert({
        name: exercise.name,
        muscle_group: exercise.muscleGroup,
        icon_name: exercise.iconName,
        days: exercise.days,
      })
      .select()
      .single();
    if (!error && data) {
      setState((prev) => ({
        ...prev,
        exercises: [...prev.exercises, mapExercise(data)],
      }));
    }
  };

  const updateExercise = async (id: string, data: Partial<Omit<Exercise, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => ex.id === id ? { ...ex, ...data } : ex),
    }));
    const mapped: Record<string, unknown> = {};
    if (data.name !== undefined) mapped.name = data.name;
    if (data.muscleGroup !== undefined) mapped.muscle_group = data.muscleGroup;
    if (data.days !== undefined) mapped.days = data.days;
    if (data.slot !== undefined) mapped.slot = data.slot;
    if (data.optional !== undefined) mapped.optional = data.optional;
    if (data.position !== undefined) mapped.position = data.position;
    await supabase.from('exercises').update(mapped).eq('id', id);
  };

  const deleteExercise = async (id: string) => {
    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => ex.id !== id),
      logs: prev.logs.filter((l) => l.exerciseId !== id),
    }));
    // The exercise's logs go with it through the logs.exercise_id foreign key
    // (on delete cascade); the database refuses bulk deletes sent directly.
    await supabase.from('exercises').delete().eq('id', id);
  };

  const setRoutineDays = async (routineDays: number) => {
    setState((prev) => ({
      ...prev,
      routineDays,
      exercises: prev.exercises.map((ex) => ({
        ...ex,
        days: ex.days.filter((d) => d <= routineDays),
      })),
    }));
    await supabase.from('settings').update({ routine_days: routineDays }).eq('id', 1);
    // Also clean up exercise days in the DB
    const { data: exercises } = await supabase.from('exercises').select('id, days');
    if (exercises) {
      await Promise.all(
        exercises.map((ex) =>
          supabase
            .from('exercises')
            .update({ days: (ex.days as number[]).filter((d) => d <= routineDays) })
            .eq('id', ex.id)
        )
      );
    }
  };

  const addMax = async (test: Omit<MaxTest, 'id' | 'date'>): Promise<boolean> => {
    const { data, error } = await supabase
      .from('maxes')
      .insert({ user_id: test.userId, lift: test.lift, weight: test.weight, reps: test.reps })
      .select()
      .single();
    if (error || !data) return false;
    setState((prev) => ({ ...prev, maxes: [...prev.maxes, mapMax(data)] }));
    return true;
  };

  const deleteMax = async (id: string) => {
    setState((prev) => ({ ...prev, maxes: prev.maxes.filter((m) => m.id !== id) }));
    await supabase.from('maxes').delete().eq('id', id);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-zinc-950">
        <p className="text-zinc-400 text-lg">Loading…</p>
      </div>
    );
  }
  return (
    <GymContext.Provider
      value={{
        state,
        setActiveUser,
        updateUser,
        addLog,
        deleteLog,
        addBiometricLog,
        setUnits,
        addExercise,
        updateExercise,
        deleteExercise,
        setRoutineDays,
        addMax,
        deleteMax
      }}>
      
      {children}
    </GymContext.Provider>);

};
export const useGym = () => {
  const context = useContext(GymContext);
  if (context === undefined) {
    throw new Error('useGym must be used within a GymProvider');
  }
  return context;
};