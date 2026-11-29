import { z } from "zod";

// Ayah text: Quran.com API, KFGQPC (QPC Hafs) encoding — matches the KFGQPC Uthmanic Hafs font.
export const QURANCOM_BASE = "https://api.quran.com/api/v4";
// Tafsir and surah metadata: alquran.cloud.
export const ALQURAN_BASE = "https://api.alquran.cloud/v1";
// Recitation (verse-by-verse mp3): everyayah.com — the only source found with Saad Al-Ghamdi.
export const EVERYAYAH_BASE = "https://everyayah.com/data";

export const EDITIONS = {
  // Only used to cross-check surah/ayah numbering; the displayed text comes from Quran.com.
  text: "quran-uthmani",
  tafsir: "ar.muyassar",
} as const;

export type Reciter = {
  /** Display name, from data/config.json. */
  name: string;
  /** everyayah.com folder, e.g. "Ghamadi_40kbps". */
  everyayahFolder: string;
};

const pad3 = (n: number) => String(n).padStart(3, "0");
export const everyayahUrl = (folder: string, surah: number, ayah: number) =>
  `${EVERYAYAH_BASE}/${folder}/${pad3(surah)}${pad3(ayah)}.mp3`;

const editionInfoSchema = z.object({
  identifier: z.string(),
  language: z.string(),
  name: z.string(),
  englishName: z.string(),
  format: z.string(),
  type: z.string(),
});

const ayahEditionSchema = z.object({
  number: z.number(),
  numberInSurah: z.number(),
  text: z.string(),
  audio: z.string().optional(),
  audioSecondary: z.array(z.string()).optional(),
  edition: editionInfoSchema,
  surah: z.object({
    number: z.number(),
    name: z.string(),
    englishName: z.string(),
    numberOfAyahs: z.number(),
  }),
});

const envelope = <T extends z.ZodType>(data: T) =>
  z.object({ code: z.number(), status: z.string(), data });

const qurancomVerseSchema = z.object({
  verse: z.object({
    id: z.number(),
    verse_key: z.string(),
    text_qpc_hafs: z.string(),
  }),
});

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
  return res.json();
}

/** Confirms every alquran.cloud edition identifier we depend on exists. */
export async function verifyEditions(): Promise<z.infer<typeof editionInfoSchema>[]> {
  const body = envelope(z.array(editionInfoSchema)).parse(await getJson(`${ALQURAN_BASE}/edition`));
  const wanted = Object.values(EDITIONS);
  const found = body.data.filter((e) => (wanted as readonly string[]).includes(e.identifier));
  const missing = wanted.filter((id) => !found.some((e) => e.identifier === id));
  if (missing.length > 0) throw new Error(`Missing editions on API: ${missing.join(", ")}`);
  return found;
}

export type RawAyah = {
  ref: string;
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  globalNumber: number;
  /** QPC Hafs text from Quran.com, unmodified (ends with the ayah number). */
  text: string;
  tafsir: string;
  sources: { text: string; tafsir: string };
  fetchedAt: string;
};

/** Single ayah, reciter-independent: text from Quran.com, tafsir from alquran.cloud. No post-processing. */
export async function fetchRawAyah(surah: number, ayah: number): Promise<RawAyah> {
  const key = `${surah}:${ayah}`;

  const editions = [EDITIONS.text, EDITIONS.tafsir].join(",");
  const alquranUrl = `${ALQURAN_BASE}/ayah/${key}/editions/${editions}`;
  const textUrl = `${QURANCOM_BASE}/verses/by_key/${key}?fields=text_qpc_hafs`;

  const [alquranBody, qurancomBody] = await Promise.all([getJson(alquranUrl), getJson(textUrl)]);
  const alquran = envelope(z.array(ayahEditionSchema)).parse(alquranBody);
  const qurancom = qurancomVerseSchema.parse(qurancomBody);

  const byId = (id: string) => {
    const e = alquran.data.find((d) => d.edition.identifier === id);
    if (!e) throw new Error(`Edition ${id} missing in response for ${key}`);
    return e;
  };
  const ref = byId(EDITIONS.text);
  const tafsir = byId(EDITIONS.tafsir);

  // Both APIs must agree on which ayah this is before we combine them.
  const alquranKey = `${ref.surah.number}:${ref.numberInSurah}`;
  if (qurancom.verse.verse_key !== key || alquranKey !== key || qurancom.verse.id !== ref.number) {
    throw new Error(
      `Ayah mismatch for ${key}: quran.com=${qurancom.verse.verse_key}#${qurancom.verse.id}, alquran.cloud=${alquranKey}#${ref.number}`,
    );
  }

  return {
    ref: key,
    surahNumber: ref.surah.number,
    surahName: ref.surah.name,
    numberInSurah: ref.numberInSurah,
    globalNumber: ref.number,
    text: qurancom.verse.text_qpc_hafs,
    tafsir: tafsir.text,
    sources: { text: textUrl, tafsir: alquranUrl },
    fetchedAt: new Date().toISOString(),
  };
}
