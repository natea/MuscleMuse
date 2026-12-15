import { dist, toBody, type Body, type JointName, type RawLandmark } from "./geometry";
import type { Movement } from "./movements";

export type RepResult = { good: true } | { good: false; reason: string };
export interface EngineState {
  phase: "setup" | "ready" | "working";
  /** 0 at the start position, 1 at full range. */
  progress: number;
  /** What the player should read right now. */
  cue: string;
  tone: "setup" | "go" | "fix";
  rep?: RepResult;
}

const SETTLE_MS = 350;
const FAULT_MS = 220;
const GLITCH_MS = 350;
const LOST_MS = 900;
const SMOOTH_MS = 70;
const PART: Record<JointName, string> = { shoulder: "shoulders", elbow: "elbows", wrist: "hands", hip: "hips", knee: "knees", ankle: "feet" };

/** Counts reps from pose landmarks. Feed it every frame with a monotonic timestamp. */
export class RepEngine {
  private phase: EngineState["phase"] = "setup";
  private side: "left" | "right" | null = null;
  private value: number | null = null;
  private last = 0;
  private settledMs = 0;
  private lostMs = 0;
  private startedAt = 0;
  private peak = 0;
  private faultMs = new Map<string, number>();

  constructor(private m: Movement) {}

  reset() {
    this.phase = "setup"; this.value = null; this.settledMs = 0; this.lostMs = 0; this.peak = 0; this.faultMs.clear();
  }

  update(landmarks: RawLandmark[] | undefined, aspect: number, now: number): EngineState {
    const dt = this.last ? Math.min(now - this.last, 200) : 0;
    this.last = now;
    if (!landmarks?.length) return this.lost("Step into view", dt);

    const { body, side } = toBody(landmarks, aspect, this.phase === "working" ? this.side : null, this.m.joints);
    this.side = side;
    const hidden = this.hiddenPart(body);
    if (hidden) return this.lost(`Step back so I can see your ${hidden}`, dt);

    const raw = this.m.metric(body);
    this.value = this.value === null ? raw : this.value + (raw - this.value) * (1 - Math.exp(-dt / SMOOTH_MS));
    const progress = (this.value - this.m.start) / (this.m.target - this.m.start);

    if (this.phase !== "working") {
      const problem = this.viewProblem(body) ?? this.m.posture(body);
      if (!problem) this.lostMs = 0;
      else if (this.phase === "setup" || (this.lostMs += dt) > LOST_MS) { this.toSetup(); return this.say(progress, problem, "setup"); }
    } else this.lostMs = 0;

    if (this.phase === "setup") {
      if (progress > 0.05) { this.settledMs = 0; return this.say(progress, `${this.m.back} to start`, "setup"); }
      this.settledMs += dt;
      if (this.settledMs < SETTLE_MS) return this.say(progress, "Hold still", "setup");
      this.phase = "ready";
    }
    if (this.phase === "ready") {
      if (progress < 0.2) return this.say(progress, this.m.go, "go");
      this.phase = "working"; this.startedAt = now; this.peak = progress; this.faultMs.clear();
    }

    this.peak = Math.max(this.peak, progress);
    const fault = this.trackFaults(body, progress, dt);
    if (progress <= 0.08) {
      const rep = this.judge(now - this.startedAt);
      this.phase = "ready";
      const peak = this.peak;
      this.peak = 0;
      // A small wobble or a tracking glitch is not an attempt.
      if (peak < 0.4 || now - this.startedAt < GLITCH_MS) return this.say(progress, this.m.go, "go");
      return { ...this.say(progress, rep.good ? this.m.go : rep.reason, rep.good ? "go" : "fix"), rep };
    }
    if (fault) return this.say(progress, fault, "fix");
    return this.say(progress, this.peak >= 1 ? this.m.back : this.m.go, "go");
  }

  private judge(ms: number): RepResult {
    const fault = this.m.faults.find((f) => (this.faultMs.get(f.id) ?? 0) >= FAULT_MS);
    if (this.peak < 1) return { good: false, reason: this.m.shallow };
    if (fault) return { good: false, reason: fault.cue };
    if (ms < this.m.minRepMs) return { good: false, reason: "Slow down and control it" };
    return { good: true };
  }

  private trackFaults(body: Body, progress: number, dt: number) {
    let live: string | null = null;
    for (const f of this.m.faults) {
      if ((f.when === "deep" && progress < 0.7) || !f.test(body)) continue;
      const ms = (this.faultMs.get(f.id) ?? 0) + dt;
      this.faultMs.set(f.id, ms);
      if (ms >= FAULT_MS) live ??= f.cue;
    }
    return live;
  }

  private hiddenPart(b: Body) {
    const sides = this.m.view === "front" ? [b.left, b.right] : [b.near];
    // Hands and knees often pass behind the body mid-rep, so be more forgiving there.
    const enough = this.phase === "working" ? 0.25 : 0.5;
    for (const j of this.m.joints) if (sides.some((s) => s[j].v < enough)) return PART[j];
    return null;
  }

  private viewProblem(b: Body) {
    const width = Math.abs(b.left.shoulder.x - b.right.shoulder.x) / Math.max(dist(b.near.shoulder, b.near.hip), 0.01);
    if (this.m.view === "side" && width > (this.m.floor ? 1.1 : 0.65)) return "Turn side-on to the camera";
    if (this.m.view === "front" && width < 0.4) return "Face the camera";
    return null;
  }

  private lost(cue: string, dt: number): EngineState {
    this.lostMs += dt;
    if (this.lostMs > LOST_MS) this.toSetup();
    return this.say(0, cue, "setup");
  }
  private toSetup() { this.phase = "setup"; this.settledMs = 0; this.peak = 0; this.faultMs.clear(); }
  private say(progress: number, cue: string, tone: EngineState["tone"]): EngineState {
    return { phase: this.phase, progress: Math.max(0, Math.min(1.15, progress)), cue, tone };
  }
}
