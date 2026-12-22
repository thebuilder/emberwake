// Humanoid puppets: a skeleton posed per frame, skinned with shaded capsules, plates and spheres.
import { Grid, M, K, add, box, dn, kb, kp, lerp, ramp, up } from '../../src/grid.ts';

// Design units (x K = pixels). th/sh thigh+shin, to torso, hr head radius, ua/fa arm, lw limb radius,
// tw torso radius, foot length. carry = how the weapon is held when not attacking.
export const CHARS = {
  vael: { W: 64, H: 66, th: 7.5, sh: 7.5, to: 12, hr: 4.2, ua: 6, fa: 6, lw: 1.6, tw: 3.6, foot: 3.2, spd: 0.9,
    skin: '#eab38c', hair: '#c63f2b', style: 'pony', chest: '#2a8a77', tabard: '#2a8a77', trim: '#d8a84a', pants: '#3a3356', boots: '#6e4128',
    belt: '#4e2e1e', bracer: '#6e4128', sleeve: '#2a8a77', weapon: 'sword', wl: 18, metal: '#dfe7f0', grip: '#4e2e1e', guard: '#d8a84a',
    carry: 'low', heavy: 'spin', scarf: '#e9dcb4', smear: ['#ffe4a8', '#fffaf0'] },
  torvin: { W: 64, H: 64, th: 5.5, sh: 5, to: 11, hr: 4.6, ua: 6, fa: 5.5, lw: 2.1, tw: 5, foot: 3.6, spd: 1.12,
    skin: '#e2a37a', hair: '#dc8a2c', beard: '#dc8a2c', helm: '#9aa3ae', chest: '#8e96a3', mail: 1, tabard: '#8a3a2e', trim: '#c8963e', pants: '#5a3a30',
    boots: '#3a2a28', belt: '#6a4426', bracer: '#6a4426', sleeve: '#8a3a2e', pauldron: '#9aa3ae', weapon: 'hammer', wl: 15, twoh: 1, wback: 4.5, metal: '#aab3be', grip: '#7a5232',
    carry: 'shoulder', heavy: 'slam', smear: ['#ffe4a8', '#fffaf0'] },
  sirra: { W: 96, H: 70, th: 8, sh: 8, to: 12, hr: 4.1, ua: 6.2, fa: 6.2, lw: 1.5, tw: 3.4, foot: 3.1, spd: 0.85,
    skin: '#8a5a3c', hair: '#efeadc', style: 'pony', chest: '#3558a8', tabard: '#3558a8', trim: '#efe6c8', pants: '#252a48', boots: '#b48a56',
    belt: '#efe6c8', bracer: '#d0a848', sleeve: '#8a5a3c', weapon: 'spear', wl: 23, wback: 9, metal: '#dfe7f0', grip: '#6b4a2e',
    carry: 'spear', thrust: 1, heavy: 'spin', scarf: '#d04a3a', smear: ['#bfe6ff', '#ffffff'] },
  maelis: { W: 72, H: 68, th: 7, sh: 7, to: 12, hr: 4.2, ua: 5.8, fa: 5.8, lw: 1.5, tw: 3.7, foot: 3, spd: 0.95,
    skin: '#dcb490', hair: '#2a2030', style: 'hood', hood: '#5a3a82', chest: '#5a3a82', tabard: '#5a3a82', robe: 1, trim: '#d8b84a', pants: '#2e2440', boots: '#3a2a30',
    belt: '#d8b84a', sleeve: '#5a3a82', weapon: 'staff', wl: 17, wback: 8, metal: '#a8f0ff', grip: '#6b4a2e',
    carry: 'spear', heavy: 'slam', smear: ['#e0b0ff', '#ffffff'] },
  gnasher: { W: 48, H: 48, th: 5, sh: 5, to: 8, hr: 4.3, ua: 5, fa: 5, lw: 1.35, tw: 3.1, foot: 2.8, spd: 1, wind: 1.9, hunch: 10,
    skin: '#7fa844', chest: '#6b4a2e', tabard: '#5a3e26', pants: '#4e3a26', boots: '#7fa844', belt: '#3a2a1c', sleeve: '#7fa844',
    goblin: 1, eye: '#ffde3a', weapon: 'club', wl: 10, metal: '#7d5434', grip: '#7d5434', carry: 'shoulder', heavy: 'slam', smear: ['#ffc8a0', '#fff0e0'] },
  hollow: { W: 80, H: 64, th: 7, sh: 8, to: 11, hr: 4, ua: 6, fa: 6, lw: 1.05, tw: 2.5, foot: 3, spd: 1.1, wind: 1.7,
    skin: '#ddd6be', chest: '#ddd6be', ribs: 1, tabard: '#3b4150', trim: '#6a2a2a', pants: '#ddd6be', boots: '#4a4f5c', belt: '#6a2a2a', sleeve: '#ddd6be',
    skull: 1, helm: '#6e5c4a', eye: '#ff4a3a', weapon: 'spear', wl: 26, wback: 9, metal: '#c9d0d8', grip: '#6b4a2e', carry: 'spear', thrust: 1, heavy: 'spin', smear: ['#ffc8b0', '#fff0e8'] },
  ironjaw: { W: 80, H: 72, th: 9, sh: 8, to: 14, hr: 5, ua: 8, fa: 7, lw: 2.7, tw: 6.8, foot: 4.2, spd: 1.35, wind: 1.6,
    skin: '#a8745a', chest: '#4c505c', plate: 1, tabard: '#5a2a26', pants: '#3a3036', boots: '#262022', belt: '#6a4a2a', bracer: '#4c505c', sleeve: '#a8745a',
    helm: '#6c717c', horns: '#e9dfc6', tusks: 1, pauldron: '#6c717c', eye: '#ffe08a', weapon: 'mace', wl: 15, metal: '#8a919c', grip: '#5a3a26',
    carry: 'shoulder', heavy: 'slam', smear: ['#ffc8a0', '#fff0e0'] },
  warlord: { W: 104, H: 98, th: 11, sh: 11, to: 17, hr: 6, ua: 9, fa: 9, lw: 2.9, tw: 7, foot: 4.8, spd: 1.2, wind: 1.5,
    skin: '#6a4a5a', chest: '#3a2f42', plate: 1, tabard: '#6a1a20', trim: '#c8963e', pants: '#241a28', boots: '#1a121c', belt: '#c8963e', bracer: '#3a2f42', sleeve: '#3a2f42',
    helm: '#3a3046', fullhelm: 1, horns: '#d9cfb0', pauldron: '#3a3046', spikes: 1, cape: '#8a1f24', eye: '#ff7a2a',
    weapon: 'greatsword', wl: 30, twoh: 1, metal: '#c4ccd6', grip: '#3a2a1e', guard: '#c8963e', edge: '#ff9a4a', carry: 'shoulder', heavy: 'spin', smear: ['#ffb08a', '#fff0e0'] },
};

