import { colourOn, gradCss, gradOn, gradStops, gradText, isV2, ratio, setOf, solidGround, textOn, ThemeV2 } from "../shared/v2";
import { fitLine, fitLines } from "../shared/fitLine";
import { CUT_GUARD, Timing, durationOf, rangeOf, read, rtlOf, timed } from "../shared/timing";
import { Digits, widestDigits } from "../shared/Digits";
import React, { useMemo } from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { BaseProps, RAIL_X, SAFE, Theme, W, dirSign } from "../shared/props";
import { E, Grain, lerp, mix, prog, rad, rgba } from "../shared/util";

// L10 · Calendar page turn, then a frosted glass day counter.
// Part 1: a block calendar in 3D. ONE page turns at a time: it lifts at the binding, swings up and
// away with an eased 3D turn and lays a shadow on the page under it. The dates jump further with
// every turn, from the start date to the end date. No stacked copies, nothing flickers.
// Part 2: a glass tile counts the same days from 0 and a slider follows. The glow lives INSIDE the
// tile (and as a tight halo right behind it), so the eye stays on the number.

export type L10Props = BaseProps & {
  title: string;
  /** ISO date the count starts on */
  startDate: string;
  days: number;
  months: string[];
  weekdays: string[];
  dayLabel: string;
  doneLine: string;
  /** how many page turns carry the calendar from day 0 to the last day */
  turns: number;
  /** the word between the running day and the total under the title ("day 12 of 90") */
  ofWord?: string;
  /** target length in frames; the count on the glass tile and the last hold stretch or shrink to meet it */
  frames?: number;
};

export const l10Defaults: Omit<L10Props, keyof BaseProps> = {
  title: "90 DAYS NOTICE",
  startDate: "2026-10-01",
  days: 90,
  months: ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"],
  weekdays: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"],
  dayLabel: "DAY",
  doneLine: "Now the rent may change.",
  turns: 12,
  ofWord: "of",
};

const TEAR0 = 34;
const PW = 560; // page width
const PH = 660;

/** the days shown on the pages: they jump further with every turn and end exactly on `days` */
const daySteps = (days: number, turns: number) => {
  const out = [0];
  for (let k = 1; k <= turns; k++) {
    const raw = Math.round(days * Math.pow(k / turns, 1.9));
    out.push(Math.min(days, Math.max(out[k - 1] + 1, raw)));
  }
  out[turns] = days;
  return out;
};
/** frames each turn takes: unhurried at both ends, quicker in the middle */
const turnFrames = (turns: number) => Array.from({ length: turns }, (_, k) => Math.round(15 - 5 * Math.sin((Math.PI * (k + 0.5)) / turns)));
/** 2 to 20 page turns, and never more turns than days */
const turnsOf = (p: Pick<L10Props, "turns" | "days">) => Math.max(1, Math.min(20, Math.max(2, Math.round(p.turns)), Math.max(1, Math.round(p.days))));
/** the clock follows the page turns: part 2 (the glass counter) starts when the last page has turned */
const clock = (p: Pick<L10Props, "turns" | "days">) => {
  const PART2 = TEAR0 + turnFrames(turnsOf(p)).reduce((a, b) => a + b, 0) + 22;
  return { PART2, COUNT0: PART2 + 26, COUNT1: PART2 + 120, natural: PART2 + 170 };
};
/** natural clock: 12.2 s for twelve page turns. Elastic: the count on the glass tile, and the hold on the closing line. */
export const l10Timing = (p: Pick<L10Props, "turns" | "days" | "frames">): Timing => {
  const c = clock(p);
  const rtl = rtlOf(p);
  const q = p as Partial<L10Props>;
  return {
    natural: c.natural,
    elastic: [[c.COUNT0 + 6, c.COUNT1 - 6], [c.COUNT1 + 22, c.natural]],
    stretch: 2.6,
    squeeze: 0.5,
    // [harakat 09] the title over the calendar while the pages turn; then the finished count with its line
    reads: [read([q.title], 30, c.PART2 - 14, { rtl }), read([String(p.days), q.dayLabel, q.doneLine, q.title], c.COUNT1 + 18, c.natural - CUT_GUARD, { rtl, figure: true })],
  };
};
export const l10Duration = durationOf(l10Timing);
export const l10Range = rangeOf(l10Timing);
export const L10_FRAMES = clock(l10Defaults).natural;

