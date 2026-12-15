import type { MovementId, MuscleId } from "./movements";

export interface Exercise {
  id: string;
  name: string;
  muscle: MuscleId;
  movement: MovementId;
  steps: string[];
  source: "musclewiki" | "builtin";
  hasDemo: boolean;
}
export interface Settings { reps: number; sets: number; rest: number; voice: boolean; cameraId: string }
export const LIMITS = { reps: [1, 30], sets: [1, 10], rest: [0, 180] } as const;
export const clamp = (k: keyof typeof LIMITS, n: number) =>
  Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], Math.round(Number.isFinite(n) ? n : LIMITS[k][0])));

export const POINTS = { rep: 10, comboStep: 2, comboMax: 10, set: 25, exercise: 100, fresh: 50 };
export const LEVEL_POINTS = 1000;

export interface Tally { exercise: Exercise; clean: number; missed: number; points: number; finished: boolean; faults: Record<string, number> }
export type Outcome = "rep" | "set" | "exercise" | "workout";

/** Tracks position in the workout and the score. Only clean reps move it forward. */
export class Workout {
  index = 0; set = 1; rep = 0; combo = 0; points = 0;
  tallies: Tally[];
  constructor(readonly exercises: Exercise[], readonly settings: Pick<Settings, "reps" | "sets">, private fresh: (m: MuscleId) => boolean) {
    this.tallies = exercises.map((exercise) => ({ exercise, clean: 0, missed: 0, points: 0, finished: false, faults: {} }));
  }
  get current() { return this.exercises[this.index]; }
  get tally() { return this.tallies[this.index]!; }
  get done() { return this.index >= this.exercises.length; }

  miss(reason: string) {
    this.combo = 0; this.tally.missed++;
    this.tally.faults[reason] = (this.tally.faults[reason] ?? 0) + 1;
  }

  clean(): { outcome: Outcome; points: number; notes: string[] } {
    const t = this.tally, notes: string[] = [];
    const bonus = Math.min(this.combo * POINTS.comboStep, POINTS.comboMax);
    let points = POINTS.rep + bonus, outcome: Outcome = "rep";
    this.combo++; this.rep++; t.clean++;
    if (bonus) notes.push(`${this.combo} in a row`);
    if (this.rep >= this.settings.reps) {
      points += POINTS.set; outcome = "set"; this.rep = 0;
      if (this.set >= this.settings.sets) {
        points += POINTS.exercise; outcome = "exercise"; t.finished = true;
        const repeated = this.tallies.some((o) => o !== t && o.finished && o.exercise.muscle === t.exercise.muscle);
        if (!repeated && this.fresh(t.exercise.muscle)) { points += POINTS.fresh; notes.push("Neglected muscle bonus"); }
      } else this.set++;
    }
    t.points += points; this.points += points;
    if (outcome === "exercise") { this.next(); if (this.done) outcome = "workout"; }
    return { outcome, points, notes };
  }
  next() { this.index++; this.set = 1; this.rep = 0; this.combo = 0; }
}
