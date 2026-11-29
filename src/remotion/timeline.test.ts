import { describe, expect, it } from "vitest";
import {
  AYAH_LEAD_SEC,
  AYAH_TAIL_SEC,
  assertTimelineValid,
  buildTimeline,
  CTA_SEC,
  FIRST_TYPING_SEC,
  holdSec,
  PAUSE_SEC,
  tafsirSec,
  typingSec,
} from "./timeline";
import type { ChatEvent } from "./types";

const text = (t: string, from = "sama"): ChatEvent => ({ type: "text", from, text: t });
const words = (n: number) => Array.from({ length: n }, () => "كلمة").join(" ");

describe("holdSec", () => {
  it("clamps to 1.2s for short messages", () => {
    expect(holdSec(text("هه"))).toBe(1.2);
    expect(holdSec({ type: "sticker", from: "karam", emoji: "😂" })).toBe(1.2);
  });
  it("follows 0.9 + chars*0.045 in range", () => {
    expect(holdSec(text("x".repeat(20)))).toBeCloseTo(0.9 + 20 * 0.045);
  });
  it("clamps to 3.5s for long messages", () => {
    expect(holdSec(text("x".repeat(90)))).toBe(3.5);
  });
  it("counts emoji as single characters", () => {
    expect(holdSec(text("😂".repeat(20)))).toBeCloseTo(0.9 + 20 * 0.045);
  });
});

describe("typingSec", () => {
  it("stays within 0.5–0.9s", () => {
    expect(typingSec(text(""))).toBe(0.5);
    expect(typingSec(text("x".repeat(500)))).toBeCloseTo(0.9);
  });
  it("is zero for system messages and reactions", () => {
    expect(typingSec({ type: "system", text: "زياد غادر المجموعة" })).toBe(0);
    expect(typingSec({ type: "reaction", from: "karam", target: 0, emoji: "👍" })).toBe(0);
  });
});

describe("tafsirSec", () => {
  it("clamps words*0.33 between 5 and 12", () => {
    expect(tafsirSec(words(3))).toBe(5);
    expect(tafsirSec(words(30))).toBeCloseTo(9.9);
    expect(tafsirSec(words(200))).toBe(12);
  });
});

describe("buildTimeline", () => {
  const script = {
    before: [text("أول رسالة"), text("ثاني رسالة", "karam"), { type: "system", text: "كرم غادر المجموعة" } as ChatEvent],
    after: [text("حل الموقف", "abu_alabd")],
  };

  it("orders the segments back to back with no gaps", () => {
    const tl = buildTimeline(script, [10], words(30), 30);
    const segs = [tl.chatBefore, tl.pause, tl.ayah, tl.tafsir, tl.chatAfter, tl.cta];
    for (let i = 1; i < segs.length; i++) {
      expect(segs[i]!.from).toBe(segs[i - 1]!.from + segs[i - 1]!.durationInFrames);
    }
    const last = segs[segs.length - 1]!;
    expect(tl.durationInFrames).toBe(last.from + last.durationInFrames);
  });

  it("uses fixed pause/CTA lengths and recitation + 1s for the ayah", () => {
    const tl = buildTimeline(script, [10], words(30), 30);
    expect(tl.pause.durationInFrames).toBe(PAUSE_SEC * 30);
    expect(tl.cta.durationInFrames).toBe(CTA_SEC * 30);
    expect(tl.ayah.durationInFrames).toBe((10 + AYAH_LEAD_SEC + AYAH_TAIL_SEC) * 30);
  });

  it("plays multiple recitations back to back inside the ayah segment", () => {
    const tl = buildTimeline(script, [4, 6], words(30), 30);
    const [a, b] = tl.ayah.items;
    expect(a!.from).toBe(tl.ayah.from + AYAH_LEAD_SEC * 30);
    expect(b!.from).toBe(a!.from + a!.durationInFrames);
    expect(tl.ayah.durationInFrames).toBe((4 + 6 + 1) * 30);
  });

  it("lands the hook in the first second and skips typing for system messages", () => {
    const tl = buildTimeline(script, [10], words(30), 30);
    const [first, , system] = tl.messages;
    expect(first!.appearAt).toBe(FIRST_TYPING_SEC * 30);
    expect(system!.typingFrom).toBeNull();
  });

  it("indexes messages across before and after", () => {
    const tl = buildTimeline(script, [10], words(30), 30);
    expect(tl.messages.map((m) => [m.index, m.phase])).toEqual([
      [0, "before"],
      [1, "before"],
      [2, "before"],
      [3, "after"],
    ]);
    expect(tl.messages[3]!.appearAt).toBeGreaterThan(tl.chatAfter.from);
  });

  it("rejects an empty ayah list", () => {
    expect(() => buildTimeline(script, [], words(30), 30)).toThrow();
  });
});

describe("assertTimelineValid", () => {
  const script = { before: [text("هلا")], after: [text("تمام")] };
  it("accepts episodes up to 90s", () => {
    expect(() => assertTimelineValid(buildTimeline(script, [30], words(30), 30))).not.toThrow();
  });
  it("rejects episodes over 90s", () => {
    expect(() => assertTimelineValid(buildTimeline(script, [85], words(30), 30))).toThrow(/90s/);
  });
});
