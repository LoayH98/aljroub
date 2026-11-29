// Time budget for the dialogue: whatever the fixed parts (pause, recitation, tafsir, CTA) leave.
// Long recitations get a shorter dialogue instead of breaking the 90s limit.
import { AYAH_LEAD_SEC, AYAH_TAIL_SEC, CTA_SEC, MAX_DURATION_SEC, PAUSE_SEC, tafsirSec } from "../../remotion/timeline.js";

export const TARGET_TOTAL_SEC = 80;
/** Below this the dialogue gets thin, so long ayat may stretch toward the 90s limit. */
export const MIN_CHAT_SEC = 28;
/** Keep a little headroom under the hard limit. */
export const SAFETY_MARGIN_SEC = 2;
/** Rough average on screen per message (typing + hold), used only to suggest message counts. */
export const AVG_MESSAGE_SEC = 3;

export const BEFORE_RANGE = { min: 4, max: 14 } as const;
export const AFTER_RANGE = { min: 3, max: 6 } as const;
/** Below this there is no room for a real story. */
export const MIN_VIABLE_CHAT_SEC = 18;

export type ChatBudget = {
  fixedSec: number;
  chatSec: number;
  beforeCount: number;
  afterCount: number;
  /** Ceiling on the summed characters of all messages, from the timing formula. */
  maxTotalChars: number;
};

// Per message ≈ typing (~0.7s) + hold (0.9 + chars*0.045). Inverting for the total:
const PER_MESSAGE_BASE_SEC = 0.7 + 0.9;
const SEC_PER_CHAR = 0.045;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function chatBudget(ayahDurationsSec: number[], tafsir: string): ChatBudget {
  const recitation = ayahDurationsSec.reduce((s, d) => s + d, 0);
  const fixedSec = PAUSE_SEC + AYAH_LEAD_SEC + recitation + AYAH_TAIL_SEC + tafsirSec(tafsir) + CTA_SEC;

  let chatSec = TARGET_TOTAL_SEC - fixedSec;
  if (chatSec < MIN_CHAT_SEC) chatSec = Math.min(MIN_CHAT_SEC, MAX_DURATION_SEC - SAFETY_MARGIN_SEC - fixedSec);
  if (chatSec < MIN_VIABLE_CHAT_SEC) {
    throw new Error(
      `Recitation too long for an episode: fixed parts take ${fixedSec.toFixed(1)}s, leaving ${chatSec.toFixed(1)}s for the dialogue`,
    );
  }

  const n = Math.floor(chatSec / AVG_MESSAGE_SEC);
  const beforeCount = clamp(Math.round(n * 0.62), BEFORE_RANGE.min, BEFORE_RANGE.max);
  const afterCount = clamp(n - beforeCount, AFTER_RANGE.min, AFTER_RANGE.max);
  const maxTotalChars = Math.max(0, Math.floor((chatSec - (beforeCount + afterCount) * PER_MESSAGE_BASE_SEC) / SEC_PER_CHAR));
  return { fixedSec, chatSec, beforeCount, afterCount, maxTotalChars };
}
