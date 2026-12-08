import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { fitLine } from "./fitLine";
import { BaseProps, H, RAIL_X, SAFE, W } from "./props";
import { E, Grain, prog, rnd } from "./util";
import { gradCss, gradText, heroOf, isLight, isV2, numberOn, setOf, solidGround, textOn } from "./v2";

// The end frame of a reel, in the look of the theme (COLOUR-RULES, "End card").
// Light ground: the logo for light grounds, confetti in every colour of the set.
// Dark ground: the logo for dark grounds, rings in every colour of the set.
// A vivid ground (strong colour, neither light nor dark) ends on white, so the red lens never sits on a vivid colour.
// The logo files are used as they are: never stretched, never recoloured.

export type EndFrameProps = BaseProps & {
  /** the line under the site name for English reels; empty hides it */
  line: string;
  /** the same line in Arabic, shown when `direction` is "rtl", in the Arabic display face of the theme.
   *  [stated owner 8 Dec 2026 01:13] DubiLook content is English and Arabic: never a Persian line unless a Persian reel asks for it. */
  lineAr: string;
  site: string;
  logoOnDark: string;
  logoOnLight: string;
};

export const endFrameDefaults: Omit<EndFrameProps, keyof BaseProps> = {
  line: "Dubai property market, this week",
  lineAr: "سوق عقارات دبي، هذا الأسبوع",
  site: "DUBILOOK.COM",
  logoOnDark: "assets/brand/logo-dark-bg.png",
  logoOnLight: "assets/brand/logo-light-bg.png",
};
export const END_FRAMES = 124;

/** where the drawn wordmark ends inside each logo file, as a share of the picture: `right` = the right edge of the K,
 *  `top` = the top of the K (measured from the alpha of the files, 8 Dec 2026). A new logo file needs its own line. */
const LOGO_INK: Record<string, { right: number; top: number }> = {
  "assets/brand/logo-dark-bg.png": { right: 1, top: 0.13 },
  "assets/brand/logo-light-bg.png": { right: 0.959, top: 0.275 },
};
export const logoInk = (file: string) => LOGO_INK[file] ?? { right: 1, top: 0.13 };
export const TM_GAP = 14;
export const TM_SIZE = 42;

export { endGround } from "./endGround";
import { endGround } from "./endGround";

