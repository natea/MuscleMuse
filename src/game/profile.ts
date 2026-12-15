import { MUSCLES, type MuscleId } from "./movements";
import { clamp, LEVEL_POINTS, type Settings, type Tally } from "./workout";

export interface Profile {
  points: number;
  muscles: Partial<Record<MuscleId, { points: number; last: string }>>;
  days: string[];
  settings: Settings;
  picks: Partial<Record<MuscleId, string>>;
}
const KEY = "muscles.profile.v1";
export const blank = (): Profile => ({
  points: 0, muscles: {}, days: [], picks: {},
  settings: { reps: 10, sets: 3, rest: 45, voice: true, cameraId: "" },
});
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
export const daysSince = (day: string | undefined, today: string) => (day ? dayNumber(today) - dayNumber(day) : Infinity);

export function load(store: Pick<Storage, "getItem">): Profile {
  const base = blank();
  try {
    const p = JSON.parse(store.getItem(KEY) ?? "{}") as Partial<Profile>;
    const s = { ...base.settings, ...p.settings };
    return { ...base, ...p, settings: { ...s, reps: clamp("reps", s.reps), sets: clamp("sets", s.sets), rest: clamp("rest", s.rest) } };
  } catch { return base; }
}
export const save = (store: Pick<Storage, "setItem">, p: Profile) => store.setItem(KEY, JSON.stringify(p));

export const level = (points: number) => ({ level: Math.floor(points / LEVEL_POINTS) + 1, into: points % LEVEL_POINTS });
export const isFresh = (p: Profile, m: MuscleId, today: string) => daysSince(p.muscles[m]?.last, today) >= 7;

/** The muscles trained longest ago, so the default workout keeps the body balanced. */
export function suggest(p: Profile, today: string, count = 3): MuscleId[] {
  const order: MuscleId[] = ["quads", "chest", "back", "hamstrings", "shoulders", "abs", "glutes", "biceps", "triceps"];
  return [...order]
    .sort((a, b) => {
      const x = daysSince(p.muscles[a]?.last, today), y = daysSince(p.muscles[b]?.last, today);
      return x === y ? order.indexOf(a) - order.indexOf(b) : y - x;
    })
    .slice(0, count)
    .sort((a, b) => MUSCLES.findIndex((m) => m.id === a) - MUSCLES.findIndex((m) => m.id === b));
}

export function streak(p: Profile, today: string) {
  const days = new Set(p.days.map(dayNumber));
  let d = dayNumber(today), n = 0;
  if (!days.has(d)) d--;
  while (days.has(d)) { n++; d--; }
  return n;
}

export function record(p: Profile, tallies: Tally[], today: string): Profile {
  const next = structuredClone(p);
  for (const t of tallies) {
    if (!t.points) continue;
    next.points += t.points;
    const m = t.exercise.muscle;
    next.muscles[m] = {
      points: (next.muscles[m]?.points ?? 0) + t.points,
      // Only a finished exercise counts as having trained the muscle.
      last: t.finished ? today : (next.muscles[m]?.last ?? ""),
    };
  }
  if (tallies.some((t) => t.finished) && !next.days.includes(today)) next.days.push(today);
  return next;
}
