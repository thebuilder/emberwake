import { STAGES } from './stages/index.ts';
import { BOSS_EVERY, emberPit, pitStrength, pitWave } from './pit.ts';
import type { Wave } from './stages/index.ts';
import { poolAt, poolStep, climbOut } from './pools.ts';
import { Water } from './water.ts';
import { riftAt, riftStep, riftBank, riftMid, boarLeap, floorAt, edgeAt, FALL, hammers, tickHammer, hammerPhase, hammerHeight, underHammer, hammerStep, HAMMER, lamps, tickLamp, lampDown, lampHeight, underLamp, LAMP, type Lamp } from './ground.ts';
import { riftArt, terraceArt } from './ground-art.ts';
import { looseArrow, flyArrow, ARROW } from './arrow.ts';
import type { Arrow } from './arrow.ts';
import { deckOf, offDeck } from './lift.ts';
import { vents, ventPhase, onVent, tickVent, setOff, VENT } from './vents.ts';
import {containers, blockStep, barrelInReach, startLift, lift, fly, packCargo, readCargo} from './road-cargo.ts';
import { hexBolt, advanceBolt } from './hex-bolt.ts';
import 'pixi.js/unsafe-eval';
import { AnimatedSprite, Application, Container, Graphics, Sprite, Texture, TextureSource, Ticker, TilingSprite } from 'pixi.js';
import { loadLeft, loadSheet } from './sprites.ts';
import * as BG from './bg.ts';
import mapUpright from './art/interface/map-portrait.webp';
import mapWide from './art/interface/map-landscape.webp';
import { sfx as playSfx, unlock, music, ambience, hush } from './audio.ts';
import { net, initNet, hostGame, joinGame, leaveGame, netSend, netPeers, setLobbyHero, advertise } from './net.ts';

import { levels, readLevels, record, save, writeSave } from './save.ts';
import type { Levels } from './save.ts';
import { TIPS, tipText } from './tips.ts';
import type { Tip } from './tips.ts';
import { finishStage, newRun, reachFight, upgraded } from './progress.ts';
import { clearCursor, closeForge, forgeHero, moveCursor, openForge, openMenu, pressCursor, showHero } from './menu.ts';
import { pollPad } from './gamepad.ts';
import type { Sheet } from './sprites.ts';
import type { Cargo } from './road-cargo.ts';
import type { Rect, Point } from './grid.ts';
import type { Snapshot, Effect, ReplayEvent } from './net.ts';

type Action = 'jump'|'atk'|'magic';
type Movement = {mx:number; my:number; hold:boolean; run:boolean};
type Intent = Movement & Record<Action,boolean> & {face:number; heavy:boolean; spin?:boolean};
type Attacker = Point & {face:number;team:number;hs?:number};
// pierce: gets past a raised shield, like any big blow. crack: breaks Grell's plate.
type Damage = {dmg:number; down?:boolean|number; big?:boolean|number; push?:number; pierce?:boolean; crack?:boolean};
interface Definition {
  shield?:boolean; // stops light blows from the front
  priest?:boolean; // wards allies and raises fallen Hollows
  plate?:boolean;  // takes a quarter of the damage until it is cracked
  rises?:boolean;  // comes up out of a pool when one is in view
  swims?:boolean;  // a pool does him no harm
  fuse?:boolean;   // bursts when he is close, or when he is felled
  name?:string; title?:string; hp:number; speed:[number,number]; run:number; jump:number;
  power?:number; // damage multiplier from upgrades
  combo:string[]; ride?:number; magic?:'fire'|'rock'|'bolt'|'hex'; magicPower?:number;
  mat:string; score?:number; heavyGrab?:number; poise?:number; startShards?:number;
  atk:Record<string,Damage>; drop?:{shard?:number;meat?:number};
  kit?:{
    dash:{kind:'blink'|'charge'|'lunge'|'pierce';act:number;rec:number;cd:number;speed:number;armor?:number};
    wave?:number; quake?:number; quick?:number; bolt?:number;
  };
  // tell: seconds an enemy holds its raised weapon before a swing. Heavy swings use the second value and glow red.
  ai?:{range:number;combo:number;cd:[number,number];tell:[number,number];jumpy?:number;heavy?:number;spin?:number;dash?:number;bow?:{near:number;far:number;draw:number;dmg:number};
    keep?:[near:number,far:number]; // stays this far from the hero
    leap?:{near:number;far:number;crouch:number;air:number}; // crouches, then jumps at where the hero stood
    lob?:{near:number;far:number;wind:number;dmg:number};    // throws coals at the spot under the hero
    lunge?:{near:number;far:number;wind:number};             // runs a painted lane through
    veil?:{every:[number,number]}};                          // turns to ash and comes back behind the hero
  boss?:BossPlan;
}
// What a boss picks from, and what happens as its health falls.
interface BossPlan {
  moves:('combo'|'spin'|'dash'|'leap'|'slam'|'fire'|'rain')[]; hold:number; stagger?:number;
  roars:{below:number; text:string; enrage?:boolean; unseat?:boolean; dawn?:boolean; calls:[kind:string,side:number][]}[];
}
interface Brain {
  veil?:number; // seconds until a Shade can vanish again
  cd:number; side:number; reside:number; hang:number; yoff:number; back:number;
  jatk?:boolean; turn?:number; phase?:number; foot?:number; pray?:number; last?:string|null;
}
interface GameState {
  mode:string; stage:number; hero:string; camX:number; camT:number; lock:number|null; wave:number;
  queue:{k:string;side:number;t:number;solo?:boolean;done?:boolean}[];
  score:number; lives:number; shards:number; shake:number; time:number; boss:Fighter|null;
  goT:number; clearT:number; magicT:number; paused:boolean; flashA:number; kick:number;
  zoom:number; zoomAt:[number,number]; slow:number;
  section:number; dawn:boolean; fade:number; leave:number; rest:number; // where in a stage of several parts
  rings:Ring[];
  hits:number; hitsT:number; // hits landed without a pause, and the seconds left to add one
  mark:(Point & {kind:'lane'|'ring';t:number;rx?:number;dir?:number;follow?:Fighter})|null;
}
type Ring = Point & {t:number;dmg?:number;from?:Point}; // falling embers, or a Stoker's coals on their way over: they land when t reaches EMBER.fall
type Particle = {p:Sprite;vx:number;vy:number;life:number;max:number;g:number;floor:number|null};
type PickupArt = {spr:AnimatedSprite; shadow:Sprite};
type Pickup = Point & PickupArt & {id:number;kind:string;z:number;vz:number;t:number};
type FxSprite = AnimatedSprite & {dead?:boolean};
type Ember = Sprite & {vx:number;vy:number};

// Defined inline in index.html so it can size the title while this bundle is still loading.
declare function fitScreen(): { width: number; scale: number; up: number; down: number };
TextureSource.defaultOptions.scaleMode = 'nearest';
const VH = BG.VH;
let VW:number = BG.VW; // view width in game pixels: grows to fill wide phone screens (see fit())
let thumbs = 0; // strip on the right kept clear of the fight, because touch buttons cover it (see fit())
const arenaR = () => S.camX + VW - thumbs;
const TOP = 156, BOT = 232; // walkable depth band (feet y)
const HIT_MEMORY = 1.5; // seconds without a hit before the count toward a knockdown resets
const G = 620; // gravity px/s^2
const BOAR_TELL = 0.3; // seconds between an enemy boar's snort and its charge
const WHIRL = 104; // reach of Mordrake's whirl, painted on the ground
const CHARGE_DEPTH = 13; // Mordrake's charge hits exactly the lane it paints
const DEPTH = 14; // how far apart in depth two fighters can be and still connect
const $ = (id:string) => document.getElementById(id)!;
const rand = (a:number, b:number) => a + Math.random() * (b - a);
const clamp = (v:number, a:number, b:number) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ definitions
const DASH_STRIDE = 18; // px of ground covered by each drawing of a dash
const HERO_COMBO = ['atk1', 'atk2', 'atk3'];
const HERO_ATK = (k:number, o:Record<string,Damage> = {}) => ({
  atk1: { dmg: 7 * k }, atk2: { dmg: 8 * k }, atk3: { dmg: 14 * k, down: 1 }, back: { dmg: 9 * k, down: 1 },
  heavy: { dmg: 22 * k, down: 1, big: 1 }, dash: { dmg: 12 * k, down: 1 }, jatk: { dmg: 12 * k, down: 1 },
  jkick: { dmg: 11 * k, down: 1 }, plunge: { dmg: 15 * k, down: 1, big: 1 }, knee: { dmg: 6 * k }, throw: { dmg: 14 * k }, thrown: { dmg: 10 * k, down: 1 }, ...o,
});
const DEFS:Record<string,Definition> = {
  vael: { name: 'Vael', title: 'Barbarian', hp: 100, speed: [124, 74], run: 255, jump: 315, combo: HERO_COMBO, ride: 1, magic: 'fire', mat: 'flesh', atk: HERO_ATK(1),
    // all-rounder: three-hit combo, a lunge that floors the first foe it meets, a full charge throws a wave of fire
    kit: { dash: { kind: 'lunge', act: 0.42, rec: 0.2, cd: 0.9, speed: 1 }, wave: 1 } },
  torvin: { name: 'Torvin', title: 'Stonehand', hp: 125, speed: [108, 66], run: 225, jump: 290, combo: ['atk1', 'atk3'], ride: 1, magic: 'rock', mat: 'metal', poise: 1,
    atk: HERO_ATK(1.25, { atk1: { dmg: 12 }, atk3: { dmg: 21, down: 1, big: 1 }, dash: { dmg: 16, down: 1, big: 1 } }),
    // bruiser: two slow, heavy blows, shrugs off the first hit, an armoured shoulder charge, a full charge quakes the ground around him
    kit: { dash: { kind: 'charge', act: 0.36, rec: 0.34, cd: 1.5, speed: 0.82, armor: 1 }, quake: 1 } },
  sirra: { name: 'Sirra', title: 'Reed Lance', hp: 95, speed: [136, 80], run: 275, jump: 330, combo: ['atk1', 'atk2', 'atk1', 'atk3'], ride: 1, magic: 'bolt', mat: 'flesh',
    atk: HERO_ATK(0.9, { atk1: { dmg: 6 }, atk2: { dmg: 7 }, atk3: { dmg: 12, down: 1 }, dash: { dmg: 9 } }),
    // skirmisher: quick four-hit combo, a thrust that runs through the whole line but floors nobody
    kit: { dash: { kind: 'pierce', act: 0.46, rec: 0.14, cd: 0.8, speed: 1.2 }, quick: 1.4 } },
  maelis: { name: 'Maelis', title: 'Hedge Witch', hp: 85, speed: [118, 70], run: 245, jump: 305, combo: HERO_COMBO, ride: 1, magic: 'hex', magicPower: 1.5, startShards: 2, mat: 'flesh',
    atk: HERO_ATK(0.85, { atk1: { dmg: 6 }, atk2: { dmg: 8 }, atk3: { dmg: 6 } }),
    // caster: two staff hits, then a hex bolt; she blinks instead of dashing and slows what she passes through
    kit: { dash: { kind: 'blink', act: 0.16, rec: 0.12, cd: 1.1, speed: 0 }, bolt: 1 } },
  gnasher: { hp: 26, speed: [88, 56], run: 180, jump: 290, combo: ['atk1', 'atk2'], ride: 1, score: 100, mat: 'flesh',
    atk: { atk1: { dmg: 5 }, atk2: { dmg: 6 }, jatk: { dmg: 8, down: 1 }, dash: { dmg: 6 } },
    ai: { range: 37, combo: 2, cd: [0.9, 1.9], tell: [0.14, 0.14], jumpy: 0.35 } },
  hollow: { hp: 38, speed: [74, 46], run: 170, jump: 280, combo: ['atk1'], score: 200, mat: 'bone',
    atk: { atk1: { dmg: 9 }, atk2: { dmg: 7 }, jatk: { dmg: 8, down: 1 }, dash: { dmg: 8 } },
    ai: { range: 68, combo: 1, cd: [1.1, 2.1], tell: [0.1, 0.1] } },
  ironjaw: { hp: 95, speed: [64, 42], run: 170, jump: 255, combo: ['atk1'], score: 400, poise: 1, mat: 'metal', heavyGrab: 1, drop: { meat: 0.15 },
    atk: { atk1: { dmg: 11 }, atk2: { dmg: 11 }, atk3: { dmg: 17, down: 1 }, heavy: { dmg: 18, down: 1, big: 1 }, jatk: { dmg: 14, down: 1 }, dash: { dmg: 12, down: 1 } },
    ai: { range: 52, combo: 1, heavy: 0.45, cd: [1.3, 2.3], tell: [0.26, 0.36] } },
  warlord: { name: 'Warlord Mordrake', hp: 340, speed: [80, 52], run: 285, jump: 280, combo: ['atk1', 'atk2', 'atk3'], score: 5000, poise: 2, mat: 'metal',
    boss: { moves: ['combo', 'spin', 'dash', 'leap'], hold: 110, roars: [
      { below: 0.62, text: 'TO ME, MY WARBAND!', calls: [['gnasher', -1], ['gnasher', 1]] },
      { below: 0.3, text: 'MORDRAKE IS ENRAGED', enrage: true, calls: [['hollow', -1], ['gnasher', 1]] },
    ] },
    atk: { atk1: { dmg: 11 }, atk2: { dmg: 11 }, atk3: { dmg: 17, down: 1 }, heavy: { dmg: 18, down: 1, big: 1 }, jatk: { dmg: 16, down: 1 }, dash: { dmg: 16, down: 1 } },
    ai: { range: 76, combo: 2, heavy: 0.3, spin: 0.25, dash: 0.5, cd: [0.8, 1.6], tell: [0.5, 0.5] } },
  // ---- the Drowned Fen
  reedshot: { hp: 28, speed: [80, 50], run: 170, jump: 280, combo: ['atk1'], score: 250, mat: 'bone',
    atk: { atk1: { dmg: 5 }, dash: { dmg: 5 } },
    ai: { range: 60, combo: 1, cd: [1.5, 2.6], tell: [0.2, 0.2], bow: { near: 95, far: 190, draw: 0.95, dmg: 9 } } },
  brack: { name: 'Huntmaster Brack', hp: 320, speed: [86, 56], run: 285, jump: 280, combo: ['atk1', 'atk3'], ride: 1, score: 6000, poise: 2, mat: 'flesh',
    boss: { moves: ['combo', 'dash'], hold: 105, roars: [
      { below: 0.62, text: 'HIS BOAR BOLTS!', unseat: true, calls: [] },
      { below: 0.3, text: 'THE HORN SOUNDS', enrage: true, calls: [['rider', -1]] },
    ] },
    atk: { atk1: { dmg: 11 }, atk3: { dmg: 17, down: 1 }, dash: { dmg: 15, down: 1 } },
    ai: { range: 48, combo: 2, cd: [0.8, 1.6], tell: [0.5, 0.5] } },
  mirejack: { rises: true, swims: true, hp: 30, speed: [92, 58], run: 180, jump: 290, combo: ['atk1'], score: 150, mat: 'flesh',
    atk: { atk1: { dmg: 6 }, jatk: { dmg: 9, down: 1 }, dash: { dmg: 6 } },
    ai: { range: 34, combo: 1, cd: [1, 2], tell: [0.16, 0.16], leap: { near: 75, far: 175, crouch: 0.42, air: 0.62 } } },
  drowned: { rises: true, hp: 64, speed: [48, 32], run: 110, jump: 255, combo: ['atk1'], score: 300, poise: 1, mat: 'flesh',
    atk: { atk1: { dmg: 11, push: 150 }, atk3: { dmg: 16, down: 1 }, jatk: { dmg: 11, down: 1 }, dash: { dmg: 11 } },
    ai: { range: 60, combo: 1, heavy: 0.4, cd: [1.4, 2.4], tell: [0.34, 0.5] } },
  // ---- the Emberworks
  slagling: { fuse: true, hp: 18, speed: [96, 60], run: 175, jump: 290, combo: ['atk1'], score: 150, mat: 'metal',
    atk: { atk1: { dmg: 5 }, jatk: { dmg: 6 }, dash: { dmg: 5 } },
    ai: { range: 30, combo: 1, cd: [0.3, 0.8], tell: [0.16, 0.16] } },
  stoker: { hp: 58, speed: [62, 42], run: 150, jump: 255, combo: ['atk1'], score: 300, mat: 'flesh',
    atk: { atk1: { dmg: 10, push: 130 }, jatk: { dmg: 10, down: 1 }, dash: { dmg: 10 } },
    ai: { range: 54, combo: 1, cd: [1.6, 2.6], tell: [0.28, 0.28], lob: { near: 85, far: 230, wind: 0.6, dmg: 10 } } },
  bulwark: { shield: true, hp: 52, speed: [58, 40], run: 150, jump: 255, combo: ['atk1'], score: 350, mat: 'metal', drop: { shard: 0.2 },
    atk: { atk1: { dmg: 9, push: 150 }, dash: { dmg: 9 } },
    ai: { range: 44, combo: 1, cd: [1.4, 2.4], tell: [0.3, 0.3] } },
  grell: { name: 'Forgemaster Grell', plate: true, hp: 250, speed: [50, 36], run: 150, jump: 255, combo: ['atk1', 'atk3'], score: 7000, poise: 2, mat: 'metal',
    boss: { moves: ['combo', 'slam'], hold: 80, stagger: 90, roars: [
      { below: 0.62, text: 'THE FORGE ANSWERS HIM', calls: [['slagling', 1]] },
      { below: 0.3, text: 'HIS PLATE FALLS AWAY', enrage: true, calls: [] },
    ] },
    atk: { atk1: { dmg: 12 }, atk3: { dmg: 18, down: 1 }, dash: { dmg: 12, down: 1 } },
    ai: { range: 66, combo: 2, cd: [0.9, 1.7], tell: [0.38, 0.38] } },
  // ---- Cinder Keep
  cinderguard: { hp: 50, speed: [70, 46], run: 170, jump: 270, combo: ['atk1'], score: 400, poise: 1, mat: 'metal',
    atk: { atk1: { dmg: 7 }, jatk: { dmg: 10, down: 1 }, dash: { dmg: 10, down: 1 } },
    ai: { range: 66, combo: 1, cd: [1.9, 3.1], tell: [0.34, 0.34], lunge: { near: 80, far: 190, wind: 0.65 } } },
  shade: { hp: 34, speed: [102, 64], run: 190, jump: 300, combo: ['atk1', 'atk2'], score: 300, mat: 'bone',
    atk: { atk1: { dmg: 6 }, atk2: { dmg: 7 }, jatk: { dmg: 8, down: 1 }, dash: { dmg: 6 } },
    ai: { range: 34, combo: 2, cd: [1, 1.9], tell: [0.24, 0.24], veil: { every: [3.5, 5.5] } } },
  priest: { priest: true, hp: 38, speed: [74, 48], run: 170, jump: 280, combo: ['atk1'], score: 400, mat: 'flesh', drop: { shard: 0.2 },
    atk: { atk1: { dmg: 5, push: 120 }, dash: { dmg: 5 } },
    ai: { range: 44, combo: 1, cd: [1.4, 2.4], tell: [0.25, 0.25], keep: [150, 220] } },
  oathbound: { name: 'Mordrake, the Oathbound', hp: 230, speed: [80, 52], run: 285, jump: 280, combo: ['atk1', 'atk2', 'atk3'], score: 4000, poise: 2, mat: 'metal', drop: { meat: 1 },
    boss: { moves: ['combo', 'spin', 'dash', 'leap'], hold: 110, roars: [{ below: 0.35, text: 'HIS OATH HOLDS', enrage: true, calls: [] }] },
    atk: { atk1: { dmg: 11 }, atk2: { dmg: 11 }, atk3: { dmg: 17, down: 1 }, heavy: { dmg: 18, down: 1, big: 1 }, jatk: { dmg: 16, down: 1 }, dash: { dmg: 16, down: 1 } },
    ai: { range: 76, combo: 2, cd: [0.8, 1.6], tell: [0.5, 0.5] } },
  cindral: { name: 'Queen Cindral', hp: 250, speed: [112, 70], run: 250, jump: 280, combo: ['atk1', 'atk2', 'atk3'], score: 10000, poise: 1, mat: 'flesh',
    boss: { moves: ['combo', 'fire', 'rain'], hold: 130, stagger: 45, roars: [
      { below: 0.65, text: 'RISE, MY FALLEN', calls: [['hollow', -1], ['hollow', 1]] },
      { below: 0.3, text: 'DAWN BREAKS', enrage: true, dawn: true, calls: [] },
    ] },
    atk: { atk1: { dmg: 7 }, atk2: { dmg: 7 }, atk3: { dmg: 12, down: 1 }, dash: { dmg: 12, down: 1 } },
    ai: { range: 44, combo: 3, cd: [0.6, 1.1], tell: [0.45, 0.45] } },
};
const ROADS = [...STAGES, emberPit]; // every place to play: the story in order, then the endless pit
const inPit = () => stage === emberPit;
// The loaded stage. loadStage() swaps these together with the scenery.
let stage = STAGES[0], STAGE = stage.length, WAVES:Wave[] = stage.waves;
// Where the view and the fighters may go: the whole stage, or the section the heroes are in.
const section = () => stage.sections?.[S.section] ?? null;
const deck = () => deckOf(section());
function camClamp(x: number) {
  const s = section();
  if (s?.lift) return (s.from + s.to - VW) / 2;
  return clamp(x, s?.from ?? 0, (s?.to ?? STAGE) - VW);
}
const leftEdge = (margin: number) => Math.max(S.camX, deck()?.left ?? -Infinity) + margin;
const rightEdge = (margin: number) => Math.min(arenaR(), deck()?.right ?? Infinity) - margin;

// ------------------------------------------------------------------ pixi
// The simulation advances sprites in fixed steps, independently of display refresh.
const spriteClock = new Ticker();
function tickSprite(sprite:AnimatedSprite, dt:number){
  spriteClock.deltaTime = dt * 60;
  spriteClock.deltaMS = dt * 1000;
  sprite.update(spriteClock);
}
const app = new Application();
await app.init({ width: VW, height: VH, background: '#120a18', antialias: false, roundPixels: true, resolution: 2, autoDensity: true, preference: 'webgl' });
$('screen').prepend(app.canvas);
app.canvas.id = 'cv';

const SHEETS:Record<string,Sheet> = {};
const HEROES = ['vael', 'torvin', 'sirra', 'maelis'];
const loadCast = (names:string[]) => Promise.all(names.map(async (n) => { SHEETS[n] = await loadSheet(n); }));
// The title needs one profile of each hero. Everyone else arrives behind the loading bar.
await loadCast([...HEROES, 'fx', 'pillar']);

const root = new Container();
app.stage.addChild(root);
const skyS = new Sprite(BG.sky());
const road = new TilingSprite({ texture: BG.road(), width: STAGE + 200, height: VH - BG.HORIZON - BG.OFFSET + 332 });
road.x = -100;
road.y = BG.HORIZON;
const bank = new TilingSprite({texture:BG.roadside(), width:STAGE+200, height:BG.roadside().height});
bank.position.set(-100,96);
const embers = new Container<Ember>();
const world = new Container();
const relief = new Container(), props = new Container(), pools = new Container(), grates = new Container(), shadows = new Container(), actors = new Container(), fxl = new Container();
actors.sortableChildren = true;
world.addChild(road, bank, relief, props, pools, grates, shadows, actors, fxl);
const flash = new Graphics().rect(0, -400, BG.MAXW, 1200).fill(0xffffff);
flash.alpha = 0;
// The lift's shaft wall slides past behind a floating floor.
const shaft = new TilingSprite({ texture: Texture.WHITE, y: -400, width: BG.MAXW, height: 1200 }); shaft.visible = false;
const platform = new Container(); platform.visible = false;
world.addChildAt(platform, world.getChildIndex(bank) + 1);
const curtain = new Graphics().rect(0, -400, BG.MAXW, 1200).fill(0x08040c); curtain.alpha = 0;
// The top of a tall view darkens in steps, so the readouts and the phone's clock stay legible.
const dusk = new Graphics();
for (let i = 0; i < 9; i++) dusk.rect(0, i ? i * 10 : -400, BG.MAXW, i ? 10 : 410).fill({ color: 0x120a18, alpha: 1 - i / 9 });
root.addChild(skyS, shaft, embers, world, dusk, flash, curtain);

// Landmarks scroll with the fighting plane. Keep their shadows behind the actors.
function place(layer:Container,kind:Parameters<typeof BG.prop>[0],x:number,y:number,scale=1) {
  const s=layer.addChild(new Sprite(BG.prop(kind,true)));
  s.anchor.set(.5,1);
  s.position.set(x,y);
  s.scale.set(scale);
  s.tint=0xb69aa8;
  return s;
}
const SH = BG.shadowTex();
// The road's near edge, over the fighters' feet line and everything below it.
const ledge=world.addChild(new TilingSprite({texture:Texture.EMPTY,width:BG.MAXW+200,height:100}));
// How far the view reaches above and below the 324 pixels every screen shows (see fitScreen in index.html).
let UP = 0, DOWN = 0;
function setSky() {
  const tall = UP ? BG.tallSky() : null;
  skyS.texture = tall ?? BG.sky();
  skyS.height = skyS.texture.height;
  skyS.y = tall ? BG.HORIZON + BG.OFFSET + 22 - tall.height : 0;
}
function setScenery() {
  BG.setLook(S.dawn ? 'dawn' : section()?.look ?? stage.look);
  setSky(); skyS.tint=BG.indoors() && !S.dawn ? 0xc4b8c8 : 0xffffff; road.texture=BG.road(); bank.texture=BG.roadside();
  ledge.texture=BG.front(); ledge.height=ledge.texture.height; ledge.y=BG.FRONT-BG.frontRim(); ledge.tint=stage.look==='moonlit' ? 0xa8c4d0 : BG.indoors() ? 0xc8bcd0 : 0xffffff;
  const d=deck();
  shaft.visible=platform.visible=!!d;
  skyS.visible=road.visible=relief.visible=props.visible=ledge.visible=!d;
  setRelief();
  for(const s of platform.removeChildren())s.destroy();
  if(!d)return;
  shaft.texture=BG.wallTex(); shaft.tint=0x8a84a0;
  const width=d.right-d.left, top=BG.HORIZON, front=BOT+16;
  const steel=new Graphics();
  for(const x of [d.left+7,d.right-7]){
    for(let y=-BG.OFFSET-400;y<top;y+=10)steel.rect(x-(y%20 ? 1 : 3),y,y%20 ? 2 : 6,8).fill(y%20 ? 0x6a5f78 : 0x91849a);
    steel.rect(x-8,top-7,16,10).fill(0x4a4258).rect(x-8,top-7,16,2).fill(0xb8a8b8);
  }
  steel.rect(d.left-4,front,width+8,15).fill(0x2a2434).rect(d.left-4,front,width+8,3).fill(0x8d7f96).rect(d.left-4,front+12,width+8,3).fill(0x15101c);
  for(let x=d.left+12;x<d.right;x+=30)steel.rect(x,front+6,3,3).fill(0xb98a4a);
  platform.addChild(new TilingSprite({texture:BG.road(),x:d.left,y:top,width,height:front-top}),steel);
}
const waters:Water[]=[];
// The floor's set pieces. The terrace is cut from the road, so it follows the section's colours.
function setRelief() {
  for(const o of relief.removeChildren())o.destroy({children:true});
  for(const t of stage.terraces??[])relief.addChild(terraceArt(t,BG.road(),-100));
  for(const r of stage.rifts??[])relief.addChild(riftArt(r));
}
const rifts=()=>stage.rifts??[], floor=(x:number,y:number)=>stage.terraces ? floorAt(stage.terraces,x,y) : 0;
// Things are placed as if the road were flat. Just before the picture is drawn, whatever stands on a terrace is lifted onto it.
const lifted:[Container,number][]=[];
function liftOntoFloor() {
  if(!stage.terraces)return;
  for(const layer of [props,shadows,actors,fxl,partLayer])for(const o of layer.children){
    const up=o.x ? floor(o.x,layer===actors && o.zIndex>0 ? o.zIndex : o.y) : 0; // an actor is sorted by where its feet are
    if(up){ o.y-=up; lifted.push([o,up]); }
  }
}
function setBackDown() { for(const [o,up] of lifted.splice(0))if(!o.destroyed)o.y+=up; }
function dressStage() {
  setScenery();
  road.width=bank.width=STAGE+200;
  bank.visible=!BG.indoors();
  for(const layer of [props,grates])for(const s of layer.removeChildren())s.destroy();
  for(const [kind,x,y,size] of stage.landmarks) {
    const width=BG.prop(kind).width*size;
    const cart=kind==='cart';
    const base=x+(cart?width*.13:0);
    const shade=props.addChild(new Sprite(SH));
    shade.anchor.set(.5);
    shade.position.set(Math.round(base),y-1);
    shade.width=Math.round(width*(cart ? .98 : 1.04));
    shade.height=cart?9:13;
    shade.alpha=.76;
    if(cart){
      for(const offset of [-.16,.33]){
        const contact=props.addChild(new Sprite(SH));
        contact.anchor.set(.5);
        contact.position.set(Math.round(x+width*offset),y);
        contact.width=22;
        contact.height=5;
      }
    }
    place(props,kind,x,y,size);
    if(BG.indoors())continue;
    // Overlap one end of the silhouette with a small clump on the near side.
    const grass=place(props,'grass',Math.round(base+width*(x%2 ? -.31 : .32)),y+2,cart ? .42 : .57);
    grass.tint=0x9d6d66;
  }
  for(const w of waters.splice(0))w.destroy();
  for(const p of stage.pools){ const w=new Water(p); waters.push(w); pools.addChild(w.spr); }
  for(const v of stage.vents){
    const s=grates.addChild(new Sprite(BG.grateTex(v.rx,v.ry)));
    s.anchor.set(.5);
    s.position.set(v.x,v.y);
  }
  const night=stage.look==='moonlit';
  embers.children.forEach((e,i)=>{e.tint=night ? i%3 ? 0x6fd6c0 : 0xd8ffe0 : i%3 ? 0xff8a3a : 0xffd25a});
}
for (let i = 0; i < 26; i++) { const e = new Sprite(Texture.WHITE) as Ember; e.width = e.height = i % 4 ? 1 : 2; e.x = rand(0, VW); e.y = rand(0, VH); e.vy = rand(8, 22); e.vx = rand(-10, 2); embers.addChild(e); }

// ------------------------------------------------------------------ game state
const S:GameState = { camT:0, flashA:0, kick:0, zoom:0, zoomAt:[0,0], slow:0, hits:0, hitsT:0, mark:null, mode: 'title', stage: 0, hero: 'vael', camX: 0, lock: null, wave: 0, queue: [], score: 0, lives: 2, shards: 1, shake: 0, time: 0, boss: null, goT: 0, clearT: 0, magicT: 0, paused: false, section: 0, dawn: false, fade: 0, leave: 0, rest: 0, rings: [] };
const fighters:Fighter[] = [], hogs:Hog[] = [], items:Pickup[] = [], fxs:FxSprite[] = [];
let player:Fighter|null = null; // the hero this screen controls
let mate:Fighter|null = null; // the other hero in online co-op
let run = newRun(); // what the stage rank is based on
let carried = 0; // score brought in from earlier stages, left out of this stage's best
const heroes:Fighter[] = []; // every player-controlled fighter
let uid = 1;

// ---- online co-op: the host records what happened so the guest can replay the effects
const evq:ReplayEvent[] = []; let evSeq = 0;
const r1 = (v:number) => Math.round(v);
function ev(...a:Effect) { if (net.role !== 'host') return; evq.push([++evSeq, ...a]); if (evq.length > 26) evq.shift(); }
function sfx(name: string) { playSfx(name); ev('s', name); }
// A voice as foes walk in. One for the whole crowd at most every CRY_GAP seconds, or it grates.
const CRIES: Record<string, string> = { gnasher: 'goblin_grunt', hollow: 'bone_rattle', ironjaw: 'brute_growl', reedshot: 'bone_rattle', bulwark: 'brute_growl', drowned: 'brute_growl', slagling: 'goblin_grunt', stoker: 'brute_growl' };
const CRY_GAP = 12;
let lastCry = -CRY_GAP;
function arrivalCry(kind: string) {
  if (!CRIES[kind] || S.time - lastCry < CRY_GAP || Math.random() < 0.5) return;
  lastCry = S.time; sfx(CRIES[kind]);
}
function screenFlash(tint: number, a: number) { flash.tint = tint; S.flashA = Math.max(S.flashA || 0, a); ev('fl', tint, a); }
function zoomPunch(z: number, x: number, y: number) { S.zoom = z; S.zoomAt = [x, y]; ev('z', z, r1(x), r1(y)); }

