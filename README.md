# DoD Fighter 2 (rebuild)

Browser brawler with a depth lane, 3D toon graphics, 1v1 to 3v3. A separate project from the OpenLF2 mod
(`main` branch of Kries-Dev/DoDFighter); nothing from Little Fighter 2 is used here.

`npm install`, `npm run dev`, `npm test`, `npm run build` (one self-contained `dist/index.html`).

- `src/sim/`: the match. Plain data, 30 ticks a second, own random numbers, no graphics. Same inputs give the same
  match, and it can be copied and replayed: that is what rollback online play needs (tests cover it).
  `moves.ts` holds every attack as data; numbers start from the mod's DarthNox. `ai.ts` plays by pressing buttons.
- `src/view/`: three.js. Reads the match, never changes it. `poses.ts` maps states and moves to animation clips.
  `audio.ts` makes all sounds in code.
- `tools/`: `poses.html` (clips as contact sheets), `shoot.mjs`, `play.mjs` (photographs the real game move by move;
  needs `npm run dev` and Chrome). `#test` in the address gives `window.dod` for stepping by hand.

## Fighter model pipeline
AutoSprite `generate_character_3d_model` (50 credits, ~18 min) from the 2D base image, then
`generate_character_3d_animations` (5 each, ~5 min). DarthNox: character `cmwbyt2s9008lsxrgic7ttmeq`, 16 clips.
Download `riggedModelUrl`, then gltf-transform: resize 1024, webp 90, weld, simplify `--ratio 0.14 --error 0.004`,
resample, prune: 24 MB becomes 2.3 MB (`src/assets/darthnox.glb`). The model comes without a weapon; the rapier is
built in `src/view/fighter.ts` and sits in the right hand bone. Hips are pinned in x/z: the match moves fighters.

## Not there yet
Online play, more fighters, items, grabs, stage mode, music. Speed on real machines is unmeasured.

## Art direction (2026-12-23)
The user finds the chibi 3D version fluid but not good looking: fighters too large, not sleek. Wanted: a hand-drawn
modern arcade brawler look (ink lines, painted streets, tall slim fighters, smaller on screen) with Little Fighter
combat. Concepts in `art/concept/`: AutoSprite characters DarthNox Street A `cmy08wkfe00488opjgwzg7krw`, Street B
`cmy08wx7o0008ymx0wld14amy`; fighters at 27% of the screen height in the mock-up. Waiting for his choice.
