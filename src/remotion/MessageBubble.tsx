import React from "react";
import { random } from "remotion";
import { Avatar } from "./Avatar";
import { CHAT_FONT } from "./fonts";
import type { Character, ChatEvent, Theme } from "./types";

type BubbleEvent = Exclude<ChatEvent, { type: "reaction" } | { type: "system" }>;

export type Quote = { name: string; color: string; preview: string };
export type ShownReaction = { emoji: string; progress: number };

const AVATAR = 76;
const AVATAR_GAP = 18;

export function previewOf(e: ChatEvent): string {
  switch (e.type) {
    case "text":
    case "forwarded":
    case "system":
      return e.text;
    case "voice":
      return `🎤 رسالة صوتية`;
    case "sticker":
      return e.emoji;
    case "image":
      return `🖼️ صورة`;
    case "poll":
      return `📊 ${e.question}`;
    case "deleted":
      return "🚫 تم حذف هذه الرسالة";
    case "reaction":
      return e.emoji;
  }
}

const formatSeconds = (s: number) => {
  const total = Math.max(1, Math.round(s));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

const VoiceBody: React.FC<{ seconds: number; caption: string; seed: string; theme: Theme; color: string }> = ({
  seconds,
  caption,
  seed,
  theme,
  color,
}) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <div
        style={{
          width: 70,
          height: 70,
          borderRadius: "50%",
          background: color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {/* play triangle ▶ */}
        <div
          style={{
            width: 0,
            height: 0,
            borderTop: "16px solid transparent",
            borderBottom: "16px solid transparent",
            borderLeft: "24px solid #fff",
            marginLeft: 6,
          }}
        />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, height: 64 }}>
        {Array.from({ length: 26 }, (_, i) => (
          <div
            key={i}
            style={{
              width: 7,
              borderRadius: 4,
              height: 12 + random(`${seed}-${i}`) * 48,
              background: theme.muted,
              opacity: 0.75,
            }}
          />
        ))}
      </div>
      <div style={{ fontSize: 30, color: theme.muted, direction: "ltr" }}>{formatSeconds(seconds)}</div>
    </div>
    <div style={{ fontSize: 34, color: theme.muted, lineHeight: 1.45 }}>{caption}</div>
  </div>
);

