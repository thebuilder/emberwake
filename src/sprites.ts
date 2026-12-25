import { Assets, Rectangle, Spritesheet, Texture } from 'pixi.js';

import type { SpritesheetData } from 'pixi.js';
import { loadImage } from './image.ts';
import { Grid, K, M, add, box, dn, kb, kp, ramp, shade } from './grid.ts';
import type { Rect, Point } from './grid.ts';

type Key = { frame:number; bounds:Rect; pivot?:Point };
type Slice = { name:string; color?:string; keys:Key[] };
interface Atlas {
  frames: Record<string,SpritesheetData['frames'][string] & { duration:number; sourceSize:{w:number;h:number} }>;
  meta: {
    app?:string; version?:string; image:string; format:string; size:{w:number;h:number}; scale:string;
    frameTags:{name:string; from:number; to:number; direction:string; color?:string}[];
    slices:Slice[]; facing?:number; shadows?:Rect[][]; gems?:Record<number,{x:number;h:number}>;
    gait?:Record<string,number>;
    beats?:Record<string,number[]>;
  };
}
interface ArtFrame {tag:string; d:number; g:Grid; pivot:Point; hit?:boolean}
type PackedFrame = Omit<ArtFrame,'hit'> & {hit:Rect|null;hurt?:Rect;seat?:Rect;saddle?:Rect};
interface FrameBoxes {
  hit:Rect|null; hurt:Rect|null; seat:Rect|null; rein:Rect|null;
  shadows?:Texture[]; gem?:{x:number;h:number};
}
export interface Sheet {
  name:string; json:Atlas; canvas:HTMLCanvasElement|null; left:Sheet|null;
  anims:Record<string,{texture:Texture;time:number}[]>; boxes:Record<string,FrameBoxes[]>;
}
// ------------------------------------------------------------------------- effects
function fxFrames() {
  const F:ArtFrame[] = [];
  const S = 32;
  const put = (tag:string, d:number, fn:(g:Grid)=>void, pivot = { x: 16, y: 16 }) => { const g = new Grid(S, S); fn(g); F.push({ tag, d, g, pivot }); };
  for (let i = 0; i < 4; i++) put('spark', 40, (g) => {
    const r = [4, 8, 11, 12][i], w = [1.6, 1.2, 0.8, 0.5][i];
    for (let k = 0; k < 8; k++) { const a = k * 45 + 22; const q = dn(a); g.line(add([16, 16], q, r * (k % 2 ? 0.55 : 0.3)), add([16, 16], q, r * (k % 2 ? 0.75 : 1)), w, i < 2 ? '#fff6c8' : '#ffb84a'); }
    if (i < 2) g.disc([16, 16], 3 - i, '#ffffff');
  });
  // An uneven cloud that spreads, lifts off the road and breaks up, lit from above.
  const puffs = [[-6, 0, 0.7], [-2, 2, 1], [2, 1, 1.15], [6, 0, 0.75], [0, 4, 0.7]];
  for (let i = 0; i < 5; i++) put('dust', 60, (g) => {
    const size = [2.4, 3.7, 3.5, 2.3, 1.1][i], spread = [0.6, 1, 1.35, 1.7, 1.95][i];
    for (const [color, lift, k] of [['#6f5d5b', 0, 1], ['#a28c7c', 0.9, 0.86], ['#c4ad98', 2, 0.5]] as const)
      puffs.forEach(([x, up, r], q) => {
        if (k === 0.5 && (q % 2 || i > 2)) return;
        g.disc([16 + x * spread, 27 - up * (0.6 + i * 0.45) - i * 0.6 - lift], size * r * k, color);
      });
  }, { x: 16, y: 29 });
  for (let i = 0; i < 6; i++) put('shard', 90, (g) => {
    const w = Math.abs(Math.cos((i / 6) * Math.PI)) * 5 + 1, y0 = 13 + Math.round(Math.sin((i / 6) * Math.PI * 2));
    for (let j = 0; j < 14; j++) { const hw = Math.round(w * (j < 5 ? j / 5 : (14 - j) / 9)); for (let q = -hw; q <= hw; q++) g.set(16 + q, y0 + j, q < 0 ? '#ff7a2a' : j < 6 ? '#ffe08a' : '#ffaa3a'); }
    g.outline('#3a1408');
  }, { x: 16, y: 29 });
  for (let i = 0; i < 3; i++) put('flame', 110, (g) => {
    for (let k = 0; k < 3; k++) { const x = 12 + k * 4 + (i === k ? 1 : 0), h = [10, 15, 9][(k + i) % 3]; g.line([x, 30], [x + (i - 1), 30 - h], 2.6 - k * 0.3, '#ff6a1a', 0.5); g.line([x, 30], [x + (i - 1) * 0.5, 30 - h * 0.6], 1.2, '#ffd25a', 0.3); }
  }, { x: 16, y: 30 });
  return { S, H: S, F };
}
function pillarFrames() {
  const F:ArtFrame[] = [];
  const Wd = 32, Hd = 112, gy = Hd - M;
  const put = (tag:string, d:number, fn:(g:Grid)=>void, hit=false) => { const g = new Grid(Wd, Hd); fn(g); F.push({ tag, d, g, pivot: { x: 16, y: gy }, hit }); };
  const fire = (g:Grid, top:number, bot:number, w:number, c = ['#fff0b0', '#ffb43a', '#e8461a']) => { for (let y = top; y <= bot; y++) { const t = (y - top) / Math.max(1, bot - top); const ww = w * (0.5 + t * 0.6) + Math.sin(y * 0.7) * 1.2; for (let x = -ww; x <= ww; x++) g.set(16 + x, y, Math.abs(x) < ww * 0.4 ? c[0] : Math.abs(x) < ww * 0.75 ? c[1] : c[2]); } };
  // hex: the same pillar in witch-light violet
  const HX = ['#f6e6ff', '#c07aff', '#6a2ab8'];
  put('hex', 50, (g) => fire(g, 0, 30, 5, HX));
  put('hex', 50, (g) => fire(g, 10, 70, 7, HX));
  put('hex', 70, (g) => { fire(g, 20, gy, 9, HX); g.ellipse(16, gy - 2, 14, 4, '#e0b0ff'); }, true);
  put('hex', 80, (g) => { fire(g, 50, gy, 11, HX); g.ellipse(16, gy - 3, 15, 6, '#a05aff'); }, true);
  put('hex', 80, (g) => { fire(g, 76, gy, 8, HX); });
  put('hex', 80, (g) => { fire(g, 94, gy, 5, HX); });
  // bolt: a jagged lightning strike from the sky
  const bolt = (g:Grid, seed:number, w:number, cols:string[]) => { let x = 16 + Math.sin(seed) * 5; for (let y = 0; y < gy; y += 6) { const nx = 16 + Math.sin(seed + y * 0.37) * 8; g.line([x, y], [nx, Math.min(gy, y + 6)], w, cols[1]); g.line([x, y], [nx, Math.min(gy, y + 6)], w * 0.45, cols[0]); x = nx; } };
  const BL = ['#ffffff', '#7ac8ff'];
  put('bolt', 45, (g) => bolt(g, 1, 0.7, BL));
  put('bolt', 60, (g) => { bolt(g, 2, 1.8, BL); g.ellipse(16, gy - 2, 13, 4, '#bfe6ff'); }, true);
  put('bolt', 60, (g) => { bolt(g, 3.3, 2.4, BL); g.ellipse(16, gy - 3, 15, 6, '#ffffff'); }, true);
  put('bolt', 70, (g) => { bolt(g, 4.1, 1.2, BL); g.ellipse(16, gy - 2, 11, 3, '#7ac8ff'); });
  put('bolt', 80, (g) => { bolt(g, 5.2, 0.6, ['#bfe6ff', '#3a7ad0']); });
  put('fire', 50, (g) => fire(g, 0, 30, 5));
  put('fire', 50, (g) => fire(g, 10, 70, 7));
  put('fire', 70, (g) => { fire(g, 20, gy, 9); g.ellipse(16, gy - 2, 14, 4, '#ffd25a'); }, true);
  put('fire', 80, (g) => { fire(g, 50, gy, 11); g.ellipse(16, gy - 3, 15, 6, '#ff8a2a'); }, true);
  put('fire', 80, (g) => { fire(g, 76, gy, 8); });
  put('fire', 80, (g) => { fire(g, 94, gy, 5); });
  // blaze: the same fire out of the ground, for grates and the queen's lane
  for (const [h, w, d] of [[34, 7, 50], [92, 9, 70], [70, 11, 80], [34, 8, 80], [14, 5, 80]]) put('blaze', d, (g) => { fire(g, gy - h, gy, w); g.ellipse(16, gy - 2, w + 5, 4, '#ffd25a'); }, h > 60);
  [6, 22, 38, 32, 18].forEach((h, i) => put('rock', i === 2 ? 90 : 70, (g) => {
    for (let k = -1; k <= 1; k++) { const hh = h - Math.abs(k) * h * 0.4; g.line([16 + k * 6, gy], [16 + k * 4, gy - hh], 4 - Math.abs(k), k ? '#7a6a5a' : '#9a8a76', 0.6); }
    g.line([13, gy - 2], [19, gy - h * 0.6], 0.6, '#c4b49a');
    g.outline('#1e1612');
  }, i >= 1 && i <= 3));
  return { S: Wd, H: Hd, F };
}

