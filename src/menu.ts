// Menu cursor for keyboard and controller, the upgrade screen and the volume rows.
import { MAX_LEVEL, UPGRADES, levels, save, writeSave } from './save.ts';
import { PERKS, buy, price } from './progress.ts';
import { setVolume, sfx } from './audio.ts';

const $ = (id: string) => document.getElementById(id)!;
const SCREENS = ['forge', 'pause', 'over', 'clear', 'title']; // topmost first
let cursor: HTMLElement | null = null;

export const openMenu = () => SCREENS.map($).find((el) => !el.hidden) ?? null;
// Heroes are chosen with left and right, and so are stages, so the cursor skips them.
const choices = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLButtonElement>('button:not(.hero,.spot)')].filter((b) => !b.disabled && b.getClientRects().length);
function setCursor(button: HTMLElement | null) {
  cursor?.classList.remove('cur');
  cursor = button;
  cursor?.classList.add('cur');
}
function current(menu: HTMLElement) {
  const list = choices(menu);
  return list.find((b) => b === cursor) ?? list.find((b) => b.hasAttribute('data-first')) ?? list[0];
}
export function moveCursor(step: number) {
  const menu = openMenu(); if (!menu) return;
  const list = choices(menu); if (!list.length) return;
  // The first press only shows where the cursor is.
  const shown = list.indexOf(cursor as HTMLButtonElement) >= 0;
  setCursor(shown ? list[(list.indexOf(cursor as HTMLButtonElement) + step + list.length) % list.length] : current(menu));
  sfx('ui_select');
}
export function pressCursor() { const menu = openMenu(); if (menu) current(menu)?.click(); }
export const clearCursor = () => setCursor(null);
// A clicked button would keep the browser's focus and react to the space bar during a fight.
addEventListener('click', (e) => { (e.target as Element).closest?.('button')?.blur(); });
addEventListener('pointerdown', clearCursor, true);

// ---- volume
for (const row of document.querySelectorAll<HTMLElement>('[data-volume]')) {
  const kind = row.dataset.volume as 'music' | 'sound';
  const draw = () => {
    row.querySelectorAll('i').forEach((bar, n) => bar.classList.toggle('on', n < save[kind]));
    row.querySelector('.bars')!.setAttribute('aria-label', `${save[kind]} of 5`);
    setVolume(kind, save[kind] / 5);
  };
  row.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    save[kind] = Math.max(0, Math.min(5, save[kind] + Number(b.dataset.step)));
    draw(); writeSave(); sfx('ui_select');
  }));
  draw();
}

// ---- upgrades
let shownHero = 'vael', changed = () => {};
function drawForge() {
  const own = levels(shownHero);
  $('renown').textContent = String(save.renown);
  document.querySelectorAll<HTMLElement>('#forge [data-hero]').forEach((b) => b.classList.toggle('sel', b.dataset.hero === shownHero));
  for (const perk of UPGRADES) {
    const button = $('buy-' + perk), cost = price(own, perk);
    button.querySelector('.pips')!.innerHTML = '<i class="on"></i>'.repeat(own[perk]) + '<i></i>'.repeat(MAX_LEVEL[perk] - own[perk]);
    button.querySelector('.cost')!.textContent = cost === null ? 'MAX' : `COST ${cost}`;
    button.classList.toggle('no', cost === null || cost > save.renown);
  }
}
for (const perk of UPGRADES) {
  const button = document.createElement('button');
  button.id = 'buy-' + perk; button.className = 'perk';
  button.innerHTML = `<b>${PERKS[perk].label}</b><span>${PERKS[perk].gives}</span><span class="pips"></span><span class="cost"></span>`;
  button.addEventListener('click', () => {
    if (buy(save, levels(shownHero), perk)) { writeSave(); sfx('heal'); } else sfx('ui_pause');
    drawForge();
  });
  $('perks').append(button);
}
document.querySelectorAll<HTMLElement>('#forge [data-hero]').forEach((b) => b.addEventListener('click', () => { shownHero = b.dataset.hero!; sfx('ui_select'); drawForge(); }));
export function openForge(hero: string, onClose: () => void) { shownHero = hero; changed = onClose; $('forge').hidden = false; drawForge(); }
export function closeForge() { if ($('forge').hidden) return; $('forge').hidden = true; clearCursor(); sfx('ui_pause'); changed(); }
$('forgeback').addEventListener('click', closeForge);
