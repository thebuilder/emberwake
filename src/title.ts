// The title screen in motion: the wordmark catches fire as the game loads, clouds drift, embers rise and the
// heroes breathe. It starts before the game itself, which arrives through the import at the end, and it only
// reads what the page already shows: the loading bar, the body classes and the title's step.
import places from './art/title/title.json';
import uprightEmpty from './art/title/portrait-empty.webp';
import uprightCast from './art/title/portrait-cast.webp';
import wideEmpty from './art/title/landscape-empty.webp';
import wideCast from './art/title/landscape-cast.webp';
import uprightWord from './art/title/word-portrait.webp';
import uprightMap from './art/title/word-portrait-map.webp';
import wideWord from './art/title/word-landscape.webp';
import wideMap from './art/title/word-landscape-map.webp';

const title = document.getElementById('title')!, logo = document.getElementById('logo')!;
const bar = document.querySelector<HTMLElement>('#loadbar i')!;
const still = matchMedia('(prefers-reduced-motion: reduce)'), sideways = matchMedia('(min-aspect-ratio: 21/20)');
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true })! };
};
type Rgb = [number, number, number];
const loading = () => document.body.classList.contains('loading');

// ---- the wordmark. tools/atlas/wordmark.cjs carves it and maps every pixel: its light, its letter and its part.
const LETTERS = 9, FACE = 1, SIDE = 2;
type Word = { width: number; height: number; cold: Uint8ClampedArray; light: Uint8Array; letter: Uint8Array; part: Uint8Array; rise: Float32Array; owner: Uint8Array; left: number[]; right: number[]; top: number[]; foot: number[] };
const words = new Map<boolean, Word>(), board = canvasOf(1, 1);
const heat = new Float32Array(LETTERS); // of each letter: 0 is cold iron, 1 is burning, more is a flare
let word: Word | null = null, sparks: Spark[] = [], lit = 0, nextLight = 0.25;
type Spark = { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number };

const ramp = (stops: [number, Rgb][]) => Array.from({ length: 151 }, (_, i): Rgb => {
  const t = i / 100; let n = 1; while (n < stops.length - 1 && t > stops[n][0]) n++;
  const [a, from] = stops[n - 1], [b, to] = stops[n], k = clamp((t - a) / (b - a));
  return [0, 1, 2].map((c) => from[c] + (to[c] - from[c]) * k) as Rgb;
});
const pick = (shades: Rgb[], t: number) => shades[Math.round(clamp(t, 0, 1.5) * 100)];
const METAL = ramp([[0, [128, 34, 28]], [.22, [196, 62, 30]], [.42, [240, 118, 40]], [.62, [255, 176, 62]], [.82, [255, 221, 117]], [1.05, [255, 247, 206]], [1.5, [255, 255, 244]]]);
const EMBER = ramp([[0, [150, 40, 30]], [.45, [230, 80, 36]], [.75, [255, 170, 60]], [1.1, [255, 236, 160]], [1.5, [255, 255, 244]]]);
// A flame has a few flat colours, dark at its edge and pale at its root.
const FLAME: [number, Rgb][] = [[.78, [255, 226, 122]], [.56, [255, 170, 52]], [.36, [244, 104, 32]], [.2, [190, 48, 30]], [.1, [112, 24, 34]]];

// Between and behind the letters it burns darker, so the gold stands out.
const BACKDRAFT: [number, Rgb][] = [[.92, [240, 112, 36]], [.72, [204, 64, 30]], [.5, [152, 34, 30]], [.28, [98, 18, 34]]];

