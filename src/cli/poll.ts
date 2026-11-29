// Reads new Telegram updates once (run every 15 minutes by poll.yml), handles them, saves state.
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Episode } from "../pipeline/buildEpisode.js";
import { loadState, saveState } from "../pipeline/state.js";
import { loadTopics, saveTopics } from "../pipeline/topics.js";
import { answerCallbackQuery, chatId, editCaption, getUpdates, sendMessage, sendVideoById } from "../telegram/api.js";
import { processUpdates } from "../telegram/poll.js";
import { requestRegen } from "../telegram/regen.js";

export const EPISODES_DIR = path.resolve("episodes");

async function loadEpisode(id: string): Promise<Episode | null> {
  try {
    return JSON.parse(await readFile(path.join(EPISODES_DIR, id, "episode.json"), "utf8")) as Episode;
  } catch {
    return null;
  }
}

async function main() {
  const state = await loadState();
  const topics = await loadTopics();
  const updates = await getUpdates(state.telegramOffset);
  if (updates.length === 0) {
    console.log("no new updates");
    return;
  }

  const result = await processUpdates(updates, state, topics, {
    allowedChatId: chatId(),
    sendMessage: (t) => sendMessage(t),
    sendVideoById: (f) => sendVideoById(f),
    answerCallbackQuery,
    editCaption: (c, m, cap) => editCaption(c, m, cap),
    loadEpisode,
    requestRegen,
    log: (m) => console.log(m),
  });

  await saveState(result.state);
  if (JSON.stringify(result.topics) !== JSON.stringify(topics)) await saveTopics(result.topics);
  console.log(`processed ${result.processed}, ignored ${result.ignored}, next offset ${result.state.telegramOffset}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