// ------------------------------------------------------------------ effects
function fx(tag:string, x:number, y:number, { sheet = 'fx', front = true, scale = 1, onFrame = null }: {sheet?:string;front?:boolean;scale?:number;onFrame?:((i:number)=>void)|null} = {}) {
  ev('f', tag, r1(x), r1(y), sheet, front ? 1 : 0, scale);
  const s:FxSprite = new AnimatedSprite(SHEETS[sheet].anims[tag]);
  s.updateAnchor = true; s.autoUpdate = false; s.loop = false; s.x = x; s.y = y; s.scale.set(scale);
  s.onComplete = () => (s.dead = true);
  if (onFrame) s.onFrameChange = onFrame;
  s.play();
  (front ? fxl : actors).addChild(s);
  if (!front) s.zIndex = y;
  fxs.push(s);
  return s;
}
function shake(a: number) { S.shake = Math.max(S.shake, a); ev('k', a); }

// Ground masks are baked from the same frame and pivot as the actor.
// Airborne actors lose contact, but the shadow still marks their lane.
function syncShadow(actor: Fighter|Hog) {
  const {shadow,frame,face,z}=actor;
  const mask=frame.shadows?.[face<0 && frame.shadows.length>1 ? 1 : 0];
  shadow.visible=!!mask && actor.spr.visible && z>=0;
  if(!shadow.visible||!mask)return;
  shadow.texture=mask;
  shadow.anchor.copyFrom(mask.defaultAnchor!);
  const mounted=actor instanceof Fighter && actor.mount;
  const lift=mounted?z:Math.min(z,22);
  shadow.position.set(Math.round((actor instanceof Fighter?actor.drawX:actor.x)+lift*.42),Math.round(actor.y+lift*.31));
  shadow.alpha=mounted ? .65 : clamp(1-z/100,.42,1);
}

// ------------------------------------------------------------------ fighters
let atkSerial = 0;
const PRAYER = { every: 5, ward: 0.9, rise: 1.4, absorbs: 24 }; // the Cinderpriest's chants
const EMBER = { fall: 1.15, rx: 34, dmg: 13 }; // Cindral's rain
const BLAST = { fuse: 0.85, fall: 0.9, rx: 50, hero: 12, foe: 26 }; // a Slagling: seconds to run once lit, or once felled, and what it does to each side
const LUNGE = { speed: 430, time: 0.44 }; // a Cinder Guard's run down his lane, about 190 pixels
const VEIL = { fade: 0.4, gone: 0.45, rise: 0.3, behind: 36 }; // a Shade: sinking, away, and coming up again
const BUSY = ['atk', 'dash', 'draw', 'crouch', 'fuse', 'lob', 'couch', 'lunge', 'gone', 'rise']; // an attack is on its way
const STEEL = 0xc4cee0; // Grell while his plate is whole
const PLATE_OPEN = 6; // seconds Grell's plate stays cracked
const SHIELD_OPEN = 1.6; // seconds a shield stays down once beaten aside
const CHARGE_FULL = 0.55; // seconds of holding for a full-power heavy
const NOVA_COST = 10, NOVA = { rx: 90, ry: 24 }; // health, and the reach on the ground
const FREE = ['idle', 'walk'];
export class Fighter {
  low = false; hop = 0; // past a terrace's edge; the leap a foe is about to make
  wadeX = 0; wadeY = 0; // where these feet last stirred a pool
  id:number; kind:string; def:Definition; sheet:Sheet; team:number;
  spr:AnimatedSprite; glow:Sprite; shadow:Sprite; ring:Graphics;
  x:number; y:number; z:number; vx:number; vy:number; vz:number; face:number;
  tx!:number; ty!:number; tz!:number;
  state:string; tag:string; t:number; phase=0; lastFrame:number; animDone=false;
  hp:number; inv:number; hs:number; stun:number; poise:number; flashT:number;
  holdT:number; grabT:number; dashCd:number; stride:number; blinkX:number; slowT:number; stunT:number;
  hexT:number; hexTick:number; hexDps:number; hexBy:Fighter|null; armorT:number;
  hitMemory=0;
  shownHp=-1; barT=0; // health bar over a wounded foe
  awayT=0; // seconds a foe has spent out of view during a fight
  idleT=0; // seconds since this hero's player last pressed anything
  runT=0; // seconds at a run, so a dash is a choice
  stomped=false; // already struck on the ground in this fall
  quick=false; // rolled up early from a knockdown
  juggle:number; pullT:number; pullX:number; pullY:number;
  ward=0; // damage a priest's ward still absorbs
  prayer:Fighter|null=null; raised=false; // whom a priest is chanting for; a Hollow gets up only once
  lit=0; // seconds until a Slagling bursts
  crack=0; // seconds until the plate closes again
  open:number; warn:number; tell:number; stagger:number; next!:string; teleT!:number; skidT!:number;
  levels?:Levels; // a hero's upgrades, kept for the next stage
  intent:Intent; step:number; buffer:boolean; comboLimit:number;
  hitSet:Set<Fighter>; atkTag:string|null=null; atkId=0; shot=false;
  mount:Hog|null; held:Fighter|null=null; heldBy:Fighter|null=null;
  knees=0; throwDir=0; thrown:Fighter|null=null; thrownHits!:Set<Fighter>;
  bounce=0; entered:boolean; charged=false; chargedAt=0; jatk=false;
  magicLvl=0; cast=false; enraged=false; gone=false; out=false;
  ai:Brain|null=null; hero=false;
  buf!:Record<Action,number>; mv!:Movement; pState!:string; pTag!:string;

  constructor(kind: string, x: number, y: number, team: number) {
    this.id = uid++; this.kind = kind; this.def = DEFS[kind]; this.sheet = SHEETS[kind]; this.team = team;
    this.spr = new AnimatedSprite(this.sheet.anims.idle);
    this.spr.updateAnchor = true; this.spr.autoUpdate = false;
    // additive copy of the sprite: drawn over it for a white hit flash
    this.glow = new Sprite(this.spr.texture); this.glow.blendMode = 'add'; this.glow.visible = false;
    this.shadow = new Sprite();
    // charge ring on the ground under a hero holding attack
    this.ring = new Graphics(); this.ring.visible = false;
    actors.addChild(this.spr, this.glow); shadows.addChild(this.shadow, this.ring);
    this.x = x; this.y = y; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
    this.face = team ? -1 : 1; this.hp = this.def.hp; this.state = 'idle'; this.t = 0; this.inv = 0; this.hs = 0;
    this.stun = 0; this.poise = this.def.poise || 0; this.flashT = 0; this.holdT = 0; this.grabT = 0;
    this.dashCd = 0; this.stride = 0; this.blinkX = x; this.slowT = 0; this.stunT = 0; this.hexT = 0; this.hexTick = 0; this.hexDps = 0; this.hexBy = null; this.armorT = 0; this.juggle = 0; this.pullT = 0; this.pullX = 0; this.pullY = 0;
    this.open = 0; this.warn = 0; this.tell = 0; this.stagger = 0; // boss: punish window, attack warning, stagger meter
    this.intent = { mx: 0, my: 0, atk: false, hold: false, jump: false, magic: false, run: false, heavy: false, face: 0 };
    this.step = 0; this.buffer = false; this.comboLimit = 3; this.hitSet = new Set(); this.mount = null; this.lastFrame = -1;
    this.entered = team === 0;
    this.tag = ''; this.play('idle', true);
  }
  play(tag: string, loop = false, speed = 1) {
    this.spr.animationSpeed = speed;
    if (this.tag === tag && tag !== 'hurt') return;
    this.tag = tag; this.animDone = false; this.lastFrame = -1;
    this.spr.textures = this.sheet.anims[tag]; this.spr.loop = loop;
    this.spr.onComplete = () => (this.animDone = true);
    this.spr.gotoAndPlay(0);
  }
  // Select a frame directly for physics-driven motion and guest snapshots.
  show(tag: string, fr: number) { if (this.tag !== tag && this.sheet.anims[tag]) { this.tag = tag; this.spr.textures = this.sheet.anims[tag]; this.spr.gotoAndStop(0); } fr = clamp(fr, 0, this.spr.totalFrames - 1); if (this.spr.currentFrame !== fr) this.spr.gotoAndStop(fr); }
  get view() { return this.face < 0 && this.sheet.left ? this.sheet.left : this.sheet; }
  get frame() { return this.view.boxes[this.tag][this.spr.currentFrame]; }
  wbox(b: Rect|null) { if (!b) return null; return { x: this.face > 0 ? this.x + b.x : this.x - b.x - b.w, y: this.y - this.z + b.y, w: b.w, h: b.h }; }
  // Down while he swings, for a moment after it has been beaten aside, and whenever he is off balance.
  get guarding() { return !!this.def.shield && this.hp > 0 && this.free && this.open <= 0 && this.stunT <= 0; }
  get plated() { return !!this.def.plate && !this.enraged && this.crack <= 0; }
  get castingBolt() { return this.def.kit?.bolt && ['heavy','atk3'].includes(this.atkTag ?? ''); }
  hitBox() {
    if (this.castingBolt || !this.atkTag || !['atk', 'dash', 'jump', 'bdash', 'lunge'].includes(this.state)) return null;
    const b = this.frame.hit;
    // A flying kick connects with the whole leg, or it sails over short foes.
    return this.wbox(b && this.atkTag === 'jkick' ? { ...b, w: b.w + 6, h: Math.max(b.h, -6 - b.y) } : b);
  }
  hurtBox() { return this.wbox(this.frame.hurt); }
  get alive() { return this.state !== 'dead' && this.hp > 0; }
  get power() { return this.def.power ?? 1; }
  get free() { return FREE.includes(this.state); }
  get hittable() { return this.alive && this.inv <= 0 && ((this.juggle > 0 && this.state === 'down' && this.z > 6) || !['down', 'getup', 'magic', 'throw', 'roar', 'sunk', 'gone'].includes(this.state)); }
  newAttack(tag: string) { this.shot = false; this.atkTag = tag; this.hitSet.clear(); this.atkId = ++atkSerial; }
  foes() { return fighters.filter((f) => f.team !== this.team && f.alive && f.state !== 'down'); }

