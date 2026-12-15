import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import { Composition, continueRender, delayRender } from "remotion";
import { Explainer, totalFrames } from "./Explainer";

// Wait for the fonts, so no frame renders in a fallback face.
const fonts = delayRender("Loading fonts");
Promise.all(["400 20px Barlow", "600 20px Barlow", "600 20px 'Barlow Condensed'", "700 20px 'Barlow Condensed'"].map((f) => document.fonts.load(f)))
  .then(() => continueRender(fonts));

export const Root = () => (
  <Composition id="Explainer" component={Explainer} durationInFrames={totalFrames} fps={30} width={1920} height={1080} />
);