// ------------------------------------------------------------------------- packing
function pack(name:string, W:number, H:number, frames:PackedFrame[]) {
  // frames: [{tag, d, g, hurt, hit, pivot, seat, saddle}]
  const cols = Math.min(8, frames.length), rows = Math.ceil(frames.length / cols);
  const cv = document.createElement('canvas');
  cv.width = cols * W; cv.height = rows * H;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(cv.width, cv.height);
  const cache:Record<string,number[]> = {};
  const rgb = (h:string) => cache[h] || (cache[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const json:Atlas = { frames: {}, meta: { app: 'emberwake procedural (Aseprite JSON Hash layout)', version: '1.0', image: `${name}.png`, format: 'RGBA8888', size: { w: cv.width, h: cv.height }, scale: '1', frameTags: [], slices: [] } };
  const slices:Record<string,Key[]> = { hurt: [], hit: [], origin: [], seat: [] };
  frames.forEach((f, i) => {
    const fx = (i % cols) * W, fy = Math.floor(i / cols) * H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = f.g.c[y * W + x]; if (!c) continue;
      const o = ((fy + y) * cv.width + fx + x) * 4, v = rgb(c);
      img.data[o] = v[0]; img.data[o + 1] = v[1]; img.data[o + 2] = v[2]; img.data[o + 3] = 255;
    }
    json.frames[`${name} ${i}.aseprite`] = { frame: { x: fx, y: fy, w: W, h: H }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: W, h: H }, sourceSize: { w: W, h: H }, duration: Math.round(f.d) };
    const nil = { x: 0, y: 0, w: 0, h: 0 };
    slices.hurt.push({ frame: i, bounds: f.hurt || nil });
    slices.hit.push({ frame: i, bounds: f.hit || nil });
    slices.origin.push({ frame: i, bounds: { x: f.pivot.x, y: f.pivot.y, w: 1, h: 1 }, pivot: { x: 0, y: 0 } });
    if (f.seat || f.saddle) slices.seat.push({ frame: i, bounds: f.seat || f.saddle! });
  });
  ctx.putImageData(img, 0, 0);
  let from = 0;
  frames.forEach((f, i) => { if (i === frames.length - 1 || frames[i + 1].tag !== f.tag) { json.meta.frameTags.push({ name: f.tag, from, to: i, direction: 'forward', color: '#000000ff' }); from = i + 1; } });
  const colors:Record<string,string> = { hurt: '#3a8affff', hit: '#ff3a3aff', origin: '#ffffffff', seat: '#3aff8aff' };
  for (const k in slices) if (slices[k].length) json.meta.slices.push({ name: k, color: colors[k], keys: slices[k] });
  return { canvas: cv, json };
}

