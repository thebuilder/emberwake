# Emberwake

A side-scrolling fantasy brawler built with PixiJS. Fight through five waves on the Ashen Road, steal a bramblehog and face Warlord Mordrake at the gate.

## Play

Run `npm ci && npm run dev` and open the address it prints, or build it and host the `dist/` folder. It needs a browser with WebGL. The Press Start 2P license ships in `dist/licenses/`.

Press Start when the game has loaded. Choose a hero with the left and right arrow keys or a tap, then a stage on the map. The heart shows the party's spare lives.

| Action | Keyboard | Touch | Controller |
| --- | --- | --- | --- |
| Move across the road or change lanes | Arrows or WASD | Left stick | Left stick or D-pad |
| Run | Double-tap left or right | Push the stick fully sideways | Push the stick fully sideways, or hold RB or RT |
| Swing or chain a combo | Tap J | Tap ATK | Tap X |
| Charge a heavy attack | Keep J pressed after a swing, release after the flash | Keep ATK pressed, then release | Keep X pressed, then release |
| Dash attack | Run and press J | Run and tap ATK | Run and tap X |
| Jump or dismount | K | JMP | A |
| Plunge | Down and J in the air | Stick down and ATK in the air | Stick down and X in the air |
| Spend shards on magic | L | MAG | Y |
| Pause | P or Escape | Pause button | Start |

Magic with no shards left is a burst around the hero. It floors everyone near, costs 10 health and never kills you. The button turns red when it would hit someone. After a knockdown, jump rolls you up early.

One swing per fall also reaches a foe on the ground. Hits without a long pause count as a streak: 10 pay half as much again, 20 pay double, and every twentieth gives a shard. Between two swings you can turn to a foe behind you, and a swing that landed can be jumped out of.

- **Vael** is a barbarian with a three-hit claymore combo. His lunge floors the first foe it reaches. A full charge sends fire down the road.
- **Torvin** can power through a hit and launch enemies with his double-bladed battleaxe. His charged slam shakes the ground.
- **Sirra** chains four quick spear strikes and can pierce a line of enemies.
- **Maelis** strikes twice with her staff and fires a hex bolt on the third attack. A fully charged bolt slows and hits up to three enemies. Neither cast costs shards. Her shard spell curses enemies.

Vael, Torvin and Sirra use two hands in their ground attacks. Maelis holds her staff in one hand for strikes and casting. On a bramblehog, Vael straps the claymore to his back and takes the reins in both hands. The other riders keep a weapon in one hand.

Walk into a foe to grab them, then attack to knee them. Hold a direction and attack to throw them into other enemies. Walk into a riderless bramblehog to mount it and attack to gore.

Face a nearby red barrel and tap attack to throw it down the lane. This takes priority over a dash at close range. With a foe close behind you and none ahead, you strike backwards instead. Crates hold roast turkey, which restores up to 45 HP, and jars a magic shard. A stage has only three of them, and ordinary foes carry nothing. You can steer around them, jump over them, or ride through them. Enemies can break obstacles too.

The first fight sends goblins one at a time. The second overlaps them in pairs, three in all. The third brings a spear fighter and a goblin, followed by a lone rider. Ironjaw introduces flanking in the fourth fight. The fifth is the full warband: two spears in front, brutes and a goblin from both sides, then a rider whose boar you can take. At most three are on the road at once. Clearing the road early brings the next foe on sooner.

Enemies raise their weapon before they swing, and a hit during that pause interrupts everyone except Ironjaw and Mordrake. A red glow means a heavy blow, a boar about to charge or an opening swing from Mordrake. His red ground marks match what he hits: leave the lane or ring, or jump over his charge and whirl.

Each stage has one set piece, and it treats friend and foe alike. A crevice splits the Ashen Road: jump it, or knock someone in. Loose boars bolt through one fight in the Drowned Fen, over the half of the road that is painted red. Two great hammers in the Emberworks drop onto their beds, over and over, and a blow from one cracks plate. Cinder Keep has a terrace with a drop, and a chandelier in the throne hall that falls when its winch is struck. The Ember Pit has two chandeliers, hoisted again after every wave.

