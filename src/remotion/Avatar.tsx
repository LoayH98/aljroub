import React from "react";
import type { Character } from "./types";
import { CHAT_FONT } from "./fonts";

/** Colored circle with the first letter of the name. No faces. */
export const Avatar: React.FC<{ character: Character; size?: number }> = ({ character, size = 76 }) => {
  const letter = [...character.name][0] ?? "؟";
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: character.color,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: CHAT_FONT,
        fontWeight: 700,
        fontSize: size * 0.48,
        flexShrink: 0,
        lineHeight: 1,
        paddingTop: size * 0.06,
        boxSizing: "border-box",
      }}
    >
      {letter}
    </div>
  );
};