const P = (o) => ({ y: 0, x: 0, l: 8, hf: 26, kf: 38, hb: -18, kb: 24, sf: 25, ef: 45, sb: 15, eb: 105, w: 135, ...o });
const CARRY = {
  low: { sf: 22, ef: 55, sb: 20, eb: 105, w: 62 },
  shoulder: { sf: 14, ef: 112, sb: 20, eb: 100, w: 214 },
  shoulder1: { sf: 22, ef: 150, sb: 15, eb: 105, w: 214 }, // one-handed weapons shown in front
  spear: { sf: 16, ef: 74, sb: 10, eb: 60, w: 166 },
};

function humanAnims(S) {
  const C = CARRY[S.carry === 'shoulder' && !S.twoh ? 'shoulder1' : S.carry], A = {};
  const h = S.hunch || 0;
  const Q = (o) => P({ ...C, l: 8 + h, ...o });
  // breathing: the hips sink a little and the weapon arm bobs
  A.idle = [0, 1, 2, 1].map((i) => ({ p: Q({ kf: 38 + i * 4, kb: 24 + i * 4, hf: 26 + i, l: 8 + h + i, sf: C.sf + i * 2, w: C.w + i }), d: 180 }));
  A.walk = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    return { p: Q({ hf: 6 + 26 * s, kf: 8 + 26 * Math.max(0, c), hb: -6 - 26 * s, kb: 8 + 26 * Math.max(0, -c), sf: C.sf - 6 * s, sb: C.sb + 22 * s, hair: s }), d: 90 };
  });
  A.run = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const arm = S.carry === 'low' ? { sf: -30 + 40 * s, ef: 40, w: -40 + 30 * s } : { sf: C.sf - 8 * s };
    return { p: Q({ l: 18 + h, y: 1.5 * Math.abs(c), hf: 14 + 42 * s, kf: 20 + 60 * Math.max(0, c), hb: -14 - 42 * s, kb: 20 + 60 * Math.max(0, -c), sb: -40 * s + 20, eb: 70, hair: 2, ...arm }), d: 75 };
  });
  const sm = (a0, a1) => ({ smear: [a0, a1] });
  if (S.thrust) {
    A.atk1 = [
      { p: Q({ l: -8, x: -2, hf: 10, kf: 14, hb: -24, kb: 12, sf: 55, ef: 30, sb: 40, eb: 40, w: 92 }), d: 140 },
      { p: Q({ l: 16, x: 4, hf: 38, kf: 22, hb: -32, kb: 4, sf: 90, ef: 0, sb: 82, eb: 4, w: 90 }), d: 90, hit: 'w' },
      { p: Q({ l: 16, x: 4, hf: 38, kf: 22, hb: -32, kb: 4, sf: 88, ef: 0, sb: 80, eb: 4, w: 90 }), d: 90, hit: 'w' },
      { p: Q({ l: 6, sf: 50, ef: 30, sb: 30, w: 110 }), d: 150 },
    ];
  } else {
    A.atk1 = [
      { p: Q({ l: -4, hf: 24, kf: 14, hb: -26, kb: 34, sf: 200, ef: 35, sb: 10, eb: 90, w: 245 }), d: 70 },
      { p: Q({ l: 14, hf: 32, kf: 22, hb: -24, kb: 6, sf: 100, ef: 0, sb: -50, eb: 20, w: 100, ...sm(240, 100) }), d: 55, hit: 'w' },
      { p: Q({ l: 16, hf: 32, kf: 22, hb: -24, kb: 6, sf: 55, ef: -10, sb: -50, eb: 20, w: 40, ...sm(100, 40) }), d: 65, hit: 'w' },
      { p: Q({ l: 8, sf: 40, ef: 30, w: 70 }), d: 90 },
    ];
  }
  A.atk2 = [
    { p: Q({ l: 10, hf: 26, kf: 24, hb: -18, kb: 8, sf: 20, ef: -10, sb: -30, w: 15 }), d: 60 },
    { p: Q({ l: 8, hf: 30, kf: 16, hb: -22, kb: 6, sf: 115, ef: 15, sb: -50, w: 150, ...sm(15, 150) }), d: 55, hit: 'w' },
    { p: Q({ l: 0, hf: 30, kf: 16, hb: -22, kb: 6, sf: 160, ef: 10, sb: -40, w: 190, ...sm(150, 190) }), d: 65, hit: 'w' },
    { p: Q({ sf: 80, ef: 40, w: 130 }), d: 90 },
  ];
  A.atk3 = [
    { p: Q({ y: 1, l: -12, hf: 30, kf: 18, hb: -28, kb: 40, sf: 198, ef: 25, sb: 185, eb: 35, w: 228 }), d: 120 },
    { p: Q({ l: 30, hf: 46, kf: 56, hb: -32, kb: 12, sf: 80, ef: -5, sb: 70, eb: 0, w: 70, ...sm(225, 70) }), d: 55, hit: 'w' },
    { p: Q({ l: 32, hf: 46, kf: 56, hb: -32, kb: 12, sf: 62, ef: -12, sb: 55, eb: 0, w: 45, ...sm(70, 45) }), d: 80, hit: 'w' },
    { p: Q({ l: 24, hf: 38, kf: 46, hb: -28, kb: 12, sf: 55, ef: -8, sb: 45, w: 50 }), d: 180 },
    { p: Q({}), d: 90 },
  ];
  // swing backwards at a foe behind you
  A.back = [
    { p: Q({ l: 6, sf: 60, ef: 20, w: 80, sb: -20 }), d: 60 },
    { p: Q({ l: 16, hf: 22, kf: 24, hb: -30, kb: 8, sf: -95, ef: -5, sb: 40, eb: 20, w: -100, ...sm(80, -100) }), d: 55, hit: 'w' },
    { p: Q({ l: 18, hf: 22, kf: 24, hb: -30, kb: 8, sf: -110, ef: -10, sb: 40, eb: 20, w: -125, ...sm(-100, -125) }), d: 80, hit: 'w' },
    { p: Q({ l: 8, sf: -40, ef: 40, w: -20 }), d: 110 },
  ];
  // hold attack: wind up, then release a heavy
  A.charge = [0, 1].map((i) => ({ p: Q({ l: -14, y: -1, hf: 24, kf: 44, hb: -22, kb: 44, sf: -65 - i * 4, ef: 30, sb: -40, eb: 40, w: -125 - i * 4, glow: 1 + i }), d: 90 }));
  if (S.heavy === 'slam') {
    A.heavy = [
      { p: Q({ y: 6, l: -14, hf: 20, kf: 50, hb: -10, kb: 60, sf: 180, ef: 0, sb: 175, eb: 0, w: 190, air: 1 }), d: 130 },
      { p: Q({ l: 36, hf: 52, kf: 72, hb: -36, kb: 22, sf: 70, ef: -5, sb: 62, eb: 0, w: 38, ...sm(190, 38) }), d: 70, hit: 'wave' },
      { p: Q({ l: 36, hf: 52, kf: 72, hb: -36, kb: 22, sf: 66, ef: -8, sb: 60, eb: 0, w: 34 }), d: 150, hit: 'wave' },
      { p: Q({ l: 22, hf: 40, kf: 50, hb: -28, kb: 16, sf: 50, ef: 0, sb: 40, w: 50 }), d: 170 },
    ];
  } else {
    const legs = { hf: 32, kf: 30, hb: -32, kb: 30 };
    A.heavy = [
      { p: Q({ ...legs, l: 6, sf: 100, ef: 0, sb: -70, w: 100, ...sm(-120, 100) }), d: 55, hit: 'w' },
      { p: Q({ ...legs, l: 0, sf: 15, ef: 0, sb: 60, w: 12, ...sm(100, 12) }), d: 50, hit: 'w' },
      { p: Q({ ...legs, l: -4, sf: -90, ef: 0, sb: 80, w: -92, ...sm(12, -92) }), d: 50, hit: 'w' },
      { p: Q({ ...legs, l: 0, sf: -170, ef: 0, sb: 40, w: -172, ...sm(-92, -172) }), d: 50, hit: 'w' },
      { p: Q({ ...legs, l: 8, sf: 96, ef: 0, sb: -70, w: 96, ...sm(188, 96) }), d: 60, hit: 'w' },
      { p: Q({ l: 6, sf: 60, ef: 20, w: 70 }), d: 160 },
    ];
  }
  A.dash = [0, 1].map((i) => ({ p: Q({ l: 26, hf: 55 - i * 20, kf: 25 + i * 25, hb: -45 - i * 5, kb: 25 - i * 5, sf: 95, ef: 0, sb: -70, eb: 10, w: 92, hair: 2 }), d: 90, hit: 'w' }));
  A.jump = [{ p: Q({ air: 1, l: 6, hf: 60, kf: 95, hb: 10, kb: 85, sf: S.carry === 'shoulder' ? C.sf : 130, ef: S.carry === 'shoulder' ? C.ef : 30, sb: -50, eb: 30, w: S.carry === 'shoulder' ? C.w : 160, hair: -2 }), d: 100 }];
  A.fall = [{ p: Q({ air: 1, l: 4, hf: 30, kf: 55, hb: -10, kb: 45, sf: S.carry === 'shoulder' ? C.sf : 110, ef: S.carry === 'shoulder' ? C.ef : 30, sb: -40, eb: 30, w: S.carry === 'shoulder' ? C.w : 140, hair: 2 }), d: 100 }];
  A.jatk = [
    { p: Q({ air: 1, l: -6, hf: 50, kf: 85, hb: 0, kb: 70, sf: 175, ef: 0, sb: -40, w: 205 }), d: 70 },
    { p: Q({ air: 1, l: 20, hf: 60, kf: 75, hb: 10, kb: 70, sf: 78, ef: -20, sb: -60, w: 42, ...sm(205, 42) }), d: 300, hit: 'w' },
  ];
  A.jkick = [
    { p: Q({ air: 1, l: -4, hf: 70, kf: 110, hb: 20, kb: 90, sf: 140, ef: 30, sb: -60, w: 210 }), d: 60 },
    { p: Q({ air: 1, l: -16, hf: 96, kf: 0, hb: 22, kb: 95, sf: 150, ef: 30, sb: -70, eb: 20, w: 215, hair: 2 }), d: 400, hit: 'foot' },
  ];
  A.plunge = [{ p: Q({ air: 1, l: 4, hf: 45, kf: 85, hb: 10, kb: 85, sf: 8, ef: 0, sb: 20, eb: 0, w: 0, hair: -2 }), d: 100, hit: 'w' }];
  A.hurt = [
    { p: Q({ l: -22, hf: 16, kf: 20, hb: -22, kb: 14, sf: -30, ef: 20, sb: -55, eb: 30, w: S.carry === 'shoulder' ? -40 : 40, hl: -15, ouch: 1 }), d: 140 },
    { p: Q({ l: -10, hf: 14, kf: 18, hb: -18, kb: 12, sf: -10, ef: 30, sb: -40, eb: 30, w: S.carry === 'shoulder' ? -25 : 60, ouch: 1 }), d: 140 },
  ];
  A.down = [
    { p: Q({ air: 1, l: -55, hf: 45, kf: 30, hb: 20, kb: 40, sf: -120, ef: 0, sb: -140, eb: 0, w: -70, ouch: 1, hair: 3 }), d: 100 },
    { p: Q({ lie: 1, l: -90, hf: 86, kf: 4, hb: 80, kb: 14, sf: -165, ef: 0, sb: -150, eb: 0, w: -115, ouch: 1, hair: 3 }), d: 100 },
  ];
  A.getup = [
    { p: Q({ l: -35, hf: 72, kf: 62, hb: 62, kb: 92, sf: -40, ef: 10, sb: -30, w: -20 }), d: 150 },
    { p: Q({ l: 20, hf: 82, kf: 82, hb: -20, kb: 112, sf: 30, ef: 30, sb: -10, w: 100 }), d: 150 },
  ];
  A.magic = [
    { p: Q({ l: -4, sf: 150, ef: 10, sb: 150, eb: 10, w: 176 }), d: 150 },
    { p: Q({ l: -8, hf: 16, kf: 8, hb: -18, kb: 6, sf: 176, ef: 0, sb: 174, eb: 0, w: 180, glow: 2, hair: 3 }), d: 500 },
  ];
  A.ride = [0, 1].map((i) => ({ p: Q({ seat: 1, l: 6 + i * 2, hf: 75, kf: 80, hb: 68, kb: 84, sb: 30, eb: 40, sf: C.sf + i * 4, hair: i }), d: 150 }));
  // grab, knee and throw keep the weapon in the far hand
  const hold = S.carry === 'low' ? { wh: 'B', sb: -20, eb: 30, w: 30 } : { wh: 'B', sb: 20, eb: 140, w: 220 };
  A.grab = [{ p: Q({ ...hold, l: 6, hf: 20, kf: 18, hb: -18, kb: 10, sf: 84, ef: 0 }), d: 200 }];
  A.knee = [
    { p: Q({ ...hold, l: -4, hf: 60, kf: 100, hb: -10, kb: 10, sf: 78, ef: 0 }), d: 70 },
    { p: Q({ ...hold, l: -10, hf: 98, kf: 92, hb: -8, kb: 8, sf: 74, ef: 0 }), d: 90, hit: 'knee' },
    { p: Q({ ...hold, l: 4, hf: 30, kf: 30, hb: -14, kb: 10, sf: 82, ef: 0 }), d: 90 },
  ];
  A.throw = [
    { p: Q({ ...hold, l: -16, hf: 22, kf: 34, hb: -20, kb: 30, sf: 140, ef: 10 }), d: 100 },
    { p: Q({ ...hold, l: -20, hf: 18, kf: 20, hb: -18, kb: 20, sf: 182, ef: 0 }), d: 100 },
    { p: Q({ ...hold, l: 24, hf: 40, kf: 30, hb: -30, kb: 8, sf: 95, ef: 0 }), d: 180 },
  ];
  A.held = [{ p: Q({ l: -14, hf: 10, kf: 30, hb: -10, kb: 40, sf: -20, ef: 10, sb: -30, eb: 10, w: S.carry === 'shoulder' ? -40 : 30, hl: -10, ouch: 1, air: 1, y: 4 }), d: 200 }];
  // shouldered weapons rest behind the body while moving around
  if (S.carry === 'shoulder' && S.twoh) for (const t in A) for (const fr of A[t]) if (['idle', 'walk', 'run', 'jump', 'fall', 'ride'].includes(t) || fr.p.w === C.w) fr.p.wb = 1;
  return A;
}