export function generateSheet(name:string) {
  const src = name === 'fx' ? fxFrames() : pillarFrames();
  return pack(name, Math.round(src.S * K), Math.round(src.H * K), src.F.map((f) => ({ ...f, pivot: kp(f.pivot), hit: f.hit ? kb(box(4, 0, 28, src.H)) : null })));
}

// ------------------------------------------------------------------------- loading
// A loaded sheet: { anims: {tag: FrameObject[]}, boxes: {tag: [{hurt, hit, seat}]}, frameW, frameH }
// Boxes are stored relative to each frame's pivot (the feet), so flipping is just x -> -x.
const art = import.meta.glob<Atlas>('./art/arcade/*.json',{eager:true,import:'default'});
const urls = import.meta.glob<string>('./art/arcade/*.png',{eager:true,import:'default'});
const ART = Object.fromEntries(Object.entries(art).map(([file,json]) => [
  file.split('/').pop()!.split('.')[0], {json,url:urls[file.replace('.json','.png')]}
]));
// The opposite profile is a separate sheet. The title only needs the first one.
export async function loadLeft(sheet:Sheet) {
  if (ART[sheet.name+'-left']) sheet.left = await loadSheet(sheet.name+'-left', false);
}
export async function loadSheet(name:string, includeCanvas = true): Promise<Sheet> {
  let json:Atlas|undefined, texture:Texture|undefined;
  if (import.meta.env.DEV) {
    // drop public/assets/<name>.json + .png in (exported from Aseprite) to replace the placeholder
    try {
      const res = await fetch(`assets/${name}.json`);
      if (res.ok && res.headers.get('content-type')?.includes('json')) { json = await res.json() as Atlas; texture = await Assets.load(`assets/${json.meta.image}`); }
    } catch {}
  }
  if (!json && ART[name]) {
    json = ART[name].json;
    texture = Texture.from(await loadImage(ART[name].url));
  }
  let canvas = null;
  if (texture && includeCanvas) {
    canvas=document.createElement('canvas');
    canvas.width=texture.width;canvas.height=texture.height;
    canvas.getContext('2d')!.drawImage(texture.source.resource,0,0);
  }
  if (!json) { const g = generateSheet(name); json = g.json; canvas = g.canvas; texture = Texture.from(g.canvas); }
  if(!texture) throw Error('Missing texture for '+name);
  texture.source.scaleMode = 'nearest';
  const keys = Object.keys(json.frames);
  const sliceAt = (sname:string, i:number):Key|null => {
    const s = json.meta.slices?.find((q) => q.name === sname);
    if (!s) return null;
    let k:Key|null = null;
    for (const key of s.keys) if (key.frame <= i) k = key; // Aseprite keys persist until the next key
    return k && k.bounds.w > 0 && k.bounds.h > 0 ? k : null;
  };
  // Keep the original pixel offsets for combat and saddle alignment.
  // Pixi needs the same anchors normalized to the frame size before parsing.
  const pivots:Point[] = [];
  const frames = Object.fromEntries(keys.map((name,i)=>{
    const fr=json.frames[name], o=sliceAt('origin',i);
    const {w,h}=fr.sourceSize;
    const px=o ? o.bounds.x+(o.pivot?.x||0) : w/2;
    const py=o ? o.bounds.y+(o.pivot?.y||0) : h-M;
    pivots.push({x:px,y:py});
    return [name,{...fr,anchor:{x:px/w,y:py/h}}];
  }));
  const sheet = new Spritesheet(texture, {frames,meta:{scale:json.meta.scale}});
  await sheet.parse();
  const anims:Sheet['anims'] = {}, boxes:Sheet['boxes'] = {}, masks=new Map<number,Texture>();
  for (const tag of json.meta.frameTags) {
    anims[tag.name] = []; boxes[tag.name] = [];
    for (let i = tag.from; i <= tag.to; i++) {
      const fr = json.frames[keys[i]];
      const tex = sheet.textures[keys[i]];
      const {x:px,y:py}=pivots[i];
      anims[tag.name].push({ texture: tex, time: fr.duration || 100 });
      // Gameplay measures forward from the pivot in either view. Points
      // (reins and hip) have no extent, unlike collision rectangles.
      const rel = (k:Key|null, point = false) => {
        if (!k) return null;
        const {x,y,w,h} = k.bounds;
        return { x: json.meta.facing === -1 ? px-x-(point?0:w) : x-px, y: y-py, w, h };
      };
      const shadows=json.meta.shadows?.[i].map(({x,y,w,h},side)=>{
        const id=y*texture.width+x;
        if(!masks.has(id))masks.set(id,new Texture({
          source:texture.source,frame:new Rectangle(x,y,w,h),
          defaultAnchor:{x:((side?fr.sourceSize.w-px:px)+3)/w,y:3/h},
        }));
        return masks.get(id)!;
      });
      boxes[tag.name].push({ shadows, hurt: rel(sliceAt('hurt', i)), hit: rel(sliceAt('hit', i)), seat: rel(sliceAt('seat', i), true), rein: rel(sliceAt('rein', i), true), gem: json.meta.gems?.[i] });
    }
  }
  return { name, anims, boxes, json, canvas, left: null };
}
