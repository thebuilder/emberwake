// Online co-op transport.
// Uses the artifact viewer's `room` capability: live "presence" objects shared between the people who have the
// page open right now. The host runs the game and publishes a compact snapshot as its presence; the guest
// publishes its controller state as its presence. Presence is latest-wins state, so a dropped update is harmless.
// Each game gets its own named room ("ew-<code>"); the lobby room is only used to list open games.
//
// For local testing without the viewer, open two tabs with ?mocknet: a BroadcastChannel stands in for the room.

export const net = { ready: false, role: null, code: null, hosts: [] };
let lobby = null, game = null, notify = () => {};

function mockRoom(name) {
  const me = Math.random().toString(36).slice(2, 10);
  const ch = new BroadcastChannel('ew-mock-' + name);
  const peers = new Map();
  let mine = {}, handlers = [], left = false;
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
    presence(patch) { mine = { ...mine }; for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; } if (!left) ch.postMessage({ t: 'p', peer: me, p: mine }); return Promise.resolve(); },
    peers: snap,
    onPeers(h) { handlers.push(h); return () => (handlers = handlers.filter((x) => x !== h)); },
    connected: () => !left,
    join: (n) => Promise.resolve(mockRoom(n)),
    leave() { left = true; ch.postMessage({ t: 'bye', peer: me }); ch.close(); return Promise.resolve(); },
  };
}

export async function initNet(onChange) {
  notify = onChange || notify;
  try {
    if (new URLSearchParams(location.search).has('mocknet')) lobby = mockRoom('lobby');
    else if (window.claude && window.claude.use) lobby = await window.claude.use('room');
  } catch { lobby = null; }
  net.ready = !!lobby;
  if (lobby) {
    const scan = () => {
      const seen = new Set();
      net.hosts = lobby.peers().filter((p) => !p.sameTab && p.presence && typeof p.presence.host === 'string' && /^[a-z0-9]{4}$/.test(p.presence.host) && !seen.has(p.presence.host) && seen.add(p.presence.host))
        .map((p) => ({ code: p.presence.host, hero: String(p.presence.hero || '') }));
      notify();
    };
    try { lobby.onPeers(scan, () => { net.ready = false; notify(); }); } catch {}
    scan();
  }
  notify();
}

export async function hostGame(hero) {
  if (!lobby || net.role) return false;
  const code = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
  try { game = await lobby.join('ew-' + code); } catch { return false; }
  net.role = 'host'; net.code = code;
  lobby.presence({ host: code, hero }).catch(() => {});
  notify();
  return true;
}
export async function joinGame(code, hero) {
  if (!lobby || net.role) return false;
  try { game = await lobby.join('ew-' + code); } catch { return false; }
  net.role = 'guest'; net.code = code;
  game.presence({ j: 1, hero, i: [0, 0, 0, 0, 0, 0, 0, 0] }).catch(() => {});
  notify();
  return true;
}
export function leaveGame() {
  try { if (game) game.leave(); } catch {}
  try { if (lobby && net.role === 'host') lobby.presence({ host: null, hero: null }); } catch {}
  game = null; net.role = null; net.code = null;
  notify();
}
export function netSend(patch) { if (game) game.presence(patch).catch(() => {}); }
export function netPeers() { try { return game ? game.peers().filter((p) => !p.sameTab) : []; } catch { return []; } }
export function setLobbyHero(hero) { if (lobby && net.role === 'host') lobby.presence({ hero }).catch(() => {}); if (game && net.role === 'guest') game.presence({ hero }).catch(() => {}); }