// 2-bone IK: elbow position for a shoulder s reaching target t, or null if out of reach
function solveArm(s, t, a, b) {
  const dx = t[0] - s[0], dy = t[1] - s[1], d = Math.hypot(dx, dy);
  if (d > (a + b) * 1.02 || d < Math.abs(a - b) + 0.01) return null;
  const dd = Math.min(d, a + b - 0.01), ang = Math.acos(Math.max(-1, Math.min(1, (a * a + dd * dd - b * b) / (2 * a * dd))));
  const base = Math.atan2(dy, dx);
  const e1 = [s[0] + Math.cos(base + ang) * a, s[1] + Math.sin(base + ang) * a], e2 = [s[0] + Math.cos(base - ang) * a, s[1] + Math.sin(base - ang) * a];
  // keep the bend anatomical: the forearm turns the same way as a positive ef/eb (down -> forward -> up)
  const ok = (e) => { const ua = Math.atan2(e[0] - s[0], e[1] - s[1]), fa = Math.atan2(t[0] - e[0], t[1] - e[1]); let r = fa - ua; while (r > Math.PI) r -= 2 * Math.PI; while (r < -Math.PI) r += 2 * Math.PI; return r >= 0; };
  return ok(e1) ? e1 : e2;
}
// head frame helpers: f = facing direction, u = head up
function headPts(c, f, u, r, a0, a1, n = 10) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; pts.push(add(add(c, f, Math.cos(a) * r), u, Math.sin(a) * r)); }
  return pts;
}
const H = (c, f, u, x, y) => add(add(c, f, x), u, y);

