import { RepEngine } from "../game/repEngine";
import { MOVEMENTS, MUSCLES, type MuscleId } from "../game/movements";
import { dayOf, daysSince, isFresh, level, load, record, save, streak, suggest, type Profile } from "../game/profile";
import { clamp, LEVEL_POINTS, LIMITS, Workout, type Exercise } from "../game/workout";
import { barbell } from "./barbell";
import { figure } from "./figure";
import { Coach, play, unlock } from "./sound";
import { introLine, LINES, nameLine, nextLine, preload, repLine } from "../game/script";
import { drawSkeleton, loadPose, openCamera, track } from "./tracker";

const app = document.getElementById("app")!;
const $ = <T extends Element = HTMLElement>(s: string) => app.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n: number) => n.toLocaleString("en-US");
const today = () => dayOf(new Date());
const muscleName = (id: MuscleId) => MUSCLES.find((m) => m.id === id)!.name;
const list = (xs: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(xs);
const plural = (n: number, w: string) => `${num(n)} ${w}${n === 1 ? "" : "s"}`;

let profile: Profile = load(localStorage);
let exercises: Exercise[] = [];
let notice: string | null = null;
let selected: MuscleId[] = suggest(profile, today());
let touched = false;
let cameras: MediaDeviceInfo[] = [];
const coach = new Coach();
let actions: Record<string, (el: HTMLElement) => void> = {};

app.addEventListener("click", (e) => {
  const el = (e.target as Element).closest<HTMLElement>("[data-act],[data-toggle]");
  if (!el) return;
  if (el.dataset.toggle) toggle(el.dataset.toggle as MuscleId);
  else actions[el.dataset.act!]?.(el);
});
app.addEventListener("change", (e) => {
  const el = e.target as HTMLSelectElement | HTMLInputElement;
  if (el.dataset.pick) profile.picks[el.dataset.pick as MuscleId] = el.value;
  else if (el.name === "camera") profile.settings.cameraId = el.value;
  else if (el.name === "voice") profile.settings.voice = (el as HTMLInputElement).checked;
  else if (el.name in LIMITS) { const k = el.name as keyof typeof LIMITS; profile.settings[k] = clamp(k, Number(el.value)); home(); }
  save(localStorage, profile);
});

const optionsFor = (m: MuscleId) => exercises.filter((e) => e.muscle === m);
const pickFor = (m: MuscleId) => optionsFor(m).find((e) => e.id === profile.picks[m]) ?? optionsFor(m)[0];

function toggle(m: MuscleId) {
  touched = true;
  selected = selected.includes(m) ? selected.filter((x) => x !== m) : MUSCLES.map((x) => x.id).filter((x) => x === m || selected.includes(x));
  home();
  $(`.muscles [data-toggle="${m}"]`)?.focus();
}

function lastTrained(m: MuscleId) {
  const d = daysSince(profile.muscles[m]?.last, today());
  return !Number.isFinite(d) ? "Not trained yet" : d <= 0 ? "Trained today" : d === 1 ? "Yesterday" : `${d} days ago`;
}

function home() {
  const s = profile.settings, lv = level(profile.points), days = streak(profile, today());
  const total = selected.length * s.reps * s.sets;
  const stepper = (k: keyof typeof LIMITS, label: string, step: number) => `
    <div class="stepper"><label for="${k}">${label}</label><div>
      <button data-act="step" data-k="${k}" data-by="${-step}" aria-label="Less ${label.toLowerCase()}">&minus;</button>
      <input id="${k}" name="${k}" inputmode="numeric" value="${s[k]}">
      <button data-act="step" data-k="${k}" data-by="${step}" aria-label="More ${label.toLowerCase()}">+</button></div></div>`;
  app.className = "home";
  app.innerHTML = `
    <header><strong class="brand">MuscleMuse</strong>
      <div class="level"><span>Level ${lv.level}</span><progress max="${LEVEL_POINTS}" value="${lv.into}" aria-label="Progress to next level"></progress><span>${plural(profile.points, "point")}</span></div>
      ${days ? `<span class="streak">${days}-day streak</span>` : ""}</header>
    <div class="columns">${figure(selected)}
      <section class="plan">
        <h1>${selected.length ? `Train ${esc(list(selected.map((m) => muscleName(m).toLowerCase())))}` : "Pick a muscle to train"}</h1>
        <p class="why">${touched ? "Tap a muscle to add or remove it." : profile.days.length ? "You've trained these least recently. Tap any muscle to change the plan." : "A balanced place to start. Tap any muscle to change the plan."}</p>
        ${notice ? `<p class="notice">${esc(notice)}</p>` : ""}
        <ul class="muscles">${MUSCLES.map(({ id, name }) => {
          const on = selected.includes(id), pick = pickFor(id);
          return `<li class="${on ? "on" : ""}"><button data-toggle="${id}" aria-pressed="${on}"><i></i>${name}</button>
            ${on && pick ? `<select data-pick="${id}" aria-label="${name} exercise">${optionsFor(id).map((e) => `<option value="${esc(e.id)}"${e.id === pick.id ? " selected" : ""}>${esc(e.name)}</option>`).join("")}</select>` : `<span></span>`}
            <small>${lastTrained(id)}</small></li>`;
        }).join("")}</ul>
        <div class="load">${barbell(s.reps, s.reps)}
          <div class="steppers">${stepper("reps", "Reps per set", 1)}${stepper("sets", "Sets", 1)}${stepper("rest", "Rest seconds", 15)}</div></div>
        <div class="go"><button class="primary" data-act="start" ${selected.length && exercises.length ? "" : "disabled"}>Start workout</button>
          <span>${selected.length ? `${plural(total, "clean rep")} to finish` : ""}</span></div>
        <div class="options"><label><input type="checkbox" name="voice" ${s.voice ? "checked" : ""}> Voice coach${coach.problem ? ` (browser voice, ElevenLabs said: ${esc(coach.problem)})` : ""}</label>
          ${cameras.length > 1 ? `<label>Camera <select name="camera">${cameras.map((c, i) => `<option value="${esc(c.deviceId)}"${c.deviceId === s.cameraId ? " selected" : ""}>${esc(c.label || `Camera ${i + 1}`)}</option>`).join("")}</select></label>` : ""}
          <span>Video is analysed on this computer and never uploaded.</span></div>
      </section></div>`;
  actions = {
    step: (el) => {
      const k = el.dataset.k as keyof typeof LIMITS, by = el.dataset.by!;
      profile.settings[k] = clamp(k, profile.settings[k] + Number(by));
      save(localStorage, profile); home();
      $(`[data-k="${k}"][data-by="${by}"]`).focus();
    },
    start: () => { unlock(); void session(selected.map(pickFor).filter((e): e is Exercise => !!e)); },
  };
}

function cameraError(e: unknown) {
  const name = e instanceof Error ? e.name : "";
  if (name === "NotAllowedError") return ["Camera access is blocked", "Allow the camera for this page in your browser's address bar, and check System Settings > Privacy & Security > Camera."];
  if (name === "NotFoundError") return ["No camera found", "Connect a webcam and try again."];
  if (name === "NotReadableError") return ["The camera is busy", "Close other apps using it, then try again."];
  return ["Pose tracking didn't start", e instanceof Error ? e.message : "Reload the page and try again."];
}

async function session(plan: Exercise[]) {
  const s = { ...profile.settings };
  const w = new Workout(plan, s, (m) => isFresh(profile, m, today()));
  app.className = "play";
  app.innerHTML = `
    <div class="stage"><video playsinline muted></video><canvas></canvas></div>
    <div class="top"><div class="title"><h1></h1><p></p></div><output class="points">0</output>
      <div class="controls"><button data-act="demo" hidden>Watch demo</button><button data-act="pause">Pause</button><button data-act="skip">Skip exercise</button><button data-act="end">End</button></div></div>
    <aside class="how"></aside>
    <div class="count"><output></output><p></p></div>
    <div class="gauge" aria-hidden="true"><i></i><span>Full range</span></div>
    <div class="pops" aria-live="polite"></div>
    <div class="bottom"><p class="cue" role="status"></p><div class="bar"></div></div>
    <div class="overlay"><div><h2>Starting the camera</h2><p>Allow camera access if your browser asks.</p></div></div>`;
  const video = $<HTMLVideoElement>("video"), canvas = $<HTMLCanvasElement>("canvas"), overlay = $(".overlay"), cue = $(".cue"), fill = $(".gauge i");
  let engine: RepEngine, stopTrack = () => {}, stream: MediaStream | undefined, lock: WakeLockSentinel | undefined;
  let mode: "loading" | "live" | "paused" | "rest" | "over" = "loading", timer = 0, demoUrl = "", flashUntil = 0, color = "#fff";

  const speak = (...lines: string[]) => { if (s.voice) coach.now(...lines); };
  let wasReady = false;
  if (s.voice) coach.load(preload(plan, s.reps));
  const closeDemo = () => { $(".demo")?.remove(); if (demoUrl) URL.revokeObjectURL(demoUrl); demoUrl = ""; };
  const cleanup = () => {
    mode = "over"; clearInterval(timer); stopTrack(); coach.stop(); closeDemo();
    stream?.getTracks().forEach((t) => t.stop()); void lock?.release(); removeEventListener("keydown", keys);
  };
  const show = (html: string) => { $(".pops").replaceChildren(); overlay.innerHTML = `<div>${html}</div>`; overlay.hidden = false; };
  const live = () => { mode = "live"; overlay.hidden = true; engine.reset(); };
  const finish = () => {
    cleanup();
    const before = level(profile.points).level;
    profile = record(profile, w.tallies, today()); save(localStorage, profile);
    summary(w, before);
  };
  const counts = () => {
    if (w.done) return;
    $(".count output").textContent = String(w.rep);
    $(".count p").textContent = `of ${s.reps} reps, set ${w.set} of ${s.sets}`;
    $(".bar").innerHTML = barbell(s.reps, w.rep);
    $(".points").textContent = `${num(w.points)} points`;
  };
  const begin = () => {
    const ex = w.current!, m = MOVEMENTS[ex.movement];
    engine = new RepEngine(m);
    closeDemo();
    $(".title h1").textContent = ex.name;
    $(".title p").textContent = `${muscleName(ex.muscle)}, exercise ${w.index + 1} of ${plan.length}`;
    $<HTMLButtonElement>("[data-act=demo]").hidden = !ex.hasDemo;
    const how = $(".how");
    how.hidden = false;
    const view = `${m.view === "side" ? "Stand or lie side-on to the camera" : "Face the camera"}, with your whole body in view.${/single arm|unilateral/i.test(ex.name) ? " Work the arm nearest the camera." : ""}`;
    const steps = (xs: string[]) => { how.innerHTML = `<h2>How to</h2><p>${view}</p><ol>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`; };
    steps(ex.steps);
    if (ex.source === "musclewiki" && !ex.steps.length) {
      fetch(`/api/exercises/${ex.id.split(":")[1]}`).then((r) => (r.ok ? r.json() : null))
        .then((d: { steps: string[] } | null) => { if (d) { ex.steps = d.steps; if (w.current === ex && mode !== "over") steps(d.steps); } }).catch(() => {});
    }
    counts();
    wasReady = false;
    speak(nameLine(ex), introLine(ex));
  };
  const rest = (title: string, next: string, after: () => void) => {
    if (!s.rest) { after(); live(); return; }
    mode = "rest";
    let left = s.rest;
    show(`<h2>${esc(title)}</h2><output class="clock">${left}</output><p>${esc(next)}</p><button class="primary" data-act="go">Skip rest</button><button data-act="end">End workout</button>`);
    const go = () => { clearInterval(timer); after(); live(); };
    actions.go = go;
    timer = window.setInterval(() => {
      if (mode !== "rest") return;
      left--; $(".clock").textContent = String(left);
      if (left > 0 && left <= 3) play.tick();
      if (left === 10) speak(LINES.tenSeconds);
      if (left <= 0) go();
    }, 1000);
  };
  const pop = (text: string, kind: string) => {
    const el = document.createElement("p");
    el.className = kind; el.textContent = text;
    $(".pops").append(el); setTimeout(() => el.remove(), 1400);
  };
  const pause = () => {
    if (mode === "live") {
      mode = "paused"; coach.stop();
      show(`<h2>Paused</h2><p>Your reps are saved.</p><button class="primary" data-act="go">Resume</button><button data-act="skip">Skip exercise</button><button data-act="end">End workout</button>`);
      actions.go = live;
    } else if (mode === "paused") live();
  };
  const skip = () => {
    if (mode === "loading" || mode === "over") return;
    clearInterval(timer);
    // During a rest between exercises the workout has already moved on, so skipping just starts the next one.
    const between = mode === "rest" && w.rep === 0 && w.set === 1;
    if (!between) w.next();
    if (w.done) finish(); else { begin(); live(); }
  };
  const keys = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLButtonElement) return;
    if (e.code === "Space") { e.preventDefault(); pause(); }
  };
  const demo = async () => {
    if ($(".demo")) { closeDemo(); return; }
    const ex = w.current!, box = document.createElement("div");
    box.className = "demo"; box.innerHTML = "<p>Loading demo</p>"; app.append(box);
    try {
      const r = await fetch(`/api/demo/${ex.id.split(":")[1]}`);
      if (!r.ok) throw new Error(((await r.json()) as { error: string }).error);
      const blob = await r.blob();
      if (!box.isConnected) return;
      demoUrl = URL.createObjectURL(blob);
      box.innerHTML = `<video autoplay loop muted playsinline src="${demoUrl}"></video><p>Demo from MuscleWiki</p>`;
    } catch (e) { box.innerHTML = `<p>${esc(e instanceof Error ? e.message : "The demo didn't load.")}</p>`; }
  };
  actions = { pause, skip, end: finish, demo: () => void demo() };

  try {
    const [pose, opened] = await Promise.all([loadPose(), openCamera(video, s.cameraId).then((x) => (stream = x))]);
    if ((mode as string) === "over") { opened.getTracks().forEach((t) => t.stop()); return; }
    void navigator.mediaDevices.enumerateDevices().then((d) => { cameras = d.filter((x) => x.kind === "videoinput"); });
    navigator.wakeLock?.request("screen").then((l) => { lock = l; if (mode === "over") void l.release(); }).catch(() => {});
    addEventListener("keydown", keys);
    begin(); live();
    stopTrack = track(video, pose, (landmarks, aspect, now) => {
      drawSkeleton(canvas, video, landmarks, color);
      if (mode !== "live") return;
      const st = engine.update(landmarks, aspect, now);
      fill.style.transform = `scaleY(${Math.min(1, st.progress)})`;
      color = st.tone === "fix" ? "#ff5a4f" : st.tone === "setup" ? "#f0b81a" : st.progress >= 1 ? "#42d07e" : "#ffffff";
      if (st.rep) {
        $(".how").hidden = true;
        if (st.rep.good) {
          const before = w.current!, r = w.clean();
          pop(`+${r.points}${r.notes.length ? `  ${r.notes.join(", ")}` : ""}`, "good");
          if (r.outcome === "rep") { play.rep(w.combo); speak(repLine(w.rep, s.reps)); counts(); }
          else {
            play.set();
            $(".count output").textContent = String(s.reps); $(".bar").innerHTML = barbell(s.reps, s.reps); $(".points").textContent = `${num(w.points)} points`;
            if (r.outcome === "workout") { speak(LINES.workoutDone); mode = "rest"; setTimeout(() => { if (mode !== "over") { finish(); } }, 2800); return; }
            const moved = r.outcome === "exercise";
            if (s.rest) speak(...(moved ? [LINES.exerciseDone, nextLine(w.current!)] : [LINES.setDone]));
            rest(moved ? `${before.name} finished` : "Set finished", moved ? `Next: ${w.current!.name}` : `Next: set ${w.set} of ${s.sets}`, moved ? begin : counts);
            return;
          }
        } else {
          w.miss(st.rep.reason); play.miss(); pop("Not counted", "bad");
          // Skip the reason if it was just said during the rep.
          speak(LINES.notCounted, ...(coach.since(st.rep.reason) < 3000 ? [] : [st.rep.reason]));
          flashUntil = now + 1500;
        }
      } else if (st.tone === "fix") { if (s.voice && coach.since(st.cue) > 4000) coach.now(st.cue); }
      else if (st.tone === "setup") { if (s.voice && st.cue !== "Hold still") coach.maybe(st.cue); }
      else if (!wasReady) { wasReady = true; if (s.voice) coach.maybe(LINES.ready); }
      // Keep the reason for a missed rep on screen long enough to read.
      if (st.rep || now > flashUntil || st.tone === "fix") { if (cue.textContent !== st.cue) cue.textContent = st.cue; cue.dataset.tone = st.tone; }
    });
  } catch (e) {
    cleanup();
    const [title, body] = cameraError(e);
    show(`<h2>${esc(title!)}</h2><p>${esc(body!)}</p><button class="primary" data-act="retry">Try again</button><button data-act="home">Back</button>`);
    actions = { retry: () => void session(plan), home, end: home };
  }
}

