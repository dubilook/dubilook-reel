import { continueRender, delayRender, staticFile } from "remotion";

// Local font files only (no network at render time).
// Anton + Manrope: kit `rang-01/brand/fonts`. Barlow Condensed: @fontsource (OFL-1.1),
// because the kit holds only its licence text, not the font file.
const FACES: { family: string; file: string; weight: string }[] = [
  { family: "Anton", file: "fonts/anton.woff2", weight: "400" },
  { family: "Manrope", file: "fonts/Manrope-Latin-Variable.woff2", weight: "200 800" },
  { family: "Barlow Condensed", file: "fonts/barlow-condensed-latin-600-normal.woff2", weight: "600" },
  { family: "Barlow Condensed", file: "fonts/barlow-condensed-latin-700-normal.woff2", weight: "700" },
];

let started = false;
export const fontsReady: Promise<void> =
  typeof document === "undefined"
    ? Promise.resolve()
    : (() => {
        if (started) return Promise.resolve();
        started = true;
        const handle = delayRender("lab fonts");
        return Promise.all(
          FACES.map(async (f) => {
            const face = new FontFace(f.family, `url(${staticFile(f.file)}) format("woff2")`, {
              weight: f.weight,
              style: "normal",
            });
            await face.load();
            (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
          }),
        )
          .then(() => continueRender(handle))
          .catch((e) => {
            console.error("font load failed", e);
            continueRender(handle);
          });
      })();
