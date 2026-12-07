import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { BaseProps, W, dirSign } from "../shared/props";
import { E, Grain, lerp, prog, rgba } from "../shared/util";

// L5 · Hero object entry with depth.
// One real object per idea, chosen for its meaning. Each object arrives and leaves through depth
// in its own way. The key word is marked with a marker stroke or circled by hand.

type Mark = "marker" | "circle";
type Word = string | { t: string; mark: Mark };
export type HeroIdea = {
  small: string;
  big: Word[];
  object: string;
  /** how the object travels through depth */
  move: "fromCamera" | "fromHorizon" | "swing";
  /** on screen size of the object, px */
  size: number;
};

export type L05Props = BaseProps & {
  ideas: HeroIdea[];
  ideaFrames: number;
  /** "mono" keeps the object inside the palette; "colour" shows it as it is */
  objectTone: "mono" | "colour";
  paperTexture: string;
};

export const l05Defaults: Omit<L05Props, keyof BaseProps> = {
  ideaFrames: 118,
  objectTone: "mono",
  paperTexture: "assets/overlays/patterns-23.png",
  ideas: [
    { small: "The keys arrive in", big: [{ t: "Q4 2026.", mark: "marker" }], object: "assets/bank/key-9a0db34d50b4.png", move: "fromCamera", size: 800 },
    { small: "A home is priced to", big: [{ t: "sell,", mark: "circle" }, "not to sit."], object: "assets/bank/house-3ccdd3fc4e92.png", move: "fromHorizon", size: 820 },
    { small: "Before the rent changes:", big: [{ t: "90 days", mark: "marker" }, "notice."], object: "assets/bank/hourglass-053a4b65f79a.png", move: "swing", size: 760 },
  ],
};

export const l05Duration = (p: Pick<L05Props, "ideas" | "ideaFrames">) => p.ideas.length * p.ideaFrames + 8;