### The Drowned Fen (rough version)

After choosing a hero, pick a stage on the map by tapping it or with left and right. A stage with a saved fight offers Continue beside Start. Clearing a stage also leads to the next, with your score, shards and a spare life.

- **Black pools:** walking stops at the edge. Goblins, Reedshots and other small foes that are thrown or knocked in are gone. Ironjaw and bosses lose 25 HP and heroes lose 15 before they climb out.
- **Reedshot:** an archer who paints his lane yellow while he draws. Leave the lane, jump, or put a crate in the way. A hit spoils the shot.
- **Mirejack:** a toad-man who swims the pools and climbs out of them. His throat swells before he leaps: step aside, or hit him while he crouches.
- **Drowned:** slow, strong and hard to stagger. It rises from the pools too, but once it is knocked back in, it sinks for good.
- **Huntmaster Brack:** he charges down a red lane, then skids and leaves himself open. Heavy blows, plunges and barrels knock him off his boar. At 62% health it bolts and you can take it. At 30% he calls a rider.

The Fen still borrows its scenery: the Ashen Road in moonlight. The foes have their own drawings.

### The Emberworks (rough version)

The third stage lies under the castle. The scenery and the fighters are painted for it.

- **Fire vents:** a grate glows and hisses for about a second, then bursts. The burst deals 14 damage and floors anyone on it, friend or foe. Enemies do not avoid them.
- **Bulwark:** his shield stops light blows from the front. A full charge, a grab, a plunge, a barrel, magic or a blow from behind gets through and leaves him open for a moment after he is back on his feet. So does hitting him while he swings. Torvin's finishing blow is heavy enough on its own.
- **Slagling:** it runs up, glows and bursts. The blast hurts both sides, so throw it back at its friends, or leave it beside Grell: it cracks his plate.
- **Stoker:** he keeps his distance and lobs coals onto ringed spots. Close in on him, or keep moving.
- **Forgemaster Grell:** his steel plate cuts damage to less than half. His health bar is grey while it holds. A vent or a thrown barrel cracks it for six seconds. From 62% health his slams set off the nearest vent, and he calls a Slagling. At 30% the plate falls off, and he speeds up.

### Cinder Keep (rough version)

The last stage has three parts: the courtyard, a lift up the great tower, and the throne hall.

- **Cinderpriest:** he hangs back and chants. A ward on an ally absorbs 24 damage. While he lives, each fallen Hollow gets up once with half its health. Any hit ends the chant, and a grab ignores the ward.
- **Cinder Guard:** he couches his spear and paints his lane before he lunges down it. He is open for a moment afterwards.
- **Shade:** it fades out of sight and comes up behind you. Turn round when it vanishes.
- **The lift:** feet stop at the edge, falling bodies do not. Small foes are gone, an Ironjaw loses 25 health, a hero loses 15, and both climb back. Foes drop in from above. After two fights the lift arrives by itself, once the last foe has dropped what he carried.
- **Mordrake, the Oathbound:** the first boss again, with 60% of his health and no warband.
- **Queen Cindral:** she steps through fire into your lane and burns it. The lane stays painted until the flames have passed. From 65% health she also calls two Hollows and rains embers on ringed spots. At 30% dawn breaks and her fire fails, so she fights hand to hand.

A stage with `sections` changes scenery on the way. The view stays inside the current section, and the next one opens when its fights are won.

### The Ember Pit (endless)

The Ember Pit on the map is one arena with waves that grow until your lives run out. Every fifth wave is a champion, and beating him gives a life. Every third wave pays renown and refills the pit. From wave five on, foes get tougher and hit harder. The map shows your longest run. `src/pit.ts` builds the waves.

## Progress and upgrades

