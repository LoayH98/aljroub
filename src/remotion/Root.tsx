import React from "react";
import { Composition } from "remotion";
import { Episode } from "./Episode";
import { fixtureProps, fixturePropsV2, themes } from "./fixtureProps";
import { HEIGHT, WIDTH } from "./layout";
import { Showcase } from "./Showcase";
import { SHOWCASE_START_SEC, SHOWCASE_TAIL_SEC, showcaseEvents } from "./showcaseData";
import { assertTimelineValid, buildTimeline, FPS, layoutChat } from "./timeline";

const showcaseEnd = layoutChat(showcaseEvents, SHOWCASE_START_SEC, {
  fps: FPS,
  phase: "before",
  indexOffset: 0,
  isOpening: false,
}).endSec;

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="Episode"
        component={Episode}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        defaultProps={fixtureProps}
        calculateMetadata={({ props }) => {
          const tl = buildTimeline(props.script, props.ayat.map((a) => a.audioDurationSec), props.tafsir, FPS);
          assertTimelineValid(tl);
          return { durationInFrames: tl.durationInFrames };
        }}
      />
      <Composition
        id="EpisodeV2"
        component={Episode}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        defaultProps={fixturePropsV2}
        calculateMetadata={({ props }) => {
          const tl = buildTimeline(props.script, props.ayat.map((a) => a.audioDurationSec), props.tafsir, FPS);
          assertTimelineValid(tl);
          return { durationInFrames: tl.durationInFrames };
        }}
      />
      <Composition
        id="Showcase"
        component={Showcase}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={Math.round((showcaseEnd + SHOWCASE_TAIL_SEC) * FPS)}
        defaultProps={{ theme: themes[0]! }}
      />
    </>
  );
};