// Soft noise that repeats every 64 steps.
const GRAIN = Float32Array.from({ length: 4096 }, () => Math.random());
function noise(x: number, y: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = GRAIN[(y0 & 63) * 64 + (x0 & 63)], b = GRAIN[(y0 & 63) * 64 + (x0 + 1 & 63)], c = GRAIN[(y0 + 1 & 63) * 64 + (x0 & 63)], d = GRAIN[(y0 + 1 & 63) * 64 + (x0 + 1 & 63)];
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}
async function pixels(src: string) {
  const image = new Image(); image.src = src; await image.decode();
  const { ctx } = canvasOf(image.width, image.height); ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, image.width, image.height);
}
async function loadWord(wide: boolean) {
  const [cold, map] = await Promise.all((wide ? [wideWord, wideMap] : [uprightWord, uprightMap]).map(pixels));
  const { width, height } = cold, size = width * height;
  const w: Word = { width, height, cold: cold.data, light: new Uint8Array(size), letter: new Uint8Array(size), part: new Uint8Array(size), rise: new Float32Array(size).fill(999), owner: new Uint8Array(size), left: Array(LETTERS).fill(width), right: Array(LETTERS).fill(0), top: Array(LETTERS).fill(height), foot: Array(LETTERS).fill(0) };
  for (let i = 0; i < size; i++) { w.light[i] = map.data[i * 4]; w.letter[i] = map.data[i * 4 + 1]; w.part[i] = map.data[i * 4 + 2]; }
  // How far each place is above metal it could burn from. Sideways costs more, so a flame narrows as it climbs.
  for (let y = height - 1; y >= 0; y--) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (w.part[i] === FACE) {
      const n = w.letter[i] - 1; w.rise[i] = 0; w.owner[i] = n;
      w.left[n] = Math.min(w.left[n], x); w.right[n] = Math.max(w.right[n], x); w.top[n] = Math.min(w.top[n], y); w.foot[n] = Math.max(w.foot[n], y);
    } else if (y < height - 1) for (const [dx, cost] of [[0, 1], [-1, 2.2], [1, 2.2]]) {
      const j = i + width + dx;
      if (x + dx >= 0 && x + dx < width && w.rise[j] + cost < w.rise[i]) { w.rise[i] = w.rise[j] + cost; w.owner[i] = w.owner[j]; }
    }
  }
  words.set(wide, w);
}
function burst(n: number, count: number) {
  const w = word!;
  for (let k = 0; k < count; k++) sparks.push({
    x: w.left[n] + Math.random() * (w.right[n] - w.left[n]), y: w.top[n] + Math.random() * (w.foot[n] - w.top[n]) * 0.7, vx: (Math.random() - 0.45) * 60, vy: -24 - Math.random() * 62,
    life: 0.5 + Math.random() * 0.8, age: 0, size: Math.random() < 0.35 ? 2 : 1,
  });
}
const flare = (amount: number) => { for (let n = 0; n < lit; n++) { heat[n] += amount; burst(n, 5); } };

function drawWord(t: number, dt: number) {
  const w = words.get(sideways.matches); if (!w) return;
  const { canvas, ctx } = board, { width, height } = w;
  if (word !== w) { word = w; sparks = []; canvas.width = width; canvas.height = height; }
  // Letters light from the left as files arrive, never so fast that the eye misses it.
  const share = loading() ? Math.floor(clamp(parseFloat(bar.style.width) / 100 || 0) * (LETTERS - 1)) : LETTERS;
  if (still.matches) { lit = share; heat.fill(1, 0, lit); }
  else if (lit < share && t > nextLight) { heat[lit] = 1.6; burst(lit, 12); lit++; nextLight = t + 0.09; if (lit === LETTERS) flare(0.35); }
  for (let n = 0; n < lit; n++) heat[n] += (1 - heat[n]) * Math.min(1, dt * 2.6);

  const picture = ctx.createImageData(width, height), out = picture.data;
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    const part = w.part[i], j = i * 4;
    if (part) {
      const h = heat[w.letter[i] - 1], k = clamp(h), c = j;
      let r = w.cold[c], g = w.cold[c + 1], b = w.cold[c + 2];
      if (part === FACE) {
        // Heat wanders up through the metal. Before it catches, it only glows in the deepest cuts.
        const wander = noise(x * 0.045, y * 0.06 + t * 0.9), light = w.light[i] / 255;
        if (h > 0.02) { const hot = pick(METAL, 0.16 + Math.floor(light * 5) / 5 * 0.82 + (wander - 0.5) * 0.36 + (h - 1) * 0.55); r += (hot[0] - r) * k; g += (hot[1] - g) * k; b += (hot[2] - b) * k; }
        else if (light < 0.3 && wander > 0.6) { const c2 = (wander - 0.6) * 2.2; r += (214 - r) * c2; g += (60 - g) * c2; b += (30 - b) * c2; }
      } else if (part === SIDE) { const near = w.light[i] <= 120; r += ((near ? 176 : 104) - r) * k; g += ((near ? 52 : 24) - g) * k; b += ((near ? 28 : 28) - b) * k; }
      out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = 255;
      continue;
    }
    const rise = w.rise[i]; if (rise > 46) continue;
    const h = heat[w.owner[i]]; if (h < 0.3) continue;
    // Gusts set how tall the fire stands here; noise rushing upward tears it into tongues.
    const tall = (9 + 30 * noise(x * 0.035 + t * 0.35, t * 0.55) ** 1.4) * (0.55 + 0.45 * h);
    if (rise > tall * 1.35) continue;
    const bend = Math.sin(y * 0.09 + t * 3.1) * rise * 0.1;
    const lick = noise((x + bend) * 0.13, y * 0.055 + t * 2.7) * 0.72 + noise((x + bend) * 0.27 + 20, y * 0.12 + t * 4.3) * 0.28;
    const body = lick * 1.5 - rise / tall * 0.95 + 0.06;
    const deep = y > w.top[w.owner[i]] + lick * 14;
    for (const [least, c] of deep ? BACKDRAFT : FLAME) if (body > least) { out[j] = c[0]; out[j + 1] = c[1]; out[j + 2] = c[2]; out[j + 3] = 255; break; }
  }
  ctx.putImageData(picture, 0, 0);
  for (const s of sparks) {
    s.age += dt; s.vy += 26 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const [r, g, b] = pick(EMBER, 1.2 - (s.age / s.life) * 1.1);
    ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
  }
  sparks = sparks.filter((s) => s.age < s.life);
  if (!canvas.isConnected) { canvas.id = 'burn'; canvas.setAttribute('aria-hidden', 'true'); logo.append(canvas); logo.classList.add('burning'); }
}

