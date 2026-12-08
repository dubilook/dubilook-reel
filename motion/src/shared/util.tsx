import React from "react";
import { AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Theme } from "./props";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** progress 0..1 between two frames with an easing */
export const prog = (frame: number, from: number, to: number, easing: (n: number) => number = Easing.out(Easing.cubic)) =>
  interpolate(frame, [from, to], [0, 1], { ...clamp, easing });

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** deterministic pseudo random 0..1 from any number of seeds */
export const rnd = (...s: number[]) => {
  let h = 2166136261;
  for (const v of s) {
    h ^= Math.floor(v * 1000) + 0x9e3779b9;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
};

export const E = {
  out: Easing.out(Easing.cubic),
  outQuint: Easing.out(Easing.poly(5)),
  inOut: Easing.inOut(Easing.cubic),
  in: Easing.in(Easing.cubic),
  back: Easing.out(Easing.back(1.6)),
  expoOut: Easing.out(Easing.exp),
  expoInOut: Easing.inOut(Easing.exp),
};

/** Film grain from one small own-made tile; shifts every 2 frames so it lives. Strength follows the theme (0 = off). */
export const Grain: React.FC<{ theme: Theme; opacity?: number; blend?: React.CSSProperties["mixBlendMode"] }> = ({
  theme,
  opacity = 0.09,
  blend = "overlay",
}) => {
  const frame = useCurrentFrame();
  if (theme.grain <= 0) return null;
  const k = Math.floor(frame / 2);
  const x = Math.floor(rnd(k, 1) * 384);
  const y = Math.floor(rnd(k, 2) * 384);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${staticFile("assets/own/grain.png")})`,
        backgroundPosition: `${x}px ${y}px`,
        opacity: Math.min(1, opacity * theme.grain),
        mixBlendMode: blend,
        pointerEvents: "none",
      }}
    />
  );
};

export const Vignette: React.FC<{ theme: Theme; strength?: number }> = ({ theme, strength = 0.45 }) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at 50% 50%, ${rgba(theme.palette.shadow, 0)} 55%, ${rgba(theme.palette.shadow, strength)} 100%)`,
      pointerEvents: "none",
    }}
  />
);

/** the theme's tiling texture as a full frame layer, or nothing when the theme has none */
export const Texture: React.FC<{ theme: Theme; size?: number; opacity?: number; blend?: React.CSSProperties["mixBlendMode"] }> = ({
  theme,
  size = 540,
  opacity = 0.5,
  blend = "multiply",
}) =>
  theme.texture ? (
    <AbsoluteFill style={{ backgroundImage: `url(${staticFile(theme.texture)})`, backgroundSize: `${size}px ${size}px`, mixBlendMode: blend, opacity, pointerEvents: "none" }} />
  ) : null;

/** a corner radius scaled by the theme */
export const rad = (theme: Theme, px: number) => Math.round(px * theme.radius);

const parse = (hex: string) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** a colour between two theme colours: t = 0 gives a, t = 1 gives b */
export const mix = (a: string, b: string, t: number) => {
  const A = parse(a);
  const B = parse(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
};

/** hex colour -> rgba string */
export const rgba = (hex: string, a: number) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
