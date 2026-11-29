import React from "react";
import { Avatar } from "./Avatar";
import type { Character, Theme } from "./types";

/** Bubble with three bouncing dots. `localFrame` counts from when typing started. */
export const TypingIndicator: React.FC<{ sender: Character | null; theme: Theme; localFrame: number }> = ({
  sender,
  theme,
  localFrame,
}) => {
  const appear = Math.min(1, localFrame / 5);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        opacity: appear,
        transform: `translateY(${(1 - appear) * 16}px)`,
        justifyContent: sender ? "flex-start" : "flex-end",
      }}
    >
      {sender ? <Avatar character={sender} size={64} /> : null}
      <div
        style={{
          background: theme.bubble,
          borderRadius: 30,
          padding: "22px 28px",
          display: "flex",
          gap: 12,
          boxShadow: theme.dark ? "none" : "0 2px 6px rgba(0,0,0,0.08)",
        }}
      >
        {[0, 1, 2].map((i) => {
          const phase = (localFrame - i * 4) / 6;
          const lift = Math.max(0, Math.sin(phase)) * 10;
          return (
            <div
              key={i}
              style={{
                width: 16,
                height: 16,
                borderRadius: "50%",
                background: theme.muted,
                transform: `translateY(${-lift}px)`,
                opacity: 0.5 + lift / 20,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};
