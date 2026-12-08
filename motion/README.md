# motion: the Remotion renderer of the daily reel (TEST branch)

Copy of the motion lab (`platform\motion-lab` on the owner's PC), made by `scripts/export-motion.mjs` there.
Do not edit here: change the lab, run its tests, export again.

- `render-reel.mjs <item.json | plan.json> <out.mp4> [--day YYYY-MM-DD] [--history history.json]`: plans the item
  (`picker/pick.mjs`), measures the Instagram safe area on stills of the whole reel (a plan with text outside is
  refused, exit 3), renders the video, adds the music of the engine when the music folder is there.
- `picker/clip-api.cjs` is built from the clips, not stored: `npm run api`.
- Tests: `npm test` (the picker and the reading time rule).
- `test/`: the three news of the review of 8 Dec 2026 (one also in Arabic), each with the history it meets and the
  job of its post and story (`studio/stills06c.mjs`).

Not in this repo, because it is public: bank pieces, kit photos and textures, item photos, music. Without them the
picker leaves out what needs them (it reads what is on disk) and the reel is still whole. Licences of what IS here:
fonts SIL OFL 1.1, `public/assets/icons3d` Microsoft Fluent Emoji (MIT, text beside them), lucide icon shapes (ISC,
`public/assets/licences`), the rest is DubiLook's own.