Clearing a fight saves a checkpoint, and Continue starts from there. On the title it leads to the furthest saved fight, or to the stage after the last one cleared. Finishing the stage gives a rank from S to D based on damage taken, falls and time. A run from a checkpoint or after a continue earns a B at most. Ranks and newly reached fights pay renown, which buys each hero more health, more damage or an extra starting shard. On the upgrade screen, left and right change hero, up and down pick an upgrade. A star marks renown, on the buttons and in the purse. Progress and sound levels are kept in the browser's local storage, separately for each stage. `src/save.ts` reads and repairs the saved data, and `src/progress.ts` holds the rank and upgrade rules.

The pause menu has restart, quit and sound levels. The game pauses when you leave the page. A co-op guest can open the menu without stopping the fight.

## Build and test

The game runtime in `src/` uses strict TypeScript. Both `npm run check` and `npm run build` run `npm run typecheck` first. The offline sprite builders and test scripts use JavaScript. Use Node 24 to run the tests directly against the TypeScript source.

```sh
npm ci
npm run sprites
npm run check
npm run build
```

The checked-in sheets are ready to use. Run the sprite step when changing the art, animation sequences or gameplay slices. The build writes a static site to `dist/`, which is not committed. Every sheet, sound and track is its own file with a hash in its name, and sheets ship as lossless WebP. The cover shows a bar while the art loads and asks for a press once all of it has arrived. The sound and the stage map follow after that. `dist/` must be served over HTTP, for example with `npm run preview`. Opening `index.html` from disk does not work.

Run `npm run dev` for the development server. Open `/tools/preview.html?n=vael,sirra&t=idle,walk,run,atk1,ride&z=2` for contact sheets or `/tools/sheets.html#boxes` for collision slices. In the console, `__game.boxes()` shows hit and hurt boxes, `__game.warp(940)` skips ahead, and `__game.god()` grants extra health.

For the optional browser smoke test, install Playwright in the development environment, set `CHROMIUM_PATH` if using a system Chromium and run `node tools/gameplay.cjs` after building. The test serves `dist/` in memory and checks both directions of every hero’s walk and sprint, hit reactions, knockdowns, recovery, deaths, the boss’s jumping axe swing, throws, magic, mounts, enemy approaches, health pickups and the wave sequence.

`node tools/fen.cjs` runs the same kind of test for the stage system and the Fen, including a two-tab co-op game that moves from one stage to the next.

`node tools/menus.cjs` checks the pause menu, saves, upgrades, controller, co-op menus and phone layouts in the same way. Pass a folder to keep its screenshots.

`node tools/works.cjs` checks the vents, the shield and Grell in the Emberworks. `node tools/keep.cjs` checks Cinder Keep: priests, the lift, both bosses and the change of sections. `node tools/atlas/stages.cjs` cuts the painted backdrops and props in `tools/atlas/source/stages` down to game size.

`node tools/foes.cjs` checks the foes that belong to one stage only, co-op included. Set `QUICK=1` to skip co-op, or `SHOTS` to a folder to keep pictures.

`node tools/feel.cjs` checks what players feel: swings that connect, the ways out of trouble, touch controls, the guard against a crashed frame, and co-op scaling. `node tools/pit.cjs` checks the endless mode. `node tools/floors.cjs` checks the set pieces.

To check difficulty after changing an encounter, build and run `node tools/balance.cjs`. It plays the whole stage with every hero at two skill levels and reports time, damage, deaths and pacing for each fight. Pass a build folder, a run count, a window width and a stage number to compare builds, screen shapes or stages. The scripted players are for comparing versions and do not replace a playtest.

## Artwork and animation

