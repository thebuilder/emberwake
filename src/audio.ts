// Sound: recorded clips from src/audio/<key>.mp3 when present, tiny synthesized effects as the fallback.
const FILES = import.meta.glob<string>('./audio/*.mp3', { eager: true, query: '?url', import: 'default' });
const URLS: Record<string,string> = {}; for (const k in FILES) URLS[k.split('/').pop()!.replace('.mp3', '')] = FILES[k];
const MUSIC = ['stage', 'boss', 'clear', 'title'], VOL:Record<string,number> = { swing: 0.5, jump: 0.5, land: 0.6, go: 0.8, goblin: 0.5 };
const bufs:Record<string,AudioBuffer> = {};
type Loop = {s:AudioBufferSourceNode; g:GainNode};
const level = { music: 1, sound: 1 }; // player volume, 0 to 1
let ctx: AudioContext|null = null, master: GainNode, noiseBuf: AudioBuffer, musicGain: GainNode;
let cur:Loop|null=null, curName:string|null=null;
declare global { interface Window { webkitAudioContext?: typeof AudioContext } }
async function bytes(url:string) {
  const res = await fetch(url);
  if (!res.ok) throw Error(`${res.status} ${url}`);
  return res.arrayBuffer();
}
async function loadAll() {
  // the theme first, then the road, the effects and last the tracks for the end of the stage, four at a time
  const first = (k:string) => (k === 'title' ? 0 : k === 'stage' || k.startsWith('amb_') ? 1 : MUSIC.includes(k) ? 3 : 2);
  const keys = Object.keys(URLS).sort((a, b) => first(a) - first(b));
  const one = async (k:string) => { try { bufs[k] = await ctx!.decodeAudioData(await bytes(URLS[k])); if (k === curName) { curName = null; music(k); } if (k === ambName) { ambName = null; ambience(k); } } catch {} };
  const work = async () => { while (keys.length) await one(keys.shift()!); };
  await Promise.all([work(), work(), work(), work()]);
}
// quiet looping background ambience under the music (null stops)
let amb:Loop|null=null, ambName:string|null=null;
export function ambience(name:string|null) {
  if (name === ambName) return; ambName = name;
  if (!ctx) return;
  if (amb) { const o = amb; o.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => { try { o.s.stop(); } catch {} }, 1500); amb = null; }
  if (!name || !bufs[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = bufs[name]; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(0.22, ctx.currentTime, 0.8); s.connect(g); g.connect(musicGain); s.start();
  amb = { s, g };
}
// switch the looping track (null stops); 'clear' plays once
export function music(name:string|null) {
  if (name === curName) return; curName = name;
  if (!ctx) return;
  if (cur) { const o = cur; o.g.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => { try { o.s.stop(); } catch {} }, 700); cur = null; }
  if (!name || !bufs[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = bufs[name]; s.loop = name !== 'clear'; g.gain.value = 0.5; s.connect(g); g.connect(musicGain); s.start();
  cur = { s, g };
}
export function setVolume(kind: 'music'|'sound', value: number) {
  level[kind] = value;
  if (!ctx) return;
  if (kind === 'music') musicGain.gain.setTargetAtTime(0.6 * value, ctx.currentTime, 0.03);
  else master.gain.setTargetAtTime(0.35 * value, ctx.currentTime, 0.03);
}
// silence everything while the page is in the background
export function hush(quiet: boolean) { if (!ctx) return; if (quiet) ctx.suspend(); else ctx.resume(); }
export function unlock() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; } // iOS can also report 'interrupted'
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.35 * level.sound; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.6 * level.music; musicGain.connect(ctx.destination); loadAll();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}
function noise(dur:number, f0:number, f1:number, vol = 1, type:BiquadFilterType = 'lowpass') {
  if(!ctx)return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}
function tone(dur:number, f0:number, f1:number, vol = 0.5, type:OscillatorType = 'square') {
  if(!ctx)return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}
// 'hit_bone' plays a random loaded take of hit_bone, hit_bone2, ...; with none loaded it falls back to 'hit', then to the synth
const ALIAS:Record<string,string> = { roar: 'boom', ko: 'land', throw: 'swing', grab: 'land', heal: 'pickup', dash: 'swing', warn: 'charge', over: 'die' };
function pick(name:string) {
  for (let n = name; n; n = n.includes('_') ? n.slice(0, n.lastIndexOf('_')) : ALIAS[n]) {
    const c = Object.keys(bufs).filter((k) => !MUSIC.includes(k) && !k.startsWith('amb_') && (k === n || (k.startsWith(n) && /^\d+$/.test(k.slice(n.length)))));
    if (c.length) return c[Math.floor(Math.random() * c.length)];
  }
  return null;
}
export function sfx(full:string) {
  if (!ctx) return;
  try {
    const k = pick(full);
    if (k) { const b = ctx.createBufferSource(), g = ctx.createGain(); b.buffer = bufs[k]; b.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = (VOL[k.split('_')[0]] || 1) * 2.2; b.connect(g); g.connect(master); b.start(); return; }
    let name = full.split('_')[0]; name = ALIAS[name] || name;
    if (name === 'swing') noise(0.09, 3000, 800, 0.25, 'bandpass');
    else if (name === 'hit') { noise(0.12, 1800, 200, 0.9); tone(0.08, 160, 60, 0.4); }
    else if (name === 'heavy') { noise(0.25, 1200, 80, 1); tone(0.18, 120, 40, 0.6, 'sawtooth'); }
    else if (name === 'jump') tone(0.12, 220, 440, 0.15);
    else if (name === 'land') noise(0.08, 400, 100, 0.4);
    else if (name === 'pickup') { tone(0.08, 880, 1320, 0.2); setTimeout(() => ctx && tone(0.1, 1320, 1760, 0.2), 70); }
    else if (name === 'magic') { noise(1.2, 300, 3000, 0.5, 'bandpass'); tone(1.0, 110, 55, 0.3, 'sawtooth'); }
    else if (name === 'boom') { noise(0.5, 900, 60, 1); tone(0.3, 90, 30, 0.6, 'sawtooth'); }
    else if (name === 'oink') { tone(0.15, 300, 140, 0.3, 'sawtooth'); }
    else if (name === 'charge') { tone(0.65, 140, 560, 0.14, 'sawtooth'); noise(0.65, 400, 2600, 0.25, 'bandpass'); }
    else if (name === 'ready') { tone(0.07, 1400, 1400, 0.18); setTimeout(() => ctx && tone(0.16, 2100, 2100, 0.16), 60); noise(0.2, 6000, 2000, 0.3, 'highpass'); }
    else if (name === 'clang') { tone(0.07, 900, 700, 0.12, 'triangle'); noise(0.05, 5000, 3000, 0.2, 'highpass'); }
    else if (name === 'die') tone(0.5, 300, 50, 0.3, 'triangle');
    else if (name === 'go') { tone(0.25, 130, 60, 0.6, 'sine'); setTimeout(() => ctx && tone(0.5, 110, 45, 0.7, 'sine'), 170); }
  } catch {}
}