function drawWeapon(g, S, hand, a, glow, dim = 1) {
  const d = dn(a), pp = [-d[1], d[0]];
  const tip = add(hand, d, S.wl), base = add(hand, d, -(S.wback || 2));
  const R = (c) => ramp(c, dim);
  const k = S.weapon;
  let r = 2;
  if (k === 'sword' || k === 'greatsword') {
    const big = k === 'greatsword';
    g.capsule(add(hand, d, -2), add(hand, d, 1.5), 0.7, 0.7, R(S.grip));
    g.sphere(add(hand, d, -2.4), big ? 1.2 : 0.9, R(S.guard));
    g.capsule(add(tip, d, -S.wl + 2.2), tip, big ? 1.9 : 0.95, big ? 0.9 : 0.35, R(S.metal));
    g.stroke(add(hand, d, 3.5), add(tip, d, -1.5), big ? S.edge : ramp(S.metal)[3], 1);
    g.capsule(add(add(hand, d, 1.8), pp, big ? -3.6 : -2.6), add(add(hand, d, 1.8), pp, big ? 3.6 : 2.6), big ? 1 : 0.7, big ? 1 : 0.7, R(S.guard));
    r = big ? 3 : 2;
  } else if (k === 'hammer') {
    g.capsule(base, add(tip, d, 1.5), 0.75, 0.75, R(S.grip));
    const c = tip, hl = 4.8, hw = 2.9;
    g.poly([add(add(c, pp, -hl), d, -hw), add(add(c, pp, hl), d, -hw), add(add(c, pp, hl), d, hw), add(add(c, pp, -hl), d, hw)], R(S.metal));
    g.stroke(add(add(c, pp, -hl + 1.2), d, -hw + 0.5), add(add(c, pp, -hl + 1.2), d, hw - 0.5), ramp(S.metal)[0], 2);
    g.stroke(add(add(c, pp, hl - 1.2), d, -hw + 0.5), add(add(c, pp, hl - 1.2), d, hw - 0.5), ramp(S.metal)[0], 2);
    r = 5;
  } else if (k === 'club') {
    g.capsule(add(hand, d, -1.5), tip, 0.9, 2.4, R(S.grip));
    g.dot(...add(add(tip, d, -3), pp, 0.8), ramp(S.grip)[0], 2);
    r = 3;
  } else if (k === 'spear') {
    g.capsule(base, add(tip, d, -4), 0.55, 0.55, R(S.grip));
    g.poly([tip, add(add(tip, d, -4), pp, 1.6), add(tip, d, -6.5), add(add(tip, d, -4), pp, -1.6)], R(S.metal));
    g.capsule(add(tip, d, -6.5), add(tip, d, -7.5), 0.9, 0.9, R('#7a2a2a'));
  } else if (k === 'staff') {
    g.capsule(base, add(tip, d, -1.5), 0.6, 0.6, R(S.grip));
    g.capsule(add(tip, d, -3.2), add(tip, d, -2.2), 1.1, 1.1, R('#d8b84a'));
    g.sphere(tip, 2.1, [ramp(S.metal)[1], ramp(S.metal)[2], S.metal, '#ffffff']);
    r = 3;
  } else if (k === 'mace') {
    g.capsule(add(hand, d, -2.5), tip, 1.05, 1.05, R(S.grip));
    for (const q of [pp, [-pp[0], -pp[1]], d]) g.capsule(add(tip, q, 2.5), add(tip, q, 4.6), 1, 0.3, R(S.metal));
    g.sphere(tip, 3.3, R(S.metal));
    r = 5;
  }
  if (glow) { g.sphere(tip, glow > 1 ? 3.2 : 2.4, ['#ff8a2a', '#ffb24a', '#ffe08a', '#fffbe8'], false); }
  return { base, tip, r };
}

