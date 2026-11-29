// Fetches an ayah or a range with text, tafsir and recitation, cached on disk so nothing is requested twice.
//   cache/ayat/{surah}-{ayah}.json            text + tafsir (reciter-independent)
//   cache/audio/{folder}/{surah}-{ayah}.mp3   recitation
//   cache/audio/{folder}/{surah}-{ayah}.json  recitation metadata (source URL, duration)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { everyayahUrl, fetchRawAyah, type RawAyah, type Reciter } from "./alquran.js";
import { downloadFile, getAudioDurationSec } from "./audio.js";
import { parseRef, rangeAyat } from "./ref.js";

export const CACHE_DIR = path.resolve("cache");

const rawAyahSchema = z.object({
  ref: z.string(),
  surahNumber: z.number(),
  surahName: z.string(),
  numberInSurah: z.number(),
  globalNumber: z.number(),
  text: z.string().min(1),
  tafsir: z.string().min(1),
  sources: z.object({ text: z.string(), tafsir: z.string() }),
  fetchedAt: z.string(),
});

const audioMetaSchema = z.object({
  url: z.string(),
  durationSec: z.number().positive(),
  fetchedAt: z.string(),
});
type AudioMeta = z.infer<typeof audioMetaSchema>;

export type FetchedAyah = RawAyah & {
  /** Absolute path of the cached mp3. */
  audioPath: string;
  audioUrl: string;
  audioDurationSec: number;
};

export type FetchedPassage = {
  ref: string;
  surahNumber: number;
  surahName: string;
  reciterName: string;
  ayat: FetchedAyah[];
  /** Tafsir for the whole passage; consecutive identical texts (grouped muyassar) appear once. */
  tafsir: string;
};

async function readJson<T>(file: string, schema: z.ZodType<T>): Promise<T | null> {
  try {
    return schema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch {
    return null; // missing or invalid cache entry -> refetch
  }
}

async function writeJson(file: string, data: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}

async function getRawAyah(surah: number, ayah: number, cacheDir: string): Promise<RawAyah> {
  const file = path.join(cacheDir, "ayat", `${surah}-${ayah}.json`);
  const cached = await readJson(file, rawAyahSchema);
  if (cached) return cached;
  const fresh = await fetchRawAyah(surah, ayah);
  await writeJson(file, fresh);
  return fresh;
}

async function getAudio(
  surah: number,
  ayah: number,
  reciter: Reciter,
  cacheDir: string,
): Promise<AudioMeta & { audioPath: string }> {
  const dir = path.join(cacheDir, "audio", reciter.everyayahFolder);
  const audioPath = path.join(dir, `${surah}-${ayah}.mp3`);
  const metaFile = path.join(dir, `${surah}-${ayah}.json`);
  const url = everyayahUrl(reciter.everyayahFolder, surah, ayah);

  const cached = await readJson(metaFile, audioMetaSchema);
  if (cached && cached.url === url) {
    try {
      await readFile(audioPath); // the mp3 must still be there
      return { ...cached, audioPath };
    } catch {
      // fall through and download again
    }
  }

  await mkdir(dir, { recursive: true });
  await writeFile(audioPath, await downloadFile(url));
  const meta: AudioMeta = { url, durationSec: await getAudioDurationSec(audioPath), fetchedAt: new Date().toISOString() };
  await writeJson(metaFile, meta);
  return { ...meta, audioPath };
}

/** Joins tafsir texts, dropping a text identical to the previous one. */
export function dedupeTafsir(texts: string[]): string {
  const out: string[] = [];
  for (const t of texts.map((x) => x.trim())) {
    if (out[out.length - 1] !== t) out.push(t);
  }
  return out.join(" ");
}

export async function fetchAyah(
  ref: string,
  opts: { reciter: Reciter; cacheDir?: string },
): Promise<FetchedPassage> {
  const cacheDir = opts.cacheDir ?? CACHE_DIR;
  const range = parseRef(ref);

  const ayat: FetchedAyah[] = [];
  // Sequential on purpose: small volume, and gentle on the free APIs.
  for (const n of rangeAyat(range)) {
    const raw = await getRawAyah(range.surah, n, cacheDir);
    const audio = await getAudio(range.surah, n, opts.reciter, cacheDir);
    ayat.push({ ...raw, audioPath: audio.audioPath, audioUrl: audio.url, audioDurationSec: audio.durationSec });
  }

  const first = ayat[0];
  if (!first) throw new Error(`No ayat for ${ref}`);
  return {
    ref,
    surahNumber: first.surahNumber,
    surahName: first.surahName,
    reciterName: opts.reciter.name,
    ayat,
    tafsir: dedupeTafsir(ayat.map((a) => a.tafsir)),
  };
}
