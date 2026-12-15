import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AngleArc, Bone, Camera, Joint, curlPose, squatPose } from "./figures";
import { C, PLATES, body, display } from "./theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
function useIn(delay = 0, damping = 18) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping } });
}
/** Holds a scene's content between the kicker and the caption. */
const Stage = ({ children, gap = 90 }: { children: React.ReactNode; gap?: number }) => (
  <div style={{ position: "absolute", top: 140, bottom: 170, left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "center", gap }}>{children}</div>
);
const rise = (p: number, px = 40) => ({ opacity: p, transform: `translateY(${(1 - p) * px}px)` });

/** Small label at the top left saying which part of the game this is. */
export function Kicker({ step, text }: { step: string; text: string }) {
  const p = useIn(2);
  return (
    <div style={{ position: "absolute", top: 64, left: 96, display: "flex", alignItems: "center", gap: 18, ...rise(p, 20) }}>
      <span style={{ background: C.red, color: "#fff", font: `700 30px ${display}`, padding: "6px 14px", borderRadius: 6 }}>{step}</span>
      <span style={{ font: `700 46px ${display}`, color: C.ink }}>{text}</span>
    </div>
  );
}
const Title = ({ children, size = 78 }: { children: React.ReactNode; size?: number }) => (
  <h1 style={{ font: `700 ${size}px/1 ${display}`, color: C.ink, margin: 0 }}>{children}</h1>
);

/** A barbell loaded with the game's plates, sliding on one by one. */
function Barbell({ plates, width = 900, delay = 0 }: { plates: number; width?: number; delay?: number }) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const side = (dir: 1 | -1) =>
    Array.from({ length: plates }, (_, i) => {
      const p = spring({ frame: frame - delay - i * 4, fps, config: { damping: 14 } });
      const h = 150 - Math.abs(i - (plates - 1)) * 0 - (plates - 1 - i) * 14;
      const x = width / 2 + dir * (width * 0.22 - i * 30) + dir * (1 - p) * 500;
      return <div key={`${dir}${i}`} style={{ position: "absolute", left: x - 12, top: 90 - h / 2, width: 24, height: h, borderRadius: 5, background: PLATES[(plates - 1 - i) % PLATES.length], opacity: p }} />;
    });
  return (
    <div style={{ position: "relative", width, height: 180 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 82, height: 16, borderRadius: 8, background: C.steel }} />
      {side(-1)}{side(1)}
    </div>
  );
}

export function Intro() {
  const t = useIn(4), s = useIn(20);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 30 }}>
      <Barbell plates={5} width={1000} delay={6} />
      <div style={{ font: `700 230px/0.9 ${display}`, color: C.ink, ...rise(t, 60) }}>MuscleMuse</div>
      <div style={{ font: `600 52px ${body}`, color: C.soft, ...rise(s) }}>A workout game that checks every rep with your webcam</div>
    </AbsoluteFill>
  );
}

/** The real home screen, captured from the running game. */
function Home({ zoom, ox, oy }: { zoom: number; ox: number; oy: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <Img src={staticFile("home.png")} style={{ width: 1920, height: 1080, transform: `scale(${zoom})`, transformOrigin: `${ox}% ${oy}%` }} />
    </div>
  );
}

export function Pick() {
  const frame = useCurrentFrame(), { durationInFrames: d } = useVideoConfig();
  const zoom = interpolate(frame, [0, d], [1, 1.12], clamp);
  const chip = useIn(Math.round(d * 0.45));
  return (
    <AbsoluteFill>
      <Home zoom={zoom} ox={20} oy={10} />
      <div style={{ position: "absolute", left: 90, bottom: 170, background: C.ink, color: C.white, borderRadius: 12, padding: "22px 30px", font: `600 38px ${body}`, ...rise(chip) }}>
        Suggested: <span style={{ color: C.yellow }}>muscles you haven't trained lately</span>
      </div>
    </AbsoluteFill>
  );
}

