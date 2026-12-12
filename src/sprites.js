import vaelArt from './art/vael.json';
import vaelPng from './art/vael.png';
// Procedural placeholder art, packed as REAL sprite sheets.
//
// Every character is drawn as a little puppet (hip, torso, head, two arms, two legs, weapon)
// posed frame by frame. Each sheet is exported exactly the way Aseprite exports one with
// "JSON Hash", "Tags" and "Slices" switched on:
//   frames{}          one rect + duration (ms) per frame
//   meta.frameTags[]  one tag per animation (idle, walk, atk1 ...)
//   meta.slices[]     per-frame boxes: "hurt" (can be hit), "hit" (deals damage),
//                     "origin" (pivot = the feet), "seat" (rider hip, ride frames only)
// The game only ever reads that PNG + JSON pair, so hand-drawn sheets drop straight in.
import { Assets, Spritesheet, Texture } from 'pixi.js';

import { Grid, K, M, add, box, dn, kb, kp, ramp, shade } from './grid.js';
import { CHARS, humanFrames } from './puppet.js';
export { CHARS };

// ------------------------------------------------------------------------- the boar mount
export const HOG = { W: 84, H: 56 };
function drawHog(f) {
  const { W, H } = HOG;
  const g = new Grid(W, H);
  const gy = H - M;
  const cx = W / 2 - 4 + (f.x || 0), cy = gy - 15 + (f.y || 0) - (f.bob || 0);
  const hide = '#7a4e38', belly = '#a87a58', brist = '#3e2620', hoof = '#2a1a16';
  const legX = [-14, -7, 8, 14], ph = f.legs || [0, 0, 0, 0];
  const legDraw = (i, dim) => {
    const lx = legX[i], a = ph[i], top = [cx + lx, cy + 4], knee = add([cx + lx, cy + 9], dn(a), 1), foot = add(knee, dn(a * 0.6), 6);
    g.capsule(top, knee, 3, 2.2, ramp(hide, dim)); g.capsule(knee, foot, 2, 1.6, ramp(hide, dim)); g.capsule(foot, add(foot, [1.5, 0.5]), 1.6, 1.4, ramp(hoof, dim));
  };
  legDraw(0, 0.68); legDraw(2, 0.68);
  g.capsule([cx - 18, cy - 3], [cx - 23, cy + 1], 0.8, 0.5, ramp(hide)); // tail
  g.blob([cx, cy], 19, 11, ramp(hide));
  g.blob([cx + 2, cy + 6], 14, 4, ramp(belly), false);
  for (let i = -16; i <= 12; i += 2.5) g.capsule([cx + i, cy - 8 - Math.abs(i) * 0.05], [cx + i - 3, cy - 13 - ((i * 7 + 40) % 4)], 1, 0.3, ramp(brist));
  // saddle and strap
  g.capsule([cx - 3, cy - 8], [cx - 3, cy + 5], 0.7, 0.7, ramp('#3a2a1c'));
  g.poly([[cx - 9, cy - 13], [cx + 6, cy - 13], [cx + 5, cy - 8], [cx - 8, cy - 8]], ramp('#8a2a2a'));
  g.stroke([cx - 8, cy - 9], [cx + 5, cy - 9], '#d8a84a', 2);
  legDraw(1, 1); legDraw(3, 1);
  const hx = cx + 21 + (f.hx || 0), hy = cy - 1 + (f.hy || 0);
  g.capsule([cx + 12, cy - 2], [hx, hy], 9, 7.5, ramp(hide));
  g.capsule([hx + 3, hy + 2], [hx + 8, hy + 3.5], 4, 3.4, ramp('#b88270'));
  g.poly([[hx - 4, hy - 5], [hx - 8, hy - 12], [hx - 1, hy - 7]], ramp(hide));
  g.capsule([hx + 6, hy + 5], [hx + 9.5, hy - 2.5], 1, 0.35, ramp('#f2ead6'));
  g.outline();
  g.dot(hx + 2, hy - 2.5, '#ff4a2a', 2); g.dot(hx + 10, hy + 3, '#2a1010', 2);
  const hurt = box(cx - 20, cy - 12, cx + 30, gy);
  const hit = f.hit ? box(hx, hy - 8, hx + 14, hy + 8) : null;
  return { g, hurt: kb(hurt), hit: kb(hit), saddle: kb(box(cx - 1, cy - 13, cx, cy - 12)), pivot: kp({ x: Math.round(W / 2), y: gy }) };
}
function hogAnims() {
  const run = (i) => { const a = Math.sin((i / 4) * Math.PI * 2) * 35; return [a, -a, -a, a]; };
  return {
    idle: [0, 1].map((i) => ({ f: { bob: i, legs: [0, 0, 0, 0] }, d: 260 })),
    run: [0, 1, 2, 3].map((i) => ({ f: { bob: i % 2, legs: run(i) }, d: 80 })),
    gore: [
      { f: { x: -3, hx: -2, hy: 2, legs: [-20, -20, 20, 20] }, d: 120 },
      { f: { x: 4, hx: 3, hy: 3, legs: [40, 30, -30, -30], hit: 1 }, d: 110 },
      { f: { x: 5, hx: 2, hy: -2, legs: [30, 30, -20, -20], hit: 1 }, d: 110 },
      { f: { legs: [0, 0, 0, 0] }, d: 120 },
    ],
    hurt: [{ f: { x: -2, hy: -3, legs: [-20, 10, -10, 20] }, d: 200 }],
  };
}

