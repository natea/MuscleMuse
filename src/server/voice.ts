import { mkdir } from "node:fs/promises";

const MODEL = "eleven_multilingual_v2";
const DEFAULT_VOICE = "TX3LPaxmHKxFdv7VOQHJ";

export class VoiceError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** Turns coach lines into speech with ElevenLabs. Each line is generated once, then replayed from disk. */
export class Voice {
  private pending = new Map<string, Promise<ArrayBuffer>>();
  private active = 0;
  private waiting: (() => void)[] = [];
  private voice: string;
  constructor(private key: string | undefined, voice: string | undefined, private dir: string, private http: (url: string, init?: RequestInit) => Promise<Response> = fetch) {
    this.voice = voice && /^\w+$/.test(voice) ? voice : DEFAULT_VOICE;
  }

  clip(text: string): Promise<ArrayBuffer> {
    const id = Bun.hash(`${this.voice}|${MODEL}|${text}`).toString(16);
    let p = this.pending.get(id);
    if (!p) { p = this.make(id, text).finally(() => this.pending.delete(id)); this.pending.set(id, p); }
    return p;
  }

  private async make(id: string, text: string) {
    const file = Bun.file(`${this.dir}/${id}.mp3`);
    if (await file.exists()) return file.arrayBuffer();
    if (!this.key) throw new VoiceError(503, "No ElevenLabs key is set");
    // Low plans allow only a couple of requests at once.
    if (this.active >= 2) await new Promise<void>((r) => this.waiting.push(r));
    this.active++;
    try {
      const res = await this.http(`https://api.elevenlabs.io/v1/text-to-speech/${this.voice}?output_format=mp3_44100_128`, {
        method: "POST", headers: { "xi-api-key": this.key, "content-type": "application/json" },
        body: JSON.stringify({ text, model_id: MODEL }), signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) {
        const info = (await res.json().catch(() => null)) as { detail?: { message?: string } } | null;
        throw new VoiceError(res.status, info?.detail?.message ?? `ElevenLabs returned ${res.status}`);
      }
      const audio = await res.arrayBuffer();
      await mkdir(this.dir, { recursive: true });
      await Bun.write(file, audio);
      return audio;
    } finally { this.active--; this.waiting.shift()?.(); }
  }
}
