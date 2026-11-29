// Topic choice and per-episode rotations (who errs, theme, suggested event). Pure functions.
import type { Character, Theme } from "../remotion/types.js";
import type { HistoryEntry } from "./state.js";
import type { Topic } from "./topics.js";

/**
 * Forced topic wins (/next or --topic). Otherwise: the approved topic used longest ago
 * (never-used first, then oldest lastUsedEpisode; ties keep file order).
 * Unapproved topics are never picked unless `allowUnapproved` (dry runs only).
 */
export function pickTopic(topics: Topic[], opts: { forcedId?: string | null; allowUnapproved?: boolean } = {}): Topic {
  if (opts.forcedId) {
    const t = topics.find((x) => x.id === opts.forcedId);
    if (!t) throw new Error(`Unknown topic id: ${opts.forcedId}`);
    if (!t.approved && !opts.allowUnapproved) throw new Error(`Topic "${t.id}" is not approved yet (npm run review-topics)`);
    return t;
  }
  const pool = topics.filter((t) => t.approved || opts.allowUnapproved);
  if (pool.length === 0) throw new Error("No approved topics. Approve some with: npm run review-topics");
  return pool
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      const ua = a.t.lastUsedEpisode ?? -1;
      const ub = b.t.lastUsedEpisode ?? -1;
      return ua - ub || a.i - b.i;
    })[0]!.t;
}

/** The character who hasn't been the one making the mistake for the longest time. */
export function pickMistakeCharacter(characters: Character[], history: HistoryEntry[]): string {
  const lastIndex = (id: string) => {
    for (let i = history.length - 1; i >= 0; i--) if (history[i]!.mistakeCharacter === id) return i;
    return -1;
  };
  return characters
    .map((c, order) => ({ id: c.id, last: lastIndex(c.id), order }))
    .sort((a, b) => a.last - b.last || a.order - b.order)[0]!.id;
}

export const rotate = <T>(items: readonly T[], episodeNumber: number): T => {
  if (items.length === 0) throw new Error("Nothing to rotate");
  return items[(episodeNumber - 1) % items.length]!;
};

export const pickTheme = (themes: Theme[], episodeNumber: number): Theme => rotate(themes, episodeNumber);
