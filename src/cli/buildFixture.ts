// Builds the offline fixture for 49:6 from the APIs: text, tafsir, recitation mp3 + its duration.
// Nothing Quranic is typed by hand; everything is fetched and saved as-is.
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import config from "../../data/config.json";
import { fetchAyah } from "../pipeline/fetchAyah.js";

const REF = "49:6";

async function main() {
  const passage = await fetchAyah(REF, { reciter: config.reciter });
  const ayah = passage.ayat[0]!;

  // Served by Remotion from public/ via staticFile().
  const audioFile = `fixtures/audio/${ayah.surahNumber}-${ayah.numberInSurah}.mp3`;
  const audioAbs = path.resolve("public", audioFile);
  await mkdir(path.dirname(audioAbs), { recursive: true });
  await copyFile(ayah.audioPath, audioAbs);

  const fixture = {
    ref: ayah.ref,
    surahNumber: ayah.surahNumber,
    surahName: ayah.surahName,
    numberInSurah: ayah.numberInSurah,
    globalNumber: ayah.globalNumber,
    text: ayah.text,
    tafsir: passage.tafsir,
    reciterName: passage.reciterName,
    audioFile,
    audioDurationSec: ayah.audioDurationSec,
    sources: { ...ayah.sources, audio: ayah.audioUrl },
    fetchedAt: ayah.fetchedAt,
  };
  const out = path.resolve(`fixtures/ayah-${ayah.surahNumber}-${ayah.numberInSurah}.json`);
  await writeFile(out, JSON.stringify(fixture, null, 2) + "\n", "utf8");

  console.log(`Saved ${path.relative(process.cwd(), out)}`);
  console.log(`Audio ${audioFile} — ${ayah.audioDurationSec.toFixed(3)}s (${passage.reciterName})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
