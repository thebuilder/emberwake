// Draws the floor's set pieces, in the colours of whatever road they lie on.
import { Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { HORIZON, FRONT } from './bg.ts';
import { edgeAt, floorAt, riftMid, stepsAt, TREAD, type Belt, type Rift, type Terrace } from './ground.ts';

const DEEP = FRONT + 24 - HORIZON; // from the back of the road to well behind the front bank
function canvas(w:number, h:number, paint:(g:CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = Texture.from(c); t.source.scaleMode = 'nearest';
  return t;
}
const noise = (n:number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const rough = (y:number, seed:number) => { const k = Math.floor(y / 5), f = y / 5 - k; return (noise(k + seed) * (1 - f) + noise(k + 1 + seed) * f - .5) * 9; };

// The drop shows its far wall on the left, where the light falls, and an overhang on the right.
export function riftArt(r:Rift) {
  const reach = r.half + 44, left = Math.round(r.x - reach - Math.abs(r.lean) * 50), w = Math.round(reach * 2 + Math.abs(r.lean) * 100);
  const t = canvas(w, DEEP, g => {
    const dot = (x:number, y:number, c:string) => { g.fillStyle = c; g.fillRect(Math.round(x), y, 1, 1); };
    for (let y = 0; y < DEEP; y++) {
      const mid = riftMid(r, y + HORIZON) - left, a = Math.round(mid - r.half + rough(y, 3)), b = Math.round(mid + r.half + rough(y, 71));
      for (let x = a; x <= b; x++) {
        const dl = x - a, dr = b - x, seam = noise(Math.floor((y + dl * .8) / 6) * 7 + Math.floor(dl / 5)) > .55;
        dot(x, y, dl < 2 ? '#d09a78' : dl < 5 ? '#7a4a48' : dl < 12 ? (seam ? '#4a2a34' : '#5c3640') : dl < 19 ? (seam ? '#241320' : '#301a28')
          : dr < 1 ? '#a87862' : dr < 4 ? '#1c0c16' : '#080308');
      }
      // Broken earth beside the edge.
      for (const [edge, side] of [[a, -1], [b, 1]]) for (let k = 1; k < 6; k++) if (noise(y * 3.1 + k * 17 + side) > .45 + k * .1) dot(edge + side * k, y, noise(y + k) > .5 ? '#3a2028' : '#8c6050');
    }
    // Hairline cracks run out from it.
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1; let y = 10 + i * 11, x = riftMid(r, y + HORIZON) - left + side * (r.half + 1);
      for (let k = 0; k < 14 + noise(i) * 24 && y > 0 && y < DEEP - 1; k++) { dot(x, Math.floor(y), '#1c0c16'); if (k < 9) dot(x, Math.floor(y) + 1, '#2c1620'); x += side; y += (noise(i * 31 + k) - .5) * 1.8; }
    }
  });
  const s = new Sprite(t); s.position.set(left, HORIZON);
  return s;
}

// The raised floor is the road again, drawn higher. Wherever the ground falls away toward the viewer its stone face shows.
export function terraceArt(t:Terrace, road:Texture, origin:number) {
  const left = t.from - 60, w = t.to + 50 - left, up = t.rise;
  const c = document.createElement('canvas'); c.width = w; c.height = DEEP;
  const from = c.getContext('2d', { willReadFrequently: true })!, wide = road.source.width;
  for (let x = -((left - origin) % wide); x < w; x += wide) from.drawImage(road.source.resource as CanvasImageSource, x, 0);
  const ground = from.getImageData(0, 0, w, DEEP).data;
  const texture = canvas(w, DEEP + up, g => {
    const image = g.createImageData(w, DEEP + up), d = image.data;
    const put = (x:number, y:number, r:number, gr:number, b:number) => { const i = (y * w + x) * 4; if (y < DEEP + up) { d[i] = r; d[i + 1] = gr; d[i + 2] = b; d[i + 3] = 255; } };
    for (let x = 0; x < w; x++) for (let y = 0; y < DEEP; y++) {
      const h = floorAt([t], left + x, y + HORIZON), next = floorAt([t], left + x, y + 1 + HORIZON), i = (y * w + x) * 4;
      const top = y + up - h, cliff = left + x > t.to - 60;
      // Its own shadow lies on the low floor behind the drop.
      // Each step is a little lighter than the last, and shaded at the foot of the next.
      const run = left + x - stepsAt(t, y + HORIZON), foot = run > -7 && run < TREAD * (t.steps - 1) && (run + TREAD) % TREAD > TREAD - 7;
      const dark = h || foot ? (1.04 + .2 * h / up) * (foot ? .68 : 1) : cliff ? 1 - .5 * Math.max(0, 1 - (left + x - edgeAt(t, y + HORIZON)) / 26) : 1;
      if (h || dark < 1) put(x, top, ground[i] * dark, ground[i + 1] * dark, ground[i + 2] * dark);
      if (y === 0 && h) for (let k = 0; k < 2; k++) put(x, top + k, 150, 146, 186);
      for (let k = 1; k <= h - next; k++) {
        const course = k % 8 === 0 || (x + Math.floor(k / 8) * 9) % 18 === 0, lit = noise(Math.floor(k / 8) * 13 + Math.floor((x + Math.floor(k / 8) * 9) / 18)) * 16;
        if (k <= 2) put(x, top + k, k < 2 ? 190 : 120, k < 2 ? 184 : 114, k < 2 ? 218 : 146); else if (course) put(x, top + k, 18, 15, 34); else put(x, top + k, 24 + lit - k * .6, 21 + lit - k * .6, 42 + lit - k * .6);
      }
    }
    g.putImageData(image, 0, 0);
  });
  const s = new Sprite(texture); s.position.set(left, HORIZON - up);
  return s;
}

// Iron slats between two rails. The arrows on the slats point the way it runs.
export const SLAT = 26;
export function beltArt(b:Belt) {
  const h = b.bottom - b.top, w = b.to - b.from, dir = Math.sign(b.speed);
  const slats = canvas(SLAT, h, g => {
    for (let y = 0; y < h; y++) for (let x = 0; x < SLAT; x++) {
      const at = dir > 0 ? x : SLAT - 1 - x, arrow = at - 7 + Math.abs(y - h / 2) * .8;
      g.fillStyle = x % 13 === 0 ? '#0e070e' : x % 13 === 1 ? '#7a6068' : Math.abs(y - h / 2) < 9 && arrow > 6 && arrow < 11 ? '#b06a2c' : (x * 5 + y * 3) % 11 ? '#3c2a36' : '#483440';
      g.fillRect(x, y, 1, 1);
    }
  });
  const out = new Container(), run = new TilingSprite({ texture: slats, x: b.from, y: b.top, width: w, height: h });
  const rails = new Graphics();
  for (const y of [b.top - 4, b.bottom]) {
    rails.rect(b.from - 5, y, w + 10, 5).fill(0x1a0f18).rect(b.from - 4, y, w + 8, 2).fill(0x8e7078);
    for (let x = b.from + 4; x < b.to; x += 22) rails.rect(x, y + 1, 2, 2).fill(0xe0a050);
  }
  // It comes out from under the floor at one end and goes back at the other.
  for (const x of [b.from - 5, b.to - 3]) rails.rect(x, b.top - 4, 8, h + 9).fill(0x1a0f18).rect(x + 2, b.top - 2, 2, h + 5).fill(0x8e7078);
  out.addChild(run, rails);
  return { out, run };
}
