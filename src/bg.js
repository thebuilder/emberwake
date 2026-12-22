// Procedural backdrop layers for the Ashen Road (dusk). All drawn into canvases once.
import { Texture } from 'pixi.js';

export const VW = 576, VH = 324, HORIZON = 146;
export const MAXW = 780; // the view can widen up to this on long phone screens
const BG_ROAD_TOP = 146;

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rnd(seed) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const tex = (c) => { const t = Texture.from(c); t.source.scaleMode = 'nearest'; return t; };

export function sky() {
  const [c, x] = cv(MAXW, HORIZON);
  const bands = ['#1d1433', '#2a1a40', '#3f1f4a', '#5c264f', '#83324f', '#ad4550', '#d45f4c', '#ec8a4e', '#f6b25e'];
  const bh = HORIZON / bands.length;
  bands.forEach((b, i) => { x.fillStyle = b; x.fillRect(0, Math.floor(i * bh), MAXW, Math.ceil(bh) + 1); });
  // dithered seams
  const r = rnd(3);
  for (let i = 1; i < bands.length; i++) { x.fillStyle = bands[i]; for (let k = 0; k < 70; k++) x.fillRect(Math.floor(r() * MAXW), Math.floor(i * bh) - 1 - Math.floor(r() * 2), 2, 1); }
  // low sun
  for (let y = -26; y <= 26; y++) for (let X = -26; X <= 26; X++) { if (X * X + y * y > 26 * 26) continue; if (y > 4 && (y % 5 === 0 || y % 5 === 1) && y > 8) continue; x.fillStyle = y < -8 ? '#ffe7a0' : '#ffc76a'; x.fillRect(270 + X, 112 + y, 1, 1); }
  // stars at top
  for (let k = 0; k < 40; k++) { x.fillStyle = k % 3 ? '#8a7ab0' : '#e8d8ff'; x.fillRect(Math.floor(r() * MAXW), Math.floor(r() * 40), 1, 1); }
  // cloud streaks
  x.fillStyle = '#3a1f44';
  [[20, 62, 120], [180, 54, 90], [250, 84, 130], [60, 92, 70]].forEach(([a, b, w]) => { x.fillRect(a, b, w, 2); x.fillRect(a + 10, b + 2, w - 30, 1); });
  return tex(c);
}

export function mountains() {
  const [c, x] = cv(768, HORIZON);
  const r = rnd(7);
  const ridge = (base, amp, col, step) => {
    x.fillStyle = col; let y = base;
    for (let X = 0; X < 768; X++) { if (X % step === 0) y = base - Math.abs(Math.sin(X * 0.013 + base) * amp) - r() * amp * 0.4; x.fillRect(X, Math.floor(y), 1, HORIZON); }
  };
  ridge(104, 34, '#4e2a4c', 6);
  ridge(122, 22, '#3a1f3e', 4);
  return tex(c);
}

export function midground() {
  const [c, x] = cv(1024, HORIZON);
  const r = rnd(11);
  x.fillStyle = '#26162c';
  for (let X = 0; X < 1024; X += 9 + Math.floor(r() * 10)) { // pines
    const h = 14 + r() * 26, b = HORIZON - 4;
    for (let y = 0; y < h; y++) { const w = Math.floor((y / h) * 6) + 1; x.fillRect(X - w, b - h + y, w * 2 + 1, 1); }
    x.fillRect(X, b, 1, 4);
  }
  // ruined watchtowers
  [[140, 46], [610, 60], [880, 38]].forEach(([X, h]) => {
    x.fillStyle = '#1e1024'; x.fillRect(X, HORIZON - h, 22, h);
    for (let k = 0; k < 22; k += 4) x.fillRect(X + k, HORIZON - h - 4, 3, 4);
    x.fillStyle = '#ff9a4a'; x.fillRect(X + 9, HORIZON - h + 12, 3, 5);
    x.fillStyle = '#1e1024'; x.fillRect(X + 15, HORIZON - h - 4, 7, 10); // broken corner
  });
  x.fillStyle = '#1b1022'; x.fillRect(0, HORIZON - 4, 1024, 4);
  return tex(c);
}

