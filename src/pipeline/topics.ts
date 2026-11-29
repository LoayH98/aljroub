import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { parseRef } from "./ref.js";

export const TOPICS_PATH = path.resolve("data/topics.json");

export const topicSchema = z.object({
  id: z.string(),
  topic: z.string(),
  ref: z.string().refine((r) => {
    try {
      parseRef(r);
      return true;
    } catch {
      return false;
    }
  }, "invalid ayah ref"),
  situations: z.array(z.string()),
  approved: z.boolean(),
  lastUsedEpisode: z.number().int().nullable(),
});
export type Topic = z.infer<typeof topicSchema>;

export async function loadTopics(file = TOPICS_PATH): Promise<Topic[]> {
  const topics = z.array(topicSchema).parse(JSON.parse(await readFile(file, "utf8")));
  const ids = new Set<string>();
  for (const t of topics) {
    if (ids.has(t.id)) throw new Error(`Duplicate topic id: ${t.id}`);
    ids.add(t.id);
  }
  return topics;
}

export async function saveTopics(topics: Topic[], file = TOPICS_PATH): Promise<void> {
  await writeFile(file, JSON.stringify(topics, null, 2) + "\n", "utf8");
}
