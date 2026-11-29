// Assembles EpisodeProps for the offline fixture episode ("الخبر العاجل", 49:6).
import characters from "../../data/characters.json";
import config from "../../data/config.json";
import ayah from "../../fixtures/ayah-49-6.json";
import episode from "../../fixtures/episode-verify-news.json";
import episodeV2 from "../../fixtures/episode-verify-news-v2.json";
import { episodePropsSchema, type EpisodeProps, type Theme } from "./types";

export const themes: Theme[] = config.themes;

export function getTheme(id: string): Theme {
  const t = themes.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown theme: ${id}`);
  return t;
}

const group = config.groups.find((g) => g.id === config.activeGroupId);
if (!group) throw new Error(`Active group ${config.activeGroupId} not found in config`);

const buildProps = (script: unknown): EpisodeProps =>
  episodePropsSchema.parse({
    channelName: config.channelName,
    group,
    characters,
    theme: themes[0],
    script,
    ayat: [
      {
        ref: ayah.ref,
        surahName: ayah.surahName,
        numberInSurah: ayah.numberInSurah,
        text: ayah.text,
        reciterName: ayah.reciterName,
        audioFile: ayah.audioFile,
        audioDurationSec: ayah.audioDurationSec,
      },
    ],
    tafsir: ayah.tafsir,
  });

export const fixtureProps = buildProps(episode.script);
/** Rewritten, more engaging draft of the same episode (for comparison). */
export const fixturePropsV2 = buildProps(episodeV2.script);
