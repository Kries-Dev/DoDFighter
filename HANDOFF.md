# DoD Fighter: handover (updated 2026-12-06)

Start a new chat with: *"Continue DoD Fighter. Read HANDOFF.md in
github.com/Kries-Dev/DoDFighter first."* Then clone the repo and read this file,
`STYLE.md`, `mods/darthnox/README.md` and `docs/roster.md`.

## Start here (state at 2026-12-06, end of the J4Jc3 session)

**Kries changes made on the user's PC (2026-12-22 evening), saved here 2026-12-23:** Phantom Flurry in the air (hit_Dj 290,
`physics.lua`), softer and slower phantom blades, shadow throws blades, bigger cross slash, new sphere/burst/blade/wave
sprites. They were edited in the game folder directly: `tools/make_kries*.py` does NOT know them, so rerunning those
generators would undo them. Before changing files, compare with the user's folder.

**Online server, room codes, auto-updater (2026-12-23):** the user doesn't want Radmin VPN.
- **Relay** (`tools/relay/main.go`): many rooms side by side, 4-character codes, a room ends without touching the
  others. `install.sh` installs it as a systemd service (prebuilt `relay-linux-*`); it is pasted as the cloud-init
  script of an Oracle Always Free VM, plus one VCN ingress rule (TCP 12345). Rebuild all three binaries after a change.
- **Server:** Oracle Always Free VM `dod-relay`, Frankfurt, public IP `92.6.195.234` (created 2026-12-23), built in as
  `network.server` in `net_relay.lua`. Not confirmed reachable yet: the cloud sandbox can't open port 12345, only the
  user's PC can test it. **NEXT: once he hosts and sees a room code, publish to friends when he says so.** If Oracle
  reclaims the VM (idle), recreate it with the same script and change the address here.
- Screen: Host (shows the code) / Join (type it) / Other server (own relay, saved as `dod_server`).
- **Test:** `python3 tools/nettest/run.py OPENLF2_DIR` (luajit, lua-socket): real relay + real Lua, 5 PCs in 2 rooms.
  The screen itself has not been seen in the real game yet.
