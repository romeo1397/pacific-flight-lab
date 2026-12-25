// The wheel of a ship. Ships keep station on their formation's track (ships.js); this file lets one leave her station to dodge
// an attack and come back to it afterwards, and decides when she does: the lookouts (lookout) and the helmsman (steer).
// No pictures and no scene here, so the same code steers the ships of the Node arena (test/arena.mjs).
import { STORES } from './weapons.js';

const RAD = Math.PI / 180, TAU = Math.PI * 2, KN = .5144, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => a - Math.round(a / TAU) * TAU;
// rate: her fastest turn at formation speed, degrees a second; T: seconds until the rudder has taken hold; slow: share of her speed the hardest turn costs;
// more: how much faster than the formation she can steam to catch it up; heel: degrees she leans outward in the hardest turn (carriers are kept level for landings)
export const HANDLE = { carrier: { rate: 2.2, T: 8, slow: .3, more: .15, heel: 0 }, battleship: { rate: 1.9, T: 9, slow: .3, more: .2, heel: 3 }, cruiser: { rate: 2.6, T: 6, slow: .25, more: .2, heel: 6 }, destroyer: { rate: 3.2, T: 4, slow: .2, more: .22, heel: 11 } };
const out = { x: 0, z: 0, h: 0, u: 0, r: 0, heel: 0 }; export const FAR = 900; // FAR: metres she may stray from her station
// One step of a ship that is off her station, or has just been told to leave it. st: { x, z, h, r } is the station now (heading in radians, north 0, east +;
// r its rate of turn; v: the speed it moves at, if that is not her speed). s.alarm: { t: seconds it lasts, hd: the heading to come to, or turn: -1 / 1 for the wheel hard over to port / starboard }.
// land(x, z, t) > 0 where there is no sea to steam in t seconds from now: 3 for another ship that is abaft her beam, anything else for land or a ship ahead. Returns where she is ({ x, z, h, u, r, heel }, one shared object), or null while she is on station.
// Speeds here are the speeds she makes through the water. What damage has taken from her (s.way) is in `top`, the most she can make, and in the speed of her
// station, which whoever moves the station has slowed to what she can do (ships.js): it is not taken off a second time when she is moved.
export function steer(s, st, dt, land) {
  const K = HANDLE[s.info.type] ?? HANDLE.cruiser, way = s.way ?? 1, top = (s.info.kn ? s.info.kn * KN : s.speed * (1 + K.more + .35)) * way; let a = s.alarm ?? null; // a ship of no known class: as much more than her formation's speed as catching up ever takes
  if (a && ((a.t -= dt) <= 0 || s.hold || way < .25 || s.gone)) a = s.alarm = null; // a ship that takes aircraft on, or cannot steam, holds her course
  if (!s.man) { if (!a) return null; s.man = { x: st.x, z: st.z, h: st.h, r: st.r ?? 0, u: st.v ?? s.speed, blend: 0, heel: 0, back: 0, t: 0, slow: 0, look: 0, sx: st.x, sz: st.z }; }
  const m = s.man; m.t += dt;
  const dx = st.x - m.x, dz = st.z - m.z, d = Math.hypot(dx, dz), c = st.h, sv = st.v ?? s.speed, jump = Math.hypot(st.x - m.sx, st.z - m.sz) > 100 + 60 * dt; m.sx = st.x; m.sz = st.z;
  if (jump) { s.man = s.alarm = null; return null; } // her station has jumped (a new sortie, the other machine's clock): she is put on it. Only then: a ship that has merely fallen far behind steams back
  const fx = Math.sin(c), fz = -Math.cos(c), along = dx * fx + dz * fz, look = clamp(d * 1.5, 150, 1500), bend = (st.r ?? 0) / Math.max(st.v ?? s.speed, 1) * look * look / 2, home = Math.atan2(dx + fx * look - fz * bend, -(dz + fz * look + fx * bend)), full = K.rate * RAD, rmax = full * clamp(m.u / s.speed, .35, 1.15); // home: the heading for a point ahead of her station on its track, which bends (steering for a point straight ahead of it kept her some metres outside her place for good)
  // Four times a second while she dodges: if she gave it up four seconds from now and steered for her station, would the way there be clear of land and of
  // other ships? If not, she gives it up now, while it still is. (The old question was about two points dead ahead, which a ship in a hard turn never
  // reaches: she ran onto land beside her, and through ships abeam.) On her way back there is nowhere else to turn to: with a ship in the way she slows down and lets it draw ahead.
  if (land && (m.look -= dt) <= 0) { m.look = .25; const rc = a ? clamp(wrap((a.turn ? m.h + a.turn * 1.3 : a.hd) - m.h) * .12, -rmax, rmax) : 0; const met = swept(s, K, m, rc, a ? 4 : 0, home, rmax, land); if (met) { if (a) m.back = 30; else if (met !== 3) m.slow = 2; } } // a ship coming up astern of her is not got rid of by slowing down
  if (d > FAR) m.back = 20; // far enough from her place
  if (m.back > 0) { m.back -= dt; a = s.alarm = null; }
  let hd = home, uc = Math.min(sv * clamp(1 + along / 400, .55, 1 + K.more + clamp(d / 2000, 0, .35)), top); // steer for that point, faster if her station is ahead of her and slower if behind; never faster than her class can steam
  if (a) { hd = a.turn ? m.h + a.turn * 1.3 : a.hd; uc = Math.min(s.speed * (1 + K.more), top); } else if (m.slow > 0) { m.slow -= dt; uc = Math.min(uc, sv * .55); }
  const rc = clamp(wrap(hd - m.h) * .12, -rmax, rmax), hard = Math.min(1, Math.abs(m.r) / full);
  m.r += (rc - m.r) * (1 - Math.exp(-dt / K.T)); m.h += m.r * dt; m.u += (uc * (1 - K.slow * hard * hard) - m.u) * (1 - Math.exp(-dt / 18));
  m.x += Math.sin(m.h) * m.u * dt; m.z -= Math.cos(m.h) * m.u * dt;
  m.heel += (-K.heel * RAD * clamp(m.r / full, -1, 1) * Math.min(1.2, (m.u / s.speed) ** 2) - m.heel) * (1 - Math.exp(-dt / 3)); // she leans away from the turn: starboard wheel, port side down
  // Back in her place: the last metres are eased out. Only when she is within six of it and at its speed, in twenty seconds, and once begun it is finished unless she
  // has to dodge again; then she goes on from where the easing has put her. (Easing out 45 m in eight seconds, begun while she still ran past her place and taken
  // back in four, moved her up to 8 m/s faster than her engines did.)
  if (!a && (m.blend > 0 || d < 6 && Math.abs(wrap(c - m.h)) < .1 && Math.abs(m.u - sv) < 1)) m.blend = Math.min(1, m.blend + dt / 20);
  else if (m.blend > 0) { const k = m.blend * m.blend * (3 - 2 * m.blend); m.x += (st.x - m.x) * k; m.z += (st.z - m.z) * k; m.h += wrap(st.h - m.h) * k; m.u += (sv - m.u) * k; m.heel *= 1 - k; m.blend = 0; }
  if (m.blend >= 1) { s.man = null; return null; }
  const k = m.blend * m.blend * (3 - 2 * m.blend); out.x = m.x + (st.x - m.x) * k; out.z = m.z + (st.z - m.z) * k; out.h = m.h + wrap(st.h - m.h) * k; out.u = m.u + (sv - m.u) * k; out.r = m.r; out.heel = m.heel * (1 - k); return out;
}
// Is there land or another ship (land(x, z, t) > 0; returns what it said, 0 for a clear way) on the way she goes in the next 48 seconds, if the wheel stays as it is (rc: the rate of turn ordered) for
// `hold` seconds and she then comes to the heading hd? Her track is followed in steps of two seconds; every six seconds three points are asked about: ahead of
// her bow, and 100 m off either beam
function swept(s, K, m, rc, hold, hd, rmax, land) { const k = 1 - Math.exp(-2 / K.T), bow = s.info.L / 2 + 40; let x = m.x, z = m.z, h = m.h, r = m.r;
  for (let t = 2; t <= 48; t += 2) { r += ((t <= hold ? rc : clamp(wrap(hd - h) * .12, -rmax, rmax)) - r) * k; h += r * 2; const sh = Math.sin(h), ch = Math.cos(h); x += sh * m.u * 2; z -= ch * m.u * 2;
    if (t % 6 === 0) { const met = Math.max(land(x + sh * bow, z - ch * bow, t), land(x + ch * 100, z + sh * 100, t), land(x - ch * 100, z - sh * 100, t)); if (met > 0) return met; } }
  return 0; }
