// The title screen in motion: the wordmark catches fire as the game loads, clouds drift, embers rise and the
// heroes breathe. It starts before the game itself, which arrives through the import at the end, and it only
// reads what the page already shows: the loading bar, the body classes and the title's step.
import places from './art/title/title.json';
import uprightEmpty from './art/title/portrait-empty.webp';
import uprightCast from './art/title/portrait-cast.webp';
import wideEmpty from './art/title/landscape-empty.webp';
import wideCast from './art/title/landscape-cast.webp';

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

// ---- the wordmark, 32 pixels to a letter
const WORD = 'EMBERWAKE', EM = 32, PAD = 16, TOP = 28, W = WORD.length * EM + PAD * 2, H = 88;
const CELL = 2, COLS = W / CELL, ROWS = (TOP + EM) / CELL; // the fire is drawn in blocks of two pixels
const word = canvasOf(W, H), letters = new Uint8Array(W * H);
const heat = new Float32Array(WORD.length); // of each letter: 0 is cold coal, 1 is burning, more is a flare
const fire = new Float32Array(COLS * ROWS);
const RAMP: [number, Rgb][] = [[0, [46, 27, 38]], [.25, [104, 30, 28]], [.45, [204, 58, 40]], [.62, [255, 138, 58]], [.8, [255, 196, 78]], [.92, [255, 221, 117]], [1.15, [255, 243, 200]], [1.5, [255, 255, 244]]];
const EDGES: [number, Rgb, Rgb][] = [[2, [84, 48, 54], [255, 154, 54]], [4, [58, 32, 42], [189, 69, 33]], [5, [34, 18, 28], [117, 25, 33]]]; // depth, cold, burning
function glow(t: number): Rgb {
  let i = 1; while (i < RAMP.length - 1 && t > RAMP[i][0]) i++;
  const [a, from] = RAMP[i - 1], [b, to] = RAMP[i], k = clamp((t - a) / (b - a));
  return [0, 1, 2].map((c) => from[c] + (to[c] - from[c]) * k) as Rgb;
}
const SHADES = Array.from({ length: 151 }, (_, i) => glow(i / 100));
type Spark = { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number };
let sparks: Spark[] = [], lit = 0, nextLight = 0.25;

function cutLetters() {
  const { ctx } = canvasOf(W, H);
  ctx.font = `${EM}px "Press Start 2P"`; ctx.textBaseline = 'alphabetic'; ctx.fillText(WORD, PAD, TOP + EM);
  const { data } = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < letters.length; i++) letters[i] = data[i * 4 + 3] > 127 ? 1 : 0;
}
function burst(letter: number, count: number) {
  for (let n = 0; n < count; n++) sparks.push({
    x: PAD + (letter + Math.random()) * EM, y: TOP + Math.random() * EM * 0.8, vx: (Math.random() - 0.4) * 60, vy: -20 - Math.random() * 60,
    life: 0.5 + Math.random() * 0.7, age: 0, size: Math.random() < 0.3 ? 2 : 1,
  });
}
const flare = (amount: number) => { for (let i = 0; i < lit; i++) { heat[i] += amount; burst(i, 4); } };

