// Generates the voice-over with the game's own ElevenLabs voice and records each clip's length.
// Run from the video folder: bun scripts/narrate.ts (reads ELEVENLABS_API_KEY from ../.env).
import { $ } from "bun";
import { Voice } from "../../src/server/voice";
import { SCRIPT } from "../src/script";

const env = await Bun.file(`${import.meta.dir}/../../.env`).text();
const key = env.match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1]?.trim();
const voiceId = env.match(/^ELEVENLABS_VOICE_ID=(.*)$/m)?.[1]?.trim();
const voice = new Voice(key, voiceId, `${import.meta.dir}/../.cache/voice`);

const seconds: Record<string, number> = {};
for (const { id, text, say } of SCRIPT) {
  const file = `${import.meta.dir}/../public/vo/${id}.mp3`;
  await Bun.write(file, await voice.clip(say ?? text));
  seconds[id] = Number((await $`ffprobe -v error -show_entries format=duration -of csv=p=0 ${file}`.text()).trim());
  console.log(id, seconds[id].toFixed(2));
}
await Bun.write(`${import.meta.dir}/../src/narration.json`, JSON.stringify(seconds, null, 2) + "\n");
