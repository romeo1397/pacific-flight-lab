// Soak test: the simulation left running by itself, with its invariants checked at every step.
//   node test/soak.mjs [seconds per case = 180] [seed = 1] [map = atoll | strait | canyon]
//   ONLY=duel,strike,chase,land,helm,fleet,sortie   only these groups of cases        CASE=<text>   only the cases whose name contains it
//   STACK=1   print the stack of every exception in full, and every aircraft lost by its own doing      BOX=1   with the last five seconds of each of those
//   TRACE=<part of a ship's name>   one line a second about her
// Every aircraft type flies every kind of sortie the Node harness can set up: fighter against fighter at every skill, bombers with every
// load against a ship (steady or dodging), fighters behind bombers with rear gunners, low flying across the real islands, the wheel of a
// ship under torpedo attack (helm.js), all the ships on their tracks (ships.js) and whole battles with the flights of sortie.js, the
// ships' guns (flak.js), damage inside the ships (damage.js) and the rules of a mission (mission.js).
// The aircraft fly in test/arena.mjs, which is the game's own flight model, Instructor, pilots, guns, damage and ballistics without
// pictures. One line per case, a summary at the end, exit code 1 when anything failed (2 when the game's modules did not load).
// Not here, because they need a browser: main.js (the player's controls, camera, HUD), drawing, sound, wreck.js, WebRTC.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ARG = process.argv.slice(2), SEC = +(ARG[0] ?? 180) || 180, SEED = +(ARG[1] ?? 1) || 1, MAP = ['strait', 'canyon'].includes(ARG[2]) ? ARG[2] : 'atoll';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, CASE = process.env.CASE ?? '', STACK = !!process.env.STACK, BOX = !!process.env.BOX, TRACE = process.env.TRACE ?? '';
const ROOT = fileURLToPath(new URL('..', import.meta.url));

