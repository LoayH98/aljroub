// Merges topic, ayah data and the generated script into episode.json, and derives render props from it.
import type { Character, EpisodeProps, Group, Theme } from "../remotion/types.js";
import { episodePropsSchema } from "../remotion/types.js";
import type { GenerateResult } from "./ai/index.js";
import type { EpisodeScript } from "./ai/schema.js";
import type { FetchedPassage } from "./fetchAyah.js";
import type { EpisodeStatus } from "./state.js";
import type { Topic } from "./topics.js";

export type EpisodeAyah = {
  ref: string;
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  text: string;
  audioUrl: string;
  /** Absolute path of the cached mp3 at build time (not portable; re-fetched via the cache when needed). */
  audioCachePath: string;
  audioDurationSec: number;
  sources: { text: string; tafsir: string; audio: string };
};

export type Episode = {
  id: string;
  number: number;
  status: EpisodeStatus;
  createdAt: string;
  topicId: string;
  topic: string;
  ref: string;
  themeId: string;
  mistakeCharacter: string;
  suggestedEvent: string;
  viewerComment: { name: string; text: string } | null;
  reciterName: string;
  ayat: EpisodeAyah[];
  tafsir: string;
  script: EpisodeScript;
  durationSec: number;
  ai: Pick<GenerateResult, "provider" | "model" | "premise" | "critique" | "passed" | "attempts" | "budget">;
};

export const episodeId = (number: number, topicId: string) => `ep-${String(number).padStart(3, "0")}-${topicId}`;

/** "#بر الوالدين" / "بر_الوالدين" -> "#بر_الوالدين" */
export function normalizeHashtag(tag: string): string {
  const body = tag.trim().replace(/^#+/, "").trim().replace(/\s+/g, "_");
  return body ? `#${body}` : "";
}

export function buildEpisode(args: {
  number: number;
  topic: Topic;
  passage: FetchedPassage;
  result: GenerateResult;
  theme: Theme;
  mistakeCharacter: string;
  suggestedEvent: string;
  viewerComment: { name: string; text: string } | null;
  durationSec: number;
  now?: Date;
}): Episode {
  const { topic, passage, result } = args;
  const script: EpisodeScript = {
    ...result.script,
    social: {
      ...result.script.social,
      hashtags: result.script.social.hashtags.map(normalizeHashtag).filter(Boolean),
    },
  };
  return {
    id: episodeId(args.number, topic.id),
    number: args.number,
    status: "pending_review",
    createdAt: (args.now ?? new Date()).toISOString(),
    topicId: topic.id,
    topic: topic.topic,
    ref: topic.ref,
    themeId: args.theme.id,
    mistakeCharacter: args.mistakeCharacter,
    suggestedEvent: args.suggestedEvent,
    viewerComment: args.viewerComment,
    reciterName: passage.reciterName,
    ayat: passage.ayat.map((a) => ({
      ref: a.ref,
      surahNumber: a.surahNumber,
      surahName: a.surahName,
      numberInSurah: a.numberInSurah,
      text: a.text,
      audioUrl: a.audioUrl,
      audioCachePath: a.audioPath,
      audioDurationSec: a.audioDurationSec,
      sources: { ...a.sources, audio: a.audioUrl },
    })),
    tafsir: passage.tafsir,
    script,
    durationSec: args.durationSec,
    ai: {
      provider: result.provider,
      model: result.model,
      premise: result.premise,
      critique: result.critique,
      passed: result.passed,
      attempts: result.attempts,
      budget: result.budget,
    },
  };
}

/** Where an ayah's audio sits inside the render's public dir. */
export const renderAudioFile = (a: Pick<EpisodeAyah, "surahNumber" | "numberInSurah">) =>
  `audio/${a.surahNumber}-${a.numberInSurah}.mp3`;

export function toEpisodeProps(
  ep: Episode,
  ctx: { channelName: string; group: Group; characters: Character[]; theme: Theme },
): EpisodeProps {
  return episodePropsSchema.parse({
    channelName: ctx.channelName,
    group: ctx.group,
    characters: ctx.characters,
    theme: ctx.theme,
    script: {
      title: ep.script.title,
      hook: ep.script.hook,
      before: ep.script.before,
      pause: ep.script.pause,
      after: ep.script.after,
      cta: ep.script.cta,
    },
    ayat: ep.ayat.map((a) => ({
      ref: a.ref,
      surahName: a.surahName,
      numberInSurah: a.numberInSurah,
      text: a.text,
      reciterName: ep.reciterName,
      audioFile: renderAudioFile(a),
      audioDurationSec: a.audioDurationSec,
    })),
    tafsir: ep.tafsir,
  });
}
