import { expect, test } from "bun:test";
import worker, { type Env } from "../worker/contact";

const good = { name: "Ana", email: "Ana@Example.com", interests: ["Yoga", "Dance", "<b>"], message: "I teach yoga and want a coach.", website: "" };
function setup(over: Partial<Env> = {}) {
  const kept: [string, string, { expirationTtl: number }][] = [];
  const sent: Record<string, unknown>[] = [];
  const env: Env = {
    MESSAGES: { put: async (...a) => void kept.push(a) },
    EMAIL: { send: async (m) => sent.push(m) },
    CONTACT_TO: "owner@example.com",
    ...over,
  };
  const post = (body: unknown, init: RequestInit = {}) =>
    worker.fetch(new Request("https://api.musclemuse.app/contact", { method: "POST", headers: { origin: "https://musclemuse.app" }, body: typeof body === "string" ? body : JSON.stringify(body), ...init }), env);
  return { kept, sent, post };
}

test("emails the message and keeps a copy for 90 days", async () => {
  const { kept, sent, post } = setup();
  const res = await post(good);
  expect(res.status).toBe(200);
  expect(res.headers.get("access-control-allow-origin")).toBe("https://musclemuse.app");
  expect(JSON.parse(kept[0]![1])).toMatchObject({ email: "ana@example.com", interests: ["Dance", "Yoga"], message: good.message });
  expect(kept[0]![2].expirationTtl).toBe(7776000);
  expect(sent[0]).toMatchObject({ to: "owner@example.com", replyTo: { email: "ana@example.com", name: "Ana" }, subject: "MuscleMuse contact: Ana (Dance, Yoga)" });
});

test("refuses bad input and stores nothing", async () => {
  const { kept, sent, post } = setup();
  expect((await post("nope")).status).toBe(400);
  expect((await post("null")).status).toBe(400);
  expect((await post({ ...good, email: "ana@" })).status).toBe(422);
  expect((await post({ ...good, message: "hi" })).status).toBe(422);
  expect((await post(good, { headers: { origin: "https://evil.example" } })).status).toBe(403);
  expect((await post({ ...good, website: "spam" })).status).toBe(200);
  expect(kept.length + sent.length).toBe(0);
});

test("answers the browser's preflight", async () => {
  const { post } = setup();
  const res = await post(undefined, { method: "OPTIONS", body: undefined });
  expect(res.status).toBe(204);
  expect(res.headers.get("access-control-allow-headers")).toBe("content-type");
});

test("succeeds if either the email or the copy works, fails if neither does", async () => {
  const EMAIL = { send: async () => { throw new Error("down"); } };
  const MESSAGES = { put: async () => { throw new Error("down"); } };
  expect((await setup({ EMAIL }).post(good)).status).toBe(200);
  expect((await setup({ MESSAGES }).post(good)).status).toBe(200);
  expect((await setup({ EMAIL, MESSAGES }).post(good)).status).toBe(503);
});

test("limits how often one address can send", async () => {
  expect((await setup({ LIMIT: { limit: async () => ({ success: false }) } }).post(good)).status).toBe(429);
});
