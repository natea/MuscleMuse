import type { ReactNode } from "react";
import { C } from "./theme";

type P = { x: number; y: number };
const rot = (v: P, deg: number): P => {
  const r = (deg * Math.PI) / 180;
  return { x: v.x * Math.cos(r) - v.y * Math.sin(r), y: v.x * Math.sin(r) + v.y * Math.cos(r) };
};
const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
const scale = (v: P, k: number): P => ({ x: v.x * k, y: v.y * k });
const unit = (v: P): P => scale(v, 1 / Math.hypot(v.x, v.y));

/** A side-on body facing right, as the camera sees it during a curl. Hip at (0, 0). */
export function curlPose({ elbow, lean = 0, raise = 0 }: { elbow: number; lean?: number; raise?: number }) {
  const hip = { x: 0, y: 0 };
  const shoulder = add(hip, rot({ x: 0, y: -230 }, -lean));
  const elbowPt = add(shoulder, rot({ x: 0, y: 125 }, -raise - lean * 0.4));
  const toShoulder = unit({ x: shoulder.x - elbowPt.x, y: shoulder.y - elbowPt.y });
  const wrist = add(elbowPt, scale(rot(toShoulder, elbow), 118));
  const head = add(shoulder, scale(unit({ x: shoulder.x - hip.x, y: shoulder.y - hip.y }), 72));
  return { hip, shoulder, elbow: elbowPt, wrist, head, knee: { x: 8, y: 165 }, ankle: { x: 0, y: 330 }, toe: { x: 48, y: 336 } };
}

/** A side-on squat, depth 0 (standing) to 1 (thighs level). Ankle at (0, 0). */
export function squatPose(depth: number) {
  const ankle = { x: 0, y: 0 };
  const knee = add(ankle, rot({ x: 0, y: -150 }, 32 * depth));
  const hip = add(knee, rot({ x: 0, y: -150 }, -88 * depth));
  const shoulder = add(hip, rot({ x: 0, y: -190 }, 38 * depth));
  const wrist = add(shoulder, rot({ x: 0, y: 150 }, -95 * depth));
  const head = add(shoulder, scale(unit({ x: shoulder.x - hip.x, y: shoulder.y - hip.y }), 62));
  return { ankle, knee, hip, shoulder, wrist, head, toe: { x: 46, y: 4 } };
}

export function Bone({ a, b, color = C.white, width = 14 }: { a: P; b: P; color?: string; width?: number }) {
  return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={width} strokeLinecap="round" />;
}
export function Joint({ p, r = 11, color = C.yellow }: { p: P; r?: number; color?: string }) {
  return <circle cx={p.x} cy={p.y} r={r} fill={color} stroke={C.ink} strokeWidth={3} />;
}

/** Arc showing the angle at `at` between the directions to `a` and `b`. */
export function AngleArc({ at, a, b, r = 56, color = C.yellow }: { at: P; a: P; b: P; r?: number; color?: string }) {
  const da = unit({ x: a.x - at.x, y: a.y - at.y }), db = unit({ x: b.x - at.x, y: b.y - at.y });
  const p1 = add(at, scale(da, r)), p2 = add(at, scale(db, r));
  const cross = da.x * db.y - da.y * db.x;
  return <path d={`M ${at.x} ${at.y} L ${p1.x} ${p1.y} A ${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${p2.x} ${p2.y} Z`} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={4} />;
}

/** A dark webcam frame. */
export function Camera({ children, width, height, label = "Webcam" }: { children: ReactNode; width: number; height: number; label?: string }) {
  return (
    <div style={{ width, height, borderRadius: 22, background: C.screen, position: "relative", overflow: "hidden", boxShadow: "0 30px 60px rgba(20,24,29,.25)" }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle at 50% 35%, #2b333c 0%, #1b2128 70%)" }} />
      <div style={{ position: "absolute", top: 22, left: 26, display: "flex", alignItems: "center", gap: 10, color: "#c5ced5", font: "600 24px Barlow" }}>
        <span style={{ width: 14, height: 14, borderRadius: 7, background: C.red }} />{label}
      </div>
      {children}
    </div>
  );
}
