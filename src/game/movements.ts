import { angle, below, dist, tilt, type Body, type JointName, type Limbs } from "./geometry";

export type MuscleId = "chest" | "back" | "shoulders" | "biceps" | "triceps" | "abs" | "quads" | "glutes" | "hamstrings";
export const MUSCLES: { id: MuscleId; name: string; wiki: RegExp }[] = [
  { id: "chest", name: "Chest", wiki: /^chest$/i },
  { id: "back", name: "Back", wiki: /^lats$/i },
  { id: "shoulders", name: "Shoulders", wiki: /^(shoulders|deltoids)$/i },
  { id: "biceps", name: "Biceps", wiki: /^biceps$/i },
  { id: "triceps", name: "Triceps", wiki: /^triceps$/i },
  { id: "abs", name: "Abs", wiki: /^(abdominals|abs)$/i },
  { id: "quads", name: "Quads", wiki: /^(quads|quadriceps)$/i },
  { id: "glutes", name: "Glutes", wiki: /^glutes$/i },
  { id: "hamstrings", name: "Hamstrings", wiki: /^hamstrings$/i },
];

/** Movements worth recommending per muscle, best first. */
export const RECOMMENDED: Record<MuscleId, MovementId[]> = {
  chest: ["pushup"], back: ["row"], shoulders: ["press", "lateralRaise"], biceps: ["curl"],
  triceps: ["tricepsExtension", "pushup"], abs: ["situp", "legRaise"], quads: ["squat", "lunge"],
  glutes: ["bridge", "lunge", "squat"], hamstrings: ["hinge"],
};

export interface Fault {
  id: string;
  cue: string;
  /** "deep" faults are only judged near the end of the range, where the position matters. */
  when: "always" | "deep";
  test(b: Body): boolean;
}

/**
 * A movement the camera can judge. `metric` is a joint angle that travels from `start` to
 * `target` and back again; one round trip is one rep.
 */
export interface Movement {
  id: MovementId;
  view: "side" | "front";
  /** Done on the floor, where a side-on body looks different to the camera. */
  floor?: boolean;
  joints: JointName[];
  metric(b: Body): number;
  start: number;
  target: number;
  minRepMs: number;
  /** Returns what to fix before reps can start, or null when the position is right. */
  posture(b: Body): string | null;
  faults: Fault[];
  go: string;
  back: string;
  shallow: string;
  /** Which MuscleWiki exercise names this movement can judge. */
  match: RegExp;
  reject?: RegExp;
}
export type MovementId =
  | "squat" | "lunge" | "pushup" | "curl" | "press" | "lateralRaise" | "tricepsExtension"
  | "row" | "hinge" | "bridge" | "situp" | "legRaise";

const elbow = (l: Limbs) => angle(l.shoulder, l.elbow, l.wrist);
const knee = (l: Limbs) => angle(l.hip, l.knee, l.ankle);
const hip = (l: Limbs) => angle(l.shoulder, l.hip, l.knee);
const raise = (l: Limbs) => angle(l.hip, l.shoulder, l.elbow);
const lean = (l: Limbs) => tilt(l.hip, l.shoulder);
/** Thigh angle from upright: 0 standing, 90 when the thighs are level with the floor. */
const thigh = (l: Limbs) => tilt(l.knee, l.hip);
const torso = (l: Limbs) => dist(l.hip, l.shoulder);
const both = (b: Body, f: (l: Limbs) => number) => (f(b.left) + f(b.right)) / 2;
const uneven = (b: Body, j: JointName) => Math.abs(b.left[j].y - b.right[j].y) > 0.45 * torso(b.near);