// a hand drawn loop: an ellipse that overshoots its start, with a slight wobble
const loopPath = (w: number, h: number) => {
  const pts: string[] = [];
  const n = 46;
  for (let i = 0; i <= n; i++) {
    const a = -2.5 + (i / n) * Math.PI * 2.32;
    const wob = 1 + 0.035 * Math.sin(a * 3 + 1) + (i / n) * 0.05;
    const x = w / 2 + Math.cos(a) * (w / 2) * wob;
    const y = h / 2 + Math.sin(a) * (h / 2) * wob * 0.96;
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(" ");
};

const Idea: React.FC<{ idea: HeroIdea; t: number; total: number; index: number } & BaseProps & Pick<L05Props, "objectTone">> = ({
  idea,
  t,
  total,
  index,
  palette,
  fonts,
  direction,
  objectTone,
}) => {
  const s = dirSign(direction);
  const inP = prog(t, 4, 34, E.outQuint);
  const outP = prog(t, total - 22, total, E.in);
  const float = Math.sin(t / 17) * 12;

  // object through depth
  let scale = 1;
  let blur = 0;
  let x = 0;
  let y = 0;
  let rot = 0;
  let opacity = 1;
  if (idea.move === "fromCamera") {
    // arrives from in front of the lens (huge and soft), leaves back past the lens
    scale = lerp(3.4, 1, inP) * lerp(1, 3.6, outP);
    blur = lerp(42, 0, inP) + outP * 46;
    x = s * (lerp(520, 30, inP) + outP * -640);
    y = lerp(520, 0, inP) + outP * -420;
    rot = s * (lerp(-48, -14, inP) + outP * 26);
    opacity = Math.min(1, inP * 2.2) * (1 - prog(t, total - 8, total));
  } else if (idea.move === "fromHorizon") {
    // rises from far away (small and soft), then sinks through the floor
    scale = lerp(0.22, 1, inP);
    blur = lerp(16, 0, inP);
    y = lerp(-260, 0, inP) + outP * 1250;
    rot = s * outP * 9;
    opacity = Math.min(1, inP * 3);
  } else {
    // swings down like a pendulum and settles, then falls back into the distance
    const swing = Math.exp(-t / 16) * Math.cos(t / 5.2);
    rot = s * swing * 46;
    y = lerp(-1250, 0, prog(t, 2, 24, E.outQuint));
    scale = lerp(1, 0.16, outP);
    blur = outP * 22;
    opacity = 1 - prog(t, total - 10, total);
  }
  const shadowScale = Math.max(0.2, Math.min(1.5, scale));
  const shadowO = Math.min(1, inP * 1.5) * (1 - outP);

  // text
  const smallIn = prog(t, 6, 22, E.outQuint);
  const textOut = prog(t, total - 18, total - 6, E.in);
  let wi = 0;
  return (
    <AbsoluteFill>
      {/* text block */}
      <div style={{ position: "absolute", top: 250, left: 84, right: 84, opacity: 1 - textOut, transform: `translateY(${-textOut * 40}px)` }}>
        <div
          style={{
            fontFamily: fonts.text,
            fontWeight: 600,
            fontSize: 62,
            color: rgba(palette.ink, 0.62),
            opacity: smallIn,
            transform: `translateX(${(1 - smallIn) * -50 * s}px)`,
          }}
        >
          {idea.small}
        </div>
        <div style={{ marginTop: 22, display: "flex", flexWrap: "wrap", columnGap: 30, rowGap: 6 }}>
          {idea.big.map((w, i) => {
            const text = typeof w === "string" ? w : w.t;
            const mark = typeof w === "string" ? null : w.mark;
            const parts = text.split(" ");
            const startAt = 16 + wi * 5;
            wi += parts.length;
            const rise = prog(t, startAt, startAt + 18, E.outQuint);
            const markP = prog(t, startAt + 20, startAt + 44, E.inOut);
            const bw = text.length * 74;
            return (
              <div key={i} style={{ position: "relative", padding: "0 6px" }}>
                {mark === "marker" ? (
                  <div
                    style={{
                      position: "absolute",
                      left: -14,
                      right: -14,
                      top: "30%",
                      bottom: "6%",
                      background: palette.accent,
                      borderRadius: "10px 26px 14px 30px",
                      transform: `rotate(${-1.4 * s}deg) scaleX(${markP})`,
                      transformOrigin: s === 1 ? "0 50%" : "100% 50%",
                    }}
                  />
                ) : null}
                <div style={{ overflow: "hidden", position: "relative", paddingBottom: 12 }}>
                  <div
                    style={{
                      fontFamily: fonts.display,
                      fontSize: 168,
                      lineHeight: 1.06,
                      color: palette.ink,
                      whiteSpace: "nowrap",
                      transform: `translateY(${(1 - rise) * 110}%)`,
                    }}
                  >
                    {text}
                  </div>
                </div>
                {mark === "circle" ? (
                  <svg
                    width={bw + 150}
                    height={300}
                    viewBox={`-20 -20 ${bw + 150} 300`}
                    style={{ position: "absolute", left: -60, top: -34, overflow: "visible", transform: s === 1 ? undefined : "scaleX(-1)" }}
                  >
                    <path
                      d={loopPath(bw + 100, 250)}
                      fill="none"
                      stroke={palette.accent}
                      strokeWidth={11}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray="1 1"
                      strokeDashoffset={1 - markP}
                    />
                  </svg>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* floor shadow: grows as the object comes close */}
      <div
        style={{
          position: "absolute",
          left: W / 2 - 330 * shadowScale + x * 0.5,
          top: 1650,
          width: 660 * shadowScale,
          height: 70 * shadowScale,
          borderRadius: "50%",
          background: rgba(palette.ink, 0.42),
          filter: `blur(${26 + blur}px)`,
          opacity: shadowO * (idea.move === "fromHorizon" ? 1 - prog(t, total - 22, total - 8) : 1),
        }}
      />
      {/* the object */}
      <div
        style={{
          position: "absolute",
          left: W / 2 - idea.size / 2,
          top: 1250 - idea.size / 2,
          width: idea.size,
          height: idea.size,
          transform: `translate(${x}px, ${y + float}px) rotate(${rot}deg) scale(${scale})`,
          transformOrigin: idea.move === "swing" ? "50% 0%" : "50% 50%",
          filter: `${objectTone === "mono" ? "grayscale(1) contrast(1.12) brightness(1.02) " : ""}${blur > 0.4 ? `blur(${blur}px) ` : ""}drop-shadow(0 34px 34px ${rgba(palette.ink, 0.28)})`,
          opacity,
        }}
      >
        <Img src={staticFile(idea.object)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      </div>
      {/* index */}
      <div
        style={{
          position: "absolute",
          top: 140,
          left: 90,
          right: 90,
          display: "flex",
          justifyContent: "space-between",
          fontFamily: fonts.condensed,
          fontWeight: 700,
          fontSize: 40,
          letterSpacing: "0.2em",
          color: rgba(palette.ink, 0.5),
          opacity: smallIn * (1 - textOut),
        }}
      >
        <span>
          0{index + 1} <span style={{ color: palette.accent }}>/</span> IDEA
        </span>
      </div>
    </AbsoluteFill>
  );
};

export const L05HeroObject: React.FC<L05Props> = ({ palette, fonts, direction, ideas, ideaFrames, objectTone, paperTexture }) => {
  const frame = useCurrentFrame();
  const i = Math.min(ideas.length - 1, Math.floor(frame / ideaFrames));
  const t = frame - i * ideaFrames;
  return (
    <AbsoluteFill style={{ backgroundColor: palette.paper, direction, overflow: "hidden" }}>
      {/* soft studio light: bright behind the object, darker corners */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 46% at 50% 66%, rgba(255,255,255,0.95), rgba(255,255,255,0) 70%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${rgba(palette.ink, 0)} 78%, ${rgba(palette.ink, 0.1)} 100%)` }} />
      {t < ideaFrames ? <Idea idea={ideas[i]} t={t} total={ideaFrames} index={i} palette={palette} fonts={fonts} direction={direction} objectTone={objectTone} /> : null}
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile(paperTexture)})`, backgroundSize: "540px 540px", mixBlendMode: "multiply", opacity: 0.5 }} />
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};
