// The rooms of the game's site on the open internet. Cloudflare Pages runs this file for every address under /api/.
// Two players who are not on one network cannot find each other by themselves. The host's page leaves its connection code here under
// a short name (six letters); the link with that name goes to the other player by any means; his page reads the code and leaves its answer.
// A room is those two codes and a key that only the host's page has. It is deleted as soon as the two are connected, and forgotten after
// fifteen minutes in any case. The game itself never passes through here: the two browsers talk to each other directly.
//
//   GET    /api/net          { rooms: true, ice: [...] }   the servers a browser asks for its public address (and a relay, if one is set up)
//   POST   /api/room         { offer }  ->  { id, key }    the host opens a room
//   GET    /api/room/ID      { offer }                     the other player reads the host's code (409 once somebody has answered)
//   POST   /api/room/ID      { answer }                    ... and leaves his
//   GET    /api/room/ID      with X-Room-Key: { answer }   the host asks whether an answer has come (null until then)
//   DELETE /api/room/ID      with X-Room-Key               the host closes the room
//   PUT    /api/room/ID      with X-Room-Key: { offer }    the host opens his room again under the same name, with a new code (the link was lost: the
//                                                         other player's page asks for it by itself). A room that has run out is made anew with his key
//
// It needs one D1 database bound as DB (wrangler.toml). TURN_KEY_ID and TURN_KEY_TOKEN, if both are set, add Cloudflare's relay for the
// pairs of routers that will not let two machines talk directly; without them only direct connections are made.
const KEEP = 900, CODE = /^[A-Za-z0-9_-]{1,12000}$/, ID = /^[A-HJ-NP-Z2-9]{6}$/, KEY = /^[A-HJ-NP-Z2-9]{24}$/, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0 or 1: they are read wrongly
// The servers a browser asks for its public address. Google's does not answer from mainland China; Xiaomi's and Bilibili's do, and Cloudflare's serves the rest of the world.
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.miwifi.com:3478', 'stun:stun.chat.bilibili.com:3478'] }];
const TABLE = 'CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, key TEXT NOT NULL, offer TEXT NOT NULL, answer TEXT, t INTEGER NOT NULL)';
const say = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const random = n => { let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(n))) s += LETTERS[x % 32]; return s; };
const body = async request => { try { const s = await request.text(); return s.length > 16384 ? null : JSON.parse(s); } catch { return null; } };

async function ice(env) {
  const none = { ice: STUN, udp: [] }; if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return none;
  try { const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${env.TURN_KEY_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 14400 }) });
    const o = await r.json(); if (!r.ok || !Array.isArray(o.iceServers)) return none;
    // `ice` offers the relay over TCP and TLS only, `udp` lists its addresses over UDP apart. On some networks (through a VPN, for one) the relay over UDP passed the
    // connection checks and then never finished the handshake, and a browser prefers it whenever it is listed, so the game hung. Over TCP it always opens, but it stalls
    // for seconds when the line loses packets. So each page tries the relay over UDP by itself first (net.js, relayWorks) and adds `udp` only if that worked.
    const relay = o.iceServers.find(s => s.username && s.credential); if (!relay) return none; const urls = [].concat(relay.urls);
    return { ice: [...STUN, { ...relay, urls: urls.filter(u => /^turn:[^?]*:3478\?transport=tcp$/.test(u) || /^turns:[^?]*:443\?transport=tcp$/.test(u)) }], udp: urls.filter(u => /^turn:[^?]*:3478\?transport=udp$/.test(u)) }; }
  catch { return none; }
}

// The game is also played on games portals, from their own sites: only their pages may ask from another site, since /api/net hands out the relay's keys, and the relay is paid for by use.
const FRIENDS = /^https:\/\/([a-z0-9-]+\.)*(crazygames\.com|itch\.zone|itch\.io|poki\.com|poki-gdn\.com|poki\.io)$/i;
const cors = request => { const o = request.headers.get('Origin') ?? ''; return FRIENDS.test(o) ? { 'Access-Control-Allow-Origin': o, Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-Room-Key', 'Access-Control-Max-Age': '86400' } : {}; };
export async function onRequest(ctx) { const h = cors(ctx.request); if (ctx.request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h }); const r = await answer(ctx); for (const k in h) r.headers.set(k, h[k]); return r; }
async function answer({ request, env, params }) {
  const path = [].concat(params.path ?? []), what = path[0], id = String(path[1] ?? '').toUpperCase(), m = request.method, db = env.DB;
  if (what === 'net' && path.length === 1 && m === 'GET') return say({ rooms: !!db, you: request.headers.get('CF-Connecting-IP') ?? '', ...await ice(env) }); /* you: the address the page came from. The page uses it only when it is an IPv6 address (net.js, Lobby) */
  if (what !== 'room' || path.length > 2 || !db) return say({ error: 'not found' }, 404);
  const now = Math.floor(Date.now() / 1000);
  try {
    if (path.length === 1) { // a new room
      if (m !== 'POST') return say({ error: 'method' }, 405); const o = await body(request); if (!o || !CODE.test(o.offer ?? '')) return say({ error: 'bad request' }, 400);
      await db.batch([db.prepare(TABLE), db.prepare('DELETE FROM rooms WHERE t < ?').bind(now - KEEP)]);
      for (let i = 0; i < 5; i++) { const id = random(6), key = random(24), r = await db.prepare('INSERT OR IGNORE INTO rooms (id, key, offer, t) VALUES (?, ?, ?, ?)').bind(id, key, o.offer, now).run(); if (r.meta.changes) return say({ id, key }); }
      return say({ error: 'busy' }, 503); }
    if (!ID.test(id)) return say({ error: 'no such room' }, 404);
    if (m === 'PUT') { const key = request.headers.get('X-Room-Key') ?? '', o = await body(request); if (!KEY.test(key) || !o || !CODE.test(o.offer ?? '')) return say({ error: 'bad request' }, 400);
      await db.prepare(TABLE).run(); const old = await db.prepare('SELECT key, t FROM rooms WHERE id = ?').bind(id).first(); if (old && old.t >= now - KEEP && old.key !== key) return say({ error: 'not yours' }, 403);
      await db.prepare('INSERT OR REPLACE INTO rooms (id, key, offer, answer, t) VALUES (?, ?, ?, NULL, ?)').bind(id, key, o.offer, now).run(); return say({ ok: true }); }
    const row = await db.prepare('SELECT key, offer, answer, t FROM rooms WHERE id = ?').bind(id).first(); if (!row || row.t < now - KEEP) return say({ error: 'no such room' }, 404);
    const key = request.headers.get('X-Room-Key'), mine = !!key && key === row.key;
    if (m === 'GET') return mine ? say({ answer: row.answer ?? null }) : row.answer ? say({ error: 'taken' }, 409) : say({ offer: row.offer });
    if (m === 'POST') { const o = await body(request); if (!o || !CODE.test(o.answer ?? '')) return say({ error: 'bad request' }, 400); const r = await db.prepare('UPDATE rooms SET answer = ? WHERE id = ? AND answer IS NULL').bind(o.answer, id).run(); return r.meta.changes ? say({ ok: true }) : say({ error: 'taken' }, 409); }
    if (m === 'DELETE') { if (!mine) return say({ error: 'not yours' }, 403); await db.prepare('DELETE FROM rooms WHERE id = ?').bind(id).run(); return say({ ok: true }); }
    return say({ error: 'method' }, 405);
  } catch (e) { const none = /no such table/i.test(String(e?.message)); return say({ error: none ? 'no such room' : 'storage' }, none ? 404 : 500); } // no table yet: nobody has ever opened a room
}
