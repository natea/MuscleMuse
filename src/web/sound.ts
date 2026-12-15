let ctx: AudioContext | null = null;
export function unlock() { ctx ??= new AudioContext(); void ctx.resume(); }
function tone(freq: number, at: number, len: number, type: OscillatorType = "triangle", vol = 0.12) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
export const play = {
  rep: (combo: number) => tone(440 * 2 ** (Math.min(combo, 8) / 12), 0, 0.18),
  miss: () => tone(150, 0, 0.25, "sawtooth", 0.06),
  set: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.3)),
  tick: () => tone(880, 0, 0.08, "sine", 0.1),
};

/** The spoken coach: ElevenLabs clips from the local server, or the browser's voice if those fail. */
export class Coach {
  /** Why the browser voice is being used, if it is. */
  problem: string | null = null;
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private source: AudioBufferSourceNode | null = null;
  private turn = 0;
  private talking = false;
  private said = new Map<string, number>();

  load(lines: string[]) { for (const l of lines) void this.clip(l); }

  /** Interrupts whatever is being said. Use for counts and results that must land on time. */
  now(...lines: string[]) { void this.speak(lines, ++this.turn); }

  /** Speaks only if the coach is quiet and hasn't said this in the last `gap` milliseconds. */
  maybe(line: string, gap = 6000) {
    if (this.talking || this.since(line) < gap) return;
    void this.speak([line], ++this.turn);
  }
  since(line: string) { return performance.now() - (this.said.get(line) ?? -Infinity); }

  stop() {
    this.turn++; this.talking = false; this.said.clear();
    this.source?.stop(); this.source = null;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }

  private async speak(lines: string[], turn: number) {
    this.source?.stop(); this.source = null;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    this.talking = true;
    for (const line of lines) {
      const asked = performance.now();
      this.said.set(line, asked);
      const clip = await this.clip(line);
      // Drop lines that arrive too late to be useful.
      if (turn !== this.turn) return;
      if (clip && performance.now() - asked > 4000) continue;
      await (clip ? this.playClip(clip) : this.browserVoice(line));
      if (turn !== this.turn) return;
      this.said.set(line, performance.now());
    }
    this.talking = false;
  }
  private clip(line: string) {
    if (this.problem) return Promise.resolve(null);
    let p = this.clips.get(line);
    if (!p) {
      p = fetch("/api/voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: line }) })
        .then(async (r) => {
          // A busy moment: try this line again next time rather than giving up on the voice.
          if (r.status === 429 || r.status >= 500 && r.status !== 503) { this.clips.delete(line); return null; }
          if (!r.ok) throw new Error(((await r.json()) as { error: string }).error);
          return await ctx!.decodeAudioData(await r.arrayBuffer());
        })
        .catch((e: Error) => { this.problem ??= e.message; return null; });
      this.clips.set(line, p);
    }
    return p;
  }
  private playClip(buffer: AudioBuffer) {
    return new Promise<void>((done) => {
      const s = ctx!.createBufferSource();
      s.buffer = buffer; s.connect(ctx!.destination); s.onended = () => done();
      this.source = s; s.start();
    });
  }
  private browserVoice(line: string) {
    return new Promise<void>((done) => {
      if (!("speechSynthesis" in window)) return done();
      const u = new SpeechSynthesisUtterance(line);
      u.rate = 1.1; u.onend = u.onerror = () => done();
      speechSynthesis.speak(u);
    });
  }
}
