import React from "react";
import { Html5Audio, interpolate, Sequence, staticFile } from "remotion";
import { AYAH_FONT, CHAT_FONT } from "./fonts";
import { HEIGHT, SAFE_BOTTOM_Y } from "./layout";
import type { Span } from "./timeline";
import type { RenderAyah } from "./types";

const GOLD = "#C9A75A";
const INK = "#1B2A24";
const PAPER = "#FBF6EA";

const arabicDigits = new Intl.NumberFormat("ar-u-nu-arab");

/** Font size from the count of base letters (marks, spaces and digits take no width). */
export function ayahFontSize(text: string): number {
  const letters = text.replace(/[\p{M}\s\p{Nd}]/gu, "").length || 1;
  return Math.round(Math.min(80, Math.max(44, Math.sqrt(500000 / letters))));
}

const Corner: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div
    style={{
      position: "absolute",
      width: 26,
      height: 26,
      background: GOLD,
      transform: "rotate(45deg)",
      ...style,
    }}
  />
);

/**
 * Standalone frame for the ayah — visually separate from the chat, never in a character's bubble.
 * `items` are spans relative to this frame's start, one per ayah (recitations play back to back).
 */
export const AyahFrame: React.FC<{
  ayat: RenderAyah[];
  items: Span[];
  localFrame: number;
  durationInFrames: number;
}> = ({ ayat, items, localFrame, durationInFrames }) => {
  const fadeIn = interpolate(localFrame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(localFrame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Current ayah: the last one whose recitation has started (first one during the lead-in).
  let current = 0;
  items.forEach((it, i) => {
    if (localFrame >= it.from) current = i;
  });
  const ayah = ayat[current];
  if (!ayah) return null;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at 50% 40%, #174235 0%, #0C251E 60%, #081A15 100%)",
        direction: "rtl",
        opacity: fadeIn * fadeOut,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingBottom: HEIGHT - SAFE_BOTTOM_Y,
        gap: 40,
      }}
    >
      {items.map((it, i) => {
        const a = ayat[i];
        return a ? (
          <Sequence key={a.ref} from={it.from} durationInFrames={it.durationInFrames} layout="none">
            <Html5Audio src={staticFile(a.audioFile)} />
          </Sequence>
        ) : null;
      })}

      <div style={{ fontFamily: CHAT_FONT, color: PAPER, fontSize: 44, fontWeight: 700, opacity: 0.95 }}>
        {ayah.surahName} · الآية {arabicDigits.format(ayah.numberInSurah)}
      </div>

      <div
        style={{
          position: "relative",
          width: 900,
          minHeight: 640,
          boxSizing: "border-box",
          background: PAPER,
          border: `4px solid ${GOLD}`,
          outline: `2px solid ${GOLD}`,
          outlineOffset: 10,
          borderRadius: 18,
          padding: "70px 60px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
        }}
      >
        <Corner style={{ top: -15, right: -15 }} />
        <Corner style={{ top: -15, left: -15 }} />
        <Corner style={{ bottom: -15, right: -15 }} />
        <Corner style={{ bottom: -15, left: -15 }} />
        <div
          key={ayah.ref}
          style={{
            fontFamily: AYAH_FONT,
            color: INK,
            fontSize: ayahFontSize(ayah.text),
            lineHeight: 2,
            textAlign: "center",
          }}
        >
          {ayah.text}
        </div>
      </div>

      <div style={{ fontFamily: CHAT_FONT, color: PAPER, fontSize: 32, opacity: 0.75 }}>
        🔊 تلاوة: {ayah.reciterName}
      </div>
    </div>
  );
};
