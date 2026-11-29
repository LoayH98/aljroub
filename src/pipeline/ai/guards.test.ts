import { describe, expect, it } from "vitest";
import v2 from "../../../fixtures/episode-verify-news-v2.json";
import type { ChatEvent } from "../../remotion/types";
import { buildTimeline, MAX_DURATION_SEC } from "../../remotion/timeline";
import { AFTER_RANGE, BEFORE_RANGE, chatBudget } from "./budget";
import { checkScript, normalizeArabic, type GuardContext } from "./guards";
import type { EpisodeScript } from "./schema";

const TAFSIR = Array.from({ length: 33 }, () => "كلمة").join(" ");
const ctx: GuardContext = {
  characterIds: ["abu_alabd", "um_sami", "karam", "sama", "ziad"],
  ayahDurationsSec: [23.2],
  tafsir: TAFSIR,
  blocklist: [],
  viewerComment: null,
};

const base = (): EpisodeScript =>
  structuredClone({ ...v2.script, summary: "ملخص", social: { description: "وصف", hashtags: ["#الجروب"] } }) as EpisodeScript;

const withEvent = (s: EpisodeScript, phase: "before" | "after", e: ChatEvent): EpisodeScript => {
  s[phase] = [...s[phase], e];
  return s;
};

describe("checkScript", () => {
  it("accepts the hand-written v2 episode", () => {
    expect(checkScript(base(), ctx)).toEqual([]);
  });

  it("catches banned religious expressions, even with harakat", () => {
    const s = withEvent(base(), "after", { type: "text", from: "karam", text: "هاد حَرام عليك" });
    expect(checkScript(s, ctx).some((i) => i.includes("حرام"))).toBe(true);
    const s2 = base();
    s2.cta = "قال تعالى شي";
    expect(checkScript(s2, ctx).some((i) => i.includes("قال تعالى"))).toBe(true);
  });

  it("applies the editable blocklist", () => {
    const s = withEvent(base(), "after", { type: "text", from: "karam", text: "كلمة ممنوعة هون" });
    expect(checkScript(s, { ...ctx, blocklist: ["ممنوعة"] }).some((i) => i.includes("ممنوعة"))).toBe(true);
  });

  it("rejects messages over 90 characters", () => {
    const s = withEvent(base(), "after", { type: "text", from: "sama", text: "ا".repeat(91) });
    expect(checkScript(s, ctx).some((i) => i.includes("91 characters"))).toBe(true);
  });

  it("requires hook to equal the first message", () => {
    const s = base();
    s.hook = "هوك ثاني";
    expect(checkScript(s, ctx).some((i) => i.includes("hook"))).toBe(true);
  });

  it("rejects replies and reactions that point forward or at reactions", () => {
    const s = base();
    s.before[1] = { type: "text", from: "um_sami", text: "رد", replyTo: 5 };
    expect(checkScript(s, ctx).some((i) => i.includes("replyTo"))).toBe(true);

    const r = withEvent(base(), "after", { type: "reaction", from: "karam", target: 99, emoji: "😂" });
    expect(checkScript(r, ctx).some((i) => i.includes("reaction target"))).toBe(true);
  });

  it("rejects unknown characters and unrequested viewer messages", () => {
    const s = withEvent(base(), "after", { type: "text", from: "khaled", text: "مرحبا" });
    expect(checkScript(s, ctx).some((i) => i.includes("unknown character"))).toBe(true);
    const v = withEvent(base(), "after", { type: "text", from: "viewer", text: "تعليق" });
    expect(checkScript(v, ctx).some((i) => i.includes("viewer"))).toBe(true);
  });

  it("requires the viewer comment verbatim when one is given", () => {
    const comment = { name: "أحمد", text: "أنا كمان صار معي هيك" };
    expect(checkScript(base(), { ...ctx, viewerComment: comment }).some((i) => i.includes("missing"))).toBe(true);
    const ok = base();
    // Replace the last message so "after" stays within range and earlier indices don't shift.
    ok.after = [...ok.after.slice(0, -1), { type: "text", from: "viewer", text: comment.text }];
    expect(checkScript(ok, { ...ctx, viewerComment: comment })).toEqual([]);
  });

  it("enforces message counts", () => {
    const s = base();
    s.after = s.after.slice(0, AFTER_RANGE.min - 1);
    expect(checkScript(s, ctx).some((i) => i.includes('"after"'))).toBe(true);
  });

  it("rejects episodes over 90 seconds", () => {
    const s = base();
    const long: ChatEvent = { type: "text", from: "sama", text: "ا".repeat(85) };
    s.before = [s.before[0]!, ...Array.from({ length: BEFORE_RANGE.max - 1 }, () => long)];
    expect(buildTimeline(s, ctx.ayahDurationsSec, TAFSIR).durationSec).toBeGreaterThan(MAX_DURATION_SEC);
    expect(checkScript(s, ctx).some((i) => i.includes("limit"))).toBe(true);
  });
});

describe("normalizeArabic", () => {
  it("strips harakat and tatweel", () => {
    expect(normalizeArabic("حَـرَامٌ")).toBe("حرام");
  });
});

describe("chatBudget", () => {
  it("targets ~80s for a medium ayah", () => {
    const b = chatBudget([23.2], TAFSIR);
    expect(b.fixedSec + b.chatSec).toBeCloseTo(80);
    expect(b.beforeCount).toBeGreaterThanOrEqual(BEFORE_RANGE.min);
    expect(b.afterCount).toBeGreaterThanOrEqual(AFTER_RANGE.min);
  });

  it("stretches toward 90s (with margin) for long recitations", () => {
    const b = chatBudget([46.2], Array.from({ length: 82 }, () => "كلمة").join(" "));
    expect(b.fixedSec + b.chatSec).toBeLessThanOrEqual(MAX_DURATION_SEC - 2 + 1e-9);
    expect(b.fixedSec + b.chatSec).toBeGreaterThan(80);
  });

  it("gives a character ceiling that fits the time budget", () => {
    for (const [durations, words] of [[[23.2], 33], [[46.2], 82], [[5.7], 20]] as const) {
      const tafsir = Array.from({ length: words }, () => "كلمة").join(" ");
      const b = chatBudget([...durations], tafsir);
      const per = Math.floor(b.maxTotalChars / (b.beforeCount + b.afterCount));
      const msg = (i: number): ChatEvent => ({ type: "text", from: "sama", text: "ا".repeat(per) + i });
      const s = {
        before: Array.from({ length: b.beforeCount }, (_, i) => msg(i)),
        after: Array.from({ length: b.afterCount }, (_, i) => msg(i)),
      };
      const tl = buildTimeline(s, [...durations], tafsir);
      const chat = (tl.chatBefore.durationInFrames + tl.chatAfter.durationInFrames) / 30;
      expect(chat).toBeLessThanOrEqual(b.chatSec + 1.5);
      expect(tl.durationSec).toBeLessThanOrEqual(MAX_DURATION_SEC);
    }
  });

  it("refuses when the recitation leaves no room for a story", () => {
    expect(() => chatBudget([75], TAFSIR)).toThrow(/too long/);
  });
});