// ---- the scene behind it
type Place = typeof places.portrait;
type Scene = { place: Place; empty: HTMLCanvasElement; cast: HTMLImageElement; now: ImageData; sky: Uint32Array; from: Uint32Array; drift: Uint8Array; windows: number[]; orb: number[]; };
type Ember = { x: number; y: number; speed: number; sway: number; phase: number; size: number; near: boolean };
const view = canvasOf(1, 1), scenes = new Map<boolean, Scene>();
let embers: Ember[] = [], shown: Scene | null = null, skyT = -1;

async function loadScene(wide: boolean) {
  const place = wide ? places.landscape : places.portrait;
  const [back, cast] = await Promise.all([wide ? wideEmpty : uprightEmpty, wide ? wideCast : uprightCast].map(async (src) => { const image = new Image(); image.src = src; await image.decode(); return image; }));
  const { canvas, ctx } = canvasOf(place.width, place.height); ctx.drawImage(back, 0, 0);
  const now = ctx.getImageData(0, 0, place.width, place.road), sky = new Uint32Array(now.data.buffer), from = sky.slice();
  // How far the clouds move, by place: most overhead, not at all across the sun, the hills and the castle.
  const drift = new Uint8Array(from.length), windows: number[] = [], [sunX, sunY, sunR] = wide ? [132, 250, 66] : [180, 390, 101], hills = place.road - (wide ? 48 : 70);
  for (let y = 0; y < place.road; y++) for (let x = 0; x < place.width; x++) {
    const i = y * place.width + x, clear = smooth(Math.hypot(x - sunX, y - sunY), sunR + 3, sunR + 50) * (1 - smooth(y, hills - 40, hills));
    drift[i] = 255 * clear * (wide ? 1 - smooth(x, 440, 520) : 1) * (0.45 + 0.55 * (1 - y / place.road));
    const r = now.data[i * 4], g = now.data[i * 4 + 1], b = now.data[i * 4 + 2];
    if (wide && x > 545 && y > 130 && y < 246 && r > 200 && g > 120 && b < 90) windows.push(i);
  }
  const small = canvasOf(cast.width, cast.height); small.ctx.drawImage(cast, 0, 0);
  const m = place.cast.findIndex((p) => p.who === 'maelis'), px = small.ctx.getImageData(m * place.wide, 0, 40, 30).data, orb: number[] = [];
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] && px[i + 2] > px[i] + 40) orb.push((i / 4) % 40, Math.floor(i / 160));
  scenes.set(wide, { place, empty: canvas, cast, now, sky, from, drift, windows, orb });
}

function moveSky(s: Scene, t: number) {
  const { place: { width, road }, from, sky, drift, now } = s, a = s.now.data, src = new Uint8Array(from.buffer);
  // Two copies slide the same way and take turns fading, so the drift never ends and never jumps.
  const REACH = 18, SECONDS = 26, one = (t / SECONDS) % 1, two = (one + 0.5) % 1, k = Math.round(256 * (1 - Math.abs(one * 2 - 1))), o1 = (one - 0.5) * REACH, o2 = (two - 0.5) * REACH;
  for (let y = 0; y < road; y++) for (let x = 0, i = y * width; x < width; x++, i++) {
    const d = drift[i]; if (!d) continue;
    const p = (i - x + clamp(x - Math.round(o1 * d / 255), 0, width - 1)) * 4, q = (i - x + clamp(x - Math.round(o2 * d / 255), 0, width - 1)) * 4, j = i * 4;
    a[j] = (src[p] * k + src[q] * (256 - k)) >> 8; a[j + 1] = (src[p + 1] * k + src[q + 1] * (256 - k)) >> 8; a[j + 2] = (src[p + 2] * k + src[q + 2] * (256 - k)) >> 8;
  }
  // Candles behind the castle's windows.
  for (const i of s.windows) {
    const room = (((i % width) >> 3) * 7 + ((i / width) >> 3) * 13) % 29, dim = Math.sin(t * (0.7 + room * 0.09) + room * 5) > 0.72 ? 0.62 : 1;
    const c = from[i]; sky[i] = (255 << 24 | ((c >> 16 & 255) * dim) << 16 | ((c >> 8 & 255) * dim) << 8 | (c & 255) * dim) >>> 0;
  }
  s.empty.getContext('2d')!.putImageData(now, 0, 0);
}

