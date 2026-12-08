import React from "react";
import { readsOf } from "../shared/timing";
import { L01WordPunch, l01Duration, l01Range, l01Timing } from "../clips/L01WordPunch";
import { L02SlashFlip, l02Duration, l02Range, l02Timing } from "../clips/L02SlashFlip";
import { L03CircleMorph, l03Duration, l03Range, l03Timing } from "../clips/L03CircleMorph";
import { L04ProximityNumber, l04Duration, l04Range, l04Timing } from "../clips/L04ProximityNumber";
import { L05HeroObject, l05Duration, l05Range, l05Timing } from "../clips/L05HeroObject";
import { L06LetterBars, l06Duration, l06Range, l06Timing } from "../clips/L06LetterBars";
import { L07RayDonut, l07Duration, l07Range, l07Timing } from "../clips/L07RayDonut";
import { L08RoadJourney, l08Duration, l08Range, l08Timing } from "../clips/L08RoadJourney";
import { L09MapPins, l09Duration, l09Range, l09Timing } from "../clips/L09MapPins";
import { L10CalendarCounter, l10Duration, l10Range, l10Timing } from "../clips/L10CalendarCounter";
import { L11IconParticles, l11Duration, l11Range, l11Timing } from "../clips/L11IconParticles";
import { L12Acrostic, l12Duration, l12Range, l12Timing } from "../clips/L12Acrostic";

// [harakat 08] One table of the twelve techniques for everything that plays a PLAN: the daily reel composition and
// the picker (through `picker/clip-api.ts`). A technique is named by its id ("L01" … "L12") in a plan.

export type Range = { min: number; natural: number; max: number };
export type Technique = {
  Cmp: React.FC<any>;
  /** the length the technique will really have for these props (its `frames` prop held inside its range) */
  duration: (props: any) => number;
  /** min, natural and max length for these props */
  range: (props: any) => Range;
  /** [harakat 09] every text of the screen: the frames it needs to be read and the frames it stands, for these props */
  reads: (props: any) => { text: string; need: number; got: number }[];
};

export const TECHNIQUES: Record<string, Technique> = {
  L01: { Cmp: L01WordPunch, duration: l01Duration as any, range: l01Range as any, reads: readsOf(l01Timing as any) },
  L02: { Cmp: L02SlashFlip, duration: l02Duration as any, range: l02Range as any, reads: readsOf(l02Timing as any) },
  L03: { Cmp: L03CircleMorph, duration: l03Duration as any, range: l03Range as any, reads: readsOf(l03Timing as any) },
  L04: { Cmp: L04ProximityNumber, duration: l04Duration as any, range: l04Range as any, reads: readsOf(l04Timing as any) },
  L05: { Cmp: L05HeroObject, duration: l05Duration as any, range: l05Range as any, reads: readsOf(l05Timing as any) },
  L06: { Cmp: L06LetterBars, duration: l06Duration as any, range: l06Range as any, reads: readsOf(l06Timing as any) },
  L07: { Cmp: L07RayDonut, duration: l07Duration as any, range: l07Range as any, reads: readsOf(l07Timing as any) },
  L08: { Cmp: L08RoadJourney, duration: l08Duration as any, range: l08Range as any, reads: readsOf(l08Timing as any) },
  L09: { Cmp: L09MapPins, duration: l09Duration as any, range: l09Range as any, reads: readsOf(l09Timing as any) },
  L10: { Cmp: L10CalendarCounter, duration: l10Duration as any, range: l10Range as any, reads: readsOf(l10Timing as any) },
  L11: { Cmp: L11IconParticles, duration: l11Duration as any, range: l11Range as any, reads: readsOf(l11Timing as any) },
  L12: { Cmp: L12Acrostic, duration: l12Duration as any, range: l12Range as any, reads: readsOf(l12Timing as any) },
};
export const TECHNIQUE_IDS = Object.keys(TECHNIQUES);
