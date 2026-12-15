// Renders one still per scene into out/stills, for a quick look without a full render.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const frames = process.argv.slice(2).map((a) => a.split(":") as [string, string]);
const serveUrl = await bundle({ entryPoint: `${import.meta.dir}/../src/index.ts` });
const composition = await selectComposition({ serveUrl, id: "Explainer", browserExecutable: CHROME });
for (const [id, f] of frames) {
  await renderStill({ serveUrl, composition, frame: Number(f), output: `out/stills/${id}.png`, scale: 0.5, browserExecutable: CHROME });
  console.log(id);
}