// ------------------------------------------------------------------------- effects
function fxFrames() {
  const F = [];
  const S = 32;
  const put = (tag, d, fn, pivot = { x: 16, y: 16 }) => { const g = new Grid(S, S); fn(g); F.push({ tag, d, g, pivot }); };
  for (let i = 0; i < 4; i++) put('spark', 40, (g) => {
    const r = [4, 8, 11, 12][i], w = [1.6, 1.2, 0.8, 0.5][i];
    for (let k = 0; k < 8; k++) { const a = k * 45 + 22; const q = dn(a); g.line(add([16, 16], q, r * (k % 2 ? 0.55 : 0.3)), add([16, 16], q, r * (k % 2 ? 0.75 : 1)), w, i < 2 ? '#fff6c8' : '#ffb84a'); }
    if (i < 2) g.disc([16, 16], 3 - i, '#ffffff');
  });
  for (let i = 0; i < 4; i++) put('dust', 70, (g) => {
    for (let k = 0; k < 5; k++) { const x = 16 + (k - 2) * (3 + i * 2), y = 26 - i * 2 - (k % 2) * 2; const r = 2 + i - (i > 2 ? 2 : 0); for (let j = -r; j <= r; j++) for (let q = -r; q <= r; q++) if (q * q + j * j <= r * r && ((q + j + i) & 1 || i < 2)) g.set(x + q, y + j, '#c6b09a'); }
  }, { x: 16, y: 29 });
  for (let i = 0; i < 6; i++) put('shard', 90, (g) => {
    const w = Math.abs(Math.cos((i / 6) * Math.PI)) * 5 + 1, y0 = 13 + Math.round(Math.sin((i / 6) * Math.PI * 2));
    for (let j = 0; j < 14; j++) { const hw = Math.round(w * (j < 5 ? j / 5 : (14 - j) / 9)); for (let q = -hw; q <= hw; q++) g.set(16 + q, y0 + j, q < 0 ? '#ff7a2a' : j < 6 ? '#ffe08a' : '#ffaa3a'); }
    g.outline('#3a1408');
  }, { x: 16, y: 29 });
  put('meat', 200, (g) => {
    g.ellipse(14, 22, 7, 5, (i, j) => (j < -2 ? '#e2894e' : '#b45a32'));
    g.line([20, 22], [26, 18], 1.2, '#f2ead6'); g.disc([26, 18], 1.6, '#f2ead6');
    g.outline('#2a1208');
  }, { x: 16, y: 29 });
  for (let i = 0; i < 3; i++) put('flame', 110, (g) => {
    for (let k = 0; k < 3; k++) { const x = 12 + k * 4 + (i === k ? 1 : 0), h = [10, 15, 9][(k + i) % 3]; g.line([x, 30], [x + (i - 1), 30 - h], 2.6 - k * 0.3, '#ff6a1a', 0.5); g.line([x, 30], [x + (i - 1) * 0.5, 30 - h * 0.6], 1.2, '#ffd25a', 0.3); }
  }, { x: 16, y: 30 });
  return { S, H: S, F };
}
function pillarFrames() {
  const F = [];
  const Wd = 32, Hd = 112, gy = Hd - M;
  const put = (tag, d, fn, hit) => { const g = new Grid(Wd, Hd); fn(g); F.push({ tag, d, g, pivot: { x: 16, y: gy }, hit }); };
  const fire = (g, top, bot, w, c = ['#fff0b0', '#ffb43a', '#e8461a']) => { for (let y = top; y <= bot; y++) { const t = (y - top) / Math.max(1, bot - top); const ww = w * (0.5 + t * 0.6) + Math.sin(y * 0.7) * 1.2; for (let x = -ww; x <= ww; x++) g.set(16 + x, y, Math.abs(x) < ww * 0.4 ? c[0] : Math.abs(x) < ww * 0.75 ? c[1] : c[2]); } };
  // hex: the same pillar in witch-light violet
  const HX = ['#f6e6ff', '#c07aff', '#6a2ab8'];
  put('hex', 50, (g) => fire(g, 0, 30, 5, HX));
  put('hex', 50, (g) => fire(g, 10, 70, 7, HX));
  put('hex', 70, (g) => { fire(g, 20, gy, 9, HX); g.ellipse(16, gy - 2, 14, 4, '#e0b0ff'); }, true);
  put('hex', 80, (g) => { fire(g, 50, gy, 11, HX); g.ellipse(16, gy - 3, 15, 6, '#a05aff'); }, true);
  put('hex', 80, (g) => { fire(g, 76, gy, 8, HX); });
  put('hex', 80, (g) => { fire(g, 94, gy, 5, HX); });
  // bolt: a jagged lightning strike from the sky
  const bolt = (g, seed, w, cols) => { let x = 16 + Math.sin(seed) * 5; for (let y = 0; y < gy; y += 6) { const nx = 16 + Math.sin(seed + y * 0.37) * 8; g.line([x, y], [nx, Math.min(gy, y + 6)], w, cols[1]); g.line([x, y], [nx, Math.min(gy, y + 6)], w * 0.45, cols[0]); x = nx; } };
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
  [6, 22, 38, 32, 18].forEach((h, i) => put('rock', i === 2 ? 90 : 70, (g) => {
    for (let k = -1; k <= 1; k++) { const hh = h - Math.abs(k) * h * 0.4; g.line([16 + k * 6, gy], [16 + k * 4, gy - hh], 4 - Math.abs(k), k ? '#7a6a5a' : '#9a8a76', 0.6); }
    g.line([13, gy - 2], [19, gy - h * 0.6], 0.6, '#c4b49a');
    g.outline('#1e1612');
  }, i >= 1 && i <= 3));
  return { S: Wd, H: Hd, F };
}

