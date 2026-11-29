import React from "react";
import { interpolate } from "remotion";
import { CHAT_FONT } from "./fonts";
import { HEIGHT, SAFE_BOTTOM_Y } from "./layout";

const PAPER = "#FBF6EA";
const INK = "#1B2A24";
const GREEN = "#1E5244";

function tafsirFontSize(text: string): number {
  const words = text.trim().split(/\s+/).length;
  if (words <= 30) return 50;
  if (words <= 50) return 44;
  if (words <= 80) return 38;
  return 34;
}

/** Tafsir text from the API, explicitly labelled so it is never confused with the chat example. */
export const TafsirCard: React.FC<{ tafsir: string; localFrame: number; durationInFrames: number }> = ({
  tafsir,
  localFrame,
  durationInFrames,
}) => {
  const fadeIn = interpolate(localFrame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(localFrame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rise = interpolate(localFrame, [0, 14], [30, 0], { extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse at 50% 40%, #174235 0%, #0C251E 60%, #081A15 100%)",
        direction: "rtl",
        fontFamily: CHAT_FONT,
        opacity: fadeIn * fadeOut,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingBottom: HEIGHT - SAFE_BOTTOM_Y,
      }}
    >
      <div
        style={{
          width: 900,
          boxSizing: "border-box",
          background: PAPER,
          borderRadius: 36,
          padding: "0 60px 60px",
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          transform: `translateY(${rise}px)`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", transform: "translateY(-50%)" }}>
          <div
            style={{
              background: GREEN,
              color: PAPER,
              fontSize: 40,
              fontWeight: 700,
              padding: "16px 40px",
              borderRadius: 40,
            }}
          >
            المعنى — التفسير الميسر
          </div>
        </div>
        <div
          style={{
            color: INK,
            fontSize: tafsirFontSize(tafsir),
            fontWeight: 500,
            lineHeight: 1.75,
            textAlign: "start",
          }}
        >
          {tafsir}
        </div>
      </div>
    </div>
  );
};