const STEPS = ["Stand side-on, feet shoulder width apart.", "Sit back until your thighs are level.", "Drive through your feet and stand tall."];
export function Exercises() {
  const frame = useCurrentFrame(), { durationInFrames: d } = useVideoConfig();
  const card = useIn(8);
  const depth = (1 - Math.cos((frame / 45) * Math.PI)) / 2;
  const pose = squatPose(depth);
  return (
    <AbsoluteFill>
      <Home zoom={interpolate(frame, [0, d], [1.3, 1.4], clamp)} ox={80} oy={30} />
      <AbsoluteFill style={{ background: `rgba(227,231,234,${0.75 * card})` }} />
      <div style={{ position: "absolute", left: 220, top: 130, width: 1480, height: 690, background: C.white, borderRadius: 18, boxShadow: "0 30px 80px rgba(20,24,29,.2)", display: "flex", gap: 56, padding: 56, ...rise(card, 80) }}>
        <Camera width={520} height={580} label="MuscleWiki demo">
          <svg width={520} height={580} viewBox="-260 -540 520 580" style={{ position: "absolute", inset: 0 }}>
            <Bone a={pose.ankle} b={pose.knee} /><Bone a={pose.knee} b={pose.hip} /><Bone a={pose.hip} b={pose.shoulder} />
            <Bone a={pose.shoulder} b={pose.wrist} /><Bone a={pose.ankle} b={pose.toe} />
            <circle cx={pose.head.x} cy={pose.head.y} r={38} fill={C.white} />
          </svg>
        </Camera>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ font: `600 30px ${body}`, color: C.blue }}>Quads · recommended</div>
          <Title size={96}>Bodyweight Squat</Title>
          {STEPS.map((s, i) => {
            const p = spring({ frame: frame - 30 - i * 14, fps: 30, config: { damping: 18 } });
            return (
              <div key={s} style={{ display: "flex", gap: 22, alignItems: "baseline", font: `400 40px/1.3 ${body}`, color: C.ink, ...rise(p, 20) }}>
                <span style={{ font: `700 44px ${display}`, color: C.red, width: 30 }}>{i + 1}</span>{s}
              </div>
            );
          })}
          <div style={{ marginTop: "auto", font: `400 28px ${body}`, color: C.soft }}>Exercises, steps and videos come from the MuscleWiki API.</div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function Stepper({ label, value }: { label: string; value: number }) {
  const btn = { width: 84, height: 84, background: "#2a323a", display: "grid", placeItems: "center", font: `400 48px ${body}`, color: C.white };
  return (
    <div>
      <div style={{ font: `400 34px ${body}`, color: "#c5ced5", marginBottom: 14 }}>{label}</div>
      <div style={{ display: "flex" }}>
        <div style={{ ...btn, borderRadius: "10px 0 0 10px" }}>−</div>
        <div style={{ ...btn, width: 120, background: "#20272e", font: `700 56px ${display}` }}>{value}</div>
        <div style={{ ...btn, borderRadius: "0 10px 10px 0" }}>+</div>
      </div>
    </div>
  );
}
export function Config() {
  const frame = useCurrentFrame(), { durationInFrames: d } = useVideoConfig();
  const panel = useIn(4);
  const reps = Math.round(interpolate(frame, [d * 0.2, d * 0.45], [10, 12], clamp));
  const sets = Math.round(interpolate(frame, [d * 0.45, d * 0.6], [3, 4], clamp));
  const rest = Math.round(interpolate(frame, [d * 0.6, d * 0.8], [45, 60], clamp) / 5) * 5;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Kicker step="Set up" text="Reps, sets and rest" />
      <div style={{ width: 1320, background: C.ink, borderRadius: 22, padding: "50px 70px 64px", ...rise(panel, 60) }}>
        <Barbell plates={Math.min(5, Math.ceil(reps / 2.5))} width={1180} delay={0} />
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 40 }}>
          <Stepper label="Reps per set" value={reps} />
          <Stepper label="Sets" value={sets} />
          <Stepper label="Rest seconds" value={rest} />
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 210, font: `600 34px ${body}`, color: C.soft, opacity: panel }}>1 to 30 reps · up to 10 sets · 0 to 180 seconds rest</div>
    </AbsoluteFill>
  );
}

