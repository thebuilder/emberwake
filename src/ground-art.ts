// Draws the floor's set pieces, in the colours of whatever road they lie on.
import { Sprite, Texture } from 'pixi.js';
import { HORIZON, FRONT, prop } from './bg.ts';
import { edgeAt, floorAt, stepsAt, TREAD, type Rift, type Terrace } from './ground.ts';

const DEEP = FRONT + 24 - HORIZON; // from the back of the road to well behind the front bank
function canvas(w:number, h:number, paint:(g:CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = Texture.from(c); t.source.scaleMode = 'nearest';
  return t;
}
const noise = (n:number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

// Painted. The picture's opening is centred on the lane at 194 and leans as far as the rule does.
const RIFT_MID = 78;
export function riftArt(r:Rift) {
  const s = new Sprite(prop('crevice')); s.position.set(Math.round(r.x - RIFT_MID), HORIZON);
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
