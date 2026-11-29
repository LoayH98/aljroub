// Persistent pipeline state (committed to the repo by the Actions workflows).
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const STATE_PATH = path.resolve("state/state.json");

export const episodeStatusSchema = z.enum(["pending_review", "approved", "skipped", "regenerating", "failed"]);
export type EpisodeStatus = z.infer<typeof episodeStatusSchema>;

export const historyEntrySchema = z.object({
  id: z.string(),
  number: z.number().int(),
  topicId: z.string(),
  ref: z.string(),
  title: z.string(),
  summary: z.string(),
  mistakeCharacter: z.string(),
  themeId: z.string(),
  status: episodeStatusSchema,
  createdAt: z.string(),
  /** Telegram file_id of the sent video, so it can be re-sent without re-uploading. */
  telegramFileId: z.string().nullable(),
  /** The topic's lastUsedEpisode before this episode, restored on skip so the topic returns to the rotation. */
  topicPrevLastUsed: z.number().int().nullable(),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export const stateSchema = z.object({
  telegramOffset: z.number().int(),
  episodeCounter: z.number().int(),
  paused: z.boolean(),
  /** Forced topic for the next episode (/next <id>). */
  nextTopicId: z.string().nullable(),
  /** Viewer comment to weave into the next episode (/comment). */
  pendingComment: z.object({ name: z.string(), text: z.string() }).nullable(),
  /** Episode ids waiting for review on Telegram. */
  queue: z.array(z.string()),
  history: z.array(historyEntrySchema),
});
export type State = z.infer<typeof stateSchema>;

export const initialState = (): State => ({
  telegramOffset: 0,
  episodeCounter: 0,
  paused: false,
  nextTopicId: null,
  pendingComment: null,
  queue: [],
  history: [],
});

export async function loadState(file = STATE_PATH): Promise<State> {
  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return initialState();
    throw err;
  }
  return stateSchema.parse(JSON.parse(raw));
}

export async function saveState(state: State, file = STATE_PATH): Promise<void> {
  await writeFile(file, JSON.stringify(stateSchema.parse(state), null, 2) + "\n", "utf8");
}