export const EndFrame: React.FC<EndFrameProps> = ({ theme, direction, line, lineAr, site, logoOnDark, logoOnLight }) => {
  const f = useCurrentFrame();
  const { palette, fonts } = theme;
  const SET = setOf(theme);
  const v2 = isV2(theme);
  const ground = endGround(palette.ink);
  const light = isLight(ground);
  const G = solidGround(ground);
  const text = textOn(theme, G, 4.5);
  const hero = heroOf(theme);
  const lineFill = numberOn(theme, G, 3);
  // the wrapper of the clip has already put the Arabic face of the theme first in the display stack for "rtl"
  const rtl = direction === "rtl";
  const shown = rtl ? lineAr : line;
  // [harakat 08] the line stands below the top of Instagram's button rail (y 1150), so it stays left of the rail (x 930) and as far from the left edge
  const lineSize = fitLine(shown, fonts.display, rtl ? 96 : 84, 2 * (RAIL_X - W / 2) - 24);

  const logoIn = prog(f, 4, 30, E.outQuint);
  const siteIn = prog(f, 26, 46, E.outQuint);
  const bar = prog(f, 34, 62, E.inOut);
  const lineIn = prog(f, 44, 70, E.outQuint);
  const strip = prog(f, 10, 44, E.outQuint);
  const CY = 860;
  const LOGO_W = 720;
  const logoFile = light ? logoOnLight : logoOnDark;
  const ink = logoInk(logoFile);

  return (
    <AbsoluteFill style={{ backgroundColor: ground, direction: "ltr", overflow: "hidden" }}>
      {light ? (
        // confetti in every colour of the set: falls slowly, each piece turning on its own
        Array.from({ length: 64 }, (_, k) => {
          const c = SET[k % SET.length];
          const x = rnd(k, 1) * W;
          const y0 = rnd(k, 2) * (H + 200) - 100;
          const y = ((y0 + f * (0.6 + rnd(k, 3) * 1.5)) % (H + 200)) - 100;
          const kind = k % 3;
          const sz = 12 + rnd(k, 4) * 16;
          // keep the middle clear for the logo and the lines
          const clear = Math.abs(x - W / 2) < 430 && y > CY - 250 && y < CY + 760;
          const o = prog(f, 0 + (k % 12), 18 + (k % 12)) * (clear ? 0.12 : 1);
          return (
            <div
              key={k}
              style={{
                position: "absolute",
                left: x + Math.sin(f / 22 + k) * 14,
                top: y,
                width: kind === 0 ? sz : kind === 1 ? sz * 2.2 : sz * 0.5,
                height: kind === 0 ? sz : kind === 1 ? sz * 0.42 : sz * 2,
                borderRadius: kind === 0 ? "50%" : 4,
                background: c,
                opacity: o,
                transform: `rotate(${rnd(k, 5) * 360 + f * (rnd(k, 6) - 0.5) * 3}deg)`,
              }}
            />
          );
        })
      ) : (
        // rings in every colour of the set, breathing around the logo; each one open at a different place
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          {SET.map((c, k) => {
            const r = 330 + k * 62 + Math.sin(f / 16 + k * 0.9) * 10;
            const circ = 2 * Math.PI * r;
            const grow = prog(f, 2 + k * 4, 40 + k * 4, E.outQuint);
            const gap = k === 0 ? 0.3 : 0;
            return (
              <circle
                key={k}
                cx={W / 2}
                cy={CY}
                r={r}
                fill="none"
                stroke={c}
                strokeWidth={k === 0 ? 5 : 3}
                strokeOpacity={0.9 - k * 0.08}
                strokeDasharray={k === 0 ? `${circ * (0.5 - gap / 2) * grow} ${circ * (gap / 2)} ${circ * (0.5 - gap / 2) * grow} ${circ}` : `${circ * grow} ${circ}`}
                transform={`rotate(${-90 + (k % 2 ? -1 : 1) * f * 0.25 + k * 40} ${W / 2} ${CY})`}
              />
            );
          })}
        </svg>
      )}

      {/* the logo, as it is */}
      <div style={{ position: "absolute", left: W / 2 - LOGO_W / 2, top: CY - 200, width: LOGO_W, height: 400, display: "flex", alignItems: "center", justifyContent: "center", opacity: logoIn, transform: `scale(${0.9 + 0.1 * logoIn})` }}>
        {/* [harakat 08] «DubiLook™» always carries the ™ [owner, standing]: beside the logo file, as the stills draw it.
            [harakat 09, owner 8 Dec 2026 15:32: "the ™ sits ON the logo"] The two logo files are cut differently (the dark one
            has no margin at all, the light one has 4 % on the right), so the ™ is placed from where the INK of each file
            ends, never from the edge of the picture: 14 px clear of the K, its top level with the top of the K. On a dark
            ground a ring passes there: the ™ carries an outline in the colour of the ground, so the ring breaks behind it. */}
        <div style={{ position: "relative", width: LOGO_W }}>
          <Img src={staticFile(logoFile)} style={{ width: LOGO_W, height: "auto", display: "block" }} />
          <span data-tm style={{ position: "absolute", left: `${ink.right * 100}%`, top: `${ink.top * 100}%`, marginLeft: TM_GAP, fontFamily: fonts.text, fontWeight: 700, fontSize: TM_SIZE, lineHeight: 1, letterSpacing: 0, color: light ? "#141414" : "#FFFFFF", WebkitTextStroke: `14px ${ground}`, paintOrder: "stroke fill", direction: "ltr" }}>™</span>
        </div>
      </div>

      <div style={{ position: "absolute", left: 0, right: 0, top: CY + 410, textAlign: "center", opacity: siteIn, transform: `translateY(${(1 - siteIn) * 24}px)` }}>
        <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 60, letterSpacing: "0.3em", marginRight: "-0.3em", color: v2 && light ? textOn(theme, G, 4.5) : text }}>{site}</div>
      </div>
      {/* a bar through the hero gradient */}
      <div style={{ position: "absolute", left: W / 2 - 210, top: CY + 506, width: 420, height: 12, borderRadius: 6, overflow: "hidden" }}>
        <div style={{ width: `${bar * 100}%`, height: "100%", borderRadius: 6, background: gradCss(v2 ? [...hero, ...SET.filter((c) => !hero.includes(c)).slice(0, 2)] : hero, 90), backgroundSize: "420px 100%" }} />
      </div>
      {/* [harakat 13] The English line used to rest 1 px inside the safe bottom (y 1500). While it eases in, its last
          slow frames (52 to 55 of the ending, 4 to 10 px below its place) were then outside the safe area; the safe
          audit looks at every 10th frame, so about 4 reels in 10 with ending A were refused (found on the real
          delivery of 18 Nov 2026). 12 px higher, every frame of the ease is inside. */}
      {shown ? (
        <div style={{ position: "absolute", left: SAFE, right: SAFE, top: CY + (rtl ? 560 : 568), textAlign: "center", direction: rtl ? "rtl" : "ltr", overflow: "hidden", paddingBottom: 30 }}>
          <div
            style={{
              fontFamily: fonts.display,
              fontSize: lineSize,
              lineHeight: rtl ? 1.7 : 1.25,
              whiteSpace: "nowrap",
              display: "inline-block",
              padding: "0 12px",
              ...(lineFill ? gradText(lineFill, 90) : { color: text }),
              opacity: lineIn,
              transform: `translateY(${(1 - lineIn) * 60}px)`,
            }}
          >
            {shown}
          </div>
        </div>
      ) : null}
      {/* every colour of the set, as one strip at the foot */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 66, display: "flex", flexDirection: direction === "rtl" ? "row-reverse" : "row" }}>
        {SET.map((c, k) => (
          <div key={k} style={{ flex: 1, background: c, transform: `translateY(${(1 - prog(f, 10 + k * 3, 34 + k * 3, E.outQuint)) * 70}px)` }} />
        ))}
      </div>
      <Grain theme={theme} opacity={0.05} />
    </AbsoluteFill>
  );
};
