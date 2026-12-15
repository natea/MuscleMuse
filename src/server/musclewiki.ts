import { mkdir } from "node:fs/promises";
import { BUILTIN } from "../game/builtin";
import { movementFor, MOVEMENTS, MUSCLES, RECOMMENDED, type MuscleId } from "../game/movements";
import type { Exercise } from "../game/workout";

const BASE = "https://api.musclewiki.com";
const MONTH = 30 * 86_400_000; // MuscleWiki allows caching text and metadata for 30 days.
const COOLDOWN = 5 * 60_000; // After a refusal, stop asking for a while.
const CATEGORIES = ["bodyweight", "dumbbells"];

interface Video { url?: string | null; angle: string; gender: string }
interface Detail { id: number; name: string; steps: string[]; videos: Video[] }
export interface Listing { source: "musclewiki" | "builtin"; notice: string | null; exercises: Exercise[] }

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export class MuscleWiki {
  private blocked: { until: number; error: ApiError } | null = null;
  constructor(private key: string | undefined, private cacheDir: string, private http: (url: string, init?: RequestInit) => Promise<Response> = fetch) {}

  async listing(): Promise<Listing> {
    try {
      const exercises = (await Promise.all(MUSCLES.map((m) => this.forMuscle(m.id)))).flat();
      // Fill any muscle MuscleWiki had nothing trackable for.
      const covered = new Set(exercises.map((e) => e.muscle));
      return { source: "musclewiki", notice: null, exercises: [...exercises, ...BUILTIN.filter((e) => !covered.has(e.muscle))] };
    } catch (e) {
      return { source: "builtin", notice: explain(e), exercises: BUILTIN };
    }
  }

  private async forMuscle(muscle: MuscleId): Promise<Exercise[]> {
    const all = await this.get<{ name: string }[]>("/muscles");
    const wiki = all.find((m) => MUSCLES.find((x) => x.id === muscle)!.wiki.test(m.name));
    if (!wiki) return [];
    const pages = await Promise.all(CATEGORIES.map((category) =>
      this.get<{ results: { id: number; name: string }[] }>(`/exercises?${new URLSearchParams({ muscles: wiki.name, category, limit: "100" })}`)));
    const seen = new Set<string>(); // The catalogue repeats some names, e.g. "Forward Lunge" and "Forward Lunges".
    // Best movement first, then plain versions ahead of variations.
    const rank = (e: Exercise) => RECOMMENDED[muscle].indexOf(e.movement) * 2 + (/seated|arnold|neutral|diamond|goblet/i.test(e.name) ? 1 : 0);
    return pages.flatMap((p) => p.results).flatMap((r): Exercise[] => {
      const movement = movementFor(r.name);
      const key = r.name.toLowerCase().replace(/s$/, "");
      if (!movement || !RECOMMENDED[muscle].includes(movement) || seen.has(key)) return [];
      seen.add(key);
      return [{ id: `mw:${r.id}:${muscle}`, name: r.name, muscle, movement, steps: [], source: "musclewiki", hasDemo: true }];
    }).sort((a, b) => rank(a) - rank(b));
  }

  detail(id: number) { return this.get<Detail>(`/exercises/${id}`); }

  /** Streams the demo clip. Video is never written to disk, as MuscleWiki's terms require. */
  async demo(id: number): Promise<Response> {
    const d = await this.detail(id);
    const movement = movementFor(d.name);
    const want = movement ? MOVEMENTS[movement].view : "front";
    const clips = d.videos.filter((v) => v.url && new URL(v.url).origin === BASE);
    const clip = clips.find((v) => v.angle === want) ?? clips[0];
    if (!clip) throw new ApiError(404, "No demo clip for this exercise");
    const res = await this.request(clip.url!);
    return new Response(res.body, { headers: { "content-type": res.headers.get("content-type") ?? "video/mp4", "cache-control": "no-store" } });
  }

  private inflight = new Map<string, Promise<unknown>>();
  private get<T>(path: string): Promise<T> {
    let p = this.inflight.get(path);
    if (!p) { p = this.cached(path).finally(() => this.inflight.delete(path)); this.inflight.set(path, p); }
    return p as Promise<T>;
  }
  private async cached(path: string) {
    if (!this.key) throw new ApiError(401, "No API key");
    const file = Bun.file(`${this.cacheDir}/${Bun.hash(path).toString(16)}.json`);
    if (await file.exists()) {
      const hit = await file.json().catch(() => null);
      if (hit && Date.now() - hit.at < MONTH) return hit.body;
    }
    const body = await (await this.request(BASE + path)).json();
    await mkdir(this.cacheDir, { recursive: true });
    await Bun.write(file, JSON.stringify({ at: Date.now(), body }));
    return body;
  }
  private async request(url: string) {
    if (!this.key) throw new ApiError(401, "No API key");
    if (this.blocked && Date.now() < this.blocked.until) throw this.blocked.error;
    const res = await this.http(url, { headers: { "X-API-Key": this.key }, signal: AbortSignal.timeout(15_000) });
    if (res.ok) return res;
    const info = (await res.json().catch(() => ({}))) as { detail?: unknown };
    const error = new ApiError(res.status, typeof info.detail === "string" ? info.detail : `MuscleWiki returned ${res.status}`);
    if ([401, 402, 403, 429].includes(res.status)) this.blocked = { until: Date.now() + COOLDOWN, error };
    throw error;
  }
}

function explain(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 401) return "No MuscleWiki key is set, so you're seeing the built-in exercises.";
    if (e.status === 403 && /BASIC/i.test(e.message)) return "Your MuscleWiki key is on the free plan, which can't be used by apps. You're seeing the built-in exercises.";
    if (e.status === 429) return "Your MuscleWiki quota is used up for now. You're seeing the built-in exercises.";
    return `MuscleWiki refused the request (${e.status}). You're seeing the built-in exercises.`;
  }
  return "MuscleWiki can't be reached. You're seeing the built-in exercises.";
}
