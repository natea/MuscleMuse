// POST https://api.musclemuse.app/contact { name, email, interests, message, website }
// Emails the message to the secret CONTACT_TO, with the writer as Reply-To, and keeps a copy in KV under
// "contact:<time>:<id>" for 90 days, so a message is not lost when the email fails.
export interface Env {
  MESSAGES?: { put(key: string, value: string, options: { expirationTtl: number }): Promise<void> };
  EMAIL?: { send(message: Record<string, unknown>): Promise<unknown> };
  LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  CONTACT_TO?: string;
}

const ORIGINS = new Set(["https://musclemuse.app", "https://www.musclemuse.app"]);
const INTERESTS = new Set(["Dance", "Physical therapy", "Yoga", "Tai chi", "Something else"]);
const KEEP_SECONDS = 90 * 24 * 3600;

const clean = (v: unknown, max: number) => (typeof v === "string" ? v : "").replace(/\r/g, "").trim().slice(0, max);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("origin") ?? "";
    const headers: Record<string, string> = { vary: "Origin" };
    if (ORIGINS.has(origin)) headers["access-control-allow-origin"] = origin;
    const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

    if (new URL(request.url).pathname !== "/contact") return reply({ error: "not found" }, 404);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { ...headers, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" },
      });
    }
    if (request.method !== "POST") return reply({ error: "method not allowed" }, 405);
    if (!ORIGINS.has(origin)) return reply({ error: "forbidden" }, 403);
    if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" })).success) {
      return reply({ error: "too many messages" }, 429);
    }

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== "object") throw new Error("not an object");
      body = parsed as Record<string, unknown>;
    } catch {
      return reply({ error: "bad request" }, 400);
    }
    const name = clean(body.name, 120).replace(/[\n<>"]/g, " ");
    const email = clean(body.email, 254).toLowerCase();
    const message = clean(body.message, 5000);
    const interests = Array.isArray(body.interests) ? [...INTERESTS].filter((i) => (body.interests as unknown[]).includes(i)) : [];
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return reply({ error: "invalid email" }, 422);
    if (message.length < 10) return reply({ error: "message too short" }, 422);
    // The hidden field: a person never fills it. Answer as if it worked, send nothing.
    if (clean(body.website, 200)) return reply({ ok: true });

    const at = new Date().toISOString();
    let kept = false;
    try {
      if (env.MESSAGES) {
        await env.MESSAGES.put(`contact:${at}:${crypto.randomUUID().slice(0, 8)}`, JSON.stringify({ at, name, email, interests, message }), { expirationTtl: KEEP_SECONDS });
        kept = true;
      }
    } catch (e) {
      console.log("contact copy failed", e);
    }
    let sent = false;
    try {
      if (env.EMAIL && env.CONTACT_TO) {
        await env.EMAIL.send({
          to: env.CONTACT_TO,
          from: { email: "contact@songfu.app", name: "MuscleMuse contact form" },
          replyTo: name ? { email, name } : email,
          subject: `MuscleMuse contact: ${name || email}${interests.length ? ` (${interests.join(", ")})` : ""}`,
          text: `From: ${name ? `${name} ` : ""}<${email}>\nInterested in: ${interests.join(", ") || "not said"}\nSent: ${at}\n\n${message}\n\n-- \nSent from https://musclemuse.app/#contact. Reply to this email to answer.`,
        });
        sent = true;
      }
    } catch (e) {
      console.log("contact email failed", e);
    }
    return kept || sent ? reply({ ok: true }) : reply({ error: "could not send" }, 503);
  },
};