export function drawHumanoid(S, p) {
  const { W, H: HH } = S;
  const g = new Grid(W, HH);
  const gy = HH - M;
  const leg = (h, k) => { const kn = dn(h).map((v) => v * S.th); const an = add(kn, dn(h - k), S.sh); return [kn, an, add(an, dn(h - k + 90 - (p.toe || 0)), S.foot)]; };
  const [kF, aF, tF] = leg(p.hf, p.kf), [kB, aB, tB] = leg(p.hb, p.kb);
  let hy;
  if (p.lie) hy = gy - S.tw * 0.9;
  else if (p.air || p.seat) hy = gy - S.th - S.sh - S.lw - p.y;
  else hy = gy - Math.max(aF[1] + S.lw * 0.9, aB[1] + S.lw * 0.9, tF[1] + S.lw * 0.6, tB[1] + S.lw * 0.6, kF[1] + S.lw, kB[1] + S.lw) - p.y;
  const hip = [W / 2 + p.x, hy];
  const T = (q) => add(hip, q);
  const u = up(p.l), f = up(p.l + 90);
  const chest = add(hip, u, S.to - 2.5), neck = add(hip, u, S.to);
  const sho = add(hip, u, S.to - 1.6);
  const hu = up(p.l * 0.6 + (p.hl || 0)), hf = up(p.l * 0.6 + (p.hl || 0) + 90);
  const head = add(add(neck, hu, S.hr * 0.85), hf, S.goblin ? 1.2 : 0.3);
  const arm = (s, e, off) => { e = Math.max(e, 6); /* elbows only bend one way */ const sp = add(sho, f, off); const el = add(sp, dn(s), S.ua); return [sp, el, add(el, dn(s + e), S.fa)]; };
  let [sB, eB, hB] = arm(p.sb, p.eb, -0.8), twoGrip = false;
  const [sF, eF, hF] = arm(p.sf, p.ef, 0.8);
  // two-handed weapons: the far hand grabs the haft below the near hand (2-bone IK, elbow hangs down)
  if (S.twoh && p.wh !== 'B' && !p.wb) {
    const tgt = add(hF, dn(p.w), -3.6), ik = solveArm(sB, tgt, S.ua, S.fa);
    if (ik) { eB = ik; hB = tgt; twoGrip = true; }
  }
  const BK = 0.68; // far side is darker
  const R = (c, dim = 1) => ramp(c, dim);

  // ---- behind the body
  if (S.cape) {
    const sw = (p.hair || 0) * 1.5;
    g.poly([add(sho, f, -1), add(sho, f, -S.tw - 1), [hip[0] - S.tw - 6 - sw - Math.max(0, p.l) * 0.15, p.lie ? hip[1] + 2 : gy - 3], [hip[0] - 2 - sw, p.lie ? hip[1] + 3 : gy - 1], add(hip, f, -1)], R(S.cape, 0.85));
  }
  if (S.scarf) {
    // scarf tails stream out behind the neck, lifting with speed (p.hair)
    const sw = p.hair || 0, n0 = add(neck, f, -S.tw * 0.5);
    const a = add(n0, [-3.5 - sw * 0.8, 1.5 - sw * 0.9]), b = add(a, [-3.5 - sw * 0.6, 2.2 - sw * 1.3]);
    g.capsule(n0, a, 1.3, 1.1, R(S.scarf, 0.8)); g.capsule(a, b, 1.1, 0.5, R(S.scarf, 0.8));
  }
  if (S.style === 'pony') {
    const sw = p.hair || 0;
    const a = H(head, hf, hu, -S.hr * 0.7, S.hr * 0.5), b = H(head, hf, hu, -S.hr - 3 - sw * 0.6, 0.2 + sw), c = H(head, hf, hu, -S.hr - 5 - sw * 1.2, -4.5 + sw * 1.6), d = H(head, hf, hu, -S.hr - 5.2 - sw * 1.5, -8 + sw * 2.2);
    g.capsule(a, b, 2.1, 1.9, R(S.hair)); g.capsule(b, c, 1.9, 1.3, R(S.hair)); g.capsule(c, d, 1.3, 0.5, R(S.hair));
  }
  let wp = null;
  if (p.wb && p.wh !== 'B') wp = drawWeapon(g, S, hF, p.w, p.glow);
  // ---- far arm (+ weapon if held there)
  const armDraw = (s, e, h, dim, withWeapon) => {
    g.capsule(s, e, S.lw + 0.35, S.lw, R(S.sleeve, dim));
    g.capsule(e, h, S.lw, S.lw * 0.85, R(S.skin, dim));
    if (S.bracer) g.capsule(lerp(e, h, 0.35), lerp(e, h, 0.85), S.lw * 1.05, S.lw * 0.95, R(S.bracer, dim));
    let wp = null;
    if (withWeapon) wp = drawWeapon(g, S, h, p.w, p.glow, dim);
    g.sphere(h, S.lw * 1.02, R(S.skin, dim));
    return wp;
  };
  const wpB = armDraw(sB, eB, hB, BK, p.wh === 'B'); if (wpB) wp = wpB;
  if (!S.ribs) g.sphere(sB, S.lw + 0.7, R(S.pauldron || S.sleeve, BK));
  // ---- legs
  const legDraw = (k, a, t, dim) => {
    g.capsule(hip, T(k), S.lw + 0.55, S.lw + 0.1, R(S.pants, dim));
    g.capsule(T(k), T(a), S.lw + 0.1, S.lw * 0.85, R(S.pants, dim));
    g.capsule(lerp(T(k), T(a), 0.4), T(a), S.lw * 1.08, S.lw * 0.98, R(S.boots, dim));
    g.capsule(T(a), T(t), S.lw * 0.95, S.lw * 0.7, R(S.boots, dim));
  };
  legDraw(kB, aB, tB, BK);
  // ---- torso
  g.sphere(add(hip, u, 0.8), S.tw * 0.82, R(S.pants));
  if (S.ribs) {
    g.capsule(hip, neck, 0.8, 0.8, R(S.chest));
    for (let i = 0; i < 4; i++) { const c = add(hip, u, 4 + i * 1.8); g.capsule(add(c, f, -S.tw * 0.9), add(c, f, S.tw * 0.9), 0.55, 0.55, R(S.chest)); }
  } else {
    g.capsule(add(hip, u, 2.5), add(chest, f, 0.4), S.tw * 0.74, S.tw * 1.06, R(S.chest));
    if (S.mail) for (let i = 0; i < 4; i++) { const c = add(hip, u, 3.5 + i * 2); g.stroke(add(c, f, -S.tw * 0.7), add(c, f, S.tw * 0.7), ramp(S.chest)[1], 1); }
    if (S.plate) g.capsule(add(chest, f, S.tw * 0.25), add(add(hip, u, 4), f, S.tw * 0.3), S.tw * 0.55, S.tw * 0.45, R(S.chest, 1.15));
  }
  // ---- near leg, tabard, belt
  legDraw(kF, aF, tF, 1);
  if (S.tabard) {
    const top = add(hip, u, 2.4), drop = S.th * (S.robe ? 1.35 : 0.6);
    g.poly([add(top, f, S.tw * 0.85), add(top, f, -S.tw * 0.85), add(add(hip, dn(p.hb * 0.7), drop), f, -1.2), add(add(hip, dn(p.hf * 0.7), drop), f, 1.4)], R(S.tabard));
    if (S.trim) g.stroke(add(add(hip, dn(p.hb * 0.7), drop - 0.4), f, -1), add(add(hip, dn(p.hf * 0.7), drop - 0.4), f, 1.2), S.trim, 2);
  }
  g.capsule(add(add(hip, u, 2.4), f, -S.tw * 0.85), add(add(hip, u, 2.4), f, S.tw * 0.85), 0.9, 0.9, R(S.belt));
  // ---- head
  if (!S.fullhelm) g.capsule(chest, head, S.hr * 0.38, S.hr * 0.38, R(S.skin));
  const hr = S.hr;
  if (S.skull) {
    g.sphere(head, hr, R(S.skin));
    g.sphere(H(head, hf, hu, hr * 0.35, -hr * 0.55), hr * 0.55, R(S.skin));
  } else if (S.fullhelm) {
    g.sphere(head, hr, R(S.helm));
  } else {
    g.sphere(head, hr, R(S.skin));
    if (!S.goblin) {
      g.sphere(H(head, hf, hu, hr * 0.3, -hr * 0.5), hr * 0.66, R(S.skin), false); // jaw and chin
      g.sphere(H(head, hf, hu, hr * 1.0, -hr * 0.12), 0.75, R(S.skin), false); // nose
    }
  }
  if (S.style === 'pony') {
    g.poly([...headPts(head, hf, hu, hr + 0.9, 22, 245, 12), H(head, hf, hu, -hr * 0.5, -hr * 0.75), H(head, hf, hu, -hr * 0.05, -hr * 0.15), H(head, hf, hu, hr * 0.2, hr * 0.3), H(head, hf, hu, hr * 0.62, hr * 0.12), H(head, hf, hu, hr * 0.95, hr * 0.32)], R(S.hair));
    g.capsule(H(head, hf, hu, -hr * 0.05, hr * 0.2), H(head, hf, hu, -hr * 0.2, -hr * 0.95), 0.9, 0.5, R(S.hair, 0.9)); // lock in front of the ear
  }
  if (S.style === 'hood') {
    // deep hood: covers the crown and back of the head and drapes onto the shoulders
    g.poly([...headPts(head, hf, hu, hr + 0.9, 30, 262, 12), H(head, hf, hu, -hr * 1.1, -hr * 1.5), H(head, hf, hu, -hr * 0.1, -hr * 1.25), H(head, hf, hu, -hr * 0.25, -hr * 0.2), H(head, hf, hu, hr * 0.35, hr * 0.3), H(head, hf, hu, hr * 0.95, hr * 0.35)], R(S.hood));
    g.capsule(H(head, hf, hu, hr * 0.2, hr * 0.25), H(head, hf, hu, -hr * 0.1, -hr * 0.6), 0.7, 0.5, R(S.hair)); // a dark lock under the hood
  }
  if (S.goblin) {
    g.poly([H(head, hf, hu, -1, 1.2), H(head, hf, hu, -hr - 5, 4.5), H(head, hf, hu, -1.8, -1)], R(S.skin));
    g.capsule(H(head, hf, hu, hr * 0.7, 0), H(head, hf, hu, hr + 2.6, -1.2), 1.2, 0.6, R(S.skin));
  }
  if (S.helm && !S.fullhelm) {
    g.poly([...headPts(head, hf, hu, hr + 0.5, -5, 190, 12)], R(S.helm));
    g.capsule(H(head, hf, hu, -hr - 0.6, hr * 0.05), H(head, hf, hu, hr + 0.8, hr * 0.05), 0.7, 0.7, R(S.helm, 0.85));
    if (S.beard) g.capsule(H(head, hf, hu, hr * 0.85, 0), H(head, hf, hu, hr * 0.95, -hr * 0.55), 0.55, 0.45, R(S.helm));
  }
  if (S.fullhelm) {
    g.capsule(H(head, hf, hu, -hr * 0.9, -hr * 0.6), H(head, hf, hu, hr * 0.7, -hr * 0.9), hr * 0.5, hr * 0.45, R(S.helm, 0.9));
    g.stroke(H(head, hf, hu, hr * 0.15, 0.1), H(head, hf, hu, hr * 0.95, 0.1), S.eye, 2);
  }
  if (S.beard) {
    g.poly([H(head, hf, hu, hr * 1.0, -hr * 0.2), H(head, hf, hu, hr * 0.95, -hr * 1.1), H(head, hf, hu, hr * 0.2, -hr * 2.1), H(head, hf, hu, -hr * 0.45, -hr * 0.9), H(head, hf, hu, -hr * 0.3, -hr * 0.25)], R(S.beard));
    g.sphere(H(head, hf, hu, hr * 1.02, -hr * 0.1), 1, R(S.skin));
  }
  if (S.horns) {
    const b0 = H(head, hf, hu, -hr * 0.2, hr * 0.7), b1 = H(head, hf, hu, -hr * 0.9, hr + 3), b2 = H(head, hf, hu, hr * 0.2, hr + 5.5);
    g.capsule(b0, b1, 1.5, 1.0, R(S.horns)); g.capsule(b1, b2, 1.0, 0.3, R(S.horns));
  }
  if (S.tusks) g.capsule(H(head, hf, hu, hr * 0.7, -hr * 0.6), H(head, hf, hu, hr * 0.95, -hr * 0.05), 0.6, 0.3, R('#efe6d0'));
  // ---- near arm + weapon
  const pa = !!S.pauldron;
  g.capsule(sF, eF, S.lw + 0.35, S.lw, R(S.sleeve));
  if (!pa && !S.ribs) g.sphere(sF, S.lw + 0.75, R(S.sleeve));
  if (pa) { g.sphere(add(sF, u, 0.2), S.tw * 0.62, R(S.pauldron)); if (S.spikes) g.capsule(add(sF, u, S.tw * 0.4), add(sF, u, S.tw * 0.4 + 3), 0.9, 0.2, R('#d9cfb0')); }
  g.capsule(eF, hF, S.lw, S.lw * 0.85, R(S.skin));
  if (S.bracer) g.capsule(lerp(eF, hF, 0.35), lerp(eF, hF, 0.85), S.lw * 1.05, S.lw * 0.95, R(S.bracer));
  if (p.wh !== 'B' && !p.wb) wp = drawWeapon(g, S, hF, p.w, p.glow);
  if (twoGrip) g.sphere(hB, S.lw * 1.02, R(S.skin, 0.85)); // far fist wraps the haft
  g.sphere(hF, S.lw * 1.02, R(S.skin));
  g.outline();

  // ---- face details (after the outline so they are not traced)
  const k = g.k;
  const eye = H(head, hf, hu, hr * 0.5, hr * 0.12);
  if (S.skull) { g.sphere(H(head, hf, hu, hr * 0.42, hr * 0.15), 1.1, ['#140a10'], false); g.dot(...H(head, hf, hu, hr * 0.42, hr * 0.15), S.eye, 1); g.dot(...H(head, hf, hu, hr * 0.62, -hr * 0.75), '#3a3020', 1); }
  else if (!S.fullhelm) {
    const ec = S.eye || '#1a1020';
    if (p.ouch) { g.stroke(add(eye, hf, -0.6), add(eye, hf, 0.6), '#1a1020', 1); }
    else {
      const ex = Math.floor(eye[0] * k), ey = Math.floor(eye[1] * k);
      if (!S.eye) { g.px(ex - 1, ey, '#fff6ea'); g.px(ex - 1, ey + 1, '#fff6ea'); }
      g.px(ex, ey, ec); g.px(ex, ey + 1, ec);
    }
    if (!S.helm) g.stroke(H(head, hf, hu, hr * 0.25, hr * 0.45), H(head, hf, hu, hr * 0.75, hr * 0.38), S.style === 'pony' ? ramp(S.hair)[0] : ramp(S.skin)[0], 1);
    if (!S.beard) { const m = H(head, hf, hu, hr * 0.78, -hr * 0.42); g.px(Math.floor(m[0] * k), Math.floor(m[1] * k), ramp(S.skin)[0]); if (S.goblin) g.px(Math.floor(m[0] * k) - 1, Math.floor(m[1] * k), '#fff6e0'); }
  }
  if (p.smear) {
    const reach = S.ua + S.fa + S.wl;
    g.smear(sho, p.smear[0], p.smear[1], reach * 0.74, reach * 0.98, S.smear);
  }

  // ---- boxes (design units)
  const body = [hip, neck, T(kF), T(aF), T(tF), T(kB), T(aB), add(head, hu, hr), add(head, hf, hr), add(head, hf, -hr)];
  const xs = body.map((q) => q[0]), ys = body.map((q) => q[1]);
  const hurt = box(Math.min(...xs) - S.tw * 0.5, Math.min(...ys), Math.max(...xs) + S.tw * 0.5, Math.max(...ys) + S.lw);
  const seg = (a, b, r) => box(Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r);
  let hit = null;
  if (p.hitFrom === 'w') hit = seg(wp.base, wp.tip, wp.r);
  else if (p.hitFrom === 'foot') hit = seg(T(kF), T(tF), S.lw + 1.5);
  else if (p.hitFrom === 'knee') hit = seg(hip, T(kF), S.lw + 2);
  else if (p.hitFrom === 'wave') { const a = seg(wp.base, wp.tip, wp.r); const x0 = Math.min(a.x, hip[0] - 34), x1 = Math.max(a.x + a.w, hip[0] + 40); hit = box(x0, Math.min(a.y, gy - 16), x1, gy + 1); }
  return { g, hurt: kb(hurt), hit: kb(hit), seat: p.seat ? kb(box(hip[0], hip[1], hip[0] + 1, hip[1] + 1)) : null, pivot: kp({ x: Math.round(W / 2), y: gy }) };
}

export function humanFrames(S) {
  const A = humanAnims(S), frames = [];
  for (const tag in A) A[tag].forEach((fr, i) => {
    const r = drawHumanoid(S, { ...fr.p, hitFrom: fr.hit });
    const wind = i === 0 && (tag.startsWith('atk') || tag === 'heavy') && S.wind ? S.wind : 1;
    frames.push({ tag, d: fr.d * S.spd * wind, g: r.g, hurt: r.hurt, hit: fr.hit ? r.hit : null, pivot: r.pivot, seat: r.seat });
  });
  return frames;
}
export { K };
