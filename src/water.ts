// The living surface of a fen pool: drifting wavelets, moonlight, bubbles, and rings where something touches it.
// Only looks: where the water is and what it does to a fighter lives in pools.ts.
import { Sprite, Texture } from 'pixi.js';
import type { Pool } from './pools.ts';

const FRAME = 1 / 12;     // redrawn in steps, like the sprites
const FLAT = 2.4;         // how much the ground plane is squashed: rings are this much wider than tall
const RING = 34;          // how fast a ring grows, in pixels a second
interface Ring { x:number; y:number; at:number; power:number; life:number }
interface Bubble { x:number; y:number; at:number }

const rgb = (hex:number) => (0xff000000 | (hex & 255) << 16 | hex & 0xff00 | hex >> 16) >>> 0; // canvas pixels are ABGR
// Dark to bright. The surface moves between neighbours, so a wave never looks like a hard spot.
const TONES = [0x030a12, 0x061722, 0x0a2632, 0x13424c, 0x34787a, 0x8fd0c0].map(rgb);
const FOAM = rgb(0x6fa89a), MOON = rgb(0xd3e8b4);
const LIP = [0x7c9a80, 0x4c6a62].map(rgb), FAR = [0x3c564f, 0x2a3f3e].map(rgb), SHADE = rgb(0x01050a);
const PAD = rgb(0x4f7d4c), PADLIT = rgb(0x86ad64), PADDARK = rgb(0x1d3a30), BLOOM = rgb(0xe8c8d8);
const HEAD = rgb(0x02060b), EYE = rgb(0xe6ffb0);

export class Water {
  readonly spr:Sprite;
  private g:CanvasRenderingContext2D;
  private img:ImageData;
  private px:Uint32Array;
  private depth:Float32Array; // 0 in the middle of the water, 1 at the waterline, 2 on the bank, -1 outside
  private pads:{x:number; y:number; r:number; bloom:boolean}[] = [];
  private rings:Ring[] = [];
  private bubbles:Bubble[] = [];
  private seed:number;
  private w:number;
  private h:number;
  private drawn = -1;
  private nextBubble = 0;
  private hidden = 0; // the eyes stay under until this moment

  constructor(readonly pool:Pool) {
    const { rx, ry } = pool, w = this.w = rx * 2 + 10, h = this.h = ry * 2 + 8;
    this.seed = pool.x * 48271 % 2147483647;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    this.g = c.getContext('2d')!;
    this.img = this.g.createImageData(w, h);
    this.px = new Uint32Array(this.img.data.buffer);
    this.depth = new Float32Array(w * h).fill(-1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x + .5 - w / 2, dy = y + .5 - h / 2;
      const wobble = Math.sin(x * .31 + rx) * 1.1 + Math.sin(x * .13 + y * .5) * 1.2;
      if (Math.hypot(dx / (rx + 3 + wobble), dy / (ry + 2 + wobble * .4)) >= 1) continue;
      const inner = Math.hypot(dx / (rx - 2 + wobble), dy / (ry - 1.5 + wobble * .4));
      this.depth[y * w + x] = inner >= 1 ? 2 : inner;
    }
    // A few lily pads near the far bank, clear of the edge a player has to judge.
    const side = this.random() < .5 ? -1 : 1;
    for (const [at, r] of [[.62, 4], [.44, 3], [-.7, 3]]) this.pads.push({ x: w / 2 + side * at * rx, y: h / 2 - ry * (.2 + this.random() * .25), r, bloom: at === .62 });
    const t = Texture.from(c); t.source.scaleMode = 'nearest';
    this.spr = new Sprite(t);
    this.spr.anchor.set(.5); this.spr.position.set(pool.x, pool.y);
    this.paint(0, 0);
  }
  // Own numbers, so the scenery never changes how a fight plays out.
  private random() { return (this.seed = this.seed * 16807 % 2147483647) / 2147483647; }

  // World position. A step at the edge is about .5, a body going under is 2.
  touch(x:number, y:number, now:number, power:number) {
    if (this.rings.length > 11) this.rings.shift();
    this.rings.push({ x: x - this.pool.x + this.w / 2, y: y - this.pool.y + this.h / 2, at: now, power, life: .5 + power * .6 });
    this.hidden = Math.max(this.hidden, now + 4);
  }
  // Someone went under: rings, then their air.
  swallow(x:number, y:number, now:number) {
    for (const wait of [0, .16, .34]) this.touch(x, y, now + wait, 2 - wait * 2);
    for (let i = 0; i < 9; i++) this.bubbles.push({ x: x - this.pool.x + this.w / 2 + this.random() * 18 - 9, y: y - this.pool.y + this.h / 2 + this.random() * 6 - 3, at: now + .35 + i * .13 });
  }
  // moon: how far along the pool its light falls, -1 to 1. near: somebody stands close by.
  tick(now:number, moon:number, near:boolean) {
    if (near) this.hidden = Math.max(this.hidden, now + 1.5);
    const frame = Math.floor(now / FRAME);
    if (frame === this.drawn) return;
    if (now < this.drawn * FRAME) { this.rings.length = this.bubbles.length = this.nextBubble = this.hidden = 0; } // the clock was set back
    this.drawn = frame;
    if (now > this.nextBubble) {
      const a = this.random() * Math.PI * 2, r = .75 * Math.sqrt(this.random());
      if (this.nextBubble) this.bubbles.push({ x: this.w / 2 + Math.cos(a) * r * this.pool.rx, y: this.h / 2 + Math.sin(a) * r * this.pool.ry, at: now });
      this.nextBubble = now + .7 + this.random() * 1.6;
    }
    for (const b of this.bubbles) if (now > b.at + .5) this.rings.push({ x: b.x, y: b.y, at: now, power: .45, life: .6 });
    this.bubbles = this.bubbles.filter(b => now <= b.at + .5);
    this.rings = this.rings.filter(r => now < r.at + r.life);
    this.paint(now, moon);
  }
  destroy() { this.spr.destroy({ texture: true, textureSource: true }); }

