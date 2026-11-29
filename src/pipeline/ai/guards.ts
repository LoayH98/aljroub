// Post-generation guards. Any issue means the script is rejected and regenerated.
import { buildTimeline, MAX_DURATION_SEC } from "../../remotion/timeline.js";
import type { ChatEvent } from "../../remotion/types.js";
import { AFTER_RANGE, BEFORE_RANGE } from "./budget.js";
import type { EpisodeScript } from "./schema.js";

/** Religious-text markers the dialogue must never contain (CLAUDE.md §7). */
export const BANNED_PATTERNS = [
  "﴿",
  "﴾",
  "قال الله",
  "قال تعالى",
  "قال رسول",
  "ﷺ",
  "صلى الله عليه",
  "حديث",
  "فتوى",
  "حرام",
  "حلال",
] as const;

export const MAX_MESSAGE_CHARS = 90;

export type GuardContext = {
  characterIds: string[];
  ayahDurationsSec: number[];
  tafsir: string;
  blocklist: string[];
  viewerComment?: { name: string; text: string } | null;
};

const len = (s: string) => [...s].length;

/** Strips harakat/tatweel so "حَرام" can't slip past "حرام". */
export function normalizeArabic(s: string): string {
  return s.replace(/[ً-ٰٟۖ-ۭـ]/g, "");
}

function eventStrings(e: ChatEvent): string[] {
  switch (e.type) {
    case "text":
    case "forwarded":
    case "system":
      return [e.text];
    case "voice":
      return [e.caption];
    case "image":
      return [e.description];
    case "poll":
      return [e.question, ...e.options];
    case "sticker":
    case "reaction":
      return [e.emoji];
    case "deleted":
      return [];
  }
}

export function allStrings(s: EpisodeScript): string[] {
  return [
    s.title,
    s.hook,
    ...[...s.before, ...s.after].flatMap(eventStrings),
    s.pause.question,
    s.pause.optionA,
    s.pause.optionB,
    s.cta,
    s.summary,
    s.social.description,
    ...s.social.hashtags,
  ];
}

export function checkScript(s: EpisodeScript, ctx: GuardContext): string[] {
  const issues: string[] = [];
  const events = [...s.before, ...s.after];
  const ids = new Set(ctx.characterIds);

  if (s.before.length < BEFORE_RANGE.min || s.before.length > BEFORE_RANGE.max) {
    issues.push(`"before" has ${s.before.length} messages; allowed ${BEFORE_RANGE.min}-${BEFORE_RANGE.max}`);
  }
  if (s.after.length < AFTER_RANGE.min || s.after.length > AFTER_RANGE.max) {
    issues.push(`"after" has ${s.after.length} messages; allowed ${AFTER_RANGE.min}-${AFTER_RANGE.max}`);
  }

  const first = s.before[0];
  if (!first || (first.type !== "text" && first.type !== "forwarded")) {
    issues.push(`the first message must be a text or forwarded message (the hook)`);
  } else if (first.text !== s.hook) {
    issues.push(`"hook" must be exactly the text of the first message`);
  }

  let viewerMessages = 0;
  events.forEach((e, i) => {
    if (e.type !== "system") {
      if (e.from === "viewer") {
        viewerMessages++;
        if (e.type !== "text") issues.push(`message #${i}: viewer comments must be plain text`);
        else if (ctx.viewerComment && e.text !== ctx.viewerComment.text) {
          issues.push(`message #${i}: the viewer comment must be used exactly as given`);
        }
      } else if (!ids.has(e.from)) {
        issues.push(`message #${i}: unknown character "${e.from}"`);
      }
    }
    if ((e.type === "text" || e.type === "forwarded") && len(e.text) > MAX_MESSAGE_CHARS) {
      issues.push(`message #${i}: ${len(e.text)} characters (max ${MAX_MESSAGE_CHARS})`);
    }
    if (e.type === "voice") {
      if (len(e.caption) > MAX_MESSAGE_CHARS) issues.push(`message #${i}: voice caption over ${MAX_MESSAGE_CHARS} characters`);
      if (e.seconds < 1 || e.seconds > 60) issues.push(`message #${i}: voice length ${e.seconds}s out of range`);
    }
    if (e.type === "poll" && (e.options.length < 2 || e.options.length > 4)) {
      issues.push(`message #${i}: poll needs 2-4 options`);
    }
    if (e.type === "text" && e.replyTo !== undefined && !(e.replyTo >= 0 && e.replyTo < i)) {
      issues.push(`message #${i}: replyTo must point to an earlier message`);
    }
    if (e.type === "reaction") {
      const target = events[e.target];
      if (!(e.target >= 0 && e.target < i) || !target || target.type === "reaction") {
        issues.push(`message #${i}: reaction target must be an earlier non-reaction message`);
      }
    }
  });

  if (ctx.viewerComment && viewerMessages === 0) issues.push(`the viewer comment is missing`);
  if (!ctx.viewerComment && viewerMessages > 0) issues.push(`no viewer comment was given, so there must be no "viewer" messages`);

  const banned = [...BANNED_PATTERNS, ...ctx.blocklist].filter(Boolean);
  for (const text of allStrings(s)) {
    const norm = normalizeArabic(text);
    for (const b of banned) {
      if (norm.includes(normalizeArabic(b))) issues.push(`forbidden expression "${b}" in: ${text}`);
    }
  }

  const tl = buildTimeline(s, ctx.ayahDurationsSec, ctx.tafsir);
  if (tl.durationSec > MAX_DURATION_SEC) {
    issues.push(
      `episode would be ${tl.durationSec.toFixed(1)}s, over the ${MAX_DURATION_SEC}s limit — cut about ${Math.ceil(tl.durationSec - MAX_DURATION_SEC + 2)}s of dialogue`,
    );
  }

  return issues;
}
