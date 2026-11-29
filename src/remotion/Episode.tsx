import React, { useMemo } from "react";
import { AbsoluteFill, Html5Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AyahFrame } from "./AyahFrame";
import { ChatScreen } from "./ChatScreen";
import { CtaCard } from "./CtaCard";
import "./fonts";
import { PauseCard } from "./PauseCard";
import { TafsirCard } from "./TafsirCard";
import { buildTimeline, type Span } from "./timeline";
import type { EpisodeProps } from "./types";

const POP_VOLUME = 0.35;

const within = (frame: number, s: Span) => frame >= s.from && frame < s.from + s.durationInFrames;

export const Episode: React.FC<EpisodeProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { script, ayat, tafsir, theme } = props;

  const tl = useMemo(
    () => buildTimeline(script, ayat.map((a) => a.audioDurationSec), tafsir, fps),
    [script, ayat, tafsir, fps],
  );

  const showChat = frame < tl.ayah.from || frame >= tl.chatAfter.from;
  const overlayStart = within(frame, tl.pause) ? tl.pause.from : within(frame, tl.cta) ? tl.cta.from : null;
  const blur = overlayStart === null ? 0 : interpolate(frame - overlayStart, [0, 10], [0, 8], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: theme.background }}>
      {showChat ? (
        <AbsoluteFill style={{ filter: blur > 0 ? `blur(${blur}px)` : undefined }}>
          <ChatScreen
            frame={frame}
            fps={fps}
            messages={tl.messages}
            characters={props.characters}
            group={props.group}
            theme={theme}
            channelName={props.channelName}
            chipFrom={frame >= tl.chatAfter.from ? tl.chatAfter.from : null}
          />
        </AbsoluteFill>
      ) : null}

      {/* Soft "pop" on each new message. No music anywhere. */}
      {tl.messages.map((m) => (
        <Sequence key={`pop-${m.index}`} from={m.appearAt} durationInFrames={Math.round(fps * 0.4)} layout="none">
          <Html5Audio src={staticFile("sfx/pop.wav")} volume={POP_VOLUME} />
        </Sequence>
      ))}

      <Sequence from={tl.pause.from} durationInFrames={tl.pause.durationInFrames}>
        <PauseCard
          {...script.pause}
          localFrame={frame - tl.pause.from}
          durationInFrames={tl.pause.durationInFrames}
          fps={fps}
          theme={theme}
        />
      </Sequence>

      <Sequence from={tl.ayah.from} durationInFrames={tl.ayah.durationInFrames}>
        <AyahFrame
          ayat={ayat}
          items={tl.ayah.items.map((it) => ({ ...it, from: it.from - tl.ayah.from }))}
          localFrame={frame - tl.ayah.from}
          durationInFrames={tl.ayah.durationInFrames}
        />
      </Sequence>

      <Sequence from={tl.tafsir.from} durationInFrames={tl.tafsir.durationInFrames}>
        <TafsirCard tafsir={tafsir} localFrame={frame - tl.tafsir.from} durationInFrames={tl.tafsir.durationInFrames} />
      </Sequence>

      <Sequence from={tl.cta.from} durationInFrames={tl.cta.durationInFrames}>
        <CtaCard
          cta={script.cta}
          channelName={props.channelName}
          localFrame={frame - tl.cta.from}
          fps={fps}
          theme={theme}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
