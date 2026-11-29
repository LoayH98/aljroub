// Quick API check: verify edition IDs, fetch 49:6 from all sources and print it (bypasses the cache).
import config from "../../data/config.json";
import { everyayahUrl, fetchRawAyah, verifyEditions } from "../pipeline/alquran.js";

async function main() {
  const editions = await verifyEditions();
  console.log("alquran.cloud editions verified:");
  for (const e of editions) console.log(`  ${e.identifier}  (${e.type}/${e.format})  ${e.name}`);

  const ayah = await fetchRawAyah(49, 6);
  console.log(`\nSurah: ${ayah.surahName} (${ayah.surahNumber}) — ayah ${ayah.numberInSurah}`);
  console.log(`\nText (QPC Hafs, quran.com):\n${ayah.text}`);
  console.log(`\nTafsir (muyassar):\n${ayah.tafsir}`);
  console.log(`\nRecitation (${config.reciter.name}): ${everyayahUrl(config.reciter.everyayahFolder, 49, 6)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
