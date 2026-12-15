import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { MuscleWiki } from "../src/server/musclewiki";
import { Voice } from "../src/server/voice";

const dir = mkdtempSync(`${tmpdir()}/muscles-`);
afterAll(() => rmSync(dir, { recursive: true }));
const json = (b: unknown, status = 200) => Response.json(b, { status });

test("builds the listing from MuscleWiki once, then from cache", async () => {
  let calls = 0;
  const http = async (url: string) => {
    calls++;
    const u = new URL(url);
    if (u.pathname === "/muscles") return json([{ name: "Quads", count: 3 }, { name: "Rectus Femoris", count: 1 }]);
    return json({ results: u.searchParams.get("category") === "bodyweight" ? [{ id: 5, name: "Forward Lunge" }, { id: 6, name: "Bodyweight Squat" }, { id: 7, name: "Wall Sit" }] : [] });
  };
  const a = await new MuscleWiki("k", `${dir}/a`, http).listing();
  expect(a.source).toBe("musclewiki");
  expect(a.exercises.filter((e) => e.muscle === "quads").map((e) => e.name)).toEqual(["Bodyweight Squat", "Forward Lunge"]);
  expect(a.exercises.some((e) => e.muscle === "chest" && e.source === "builtin")).toBe(true);
  expect(calls).toBe(3);
  await new MuscleWiki("k", `${dir}/a`, http).listing();
  expect(calls).toBe(3);
});

test("falls back with a reason when the plan blocks API access", async () => {
  const l = await new MuscleWiki("k", `${dir}/b`, async () => json({ detail: "BASIC tier is restricted to playground access only." }, 403)).listing();
  expect(l.source).toBe("builtin");
  expect(l.notice).toContain("free plan");
  expect(new Set(l.exercises.map((e) => e.muscle)).size).toBe(9);
});

test("the key is never sent to another host for demo clips", async () => {
  const seen: string[] = [];
  const wiki = new MuscleWiki("k", `${dir}/c`, async (url) => {
    seen.push(url);
    return json({ id: 1, name: "Push Up", steps: [], videos: [{ url: "https://evil.example/x.mp4", angle: "side", gender: "male" }] });
  });
  expect(wiki.demo(1)).rejects.toThrow("No demo clip");
  await Bun.sleep(10);
  expect(seen).toEqual(["https://api.musclewiki.com/exercises/1"]);
});

test("each voice line is generated once", async () => {
  let calls = 0;
  const http = async () => { calls++; return new Response(new Uint8Array([1, 2, 3])); };
  const v = new Voice("k", undefined, `${dir}/v`, http);
  await Promise.all([v.clip("One."), v.clip("One.")]);
  await new Voice("k", undefined, `${dir}/v`, http).clip("One.");
  expect(calls).toBe(1);
  expect(new Voice(undefined, undefined, `${dir}/w`, http).clip("Two.")).rejects.toThrow("No ElevenLabs key");
});
