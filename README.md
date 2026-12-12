# Emberwake (prototype)

An original side-scrolling fantasy beat 'em up on PixiJS 8.23 (2D only). One stage (the Ashen Road), four heroes with their own move sets and specials,
three enemy types, a rideable bramblehog, shard magic, four waves and a boss (Warlord Mordrake).

- `src/main.js` game: fighters, state machine, combat, AI, waves, camera, HUD, touch, screen fit
- `src/puppet.js` the humanoid puppets: skeleton, poses per animation, shaded body parts, weapons, two-hand grip (IK)
- `src/grid.js` the pixel canvas with shaded capsules/plates, contours, outlines and swing smears
- `src/sprites.js` packs frames into sheets (plus the hog and effects) and loads sheets
- `src/bg.js` backdrop layers and props, `src/audio.js` recorded music and effects in `src/audio/` with a synth fallback
- `sample-sheets/` every generated sheet exported as PNG + JSON, to look at or use as a template

Run: `npm install && npx vite`. Single-file build: `npm run build` gives `dist/emberwake.html`.
Controls: arrows or WASD move, J attack, K jump, L magic, double-tap a direction to run.
Move list (same on touch: stick + ATK/JMP/MAG):
- Tap J: 3-hit combo (slash, rising backhand, overhead finisher that knocks down).
- Hold J after a swing: charge. The hero glows, embers pull in and a ring on the ground tightens; at full charge it flashes
  white with a ping. Release for a heavy (Vael spins and hits both sides, Torvin slams the ground with a quake). A full charge
  hits 1.6x harder with a bigger quake, an early release is weaker.
- Foe right behind you and none ahead: J swings backwards.
- Run + J: dash slash. Jump + J: down-slash (standing) or flying kick (moving). Down + J in the air: plunge.
- Walk into a foe: grab. J = knee (twice), third J or forward + J = throw ahead, back + J = throw behind. Thrown foes bowl over others.
- Walk into a riderless hog to mount it: J = gore, K = hop off.
Debug in the console: `__game.boxes()` draws hit (red) and hurt (blue) boxes, `__game.god()`, `__game.warp(x)`,
`__game.exportSheet('vael')` downloads a sheet's PNG + JSON.

## How the sprite sheets work

Each character is one PNG (a grid of equal-size frames) plus one JSON in **Aseprite's "JSON Hash" export format**:

- `frames` holds each frame's rectangle and its `duration` in ms.
- `meta.frameTags` names the animations: `idle, walk, atk1, atk2, atk3, dash, jump, fall, jatk, hurt, down, getup, magic, ride`
  (the hog uses `idle, run, gore, hurt`; effects use `spark, dust, shard, meat, flame, fire, rock`).
- `meta.slices` carries per-frame gameplay boxes, one Aseprite slice each:
  - `origin`: a 1x1 box on the feet. It becomes the sprite's pivot, so frames can be any size.
  - `hurt`: where the fighter can be hit.
  - `hit`: where the attack deals damage. Only active frames have it; a key with a 0x0 box means "off".
  - `seat`: the rider's hip on `ride` frames, and the saddle on the hog, used to sit riders on mounts.
  As in Aseprite, a slice key applies from its frame until the next key.

At load time `loadSheet()` builds a Pixi `Spritesheet`, turns each tag into an `AnimatedSprite` frame list with the
per-frame durations, sets each texture's anchor from `origin`, and stores the boxes relative to the feet so they flip
with the fighter. The fight code never knows whether the art was generated or hand drawn.

## Dropping in hand-drawn art (Aseprite)

1. Draw each animation on the timeline and tag it with the names above. Set frame durations to taste.
2. Add slices named `origin`, `hurt` and `hit` (and `seat` for riders/mounts) and set a key on each frame
   (Slice tool, then move or resize the slice per frame). Turn `hit` off on frames that should not deal damage.
3. File > Export Sprite Sheet: Layout "By rows", Output "JSON Data" with **Hash**, and tick Tags and Slices.
   Name the files after the character, for example `vael.png` and `vael.json`.
4. Put them in `public/assets/`. In dev (`npx vite`) the loader picks real files over the generated placeholders.
   For a single-file build, import the PNG/JSON in `loadSheet()` (Vite inlines them as data URLs).

Frame size is free (the placeholders use 128x132 for heroes), but keep the feet on the `origin` slice and keep a
consistent pixel scale across characters. Gameplay numbers (damage, speed, AI range) live in `DEFS` in `main.js`.

## How animation and combat work

- Every fighter (hero or enemy) runs the same state machine: `idle/walk -> atk (combo step) -> idle`, `jump -> jatk`,
  `dash`, `hurt`, `down -> getup`, `magic`, `ride`, `dead`. Enemies just get their button presses from an AI brain.
- Attacks chain when attack is pressed during a swing and the swing reaches its recovery frame.
- Each tick, the active `hit` box of every attacker is tested against `hurt` boxes of the other team, only if both
  stand on roughly the same depth line (belt-scroll depth). One hit per target per swing.
- Feel: hit-stop (85 ms, up to 170 ms on big hits), screen shake plus a directional kick, a white flash on the victim,
  debris that matches the target (blood, bone chips, metal sparks), a zoom punch on knockdowns and slow motion on the last kill.
- The artifact viewer forbids eval, so `main.js` imports `pixi.js/unsafe-eval` first.

## Boss, heroes, phone fit, co-op (v7)

- **Boss (warlord)**: super armor plus a stagger meter (fills faster while he is `open`), telegraphed moves with ground
  warnings (`btele` then `bleap` / `bdash` / spin), recovery windows (`bskid`, `open`), and `roar` phases at 62% and 30% hp.
- **Heroes**: vael, torvin, sirra (spear, lightning `bolt`), maelis (staff, strong `hex` magic, starts with 2 shards).
- **Phone fit**: view height is fixed at 216, view width is dynamic (300..520, `fit()` in main.js); backgrounds are built at `BG.MAXW`.
- **Online co-op** (`src/net.js`): host-authoritative, over the artifact viewer's `room` capability using presence only.
  The host publishes a compact snapshot (20 Hz in play), the guest publishes its controller state with press counters and
  mirrors the snapshot; effects replay from a rolling event queue. Publish the artifact with `capabilities: {room: {}}`.
  Local test: run `npx vite`, open two tabs at `/?mocknet` (BroadcastChannel stands in for the room), HOST in one, JOIN in the other.
  Lives are shared; a second player can drop in at any time.