  foeWithin(dir: number, reach: number) { return this.foes().some((f) => Math.abs(f.y - this.y) < DEPTH && (f.x - this.x) * dir > 0 && Math.abs(f.x - this.x) < reach); }
  // a foe close behind and none ahead
  get flanked() {
    const fs = this.foes().filter((f) => Math.abs(f.y - this.y) < DEPTH + 2);
    const behind = fs.some((f) => (f.x - this.x) * this.face < 0 && Math.abs(f.x - this.x) < 46);
    const ahead = fs.some((f) => (f.x - this.x) * this.face > 0 && Math.abs(f.x - this.x) < 62);
    return behind && !ahead;
  }
  startAtk(n: number) {
    let tag = this.intent.heavy && this.sheet.anims.atk3 ? 'atk3' : this.def.combo[n - 1];
    if (this.intent.spin) tag = 'heavy';
    if (this.team === 0 && n === 1 && this.flanked) tag = 'back';
    // Between two swings a hero may turn, but only toward someone in reach.
    if (this.hero && n > 1 && this.intent.mx === -this.face && this.foeWithin(-this.face, 62)) this.face = -this.face;
    this.state = 'atk'; this.step = n; this.buffer = false; this.t = this.runT = 0;
    this.newAttack(tag); this.tag = ''; this.play(tag, false, this.team === 0 ? this.def.kit?.quick || 1 : 1); this.vx = this.face * (tag === 'back' ? 0 : 40); this.vy = 0;
    // Only the first swing of a combo is announced. The rest follow at full speed.
    const tell = this.ai && n === 1 ? this.def.ai!.tell : null, heavy = ['atk3', 'heavy'].includes(tag);
    this.tell = tell ? tell[heavy ? 1 : 0] * (this.enraged ? 0.75 : 1) : 0;
    if (this.tell && (heavy || this.def.boss)) this.warn = 1;
    if (!this.tell && !this.castingBolt) this.swing();
  }
  startJump() {
    this.state = 'jump'; this.vz = this.def.jump; this.z = Math.max(this.z, 0.1); this.atkTag = null; this.jatk = false;
    this.vx = this.intent.mx * (this.intent.run ? this.def.run : this.def.speed[0]); this.vy = this.intent.my * this.def.speed[1] * 0.6;
    // A foe leaps exactly as far as the gap in his way asks.
    if (this.hop) { this.vx = this.hop / (2 * this.vz / G); this.vy = 0; this.hop = 0; }
    this.play('jump'); sfx('jump');
  }
  swing() { sfx('swing_' + ({ vael: 'sword', torvin: 'big', sirra: 'spear', maelis: 'staff', gnasher: 'club', hollow: 'spear', ironjaw: 'big', warlord: 'big', reedshot: 'spear', brack: 'big', bulwark: 'club', grell: 'hammer', priest: 'staff', oathbound: 'big', cindral: 'staff', mirejack: 'sword', drowned: 'big', slagling: 'club', stoker: 'club', cinderguard: 'spear', shade: 'sword' }[this.kind] || 'sword')); }
  startDash() {
    const k = this.team === 0 ? this.def.kit?.dash : null;
    this.state = 'dash'; this.t = 0; this.newAttack('dash'); this.stride = 0; this.show('dash', 0); sfx('dash');
    this.kickDust(12); this.kickDust(26, 0.7);
    if (!k) return;
    this.dashCd = k.cd;
    if (k.kind === 'blink') {
      // Maelis steps through the air: no damage, briefly untouchable, and whatever she passes through is slowed
      const x0 = this.blinkX = this.x; this.atkTag = null;
      this.x = clamp(this.x + this.face * 86, leftEdge(18), rightEdge(18)); this.inv = Math.max(this.inv, 0.4);
      debris(x0, this.y - 14, 8, 0xb070ff); debris(this.x, this.y - 14, 8, 0xd8b0ff); zap(x0, this.y - 20, this.x, this.y - 20, 0xb070ff);
      for (const f of fighters) if (f.team !== this.team && f.alive && Math.abs(f.y - this.y) < DEPTH + 6 && (f.x - x0) * (f.x - this.x) <= 0) { f.slowT = Math.max(f.slowT, 2.5); f.flashT = 0.08; }
    }
  }
  kickDust(back: number, scale = 1) { fx('dust', this.x - this.face * back, this.y, { front: false, scale }); }
  // The legs keep pace with the ground through a dash. Four strides loop by
  // distance, and the last drawing in the row is the strike that ends it.
  dashStride(distance: number) {
    const strides = this.sheet.anims.dash.length - 1, before = Math.floor(this.stride / DASH_STRIDE);
    if (strides < 4) return;
    this.stride += distance;
    const step = Math.floor(this.stride / DASH_STRIDE);
    this.show('dash', step % strides);
    if (step !== before && step % 2 === 0) this.kickDust(16, 0.8);
  }
  knockdown(dir: number, power = 1) {
    if (this.mount) this.dismount();
    this.releaseGrab();
    this.warn = 0;
    if (this.def.boss) { S.mark = null; this.open = 0; this.stagger = 0; }
    this.state = 'down'; this.t = 0; this.bounce = 0; this.atkTag = null; this.heldBy = null; this.stomped = false;
    if (this.def.fuse && this.hp <= 0) this.light(BLAST.fall);
    this.vz = 190 * power; this.z = Math.max(this.z, 1); this.vx = dir * 150 * power; this.vy = 0; this.stun = 0;
    this.show('down',this.z>6 ? 1 : 0);
  }
  releaseGrab(push = 0) {
    const e = this.held; if (!e) return;
    this.held = null;
    // Let go in the middle of a throw, he falls instead of standing on air.
    if (e.state === 'held' && e.z > 0) { e.heldBy = null; e.knockdown(this.face, 0.5); }
    else if (e.state === 'held') { e.state = 'hurt'; e.t = 0; e.heldBy = null; e.vx = this.face * push; e.play('hurt'); if (e.def.shield) e.open = SHIELD_OPEN; }
  }
  takeHit(att: Attacker, data: Damage, cx: number, cy: number) {
    const through = data.big || data.pierce;
    if (this.guarding && !through && (att.x - this.x) * this.face > 0) {
      fx('spark', this.x + this.face * 20, cy, { scale: 0.7 }); sfx('block');
      if (att instanceof Fighter) { att.hs = 0.07; if (att.state === 'atk') att.vx = -att.face * 90; }
      return;
    }
    if (this.ward > 0 && data.dmg > 0) {
      this.ward -= data.dmg * (att instanceof Fighter ? att.power : 1);
      fx('spark', cx, cy, { scale: 0.8 }); this.flashT = 0.06;
      if (att instanceof Fighter) att.hs = 0.06;
      if (this.ward > 0) { sfx('block'); return; }
      this.ward = 0; sfx('clang'); debris(this.x, this.y - 24, 12, 0xffc860);
      if (this.free && !this.mount) { this.state = 'hurt'; this.t = 0; this.play('hurt'); }
      return;
    }
    if (this.def.shield && (through || this.open <= 0)) this.open = SHIELD_OPEN;
    if (data.crack && this.plated) { this.crack = PLATE_OPEN; S.mark = null; this.recover(1.2); debris(this.x, this.y - 40, 14, 0xffb060); sfx('clang'); shake(6); }
    const stone = this.armorT > 0;
    const raw = data.dmg * (att instanceof Fighter ? att.power : 1) * (this.plated ? 0.4 : 1);
    const dmg = stone ? Math.ceil(raw * 0.5) : raw;
    if (this.hero) run.taken += Math.min(this.hp, dmg) / this.def.hp;
    this.hp = Math.max(0, this.hp - dmg);
    // stone skin, or Torvin mid-charge: the blow lands but does not stop him
    if (this.team === 0 && this.hp > 0 && !data.big && (stone || (this.state === 'dash' && this.def.kit?.dash.armor))) {
      impact(this, att, cx, cy, Math.sign(this.x - att.x) || att.face, false, false); sfx('clang'); return;
    }
    if (this.team === 0 && this.hp > 0 && Math.random() < 0.6) sfx('hurt_' + (['torvin','vael'].includes(this.kind) ? 'm' : 'f'));
    if (att.team === 0) { if (this.team === 1) addHit(S.magicT <= 0); S.score += Math.round(dmg * 10 * streak()); }
    let heavy = data.down || this.hp <= 0;
    const big = data.big || this.hp <= 0;
    const dir = Math.sign(this.x - att.x) || att.face;
    if (this.def.boss && this.hp > 0) {
      // the warlord shrugs off hits while he is on the attack. Dodge a big move, then punish him while he is
      // open: those hits fill his stagger meter four times faster, and a full meter floors him.
      const open = this.open > 0;
      // In the saddle only heavy blows, plunges and barrels shake him loose.
      if (this.plated) {
        impact(this, att, cx, cy, dir, false, false); sfx('clang');
        return;
      }
      this.stagger += this.mount ? dmg * (data.down ? 1.3 : open ? 1 : 0.4) : dmg * (open ? 2 : 0.5) * (data.big ? 1.5 : 1);
      const fall = this.stagger >= (this.def.boss.stagger ?? 55) && (!!this.mount || this.z < 4);
      impact(this, att, cx, cy, dir, fall, fall && big);
      if (fall) { this.knockdown(dir, 0.7); return; }
      if (open && !this.mount && this.z === 0 && !['down', 'getup'].includes(this.state)) { this.state = 'hurt'; this.t = 0; this.atkTag = null; S.mark = null; this.warn = 0; this.vx = dir * 40; this.vy = 0; this.play('hurt'); }
      else if (!open) sfx('clang');
      return;
    }
    impact(this, att, cx, cy, dir, heavy, big);
    // launched by the anvil drop: every hit in the air pops the foe back up, a few times
    if (this.juggle > 0 && this.state === 'down' && this.z > 0) { this.juggle--; this.vz = 175; this.vx = dir * 30; this.bounce = 0; this.t = 0; this.face = -dir; this.show('down',1); return; }
    if (this.heldBy && this.heldBy !== att) this.heldBy.releaseGrab();
    if (this.held) this.releaseGrab();
    this.face = -dir;
    if (heavy) { this.knockdown(dir, this.def.boss && this.hp > 0 ? 0.6 : big ? 1.25 : 1); return; }
    if (this.mount) { this.knockdown(dir); return; }
    if (this.state === 'held') return;
    if (this.poise > 0 && this.state !== 'hurt') { this.poise--; return; }
    this.poise = this.def.poise || 0;
    if (this.state === 'jump' || this.z > 0) { this.knockdown(dir, 0.6); return; }
    this.stun++; this.hitMemory = HIT_MEMORY;
    if (this.stun >= 4) { this.knockdown(dir); return; }
    this.state = 'hurt'; this.t = 0; this.atkTag = null; this.warn = 0; this.vx = dir * (data.push || 80); this.vy = 0; this.play('hurt');
  }
  mountOn(h: Hog) {
    this.mount = h; h.rider = this; h.face = this.face; this.state = 'ride'; this.atkTag = null;
    h.syncRider(); sfx('oink');
  }
  dismount() {
    const h = this.mount; if (!h) return;
    if (this.def.boss && this.ai) this.ai.foot = 9; // time on foot before he goes back for the boar
    h.rider = null; h.cd = 1.2; this.mount = null;
    h.tell = 0;
    if (!h.dead) { h.state = 'flee'; h.t = 0; h.fleeDir = this.def.boss ? this.face : -this.face; }
  }
  move(dt: number) {
    const oldX=this.x, oldY=this.y;
    this.x += this.vx * dt; this.y = clamp(this.y + this.vy * dt, TOP, BOT);
    if (this.entered && this.state === 'down') this.x = clamp(this.x, S.camX + 18, (deck() ? S.camX + VW : arenaR()) - 18);
    else if (this.entered) this.x = clamp(this.x, Math.max(S.camX + 18, leftEdge(8)), Math.min(arenaR() - 18, rightEdge(8)));
    else if (this.x > S.camX + 18 && this.x < arenaR() - 18) { this.entered = true; if (this.team === 1) arrivalCry(this.kind); }
    if (!this.entered || this.z > 0) return;
    // A fall is allowed to end in the water: splash() handles that landing.
    if (!['dash', 'down', 'jump'].includes(this.state)) riftStep(rifts(),this,oldX,oldY);
    if (!['dash', 'down', 'jump'].includes(this.state)) poolStep(stage.pools,this,oldX,oldY,TOP,BOT,this.free && (this.ai || !this.intent.my) ? this.def.speed[1]*dt : 0);
    if (this.state === 'dash' || this.def.boss) smashNear(this,this.x,this.y,10,9);
    else if (this.free || this.state === 'atk') return blockStep(cargo,this,oldX,oldY);
  }
  grabbable() {
    if (this.team !== 0 || this.intent.mx !== this.face) return null;
    return fighters.find((e) => e.team === 1 && e.alive && !e.def.boss && !e.mount && e.z === 0 && ['idle', 'walk', 'hurt'].includes(e.state) && (e.x - this.x) * this.face > 0 && Math.abs(e.x - this.x) < 32 && Math.abs(e.y - this.y) < 8) || null;
  }
  startGrab(e: Fighter) {
    this.state = 'grab'; this.t = 0; this.knees = 0; this.held = e; this.atkTag = null; this.vx = this.vy = 0;
    e.state = 'held'; e.heldBy = this; e.atkTag = null; e.play('held'); e.face = -this.face; e.vx = e.vy = 0;
    this.play('grab', true); sfx('grab');
  }
  holdOther(dx: number, z: number) { const e = this.held; if (!e) return; e.x = this.x + this.face * dx; e.y = this.y + 0.3; e.z = z; }
  update(dt: number) {
    if (this.flashT > 0) this.flashT -= dt;
    if (this.hs > 0) { this.hs -= dt; return; }
    if (this.lit > 0 && this.state !== 'sunk' && (this.lit -= dt) <= 0) return this.blast();
    this.t += dt; this.inv = Math.max(0, this.inv - dt); this.dashCd = Math.max(0, this.dashCd - dt);
    // A shield bearer's time runs once he is back on his feet.
    if (this.open > 0 && !(this.def.shield && ['down', 'getup', 'held'].includes(this.state))) this.open -= dt;
    if (this.crack > 0) this.crack -= dt;
    if (this.stun && (this.hitMemory -= dt) <= 0) this.stun = 0;
    if (this.tell > 0 && this.state === 'atk') {
      this.tell -= dt;
      if (this.tell <= 0) { this.warn = 0; this.swing(); }
      return;
    }
    tickSprite(this.spr, dt);
    const I = this.intent;
    this.holdT = I.hold ? this.holdT + dt : 0;
    // Extra attack drawings share a combat beat. Fire events and open
    // combo windows on the beat, while co-op sync sends the exact drawing.
    const beats = this.sheet.json.meta.beats?.[this.tag];
    const fr = beats?.[this.spr.currentFrame] ?? this.spr.currentFrame;
    const entered = fr !== this.lastFrame;
    this.lastFrame = fr;
    switch (this.state) {
      case 'idle': case 'walk': {
        this.step = 0; this.atkTag = null;
        if (I.magic && this.team === 0 && this.useMagic()) return;
        if (I.jump) return this.startJump();
        if (I.atk && this.hero) {
          const dir = Math.sign(I.mx) || this.face;
          // Turning away from a foe to lift a barrel would hand it a free hit. Steer toward the barrel to insist.
          const barrel = (I.mx || !this.flanked) && barrelInReach(cargo,this,dir);
          if (barrel) {
            this.face=dir; this.t=this.vx=this.vy=this.grabT=0;
            this.state='toss'; this.show('land',0);
            startLift(barrel,this,dir); sfx('grab'); break;
          }
        }
        if (I.atk) { 
          // At arm's length a hero swings. Dashing past the foe he is fighting is never what the player meant.
          const dash = I.run && I.mx && this.sheet.anims.dash && this.dashCd <= 0
            && (!this.hero || (this.runT > 0.08 && !this.foeWithin(Math.sign(I.mx), this.def.kit?.dash.kind === 'blink' ? 60 : 50)));
          if (dash) { this.face = Math.sign(I.mx); return this.startDash(); }
          return this.startAtk(1);
        }
        const run = I.run && I.mx;
        this.runT = run ? this.runT + dt : 0;
        this.vx = I.mx * (run ? this.def.run : this.def.speed[0]); this.vy = I.my * this.def.speed[1];
        if (I.face) this.face = I.face; else if (I.mx) this.face = Math.sign(I.mx);
        const prevX = this.x, prevY = this.y;
        const obstacle = this.move(dt);
        if (obstacle && this.ai) {
          this.face = Math.sign(obstacle.x - this.x) || this.face;
          this.comboLimit = 1;
          return this.startAtk(1);
        }
        const dx = this.x - prevX, dy = this.y - prevY;
        const moving = dx !== 0 || dy !== 0;
        this.state = moving ? 'walk' : 'idle';
        // A shield that has been beaten down hangs at his side until he has it up again.
        const low=this.def.shield && this.open>0;
        const gait=low ? 'openwalk' : dx ? (run?'run':'walk') : 'sidestep', rest=low ? 'open' : 'idle';
        const stride=this.sheet.json.meta.gait?.[gait];
        if (moving && stride) {
          const count=this.sheet.anims[gait].length;
          const sprint=gait==='run';
          // Start on a planted foot. Sprint frame zero is airborne.
          // Preserve phase when changing direction or pace in motion.
          if(this.tag==='idle'||this.tag==='open')this.phase=sprint ? 1/count : 0;
          const travel=dx ? (Math.round(this.x)-Math.round(prevX))*this.face : dy;
          // A narrowing view can push a walker back several strides in one step.
          this.phase=(((this.phase||0)+travel/stride)%1+1)%1;
          // Keep half-frame ties consistent after accumulating fractional strides.
          const frame=(gait!=='sidestep')?Math.round(this.phase*count+1e-9)%count:Math.floor(this.phase*count);
          // Heroes scuff up a little dust each time a sprinting foot lands.
          if(sprint && this.hero && frame%4===1 && (this.tag!==gait || this.spr.currentFrame!==frame))
            fx('dust', this.x-this.face*8, this.y, { front:false, scale:.5 });
          this.show(gait,frame);
        } else if (moving || this.tag !== 'land' || this.animDone) {
          this.play(!moving ? rest : run ? 'run' : 'walk',true);
        }
        const g = this.grabbable(); // walking or running into a foe grabs them
        this.grabT = g ? this.grabT + dt : 0;
        if (g && this.grabT > 0.12) { this.grabT = 0; return this.startGrab(g); }
        if (this.def.ride && !(this.def.boss && (this.ai?.phase === 1 || this.ai?.foot))) for (const h of hogs) if (!h.rider && h.cd <= 0 && !h.dead && h.state !== 'bolt' && Math.abs(h.x - this.x) < 29 && Math.abs(h.y - this.y) < 9) { this.mountOn(h); break; }
        break;
      }
      case 'toss': {
        if (this.t >= .36) { this.state = 'idle'; this.play('idle',true); }
        else if (this.t >= .17) this.show('grab',0);
        else if (this.t >= .09) this.show('idle',0);
        break;
      }
      case 'atk': {
        const last = beats?.at(-1) ?? this.spr.totalFrames - 1;
        if (I.magic && this.team === 0 && this.useMagic()) return;
        // A swing that landed can be jumped out of.
        if (this.hero && I.jump && this.hitSet.size && fr >= 1) return this.startJump();
        this.vx *= Math.pow(0.02, dt); this.move(dt);
        if (!this.castingBolt && this.atkTag === 'heavy' && entered && fr === 1) {
          if (last === 3) slamQuake(this, this.team === 0 && this.charged); else this.swing();
        }
        if (!this.castingBolt && this.atkTag === 'heavy' && entered && fr >= 2 && fr <= 3 && last > 3) { this.swing(); this.hitSet.clear(); }
        if (this.team === 0 && this.def.kit && entered) {
          const kit = this.def.kit, fin = this.atkTag === 'atk3';
          if (this.castingBolt && fr === 1 && !this.shot) {
            this.shot = true;
            const gem = this.frame.gem;
            const bolt = hexBolt(this, fin ? 'combo' : this.charged ? 'charged' : 'early', gem);
            bolt.dmg *= this.power;
            bolts.push(bolt);
            sfx('magic_hex');
          }
          if (this.atkTag === 'heavy' && this.charged && fr === 1 && !this.shot) {
            this.shot = true;
            if (kit.wave) flameLine(this, 3, 14);
            if (kit.quake) { areaHit(this, this.x, this.y, 74, 26, { dmg: 16, down: 1 }); for (let k = 1; k <= 3; k++) for (const s of [-1, 1]) setTimeoutGame(k * 0.05, () => fx('rock', this.x + s * k * 24, this.y + 1, { sheet: 'pillar', front: false, scale: 0.8 })); }
          }
        }
        if (I.atk && fr >= 1) this.buffer = true;
        const comboTag = ['atk1', 'atk2'].includes(this.atkTag ?? '');
        if (this.buffer && comboTag && fr >= last && this.step < Math.min(this.def.combo.length, this.comboLimit)) { this.startAtk(this.step + 1); break; }
        // still holding attack once the swing reaches recovery: wind up a heavy
        if (this.team === 0 && I.hold && this.holdT > 0.18 && comboTag && fr >= last && !this.buffer) { this.state = 'charge'; this.t = 0; this.atkTag = null; this.play('charge', true); this.charged = false; sfx('charge'); break; }
        if (this.animDone) {
          if (this.def.boss && (this.atkTag === 'heavy' || this.atkTag === 'atk3')) { this.recover(this.atkTag === 'heavy' ? 0.9 : 0.6); break; }
          this.state = 'idle'; this.atkTag = null;
        }
        break;
      }
      // ---- boss moves: warn, then leap / charge / whirl, then stand open for a moment
      case 'btele': {
        this.vx = this.vy = 0; this.warn = 1;
        if (this.next === 'leap' && this.t > this.teleT - 0.25) this.play('brace');
        if (this.t > this.teleT) this.bossGo();
        break;
      }
      // Grell's hammer: the ring in front of him is what it hits.
      case 'bslam': {
        const m = S.mark;
        if (m && this.spr.currentFrame >= 4) {
          S.mark = null; this.warn = 0;
          slamQuake(this, true); areaHit(this, m.x, m.y, m.rx!, ringDepth(m.rx!), { dmg: this.enraged ? 20 : 15, down: 1, big: 1 });
          const v = this.ai?.phase ? ventNear(m.x) : null;
          if (v) setOff(v);
        }
        if (this.animDone) this.recover(this.enraged ? 1 : 1.5);
        break;
      }
      case 'bleap': {
        this.vz -= G * dt; this.z += this.vz * dt; this.x = clamp(this.x + this.vx * dt, S.camX + 20, arenaR() - 20); this.y = clamp(this.y + this.vy * dt, TOP, BOT);
        // Cock the axe before the apex, then accelerate it through the last
        // quarter second. Use velocity so hit-stop also freezes the swing.
        if (this.vz > 100) this.play('jump');
        else {
          const chop = this.vz > -100 ? 0 : this.vz > -166 ? 1 : this.vz > -215 ? 2 : 3;
          if (chop === 1 && this.spr.currentFrame === 0) this.swing();
          this.show('jatk',chop);
        }
        if (this.z <= 0) {
          this.z = 0; S.mark = null; this.warn = 0;
          this.play('slam');
          slamQuake(this, true); areaHit(this, this.x + this.face * 12, this.y, 54, 13, { dmg: 18, down: 1, big: 1 });
          if (this.enraged) flameLine(this);
          this.state = 'bskid'; this.t = 0; this.skidT = this.enraged ? 1.1 : 1.35; this.open = this.skidT; this.vx = 0;
        }
        break;
      }
      case 'bdash': {
        this.x += this.face * 440 * dt; this.warn = 0;
        this.dashStride(440 * dt);
        const edge = this.x < S.camX + 26 || this.x > arenaR() - 26;
        if (this.t > 0.85 || edge) {
          this.x = clamp(this.x, S.camX + 26, arenaR() - 26); S.mark = null; this.atkTag = null;
          if (edge) { shake(6); sfx('boom'); debris(this.x, this.y, 8, 0x8a6a56); }
          this.recover(edge ? 1.5 : 1.0); this.vx = this.face * (edge ? -60 : 160);
          if (!edge) this.show('dash', this.sheet.anims.dash.length - 1);
        }
        break;
      }
      case 'bskid': {
        // A charge holds its last slash for a moment before he slumps, open to a counter.
        if (this.tag === 'dash' && this.t > 0.2) this.show('hurt', 1);
        this.vx *= Math.pow(0.02, dt); this.x = clamp(this.x + this.vx * dt, S.camX + 20, arenaR() - 20);
        if (this.t > this.skidT) { this.state = 'idle'; this.atkTag = null; if (this.ai) this.ai.cd = this.enraged ? 0.35 : 0.6; }
        break;
      }
      case 'roar': {
        if (this.t > 1.2) { this.state = 'idle'; if (this.ai) this.ai.cd = 0.5; }
        break;
      }
      case 'charge': {
        this.vx = 0; this.vy = 0;
        if (I.magic && this.useMagic()) return;
        if (I.jump) return this.startJump();
        // embers are pulled in toward the weapon, faster as the charge builds
        const k = Math.min(1, this.t / CHARGE_FULL), wx = this.x - this.face * 16, wy = this.y - 34;
        if (Math.random() < dt * (this.charged ? 40 : 25 + 60 * k)) {
          const a = rand(0, Math.PI * 2), r = rand(26, 40), life = 0.28;
          spark(wx + Math.cos(a) * r, wy + Math.sin(a) * r * 0.8, (-Math.cos(a) * r) / life, (-Math.sin(a) * r * 0.8) / life, this.charged ? 0xfff2c0 : 0xffa030, life, Math.random() < 0.4 ? 2 : 1);
        }
        if (!this.charged && this.t >= CHARGE_FULL) {
          this.charged = true; this.chargedAt = this.t; shake(2.5); sfx('ready');
          for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; spark(wx, wy, Math.cos(a) * 140, Math.sin(a) * 110, 0xfff2c0, 0.3, 2); }
          fx('dust', this.x - 8, this.y, { front: false }); fx('dust', this.x + 8, this.y, { front: false });
        }
        if (!I.hold || this.t > 2.4) {
          if (this.t > 0.1) { this.state = 'atk'; this.step = 3; this.newAttack('heavy'); this.play('heavy'); if (!this.castingBolt) this.swing(); if (this.charged) shake(3); }
          else this.state = 'idle';
        }
        break;
      }
      case 'dash': {
        const k = this.team === 0 ? this.def.kit?.dash : null, act = k ? k.act : 0.42;
        if (k?.kind === 'blink') {
          this.show('dash', Math.min(4, Math.floor(this.t / act * 4)));
          if (this.t >= act && this.t - dt < act) this.kickDust(14, 0.8);
        }
        if (this.t < act) {
          this.vx = this.face * this.def.run * (k ? k.speed : 1) * (1.15 - this.t);
          if (k?.kind !== 'blink') this.dashStride(Math.abs(this.vx) * dt);
        } else {   // recovery: plant the strike, skid to a stop, open to a counter
          if (this.atkTag && k) { this.atkTag = null; this.show('dash', this.spr.totalFrames - 1); this.kickDust(-14, 0.8); }
          if (this.tag === 'dash' && k && k.kind !== 'blink' && this.t > act + k.rec * 0.6) this.play('idle', true);
          this.vx *= Math.pow(0.0005, dt);
        }
        this.vy = 0; this.move(dt);
        if (this.t > act + (k ? k.rec : 0)) { this.state = 'idle'; this.atkTag = null; }
        break;
      }
      case 'jump': {
        this.vz -= G * dt * (this.atkTag === 'plunge' ? 1.6 : 1); this.z += this.vz * dt;
        if (this.team === 0 && !this.jatk) {
          // air steering: heroes can bend, stop or reverse a jump until they commit to an air attack
          const top = Math.max(Math.abs(this.vx), this.def.speed[0]), a = 560 * dt;
          if (I.mx) { this.vx += clamp(I.mx * top - this.vx, -a, a); this.face = I.mx; }
          if (I.my) this.vy += clamp(I.my * this.def.speed[1] * 0.6 - this.vy, -a * 0.5, a * 0.5);
        }
        this.move(dt);
        // Just above the ground a press waits for the landing and becomes a ground swing.
        if (I.atk && !this.jatk && !(this.hero && this.vz < 0 && this.z < 20)) {
          this.jatk = true;
          const kind = this.team === 0 && I.my > 0 && this.z > 20 ? 'plunge' : this.team === 0 && Math.abs(this.vx) > 30 ? 'jkick' : 'jatk';
          this.newAttack(kind); this.play(kind); this.swing();
          if (kind === 'plunge') { this.vz = -220; this.vx *= 0.2; }
          if (kind === 'jkick') { this.vx *= 1.25; this.vz = Math.min(this.vz, -160); this.spr.animationSpeed = 2; }
        }
        if (!this.jatk) this.play(this.vz > 0 ? 'jump' : 'fall');
        if (this.z <= 0) {
          if (this.splash()) break;
          smashNear(this,this.x,this.y,this.atkTag === 'plunge' ? 42 : 9,10);
          this.z = 0; fx('dust', this.x, this.y, { front: false }); sfx('land');
          if (this.atkTag === 'plunge') { shake(5); groundBurst(this.x, this.y); areaHit(this, this.x, this.y, 42, 12, { dmg: 8, down: 1 }, this.hitSet); this.state = 'atk'; this.atkTag = null; this.play('brace'); this.animDone = false; this.vx = 0; }
          else { this.state = 'idle'; this.atkTag = null; this.play('land'); }
        }
        break;
      }
      case 'grab': {
        const e = this.held;
        if (!e || e.state !== 'held' || !e.alive) { this.held = null; this.state = 'idle'; break; }
        this.holdOther(22, 0);
        if (I.magic && this.team === 0 && this.useMagic()) break;
        if (this.team === 0 && I.atk) {
          if (I.mx === -this.face) { this.startThrow(-1); break; }
          if (this.knees >= 2 || I.mx === this.face) { this.startThrow(1); break; }
          this.state = 'knee'; this.play('knee'); this.t = 0; sfx('swing');
          break;
        }
        if (I.jump || this.t > 1.9) { this.releaseGrab(90); this.state = 'idle'; }
        break;
      }
      case 'knee': {
        const e = this.held;
        this.holdOther(22, 0);
        if (entered && fr === 1 && e) {
          const d = this.def.atk.knee;
          e.hp = Math.max(0, e.hp - d.dmg * this.power); S.score += Math.round(d.dmg * this.power * 10);
          impact(e, this, e.x - this.face * 4, e.y - 26, this.face, false, false);
          if (e.hp <= 0) { this.held = null; e.heldBy = null; e.knockdown(this.face, 1.1); }
        }
        if (this.animDone) { this.knees++; this.state = this.held ? 'grab' : 'idle'; this.t = this.held ? Math.min(this.t, 0.6) : 0; this.play(this.held ? 'grab' : 'idle', true); }
        break;
      }
      case 'throw': {
        const e = this.held;
        if (e) {
          const pos = [[18, 10], [2, 44], [-this.throwDir * 10, 40]][Math.min(fr, 2)];
          this.holdOther(pos[0] * (this.throwDir > 0 || fr < 1 ? 1 : 1), pos[1]);
          if (fr === 1 && this.throwDir < 0) e.face = this.face;
          if (entered && fr === 2) {
            this.held = null; e.heldBy = null;
            const d = this.def.atk.throw;
            e.hp = Math.max(0, e.hp - d.dmg * this.power); S.score += Math.round(d.dmg * this.power * 10);
            e.knockdown(this.face * this.throwDir, 1.45); e.z = 40; e.vz = 120; e.thrown = this; e.thrownHits = new Set();
            shake(4); sfx('heavy');
          }
        }
        if (this.animDone) { this.state = 'idle'; this.inv = 0.2; }
        break;
      }
      case 'held': {
        if (!this.heldBy || !['grab', 'knee', 'throw'].includes(this.heldBy.state)) { this.heldBy = null; this.state = 'idle'; }
        break;
      }
      case 'hurt': {
        if (I.magic && this.team === 0 && this.useMagic()) return;
        this.vx *= Math.pow(0.01, dt); this.move(dt);
        if (this.t > 0.32) { this.state = 'idle'; }
        break;
      }
      case 'down': {
        // Jump after the first bounce rolls a hero back up early.
        if (this.hero && I.jump && this.hp > 0 && (this.bounce || this.z === 0) && !poolAt(stage.pools, this.x, this.y) && !riftAt(rifts(), this.x, this.y)) {
          this.z = this.vx = this.vy = this.vz = 0; this.state = 'getup'; this.t = 0; this.inv = 0.5; this.quick = true;
          this.tag = ''; this.play('getup', false, 1.7); fx('dust', this.x, this.y, { front: false }); sfx('jump');
          break;
        }
        if (this.z > 0 || this.vz > 0) {
          this.vz -= G * dt; this.z += this.vz * dt; this.move(dt);
          // A throw, juggle and light knockdown all have different airtime.
          // Roll onto the back at the apex and fold the legs on the bounce.
          if (this.bounce) this.show('down',this.vz > 0 ? 3 : 4);
          else if (this.vz <= 0) this.show('down',2);
          else if (this.t >= .075) this.show('down',1);
          if (this.z <= 0) {
            this.z = 0;
            if (this.splash()) break;
            if (!this.bounce) {
              this.show('down',3);
              this.bounce = 1; this.juggle = 0; this.vz = 85; this.z = 0.1; this.vx *= 0.4;
              shake(this.thrown ? 7 : this.def.boss ? 6 : 4); fx('dust', this.x, this.y, { front: false }); sfx('land');
              debris(this.x, this.y, 6, 0x8a6a56);
              if (this.thrown) { const d = this.thrown.def.atk.thrown; this.hp = Math.max(0, this.hp - d.dmg * this.thrown.power * 0.5); this.thrown = null; groundBurst(this.x, this.y); }
            } else {
              this.vx = 0; this.t = 0;
              if (this.hp <= 0) this.play('death');
              else this.show('down',5);
            }
          }
        } else if (this.t > (this.team === 0 ? 0.55 : 0.75)) {
          if (this.hp <= 0) { this.die(); break; }
          this.state = 'getup'; this.t = 0; this.play('getup');
        }
        break;
      }
      // Under the black water, or off the lift. Heavy foes and heroes climb out; the rest do not.
      case 'sunk': {
        const d = deck(), r = riftAt(rifts(), this.x, this.y);
        if ((d || r) && this.t < 0.6) { this.vz -= G * dt; this.z += this.vz * dt; }
        if (this.t < 0.6) break;
        const p = poolAt(stage.pools, this.x, this.y);
        if (p) climbOut(p, this, TOP, BOT);
        if (r) { this.z = this.vz = 0; riftBank(r, this); }
        if (d) { this.z = this.vz = 0; this.x = clamp(this.x, d.left + 14, d.right - 14); }
        this.spr.visible = true;
        if (this.hp > 0) { this.state = 'getup'; this.t = 0; this.tag = ''; this.play('getup'); fx('dust', this.x, this.y, { front: false }); }
        else { this.die(); this.t = 1.4; this.spr.visible = false; }
        break;
      }
      // Reedshot: the lane is fixed when he starts to draw, so stepping out of it is always enough.
      case 'draw': {
        this.vx = this.vy = 0;
        const bow = this.def.ai!.bow!;
        if (this.t < bow.draw) break;
        arrows.push(looseArrow(this, bow.dmg)); sfx('arrow_shot');
        this.state = 'loose'; this.play('loose');
        if (this.ai) this.ai.cd = rand(...this.def.ai!.cd);
        break;
      }
      // Mirejack: a deep crouch, then a jump at the spot where the hero stood.
      case 'crouch': {
        const { crouch, air } = this.def.ai!.leap!;
        this.vx = this.vy = 0;
        if (this.t < crouch) break;
        this.state = 'jump'; this.jatk = true; this.newAttack('jatk'); this.tag = ''; this.play('jatk'); this.swing(); sfx('jump');
        this.vz = (G * air) / 2; this.z = 0.1; this.vx = (this.tx - this.x) / air; this.vy = (this.ty - this.y) / air;
        break;
      }
      // Slagling: he stands and swells. The ring under him is what the burst reaches.
      case 'fuse': this.vx = this.vy = 0; break;
      // Stoker: one coal where the hero stands, one a step further on.
      case 'lob': {
        const lob = this.def.ai!.lob!, p = nearestHero(this);
        this.vx = this.vy = 0;
        if (this.t < lob.wind) break;
        if (p) {
          const from = { x: this.x + this.face * 26, y: this.y - 58 }, on = Math.sign(p.vx) || (Math.random() < 0.5 ? -1 : 1);
          for (const [k, x] of [p.x, p.x + on * 52].entries()) S.rings.push({ x: clamp(x, leftEdge(20), rightEdge(20)), y: p.y, t: EMBER.fall - 0.95 - 0.16 * k, dmg: lob.dmg, from });
        }
        this.state = 'loose'; this.play('loose'); sfx('throw');
        if (this.ai) this.ai.cd = rand(...this.def.ai!.cd);
        break;
      }
      // Cinder Guard: the lane is painted while he lowers the halberd, and he keeps to it.
      case 'couch': {
        this.vx = this.vy = 0;
        if (this.t < this.def.ai!.lunge!.wind) break;
        this.warn = 0; this.state = 'lunge'; this.t = 0; this.newAttack('dash'); this.stride = 0; this.tag = ''; this.show('dash', 0); this.kickDust(20); this.swing(); sfx('dash');
        break;
      }
      case 'lunge': {
        this.vx = this.face * LUNGE.speed; this.vy = 0;
        this.move(dt); smashNear(this, this.x + this.face * 20, this.y, 24, 9);
        if (this.t < LUNGE.time) break;
        // He stands stretched out for a while: the moment to hit him.
        this.state = 'spent'; this.t = 0; this.atkTag = null; this.kickDust(-14, 0.8);
        break;
      }
      case 'spent': {
        this.vx *= Math.pow(0.0005, dt); this.move(dt);
        if (this.t > 0.7) { this.state = 'idle'; if (this.ai) this.ai.cd = rand(...this.def.ai!.cd); }
        break;
      }
      // Shade: a blow while he sinks brings him back. Where he comes up is settled the moment he is gone.
      case 'fade': {
        this.vx = this.vy = 0;
        if (Math.random() < dt * 60) spark(this.x + rand(-10, 10), this.y - rand(0, 50), rand(-15, 15), rand(-50, -15), 0x9a9088, 0.5, 2);
        if (this.t < VEIL.fade) break;
        const p = nearestHero(this);
        this.state = 'gone'; this.t = 0; debris(this.x, this.y - 10, 10, 0x8a8078); sfx('dash');
        if (p) {
          const at = (side: number) => clamp(p.x + side * VEIL.behind, leftEdge(20), rightEdge(20)), wet = (x: number) => poolAt(stage.pools, x, p.y) || riftAt(rifts(), x, p.y);
          // Against the edge of the view there may be no room behind the hero.
          const side = [-p.face, p.face].find((s) => Math.abs(at(s) - p.x) > 24 && !wet(at(s)));
          if (side) { this.x = at(side); this.y = p.y; this.low = p.low; }
          this.face = Math.sign(p.x - this.x) || this.face;
        }
        break;
      }
      case 'gone': {
        if (Math.random() < dt * 90) spark(this.x + rand(-14, 14), this.y + rand(-3, 3), rand(-10, 10), rand(-60, -20), Math.random() < 0.3 ? 0xff8a3a : 0x9a9088, 0.45, 2);
        if (this.t < VEIL.gone) break;
        this.state = 'rise'; this.t = 0; this.tag = ''; this.play('land'); debris(this.x, this.y - 6, 10, 0x9a9088);
        break;
      }
      case 'rise': {
        if (this.t < VEIL.rise) break;
        this.state = 'idle'; if (this.ai) this.ai.cd = 0;
        break;
      }
      // Cinderpriest: any hit on him ends the chant.
      case 'chant': {
        this.vx = this.vy = 0;
        const f = this.prayer, rise = f?.state === 'bones';
        if (!f || !(rise || f.alive)) { this.state = 'idle'; break; }
        this.face = Math.sign(f.x - this.x) || this.face;
        if (this.t < (rise ? PRAYER.rise : PRAYER.ward)) break;
        this.state = 'idle'; this.play('magic');
        if (rise) { f.raised = true; f.hp = Math.ceil(f.def.hp / 2); f.state = 'getup'; f.t = 0; f.inv = 0; f.play('getup'); debris(f.x, f.y, 14, 0xffc860); sfx('bone_rattle'); sfx('magic_summon'); }
        else { f.ward = PRAYER.absorbs; sfx('magic_heal'); }
        break;
      }
      // A fallen Hollow waits for a living priest to raise it.
      case 'bones': if (!fighters.some((f) => f.def.priest && f.alive)) { this.raised = true; this.die(); } break;
      case 'loose': if (this.animDone) this.state = 'idle'; break;
      case 'getup': if (this.animDone) { this.state = 'idle'; this.inv = this.team ? 0.25 : 0.9; this.quick = false; } break;
      case 'magic': {
        if (!this.cast && this.t > 0.32) { this.cast = true; castMagic(this, this.magicLvl); }
        if (this.t > 1.25) { this.state = 'idle'; this.inv = 0.4; }
        break;
      }
      // The way out with no shards: a burst around the hero, paid in health.
      case 'nova': {
        if (!this.cast && this.t > 0.12) {
          this.cast = true;
          const kind = this.def.magic ?? 'fire';
          for (const s of [-1, 1]) for (let k = 1; k <= 2; k++) fx(kind, this.x + s * k * 26, this.y + 1, { sheet: 'pillar', front: false, scale: k === 1 ? 0.7 : 0.5 });
          shake(7); sfx('boom'); groundBurst(this.x, this.y); screenFlash({ fire: 0xff7a2a, rock: 0xc8a070, bolt: 0xbfe6ff, hex: 0xb070ff }[kind], 0.3);
          areaHit(this, this.x, this.y, NOVA.rx, NOVA.ry, { dmg: 8, down: 1 });
        }
        if (this.t > 0.45) { this.state = 'idle'; this.atkTag = null; }
        break;
      }
      case 'ride': break; // The mount advances the rider after updating its own pose.
      case 'dead': {
        this.spr.visible = !this.out && (this.t < 0.6 || Math.floor(this.t * 14) % 2 === 0);
        if (this.t > 1.4) this.gone = true;
        break;
      }
    }
  }
  // Came down in a pool, or past the end of the lift. Returns false on firm ground.
  splash() {
    const fell = offDeck(deck(), this.x);
    const rift = riftAt(rifts(), this.x, this.y);
    if (!fell && !rift && !poolAt(stage.pools, this.x, this.y)) return false;
    const home = !!this.def.swims && !fell && !rift;
    const heavy = home || this.team === 0 || !!this.def.boss || !!this.def.heavyGrab;
    const lost = home ? 0 : heavy ? Math.min(this.hp, this.team === 0 ? 15 : 25) : this.hp;
    this.hp -= lost;
    if (this.hero) run.taken += lost / this.def.hp;
    this.state = 'sunk'; this.t = 0; this.z = 0; this.vx = this.vy = this.vz = 0; this.atkTag = null; this.thrown = null; this.juggle = 0; this.bounce = 0;
    if (fell || rift) { this.vz = -60; sfx('throw'); if (rift) debris(this.x, this.y, 8, 0x7a4a48); return true; }
    this.spr.visible = false;
    plunge(this.x, this.y); shake(4); sfx('splash');
    return true;
  }
  // ---- Slagling: once lit nothing puts him out, so a throw decides who stands beside him.
  light(sec: number) {
    if (this.lit > 0) return;
    this.lit = sec; sfx('charge');
  }
  blast() {
    const { x, y } = this;
    this.lit = 0; this.heldBy?.releaseGrab(); this.releaseGrab();
    this.hp = 0; this.z = 0; this.atkTag = null; this.warn = 0; this.die(); this.out = true;
    for (const s of [-1, 0, 1]) fx('fire', x + s * 24, y + 1 - Math.abs(s) * 3, { sheet: 'pillar', front: !s, scale: s ? 0.6 : 0.9 });
    debris(x, y - 14, 18, 0xff8a2a); groundBurst(x, y); shake(7); sfx('boom');
    const by = { x, y, face: 1, team: -1 };
    smashNear(by, x, y, BLAST.rx, ringDepth(BLAST.rx));
    for (const f of [...fighters]) if (f !== this && f.hittable && f.z <= 14 && ((f.x - x) / BLAST.rx) ** 2 + ((f.y - y) / ringDepth(BLAST.rx)) ** 2 < 1)
      f.takeHit(by, { dmg: f.team ? BLAST.foe : BLAST.hero, down: 1, big: 1, pierce: true, crack: true }, f.x, f.y - 16);
  }
  // ---- boss helpers
  recover(sec: number) { this.state = 'bskid'; this.t = 0; this.skidT = sec; this.open = sec; this.atkTag = null; this.warn = 0; this.tag = ''; this.play('hurt'); this.spr.gotoAndStop(1); }
  telegraph(next: string, sec: number, target: Fighter) {
    this.state = 'btele'; this.t = 0; this.next = next; this.teleT = sec * (this.enraged ? 0.75 : 1); this.atkTag = null; this.vx = this.vy = 0; this.open = 0;
    this.face = Math.sign(target.x - this.x) || this.face; this.tx = target.x; this.ty = target.y;
    this.tag = ''; this.play('charge', true); sfx('warn');
    if (next === 'slam') S.mark = { kind: 'ring', x: clamp(this.x + this.face * 48, S.camX + 30, arenaR() - 30), y: this.y, rx: 72, t: 0 };
    if (next === 'fire') S.mark = { kind: 'lane', x: this.x, y: this.y, dir: this.face, rx: 330, t: 0 };
    if (next === 'dash') S.mark = { kind: 'lane', x: this.x, y: this.y, dir: this.face, t: 0 };
    if (next === 'spin') S.mark = { kind: 'ring', x: this.x, y: this.y, rx: WHIRL, t: 0, follow: this };
  }
  bossGo() {
    if (this.next === 'leap') {
      // jump at where the hero is standing right now: the ring on the ground shows where he lands
      const p = nearestHero(this) || { x: this.tx, y: this.ty }, T = 0.82;
      const tx = clamp(p.x - this.face * 10, S.camX + 24, arenaR() - 24), ty = p.y;
      this.state = 'bleap'; this.t = 0; this.vz = (G * T) / 2; this.z = 0.1; this.vx = (tx - this.x) / T; this.vy = (ty - this.y) / T;
      this.face = Math.sign(tx - this.x) || this.face;
      S.mark = { kind: 'ring', x: tx + this.face * 12, y: ty, rx: 54, t: 0 }; sfx('jump');
    } else if (this.next === 'slam') {
      this.state = 'bslam'; this.t = 0; this.tag = ''; this.play('atk3'); this.swing();
    } else if (this.next === 'fire') {
      sfx('magic_fire'); this.recover(1.4); burnLane(this);
    } else if (this.next === 'rain') {
      // One ring under each hero, the rest around them, a beat apart.
      sfx('magic_fire'); shake(4);
      for (let i = 0; i < 6; i++) {
        const up = heroes.filter((h) => h.alive && !h.out), h = up[i % up.length] ?? this, near = i < up.length;
        S.rings.push({ x: clamp(h.x + (near ? 0 : rand(-150, 150)), leftEdge(30), rightEdge(30)), y: near ? h.y : rand(TOP + 6, BOT - 6), t: -0.28 * i });
      }
      this.recover(1.5);
    } else if (this.next === 'dash') {
      this.state = 'bdash'; this.t = 0; this.newAttack('dash'); this.stride = 0; this.show('dash', 0); this.kickDust(20); sfx('dash'); shake(3);
    } else {
      S.mark = null; this.warn = 0; this.state = 'atk'; this.step = 3; this.newAttack('heavy'); this.tag = ''; this.play('heavy'); this.swing();
    }
  }
  startRoar({ text, enrage, unseat, dawn, calls }: BossPlan['roars'][number]) {
    if (this.mount && unseat) { banner(text, 1.6); sfx('roar'); this.knockdown(-this.face, 1); return; }
    if (this.mount) this.dismount();
    this.state = 'roar'; this.t = 0; this.atkTag = null; this.stagger = 0; this.open = 0; this.tag = ''; this.play('magic');
    shake(9); sfx('boom'); sfx('roar'); screenFlash(0xff3a2a, 0.35); banner(text, 1.6);
    for (const f of fighters) if (f.team === 0 && f.alive && Math.abs(f.x - this.x) < 80 && Math.abs(f.y - this.y) < 20 && f.hittable) f.knockdown(Math.sign(f.x - this.x) || 1, 0.8);
    if (enrage) this.enraged = true;
    if (dawn) breakDawn(this);
    for (const [kind, side] of calls) spawn(kind, side);
  }
  startThrow(dir: number) {
    this.state = 'throw'; this.throwDir = dir; this.t = 0; this.play('throw'); sfx('throw');
    if (this.held) this.held.show('down',1);
  }
  // Magic spends every shard. With none left it is a last way out of a crowd, at the price of some health.
  novaHits() { return this.foes().some((f) => f.hittable && (f.z <= 14 || !!f.mount) && ((f.x - this.x) / NOVA.rx) ** 2 + ((f.y - this.y) / NOVA.ry) ** 2 < 1); }
  useMagic() {
    if (S.shards > 0) { this.startMagic(); return true; }
    if (this.hp <= 1 || !this.novaHits()) return false;
    this.releaseGrab();
    const cost = Math.min(NOVA_COST, this.hp - 1);
    this.hp -= cost; run.taken += cost / this.def.hp;
    this.state = 'nova'; this.t = 0; this.cast = false; this.atkTag = null; this.inv = Math.max(this.inv, 0.6); this.vx = this.vy = 0;
    this.tag = ''; this.play('heavy'); this.swing();
    return true;
  }
  startMagic() {
    this.releaseGrab();
    this.state = 'magic'; this.t = 0; this.cast = false; this.magicLvl = S.shards; S.shards = 0; this.inv = 2; this.atkTag = null;
    this.play('magic'); sfx('magic_' + (this.def.magic || 'fire'));
    S.magicT = 1.4;
  }
  die() {
    if (this.def.fuse && this.hp <= 0) this.lit = 0;
    if (this.kind === 'hollow' && !this.raised && this.state === 'down' && fighters.some((f) => f.def.priest && f.alive)) {
      this.state = 'bones'; this.t = 0; sfx('die_bone');
      for (const f of fighters) if (f.def.priest && f.ai) f.ai.pray = Math.min(f.ai.pray ?? 1, 0.4);
      return;
    }
    this.state = 'dead'; this.t = 0;
    sfx(this.team === 1 ? 'die_' + ({ gnasher: 'goblin', hollow: 'bone', ironjaw: 'brute', warlord: 'boss', reedshot: 'bone', brack: 'boss', bulwark: 'brute', grell: 'boss', priest: 'goblin', oathbound: 'boss', cindral: 'boss', drowned: 'brute', stoker: 'brute', cinderguard: 'brute', shade: 'bone' }[this.kind] || 'goblin') : 'ko');
    if (this.team === 1) {
      S.score += this.def.score || 0;
      const d = this.def.drop || {}, x = clamp(this.x, S.camX + 24, arenaR() - 24); // where a hero can reach it
      if (d.meat && Math.random() < d.meat) dropItem('meat', x, this.y);
      else if (d.shard && Math.random() < d.shard) dropItem('shard', x, this.y);
    }
  }
  // The blink moves Maelis at once. Draw her crossing the gap, slowing into the landing.
  get drawX() {
    const dash = this.def.kit?.dash;
    if (this.state !== 'dash' || dash?.kind !== 'blink') return this.x;
    const left = Math.max(0, 1 - this.t / dash.act);
    return this.x + (this.blinkX - this.x) * left * left;
  }
  sync() {
    const s = this.spr;
    // Keep the animation clock running through turns. Both views have the
    // same timing but independent drawings, origins and weapon positions.
    if (this.sheet.left) {
      const {texture} = this.view.anims[this.tag][s.currentFrame];
      s.texture = texture;
      s.anchor.copyFrom(texture.defaultAnchor!);
    }
    s.scale.set(this.sheet.left ? 1 : this.face, 1);
    s.x = Math.round(this.drawX); s.y = Math.round(this.y - this.z); s.zIndex = this.y + (this.mount ? 0.5 : 0) + (this.state === 'held' ? 0.4 : 0);
    const ch = this.state === 'charge', ck = ch ? Math.min(1, this.t / CHARGE_FULL) : 0;
    if (ch) s.x += Math.round(rand(-1, 1) * (0.4 + ck)); // trembles with the effort
    s.tint = this.flashT > 0.05 ? 0xffffff : this.flashT > 0 ? 0xff5a4a : this.inv > 0 && this.team === 0 && this.state !== 'magic' && Math.floor(this.inv * 16) % 2 ? 0x9a9aff
      : this.stunT > 0 ? (Math.floor(S.time * 18) % 2 ? 0xbfe6ff : 0x7aa8ff) : this.hexT > 0 ? 0xc79aff : this.slowT > 0 ? 0xb8a0e8 : this.armorT > 0 ? (this.armorT < 1.2 && Math.floor(S.time * 10) % 2 ? 0xffffff : 0xd0b890) : this.crack > 0 ? (this.crack < 1.5 && Math.floor(S.time * 10) % 2 ? STEEL : 0xffffff) : this.plated ? STEEL : 0xffffff;
    if (this.stunT > 0 && this.z === 0) s.x += Math.floor(S.time * 30) % 2 ? 1 : -1;
    // Down a crevice he shrinks into the dark. Height alone decides it, so a co-op guest sees the same.
    const hole = this.z < 0 ? riftAt(rifts(), this.x, this.y) : null, sunk = hole ? clamp(-this.z / 90, 0, 1) : 0;
    s.alpha = this.state === 'gone' ? 0 : this.state === 'fade' ? 1 - 0.85 * this.t / VEIL.fade : this.state === 'rise' ? Math.min(1, 0.3 + this.t / VEIL.rise) : 1 - sunk * sunk;
    if (hole) { s.scale.set(s.scale.x * (1 - 0.65 * sunk), 1 - 0.65 * sunk); s.x += Math.round((riftMid(hole, this.y) - this.x) * Math.min(1, sunk * 3)); s.y = Math.round(this.y + 10 * sunk); }
    const gl = this.glow;
    const warn = (this.warn > 0 || this.lit > 0) && this.flashT <= 0.04, rage = (this.def.plate ? this.plated : this.enraged && !S.dawn) && this.alive && !warn && this.flashT <= 0.04;
    gl.visible = s.visible && s.alpha > 0.5 && (this.flashT > 0.04 || ch || warn || rage);
    if (gl.visible) {
      gl.texture = s.texture; gl.anchor.copyFrom(s.anchor); gl.x = s.x; gl.y = s.y; gl.scale.copyFrom(s.scale); gl.zIndex = s.zIndex + 0.01;
      if (ch && this.flashT <= 0.04) {
        // pulse speeds up and brightens while charging, then flickers hot white once full
        const pulse = 0.5 + 0.5 * Math.sin(this.t * (8 + 22 * ck));
        gl.alpha = this.charged && this.t - this.chargedAt < 0.08 ? 1 : this.charged ? 0.45 + 0.35 * (Math.floor(this.t * 20) % 2) : 0.12 + 0.4 * ck * pulse;
        gl.tint = this.charged ? (Math.floor(this.t * 20) % 2 ? 0xffffff : 0xffc860) : 0xff8a20;
      } else if (warn) { const hot = Math.floor(S.time * 14) % 2; gl.alpha = hot ? 0.9 : 0.5; gl.tint = hot ? 0xffd8c0 : 0xff2a1a; }
      else if (rage) { gl.alpha = 0.16 + 0.1 * Math.sin(S.time * (this.plated ? 3 : 9)); gl.tint = this.plated ? 0xc8d8ff : 0xff5a1a; }
      else { gl.alpha = 1; gl.tint = 0xffffff; }
    }
    const rg = this.ring;
    rg.visible = ch && s.visible;
    if (rg.visible) {
      rg.clear();
      const R = this.charged ? 15 + Math.sin(this.t * 30) : 34 - 19 * ck;
      rg.ellipse(0, 0, R, R * 0.36).stroke({ width: this.charged ? 2 : 1, color: this.charged ? 0xfff2c0 : 0xff9a30, alpha: this.charged ? 0.95 : 0.4 + 0.5 * ck });
      if (this.charged) rg.ellipse(0, 0, R + 5, (R + 5) * 0.36).stroke({ width: 1, color: 0xffa030, alpha: 0.5 });
      rg.x = Math.round(this.x); rg.y = Math.round(this.y);
    }
    syncShadow(this);
  }
  destroy() { this.spr.destroy(); this.glow.destroy(); this.shadow.destroy(); this.ring.destroy(); }
}

