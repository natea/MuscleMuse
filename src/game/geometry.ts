/** Landmarks in aspect-corrected image space: both axes are in units of frame height, y points down. */
export interface Pt { x: number; y: number; v: number }
export type JointName = "shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle";
export type Limbs = Record<JointName, Pt>;
export interface Body { left: Limbs; right: Limbs; near: Limbs }

const INDEX: Record<JointName, [number, number]> = {
  shoulder: [11, 12], elbow: [13, 14], wrist: [15, 16], hip: [23, 24], knee: [25, 26], ankle: [27, 28],
};
export const JOINTS = Object.keys(INDEX) as JointName[];

export interface RawLandmark { x: number; y: number; visibility?: number }

export function toBody(landmarks: RawLandmark[], aspect: number, preferred: "left" | "right" | null, needed: JointName[]) {
  const limbs = (side: 0 | 1) =>
    Object.fromEntries(JOINTS.map((j) => {
      const p = landmarks[INDEX[j][side]]!;
      const inFrame = p.x > -0.02 && p.x < 1.02 && p.y > -0.02 && p.y < 1.02;
      return [j, { x: p.x * aspect, y: p.y, v: inFrame ? (p.visibility ?? 1) : 0 }];
    })) as Limbs;
  const left = limbs(0), right = limbs(1);
  const seen = (l: Limbs) => needed.reduce((s, j) => s + l[j].v, 0) / needed.length;
  const l = seen(left), r = seen(right);
  // Keep tracking the same side unless the other one is clearly better, so a rep is measured on one limb.
  const side: "left" | "right" =
    preferred === "left" ? (r > l + 0.25 ? "right" : "left")
    : preferred === "right" ? (l > r + 0.25 ? "left" : "right")
    : l >= r ? "left" : "right";
  return { body: { left, right, near: side === "left" ? left : right } satisfies Body, side };
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Interior angle at b, 0 to 180 degrees. */
export function angle(a: Pt, b: Pt, c: Pt) {
  const d = Math.abs(Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x)) * (180 / Math.PI);
  return d > 180 ? 360 - d : d;
}

/** How far the line from `low` to `high` tips away from straight up, 0 to 180 degrees. */
export const tilt = (low: Pt, high: Pt) =>
  Math.abs(Math.atan2(high.x - low.x, low.y - high.y)) * (180 / Math.PI);

/** Signed vertical distance of p from the line a-b at p's x. Positive means p is lower on screen. */
export function below(p: Pt, a: Pt, b: Pt) {
  const t = b.x === a.x ? 0.5 : (p.x - a.x) / (b.x - a.x);
  return p.y - (a.y + (b.y - a.y) * t);
}
