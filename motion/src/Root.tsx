import React from "react";
import { Composition } from "remotion";
import { useThemeFonts, withFonts, LINING } from "./shared/fonts";
import { FPS, H, W } from "./shared/props";
import { SafeAudit } from "./shared/SafeAudit";
import { BASE_DEFAULTS, resolveTheme } from "./shared/themes";
import { L01WordPunch, l01Defaults, l01Duration } from "./clips/L01WordPunch";
import { L02SlashFlip, l02Defaults, l02Duration } from "./clips/L02SlashFlip";
import { L03CircleMorph, l03Defaults, l03Duration } from "./clips/L03CircleMorph";
import { L04ProximityNumber, l04Defaults, l04Duration } from "./clips/L04ProximityNumber";
import { L05HeroObject, l05Defaults, l05Duration } from "./clips/L05HeroObject";
import { L06LetterBars, l06Defaults, l06Duration } from "./clips/L06LetterBars";
import { L07RayDonut, l07Defaults, l07Duration } from "./clips/L07RayDonut";
import { L08RoadJourney, l08Defaults, l08Duration } from "./clips/L08RoadJourney";
import { L09MapPins, l09Defaults, l09Duration } from "./clips/L09MapPins";
import { L10CalendarCounter, l10Defaults, l10Duration } from "./clips/L10CalendarCounter";
import { L11IconParticles, l11Defaults, l11Duration } from "./clips/L11IconParticles";
import { L12Acrostic, l12Defaults, l12Duration } from "./clips/L12Acrostic";
import { Reel01, reel01Defaults, reel01Duration, reel01DurationOf } from "./reel/Reel01";
import { DailyReel, dailyReelDuration } from "./reel/DailyReel";
// the plan of engine item 1104 (27 Nov 2026) as the picker makes it: `node picker/plan.mjs picker/test-items/item-1104.json src/reel/default-plan.json 2026-11-27`
import defaultPlan from "./reel/default-plan.json";
import { statsAuroraTheme, statsTheme } from "./shared/themes";
import { EndFrame, END_FRAMES, endFrameDefaults } from "./shared/EndFrame";
import { DigitStrip, digitStripDefaults, STRIP_H, STRIP_W } from "./shared/DigitStrip";
import { ChannelLoop, channelLoopDefaults, channelLoopDuration } from "./channel/ChannelLoop";

// One composition per technique. Every clip takes `theme` (the look) and `direction` as props.
const C = Composition as React.FC<any>;
// `theme` may be a theme object or a theme name (one of the 12 in `shared/themes`): --props='{"theme":"duel"}'
const themed = (Cmp: React.FC<any>, id = "clip"): React.FC<any> => (props) => {
  const base = resolveTheme(props.theme);
  const direction = props.direction ?? "ltr";
  // the clip is drawn only when the faces of its theme are loaded, so every text measure is true from frame 0
  const ready = useThemeFonts(base, direction);
  const theme = React.useMemo(() => withFonts(base, direction), [base, direction]);
  // lining figures for every number of every clip (display: contents keeps the layout of the clip untouched)
  if (!ready) return null;
  const clip = (
    <div className={direction === "rtl" ? "rtl-clip" : undefined} style={{ display: "contents", ...LINING }}>
      {/* [harakat 08] Arabic letters join: tracking would pull every word apart, so no clip may space letters in a right to left render */}
      {direction === "rtl" ? <style>{".rtl-clip, .rtl-clip * { letter-spacing: 0 !important; }"}</style> : null}
      <Cmp {...props} theme={theme} />
    </div>
  );
  // `audit: true` draws the Instagram safe area over the clip and marks every text outside it (a check tool)
  return props.audit ? <SafeAudit id={id}>{clip}</SafeAudit> : clip;
};
const T = Object.fromEntries(Object.entries({ L01WordPunch, L02SlashFlip, L03CircleMorph, L04ProximityNumber, L05HeroObject, L06LetterBars, L07RayDonut, L08RoadJourney, L09MapPins, L10CalendarCounter, L11IconParticles, L12Acrostic }).map(([k, v]) => [k, themed(v as React.FC<any>, k.slice(0, 3))])) as Record<string, React.FC<any>>;
const size = { width: W, height: H, fps: FPS };
const dailyPlan = { theme: (defaultPlan as any).theme, direction: (defaultPlan as any).direction, lang: (defaultPlan as any).lang, parts: (defaultPlan as any).parts, end: (defaultPlan as any).end } as any;