const FRONT = {
  nose: [0, -330], ls: [-95, -250], rs: [95, -250], le: [-130, -130], re: [130, -130], lw: [-150, -20], rw: [150, -20],
  lh: [-60, 0], rh: [60, 0], lk: [-70, 170], rk: [70, 170], la: [-75, 330], ra: [75, 330],
} as const;
const LINKS: [keyof typeof FRONT, keyof typeof FRONT][] = [
  ["ls", "rs"], ["ls", "le"], ["le", "lw"], ["rs", "re"], ["re", "rw"], ["ls", "lh"], ["rs", "rh"], ["lh", "rh"],
  ["lh", "lk"], ["lk", "la"], ["rh", "rk"], ["rk", "ra"],
];
export function Pose() {
  const frame = useCurrentFrame(), { fps, durationInFrames: d } = useVideoConfig();
  const sway = Math.sin(frame / 22) * 6;
  const keys = Object.keys(FRONT) as (keyof typeof FRONT)[];
  const pt = (k: keyof typeof FRONT) => ({ x: FRONT[k][0] + sway * (FRONT[k][1] < 0 ? 1 : 0.3), y: FRONT[k][1] + Math.sin(frame / 15) * 3 });
  const lines = interpolate(frame, [30, 60], [0, 1], clamp);
  const lock = useIn(Math.round(d * 0.55));
  return (
    <AbsoluteFill>
      <Kicker step="Play" text="Pose tracking" />
      <Stage gap={90}>
      <Camera width={820} height={740} label="Webcam · live">
        <svg width={820} height={740} viewBox="-410 -400 820 760" style={{ position: "absolute", inset: 0 }}>
          <g opacity={0.18}>{LINKS.map(([a, b]) => <Bone key={a + b} a={pt(a)} b={pt(b)} width={70} color="#9aa6b0" />)}
            <circle cx={pt("nose").x} cy={pt("nose").y} r={62} fill="#9aa6b0" /></g>
          <g opacity={lines}>{LINKS.map(([a, b]) => <Bone key={a + b} a={pt(a)} b={pt(b)} width={6} color={C.white} />)}</g>
          {keys.map((k, i) => {
            const p = spring({ frame: frame - 6 - i * 2, fps, config: { damping: 12 } });
            return <circle key={k} cx={pt(k).x} cy={pt(k).y} r={13 * p} fill={C.yellow} stroke={C.ink} strokeWidth={3} />;
          })}
        </svg>
      </Camera>
      <div style={{ width: 640, display: "flex", flexDirection: "column", gap: 34 }}>
        <Title>MediaPipe finds your joints in every frame</Title>
        <div style={{ display: "flex", gap: 20, alignItems: "center", background: C.white, borderRadius: 14, padding: "24px 28px", font: `600 34px/1.3 ${body}`, color: C.green, ...rise(lock, 30) }}>
          <svg width={44} height={52} viewBox="0 0 44 52"><rect x={4} y={22} width={36} height={28} rx={5} fill={C.green} /><path d="M12 22 V14 a10 10 0 0 1 20 0 V22" stroke={C.green} strokeWidth={6} fill="none" /></svg>
          Runs in your browser. Video never leaves your computer.
        </div>
      </div>
      </Stage>
    </AbsoluteFill>
  );
}

/** Elbow angle over one curl cycle: 168 (arms down) to 55 (top) and back. */
const CYCLE = 66;
const curlAngle = (f: number) => 168 - 113 * (1 - Math.cos(((f % CYCLE) / CYCLE) * 2 * Math.PI)) / 2;
const START = 145, TARGET = 65;

function CurlFigure({ elbow, lean = 0, raise = 0, color = C.white }: { elbow: number; lean?: number; raise?: number; color?: string }) {
  const p = curlPose({ elbow, lean, raise });
  return (
    <svg width={680} height={740} viewBox="-300 -400 600 760" style={{ position: "absolute", inset: 0 }}>
      <Bone a={p.ankle} b={p.knee} /><Bone a={p.knee} b={p.hip} /><Bone a={p.ankle} b={p.toe} />
      <Bone a={p.hip} b={p.shoulder} />
      <circle cx={p.head.x} cy={p.head.y} r={44} fill={C.white} />
      <AngleArc at={p.elbow} a={p.shoulder} b={p.wrist} />
      <Bone a={p.shoulder} b={p.elbow} color={color} width={16} /><Bone a={p.elbow} b={p.wrist} color={color} width={16} />
      <rect x={p.wrist.x - 10} y={p.wrist.y - 34} width={20} height={68} rx={6} fill={C.steel} transform={`rotate(${elbow} ${p.wrist.x} ${p.wrist.y})`} />
      <Joint p={p.shoulder} /><Joint p={p.elbow} /><Joint p={p.wrist} /><Joint p={p.hip} />
    </svg>
  );
}

