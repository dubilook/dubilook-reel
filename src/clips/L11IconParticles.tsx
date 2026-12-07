import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BANK_ICONS, ICON_TRANSFORM } from "../shared/bankIcons";
import { BaseProps, H, W, dirSign } from "../shared/props";
import { E, Grain, prog, rgba, rnd } from "../shared/util";

// L11 · Related element particle background.
// Small glowing line icons of real estate things (keys, buildings, coins, locks, pins) draw
// themselves, multiply into smaller copies, and fade. It loops without a seam and is meant to sit
// behind text, so a sample title is shown on top.

export type L11Props = BaseProps & {
  /** names from BANK_ICONS, plus "pin" */
  icons: string[];
  count: number;
  /** loop length in frames: frame 0 equals frame loopFrames */
  loopFrames: number;
  /** sample text to prove the background works behind a title. Empty array hides it. */
  title: string[];
  kicker: string;
};

export const l11Defaults: Omit<L11Props, keyof BaseProps> = {
  icons: ["key", "building", "pin", "coin", "house", "lock", "key", "building", "pin", "chart"],
  count: 30,
  loopFrames: 300,
  title: ["DUBAI", "MARKET", "THIS WEEK"],
  kicker: "LOOPING BACKGROUND",
};

// the one icon the bank set has no piece for: a plain map pin, simple geometry
const PIN = {
  viewBox: "0 0 100 100",
  paths: ["M50 90 C 30 62, 22 50, 22 38 A 28 28 0 1 1 78 38 C 78 50, 70 62, 50 90 Z", "M50 27 A 11 11 0 1 0 50.01 27 Z"],
  transform: undefined as string | undefined,
};

const Icon: React.FC<{ name: string; size: number; draw: number; colour: string; width: number }> = ({ name, size, draw, colour, width }) => {
  const ic = name === "pin" ? PIN : { ...BANK_ICONS[name], transform: ICON_TRANSFORM };
  if (!ic) return null;
  return (
    <svg width={size} height={size} viewBox={ic.viewBox} style={{ overflow: "visible" }}>
      <g transform={ic.transform}>
        {/* glow without a CSS filter: two wide soft strokes under the crisp line (filters made the render 10x slower) */}
        {[
          { w: width * 5, o: 0.1 },
          { w: width * 2.4, o: 0.22 },
          { w: width, o: 1 },
        ].map((layer, li) =>
          ic.paths.map((d, i) => (
            <path
              key={`${li}-${i}`}
              d={d}
              fill="none"
              stroke={colour}
              strokeOpacity={layer.o}
              strokeWidth={layer.w}
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - draw}
            />
          )),
        )}
      </g>
    </svg>
  );
};

export const L11IconParticles: React.FC<L11Props> = ({ palette, fonts, direction, icons, count, loopFrames, title, kicker }) => {
  const f = useCurrentFrame();
  const s = dirSign(direction);

  const particles = Array.from({ length: count }, (_, i) => {
    const life = 120 + Math.floor(rnd(i, 1) * 70); // frames this icon lives
    const offset = Math.floor(rnd(i, 2) * loopFrames);
    const t = (((f + offset) % loopFrames) + loopFrames) % loopFrames; // seamless: only depends on f mod loop
    const depth = rnd(i, 3); // 0 far .. 1 near
    const size = 70 + depth * 130;
    // keep the middle band a little calmer, where a title sits
    let y = rnd(i, 5) * H;
    if (y > 620 && y < 1250 && rnd(i, 6) < 0.6) y = y < 935 ? y - 420 : y + 420;
    const x0 = rnd(i, 4) * W;
    const x = s === 1 ? x0 : W - x0;
    const name = icons[i % icons.length];
    return { i, life, t, depth, size, x, y, name, rot: (rnd(i, 7) - 0.5) * 40 };
  });

  const layer = (near: boolean) =>
    particles
      .filter((p) => p.depth > 0.5 === near && p.t < p.life)
      .map((p) => {
        const u = p.t / p.life;
        const draw = prog(p.t, 0, 26, E.inOut);
        const fade = 1 - prog(p.t, p.life - 30, p.life, E.in);
        const flicker = 0.82 + 0.18 * Math.sin(p.t / 2.3 + p.i);
        const drift = { x: s * (u - 0.5) * 50 * (0.4 + p.depth), y: -(u - 0.5) * 70 * (0.4 + p.depth) };
        // multiply: at 38% of its life two smaller copies split off and travel away
        const splitAt = p.life * 0.38;
        const kids = [0, 1].map((k) => {
          const kt = p.t - splitAt - k * 9;
          const ang = rnd(p.i, 20 + k) * Math.PI * 2;
          const dist = (0.9 + rnd(p.i, 30 + k) * 0.9) * p.size * prog(kt, 0, 34, E.outQuint);
          return { on: kt > 0, draw: prog(kt, 0, 22, E.inOut), x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, size: p.size * (0.42 + 0.14 * k) };
        });
        const o = fade * flicker * (near ? 1 : 0.5);
        return (
          <React.Fragment key={p.i}>
            <div style={{ position: "absolute", left: p.x + drift.x - p.size / 2, top: p.y + drift.y - p.size / 2, opacity: o, transform: `rotate(${p.rot + (u - 0.5) * 14}deg) scale(${0.92 + 0.08 * draw})` }}>
              <Icon name={p.name} size={p.size} draw={draw} colour={palette.accent} width={near ? 4.5 : 3} />
            </div>
            {kids.map((k, ki) =>
              k.on ? (
                <div key={ki} style={{ position: "absolute", left: p.x + drift.x + k.x - k.size / 2, top: p.y + drift.y + k.y - k.size / 2, opacity: o * 0.8, transform: `rotate(${p.rot * -1}deg)` }}>
                  <Icon name={p.name} size={k.size} draw={k.draw} colour={ki === 0 ? palette.accent : palette.paper} width={near ? 3.5 : 2.5} />
                </div>
              ) : null,
            )}
          </React.Fragment>
        );
      });

  return (
    <AbsoluteFill style={{ backgroundColor: palette.ink, direction, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 60% at 50% 50%, ${rgba(palette.accent, 0.1)}, ${rgba(palette.accent, 0)} 70%)` }} />
      {/* far layer: smaller, softer */}
      <AbsoluteFill>{layer(false)}</AbsoluteFill>
      {/* near layer: crisp line with a double glow */}
      <AbsoluteFill>{layer(true)}</AbsoluteFill>

      {title.length ? (
        <>
          {/* a soft dark pool so any title stays readable */}
          <AbsoluteFill style={{ background: `radial-gradient(ellipse 62% 30% at 50% 49%, ${rgba(palette.ink, 0.92)}, ${rgba(palette.ink, 0)} 100%)` }} />
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center", marginTop: -40 }}>
              <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 40, letterSpacing: "0.4em", color: palette.accent, marginBottom: 30 }}>{kicker}</div>
              {title.map((line, i) => (
                <div key={i} style={{ fontFamily: fonts.display, fontSize: i === title.length - 1 ? 120 : 220, lineHeight: 1, color: i === title.length - 1 ? palette.accent : palette.paper }}>
                  {line}
                </div>
              ))}
            </div>
          </AbsoluteFill>
        </>
      ) : null}
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};
