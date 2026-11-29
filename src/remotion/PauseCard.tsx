import React from "react";
import { interpolate, spring } from "remotion";
import { CHAT_FONT } from "./fonts";
import type { Theme } from "./types";

const COUNTDOWN_FROM = 3;

export const PauseCard: React.FC<{
  question: string;
  optionA: string;
  optionB: string;
  localFrame: number;
  durationInFrames: number;
  fps: number;
  theme: Theme;
}> = ({ question, optionA, optionB, localFrame, durationInFrames, fps, theme }) => {
  const enter = spring({ frame: localFrame, fps, config: { damping: 16 } });
  const exit = interpolate(localFrame, [durationInFrames - 6, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Countdown occupies the last 3 seconds.
  const countdownStart = durationInFrames - COUNTDOWN_FROM * fps;
  const elapsed = Math.max(0, localFrame - countdownStart);
  const number = Math.max(1, COUNTDOWN_FROM - Math.floor(elapsed / fps));
  const ring = localFrame < countdownStart ? 0 : Math.min(1, elapsed / (COUNTDOWN_FROM * fps));
  const tick = spring({ frame: elapsed % fps, fps, config: { damping: 12 } });

  const option = (badge: string, text: string, delay: number) => {
    const p = spring({ frame: localFrame - delay, fps, config: { damping: 14 } });
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 22,
          background: theme.dark ? "#22303B" : "#FFFFFF",
          color: theme.bubbleText,
          borderRadius: 36,
          padding: "30px 36px",
          fontSize: 46,
          fontWeight: 700,
          width: 820,
          boxSizing: "border-box",
          boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
          opacity: p,
          transform: `translateY(${(1 - p) * 40}px)`,
        }}
      >
        <span style={{ fontSize: 60 }}>{badge}</span>
        <span>{text}</span>
      </div>
    );
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        direction: "rtl",
        fontFamily: CHAT_FONT,
        background: `rgba(8, 14, 12, ${0.62 * enter})`,
        opacity: exit,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        paddingTop: 300,
        gap: 36,
      }}
    >
      <div style={{ fontSize: 130, transform: `scale(${enter})` }}>🤔</div>
      <div
        style={{
          color: "#fff",
          fontSize: 66,
          fontWeight: 700,
          textAlign: "center",
          maxWidth: 860,
          opacity: enter,
          textShadow: "0 3px 12px rgba(0,0,0,0.4)",
        }}
      >
        {question}
      </div>
      {option("🅰️", optionA, 6)}
      {option("🅱️", optionB, 10)}

      <div
        style={{
          marginTop: 30,
          width: 170,
          height: 170,
          borderRadius: "50%",
          background: `conic-gradient(${theme.accent} ${ring * 360}deg, rgba(255,255,255,0.18) 0deg)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: enter,
        }}
      >
        <div
          style={{
            width: 140,
            height: 140,
            borderRadius: "50%",
            background: "rgba(8,14,12,0.85)",
            color: "#fff",
            fontSize: 84,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${localFrame < countdownStart ? 1 : 0.7 + 0.3 * tick})`,
            paddingTop: 8,
            boxSizing: "border-box",
          }}
        >
          {number}
        </div>
      </div>
    </div>
  );
};