const ImageBody: React.FC<{ description: string; theme: Theme }> = ({ description, theme }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    <div
      style={{
        width: 600,
        height: 330,
        borderRadius: 22,
        background: `repeating-linear-gradient(135deg, ${theme.pattern} 0 18px, ${theme.background} 18px 36px)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 96,
      }}
    >
      🖼️
    </div>
    <div style={{ fontSize: 34, color: theme.muted, lineHeight: 1.45 }}>{description}</div>
  </div>
);

const PollBody: React.FC<{ question: string; options: string[]; theme: Theme; color: string }> = ({
  question,
  options,
  theme,
  color,
}) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 520 }}>
    <div style={{ fontSize: 28, color: theme.muted }}>📊 تصويت</div>
    <div style={{ fontSize: 40, fontWeight: 700 }}>{question}</div>
    {options.map((o, i) => (
      <div key={i} style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 36, height: 36, borderRadius: "50%", border: `4px solid ${color}`, flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 36 }}>{o}</div>
          <div style={{ height: 8, borderRadius: 4, background: theme.pattern, marginTop: 8 }} />
        </div>
      </div>
    ))}
  </div>
);

export const MessageBubble: React.FC<{
  event: BubbleEvent;
  index: number;
  sender: Character | null; // null = viewer comment
  theme: Theme;
  showHeader: boolean;
  quote: Quote | null;
  reactions: ShownReaction[];
  reserveReactionSpace: boolean;
}> = ({ event, index, sender, theme, showHeader, quote, reactions, reserveReactionSpace }) => {
  const isViewer = sender === null;
  const nameColor = isViewer ? theme.accent : sender.color;

  if (event.type === "sticker") {
    return (
      <Row isViewer={isViewer} sender={sender} showHeader={showHeader}>
        <div style={{ fontSize: 150, lineHeight: 1.1, padding: "0 10px" }}>{event.emoji}</div>
      </Row>
    );
  }

  const radius = 34;
  const tight = 10;
  // Received messages sit on the right (RTL start); the tail corner is top-right on the first of a group.
  const corner = isViewer
    ? { borderTopLeftRadius: showHeader ? tight : radius }
    : { borderTopRightRadius: showHeader ? tight : radius };

  return (
    <Row isViewer={isViewer} sender={sender} showHeader={showHeader}>
      <div
        style={{
          position: "relative",
          maxWidth: 760,
          background: isViewer ? (theme.dark ? "#2A3A2F" : "#FFF7E0") : theme.bubble,
          color: theme.bubbleText,
          borderRadius: radius,
          ...corner,
          padding: "20px 30px 22px",
          boxShadow: theme.dark ? "none" : "0 2px 6px rgba(0,0,0,0.08)",
          marginBottom: reserveReactionSpace ? 34 : 0,
          fontFamily: CHAT_FONT,
        }}
      >
        {showHeader ? (
          <div style={{ fontSize: 30, fontWeight: 700, color: nameColor, marginBottom: 6 }}>
            {isViewer ? "💬 تعليق متابع" : sender.name}
          </div>
        ) : null}

        {quote ? (
          <div
            style={{
              borderRight: `6px solid ${quote.color}`,
              background: theme.dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.045)",
              borderRadius: 14,
              padding: "10px 18px",
              marginBottom: 12,
              maxWidth: 680,
            }}
          >
            <div style={{ fontSize: 26, fontWeight: 700, color: quote.color }}>{quote.name}</div>
            <div
              style={{
                fontSize: 30,
                color: theme.muted,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {quote.preview}
            </div>
          </div>
        ) : null}

        {event.type === "forwarded" ? (
          <div style={{ fontSize: 27, color: theme.muted, fontStyle: "italic", marginBottom: 6 }}>↪ مُعاد توجيهها</div>
        ) : null}

        {event.type === "text" || event.type === "forwarded" ? (
          <div style={{ fontSize: 42, fontWeight: 500, lineHeight: 1.45 }}>{event.text}</div>
        ) : null}
        {event.type === "voice" ? (
          <VoiceBody seconds={event.seconds} caption={event.caption} seed={`voice-${index}`} theme={theme} color={nameColor} />
        ) : null}
        {event.type === "image" ? <ImageBody description={event.description} theme={theme} /> : null}
        {event.type === "poll" ? (
          <PollBody question={event.question} options={event.options} theme={theme} color={nameColor} />
        ) : null}
        {event.type === "deleted" ? (
          <div style={{ fontSize: 38, color: theme.muted, fontStyle: "italic" }}>🚫 تم حذف هذه الرسالة</div>
        ) : null}

        {reactions.length > 0 ? (
          <div
            style={{
              position: "absolute",
              bottom: -32,
              left: 24,
              display: "flex",
              gap: 6,
              background: theme.bubble,
              border: `3px solid ${theme.background}`,
              borderRadius: 30,
              padding: "4px 12px",
              fontSize: 34,
              lineHeight: 1.2,
            }}
          >
            {reactions.map((r, i) => (
              <span key={i} style={{ display: "inline-block", transform: `scale(${r.progress})` }}>
                {r.emoji}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </Row>
  );
};

/** Avatar column + content. Others on the right (RTL start), viewer comments on the left. */
const Row: React.FC<{
  isViewer: boolean;
  sender: Character | null;
  showHeader: boolean;
  children: React.ReactNode;
}> = ({ isViewer, sender, showHeader, children }) => (
  <div
    style={{
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: AVATAR_GAP,
      justifyContent: isViewer ? "flex-end" : "flex-start",
    }}
  >
    {isViewer ? null : showHeader && sender ? <Avatar character={sender} size={AVATAR} /> : <div style={{ width: AVATAR, flexShrink: 0 }} />}
    {children}
  </div>
);
