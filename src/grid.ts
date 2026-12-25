// Pixel canvas used by the procedural art. Shapes are given in "design units" and scaled by K to real pixels.
// Volumes (capsules, spheres, polygons) are shaded with a 4-step ramp lit from the upper left, and every
// part gets a dark contour where it overlaps something drawn earlier, the way a pixel artist separates limbs.
export const K = 2;
export const M = 3; // feet sit M design px above the frame bottom
const D2R = Math.PI / 180;
export const dn = (a: number) => [Math.sin(a * D2R), Math.cos(a * D2R)]; // 0 = down, 90 = forward, 180 = up
export const up = (a: number) => [Math.sin(a * D2R), -Math.cos(a * D2R)]; // 0 = up, + = lean forward
export const add = (p: Vec, v: Vec, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];
export const lerp = (a: Vec, b: Vec, t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
// warm highlights, cool shadows: a ramp reads as a material instead of a flat fill
function hue(hex: string, dr: number, dg: number, db: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = [((n >> 16) & 255) + dr, ((n >> 8) & 255) + dg, (n & 255) + db].map((v) => Math.max(0, Math.min(255, Math.round(v))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
const RAMPS: Record<string,string[]> = {};
export function ramp(base: string, dim = 1) {
  const key = base + dim;
  if (RAMPS[key]) return RAMPS[key];
  const b = dim === 1 ? base : shade(base, dim);
  return (RAMPS[key] = [hue(shade(b, 0.42), -6, -4, 14), hue(shade(b, 0.68), -4, -2, 8), b, hue(shade(b, 1.28), 8, 5, -4)]);
}
const L = (() => { const v = [-0.5, -0.62, 0.6]; const m = Math.hypot(...v); return v.map((x) => x / m); })();
const lvl = (i: number) => (i > 0.72 ? 3 : i > 0.3 ? 2 : i > -0.1 ? 1 : 0);

export type Rect = { x:number; y:number; w:number; h:number };
export type Point = { x:number; y:number };
type Vec = number[];
export class Grid {
  k:number;
  w:number;
  h:number;
  c:(string|null)[];
  id:Int16Array;
  part:number;
  constructor(w: number, h: number, k = K) { this.k = k; this.w = Math.round(w * k); this.h = Math.round(h * k); this.c = new Array(this.w * this.h).fill(null); this.id = new Int16Array(this.w * this.h); this.part = 0; }
  px(x: number, y: number, col: string) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !col) return;
    this.c[y * this.w + x] = col; this.id[y * this.w + x] = this.part;
  }
  at(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.c[y * this.w + x]; }
  // one design pixel, which is k by k real ones
  set(x: number, y: number, col: string) { this.dot(x, y, col, this.k); }
  dot(x: number, y: number, col: string, n = 1) { const X = Math.floor(x * this.k), Y = Math.floor(y * this.k); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.px(X + i, Y + j, col); }
  get(x: number, y: number) { return this.at(Math.round(x * this.k), Math.round(y * this.k)); }
  // generic shaded fill: inside(x,y) -> null | {nx, ny, edge}
  fill(x0: number, y0: number, x1: number, y1: number, inside: (x:number,y:number)=>{nx:number;ny:number;edge:boolean}|null, rp: string[], contour = true) {
    this.part++;
    const X0 = Math.floor(x0), Y0 = Math.floor(y0), X1 = Math.ceil(x1), Y1 = Math.ceil(y1);
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const s = inside(x + 0.5, y + 0.5); if (!s) continue;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
      const i = y * this.w + x, under = this.c[i];
      let col;
      if (s.edge && contour && under && this.id[i] !== this.part) col = rp[0];
      else if (rp.length === 1) col = rp[0];
      else { const nz = Math.sqrt(Math.max(0, 1 - s.nx * s.nx - s.ny * s.ny)); col = rp[lvl(s.nx * L[0] + s.ny * L[1] + nz * L[2])]; }
      this.c[i] = col; this.id[i] = this.part;
    }
  }
  capsule(a: Vec, b: Vec, ra: number, rb: number, rp: string[], contour = true) {
    const k = this.k, A = [a[0] * k, a[1] * k], B = [b[0] * k, b[1] * k]; ra *= k; rb *= k;
    const d = [B[0] - A[0], B[1] - A[1]], dd = d[0] * d[0] + d[1] * d[1] || 1e-6, R = Math.max(ra, rb) + 1;
    this.fill(Math.min(A[0], B[0]) - R, Math.min(A[1], B[1]) - R, Math.max(A[0], B[0]) + R, Math.max(A[1], B[1]) + R, (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - A[0]) * d[0] + (y - A[1]) * d[1]) / dd));
      const cx = A[0] + d[0] * t, cy = A[1] + d[1] * t, r = ra + (rb - ra) * t;
      const ox = x - cx, oy = y - cy, dist = Math.hypot(ox, oy);
      if (dist > r) return null;
      return { nx: ox / Math.max(r, 0.5), ny: oy / Math.max(r, 0.5), edge: dist > r - 1.05 };
    }, rp, contour);
  }
  sphere(c: Vec, r: number, rp: string[], contour = true) { this.capsule(c, c, r, r, rp, contour); }
  // polygon in design units; shaded as a slightly domed plate around its centroid
  poly(pts: Vec[], rp: string[], contour = true, dome = 0.6) {
    const k = this.k, P = pts.map((p) => [p[0] * k, p[1] * k]);
    const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
    const cx = xs.reduce((a, b) => a + b) / P.length, cy = ys.reduce((a, b) => a + b) / P.length;
    const rx = (Math.max(...xs) - Math.min(...xs)) / 2 + 0.5, ry = (Math.max(...ys) - Math.min(...ys)) / 2 + 0.5;
    const inP = (x: number, y: number) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    this.fill(Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1, (x, y) => {
      if (!inP(x, y)) return null;
      const edge = !inP(x + 1, y) || !inP(x - 1, y) || !inP(x, y + 1) || !inP(x, y - 1);
      return { nx: ((x - cx) / rx) * dome, ny: ((y - cy) / ry) * dome, edge };
    }, rp, contour);
  }
  // flat thin stroke (no shading), real-pixel width w
  stroke(a: Vec, b: Vec, col: string, w = 1) {
    const k = this.k, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * k * 1.5) + 1;
    for (let i = 0; i <= n; i++) { const t = i / n; const x = (a[0] + (b[0] - a[0]) * t) * k, y = (a[1] + (b[1] - a[1]) * t) * k; for (let j = 0; j < w; j++) for (let q = 0; q < w; q++) this.px(x + q - (w >> 1), y + j - (w >> 1), col); }
  }
  // flat helpers (effects)
  disc(p: Vec, r: number, col: string) { this.capsule(p, p, r, r, [col], false); }
  line(a: Vec, b: Vec, r: number, col: string, r2 = r) { this.capsule(a, b, r, r2, [col], false); }
  ellipse(cx: number, cy: number, rx: number, ry: number, col: string | ((x:number,y:number)=>string)) {
    const k = this.k, RX = rx * k, RY = ry * k;
    for (let j = -Math.ceil(RY); j <= RY; j++) for (let i = -Math.ceil(RX); i <= RX; i++) if ((i * i) / (RX * RX) + (j * j) / (RY * RY) <= 1) this.px(cx * k + i, cy * k + j, typeof col === 'function' ? col(i / k, j / k) : col);
  }
  // shaded ellipse body
  blob(c: Vec, rx: number, ry: number, rp: string[], contour = true) {
    const k = this.k, C = [c[0] * k, c[1] * k], RX = rx * k, RY = ry * k;
    this.fill(C[0] - RX - 1, C[1] - RY - 1, C[0] + RX + 1, C[1] + RY + 1, (x, y) => {
      const nx = (x - C[0]) / RX, ny = (y - C[1]) / RY, d = nx * nx + ny * ny;
      if (d > 1) return null;
      return { nx, ny, edge: Math.hypot((x - C[0]) / (RX - 1), (y - C[1]) / (RY - 1)) > 1 };
    }, rp, contour);
  }
  // selective outline: each silhouette pixel takes a very dark version of its neighbour's colour
  outline(fixed: string) {
    const add: [number,number,string][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.c[y * this.w + x]) continue;
      const n = this.at(x + 1, y) || this.at(x - 1, y) || this.at(x, y + 1) || this.at(x, y - 1);
      if (n) add.push([x, y, n]);
    }
    for (const [x, y, n] of add) this.c[y * this.w + x] = fixed || hue(shade(n, 0.22), -4, -6, 6);
  }
  // swing smear: a filled crescent around centre c from angle a0 to a1 (dn angles), drawn only on empty pixels
  smear(c: Vec, a0: number, a1: number, r0: number, r1: number, cols: string[]) {
    const k = this.k, n = Math.ceil(Math.abs(a1 - a0) * r1 * k * 0.03) + 8;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + (a1 - a0) * t, th = t * t;
      const inner = r1 - (r1 - r0) * th;
      for (let r = inner; r <= r1; r += 0.5 / k) {
        const q = add(c, dn(a), r);
        const X = Math.round(q[0] * k), Y = Math.round(q[1] * k);
        if (this.at(X, Y)) continue;
        this.px(X, Y, r > r1 - 1.2 && t > 0.3 ? cols[1] : cols[0]);
      }
    }
  }
}
export const box = (x0: number, y0: number, x1: number, y1: number) => ({ x: Math.floor(x0), y: Math.floor(y0), w: Math.max(1, Math.ceil(x1 - x0)), h: Math.max(1, Math.ceil(y1 - y0)) });
export const kb = (b: Rect, k = K) => (b ? { x: Math.floor(b.x * k), y: Math.floor(b.y * k), w: Math.ceil(b.w * k), h: Math.ceil(b.h * k) } : null);
export const kp = (p: Point, k = K) => ({ x: Math.round(p.x * k), y: Math.round(p.y * k) });