function summary(w: Workout, before: number) {
  const done = w.tallies.filter((t) => t.finished).length, lv = level(profile.points);
  app.className = "summary";
  app.innerHTML = `
    <section><h1>${done === w.tallies.length ? "Workout complete" : done ? `${done} of ${w.tallies.length} exercises finished` : "Workout ended"}</h1>
      <p class="score"><output>${num(w.points)}</output> points earned</p>
      <p>${lv.level > before ? `You reached level ${lv.level}.` : `Level ${lv.level}, ${num(LEVEL_POINTS - lv.into)} points to the next.`}</p>
      <table><thead><tr><th>Exercise</th><th>Clean reps</th><th>Not counted</th><th>Points</th></tr></thead><tbody>
      ${w.tallies.map((t) => {
        const fix = Object.entries(t.faults).sort((a, b) => b[1] - a[1])[0];
        return `<tr><td><strong>${esc(t.exercise.name)}</strong><small>${fix ? `Work on: ${esc(fix[0].toLowerCase())}` : t.clean ? "No form faults" : "Skipped"}</small></td><td>${t.clean}</td><td>${t.missed}</td><td>${num(t.points)}</td></tr>`;
      }).join("")}</tbody></table>
      <button class="primary" data-act="home">Plan the next one</button></section>${figure(w.tallies.filter((t) => t.finished).map((t) => t.exercise.muscle))}`;
  actions = { home: () => { touched = false; selected = suggest(profile, today()); home(); } };
}

home();
fetch("/api/exercises").then((r) => r.json() as Promise<{ exercises: Exercise[]; notice: string | null }>)
  .then((d) => { exercises = d.exercises; notice = d.notice; })
  .catch(() => { notice = "The game server isn't answering. Restart it and reload this page."; })
  .finally(() => { if (app.className === "home") home(); });
void navigator.mediaDevices?.enumerateDevices().then((d) => {
  cameras = d.filter((x) => x.kind === "videoinput" && x.deviceId);
  if (cameras.length > 1 && app.className === "home") home();
});
