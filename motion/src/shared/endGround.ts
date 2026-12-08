import { isLight } from "./v2";

/** the ground the end frame stands on: light stays, dark stays, a vivid colour becomes white
 *  (the red lens of the logo never sits on a vivid colour) */
export const endGround = (ink: string): string => {
  if (isLight(ink)) return ink;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b);
  const sat = v === 0 ? 0 : (v - Math.min(r, g, b)) / v;
  return v > 0.4 && sat > 0.5 ? "#FFFFFF" : ink;
};