// ---------- before the game loads: random numbers that repeat, and files instead of a web server
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let RND = rng(SEED); Math.random = () => RND(); // flak.js and damage.js use Math.random; flak.js keeps its own reference to it, so this has to be in place first
globalThis.fetch = async url => { const b = readFileSync(ROOT + String(url).replace(/^\.\//, '')); return { ok: true, json: async () => JSON.parse(b.toString()), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };

let G; // the game
try {
  const THREE = await import('three'), arena = await import('./arena.mjs');
  G = { THREE, ...arena, ...await import('../src/aircraft.js'), ...await import('../src/ai.js'), ...await import('../src/weapons.js'), ...await import('../src/instructor.js'), ...await import('../src/gunner.js'),
    helm: await import('../src/helm.js'), ...await import('../src/sortie.js'), ...await import('../src/mission.js'), ships: await import('../src/ships.js'), ...await import('../src/world.js'), islands: await import('../src/islands.js'),
    flakJs: await import('../src/flak.js'), dmg: await import('../src/damage.js') };
  G.rocks = await G.islands.loadIslands(new THREE.Scene(), MAP); G.info = JSON.parse(readFileSync(ROOT + 'assets/ships/ships.json')).ships;
} catch (e) { console.log(`The game's modules did not load (is src/ being edited just now? wait a minute and run again):\n${e.stack}`); process.exit(2); }
const { THREE, Arena, AIRCRAFT, SKILL, Pilot, handOf, alive, STORES, Instructor, TUNING, Gunner, MOUNTS, Sorties, KIND, inbound, kindOf, Mission, MISSIONS, LIVES, ground, rocks } = G;
const { Vector3 } = THREE, { fleet, GROUPS, moveFleet, fleetTime, surface } = G.ships, { HANDLE, FAR } = G.helm, { updateFlak, clearFlak, flak } = G.flakJs, { ShipDamage, WEAPONS } = G.dmg, rockAt = G.islands.rockAt;

const D = 180 / Math.PI, RAD = Math.PI / 180, KN = .5144, DT = 1 / 60, LEVELS = ['rookie', 'regular', 'veteran', 'ace'], fin = Number.isFinite;
const PEAK = Math.max(...rocks.tiles.map(t => t.top), 0), TOP = Math.max(600, PEAK + 20); // TOP: above this there is no land, as main.js tells the pilots (W.top)
const IDS = Object.keys(AIRCRAFT).filter(id => AIRCRAFT[id].power) /* the Ohka has no engine and no AI pilot: test/ohka.mjs */, FIGHTERS = IDS.filter(id => AIRCRAFT[id].role === 'Carrier fighter'), BOMBERS = IDS.filter(id => AIRCRAFT[id].role !== 'Carrier fighter');
const other = nation => nation === 'USA' ? 'Japan' : 'USA', pick = (r, list) => list[r() * list.length | 0], between = (r, a, b) => a + (b - a) * r();
const foeOf = (r, id) => pick(r, FIGHTERS.filter(f => AIRCRAFT[f].nation !== AIRCRAFT[id].nation)); // a fighter of the other side
const wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, f0 = v => v.toFixed(0), f1 = v => v.toFixed(1);
const at = p => `(${f0(p.x)}, ${f0(p.y)}, ${f0(p.z)})`;
// what the pilots are told to stay above: main.js `high`, with the sea stacks, the arches and the mastheads
const highOf = list => (x, z, skip) => { let h = ground(x, z);
  if (x < -1400 && x > -3400 && z > -1400 && z < 1600) { for (const s of rocks.stacks) { const r = Math.sqrt(s.r2) / 2.2 + 45, dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz < r * r) h = Math.max(h, s.H + 12); } for (const A of rocks.arches) { const r = A.half + 55, dx = x - A.x, dz = z - A.z; if (dx * dx + dz * dz < r * r) h = Math.max(h, A.H + 12); } }
  for (const s of list) { if (s === skip || s.gone) continue; const r = s.info.L * .5 + 40, dx = x - s.pos.x, dz = z - s.pos.z; if (dx * dx + dz * dz < r * r) h = Math.max(h, s.tall ??= Math.max(s.info.deckZ ?? s.info.D, ...(s.info.solids ?? []).map(b => b[3])) + 6); } return h; };

// ---------- what was seen, over all cases
let CUR = null; // the case that is running
const TOTAL = { cases: 0, failed: 0, sim: 0, flown: {}, hours: {}, lost: {}, group: {}, kinds: new Map(), max: {}, wall: Date.now(), deaths: 0, shots: 0, bombs: 0, torps: 0, flak: 0, shipHits: 0, sunk: 0, steps: 0 };
const bump = (o, ...k) => { const last = k.pop(); for (const x of k) o = o[x] ??= {}; o[last] = (o[last] ?? 0) + 1; };

// ---------- the watcher: one for each case. It looks at every aircraft, round, bomb and ship after every step
const FAR_OUT = 60000; // m from the middle of the map: nobody has any business beyond this (the fleets stay within 25 km)
class Watch {
  constructor(w, o = {}) { this.w = w; this.o = o; this.rec = new Map(); this.srec = new Map(); this.fails = new Map(); this.notes = {}; this.n = 0; this.peak = { units: 0, bullets: 0, bombs: 0, torps: 0 }; this.floor = o.floor ?? w.ground; this.land = o.land ?? w.ground; }
  fail(kind, text) { const f = this.fails.get(kind) ?? { n: 0, texts: [] }; f.n++; if (f.texts.length < 8) f.texts.push(`${text} at ${f1(this.w.t)} s`); this.fails.set(kind, f); }
  note(k, n = 1) { this.notes[k] = (this.notes[k] ?? 0) + n; }
  who(u) { return `${u.ac.spec.id} ${u.ai?.level ?? ''}`.trim(); }
  doing(u) { const p = u.ai; return p ? `${p.job === 'fighter' ? `fighter/${p.done ? 'home' : p.threat ? 'defend' : p.tgt ? p.mode : 'idle'}` : `strike/${p.done ? 'home' : p.rejoin || (p.lead && !p.free) ? 'formation' : p.kind + '/' + p.phase}`}${p.pullT > 0 ? ', pulling out' : ''}${p.detour ? ', round land' : ''}` : ''; }
  unit(u, dt, slow) {
    const a = u.ac, p = a.pos, v = a.vel, q = a.quat; let r = this.rec.get(u);
    if (!r) { r = { p: p.clone(), ammo: u.ammo.slice(), stores: u.stores.length, parts: { ...u.hurt.parts }, sum: u.hurt.sum, gun: u.gunner?.mounts.map(o => o.left) ?? [], g: 0, born: this.w.t, dead: false, out: false, low: false, id: a.spec.id, level: u.ai?.level ?? 'regular' }; this.rec.set(u, r); bump(TOTAL.flown, r.id, r.level); bump(TOTAL.group, r.id, CUR.group, 'flown'); }
    if (u.dead) { if (!r.dead) { r.dead = true; this.death(u, r); } return; }
    TOTAL.hours[r.id] = (TOTAL.hours[r.id] ?? 0) + dt / 3600;
    if (!fin(p.x + p.y + p.z + v.x + v.y + v.z + q.x + q.y + q.z + q.w + a.p + a.q + a.r + a.n + a.ias)) { this.fail('NaN in an aircraft', `${this.who(u)}: pos ${p.toArray().map(f1)} vel ${v.toArray().map(f1)} quat ${q.toArray().map(x => x.toFixed(3))} pqr ${[a.p, a.q, a.r].map(f1)} n ${a.n} (${this.doing(u)})`); u.dead = this.w.t; u.why = 'NaN'; r.dead = true; return; }
    if (Math.abs(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w - 1) > 1e-3) this.fail('attitude quaternion not of length 1', `${this.who(u)}: ${q.toArray().map(x => x.toFixed(4))}`);
    const jump = r.p.distanceTo(p); if (jump > 300) this.fail('teleport', `${this.who(u)} moved ${f0(jump)} m in one step, to ${at(p)}`); r.p.copy(p);
    const under = this.floor(p.x, p.z) - p.y; if (under > 3 && !r.low) { r.low = true; this.fail('alive below the surface', `${this.who(u)} is ${f1(under)} m under the ${this.floor(p.x, p.z) > .5 ? 'ground' : 'sea'} at ${at(p)}, ${f0(v.length() * 3.6)} km/h (${this.doing(u)})`); }
    if (!r.out && (Math.abs(p.x) > FAR_OUT || Math.abs(p.z) > FAR_OUT)) { r.out = true; this.fail('far outside the world', `${this.who(u)} at ${at(p)} after ${f0(this.w.t - r.born)} s in the air (${this.doing(u)})`); }
    const kmh = v.length() * 3.6, M = TOTAL.max[r.id] ??= { kmh: 0, alt: 0, g: 0, gneg: 0 }; if (kmh > M.kmh) M.kmh = kmh; if (p.y > M.alt) M.alt = p.y; if (a.n > M.g) M.g = a.n; if (a.n < M.gneg) M.gneg = a.n;
    if (kmh > 1000) this.fail('faster than 1000 km/h', `${this.who(u)}: ${f0(kmh)} km/h at ${f0(p.y)} m (${this.doing(u)})`);
    if (p.y > 15000) this.fail('higher than 15 km', `${this.who(u)}: ${f0(p.y)} m (${this.doing(u)})`);
    if (Math.abs(a.n) > 15) { r.g += dt; if (r.g > .25) this.fail('more than 15 g for a quarter of a second', `${this.who(u)}: ${f1(a.n)} g (${this.doing(u)})`); } else r.g = 0;
    if (a.n < 1.5 * a.spec.gMin && !u.took) { r.neg = (r.neg ?? 0) + dt; if (r.neg > .5 && !r.negd) { r.negd = true; this.fail('an undamaged aircraft pushed far beyond its negative g limit for half a second', `${this.who(u)}: ${f1(a.n)} g, limit ${a.spec.gMin} (${this.doing(u)}), ${f0(kmh)} km/h at ${f0(p.y)} m`); } } else r.neg = 0;
    if (!slow) return;
    // the slower checks, six times a second: what he carries and what is left of him
    const c = a.ctl, ai = u.ai; if (BOX) { (r.box ??= []).push([this.w.t, p.y, this.floor(p.x, p.z), kmh, v.y, a.n, ai?.aim.y ?? 0, ai?.throttle ?? 0, a.airbrake, this.doing(u), ai?.spare ?? 0]); if (r.box.length > 30) r.box.shift(); } if (!fin(c.aileron + c.elevator + c.rudder + c.throttle) || Math.abs(c.aileron) > 1.001 || Math.abs(c.elevator) > 1.001 || Math.abs(c.rudder) > 1.001) this.fail('stick or rudder out of range', `${this.who(u)}: aileron ${c.aileron} elevator ${c.elevator} rudder ${c.rudder} throttle ${c.throttle}`);
    if (ai && (!fin(ai.aim.x + ai.aim.y + ai.aim.z + ai.throttle) || Math.abs(ai.aim.length() - 1) > .02)) this.fail('the pilot points nowhere', `${this.who(u)}: aim ${ai.aim.toArray().map(x => x.toFixed(3))} throttle ${ai.throttle} (${this.doing(u)})`);
    if (!(a.mass > 500) || !fin(a.mass)) this.fail('mass of an aircraft', `${this.who(u)}: ${a.mass} kg`);
    u.ammo.forEach((n, i) => { if (!(n >= 0) || n > r.ammo[i]) this.fail('ammunition negative or growing', `${this.who(u)} gun ${i}: ${r.ammo[i]} -> ${n}`); r.ammo[i] = n; });
    u.gunner?.mounts.forEach((o, i) => { if (!(o.left >= 0) || o.left > r.gun[i]) this.fail('rear-gun ammunition negative or growing', `${this.who(u)} mount ${i}: ${r.gun[i]} -> ${o.left}`); r.gun[i] = o.left; });
    if (u.stores.length > r.stores) this.fail('bombs grew back', `${this.who(u)}: ${r.stores} -> ${u.stores.length}`); r.stores = u.stores.length;
    const h = u.hurt, q0 = r.parts; if (!fin(h.fire + h.oil + h.leak) || h.fire < 0 || h.oil < 0) this.fail('fire or oil leak out of range', `${this.who(u)}: fire ${h.fire} oil ${h.oil} leak ${h.leak}`);
    for (const k in h.parts) { const x = h.parts[k]; if (!(x >= 0 && x <= 1)) this.fail('health of a part out of range', `${this.who(u)} ${k}: ${x}`);
      else if (x > q0[k] + 1e-9) { if (k.startsWith('tank') && h.fire > 0 && x <= .25 + 1e-9) this.note('a burning tank given back to 25% (airframe.js wound: by design)'); else this.fail('health grew back', `${this.who(u)} ${k}: ${q0[k].toFixed(3)} -> ${x.toFixed(3)}`); } q0[k] = x; }
  }
  // an aircraft is gone: who did it? What he did to himself is counted by type and skill
  death(u, r) { TOTAL.deaths++; const why = u.why ?? '?', self = !/^(shot|burnt)/.test(why), clean = !u.took && !u.flak && r.sum - u.hurt.sum < 1e-9;
    if (!self) return; const how = /Ditched/.test(why) ? 'into the sea' : /too fast/.test(why) ? 'broke up, too fast' : /too many G/.test(why) ? 'broke up, too much g' : /rocks/.test(why) ? 'into the rocks' : this.land(u.ac.pos.x, u.ac.pos.z) > .5 ? 'into the ground' : 'into a ship';
    if (!clean) { this.note(`${r.id} ${r.level} ${how} after being hit`); bump(TOTAL.lost, r.id, r.level, how + ', damaged'); return; }
    this.note(`${r.id} ${r.level} ${how} untouched`); bump(TOTAL.lost, r.id, r.level, how); bump(TOTAL.group, r.id, CUR.group, 'lost'); (this.self ??= []).push(`${r.id} ${r.level} ${how} at ${f0(this.w.t)} s, ${at(u.ac.pos)}, ${f0(u.ac.vel.length() * 3.6)} km/h, ${this.doing(u)}${u.stores.length ? ', loaded' : ''}${r.box ? '\n' + r.box.map(b => `      ${f1(b[0])} s  ${f0(b[1])} m (ground ${f0(b[2])})  ${f0(b[3])} km/h  ${f0(b[4])} m/s up  ${f1(b[5])} g  aim ${b[6].toFixed(2)}  throttle ${b[7].toFixed(2)}  brake ${f1(b[8])}  room ${f0(b[10])}  ${b[9]}`).join('\n') : ''}`); }
  // rounds, bombs and torpedoes: they end, and they are somewhere
  arrays() { const w = this.w, n = w.units.length, P = this.peak; P.units = Math.max(P.units, n); P.bullets = Math.max(P.bullets, w.bullets.length); P.bombs = Math.max(P.bombs, w.bombs.length); P.torps = Math.max(P.torps, w.torps.length);
    if (w.bullets.length > 400 * Math.max(P.units, 1) + 200) this.fail('rounds in the air without bound', `${w.bullets.length} rounds for ${n} aircraft`);
    for (const b of w.bullets) if (!fin(b.p.x + b.p.y + b.p.z + b.v.x + b.v.y + b.v.z + b.life)) { this.fail('NaN in a round', `fired by ${this.who(b.by)}`); b.life = 0; b.p.set(0, -9, 0); b.v.set(0, 0, 0); }
    for (const f of w.bombs) { if (!fin(f.p.x + f.p.y + f.p.z + f.v.y)) { this.fail('NaN in a bomb', `${f.k} of ${this.who(f.by)}`); f.p.set(0, -1, 0); f.v.set(0, -1, 0); } else if (w.t - f.t0 > 120) { this.fail('a bomb that never lands', `${f.k} of ${this.who(f.by)}, ${f0(w.t - f.t0)} s old at ${at(f.p)}`); f.p.y = -1; } }
    for (const f of w.torps) { if (!fin(f.p.x + f.p.y + f.p.z)) { this.fail('NaN in a torpedo', `${f.k} of ${f.by.ac.spec.id}`); f.p.set(0, 0, 0); f.gone = 1e9; f.wet = true; f.d ??= new Vector3(1, 0, 0); f.extra ??= 0; } else if (w.t - f.t0 > f.w.range / (f.w.knots * KN) + 90) { this.fail('a torpedo that never stops', `${f.k}, ${f0(w.t - f.t0)} s old`); f.gone = 1e9; } }
    if (this.o.cap && n > this.o.cap()) this.fail('aircraft without bound', `${n} in the air, ${this.o.cap()} is all the flights have`); }
  // ships: where they are, how fast, how hard they turn, and what they are in
  ship(s, dt, slow) { if (s.gone || s.field) return; let r = this.srec.get(s); const p = s.pos;
    if (!r) { r = { p: p.clone(), h: s.head, fast: false, turn: false, land: null, dmg: null, mx: 0, mz: 0, vx: 0, vz: 0, k: 0, real: Math.hypot(s.vel.x, s.vel.z), lie: false }; this.srec.set(s, r); }
    if (!fin(p.x + p.z + s.head + s.vel.x + s.vel.z + (s.way ?? 1))) { this.fail('NaN in a ship', `${s.info.name}: pos ${p.toArray()} head ${s.head} vel ${s.vel.toArray()} way ${s.way}`); s.gone = true; return; }
    const jump = Math.hypot(p.x - r.p.x, p.z - r.p.z); if (jump > 20) this.fail('a ship jumps', `${s.info.name} moved ${f0(jump)} m in one step`);
    else { r.mx += p.x - r.p.x; r.mz += p.z - r.p.z; r.vx += s.vel.x * dt; r.vz += s.vel.z * dt; if (++r.k === 60) { const T = 60 * dt, off = Math.hypot(r.mx - r.vx, r.mz - r.vz) / T; r.real = Math.hypot(r.mx, r.mz) / T; // over one second: how she moved, and how her velocity says she moves (the pilots aim with it, and a deck carries an aircraft along with it)
      if (this.o.tracks && off > 1.5 && !r.lie) { r.lie = true; /* looked at in the fleet cases only: it is the same in every battle */ this.fail('a ship moves otherwise than her velocity says', `${s.info.name} (${s.info.type}${s.group ? ', ' + s.group : ''}): she makes ${f1(r.real / KN)} kn on course ${f0((Math.atan2(r.mx, -r.mz) * D + 360) % 360)}, her .vel says ${f1(Math.hypot(r.vx, r.vz) / T / KN)} kn on ${f0((Math.atan2(r.vx, -r.vz) * D + 360) % 360)}: ${f1(off)} m/s apart${s.man ? ', off her station' : ', on her station'}`); } r.mx = r.mz = r.vx = r.vz = r.k = 0; } } r.p.copy(p);
    const K = HANDLE[s.info.type] ?? HANDLE.cruiser, rate = Math.abs(wrap(s.head - r.h)) / dt, most = K.rate * RAD * 1.15 + Math.abs(s.speed / (s.R || 1e9)) + .003; r.h = s.head;
    if ((this.o.tracks || !s.G) && rate > most * 1.05 && !r.turn && !(s.man?.blend > 0)) { r.turn = true; /* not while she is eased back into her place: heading too is blended then */ this.fail('a ship turns faster than her wheel allows', `${s.info.name} (${s.info.type}${s.group ? ', ' + s.group : ''}): her bow swings ${f1(rate * dt * D)} degrees in one step (${f0(rate * D)} deg/s, at most ${f1(most * D)})${s.man ? `, ${f1(s.man.t)} s after she left her station` : ''}`); }
    if (s.man) { r.off = (r.off ?? 0) + dt; if (r.off > (r.long?.sec ?? 0)) r.long = { sec: r.off, way: s.way ?? 1, d: Math.hypot(s.man.x - p.x, s.man.z - p.z) }; } else r.off = 0; // how long she has been away from her place
    if (!slow) return;
    const u = r.real, place = s.speed, design = s.info.kn ? (this.o.tracks ? s.info.kn * KN : Math.max(s.info.kn * KN, place)) : s.speed * (1 + K.more + .35); // place: how fast her place in the formation moves. tracks: that place may not ask more of her than her class can do (looked at in the fleet cases only)
    if (TRACE && s.info.name.includes(TRACE) && this.n % 60 === 1) console.log(`      ${s.info.name} ${f0(this.w.t)} s: at (${f0(p.x)}, ${f0(p.z)}) heading ${f0(s.head * D)} ${f1(u / KN)} kn, way ${s.way.toFixed(2)}, lag ${f0(s.lag ?? 0)} m${s.man ? `, off station: ${f1(s.man.u / KN)} kn, back ${f1(s.man.back)}, blend ${s.man.blend.toFixed(2)}` : ''}${s.alarm ? `, alarm ${s.alarm.turn ?? 'hd'}` : ''}${s.dmg ? `, ${s.dmg.state}, power ${s.dmg.power}` : ''}`);
    if (this.o.tracks && u > design * 1.02 + .01 && !r.fast) { r.fast = true; this.fail('a ship faster than her class can steam', `${s.info.name} (${s.info.type}${s.group ? ', ' + s.group : ''}): ${f1(u / KN)} kn${s.man ? ' while off her station' : ' on her station'}, ${s.info.kn ? `the class makes ${s.info.kn}, her station moves at ${f1(place / KN)}` : `at most ${f1(design / KN)}`}`); }
    const m = s.man; if (m && (!fin(m.x + m.z + m.h + m.r + m.u + m.heel) || m.u < 0 || m.u > (s.info.kn ? Math.max(s.info.kn * KN, place) : s.speed * (1 + K.more + .35)) * 1.01 || Math.abs(m.r) > K.rate * RAD * 1.151 || Math.abs(m.heel) > K.heel * RAD * 1.21 + 1e-6)) this.fail('helm state out of range', `${s.info.name}: speed ${f1(m.u)} m/s, turn ${f1(m.r * D)} deg/s, heel ${f1(m.heel * D)} deg`);
    let dry = 0; for (const k of [-.45, 0, .45]) dry = Math.max(dry, this.land(p.x + s.fwd.x * s.info.L * k, p.z + s.fwd.z * s.info.L * k)); // bow, midships, stern
    if (dry > 0) { const l = r.land ||= { t0: this.w.t, at: `(${f0(p.x)}, ${f0(p.z)})`, sec: 0, top: 0, man: !!s.man }; l.sec += 6 * dt; l.top = Math.max(l.top, dry); }
    const d = s.dmg; if (d) this.wreck(s, d, r); }
  wreck(s, d, r) { const bad = [], rg = (k, v, a, b) => { if (!(v >= a && v <= b)) bad.push(`${k} ${v}`); };
    rg('list', d.list, -3.3, 3.3); rg('trim', d.trim, -.91, .91); rg('sink', d.sink, 0, 1e4); rg('power', d.power, 0, 1); rg('speed', d.speed, 0, 1); rg('water', d.water, 0, 1e9); rg('fight', d.fight, 0, 1); rg('flight deck', d.flightDeck, 0, 1); rg('killed', d.killed, 0, d.aboard * 1.001); rg('men on deck', d.onDeck, 0, 1e4); rg('way', s.way, 0, 1.0001);
    for (const c of d.comps) { rg(`${c.name} flood`, c.flood, 0, 1); rg(`${c.name} fire`, c.fire, 0, 1.6); rg(`${c.name} hp`, c.hp, 0, 1); rg(`${c.name} breach`, c.breach, 0, 1e3); rg(`${c.name} men`, c.men, 0, 1e4); } d.gunners.forEach((n, i) => rg(`gun crew ${i}`, n, 0, 99)); d.manned.forEach((n, i) => rg(`manned ${i}`, n, 0, 1));
    if (bad.length && !r.bad) { r.bad = true; this.fail('damage state of a ship out of range', `${s.info.name}: ${bad.slice(0, 4).join(', ')}`); }
    const q = r.dmg ??= { killed: 0, deck: 1 }; if (d.killed < q.killed - 1e-9) this.fail('the dead of a ship came back', `${s.info.name}: ${q.killed} -> ${d.killed}`); if (d.flightDeck > q.deck + 1e-9) this.fail('a flight deck mended itself', `${s.info.name}: ${q.deck} -> ${d.flightDeck}`); q.killed = d.killed; q.deck = d.flightDeck; }
  // two hulls in the same water: rectangles of length and beam
  overlaps(list) { for (let i = 0; i < list.length; i++) { const a = list[i]; if (a.gone) continue; for (let j = i + 1; j < list.length; j++) { const b = list[j]; if (b.gone) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, reach = (a.info.L + b.info.L) / 2; if (dx * dx + dz * dz > reach * reach) continue;
    let apart = false; for (const [ax, az] of [[a.fwd.x, a.fwd.z], [a.right.x, a.right.z], [b.fwd.x, b.fwd.z], [b.right.x, b.right.z]]) { const half = s => Math.abs(s.fwd.x * ax + s.fwd.z * az) * s.info.L / 2 + Math.abs(s.right.x * ax + s.right.z * az) * s.info.B / 2; if (Math.abs(dx * ax + dz * az) > half(a) + half(b)) { apart = true; break; } }
    const key = a.info.name + '/' + b.info.name; if (!apart && !(this.hulls ??= new Set()).has(key)) { this.hulls.add(key); const st = s => `${s.info.name} (${f1((this.srec.get(s)?.real ?? 0) / KN)} kn${s.dmg?.sunk ? ', sinking' : (s.way ?? 1) < .5 ? ', crippled' : ''}${s.man ? ', dodging' : ''})`; this.fail('two ships in the same water', `${st(a)} and ${st(b)}, ${f0(Math.hypot(dx, dz))} m apart`); } } } }
  // what is only known when the case is over
  finish() { for (const [s, r] of this.srec) if (this.o.tracks && r.long?.sec > 900 && !s.gone) this.fail('a ship that does not get back to her station', `${s.info.name} (${s.info.type}, ${s.group}): off it for ${f0(r.long.sec / 60)} minutes on end, with ${f0(r.long.way * 100)} % of her speed left`);
    for (const [s, r] of this.srec) if (r.land) this.fail('a ship on the land', `${s.info.name}${s.group ? ' (' + s.group + ')' : ''}: over land for ${f0(r.land.sec)} s from ${f0(r.land.t0)} s on, first at ${r.land.at}, ground up to ${f1(r.land.top)} m${r.land.man ? ', off her station' : ', on her station'}`); }
  step(dt, ships = this.w.fleet) { const slow = this.n++ % 6 === 0; for (const u of this.w.units) this.unit(u, dt, slow); if (this.o.ships !== false) for (const s of ships) this.ship(s, dt, slow); if (slow) { this.arrays(); if (this.o.hulls) this.overlaps(ships); } TOTAL.steps++; }
}

// ---------- the world of a case: the arena, plus what main.js does around it
function world(seed, o = {}) {
  RND = rng(seed * 7919 + 13); const w = new Arena({ seed, limited: true, ground: o.ground ?? (() => 0), top: o.top ?? 0, evade: !!o.evade }); w.W.say = () => { }; w.fall = [];
  if (o.real) { w.W.high = highOf(w.fleet); w.W.top = TOP; }
  return w; }
// one step of everything. Dead aircraft go on falling as they do in main.js `physics` (the arena leaves them hanging in the air)
function tick(w, watch, dt = DT) {
  w.pre?.(dt); w.step(dt);
  for (const u of w.units) { const a = u.ac; if (!u.dead) { if (w.rocks && a.pos.x < -2100 && a.pos.y < 130 && rockAt(a.pos, 1)) a.crashed ??= 'Flew into the rocks'; continue; }
    if (u.why === 'NaN' || a.crashed || a.pos.y <= 2) continue; a.hurt = u.hurt.effect; a.ctl.throttle = 0; a.ctl.elevator = -.15; a.ctl.aileron = .35; u.fell = (u.fell ?? 0) + dt;
    for (let i = 0; i < 4 && !a.crashed; i++) a.step(dt / 4, w.ground); const p = a.pos, v = a.vel;
    if (!fin(p.x + p.y + p.z + v.x + v.y + v.z + a.quat.w + a.p + a.q + a.r)) { watch.fail('NaN in a falling wreck', `${watch.who(u)} (${u.why}): pos ${p.toArray().map(f1)} vel ${v.toArray().map(f1)}`); a.crashed = 'NaN'; }
    else if (v.length() * 3.6 > 1300) { watch.fail('a wreck faster than 1300 km/h', `${watch.who(u)} (${u.why}): ${f0(v.length() * 3.6)} km/h at ${f0(p.y)} m`); a.crashed = 'too fast'; }
    else if (u.fell > 240 && !u.hangs) { u.hangs = true; watch.fail('a wreck that never comes down', `${watch.who(u)} (${u.why}): still at ${f0(p.y)} m, ${f0(v.length() * 3.6)} km/h, four minutes after it was shot down`); a.crashed = 'hangs'; } }
  for (let i = w.units.length; i--;) { const u = w.units[i]; if (u.retired && (u.ac.crashed || u.ac.pos.y <= 2)) drop(w, watch, u); }
  w.post?.(dt); watch.step(dt, w.ships ?? w.fleet); }

const CASES = []; const add = (group, name, run) => { if ((!ONLY || ONLY.includes(group)) && name.includes(CASE)) CASES.push({ group, name, run }); };
// runs one case: `make` builds the world and returns { w, watch, each?(dt), note?() }; the clock then runs for `sec` seconds
function drive(seed, sec, make) { const o = make(seed), { w, watch } = o, n = Math.round(sec / DT); let err = null;
  try { for (let i = 0; i < n; i++) { o.each?.(DT); tick(w, watch); } } catch (e) { err = e; } watch.finish();
  TOTAL.sim += w.t; return { watch, err, note: o.note?.() ?? '', w }; }

// a fresh aircraft somewhere near `c`, facing it or facing away
function spawnNear(w, r, id, lv, c, dist, alt, nation, load = 0, facing = true) { const b = r() * 6.283, p = [c.x + Math.sin(b) * dist, alt, c.z - Math.cos(b) * dist]; return w.add(id, lv, p, (b * D + (facing ? 180 : 0)) % 360, AIRCRAFT[id].vmax * between(r, .6, .8), load, nation); }
const drop = (w, watch, u) => { const i = w.units.indexOf(u); if (i >= 0) w.units.splice(i, 1); watch.rec.delete(u); };
const retire = (w, watch, u) => { if (u.dead && !u.ac.crashed && u.ac.pos.y > 2 && u.why !== 'NaN') u.retired = true; else drop(w, watch, u); }; // a wreck stays until it is down (tick takes it away)

// ---------- 1. fighter against fighter, every type at every skill. Whoever goes down is replaced, so the fight lasts as long as the case
for (const id of FIGHTERS) for (const lv of LEVELS) add('duel', `duel ${id} ${lv}`, seed => drive(seed, SEC, s => {
  const w = world(s), r = w.rnd, foe = foeOf(r, id), flv = pick(r, LEVELS), tail = r() < .35, alt = between(r, 250, 3500), load = r() * AIRCRAFT[id].loads.length | 0, watch = new Watch(w); const kills = [0, 0], wait = [0, 0];
  const A = [w.add(id, lv, [0, alt, 0], tail ? 0 : 360 * r(), AIRCRAFT[id].vmax * .7, load)]; // tail: one of them starts 500 to 800 m behind the other
  A[1] = tail ? w.add(foe, flv, [between(r, -40, 40), alt + between(r, -30, 60), (r() < .5 ? 1 : -1) * between(r, 500, 800)], 0, AIRCRAFT[foe].vmax * .7) : spawnNear(w, r, foe, flv, A[0].ac.pos, between(r, 2400, 3600), alt + between(r, -200, 300));
  return { w, watch, each(dt) { for (const i of [0, 1]) if (A[i].dead && (wait[i] += dt) > 4) { kills[1 - i]++; wait[i] = 0; const live = A[1 - i], c = live.dead ? new Vector3(0, alt, 0) : live.ac.pos; retire(w, watch, A[i]); A[i] = spawnNear(w, r, i ? foe : id, i ? flv : lv, c, between(r, 2400, 3600), Math.max(250, (live.dead ? alt : c.y) + between(r, -200, 300)), undefined, i ? 0 : load); } },
    note: () => `against ${foe} ${flv}${tail ? ', from behind' : ''}, ${f0(alt)} m, load ${load}: ${kills[0]} : ${kills[1]}` }; }));

// ---------- 2. bombers: every type, every load that can be dropped, every skill, against a ship that holds her course or dodges
const SHIPS = { carrier: { L: 247, B: 25, D: 8.6, deckZ: 17 }, battleship: { L: 207, B: 33, D: 6.6 }, cruiser: { L: 186, B: 20, D: 5.4 }, destroyer: { L: 115, B: 12, D: 4 } };
const shipInfo = type => ({ name: type, type, ...SHIPS[type] });
for (const id of BOMBERS) AIRCRAFT[id].loads.forEach((ld, load) => { if (!ld.items.some(([k]) => STORES[k].type !== 'tank')) return; for (const lv of LEVELS) add('strike', `strike ${id} ${lv} ${ld.items.map(i => i[0]).join('+')}`, seed => drive(seed, SEC * 2, s => {
  const evade = s % 2 === 0, w = world(s, { evade }), r = w.rnd, torp = STORES[ld.items[0][0]].type === 'torp', type = pick(r, ['carrier', 'carrier', 'battleship', 'cruiser', 'destroyer']), nation = AIRCRAFT[id].nation, watch = new Watch(w);
  const ship = w.ship(other(nation), [0, 0], r() * 6.28, between(r, 18, 30), shipInfo(type), r() < .3 ? 0 : 12000), home = w.ship(nation, [between(r, 3000, 4500) * (r() < .5 ? 1 : -1), between(r, 3000, 4500) * (r() < .5 ? 1 : -1)], r() * 6.28, 25, shipInfo('carrier'), 12000); let waves = 0, u = null, wait = 0, back = 0, lost = 0;
  const go = () => { waves++; u = spawnNear(w, r, id, lv, ship.pos, torp ? 7500 : 6500, torp ? between(r, 150, 400) : between(r, 2600, 3600), undefined, load); u.ai.base = home; }; go();
  return { w, watch, each(dt) { if (u.ai.recovered || u.dead || u.ai.done && u.ai.away > 200) { if (u.dead && wait === 0) lost++; if ((wait += dt) > 3) { if (u.ai.recovered) back++; wait = 0; retire(w, watch, u); go(); } } },
    note: () => `${type}${evade ? ' that dodges' : ''}: ${waves} attacks, ${ship.hits.filter(h => h.hit).length}/${ship.hits.length} hit, ${back} back aboard, ${lost} lost` }; })); });

// ---------- 3. a fighter behind a loaded bomber with a man at the rear gun
for (const id of BOMBERS) for (const lv of LEVELS) add('chase', `chase ${id} ${lv}`, seed => drive(seed, SEC, s => {
  const w = world(s), r = w.rnd, foe = foeOf(r, id), flv = pick(r, LEVELS), sb = AIRCRAFT[id], torp = sb.role === 'Torpedo bomber', alt = torp ? 260 : 3300, watch = new Watch(w); let n = [0, 0], wait = 0, b, f, rounds = 0;
  const ship = w.ship(AIRCRAFT[foe].nation, [0, -15000], 90, 25);
  const go = () => { if (b) { rounds += b.gunner.shots; retire(w, watch, b); retire(w, watch, f); } const c = new Vector3(ship.pos.x + between(r, -3000, 3000), 0, ship.pos.z + between(r, 12000, 16000)); b = w.add(id, lv, [c.x, alt, c.z], 0, sb.vmax * .8, 0); f = w.add(foe, flv, [c.x + 60, alt + 150, c.z + 700], 0, AIRCRAFT[foe].vmax * .85); }; go();
  return { w, watch, each(dt) { if (b.dead || f.dead || b.ai.done) { if (wait === 0) { n[0] += !!b.dead; n[1] += !!f.dead; } if ((wait += dt) > 4) { wait = 0; go(); } } },
    note: () => `${foe} ${flv} behind: ${n[0]} bombers and ${n[1]} fighters down, ${rounds + b.gunner.shots} rounds from the back seat${MOUNTS[id] || MOUNTS[sb.model] ? '' : ' (no rear gun)'}` }; }));

// ---------- 4. low across the real islands: fighters meet from opposite shores, bombers have a ship on the far side
const atSea = (x, z, room = 600) => { for (let a = 0; a < 8; a++) if (ground(x + Math.cos(a * .785) * room, z + Math.sin(a * .785) * room) > 0) return false; return ground(x, z) <= 0; };
function shores(r) { for (let n = 0; n < 200; n++) { const b = r() * 6.283, d = between(r, 7000, 11000), b2 = b + Math.PI + between(r, -.6, .6), d2 = between(r, 6000, 10000), P = [Math.sin(b) * d, -Math.cos(b) * d], Q = [Math.sin(b2) * d2, -Math.cos(b2) * d2]; if (atSea(...P) && atSea(...Q, 900)) return [P, Q]; } return [[0, 9000], [0, -9000]]; }
for (const id of IDS) for (const lv of LEVELS) add('land', `land ${id} ${lv}`, seed => drive(seed, SEC, s => {
  const w = world(s, { ground, top: TOP, real: true }), r = w.rnd, sp = AIRCRAFT[id], fighter = sp.role === 'Carrier fighter', watch = new Watch(w, { ships: false }); w.rocks = true; let P, Q, u, e, ship, n = 0, wait = 0, lost = 0, low = 1e9;
  const go = () => { if (u) { retire(w, watch, u); if (e) retire(w, watch, e); } [P, Q] = shores(r); n++; const hd = Math.atan2(Q[0] - P[0], -(Q[1] - P[1])) * D, alt = between(r, 120, 350);
    if (fighter) { const foe = foeOf(r, id); u = w.add(id, lv, [P[0], alt, P[1]], hd, sp.vmax * .65); e = w.add(foe, pick(r, LEVELS), [Q[0], between(r, 120, 350), Q[1]], hd + 180, AIRCRAFT[foe].vmax * .65); }
    else { const torp = sp.role === 'Torpedo bomber'; if (ship) ship.gone = true; ship = w.ship(other(sp.nation), Q, r() * 6.28, 3, shipInfo('carrier'), 0); u = w.add(id, lv, [P[0], torp ? alt : between(r, 500, 1400), P[1]], hd, sp.vmax * .75, 0); e = null; } }; go();
  return { w, watch, each(dt) { if (!u.dead) low = Math.min(low, u.ac.pos.y - ground(u.ac.pos.x, u.ac.pos.z)); const over = u.dead || e?.dead || u.ai.done || w.t - (u.t0 ??= w.t) > 150; if (over) { if (wait === 0 && u.dead && !/^(shot|burnt)/.test(u.why)) lost++; if ((wait += dt) > 3) { wait = 0; go(); } } },
    note: () => `${n} crossings${fighter ? ' to a fight' : ' to a ship'}, lowest ${f0(low)} m over the ground, ${lost} flown into something` }; }));

// ---------- 5. the wheel: one ship of every type on her track, land beside it, torpedoes and torpedo aircraft again and again
for (const type of Object.keys(SHIPS)) for (const R of [0, 9000, -5000]) add('helm', `helm ${type} R ${R}`, seed => drive(seed, SEC * 3, s => {
  const r0 = rng(s), a = R ? between(r0, 2000, 3500) / R : 0, on = R ? [R * (1 - Math.cos(a)), -R * Math.sin(a)] : [0, -between(r0, 2000, 3500)], off = (650 + between(r0, 0, 300)) * (r0() < .5 ? 1 : -1), isle = [on[0] + Math.cos(a) * off, on[1] + Math.sin(a) * off]; // an island 500 m across, its shore 150 to 450 m from her track
  const land = (x, z) => Math.max(0, 60 - .12 * Math.hypot(x - isle[0], z - isle[1])), w = world(s, { evade: true, ground: land, top: 60 }), r = w.rnd, watch = new Watch(w, { land });
  const ship = w.ship('USA', [0, 0], 0, between(r, 20, 30), shipInfo(type), R), FOE = { ac: { spec: { id: 'torpedo', nation: 'Japan' } } }, K = 't91', V = STORES[K].knots * KN; let next = 5, shots = 0, planes = [], far = 0, away = 0;
  const shot = () => { const run = between(r, 300, 1500), t = run / V, a = ship.head + between(r, -3.1, 3.1), meet = new Vector3(ship.pos.x + ship.fwd.x * ship.speed * t, 0, ship.pos.z + ship.fwd.z * ship.speed * t), d = new Vector3(-Math.sin(a), 0, Math.cos(a)); w.torps.push({ k: K, w: STORES[K], p: meet.addScaledVector(d, -run), d, wet: true, extra: 0, gone: 0, by: FOE, ship, alt: 40, t0: w.t }); shots++; };
  return { w, watch, each(dt) { if ((next -= dt) < 0) { next = between(r, 4, 40); const k = 1 + (r() * 3 | 0); for (let i = 0; i < k; i++) shot(); }
      planes = planes.filter(u => { if (u.dead || u.ai.done) { retire(w, watch, u); return false; } return true; }); if (planes.length < 2 && r() < dt / 20) planes.push(spawnNear(w, r, r() < .5 ? 'b5n2' : 'b5n1', pick(r, LEVELS), ship.pos, 7000, 250, undefined, 0));
      const d = Math.hypot(ship.pos.x - ship.st.x, ship.pos.z - ship.st.z); far = Math.max(far, d); if (ship.man) away += dt; if (d > FAR * 4 + 50) watch.fail('a ship far from her station', `${type}: ${f0(d)} m`); },
    note: () => `${shots} torpedoes, ${ship.hits.filter(h => h.hit).length} hit, off her station ${f0(away)} s, at most ${f0(far)} m` }; }));

// ---------- the real ships: ships.json and the tracks of ships.js, moved by the game's own moveFleet. One world at a time: ships.js keeps them in one list
const hullOf = () => ({ nH: { value: 0 }, El: { value: [] }, no: { value: { set() { } } } }); // no: the number painted on a destroyer's bow (ships.js, pose)
function realFleet(w, o = {}) {
  fleet.length = 0; fleetTime(0); clearFlak();
  for (const g of GROUPS) for (const [id, brg, dist, name] of g.ships) { const ox = Math.sin(brg * RAD) * dist, oz = -Math.cos(brg * RAD) * dist, i = name ? { ...G.info[id], name } : G.info[id];
    const s = { id, info: i, nation: g.nation, G: g, group: g.name, ox, oz, R: g.R - ox, mesh: new THREE.Object3D(), pos: new Vector3(), head: 0, speed: g.kn * KN * (g.R - ox) / g.R, way: 1, lag: 0, list: 0, trim: 0, sink: 0, right: new Vector3(), fwd: new Vector3(), vel: new Vector3(), turrets: [], holes: hullOf(), looks: [], parked: [],
      wake: { material: { uniforms: { ship: { value: { w: 1 } } } } }, aim: i.mounts.map(() => new THREE.Vector2(0, .12)), hits: [], seen: 0, move() { } }; // as loadFleet makes her, without the picture; hits, seen, move: for the arena
    s.local = p => { const dx = p.x - s.pos.x, dz = p.z - s.pos.z; return [dx * s.right.x + dz * s.right.z, -(dx * s.fwd.x + dz * s.fwd.z)]; }; fleet.push(s); }
  moveFleet(0); w.fleet = w.W.fleet = fleet; w.W.high = highOf(fleet); w.W.top = TOP; w.rocks = true; w.hitsBy = o.hitsBy;
  const flakTo = { sound() { }, pass() { }, hit(u, v, p) { if (u.dead) return; const X = p.clone().sub(u.ac.pos).applyQuaternion(u.ac.quat.clone().conjugate()); if (u.hurt.blast(X, v)) { u.flak = (u.flak ?? 0) + 1; u.took++; TOTAL.flak++; u.by ??= FLAK; w.fate(u); } } }; // main.js `struck`
  w.pre = dt => moveFleet(dt);
  w.post = dt => { if (o.flak !== false) updateFlak(dt, w.units, flakTo);
    for (const s of fleet) { // what wreck.js does with a hit, without the picture: the rules of damage.js, and the ship slows, lists and goes down
      while (s.seen < s.hits.length) { const h = s.hits[s.seen++], d = s.dmg ??= new ShipDamage(s.info, w.rnd), deck = s.info.deckZ ?? s.info.D; if (d.sunk && s.gone) continue; w.onHit?.(s, h);
        if (h.kind === 'torp') { if (h.hit) { d.torpedo({ x: (w.rnd() < .5 ? -1 : 1) * s.info.B / 2, y: -3, z: (w.rnd() - .5) * s.info.L * .9 }); TOTAL.shipHits++; } }
        else if (!WEAPONS[h.k]) w.watch?.fail('a bomb that the ships do not know', `${h.k} is not in WEAPONS (damage.js)`); else if (h.hit) { d.bomb(h.k, { x: h.lx, y: deck, z: h.lz }); TOTAL.shipHits++; } else if (h.miss < 40) d.nearMiss(h.k, { x: h.lx, y: 0, z: h.lz }); }
      const d = s.dmg; if (!d || s.gone) continue; d.step(dt); d.events.length = 0; s.way += (d.speed - s.way) * (1 - Math.exp(-dt / 25)); s.list = d.list; s.trim = d.trim; s.sink = d.sink; if (s.sink > s.info.D + 60) { s.gone = true; TOTAL.sunk++; } } };
  return fleet; }
const FLAK = { ac: { spec: { id: 'flak', nation: '' } } };

// ---------- 6. all the ships on their tracks for a long time: left alone, under torpedo attack, with some of them hit hard, with the guides crippled, with some slowed
for (const kind of ['calm', 'torpedoes', 'damage', 'cripple', 'slowed']) add('fleet', `fleet ${kind}`, seed => drive(seed, SEC * 20, s => {
  const w = world(s, { ground, top: TOP, real: true, evade: true }), r = w.rnd; realFleet(w, { flak: false }); const watch = w.watch = new Watch(w, { land: ground, hulls: true, tracks: true }); let next = 20, shots = 0, dodged = new Set(), blows = 0, near = 1e9, pair = '';
  const FOE = n => ({ ac: { spec: { id: 'torpedo', nation: other(n) } } });
  const shot = ship => { const K = ship.nation === 'USA' ? 't91' : 'mk13', V = STORES[K].knots * KN, run = between(r, 400, 1600), t = run / V, a = ship.head + between(r, -3.1, 3.1), meet = new Vector3(ship.pos.x + ship.vel.x * t, 0, ship.pos.z + ship.vel.z * t), d = new Vector3(-Math.sin(a), 0, Math.cos(a)); w.torps.push({ k: K, w: STORES[K], p: meet.addScaledVector(d, -run), d, wet: true, extra: 0, gone: 0, by: FOE(ship.nation), ship, alt: 40, t0: w.t }); shots++; };
  return { w, watch, each(dt) { if (kind === 'slowed') { if (next > 0 && (next -= dt) <= 0) GROUPS.forEach((g, i) => { const x = fleet.filter(y => y.G === g)[1]; if (!x) return; x.way = [.8, .5, .3][i % 3]; x.alarm = { t: 40, turn: i % 2 ? 1 : -1 }; blows++; }); } // one ship of every group has lost speed and then turns away once, as for a torpedo: does she find her place again?
      else if (kind === 'cripple') { if (next > 0 && (next -= dt) <= 0) for (const g of GROUPS) { const lead = fleet.find(x => x.G === g); for (let i = 0; i < 3; i++) lead.hits.push({ kind: 'torp', k: 't91', hit: true }); blows += 3; } } // the guide of every group takes three torpedoes: do those astern of her keep clear?
      else if (kind !== 'calm' && (next -= dt) < 0) { next = between(r, 3, 25); const ship = pick(r, fleet.filter(x => !x.gone)); if (!ship) return;
        if (kind === 'damage' && r() < .5) { const bomb = r() < .6; ship.hits.push(bomb ? { kind: 'bomb', k: pick(r, Object.keys(STORES).filter(k => !['tank', 'torp'].includes(STORES[k].type))), hit: true, lx: between(r, -.4, .4) * ship.info.B, lz: between(r, -.45, .45) * ship.info.L, miss: 0 } : { kind: 'torp', k: 't91', hit: true }); blows++; } else { const k = 1 + (r() * 3 | 0); for (let i = 0; i < k; i++) shot(ship); } }
      if (watch.n % 60 === 0) { for (const x of fleet) if (x.man) dodged.add(x); for (let i = 0; i < fleet.length; i++) for (let j = i + 1; j < fleet.length; j++) { const a = fleet[i], b = fleet[j]; if (a.gone || b.gone) continue; const d = a.pos.distanceTo(b.pos) - (a.info.L + b.info.L) / 2; if (d < near) { near = d; pair = `${a.info.name} / ${b.info.name}`; } } } },
    note: () => `${fleet.length} ships, ${f0(w.t / 60)} min: ${shots} torpedoes, ${fleet.reduce((n, x) => n + x.hits.filter(h => h.hit && h.kind === 'torp' && h.end).length, 0)} hit, ${blows} blows dealt, ${dodged.size} ships dodged, ${fleet.filter(x => x.gone || x.dmg?.sunk).length} sunk, closest two hulls ${f0(near)} m clear (${pair})` }; }));

// ---------- 7. whole battles: the player's aircraft is every type in turn and every mission, sortie.js puts up the flights of both sides,
// the real ships steam, dodge, shoot and take damage, mission.js keeps the score. The "player" is flown by an AI pilot; the flights are shown
// a unit without one, as in the game, so that the wingmen follow him by the rules written for the player
for (const id of IDS) for (const mid of Object.keys(MISSIONS)) add('sortie', `sortie ${id} ${mid}`, seed => drive(seed, SEC, s => {
  const w = world(s, { ground: surface, top: TOP, real: true, evade: true }), r = w.rnd, spec = AIRCRAFT[id], mine = spec.nation, theirs = other(mine), japan = mine === 'Japan', kind = kindOf(spec); realFleet(w);
  const size = r() < .7 ? 'full' : 'small', mode = r() < .8 ? 'air' : 'deck', skill = pick(r, [null, null, ...LEVELS]), mylv = pick(r, LEVELS), load = spec.role === 'Carrier fighter' ? r() * spec.loads.length | 0 : pick(r, spec.loads.map((l, i) => i).filter(i => spec.loads[i].items.length)); // skill null: mixed, as the menu's default
  const cv = n => fleet.find(x => x.nation === n && x.info.type === 'carrier' && !x.gone) ?? null, deckOK = x => !x.gone && (x.dmg?.flightDeck ?? 1) > .5 && Math.abs(x.list) < .2, home = cv(mine), target = cv(theirs);
  const FIELD = { pos: new Vector3(0, 4, 0), vel: new Vector3(), fwd: new Vector3(0, 0, -1), right: new Vector3(1, 0, 0), info: { name: 'the airfield', type: 'field', deckZ: 4, L: 1520, B: 48 }, gone: false, field: true, nation: theirs, hits: [], local: p => [p.x, p.z], move() { } };
  let me = null, lives = 0, sorties = null; const view = { get ac() { return me.ac; }, get hurt() { return me.hurt; }, get stores() { return me.stores; }, get dead() { return me.dead; }, get down() { return me.down; }, get ammo() { return me.ammo; }, drops: 0 }; // what the flights see of him: no .ai
  const outOf = x => { if (!x) return ''; const d = x.dmg; return x.gone || d?.sunk ? 'sunk' : d && (d.state === 'Dead in the water' || d.state === 'Critical') ? 'knocked out' : x.info.type === 'carrier' && (d?.flightDeck ?? 1) < .25 ? 'out of action' : ''; };
  const mission = new Mission(mid, { spec, home, target: mid === 'island' ? null : target, out: outOf, state: x => x?.dmg?.state ?? '' });
  const place = () => { lives++; const from = new Vector3(japan ? -1 : 1, 0, .55).normalize(), back = Math.atan2(-from.x, from.z) * D; let p, hd = back, v = spec.vmax * .8; // main.js `begin`
    if (mode !== 'air') { p = new Vector3().copy(home.pos).addScaledVector(home.fwd, 600).setY(150); hd = home.head * D; v = spec.vmax * .5; } // he cannot take off by himself: just off the bow
    else if (mid === 'defend') { p = new Vector3().copy(home.pos).addScaledVector(home.right, 1500).setY(kind === 'torp' ? 600 : 3000); hd = home.head * D; v = spec.vmax * .7; }
    else if (mid === 'island') { p = new Vector3().copy(FIELD.pos).addScaledVector(from, 7000).setY(kind === 'torp' ? 600 : kind === 'dive' ? 3000 : 2400); v = spec.vmax * .75; }
    else { p = inbound(target, from, kind).setY(kind === 'torp' ? 500 : kind === 'dive' ? 3300 : 3700); hd = Math.atan2(-from.x, from.z) * D; v = spec.vmax * (kind === 'fighter' ? .62 : .8); } // hd: as main.js reads it, after inbound has turned `from` to a bearing clear of land
    me = w.add(id, mylv, p.toArray(), hd, v, load); me.me = true; me.ai.base = home; if (mid === 'island' && me.stores.length && kind !== 'fighter') me.ai.ship = FIELD; me.had = me.stores.length; };
  place();
  sorties = new Sorties({ make: k => w.add(k, 'regular', [0, 2000, 0], 0, 300, 0), pilot(u, lv) { u.ai = new Pilot(u, lv, w.rnd); u.ins = new Instructor(handOf(lv, TUNING)); u.gunner = new Gunner(u, lv, w.rnd); }, remove(u) { drop(w, watch, u); },
    level: () => skill ?? G.pickSkill('mixed', w.rnd), deckOK: x => x.field ? mid === 'island' && !mission.over : deckOK(x), up: () => mode === 'air' || w.t > 15, deck: n => fleet.find(x => x.nation === n && x.info.type === 'carrier' && deckOK(x)) ?? null, home: cv });
  const watch = w.watch = new Watch(w, { land: ground, hulls: true, cap: () => sorties.flights.reduce((n, f) => n + f.n, 0) + 2 }); sorties.start(view, fleet, mode, size, { id: mid, field: FIELD });
  const first = w.units.length; let waves = 0, kills = { foe: 0, friend: 0 }, wait = 0, lastLives = mission.lives, lastT = 0, was = null, told = 0; const seenDead = new Set();
  w.onHit = (x, h) => { if (h.hit) mission.hit(x, h.kind === 'torp', h.by?.me ? 'you' : h.by?.flight?.player ? 'flight' : x.nation === mine ? 'foe' : 'friend'); };
  return { w, watch, each(dt) {
      if (me.stores.length < me.had) { view.drops += me.had - me.stores.length; me.had = me.stores.length; } // main.js `drop` counts what he lets go; his wingmen drop with him over the island
      sorties.step(dt); mission.step(dt);
      for (const u of w.units) if (u.dead && !seenDead.has(u)) { seenDead.add(u); if (u === me) continue; const foe = u.ac.spec.nation !== mine; kills[foe ? 'foe' : 'friend']++; mission.kill(foe ? 'foe' : u.flight?.player ? 'wing' : 'friend', foe ? u.by === me ? 'you' : u.by === FLAK ? 'flak' : u.by?.flight?.player ? 'flight' : 'friend' : null); }
      if (me.dead && (wait += dt) > 6) { wait = 0; const go = mission.down(); drop(w, watch, me); if (go || mission.free) place(); else { place(); me.ai.passive = true; } } // Enter: his next aircraft. After the last one he only circles
      for (const f of sorties.flights) { if (f.units.length > f.n) watch.fail('a flight larger than it was sent out', `${f.name}: ${f.units.length} of ${f.n}`); waves = Math.max(waves, f.wave); if (f.wave > 2 + w.t / Math.min(f.gap, 30)) watch.fail('waves faster than the gap allows', `${f.name}: wave ${f.wave} after ${f0(w.t)} s`); }
      if (mission.lives > lastLives || mission.lives < 0 || mission.t < lastT || !fin(mission.t)) watch.fail('mission clock or lives', `lives ${lastLives} -> ${mission.lives}, t ${lastT} -> ${mission.t}`); lastLives = mission.lives; lastT = mission.t;
      if (was && !mission.over) watch.fail('a finished mission started again', was.why); was = mission.over;
      if ((told -= dt) < 0) { told = 2; const sc = mission.score, rep = mission.report, lines = mission.lines; if (!fin(sc) || sc < 0 || !rep.rows.length || rep.rows.some(x => /NaN|undefined/.test(x.join(' '))) || lines && /NaN|undefined/.test(lines.join(' '))) watch.fail('the mission account', `score ${sc}; ${rep.rows.map(x => x.join(': ')).join(' | ')}; ${lines?.join(' / ')}`); } },
    note: () => `${size}, ${mode}, pilots ${skill ?? 'mixed'}, he is ${mylv === 'ace' ? 'an' : 'a'} ${mylv} with ${spec.loads[load].name}: ${first} aircraft at the start, ${watch.peak.units} at most, wave ${waves}, down ${kills.foe} of theirs and ${kills.friend} of his, he lost ${lives - 1}, ships hit ${fleet.filter(x => x.hits.some(h => h.hit)).map(x => x.info.name.replace(/^(USS|IJN) /, '')).join(', ') || 'none'}${mission.over ? `; ${mission.over.won ? 'won' : 'lost'}: ${mission.over.why}` : ''}` }; }));

// ---------- run them
console.log(`soak: ${CASES.length} cases, ${SEC} s each (more for ships), seed ${SEED}, map ${MAP}; highest ground ${f0(PEAK)} m\n`);
const FAILS = [];
const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0) % 100000; };
CASES.forEach(c => { const t0 = Date.now(), seed = SEED * 100000 + hash(c.name); let r; CUR = c; // every case its own seed, from its name: the same on every run, whichever other cases run with it
  try { r = c.run(seed); } catch (e) { r = { err: e, note: 'did not start', watch: { fails: new Map(), notes: {}, self: [] } }; }
  TOTAL.cases++; const { watch, err } = r, bad = err || watch.fails.size, kinds = [...watch.fails.keys()]; if (bad) TOTAL.failed++;
  const selfs = watch.self?.length ? `; self-inflicted: ${watch.self.length}` : '';
  console.log(`${bad ? 'FAIL' : 'ok  '} ${c.name.padEnd(34)} ${String(((Date.now() - t0) / 1000).toFixed(1)).padStart(5)} s  ${r.note}${selfs}${bad ? `  << ${[err ? 'EXCEPTION ' + String(err.message).slice(0, 90) : null, ...kinds].filter(Boolean).join('; ')}` : ''}`);
  if (err) { const k = 'exception: ' + String(err.stack).split('\n').slice(0, 2).join(' ').replace(/\s+/g, ' ').slice(0, 230), f = TOTAL.kinds.get(k) ?? { n: 0, cases: [], texts: [STACK ? err.stack : String(err.stack).split('\n').slice(0, 7).join('\n        ')] }; f.n++; f.cases.push(c.name); TOTAL.kinds.set(k, f); }
  for (const [k, f] of watch.fails) { const t = TOTAL.kinds.get(k) ?? { n: 0, cases: [], texts: [] }; t.n += f.n; t.cases.push(c.name); for (const x of f.texts) if (t.texts.length < (STACK ? 60 : 8) && !t.texts.some(y => y.split(':')[0] === x.split(':')[0])) t.texts.push(x); TOTAL.kinds.set(k, t); }
  for (const s of watch.self ?? []) FAILS.push(`${c.name} (seed ${seed}): ${s}`); });

