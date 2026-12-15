import { MOVEMENTS, type MovementId } from "./movements";
import type { Exercise } from "./workout";

const INTRO: Record<MovementId, string> = {
  squat: "Turn side-on, feet shoulder width apart. Sit back until your thighs are level, then stand tall.",
  lunge: "Turn side-on. Take a long step, drop your back knee toward the floor, then return to standing.",
  pushup: "Set up side-on with your body in one straight line. Lower your chest, then push the floor away.",
  curl: "Turn side-on with your arms straight. Curl up without moving your elbows, then lower slowly.",
  press: "Face the camera with your hands at your shoulders. Press straight up, then lower under control.",
  lateralRaise: "Face the camera with your arms by your sides. Raise them to shoulder height, then lower slowly.",
  tricepsExtension: "Turn side-on with your arms straight overhead. Bend your elbows to lower behind your head, then straighten.",
  row: "Turn side-on and hinge forward with a flat back. Pull your elbows past your ribs, then lower slowly.",
  hinge: "Turn side-on with soft knees. Push your hips back with a flat back, then stand tall.",
  bridge: "Lie on your back, side-on, knees bent and feet flat. Lift your hips, squeeze, then lower.",
  situp: "Lie on your back, side-on, with your knees bent. Sit all the way up, then lower slowly.",
  legRaise: "Lie flat, side-on, with your legs straight. Raise them toward the ceiling, then lower slowly.",
};
const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty", "Twenty-one", "Twenty-two", "Twenty-three", "Twenty-four", "Twenty-five", "Twenty-six", "Twenty-seven", "Twenty-eight", "Twenty-nine", "Thirty"];

/** Everything the coach says that isn't a form cue. */
export const LINES = {
  ready: "Good position. Start when you're ready.",
  notCounted: "That one didn't count.",
  setDone: "Set done. Take a rest.",
  tenSeconds: "Ten seconds. Get back into position.",
  exerciseDone: "Exercise complete. Nice work.",
  workoutDone: "Workout complete. Great work today.",
};
export const nameLine = (e: Exercise) => `${e.name.replace(/\b(dumbbell|bodyweight) /i, "")}.`;
export const introLine = (e: Exercise) => INTRO[e.movement];
export const nextLine = (e: Exercise) => `Next up: ${nameLine(e)}`;

/** Spoken after a clean rep. `rep` is how many are done in this set. */
export function repLine(rep: number, total: number) {
  const n = WORDS[rep] ?? String(rep);
  if (total > 1 && rep === total - 1) return `${n}. Last one!`;
  if (total >= 8 && rep === Math.ceil(total / 2)) return `${n}. Halfway there.`;
  return `${n}.`;
}

/** Lines to load before starting, so nothing lags mid-rep. */
export function preload(plan: Exercise[], reps: number): string[] {
  const lines = [
    ...plan.slice(0, 1).flatMap((e) => [nameLine(e), introLine(e)]), LINES.ready,
    ...Array.from({ length: reps - 1 }, (_, i) => repLine(i + 1, reps)),
    ...plan.flatMap((e) => [MOVEMENTS[e.movement].shallow, ...MOVEMENTS[e.movement].faults.map((f) => f.cue)]),
    "Slow down and control it", ...Object.values(LINES),
    ...plan.slice(1).flatMap((e) => [nextLine(e), nameLine(e), introLine(e)]),
  ];
  return [...new Set(lines)];
}
