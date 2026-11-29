// Review-only composition: every chat message type in one conversation.
import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ChatScreen } from "./ChatScreen";
import { fixtureProps } from "./fixtureProps";
import "./fonts";
import { layoutChat } from "./timeline";
import { SHOWCASE_START_SEC, showcaseEvents } from "./showcaseData";
import type { Theme } from "./types";

export const Showcase: React.FC<{ theme: Theme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { messages } = useMemo(
    () => layoutChat(showcaseEvents, SHOWCASE_START_SEC, { fps, phase: "before", indexOffset: 0, isOpening: false }),
    [fps],
  );
  return (
    <AbsoluteFill>
      <ChatScreen
        frame={frame}
        fps={fps}
        messages={messages}
        characters={fixtureProps.characters}
        group={fixtureProps.group}
        theme={theme}
        channelName={fixtureProps.channelName}
        chipFrom={null}
      />
    </AbsoluteFill>
  );
};