// What the lookouts report, a few times a second, and what the captain orders. units: aircraft { ac: { pos, vel, spec }, stores: [{ k }], dead, down };
// torps: torpedoes in the water { p, d (unit vector), v (m/s), left, gone (metres of run), by: the aircraft that dropped it }.
// A torpedo aircraft low, near and pointing at her: the wheel goes hard over, towards the aircraft, and stays there until it has dropped or turned away.
// Wakes in sight: he works out where each of his three orders (wheel to port, as she goes, wheel to starboard) would put the ship when the torpedoes
// arrive, and gives the one that leaves most water between her and the nearest of them. He asks himself again every quarter of a second.
// She does not turn for dive bombers: tried, and the AI pilots hit a ship in a hard turn more often than a steady one (36 dives each: SBD regulars 14 against 8), so that waits for a dive aim that a turning ship upsets.
// metres: a wake is seen from `wake` away; a low torpedo aircraft is a threat inside `low`; a torpedo that will pass farther off than `clear` needs no order.
// late: seconds a torpedo has run before the report reaches the bridge. late and low are [a sharp bridge, a slow one]: every attack finds the ship somewhere between the two (s.wits)
export const SEE = { wake: 2200, late: [2, 9], low: [1800, 700], clear: 90 };
const LOOK = 1; // seconds between the points of the track he pictures
function nearest(s, K, m, sign, list, T) { // the least distance, bow to stern, any of these torpedoes comes to her in the next T seconds with the wheel held at sign
  const full = K.rate * RAD, u = m.u, half = s.info.L / 2, rc = sign * full * clamp(u / s.speed, .35, 1.15), k = 1 - Math.exp(-LOOK / K.T); let x = m.x, z = m.z, h = m.h, r = m.r, best = 1e9; // u: the speed she makes, with what the damage has taken already off it
  for (let t = LOOK; t <= T; t += LOOK) { r += (rc - r) * k; h += r * LOOK; const sh = Math.sin(h), ch = Math.cos(h); x += sh * u * LOOK; z -= ch * u * LOOK;
    for (const o of list) { const run = o.gone + o.v * t; if (run > o.left) continue; const dx = o.p.x + o.d.x * o.v * t - x, dz = o.p.z + o.d.z * o.v * t - z, side = dx * ch + dz * sh, fore = Math.abs(dx * sh - dz * ch), d = Math.hypot(side, Math.max(fore - half, 0)); if (d < best) best = d; } }
  return best; }
