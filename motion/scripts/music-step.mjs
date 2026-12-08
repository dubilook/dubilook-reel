// [harakat 08] The music step of the reel, the SAME rules as the engine's `studio/build-reel.mjs` (lines 66 to 87 and
// 132 to 139 on branch `studio`, b329c95): licence gate, day based pick, fades that follow the real length, and the
// `audio.json` record. Kept line for line with the engine so that, at the move, both renderers call ONE module
// (plan part 2.4). Nothing here knows which renderer made the video.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ff = (a) => {
  const p = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" });
  if (p.status) throw new Error("ffmpeg failed");
};
/** Licence gate: a folder with LICENSE.json whose "active" is false yields no track. */
const licenceFor = (dir) => {
  const f = path.join(dir, "LICENSE.json");
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
};

/** which track the reel of `runDate` gets: two days in a row differ, and the trial reel differs from the reel */
export function pickTrack(music, runDate, which) {
  const none = { track: null, trackStart: 0, licence: null };
  if (music === "none" || !music) return none;
  const isFile = fs.existsSync(music) && fs.statSync(music).isFile();
  const dir = isFile ? path.dirname(music) : music;
  const licence = fs.existsSync(dir) ? licenceFor(dir) : null;
  if (licence && licence.active === false) {
    console.warn(`! ${licence.provider} licence marked inactive — no music used`);
    return { ...none, licence };
  }
  if (isFile) return { track: music, trackStart: (licence?.tracks || []).find((t) => t.file === path.basename(music))?.start_sec || 0, licence };
  if (!fs.existsSync(music)) return none;
  // Prefer the registered list (enabled tracks + their start points); fall back to a folder scan.
  const reg = (licence?.tracks || []).filter((t) => t.enabled !== false && fs.existsSync(path.join(music, t.file)));
  const tracks = reg.length ? reg.map((t) => t.file).sort() : fs.readdirSync(music).filter((f) => /\.(mp3|m4a|wav|aac|flac|ogg)$/i.test(f)).sort();
  if (!tracks.length) return { ...none, licence };
  const day = Math.floor(Date.parse(runDate + "T00:00:00Z") / 864e5);
  const file = tracks[(day * 2 + (which === "trial_reel" ? 1 : 0)) % tracks.length];
  return { track: path.join(music, file), trackStart: reg.find((t) => t.file === file)?.start_sec || 0, licence };
}

/** silent mp4 + the day's track -> `outFile`, and `<out>.audio.json` beside it. `seconds` is the real length of the video. */
export function addMusic({ silent, outFile, seconds, music, runDate, which }) {
  const { track, trackStart, licence } = pickTrack(music, runDate, which);
  if (!track) console.warn("! no music found (" + music + ") — building WITHOUT audio. Instagram shows muted reels less.");
  const DUR = seconds;
  // loop if short, trim to the reel, 0.4 s fade-in, 1.8 s fade-out, level to about -14 LUFS (Instagram's own target)
  const audio = track
    ? ["-ss", String(trackStart), "-stream_loop", "-1", "-i", track, "-map", "0:v", "-map", "1:a",
       "-af", `atrim=0:${DUR},asetpts=N/SR/TB,afade=t=in:d=0.4,afade=t=out:st=${(DUR - 1.8).toFixed(2)}:d=1.8,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000`,
       "-ac", "2", "-c:a", "aac", "-b:a", "192k", "-t", String(DUR)]
    : ["-an"];
  // the picture is not encoded a second time
  ff(["-i", silent, ...audio, "-c:v", "copy", "-movflags", "+faststart", outFile]);
  const record = {
    reel: which, run_date: runDate, built_at: new Date().toISOString(),
    audio: track ? { type: "music", file: path.basename(track), start_sec: trackStart, provider: licence?.provider ?? "unknown", plan: licence?.plan ?? null,
                     licence_account: licence?.account ?? null, licence_active_at_build: licence?.active ?? null }
         : { type: "none" },
  };
  fs.writeFileSync(outFile.replace(/\.mp4$/i, "") + ".audio.json", JSON.stringify(record, null, 2));
  return record;
}