  private paint(t:number, moon:number) {
    const { w, h, px, depth, pool: { rx, ry, x: phase } } = this, rings = this.rings.filter(r => t >= r.at);
    for (let y = 0; y < h; y++) {
      const dy = y + .5 - h / 2;
      // The moon's light breaks into bars that sway row by row.
      const mx = w / 2 + moon * rx * .55 + Math.sin(y * 1.3 + t * 1.7) * 4 + Math.sin(y * .7 - t) * 3;
      const mw = (7 + 6 * Math.sin(y * 2.1 + t * 1.3 + phase)) * (1 - Math.abs(dy) / ry);
      for (let x = 0; x < w; x++) {
        const i = y * w + x, d = depth[i];
        if (d < 0) continue;
        if (d === 2) { px[i] = (dy < 0 ? FAR : LIP)[(x * 7 + y * 3) % 5 ? 1 : 0]; continue; }
        // The bank stands above the water and shades it at the back.
        if (dy < 0 && depth[i - w] === 2) { px[i] = SHADE; continue; }
        const sway = Math.sin(x * .19 + y * .8 + t * 1.5 + phase) + Math.sin(x * -.11 + y * 1.75 + t * 1.05) + .6 * Math.sin(x * .43 + y * .35 - t * 2.1);
        let v = 1.6 + dy / ry * .55 + sway * .62;
        for (const r of rings) {
          const age = t - r.at, off = Math.hypot(x - r.x, (y - r.y) * FLAT) - 2 - age * RING;
          if (off > 2.5 || off < -6) continue;
          const fade = r.power * (1 - age / r.life);
          v += off > -1.6 ? 2.9 * fade : -1.6 * fade;
        }
        if (Math.abs(x - mx) < mw && sway > -.7) { if (sway > .9) { px[i] = MOON; continue; } v += 1.6; }
        // Water laps up and down the near bank.
        if (dy > 0 && d > .93 + .04 * Math.sin(x * .16 + t * 1.8 + phase)) { px[i] = FOAM; continue; }
        px[i] = TONES[Math.max(0, Math.min(5, Math.round(v)))];
      }
    }
    const dot = (x:number, y:number, c:number) => { x = Math.round(x); y = Math.round(y); const i = y * w + x; if (x >= 0 && x < w && depth[i] >= 0 && depth[i] < 1) px[i] = c; };
    for (const p of this.pads) {
      // Pads ride whatever passes under them.
      let lift = Math.sin(t * 1.2 + p.x) > .6 ? 1 : 0;
      for (const r of rings) if (Math.abs(Math.hypot(p.x - r.x, (p.y - r.y) * FLAT) - (t - r.at) * RING) < 5 && r.power > .4) lift = -1;
      const cx = p.x + Math.sin(t * .5 + p.x) * 1.5, cy = p.y + lift;
      for (let y = -1; y <= 2; y++) for (let x = -p.r; x <= p.r; x++) {
        if ((x / (p.r + .4)) ** 2 + ((y === 2 ? 1 : y) / 1.7) ** 2 >= 1 || (x > 0 && y === 0 && x > p.r - 2)) continue;
        dot(cx + x, cy + y, y === 2 ? PADDARK : y < 0 ? PADLIT : PAD);
      }
      if (p.bloom) { dot(cx - 1, cy - 2, BLOOM); dot(cx, cy - 2, BLOOM); dot(cx - 1, cy - 1, BLOOM); }
    }
    for (const b of this.bubbles) {
      const age = t - b.at; if (age < 0) continue;
      dot(b.x, b.y, TONES[5]);
      if (age > .16) for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) dot(b.x + x, b.y + y, y < 0 ? TONES[5] : TONES[4]);
      if (age > .16) dot(b.x, b.y, TONES[2]);
    }
    // Something looks out now and then while nobody is near.
    const turn = (t + phase % 11) % 11, place = Math.floor((t + phase % 11) / 11);
    if (t > this.hidden && turn > 6 && turn < 9.6) {
      const x = w / 2 + Math.sin(place * 2.4 + phase) * rx * .4, y = h / 2 - ry * .1, up = turn > 6.25 && turn < 9.35;
      for (let k = -4; k <= 4; k++) { dot(x + k, y + 1, HEAD); if (up && Math.abs(k) < 4) dot(x + k, y, HEAD); if (up && Math.abs(k) < 3) dot(x + k, y - 1, HEAD); }
      if (up && !(turn > 7.6 && turn < 7.75)) { dot(x - 2, y, EYE); dot(x + 2, y, EYE); }
    }
    this.g.putImageData(this.img, 0, 0);
    this.spr?.texture.source.update();
  }
}