- **Launcher** (`tools/launcher/DoDFighter.cs`, build with `build.sh`, commit the exe): on each start it makes the folder
  match the newest commit of a branch. Friends follow **`release`**; the user's PC follows **`main`** (`channel.txt`
  holding `main` next to the exe). So pushing to `main` installs on the user's PC; **publish to friends only when he
  says so: `git push origin main:release`**. The `release` branch doesn't exist until the first publish.
  Log: `config/launcher.log`; files edited by hand are copied to `config/replaced` before an update.
  Build ONLY with `build.sh` (Microsoft's .NET 4.5 reference files): the first versions, built against Mono's libraries,
  crashed on Windows at once (MissingMethodException: string.TrimEnd(char)). Crashes show in Windows' Application log.
  `Play without updating.bat` starts the engine directly. The engine (openlf2.exe) is not updated by it. The user and friends can only play together on the same version.

**How the last sessions worked (cloud chat linked to the user's PC):**
- Work in a cloud workspace: `git clone --depth=1 https://github.com/Kries-Dev/DoDFighter.git`, commit as
  Kries-Dev, push to `main` with that exact URL (lowercase URL gives a "moved" notice), check with
  `git fetch --depth=1 && git status -sb`. Shallow: no HEAD~1, so don't count on history.
- **The game the user plays is `C:\Users\Chris\OneDrive\Bureaublad\DoD Fighter`** (mod at `mods\darthnox\`, data
  files in `mods\darthnox\assets\`). Install = copy changed files into `/mnt/user-data/outputs/...`, then
  `device_commit_files` (stagedPath -> devicePath, `force: true`). No device_bash: no relaunch from here; the user
  restarts the game. Read access also to `C:\Users\Chris\Downloads` and `...\Bureaublad\DoDfighter`.
- LF2 data: extract `LF2_v2.0a.exe` (user's `config` folder upload, or ask) with `tools/lf2_installer.py`
  (own installer format, overlay `wwgT)H`), decrypt .dat (key `SiuHungIsAGoodBearBecauseHeIsVeryGood`, skip 123)
  into `lf2txt/` (text) and keep `lf2x/` (sprites). Generators take these as arguments:
  `python3 tools/make_j4jc3.py mods/darthnox/assets LF2TXT`, `python3 tools/make_j4jc3_fx.py mods/darthnox/assets LF2X`.
- OpenLF2 engine source: clone `github.com/OpenLF2/OpenLF2` and read `scripts/base/game/*.lua` before guessing.
- **AutoSprite** (autosprite.io is blocked from the cloud): the built-in browser fetches signed URLs from
  `list_spritesheets`, a canvas packs frames into a webp, a javascript_tool result padded with `'x'.repeat(120000)`
  spills to `/tmp/claude-tool-results/*.txt`, Python decodes the base64 between BEGIN/END. ~2,900 credits left.
  J4Jc3 character `cmxayfidt00xehm3fijjps6hl`, Idle Lock pose `cmxaygxkp00ugz2shluridasp`.
- Nothing can be run in the engine here: every change is untested until the user plays. Send a preview PNG
  (`tools/preview_j4_hold.py OUT.png FRAMES...` places a held weapon with the engine's exact math).

**Done recently (all pushed and installed):** online play over a relay for 2-8 PCs via Radmin VPN
(`tools/relay`, `net_relay.lua`, `net_screen.lua`, `menu_back.lua`); balance passes on Mathilde and DarthNox
(moon-slash roof DvA, parry -> crescent shot); new fighter **J4Jc3 (88)** with four rounds of playtest fixes (see the
J4Jc3 entries below and `mods/darthnox/README.md`).

**Kries (92), new 2026-12-06:** the user's own swordsman (from his cosplay photo; he first asked for a
Wesker/Vergil look-alike, declined as protected characters, so the look is original). Rudolf base, shadow
mechanic, objects 93-99. Full move table in `mods/darthnox/README.md`; Lua in `objects.lua` (shadow tracking,
mirroring from the shadow, sphere targeting, swap), `control.lua` (swap needs a shadow), `ai.lua` (`kries`).
Art: 19 AutoSprite clips (95 credits, ~2,800 left) packed in the browser at 96 px and sent back in 10 chunks
of 240k base64 chars (the device bridge truncates results above ~260k chars). Untested in game: check the shadow
persists, the swap, the mirrored effects, the run-frame afterimages (object_data opoint change).

**Kries third round (2026-12-06):** black shadow, 2 s life; all effects redrawn clean (no hashed dither:
flat bands, fades by erosion); no run afterimages; combo finisher = Rudolf's sword finisher (rudolf_frame 70-79);
roundhouse on jump + A and run + A; Shadow Rush ends in a delayed rift along the path (k_gust action 40,
k_rift.bmp 300x60). The user drew his own Firzen-style run kick over Firzen's sheet layout (`art/kries/firzen_kick_sheet.png`,
10x7 cells of 150 px, black background flood-filled away); FKICK pictures 104-109, placed with Firzen's centres.
He may send more sheets in the same layout: same recipe.
Fourth round: pack3.webp (run cycle, jump that stays in frame, slash flurry; 15 credits); DvJ is now Phantom
Flurry (k_slash.bmp, k_gust actions 60-94; object 97 blades unused); afterimages keep his detail (dark ramp).
LF2 sprite BMPs are RLE8: PIL can't read them, use the small decoder pattern in this session (or resize_darthnox.py
reads only uncompressed).

**Godschalk (53), new 2026-12-08:** support gunman over Henry; objects 54 bullet, 55 money angels, 56 coin
(ids 53-60 are free in LF2's data.txt). autosprite.io is reachable from the cloud workspace again: clips download
with curl from the signed sheetUrl (no browser step). The PC bridge changed: device_commit_files is gone; check
which device tools exist before installing. README has the move table; test with tools/ktest/gtest.lua.
Round 3 (same day): run A is a pistol whip too (only A fires a bullet); bullet range ~200 px (4 x 44 + 24);
specials -30% MP (laser 132, chase 189, angels 210, coin 42, spin 105, milk 100 HP + 105 MP); the coin's
stone breaks apart on landing (physics.lua stone_break via weapons.break_apart). PICKUP FIX: authored punch
frames must carry Rudolf's itr kind 2 box (make_kries.pickup()) and rowing frames kind 7, or the fighter can
never pick up items or drink. Both Kries and Godschalk now have them (gtest "pickmilk" confirms frame 115).
Round 4: three new AutoSprite clips appended to art/godschalk_pack.png (rows 17-19: roll, drink, toss;
sheet rows 19-23 = pictures 76-94). Roll 102-107 is a real somersault; drink 55-58 uses the free hand at
his mouth with an authored wpoint so the game's own bottle is drawn there (no painted bottle); D>J Hip
Toss 310-318 (70 MP, command grab, 70 damage on the slam, CPU uses it up close). gtest: roll, hiptoss, drink.
Round 5: make_godschalk_sheet.py erases the painted bottle (and its hand) from the DvA pictures and the
hanging far arm from the drink pictures (no three arms); the hip toss throws ~140 px away (throwvx 8,
throwvy -6; gtest hiptoss + hiptossL). control.lua drops a held item when Kries or Godschalk starts a
special (frames 200+), since our move frames have no hand point (gtest dropmilk).

**HEADLESS ENGINE TESTS (new 2026-12-06, use them!):** OpenLF2 builds in the cloud workspace:
`apt-get install libluajit-5.1-dev libbz2-dev libssl-dev libav*-dev libcurl4-openssl-dev`, build SDL3 from
github.com/libsdl-org/SDL (release-3.2.x, cmake+ninja, install), then in the OpenLF2 clone
`cmake --preset release && cmake --build --preset release`. Copy `mods/darthnox` to a scratch dir, add
`tools/ktest/ktest.lua` and the line `extend=base/ui/flow|ktest.lua` to its manifest, then run
`build/release/openlf2 --headless --installer LF2_v2.0a.exe --config-dir /tmp/c --mod DIR --scripts scripts --input-trace ",,,,"`.
ktest.lua plays scripted matches (cases at its top: enter frames, hold keys, CPU vs CPU) and dumps fighter
and object state; mods have no print, so the dump comes out as the error message in the log (grep KTEST).
This found every Kries bug of the first version (no shadow, slides, no burst, no run afterimages).

**J4Jc3 open points to check with the user:**
- Hammer strike = two-handed slam built from existing poses (76/28/54/30). If it still looks stiff, generate a real
  two-handed slam clip in AutoSprite (poses with empty gripping hands; place the hammer with wpoints).
- Hammer carry: back fist, tilt 30 deg, drawn in front (cover 0); block holds it upright (cover 1).
- Thrown hammer: 30% speed + full gravity (`weapons.lua`). One hammer per J4Jc3 (`control.lua` + `objects.lua`).
- Jack summon (DJA) now 100 HP. Fire breath half damage. Jump kick dvy -15. Grab reaches air (160 px up) and
  falling/dizzy foes, not lying ones (no bdy). Headbutt spawns Monk's dust (henry_wind 204, action 20).
- Slow swing frames apply to every weapon he holds; other fighters use the hammer like a bat.
- Friends online need the identical build: rebuild/zip the folder for them after changes.

## What this is

An OpenLF2 (Little Fighter 2 remake) mod with original fighters. Everything
lives in **one mod**, `mods/darthnox/`, which is loaded with
`--mod mods/darthnox`. The user wants Claude to **do all file operations
itself**: copy files, install, push and relaunch, never give manual steps.

| Where | Path |
|---|---|
| Repo (push to `main`, git identity Kries-Dev) | `github.com/Kries-Dev/DoDFighter`, last clone in the old session's scratchpad |
| Installed game | `C:\Users\Kries\AppData\Local\Programs\OpenLF2\` (mod at `mods\darthnox\`) |
| LF2 installer (headless runs need it) | `C:/Users/Kries/AppData/Roaming/OpenLF2/LF2_v2.0a.exe` |
| Game settings | `%APPDATA%\OpenLF2\config.json` (upscaling set to `linear`; xBRZ made the menu blank) |
| Engine source (read it, don't guess) | `github.com/OpenLF2/OpenLF2`; scripts are also in `...\OpenLF2\scripts\base\` |

**Install:** copy `mods/darthnox` from the repo over the installed one.
**Relaunch:** first `taskkill //IM openlf2.exe //F` (old windows stay open and the user may test a stale build), then
`cmd.exe //c start "" openlf2.exe --mod mods\darthnox` from the game folder.

## Content so far

| Thing | ID | Data | Notes |
|---|---|---|---|
| DarthNox (musketeer, rapier) | 61 | `assets/darthnox.txt`, generated by `tools/darthnox_moves.py` | base mechanics: Deep (1); normal damage taken; deals +10% damage (`object_data.lua` `damage`, crescent too) |
| Crescent (his D>A projectile) | 62 | `assets/crescent.txt` | `tools/make_crescent.py` |
| Mathilde (jester, bo staff) | 63 | `assets/mathilde.txt`, generated **whole** by `tools/mathilde_moves.py` | base: Davis (11); takes +10% damage (armor 91); fastest walk and run |
| Cod1eh (ninja, hidden blade) | 68 | `assets/cod1eh.txt`, generated **whole** by `tools/cod1eh_moves.py` | base: Rudolf (5), whose A throws shurikens; normal damage taken |
| Kunai / smoke / rope blade | 69 / 70 / 71 | `c_kunai.txt`, `c_smoke.txt`, `c_rope.txt` (generated) | art from `tools/make_cod1eh_fx.py` |
| Homing staff / tornado / extending pole / diagonal pole | 64 / 65 / 66 / 67 | `m_staff.txt`, `m_tornado.txt`, `m_pole.txt`, `m_pole_d.txt` (all generated) | art from `tools/make_mathilde_fx.py` |
| Bandit restyle (stock fighter 30) | — | `assets/bandit_0.bmp` (pictures 0-69) from the user's edit `art/bandit_0_edit.webp` via `tools/import_sheet.py` | `object_data.lua` `RESTYLED` swaps the sheets; data stays stock. `assets/bandit_1.bmp` (70-139: hurt, run/dash attack, weapon moves, ice/fire) from the user's `art/bandit_1_edit.webp`, fitted frame by frame onto the stock sheet (`import_sheet.py ... STOCK.bmp`: that edit's proportions drifted). `import_sheet.py` also peels the white fringe off upscaled edits; **ask for edits on a black background** (2026-11-15 re-upload: no outline, both sheets fitted to the stock frames). (`tools/recolor_bandit.py` was a stop-gap before the user's sheet arrived; the first upload had the same sheet twice) |
| Urban Bridge stage | bg id 61 | `assets/bg/bridge.txt` + `.bmp` | side walls x 60–734 (`camera.lua`); music Gravity Stars (WMA 8) |
| Mark restyle (stock fighter 32) | — | `assets/mark_0/1.bmp` from `art/mark_0/1_edit.webp` | `RESTYLED` like Bandit; DoD tank top, red trousers |
| EVS Fanboy / EVS Hunter (grunts) | 72 / 73 (catalog, hidden) | `assets/evsfan.txt`, `evshunt.txt` + sheets, made by `tools/make_grunt.py` | In stage 1 every Bandit/Hunter **keeps id 30/31 but uses this data** (`SWAPS` in `stage_mode.lua` seeds `state.records`), so they stay grunts: no get-up invincibility, no "Com" label, stock AI. The engine decides grunt vs hero by id (30–39 / 30–49), never give grunts their own id in play. Portraits are idle-frame crops (stand-ins) |
| Ironhide (computer-only) | 74 (catalog, hidden) + wave 75 | `assets/ironhide.txt`, `ih_wave.txt`, generated **whole** by `tools/make_ironhide.py` from LF2's Deep (decrypted, `stock-sprites/deep/`) | the user's sheets `art/ironhide/` -> `ironhide_{0,1,2}.bmp` (`import_sheet.py ... deep_N.bmp`; it now counts the stock sheet's whole rows, Deep's third sheet has 4). Specials: D>A two waves +-15 degrees in depth (`hit_j` 56/44; measured, the theory value 4 gave only ~10 degrees), DvA straight-up launcher with two spins (hit dvx 1: a dvx 0 hit gets the engine's default push of 5), D>J 100 MP, 6 frames shorter (~221 px instead of ~360), 2 hits. Deep's D^J and grab D>J removed; Keeps Deep's voice (`045`, the user's call; the no-045 rule is for their own fighters). Sheets imported at fixed scales 0.61 / 0.59 / 0.44 (`import_sheet.py ... deep_N.bmp SCALE`): the user's three sheets were drawn at different sizes. AI in `ai.lua`. Portraits are idle-frame crops (stand-ins). Not yet seen in game: hidden from select, so it needs a stage spawn or "unlock hidden characters" |
| Urrbot (computer-only) | 76 (catalog, hidden) + ball 77, big spike 78, icicle row 79 | `assets/urrbot.txt`, `ub_ball.txt`, `ub_spike.txt` (+ `ub_spike.bmp`), `ub_column.txt`, all generated by `tools/make_urrbot.py` from LF2's Freeze (decrypted, `stock-sprites/freeze/`) | the user's sheets `art/urrbot/` -> `urrbot_{0,1,2}.bmp` at fixed scales 0.61 / 0.61 / 0.59 (~73 px like Freeze). D>A ice ball 60% faster (dvx 9 -> 14); D>J icicle row adds a fourth spike after Freeze's three, 1.4x his largest (sprite and boxes scaled; hitbox 141 px tall vs 101), row 291/335/405/490 in a test; no D^J whirlwind, no DvJ ice sword. AI in `ai.lua`. Portraits are idle-frame crops (stand-ins). Boss of stage 1-2 (375 HP) |
| Sunset Rooftop / Rooftop at Night | bg 62 / 63 | `assets/bg/roof*.txt` | stage 2-1..2-4 / 2-5; walls 90–1749 / 50–863 |
| Cell Block / Barracks / Throne Hall | bg 64 / 65 / 66 | `assets/bg/cells*`, `barr*`, `hall*` | stage 1-3 / 1-4 / 1-5; lamp flicker via `build_stage.py lamps=` boxes (commands in `docs/STAGES.md`) |

Moves, frames and damage are in `mods/darthnox/README.md`; balance numbers for
the whole cast are in `docs/roster.md`.

### Mod Lua (each extends a base module)

| File | Does |
|---|---|
| `catalog.lua` | adds fighters and spawned objects (`fighters_added`, `spawned`) and the stage |
| `object_data.lua` | merges our frames over the base fighter (`FIGHTERS` table: base id, sound swaps); shifts inherited hitboxes to our sprite centre; `RESTYLED` swaps sheets of stock fighters (Bandit) |
| `match.lua` | per-fighter damage taken (`DEFENCE`); Urban Bridge music |
| `object_data.lua` damage | DarthNox's attack boxes (kind 0) x1.10 on every frame, inherited ones too, and his crescent (`OBJECT_DAMAGE`) |
| `combat.lua` | DarthNox's parry/counter; Mathilde's tornado lifts each fighter once with half landing damage; crescent (62) and homing staff (64) shrug off their first clash (`TOUGH`) |
| `objects.lua` | Mathilde's clone gets 15 HP |
| `ai.lua` | computer control for DarthNox's and Mathilde's specials |
| `physics.lua` | Mathilde's combo (270–281) keeps going through a landing |
| `camera.lua` | side walls per stage (`WALLS`) |
| `stage_mode.lua` | **replaces** base/game/stage (copy + 2 changes marked DoD): reads `mods/darthnox/stage.dat`; `SWAPS` fighters per stage group |
| `stage.lua` | which background each stage-mode sub-stage uses (`STAGES`), swapped between sub-stages |
| `music.lua` | menu music: LF2's `bgm/main.wma` becomes ours (`assets/bg/menu.wma`, the user's "SFA MAX"), kept playing between menus |
| `weapons.lua` | sky drops: only bat (100), baseball (121), boomerang (124), crate (151), milk (122), beer (123); hoe, knife and stone are swapped out |
| `launch.lua` | launch screen without credits, version label or website entry/links |
| `screenpack.lua` | extends `base/ui/flow`: every screen draws through a wrapped context that swaps LF2's `pe/*` menu sheets for ours (`assets/ui/`), draws the storm/rain/lightning backdrop for `pe/menu_backN`, our logo for LF2's logo strip, and recolours menu fills/text blue -> black/white/red |

**Adding a fighter:** add it to `fighters_added`, the `FIGHTERS` base table and
`DEFENCE`, list its assets in `package.manifest`, and give it a generator
script modelled on `mathilde_moves.py`.

## Art pipeline (locked style: see STYLE.md)

- AutoSprite MCP connector. DarthNox's character is `cmwbyt2s9008lsxrgic7ttmeq`
  with Idle Lock pose `cmwbz0zox002d5fd9bu6f138p`. Mathilde's is
  `cmweo6j3b0098no9evut0e4hc` with Idle Lock `cmweo9ic100x98k4i5243qga7`.
  About 2,760 credits left.
- **Every clip** is a `custom` kind with `turboMode` first_frame from the Idle
  Lock pose. Loops also get `last_frame_pose_id`. Use 16 frames at 256 px, and
  say the weapon is "fully visible in every frame".
- Clip names don't come back from AutoSprite. Download everything, build a
  contact sheet to identify clips, then pick frames with `@a/b/c` (0-based).
  Skip frames where AutoSprite painted props (a giant fist, a bomb, red
  streaks) or cropped the hat.
- **Converter:** `tools/autosprite_to_lf2.py OUT s0.345992 ROW_SPEC...`. The
  scale is locked. Row flags:
  - `ground` stands each frame on its own feet (for jumps and flips)
  - `trail` and `blades` add afterimages
  - `ice` and `burn` recolour for frozen and burning frames
  - `aura`, `frostaura` and `fireaura` add a glow
  - `bladeglow` glows the blade only

  The output is always called `darthnox.bmp`, so rename it. The exact rebuild
  commands for both sheets are in `README.md` / `STYLE.md`. Mathilde's 25 rows
  are listed in `mathilde_moves.py` (the picture constants).
- **Portraits:** `tools/autosprite_portrait.py`.
- **Sounds:** mp3 → `tools/to_wav.ps1` → `tools/prepare_sfx.py` (trims
  silence, normalises).
- **Music:** `tools/to_wma.ps1`. It must be WMA 8.
- **Stages:** `tools/image_to_stage.py`.

## Sending the game to someone (2026-11-20)

`powershell -ExecutionPolicy Bypass -File tools\make_package.ps1` builds
`Downloads\DoD Fighter\` and `Downloads\DoD Fighter.zip` (~55 MB): the installed
OpenLF2 engine (no uninstaller, no other mods), `mods\darthnox` from this repo, and
`DoD Fighter.exe`, a tiny launcher (`tools/launcher/DoDFighter.cs`, compiled with the
csc.exe that ships with Windows; icon from `art/ui/logo_circle.webp`) that runs
`openlf2.exe --mod mods\darthnox --config-dir .\config`. The LF2 installer is not
bundled: on the first start OpenLF2 asks to download it from archive.org into
`.\config` (one click). `READ ME - DoD Fighter.txt` explains online play: OpenLF2's
"Network Game" (TCP 12345; a virtual LAN like Radmin VPN/ZeroTier/Tailscale, or port
forwarding). Both players need the identical package: OpenLF2 compares the
engine/scripts/mod profile and refuses a mismatch, so rebuild and resend the zip
after every change. Seen in the real game: launcher -> download prompt (empty
config), and with the installer present -> the DoD menu with "network game".

## Testing: headless probe mods

Scripted menu input doesn't get past the title screen. Instead:
1. Write `mods/probe/` with the manifest `requires=darthnox@1` and
   `extend=base/ui/title|title.lua`.
2. In it, override `title.create` to build a match with `match.create`
   (slot 0 our fighter, slot 1 Deep, both human) and step it with
   `match.step`.
3. Report through `error()`.
4. Run: `openlf2.exe --headless --installer <exe> --mod mods/darthnox --mod mods/probe --input-trace ",,,,,@400_229!,,,,,"`.

Rules for probes:
- Wait about 220 steps before inputs register.
- Hold keys 2 ticks with 1 gap. Letters: `c` attack, `b` jump, `f` defend,
  `u d l r` directions; `"/c"` means player 2.
- Zero velocities when repositioning fighters.
- Delete the probe afterwards.

A ready-made probe is in `tools/probe_template.lua`: it measures hitboxes and
runs moves against Deep. Copy it to `mods/probe/title.lua` and edit the test
list (the `place(...); run(...)` lines). It selects DarthNox by `f.id == 61`;
use 63 for Mathilde.

## Engine facts that cost time (also in Claude's memory)

- **Frame movement:** a frame's `dvx` is re-applied, and its `dvy` is added,
  on **every tick of the frame**, including hit-lag ticks.
  - Launch on a frame without an itr, using an absolute dvy
    (`dvy > 500` sets the speed to `dvy - 550`).
  - End airborne moves with `next: 999`. Going to 212 re-runs the jump.
- **Landing:** touching the ground forces the crouch (219) unless the fighter
  is falling or burning. Use `physics.lua` to keep a move going.
- **Stun:** the stun counter steps 20/40/60 and doesn't decay during the
  3-tick hit lag. Multi-hit moves need `fall: 1` and `vrest` greater than the
  frame length plus 3.
- **Freezing:** hitting a frozen fighter shatters the ice into a knockdown.
- **Inherited hitboxes:** these are measured from the frame centre;
  `object_data.lua` rebases them. A frame becomes "ours" if it has a bdy or
  itr, or a name different from the base fighter's frame at that number;
  otherwise only its picture is swapped.
- **Sheet layout:** cells need a 1 px gutter. `row:` is the number of columns
  and `col:` the number of rows. Data files must be `.txt` (`.dat` gets
  decrypted). Any token in a data or bg file is limited to 29 characters.
- **Audio:** music must be WMA 8 (the only decoder is wmav2); sound effects
  can be any PCM WAV.
- **Homing:** a ball frame with `hit_Fa: 1` chases the nearest enemy.
- **Whirlwind:** itr kind 10/11 lifts people (Henry's flute, Freeze's
  whirlwind).
- **Effects:** itr `effect: 2` burns and `effect: 3` freezes.
- **Firen's ground fire:** spawn object 211 with action 50.
- **Burning fighters** damage anyone they touch, teammates included.
- **Credits:** never use AutoSprite `withSound` without asking.

## Where it stands / next

- **2026-12-05, new fighter J4Jc3 (88)** (the user's design: short bulky bald man, purple pimp suit, sunglasses):
  slower (walk 3.6 / run 7.6), +15% damage (`object_data.lua` damage 1.15, also his bolt/fire), takes 15% less
  (`match.lua` DEFENCE 1.176). Mechanics over **Mark (32)**, `own_inputs`. All data from `tools/make_j4jc3.py`
  (needs decrypted LF2 txt: weapon0, firen_flame). Specials: D>A headbutt dash 235-240 (60), DvA lightning 260-263
  -> bolt object 90 `j4_bolt` 110 px ahead, 12-tick crackle then an AOE launch (60, zwidth 32), D^A giant swing
  270-282 (command grab, 8 spin frames with cpoints around him, hurl throwvx 20 / 50), D>J fire breath 290-299 =
  Firen's DvJ loop with `j4_fire` (object 91: firen_flame frames x1.35 incl. boxes), DvJ pimp hammer 300-303
  (opoint kind 2 = into his hand; object 89 `j4_hammer`: LF2 stick frames, hp 200, 70-90 knockdown, stone thud 010),
  DJA power charge 310-318 (mp 5000 = 50 HP, ~1 s purple aura, spawns LF2 Jack 33 at 150 HP via `objects.lua`).
  CPU routine in `ai.lua`. Art: AutoSprite "J4Jc3" `cmxayfidt00xehm3fijjps6hl`, Idle Lock `cmxaygxkp00ugz2shluridasp`,
  21 clips (105 credits). autosprite.io is blocked from the cloud workspace, so the frames were cut, scaled (0.311,
  feet at 60,92 in 120x96 cells) and packed in the user's built-in browser (fetch with the signed sheet URLs), sent
  back as one webp through an oversized javascript_tool result (spills to a file), then `tools/make_j4jc3_sheet.py`
  (aura/ice/burn rows, 255-colour quantise). Frame picks per clip are in that script's ROWS comment of this entry:
  idle 0/4/8/12, walk 3/6/9/12, run 3/5/7/9, jab 4/7/11, hook 4/7/10, upper 8/11/14, jump 4/9/11g, stomp 6/8/11,
  hurt 5/7/10, fall 3/5/8/12g, block 4/8/12, roll 7/9/10/12g, grab 4/6/9/12, throw 4/5+hook 7, headbutt 6/8/11,
  lightning 5/7/12, swing 3/5/10/15g, breath 3/8/13, summon 4/10/13, overhead 6/7/11, charge 4/8/12.
  Effects: `tools/make_j4jc3_fx.py`. Known gap: DvJ while already holding an item replaces it without dropping it.
  **First in-game feedback (same night), fixed:** punch combo + run attack are Mark's own frames copied by
  `mark_frame()` (boxes moved to our centre) at PUNCH_DAMAGE 0.5; hammer redrawn 64 px (stick data x4/3) with a
  "cane" frame 36 (leaning 15 deg, gripped mid-shaft) that his standing/walking/running/jump/defend frames select
  through an authored wpoint **weaponact** (object_data.lua now lets an authored wpoint set weaponact; DarthNox's
  and Cod1eh's authored wpoints use 0 = keep the base's); weapon swings are his own slow frames (back, up, chop,
  follow-through ~0.8 s; hand points per picture in HAND/SWING_*); the stone thud plays from `combat.lua` when the
  hammer object (89) lands a hit (the engine gives weapon hits on fighters only the punch sound); fire breath is one
  breath (two flames, 100 MP); lightning has a longer start (4+8 ticks) but recovers after 1 tick, AOE 220 px wide,
  zwidth 40, bolt cell 180 wide; jump/dash attack pictures = new AutoSprite "jump kick" (sheet
  `cmxazjx5a001ovr9nkn19yy3j`, frames 5/8/12 -> pictures 96-98, row 24, `make_j4jc3_sheet.py ... KICK.png`).
  **Second feedback (2026-12-06), fixed:** fire breath half damage (OBJECT_DAMAGE j4_fire 0.575); hammer carry
  redone: hammer picture 36 tilted back 20 deg, gripped low (40,53), held in the BACK fist per picture (BACK_HAND)
  and drawn behind him (wpoint cover 1; object_data.lua takes cover with an authored weaponact); defend uses hammer
  frame 37 (upright pic 20, grip mid-shaft) in both fists, cover 1. `tools/preview_j4_hold.py OUT.png [frames]`
  composes him + hammer with weapons.lua's exact placement math (use it for any hold change). Jump kick 81/82 =
  Mark's frames with dvy -15 (KICK_LAUNCH). Giant swing grab: box reaches 160 px up (GRAB_REACH_UP) and fall 70 so
  falling victims are not skipped (the engine skips fall<41 itrs on state 12); lying victims have no bdy, so no.
  Headbutt 236-239 spawn henry_wind (204) action 20 dvx -3 facing 1 like Monk's palm. One hammer: objects.lua marks
  the hammer with `dod_maker`, new `control.lua` (extends base/game/control) refuses enter_frame 300 while it exists;
  ai.lua checks too.
  **Third feedback (screenshot, 2026-12-06):** hammer looked loose. Fitting the sprites to the screenshot showed the
  engine places it exactly as preview_j4_hold.py predicts (within ~2 px); the problem was cover 1 hiding the lower
  shaft behind his arm. Now cover 0, tilt 30 deg (CARRY_TILT, grip computed in CARRY_GRIP = 23 px below the middle
  of the upright shaft), idle back fist (42,66) measured from the screenshot.
  **Fourth feedback:** swing replaced by a two-handed slam from existing pictures (SLAM_BACK 76 + hammer 34,
  SLAM_TOP 28 + 20, SLAM_DOWN 54 + 24, SLAM_HIT 30 + 26 twice; waits 5/5/1/3/8, attacking on down + hit; run 35-37
  top/down/hit); thrown hammer heavy (weapons.lua: 30% speed, +1.13 gravity a tick while state 1002); Jack summon
  costs 100 HP (SUMMON_COST 10000).

- **2026-12-05 balance + DarthNox DvA (user):** Mathilde D^A homing staff 75 -> 158 MP (`mathilde_moves.py` HOMING_MP,
  AI threshold too). DarthNox: D>J lunge ~20% further (driving frame 261 wait 4 -> 6 at speed 14), its strike and
  follow-through now glow (pictures 43/47); D>A crescent damage 25 -> 38. **DvA flurry replaced by the moon slash**
  (280-284): 48 crouch -> 55/63/67 (existing poses 13/34 with a baked 180-degree arc, `tools/make_darthnox_fx_frames.py`,
  writes free cells of `darthnox.bmp`, takes two unused palette slots for the glow) -> 34; launches (dvy -14); big
  crescent object 86 `moon.txt`/`moon.bmp` (128x112 cells) spawned above him, dvx 10, absolute dvy 548 (rises 2/tick),
  TOUGH like 62, x1.10 damage. **Reworked the same evening (user):** the aura/afterimages belong on the DJA
  counter stab (246-248 now pictures 43/47), not the lunge (back to 46/42; its +20% stays). The crescent is now a
  "roof": `moon.bmp` is the slash arc of picture 63 drawn alone (same 120x90 cell, centre 71,89, same palette,
  written by `make_darthnox_fx_frames.py`; `make_moon_crescent.py` removed), spawned on his centre, stays still
  45 ticks (15 frames x wait 2), state 3006 + no bdy (unbreakable, TOUGH 99), 30 dmg launch every 30 ticks, then
  fades (frames 50-53). Then (user, it plays well): DvA damage halved (slash 40 -> 20, roof 30 -> 15), and a new
  **parry crescent shot**: >A during the guard 241-243 (`physics.lua` crescent_shot: fresh A press + forward held ->
  `control.enter_frame` 250, whose `mp: 30` is charged by enter_frame) fires object 87 `moon_shot.txt`/`.bmp` (the
  first, flying crescent art, `tools/make_moon_shot.py`): now like Julian's big ball (`julian_ball2.dat`, decrypted from the
  installer: state 3006, dvx 18, hit_a 6, injury 75; sounds 018/019): state 3006 pierces, dvx 15, drain 8, 50 dmg x1.10, TOUGH 3.
  Not seen in game.
  CPU (`ai.lua`): fires it from the guard at a target >110 px away, and raises the guard at 200-450 px just to fire it.
  A real AutoSprite clip "overhead arc slash" was generated (spritesheet
  `cmxavdesv002hhm3ftza7xeex`, 5 credits) but autosprite.io downloads are blocked from the cloud session's network;
  swap it in for 55/63/67 when reachable. **Not verified headless** (no Windows engine in that session): check reach,
  launch height and the crescent's rise in a probe.

- **2026-12-05, online play for 2-8 PCs (DoD relay):** OpenLF2's own network game links exactly two PCs with
  zero input delay (every frame waits a full round trip), which barely works over the internet. Replaced:
  - `tools/relay/` (Go, `main.go`; prebuilt `relay.exe`, rebuild with
    `GOOS=windows GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o relay.exe .`): one room, host + up to 7
    players, lobby, profile check (same engine/scripts/mod/data checksum), lockstep frame merge, a leaver
    ends the game for all. Runs on the host's PC (friends reach it over Tailscale) or on any server
    (Hetzner ~EUR 7/month, Oracle Always Free); same program, only the address changes.
  - `net_relay.lua` **replaces** `base/game/network`: 3 frames input delay, slots split between PCs in
    lobby order (`slots(index, count)`: 2 PCs 0-3/4-7, 8 PCs one each), each PC's key sets drive its own
    slots, HP-sum desync check every frame, function keys: host vs everyone else.
  - `net_screen.lua` **replaces** `base/ui/network`: Host / Join, relay address (saved as `dod_relay` in the
    settings), lobby list, host's Start. Plain text UI, not yet seen in the real game.
  - `make_package.ps1` copies `relay.exe` as `DoD Relay.exe`; the READ ME explains the steps.
  - Tested here (no Windows/game): relay + real `net_relay.lua` in LuaJIT with stub engine I/O
    (`/home/claude/tests/net_test.py` in that session): 2/3/8 PCs, 300 identical frames, mismatch refused,
    desync detected, late joiner refused, leaver ends game; screen flow host/join/start -> `network_ready`.
- **2026-12-05, menu_back.lua** (extends `base/ui/flow`): Quit and Escape on the title menu go back to the
  launch screen (was: close the game). In a network game Quit ends the session on both sides.

- **2026-11-18:**
  - **Item poses** for DarthNox, Mathilde and Cod1eh: drink (55-58), pick up (115-117), carry overhead (12-19), from new AutoSprite clips (Mathilde's carry walk starts from her saved "Arms Up" pose `cmwl1grfg003v2yqa4vu2uip1`; prompts that name a box make AutoSprite paint one). Each fighter has a second sheet `<key>_it.bmp` (`file(...)` line 2) with its own registration; `object_data.lua` lets a picture-only frame keep its own centre and an authored `wpoint` x/y (the base fighter's weaponact/attacking/cover stay). DarthNox's bat swings use his slash/thrust pictures. Verified headless: pickup, drink loop, crate lift and carry all use the new pictures.
  - **Item hand points re-measured** (user: DarthNox's crate and bottle heights made no sense): the crate's anchor is its bottom centre, so a carry wpoint must sit at the top of the raised hands (DarthNox y 17, not 5); the drink pictures' anchor is 14 px right of / 6 px above the bottle's mouth, so drink wpoint = mouth + (14, -6). Preview what the game draws with the item sprites from `lf2-items/` before guessing again.
  - **Quit box** ("Leave the fight?" / "Exit the game?", was "Exit OpenLF2?") gets the menu colours even over a fight; `words1` (blue font) is recoloured on menus only, in fights it still marks player 1.
  - **Stage 1-1 rebuilt** (user): its waves are ours (`tools/stage_layout.py` CUSTOM): six waves under only two lines (bounds 1100, 1100, 1100, 1500, 1500, boss 1523: a bound is a wall until its wave is cleared, and six rising ones felt like invisible walls to the user; waves sharing a bound follow at once, and `stage_mode.lua` now keeps `run.go` from going negative so the last phase still ends; and enemies the stage reader puts past the line now walk in from 40-190 px past the right edge of the camera view instead, never farther than LF2's spot, so a far line doesn't mean long off-screen walks), random EVS Fanboy/Hunter (`id: 3000`) at 60 HP (+20%), ~25 grunts for one player instead of ~12, plus one extra EVS Fanboy in every wave (user, 2026-11-18) (ratio 1 entries scale with players), boss **Ironhide** (74, 300 HP) with `<soldier>` grunts while he stands. Verified headless: all six steps, the boss, then on to 1-2. Ironhide's DvA does half damage.
  - **Stage 1-2 (2026-11-19):** same treatment as 1-1 (`tools/stage_layout.py` `fortress_waves`): lines 1000/1340, wall 1365, grunts 63 HP (+25%), extra EVS Fanboy per wave, boss **Urrbot** (76) at 375 HP. **Drinks and other items now fall inside the camera view in every stage** (`stage_mode.lua`, after the spawn placement). Verified headless: all bottles in stage 1 landed 65-729 px into the view; stage 1 clears.
  - **Stage 1-3 (2026-11-19):** same treatment on the Cell Block: lines 1100/1480, wall 1506, grunts 65 HP (+30%), extra EVS Fanboy per wave, boss **DSS** (80, Jack's data, `tools/make_dss.py`) at 390 HP. DSS: second flip on A late in his D^A (75 MP, chases the target), new DvA (50 MP) three kicks without knockdown then the ball-throw pose as a knockdown punch. Verified headless: flip pair 134 damage in 2 hits, DvA 4 hits / 100 damage / knockdown only on the last; CPU DSS uses flip, second flip, DvA and ball; 1-3 runs six waves (33 grunts) and the boss, then 1-4.
  - **Stage 1-4 (2026-11-20):** same treatment on the Barracks: lines 1080/1440, wall 1471, grunts 70 HP (+40%), LF2's Mark spawns gone (only EVS Fanboy/Hunter), extra EVS Fanboy per wave, boss **BenniWr** (81) at 420 HP. BenniWr = the full Clide character (YinYin Falcon's; the user's files, kept outside the repo in `stock-sprites/clide/`) with the user's sprites, built by `tools/make_benniwr.py`; ball object 82, sounds `assets/snd/bw_*.wav`. The user's sheets have grid lines drawn on them: imported with `tools/import_gridded.py` (sheet 0 upscaled: cut cell by cell between the detected lines with a 3 px margin, edge-connected dark = transparent; sheets 1 and 2 `native`: exact black = transparent). The first import (import_sheet.py) left black line bits and punched holes in dark parts (user, 2026-11-20). Verified headless: every special runs, the CPU uses ball, DvA, D>J, D^J (D^A needs 250 MP, rare); 1-4 runs six waves (35 grunts, no Mark) and the boss, then 1-5.
  - **Balance (2026-11-20, the user):** DarthNox and Cod1eh take normal damage, Mathilde +10% (`match.lua` `DEFENCE`); DarthNox deals +10% (`object_data.lua`: e.g. 30 -> 33, crescent 25 -> 28; Deep's own data untouched); Mathilde's D>A extension and its DJA follow-up 32 -> 38 (+20%). Her D^A homing staff now works like John's disc: state 3006 flies on through a hit, the flying frames have dvx 0 (dvx 11 reset the speed every frame and cancelled the steering, so it never turned back; the launch speed comes from frame 50), vrest 25, and when its hp runs out it speeds off (frames 4-7, hit_Fa 10). Verified headless: hit, turned around, hit again, sped off after ~113 ticks.
  - **Stage 1-5 (2026-11-20):** `tools/stage_layout.py` `finale_waves`: Throne Hall, lines 1080/1440, wall 1471, grunts 75 HP (+50%), extra EVS Fanboy per wave, boss **Eisomarto** (83) already in wave 2 (with `<soldier>` grunts), the last wave is Ironhide, Urrbot, DSS, BenniWr and Eisomarto (450 HP each, not scaled by players) plus one EVS Fanboy and one EVS Hunter per player. Boss music on the boss waves, the stage track again after wave 2 (CUSTOM stages now honour LAYOUT's boss track). Eisomarto = the full Leo character (`tools/make_eisomarto.py` reads the user's `Downloads/Leo.zip`): Leo's readme maps 124 = leo_weapon (shy knife, our 84) and 130 = leo_ball (our 85); leo_ball frame 300 has state 8124 ("become object 124", how he draws the knife) -> 8084. Leo's BMPs are RLE8 (decoded in the script). The user's sheet is Leo's 10 x 14 layout at 1.325x, imported plain, then each frame shifted sideways onto Leo's own (0-8 px). Verified headless: every special (bullets, storm 65 objects, draw knife, double knife 96, throw 55, D^A, air knives), the CPU uses bullets, storm, D^A, D>J; stage 1-5 ran all six waves with the right spawns (1 and 2 players) and reached the stage-clear state.
  - **Upscaling (2026-11-18):** the engine can't take DLSS/AI upscalers (its only shader filter is xBRZ, in C++), so the user runs **Magpie** (v0.13.0, `%LOCALAPPDATA%\Programs\Magpie`, default mode Anime4K, Alt+Shift+A on the un-maximized game window). The game's own filter is `nearest` (backup `config.json.before-magpie`). `Play-DarthNox.bat` starts Magpie in the tray (`-t`) when it is installed, and runs the game by full path (`%~dp0`).
  - **Items:** only bat, baseball, boomerang, crate, milk and beer drop (`weapons.lua`, verified over 20,000 drops).
  - **Stage mode ends after stage 1** (`stage_mode.lua` LAST_GROUP = 0: back to character select ready for 1-1, no LF2 ending); picking stage 2-5 or survival starts 1-1 (`match.lua`). Verified headless.
  - **Screenpack** (`screenpack.lua`, `tools/make_screenpack.py`, art in `art/ui/`: the user's reaper and circle logo). LF2's menu sheets were dumped from the installer to `lf2-ui/` (outside the repo; probe: `engine.read_resource("pe/<name>")` hex through `error()`), recoloured and committed under `assets/ui/`. Loading screen = `menu_wait.bmp`. Seen in the real game: launch menu, title, character select. `launch.lua` (extends `base/ui/launch`) drops the credit lines, the version label and the "official website" entry (options moves up into its row; pointer and keyboard focus are remapped so the old row is silent) and blocks website links (user's call, 2026-11-18). Left as is: the match HUD, the ending screen (no longer reached from stage mode).


- **2026-11-17, stage mode:** stage 1 is the fortress, all from the user's paintings:
  1-1 Fortress Gate, 1-2 Barracks Yard, 1-3 Cell Block, 1-4 Barracks, 1-5 Throne Hall.
  The city moved to stage 2 with LF2's stage 2 waves. Layout + music per sub-stage:
  `tools/stage_layout.py` (LAYOUT) -> `stage.txt` -> `tools/stage_dat.py` ->
  `assets/stage.dat`; backgrounds in `stage.lua` STAGES. Verified headless: stage 1
  and 2 clear end to end. **Build the user's paintings as given; don't edit their art.**
- **Stage 1 music (2026-11-17):** the user's own Suno tracks, `assets/bg/fort_1..5.wma`
  ("Fortress Gate 1-1", "Barrack gates 1-2", "Cell Blocks 1-3", "Barrack inner 1-4",
  "Grand Hall 1-5") from each sub-stage's first wave, and `boss_1.wma` ("Boss 1") at
  1-5's boss wave (none at 1-4's: the user didn't want a switch there). Wired in
  `tools/stage_layout.py` LAYOUT. Suno notes: the connector can't use custom models
  (SFA3) and Suno's human check loops in Claude's browser, so the user generates;
  Suno output is mono (left = right). `tools/master_track.py` (match EQ to a reference
  + stereo widening) exists but the user wasn't convinced; tracks are used as given.
- **Mark** and **EVS Fanboy** (see the table); `tools/import_sheet.py` now finds frames
  by the gaps between them and cuts rows at real gaps (the user's sheets drift).
- Outside the repo (session folder, not in git): `stock-sprites/` (extracted LF2
  bandit/hunter/mark sheets, decrypted .dat) and `character-art/` (base art, avatars).
  Re-extract with a headless probe (`engine.read_resource` hex dump) if lost.

- **Mathilde's current kit (2026-11-13, second pass; the user found the air carry unfair):**
  - D>A stab → J vault (240-244, 20 MP) → A launcher strike (300-303: grounded
    target launched, airborne target only popped -5 by `combat.lua`) → J vault 2
    (290-294, 20 MP) → A strike (295-298, end of chain).
  - D>A then DJA → higher jump (315-316) → air staff extension (320-324): she
    hangs and the staff shoots out 35° down-forward (object 67), D>A's hit and
    sound. DvA in a vault → diving stab (310-313).
  - Clone twirl uses the starry dance-spin row (104-107).
  - Strike starts and the air extension (300, 295, 320) clear her pair rest
    (`physics.lua`) so the stab's vrest can't void them.
  - Verified headless vs Deep: all of the above; 2nd vault refused at low MP.
- **Sounds:** tornado = Freeze's whirlwind (`data;.wav`), clone = Rudolf's
  (`data2.wav`), D>A, DJA and dive = her `mrun.wav`; the running
  attack = her `mvault.wav` (the user asked for anything but `mrun` on run A
  only; giving her stabs Deep's swish was a mistake, reverted). `mtwist` and
  `mclone` stay in `snd/` unused.
- **2026-11-14 balance:** DarthNox's lunge is invincible during the afterimages;
  crescent and homing staff each beat one clashing ball/punch/weapon and keep
  going (between a stock ball and Henry's piercing arrow). Verified headless.
- **AI:** `base/game/ai.lua` only has special-move routines for stock fighter
  ids, so `mods/darthnox/ai.lua` wraps `ai.control`: after the base AI picks
  keys for 61/63 it may start a special (range + MP + per-tick chance, more
  often at higher difficulty) or press A/J for follow-ups (flurry rounds, vault
  chain, DJA). CPU-vs-CPU headless runs used every special; not yet watched in game.
- **Cod1eh (2026-11-14):** template done: art (AutoSprite `cmwghibin0036mf37uswhkfd3`,
  Idle Lock `cmwghkcce0045mf37pk6htnbg`, 15 clips), shuriken A, blade jump/run/dash
  attacks and dizzy combo, verified headless vs Deep. `object_data.lua` `own_inputs`
  blocks Rudolf's specials.
- **Cod1eh specials (2026-11-14, the user's design):** D>A kunai fan (the user
  swapped shurikens for kunai), D^J smoke bomb + back flip (smoke slows enemies;
  fire trail was the fallback, not needed), DvA rope blade that reels the target in
  (dizzy, so A chains the blade combo), DvJ teleport stab behind the nearest enemy,
  DJA Izuna drop command grab; roll ~165 px with one extra invulnerable frame.
  Lua: `physics.lua` (slow, reel-in, teleport, Izuna landing → slam), `combat.lua`
  (rope hit → `dod_pull`), `ai.lua` (all used by the CPU). Verified headless; **not
  yet seen in game: ask how they look and feel** (the held victim's position in the
  Izuna drop is a guess from Louis's catch).
- **Cod1eh rework (2026-11-14, user feedback):** art redone as AutoSprite "Cod1eh v2"
  `cmwgkkt7e00gdbhdkkqq4u1p5` (Idle Lock `cmwgko3qo00q5ou52ipce15yv`): bracer + empty
  fists, blade only in stab clips (v1 held a sword everywhere, which the user hated).
  Kunai fan: 3 kunai, 45 MP, falling arc. Teleport 150 MP. Rope blade reels in slowly
  (5 px/tick, he holds the pull, the rope object 71 shows a matching length 20-35).
  **Never use `data%.wav` for our fighters: the user hears it as Deep's voice.**
- **2026-11-14 tweaks:** Izuna slam = stone thud `010` + crunch `021`, victim bounces
  ~70 px (throwvy -12). DarthNox: lunge speed 14 (+15%), flurry repeats once only
  (290-294 has no hit_a; it was an infinite), parry restores 50 HP (`combat.lua`).
- **Next big phase (2026-11-15): stages, stage mode, screenpack.** Plan and art
  template in `docs/STAGES.md`; waiting for the user to pick a concept (A: one
  city across one day, recommended; B: each fighter's world; C: neon night city)
  and send a pilot panorama. The user is composing the stage and menu music.
  Pilot built: **Sunset Rooftop** (bg 62) from the user's painting, see STAGES.md.
- The user plans **3–4 fighters** to start.
- **Ideas offered but not done:**
  - per-fighter HP (LF2 gives everyone 500)
  - a layered parallax stage with animation
  - DarthNox item-pickup art
  - a real voice grunt (needs a sound file from the user)
- The user previously asked about DLSS: not possible, because the renderer is
  SDL with no hook.
