import { z } from "zod";

export const characterSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  personality: z.string(),
  speechStyle: z.string(),
  color: z.string(),
});
export type Character = z.infer<typeof characterSchema>;

export const themeSchema = z.object({
  id: z.string(),
  label: z.string(),
  dark: z.boolean(),
  background: z.string(),
  pattern: z.string(),
  header: z.string(),
  headerText: z.string(),
  bubble: z.string(),
  bubbleText: z.string(),
  muted: z.string(),
  accent: z.string(),
  systemPill: z.string(),
});
export type Theme = z.infer<typeof themeSchema>;

export const groupSchema = z.object({
  id: z.string(),
  name: z.string(),
  avatarEmoji: z.string(),
  members: z.array(z.string()),
});
export type Group = z.infer<typeof groupSchema>;

/**
 * `replyTo` and reaction `target` are 0-based indices into the combined
 * event list `[...before, ...after]` of the same episode.
 */
export const chatEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), from: z.string(), text: z.string(), replyTo: z.number().int().optional() }),
  z.object({ type: z.literal("forwarded"), from: z.string(), text: z.string() }),
  z.object({ type: z.literal("voice"), from: z.string(), seconds: z.number(), caption: z.string() }),
  z.object({ type: z.literal("sticker"), from: z.string(), emoji: z.string() }),
  z.object({ type: z.literal("image"), from: z.string(), description: z.string() }),
  z.object({ type: z.literal("poll"), from: z.string(), question: z.string(), options: z.array(z.string()) }),
  z.object({ type: z.literal("deleted"), from: z.string() }),
  z.object({ type: z.literal("reaction"), from: z.string(), target: z.number().int(), emoji: z.string() }),
  z.object({ type: z.literal("system"), text: z.string() }),
]);
export type ChatEvent = z.infer<typeof chatEventSchema>;

/** The parts of an episode script the video needs. */
export const renderScriptSchema = z.object({
  title: z.string(),
  hook: z.string(),
  before: z.array(chatEventSchema),
  pause: z.object({ question: z.string(), optionA: z.string(), optionB: z.string() }),
  after: z.array(chatEventSchema),
  cta: z.string(),
});
export type RenderScript = z.infer<typeof renderScriptSchema>;

export const renderAyahSchema = z.object({
  ref: z.string(),
  surahName: z.string(),
  numberInSurah: z.number(),
  /** QPC Hafs text from the API, unmodified. */
  text: z.string(),
  reciterName: z.string(),
  /** Path relative to public/, served via staticFile(). */
  audioFile: z.string(),
  audioDurationSec: z.number().positive(),
});
export type RenderAyah = z.infer<typeof renderAyahSchema>;

export const episodePropsSchema = z.object({
  channelName: z.string(),
  group: groupSchema,
  characters: z.array(characterSchema),
  theme: themeSchema,
  script: renderScriptSchema,
  ayat: z.array(renderAyahSchema).min(1),
  /** Tafsir text for the whole range, already de-duplicated. */
  tafsir: z.string(),
});
export type EpisodeProps = z.infer<typeof episodePropsSchema>;
