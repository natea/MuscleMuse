import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";

let ready: Promise<PoseLandmarker> | null = null;
/** Runs on this device. Frames never leave the browser. */
export function loadPose() {
  ready ??= (async () => {
    const files = await FilesetResolver.forVisionTasks("/vendor/wasm");
    const make = (delegate: "GPU" | "CPU") => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/vendor/pose.task", delegate }, runningMode: "VIDEO", numPoses: 1,
    });
    return make("GPU").catch(() => make("CPU"));
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

export async function openCamera(video: HTMLVideoElement, deviceId: string) {
  const size = { width: { ideal: 1280 }, height: { ideal: 720 } };
  const stream = await navigator.mediaDevices.getUserMedia({ video: deviceId ? { ...size, deviceId: { exact: deviceId } } : { ...size, facingMode: "user" } })
    .catch((e) => { if (deviceId && e.name === "OverconstrainedError") return navigator.mediaDevices.getUserMedia({ video: size }); throw e; });
  video.srcObject = stream;
  await video.play();
  return stream;
}

export function track(video: HTMLVideoElement, pose: PoseLandmarker, onFrame: (l: NormalizedLandmark[] | undefined, aspect: number, now: number) => void) {
  let stopped = false, seen = -1;
  const loop = () => {
    if (stopped) return;
    if (video.readyState >= 2 && video.currentTime !== seen) {
      seen = video.currentTime;
      const now = performance.now();
      onFrame(pose.detectForVideo(video, now).landmarks[0], video.videoWidth / video.videoHeight, now);
    }
    requestAnimationFrame(loop);
  };
  loop();
  return () => { stopped = true; };
}

const BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]] as const;
export function drawSkeleton(canvas: HTMLCanvasElement, video: HTMLVideoElement, l: NormalizedLandmark[] | undefined, color: string) {
  if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
  const c = canvas.getContext("2d")!, W = canvas.width, H = canvas.height;
  c.clearRect(0, 0, W, H);
  if (!l) return;
  c.lineCap = "round";
  for (const pass of [{ w: H / 60, s: "rgba(16,20,26,.55)" }, { w: H / 110, s: color }]) {
    c.lineWidth = pass.w; c.strokeStyle = pass.s;
    for (const [a, b] of BONES) {
      const p = l[a]!, q = l[b]!;
      if (Math.min(p.visibility ?? 1, q.visibility ?? 1) < 0.4) continue;
      c.beginPath(); c.moveTo(p.x * W, p.y * H); c.lineTo(q.x * W, q.y * H); c.stroke();
    }
  }
}