// Long streaks pay more: half as much again from 10 hits, double from 20.
function addHit(feeds: boolean) {
  S.hits++; S.hitsT = 2.4;
  // Every twentieth hit of a streak feeds the shards. Magic does not pay for itself.
  if (feeds && S.hits % 20 === 0 && S.shards < 4) { S.shards++; sfx('pickup'); }
}
const streak = () => S.hits >= 20 ? 2 : S.hits >= 10 ? 1.5 : 1;

// ------------------------------------------------------------------ impact: the part that makes hits feel heavy
const parts:Particle[] = [];
const partLayer = new Container();
fxl.addChild(partLayer);
function spark(x: number, y: number, vx: number, vy: number, color: number, life = 0.4, size = 1, g = 0, floor:number|null = null) {
  const p = new Sprite(Texture.WHITE); p.width = p.height = size; p.tint = color; p.x = x; p.y = y; partLayer.addChild(p);
  parts.push({ p, vx, vy, life, max: life, g, floor });
}
const MAT:Record<string,number[]> = {
  barrel: [0xff7831,0x9c2026,0xc0a4a8],
  jar: [0x57b8bd,0x11819e,0xffd25a],
  crate: [0xce7429,0x894722,0xffcb76],
  flesh: [0xb8232a, 0x7a1418, 0xe0473a],
  bone: [0xe8e0c8, 0xb8ae94, 0xfff6dc],
  metal: [0xffd25a, 0xfff2b0, 0xff8a2a],
};
function burst(cx: number, cy: number, dir: number, heavy: number, big: number, mat: string, ty: number) {
  ev('i', r1(cx), r1(cy), dir, heavy, big, mat, r1(ty));
  const cols = MAT[mat] || MAT.flesh;
  const n = big ? 22 : heavy ? 14 : 8;
  for (let i = 0; i < n; i++) {
    const a = rand(-0.9, 0.9) - Math.PI / 2 * 0.4, sp = rand(80, big ? 260 : 190);
    spark(cx, cy, dir * Math.cos(a) * sp, Math.sin(a) * sp - 40, cols[i % 3], rand(0.25, 0.55), Math.random() < 0.3 ? 2 : 1, 520, ty + rand(-3, 3));
  }
}
function debris(x: number, y: number, n: number, color: number) { ev('d', r1(x), r1(y), n, color); for (let i = 0; i < n; i++) spark(x + rand(-10, 10), y - 2, rand(-60, 60), rand(-110, -40), color, rand(0.4, 0.7), 2, 500, y + rand(-2, 3)); }
function impact(target: Fighter, att: Attacker, cx: number, cy: number, dir: number, heavy: boolean|number, big: boolean|number) {
  target.flashT = heavy ? 0.16 : 0.11;
  const stop = big ? 0.17 : heavy ? 0.13 : 0.085;
  target.hs = stop; if (att.hs !== undefined) att.hs = Math.max(att.hs, stop * 0.9);
  fx('spark', cx, cy, { scale: big ? 1.6 : heavy ? 1.25 : 1 });
  sfx(heavy ? 'heavy' : 'hit_' + (target.def.mat || 'flesh'));
  shake(big ? 8 : heavy ? 5.5 : 2.5); S.kick = dir * (big ? 5 : heavy ? 3 : 1.5);
  burst(cx, cy, dir, heavy ? 1 : 0, big ? 1 : 0, target.def.mat, target.y);
  if (heavy) { zoomPunch(big ? 0.09 : 0.05, cx, cy); screenFlash(0xffffff, big ? 0.22 : 0.1); }
  if (target.team === 0) screenFlash(0xff2a2a, 0.18);
  // the last foe of a wave, or the boss, falls in slow motion
  if (target.hp <= 0 && target.team === 1 && (target.def.boss || (fighters.filter((f) => f.team === 1 && f.alive).length === 0 && S.queue.every((q) => q.done)))) S.slow = 0.9;
}
// everything on the ground inside an ellipse gets hit (boss slam, flame line)
function areaHit(att: Attacker, x: number, y: number, rx: number, ry: number, data: Damage, skip?: Set<Fighter>) {
  smashNear(att,x,y,rx,ry);
  for (const t of fighters) {
    if (t.team === att.team || !t.hittable || (t.z > 14 && !(t.mount && att instanceof Fighter && att.state === 'nova')) || skip?.has(t)) continue;
    const dx = (t.x - x) / rx, dy = (t.y - y) / ry;
    if (dx * dx + dy * dy < 1) t.takeHit(att, { ...data, pierce: true }, t.x, t.y - 16);
  }
}
function flameLine(f: Fighter, n = 4, dmg = 12) {
  const dir = f.face, x0 = f.x, y0 = f.y;
  for (let k = 1; k <= n; k++) setTimeoutGame(0.1 + k * 0.15, () => {
    const x = x0 + dir * (34 + k * 36);
    fx('fire', x, y0 + 1, { sheet: 'pillar', front: false }); sfx('heavy');
    if (f.alive) areaHit(f, x, y0, 20, 10, { dmg, down: 1 });
  });
}
// Cindral's lane. The paint stays until the flames have passed over it, and dies with her stance.
function burnLane(f: Fighter) {
  const lane = S.mark, dir = f.face, x0 = f.x, y0 = f.y;
  for (let k = 1; k <= 8; k++) setTimeoutGame(k * 0.07, () => {
    if (!lane || S.mark !== lane) return;
    const x = x0 + dir * (34 + k * 36);
    fx('blaze', x, y0 + 1, { sheet: 'pillar', front: false }); sfx('heavy');
    areaHit(f, x, y0, 24, CHARGE_DEPTH, { dmg: 14, down: 1 });
    if (S.mark !== lane) return;
    lane.x = x + dir * 18; lane.rx = Math.max(1, lane.rx! - (k === 1 ? 88 : 36));
    if (k === 8) S.mark = null;
  });
}
function groundBurst(x: number, y: number) {
  debris(x, y, 10, 0x9a7a62);
  fx('dust', x - 10, y, { front: false }); fx('dust', x + 10, y, { front: false });
}
function slamQuake(f: Fighter, full: boolean) {
  shake(full ? 12 : 7); zoomPunch(full ? 0.09 : 0.05, f.x + f.face * 30, f.y - 10);
  for (let i = -1; i <= 1; i += 2) for (let k = 1; k <= (full ? 4 : 2); k++) setTimeoutGame(k * 0.06, () => fx('rock', f.x + i * k * 22, f.y + 1, { sheet: 'pillar', front: false, scale: 0.7 }));
  groundBurst(f.x + f.face * 30, f.y);
  sfx('boom');
}

// ------------------------------------------------------------------ the bramblehog mount
class Hog {
  id:number; sheet:Sheet; spr:AnimatedSprite; shadow:Sprite; reins:Graphics;
  x:number; y:number; z:number; face:number; tx!:number; ty!:number;
  state:string; tag:string; t:number; cd:number; hs:number; tell=0; stopX=0; wadeX=0; wadeY=0; slash=false; rider:Fighter|null;
  hitSet:Set<Fighter>; animDone=false; dead=false; fleeDir=0; leaving=false;
  lastHand?:Rect; lastBit?:Rect;
  constructor(x: number, y: number) {
    this.id = uid++; this.sheet = SHEETS.hog; this.spr = new AnimatedSprite(this.sheet.anims.idle); this.spr.updateAnchor = true; this.spr.autoUpdate = false;
    this.shadow = new Sprite();
    this.reins = new Graphics();
    actors.addChild(this.spr,this.reins); shadows.addChild(this.shadow);
    this.x = x; this.y = y; this.z = 0; this.face = -1; this.state = 'idle'; this.t = 0; this.cd = 0; this.hs = 0; this.rider = null;
    this.hitSet = new Set(); this.tag = ''; this.play('idle', true);
  }
  play(tag: string, loop = false) { if (this.tag === tag) return; this.tag = tag; this.animDone = false; this.spr.textures = this.sheet.anims[tag]; this.spr.loop = loop; this.spr.onComplete = () => (this.animDone = true); this.spr.gotoAndPlay(0); }
  get frame() { return this.sheet.boxes[this.tag][this.spr.currentFrame]; }
  get team() { return this.rider ? this.rider.team : -1; }
  wbox(b: Rect|null) { if (!b) return null; return { x: this.face > 0 ? this.x + b.x : this.x - b.x - b.w, y: this.y + b.y, w: b.w, h: b.h }; }
  hitBox() {
    if (!this.rider || this.tell > 0) return null;
    return this.state === 'gore' ? this.wbox(this.frame.hit) : this.state === 'charge' ? this.wbox({ x: -20, y: -44, w: 66, h: 44 }) : null;
  }
  hurtBox() { return this.wbox(this.frame.hurt); }
  // Brack's charge: a painted lane, a run past the hero, then a skid that leaves him open.
  charge(tell: number, past: number) {
    const r = this.rider!;
    this.stopX = past; this.slash = false;
    this.state = 'charge'; this.t = 0; this.tell = tell; this.hitSet.clear(); this.tag = ''; this.play('gore'); this.spr.gotoAndStop(0); sfx('oink'); sfx('warn');
    r.warn = 1; S.mark = { kind: 'lane', x: this.x, y: this.y, dir: this.face, t: 0 };
  }
  endCharge(edge: boolean) {
    const r = this.rider; S.mark = null; this.state = 'idle'; this.t = 0; this.cd = 0.5;
    if (!r) return;
    r.warn = 0; r.open = r.enraged ? 1.6 : 2.2;
    if (r.ai) r.ai.cd = r.open + 0.3;
    if (edge) { shake(5); debris(this.x, this.y, 8, 0x8a6a56); }
  }
  gore() {
    this.state = 'gore'; this.hitSet.clear(); this.play('gore'); sfx('oink');
    // An enemy's boar lowers its head and holds before it bolts.
    this.tell = this.rider?.ai ? BOAR_TELL : 0;
    if (this.tell) this.rider!.warn = 1;
  }
  update(dt: number) {
    if (this.hs > 0) { this.hs -= dt; return; }
    this.t += dt; this.cd = Math.max(0, this.cd - dt);
    const r = this.rider;
    if (this.state === 'gore' && this.tell > 0 && r) {
      this.tell -= dt;
      if (this.tell <= 0) r.warn = 0;
      this.syncRider();
      return;
    }
    if (this.state === 'charge' && this.tell > 0 && r) {
      this.tell -= dt;
      if (this.tell <= 0) { r.warn = 0; this.play('run', true); sfx('dash'); }
      this.syncRider();
      return;
    }
    tickSprite(this.spr, dt * (this.state === 'charge' ? 1.6 : 1));
    if (this.state === 'bolt') {
      this.x += this.face * HERD.speed * dt; this.play('run', true); trample(this);
      if (Math.random() < dt * 16) fx('dust', this.x - this.face * 24, this.y, { front: false });
    } else if (this.state === 'charge') {
      this.x += this.face * 370 * dt;
      if (Math.random() < dt * 40) fx('dust', this.x - this.face * 24, this.y, { front: false });
      const edge = this.x < S.camX + 24 || this.x > arenaR() - 24;
      if (edge || (this.x - this.stopX) * this.face > 0) this.endCharge(edge);
    } else if (this.state === 'gore') {
      const f = this.spr.currentFrame;
      this.x += this.face * (f === 1 || f === 2 ? 330 : 30) * dt;
      if (this.animDone) { this.state = 'idle'; this.cd = r && r.team === 1 ? 1.6 : 0.15; }
    } else if (this.state === 'flee') {
      this.x += this.fleeDir * 110 * dt; this.face = this.fleeDir; this.play('run', true);
      if (this.t > 0.8 && !this.leaving) this.state = 'idle';
    } else if (r) {
      const I = r.intent;
      if (I.jump) { this.dismountJump(); }
      else if (I.atk && this.cd <= 0) this.gore();
      else {
        const vx = I.mx * 150, vy = I.my * 80;
        if (I.face) this.face = I.face; else if (I.mx) this.face = Math.sign(I.mx);
        this.x += vx * dt; this.y = clamp(this.y + vy * dt, TOP, BOT);
        this.play(vx || vy ? 'run' : 'idle', true);
      }
    } else this.play('idle', true);
    // A boar carries its leap through, so it never comes to rest over the gap.
    const gap = riftAt(rifts(), this.x, this.y);
    if (gap && this.state !== 'charge' && this.state !== 'gore') this.x += (this.x - riftMid(gap, this.y) + this.face * 12 > 0 ? 1 : -1) * 90 * dt;
    if (r && r.entered) this.x = clamp(this.x, S.camX + 22, arenaR() - 22);
    else if (r && this.x > S.camX + 20 && this.x < arenaR() - 20) r.entered = true;
    if (!r && (this.x < S.camX - 200 || this.x > S.camX + VW + 300) && this.state === 'idle' && S.mode === 'play') this.x = clamp(this.x, S.camX - 60, S.camX + VW + 60);
    if (this.rider && (this.tag === 'run' && this.tell <= 0 || this.state === 'gore')) smashNear(this.rider,this.x,this.y,36,12);
    this.syncRider();
  }
  dismountJump() { const r = this.rider; if(!r)return; r.dismount(); r.state = 'idle'; r.intent.jump = true; r.startJump(); this.state = 'idle'; this.cd = 1.4; }
  syncRider() {
    const r = this.rider; if (!r) return;
    // Let the hog drive the pair. A separate animation clock can move the
    // rider during hit-stop, or put a sitting rider on a charging animal.
    let pose = this.tag === 'gore' ? 2 + this.spr.currentFrame : this.tag === 'run' ? 1 : 0;
    // On a long charge he keeps the blade raised, slashes as he reaches a hero, then reins in.
    if (this.state === 'charge' && this.tell <= 0) {
      this.slash ||= r.foes().some((f) => Math.abs(f.y - this.y) < 24 && Math.abs(f.x - this.x - this.face * 40) < 45);
      pose = this.slash ? 3 : 2;
    } else if (this.slash && this.t < 0.35) pose = 5;
    r.face = this.face;
    r.show('ride',pose);
    const s = this.frame.seat, rs = r.frame.seat;
    r.y = this.y; r.x = this.x + this.face * ((s?.x ?? -4) - (rs?.x ?? 0));
    r.z = (rs?.y ?? -16) - (s?.y ?? -26) + this.leap;
  }
  get leap() { return boarLeap(rifts(), this.x, this.y); }
  destroy() { this.spr.destroy(); this.shadow.destroy(); this.reins.destroy(); }
  sync() {
    this.spr.x = Math.round(this.x); this.spr.y = Math.round(this.y - this.leap); this.spr.scale.x = this.face; this.spr.zIndex = this.y;
    syncShadow(this);
    // Draw between the boar and the rider so the fist closes over the strap.
    const hand = this.rider?.frame.rein, bit = this.frame.rein, line = this.reins;
    const seat=this.frame.seat, riderSeat=this.rider?.frame.seat;
    if(!hand || !bit || !seat || !riderSeat || !this.rider?.spr.visible){line.visible=false;return;}
    line.visible=true;
    line.position.copyFrom(this.spr.position);
    line.scale.x = this.face;
    line.zIndex = this.y + .25;
    if (this.lastHand === hand && this.lastBit === bit) return;
    this.lastHand = hand; this.lastBit = bit;
    const x = hand.x + seat.x - riderSeat.x;
    const y = hand.y + seat.y - riderSeat.y;
    const slack = this.tag === 'idle' ? 6 : 2;
    line.clear().moveTo(x,y).quadraticCurveTo((x+bit.x)/2,bit.y+slack,bit.x,bit.y)
      .stroke({color:0x200f1c,width:2});
    line.moveTo(x,y).quadraticCurveTo((x+bit.x)/2,bit.y+slack,bit.x,bit.y)
      .stroke({color:0xaa5631,width:1});
    line.circle(bit.x,bit.y,1.5).fill(0xffc258);
  }
}

// ------------------------------------------------------------------ items + magic
let cargo = containers(stage.cargo);
const cargoSprites = () => cargo.map(({kind}) => {
  const sprite = actors.addChild(new Sprite(BG.prop(kind)));
  const shadow = shadows.addChild(new Sprite(SH));
  sprite.anchor.set(.5);
  shadow.anchor.set(.5);
  return {sprite, shadow};
});
let cargoArt = cargoSprites();
dressStage();
// Call with an empty road: fighters and items from the last stage are not carried over here.
function loadStage(n: number) {
  if (stage === ROADS[n]) return;
  stage = ROADS[n]; STAGE = stage.length; WAVES = stage.waves;
  for (const {sprite, shadow} of cargoArt) { sprite.destroy(); shadow.destroy(); }
  cargo = containers(stage.cargo); cargoArt = cargoSprites(); forgeVents = vents(stage.vents); hung = lamps(stage.lamps ?? []); forging = hammers(stage.hammers ?? []); herd = null;
  dressStage(); stageText();
}
function stageText() {
  $('cleartext').textContent = stage.clearText; $('overtext').textContent = stage.overText;
  $('overnote').textContent = inPit() ? '' : 'Continue from here. Your score starts again.';
  $('cont').textContent = inPit() ? 'TRY AGAIN' : 'CONTINUE';
  $('again').textContent = stage === STAGES.at(-1) ? 'PLAY AGAIN' : 'NEXT STAGE';
}
stageText();
function drawCargo() {
  for (const p of cargo) {
    const {sprite, shadow} = cargoArt[p.id];
    const broken = p.state === 'broken';
    const visible = S.mode !== 'title' && Math.abs(p.x - S.camX - VW/2) < VW/2 + 60 && !(broken && offDeck(deck(), p.x)) && (!section() || (p.homeX > section()!.from && p.homeX < section()!.to));
    sprite.visible = visible;
    shadow.visible = visible && !broken;
    if (!visible) continue;
    sprite.texture = BG.prop(broken ? `${p.kind}Bits` : p.kind);
    sprite.alpha = broken ? .68 : 1;
    sprite.tint = broken ? 0xb497a9 : 0xffffff;
    sprite.rotation = Math.round(p.turn) * Math.PI / 8;
    sprite.x = Math.round(p.x);
    sprite.y = Math.round(p.y - p.z - sprite.height / 2 + (broken ? 4 : 0));
    sprite.zIndex = broken ? 0 : p.y + (p.state === 'solid' ? -.5 : 1);
    shadow.position.set(sprite.x,Math.round(p.y));
    shadow.scale.set(p.radius/12,.76);
    shadow.alpha = 1 - p.z/80;
  }
}
function smash(p: Cargo, by: Attacker) {
  if (p.state === 'broken') return;
  const height = p.z + p.height/2;
  p.state = 'broken'; p.z = p.turn = 0; p.by = null;
  const {x,y,kind} = p;
  const ceramic = kind === 'jar';
  debris(x,y,7,ceramic ? 0x57b8bd : 0xc07b41);
  burst(x,y-height,by.face,0,0,kind,y);
  fx('dust',x,y,{front:false});
  fx('spark',x,y-height,{scale:.72});
  sfx(ceramic ? 'clang' : 'hit_bone');
  shake(2);
  if (p.loot) dropItem(p.loot,x,y);
  if (by.team === 0) S.score += 25;
}
function smashNear(by:Attacker,x:number,y:number,rx:number,ry:number) {
  if (by.team === 0 || S.boss === by) for (const l of hung) if (l.t === -1 && Math.abs(x - l.winch) <= rx + 16 && Math.abs(y - LAMP.winchY) <= ry) cut(l);
  for (const p of cargo) {
    if (p.state === 'solid' && Math.abs(x-p.x) <= rx + p.radius && Math.abs(y-p.y) <= ry) smash(p,by);
  }
}
function updateCargo(dt: number) {
  for (const p of cargo) {
    if (p.state === 'lift') {
      if (lift(p)) sfx('throw');
    } else if (p.state === 'flight' && fly(p,dt,cargo,fighters)) {
      const by = p.by;
      if(!by)continue;
      const x = p.x, y = p.y, top = p.z + p.height;
      const source = {team:by.team,face:p.dir,x:x-p.dir*48,y};
      smash(p,source);
      smashNear(source,x,y,27,13);
      for (const t of fighters) {
        if (t.team !== by.team && t.hittable && Math.abs(t.x-x)<=43 && Math.abs(t.y-y)<=14 && t.z<top)
          t.takeHit(source,{dmg:28,down:1,pierce:true,crack:true},t.x,t.y-t.z-23);
      }
    }
  }
}

function pickupArt(meat:boolean):PickupArt {
  const spr = new AnimatedSprite(meat ? [BG.prop('turkey')] : SHEETS.fx.anims.shard);
  if (meat) spr.anchor.set(.5, .93);
  else spr.updateAnchor = true;
  spr.autoUpdate = false;
  spr.play();
  actors.addChild(spr);
  const shadow = shadows.addChild(new Sprite(SH));
  shadow.anchor.set(.5);
  shadow.scale.set(meat ? 1.15 : .52, meat ? .8 : .42);
  return {spr, shadow};
}
function placePickup({spr,shadow}:PickupArt, x:number, y:number, z:number, visible:boolean) {
  spr.position.set(Math.round(x), Math.round(y-z));
  spr.zIndex = y-1;
  shadow.position.set(Math.round(x), Math.round(y));
  shadow.alpha = 1-Math.max(0,z)/32;
  shadow.visible = spr.visible = visible;
}
function removePickup(it:PickupArt) {
  it.spr.destroy();
  it.shadow.destroy();
}
function dropItem(kind: string, x: number, y: number) {
  const gap = riftAt(rifts(), x, y); if (gap) { const at = { x, y }; riftBank(gap, at); x = at.x; }
  items.push({ id: uid++, kind, ...pickupArt(kind==='meat'), x: clamp(x, leftEdge(12), rightEdge(12)), y, z: 6, vz: 110, t: 0 });
}
// a jagged line of sparks between two points (lightning, blink trail)
function zap(x0: number, y0: number, x1: number, y1: number, color: number) {
  ev('ln', r1(x0), r1(y0), r1(x1), r1(y1), color);
  const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5));
  for (let i = 0; i <= n; i++) { const k = i / n, j = i && i < n ? rand(-5, 5) : 0; spark(x0 + (x1 - x0) * k + j, y0 + (y1 - y0) * k + j, rand(-8, 8), rand(-8, 8), i % 3 ? color : 0xffffff, rand(0.14, 0.3), i % 4 ? 1 : 2); }
}
// Maelis's hex bolt: flies along the ground line and hits the first foe (the big one runs through three)
const bolts:ReturnType<typeof hexBolt>[] = [];
function updateBolts(dt: number) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i], x0 = b.x;
    const start=advanceBolt(b,dt,fighters);
    smashNear(b.by,(start+b.x)/2,b.y,Math.abs(b.x-start)/2,11);
    zap(x0, b.y - b.h, b.x, b.y - b.h, b.big ? 0xb776ff : 0x54dfff);
    spark(b.x,b.y-b.h,0,0,0xeaffff,.055,b.big ? 6 : 4);
    if (b.life <= 0 || !b.left) bolts.splice(i,1);
  }
}
// Reedshot arrows. The guest gets them in each snapshot and flies them on in between.
const arrows:Arrow[] = [];
const arrowArt = new Graphics(); actors.addChild(arrowArt);
function updateArrows(dt: number) {
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i], hit = flyArrow(a, dt, fighters, cargo);
    const by = { team: a.team, face: a.dir, x: a.x - a.dir * 40, y: a.y };
    if (hit instanceof Fighter) hit.takeHit(by, { dmg: a.dmg, push: 70 }, hit.x, hit.y - ARROW.height);
    else if (hit) smash(hit, by);
    if (hit) sfx('arrow_hit');
    if (hit || a.left <= 0) arrows.splice(i, 1);
  }
}
function drawArrows() {
  arrowArt.clear(); arrowArt.zIndex = 9999;
  for (const a of arrows) {
    const x = Math.round(a.x), y = Math.round(a.y - floor(a.x, a.y)), d = a.dir;
    // It leaves the bow at the shoulder and settles to the height that a jump clears.
    const top = y - ARROW.height - Math.round(24 * Math.max(0, 1 - (ARROW.range - a.left) / 170));
    arrowArt.ellipse(x - d * 8, y, 9, 2).fill({ color: 0x03070f, alpha: 0.45 });
    const bar = (from: number, w: number, dy: number, h: number, color: number) => arrowArt.rect(d > 0 ? x + from : x - from - w, top + dy, w, h).fill(color);
    bar(-33, 35, -1, 4, 0x1d1410); bar(-32, 32, 0, 2, 0xc08a50);   // dark edge keeps it readable against the night
    // split fletching, and a head that narrows to a point
    bar(-37, 10, -4, 4, 0x1d1410); bar(-37, 10, 2, 4, 0x1d1410); bar(-36, 8, -3, 2, 0x7fc050); bar(-36, 8, 3, 2, 0x7fc050);
    bar(0, 4, -4, 10, 0x1d1410); bar(4, 3, -3, 8, 0x1d1410); bar(7, 4, -1, 4, 0x1d1410);
    bar(1, 3, -3, 8, 0xb8c8d4); bar(3, 3, -2, 6, 0xf4fbff); bar(6, 4, 0, 2, 0xf4fbff);
  }
}
// The forge's grates. Bursts belong to nobody, so they pay no points and spare no side.
let forgeVents = vents(stage.vents);
const ventNear = (x: number) => forgeVents.filter((v) => v.x > S.camX && v.x < S.camX + VW).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null;
function updateVents(dt: number) {
  for (const v of forgeVents) {
    const phase = tickVent(v, dt), seen = v.x > S.camX - 20 && v.x < S.camX + VW + 20;
    if (phase && seen) {
      if (phase === 'hiss') sfx('charge');
      if (phase === 'burst') {
        sfx('fire_ignite'); shake(3);
        for (const k of [-1, 0, 1]) fx('blaze', v.x + k * v.rx * 0.55, v.y + (k ? 0 : v.ry * 0.4), { sheet: 'pillar', front: false, scale: k ? 0.8 : 1 });
      }
    }
    if (ventPhase(v) !== 'burst' || S.mode !== 'play') continue;
    smashNear({ team: -1, face: 1, x: v.x, y: v.y }, v.x, v.y, v.rx * 0.6, v.ry * 0.6);
    for (const f of [...fighters]) {
      if (v.struck.has(f) || !f.hittable || !onVent(v, f.x, f.y) || (f.z > VENT.height && !f.mount)) continue;
      v.struck.add(f);
      f.takeHit({ team: -1, face: Math.sign(f.x - v.x) || 1, x: v.x, y: v.y }, { dmg: VENT.dmg, down: 1, pierce: true, crack: true }, f.x, f.y - f.z - 20);
    }
  }
}
const ventGlow = new Graphics(); grates.parent!.addChildAt(ventGlow, grates.parent!.getChildIndex(grates) + 1);
function drawVents() {
  ventGlow.clear();
  for (const v of forgeVents) {
    const phase = ventPhase(v); if (phase === 'rest') continue;
    const k = phase === 'burst' ? 1 : (v.t - VENT.rest) / VENT.hiss, pulse = Math.floor(v.t * (8 + 14 * k)) % 2;
    ventGlow.ellipse(v.x, v.y, v.rx, v.ry).fill({ color: 0xff7a1a, alpha: 0.15 + 0.45 * k }).stroke({ width: 2, color: pulse ? 0xffe08a : 0xff5a1a, alpha: 0.5 + 0.5 * k });
    if (phase === 'hiss' && Math.random() < 0.25 + k * 0.4) spark(v.x + rand(-v.rx, v.rx) * 0.8, v.y + rand(-v.ry, v.ry) * 0.6, rand(-6, 6), rand(-70, -30), pulse ? 0xffd25a : 0xff8a3a, 0.4, 1);
  }
}
// Chandeliers. One blow to the winch brings the light down on whoever stands under it, friend or foe.
let hung: Lamp[] = lamps(stage.lamps ?? []);
function cut(l: Lamp) { l.t = 0; sfx('warn'); sfx('hit_bone'); debris(l.winch, LAMP.winchY - 16, 8, 0xd8c49a); }
// A fight in the fen has loose boars bolting through it, over one half of the road at a time.
// The ground shakes and their path is painted first. They trample foes as well, and a jump clears them.
const HERD = { first: 2.5, gap: 8, warn: 1.5, speed: 330, lanes: [[202, 214, 226], [162, 174, 186]] };
type Herd = { t: number; pass: number };
let herd: Herd | null = null;
const herdDir = (h: Herd) => (h.pass % 2 ? 1 : -1);
const herdLanes = (h: Herd) => HERD.lanes[h.pass % 2];
function updateHerd(dt: number) {
  if (S.lock === null || !WAVES[S.wave]?.herd) { herd = null; return; }
  herd ??= { t: -HERD.first, pass: 0 };
  const was = herd.t; herd.t += dt;
  if (was < 0 && herd.t >= 0) { sfx('oink'); sfx('warn'); }
  if (herd.t >= 0) {
    if (Math.floor(herd.t * 8) !== Math.floor(was * 8)) shake(2);
    const dir = herdDir(herd), y = herdLanes(herd)[1] + rand(-16, 16);
    if (Math.random() < dt * 14) fx('dust', (dir > 0 ? S.camX : S.camX + VW) + dir * rand(0, 40), y, { front: false });
  }
  if (herd.t < HERD.warn) return;
  const dir = herdDir(herd);
  herdLanes(herd).forEach((y, i) => {
    const h = new Hog((dir > 0 ? S.camX - 40 : S.camX + VW + 40) - dir * [0, 74, 34][i], y);
    h.state = 'bolt'; h.face = dir; hogs.push(h);
  });
  sfx('dash'); sfx('oink');
  herd.t = -HERD.gap; herd.pass++;
}
function trample(h: Hog) {
  smashNear({ team: -1, face: h.face, x: h.x, y: h.y }, h.x, h.y, 30, 8);
  for (const f of [...fighters]) {
    if (!f.hittable || h.hitSet.has(f) || !f.mount && f.z >= 30 || Math.abs(f.y - h.y) > CHARGE_DEPTH || Math.abs(f.x - h.x) > 34) continue;
    h.hitSet.add(f);
    f.takeHit({ team: -1, face: h.face, x: h.x, y: h.y }, { dmg: f.hero ? 12 : 22, down: 1, pierce: true }, f.x, f.y - f.z - 24);
  }
}
function updateLamps(dt: number) {
  for (const l of hung) if (tickLamp(l, dt)) {
    shake(9); sfx('boom'); sfx('clang'); debris(l.x, l.y, 18, 0x6a5a72); debris(l.x, l.y - 8, 14, 0xffb050);
    for (const k of [-1, 1]) fx('dust', l.x + k * 30, l.y, { front: false });
    smashNear({ team: -1, face: 1, x: l.x, y: l.y }, l.x, l.y, LAMP.rx * 0.6, LAMP.ry * 0.7);
    for (const f of [...fighters]) if (f.hittable && underLamp(l, f.x, f.y))
      f.takeHit({ team: -1, face: Math.sign(f.x - l.x) || 1, x: l.x, y: l.y }, { dmg: f.hero ? 18 : LAMP.dmg, down: 1, big: 1, pierce: true, crack: true }, f.x, f.y - f.z - 30);
  }
}
// The forge's great hammers. They strike friend and foe, and a blow from one cracks plate.
let forging = hammers(stage.hammers ?? []);
function updateHammers(dt: number) {
  for (const h of forging) {
    const phase = tickHammer(h, dt), seen = h.x > S.camX - 40 && h.x < S.camX + VW + 40;
    if (phase === 'creak' && seen) sfx('warn');
    if (phase === 'rest') {
      if (seen) {
        shake(8); sfx('boom'); sfx('clang');
        for (const k of [-1, 1]) { fx('dust', h.x + k * 40, h.y, { front: false }); for (let i = 0; i < 9; i++) spark(h.x + k * 36, h.y - 4, k * rand(40, 170), rand(-150, -30), i % 3 ? 0xffa040 : 0xffe0a0, rand(0.3, 0.6), 2, 420, h.y + rand(-4, 8)); }
      }
      smashNear({ team: -1, face: 1, x: h.x, y: h.y }, h.x, h.y, HAMMER.rx * 0.6, HAMMER.ry * 0.7);
      if (S.mode === 'play') for (const f of [...fighters]) if (f.hittable && underHammer(h, f.x, f.y))
        f.takeHit({ team: -1, face: Math.sign(f.x - h.x) || 1, x: h.x, y: h.y }, { dmg: f.hero ? 20 : HAMMER.dmg, down: 1, big: 1, pierce: true, crack: true }, f.x, f.y - f.z - 30);
    }
  }
  if (forging.length) for (const f of fighters) if (f.z < 40 && !['down', 'dead', 'held'].includes(f.state)) hammerStep(forging, f.mount ?? f);
}
const forgeRigs: { head: Sprite; bed: Sprite; chain: Graphics; ring: Graphics }[] = [];
function drawHammers() {
  while (forgeRigs.length > forging.length) for (const o of Object.values(forgeRigs.pop()!)) o.destroy();
  forging.forEach((h, i) => {
    const r = forgeRigs[i] ??= { bed: relief.parent!.addChildAt(new Sprite(BG.prop('bed')), relief.parent!.getChildIndex(relief) + 1), ring: shadows.addChild(new Graphics()), head: actors.addChild(new Sprite(BG.prop('hammer'))), chain: actors.addChild(new Graphics()) };
    const phase = hammerPhase(h), up = Math.round(hammerHeight(h)), shiver = phase === 'creak' ? Math.floor(h.t * 30) % 2 * 2 - 1 : 0;
    for (const o of Object.values(r)) o.visible = S.mode !== 'title';
    r.bed.anchor.set(0.5, 0.3); r.bed.position.set(h.x, h.y);
    r.head.anchor.set(0.5, 1); r.head.position.set(h.x + shiver, h.y - up + 6); r.head.zIndex = h.y + 4;
    const top = h.y - up + 6 - r.head.height;
    r.chain.clear(); r.chain.zIndex = h.y + 3.9;
    // Links reach up out of sight.
    for (let y = top + 6, k = 0; y > -BG.OFFSET - 200; y -= 7, k++) {
      if (k % 2) r.chain.rect(h.x + shiver - 2, y - 7, 4, 9).fill(0x120a10).rect(h.x + shiver - 1, y - 6, 2, 7).fill(0x8a6a5c);
      else r.chain.roundRect(h.x + shiver - 5, y - 8, 10, 10, 4).fill(0x120a10).roundRect(h.x + shiver - 4, y - 7, 8, 8, 3).stroke({ width: 2, color: 0x6a5058 });
    }
    r.ring.clear();
    if (phase === 'creak' || phase === 'fall') { const hot = Math.floor(h.t * 14) % 2; r.ring.ellipse(h.x, h.y, HAMMER.rx, HAMMER.ry).fill({ color: 0xff2a1a, alpha: hot ? 0.35 : 0.2 }).stroke({ width: 2, color: 0xffb08a, alpha: hot ? 1 : 0.6 }); }
    else if (up) r.ring.ellipse(h.x, h.y, HAMMER.rx * 0.9, HAMMER.ry * 0.9).fill({ color: 0x08040c, alpha: 0.45 - 0.25 * up / HAMMER.high });
  });
}
type Rig = { lamp: Sprite; winch: Sprite; rope: Graphics; ring: Graphics; of: Lamp[] };
const rigs: Rig[] = [];
function drawLamps() {
  while (rigs.length > hung.length) { const r = rigs.pop()!; r.lamp.destroy(); r.winch.destroy(); r.rope.destroy(); r.ring.destroy(); }
  if (S.mode === 'title') { for (const r of rigs) r.lamp.visible = r.winch.visible = r.rope.visible = r.ring.visible = false; return; }
  hung.forEach((l, i) => {
    if (!rigs[i]) {
      const r = rigs[i] = { lamp: actors.addChild(new Sprite()), winch: actors.addChild(new Sprite()), rope: actors.addChild(new Graphics()), ring: shadows.addChild(new Graphics()), of: hung };
      r.lamp.anchor.set(0.5, 1); r.winch.anchor.set(0.5, 1);
    }
    const r = rigs[i], down = lampDown(l), up = lampHeight(l), y = Math.round(l.y - up), top = -BG.OFFSET - 200;
    r.lamp.visible = r.winch.visible = r.rope.visible = r.ring.visible = true;
    r.lamp.texture = BG.prop(down ? 'wreck' : 'lamp'); r.lamp.position.set(l.x + (l.t >= 0 && l.t < LAMP.creak ? Math.floor(l.t * 30) % 2 * 2 - 1 : 0), down ? l.y + 9 : y + 8);
    r.lamp.zIndex = down ? l.y - 10 : l.y + 12;
    r.winch.texture = BG.prop(l.t < 0 ? 'winch' : 'winchcut'); r.winch.position.set(l.winch, LAMP.winchY); r.winch.zIndex = LAMP.winchY - 4;
    r.rope.clear(); r.rope.zIndex = LAMP.winchY - 5;
    const line = (x: number, from: number, to: number) => r.rope.rect(x - 2, from, 4, to - from).fill(0x1a1014).rect(x - 1, from, 2, to - from).fill(0xc8b48c);
    if (l.t < 0) line(l.winch - 2, top, LAMP.winchY - 24);
    if (l.t < LAMP.creak) line(l.x, top, y - 60);
    r.ring.clear();
    if (l.t >= 0 && !down) { const hot = Math.floor(l.t * 16) % 2; r.ring.ellipse(l.x, l.y, LAMP.rx, LAMP.ry).fill({ color: 0xff2a1a, alpha: hot ? 0.35 : 0.2 }).stroke({ width: 2, color: 0xffb08a, alpha: hot ? 1 : 0.6 }); }
    else if (!down) r.ring.ellipse(l.x, l.y, LAMP.rx * 0.8, LAMP.ry * 0.8).fill({ color: 0x08040c, alpha: 0.3 });
  });
}

