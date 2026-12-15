import { mkdir, rename } from "node:fs/promises";
import index from "./src/web/index.html";
import { ApiError, MuscleWiki } from "./src/server/musclewiki";
import { Voice, VoiceError } from "./src/server/voice";

const root = import.meta.dir;
const MODEL = `${root}/public/vendor/pose_landmarker_full.task`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";
const WASM = `${root}/node_modules/@mediapipe/tasks-vision/wasm`;

if (!(await Bun.file(MODEL).exists())) {
  console.log("Downloading the MediaPipe pose model (one time, about 9 MB)...");
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Could not download the pose model: HTTP ${res.status}`);
  await mkdir(`${root}/public/vendor`, { recursive: true });
  await Bun.write(`${MODEL}.part`, await res.arrayBuffer());
  await rename(`${MODEL}.part`, MODEL);
}

const wiki = new MuscleWiki(process.env.MUSCLEWIKI_API_KEY?.trim(), `${root}/.cache/musclewiki`);
const voice = new Voice(process.env.ELEVENLABS_API_KEY?.trim(), process.env.ELEVENLABS_VOICE_ID?.trim(), `${root}/.cache/voice`);
const guarded = (f: (id: number) => Promise<Response>) => async (req: { params: { id: string } }) => {
  if (!/^\d+$/.test(req.params.id)) return Response.json({ error: "Bad exercise id" }, { status: 400 });
  try { return await f(Number(req.params.id)); }
  catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed" }, { status: e instanceof ApiError ? e.status : 502 });
  }
};

const server = Bun.serve({
  hostname: "127.0.0.1", // Local only: this server holds your API key.
  port: Number(process.env.PORT ?? 4178),
  idleTimeout: 60,
  development: process.env.NODE_ENV !== "production",
  routes: {
    "/": index,
    "/api/exercises": async () => Response.json(await wiki.listing()),
    "/api/exercises/:id": guarded(async (id) => Response.json({ steps: (await wiki.detail(id)).steps })),
    "/api/demo/:id": guarded((id) => wiki.demo(id)),
    "/api/voice": {
      POST: async (req) => {
        // Insisting on JSON makes browsers block other websites from spending your credits.
        if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "Expected JSON" }, { status: 415 });
        const { text } = (await req.json().catch(() => ({}))) as { text?: unknown };
        if (typeof text !== "string" || !text.trim() || text.length > 200) return Response.json({ error: "Bad line" }, { status: 400 });
        try { return new Response(await voice.clip(text), { headers: { "content-type": "audio/mpeg" } }); }
        catch (e) { return Response.json({ error: e instanceof Error ? e.message : "Failed" }, { status: e instanceof VoiceError ? e.status : 502 }); }
      },
    },
    "/vendor/pose.task": () => new Response(Bun.file(MODEL)),
    "/vendor/wasm/:file": (req) =>
      /^[\w.]+$/.test(req.params.file) ? new Response(Bun.file(`${WASM}/${req.params.file}`)) : new Response("Not found", { status: 404 }),
  },
  fetch: () => new Response("Not found", { status: 404 }),
});
console.log(`Muscles is running at http://localhost:${server.port}`);