// ---------- the account
const mins = TOTAL.sim / 60, hours = Object.values(TOTAL.hours).reduce((a, b) => a + b, 0);
console.log(`\n${TOTAL.cases} cases, ${TOTAL.failed} failed; ${f0(mins)} simulated minutes, ${f1(hours)} aircraft-hours, ${TOTAL.steps} steps checked, ${TOTAL.deaths} aircraft lost, ${TOTAL.shipHits} bombs and torpedoes into the real ships, ${TOTAL.sunk} ships sunk, ${TOTAL.flak} flak hits, ${f0((Date.now() - TOTAL.wall) / 1000)} s of real time`);
if (TOTAL.kinds.size) { console.log('\nwhat failed:'); for (const [k, f] of [...TOTAL.kinds].sort((a, b) => b[1].cases.length - a[1].cases.length)) console.log(`  ${k}\n      ${f.n} times in ${f.cases.length} case(s): ${f.cases.slice(0, 6).join(', ')}${f.cases.length > 6 ? ', ...' : ''}${f.texts.map(x => '\n      - ' + x).join('')}`); }
// what the pilots did to themselves, untouched by anybody: by type, and by skill. A few are expected; a type that does it often is a finding
console.log('\naircraft lost without having been hit (flown, hours, lost: how):'); let high = 0;
for (const id of IDS) { const fl = TOTAL.flown[id] ?? {}, n = Object.values(fl).reduce((a, b) => a + b, 0); if (!n) continue; const L = TOTAL.lost[id] ?? {}, how = {}, by = {}; let clean = 0;
  for (const lv in L) for (const k in L[lv]) { if (k.endsWith('damaged')) continue; how[k] = (how[k] ?? 0) + L[lv][k]; by[lv] = (by[lv] ?? 0) + L[lv][k]; clean += L[lv][k]; }
  const gr = TOTAL.group[id] ?? {}, worst = Object.entries(gr).filter(([, g]) => (g.lost ?? 0) >= 3 && g.lost / g.flown > .05), rate = clean / n, flag = worst.length > 0, M = TOTAL.max[id] ?? { kmh: 0, alt: 0, g: 0, gneg: 0 }; if (flag) high++; // too often: three or more, and more than one in twenty of those flown in one kind of case
  console.log(`  ${flag ? 'HIGH' : '    '} ${id.padEnd(5)} ${String(n).padStart(5)} flown ${f1(TOTAL.hours[id] ?? 0).padStart(6)} h ${String(clean).padStart(4)} lost (${(rate * 100).toFixed(1)}%)  ${Object.entries(how).map(([k, v]) => `${v} ${k}`).join(', ')}${clean ? '  | ' + LEVELS.filter(l => by[l]).map(l => `${l} ${by[l]}/${fl[l] ?? 0}`).join(', ') + '  | ' + Object.entries(gr).filter(([, g]) => g.lost).map(([k, g]) => `${k} ${g.lost}/${g.flown}`).join(', ') : ''}   [most: ${f0(M.kmh)} km/h, ${f0(M.alt)} m, ${f1(M.g)} / ${f1(M.gneg)} g]`); }
if (FAILS.length && (STACK || BOX || FAILS.length <= 40)) { console.log('\nevery one of them:'); for (const s of FAILS) console.log('  ' + s); } else if (FAILS.length) console.log(`\n${FAILS.length} of them in all: STACK=1 lists every one`);
const failed = TOTAL.failed + high; console.log(failed ? `\n${TOTAL.failed} case(s) failed${high ? `, ${high} type(s) fly into things too often` : ''}` : '\nall soak checks passed'); process.exit(failed ? 1 : 0);