// ------------------------------------------------------------------ steps, edges and gaps
// Whoever crosses a terrace's edge drops, and whoever comes at it from below has to be in the air above it.
function footing(f: Fighter) {
  const t = stage.terraces?.find((t) => f.x > t.from - 60);
  const edge = t ? edgeAt(t, f.y) : 0;
  if (t && Math.abs(f.x - edge) > 60) f.low = f.x > edge;
  else if (t && !f.mount && f.state !== 'held') {
    const low = f.x > edge;
    if (low && !f.low) {
      if (['idle', 'walk', 'hurt', 'jump', 'down'].includes(f.state)) {
        if (f.state === 'hurt') f.knockdown(1, 0.5);
        const stepped = f.free;
        f.z += t.rise;
        if (stepped) { f.state = 'jump'; f.vz = 0; f.jatk = false; f.atkTag = null; f.vx = Math.max(f.vx, 60); f.play('fall'); }
        else if (f.state === 'down' && f.alive) { const lost = Math.min(f.hp, FALL); f.hp -= lost; if (f.hero) run.taken += lost / f.def.hp; }
        f.low = true;
      } else f.x = edge - 1; // a swing or a dash stops at the edge
    } else if (!low && f.low) {
      if (f.z >= t.rise - 4) { f.z = Math.max(0.1, f.z - t.rise); f.low = false; }
      else { f.x = edge + 1; if (f.state === 'jump' || f.state === 'down') f.vx = 0; }
    }
  }
}
// A foe with a gap or an edge between him and where he is going leaps it.
function leapAcross(f: Fighter) {
  const dir = Math.sign(f.intent.mx);
  if (!dir || !f.free || f.z > 0 || f.mount || !f.entered || f.intent.atk || f.intent.jump) return;
  const go = (far: number) => { if (f.x + dir * far < leftEdge(20) || f.x + dir * far > rightEdge(20)) return; f.hop = dir * far; f.intent.jump = true; if (f.ai) f.ai.jatk = false; };
  const gap = rifts().find((r) => { const d = (riftMid(r, f.y) - f.x) * dir; return d > 0 && d < r.half + 9; });
  if (gap) return go((riftMid(gap, f.y) - f.x) * dir + gap.half + 14);
  const t = stage.terraces?.find((t) => f.low && dir < 0 && f.x - edgeAt(t, f.y) < 9);
  if (t) go(34);
}
// lingering effects: hex (damage over time that feeds the witch), slow, paralysis, stone skin
function status(f: Fighter, dt: number) {
  if (f.slowT > 0) f.slowT -= dt;
  if (f.stunT > 0) f.stunT -= dt;
  if (f.armorT > 0) f.armorT -= dt;
  if (f.pullT > 0) { f.pullT -= dt; const k = Math.min(1, dt * 11); f.x += (f.pullX - f.x) * k; f.y += (f.pullY - f.y) * k; }
  if (f.hexT > 0) {
    f.hexT -= dt; f.hexTick -= dt;
    if (f.hexTick <= 0 && f.alive && f.state !== 'dead') {
      f.hexTick = 0.5;
      const d = Math.max(1, Math.round(f.hexDps * (f.plated ? 0.125 : 0.5))), c = f.hexBy;
      f.hp = Math.max(0, f.hp - d); S.score += d * 10; f.flashT = Math.max(f.flashT, 0.05);
      spark(f.x + rand(-6, 6), f.y - f.z - rand(14, 30), rand(-10, 10), -40, 0xc79aff, 0.4, 2);
      if (c && c.alive && !c.out && c.hp > 0) c.hp = Math.min(c.def.hp, c.hp + 1);
      if (f.hp <= 0) { f.hexT = 0; f.takeHit(c || f, { dmg: 0, down: 1 }, f.x, f.y - 16); }
    }
  }
}
function castMagic(caster: Fighter, lvl: number) {
  const kind = caster.def.magic, pow = caster.def.magicPower || 1;
  const targets = fighters.filter((f) => f.team !== caster.team && f.alive && !['dead', 'sunk'].includes(f.state) && f.x > S.camX - 10 && f.x < S.camX + VW + 10);
  if(!kind)return;
  screenFlash({ fire: 0xff7a2a, rock: 0xc8a070, bolt: 0xbfe6ff, hex: 0xb070ff }[kind], 0.55);
  shake(5); sfx('boom');
  const hit = (t:Fighter, data:Damage) => { if (t.alive && !['dead', 'sunk'].includes(t.state)) { t.inv = 0; t.takeHit(caster, { ...data, pierce: true }, t.x, t.y - 16); } };
  if (kind === 'rock') {
    // Anvil drop: the axe comes down, the ground caves in and drags every foe on screen to Torvin's feet,
    // then the rebound throws them all into the air, where they can be juggled.
    const T = 0.42, side = [0, 0];
    targets.sort((a, b) => Math.abs(a.x - caster.x) - Math.abs(b.x - caster.x));
    for (const t of targets) {
      if (t.def.boss) continue;
      const sd = t.x < caster.x ? 0 : 1, n = side[sd]++;
      if (t.mount) t.knockdown(sd ? 1 : -1, 0.5);
      t.pullT = T; t.pullX = clamp(caster.x + (sd ? 1 : -1) * (30 + n * 11), leftEdge(10), rightEdge(10)); t.pullY = clamp(caster.y + ((n % 3) - 1) * 5, TOP, BOT);
      if (!['down', 'getup'].includes(t.state)) { t.state = 'hurt'; t.t = 0; t.atkTag = null; t.vx = 0; t.vy = 0; t.play('hurt'); }
      fx('dust', t.x, t.y, { front: false });
    }
    for (let k = 1; k <= 5; k++) for (const s of [-1, 1]) setTimeoutGame(T - k * 0.07, () => fx('dust', caster.x + s * k * 34, clamp(caster.y + rand(-8, 8), TOP, BOT), { front: false }));
    setTimeoutGame(T, () => {
      shake(9); sfx('boom'); groundBurst(caster.x, caster.y);
      for (const s of [-1, 1]) for (let k = 1; k <= 2; k++) fx('rock', caster.x + s * k * 26, clamp(caster.y + rand(-6, 6), TOP, BOT), { sheet: 'pillar', front: false });
      for (const t of targets) {
        if (!t.alive || t.state === 'dead') continue;
        hit(t, { dmg: 8 + lvl * 7, down: 1, big: 1 });
        if (t.def.boss || t.state !== 'down') continue;
        t.vz = 268 + lvl * 12; t.vx = (t.x < caster.x ? -1 : 1) * rand(4, 16); t.bounce = 0; t.juggle = 3 + lvl; t.inv = 0;
      }
    });
  } else if (kind === 'bolt') {
    // Chain lightning: one bolt that leaps from foe to foe, weaker each leap, and leaves them paralysed
    const jumps = targets.length > 1 ? 2 + lvl * 2 : Math.min(3, 1 + lvl), base = 13 + lvl * 5;
    let px = caster.x, py = caster.y - 60, prev:Fighter|null = null; const count = new Map<Fighter,number>();
    for (let i = 0; i < jumps && targets.length; i++) {
      const pool = targets.filter((t) => t !== prev || targets.length === 1);
      pool.sort((a, b) => ((count.get(a) || 0) - (count.get(b) || 0)) * 1000 + Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
      const t = pool[0], fx0 = px, fy0 = py, n = i; count.set(t, (count.get(t) || 0) + 1);
      setTimeoutGame(0.12 + i * 0.11, () => {
        if (!t.alive || t.state === 'dead') return;
        zap(fx0, fy0, t.x, t.y - 18, 0xbfe6ff); zap(fx0, fy0, t.x, t.y - 18, 0x7ab8ff);
        fx('bolt', t.x, t.y + 1, { sheet: 'pillar', front: false, scale: 0.8 }); sfx('heavy');
        hit(t, { dmg: Math.max(4, Math.round(base * Math.pow(0.86, n))), push: 30 });
        if (!t.def.boss) t.stunT = Math.max(t.stunT, 1.8 + lvl * 0.45);
      });
      px = t.x; py = t.y - 18; prev = t;
    }
  } else if (kind === 'hex') {
    // Withering hex: no burst at all. Everything on screen is cursed: slowed, rotting, and feeding Maelis as it rots.
    const dur = 3 + lvl;
    targets.forEach((t, i) => setTimeoutGame(0.1 + i * 0.06, () => {
      fx('hex', t.x, t.y + 1, { sheet: 'pillar', front: false, scale: 0.8 });
      t.hexT = dur; t.slowT = Math.max(t.slowT, dur); t.hexDps = (2.5 + lvl * 1.2) * pow * caster.power; t.hexBy = caster; t.hexTick = 0.3; t.flashT = 0.1;
    }));
  } else {
    // Fire rain: the old screen-clearer. Everything on screen is struck and floored.
    const dmg = Math.round((18 + lvl * 7) * pow), n = 3 + lvl * 2;
    for (let i = 0; i < n; i++) setTimeoutGame(i * 0.07, () => fx(kind, S.camX + rand(20, VW - 20), rand(TOP, BOT), { sheet: 'pillar', front: false }));
    targets.forEach((t, i) => setTimeoutGame(0.15 + i * 0.09, () => {
      fx(kind, t.x, t.y + 1, { sheet: 'pillar', front: false, onFrame: (f) => { if (f === 2) hit(t, { dmg, down: 1 }); } });
    }));
  }
}
const timers:{t:number;fn:()=>void}[] = [];
function setTimeoutGame(sec: number, fn: ()=>void) { timers.push({ t: sec, fn }); }

// ------------------------------------------------------------------ AI
function nearestHero(f: Fighter) { let best = null, bd = 1e9; for (const h of heroes) { if (!h.alive || h.out) continue; const d = Math.abs(h.x - f.x) + Math.abs(h.y - f.y) * 2; if (d < bd) { bd = d; best = h; } } return best; }
function think(f: Fighter, dt: number) {
  const I = f.intent, ai = f.ai;
  if(!ai || !f.def.ai)return;
  I.mx = I.my = 0; I.atk = I.jump = I.run = I.heavy = I.spin = false; I.face = 0;
  const p = nearestHero(f);
  ai.cd -= dt;
  if (!p || S.mode !== 'play') return;
  const dxp = p.x - f.x, dyp = p.y - f.y;
  if (f.state === 'atk') { I.atk = true; return; }
  if (f.state === 'jump') { if (ai.jatk && f.vz < 60) I.atk = true; return; }
  if (f.state === 'ride' && f.mount) {
    const h = f.mount;
    // Ride into view first. Waiting at charge range could leave the boar off screen.
    if (!f.entered) { I.mx = Math.sign(S.camX + VW / 2 - f.x); return; }
    I.face = Math.sign(dxp) || -1;
    I.my = Math.abs(dyp) > 2 ? Math.sign(dyp) * 0.8 : 0;
    const want = 125;
    if (Math.abs(dyp) < 6 && Math.abs(dxp) < 170 && h.cd <= 0) { I.atk = true; return; }
    if (Math.abs(Math.abs(dxp) - want) > 8) I.mx = Math.sign(Math.abs(dxp) - want) * Math.sign(dxp);
    return;
  }
  if (!f.free) return;
  if (!f.entered) { I.mx = Math.sign(S.camX + VW / 2 - f.x); return; }
  // Let early groups approach from the same side. Pincers start with Ironjaw.
  const flank = S.lock === null || WAVES[S.wave].flank;
  if (!flank) {
    ai.side = Math.sign(f.x - p.x) || ai.side || 1;
  } else if (!ai.side || ai.reside <= 0) {
    const left = fighters.filter((o) => o.team === 1 && o.alive && o !== f && o.ai?.side === -1).length;
    const right = fighters.filter((o) => o.team === 1 && o.alive && o !== f && o.ai?.side === 1).length;
    ai.side = left < right ? -1 : right < left ? 1 : Math.sign(f.x - p.x) || 1;
    ai.reside = rand(3, 6);
  }
  ai.reside -= dt;
  // Intent is set before animation updates. Reserve the attack slot even
  // if two enemies reach striking distance on the same simulation tick.
  const attackers = fighters.filter((o) => o.team===1 && o!==f && o.alive && (
    BUSY.includes(o.state) || (o.state==='jump' && o.ai?.jatk) ||
    (o.free && (o.intent.atk || o.intent.jump))
  )).length;
  const mayAttack = attackers < (flank ? 2 : 1) && !['down', 'getup', 'dead'].includes(p.state);
  if (special(f, p, dt, mayAttack)) return;
  const range = f.def.ai.range, bow = f.def.ai.bow, keep = f.def.ai.keep;
  if (f.def.priest && pray(f, dt)) return;
  if (keep) {
    // Hang back in another lane. Cornered or caught, he swings his staff.
    const d = Math.abs(dxp), away = -Math.sign(dxp) || ai.side, room = away > 0 ? rightEdge(24) - f.x : f.x - leftEdge(24);
    if (d > range + 9 || room > 12) {
      I.mx = d < keep[0] && room > 12 ? away * 0.85 : d > keep[1] ? -away * 0.8 : 0;
      I.my = Math.abs(dyp) < 26 ? (f.y - TOP < 14 ? 1 : BOT - f.y < 14 ? -1 : -Math.sign(dyp) || 1) * 0.6 : 0;
      I.face = I.mx ? 0 : Math.sign(dxp) || f.face;
      if (d > range + 9) return;
    }
  }
  if (bow) {
    // Keep a bowshot away, line up, then draw. Cornered or caught, he jabs like anyone else.
    const d = Math.abs(dxp), away = -Math.sign(dxp) || ai.side, room = away > 0 ? rightEdge(24) - f.x : f.x - leftEdge(24);
    I.face = Math.sign(dxp) || f.face;
    if (mayAttack && ai.cd <= 0 && d > bow.near - 15 && d < ARROW.range - 40 && Math.abs(dyp) < 5) {
      f.face = I.face; f.state = 'draw'; f.t = 0; f.vx = f.vy = 0; f.play('charge', true); sfx('charge'); return;
    }
    const cornered = room < 12;
    if (d < bow.near && !cornered) { I.mx = away * .85; I.face = 0; }
    else if (d > bow.far) I.mx = -away;
    if (d >= bow.near || !cornered) { I.my = Math.abs(dyp) > 3 ? Math.sign(dyp) * .7 : 0; if (d > range + 9 || ai.cd > 0 || !cornered) return; }
  }
  // Water where he would stand: come from the other side instead of waiting at the bank.
  const wet = (side: number) => poolAt(stage.pools, p.x + side * range, p.y);
  if (wet(ai.side) && !wet(-ai.side)) ai.side = -ai.side;
  const hang = mayAttack && ai.cd <= 0.4 ? 0 : 48 + ai.hang;
  const tx = p.x + ai.side * (range + hang);
  const ty = clamp(p.y + (hang ? ai.yoff : 0), TOP, BOT);
  const dx = tx - f.x, dy = ty - f.y;
  I.mx = Math.abs(dx) > 3 ? Math.sign(dx) * (Math.abs(dx) > 20 ? 1 : 0.6) : 0;
  I.my = Math.abs(dy) > 2 ? Math.sign(dy) * 0.8 : 0;
  I.face = Math.sign(dxp) || f.face;
  // A shield bearer turns slowly, so getting behind him is worth something.
  if (f.def.shield) { ai.turn = I.face === f.face ? 0 : (ai.turn ?? 0) + dt; if (ai.turn && ai.turn < 0.5) { I.face = f.face; I.mx *= 0.3; return; } }
  if (ai.back > 0) { ai.back -= dt; I.mx = -Math.sign(dxp) * 0.7; return; }
  const cfg = f.def.ai;
  // Run only across a long gap, then return to walking speed before combat.
  // Never speed up the first two encounters or a retreat.
  if (S.lock !== null && flank && Math.abs(dxp)>210 && I.mx===I.face) {
    I.run = true;
    I.mx *= .77;
  }
  // boss charge from range
  if (cfg.dash && mayAttack && ai.cd <= 0 && Math.abs(dxp) > 125 && Math.abs(dxp) < 290 && Math.abs(dyp) < 5 && Math.random() < cfg.dash * dt * 3) {
    I.atk = true; I.run = true; I.mx = Math.sign(dxp); ai.cd = rand(...cfg.cd) + 0.6; return;
  }
  // hop-in jump attack
  if (cfg.jumpy && mayAttack && ai.cd <= 0 && Math.abs(Math.abs(dxp) - 95) < 15 && Math.abs(dyp) < 5 && Math.random() < cfg.jumpy * dt * 2) {
    I.jump = true; I.mx = Math.sign(dxp); ai.jatk = true; ai.cd = rand(...cfg.cd); return;
  }
  ai.jatk = false;
  if (mayAttack && ai.cd <= 0 && Math.abs(dxp) <= range + 9 && Math.abs(dyp) <= 6) {
    f.face = Math.sign(dxp) || f.face;
    I.atk = true; I.heavy = !!cfg.heavy && Math.random() < cfg.heavy * (f.hp < f.def.hp / 2 ? 1.6 : 1);
    I.spin = I.heavy && !!f.def.atk.heavy && Math.random() < 0.5;
    f.comboLimit = 1 + Math.floor(Math.random() * cfg.combo);
    ai.cd = rand(...cfg.cd);
    if (Math.random() < 0.3) ai.back = 0.5;
  }
}

// What each stage's own foes do besides swinging. True means this one has made up his mind.
function special(f: Fighter, p: Fighter, dt: number, mayAttack: boolean) {
  const I = f.intent, ai = f.ai!, { leap, lob, lunge, veil } = f.def.ai!;
  const dx = p.x - f.x, dy = p.y - f.y, d = Math.abs(dx), dir = Math.sign(dx) || f.face;
  const begin = (state: string, tag = 'charge') => { f.face = dir; f.state = state; f.t = 0; f.vx = f.vy = 0; f.tag = ''; f.play(tag, true); };
  if (f.def.fuse) {
    // Straight at the hero, and no waiting for a turn.
    I.face = dir;
    if (d < 40 && Math.abs(dy) < 9 && f.lit <= 0) { begin('fuse'); f.light(BLAST.fuse); return true; }
    if (['down', 'getup'].includes(p.state)) return false;
    I.mx = d > 26 ? dir : 0; I.my = Math.abs(dy) > 3 ? Math.sign(dy) * 0.9 : 0; I.run = d > 60 && f.lit <= 0;
    return true;
  }
  if (leap && mayAttack && ai.cd <= 0 && d > leap.near && d < leap.far && Math.abs(dy) < 16) {
    // He lands short of the hero, claws first, and never past the edge of the view.
    f.tx = clamp(p.x - dir * 16, leftEdge(20), rightEdge(20)); f.ty = p.y; ai.cd = rand(...f.def.ai!.cd) + 0.6;
    begin('crouch'); return true;
  }
  if (lob) {
    // He keeps throwing until someone comes close, and then uses the shovel.
    if (mayAttack && ai.cd <= 0 && d > lob.near && d < lob.far) { begin('lob'); sfx('fire_ignite'); return true; }
    if (d > lob.near && d < lob.far - 30) { I.face = dir; I.my = Math.abs(dy) < 20 ? (f.y - TOP < 14 ? 1 : BOT - f.y < 14 ? -1 : -Math.sign(dy) || 1) * 0.5 : 0; return true; }
  }
  if (lunge && mayAttack && ai.cd <= 0 && d > lunge.near && d < lunge.far) {
    if (Math.abs(dy) < 5) { begin('couch'); f.warn = 1; sfx('warn'); return true; }
    // Line up first.
    I.my = Math.sign(dy); I.face = dir; return true;
  }
  if (veil) {
    ai.veil = (ai.veil ?? rand(1, 2.5)) - dt;
    if (ai.veil <= 0 && mayAttack && d > 55) { ai.veil = rand(...veil.every); begin('fade', 'magic'); return true; }
  }
  return false;
}
// A priest raises the fallen first, then wards whoever is nearest to the heroes.
function pray(f: Fighter, dt: number) {
  const ai = f.ai!, p = nearestHero(f);
  ai.pray = (ai.pray ?? 1) - dt;
  if (ai.pray > 0 || !p) return false;
  const seen = (o: Fighter) => o.team === 1 && o !== f && o.x > S.camX && o.x < S.camX + VW;
  const near = (a: Fighter, b: Fighter) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x);
  const who = fighters.find((o) => seen(o) && o.state === 'bones') ?? fighters.filter((o) => seen(o) && o.alive && o.entered && o.ward <= 0 && !o.def.priest).sort(near)[0];
  if (!who) return false;
  ai.pray = PRAYER.every;
  f.prayer = who; f.state = 'chant'; f.t = 0; f.play('charge', true); sfx('charge');
  return true;
}
// Cindral keeps out of reach: she steps through her own fire into the hero's lane, then burns it.
function queenMove(f: Fighter, p: Fighter) {
  const d = Math.abs(p.x - f.x), ai = f.ai!;
  if (d < f.def.ai!.range + 6 && Math.abs(p.y - f.y) < 8 && ai.last !== 'combo') return 'combo';
  if (ai.last === 'step') return ai.phase && Math.random() < 0.5 ? 'rain' : 'fire';
  return 'step';
}
function fireStep(f: Fighter, p: Fighter) {
  const reach = rand(110, 170), side = p.x + reach > rightEdge(30) ? -1 : p.x - reach < leftEdge(30) ? 1 : Math.random() < 0.5 ? -1 : 1;
  const x = clamp(p.x + side * reach, leftEdge(30), rightEdge(30));
  for (const at of [f.x, x]) debris(at, f.y - 16, 12, 0xff9a30);
  zap(f.x, f.y - 24, x, p.y - 24, 0xffb040); sfx('dash');
  f.x = x; f.y = p.y; f.face = -side; f.flashT = 0.08;
}
function breakDawn(queen: Fighter) {
  S.dawn = true; S.rings.length = 0; setScenery(); screenFlash(0xffe2a0, 0.9);
  for (const f of fighters) if (f.team === 1 && f !== queen && f.alive) { f.hp = 0; f.raised = true; f.knockdown(Math.sign(f.x - queen.x) || 1); }
}
function updateRings(dt: number) {
  for (let i = S.rings.length - 1; i >= 0; i--) {
    const r = S.rings[i];
    const was = r.t; r.t += dt;
    if (was < EMBER.fall - 0.1 && r.t >= EMBER.fall - 0.1) fx('fire', r.x, r.y, { sheet: 'pillar', front: false }); // two frames above the ground
    if (r.t < EMBER.fall) continue;
    S.rings.splice(i, 1);
    sfx('heavy'); shake(3);
    areaHit({ x: r.x, y: r.y, face: 1, team: 1 }, r.x, r.y, EMBER.rx, ringDepth(EMBER.rx), { dmg: r.dmg ?? EMBER.dmg, down: 1 });
  }
}