const newEmber = (p: Place, anywhere: boolean): Ember => {
  const near = Math.random() < 0.45;
  return { x: Math.random() * p.width, y: anywhere ? Math.random() * (p.road + 40) : p.road - 6 + Math.random() * 50, speed: (near ? 26 : 13) + Math.random() * 14, sway: 3 + Math.random() * 8, phase: Math.random() * 7, size: near ? 2 : 1, near };
};
function drawEmbers(p: Place, t: number, near: boolean) {
  for (const e of embers) if (e.near === near) {
    const height = 1 - e.y / p.road, fade = clamp(1.05 - height * 1.1 + Math.sin(t * 5 + e.phase) * 0.12);
    if (fade < 0.08) continue;
    const [r, g, b] = pick(EMBER, 0.6 + fade * 0.35);
    view.ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, fade * 1.6)})`;
    view.ctx.fillRect(Math.round(e.x + Math.sin(t * 0.9 + e.phase) * e.sway), Math.round(e.y), e.size, e.size);
  }
}

function drawScene(t: number, dt: number) {
  const s = scenes.get(sideways.matches); if (!s) return;
  const { place: p } = s, { canvas, ctx } = view;
  if (shown !== s) { shown = s; canvas.width = p.width; canvas.height = p.height; embers = Array.from({ length: Math.round(p.width * p.road / 2000) }, () => newEmber(p, true)); }
  if (t - skyT > 0.12) { skyT = t; moveSky(s, t); }
  ctx.drawImage(s.empty, 0, 0);
  embers = embers.map((e) => { e.y -= e.speed * dt; e.x += dt * 5; return e.y < p.road * 0.08 ? newEmber(p, false) : e; });
  drawEmbers(p, t, false);
  p.cast.forEach((h, n) => {
    // The same whole-pixel breath as in the fight: boots stay planted, the chest rises.
    const rise = Math.round(1 - Math.cos((t * (1 + n * 0.07) + n * 0.9) * 2.1)), seam = Math.round(h.h * 0.63), left = n * p.wide;
    ctx.drawImage(s.cast, left, seam, h.w, h.h - seam, h.x, h.y + seam, h.w, h.h - seam);
    if (rise) ctx.drawImage(s.cast, left, seam, h.w, 1, h.x, h.y + seam - rise, h.w, rise);
    ctx.drawImage(s.cast, left, 0, h.w, seam, h.x, h.y - rise, h.w, seam);
    if (h.who === 'maelis') {
      ctx.fillStyle = `rgba(190,255,250,${(0.5 + 0.5 * Math.sin(t * 2.4)) ** 3 * 0.55})`;
      for (let i = 0; i < s.orb.length; i += 2) ctx.fillRect(h.x + s.orb[i], h.y - rise + s.orb[i + 1], 1, 1);
    }
  });
  drawEmbers(p, t, true);
  if (!canvas.isConnected) { canvas.id = 'scene'; title.prepend(canvas); }
}

// ---- running. 24 pictures a second suit art this coarse and leave the phone cool.
let last = 0, clock = 0, wasHome = false;
function frame(now: number) {
  requestAnimationFrame(frame);
  const step = title.dataset.step, dt = (now - last) / 1000;
  if (title.hidden || (step !== 'cover' && step !== 'home') || dt < 1 / 26) return;
  last = now; clock += Math.min(dt, 0.1);
  if (step === 'home' && !wasHome) flare(0.45);
  wasHome = step === 'home';
  if (!still.matches) drawScene(clock, Math.min(dt, 0.1));
  if (!still.matches || !loading() && lit < LETTERS || word !== words.get(sideways.matches)) drawWord(clock, Math.min(dt, 0.1));
}
// Without these files the still picture and the cold wordmark stay.
const wanted = () => {
  if (!words.has(sideways.matches)) loadWord(sideways.matches).catch(() => {});
  if (!still.matches && !scenes.has(sideways.matches)) loadScene(sideways.matches).catch(() => {});
};
sideways.addEventListener('change', wanted); wanted(); requestAnimationFrame(frame);

import('./main.ts');
