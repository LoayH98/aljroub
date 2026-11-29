// Renders PNG stills of key moments of the fixture episode, every theme, and the message-type showcase.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fixtureProps, themes } from "../remotion/fixtureProps.js";
import { SHOWCASE_START_SEC, showcaseEvents } from "../remotion/showcaseData.js";
import { buildTimeline, FPS, layoutChat } from "../remotion/timeline.js";

const OUT_DIR = path.resolve("out/stills");

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  console.log("Bundling…");
  const serveUrl = await bundle({ entryPoint: path.resolve("src/remotion/index.ts") });

  const p = fixtureProps;
  const tl = buildTimeline(p.script, p.ayat.map((a) => a.audioDurationSec), p.tafsir, FPS);
  const sec = (s: number) => Math.round(s * FPS);
  const before = tl.messages.filter((m) => m.phase === "before");
  const mid = before[Math.floor(before.length / 2)]!;
  const lastBefore = before[before.length - 1]!;
  const firstTyping = before[1]!;

  const moments: [string, number][] = [
    ["01-hook", before[0]!.appearAt + sec(0.6)],
    ["02-typing", firstTyping.typingFrom! + sec(0.25)],
    ["03-mid-chat", mid.appearAt + sec(0.8)],
    ["04-chat-end", lastBefore.appearAt + sec(0.8)],
    ["05-pause", tl.pause.from + sec(1.6)],
    ["06-ayah", tl.ayah.from + sec(2)],
    ["07-tafsir", tl.tafsir.from + sec(2)],
    ["08-resolution", tl.chatAfter.from + tl.chatAfter.durationInFrames - sec(0.3)],
    ["09-cta", tl.cta.from + sec(1.5)],
  ];

  const episode = await selectComposition({ serveUrl, id: "Episode", inputProps: p });
  console.log(`Episode: ${tl.durationSec.toFixed(1)}s (${episode.durationInFrames} frames)`);

  for (const [name, frame] of moments) {
    const output = path.join(OUT_DIR, `${name}.png`);
    await renderStill({ composition: episode, serveUrl, frame, output, inputProps: p, overwrite: true });
    console.log(`  ${name} @ ${(frame / FPS).toFixed(2)}s`);
  }

  for (const theme of themes) {
    const props = { ...p, theme };
    const comp = await selectComposition({ serveUrl, id: "Episode", inputProps: props });
    const output = path.join(OUT_DIR, `theme-${theme.id}.png`);
    await renderStill({ composition: comp, serveUrl, frame: lastBefore.appearAt + sec(0.8), output, inputProps: props, overwrite: true });
    console.log(`  theme-${theme.id}`);
  }

  // Showcase: one still mid-way (poll, voice, reply, reaction) and one at the end.
  const showcase = layoutChat(showcaseEvents, SHOWCASE_START_SEC, { fps: FPS, phase: "before", indexOffset: 0, isOpening: false });
  const replyAt = showcase.messages.find((m) => m.event.type === "text" && m.event.replyTo !== undefined)!.appearAt;
  for (const theme of [themes[0]!, themes[themes.length - 1]!]) {
    const props = { theme };
    const comp = await selectComposition({ serveUrl, id: "Showcase", inputProps: props });
    for (const [label, frame] of [["mid", replyAt + sec(0.8)], ["end", comp.durationInFrames - 1]] as const) {
      const output = path.join(OUT_DIR, `showcase-${label}-${theme.id}.png`);
      await renderStill({ composition: comp, serveUrl, frame, output, inputProps: props, overwrite: true });
      console.log(`  showcase-${label}-${theme.id}`);
    }
  }

  console.log(`Done -> ${path.relative(process.cwd(), OUT_DIR)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