// The warlord picks a move, warns, commits, then stands open. Between moves he circles at mid range.
function thinkBoss(f: Fighter, dt: number) {
  const I = f.intent, ai = f.ai;
  if(!ai || !f.def.ai)return;
  I.mx = I.my = 0; I.atk = I.jump = I.run = I.heavy = I.spin = false; I.face = 0;
  const p = nearestHero(f);
  ai.cd -= dt;
  if (!p || S.mode !== 'play') return;
  if (f.state === 'atk') { I.atk = true; return; }
  const h = f.state === 'ride' ? f.mount : null;
  if (!f.free && !(h && h.state === 'idle')) return;
  if (!f.entered) { I.mx = Math.sign(S.camX + VW / 2 - f.x); return; }
  const plan = f.def.boss!, roar = plan.roars[ai.phase ?? 0];
  if (roar && f.hp / f.def.hp < roar.below) { ai.phase = (ai.phase ?? 0) + 1; return f.startRoar(roar); }
  if (h) return rideDown(f, h, p);
  // A dropped rider goes back for his boar, unless it has bolted for good.
  ai.foot = Math.max(0, (ai.foot ?? 0) - dt);
  const loose = f.def.ride && ai.phase !== 1 && !ai.foot && hogs.find((o) => !o.rider && !o.dead && o.state !== 'bolt' && o.x > S.camX + 20 && o.x < arenaR() - 20 && !poolAt(stage.pools, o.x, o.y));
  if (loose && Math.abs(p.x - f.x) > 50) {
    I.mx = Math.abs(loose.x - f.x) > 6 ? Math.sign(loose.x - f.x) : 0; I.my = Math.abs(loose.y - f.y) > 3 ? Math.sign(loose.y - f.y) : 0;
    return;
  }
  const dxp = p.x - f.x, dyp = p.y - f.y, d = Math.abs(dxp);
  I.face = Math.sign(dxp) || f.face;
  if (['down', 'getup', 'dead'].includes(p.state) || p.inv > 0.3) { ai.cd = Math.max(ai.cd, 0.4); }
  if (ai.cd > 0) {
    // circle: hold about 110 px away and drift toward the hero's depth line
    const want = plan.hold, tx = p.x - Math.sign(dxp || 1) * want;
    if (Math.abs(tx - f.x) > 8) I.mx = Math.sign(tx - f.x) * 0.8;
    if (d>220 && I.mx*dxp>0) I.run = true;
    if (Math.abs(dyp) > 4) I.my = Math.sign(dyp) * 0.6;
    return;
  }
  let pick;
  if (plan.moves.includes('fire') && !S.dawn) {
    pick = queenMove(f, p);
    if (pick === 'step') { fireStep(f, p); ai.last = pick; ai.cd = 0.3; return; }
  }
  else if (!plan.moves.includes('leap')) {
    if (plan.moves.includes('dash') && d > 100 && Math.abs(dyp) < 9) pick = 'dash';
    else if (plan.moves.includes('slam') && d < 112 && Math.abs(dyp) < 12 && (d > f.def.ai.range || ai.last !== 'slam' || Math.random() < 0.4)) pick = 'slam';
    else if (d < f.def.ai.range + 9 && Math.abs(dyp) < 8) pick = 'combo';
    else { ai.cd = 0; I.mx = d > f.def.ai.range ? Math.sign(dxp) * (f.enraged && !plan.moves.includes('dash') ? 1.7 : 0.9) : 0; I.my = Math.abs(dyp) > 4 ? Math.sign(dyp) * 0.8 : 0; return; }
  }
  else if (d < 74 && Math.abs(dyp) < 10) pick = Math.random() < 0.5 ? 'combo' : 'spin';
  else if (Math.abs(dyp) < 9 && d > 100 && Math.random() < 0.5) pick = 'dash';
  else pick = 'leap';
  if (plan.moves.includes('leap') && pick === ai.last && Math.random() < 0.7) pick = pick === 'leap' ? (Math.abs(dyp) < 9 ? 'dash' : 'leap') : pick === 'combo' ? 'spin' : pick === 'spin' ? 'combo' : 'leap';
  ai.last = pick;
  ai.cd = f.enraged ? rand(0.5, 0.9) : rand(0.9, 1.5);
  if (pick === 'combo') {
    if (d > f.def.ai.range + 9) { I.mx = Math.sign(dxp); ai.cd = 0; ai.last = null; return; }
    f.face = Math.sign(dxp) || f.face; I.atk = true; f.comboLimit = f.enraged ? 3 : plan.moves.includes('fire') ? 2 : 2 + Math.floor(Math.random() * 2);
  } else f.telegraph(pick, pick === 'spin' ? 0.7 : pick === 'dash' ? 0.75 : pick === 'slam' ? 1.05 : pick === 'fire' ? 0.85 : 0.5, p);
}

// Brack in the saddle: trot into the hero's lane at a distance, paint it, then ride through.
function rideDown(f: Fighter, h: Hog, p: Fighter) {
  const I = f.intent, ai = f.ai!, dx = p.x - h.x, dy = p.y - h.y, d = Math.abs(dx);
  I.face = Math.sign(dx) || h.face;
  if (f.open > 0) return;
  I.my = Math.abs(dy) > 3 ? Math.sign(dy) * 0.8 : 0;
  const side = -I.face, room = side > 0 ? arenaR() - 40 - h.x : h.x - S.camX - 40;
  if (d < 150 && room > 0) I.mx = side; else if (d > 300) I.mx = -side;
  if (ai.cd <= 0 && Math.abs(dy) < 6 && (d >= 130 || room <= 0) && !['down', 'getup', 'dead', 'sunk'].includes(p.state)) {
    h.face = I.face; I.mx = I.my = 0; h.charge(f.enraged ? 0.6 : 0.8, p.x + h.face * 110);
  }
}

// ------------------------------------------------------------------ first-time tips
// Each move is explained once, at the moment it is useful, and is dropped for good once the player has done it.
let tip:Tip|null = null, tipT = 0, tipGap = 1;
const shownTips = new Map<Tip, number>();
function endTip() { tip = null; tipGap = 1; $('tip').hidden = true; }
function coach(dt: number) {
  const p = player!;
  const foes = fighters.filter((f) => f.team === 1 && f.alive && f.entered);
  const near = (range: number) => foes.filter((f) => Math.abs(f.x - p.x) < range && Math.abs(f.y - p.y) < 30).length;
  const done:Record<Tip, boolean> = {
    attack: p.state === 'atk', dash: p.state === 'dash', barrel: p.state === 'toss', grab: p.state === 'throw',
    ride: !!p.mount, rise: p.quick, magic: p.state === 'magic', nova: p.state === 'nova', charge: p.state === 'charge' && p.charged,
    shield: shownTips.has('shield') && foes.some((f) => f.def.shield && f.open > 0), priest: tip === 'priest' && tipT < 0.5,
  };
  for (const id of TIPS) if (done[id] && !save.tips.includes(id)) { save.tips.push(id); writeSave(); if (tip === id) tipT = Math.min(tipT, Math.max(0.4, tipT - 2.5)); } // two seconds to read it
  // Bosses are left for the player to work out.
  if (S.boss) { if (tip) endTip(); return; }
  // A grab is over in two seconds, so its tip cannot wait for another to finish.
  const urgent = p.state === 'grab' && tip !== 'grab';
  if (tip && !urgent) { if ((tipT -= dt) <= 0) { endTip(); tipGap = 3; } return; }
  if (((tipGap -= dt) > 0 && !urgent) || !p.alive || (bannerT > 0 && !urgent)) return;
  const now:Record<Tip, boolean> = {
    attack: S.wave === 0 || near(110) > 0,
    grab: p.state === 'grab',
    rise: p.state === 'down' && p.hp > 0,
    ride: !!p.def.ride && !p.mount && hogs.some((h) => !h.rider && !h.dead && h.state !== 'bolt' && Math.abs(h.x - p.x) < 130),
    barrel: save.tips.includes('attack') && S.wave > 0 && cargo.some((c) => c.kind === 'barrel' && c.state === 'solid' && Math.abs(c.x - p.x) < 70),
    nova: !S.shards && near(80) > 1 && p.hp > 30,
    magic: S.shards > 0 && foes.length > 1 && S.wave > 0,
    shield: foes.some((f) => f.guarding && Math.abs(f.x - p.x) < 120),
    priest: foes.some((f) => f.state === 'chant'),
    dash: S.lock === null && S.wave > 0,
    charge: S.wave > 1 && foes.length > 0 && near(130) === 0,
  };
  const next = TIPS.find((id) => now[id] && !save.tips.includes(id) && (shownTips.get(id) ?? 0) < 2 && (!urgent || id === 'grab')); if (!next) return;
  // Twice is enough for anyone who means to ignore it.
  shownTips.set(next, (shownTips.get(next) ?? 0) + 1);
  tip = next; tipT = 4.5;
  $('tip').textContent = tipText(next, document.body.classList.contains('gamepad') ? 'pad' : document.body.classList.contains('touch') ? 'touch' : 'keys');
  $('tip').hidden = false;
}

// A foe that cannot find its way into view must not hold up the fight. After a while it is set down at the edge.
function comeAlong(f: Fighter, dt: number) {
  // One held at the rim by a hero who stands there is in view, but not in the fight yet.
  const seen = f.entered && f.x > S.camX - 10 && f.x < S.camX + VW + 10;
  f.awayT = seen || S.lock === null || !f.alive || f.state === 'bones' ? 0 : f.awayT + dt;
  if (f.awayT < 8) return;
  f.awayT = 0;
  const x = f.x < S.camX ? leftEdge(20) : rightEdge(20);
  f.y = clamp(f.y, TOP, BOT);
  if (f.mount) { f.mount.x = x; f.mount.y = f.y; } else f.x = x;
  f.entered = true;
}
// ------------------------------------------------------------------ spawning
function spawn(kind: string, side: number): Fighter {
  const x = side > 0 ? S.camX + VW + 30 + rand(0, 30) : S.camX - 30 - rand(0, 30);
  const y = rand(TOP + 4, BOT - 4);
  if (kind === 'rider') {
    const h = new Hog(x, y); hogs.push(h);
    const f = spawn('gnasher', side); f.x = x; f.y = y; f.mountOn(h); h.face = -side; f.face = -side;
    return f;
  }
  const f = new Fighter(kind, x, y, 1);
  f.ai = { cd: rand(0.4, 1.4), side: 0, reside: 0, hang: rand(0, 30), yoff: rand(-14, 14), back: 0 };
  if (inPit()) { const { hp, power } = pitStrength(S.wave + 1); f.def = { ...f.def, hp: Math.round(f.def.hp * hp), power }; f.hp = f.def.hp; }
  f.face = -side;
  fighters.push(f);
  if (f.def.rises && !f.def.boss) {
    // Out of the water, when there is some in view that nobody else is climbing out of.
    const pool = stage.pools.filter((q) => q.x > leftEdge(30) && q.x < rightEdge(30) && !fighters.some((o) => o !== f && o.state === 'sunk' && poolAt([q], o.x, o.y)))
      .sort((a, b) => (b.x - a.x) * side)[0];
    if (pool) { f.x = pool.x + rand(-0.4, 0.4) * pool.rx; f.y = pool.y; f.state = 'sunk'; f.t = -0.5; f.entered = true; f.spr.visible = false; plunge(f.x, f.y); sfx('splash'); }
  }
  const d = deck();
  if (d) {
    // Down the shaft, on the side with more room.
    const p = nearestHero(f), mid = (d.left + d.right) / 2, to = p && Math.abs(p.x - mid) > 50 ? -Math.sign(p.x - mid) : side;
    f.x = mid + to * rand(70, 150); f.z = 250; f.vz = 0; f.state = 'jump'; f.jatk = f.entered = true; f.play('fall');
  }
  if (kind === 'brack') { const h = new Hog(x, y); hogs.push(h); f.mountOn(h); h.face = f.face = -side; }
  if (f.def.boss) { scaleBoss(f); sfx('boss_laugh'); S.boss = f; $('bossbar').hidden = false; $('bossname').textContent = f.def.name ?? ''; }
  return f;
}

// ------------------------------------------------------------------ input
const keys:Record<string,boolean> = {}, input = { atkHeld:false, atk: false, jump: false, magic: false, run: false, stick: [0, 0] };
const pad = { mx: 0, my: 0, run: false, hold: false }; // controller, see readPad()
let lastTap = { dir: 0, t: 0 };
const KEYMAP:Record<string,Action> = { KeyJ: 'atk', KeyZ: 'atk', KeyK: 'jump', KeyX: 'jump', Space: 'jump', KeyL: 'magic', KeyC: 'magic' };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  unlock();
  if (openMenu()) {
    const row = ['ArrowDown', 'KeyS'].includes(e.code) ? 1 : ['ArrowUp', 'KeyW'].includes(e.code) ? -1 : 0;
    const side = ['ArrowRight', 'KeyD'].includes(e.code) ? 1 : ['ArrowLeft', 'KeyA'].includes(e.code) ? -1 : 0;
    if (e.ctrlKey || e.metaKey || e.altKey) return; // browser shortcuts
    if (row || side) menuStep(side, row);
    else if (e.code === 'Enter') pressCursor();
    else if (e.code === 'Escape' || e.code === 'KeyP') menuBack();
    else if (e.code !== 'Space') return;
    e.preventDefault();
    return;
  }
  keys[e.code] = true;
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  const d = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
  if (d) { const now = performance.now(); input.run = lastTap.dir === d && now - lastTap.t < 260; lastTap = { dir: d, t: now }; }
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; const d = ['ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA'].includes(e.code); if (d && !keys.ArrowRight && !keys.KeyD && !keys.ArrowLeft && !keys.KeyA) input.run = false; });
// Letting go of everything: a key released while the page is in the background never reports it.
function clearInput() {
  for (const code in keys) keys[code] = false;
  Object.assign(input, { atkHeld: false, atk: false, jump: false, magic: false, run: false, stick: [0, 0] });
  Object.assign(pad, { mx: 0, my: 0, run: false, hold: false });
  stickId = null; restStick();
  for (const id of [...pressed.keys()]) release(id);
}
const attackHeld = () => !!(keys.KeyJ || keys.KeyZ || input.atkHeld || pad.hold);
let menuT = 0; // how long the current menu has been open
function readPad(dt: number) {
  const p = pollPad(dt);
  menuT = openMenu() ? menuT + dt : 0;
  if (!p) { Object.assign(pad, { mx: 0, my: 0, run: false, hold: false }); document.body.classList.remove('gamepad'); return; }
  if (p.active) document.body.classList.add('gamepad');
  if (openMenu()) {
    if (p.dir) menuStep(...p.dir);
    // A jump pressed as the stage ends must not dismiss the result.
    if (p.confirm) { if (menuT > 0.5) { unlock(); pressCursor(); } }
    else if (p.back || (p.pause && S.mode === 'play')) menuBack();
    else if (p.pause && menuT > 0.5) { unlock(); pressCursor(); }
    return;
  }
  Object.assign(pad, { mx: p.mx, my: p.my, run: p.run, hold: p.hold });
  for (const k of ['atk', 'jump', 'magic'] as const) if (p[k]) input[k] = true;
  if (p.pause) togglePause();
}
let stickRun = false;
function readMove() {
  if (pad.mx || pad.my) return { mx: pad.mx, my: pad.my, run: pad.run };
  let mx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  let my = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
  let run = input.run;
  if (!mx && !my) {
    const [sx, sy] = input.stick;
    // Judge the direction by angle, so a slightly crooked push still goes straight and keeps running.
    const push = Math.hypot(sx, sy);
    if (push > 0.3) { mx = Math.abs(sx) > push * 0.38 ? Math.sign(sx) : 0; my = Math.abs(sy) > push * 0.5 ? Math.sign(sy) : 0; }
    // Easier to keep running than to start.
    stickRun = push > (stickRun ? 0.65 : 0.8) && Math.abs(sx) > push * 0.75;
    run = stickRun;
  }
  return { mx, my, run };
}

// touch: floating stick on the left, three buttons on the right
const stickZone = $('stickzone'), knob = $('knob'), base = $('stickbase');
let stickId:number|null = null, stickO = [0, 0];
const STICK_R = 46;
// On the control panel the base is bolted down and only the ball follows the thumb.
const onPanel = () => document.body.classList.contains('portrait');
function placeStick() { if (onPanel()) return; const zone = stickZone.getBoundingClientRect(); base.style.left = stickO[0] - zone.left + 'px'; base.style.top = stickO[1] - zone.top + 'px'; }
function restStick() { base.classList.remove('on'); base.style.left = base.style.top = ''; drawStick(0, 0); }
// The ball slides a little less than the thumb, so it stays on its plate.
function drawStick(dx:number, dy:number) { knob.style.transform = `translate(-50%,-50%) translate(${dx * 0.7}px,${dy * 0.7}px)`; }
stickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault(); unlock();
  if (stickId !== null) return; // a second finger or a palm must not take the stick
  stickId = e.pointerId; try { stickZone.setPointerCapture(e.pointerId); } catch {}
  // Leave room to push left of a thumb that lands near the screen edge.
  stickO = [Math.max(50, e.clientX), e.clientY]; placeStick(); if (!onPanel()) base.classList.add('on');
  drawStick(0, 0);
});
stickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickId) return;
  let dx = e.clientX - stickO[0], dy = e.clientY - stickO[1];
  const d = Math.hypot(dx, dy);
  if (d > STICK_R) {
    dx *= STICK_R / d; dy *= STICK_R / d;
    // The base trails a thumb that slides past the rim, so turning back always answers at once.
    stickO = [e.clientX - dx, e.clientY - dy]; placeStick();
  }
  input.stick = [dx / STICK_R, dy / STICK_R];
  drawStick(dx, dy);
});
const endStick = (e:PointerEvent) => { if (e.pointerId !== stickId) return; stickId = null; input.stick = [0, 0]; restStick(); };
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stickZone.addEventListener(end, endStick);
// The whole corner listens, not only the drawn circles: a near miss presses the closest button, and a thumb
// may roll from one to the next. The finger is captured, so a held button stays held if it drifts off.
const btns = $('btns'), NEAR_MISS = 34; // px outside a button's edge
const BUTTONS = [['bAtk', 'atk'], ['bJump', 'jump'], ['bMagic', 'magic']] as const;
const pressed = new Map<number, typeof BUTTONS[number]>();
function buttonAt(x: number, y: number, slack: number) {
  let best: typeof BUTTONS[number] | null = null, least = slack;
  for (const b of BUTTONS) {
    const r = $(b[0]).getBoundingClientRect(), out = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - r.width / 2;
    if (out < least) { least = out; best = b; }
  }
  return best;
}
function press(id: number, b: typeof BUTTONS[number]) {
  release(id); pressed.set(id, b);
  input[b[1]] = true; if (b[1] === 'atk') input.atkHeld = true;
  $(b[0]).classList.add('down');
}
function release(id: number) {
  const b = pressed.get(id); if (!b) return;
  pressed.delete(id);
  if ([...pressed.values()].includes(b)) return; // another finger still holds it
  $(b[0]).classList.remove('down'); if (b[1] === 'atk') input.atkHeld = false;
}
btns.addEventListener('pointerdown', (e) => {
  e.preventDefault(); unlock();
  const b = buttonAt(e.clientX, e.clientY, NEAR_MISS); if (!b) return;
  press(e.pointerId, b); try { btns.setPointerCapture(e.pointerId); } catch {}
});
btns.addEventListener('pointermove', (e) => {
  const was = pressed.get(e.pointerId), b = was && buttonAt(e.clientX, e.clientY, 0);
  if (b && b !== was) press(e.pointerId, b);
});
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) btns.addEventListener(end, (e) => release(e.pointerId));
btns.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
addEventListener('touchstart', () => document.body.classList.remove('gamepad'), { passive: true });

// ------------------------------------------------------------------ menus
// The title goes from its cover, where the game loads, to the menu, the heroes and the stage map.
type Step = 'cover'|'home'|'pick'|'map';
const step = () => $('title').dataset.step as Step;
function showStep(to: Step) { $('title').dataset.step = to; clearCursor(); drawTitle(); }
// Browsers stay silent until the first tap or click, so any of them starts the music, wherever it lands.
for (const tap of ['touchend', 'click'] as const) addEventListener(tap, unlock, { capture: true, passive: true });
function pickHero(h: string) {
  playSfx('ui_select');
  cardT = 0;
  setLobbyHero(h, levels(h));
  S.hero = h;
  document.querySelectorAll<HTMLElement>('#title [data-hero]').forEach((c) => {
    c.classList.toggle('sel', c.dataset.hero === h);
  });
}
document.querySelectorAll<HTMLElement>('.hero').forEach((c) => c.addEventListener('click', () => { unlock(); pickHero(c.dataset.hero!); }));
$('start').addEventListener('click', (e) => { e.stopPropagation(); playSfx('ui_select'); showStep('pick'); });
$('choose').addEventListener('click', () => { playSfx('ui_select'); showStep('map'); });
$('fight').addEventListener('click', () => startGame());
$('fightsaved').addEventListener('click', () => startGame(record(ROADS[S.stage].id).checkpoint));
function stepBack() {
  if (step() !== 'map' && step() !== 'pick') return;
  playSfx('ui_pause');
  if (step() === 'map') return showStep('pick');
  if (net.role) quitNet();
  showStep('home');
}
for (const b of document.querySelectorAll('.back')) b.addEventListener('click', stepBack);
$('again').addEventListener('click', () => { unlock(); if (net.role === 'guest') gIn[7]++; else leaveClear(); });
function leaveClear() { if (S.stage < STAGES.length - 1) nextStage(); else { toTitle(); showStep('map'); } }
$('cont').addEventListener('click', () => { unlock(); if (net.role === 'guest') gIn[7]++; else continueGame(); });
// iOS and Chrome send no click while another finger is down, so a touch pauses at once.
let pausedAt = -1e9;
$('pausebtn').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { pausedAt = performance.now(); togglePause(); } });
$('pausebtn').addEventListener('click', () => { if (performance.now() - pausedAt > 700) togglePause(); });
// A guest cannot stop the host's game, but can still open the menu for sound or to leave.
let guestMenu = false;
function togglePause() {
  if (S.mode !== 'play') return;
  if (net.role === 'guest') guestMenu = !guestMenu; else S.paused = !S.paused;
  playSfx('ui_pause'); clearInput(); clearCursor(); disarm(); drawPause();
}
function drawPause() {
  const guest = net.role === 'guest', open = S.mode === 'play' && (S.paused || guestMenu);
  $('pause').hidden = !open;
  document.body.classList.toggle('paused', open);
  if (!open) return;
  $('pausenote').textContent = !guest ? '' : S.paused ? 'The host paused the game' : 'The fight goes on while this is open';
  $('resume').hidden = guest && S.paused;
  $('restart').hidden = guest;
}
// Restart and quit throw progress away, so they take two presses.
const armed = new Map<HTMLElement, string>();
function disarm() { for (const [b, label] of armed) b.textContent = label; armed.clear(); }
function confirmTwice(id: string, act: () => void) {
  $(id).addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLElement;
    if (armed.has(b)) { disarm(); clearCursor(); act(); return; }
    disarm(); armed.set(b, b.textContent!); b.textContent = 'SURE?'; playSfx('ui_select');
  });
}
$('resume').addEventListener('click', togglePause);
confirmTwice('restart', () => startGame());
confirmTwice('quit', () => { guestMenu = false; if (net.role === 'guest') quitNet(); else toTitle(); });
$('leave').addEventListener('click', () => { if (net.role === 'guest') quitNet(); else toTitle(); });
$('resumerun').addEventListener('click', () => { const to = unfinished(); if (to === null) return; pickStage(to); startGame(record(STAGES[to].id).checkpoint); });
for (const id of ['upgrade', 'upgrade2']) $(id).addEventListener('click', () => { unlock(); playSfx('ui_select'); openForge(S.hero, () => { setLobbyHero(S.hero, levels(S.hero)); drawTitle(); }); });
const fightName = (stage: number, fight: number) => fight >= ROADS[stage].waves.length - 1 ? 'BOSS' : 'FIGHT ' + (fight + 1);
function drawTitle() {
  const to = unfinished(), going = $('resumerun');
  going.hidden = to === null;
  $('start').classList.toggle('big', to === null); // one gold button: the likeliest choice
  if (to !== null) {
    const { checkpoint } = record(STAGES[to].id);
    going.querySelector('small')!.textContent = STAGES[to].name.replace('THE ', '') + (checkpoint ? ', ' + fightName(to, checkpoint) : '');
  }
  $('upgrade').querySelector('span')!.innerHTML = save.renown ? `<i class="star"></i>${save.renown}` : '';
  $('upgrade').setAttribute('aria-label', save.renown ? `Upgrades, ${save.renown} renown to spend` : 'Upgrades');
  drawMap();
}
// ---- the stage map
const spots = ROADS.map((road, n) => {
  const spot = document.createElement('button');
  spot.className = 'spot'; spot.dataset.stage = road.id;
  spot.innerHTML = `<i></i><span>${road.name.replace('THE ', '')}</span><em></em>`;
  spot.addEventListener('click', () => { playSfx('ui_move'); pickStage(n); });
  $('land').append(spot);
  return spot;
});
function drawMap() {
  spots.forEach((spot, n) => {
    const { rank } = record(ROADS[n].id);
    spot.classList.toggle('sel', n === S.stage);
    spot.setAttribute('aria-pressed', String(n === S.stage));
    spot.firstElementChild!.textContent = ROADS[n] === emberPit ? '' : String(n + 1);
    spot.lastElementChild!.textContent = rank;
    spot.setAttribute('aria-label', ROADS[n].name + (rank ? `, rank ${rank}` : ''));
  });
  const road = ROADS[S.stage], { best, hero, rank, checkpoint, reached } = record(road.id);
  $('placename').textContent = road.name; $('placeabout').textContent = road.about;
  const by = DEFS[hero]?.name;
  $('placebest').textContent = !best ? '' : `BEST ${best}${by ? ' WITH ' + by.toUpperCase() : ''}` + (road === emberPit ? `, ${reached} ${reached === 1 ? 'WAVE' : 'WAVES'}` : rank ? `, RANK ${rank}` : '');
  const saved = checkpoint > 0 && road !== emberPit;
  $('fightsaved').hidden = !saved;
  if (saved) $('fightsaved').querySelector('small')!.textContent = fightName(S.stage, checkpoint);
  $('fight').classList.toggle('big', !saved);
}
function menuStep(side: number, row: number) {
  const at = openMenu() === $('title') ? step() : null;
  const beside = (hero: string) => HEROES[(HEROES.indexOf(hero) + side + HEROES.length) % HEROES.length];
  if (side && at === 'pick') pickHero(beside(S.hero));
  else if (side && openMenu() === $('forge')) showHero(beside(forgeHero()));
  else if (side && at === 'map') { playSfx('ui_move'); pickStage((S.stage + side + ROADS.length) % ROADS.length); }
  else moveCursor(row || side);
}
function menuBack() { if (openMenu() === $('forge')) closeForge(); else if (openMenu() === $('title')) stepBack(); else if (openMenu() === $('pause') && !$('resume').hidden) togglePause(); }
// Nobody is playing a page they cannot see. A co-op host only stops when the page is really hidden.
function background() {
  clearInput();
  // The host keeps the last stick it heard from a guest who switched apps. Tell it to let go.
  if (net.role === 'guest') { gIn[0] = gIn[1] = gIn[2] = gIn[3] = 0; netSend({ i: gIn.slice() }); }
  if (S.mode === 'play' && net.role !== 'guest' && !S.paused && (document.hidden || !net.role)) { togglePause(); if (net.role) { sendT = 0; hostSend(0); } }
}
addEventListener('blur', background);
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden) background(); });
// player 2 pressed the button on the game over or stage clear screen
function menuConfirm() { if (S.mode === 'over') continueGame(); else if (S.mode === 'clear') leaveClear(); }

// hero portraits on the title: draw the idle frames straight from the generated sheets
const cards = [...document.querySelectorAll<HTMLCanvasElement>('.hero canvas,#who canvas')];
let cardT = 0;
function drawCards(dt: number) {
  cardT += dt;
  for (const c of cards) {
    const {idle,atk1}=SHEETS[c.dataset.sheet!].anims;
    const frames=c.parentElement!.matches('.sel,#who') ? [...idle,...atk1] : idle;
    let ms=cardT*1000 % frames.reduce((sum,f)=>sum+f.time,0);
    const t=frames.find(f=>(ms-=f.time)<0)!.texture, fr=t.frame;
    const ctx=c.getContext('2d')!;
    ctx.imageSmoothingEnabled=false;
    ctx.clearRect(0,0,c.width,c.height);
    // Give the extended claymore room without cropping the point or
    // changing the fighter's scale in the middle of the preview.
    const center = c.width / 2 - (c.dataset.sheet === 'vael' ? 10 : 0);
    const x = clamp(center - Math.round(t.defaultAnchor!.x * fr.width), 1, c.width - fr.width - 1);
    ctx.drawImage(t.source.resource,fr.x,fr.y,fr.width,fr.height,x,c.height-4-fr.height,fr.width,fr.height);
  }
}

// Send the stage's fighters to the GPU at its start, so none of them stalls the frame it first appears in.
function warmCast() {
  const kinds = new Set([S.hero, 'gnasher', 'hollow']); // the last two answer the bosses' calls
  for (const w of WAVES) for (const [kind] of w.spawn) kinds.add(kind);
  if (kinds.has('rider') || kinds.has('brack')) kinds.add('hog');
  const wanted = new Set(inPit() ? [] : [...kinds].flatMap((k) => k === 'rider' ? [] : [SHEETS[k], SHEETS[k].left]));
  for (const base of new Set(Object.values(SHEETS))) for (const sheet of [base, base.left]) {
    if (!sheet) continue;
    const { source } = Object.values(sheet.anims)[0][0].texture;
    source.autoGarbageCollect = !wanted.has(sheet); // the boss waits longer than Pixi's minute
    if (wanted.has(sheet)) app.renderer.texture.initSource(source);
  }
}

function clearWorld() {
  if (inPit() && player && S.mode === 'play' && net.role !== 'guest') pitScore(); // leaving mid-wave keeps the points
  cargo = containers(stage.cargo);
  for (const f of fighters) f.destroy(); fighters.length = 0;
  for (const h of hogs) { h.destroy(); } hogs.length = 0;
  for (const it of items) removePickup(it); items.length = 0;
  for (const s of fxs) s.destroy(); fxs.length = 0; timers.length = 0;
  bolts.length = 0; arrows.length = 0; S.rings.length = 0; forgeVents = vents(stage.vents); hung = lamps(stage.lamps ?? []); forging = hammers(stage.hammers ?? []);
}
// from: the fight to continue at, 0 for a fresh run
function startGame(from = 0) {
  playSfx('ui_start');
  const to = ROADS[S.stage];
  if (to === emberPit) to.waves.splice(0, to.waves.length, pitWave(1));
  from = Math.min(from, to.waves.length - 1);
  S.section = Math.max(0, to.sections?.findIndex((s) => to.waves[from].at < s.to) ?? 0); S.dawn = false;
  clearWorld(); loadStage(S.stage); endTip(); disarm(); clearInput();
  run = newRun(!from); carried = 0;
  // continue a short walk before the fight
  let x = Math.max(from ? WAVES[from].at - 200 : 80, sectionStart());
  while ([...stage.pools, ...stage.vents].some((p) => Math.hypot((x - p.x) / (p.rx + 24), (186 - p.y) / (p.ry + 8)) < 1) || riftAt(rifts(), x, 186) || riftAt(rifts(), x + 30, 186)) x -= 10;
  Object.assign(S, { mode: 'play', camX: camClamp(x - VW * 0.42), lock: null, fade: 0, leave: 0, rest: 0, wave: from, queue: [], score: 0, lives: 2, shards: 1, hits: 0, hitsT: 0, boss: null, goT: 0, clearT: 0, time: 0, paused: false, magicT: 0, mark: null });
  setScenery();
  heroes.length = 0; mate = null; benched = null; evq.length = 0; // ids keep counting, so a co-op guest never mistakes a new fighter for an old one
  player = addHero(S.hero, x, 186, levels(S.hero));
  S.shards = player.def.startShards || 1;
  save.hero = S.hero; writeSave();
  $('title').hidden = true; $('over').hidden = true; $('clear').hidden = true; $('bossbar').hidden = true;
  $('hudname').textContent = DEFS[S.hero].name ?? '';
  warmCast();
  banner(stage.name, 2);
}
function addHero(kind: string, x: number, y: number, own = readLevels(null)) {
  const h = new Fighter(HEROES.includes(kind) ? kind : 'vael', x, y, 0);
  h.levels = own; h.def = upgraded(h.def, own); h.hp = h.def.hp;
  h.hero = true; h.comboLimit = h.def.combo.length; h.buf = { atk: 0, jump: 0, magic: 0 }; h.mv = { mx: 0, my: 0, run: false, hold: false };
  fighters.push(h); heroes.push(h);
  return h;
}
const sectionStart = () => { const s = section(), d = deck(); return d ? (d.left + d.right) / 2 - 70 : (s?.from ?? 0) + 80; };
// Through the door: same heroes, next part of the stage.
function enterSection(n: number) {
  S.section = n; S.leave = 0; S.fade = 1; S.goT = 0;
  for (let i = fighters.length - 1; i >= 0; i--) if (!fighters[i].hero) { fighters[i].destroy(); fighters.splice(i, 1); }
  for (const it of items) removePickup(it);
  items.length = arrows.length = bolts.length = 0;
  for (const c of cargo) if (c.state === 'lift' || c.state === 'flight') c.state = 'broken';
  setScenery(); sfx('door');
  heroes.forEach((h, i) => {
    h.releaseGrab(); if (h.mount) h.dismount();
    h.x = sectionStart() - i * 30; h.y = 186 + i * 14; h.face = 1;
    if (h.hp <= 0 && h.state !== 'dead') Object.assign(h, { state: 'dead', t: 0, z: 0 });
    if (h.state !== 'dead') Object.assign(h, { state: 'idle', z: 0, vx: 0, vy: 0, vz: 0, atkTag: null, thrown: null, juggle: 0, inv: Math.max(h.inv, 0.8) });
    h.spr.visible = !h.out;
  });
  S.camX = camClamp(sectionStart() - VW * 0.42);
}
// Heroes keep score, shards and lives, heal up and gain a spare life.
function nextStage() {
  const old = mate;
  clearWorld(); endTip(); heroes.length = 0; mate = null;
  pickStage(S.stage + 1); S.section = 0; S.dawn = false; loadStage(S.stage);
  run = newRun(); carried = S.score;
  Object.assign(S, { mode: 'play', camX: 0, lock: null, fade: 0, leave: 0, rest: 0, wave: 0, queue: [], boss: null, goT: 0, clearT: 0, mark: null, lives: Math.min(9, S.lives + 1), shards: Math.max(1, S.shards) });
  player = addHero(S.hero, 80, 186, levels(S.hero));
  benched = null;
  if (old) joinMate(old.kind, old.levels);
  $('clear').hidden = true; $('bossbar').hidden = true;
  warmCast();
  banner(stage.name, 2);
}
// Where CONTINUE leads: the furthest saved fight, or else the stage after those already cleared.
function unfinished() {
  const saved = STAGES.map((s) => record(s.id).checkpoint > 0).lastIndexOf(true);
  const next = saved >= 0 ? saved : STAGES.findIndex((s) => !record(s.id).best);
  return next > 0 || saved === 0 ? next : null;
}
function joinMate(kind: string, own?: Levels) { mate = addHero(kind, player!.x - 30, 200, own); }
function pickStage(n: number) {
  S.stage = n;
  drawTitle();
}
function continueGame() {
  if (inPit()) { const old = mate; startGame(); if (old) joinMate(old.kind, old.levels); return; }
  benched = null; run.full = false; S.lives = 2; S.score = carried = 0; $('over').hidden = true; S.mode = 'play'; for (const h of heroes) { h.out = false; respawn(h); } }
