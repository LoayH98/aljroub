import React from "react";
import { spring } from "remotion";
import { CHAT_FONT } from "./fonts";
import type { Theme } from "./types";

export const CtaCard: React.FC<{ cta: string; channelName: string; localFrame: number; fps: number; theme: Theme }> = ({
  cta,
  channelName,
  localFrame,
  fps,
  theme,
}) => {
  const enter = spring({ frame: localFrame, fps, config: { damping: 15 } });
  const follow = spring({ frame: localFrame - 12, fps, config: { damping: 12 } });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        direction: "rtl",
        fontFamily: CHAT_FONT,
        background: `rgba(8, 14, 12, ${0.6 * enter})`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        paddingTop: 420,
        gap: 44,
      }}
    >
      <div
        style={{
          width: 880,
          boxSizing: "border-box",
          background: theme.dark ? "#1F2B36" : "#FFFFFF",
          color: theme.bubbleText,
          borderRadius: 44,
          padding: "56px 56px",
          fontSize: 60,
          fontWeight: 700,
          lineHeight: 1.5,
          textAlign: "center",
          boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
          transform: `scale(${0.85 + 0.15 * enter})`,
          opacity: enter,
        }}
      >
        {cta}
      </div>
      <div
        style={{
          background: theme.accent,
          color: "#fff",
          fontSize: 44,
          fontWeight: 700,
          padding: "22px 44px",
          borderRadius: 50,
          transform: `scale(${follow})`,
        }}
      >
        تابعنا للحلقة الجاية 🔔
      </div>
      <div style={{ color: "#fff", fontSize: 34, opacity: 0.8 * follow, fontWeight: 700 }}>{channelName}</div>
    </div>
  );
};
