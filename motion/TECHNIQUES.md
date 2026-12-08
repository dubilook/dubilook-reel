# Motion lab: technique catalogue

Written 7 Dec 2026 (حرکت 02). One row per technique. This is the list the engine will pick from later.

How it works:

- LOOK is a `theme` (file in `src\shared\themes\`). MOTION is a technique (file in `src\clips\`).
- Every technique takes `theme` and `direction` ("ltr" or "rtl") plus its own props. No clip holds a colour, a font or a texture.
- `theme` may be given as an object or as a name: `--props='{"theme":"duel"}'`.
- Lengths are at 30 fps. Since حرکت 07 no technique has a fixed length or a fixed count: each takes its content and an optional `frames` (the wanted length) and answers `lXXRange(props)` with min, natural and max for that content. See «Flexible length» below.
- Slots: opening (first 3 seconds, must stop the thumb), middle (carries one fact), closing (last idea before the end card), background (sits behind other text).

## Themes (schema v2, 12 themes since حرکت 07, 8 Dec 2026)

All 12 are generated from the Claude Design files in `_claude\design-input\rang-05\themes\` by `scripts\gen-themes.mjs` (do not edit `src\shared\themes\*.ts` by hand: change the JSON source and run the script). Dropped by the owner on 8 Dec 2026, not imported: `festival`, `tropical`, `lemonCobalt`, `candyPop`. Removed by the owner on 8 Dec 2026 02:00 (review R05-T-03 and R05-T-08, حرکت 07): `launchNight`, `limeGrape`. Reel files rendered earlier with `launchNight` stay as old files; nothing new uses it.

| Name | Mood | Colour set (`colors`, in order) | Latin faces (display, condensed, text) | Persian faces (display, text) | Grounds in `groundCycle` |
|---|---|---|---|---|---|
| `lab` | Orange, black and warm paper: the owner's test look, now with a full workshop of colours. | #FF5A0A #FFD60A #2F6BFF #2DD4A7 #FF3B6B #B66DFF | Anton, Barlow Condensed, Manrope | Vazirmatn, Vazirmatn | 8 |
| `duel` | Hot pink against sky blue on navy, two sides of an argument and everyone watching. | #FF3D7F #1FA2FF #FFD23F #8F5CFF #2EE6A8 #FF8A5B | Anton, Barlow Condensed, Manrope | Kufam, Vazirmatn | 8 |
| `stats` | The live stats page, every number a full sunrise gradient from yellow to violet. | #FF8A00 #FF2D7A #8B3CF7 #3557E6 #00C8FF #FFD000 | Anton, Barlow Condensed, Manrope | Vazirmatn, Vazirmatn | 8 |
| `platinumNoir` | Black velvet and brushed platinum, quiet money that never raises its voice. | #DDE7F2 #5F8CFF #3BD8A4 #FF5C7A #B98CFF #AEB8C5 | Bodoni Moda, Sofia Sans Condensed, Jost | Amiri, Vazirmatn | 8 |
| `plumOrchid` | Late evening in a velvet lounge, deep plum with a cool orchid glow. | #C79BFF #FF6FB5 #FFB86B #5EE6C4 #7C9BFF #FFE27A | Fraunces, Barlow Semi Condensed, Outfit | El Messiri, Vazirmatn | 8 |
| `midnightLagoon` | A private pool at night, navy water lit by a calm turquoise line. | #2FE0D0 #7CF29A #4D8BFF #9FB7FF #FF8FB1 #FFE08A | Marcellus, Saira Condensed, Figtree | Markazi Text, Vazirmatn | 8 |
| `poppy` | Fresh cream paper with poppy red and a deep ink, a bright newspaper on a sunny day. | #D01E16 #1F6FEB #FFCC00 #0FA36B #FF7AA8 #7A3CF0 | Archivo Black, Archivo Narrow, Archivo | Changa, Vazirmatn | 8 |
| `statsAurora` | The stats page under northern lights, green to blue numbers glowing on deep navy. | #3BEA7A #B8F24A #18C8E8 #4D7CFF #B07CFF #FFE066 | Space Grotesk, Encode Sans Condensed, Sora | Alexandria, Alexandria | 8 |
| `statsUltra` | The stats page in cold ultramarine, ice and electric blue, precise and modern. | #5B84FF #00CFFF #FF5FD2 #3DF2B0 #8F7CFF #CFF4FF | Red Hat Display, Saira Extra Condensed, Lexend | IBM Plex Sans Arabic, IBM Plex Sans Arabic | 8 |
| `dubaiSunset` | Six o'clock on the beach: the sky melts from warm yellow through orange and pink into violet. | #FF5C8A #FF8A3D #FFC93C #8E4DFF #E0349E #4F6BFF | Rubik, Saira Condensed, Gabarito | Lemonada, Estedad | 8 |
| `neonNight` | Dubai Marina at midnight: magenta, cyan, acid lime and electric yellow signs on black glass. | #FF2BD6 #00F0FF #B6FF00 #FFE600 #9D6BFF #FF6B2B | Chakra Petch, Rajdhani, Exo | Kufam, Mada | 8 |
| `freshMorning` | A clean bright morning: sky, mint, lilac, peach and lemon on fresh white. | #4CC9F0 #3DDC97 #A78BFA #FF9B71 #FFE066 #FF7AA2 | Young Serif, Sofia Sans Condensed, Figtree | Noto Naskh Arabic, Vazirmatn | 8 |

A theme has the old keys: `palette` (accent, accentDeep, accent2, ink, inkSoft, paper, paperDim, shadow, highlight), `fonts`, `texture`, `accentStyle`, `radius`, `grain`, optional `fields`.
Schema v2 adds: `colors` (5 to 7 colours, the order is the weight: colour 0 is the theme's own), `tones` (five steps per colour: tint2, tint1, base, shade1, shade2), `gradients` (`hero`, `ground`, `number`), `groundCycle` (the grounds a clip walks through, a hex or `gradient:<name>`), `mood`, `fontsRtl`.
A theme object WITHOUT the v2 keys renders as before حرکت 05 (checked, see the report of حرکت 05). The only wanted difference: the L01 key word uses `accentDeep` on a light ground when `accent` reads below 3:1, and the L10 counter shrinks to one line.
In three themes (`poppy`, `dubaiSunset`, `freshMorning`) `ink` is the LIGHT colour and `paper` the dark one. The clips never assume which is which: they measure brightness (`isLight` in `src\shared\v2.ts`).
Fonts: every face is a woff2 in `public\fonts\`, listed in the generated `src\shared\fontFaces.ts`. `src\shared\fonts.ts` loads only the faces of the theme in use, quotes every family name (so "Baloo 2" style names work) and, for `direction: "rtl"`, puts the Persian face first and the Latin face behind it. A render stops with an error if a font file cannot be loaded (no silent fallback).

### Colour rules per technique (from `rang-05\COLOUR-RULES.md`, as built)

Common to all: text colour on any ground is picked by measured contrast (`textOn`, `colourOn`, `readable` in `v2.ts`): at least 4.5:1 under 60 px, 3:1 for bigger words. A set colour that does not read on a ground is replaced by its nearest tone that does. Gradients on text use only stops that read (`readableStops`).

| Id | Grounds | Where the colour set goes | Gradients |
|---|---|---|---|
| L01 | walks `groundCycle`, one ground per beat | key word in the next set colour that reads on that ground; caption marks follow the same colour | `number` on the figure beat |
| L02 | one ground per scene from `groundCycle` | transition bands walk the set (band k of scene i takes colour i*2+k); label colour by contrast; counter chip fixed | figure in `number` (else `hero`) where it reads |
| L03 | colour 0 | one ring per set colour; rim, orbit dot and wash in hero colours | disc filled with `ground` at 140 degrees, figure with `number` |
| L04 | ink or paper by brightness | rows of the number carry `hero` mirrored and shifted per row; broken pieces in set colours; scale ticks walk the set (tick k uses colour k/5) | travelled line and value flag in `hero`, glow is a conic of the set |
| L05 | ground per idea from `groundCycle` | marker and circle stroke in a set colour that reads against the text; object shadow tinted | conic glow behind the object |
| L06 | paper side | bar k takes colour k (cap tint1, foot shade1); second word starts three colours later; key letters in readable set colours | ball radial, conic glow |
| L07 | ink side | donut parts and their callouts take set colours made readable on the ground (as in the Claude Design proposal) | rays and ring use gradient stops of the theme |
| L08 | land is `gradients.ground` at 168 degrees (variety guard, see below) | shoulder shade2 of colour 0, sign k takes colour k+1, tail lights colour 3 | finish banner and rail in `hero` |
| L09 | paper side map, dark glass tile | pin k takes colour k, chip text always 4.5:1 | place name on the tile in `hero` where it reads |
| L10 | paper side, then the glass tile | calendar marks and progress take set colours by contrast; title and counter shrink to one line | counter digits in `number` where it reads at 3:1 |
| L11 | ink side | icon k takes colour k, drifting shapes tint2, house outline hero colours | last title line `number` |
| L12 | ink side | row k letter and rule take colour k, rail and underline hero then rest of the set | none on text |
| ChannelLoop | word grounds from `groundCycle` (the closing ground is skipped for words) | bundle bands from the set, rule under each word in a colour that reads | closing line `number`, else `hero` |
| EndFrame | `endGround(ink)`: light stays light, dark stays dark, a vivid ink becomes white | confetti (light) or rings (dark) in all set colours, colour strip of the set | hero bar, Persian line in `number` when it reads |

Variety guard (حرکت 05): on the first matrix `lab` and `stats` both showed an orange land in L08. The land is now the theme's `ground` gradient instead of colour 1, so each theme keeps its own dominant pair. Nothing else needed a change: on `out\sheets\theme-matrix-v2.jpg` every row is recognisable by its own colour 0 and its own faces.

Scripts: `scripts\gen-themes.mjs` (JSON to theme files, font table, copies woff2), `scripts\stills.mjs` (many stills from one bundle and one browser), `scripts\theme-matrix.mjs` (`out\sheets\theme-matrix-v2.jpg`), `scripts\contrast-check.ts` (every text and ground pair the clips draw, result `out\review\contrast-v2.json`).

### Numbers (حرکت 06, 8 Dec 2026): digits are always even

- Every clip is drawn inside a wrapper that turns lining figures on (`LINING` in `src\shared\fonts.ts`), and every font face is loaded with the lining feature set on the face itself, so text drawn on a canvas (L04) and every text measure get it too.
- `fonts.numbers` (optional key of a theme): a face with even lining digits. When a theme has it, the display face is registered together with the numbers face under one family name: the display file draws everything except the digits, the numbers file draws U+0030 to 0039, scaled so the digits stand as tall as the capitals. No clip has to know about it. A theme without the key is untouched.
- Four themes have it (set in `scripts\theme-numbers.json`, applied by `scripts\gen-themes.mjs`): `platinumNoir` and `plumOrchid` take digits from DM Serif Display, `midnightLagoon` and `freshMorning` from Source Serif 4. Their own display faces (Bodoni Moda, Fraunces, Marcellus, Young Serif) draw digits of uneven height.
- A number that counts or rolls is drawn with `<Digits>` (`src\shared\Digits.tsx`): each DIGIT sits in a cell as wide as the widest digit of the face; letters, spaces, points, commas and % keep their own width. Used in L02 (counter), L03 (count and figure), L07 (shares), L10 (day and counter). Measure such a line with `widestDigits(...)`.
- Check tools: `python scripts\digit-metrics.py <file.woff2>` (digit heights of a font file), `node scripts\digit-strips.mjs` then `python scripts\digit-measure.py` (test strip of every face in `out\review\h06\digits-<font>.png`, measured table in `out\review\h06\digit-measure.json`). A face passes when its digit tops spread at most 3.5 % of the cap height. Run them before a new font enters a theme.
- Instagram safe area constants are in `src\shared\props.ts`: `SAFE_TOP` 240, `SAFE_BOTTOM` 1500, `RAIL_X` 930, `RAIL_TOP` 1150. New text is placed inside them.
- End frame: `line` (English) and `lineAr` (Arabic, shown for `direction: "rtl"` in the Arabic display face of the theme). No Persian line.
- All recorded lessons: `C:\Projects\Dubilook\_claude\docs\LESSONS-motion-and-design.md`. Read it before building.

## Techniques

| Id | Name | Fits this content | Props (besides `theme`, `direction`, `frames`) | Content limits | Slot |
|---|---|---|---|---|---|
| L01 | Kinetic word punch | a headline or one strong sentence, a key word, a short claim with one figure | `captions` (the full sentences shown small at the top), `beats` (word, frames, ground, accent, entrance, which caption word it marks). `l01Beats(captions)` makes the beats from any sentences | 1 to 4 sentences, each up to 3 lines of caption (about 12 words) | opening, closing |
| L02 | Slash wipe, colour flip | separate figures, each with a short label (handover date, payment plan, price change, unit count) | `scenes` (figure, vertical label, line of text, ground), `transitions`, `sceneFrames`, `transitionFrames` | 2 to 7 scenes. Figure up to 9 characters, vertical label up to about 24, text up to 3 lines | middle |
| L03 | Pulsing circle morph | one percentage or count, then the place it belongs to, with a photo of that place | `kicker`, `figure`, `figureSuffix`, `figureLabel`, `photo`, `place`, `placeLine`, `closing` | figure up to 4 digits, label and closing up to 2 lines each. Needs a real photo of the place | middle, closing |
| L04 | Proximity number | one hero figure that can sit on a scale (yield, price change, rate, price) | `figure` ("7.2", "1,240.5": a comma before three digits is read as thousands), `unit`, `label`, `note`, `scaleMin`, `scaleMax`, `scaleSuffix`, `hud` | figure 1 to 7 characters, label up to 2 lines | opening, middle |
| L05 | Hero object entry | short ideas, each with a real object that carries the meaning and one key word to mark | `ideas` (small line, big words with mark, object image, move, size), `ideaFrames`, `objectTone`, `tag` | 1 to 5 ideas. Small line up to 2 lines, big words up to 3 lines. Needs an object image per idea | opening, middle |
| L06 | Bars that spell a word | a contrast between words (price and location, rent and buy), a trend that goes up | `words` (word, sentence parts, optional bar heights; left out, the heights are made). The old `first`, `second` still work | 1 to 3 words of 3 to 9 letters, sentence up to 2 lines. Latin letters only (it works on single letters) | middle |
| L07 | Ray donut with callouts | a split into parts: payment plan, unit mix, share of buyers | `title`, `subtitle`, `parts` (value, name, tone), `unit` | 2 to 5 parts. Names up to about 30 characters | middle |
| L08 | Road journey | steps in order (how to buy, how to register, a timeline) | `heading`, `steps` (name, icon image), `finish`, `stepWord` ("STEP"), `stepsLine` ("{n} steps, in order") | 2 to 7 steps. Best: names of up to 3 short words; longer names shrink to 32 px on 4 lines | middle |
| L09 | Tilted map, glass tile | a location: one area, or one area among others | `heading`, `pins` (name, x, y on the drawn map), `chosen`, `pinImage`, `coordinates`, `city` | 1 to 5 pins, heading up to 2 lines. The map is a drawing, not real geography | middle |
| L10 | Calendar page turn, day counter | a period in days or a deadline (90 days notice, days to handover) | `title`, `startDate`, `days`, `months`, `weekdays`, `dayLabel`, `doneLine`, `turns`, `ofWord` ("of") | 1 to 999 days, 2 to 20 page turns, closing line up to 2 lines | middle, closing |
| L11 | Icon particle background | any text that needs a living ground: a title, a question, a closing line | `icons`, `count`, `loopFrames`, `shape` ("house", "skyline" or "none"), `title` (empty for background use), `kicker` | 18 to about 96 icons, up to 3 title lines. Loops without a seam at its natural length | background, closing |
| L12 | Acrostic word unfold | a word where each letter opens a point (DUBAI, RENT, VISA) | `word`, `rows` (rest of the word, note), `letterEm` (optional, measured when left out) | 3 to 7 letters, notes up to about 6 words. Latin letters only | middle |

## Flexible length (حرکت 07, 8 Dec 2026)

Every technique is written on its NATURAL clock, the speed it was designed at. Its timing function (`lXXTiming` in the clip file) says how long that clock is for the content it was given (more words, steps, pins, parts, letters or page turns make it longer) and which spans are ELASTIC: holds where the viewer reads, counts, long travels. `frames` is met by stretching or squeezing the elastic spans first, so entrances, hits and wipes keep their designed speed; the rest of the motion never runs more than 1.2 times slower or faster. `frames` outside the range is held to the range. Code: `src\shared\timing.tsx` (`timed`, `planOf`, `durationOf`, `rangeOf`, `readFrames`).

For the engine: `lXXRange(props)` gives `{min, natural, max}` in frames, `lXXDuration(props)` the length a composition will have, `readFrames(text)` the frames a viewer needs to read a text (0.5 s plus one second for every three words).

Tested on 8 Dec 2026 with `scripts\variants.ts` (least content at its shortest, default content in another theme each, most content at its longest), 36 runs, every 18th frame audited:

| | min test (least content, shortest) | mid test (default content: min / natural / max) | max test (most content, longest) |
|---|---|---|---|
| L01 | 1 sentence, 2 beats: 43 (1.4 s) | 3 sentences, 13 beats: 211 (7.0 s) / 340 (11.3 s) / 699 (23.3 s), theme duel | 4 sentences, beats made by l01Beats: 1445 (48.2 s) |
| L02 | 2 scenes: 134 (4.5 s) | 5 scenes: 306 (10.2 s) / 394 (13.1 s) / 791 (26.4 s), theme stats | 7 scenes, long words and labels: 1097 (36.6 s) |
| L03 | shortest texts: 258 (8.6 s) | default texts: 258 (8.6 s) / 360 (12.0 s) / 636 (21.2 s), theme platinumNoir | longest texts, 4 digit figure: 636 (21.2 s) |
| L04 | 1 digit: 188 (6.3 s) | default: 188 (6.3 s) / 306 (10.2 s) / 604 (20.1 s), theme plumOrchid | 7 characters, long unit and label: 604 (20.1 s) |
| L05 | 1 idea: 95 (3.2 s) | 3 ideas: 276 (9.2 s) / 362 (12.1 s) / 628 (20.9 s), theme midnightLagoon | 5 ideas, long lines: 957 (31.9 s) |
| L06 | 1 word, 3 letters: 109 (3.6 s) | 2 words, 5 and 8 letters: 251 (8.4 s) / 330 (11.0 s) / 533 (17.8 s), theme poppy | 3 words, 8, 8 and 9 letters, long sentences: 812 (27.1 s) |
| L07 | 2 parts: 190 (6.3 s) | 3 parts: 238 (7.9 s) / 318 (10.6 s) / 538 (17.9 s), theme statsAurora | 5 parts, long names: 677 (22.6 s) |
| L08 | 2 steps: 128 (4.3 s) | 5 steps: 243 (8.1 s) / 360 (12.0 s) / 600 (20.0 s), theme statsUltra | 7 steps, long names: 843 (28.1 s) |
| L09 | 1 pin: 207 (6.9 s) | 4 pins: 266 (8.9 s) / 366 (12.2 s) / 668 (22.3 s), theme dubaiSunset | 5 pins, long names, the chosen pin low and to the right: 697 (23.2 s) |
| L10 | 7 days, 2 page turns: 169 (5.6 s) | 90 days, 12 page turns: 265 (8.8 s) / 366 (12.2 s) / 593 (19.8 s), theme neonNight | 365 days, 20 page turns, long lines: 708 (23.6 s) |
| L11 | 18 icons of 4 kinds, 1 title line: 150 (5.0 s) | 54 icons, 3 title lines: 150 (5.0 s) / 300 (10.0 s) / 600 (20.0 s), theme freshMorning | 96 icons, kicker, 3 long title lines: 600 (20.0 s) |
| L12 | 3 letters: 245 (8.2 s) | 5 letters: 282 (9.4 s) / 372 (12.4 s) / 657 (21.9 s), theme lab | 7 letters, long rows and notes: 772 (25.7 s) |

Contact sheets: `out\review\h07\mmm\sheet-<technique>-<min|mid|max>.jpg` (every audited frame) and `view-<technique>.jpg` (8 frames of each of the three, one image per technique).

## Safe area and the audit (حرکت 07)

Rule of the owner [stated 8 Dec 2026 02:00]: TEXT stays inside the Instagram safe area in every technique: below y 240, above y 1500, and left of x 930 from y 1150 down (the button rail). Decoration (bands, road, rings, lines, mirrors) may fill the whole frame. Constants: `SAFE_TOP`, `SAFE_BOTTOM`, `RAIL_X`, `RAIL_TOP` in `src\shared\props.ts`.

The check is counted, not judged by eye: give any composition the prop `audit: true` and `src\shared\SafeAudit.tsx` measures every text of the frame (DOM, SVG, and canvas text through `data-audit-rect`), boxes what is outside in red and logs it. `node scripts/safe-audit.mjs <outDir> [variants.json] [every]` runs it over whole clips and writes `summary.json`, `audit.json` and one sheet per run.

What the audit does not count, and reports apart: text under 25% opacity (mirrors, fades), text in flight (moving more than 40 px a frame), and text that is still moving and outside by less than 90 px (settling in or just leaving). Words still enter whole from outside the frame (owner's rule of 7 Dec for L02), so a word crosses the unsafe band on its way in.

Result on 8 Dec 2026: default content of all 12 techniques, 364 frames, zero text outside (`out\review\h07\safe-1\`); the 36 min / mid / max runs, 938 frames, zero text outside (`out\review\h07\mmm\`). Before the change the same audit found text outside in 191 of 364 frames (`out\review\h07\safe-before\`).

## Other pieces

| Id | Name | What it is | Props | Length | Sizes |
|---|---|---|---|---|---|
| ChannelLoop | Channel post loop | a short silent loop for a channel post on the full L02 set: one word per colour field, a different bundle transition between every two beats (fan, slash, blinds, split, converge), every word with its own way in and out (masked rise, band reveal, slanted window slide, drop), a ground that never stands still (rings, guide lines, bands, light, grain), then a closing line that holds with the wordmark. Starts on a full first word. Reads the frame size | `words`, `closing`, `wordFrames`, `closingFrames`, `logoOnDark`, `logoOnLight`, `closingGround` | free: words x `wordFrames` + `closingFrames` (9.9 s today), seamless | 1080x1080 and 1920x1080 today |

## Content to technique, short list

| The item has | Use |
|---|---|
| a headline | L01 |
| one hero figure | L04, L10 (if it is days), L03 (if there is a photo) |
| a split into parts | L07 |
| several separate figures | L02 |
| a location | L09 |
| steps in order | L08 |
| a key word or an object | L05, L01 |
| a contrast or a trend | L06 |
| a closing question | L11 as the ground, or L01 |

## Limits known today

- RTL: every clip takes `direction`, but no RTL render has been audited yet (OI-246 c). L06 and L12 work on single letters and are for Latin words only.
- L03, L05: need a real image per item (a photo, an object). No image, no technique.
- English words inside clips are props now (`stepWord`, `stepsLine`, `ofWord`, `dayLabel`, `tag`). `src\reel\Reel01.tsx` still holds «Source:» and its question lines as fixed text (reel level, to be props in the daily reel).
- At the very shortest length a technique is correct but fast (L01 with one sentence: 1.4 s). The engine should ask for the reading time (`readFrames`), not for the minimum.
- A few small corner radii (thin progress bars, the map block, the glass tile of L09) are fixed numbers and do not follow `theme.radius`.

## The daily reel (حرکت 08, 8 Dec 2026)
- `src\reel\DailyReel.tsx` (composition id `DailyReel`) plays a PLAN: `{theme, direction, lang, parts: [{technique, props, frames, offset?, closing?}], end}`. Its length comes from `calculateMetadata` (sum of the parts, each held inside its own range, plus the ending). `src\reel\techniques.ts` is the one table of the twelve techniques.
- Endings [owner 8 Dec 2026]: `A` = the theme end frame (`EndFrame`, 96 frames, «Dubai property market, this week» or the Arabic line) cross faded into the owner's logo motion (124 frames); `B` = the logo motion only. Rule: even day number A, odd B; the trial reel of the day takes the other one.
- `picker\pick.mjs`: pure `pick(item, history, day)`. Returns the plan or `{ok: false, reason: "no plan: …"}`. 15 tests: `node --test picker/pick.test.mjs`. It reads lengths from the clips through `picker\clip-api.cjs`; after ANY change in a clip rebuild it: `npx esbuild picker/clip-api.ts --bundle --platform=node --format=cjs --outfile=picker/clip-api.cjs --external:remotion --external:react`.
- Tables in `picker\tables\`: `areas.json` (63 areas, lat / lon approximate), `objects.json` (27 objects with tags, the missing subjects listed inside), `themes.json` (generated).
- `render-reel.mjs <plan.json | item.json> <out.mp4>`: safe audit of the plan first (a plan with text outside is refused, exit 3, list in `<out>.audit.json`), silent render, then the music step of the engine (`scripts\music-step.mjs`). Writes `<out>.plan.json`, `.audio.json`, `.timing.json`.
- `l01Beats(captions, upper, phrases)`: key phrases on one beat, a figure with its unit, short words joined, `upper: false` for Arabic.
- RTL: `scripts\variants-rtl.mjs` writes 22 Arabic variants of the 12 techniques, `scripts\safe-audit.mjs` measures them, `scripts\audit-views.py <dir>` builds the sheets to look at. L06 and L12 are never given to an Arabic item (they play with Latin letters). Digits are Latin, in the number face of the theme. Known: the vertical word of L02 is a rotated Arabic line (readable, joined), not a horizontal one.