export function Angle() {
  const frame = useCurrentFrame();
  const f = Math.max(0, frame - 20);
  const elbow = frame < 20 ? 168 : curlAngle(f);
  const progress = Math.max(0, Math.min(1, (elbow - START) / (TARGET - START)));
  const reps = Math.floor(f / CYCLE);
  const flash = interpolate(f % CYCLE, [0, 14], [1, 0], clamp) * (reps > 0 ? 1 : 0);
  return (
    <AbsoluteFill>
      <Kicker step="Play" text="Counting reps" />
      <Stage gap={90}>
      <Camera width={680} height={740} label="Biceps curl · side-on"><CurlFigure elbow={elbow} /></Camera>
      <div style={{ width: 760, display: "flex", flexDirection: "column", gap: 30 }}>
        <div style={{ font: `600 34px ${body}`, color: C.soft }}>Elbow angle</div>
        <div style={{ font: `700 190px/0.85 ${display}`, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{Math.round(elbow)}°</div>
        <div style={{ position: "relative", height: 44, borderRadius: 22, background: C.line, overflow: "hidden" }}>
          <div style={{ width: `${progress * 100}%`, height: "100%", background: progress >= 1 ? C.green : C.blue }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", font: `600 30px ${body}`, color: C.soft }}>
          <span>Start {START}°</span><span>Full range {TARGET}°</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: 20 }}>
          <span style={{ font: `700 64px ${display}`, color: C.ink }}>Reps</span>
          <span style={{ font: `700 120px/1 ${display}`, color: C.green, transform: `scale(${1 + flash * 0.25})`, display: "inline-block" }}>{reps}</span>
          <span style={{ font: `700 64px ${display}`, color: C.soft }}>/ 10</span>
        </div>
      </div>
      </Stage>
    </AbsoluteFill>
  );
}

function Fault({ cue, show }: { cue: string; show: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22, background: C.red, color: "#fff", borderRadius: 14, padding: "22px 30px", font: `700 54px ${display}`, ...rise(show, 30) }}>
      <svg width={46} height={46} viewBox="0 0 46 46"><path d="M8 8 L38 38 M38 8 L8 38" stroke="#fff" strokeWidth={8} strokeLinecap="round" /></svg>{cue}
    </div>
  );
}
export function Form() {
  const frame = useCurrentFrame(), { fps, durationInFrames: d } = useVideoConfig();
  const half = Math.round(d / 2);
  const second = frame >= half;
  const f = second ? frame - half : frame;
  const elbow = curlAngle(f + 8);
  const swing = (1 - Math.cos(((f + 8) % CYCLE) / CYCLE * 2 * Math.PI)) / 2;
  const show = spring({ frame: f - 30, fps, config: { damping: 16 } });
  return (
    <AbsoluteFill>
      <Kicker step="Play" text="Form checks" />
      <Stage gap={90}>
      <Camera width={680} height={740} label="Biceps curl · side-on">
        <CurlFigure elbow={elbow} lean={second ? 0 : swing * 30} raise={second ? swing * 60 : 0} color={show > 0.5 ? C.red : C.white} />
      </Camera>
      <div style={{ width: 760, display: "flex", flexDirection: "column", gap: 34 }}>
        <Title>Only clean reps count</Title>
        <Fault cue={second ? "Pin your elbows to your sides" : "Stop swinging your back"} show={show} />
        <div style={{ font: `600 40px ${body}`, color: C.soft, opacity: show }}>Rep not counted. Combo reset.</div>
        <div style={{ font: `400 32px/1.4 ${body}`, color: C.soft, marginTop: 20 }}>It also rejects reps that are too shallow or too fast.</div>
      </div>
      </Stage>
    </AbsoluteFill>
  );
}