export const Root: React.FC = () => {
  return (
    <>
      {/* the loop of the channel landing post, two sizes, theme from the live stats page */}
      <C id="ChannelLoop1x1" component={themed(ChannelLoop)} width={1080} height={1080} fps={FPS} durationInFrames={channelLoopDuration(channelLoopDefaults)} defaultProps={{ theme: statsTheme, direction: "ltr", ...channelLoopDefaults }} />
      <C id="ChannelLoop16x9" component={themed(ChannelLoop)} width={1920} height={1080} fps={FPS} durationInFrames={channelLoopDuration(channelLoopDefaults)} defaultProps={{ theme: statsTheme, direction: "ltr", ...channelLoopDefaults }} />
      {/* the first full reel: five techniques + the engine end card, in a non lab theme */}
      <C id="Reel01" component={themed(Reel01, "Reel01")} {...size} durationInFrames={reel01Duration} defaultProps={{ theme: statsAuroraTheme, direction: "ltr", ...reel01Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: reel01DurationOf(props) })} />
      {/* [harakat 08] the daily reel: plays a PLAN made by picker/pick.mjs; its length follows the plan */}
      <C id="DailyReel" component={themed(DailyReel, "DailyReel")} {...size} durationInFrames={dailyReelDuration(dailyPlan)} defaultProps={dailyPlan} calculateMetadata={({ props }: any) => ({ durationInFrames: dailyReelDuration(props) })} />
      {/* the end frame of a reel in the look of the theme (logo, the whole colour set, the Persian line) */}
      <C id="DigitStrip" component={DigitStrip} width={STRIP_W} height={STRIP_H} fps={FPS} durationInFrames={1} defaultProps={digitStripDefaults} />
      <C id="EndFrame" component={themed(EndFrame, "EndFrame")} {...size} durationInFrames={END_FRAMES} defaultProps={{ ...BASE_DEFAULTS, ...endFrameDefaults }} />
      {/* every technique: its length follows its content and the optional `frames` prop (see shared/timing.tsx) */}
      <C id="L01" component={T.L01WordPunch} {...size} durationInFrames={l01Duration(l01Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l01Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l01Duration(props) })} />
      <C id="L02" component={T.L02SlashFlip} {...size} durationInFrames={l02Duration(l02Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l02Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l02Duration(props) })} />
      <C id="L03" component={T.L03CircleMorph} {...size} durationInFrames={l03Duration(l03Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l03Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l03Duration(props) })} />
      <C id="L04" component={T.L04ProximityNumber} {...size} durationInFrames={l04Duration(l04Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l04Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l04Duration(props) })} />
      <C id="L05" component={T.L05HeroObject} {...size} durationInFrames={l05Duration(l05Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l05Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l05Duration(props) })} />
      <C id="L06" component={T.L06LetterBars} {...size} durationInFrames={l06Duration(l06Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l06Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l06Duration(props) })} />
      <C id="L07" component={T.L07RayDonut} {...size} durationInFrames={l07Duration(l07Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l07Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l07Duration(props) })} />
      <C id="L08" component={T.L08RoadJourney} {...size} durationInFrames={l08Duration(l08Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l08Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l08Duration(props) })} />
      <C id="L09" component={T.L09MapPins} {...size} durationInFrames={l09Duration(l09Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l09Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l09Duration(props) })} />
      <C id="L10" component={T.L10CalendarCounter} {...size} durationInFrames={l10Duration(l10Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l10Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l10Duration(props) })} />
      <C id="L11" component={T.L11IconParticles} {...size} durationInFrames={l11Duration(l11Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l11Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l11Duration(props) })} />
      <C id="L12" component={T.L12Acrostic} {...size} durationInFrames={l12Duration(l12Defaults as any)} defaultProps={{ ...BASE_DEFAULTS, ...l12Defaults }} calculateMetadata={({ props }: any) => ({ durationInFrames: l12Duration(props) })} />
    </>
  );
};
