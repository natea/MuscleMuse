import { expect, test, describe } from "bun:test";
import type { RawLandmark } from "../src/game/geometry";
import { MOVEMENTS, movementFor, type MovementId } from "../src/game/movements";
import { RepEngine, type RepResult } from "../src/game/repEngine";
import { blank, record, streak, suggest } from "../src/game/profile";
import { POINTS, Workout, type Exercise } from "../src/game/workout";
import { BUILTIN } from "../src/game/builtin";

type P = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
/** Point at `len` from `o`, `deg` clockwise from straight up. */
const go = ([x, y]: P, deg: number, len: number): P => [x + Math.sin(rad(deg)) * len, y - Math.cos(rad(deg)) * len];
function frame(j: Record<"shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle", P>, v = 1): RawLandmark[] {
  const l: RawLandmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: v }));
  const idx = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 };
  for (const [k, i] of Object.entries(idx)) for (const s of [0, 1]) {
    const [x, y] = j[k as keyof typeof j];
    l[i + s] = { x, y, visibility: v };
  }
  return l;
}
/** Side-on squat with the given knee angle and torso lean. */
function squat(kneeAngle: number, lean = (180 - kneeAngle) * 0.35) {
  const ankle: P = [0.5, 0.9], shin = (180 - kneeAngle) * 0.35;
  const knee = go(ankle, shin, 0.2), hip = go(knee, shin - (180 - kneeAngle), 0.2), shoulder = go(hip, lean, 0.25);
  return frame({ ankle, knee, hip, shoulder, elbow: go(shoulder, 180, 0.13), wrist: go(shoulder, 180, 0.25) });
}
function curl(elbowAngle: number, upperArm = 180) {
  const shoulder: P = [0.5, 0.3], elbow = go(shoulder, upperArm, 0.13);
  return frame({ shoulder, elbow, wrist: go(elbow, upperArm - (180 - elbowAngle), 0.12), hip: [0.5, 0.55], knee: [0.5, 0.75], ankle: [0.5, 0.95] });
}
function run(id: MovementId, pose: (angle: number) => RawLandmark[], angles: [number, number], cycleMs = 2000, reps = 1) {
  const e = new RepEngine(MOVEMENTS[id]), out: RepResult[] = [];
  let t = 1;
  const step = (a: number) => { const s = e.update(pose(a), 1, (t += 33)); if (s.rep) out.push(s.rep); return s; };
  for (let i = 0; i < 30; i++) step(angles[0]);
  for (let r = 0; r < reps; r++) for (let ms = 0; ms <= cycleMs + 600; ms += 33) {
    const k = ms > cycleMs ? 0 : (1 - Math.cos((ms / cycleMs) * 2 * Math.PI)) / 2;
    step(angles[0] + (angles[1] - angles[0]) * k);
  }
  return out;
}

describe("rep engine", () => {
  test("counts full, controlled reps", () => {
    expect(run("squat", squat, [175, 85], 2000, 3)).toEqual([{ good: true }, { good: true }, { good: true }]);
    expect(run("curl", curl, [170, 45], 2000, 2)).toEqual([{ good: true }, { good: true }]);
  });
  test("rejects shallow reps with the fix", () =>
    expect(run("squat", squat, [175, 118])).toEqual([{ good: false, reason: MOVEMENTS.squat.shallow }]));
  test("rejects form faults", () => {
    expect(run("squat", (a) => squat(a, (180 - a) * 0.65), [175, 85])).toEqual([{ good: false, reason: "Keep your chest up" }]);
    expect(run("curl", (a) => curl(a, 180 - (170 - a) * 0.6), [170, 45])).toEqual([{ good: false, reason: "Pin your elbows to your sides" }]);
  });
  test("rejects rushed reps", () => expect(run("squat", squat, [175, 70], 700)).toEqual([{ good: false, reason: "Slow down and control it" }]));
  test("ignores small wobbles", () => expect(run("squat", squat, [175, 158], 2000, 3)).toEqual([]));
  test("never counts while joints are hidden or nobody is there", () => {
    const e = new RepEngine(MOVEMENTS.squat);
    expect(e.update(undefined, 1, 1).cue).toBe("Step into view");
    const hidden = squat(175).map((p, i) => (i === 27 || i === 28 ? { ...p, visibility: 0.1 } : p));
    expect(e.update(hidden, 1, 40).cue).toBe("Step back so I can see your feet");
  });
});

const ex = (id: number) => BUILTIN[id]!;
describe("workout", () => {
  test("advances by configured reps and sets, and scores", () => {
    const w = new Workout([ex(0), ex(2)], { reps: 2, sets: 2 }, () => true);
    const seen = Array.from({ length: 8 }, () => w.clean().outcome);
    expect(seen).toEqual(["rep", "set", "rep", "exercise", "rep", "set", "rep", "workout"]);
    const one = 4 * POINTS.rep + (0 + 1 + 2 + 3) * POINTS.comboStep + 2 * POINTS.set + POINTS.exercise + POINTS.fresh;
    expect(w.points).toBe(one * 2);
  });
  test("a missed rep earns nothing, doesn't advance, and breaks the combo", () => {
    const w = new Workout([ex(0)], { reps: 5, sets: 1 }, () => false);
    w.clean(); w.clean(); w.miss("x");
    expect([w.rep, w.combo, w.points]).toEqual([2, 0, 22]);
    expect(w.clean().points).toBe(POINTS.rep);
  });
});

describe("profile", () => {
  test("suggests the muscles trained longest ago", () => {
    const p = blank();
    for (const m of ["quads", "chest", "back"] as const) p.muscles[m] = { points: 1, last: "2026-12-13" };
    expect(suggest(p, "2026-12-14")).toEqual(["shoulders", "abs", "hamstrings"]);
  });
  test("records finished work, keeps points for partial work, counts streaks across months", () => {
    const w = new Workout([ex(0), ex(2)], { reps: 1, sets: 1 }, () => false);
    w.clean();
    const p = record({ ...blank(), days: ["2026-11-29", "2026-11-30"] }, w.tallies, "2026-12-01");
    expect(p.muscles.chest?.last).toBe("2026-12-01");
    expect(p.muscles.back).toBeUndefined();
    expect(p.points).toBe(135);
    expect(streak(p, "2026-12-01")).toBe(3);
  });
});

test("only exercises the camera can judge are matched", () => {
  const cases: Record<string, MovementId | null> = {
    "Push Up": "pushup", "Dumbbell Goblet Squat": "squat", "Bodyweight Reverse Lunge": "lunge", "Laying Leg Raises": "legRaise",
    "Dumbbell Hammer Curl": "curl", "Dumbbell Pendlay Row": "row", "Jump Squats": null, "Bulgarian Split Squat": null, "Incline Push Up": null,
    "Dumbbell Leg Curl": null, "Dumbbell Upright Row": null, "Dumbbell Laying Curl": null, "Dumbbell Single Leg Glute Bridge": null, "Wall Sit": null,
  };
  for (const [name, want] of Object.entries(cases)) expect([name, movementFor(name)]).toEqual([name, want]);
});