const Page: React.FC<{ date: Date; p: L10Props; theme: Theme; shade?: number; back?: boolean; tone?: number }> = ({ date, p, theme, shade = 0, back, tone = 0 }) => {
  const { palette, fonts } = theme;
  // rang-05 proposal: with a v2 theme every page takes the next colour of the set: header in the colour, sheet in its lightest tint
  const v2 = isV2(theme);
  const SET = setOf(theme);
  const pc = SET[tone % SET.length];
  const tn = (theme as ThemeV2).tones?.[pc];
  const sheet = v2 ? (tn ? tn[0] : mix(pc, "#FFFFFF", 0.82)) : mix(palette.paper, palette.highlight, 0.6);
  const headBg = v2 ? pc : palette.accent;
  const headFg = v2 ? textOn(theme, solidGround(pc), 3) : palette.ink;
  const dayFg = v2 ? (tn && ratio(tn[4], sheet) >= 4.5 ? tn[4] : textOn(theme, solidGround(sheet), 4.5)) : palette.ink;
  return (
    <div style={{ position: "absolute", inset: 0, background: sheet, borderRadius: rad(theme, 14), overflow: "hidden", boxShadow: `inset 0 0 0 1px ${rgba(palette.shadow, 0.08)}` }}>
      {theme.texture ? <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${staticFile(theme.texture)})`, backgroundSize: "360px", opacity: 0.35, mixBlendMode: "multiply" }} /> : null}
      {back ? null : (
        <>
          <div style={{ height: 132, background: headBg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fonts.condensed, fontWeight: 700, fontSize: 62, letterSpacing: "0.14em", color: headFg }}>
            {p.months[date.getUTCMonth()]}
          </div>
          <div style={{ textAlign: "center", fontFamily: fonts.display, fontSize: 380, lineHeight: 1.04, color: dayFg, marginTop: 6 }}>{date.getUTCDate()}</div>
          <div style={{ textAlign: "center", fontFamily: fonts.condensed, fontWeight: 600, fontSize: 54, letterSpacing: "0.3em", color: v2 ? rgba(dayFg, 0.62) : rgba(palette.ink, 0.5), marginTop: -8 }}>{p.weekdays[date.getUTCDay()]}</div>
        </>
      )}
      {/* two binding holes, far out at the sides, clear of the month name, in their own colour */}
      {[44, PW - 44].map((x) => (
        <div
          key={x}
          style={{
            position: "absolute",
            left: x - 15,
            top: 51,
            width: 30,
            height: 30,
            borderRadius: "50%",
            background: mix(palette.accentDeep, palette.shadow, 0.55),
            boxShadow: `inset 0 3px 4px ${rgba(palette.shadow, 0.6)}, 0 0 0 4px ${rgba(palette.highlight, 0.5)}`,
          }}
        />
      ))}
      <div style={{ position: "absolute", inset: 0, background: palette.shadow, opacity: shade }} />
    </div>
  );
};

const L10Clip: React.FC<L10Props> = (p) => {
  const { theme, direction, title, startDate, days, dayLabel, doneLine, ofWord = "of" } = p;
  const turns = turnsOf(p);
  const { PART2, COUNT0, COUNT1 } = clock(p);
  const { palette, fonts } = theme;
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const start = useMemo(() => new Date(startDate + "T00:00:00Z"), [startDate]);
  const dateOf = (n: number) => new Date(start.getTime() + n * 86400000);
  const steps = useMemo(() => daySteps(days, turns), [days, turns]);
  const lens = useMemo(() => turnFrames(turns), [turns]);

  // which turn is running, and how far (0..1). Exactly one page moves at any time.
  let k = turns; // index of the turn in progress; `turns` = all done
  let u = 0;
  let t0 = TEAR0;
  for (let i = 0; i < turns; i++) {
    if (f < t0 + lens[i]) {
      k = i;
      u = Math.max(0, (f - t0) / lens[i]);
      break;
    }
    t0 += lens[i];
  }
  const turning = k < turns && f >= TEAR0;
  const under = turning ? steps[k + 1] : steps[Math.min(k, turns)]; // the page lying on top of the block
  const flying = turning ? steps[k] : -1; // the page in the air
  const e = E.inOut(u);
  const today = turning ? Math.round(lerp(steps[k], steps[k + 1], prog(u, 0.25, 0.9, E.inOut))) : f < TEAR0 ? 0 : days;

  const stack = Math.max(3, Math.round(16 * (1 - (Math.min(k, turns) / turns) * 0.75)));
  const calIn = prog(f, 0, 30, E.outQuint);
  const calOut = prog(f, PART2 - 14, PART2 + 12, E.in);
  const part2 = f >= PART2 - 6;

  // part 2
  const cp = prog(f, COUNT0, COUNT1, E.inOut);
  const n = Math.round(days * cp);
  const tileIn = prog(f, PART2 + 2, PART2 + 34, E.back);
  const done = prog(f, COUNT1, COUNT1 + 18, E.outQuint);
  const TILE_W = 640;
  // rang-05 proposal: counter glow and slider through the whole set, the number in the number gradient
  const v2 = isV2(theme);
  const SET = setOf(theme);
  const heroS = v2 ? gradStops(theme, "hero") ?? SET.slice(0, 3) : null;
  const tileBase = mix(palette.inkSoft, palette.ink, 0.3);
  const numS = v2 ? gradOn(theme, "number", solidGround(tileBase), 3) : null;
  // Instagram safe area [owner 8 Dec 2026]: the title, the tile, the slider and the closing line all end above y 1500,
  // and the closing line stays left of the button rail (x 930)
  const TILE_H = 600;
  const TY = 460;
  const doneSize = fitLines(doneLine, fonts.display, 104, 2 * RAIL_X - W, 2, 400, 54);
  const hl = palette.highlight;

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 40% at 50% 58%, ${rgba(palette.accent, 0.2)}, ${rgba(palette.accent, 0)} 70%)`, opacity: 1 - calOut }} />

      {/* ---------- part 1: the calendar ---------- */}
      {calOut < 1 ? (
        <>
          <div style={{ position: "absolute", zIndex: 5, top: 250, left: SAFE + 20, right: SAFE + 20, opacity: prog(f, 8, 26) * (1 - calOut), transform: `translateY(${(1 - prog(f, 8, 30, E.outQuint)) * -30}px)` }}>
            <div style={{ fontFamily: fonts.display, fontSize: fitLine(title, fonts.display, 150, 1080 - 2 * (SAFE + 20)), lineHeight: 1, whiteSpace: "nowrap", color: palette.paper }}>{title}</div>
            <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 48, marginTop: 20, color: palette.paperDim }}>
              {dayLabel.toLowerCase()} <span style={{ color: v2 ? colourOn(theme, solidGround(palette.ink), 1, 4.5) : palette.accent, fontWeight: 800 }}><Digits text={today} family={fonts.text} weight={800} /></span> {ofWord} {days}
            </div>
          </div>
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1920, perspective: 2200, perspectiveOrigin: "50% 40%" }}>
            <div
              style={{
                position: "absolute",
                left: W / 2 - PW / 2,
                top: 850, // high enough for the lowest word of a page (the weekday) to stay above y 1500
                width: PW,
                height: PH,
                transformStyle: "preserve-3d",
                transform: `translateY(${(1 - calIn) * 500 + calOut * 300}px) rotateX(${lerp(72, 50, calIn)}deg) rotateZ(${s * lerp(-60, -22, calIn)}deg) scale(${lerp(0.95, 1.05, calIn) * (1 - calOut * 0.4)})`,
                // the block sinks a little and is gone before its dates could pass the lower safe line
                opacity: Math.min(1, calIn * 2) * (1 - Math.min(1, calOut * 1.8)),
              }}
            >
              {/* the block: a stack of pages, thinner as the days go */}
              {Array.from({ length: stack }, (_, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: mix(palette.paper, palette.ink, i % 2 ? 0.07 : 0.2),
                    borderRadius: rad(theme, 14),
                    transform: `translateZ(${-(stack - i) * 7}px)`,
                    boxShadow: i === 0 ? `0 0 90px 30px ${rgba(palette.shadow, 0.55)}` : undefined,
                  }}
                />
              ))}
              {/* the page lying on the block, with the shadow of the page that is turning above it */}
              <div style={{ position: "absolute", inset: 0, transform: "translateZ(0px)" }}>
                <Page date={dateOf(under)} p={p} theme={theme} tone={turning ? k + 1 : Math.min(k, turns)} />
                {turning ? (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: rad(theme, 14),
                      background: `linear-gradient(180deg, ${rgba(palette.shadow, 0.5)} 0%, ${rgba(palette.shadow, 0.16)} ${lerp(100, 30, e)}%, ${rgba(palette.shadow, 0)} 100%)`,
                      opacity: (1 - e) * 0.85,
                    }}
                  />
                ) : null}
              </div>
              {/* the ONE page in the air: hinged at the binding, it swings up and over with an eased turn */}
              {turning ? (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    transformOrigin: "50% 0%",
                    transformStyle: "preserve-3d",
                    transform: `translateZ(${3 + Math.sin(e * Math.PI) * 26}px) rotateX(${lerp(0, 168, e)}deg)`,
                    // the page fades while it falls back behind the block, so it never covers the heading
                    opacity: 1 - prog(e, 0.56, 0.9, (x) => x),
                  }}
                >
                  {/* front: the old date. back: plain paper. Only one of them faces the camera. */}
                  <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden" }}>
                    <Page date={dateOf(flying)} p={p} theme={theme} shade={Math.sin(e * Math.PI) * 0.18} tone={k} />
                  </div>
                  <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}>
                    <Page date={dateOf(flying)} p={p} theme={theme} shade={0.1 + e * 0.12} back tone={k} />
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </>
      ) : null}

      {/* ---------- part 2: the glass counter ---------- */}
      {part2 ? (
        <>
          {/* ticks above the tile, the pointer walks along them. No glow reaches them. */}
          <div style={{ position: "absolute", left: W / 2 - TILE_W / 2, top: TY - 120, width: TILE_W, height: 70, opacity: tileIn }}>
            {Array.from({ length: 31 }, (_, i) => {
              const x = (i / 30) * TILE_W;
              const xx = s === 1 ? x : TILE_W - x;
              const passed = i / 30 <= cp + 0.001;
              return <div key={i} style={{ position: "absolute", left: xx - 2, bottom: 0, width: 4, height: i % 10 === 0 ? 46 : i % 5 === 0 ? 32 : 20, background: passed ? (v2 ? SET[Math.floor(i / 10) % SET.length] : palette.accent) : rgba(palette.paper, 0.3), borderRadius: 2 }} />;
            })}
            <div
              style={{
                position: "absolute",
                left: (s === 1 ? cp : 1 - cp) * TILE_W - 16,
                top: -8,
                width: 0,
                height: 0,
                borderLeft: "16px solid transparent",
                borderRight: "16px solid transparent",
                borderTop: `24px solid ${palette.paper}`,
              }}
            />
          </div>

          {/* the glass tile. Its light is inside it: a glow that travels behind the number and grows with the count. */}
          <div
            style={{
              position: "absolute",
              left: W / 2 - TILE_W / 2,
              top: TY,
              width: TILE_W,
              height: TILE_H,
              borderRadius: rad(theme, 110),
              background: mix(palette.inkSoft, palette.ink, 0.3),
              boxShadow: `0 0 ${50 + cp * 30}px ${rgba(palette.accent, 0.12 + 0.2 * cp)}, 0 50px 80px ${rgba(palette.shadow, 0.5)}`,
              transform: `scale(${lerp(0.4, 1, tileIn) * (1 + Math.sin(done * Math.PI) * 0.06)}) rotate(${(1 - tileIn) * 10 * s}deg)`,
              opacity: Math.min(1, tileIn * 1.5),
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: lerp(TILE_W * 0.3, TILE_W * 0.7, s === 1 ? cp : 1 - cp) - 330 + Math.sin(f / 15) * 24,
                top: TILE_H * 0.56 - 330,
                width: 660,
                height: 660,
                borderRadius: "50%",
                background: v2
                  ? `conic-gradient(from ${f * 2}deg, ${[...SET, SET[0]].join(", ")})`
                  : `radial-gradient(circle, ${rgba(palette.accent, 0.95)} 0%, ${rgba(palette.accent, 0.5)} 36%, ${rgba(palette.accent, 0)} 70%)`,
                filter: v2 ? "blur(70px)" : "blur(24px)",
                ...(v2 ? { WebkitMaskImage: "radial-gradient(circle, #000 30%, transparent 70%)" } : {}),
                opacity: 0.35 + 0.65 * cp,
                transform: `scale(${0.55 + cp * 0.55 + done * 0.12})`,
              }}
            />
            {/* the glass itself: a milky sheet, a sheen, bright edges */}
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(160deg, ${rgba(hl, 0.26)} 0%, ${rgba(hl, 0.07)} 45%, ${rgba(hl, 0.14)} 100%)` }} />
            <div style={{ position: "absolute", left: -80, top: -200, width: 860, height: 380, background: `linear-gradient(180deg, ${rgba(hl, 0.26)}, ${rgba(hl, 0)})`, transform: "rotate(-12deg)" }} />
            <div style={{ position: "absolute", inset: 0, borderRadius: rad(theme, 110), boxShadow: `inset 0 3px 0 ${rgba(hl, 0.6)}, inset 0 -3px 0 ${rgba(hl, 0.14)}, inset 0 0 0 2px ${rgba(hl, 0.2)}` }} />
            <div style={{ position: "absolute", top: 64, left: 74, right: 74, textAlign: s === 1 ? "left" : "right", fontFamily: fonts.condensed, fontWeight: 700, fontSize: 68, letterSpacing: "0.14em", color: rgba(hl, 0.82) }}>{dayLabel}</div>
            <div
              style={{
                position: "absolute",
                top: 128,
                left: 0,
                right: 0,
                textAlign: "center",
                fontFamily: fonts.display,
                fontSize: fitLine(widestDigits(String(days), fonts.display), fonts.display, 380, TILE_W - 110),
                lineHeight: 1.1,
                ...(numS ? { ...gradText(numS, 100), filter: `drop-shadow(0 0 26px ${rgba(hl, 0.35)})` } : { color: hl, textShadow: `0 0 50px ${rgba(hl, 0.5)}` }),
                direction: "ltr",
              }}
            >
              <Digits text={n} family={fonts.display} />
            </div>
          </div>

          {/* the slider under the tile */}
          <div
            style={{
              position: "absolute",
              left: W / 2 - TILE_W / 2,
              top: TY + TILE_H + 60,
              width: TILE_W,
              height: 84,
              borderRadius: rad(theme, 42),
              background: `linear-gradient(180deg, ${rgba(hl, 0.2)}, ${rgba(hl, 0.08)})`,
              boxShadow: `inset 0 2px 0 ${rgba(hl, 0.4)}, inset 0 0 0 2px ${rgba(hl, 0.14)}`,
              opacity: tileIn,
              transform: `translateY(${(1 - tileIn) * 80}px)`,
            }}
          >
            <div style={{ position: "absolute", top: 12, bottom: 12, [s === 1 ? "left" : "right"]: 12, width: 60 + cp * (TILE_W - 84), borderRadius: rad(theme, 30), background: heroS ? gradCss(heroS) : `linear-gradient(90deg, ${rgba(palette.accent, 0.25)}, ${palette.accent})`, transform: s === 1 ? undefined : "scaleX(-1)" }} />
            <div
              style={{
                position: "absolute",
                top: 8,
                [s === 1 ? "left" : "right"]: 8 + cp * (TILE_W - 84),
                width: 68,
                height: 68,
                borderRadius: "50%",
                background: `radial-gradient(circle at 35% 30%, ${hl}, ${mix(hl, palette.ink, 0.18)})`,
                boxShadow: `0 0 14px ${rgba(heroS ? heroS[heroS.length - 1] : palette.accent, 0.7)}, 0 6px 14px ${rgba(palette.shadow, 0.4)}`,
              }}
            />
          </div>

          <div style={{ position: "absolute", top: TY + TILE_H + 60 + 84 + 46, left: W - RAIL_X, right: W - RAIL_X, textAlign: "center", opacity: done, transform: `translateY(${(1 - done) * 40}px)` }}>
            <div style={{ fontFamily: fonts.display, fontSize: doneSize, lineHeight: 1.05, color: palette.paper }}>{doneLine}</div>
          </div>
          <div style={{ position: "absolute", top: 250, left: SAFE + 20, right: SAFE + 20, textAlign: "center", opacity: tileIn }}>
            <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: fitLine(title, fonts.condensed, 60, W - 2 * (SAFE + 20) - 40, 700, 0.3), whiteSpace: "nowrap", marginRight: "-0.3em", letterSpacing: "0.3em", color: palette.paperDim }}>{title}</div>
          </div>
        </>
      ) : null}
      <Grain theme={theme} opacity={0.07} />
    </AbsoluteFill>
  );
};

export const L10CalendarCounter = timed(L10Clip, l10Timing);
