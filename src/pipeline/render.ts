// Renders an episode to MP4 with @remotion/renderer.
// The recitations live in cache/, so each render gets a temporary public dir holding
// the shared assets (fonts, sfx) plus exactly this episode's audio.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { cp, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import type { EpisodeProps } from "../remotion/types.js";
import { renderAudioFile, type Episode } from "./buildEpisode.js";

const ENTRY = path.resolve("src/remotion/index.ts");
const SHARED_PUBLIC = ["fonts", "sfx"];
/** Telegram bots can upload at most 50MB. */
export const TELEGRAM_MAX_BYTES = 50 * 1024 * 1024;
/** x264 CRF: lower is better quality and bigger files. Our ~70-90s chat videos stay far under 50MB. */
const CRF = 23;

export async function renderEpisode(
  ep: Episode,
  props: EpisodeProps,
  outFile: string,
  log: (msg: string) => void = () => {},
): Promise<{ outFile: string; bytes: number }> {
  const publicDir = path.resolve("out/.render", ep.id, "public");
  await rm(path.dirname(publicDir), { recursive: true, force: true });
  await mkdir(publicDir, { recursive: true });
  try {
    for (const dir of SHARED_PUBLIC) await cp(path.resolve("public", dir), path.join(publicDir, dir), { recursive: true });
    for (const a of ep.ayat) {
      const dest = path.join(publicDir, renderAudioFile(a));
      await mkdir(path.dirname(dest), { recursive: true });
      await cp(a.audioCachePath, dest);
    }

    log("bundling…");
    const serveUrl = await bundle({ entryPoint: ENTRY, publicDir });
    const composition = await selectComposition({ serveUrl, id: "Episode", inputProps: props });

    await mkdir(path.dirname(outFile), { recursive: true });
    let lastPct = -10;
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      crf: CRF,
      outputLocation: outFile,
      inputProps: props,
      overwrite: true,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 100);
        if (pct >= lastPct + 10) {
          lastPct = pct;
          log(`rendering ${pct}%`);
        }
      },
    });

    const bytes = (await stat(outFile)).size;
    if (bytes > TELEGRAM_MAX_BYTES) {
      throw new Error(`Rendered file is ${(bytes / 1048576).toFixed(1)}MB, over Telegram's 50MB bot upload limit`);
    }
    return { outFile, bytes };
  } finally {
    await rm(path.dirname(publicDir), { recursive: true, force: true });
  }
}