export const MOVEMENTS: Record<MovementId, Movement> = {
  lunge: {
    id: "lunge", view: "side", joints: ["shoulder", "hip", "knee", "ankle"],
    metric: (b) => Math.min(knee(b.left), knee(b.right)), start: 152, target: 108, minRepMs: 900,
    posture: (b) => (lean(b.near) > 35 ? "Stand tall to start" : null),
    faults: [
      { id: "stance", cue: "Take a longer step", when: "deep", test: (b) => Math.abs(b.left.ankle.x - b.right.ankle.x) < 1.1 * dist(b.near.knee, b.near.ankle) },
      { id: "lean", cue: "Keep your chest up", when: "deep", test: (b) => lean(b.near) > 40 },
    ],
    go: "Step and drop", back: "Drive back up", shallow: "Sink lower, back knee toward the floor",
    match: /lunge/i, reject: /lateral|side|curtsy|deficit/i,
  },
  squat: {
    id: "squat", view: "side", joints: ["shoulder", "hip", "knee", "ankle"],
    // Thigh angle rather than knee angle: it still reads true when the camera isn't exactly side-on.
    metric: (b) => thigh(b.near), start: 22, target: 46, minRepMs: 900,
    posture: (b) => (lean(b.near) > 35 ? "Stand tall to start" : null),
    faults: [{ id: "lean", cue: "Keep your chest up", when: "deep", test: (b) => lean(b.near) > 55 }],
    go: "Sit down", back: "Stand up", shallow: "Go deeper, aim for level thighs",
    match: /squat/i, reject: /split|somersault|sissy|wall|sumo|cossack|overhead|thruster|press|curl|hack/i,
  },
  pushup: {
    id: "pushup", view: "side", floor: true, joints: ["shoulder", "elbow", "wrist", "hip", "knee"],
    metric: (b) => elbow(b.near), start: 150, target: 98, minRepMs: 700,
    posture: ({ near }) =>
      lean(near) < 50 ? "Get into a push-up position"
      : near.wrist.y < near.shoulder.y ? "Hands on the floor under your shoulders" : null,
    faults: [
      { id: "sag", cue: "Lift your hips, they are sagging", when: "always", test: ({ near }) => hip(near) < 152 && below(near.hip, near.shoulder, near.knee) > 0 },
      { id: "pike", cue: "Lower your hips into line", when: "always", test: ({ near }) => hip(near) < 148 && below(near.hip, near.shoulder, near.knee) < 0 },
    ],
    go: "Lower your chest", back: "Push up", shallow: "Lower your chest further",
    match: /push.?ups?/i, reject: /pike|incline|decline|archer|one.?arm|scap|row|stand|wall|raised/i,
  },
  tricepsExtension: {
    id: "tricepsExtension", view: "side", joints: ["shoulder", "elbow", "wrist", "hip"],
    metric: (b) => elbow(b.near), start: 145, target: 90, minRepMs: 800,
    posture: ({ near }) =>
      near.elbow.y > near.shoulder.y ? "Raise your arms overhead" : lean(near) > 30 ? "Stand tall" : null,
    faults: [{ id: "drift", cue: "Keep your elbows pointing up", when: "always", test: ({ near }) => tilt(near.shoulder, near.elbow) > 50 }],
    go: "Lower behind your head", back: "Straighten your arms", shallow: "Lower the weight further",
    match: /overhead.*(tricep|extension)|tricep.*overhead/i, reject: /l[ay]+ing/i,
  },
  curl: {
    id: "curl", view: "side", joints: ["shoulder", "elbow", "wrist", "hip"],
    metric: (b) => elbow(b.near), start: 145, target: 65, minRepMs: 800,
    posture: ({ near }) =>
      lean(near) > 30 ? "Stand tall" : near.elbow.y < near.shoulder.y ? "Lower your arms to your sides" : null,
    faults: [
      { id: "elbow", cue: "Pin your elbows to your sides", when: "always", test: ({ near }) => raise(near) > 42 },
      { id: "swing", cue: "Stop swinging your back", when: "always", test: ({ near }) => lean(near) > 22 },
    ],
    go: "Curl up", back: "Lower slowly", shallow: "Curl all the way up",
    match: /curl/i, reject: /leg|hamstring|nordic|wrist|preacher|incline|l[ay]+ing|spider|concentration|drag|rolling|press|squat|lunge/i,
  },
  press: {
    id: "press", view: "front", joints: ["shoulder", "elbow", "wrist", "hip"],
    metric: (b) => both(b, elbow), start: 100, target: 145, minRepMs: 800,
    posture: (b) =>
      both(b, (l) => l.wrist.y - l.shoulder.y) > 0.2 * torso(b.near) ? "Bring your hands up to your shoulders" : null,
    faults: [
      { id: "uneven", cue: "Press both arms evenly", when: "always", test: (b) => uneven(b, "wrist") },
      { id: "path", cue: "Press straight up", when: "deep", test: (b) => both(b, (l) => l.shoulder.y - l.elbow.y) < 0.15 * torso(b.near) },
    ],
    go: "Press overhead", back: "Lower to your shoulders", shallow: "Straighten your arms at the top",
    match: /overhead press|shoulder press|military press|arnold press/i, reject: /single|one.?arm|alternat|landmine|z press|l[ay]+ing/i,
  },
  lateralRaise: {
    id: "lateralRaise", view: "front", joints: ["shoulder", "elbow", "wrist", "hip"],
    metric: (b) => both(b, raise), start: 28, target: 74, minRepMs: 800,
    posture: () => null,
    faults: [
      { id: "bent", cue: "Keep your arms long", when: "deep", test: (b) => both(b, elbow) < 128 },
      { id: "high", cue: "Stop at shoulder height", when: "deep", test: (b) => both(b, raise) > 112 },
      { id: "uneven", cue: "Raise both arms together", when: "deep", test: (b) => uneven(b, "elbow") },
    ],
    go: "Raise out to the sides", back: "Lower slowly", shallow: "Raise up to shoulder height",
    match: /lateral raise/i, reject: /l[ay]+ing|lean|bent|rear|full|single|one.?arm|alternat/i,
  },
  row: {
    id: "row", view: "side", joints: ["shoulder", "elbow", "wrist", "hip", "knee"],
    metric: (b) => elbow(b.near), start: 145, target: 98, minRepMs: 800,
    posture: ({ near }) =>
      lean(near) < 32 ? "Hinge forward at the hips" : thigh(near) > 55 ? "Stand on your feet and hinge forward" : near.wrist.y < near.shoulder.y ? "Let your arms hang down" : null,
    faults: [{ id: "upright", cue: "Stay hinged forward", when: "always", test: ({ near }) => lean(near) < 24 }],
    go: "Pull to your ribs", back: "Lower slowly", shallow: "Pull your elbow higher",
    match: /\brows?\b/i, reject: /upright|seated|renegade|inverted|chest.?support|l[ay]+ing|gorilla|push|lawnmower|rear delt/i,
  },
  hinge: {
    id: "hinge", view: "side", joints: ["shoulder", "hip", "knee", "ankle"],
    metric: (b) => hip(b.near), start: 160, target: 115, minRepMs: 1000,
    posture: ({ near }) => (lean(near) > 35 ? "Stand tall to start" : null),
    faults: [{ id: "squatting", cue: "Push your hips back, do not squat", when: "deep", test: ({ near }) => knee(near) < 128 }],
    go: "Push your hips back", back: "Stand tall", shallow: "Hinge further forward",
    match: /romanian deadlift|good ?morning|stiff.?leg/i, reject: /seated/i,
  },
  bridge: {
    id: "bridge", view: "side", floor: true, joints: ["shoulder", "hip", "knee", "ankle"],
    metric: (b) => hip(b.near), start: 140, target: 162, minRepMs: 800,
    posture: ({ near }) =>
      lean(near) < 50 ? "Lie on your back" : knee(near) > 130 ? "Bend your knees, feet flat" : null,
    faults: [],
    go: "Lift your hips", back: "Lower your hips", shallow: "Squeeze higher, shoulders to knees in a line",
    match: /glute bridge/i, reject: /elevated|figure|staggered|unilateral|eccentric/i,
  },
  situp: {
    id: "situp", view: "side", floor: true, joints: ["shoulder", "hip", "knee", "ankle"],
    metric: (b) => lean(b.near), start: 64, target: 32, minRepMs: 900,
    posture: ({ near }) => (thigh(near) < 35 ? "Lie on your back" : null),
    faults: [],
    go: "Sit up", back: "Lower slowly", shallow: "Sit all the way up",
    match: /sit.?ups?/i, reject: /hanging|decline|frog/i,
  },
  legRaise: {
    id: "legRaise", view: "side", floor: true, joints: ["shoulder", "hip", "knee", "ankle"],
    metric: (b) => hip(b.near), start: 152, target: 110, minRepMs: 900,
    posture: ({ near }) => (lean(near) < 60 ? "Lie flat on your back" : null),
    faults: [{ id: "bent", cue: "Keep your legs straight", when: "deep", test: ({ near }) => knee(near) < 138 }],
    go: "Raise your legs", back: "Lower slowly", shallow: "Raise your legs higher",
    match: /leg raises?/i, reject: /hanging|captain|side|standing|bent|alternat/i,
  },
};

const NEVER = /\bring\b|inverted|bench|bayesian|kneeling|cross body|bulgarian|jump|hop|hold|isometric|pulse|clap|plyo|explosive|single.?leg|pistol|twist|rotat|stretch|walking|assisted|march|handstand|clean|snatch|machine|smith|cable|swing|kickstand|partial|hindu|\bpop\b|\bball\b|bosu|stick|pole|\bto\b|\band\b/i;

/** The movement that can judge a MuscleWiki exercise, or null when the camera can't check it. */
export function movementFor(name: string): MovementId | null {
  if (NEVER.test(name)) return null;
  for (const m of Object.values(MOVEMENTS)) if (m.match.test(name) && !m.reject?.test(name)) return m.id;
  return null;
}