let tick = 0; const seen = [], now = { x: 0, z: 0, h: 0, r: 0, u: 0 };
export function lookout(ships, units, torps, dt, rnd = Math.random) {
  if ((tick -= dt) > 0) return; tick = .25;
  for (const s of ships) { if (s.gone || s.hold || (s.way ?? 1) < .25) continue; const K = HANDLE[s.info.type] ?? HANDLE.cruiser, L = s.info.L, m = s.man ?? now; if (!s.man) { now.x = s.pos.x; now.z = s.pos.z; now.h = s.head; now.r = 0; now.u = Math.hypot(s.vel.x, s.vel.z); }
    const calm = s.calm ?? 99; s.calm = calm + .25; if (calm <= 60 && s.calm > 60) s.wits = null; // a minute of quiet, and the next attack finds her as it may
    const wits = s.wits ??= rnd(), late = SEE.late[0] + (SEE.late[1] - SEE.late[0]) * wits, low = SEE.low[0] + (SEE.low[1] - SEE.low[0]) * wits; seen.length = 0; let T = 0, turn = 0, near = 1e9;
    for (const o of torps) { if (o.by?.ac.spec.nation === s.nation) continue; const rx = s.pos.x - o.p.x, rz = s.pos.z - o.p.z, along = rx * o.d.x + rz * o.d.z, off = Math.abs(rx * o.d.z - rz * o.d.x); if (along < -L || along > Math.min(o.left - o.gone, SEE.wake) || off > 1500) continue; s.calm = 0; if (o.gone < late * o.v) continue; seen.push(o); T = Math.max(T, (along + L) / o.v); } // those still coming, and how long until the last is past
    for (const u of units) { if (u.dead || u.down || u.ac.crashed || u.ac.spec.nation === s.nation || !u.stores?.length) continue; const a = u.ac, w = STORES[u.stores[0].k], rx = s.pos.x - a.pos.x, rz = s.pos.z - a.pos.z, d = Math.hypot(rx, rz); if (w?.type !== 'torp' || d > near) continue;
      const vh = Math.hypot(a.vel.x, a.vel.z); if (a.pos.y > 200 || d > low || d < 200 || vh < 30 || a.vel.x * rx + a.vel.z * rz < .9 * vh * d) continue; near = d; turn = s.side ?? (rx * Math.cos(m.h) + rz * Math.sin(m.h) < 0 ? 1 : -1); } // low, near and pointing at her: towards it
    if (turn) { s.calm = 0; s.side = turn; } else if (!s.alarm) s.side = null;
    if (seen.length) { T = Math.min(T + 4, 90); const keep = s.order ?? s.side ?? 0, as = nearest(s, K, m, 0, seen, T);
      if (as > SEE.clear && !keep) { if (s.alarm?.wake) s.alarm = null; continue; } // they will pass clear of her as she goes
      const port = nearest(s, K, m, -1, seen, T), stbd = nearest(s, K, m, 1, seen, T), score = [port, as, stbd]; let best = keep; for (const k of [0, -1, 1]) if (score[k + 1] > score[best + 1] + 20) best = k; // a new order only when it is clearly the better one
      s.order = best; s.alarm = { t: 1, wake: true, turn: best, hd: best ? null : m.h }; continue; }
    s.order = null; if (turn) s.alarm = { t: 6, turn, hd: null }; }
}
