// Phase 3 check: generate sample episode scripts (text only) for the given topic ids.
// Usage: npm run gen-samples -- verify-news parents suspicion
// This is a test run, so topics do not need approved=true here; the daily pipeline enforces approval.
import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import characters from "../../data/characters.json";
import config from "../../data/config.json";
import { scriptToText } from "../pipeline/ai/format.js";
import { generateEpisodeScript, SUGGESTED_EVENTS } from "../pipeline/ai/index.js";
import { getProvider } from "../pipeline/ai/providers.js";
import { fetchAyah } from "../pipeline/fetchAyah.js";
import { loadTopics } from "../pipeline/topics.js";
import { buildTimeline } from "../remotion/timeline.js";

const OUT_DIR = path.resolve("out/samples");

async function main() {
  const ids = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (ids.length === 0) throw new Error("Pass topic ids, e.g.: npm run gen-samples -- verify-news parents suspicion");

  const topics = await loadTopics();
  const blocklist = (JSON.parse(await readFile("data/blocklist.json", "utf8")) as { words: string[] }).words;
  const provider = getProvider();
  console.log(`Provider: ${provider.name} (${provider.model})\n`);
  await mkdir(OUT_DIR, { recursive: true });

  for (const [i, id] of ids.entries()) {
    const topic = topics.find((t) => t.id === id);
    if (!topic) throw new Error(`Unknown topic id: ${id}`);
    const passage = await fetchAyah(topic.ref, { reciter: config.reciter });
    const ayahDurationsSec = passage.ayat.map((a) => a.audioDurationSec);

    // Rotate who errs and the suggested event across samples.
    const mistakeCharacter = characters[i % characters.length]!.id;
    const suggestedEvent = SUGGESTED_EVENTS[i % SUGGESTED_EVENTS.length]!;

    console.log(`=== ${topic.id} (${topic.ref}) — ${topic.topic} | mistake: ${mistakeCharacter}`);
    const started = Date.now();
    const result = await generateEpisodeScript(
      {
        topic: topic.topic,
        situations: topic.situations,
        tafsir: passage.tafsir,
        ayahDurationsSec,
        characters,
        mistakeCharacter,
        suggestedEvent,
        recentSummaries: [],
        viewerComment: null,
        blocklist,
      },
      provider,
      (m) => console.log(`  ${m}`),
    );
    const tl = buildTimeline(result.script, ayahDurationsSec, passage.tafsir);
    const text = [
      scriptToText(result.script, characters),
      ``,
      `المدة: ${tl.durationSec.toFixed(1)}ث | التقييم: ${result.critique.overall}/10 ${result.passed ? "✓" : "(أقل من 8)"} | المحاولات: ${result.attempts.length}`,
      `أقوى لحظة (حسب الناقد): ${result.critique.strongest}`,
    ].join("\n");

    await writeFile(path.join(OUT_DIR, `${topic.id}.json`), JSON.stringify({ topic: topic.id, ref: topic.ref, durationSec: tl.durationSec, ...result }, null, 2) + "\n", "utf8");
    await writeFile(path.join(OUT_DIR, `${topic.id}.txt`), text + "\n", "utf8");
    console.log(`\n${text}\n  (${((Date.now() - started) / 1000).toFixed(0)}s)\n`);
  }
  console.log(`Saved to ${path.relative(process.cwd(), OUT_DIR)}/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
