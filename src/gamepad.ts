// Controllers have no events for sticks or buttons, so the game polls them once per frame.
// Buttons follow the standard layout: 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle, 5 and 7 right shoulder, 9 Start, 12-15 D-pad.
export interface PadFrame {
  mx: number; my: number; run: boolean; hold: boolean;
  atk: boolean; jump: boolean; magic: boolean; pause: boolean; confirm: boolean; back: boolean;
  dir: [number, number] | null; // a menu step: once on a press, then repeating while held
  active: boolean;              // anything was touched this frame
}
const DEAD = 0.35, SPRINT = 0.92, FIRST = 0.38, REPEAT = 0.14;
let was = new Set<number>(), heldDir = '', heldT = 0;

function pads(): (Gamepad | null)[] { try { return navigator.getGamepads?.() ?? []; } catch { return []; } } // blocked in some frames

export function pollPad(dt: number): PadFrame | null {
  const down = new Set<number>();
  let x = 0, y = 0, found = false;
  for (const pad of pads()) {
    if (!pad?.connected) continue;
    found = true;
    pad.buttons.forEach((button, i) => { if (button.pressed) down.add(i); });
    if (Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > Math.hypot(x, y)) { x = pad.axes[0] ?? 0; y = pad.axes[1] ?? 0; }
  }
  if (!found) { was.clear(); heldDir = ''; return null; }
  const hit = (...ids: number[]) => ids.some((id) => down.has(id) && !was.has(id));
  const mx = (down.has(15) ? 1 : 0) - (down.has(14) ? 1 : 0) || (Math.abs(x) > DEAD ? Math.sign(x) : 0);
  const my = (down.has(13) ? 1 : 0) - (down.has(12) ? 1 : 0) || (Math.abs(y) > DEAD ? Math.sign(y) : 0);
  let dir: PadFrame['dir'] = null;
  // Menus move along one axis at a time, so a slightly crooked push does not skip a row.
  const step: [number, number] = my && Math.abs(y) >= Math.abs(x) ? [0, my] : mx ? [mx, 0] : [0, my];
  const name = step.join();
  if (name === '0,0') heldDir = '';
  else if (name !== heldDir) { heldDir = name; heldT = FIRST; dir = step; }
  else if ((heldT -= dt) <= 0) { heldT = REPEAT; dir = step; }
  const frame: PadFrame = {
    mx, my, run: !!mx && (Math.abs(x) > SPRINT && Math.abs(y) < 0.5 || down.has(5) || down.has(7)), hold: down.has(2),
    atk: hit(2), jump: hit(0), magic: hit(3), pause: hit(9), confirm: hit(0), back: hit(1), dir,
    active: down.size > 0 || mx !== 0 || my !== 0,
  };
  was = down;
  return frame;
}