function drawWord(t: number, dt: number) {
  // Letters light from the left as files arrive, never so fast that the eye misses it.
  const share = loading() ? Math.floor(clamp(parseFloat(bar.style.width) / 100 || 0) * (WORD.length - 1)) : WORD.length;
  if (lit < share && t > nextLight) { heat[lit] = 1.5; burst(lit, 9); lit++; nextLight = t + 0.08; if (lit === WORD.length) flare(0.35); }
  for (let i = 0; i < lit; i++) heat[i] += (1 - heat[i]) * Math.min(1, dt * 3);

  // Fire feeds on the lit letters and climbs. Slow gusts decide where it licks out.
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const n = Math.floor((x * CELL - PAD) / EM), hot = letters[y * CELL * W + x * CELL] ? heat[n] : 0;
    if (hot > 0.5) { const gust = Math.sin(x * 0.21 + t * 1.3) + Math.sin(x * 0.083 - t * 0.9); fire[y * COLS + x] = clamp(0.3 + gust * 0.24 + (hot - 1) * 0.9 + Math.random() * 0.25); }
    else if (y < ROWS - 1) {
      const from = (y + 1) * COLS + clamp(x + Math.floor(Math.random() * 3) - 1, 0, COLS - 1);
      fire[y * COLS + x] = Math.max(0, fire[from] - Math.random() * 0.15);
    } else fire[y * COLS + x] = 0;
  }
  const { ctx } = word, picture = ctx.createImageData(W, H), out = picture.data;
  const put = (i: number, c: Rgb, a = 255) => { i *= 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = a; };
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && letters[y * W + x] === 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, n = clamp(Math.floor((x - PAD) / EM), 0, WORD.length - 1);
    if (letters[i]) {
      const cx = x >> 1, cy = (y - TOP) >> 1;
      // Heat wanders upward through the metal; cold coal only smoulders in its cracks.
      const wander = Math.sin(cx * 0.31 + Math.sin(cy * 0.4 + t * 1.7) * 1.6) * Math.sin(cy * 0.55 + t * 2.3 + cx * 0.07);
      const warm = heat[n] - 0.02 - cy * 0.006 + wander * 0.09, coal = 0.04 + Math.max(0, wander - 0.72) * (0.8 + 0.3 * Math.sin(t * 2 + n));
      put(i, SHADES[Math.round(clamp(heat[n] > 0.02 ? warm : coal, 0, 1.5) * 100)]);
      continue;
    }
    let edge: Rgb | null = null;
    for (const [depth, cold, hot] of EDGES) if (at(x, y - depth) || (depth > 1 && at(x, y - depth + 1))) { const k = clamp(heat[n]); edge = [0, 1, 2].map((c) => cold[c] + (hot[c] - cold[c]) * k) as Rgb; break; }
    if (edge) { put(i, edge); continue; }
    // A dark rim keeps the letters readable through the flames.
    if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x + 2, y) || at(x - 2, y) || at(x, y + 2)) { put(i, [49, 14, 34]); continue; }
    const flame = y < TOP + EM ? fire[(y >> 1) * COLS + (x >> 1)] : 0;
    if (flame > 0.14) { put(i, SHADES[Math.round((0.3 + Math.min(flame, 0.75) * 0.52) * 100)], flame > 0.24 ? 255 : 150); continue; }
    if (at(x - 2, y - 7) || at(x - 2, y - 6)) put(i, [25, 11, 32]);
  }
  ctx.putImageData(picture, 0, 0);
  for (const s of sparks) {
    s.age += dt; s.vy += 30 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const [r, g, b] = SHADES[Math.round(clamp(1.1 - (s.age / s.life) * 0.8, 0, 1.5) * 100)];
    ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
  }
  sparks = sparks.filter((s) => s.age < s.life);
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
    const [r, g, b] = SHADES[Math.round((0.6 + fade * 0.28) * 100)];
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
  if (!still.matches) { drawScene(clock, Math.min(dt, 0.1)); drawWord(clock, Math.min(dt, 0.1)); }
}
const wanted = () => { if (!still.matches && !scenes.has(sideways.matches)) loadScene(sideways.matches).catch(() => {}); }; // without it the still picture stays
sideways.addEventListener('change', wanted); wanted();
document.fonts.load(`${EM}px "Press Start 2P"`, WORD).then(() => {
  if (still.matches) return;
  cutLetters(); word.canvas.id = 'burn'; word.canvas.setAttribute('aria-hidden', 'true'); logo.append(word.canvas);
  drawWord(0, 0); logo.classList.add('burning');
  requestAnimationFrame(frame);
}).catch(() => {});

import('./main.ts');
