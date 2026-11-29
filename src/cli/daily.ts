// Daily pipeline: pick topic -> fetch ayah -> generate script -> render -> send for review on Telegram.
//   npm run daily                               real run: sends to Telegram, then updates state + topics
//   npm run daily -- --topic parents            force a topic (used by "regenerate")
//   npm run daily -- --dry-run                  full local run, no Telegram, state untouched
//   --allow-unapproved                          (dry runs only) allow topics not yet approved
import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import characters from "../../data/characters.json";
import config from "../../data/config.json";
import { scriptToText } from "../pipeline/ai/format.js";
import { generateEpisodeScript, SUGGESTED_EVENTS } from "../pipeline/ai/index.js";
import { getProvider } from "../pipeline/ai/providers.js";
import { buildEpisode, toEpisodeProps } from "../pipeline/buildEpisode.js";
import { fetchAyah } from "../pipeline/fetchAyah.js";
import { pickMistakeCharacter, pickTheme, pickTopic, rotate } from "../pipeline/pickTopic.js";
import { renderEpisode } from "../pipeline/render.js";
import { loadState, saveState } from "../pipeline/state.js";
import { loadTopics, saveTopics } from "../pipeline/topics.js";
import { sendForReview } from "../telegram/sendForReview.js";
import { assertTimelineValid, buildTimeline } from "../remotion/timeline.js";

const RECENT_SUMMARIES = 3;

function parseArgs(argv: string[]) {
  const args = { dryRun: false, topic: null as string | null, allowUnapproved: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--allow-unapproved") args.allowUnapproved = true;
    else if (a === "--topic") args.topic = argv[++i] ?? null;
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (args.allowUnapproved && !args.dryRun) throw new Error("--allow-unapproved is only allowed with --dry-run");
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const log = (m: string) => console.log(m);

  const state = await loadState();
  if (state.paused) {
    if (!args.dryRun) {
      log("generation is paused (/pause) — nothing to do");
      return;
    }
    log("note: generation is paused (/pause); a dry run continues anyway");
  }

  const topics = await loadTopics();
  const topic = pickTopic(topics, { forcedId: args.topic ?? state.nextTopicId, allowUnapproved: args.allowUnapproved });
  const number = state.episodeCounter + 1;
  const group = config.groups.find((g) => g.id === config.activeGroupId);
  if (!group) throw new Error(`Active group ${config.activeGroupId} not found in config`);
  const theme = pickTheme(config.themes, number);
  const mistakeCharacter = pickMistakeCharacter(characters, state.history);
  const suggestedEvent = rotate(SUGGESTED_EVENTS, number);
  const viewerComment = state.pendingComment;
  log(`episode #${number}: ${topic.id} (${topic.ref})${topic.approved ? "" : " [NOT APPROVED — dry run]"} | theme ${theme.id} | mistake ${mistakeCharacter}`);

  const passage = await fetchAyah(topic.ref, { reciter: config.reciter });
  const ayahDurationsSec = passage.ayat.map((a) => a.audioDurationSec);
  const blocklist = (JSON.parse(await readFile("data/blocklist.json", "utf8")) as { words: string[] }).words;

  const provider = getProvider();
  log(`AI: ${provider.name} (${provider.model})`);
  const result = await generateEpisodeScript(
    {
      topic: topic.topic,
      situations: topic.situations,
      tafsir: passage.tafsir,
      ayahDurationsSec,
      characters,
      mistakeCharacter,
      suggestedEvent,
      recentSummaries: state.history.slice(-RECENT_SUMMARIES).map((h) => h.summary),
      viewerComment,
      blocklist,
    },
    provider,
    (m) => log(`  ${m}`),
  );

  const tl = buildTimeline(result.script, ayahDurationsSec, passage.tafsir);
  assertTimelineValid(tl);
  const episode = buildEpisode({
    number,
    topic,
    passage,
    result,
    theme,
    mistakeCharacter,
    suggestedEvent,
    viewerComment,
    durationSec: tl.durationSec,
  });
  const props = toEpisodeProps(episode, { channelName: config.channelName, group, characters, theme });

  // JSON is kept in the repo (episodes/); the mp4 is not.
  const jsonDir = args.dryRun ? path.resolve("out/dry-run", episode.id) : path.resolve("episodes", episode.id);
  const videoFile = args.dryRun ? path.join(jsonDir, "video.mp4") : path.resolve("out/episodes", `${episode.id}.mp4`);
  await mkdir(jsonDir, { recursive: true });
  await writeFile(path.join(jsonDir, "episode.json"), JSON.stringify(episode, null, 2) + "\n", "utf8");
  const { outFile, bytes } = await renderEpisode(episode, props, videoFile, (m) => log(`  ${m}`));

  log(`\n${scriptToText(episode.script, characters)}`);
  log(`\nduration ${tl.durationSec.toFixed(1)}s | critic ${episode.ai.critique.overall}/10${episode.ai.passed ? "" : " (below bar)"} | ${(bytes / 1048576).toFixed(1)}MB`);
  log(`video: ${path.relative(process.cwd(), outFile)}`);

  if (args.dryRun) {
    log(`dry run: state/state.json and data/topics.json were not changed`);
    return;
  }

  // Send first; only a delivered episode updates state, so a failed send loses nothing.
  const fileId = await sendForReview(episode, outFile, characters);
  log("sent to Telegram for review");

  const prevLastUsed = topic.lastUsedEpisode;
  state.episodeCounter = number;
  state.history.push({
    id: episode.id,
    number,
    topicId: topic.id,
    ref: topic.ref,
    title: episode.script.title,
    summary: episode.script.summary,
    mistakeCharacter,
    themeId: theme.id,
    status: "pending_review",
    createdAt: episode.createdAt,
    telegramFileId: fileId,
    topicPrevLastUsed: prevLastUsed,
  });
  state.queue.push(episode.id);
  if (state.nextTopicId === topic.id) state.nextTopicId = null;
  if (viewerComment) state.pendingComment = null;
  await saveState(state);
  await saveTopics(topics.map((t) => (t.id === topic.id ? { ...t, lastUsedEpisode: number } : t)));
  log(`state updated: episode #${number}, topic ${topic.id} marked used`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