// ------------------------------------------------------------------------- packing
function pack(name, W, H, frames) {
  // frames: [{tag, d, g, hurt, hit, pivot, seat, saddle}]
  const cols = Math.min(8, frames.length), rows = Math.ceil(frames.length / cols);
  const cv = document.createElement('canvas');
  cv.width = cols * W; cv.height = rows * H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(cv.width, cv.height);
  const cache = {};
  const rgb = (h) => cache[h] || (cache[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const json = { frames: {}, meta: { app: 'emberwake procedural (Aseprite JSON Hash layout)', version: '1.0', image: `${name}.png`, format: 'RGBA8888', size: { w: cv.width, h: cv.height }, scale: '1', frameTags: [], slices: [] } };
  const slices = { hurt: [], hit: [], origin: [], seat: [] };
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
    if (f.seat || f.saddle) slices.seat.push({ frame: i, bounds: f.seat || f.saddle });
  });
  ctx.putImageData(img, 0, 0);
  let from = 0;
  frames.forEach((f, i) => { if (i === frames.length - 1 || frames[i + 1].tag !== f.tag) { json.meta.frameTags.push({ name: f.tag, from, to: i, direction: 'forward', color: '#000000ff' }); from = i + 1; } });
  const colors = { hurt: '#3a8affff', hit: '#ff3a3aff', origin: '#ffffffff', seat: '#3aff8aff' };
  for (const k in slices) if (slices[k].length) json.meta.slices.push({ name: k, color: colors[k], keys: slices[k] });
  return { canvas: cv, json };
}

