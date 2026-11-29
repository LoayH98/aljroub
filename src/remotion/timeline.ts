// Pure timing logic (no React, no Remotion) so it can run in Node, tests and calculateMetadata.
import type { ChatEvent, RenderScript } from "./types";

export const FPS = 30;
export const MAX_DURATION_SEC = 90;

export const PAUSE_SEC = 3.5;
export const CTA_SEC = 3;
/** Silence before the first and after the last recitation; together they make the "+1s". */
export const AYAH_LEAD_SEC = 0.5;
export const AYAH_TAIL_SEC = 0.5;
/** The hook must land in the first seconds, so the first message barely "types". */
export const FIRST_TYPING_SEC = 0.4;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function eventChars(e: ChatEvent): number {
  switch (e.type) {
    case "text":
    case "forwarded":
    case "system":
      return [...e.text].length;
    case "voice":
      return [...e.caption].length;
    case "image":
      return [...e.description].length;
    case "poll":
      return [...[e.question, ...e.options].join(" ")].length;
    case "sticker":
    case "deleted":
    case "reaction":
      return 0;
  }
}

/** Events that show a typing indicator before they appear. */
export function hasTyping(e: ChatEvent): boolean {
  return e.type !== "system" && e.type !== "reaction";
}

/** Typing indicator: 0.5–0.9s, longer for longer messages. */
export function typingSec(e: ChatEvent): number {
  if (!hasTyping(e)) return 0;
  return 0.5 + 0.4 * clamp(eventChars(e) / 90, 0, 1);
}

/** On-screen hold after appearing: clamp(0.9 + chars*0.045, 1.2, 3.5). */
export function holdSec(e: ChatEvent): number {
  return clamp(0.9 + eventChars(e) * 0.045, 1.2, 3.5);
}

export function tafsirSec(tafsir: string): number {
  const words = tafsir.trim().split(/\s+/).filter(Boolean).length;
  return clamp(words * 0.33, 5, 12);
}

export type Span = { from: number; durationInFrames: number };

export type TimedMessage = {
  /** Index in the combined list [...before, ...after]. */
  index: number;
  phase: "before" | "after";
  event: ChatEvent;
  /** Frame where the typing indicator starts, or null if none. */
  typingFrom: number | null;
  appearAt: number;
};

export type Timeline = {
  fps: number;
  messages: TimedMessage[];
  chatBefore: Span;
  pause: Span;
  ayah: Span & { items: Span[] };
  tafsir: Span;
  chatAfter: Span;
  cta: Span;
  durationInFrames: number;
  durationSec: number;
};

const toFrame = (sec: number, fps: number) => Math.round(sec * fps);
const span = (fromSec: number, toSec: number, fps: number): Span => ({
  from: toFrame(fromSec, fps),
  durationInFrames: toFrame(toSec, fps) - toFrame(fromSec, fps),
});

/** Lays out chat events from `startSec`; returns their timings and the end time in seconds. */
export function layoutChat(
  events: ChatEvent[],
  startSec: number,
  opts: { fps: number; phase: "before" | "after"; indexOffset: number; isOpening: boolean },
): { messages: TimedMessage[]; endSec: number } {
  let t = startSec;
  const messages = events.map((event, i): TimedMessage => {
    const typing = opts.isOpening && i === 0 && hasTyping(event) ? FIRST_TYPING_SEC : typingSec(event);
    const start = t;
    const appear = start + typing;
    t = appear + holdSec(event);
    return {
      index: opts.indexOffset + i,
      phase: opts.phase,
      event,
      typingFrom: typing > 0 ? toFrame(start, opts.fps) : null,
      appearAt: toFrame(appear, opts.fps),
    };
  });
  return { messages, endSec: t };
}

export function buildTimeline(
  script: Pick<RenderScript, "before" | "after">,
  ayahDurationsSec: number[],
  tafsir: string,
  fps: number = FPS,
): Timeline {
  if (ayahDurationsSec.length === 0) throw new Error("At least one ayah is required");

  const before = layoutChat(script.before, 0, { fps, phase: "before", indexOffset: 0, isOpening: true });

  const pauseStart = before.endSec;
  const ayahStart = pauseStart + PAUSE_SEC;

  const items: Span[] = [];
  let a = ayahStart + AYAH_LEAD_SEC;
  for (const d of ayahDurationsSec) {
    items.push(span(a, a + d, fps));
    a += d;
  }
  const tafsirStart = a + AYAH_TAIL_SEC;
  const afterStart = tafsirStart + tafsirSec(tafsir);

  const after = layoutChat(script.after, afterStart, {
    fps,
    phase: "after",
    indexOffset: script.before.length,
    isOpening: false,
  });
  const ctaStart = after.endSec;
  const endSec = ctaStart + CTA_SEC;

  return {
    fps,
    messages: [...before.messages, ...after.messages],
    chatBefore: span(0, pauseStart, fps),
    pause: span(pauseStart, ayahStart, fps),
    ayah: { ...span(ayahStart, tafsirStart, fps), items },
    tafsir: span(tafsirStart, afterStart, fps),
    chatAfter: span(afterStart, ctaStart, fps),
    cta: span(ctaStart, endSec, fps),
    durationInFrames: toFrame(endSec, fps),
    durationSec: endSec,
  };
}

export function assertTimelineValid(tl: Timeline): void {
  if (tl.durationSec > MAX_DURATION_SEC) {
    throw new Error(`Episode is ${tl.durationSec.toFixed(1)}s, over the ${MAX_DURATION_SEC}s limit`);
  }
}