function toTitle() { endTip(); clearWorld(); disarm(); showStep(net.role ? 'pick' : 'home'); Object.assign(S, { paused: false, boss: null, mark: null, lock: null, camX: 0, section: 0, dawn: false, fade: 0, leave: 0 }); setScenery(); $('msg').hidden = true; heroes.length = 0; player = null; mate = null; S.mode = 'title'; $('title').hidden = false; $('clear').hidden = true; $('over').hidden = true; $('bossbar').hidden = true; }
function respawn(h: Fighter) {
  h.hp = h.def.hp; h.state = 'jump'; h.z = 90; h.vz = 0; h.vx = 0; h.jatk = true; h.atkTag = null; h.tag = ''; h.play('fall');
  h.spr.visible = true; h.inv = 2.5; h.gone = false; h.x = clamp(h.x, leftEdge(30), rightEdge(30));
  const wet = poolAt(stage.pools, h.x, h.y); if (wet) climbOut(wet, h, TOP, BOT);
  const gap = riftAt(rifts(), h.x, h.y); if (gap) riftBank(gap, h);
  for (const f of fighters) if (f.team === 1 && f.alive && Math.abs(f.x - h.x) < 120) f.knockdown(Math.sign(f.x - h.x) || 1, 0.7);
}
let bannerT = 0;
function banner(text: string, sec: number) { $('msg').textContent = text; $('msg').hidden = false; bannerT = sec; ev('b', text, sec); }