export function road() {
  // a packed-earth road: lighter and finer toward the horizon, darker and coarser toward the viewer
  const H = VH - BG_ROAD_TOP, W = 256;
  const [c, x] = cv(W, H);
  const r = rnd(5);
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const far = [118, 88, 70], near = [70, 48, 40];
  const img = x.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
    const t = y / H;
    let col = mix(far, near, t);
    // wheel ruts: two soft darker lanes
    const rut = Math.exp(-(((y - H * 0.42) / 2.4) ** 2)) + Math.exp(-(((y - H * 0.72) / 3.2) ** 2));
    col = col.map((v) => v * (1 - rut * 0.22));
    // grain
    const n = (r() - 0.5) * (14 + t * 10);
    col = col.map((v) => v + n);
    const o = (y * W + X) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // pebbles and half-buried flagstones, bigger near the viewer
  for (let i = 0; i < 90; i++) {
    const y = Math.floor(6 + r() * (H - 6)), t = y / H, X = Math.floor(r() * W);
    const w = Math.max(1, Math.round((1 + r() * 3) * (0.5 + t * 1.6))), h = Math.max(1, Math.round(w * 0.5));
    x.fillStyle = 'rgba(30,18,16,0.55)'; x.fillRect(X, y + 1, w, h);
    x.fillStyle = t < 0.5 ? '#8a7062' : '#7a5e50'; x.fillRect(X, y, w, h);
    x.fillStyle = '#a88a76'; x.fillRect(X, y, Math.max(1, w - 1), 1);
  }
  for (let i = 0; i < 6; i++) {
    const y = Math.floor(H * (0.3 + r() * 0.65)), X = Math.floor(r() * W), w = Math.round(10 + r() * 14), h = Math.round(w * 0.32);
    x.fillStyle = '#3a2620'; x.beginPath(); x.ellipse(X, y + 1, w / 2 + 1, h / 2 + 1, 0, 0, 7); x.fill();
    x.fillStyle = '#7e6658'; x.beginPath(); x.ellipse(X, y, w / 2, h / 2, 0, 0, 7); x.fill();
    x.fillStyle = '#968070'; x.fillRect(X - w / 3, y - h / 2 + 1, (w * 2) / 3, 1);
  }
  // grass verge at the far edge, ragged into the road
  for (let X = 0; X < W; X++) {
    const h = 3 + Math.floor(r() * 4) + (Math.sin(X * 0.11) > 0.6 ? 3 : 0);
    for (let y = 0; y < h; y++) { x.fillStyle = y < h - 1 ? (r() < 0.5 ? '#3c4a24' : '#2e3a1c') : '#4a3a2a'; x.fillRect(X, y, 1, 1); }
  }
  for (let i = 0; i < 70; i++) { const X = Math.floor(r() * W), h = 2 + Math.floor(r() * 5); x.fillStyle = r() < 0.5 ? '#56682c' : '#46561f'; x.fillRect(X, 6 - h + 3, 1, h); }
  // a few tufts near the viewer edge
  for (let i = 0; i < 14; i++) { const X = Math.floor(r() * W), y = H - 1 - Math.floor(r() * 4); for (let k = 0; k < 4; k++) { x.fillStyle = k % 2 ? '#3a4a1c' : '#2c3816'; x.fillRect(X + k - 2, y - (k === 1 || k === 2 ? 4 : 2), 1, 4); } }
  return tex(c);
}

