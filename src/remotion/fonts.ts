// Local fonts only, so rendering never depends on the network.
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import { continueRender, delayRender, staticFile } from "remotion";

export const CHAT_FONT = "'Tajawal', sans-serif";
// KFGQPC font must be used with QPC Hafs-encoded text (see CLAUDE.md §4).
export const AYAH_FONT = "'KFGQPC Hafs', serif";

// Arabic sample used only to trigger loading of Tajawal's Arabic unicode-range subset.
const ARABIC_PROBE = "ابت";

const handle = delayRender("Loading fonts");

// The KFGQPC license forbids modifying the file, so it is loaded as the original TTF.
const ayahFace = new FontFace("KFGQPC Hafs", `url(${staticFile("fonts/UthmanicHafs1Ver18.ttf")}) format("truetype")`);

Promise.all([
  ayahFace.load().then((f) => document.fonts.add(f)),
  document.fonts.load(`400 40px 'Tajawal'`, ARABIC_PROBE),
  document.fonts.load(`500 40px 'Tajawal'`, ARABIC_PROBE),
  document.fonts.load(`700 40px 'Tajawal'`, ARABIC_PROBE),
])
  .then(([, ...tajawal]) => {
    const empty = tajawal.findIndex((faces) => faces.length === 0);
    if (empty !== -1) throw new Error(`Tajawal weight #${empty} did not load`);
    continueRender(handle);
  })
  .catch((err) => {
    console.error(err);
    // Leave the handle open so the render times out instead of shipping fallback fonts.
  });