// ------------------------------------------------------------------ the frame
function update(dt: number) {
  S.time += dt;
  if (S.mode === 'play') run.time += dt;
  if (S.magicT > 0) S.magicT -= dt;
  if (S.hitsT > 0 && (S.hitsT -= dt) <= 0) S.hits = 0;
  if (net.role !== 'guest' && player && S.mode === 'play') coach(dt);
  for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) { const t = timers.splice(i, 1)[0]; t.fn(); }

  // player intent
  if (player) {
    const m = readMove();
    for (const k of ['atk', 'jump', 'magic'] as const) { if (input[k]) player.buf[k] = 0.15; input[k] = false; }
    player.mv = { mx: m.mx, my: m.my, run: m.run, hold: attackHeld() };
  }
  if (net.role === 'host') hostNet();
  for (const h of heroes) {
    const I = h.intent, b = h.buf;
    I.mx = h.mv.mx; I.my = h.mv.my; I.run = h.mv.run; I.hold = h.mv.hold; I.atk = b.atk > 0; I.jump = b.jump > 0; I.magic = b.magic > 0; I.face = 0; I.heavy = false; I.spin = false;
    if (h.state !== 'getup') for (const k of ['atk','jump','magic'] as const) b[k] -= dt; // a press while getting up is kept
    h.idleT = I.mx || I.my || I.hold || I.atk || I.jump || I.magic ? 0 : h.idleT + dt;
    h.pState = h.state; h.pTag = h.tag;
  }

  // enemies freeze while the hero casts
  const frozen = S.magicT > 0.4;
  for (const f of fighters) if (f.ai) { (f.def.boss ? thinkBoss : think)(f, dt); if (stage.rifts || stage.terraces) leapAcross(f); }
  for (const f of fighters) {
    status(f, dt);
    if (frozen && f.team === 1 && f.state !== 'down') continue;
    if (f.stunT > 0 && f.z === 0 && !['down', 'getup', 'dead', 'held', 'sunk'].includes(f.state)) continue;   // paralysed: stands there and takes it
    if (f.team === 1) comeAlong(f, dt);
    f.update(dt * (f.slowT > 0 ? (f.def.boss ? 0.75 : 0.5) : 1));
  }
  for (const h of hogs) if (!(frozen && h.team === 1)) h.update(dt);
  updateBolts(dt);
  updateArrows(dt);
  updateVents(dt);
  updateLamps(dt);
  updateHerd(dt);
  if (stage.terraces) for (const f of fighters) footing(f);
  updateHammers(dt);
  updateRings(dt);
  if (S.rest > 0) S.rest -= dt;
  updateCargo(dt);
  // an action started: the buffered press is used up
  for (const h of heroes) {
    const b = h.buf;
    if (h.state !== h.pState || h.tag !== h.pTag) { if (h.state === 'magic' || h.state === 'nova') b.magic = 0; if (['atk', 'dash', 'knee', 'throw', 'toss', 'charge'].includes(h.state) || ['jatk', 'jkick', 'plunge'].includes(h.tag)) b.atk = 0; if (h.state === 'jump' || h.state === 'getup') b.jump = 0; }
    if (h.mount && h.mount.state === 'gore') b.atk = 0;
  }

  // combat: active hitboxes vs hurtboxes of the other team, one hit per target per swing
  const attackers = [...fighters, ...hogs];
  for (const a of attackers) {
    const hb = a.hitBox(); if (!hb) continue;
    if (a.z < 24) {
      // Include the gap between the fighter and weapon on adjacent lane entries.
      const left = Math.min(a.x,hb.x), right = Math.max(a.x,hb.x+hb.w);
      smashNear(a,(left+right)/2,a.y,(right-left)/2,12);
    }
    let data:Damage = a instanceof Hog ? { dmg: 15, down: 1, pierce: true } : a.def.atk[a.atkTag!] || { dmg: 5 };
    // a heavy released before full charge is weaker, a full one hits much harder
    if (a instanceof Fighter && a.atkTag === 'heavy' && a.team === 0) data = { ...data, dmg: Math.round(data.dmg * (a.charged ? 1.6 : 0.7)), big: a.charged ? 1 : 0 };
    for (const t of fighters) {
      // One swing per fall reaches a foe on the ground, at half strength. He still gets up.
      if (a instanceof Fighter && a.hero && a.state === 'atk' && t.team === 1 && t.state === 'down' && t.bounce && t.z === 0 && t.hp > 0 && !t.stomped && !t.def.boss
        && Math.abs(t.y - a.y) <= DEPTH && (t.x - a.x) * a.face > -8 && Math.abs(t.x - a.x) < 56) {
        const blow = Math.round(data.dmg * a.power * 0.5), dmg = Math.max(0, blow - Math.max(0, t.ward));
        t.ward = Math.max(0, t.ward - blow); t.stomped = true; t.hp = Math.max(0, t.hp - dmg); addHit(true); S.score += Math.round(dmg * 10 * streak());
        impact(t, a, t.x, t.y - 8, a.face, false, false);
      }
      if (t.team === a.team || !t.hittable || a.hitSet.has(t) || (a instanceof Hog && t === a.rider)) continue;
      const depth = a.state === 'bdash' || a.state === 'charge' ? CHARGE_DEPTH : DEPTH + (t.def.boss || (a instanceof Fighter && a.def.boss) ? 4 : 0);
      if (Math.abs(t.y - a.y) > depth) continue;
      let hu = t.hurtBox();
      // Mordrake's whirl and charge strike everyone standing on the painted ground, whatever the height of
      // the axe in that drawing. So does his level second swing. A jump clears them.
      const sweep = a instanceof Hog ? a.state === 'charge' : a.def.boss && (a.state === 'bdash' || a.atkTag === 'heavy' || (a.atkTag === 'atk2' && ['warlord', 'oathbound'].includes(a.kind)));
      if (sweep && !t.mount && t.z >= 30) continue;
      // A hero's weapon is measured in the foe's own lane. On screen a foe one step deeper is also drawn
      // higher or lower, and swings that were lined up used to pass over or under him.
      const level = a instanceof Fighter && a.hero && !a.mount && !t.mount && a.z === 0 && t.z === 0;
      let o = overlap(sweep && hu ? { ...hb, y: hu.y, h: hu.h } : level ? { ...hb, y: hb.y + t.y - a.y } : hb, hu);
      if (!o && t.mount) o = overlap(hb, t.mount.hurtBox());
      if (!o) continue;
      // The whirl reaches exactly as far as its painted ring.
      if (a instanceof Fighter && a.def.boss && a.atkTag === 'heavy' && ((t.x - a.x) / (WHIRL + 6)) ** 2 + ((t.y - a.y) / (ringDepth(WHIRL) + 2)) ** 2 > 1) continue;
      let d = data;
      if (a instanceof Fighter && a.atkTag === 'dash' && a.team === 0 && a.def.kit) {
        // only the first foe a dash meets goes down; the rest are shoved aside. Sirra's thrust runs everyone through and floors nobody.
        const kind = a.def.kit.dash.kind, first = a.hitSet.size === 0;
        if (kind === 'pierce') d = { dmg: data.dmg, push: 60 };
        else if (!first) d = { dmg: Math.round(data.dmg * 0.5), push: kind === 'charge' ? 170 : 110 };
      }
      a.hitSet.add(t);
      t.takeHit(a, d, o.x + o.w / 2, o.y + o.h / 2);
    }
  }
  // a thrown body bowls over whoever it hits
  for (const a of fighters) {
    if (!a.thrown || a.z <= 2) continue;
    if (a.z < 35) smashNear(a.thrown,a.x,a.y,14,12);
    const hb = a.hurtBox();
    for (const t of fighters) {
      if (t === a || t.team !== a.team || !t.hittable || a.thrownHits.has(t) || Math.abs(t.y - a.y) > DEPTH) continue;
      const o = overlap(hb, t.hurtBox()); if (!o) continue;
      a.thrownHits.add(t);
      t.takeHit(a.thrown, { ...a.thrown.def.atk.thrown, pierce: true }, o.x + o.w / 2, o.y + o.h / 2);
    }
  }

  // keep fighters from stacking on each other
  for (let i = 0; i < fighters.length; i++) for (let j = i + 1; j < fighters.length; j++) {
    const a = fighters[i], b = fighters[j];
    if (!a.alive || !b.alive || a.mount || b.mount || a.z > 4 || b.z > 4 || a.state === 'down' || b.state === 'down' || a.held === b || b.held === a) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dy) < 6 && Math.abs(dx) < 20) { const push = (20 - Math.abs(dx)) * 0.5 * (Math.sign(dx) || 1); if (a.team === b.team || true) { a.x -= push * (a.hero ? 0.3 : 1); b.x += push * (b.hero ? 0.3 : 1); } }
  }

  // items
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]; it.t += dt;
    tickSprite(it.spr, dt);
    if (it.z > 0 || it.vz > 0) { it.vz -= G * dt; it.z = Math.max(0, it.z + it.vz * dt); if (it.z === 0) it.vz = 0; }
    const bob = it.kind==='shard' && it.z===0 ? Math.round(Math.sin(it.t*4)) : 0;
    placePickup(it, it.x, it.y, it.z+bob, it.t<=14 || Math.floor(it.t*10)%2===0);
    const taker = it.t > 0.4 && heroes.find((h) => h.alive && !h.out && Math.abs(h.x - it.x) < (h.mount ? 34 : 24) && Math.abs(h.y - it.y) < 10 && (h.mount || h.z < 20));
    if (taker) {
      if (it.kind === 'shard') S.shards = Math.min(4, S.shards + 1); else taker.hp = Math.min(taker.def.hp, taker.hp + 45);
      S.score += 50; sfx(it.kind === 'shard' ? 'pickup' : 'heal'); removePickup(it); items.splice(i, 1);
    } else if (it.t > 17) { removePickup(it); items.splice(i, 1); }
  }

  // removals and player death
  for (let i = fighters.length - 1; i >= 0; i--) {
    const f = fighters[i];
    if (!f.gone) continue;
    if (f.hero) {
      f.gone = false;
      if (f.out) { f.spr.visible = false; continue; }
      f.t = 0;
      run.falls++;
      if (S.lives > 0) { S.lives--; respawn(f); }
      else { f.out = true; f.spr.visible = false; if (heroes.every((h) => h.out) && S.mode === 'play') gameOver(); }
      continue;
    }
    if (f === S.boss) { S.boss = null; S.mark = null; }
    f.destroy(); fighters.splice(i, 1);
  }
  for (let i = hogs.length - 1; i >= 0; i--) { const h = hogs[i]; if (!h.rider && (h.x < S.camX - 220 || h.x > S.camX + VW + 320)) { h.destroy(); hogs.splice(i, 1); } }

  // camera + waves
  const up = heroes.filter((h) => h.alive && !h.out);
  if (player && S.mode === 'play') {
    const w = WAVES[S.wave];
    // Zero is a valid camera lock on the opening stretch.
    // A partner who has put the phone down is brought along, not waited for.
    const present = up.filter((h) => h.idleT < 4), awake = present.length ? present : up;
    const lead = awake.length ? awake.reduce((a, h) => a + h.x, 0) / awake.length : player.x;
    const target = camClamp(lead - VW * (awake.length > 1 ? 0.5 : 0.42));
    // A fight waits for the camera, so that nobody starts it pinned to the edge.
    if (S.lock === null && w && up.some((h) => h.x >= w.at) && S.camX > target - (w.boss || w.intro ? 2 : 24) && S.rest <= 0 && !S.boss) {
      S.lock = S.camX; S.queue = muster(w);
      const intro = w.boss ? stage.bossIntro : w.intro;
      if (intro) banner(intro, 2);
    }
    if (S.lock !== null) {
      let active = fighters.filter((f) => f.team === 1 && f.alive).length;
      // Clearing the road early brings the next foe on without a long wait.
      const next = S.queue.find((q) => !q.done);
      if (!active && next) next.t = Math.min(next.t, 0.6);
      for (const q of S.queue) {
        if (q.done) continue;
        q.t -= dt;
        if (q.t > 0 || active >= w.maxActive + (heroes.length > 1 ? 1 : 0) + (busier(w) ? 1 : 0)) continue;
        if (q.solo && active) break;
        q.done = true;
        spawn(q.k, q.side);
        active++;
      }
      // The result waits for the last bodies to land, because that is when their points are paid.
      const falling = w.boss && fighters.some((f) => f.team === 1 && f.state !== 'dead');
      const left = active > 0 || falling || S.queue.some((q) => !q.done);
      if (!left) {
        S.lock = null;
        if (w.intro) S.rest = 3; // a breather after a duel
        if (w.boss) { S.mode = 'clear'; S.clearT = 0; banner('STAGE CLEAR', 99); showResult(); }
        else if (!section()?.lift) { S.goT = 3; sfx('go'); }
        S.wave++;
        if (inPit()) pitCleared(S.wave);
        else if (S.mode === 'play') { reachFight(save, record(stage.id), S.wave); writeSave(); }
      }
    } else {
      if (inPit() && target < S.camX) S.camX = Math.max(target, S.camX - 140 * dt); // the arena has no way on, so the view may turn back
      // Whoever stands still, or is stuck, is shown the way again.
      if (inPit() || section()?.lift || S.rest > 0 || foesLeft() || player.x > goX + 60) { goX = player.x; goWait = 0; }
      else if ((goWait += dt) > 5) { goWait = 0; S.goT = 3; }
      // Keeps up with a runner, and closes a gap quickly. Whoever ran on from the far edge of a fight used to
      // outpace it, and the next fight, which waits for the view, began hundreds of steps too late.
      if (target > S.camX) S.camX += Math.min(target - S.camX, (Math.max(140, ...awake.map((h) => Math.abs(h.vx) * 1.2)) + (target - S.camX) * 3) * dt);
      // The way on opens once this part's fights are won. The lift arrives by itself.
      const s = section(), next = stage.sections?.[S.section + 1];
      if (s && next && (!w || w.at >= s.to) && (S.leave > 0 || s.lift || up.some((h) => h.x > s.to - 40))) {
        // The lift waits for the last body and a moment to pick up what it dropped.
        if (!s.lift || !fighters.some((f) => f.team === 1)) S.leave += dt;
        if (S.leave > (s.lift ? 2.6 : 0.35)) enterSection(S.section + 1);
      }
    }
    if (S.boss && !S.boss.alive && S.mode === 'play') {
      // the warlord falls: his warband breaks
      for (const f of fighters) if (f.team === 1 && f.alive && f !== S.boss) { f.hp = 0; f.raised = true; f.knockdown(Math.sign(f.x - player.x) || 1); }
      S.queue.forEach((q) => (q.done = true));
    }
  }
  if (S.mode === 'clear') { S.clearT += dt; if (S.clearT > 2.5 && $('clear').hidden) { $('clear').hidden = false; $('finalscore').textContent = S.score.toString().padStart(7, '0'); $('msg').hidden = true; } }
  if (S.goT > 0) S.goT -= dt;
  updateFx(dt);
}
let goX = 0, goWait = 0; // where the last step forward was, and how long ago
const foesLeft = () => fighters.some((f) => f.team === 1 && f.alive);
// From the fourth fight on foes arrive faster, and one more of them at once.
const busier = (w: Wave) => S.wave > 2 && !w.boss && !w.intro;
// Two heroes meet half as many foes again, and tougher bosses. Foes keep their health, so blows feel the same.
function muster(w: Wave) {
  const queue: GameState['queue'] = [], late = busier(w);
  let extra = heroes.length > 1 && !w.boss ? Math.ceil(w.spawn.length / 2) : 0;
  for (const [k, side, t, solo] of w.spawn) {
    queue.push({ k, side, t: late ? t / 2 : t, solo });
    if (extra > 0 && k !== 'rider' && !solo && !DEFS[k].boss) { extra--; queue.push({ k, side: w.flank ? -side : side, t: (late ? t / 2 : t) + 1.2 }); }
  }
  return queue;
}
const DUO_BOSS: Record<string, number> = { warlord: 1.6, brack: 1.35, grell: 1.5, oathbound: 1.7, cindral: 1.7 };
// Called whenever a boss appears or a partner comes or goes. Keeps the share of health he has left.
function scaleBoss(f: Fighter) {
  const hp = Math.round(DEFS[f.kind].hp * (inPit() ? pitStrength(S.wave + 1).hp : 1) * (heroes.length > 1 ? DUO_BOSS[f.kind] ?? 1.4 : 1));
  f.hp *= hp / f.def.hp; f.def = { ...f.def, hp };
}
// Between waves the pit gives something back: a shard and a meal in turn, with one empty round between, and a life for a champion.
function pitCleared(n: number) {
  WAVES.push(pitWave(n + 1));
  for (const l of hung) if (l.t >= 0) l.t = -2;
  const x = S.camX + (VW - thumbs) / 2, rec = record(emberPit.id);
  // One spare boar stays. The others trot off.
  hogs.filter((h) => !h.rider && !h.dead && h.state === 'idle').slice(0, -1).forEach((h) => { h.state = 'flee'; h.t = 0; h.leaving = true; h.fleeDir = h.x < x ? -1 : 1; });
  if (n % 3 === 2) dropItem('shard', x, 186);
  if (n % 3 === 0) {
    dropItem('meat', x + 40, 200); save.renown++;
    const fresh = containers(stage.cargo);
    cargo.forEach((p, i) => { if (p.state === 'broken') Object.assign(p, fresh[i]); });
  }
  if (n % BOSS_EVERY === 0) S.lives = Math.min(9, S.lives + 1);
  rec.reached = Math.max(rec.reached, n); pitScore();
}
function pitScore() {
  const rec = record(emberPit.id);
  if (S.score > rec.best) { rec.best = S.score; rec.hero = player!.kind; }
  writeSave();
}
function showResult() {
  endTip();
  // Two heroes share the damage, so co-op is not ranked harder than playing alone.
  const shared = { ...run, taken: run.taken / Math.max(1, heroes.length), falls: run.falls / Math.max(1, heroes.length) };
  const { rank, renown, newBest } = result = finishStage(save, record(stage.id), shared, stage.par, S.score - carried, player!.kind);
  writeSave();
  $('rank').textContent = rank;
  // Damage weighs most in the rank, so it is shown with the rest.
  drawStats(Math.round(run.time), run.falls, [['HEALTH LOST', Math.round(shared.taken * 100) + '%']], [newBest && 'NEW BEST', !run.full && 'CONTINUED: B AT MOST']);
  $('earned').textContent = `+${renown} RENOWN FOR UPGRADES`;
}
let result:{rank:string;renown:number} = { rank: '', renown: 0 };
function drawStats(sec: number, falls: number, more: [string, string][] = [], notes: (string|false)[] = []) {
  const rows = [['TIME', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`], ['FALLS', String(falls)], ...more];
  $('stats').innerHTML = rows.map(([name, value]) => `<span>${name}</span><b>${value}</b>`).join('') + notes.filter(Boolean).map((n) => `<em>${n}</em>`).join('');
}
// effects that also run on a co-op guest
function updateFx(dt: number) {
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('msg').hidden = true;
  for (let i = fxs.length - 1; i >= 0; i--) { const s = fxs[i]; tickSprite(s, dt); if (s.dead) { s.destroy(); fxs.splice(i, 1); } }
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.life -= dt;
    q.vy += q.g * dt; q.p.x += q.vx * dt; q.p.y += q.vy * dt;
    if (q.floor !== null && q.p.y > q.floor) { q.p.y = q.floor; q.vy = 0; q.vx *= 0.5; q.g = 0; }
    q.p.alpha = Math.min(1, (q.life / q.max) * 2);
    if (q.life <= 0) { q.p.destroy(); parts.splice(i, 1); }
  }
  for (const e of embers.children) { e.y -= e.vy * dt; e.x += e.vx * dt; if (e.y < -2 - UP) { e.y = VH + DOWN + 2; e.x = rand(0, VW); } if (e.x < -2) e.x = VW + 1; }
}
function overlap(a: Rect|null, b: Rect|null) {
  if (!a || !b) return null;
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

const dbg = new Graphics(); world.addChild(dbg);
// red warning shapes on the ground for the boss: a ring where he lands, a lane where he charges
const mark = new Graphics(); shadows.addChild(mark);
function drawMark(dt: number) {
  mark.clear();
  for (const f of fighters) if (f.state === 'draw') {
    const x = f.face > 0 ? f.x + 24 : f.x - 24 - ARROW.range;
    mark.rect(x, f.y - floor(f.x, f.y) - ARROW.depth, ARROW.range, ARROW.depth * 2).fill({ color: 0xffd25a, alpha: 0.22 }).stroke({ width: 1, color: 0xffd25a, alpha: 0.6 });
  }
  for (const f of fighters) {
    const y = f.y - floor(f.x, f.y), hot = Math.floor(S.time * 14) % 2;
    if (f.lit > 0 && f.state !== 'sunk') mark.ellipse(f.x, f.y, BLAST.rx, ringDepth(BLAST.rx)).fill({ color: 0xff2a1a, alpha: hot ? 0.35 : 0.2 }).stroke({ width: 2, color: 0xffb08a, alpha: hot ? 1 : 0.6 });
    if (f.state === 'couch') {
      const long = LUNGE.speed * LUNGE.time + 60;
      mark.rect(f.face > 0 ? f.x + 10 : f.x - 10 - long, y - DEPTH, long, DEPTH * 2).fill({ color: 0xff2a1a, alpha: hot ? 0.4 : 0.22 }).stroke({ width: 2, color: 0xffb08a, alpha: hot ? 0.9 : 0.55 });
    }
    if (f.state === 'gone') mark.ellipse(f.x, f.y, 18, 5).fill({ color: 0x140c10, alpha: 0.7 }).stroke({ width: 1, color: 0xff8a3a, alpha: hot ? 0.9 : 0.5 });
  }
  for (const r of S.rings) if (r.t > 0) {
    const k = Math.min(1, r.t / EMBER.fall), ry = ringDepth(EMBER.rx);
    mark.ellipse(r.x, r.y, EMBER.rx, ry).fill({ color: 0xff2a1a, alpha: 0.12 }).stroke({ width: 2, color: 0xff6a2a, alpha: 0.8 });
    mark.ellipse(r.x, r.y, EMBER.rx * k, ry * k).fill({ color: 0xff7a2a, alpha: 0.4 });
  }
  if (herd && herd.t >= 0) {
    const lanes = herdLanes(herd), a = 0.35 + 0.35 * (Math.floor(herd.t * 12) % 2), y = lanes[0] - CHARGE_DEPTH;
    mark.rect(S.camX - 4, y, VW + 8, lanes[2] + CHARGE_DEPTH - y).fill({ color: 0xff2a1a, alpha: a * 0.6 }).stroke({ width: 2, color: 0xffb08a, alpha: a + 0.2 });
  }
  const m = S.mark; if (!m) return;
  m.t += dt;
  const a = 0.35 + 0.35 * (Math.floor(m.t * 12) % 2);
  if (m.kind === 'ring') {
    const x = m.follow ? m.follow.x : m.x, y = m.follow ? m.follow.y : m.y;
    mark.ellipse(x, y, m.rx!, ringDepth(m.rx!)).fill({ color: 0xff2a1a, alpha: a * 0.5 }).stroke({ width: 2, color: 0xffb08a, alpha: a + 0.3 });
  } else {
    let x0 = m.dir! > 0 ? m.x : S.camX, x1 = m.dir! > 0 ? S.camX + VW : m.x;
    if (m.rx) { const end = m.x + m.dir! * m.rx; if (m.dir! > 0) x1 = Math.min(x1, end); else x0 = Math.max(x0, end); }
    mark.rect(x0, m.y - CHARGE_DEPTH, x1 - x0, CHARGE_DEPTH * 2).fill({ color: 0xff2a1a, alpha: a * 0.6 }).stroke({ width: 2, color: 0xffb08a, alpha: a + 0.2 });
  }
}
const ringDepth = (rx: number) => Math.min(DEPTH + 4, rx * 0.26);
// The fen's pools: rings from feet at the edge, and a crown of water when a body goes in.
const crowns: { x: number; y: number; at: number; art: Graphics }[] = [];
function plunge(x: number, y: number) {
  ev('w', r1(x), r1(y));
  waters.find((w) => w.pool === poolAt(stage.pools, x, y))?.swallow(x, y, S.time);
  for (let i = 0; i < 14; i++) spark(x + rand(-8, 8), y - 3, rand(-75, 75), rand(-190, -80), i % 3 ? 0x6fb3b4 : 0xd8ffe0, rand(0.5, 0.8), 2, 520, y + rand(-3, 4));
  crowns.push({ x: Math.round(x), y: Math.round(y), at: S.time, art: actors.addChild(new Graphics()) });
}
function drawWaters() {
  for (const w of waters) {
    const { x, y, rx, ry } = w.pool;
    w.spr.visible = x + rx > S.camX - 20 && x - rx < S.camX + VW + 20;
    if (!w.spr.visible) continue;
    let near = false;
    for (const f of [...fighters, ...hogs]) {
      const dx = f.x - x, dy = f.y - y;
      if (Math.abs(dx) > rx + 45 || Math.abs(dy) > ry + 30) { f.wadeX = f.x; continue; }
      near = true;
      const edge = Math.hypot(dx / (rx + 9), dy / (ry + 7));
      if (edge >= 1 || !f.spr.visible || (f instanceof Fighter && f.z > 2) || Math.hypot(f.x - f.wadeX, f.y - f.wadeY) < 11) continue;
      f.wadeX = f.x; f.wadeY = f.y;
      const k = 0.88 / Math.max(0.88, Math.hypot(dx / rx, dy / ry));
      w.touch(x + dx * k, y + dy * k, S.time, 0.9);
    }
    // The moon stands still while the road goes by, so its light travels along the pool.
    w.tick(S.time, clamp((S.camX + VW * 0.29 - x) / (VW * 0.6), -1, 1), near);
  }
  for (let i = crowns.length - 1; i >= 0; i--) {
    const c = crowns[i], k = (S.time - c.at) / 0.55;
    if (k < 0 || k >= 1) { c.art.destroy(); crowns.splice(i, 1); continue; }
    c.art.clear(); c.art.zIndex = c.y + 1;
    const step = Math.floor(k * 9) / 9;
    // Each jet leans outward and thins toward its tip.
    for (let j = 0; j < 15; j++) {
      const a = (j / 15) * Math.PI * 2, reach = 6 + 7 * step, tall = (15 + (j * 7) % 5 * 4) * 4 * (step + 0.1) * (0.9 - step);
      const x = c.x + Math.cos(a) * reach, y = c.y + Math.sin(a) * reach * 0.4;
      for (let k = 0; k < 6 && tall > 3; k++) {
        const up = k / 5, wide = k < 2 ? 4 : k < 4 ? 3 : 2;
        c.art.rect(Math.round(x + Math.cos(a) * up * up * (5 + 12 * step) - wide / 2), Math.round(y - tall * up), wide, Math.ceil(tall / 5) + 1).fill(k < 2 ? 0x34787a : k < 5 ? 0x8fd0c0 : 0xe8fff0);
      }
    }
  }
}
const wardArt = new Graphics(); actors.addChild(wardArt);
function drawWards() {
  wardArt.clear(); wardArt.zIndex = 9998;
  const blink = Math.floor(S.time * 10) % 2;
  for (const f of fighters) {
    const x = Math.round(f.x), y = Math.round(f.y - f.z - floor(f.x, f.y));
    const k = Math.max(1, (f.sheet.boxes.idle[0].hurt?.h ?? 66) / 66); // big foes need a bigger ring
    if (f.ward > 0) wardArt.ellipse(x, y - 27 * k, 21 * k, 33 * k).fill({ color: 0xffa030, alpha: 0.13 }).stroke({ width: 2, color: blink ? 0xffe2a0 : 0xffb040, alpha: 0.85 });
    const to = f.state === 'chant' ? f.prayer : null; if (!to) continue;
    // Embers run from the priest to the one he is chanting for.
    const x0 = x + f.face * 14, y0 = y - 40, dx = to.x - x0, dy = to.y - (to.state === 'bones' ? 4 : 27) - y0;
    for (let i = 0; i < 12; i++) { const s = (i / 12 + S.time * 1.4) % 1; wardArt.rect(Math.round(x0 + dx * s), Math.round(y0 + dy * s - Math.sin(s * Math.PI) * 14), 3, 3).fill({ color: i % 3 ? 0xffb040 : 0xfff2c0, alpha: 0.9 }); }
    wardArt.ellipse(Math.round(to.x), Math.round(to.y), 24, 7).stroke({ width: 2, color: 0xffb040, alpha: blink ? 0.9 : 0.5 });
  }
}
let showBoxes = false;
// Drawn over the fighters: health of the foes just hit, and a mark above anyone about to land a heavy blow.
const over = new Graphics(); world.addChild(over);
function drawOver(dt: number) {
  over.clear();
  // Coals on their way over.
  for (const r of S.rings) if (r.from && r.t < EMBER.fall) {
    const span = 0.95;
    for (let k = 0; k < 4; k++) {
      const q = 1 - (EMBER.fall - r.t + k * 0.03) / span; if (q < 0) continue;
      const size = [7, 5, 4, 2][k];
      over.rect(Math.round(r.from.x + (r.x - r.from.x) * q - size / 2), Math.round(r.from.y + (r.y - r.from.y) * q - Math.sin(q * Math.PI) * 70 - size / 2), size, size).fill([0xfff2c0, 0xffb040, 0xff6a2a, 0x8a3020][k]);
    }
  }
  for (const f of fighters) {
    if (f.team !== 1) continue;
    if (f.shownHp < 0) f.shownHp = f.hp;
    if (f.hp < f.shownHp) f.barT = 1.6;
    f.shownHp = f.hp; f.barT = Math.max(0, f.barT - dt);
    if (!f.spr.visible || f.state === 'dead') continue;
    const x = Math.round(f.drawX), top = Math.round(f.y - f.z - f.spr.height) - 6;
    if (f.barT > 0 && !f.def.boss && f.hp > 0) {
      over.rect(x - 14, top, 28, 4).fill(0x160a12);
      over.rect(x - 13, top + 1, Math.max(1, Math.round(26 * f.hp / f.def.hp)), 2).fill(0xff6a3a);
    }
    if (f.warn > 0) {
      const y = top - 20, hot = Math.floor(S.time * 12) % 2;
      over.rect(x - 4, y - 1, 8, 19).fill(0x160a12);
      over.rect(x - 3, y, 6, 11).rect(x - 3, y + 13, 6, 4).fill(hot ? 0xffffff : 0xffd23a);
    }
  }
}
const setText = (id: string, text: string) => { const el = $(id); if (el.textContent !== text) el.textContent = text; };
function render(dt: number) {
  setBackDown();
  drawCargo();
  drawArrows();
  drawVents();
  drawLamps(); drawHammers();
  drawWaters();
  drawWards();
  for (const f of fighters) f.sync();
  for (const h of hogs) h.sync();
  const cam = Math.round(S.camX);
  let sx = 0, sy = 0;
  if (S.shake > 0) { sx = Math.round(rand(-S.shake, S.shake)); sy = Math.round(rand(-S.shake, S.shake) * 0.6); S.shake = Math.max(0, S.shake - dt * 30); }
  S.kick = (S.kick || 0) * Math.pow(0.0005, dt);
  sx += Math.round(S.kick);
  world.x = -cam + sx; world.y = sy;
  // zoom punch on big hits, centred on the impact
  const z = 1 + (S.zoom || 0);
  if (S.zoom > 0) {
    const [ax, ay] = S.zoomAt; const px = ax - cam, py = ay;
    world.scale.set(z); world.x = -cam * z + px * (1 - z) + sx; world.y = py * (1 - z) + sy;
    S.zoom = Math.max(0, S.zoom - dt * 0.5);
  } else world.scale.set(1);
  world.y += BG.OFFSET;
  // Earth moves with the road. A wall stands nearer to us, so it slides past a little faster.
  ledge.x = cam - 100; ledge.tilePosition.x = -(cam - 100) * (BG.indoors() ? 1.15 : 1);
  const { from, to } = section() ?? { from: 0, to: STAGE };
  skyS.width = UP && skyS.y ? skyS.texture.width : Math.max(680,VW);
  skyS.x = -Math.round((skyS.width-VW) * (.29 + .71 * (cam - from) / Math.max(1, to - from - VW)));
  if (shaft.visible) { shaft.width = VW; shaft.tilePosition.set(VW / 2, S.time * 70); }
  S.fade = Math.max(0, S.fade - dt * 2.2);
  curtain.alpha = Math.max(S.fade, section()?.lift ? (S.leave - 2.2) / 0.4 : S.leave / 0.35);
  if (S.flashA > 0) { flash.alpha = S.flashA; S.flashA = Math.max(0, S.flashA - dt * 1.2); } else flash.alpha = 0;
  if (S.magicT > 0) { flash.alpha = Math.max(flash.alpha, 0.18); }
  drawMark(dt);
  drawOver(dt);
  dbg.clear();
  if (showBoxes) for (const a of [...fighters, ...hogs]) {
    const hu = a.hurtBox(); if (hu) dbg.rect(hu.x, hu.y, hu.w, hu.h).stroke({ color: 0x3a8aff, width: 1 });
    const hb = a.hitBox(); if (hb) dbg.rect(hb.x, hb.y, hb.w, hb.h).stroke({ color: 0xff3a3a, width: 1 });
  }
  // HUD
  if (player) {
    $('hp').style.width = clamp((100 * player.hp) / player.def.hp, 0, 100) + '%';
    $('p2').hidden = !mate;
    if (mate) { $('hp2').style.width = clamp((100 * mate.hp) / mate.def.hp, 0, 100) + '%'; if ($('p2name').textContent !== mate.def.name) $('p2name').textContent = mate.def.name ?? ''; }
    setText('lives', String(S.lives));
    setText('score', String(S.score).padStart(7, '0'));
    $('hits').hidden = S.hits < 3;
    if (S.hits >= 3) setText('hits', `${S.hits} HITS${streak() > 1 ? ' x' + streak() : ''}`);
    const sh = $('shards'); if (sh.dataset.n !== String(S.shards)) { sh.dataset.n = String(S.shards); sh.innerHTML = '<i class="on"></i>'.repeat(S.shards) + '<i></i>'.repeat(4 - S.shards); }
    $('bMagic').classList.toggle('ready', S.shards > 0);
    $('bMagic').classList.toggle('nova', !S.shards && S.mode === 'play' && !net.role?.startsWith('g') && player.novaHits());
    $('go').hidden = !(S.goT > 0 && !inPit() && Math.floor(S.time * 3) % 2 === 0);
  }
  if (S.boss) { $('bosshp').style.width = (100 * S.boss.hp) / S.boss.def.hp + '%'; $('bossbar').classList.toggle('plated', S.boss.plated); }
  else if (S.mode === 'play' || S.mode === 'clear') $('bossbar').hidden = true;
}

let acc = 0;
// Pixi stops its ticker for good when a callback throws. One bad frame must not end the fight, so report it and go on.
const reported = new Set<string>();
app.ticker.add((tk) => {
  try { frame(tk); } catch (e) {
    acc = 0;
    if (reported.has(String(e))) return;
    reported.add(String(e));
    setTimeout(() => { throw e; });
  }
});
function frame(tk: Ticker) {
  setBackDown();
  ambience(S.mode === 'play' ? section()?.ambience ?? stage.ambience : null);
  music(S.mode === 'play' ? (S.boss ? 'boss' : 'stage') : S.mode === 'clear' ? 'clear' : S.mode === 'over' ? null : 'title');
  const dt = Math.min(tk.deltaMS / 1000, 1 / 20);
  readPad(dt);
  if (S.mode === 'title' || !$('forge').hidden) drawCards(dt);
  if (net.role === 'guest') guestFrame(dt);
  else if (S.mode !== 'title' && !S.paused) { const k = S.slow > 0 ? 0.3 : 1; if (S.slow > 0) S.slow -= dt; acc += dt * k; while (acc >= 1 / 120) { update(1 / 120); acc -= 1 / 120; } }
  if (net.role === 'host') hostSend(dt);
  drawPause();
  document.body.classList.toggle('playing', S.mode === 'play');
  $('hud').hidden = S.mode === 'title' || !player;
  render(dt);
  liftOntoFloor();
}

// ------------------------------------------------------------------ screen fit (phone first)
function fit() {
  const { width: nw, scale: s, up, down } = fitScreen();
  thumbs = document.body.classList.contains('touch') && !document.body.classList.contains('portrait') ? clamp(VW - 500, 0, 100) : 0;
  const res = Math.min(3, Math.max(1, Math.ceil(s * (window.devicePixelRatio || 1))));
  if (app.renderer.resolution !== res || nw !== VW || up !== UP || down !== DOWN) {
    VW = nw; UP = up; DOWN = down;
    app.renderer.resize(VW, VH + UP + DOWN, res);
    root.y = UP; dusk.y = Math.max(-UP, -140); dusk.visible = UP > 0;
    if (UP) BG.loadTall().then(setSky, () => {}); // without them the usual sky stays
    setSky();
    S.camX = camClamp(S.camX); if (S.lock !== null) S.lock = S.camX;
  }
}
removeEventListener('resize', fitScreen); // fit() takes over from the loading screen
addEventListener('resize', fit);
try { new ResizeObserver(fit).observe(document.documentElement); } catch {}
fit();
addEventListener('touchstart', () => setTimeout(fit, 0), { once: true, passive: true });
pickHero(HEROES.includes(save.hero) ? save.hero : 'vael'); pickStage(unfinished() ?? 0);
Promise.all([BG.loadBackdrops(), loadCast(['gnasher', 'hollow', 'ironjaw', 'warlord', 'reedshot', 'brack', 'bulwark', 'grell', 'priest', 'oathbound', 'cindral', 'mirejack', 'drowned', 'slagling', 'stoker', 'cinderguard', 'shade', 'hog']), ...HEROES.map((n) => loadLeft(SHEETS[n]))])
  .then(() => Promise.all(Object.values(SHEETS).map((sheet) => sheet.left ? null : loadLeft(sheet))))
  .then(() => {
    HTAGS = Object.keys(SHEETS.hog.anims);
    // Include boss-only animations after the common fighter tags.
    TAGS = [...new Set(KINDS.flatMap((kind) => Object.keys(SHEETS[kind].anims)))];
    window.loadError = false; document.body.classList.remove('loading', 'failed'); showStep('home');
    for (const url of [mapUpright, mapWide]) new Image().src = url; // ready before anyone gets there
    refreshNetUi();
    window.__game = debugGame;
  });

// ------------------------------------------------------------------ online co-op (see net.ts)
const KINDS = Object.keys(DEFS);
let HTAGS:string[] = [], TAGS:string[] = []; // filled once every sheet is loaded
const MODES = ['title', 'play', 'over', 'clear'];
let gLast:number[]|null = null; // host: last controller counters seen from the guest
let seat:string|null = null; // host: the peer playing hero 2
let benched:{hp:number;out:boolean}|null = null; // host: how hero 2 left, so coming back is no free heal
function dropMate(m: Fighter) {
  benched = { hp: m.hp / m.def.hp, out: m.out || m.hp <= 0 };
  m.releaseGrab(); m.dismount();
  for (const f of fighters) if (f.hexBy === m) f.hexBy = null;
  m.hp = 0; m.out = true; m.spr.visible = false; heroes.splice(heroes.indexOf(m), 1); m.hero = false; m.gone = true; m.state = 'dead';
  mate = null; gLast = null;
  if (S.boss) scaleBoss(S.boss);
  banner('PLAYER 2 LEFT', 2);
  // The one who stayed may already be down.
  if (S.mode === 'play' && heroes.every((h) => h.out)) gameOver();
}
function gameOver() {
  S.mode = 'over'; endTip(); sfx('over'); $('over').hidden = false; stageText();
  if (!inPit()) return;
  pitScore();
  $('overtext').textContent = `${heldText(S.wave)} Your best is ${record(emberPit.id).reached}.`;
}
const heldText = (n: number) => `You held ${n} ${n === 1 ? 'wave' : 'waves'}.`;
// One seat: whoever holds it keeps it, and the game is off the open list while it is taken.
function seated() {
  const joined = netPeers().filter((p) => p.presence && p.presence.j && Array.isArray(p.presence.i));
  const gp = joined.find((p) => p.peer === seat) ?? joined[0];
  seat = gp?.peer ?? null; advertise(!gp, S.hero);
  return gp;
}
// host, every tick: the guest drops in, plays, or leaves
function hostNet() {
  const gp = seated();
  if (!gp) { if (mate) dropMate(mate); return; }
  const i = gp.presence.i!.map((v) => Number(v) || 0);
  if (!mate) {
    if (S.mode !== 'play' || !player) { gLast = i; return; }
    mate = addHero(String(gp.presence.hero), clamp(player.x - 30, S.camX + 30, arenaR() - 30), clamp(player.y + 10, TOP, BOT), readLevels(gp.presence.u));
    if (!benched) S.shards = Math.min(4, S.shards + (mate.def.startShards || 1) - 1); // shards are shared, and so is a head start
    respawn(mate); gLast = i; sfx('go');
    if (benched?.out && S.lives > 0) S.lives--;
    else if (benched?.out) { mate.hp = 0; mate.out = true; mate.state = 'dead'; mate.spr.visible = false; }
    else if (benched) mate.hp = Math.max(1, Math.round(benched.hp * mate.def.hp));
    benched = null;
    if (S.boss) scaleBoss(S.boss);
    banner('PLAYER 2 JOINS', 2);
    return;
  }
  const g = gLast || i;
  mate.mv = { mx: clamp(Math.sign(i[0]), -1, 1), my: clamp(Math.sign(i[1]), -1, 1), run: !!i[2], hold: !!i[3] };
  if (i[4] !== g[4]) mate.buf.atk = 0.15;
  if (i[5] !== g[5]) mate.buf.jump = 0.15;
  if (i[6] !== g[6]) mate.buf.magic = 0.15;
  if (i[7] !== g[7] && S.mode !== 'title') menuConfirm();
  gLast = i;
}
const fl = (f:Fighter) => (f.spr.visible ? 1 : 0) | (f.flashT > 0.05 ? 2 : f.flashT > 0 ? 4 : 0) | (f.inv > 0 && f.team === 0 && f.state !== 'magic' ? 8 : 0) | (f.state === 'charge' ? 16 : 0) | (f.charged ? 32 : 0) |
  (f.warn > 0 ? 64 : 0) | (f.enraged ? 128 : 0) | (f.mount ? 256 : 0) | (['grab', 'knee'].includes(f.state) ? 512 : 0) | (f.team ? 1024 : 0) | (f.state === 'dead' ? 2048 : 0) | (f.state === 'held' ? 4096 : 0) |
  (f.stunT > 0 ? 8192 : 0) | (f.hexT > 0 || f.slowT > 0 ? 16384 : 0) | (f.armorT > 0 ? 32768 : 0) | (f.state === 'draw' ? 65536 : 0) | (f.def.shield && !f.guarding ? 131072 : 0) | (f.crack > 0 ? 262144 : 0) | (f.ward > 0 ? 524288 : 0) |
  (f.lit > 0 ? 1048576 : 0) | (f.state === 'couch' ? 2097152 : 0) | (f.state === 'gone' ? 4194304 : 0) | (f.state === 'fade' ? 8388608 : 0);
let sendT = 0, snapN = 0;
function hostSend(dt: number) {
  sendT -= dt; if (sendT > 0) return;
  sendT = S.mode === 'play' ? 0.05 : 0.25;
  seated();
  const m = S.mark;
  netSend({ s: {
    cargo: packCargo(cargo),
    st: ROADS.indexOf(stage), ar: arrows.map((a) => [r1(a.x), r1(a.y), a.dir, r1(a.left)]), vt: forgeVents.map((v) => r1(v.t * 10)), lp: hung.map((l) => r1(l.t * 20)), hm: forging.map((h) => r1(h.t * 20)), hd: herd && herd.t >= 0 ? [r1(herd.t * 20), herd.pass % 2] : 0,
    se: S.section, dw: S.dawn ? 1 : 0, rg: S.rings.map((r) => [r1(r.x), r1(r.y), r1(r.t * 100), ...(r.from ? [r1(r.from.x), r1(r.from.y)] : [])]), pr: fighters.filter((f) => f.state === 'chant' && f.prayer).map((f) => [f.id, f.prayer!.id]),
    n: ++snapN, c: r1(S.camX), m: MODES.indexOf(S.mode), sc: S.score, l: S.lives, sh: S.shards, go: S.goT > 0 ? 1 : 0, pz: S.paused ? 1 : 0, w: VW,
    b: S.boss ? S.boss.id : 0,
    mk: m ? [m.kind === 'ring' ? 0 : 1, r1(m.follow ? m.follow.x : m.x), r1(m.follow ? m.follow.y : m.y), m.rx || 0, m.dir || 0] : 0,
    f: S.mode === 'title' ? [] : fighters.map((f) => [f.id, KINDS.indexOf(f.kind), r1(f.drawX), r1(f.y), r1(f.z), f.face, TAGS.indexOf(f.tag), f.spr.currentFrame, clamp(r1((100 * f.hp) / f.def.hp), 0, 100), fl(f), f.state === 'charge' ? r1(f.t * 20) : 0]),
    h: hogs.map((h) => [h.id, r1(h.x), r1(h.y), h.face, HTAGS.indexOf(h.tag), h.spr.currentFrame, h.rider?.id ?? 0]),
    it: items.map((i) => [i.id, i.kind === 'shard' ? 0 : 1, r1(i.x), r1(i.y), r1(i.z), i.t > 14 ? 1 : 0]),
    ...(S.mode === 'clear' ? { rs: [result.rank, Math.round(run.time), run.falls, result.renown] } : {}),
    wv: S.wave, cb: S.hits, e: evq, p: [player ? player.id : 0, mate ? mate.id : 0],
  } });
}

// guest: no simulation. Send the controller, mirror the host's snapshot, replay its effects.
const gIn = [0, 0, 0, 0, 0, 0, 0, 0];
const mir = new Map<number,Fighter>(), mirH = new Map<number,Hog>(), mirI = new Map<number,PickupArt>();
let hostView:{c:number;w:number}|null = null;
let gSeq = 0, gN = -1, gHostSeen = 0, gMode = -1;
function playEv(e: ReplayEvent) {
  if (e[1] === 's') playSfx(e[2]);
  else if (e[1] === 'f') { if (SHEETS[e[5]] && SHEETS[e[5]].anims[e[2]]) fx(e[2], e[3], e[4], { sheet: e[5], front: !!e[6], scale: e[7] }); }
  else if (e[1] === 'k') shake(e[2]);
  else if (e[1] === 'd') debris(e[2], e[3], e[4], e[5]);
  else if (e[1] === 'w') plunge(e[2], e[3]);
  else if (e[1] === 'i') burst(e[2], e[3], e[4], e[5], e[6], e[7], e[8]);
  else if (e[1] === 'b') banner(String(e[2]), e[3]);
  else if (e[1] === 'z') { S.zoom = e[2]; S.zoomAt = [e[3], e[4]]; }
  else if (e[1] === 'fl') { flash.tint = e[2]; S.flashA = Math.max(S.flashA || 0, e[3]); }
  else if (e[1] === 'ln') zap(e[2], e[3], e[4], e[5], e[6]);
}
function guestReset() {
  cargo = containers(stage.cargo);
  for (const f of mir.values()) f.destroy(); mir.clear(); fighters.length = 0;
  for (const h of mirH.values()) { h.destroy(); } mirH.clear(); hogs.length = 0;
  for (const it of mirI.values()) removePickup(it); mirI.clear();
  player = null; mate = null; S.boss = null; S.mark = null; herd = null; arrows.length = 0;
}
// The guest shares the host's rank and is paid the same renown for it.
function guestResult(rs: Snapshot['rs'], played: boolean) {
  const [rank, sec, falls, renown] = rs ?? ['', 0, 0, 0];
  $('rank').textContent = rank; if (rs) drawStats(sec, falls); else $('stats').textContent = ''; $('earned').textContent = rs && played ? `+${renown} RENOWN FOR UPGRADES` : '';
  if (renown && played) { save.renown += Math.min(6, renown); writeSave(); drawTitle(); }
}
function guestApply(s: Snapshot) {
  if (s.n === gN) return; gN = s.n;
  if (s.st !== ROADS.indexOf(stage) && ROADS[s.st]) { guestReset(); S.section = s.se; S.dawn = !!s.dw; loadStage(s.st); setScenery(); }
  if (s.se !== S.section || !!s.dw !== S.dawn) { if (s.se !== S.section) S.fade = 1; S.section = s.se; S.dawn = !!s.dw; setScenery(); S.camX = camClamp(s.c + (s.w - VW) / 2); }
  if (s.n < 3 || gMode !== s.m) {
    // the host changed screens
    if (s.m === 0 || gMode === 0 || gMode === -1) guestReset();
    const played = gMode === 1; // only someone who was in the fight is paid for it
    gMode = s.m; S.mode = MODES[s.m] || 'title';
    $('title').hidden = S.mode !== 'title'; $('over').hidden = S.mode !== 'over'; $('clear').hidden = S.mode !== 'clear';
    if (S.mode !== 'play') guestMenu = false;
    if (S.mode === 'clear') { guestResult(s.rs, played); $('finalscore').textContent = String(s.sc).padStart(7, '0'); $('msg').hidden = true; }
    if (S.mode === 'over' && inPit()) $('overtext').textContent = heldText(s.wv);
    if (S.mode !== 'play') $('bossbar').hidden = true;
    refreshNetUi();
  }
  hostView = s;
  S.camT = s.c + (s.w - VW) / 2; S.score = s.sc; S.lives = s.l; S.shards = s.sh; S.goT = s.go ? 1 : 0; S.paused = !!s.pz; S.hits = s.cb ?? 0;
  if (s.cargo) readCargo(cargo,s.cargo);
  S.mark = s.mk ? { kind: s.mk[0] ? 'lane' : 'ring', x: s.mk[1], y: s.mk[2], rx: s.mk[3], dir: s.mk[4], t: S.mark ? S.mark.t : 0 } : null;
  herd = s.hd ? { t: s.hd[0] / 20, pass: s.hd[1] } : null;
  const seen = new Set();
  for (const a of s.f || []) {
    const [id, k, x, y, z, face, tg, fr, hp, flg, ct] = a;
    let f = mir.get(id);
    if (!f) {
      if (!KINDS[k] || !SHEETS[KINDS[k]]) continue;
      f = new Fighter(KINDS[k], x, y, flg & 1024 ? 1 : 0); f.id = id; f.x = x; f.y = y; f.z = z; mir.set(id, f); fighters.push(f);
    }
    seen.add(id);
    f.tx = x; f.ty = y; f.tz = z; if (Math.abs(f.x - x) > 48 || Math.abs(f.y - y) > 30) { f.x = x; f.y = y; f.z = z; }
    f.face = face; f.show(TAGS[tg] || 'idle', fr); f.hp = (hp / 100) * f.def.hp;
    f.spr.visible = !!(flg & 1); f.flashT = flg & 2 ? 0.1 : flg & 4 ? 0.03 : 0; f.inv = flg & 8 ? (S.time % 1) + 0.1 : 0;
    f.state = flg & 16 ? 'charge' : flg & 2048 ? 'dead' : flg & 512 ? 'grab' : flg & 4096 ? 'held' : flg & 65536 ? 'draw' : flg & 2097152 ? 'couch' : flg & 4194304 ? 'gone' : flg & 8388608 ? 'fade' : 'idle';
    f.t = flg & 16 ? ct / 20 : 0; f.charged = !!(flg & 32); f.chargedAt = 0; f.warn = flg & 64 ? 1 : 0; f.enraged = !!(flg & 128); f.mount = null; f.stunT = flg & 8192 ? 1 : 0; f.hexT = flg & 16384 ? 1 : 0; f.armorT = flg & 32768 ? 5 : 0; f.open = flg & 131072 ? 1 : 0; f.crack = flg & 262144 ? 2 : 0; f.ward = flg & 524288 ? 1 : 0; f.lit = flg & 1048576 ? 1 : 0; if (f.state === 'fade') f.t = VEIL.fade / 2;
  }
  for (const [id, f] of mir) if (!seen.has(id)) { f.destroy(); mir.delete(id); fighters.splice(fighters.indexOf(f), 1); }
  for (const [id, to] of s.pr || []) { const f = mir.get(id); if (f) { f.state = 'chant'; f.prayer = mir.get(to) ?? null; } }
  const seenH = new Set();
  for (const [id, x, y, face, tg, fr, riderId] of s.h || []) {
    let h = mirH.get(id);
    if (!h) { h = new Hog(x, y); h.id = id; mirH.set(id, h); hogs.push(h); }
    seenH.add(id); h.tx = x; h.ty = y; if (Math.abs(h.x - x) > 48) { h.x = x; h.y = y; } h.face = face;
    h.rider = mir.get(riderId) || null;
    if(h.rider)h.rider.mount=h;
    const tag = HTAGS[tg] || 'idle'; if (h.tag !== tag) { h.tag = tag; h.spr.textures = h.sheet.anims[tag]; } h.spr.gotoAndStop(Math.min(fr, h.spr.totalFrames - 1));
  }
  for (const [id, h] of mirH) if (!seenH.has(id)) { h.destroy(); mirH.delete(id); hogs.splice(hogs.indexOf(h), 1); }
  arrows.length = 0;
  for (const [x, y, dir, left] of s.ar || []) arrows.push({ x, y, dir, left, dmg: 0, team: 1 });
  S.rings = (s.rg || []).map(([x, y, t, fx, fy]) => ({ x, y, t: t / 100, from: fx === undefined ? undefined : { x: fx, y: fy } }));
  s.vt?.forEach((t, i) => { if (forgeVents[i]) forgeVents[i].t = t / 10; });
  s.hm?.forEach((t, i) => { if (forging[i]) forging[i].t = t / 20; });
  s.lp?.forEach((t, i) => { if (hung[i]) hung[i].t = t / 20; });
  const seenI = new Set();
  for (const [id, k, x, y, z, blink] of s.it || []) {
    let it = mirI.get(id);
    if (!it) { it = pickupArt(!!k); mirI.set(id, it); }
    seenI.add(id);
    placePickup(it, x, y, z, !blink || Math.floor(S.time*10)%2===0);
  }
  for (const [id, it] of mirI) if (!seenI.has(id)) { removePickup(it); mirI.delete(id); }
  player = mir.get(s.p[1]) || null; mate = mir.get(s.p[0]) || null;
  if (player && $('hudname').textContent !== player.def.name) $('hudname').textContent = player.def.name ?? '';
  const boss = s.b ? mir.get(s.b) : null;
  if (boss && !S.boss) { $('bossbar').hidden = false; $('bossname').textContent = boss.def.name ?? ''; }
  if (!boss && S.boss) $('bossbar').hidden = true;
  S.boss = boss || null;
  for (const e of s.e || []) if (e[0] > gSeq) { gSeq = e[0]; playEv(e); }
}
function guestFrame(dt: number) {
  S.time += dt;
  // controller: stick/keys as state, button presses as counters so none is lost
  const m = readMove();
  gIn[0] = m.mx; gIn[1] = m.my; gIn[2] = m.run ? 1 : 0; gIn[3] = attackHeld() ? 1 : 0;
  if (input.atk) gIn[4]++; if (input.jump) gIn[5]++; if (input.magic) gIn[6]++;
  input.atk = input.jump = input.magic = false;
  netSend({ i: gIn.slice() });
  const hp = netPeers().find((p) => p.presence && p.presence.s);
  if (hp?.presence.s) { gHostSeen = S.time; guestApply(hp.presence.s); }
  else if (gHostSeen && S.time - gHostSeen > 4) { quitNet('THE HOST LEFT THE GAME'); return; }
  const k = Math.min(1, dt * 22);
  for (const f of mir.values()) { f.x += (f.tx - f.x) * k; f.y += (f.ty - f.y) * k; f.z += (f.tz - f.z) * k; }
  for (const h of mirH.values()) {
    h.x += (h.tx - h.x) * k; h.y += (h.ty - h.y) * k;
    h.syncRider();
  }
  for (const it of mirI.values()) tickSprite(it.spr, dt);
  for (const a of arrows) { a.x += a.dir * ARROW.speed * dt; a.left -= ARROW.speed * dt; }
  // A narrower screen follows its own hero around the part the host sees.
  if (hostView && player && VW < hostView.w) S.camT = clamp(player.x - VW / 2, hostView.c, hostView.c + hostView.w - VW);
  // The same strip is kept clear of the buttons on this phone.
  if (thumbs && player && S.camT !== undefined) S.camT = Math.max(S.camT, player.x - (VW - thumbs - 18));
  if (S.camT !== undefined) S.camX += (camClamp(S.camT) - S.camX) * Math.min(1, dt * 14);
  updateFx(dt);
}
function quitNet(msg?: string) {
  const was = net.role;
  leaveGame();
  if (was === 'guest') { guestMenu = false; drawTitle(); guestReset(); Object.assign(S, { section: 0, dawn: false, fade: 0, leave: 0, rings: [] }); setScenery(); gSeq = 0; gN = -1; gHostSeen = 0; gMode = -1; S.mode = 'title'; S.paused = false; $('title').hidden = false; $('over').hidden = true; $('clear').hidden = true; $('bossbar').hidden = true; }
  refreshNetUi(msg);
}
let netNote = '', netNoteUntil = 0; // a message for the player outlives the one-second refresh
function refreshNetUi(msg?: string) {
  if (msg) { netNote = msg; netNoteUntil = performance.now() + 6000; }
  else if (performance.now() < netNoteUntil && !net.role) msg = netNote;
  const row = $('netrow'); if (!row) return;
  row.hidden=!net.ready && !msg;
  $('hostbtn').hidden = !net.ready || !!net.role;
  $('leavebtn').hidden = !net.role;
  $('choose').hidden = net.role === 'guest'; // the host picks the stage and starts
  const jl = $('joinlist'), hosts = JSON.stringify([net.ready, net.role, net.hosts.slice(0, 3).map((h) => [h.code, h.hero])]);
  // Rebuild only on a change, or a tap that lands during the rebuild is lost.
  if (jl.dataset.hosts !== hosts) jl.innerHTML = '';
  if (jl.dataset.hosts !== hosts && net.ready && !net.role) for (const h of net.hosts.slice(0, 3)) {
    const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'JOIN ' + h.code.toUpperCase() + (DEFS[h.hero] && DEFS[h.hero].name ? ' (' + DEFS[h.hero].name!.toUpperCase() + ')' : '');
    b.addEventListener('click', async () => { unlock(); b.disabled = true; if (!(await joinGame(h.code, S.hero, levels(S.hero)))) refreshNetUi('COULD NOT JOIN'); });
    jl.appendChild(b);
  }
  jl.dataset.hosts = hosts;
  const p2 = net.role === 'host' && netPeers().find((p) => p.presence && p.presence.j);
  $('netmsg').textContent = msg || (!net.ready ? ''
    : net.role === 'host' ? 'HOSTING GAME ' + net.code!.toUpperCase() + (p2 ? '. PLAYER 2 IS IN' : '. WAITING FOR PLAYER 2')
    : net.role === 'guest' ? 'JOINED GAME ' + net.code!.toUpperCase() + '. PICK A HERO, THE HOST STARTS'
    : net.hosts.length ? 'A FRIEND IS HOSTING' : 'ONLINE CO-OP: ONE PLAYER HOSTS, THE OTHER JOINS');
}
$('hostbtn').addEventListener('click', async () => { unlock(); if (!(await hostGame(S.hero))) refreshNetUi('COULD NOT HOST'); });
$('leavebtn').addEventListener('click', () => { unlock(); quitNet(); });
setInterval(() => { if (S.mode === 'title') refreshNetUi(); }, 1000);
initNet(() => refreshNetUi());

// ------------------------------------------------------------------ debug hooks
function downloadSheet(name: string) {
  const sh = SHEETS[name];
  const a = document.createElement('a');
  const source = Object.values(sh.anims)[0][0].texture.source, copy = document.createElement('canvas');
  copy.width = source.width; copy.height = source.height; copy.getContext('2d')!.drawImage(source.resource, 0, 0);
  a.href = copy.toDataURL('image/png'); a.download = `${name}.png`; a.click();
  const b = document.createElement('a');
  b.href = URL.createObjectURL(new Blob([JSON.stringify(sh.json, null, 1)], { type: 'application/json' })); b.download = `${name}.json`; b.click();
}
const debugGame = {
  S, fighters, hogs, items, fxs, get cargo(){ return cargo; }, get herd(){ return herd; }, SHEETS, heroes, bolts, net, get player() { return player; }, get mate() { return mate; },
  start: (h = 'vael', n = 0) => { S.hero = h; pickStage(n); startGame(); },
  get stage() { return stage; }, arrows, get vents() { return forgeVents; }, waters, get lamps() { return hung; }, get hammers() { return forging; },
  sim(sec:number, inputFn?:(buttons:typeof input,keys:Record<string,boolean>,time:number)=>void) { setBackDown(); for (let t = 0; t < sec; t += 1 / 120) { if (inputFn) inputFn(input, keys, t); update(1 / 120); } render(0); },
  spawn, boxes: (v = true) => (showBoxes = v), exportSheet: downloadSheet,
  warp(x:number) { if(!player)return; player.x = x; S.section = Math.max(0, stage.sections?.findIndex((s) => x < s.to) ?? 0); setScenery(); S.camX = camClamp(x - VW * 0.42); while (WAVES[S.wave] && WAVES[S.wave].at < x - 1) S.wave++; },
  god() { if(!player)return; player.def = { ...player.def, hp: 99999 }; player.hp = 99999; },
};

declare global { interface Window { __game:typeof debugGame; loadError?:boolean } }
