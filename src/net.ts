// Online co-op transport.
// Uses the artifact viewer's `room` capability: live "presence" objects shared between the people who have the
// page open right now. The host runs the game and publishes a compact snapshot as its presence; the guest
// publishes its controller state as its presence. Presence is latest-wins state, so a dropped update is harmless.
// Each game gets its own named room ("ew-<code>"); the lobby room is only used to list open games.
//
// For local testing without the viewer, open two tabs with ?mocknet: a BroadcastChannel stands in for the room.

import type { PackedCargo } from './road-cargo.ts';
import type { Levels } from './save.ts';

export type Effect =
  | ['s',string] | ['b',string,number] | ['k',number] | ['fl',number,number]
  | ['f',string,number,number,string,number,number] | ['d',number,number,number,number] | ['w',number,number]
  | ['i',number,number,number,number,number,string,number]
  | ['z',number,number,number] | ['ln',number,number,number,number,number];
export type ReplayEvent = [sequence:number,...effect:Effect];
export interface Snapshot {
  cargo:PackedCargo;
  st:number; ar:[x:number,y:number,dir:number,left:number][]; // stage, arrows in flight
  se:number; dw:number; rg:number[][]; // section, dawn, falling embers as x, y, t and where a coal was thrown from
  pr:[priest:number,target:number][];
  lp:number[]; // chandeliers, in twentieths of a second
  hm:number[]; // forge hammers, in twentieths of a second
  hd:0|[t:number,side:number]; // loose boars about to bolt, in twentieths of a second
  vt:number[]; // where each vent is in its cycle, in tenths of a second
  wv:number; // fights won
  n:number; c:number; m:number; sc:number; l:number; sh:number; go:number; pz:number; w:number; b:number;
  mk:0|[number,number,number,number,number];
  f:[id:number,kind:number,x:number,y:number,z:number,face:number,tag:number,frame:number,hp:number,flags:number,charge:number][];
  h:[id:number,x:number,y:number,face:number,tag:number,frame:number,rider:number][];
  it:[id:number,kind:number,x:number,y:number,z:number,blink:number][];
  cb?:number; rs?:[rank:string,seconds:number,falls:number,renown:number]; // hit streak; the result, once the stage is clear
  e:ReplayEvent[]; p:[number,number];
}
interface Presence {host?:string|null; hero?:string|null; j?:number; i?:number[]; s?:Snapshot; u?:Levels}
interface Peer {peer:string; sameTab:boolean; isMe:boolean; presence:Presence; seen?:number}
type Listener = (data:{peers:Peer[]})=>void;
interface Room {
  name:string;
  presence(patch:Presence):Promise<void>;
  peers():Peer[];
  onPeers(handler:Listener,onError?:()=>void):unknown;
  connected():boolean;
  join(name:string):Promise<Room>;
  leave():Promise<void>;
}
declare global { interface Window { claude?:{use(name:'room'):Promise<Room>} } }
interface Network {
  ready:boolean; role:'host'|'guest'|null; code:string|null; hosts:{code:string;hero:string}[];
}
export const net:Network = { ready: false, role: null, code: null, hosts: [] };
let lobby:Room|null = null, game:Room|null = null, notify = () => {};

function mockRoom(name:string):Room {
  const me = Math.random().toString(36).slice(2, 10);
  const ch = new BroadcastChannel('ew-mock-' + name);
  const peers = new Map<string,Peer>();
  let mine:Presence = {}, handlers:Listener[] = [], left = false;
  const snap = () => [{ peer: me, sameTab: true, isMe: true, presence: mine }, ...[...peers.values()]];
  const fire = () => handlers.forEach((h) => h({ peers: snap() }));
  ch.onmessage = (e) => {
    const m = e.data; if (left || m.peer === me) return;
    if (m.t === 'bye') peers.delete(m.peer);
    else { peers.set(m.peer, { peer: m.peer, sameTab: false, isMe: false, presence: m.p || {}, seen: Date.now() }); if (m.t === 'hello') ch.postMessage({ t: 'p', peer: me, p: mine }); }
    fire();
  };
  ch.postMessage({ t: 'hello', peer: me, p: mine });
  addEventListener('pagehide', () => ch.postMessage({ t: 'bye', peer: me }));
  return {
    name,
    presence(patch) {
      mine={...mine,...patch};
      if(mine.host===null)delete mine.host;
      if(mine.hero===null)delete mine.hero;
      if(!left)ch.postMessage({t:'p',peer:me,p:mine});
      return Promise.resolve();
    },
    peers: snap,
    onPeers(h) { handlers.push(h); return () => (handlers = handlers.filter((x) => x !== h)); },
    connected: () => !left,
    join: (n) => Promise.resolve(mockRoom(n)),
    leave() { left = true; ch.postMessage({ t: 'bye', peer: me }); ch.close(); return Promise.resolve(); },
  };
}

export async function initNet(onChange:()=>void) {
  notify = onChange || notify;
  try {
    if (new URLSearchParams(location.search).has('mocknet')) lobby = mockRoom('lobby');
    else if (window.claude && window.claude.use) lobby = await window.claude.use('room');
  } catch { lobby = null; }
  net.ready = !!lobby;
  if (lobby) {
    const scan = () => {
      const seen = new Set();
      net.hosts = lobby!.peers().filter((p) => !p.sameTab && p.presence && typeof p.presence.host === 'string' && /^[a-z0-9]{4}$/.test(p.presence.host) && !seen.has(p.presence.host) && seen.add(p.presence.host))
        .map((p) => ({ code: p.presence.host!, hero: String(p.presence.hero || '') }));
      notify();
    };
    try { lobby.onPeers(scan, () => { net.ready = false; notify(); }); } catch {}
    scan();
  }
  notify();
}

export async function hostGame(hero:string) {
  if (!lobby || net.role) return false;
  const code = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  try { game = await lobby.join('ew-' + code); } catch { return false; }
  net.role = 'host'; net.code = code; listed = true;
  lobby.presence({ host: code, hero }).catch(() => {});
  notify();
  return true;
}
// Take the game off the open list while its second seat is taken.
let listed = false;
export function advertise(on:boolean, hero:string) {
  if (!lobby || net.role !== 'host' || on === listed) return;
  listed = on;
  lobby.presence(on ? { host: net.code, hero } : { host: null, hero: null }).catch(() => {});
}
export async function joinGame(code:string, hero:string, upgrades:Levels) {
  if (!lobby || net.role) return false;
  try { game = await lobby.join('ew-' + code); } catch { return false; }
  net.role = 'guest'; net.code = code;
  game.presence({ j: 1, hero, u: upgrades, i: [0, 0, 0, 0, 0, 0, 0, 0] }).catch(() => {});
  notify();
  return true;
}
export function leaveGame() {
  try { if (game) game.leave(); } catch {}
  try { if (lobby && net.role === 'host') lobby.presence({ host: null, hero: null }); } catch {}
  game = null; net.role = null; net.code = null;
  notify();
}
export function netSend(patch:Presence) { if (game) game.presence(patch).catch(() => {}); }
export function netPeers() { try { return game ? game.peers().filter((p) => !p.sameTab) : []; } catch { return []; } }
export function setLobbyHero(hero:string, upgrades:Levels) { if (lobby && net.role === 'host' && listed) lobby.presence({ hero }).catch(() => {}); if (game && net.role === 'guest') game.presence({ hero, u: upgrades }).catch(() => {}); }