// ---- detailed props, drawn at screen resolution (no upscaling) and lit by the low sun on the right ----
export const PROP_SCALE = { hut: 1, cart: 1, post: 1 };
const P = (x, X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), w, h); };
function line(x, x0, y0, x1, y1, col, w = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
  for (let i = 0; i <= n; i++) P(x, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, w, col);
}
function wheel(x, cx, cy, R, dark) {
  const rim = dark ? '#2a1a16' : '#4a2e20', hi = dark ? '#4a2e22' : '#8a5a38', lo = '#1a0f0c';
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + 0.2; line(x, cx, cy, cx + Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 2), k % 2 ? rim : hi); }
  for (let Y = -R; Y <= R; Y++) for (let X = -R; X <= R; X++) {
    const d = Math.sqrt(X * X + Y * Y);
    if (d <= R + 0.3 && d > R - 2.6) P(x, cx + X, cy + Y, 1, 1, d > R - 0.8 ? (X - Y > R * 0.5 ? hi : lo) : (X - Y > R * 0.7 ? hi : rim));
    else if (d <= 2.6) P(x, cx + X, cy + Y, 1, 1, d < 1.2 ? hi : lo);
  }
}
function hut() {
  const W = 134, H = 98, [c, x] = cv(W, H), r = rnd(21);
  const ax = 67, ay = 5, ey = 48, k = 63 / (ey - ay);          // roof: apex, eave line, slope
  const wl = 14, wr = 120, wt = 44;
  // walls: uneven planks with gaps, knots and a warm edge toward the sun
  const woods = ['#4c3029', '#553830', '#45292a', '#5c3c30', '#4a2e2c'];
  for (let X = wl; X < wr;) {
    const w = 5 + Math.floor(r() * 3), col = woods[Math.floor(r() * woods.length)];
    P(x, X, wt, w, H - wt - 8, col); P(x, X, wt, 1, H - wt - 8, '#6b4a3a'); P(x, X + w - 1, wt, 1, H - wt - 8, '#24161a');
    for (let n = 0; n < 3; n++) P(x, X + 1 + Math.floor(r() * (w - 2)), wt + 8 + Math.floor(r() * 36), 1, 2 + Math.floor(r() * 4), '#34201f');
    if (r() < 0.4) { const ky = wt + 10 + Math.floor(r() * 30); P(x, X + 2, ky, 2, 2, '#2a181a'); P(x, X + 2, ky - 1, 2, 1, '#6b4a3a'); }
    X += w;
  }
  P(x, wr, wt, W, H, 'rgba(0,0,0,0)'); x.clearRect(wr, wt, W - wr, H);
  P(x, wl, wt, 3, H - wt - 8, '#30201f'); P(x, wr - 3, wt, 3, H - wt - 8, '#7a4a38'); P(x, wr - 1, wt, 1, H - wt - 8, '#c0704a');
  P(x, wl, 70, wr - wl, 2, '#2c1a1c'); P(x, wl, 69, wr - wl, 1, '#6b4a3a');      // cross beam
  // field-stone footing
  for (let X = wl - 2; X < wr + 2;) { const w = 6 + Math.floor(r() * 6); for (let row = 0; row < 2; row++) { const y = H - 8 + row * 4, o = row ? 3 : 0; P(x, X + o, y, w, 4, r() < 0.5 ? '#5a4c56' : '#4c4050'); P(x, X + o, y, w - 1, 1, '#7a6a74'); P(x, X + o + w - 1, y, 1, 4, '#2c2230'); P(x, X + o, y + 3, w, 1, '#2c2230'); } X += w; }
  x.clearRect(0, H - 8, wl - 2, 8); x.clearRect(wr + 2, H - 8, W, 8);
  // door, ajar, firelight inside
  P(x, 22, 60, 22, 30, '#1c1014'); P(x, 24, 62, 18, 28, '#0e080a');
  for (let y = 0; y < 12; y++) P(x, 24, 89 - y, 18, 1, `rgba(255,${120 + y * 4},50,${0.5 - y * 0.04})`);
  for (let i = 0; i < 3; i++) { P(x, 24 + i * 4, 62, 4, 28, i % 2 ? '#3c2420' : '#46292a'); P(x, 24 + i * 4, 62, 1, 28, '#5c3a2e'); }
  P(x, 24, 68, 12, 2, '#6a6470'); P(x, 24, 82, 12, 2, '#6a6470'); P(x, 24, 68, 12, 1, '#9a94a0'); P(x, 34, 76, 2, 2, '#c8b060');
  P(x, 20, 58, 26, 3, '#2c1a1c'); P(x, 20, 58, 26, 1, '#6b4a3a');
  // window: glow spills over the planks, frame, muntins, one shutter hanging
  for (let Y = -16; Y <= 16; Y++) for (let X = -18; X <= 18; X++) { const d = Math.hypot(X / 18, Y / 16); if (d < 1 && (X + Y) % 2 === 0) P(x, 80 + X, 62 + Y, 1, 1, `rgba(255,150,60,${(1 - d) * 0.5})`); }
  P(x, 70, 52, 20, 20, '#24141a');
  for (let Y = 0; Y < 16; Y++) for (let X = 0; X < 16; X++) { const d = Math.hypot(X - 7.5, Y - 9) / 10; P(x, 72 + X, 54 + Y, 1, 1, d < 0.35 ? '#fff0a8' : d < 0.6 ? '#ffd25a' : d < 0.85 ? '#ffaa44' : '#f07a34'); }
  P(x, 79, 54, 2, 16, '#3a2018'); P(x, 72, 61, 16, 2, '#3a2018'); P(x, 70, 52, 20, 1, '#7a5040'); P(x, 68, 72, 24, 2, '#5c3a2e'); P(x, 68, 72, 24, 1, '#8a5e48');
  for (let i = 0; i < 3; i++) { P(x, 92 + i * 3, 53 + i, 3, 19, i % 2 ? '#4a3a2a' : '#5a4630'); P(x, 92 + i * 3, 53 + i, 1, 19, '#7a6040'); }   // shutter askew
  P(x, 60, 53, 8, 19, '#3c2c22'); P(x, 60, 53, 1, 19, '#6a5238'); P(x, 60, 58, 8, 1, '#2a1c18'); P(x, 60, 66, 8, 1, '#2a1c18');
  // roof: staggered slate shingles, cool on the left slope, sunlit on the right; a burnt hole with rafters
  const hole = (X, Y) => Math.hypot((X - 92) / 13, (Y - 30) / 7) < 1 + Math.sin(X * 1.7) * 0.12;
  for (let Y = ay; Y <= ey + 3; Y++) {
    const half = (Math.min(Y, ey) - ay) * k + 2, row = Math.floor((Y - ay) / 5), in5 = (Y - ay) % 5;
    for (let X = Math.round(ax - half); X <= Math.round(ax + half); X++) {
      const right = X > ax, seam = (X + row * 4) % 8 === 0;
      let col = right ? ['#8a5650', '#6e4448', '#603a44', '#56343f', '#3a2230'][in5] : ['#56405a', '#44324a', '#3c2c44', '#36283e', '#22182a'][in5];
      if (seam && in5 < 4) col = right ? '#3a2230' : '#22182a';
      if (((X * 7 + row * 13) % 23) === 0 && in5 === 1) col = right ? '#a86a58' : '#6a5270';
      if (hole(X, Y)) { const edge = !hole(X, Y + 2) || !hole(X - 2, Y) || !hole(X + 2, Y) || !hole(X, Y - 2); col = edge ? ((X + Y) % 3 ? '#1a0c0e' : '#e06a2a') : '#0c0608'; }
      if (Y > ey) col = '#160c14';
      P(x, X, Y, 1, 1, col);
    }
  }
  line(x, 82, 34, 100, 24, '#2a1614', 2); line(x, 88, 36, 104, 30, '#3a2018', 2); P(x, 94, 28, 2, 1, '#ff9a3a'); P(x, 86, 33, 1, 1, '#ffb84a');
  for (let i = 0; i <= 44; i++) { P(x, ax - i * k - 3, ay + i, 2, 1, i % 6 < 5 ? '#6a5270' : '#22182a'); P(x, ax + i * k + 2, ay + i, 2, 1, i % 6 < 5 ? '#d08a5a' : '#603a44'); }
  P(x, ax - 2, ay - 2, 5, 4, '#3a2a30'); P(x, ax - 2, ay - 2, 5, 1, '#c08058');                   // ridge cap
  for (let X = wl; X < wr; X++) P(x, X, ey + 4, 1, 2 + ((X * 5) % 3 === 0 ? 1 : 0), 'rgba(12,6,12,0.55)');   // eave shadow on the wall
  // chimney
  P(x, 30, 12, 12, 22, '#4c4050'); for (let y = 12; y < 34; y += 4) for (let X = 30 + ((y / 4) % 2 ? 0 : 3); X < 42; X += 6) { P(x, X, y, 5, 3, '#5e5262'); P(x, X, y, 5, 1, '#80727e'); }
  P(x, 28, 10, 16, 3, '#3a3040'); P(x, 28, 10, 16, 1, '#8a7a84'); P(x, 41, 13, 1, 20, '#b07860');
  // barrel and crate by the wall
  for (let i = 0; i < 5; i++) { P(x, 104 + i * 3, 74 + (i === 0 || i === 4 ? 1 : 0), 3, 20 - (i === 0 || i === 4 ? 2 : 0), ['#4a2e20', '#5e3a26', '#70462c', '#8a5a36', '#a06a40'][i]); }
  P(x, 104, 78, 15, 2, '#3a3a44'); P(x, 104, 88, 15, 2, '#3a3a44'); P(x, 112, 78, 7, 1, '#8a8a96'); P(x, 112, 88, 7, 1, '#8a8a96'); P(x, 105, 73, 13, 2, '#2c1a14');
  P(x, 2, 82, 14, 14, '#4e3424'); P(x, 2, 82, 14, 2, '#7a563a'); P(x, 2, 82, 2, 14, '#35221a'); P(x, 14, 82, 2, 14, '#8a6040'); line(x, 4, 85, 13, 94, '#35221a'); P(x, 2, 94, 14, 2, '#2a1a14');
  return c;
}
function cart() {
  const W = 104, H = 56, [c, x] = cv(W, H), r = rnd(33);
  x.fillStyle = 'rgba(10,4,12,0.4)'; x.beginPath(); x.ellipse(46, 52, 44, 4, 0, 0, 7); x.fill();
  wheel(x, 64, 39, 12, true);                                               // far wheel
  line(x, 78, 30, 102, 50, '#3a2418', 2); line(x, 78, 29, 102, 49, '#7a5234');   // shaft resting on the road
  // load: hay, sacks, a crate
  for (let i = 0; i < 160; i++) { const X = 14 + r() * 34, Y = 8 + r() * 12 + Math.abs(X - 30) * 0.3; P(x, X, Y, 1, 2 + Math.floor(r() * 2), ['#b08a3a', '#d0a84a', '#8a6a2a', '#e8c868'][Math.floor(r() * 4)]); }
  const sack = (X, Y, w, h, t) => { x.fillStyle = '#4a3a2c'; x.beginPath(); x.ellipse(X, Y, w, h, t, 0, 7); x.fill(); x.fillStyle = '#9a8468'; x.beginPath(); x.ellipse(X + 0.5, Y - 0.5, w - 1, h - 1, t, 0, 7); x.fill(); x.fillStyle = '#c4ac88'; x.beginPath(); x.ellipse(X + 2, Y - 2, w - 4, h - 3, t, 0, 7); x.fill(); };
  sack(54, 15, 8, 5, 0.2); sack(66, 17, 7, 5, -0.3); sack(60, 10, 6, 4, 0); P(x, 57, 6, 3, 2, '#6a5840');
  P(x, 70, 6, 10, 12, '#5a3c26'); P(x, 70, 6, 10, 2, '#8a623e'); P(x, 78, 6, 2, 12, '#a87850'); P(x, 70, 11, 10, 1, '#35221a');
  // bed: planks, iron straps, side stakes
  for (let i = 0; i < 3; i++) { P(x, 8, 20 + i * 4, 74, 4, ['#6a4428', '#5a3822', '#4c2e1e'][i]); P(x, 8, 20 + i * 4, 74, 1, ['#9a6a40', '#7a5232', '#6a4428'][i]); }
  for (let i = 0; i < 20; i++) P(x, 10 + r() * 70, 21 + Math.floor(r() * 10), 2 + Math.floor(r() * 5), 1, '#3a2418');
  P(x, 8, 31, 74, 2, '#22140e'); P(x, 80, 20, 2, 13, '#b07a4c');
  for (const X of [10, 30, 52, 76]) { P(x, X, 10, 3, 22, '#3e2618'); P(x, X + 2, 10, 1, 22, '#8a5a38'); P(x, X, 9, 3, 1, '#a87850'); }
  for (const X of [22, 44, 66]) { P(x, X, 20, 2, 12, '#4a4650'); P(x, X, 20, 1, 12, '#8a8692'); }
  P(x, 10, 13, 69, 2, '#4c2e1e'); P(x, 10, 13, 69, 1, '#8a5a38');
  line(x, 38, 4, 46, 19, '#2a1a14'); P(x, 36, 2, 3, 1, '#c8c0b0'); P(x, 36, 3, 1, 2, '#c8c0b0');          // an arrow left in the load
  wheel(x, 26, 40, 14, false);                                              // near wheel
  for (let i = 0; i < 6; i++) P(x, 84 + i * 3 + (i % 2), 52 - (i % 3), 1, 3, i % 2 ? '#56682c' : '#3c4a24');
  return c;
}
function post() {
  const W = 30, H = 62, [c, x] = cv(W, H);
  P(x, 9, 6, 6, 54, '#3e2618'); P(x, 9, 6, 1, 54, '#2a1a14'); P(x, 13, 6, 2, 54, '#7a5234'); P(x, 14, 6, 1, 54, '#b07a4c');
  for (const y of [14, 27, 41, 50]) P(x, 11, y, 1, 5, '#2a1a14');
  P(x, 8, 4, 8, 3, '#5a3822'); P(x, 8, 4, 8, 1, '#a87850');
  P(x, 8, 20, 8, 3, '#b09a70'); P(x, 8, 21, 8, 1, '#6a5a3c');                                              // rope
  P(x, 5, 56, 14, 5, '#4c4050'); P(x, 5, 56, 14, 1, '#7a6a74'); P(x, 11, 57, 1, 4, '#2c2230');             // stone wedge
  // torn banner, lit from the right
  const cols = ['#7a1a20', '#9a2426', '#b8342a', '#d0482e'];
  for (let X = 0; X < 13; X++) { const len = 20 - (X % 4 === 3 ? 6 : 0) - (X > 9 ? (X - 9) * 3 : 0) + (X % 5 === 0 ? 2 : 0); for (let Y = 0; Y < len; Y++) P(x, 15 + X, 8 + Y + Math.round(Math.sin(X * 0.7) * 1.2), 1, 1, cols[Math.min(3, Math.floor((X + (Y % 7 === 6 ? -2 : 0)) / 3.3))]); }
  P(x, 19, 14, 5, 1, '#e8a03a'); P(x, 19, 12, 1, 2, '#e8a03a'); P(x, 21, 11, 1, 3, '#e8a03a'); P(x, 23, 12, 1, 2, '#e8a03a'); P(x, 20, 18, 3, 4, '#e8a03a'); P(x, 21, 16, 1, 2, '#ffd25a');
  return c;
}

