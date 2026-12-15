import { AbsoluteFill, Html5Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import narration from "./narration.json";
import { Angle, Config, Exercises, Form, Intro, Outro, Pick, Points, Pose, VoiceCoach } from "./scenes";
import { SCRIPT, type SceneId } from "./script";
import { C, body } from "./theme";

const FPS = 30;
const LEAD = 12; // frames of quiet before each line
const TAIL = 20; // frames after it
const SCENES: Record<SceneId, React.FC> = {
  intro: Intro, pick: Pick, exercises: Exercises,
  config: Config, pose: Pose, angle: Angle, form: Form, voice: VoiceCoach, points: Points, outro: Outro,
};
const timeline = (() => {
  let from = 0;
  return SCRIPT.map((s) => {
    const length = LEAD + Math.ceil((narration as Record<string, number>)[s.id]! * FPS) + TAIL;
    const item = { ...s, from, length };
    from += length;
    return item;
  });
})();
export const totalFrames = timeline.reduce((n, s) => n + s.length, 0);

/** Fades each scene in and out. */
function Fade({ children }: { children: React.ReactNode }) {
  const frame = useCurrentFrame(), { durationInFrames: d } = useVideoConfig();
  const opacity = interpolate(frame, [0, 8, d - 8, d], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

/** The line being spoken, shown as a caption so the video works muted. */
function Caption({ text }: { text: string }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [LEAD - 4, LEAD + 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 46 }}>
      <div style={{ maxWidth: 1500, textAlign: "center", background: "rgba(20,24,29,.86)", color: C.white, borderRadius: 12, padding: "14px 28px", font: `600 34px/1.35 ${body}`, opacity }}>{text}</div>
    </AbsoluteFill>
  );
}

export function Explainer() {
  return (
    <AbsoluteFill style={{ background: C.wall }}>
      {timeline.map(({ id, text, from, length }) => {
        const Scene = SCENES[id as SceneId];
        return (
          <Sequence key={id} from={from} durationInFrames={length} name={id}>
            <Fade><Scene /></Fade>
            <Caption text={text} />
            <Sequence from={LEAD}><Html5Audio src={staticFile(`vo/${id}.mp3`)} /></Sequence>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
