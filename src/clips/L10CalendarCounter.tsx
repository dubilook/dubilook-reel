import React, { useMemo } from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { BaseProps, W, dirSign } from "../shared/props";
import { E, Grain, lerp, prog, rgba } from "../shared/util";

// L10 · Calendar tear off, then a frosted glass day counter.
// Part 1: a tear off calendar in 3D. Pages rip away faster and faster from the start date to the
// end date. Part 2: a frosted glass tile counts the same days from 0, a slider follows, the glow grows.

export type L10Props = BaseProps & {
  title: string;
  /** ISO date the count starts on */
  startDate: string;
  days: number;
  months: string[];
  weekdays: string[];
  dayLabel: string;
  doneLine: string;
  paperTexture: string;
};

export const l10Defaults: Omit<L10Props, keyof BaseProps> = {
  title: "90 DAYS NOTICE",
  startDate: "2026-10-01",
  days: 90,
  months: ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"],
  weekdays: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"],
  dayLabel: "DAY",
  doneLine: "Now the rent may change.",
  paperTexture: "assets/overlays/patterns-23.png",
};

export const L10_FRAMES = 366;

const TEAR0 = 34;
const TEAR1 = 176;
const PART2 = 196;
const TEAR_LEN = 11;

const Page: React.FC<{ date: Date; p: L10Props; shade?: number }> = ({ date, p, shade = 0 }) => (
  <div style={{ position: "absolute", inset: 0, background: "#fbfaf7", borderRadius: 14, overflow: "hidden", boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.08)" }}>
    <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${staticFile(p.paperTexture)})`, backgroundSize: "360px", opacity: 0.35, mixBlendMode: "multiply" }} />
    <div style={{ height: 132, background: p.palette.accent, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: p.fonts.condensed, fontWeight: 700, fontSize: 72, letterSpacing: "0.16em", color: p.palette.ink }}>
      {p.months[date.getUTCMonth()]}
    </div>
    <div style={{ textAlign: "center", fontFamily: p.fonts.display, fontSize: 380, lineHeight: 1.04, color: p.palette.ink, marginTop: 6 }}>{date.getUTCDate()}</div>
    <div style={{ textAlign: "center", fontFamily: p.fonts.condensed, fontWeight: 600, fontSize: 54, letterSpacing: "0.3em", color: rgba(p.palette.ink, 0.5), marginTop: -8 }}>{p.weekdays[date.getUTCDay()]}</div>
    {/* two punch holes at the binding */}
    {[150, 410].map((x) => (
      <div key={x} style={{ position: "absolute", left: x - 14, top: 22, width: 28, height: 28, borderRadius: "50%", background: rgba(p.palette.ink, 0.75) }} />
    ))}
    <div style={{ position: "absolute", inset: 0, background: "#000", opacity: shade }} />
  </div>
);

export const L10CalendarCounter: React.FC<L10Props> = (p) => {
  const { palette, fonts, direction, title, startDate, days, dayLabel, doneLine } = p;
  const f = useCurrentFrame();
  const s = dirSign(direction);
  const start = useMemo(() => new Date(startDate + "T00:00:00Z"), [startDate]);
  const dateOf = (n: number) => new Date(start.getTime() + n * 86400000);

  // which day is on top at each frame: slow at first, then faster and faster, easing at the end
  const dayAt = (fr: number) => Math.floor(days * prog(fr, TEAR0, TEAR1, (t) => (t < 0.85 ? Math.pow(t / 0.85, 2.6) * 0.9 : 0.9 + 0.1 * (1 - Math.pow(1 - (t - 0.85) / 0.15, 2)))) + 0.0001);
  const today = Math.min(days, dayAt(f));
  // pages still in the air: every day that left the block during the last TEAR_LEN frames
  const flying: { day: number; age: number }[] = [];
  for (let back = 0; back < TEAR_LEN; back++) {
    const fr = f - back;
    if (fr < TEAR0) break;
    const d1 = Math.min(days, dayAt(fr));
    const d0 = Math.min(days, dayAt(fr - 1));
    if (d1 > d0) flying.push({ day: d0, age: back });
  }
  const shown = flying.slice(0, 5);

  const stack = Math.max(3, Math.round(18 * (1 - (today / days) * 0.75)));
  const calIn = prog(f, 0, 30, E.outQuint);
  const calOut = prog(f, PART2 - 14, PART2 + 12, E.in);
  const part2 = f >= PART2 - 6;

  // part 2
  const COUNT0 = PART2 + 26;
  const COUNT1 = PART2 + 120;
  const cp = prog(f, COUNT0, COUNT1, E.inOut);
  const n = Math.round(days * cp);
  const tileIn = prog(f, PART2 + 2, PART2 + 34, E.back);
  const done = prog(f, COUNT1, COUNT1 + 18, E.outQuint);
  const TILE_W = 600;
  const TILE_H = 640;
  const TY = 520;
  const glowX = lerp(W / 2 - 150 * s, W / 2 + 150 * s, cp) + Math.sin(f / 15) * 30;

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 40% at 50% 58%, ${rgba(palette.accent, 0.2)}, ${rgba(palette.accent, 0)} 70%)`, opacity: 1 - calOut }} />

      {/* ---------- part 1: the calendar ---------- */}
      {calOut < 1 ? (
        <>
          <div style={{ position: "absolute", top: 180, left: 84, right: 84, opacity: prog(f, 8, 26) * (1 - calOut), transform: `translateY(${(1 - prog(f, 8, 30, E.outQuint)) * -30}px)` }}>
            <div style={{ fontFamily: fonts.display, fontSize: 150, lineHeight: 1, color: palette.paper }}>{title}</div>
            <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 48, marginTop: 20, color: palette.paperDim }}>
              {dayLabel.toLowerCase()} <span style={{ color: palette.accent, fontWeight: 800 }}>{today}</span> of {days}
            </div>
          </div>
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1920, perspective: 2200, perspectiveOrigin: "50% 40%" }}>
            <div
              style={{
                position: "absolute",
                left: W / 2 - 280,
                top: 900,
                width: 560,
                height: 660,
                transformStyle: "preserve-3d",
                transform: `translateY(${(1 - calIn) * 500 + calOut * 900}px) rotateX(${lerp(72, 50, calIn)}deg) rotateZ(${s * lerp(-60, -22, calIn)}deg) scale(${lerp(0.95, 1.14, calIn) * (1 - calOut * 0.4)})`,
                opacity: Math.min(1, calIn * 2) * (1 - calOut),
              }}
            >
              {/* the block: a stack of pages, thinner as the days go */}
              {Array.from({ length: stack }, (_, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: i % 2 ? "#e9e5dc" : "#cdc7bb",
                    borderRadius: 14,
                    transform: `translateZ(${-(stack - i) * 7}px)`,
                    boxShadow: i === 0 ? "0 0 90px 30px rgba(0,0,0,0.55)" : undefined,
                  }}
                />
              ))}
              {/* the page on top */}
              <div style={{ position: "absolute", inset: 0, transform: "translateZ(0px)" }}>
                <Page date={dateOf(today)} p={p} />
              </div>
              {/* pages in the air: they hinge at the binding, lift, and blow away */}
              {shown
                .slice()
                .reverse()
                .map((fl) => {
                  const u = (fl.age + 1) / TEAR_LEN;
                  return (
                    <div
                      key={fl.day}
                      style={{
                        position: "absolute",
                        inset: 0,
                        transformOrigin: "50% 0%",
                        transform: `translateZ(${4 + u * 420}px) translateY(${-u * u * 620}px) translateX(${s * u * 240}px) rotateX(${-u * 118}deg) rotateZ(${s * u * 26}deg)`,
                        opacity: 1 - Math.max(0, (u - 0.6) / 0.4),
                      }}
                    >
                      <Page date={dateOf(fl.day)} p={p} shade={u * 0.25} />
                    </div>
                  );
                })}
            </div>
          </div>
        </>
      ) : null}

      {/* ---------- part 2: the glass counter ---------- */}
      {part2 ? (
        <>
          {/* the glow behind the glass: it travels and grows with the count */}
          <div
            style={{
              position: "absolute",
              left: glowX - 420,
              top: TY + TILE_H / 2 - 420,
              width: 840,
              height: 840,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${rgba(palette.accent, 0.95)} 0%, ${rgba(palette.accent, 0.45)} 34%, ${rgba(palette.accent, 0)} 68%)`,
              filter: "blur(30px)",
              opacity: tileIn * (0.45 + 0.55 * cp),
              transform: `scale(${0.6 + cp * 0.5 + done * 0.15})`,
            }}
          />
          <div style={{ position: "absolute", left: W / 2 + 120 * s - 130, top: TY - 40, width: 260, height: 260, borderRadius: "50%", background: palette.paper, filter: "blur(60px)", opacity: 0.35 * tileIn * cp }} />

          {/* ticks above the tile, the pointer walks along them */}
          <div style={{ position: "absolute", left: W / 2 - TILE_W / 2, top: TY - 120, width: TILE_W, height: 70, opacity: tileIn }}>
            {Array.from({ length: 31 }, (_, i) => {
              const x = (i / 30) * TILE_W;
              const xx = s === 1 ? x : TILE_W - x;
              const passed = i / 30 <= cp + 0.001;
              return <div key={i} style={{ position: "absolute", left: xx - 2, bottom: 0, width: 4, height: i % 10 === 0 ? 46 : i % 5 === 0 ? 32 : 20, background: passed ? palette.accent : rgba(palette.paper, 0.3), borderRadius: 2 }} />;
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

          {/* the frosted glass tile */}
          <div
            style={{
              position: "absolute",
              left: W / 2 - TILE_W / 2,
              top: TY,
              width: TILE_W,
              height: TILE_H,
              borderRadius: 110,
              background: "linear-gradient(160deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.12) 45%, rgba(255,255,255,0.2) 100%)",
              backdropFilter: "blur(38px) saturate(1.3)",
              WebkitBackdropFilter: "blur(38px) saturate(1.3)",
              boxShadow: "inset 0 3px 0 rgba(255,255,255,0.65), inset 0 -3px 0 rgba(255,255,255,0.14), inset 0 0 0 2px rgba(255,255,255,0.22), 0 60px 90px rgba(0,0,0,0.45)",
              transform: `scale(${lerp(0.4, 1, tileIn) * (1 + Math.sin(done * Math.PI) * 0.06)}) rotate(${(1 - tileIn) * 10 * s}deg)`,
              opacity: Math.min(1, tileIn * 1.5),
              overflow: "hidden",
            }}
          >
            <div style={{ position: "absolute", left: -80, top: -200, width: 800, height: 380, background: "linear-gradient(180deg, rgba(255,255,255,0.3), rgba(255,255,255,0))", transform: "rotate(-12deg)" }} />
            <div style={{ position: "absolute", top: 64, left: 70, right: 70, textAlign: s === 1 ? "left" : "right", fontFamily: fonts.condensed, fontWeight: 700, fontSize: 68, letterSpacing: "0.14em", color: rgba("#ffffff", 0.82) }}>{dayLabel}</div>
            <div
              style={{
                position: "absolute",
                top: 130,
                left: 0,
                right: 0,
                textAlign: "center",
                fontFamily: fonts.display,
                fontSize: 400,
                lineHeight: 1.1,
                color: "#ffffff",
                textShadow: `0 0 60px ${rgba("#ffffff", 0.55)}`,
                direction: "ltr",
              }}
            >
              {n}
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
              borderRadius: 42,
              background: "linear-gradient(180deg, rgba(255,255,255,0.2), rgba(255,255,255,0.08))",
              boxShadow: "inset 0 2px 0 rgba(255,255,255,0.4), inset 0 0 0 2px rgba(255,255,255,0.14)",
              opacity: tileIn,
              transform: `translateY(${(1 - tileIn) * 80}px)`,
            }}
          >
            <div style={{ position: "absolute", top: 12, bottom: 12, [s === 1 ? "left" : "right"]: 12, width: 60 + cp * (TILE_W - 84), borderRadius: 30, background: `linear-gradient(90deg, ${rgba(palette.accent, 0.25)}, ${palette.accent})`, transform: s === 1 ? undefined : "scaleX(-1)" }} />
            <div
              style={{
                position: "absolute",
                top: 8,
                [s === 1 ? "left" : "right"]: 8 + cp * (TILE_W - 84),
                width: 68,
                height: 68,
                borderRadius: "50%",
                background: "radial-gradient(circle at 35% 30%, #ffffff, #d9d5cd)",
                boxShadow: `0 0 34px ${rgba(palette.accent, 0.9)}, 0 6px 14px rgba(0,0,0,0.4)`,
              }}
            />
          </div>

          <div style={{ position: "absolute", top: TY + TILE_H + 230, left: 60, right: 60, textAlign: "center", opacity: done, transform: `translateY(${(1 - done) * 40}px)` }}>
            <div style={{ fontFamily: fonts.display, fontSize: 104, lineHeight: 1.05, color: palette.paper }}>{doneLine}</div>
          </div>
          <div style={{ position: "absolute", top: 190, left: 84, right: 84, textAlign: "center", opacity: tileIn }}>
            <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 60, letterSpacing: "0.3em", color: palette.paperDim }}>{title}</div>
          </div>
        </>
      ) : null}
      <Grain opacity={0.07} />
    </AbsoluteFill>
  );
};