// world props drawn behind the walk band, keyed by name
export function prop(kind) {
  if (kind === 'hut') return tex(hut());
  if (kind === 'cart') return tex(cart());
  if (kind === 'post') return tex(post());
  if (kind === 'wall') { // broken bridge balustrade, 128 wide tile
    const [c, x] = cv(128, 30);
    x.fillStyle = '#5a4c56'; x.fillRect(0, 22, 128, 8);
    for (let k = 4; k < 128; k += 16) { x.fillStyle = '#6e5e68'; x.fillRect(k, 6, 8, 16); x.fillStyle = '#3e3240'; x.fillRect(k + 6, 6, 2, 16); }
    x.fillStyle = '#7a6a74'; x.fillRect(0, 2, 128, 5); x.fillStyle = '#3e3240'; x.fillRect(0, 7, 128, 1);
    x.clearRect(70, 0, 26, 18);
    return tex(c);
  }
  if (kind === 'gate') {
    const [c, x] = cv(200, 120);
    x.fillStyle = '#1e1422'; x.fillRect(0, 20, 200, 100);
    for (let k = 0; k < 200; k += 14) x.fillRect(k, 10, 9, 12);
    x.fillStyle = '#2c2030'; for (let r = 24; r < 120; r += 8) for (let k = (r / 8) % 2 ? 0 : 10; k < 200; k += 20) x.fillRect(k, r, 18, 6);
    x.fillStyle = '#0a0608'; x.fillRect(70, 50, 60, 70); x.beginPath(); x.arc(100, 50, 30, Math.PI, 0); x.fill();
    x.fillStyle = '#3a2a1e'; for (let k = 74; k < 128; k += 8) x.fillRect(k, 30, 2, 90);
    // banners (an original sigil: a broken crown over a flame)
    for (const bx of [24, 156]) {
      x.fillStyle = '#7a1a20'; x.fillRect(bx, 30, 20, 46); x.beginPath(); x.moveTo(bx, 76); x.lineTo(bx + 10, 68); x.lineTo(bx + 20, 76); x.fill();
      x.fillStyle = '#e8a03a'; x.fillRect(bx + 5, 42, 10, 2); x.fillRect(bx + 5, 38, 2, 4); x.fillRect(bx + 9, 37, 2, 5); x.fillRect(bx + 13, 38, 2, 4);
      x.fillRect(bx + 8, 50, 4, 8); x.fillRect(bx + 9, 47, 2, 3);
    }
    return tex(c);
  }
  return Texture.WHITE;
}

export function shadowTex() {
  const [c, x] = cv(32, 10);
  for (let y = 0; y < 10; y++) for (let X = 0; X < 32; X++) { const d = ((X - 15.5) / 16) ** 2 + ((y - 4.5) / 5) ** 2; if (d <= 1) { x.fillStyle = 'rgba(10,4,12,0.45)'; x.fillRect(X, y, 1, 1); } }
  return tex(c);
}
