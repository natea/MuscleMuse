<img src="docs/media/logo.svg" width="72" height="72" alt="">

# MuscleMuse

**A webcam workout game that checks every rep.** Pick the muscles you want to train, follow recommended exercises from MuscleWiki, and earn points for every clean rep. MediaPipe tracks your body in the browser, only full-range, good-form reps count, and a voice coach talks you through the workout.

**Website:** https://musclemuse.app/

## Videos

### Live demo

A real workout: lateral raises, overhead triceps extensions, squats and good mornings, with the bloopers at the end where reps get rejected.

[![Live demo of MuscleMuse: pose skeleton, rep counter and coach cues during a lateral raise](docs/media/live-demo-poster.jpg)](https://musclemuse.app/#demo)

▶ [Watch the live demo](https://musclemuse.app/#demo) · [download the MP4](docs/media/live-demo.mp4)

### How it works (80 seconds)

[![MuscleMuse explainer video](docs/media/explainer-poster.jpg)](https://musclemuse.app/)

▶ [Watch the explainer](https://musclemuse.app/) · [download the MP4](docs/media/explainer.mp4)

GitHub doesn't play videos stored in a repository inside a README, so the images above open the videos on the project website.

## Features

- **Body map and plan.** Tap muscles on a front and back body map. The suggested plan favors the muscles you've trained least recently.
- **Recommended exercises.** Each of the 9 muscle groups gets an exercise from [MuscleWiki](https://musclewiki.com), with steps and a demo video. Only bodyweight and dumbbell exercises that a single camera can judge are offered.
- **Configurable workout.** 1 to 30 reps per set, 1 to 10 sets, 0 to 180 seconds of rest. Pick your camera and turn the voice on or off.
- **Rep counting with form checks.** A rep counts only if it reaches full range, shows no lasting fault and isn't rushed.
- **Voice coach.** Setup instructions, a count for every rep, "last one", rest calls and fault cues, spoken with ElevenLabs. Without a key it uses the browser's voice.
- **Points, levels and streaks.** Combos for clean reps in a row, bonuses for sets, exercises and neglected muscles. Progress is saved in your browser.
- **Private by design.** Pose tracking runs in the browser. The server listens on your computer only.

## Run it

You need [Bun](https://bun.sh) and Chrome (or another browser with webcam access).

```sh
git clone https://github.com/natea/MuscleMuse.git
cd MuscleMuse
bun install
cp .env.example .env   # then add your keys
bun run dev            # open http://localhost:4178
```

The first start downloads the MediaPipe pose model (about 9 MB) into `public/vendor/`.

| Variable | Needed for |
| --- | --- |
| `MUSCLEWIKI_API_KEY` | Exercises, steps and demo clips. Needs a TESTING plan or higher. Without it the game uses a built-in list of 17 exercises. |
| `ELEVENLABS_API_KEY` | The coach's voice. Only the Text to Speech permission is used. Without it the browser's voice is used. |
| `ELEVENLABS_VOICE_ID` | Optional. Any voice from your ElevenLabs library. |

Other commands:

```sh
bun test            # unit and server tests
bun run typecheck   # TypeScript check
bun run start       # production mode, no hot reload
```

### Tips for good tracking

- Stand far enough back that the camera sees the joints the exercise uses, usually head to feet.
- Side-on exercises (squats, curls, push-ups, rows) need you to turn sideways to the camera; front-on ones (presses, lateral raises) need you to face it. The game tells you which.
- Good light and a plain background help. The game says "Step back so I can see your feet" and similar when it loses you.

## How it works

### Rep detection

Each movement in [`src/game/movements.ts`](src/game/movements.ts) defines:

- **a metric**, one joint angle measured from the pose landmarks (for a curl, the elbow angle; for a squat, the thigh's tilt),
- **a start and target value** for that angle (a curl goes from 145° to 65°),
- **a posture check** for the starting position,
- **faults**, form mistakes with a spoken cue (for a curl: "Pin your elbows to your sides", "Stop swinging your back"),
- **a minimum rep time**, so rushed reps don't count.

[`src/game/repEngine.ts`](src/game/repEngine.ts) runs a small state machine on every frame: **setup** (get into position and hold still), **ready**, then **working**. Progress is the angle's position between start and target. When you return to the start, the rep is judged:

| Result | Why |
| --- | --- |
| Counted | Reached full range, no fault lasted more than 220 ms, slower than the minimum time |
| Not counted | Too shallow ("Curl all the way up"), a lasting fault, or too fast ("Slow down and control it") |
| Ignored | Small wobbles and tracking glitches |

Landmarks are corrected for the camera's aspect ratio and smoothed. The engine keeps measuring the same side of the body during a rep, and it is more forgiving when hands or knees briefly pass behind the body.

### The 12 movements

Squat, lunge, push-up, biceps curl, shoulder press, lateral raise, triceps extension, row, hip hinge (good mornings, Romanian deadlifts), glute bridge, sit-up and leg raise. MuscleWiki exercises are matched to a movement by name, and variants the camera can't judge (incline, kneeling, bench-supported and so on) are left out.

### Points

| Event | Points |
| --- | --- |
| Clean rep | 10 |
| Combo, per clean rep in a row | +2, up to +10 |
| Set complete | 25 |
| Exercise complete | 100 |
| Exercise for a muscle not trained in 7 days | 50 |
| New level | every 1000 |

### MuscleWiki and ElevenLabs use

- MuscleWiki text is cached for 30 days in `.cache/`. Demo clips are streamed on request and never saved, as MuscleWiki's terms require. After an auth or rate-limit error the server waits 5 minutes before trying again and falls back to the built-in list.
- Each coach line is generated once with ElevenLabs and cached in `.cache/voice/`, so a workout costs almost nothing after the first run.

## Project layout

```
server.ts              Bun server: page, API proxy, voice, pose model files
src/server/            MuscleWiki client (with cache) and ElevenLabs voice
src/game/              Movements, rep engine, scoring, profile, coach script (no DOM, unit tested)
src/web/               UI: home, workout and summary screens, body map, tracker, sound
test/                  bun test suites
video/                 Remotion project for the explainer video
docs/                  GitHub Pages site and video files
```

## Contact form

The website is static (GitHub Pages, from `docs/`), so its contact form posts to a small Cloudflare Worker, [`worker/contact.ts`](worker/contact.ts), at `api.musclemuse.app/contact`. It emails each message to the address in the secret `CONTACT_TO` and keeps a copy in Workers KV for 90 days.

```sh
wrangler deploy -c worker/wrangler.jsonc
wrangler secret put CONTACT_TO -c worker/wrangler.jsonc
wrangler kv key list --binding MESSAGES --remote -c worker/wrangler.jsonc   # stored messages
```

## The explainer video

`video/` is a [Remotion](https://www.remotion.dev) project. The voice-over uses the same ElevenLabs voice as the coach.

```sh
cd video
bun install
bun run narrate   # makes the voice-over with ElevenLabs (cached)
bun run studio    # preview and edit
bun run render    # writes out/explainer.mp4
```

## Credits

- Pose tracking: [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
- Exercises, instructions and demo videos: [MuscleWiki](https://musclewiki.com) API
- Voice: [ElevenLabs](https://elevenlabs.io)
- Fonts: Barlow and Barlow Condensed