const SAYS = [
  "Turn side-on with your arms straight. Curl up without moving your elbows, then lower slowly.",
  "Good position. Start when you're ready.",
  "One.", "Two.", "Three.",
  "Set done. Take a rest.",
];
export function VoiceCoach() {
  const frame = useCurrentFrame(), { fps, durationInFrames: d } = useVideoConfig();
  const step = (d - 40) / SAYS.length;
  return (
    <AbsoluteFill>
      <Kicker step="Play" text="Voice coach" />
      <Stage gap={100}>
      <div style={{ width: 420, height: 420, borderRadius: 210, background: C.ink, display: "flex", alignItems: "center", justifyContent: "center", gap: 14 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const h = 40 + 150 * Math.abs(Math.sin(frame / (3 + i * 0.7) + i * 1.7)) * (0.5 + 0.5 * Math.sin(frame / 9 + i));
          return <div key={i} style={{ width: 22, height: h, borderRadius: 11, background: PLATES[i % 4] }} />;
        })}
      </div>
      <div style={{ width: 900, display: "flex", flexDirection: "column", gap: 20 }}>
        {SAYS.map((s, i) => {
          const p = spring({ frame: frame - 10 - i * step, fps, config: { damping: 16 } });
          return (
            <div key={s} style={{ alignSelf: "flex-start", background: i === 5 ? C.blue : C.white, color: i === 5 ? "#fff" : C.ink, borderRadius: "22px 22px 22px 6px", padding: "18px 28px", font: `600 ${s.length > 40 ? 34 : 42}px/1.3 ${body}`, ...rise(p, 24) }}>{s}</div>
          );
        })}
      </div>
      </Stage>
    </AbsoluteFill>
  );
}

const EVENTS = [
  { what: "Clean rep", pts: 10 }, { what: "2 in a row", pts: 12 }, { what: "3 in a row", pts: 14 },
  { what: "Set complete", pts: 25 }, { what: "Exercise complete", pts: 100 }, { what: "Neglected muscle bonus", pts: 50 },
];
export function Points() {
  const frame = useCurrentFrame(), { fps, durationInFrames: d } = useVideoConfig();
  const step = (d - 60) / EVENTS.length;
  let total = 0;
  const rows = EVENTS.map((e, i) => {
    const p = spring({ frame: frame - 15 - i * step, fps, config: { damping: 15 } });
    total += e.pts * Math.min(1, p);
    return (
      <div key={e.what} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `2px solid ${C.line}`, padding: "16px 0", ...rise(p, 20) }}>
        <span style={{ font: `600 46px ${display}`, color: C.ink }}>{e.what}</span>
        <span style={{ font: `700 56px ${display}`, color: i === 5 ? C.green : C.red }}>+{e.pts}</span>
      </div>
    );
  });
  return (
    <AbsoluteFill>
      <Kicker step="Score" text="Points" />
      <Stage gap={120}>
      <div style={{ textAlign: "center" }}>
        <div style={{ font: `700 260px/0.9 ${display}`, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{Math.round(total)}</div>
        <div style={{ font: `600 44px ${body}`, color: C.soft }}>points</div>
      </div>
      <div style={{ width: 820 }}>{rows}</div>
      </Stage>
    </AbsoluteFill>
  );
}

export function Outro() {
  const frame = useCurrentFrame(), { durationInFrames: d } = useVideoConfig();
  const fill = interpolate(frame, [10, d * 0.5], [0.15, 1], clamp);
  const lvl = fill >= 1 ? 2 : 1;
  const end = useIn(Math.round(d * 0.45));
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 46 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 36, font: `600 52px ${body}`, color: C.ink }}>
        <span>Level {lvl}</span>
        <div style={{ width: 640, height: 26, borderRadius: 13, background: C.line, overflow: "hidden" }}>
          <div style={{ width: `${(lvl === 2 ? 0.05 : fill) * 100}%`, height: "100%", background: C.blue }} />
        </div>
        <span style={{ color: C.green }}>3 day streak</span>
      </div>
      <div style={{ font: `700 230px/0.9 ${display}`, color: C.ink, ...rise(end, 50) }}>MuscleMuse</div>
      <div style={{ display: "flex", gap: 30, alignItems: "center", ...rise(end, 30) }}>
        <code style={{ background: C.ink, color: C.yellow, borderRadius: 10, padding: "16px 28px", font: `600 46px ui-monospace, Menlo, monospace` }}>bun run dev</code>
        <span style={{ font: `600 46px ${body}`, color: C.soft }}>then open localhost:4178</span>
      </div>
    </AbsoluteFill>
  );
}
