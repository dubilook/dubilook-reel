// [harakat 08] What the picker needs to know about the techniques, taken from the SAME code that draws them:
// the length range of a technique for given props, the beats of the word punch, and the reading time of a text.
// Build (after any change in src/clips or src/shared/timing.tsx):
//   npx esbuild picker/clip-api.ts --bundle --platform=node --format=cjs --outfile=picker/clip-api.cjs --external:remotion --external:react --log-level=error
import { l01Beats } from "../src/clips/L01WordPunch";
import { l09Layout } from "../src/clips/L09MapPins";
import { END_A_FRAMES, END_CROSS, LOGO_FRAMES, closingFrames as cf, closingRead as cr, partFrames as pf } from "../src/reel/DailyReel";
import { TECHNIQUES } from "../src/reel/techniques";
import { BANK_ICONS } from "../src/shared/bankIcons";
import { LUCIDE } from "../src/shared/lucideIcons";
import { CUT_GUARD, READ, countWords, readFrames, readSeconds } from "../src/shared/timing";

export const range = (technique: string, props: Record<string, unknown>) => TECHNIQUES[technique].range(props);
export const duration = (technique: string, props: Record<string, unknown>) => TECHNIQUES[technique].duration(props);
export const beats = l01Beats;
export const reading = readFrames;
export const readingSeconds = readSeconds;
export const words = countWords;
export const READING = READ;
export const cutGuard = CUT_GUARD;
/** every text of a screen: the frames it needs and the frames it stands (props carry `direction` and `frames`) */
export const reads = (technique: string, props: Record<string, unknown>) => TECHNIQUES[technique].reads(props);
/** the places of the names on the map of L09 and how many of them still touch another name or a pin */
export const mapLabels = l09Layout;
/** whether the outline of an icon of the closing field is in the code ("bank:" outlines come from the private asset repo) */
export const hasIcon = (name: string) => (name.startsWith("bank:") ? !!BANK_ICONS[name.slice(5)] : !!LUCIDE[name]);
export const closingFrames = cf;
export const closingRead = cr;
export const partFrames = pf;
export const endFrames = { A: END_A_FRAMES - END_CROSS + LOGO_FRAMES, B: LOGO_FRAMES };
export const techniques = Object.keys(TECHNIQUES);
