import React from "react";
import { Easing, interpolate, spring } from "remotion";
import { CHAT_FONT } from "./fonts";
import {
  COMPOSER_HEIGHT,
  COMPOSER_TOP,
  HEADER_HEIGHT,
  HEIGHT,
  SAFE_LEFT,
  SAFE_RIGHT,
  TYPING_SLOT,
} from "./layout";
import { MessageBubble, previewOf, type Quote, type ShownReaction } from "./MessageBubble";
import type { TimedMessage } from "./timeline";
import { TypingIndicator } from "./TypingIndicator";
import type { Character, ChatEvent, Group, Theme } from "./types";

type Props = {
  frame: number;
  fps: number;
  messages: TimedMessage[];
  characters: Character[];
  group: Group;
  theme: Theme;
  channelName: string;
  /** Frame where the in-flow "مثال للتطبيق" divider appears (resolution part), or null. */
  chipFrom: number | null;
};

const fromOf = (e: ChatEvent): string | null => (e.type === "system" ? null : e.from);

export const ChatScreen: React.FC<Props> = ({
  frame,
  fps,
  messages,
  characters,
  group,
  theme,
  channelName,
  chipFrom,
}) => {
  const byId = new Map(characters.map((c) => [c.id, c]));
  const senderOf = (from: string): Character | null => (from === "viewer" ? null : (byId.get(from) ?? null));
  const nameOf = (from: string) => (from === "viewer" ? "تعليق متابع" : (byId.get(from)?.name ?? from));

  const allByIndex = new Map(messages.map((m) => [m.index, m]));
  const visible = messages.filter((m) => m.appearAt <= frame && m.event.type !== "reaction");

  // In-flow "مثال للتطبيق" divider before the first resolution message.
  type Item = { kind: "msg"; m: TimedMessage; appearAt: number } | { kind: "divider"; appearAt: number };
  const renderItems: Item[] = visible.map((m) => ({ kind: "msg", m, appearAt: m.appearAt }));
  if (chipFrom !== null && frame >= chipFrom) {
    const at = renderItems.findIndex((it) => it.kind === "msg" && it.m.phase === "after");
    renderItems.splice(at === -1 ? renderItems.length : at, 0, { kind: "divider", appearAt: chipFrom });
  }

  // Reactions attach to their target bubble.
  const reactionsFor = new Map<number, ShownReaction[]>();
  const targetsWithReactions = new Set<number>();
  for (const m of messages) {
    if (m.event.type !== "reaction") continue;
    targetsWithReactions.add(m.event.target);
    if (m.appearAt > frame) continue;
    const progress = spring({ frame: frame - m.appearAt, fps, config: { damping: 10, stiffness: 180 } });
    const list = reactionsFor.get(m.event.target) ?? [];
    list.push({ emoji: m.event.emoji, progress });
    reactionsFor.set(m.event.target, list);
  }

  const typing = messages.find((m) => m.typingFrom !== null && m.typingFrom <= frame && frame < m.appearAt);
  const typingFrom = typing ? fromOf(typing.event) : null;
  const subtitle = typing && typingFrom
    ? `${nameOf(typingFrom)} · ${typing.event.type === "voice" ? "جارٍ التسجيل…" : "جارٍ الكتابة…"}`
    : group.members.map((id) => byId.get(id)?.name ?? id).join("، ");

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        direction: "rtl",
        fontFamily: CHAT_FONT,
        backgroundColor: theme.background,
        backgroundImage: `radial-gradient(${theme.pattern} 3px, transparent 3.5px)`,
        backgroundSize: "46px 46px",
      }}
    >
      {/* Messages */}
      <div
        style={{
          position: "absolute",
          top: HEADER_HEIGHT,
          bottom: HEIGHT - COMPOSER_TOP + 8,
          right: SAFE_RIGHT,
          left: SAFE_LEFT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          overflow: "hidden",
          paddingBottom: TYPING_SLOT,
        }}
      >
        {renderItems.map((item, i) => {
          const local = frame - item.appearAt;
          const grow = interpolate(local, [0, 7], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          });
          const pop = spring({ frame: local, fps, config: { damping: 13, stiffness: 160 } });
          if (item.kind === "divider") {
            return (
              <div key="divider" style={{ display: "grid", gridTemplateRows: `${grow}fr`, flexShrink: 0 }}>
                <div style={{ minHeight: 0, overflow: "hidden" }}>
                  <div
                    style={{
                      paddingTop: 30,
                      paddingBottom: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 20,
                      opacity: Math.min(1, local / 6),
                    }}
                  >
                    <div style={{ flex: 1, height: 3, borderRadius: 2, background: theme.accent, opacity: 0.35 }} />
                    <div
                      style={{
                        background: theme.accent,
                        color: "#fff",
                        fontSize: 30,
                        fontWeight: 700,
                        padding: "10px 28px",
                        borderRadius: 26,
                      }}
                    >
                      مثال للتطبيق
                    </div>
                    <div style={{ flex: 1, height: 3, borderRadius: 2, background: theme.accent, opacity: 0.35 }} />
                  </div>
                </div>
              </div>
            );
          }
          const m = item.m;
          const e = m.event;
          const prevItem = renderItems[i - 1];
          const prev = prevItem?.kind === "msg" ? prevItem.m : undefined;
          const sameSender = prev !== undefined && fromOf(prev.event) !== null && fromOf(prev.event) === fromOf(e);
          const isViewer = fromOf(e) === "viewer";

          let content: React.ReactNode;
          if (e.type === "system") {
            content = (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <div
                  style={{
                    background: theme.systemPill,
                    color: theme.muted,
                    fontSize: 30,
                    padding: "10px 26px",
                    borderRadius: 24,
                  }}
                >
                  {e.text}
                </div>
              </div>
            );
          } else if (e.type !== "reaction") {
            let quote: Quote | null = null;
            if (e.type === "text" && e.replyTo !== undefined) {
              const target = allByIndex.get(e.replyTo);
              if (target) {
                const tf = fromOf(target.event);
                quote = {
                  name: tf ? nameOf(tf) : "",
                  color: tf ? (senderOf(tf)?.color ?? theme.accent) : theme.muted,
                  preview: previewOf(target.event),
                };
              }
            }
            content = (
              <MessageBubble
                event={e}
                index={m.index}
                sender={senderOf(e.from)}
                theme={theme}
                showHeader={!sameSender}
                quote={quote}
                reactions={reactionsFor.get(m.index) ?? []}
                reserveReactionSpace={targetsWithReactions.has(m.index)}
              />
            );
          }

          return (
            <div key={m.index} style={{ display: "grid", gridTemplateRows: `${grow}fr`, flexShrink: 0 }}>
              <div style={{ minHeight: 0, overflow: "hidden" }}>
                <div
                  style={{
                    paddingTop: sameSender ? 10 : 22,
                    opacity: Math.min(1, local / 4),
                    transform: `scale(${0.82 + 0.18 * pop})`,
                    transformOrigin: isViewer ? "left top" : e.type === "system" ? "center top" : "right top",
                  }}
                >
                  {content}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Typing bubble, pinned above the composer so the list never jumps */}
      {typing && typing.typingFrom !== null ? (
        <div
          style={{
            position: "absolute",
            bottom: HEIGHT - COMPOSER_TOP + 18,
            right: SAFE_RIGHT,
            left: SAFE_LEFT,
          }}
        >
          <TypingIndicator
            sender={typingFrom ? senderOf(typingFrom) : null}
            theme={theme}
            localFrame={frame - typing.typingFrom}
          />
        </div>
      ) : null}

      {/* Header */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: HEADER_HEIGHT,
          background: theme.header,
          color: theme.headerText,
          display: "flex",
          alignItems: "flex-end",
          padding: "0 48px 30px",
          boxSizing: "border-box",
          gap: 24,
        }}
      >
        <div
          style={{
            width: 100,
            height: 100,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.14)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 54,
            flexShrink: 0,
          }}
        >
          {group.avatarEmoji}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.3 }}>{group.name}</div>
          <div
            style={{
              fontSize: 30,
              opacity: 0.8,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {subtitle}
          </div>
        </div>
        {/* Watermark */}
        <div style={{ fontSize: 28, opacity: 0.55, fontWeight: 700, alignSelf: "flex-start", marginTop: 92 }}>
          {channelName}
        </div>
      </div>

      {/* Composer (decorative) */}
      <div
        style={{
          position: "absolute",
          top: COMPOSER_TOP,
          height: COMPOSER_HEIGHT,
          right: SAFE_RIGHT,
          left: SAFE_LEFT,
          display: "flex",
          alignItems: "center",
          gap: 18,
        }}
      >
        <div
          style={{
            flex: 1,
            height: 88,
            borderRadius: 44,
            background: theme.bubble,
            color: theme.muted,
            fontSize: 34,
            display: "flex",
            alignItems: "center",
            padding: "0 34px",
            boxShadow: theme.dark ? "none" : "0 2px 6px rgba(0,0,0,0.08)",
          }}
        >
          اكتب رسالة…
        </div>
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: "50%",
            background: theme.accent,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 40,
          }}
        >
          🎤
        </div>
      </div>
    </div>
  );
};