The title pictures in `src/art/title/`, one for each phone orientation, are put together from the game's own sky, road and hero drawings by `node tools/atlas/title.cjs`. `src/title.ts` sets them in motion and lights the wordmark letter by letter while the game loads. The wordmark is New Rocker (SIL Open Font License, in `tools/atlas/source/fonts/`), carved into pixels by `node tools/atlas/wordmark.cjs`. It is the page's first script and brings in `src/main.ts` itself. The stage maps and the parts of the touch control panel in `src/art/interface/` were generated with ElevenLabs (gpt-image-2.5-sunburst) and are cut to size by `node tools/atlas/interface.cjs`. Held upright, a phone shows more sky and ground than the 324 pixels a fight needs (`fitScreen` in `index.html`). The menu buttons are nine-slice plates of brass and iron, at rest and pressed, drawn by `node tools/atlas/plates.cjs`. Menus size their pictures with `--a` and their text and buttons with `--u` (both in `index.html`), which grows more slowly, so large windows get more room instead of giant buttons. `node tools/atlas/tall.cjs` cuts the taller backdrops for it from the same paintings.

This version reconstructs the lost arcade build from the prototype, conversation and visual references. Its generated source illustrations and motion sequences are new.

- The original five-by-five sheets in `tools/atlas/source/` provide single-handed poses and enemy moves. The `-left.png` suffix denotes the opposite profile. The two-handed guard, travel and strike poses use five-by-four sheets with two rows per facing. `two-hand.cjs` registers the hips and combines these with the alternate grip and airborne drawings.
- `claymore.cjs` registers the crossguard independently in both profiles. It draws the same 51-pixel blade along each pose's axis and preserves the illustrated hands and hilt. The tip enters the ground during the plunge landing. Vael keeps the sword flat against the road as he gets back up.
- `vael-riding.png` contains both riding profiles. `scabbard.cjs` builds the sheathed claymore along one axis as the rider leans. The other riders use `riders-new.png`, `riders.png` and `riders-left.png`. The boar uses four columns and three rows. Keep silhouettes separated on green for the connected-component extractor.
- `riding.cjs` combines the seated poses and `*-mount.png` drawings. Frames 0 and 1 are idle and run. Each of the boar’s four `gore` frames selects the matching rider frame at index 2 through 5, even during hit-stop. The boar controls damage.
- `airborne.cjs` registers each `*-air.png` sheet at the hips. The top two rows face right and the bottom two face left. The first row of each pair supplies strikes and plunges. The second supplies kicks or two-handed guards for Hollow and the Warlord. Hollow also uses `hollow-grip-walk.png` and `hollow-grip-run.png` for two-handed spear movement.
- `reactions.cjs` registers the two rows per facing in `*-hit.png` and the extra poses in `heroes-collapse.png` and `foes-collapse.png`. The two collapse sheets use one row per fighter, with the right profile first. The game selects knockdown frames by vertical velocity and bounce count. At the second contact a defeated fighter plays `death`. A survivor rests, then plays `getup`. Plunge landings and leap preparation use a separate `brace` animation.
- `warlord-slam.png` adds the overhead axe arc and planted impact to Mordrake’s leap. The game selects the airborne drawings by vertical speed, plays `slam` on touchdown and keeps the existing area damage on that landing. `trails.cjs` draws the blade arc behind the clean sprite.
- `tools/atlas/cast.cjs` sets fighter heights and stride lengths. Each fighter’s `walk` and `run` values set the world distance for a full two-step cycle at each pace. Sidesteps cover half of `stride`. `motion.cjs` assigns drawing IDs to movement and special actions. `riding.cjs` registers the illustrated riders to the saddle and connects the reins to each hand and bridle. The two views share a clock and combat windows. `views.cjs` registers the art and selects grips. A negative pose ID selects the opposite view for a backstrike or spin. Signed travel selects planted feet, including reverse steps.
- `steps.cjs` registers complete hero and enemy poses by the hips and planted boot. Each `*-walk.png` contains eight frames facing right in the first two rows and eight facing left in the last two. The four columns show contact, weight transfer, passing and push-off. Each `*-run.png` follows the same layout with flight, landing, passing and toe-off poses. Both flight poses have nine transparent rows beneath the boots so the shadow separates while the origin stays on the road. A sprint from rest begins on landing. Heroes change lanes with four poses each in `depth.png` and `depth-left.png`. Enemies use four compact poses from the walk cycle for lane changes. The game selects the pose by distance traveled and keeps the same phase through turns.
- `strikes.cjs` registers the full-body poses in `*-strike.png`. The top two rows face right and the bottom two face left. Cells 0 through 7 in each profile map to drawing IDs 30 through 37. A null registration excludes an unusable drawing, including the double-ended spear and the crossed axe grip. Each entry in a move corresponds to one combat beat from the sample sheet. A list divides that beat between several drawings while preserving its duration and collision boxes. `meta.beats` maps the displayed frame back to its beat for combo inputs, spin hits and spell releases.
- `swings.cjs` registers `*-swing.png` as poses 70 through 77: a level swing in the first row of each facing and a running dash in the second. Gnasher and Ironjaw use the second row for another strike. `check.cjs` fails if a combo's contact drawing points the weapon at the ground. In the game the dash picks a stride by distance, kicks up dust and holds the last drawing while the hero skids.
- `recruits.cjs` adds fighters drawn as separate studies, each with its own `scale`: `*-strike.png`, `*-walk.png` and `*-run.png` (4 by 2), an optional `*-dash.png` (4 by 2) for a charge, and `*-hit.png` (4 by 4). They face right and the game mirrors them. Studies with green cloth come cut out or on magenta. Timing and boxes come from an existing fighter, enlarged by `grow`, and `blows` fits the hit boxes to the drawn weapon. Reedshot, Brack, the Bulwark, Grell, the Cinderpriest, Mordrake the Oathbound, Queen Cindral and the six stage foes use it, and a new enemy needs only its images and one entry here.
- `sabaton.cjs` draws Sirra’s rear boot in the left profile. It turns out in guard and rises onto the toe during push-off. The atlas builder adds canvas space behind her when needed and keeps the original hip and spear positions.
- `shadow.cjs` projects each pose onto the road before the attack effects are added. The masks share an atlas with the fighters. The two profiles cast in the same direction. The bramblehog uses two masks per frame. Ironjaw has separate left and right drawings for movement, strikes and reactions.
- `tools/atlas/build.cjs` packs PNGs and Aseprite JSON Hash sheets into `src/art/arcade/`. Attack windows and relative hit boxes come from `sample-sheets/*.json`. Origins register the feet. Seat slices match the saddle to the rider. The mage's gem pixels set the bolt origin.
- `tools/atlas/scenery.cjs` bakes the images in `tools/atlas/scenery/` into the sky, road and props in `src/art/road/`. `verge.cjs` builds the pine ridges and rocky roadside that overlap the back of the lane. `stages.cjs` also cuts the near edge of the road (`bank`, `marsh`, `works`, `balustrade`), which stands in front of the fighters and covers the ground below the lane they can walk on. The stage uses 576 × 324 world pixels at 16∶9, with widths from 450 to 780 on other screens.
- `src/main.ts` runs the game at 120 simulation steps per second. `src/stages/` has one file per stage with its fights, landmarks, obstacles, pools and text, and `loadStage()` in `main.ts` swaps them. `src/pools.ts` keeps walkers out of the water, `src/water.ts` paints its surface and `src/arrow.ts` flies arrows. `src/ground.ts` has the rules for the rare set pieces (a crevice, a terrace, forge hammers, chandeliers) and `src/ground-art.ts` draws the terrace. `src/road-cargo.ts` has the collision rules, barrel physics and compact co-op state. `src/hex-bolt.ts` handles projectile travel and target ordering. `src/sprites.ts` loads the illustrated sheets and draws impact effects. Earlier prototype drawings and puppet tools remain in the repository for reference.

## Co-op

Use matching builds. The host simulates the game and sends snapshots at 20 Hz. Both players share spare lives and are paid the same renown. Two heroes meet half as many foes again, one more at a time, and tougher bosses (`DUO_BOSS` in `src/main.ts`). A partner who stops playing for four seconds is brought along by the camera. Live online sessions require the original viewer's room capability. To test locally, open two tabs at `/?mocknet` on the same development server, host in one and join in the other. This uses BroadcastChannel within the browser.
