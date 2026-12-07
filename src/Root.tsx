import React from "react";
import { Composition } from "remotion";
import "./shared/fonts";
import { BASE_DEFAULTS, FPS, H, W } from "./shared/props";
import { L01WordPunch, l01Defaults, l01Duration } from "./clips/L01WordPunch";
import { L02SlashFlip, l02Defaults, l02Duration } from "./clips/L02SlashFlip";
import { L03CircleMorph, L03_FRAMES, l03Defaults } from "./clips/L03CircleMorph";
import { L04ProximityNumber, L04_FRAMES, l04Defaults } from "./clips/L04ProximityNumber";

import { L05HeroObject, l05Defaults, l05Duration } from "./clips/L05HeroObject";
import { L06LetterBars, L06_FRAMES, l06Defaults } from "./clips/L06LetterBars";
import { L07RayDonut, L07_FRAMES, l07Defaults } from "./clips/L07RayDonut";
import { L08RoadJourney, L08_FRAMES, l08Defaults } from "./clips/L08RoadJourney";
import { L09MapPins, L09_FRAMES, l09Defaults } from "./clips/L09MapPins";
import { L10CalendarCounter, L10_FRAMES, l10Defaults } from "./clips/L10CalendarCounter";
import { L11IconParticles, l11Defaults } from "./clips/L11IconParticles";
import { L12Acrostic, L12_FRAMES, l12Defaults } from "./clips/L12Acrostic";

// One composition per technique. Every clip takes palette, fonts and direction as props.
const C = Composition as React.FC<any>;
const size = { width: W, height: H, fps: FPS };

export const Root: React.FC = () => {
  return (
    <>
      <C id="L01" component={L01WordPunch} {...size} durationInFrames={l01Duration(l01Defaults)} defaultProps={{ ...BASE_DEFAULTS, ...l01Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l01Duration(props) })} />
      <C id="L02" component={L02SlashFlip} {...size} durationInFrames={l02Duration(l02Defaults)} defaultProps={{ ...BASE_DEFAULTS, ...l02Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l02Duration(props) })} />
      <C id="L03" component={L03CircleMorph} {...size} durationInFrames={L03_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l03Defaults }} />
      <C id="L04" component={L04ProximityNumber} {...size} durationInFrames={L04_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l04Defaults }} />
      <C id="L05" component={L05HeroObject} {...size} durationInFrames={l05Duration(l05Defaults)} defaultProps={{ ...BASE_DEFAULTS, ...l05Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l05Duration(props) })} />
      <C id="L06" component={L06LetterBars} {...size} durationInFrames={L06_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l06Defaults }} />
      <C id="L07" component={L07RayDonut} {...size} durationInFrames={L07_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l07Defaults }} />
      <C id="L08" component={L08RoadJourney} {...size} durationInFrames={L08_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l08Defaults }} />
      <C id="L09" component={L09MapPins} {...size} durationInFrames={L09_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l09Defaults }} />
      <C id="L10" component={L10CalendarCounter} {...size} durationInFrames={L10_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l10Defaults }} />
      <C id="L11" component={L11IconParticles} {...size} durationInFrames={l11Defaults.loopFrames} defaultProps={{ ...BASE_DEFAULTS, ...l11Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: props.loopFrames })} />
      <C id="L12" component={L12Acrostic} {...size} durationInFrames={L12_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...l12Defaults }} />
    </>
  );
};