export function generateSheet(name) {
  if (CHARS[name]) {
    const S = CHARS[name];
    return pack(name, Math.round(S.W * K), Math.round(S.H * K), humanFrames(S));
  }
  if (name === 'hog') {
    const A = hogAnims(), frames = [];
    for (const tag in A) A[tag].forEach((fr) => { const r = drawHog(fr.f); frames.push({ tag, d: fr.d, ...r }); });
    return pack(name, Math.round(HOG.W * K), Math.round(HOG.H * K), frames);
  }
  const src = name === 'fx' ? fxFrames() : pillarFrames();
  return pack(name, Math.round(src.S * K), Math.round(src.H * K), src.F.map((f) => ({ ...f, pivot: kp(f.pivot), hit: f.hit ? kb(box(4, 0, 28, src.H)) : null })));
}

// ------------------------------------------------------------------------- loading
// A loaded sheet: { anims: {tag: FrameObject[]}, boxes: {tag: [{hurt, hit, seat}]}, frameW, frameH }
// Boxes are stored relative to each frame's pivot (the feet), so flipping is just x -> -x.
// drawn sheets that replace the generated placeholder (built by tools/codex_import.py)
const ART = { vael: { json: vaelArt, url: vaelPng } };
export async function loadSheet(name) {
  let json, texture;
  if (import.meta.env.DEV) {
    // drop public/assets/<name>.json + .png in (exported from Aseprite) to replace the placeholder
    try {
      const res = await fetch(`assets/${name}.json`);
      if (res.ok && res.headers.get('content-type')?.includes('json')) { json = await res.json(); texture = await Assets.load(`assets/${json.meta.image}`); }
    } catch {}
  }
  if (!json && ART[name]) {
    json = ART[name].json;
    const img = new Image(); img.src = ART[name].url; await img.decode();
    texture = Texture.from(img);
  }
  let canvas = null;
  if (!json) { const g = generateSheet(name); json = g.json; canvas = g.canvas; texture = Texture.from(g.canvas); }
  texture.source.scaleMode = 'nearest';
  const sheet = new Spritesheet(texture, json);
  await sheet.parse();
  const keys = Object.keys(json.frames);
  const sliceAt = (sname, i) => {
    const s = json.meta.slices?.find((q) => q.name === sname);
    if (!s) return null;
    let k = null;
    for (const key of s.keys) if (key.frame <= i) k = key; // Aseprite keys persist until the next key
    return k && k.bounds.w > 0 && k.bounds.h > 0 ? k : null;
  };
  const anims = {}, boxes = {};
  for (const tag of json.meta.frameTags) {
    anims[tag.name] = []; boxes[tag.name] = [];
    for (let i = tag.from; i <= tag.to; i++) {
      const fr = json.frames[keys[i]];
      const tex = sheet.textures[keys[i]];
      const o = sliceAt('origin', i);
      const px = o ? o.bounds.x + (o.pivot?.x || 0) : fr.sourceSize.w / 2, py = o ? o.bounds.y + (o.pivot?.y || 0) : fr.sourceSize.h - M;
      tex.defaultAnchor = { x: px / fr.sourceSize.w, y: py / fr.sourceSize.h };
      anims[tag.name].push({ texture: tex, time: fr.duration || 100 });
      const rel = (k) => (k ? { x: k.bounds.x - px, y: k.bounds.y - py, w: k.bounds.w, h: k.bounds.h } : null);
      boxes[tag.name].push({ hurt: rel(sliceAt('hurt', i)), hit: rel(sliceAt('hit', i)), seat: rel(sliceAt('seat', i)) });
    }
  }
  return { name, anims, boxes, json, canvas };
}
