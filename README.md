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

## The hand-drawn version (2026-12-23, evening)
Replaces the 3D look. Chosen by Kries: DarthNox "B", painted rainy street, close to a modern hand-drawn brawler.
- `art/source/` holds the originals (AutoSprite clips, street panels). The bakers read them from `raw/b` and `raw/fx` (same names; `raw/` is not in git, copy them there first).
- `tools/bake_fighter.py`, `bake_stage.py`, `bake_fx.py` upscale (Real-ESRGAN animevideo v3, expected in /home/claude/esr), trim, anchor at the feet and pack into `src/assets/hd/`.
- `src/view/clips.ts` says which drawing shows at which tick. `atlas.ts` = sprite shader (light from the lamps, outline light, red coat for team 2, reflections). `street.ts` = everything that moves in the street. `fx.ts` = wave, impacts, sparks, splashes, cracks.
- Wall bounce: a falling fighter that reaches the stage edge at speed 6+ sticks 9 ticks (`state 'wall'`), then flies back 5.5/9. Max 2 per juggle, damage drops 9% per air hit, free after 12.
- `node tools/play.mjs OUT 1920x1080 moves|wall|menu` photographs the real game.
- Window shadows are real walk clips (`tools/bake_folk.py`), laundry in the washers is drawn in the street shader.
- The art is in `public/art/` as separate files next to the page (fetched at start, with a loading bar); `index.html` holds only code.

## Kries (2026-12-23)
AutoSprite "Kries Street B" `cmy0h5fkf0014cwqq8408dmxu`, poses "Guard HD" `cmy0h6jnr005uxx6suzso5icx`, "Blade guard" `cmy0hd0bc002il241x38pbwon` (start sword attacks from this one), "Lying" `cmy0hco1t001bl2413gjdj92h`. Originals in `art/source/kries` (the bakers read `raw/k`).
Bake: `tools/bake_fighter.py kries`, `tools/bake_fx.py kfx`. Moves follow the mod: fists, sword finisher, Draw Cut (D>A), Void Surge (D^A, hold), Severed Space (DvA), Shadow Rush (D>J), Phantom Flurry (DvJ), Swap (DJA). `Fighter.shadow` is plain data, 75 ticks; moves with `echo` are repeated by it.
New fighter: character in `sim/moves.ts`, clips in the baker, drawings in `view/clips.ts`, card in `menu.ts`, colours for team 2 in `view/atlas.ts` (uSwap).
Balance check, 200 computer fights: Kries 58%, DarthNox 42%.

## Menus
`src/menu.ts`: modes, fighter choice, controls. Keys can be changed for both players (`src/view/input.ts`), are remembered in the browser and shown as printed on the keyboard (AZERTY too, in browsers that tell). Touch: button size and side.

## Mathilde, Cod1eh, J4Jc3, Godschalk (2026-12-23, night)
AutoSprite characters: Mathilde `cmy0jv9r6000x130v2isnjc5o`, Cod1eh `cmy0ju097005vjtdbyw2s8okr`, J4Jc3 `cmy0k9nhp009gjtdb5t1cxh7v` (the short one; "J4Jc3 Street" is an obsolete giant), Godschalk `cmy0jume4000e130v1zp8p56m`. Each has the poses "Guard HD" and "Lying".
J4Jc3 is about 71% of a normal height on purpose (Kries asked for it): `SIZE` in the baker, `tall: 58` in `moves.ts`.
- Originals in `art/source/{m,c,j,g}` as webp; the bakers read png from `raw/{m,c,j,g}`, convert first. `bake_fighter.py NAME [proof.png]` keeps upscaled frames in `raw/cache`, so a second run is fast. `find_loop.py` finds a clean stride, `make_portrait.py` the menu card.
- Effects: `bake_fx.py mfx` (Mathilde, J4Jc3) and `gfx` (Cod1eh, Godschalk).
- New in the engine: grabs (`hold`, `carry`, `reel`, state `held`, `dizzy`), helpers (`summon`), seeking and falling shots, smoke that slows, magazine, heals.
- `main.ts` `gather()` loads only the fighters of the match, at the size the screen needs, and frees the rest.
- Balance, 40 computer fights per pair: all between 44% and 57%; median fight 51 s. Pictures: `node tools/play.mjs OUT 1280x720 hero:NAME | pair:NAME | all`.

## Practice
Menu > Practice. `practice(m, does, energy)` in `sim.ts` marks a match: no one drops below 1 health and everybody refills on recovery; the dummy stands, blocks, jumps or fights. `Match.practice` also counts last hit, combo and best combo. On screen: move list left, damage right; settings in the pause menu.

## Music
`public/music/urban_jungle.mp3` is Kries's own track "Urban Jungle" (Suno, from the mod's Sunset Rooftop stage), fetched after the first click, looped whole. Its on/off is in Controls and remembered.

## Godschalk after his first playtest (2026-12-23)
A bullets: the second in a row knocks down; at most 2 bullets hit one fighter until he is back up (`Fighter.shot`). Beam starts at tick 24 and reaches 300 (was 11 and 640). Skulls at 25 and 34 (was 11 and 16). Reload after 240 ticks (8 s) without attacking, jumping, blocking or being hit. J4Jc3's hammer shock: 55 to each side (was 110).
