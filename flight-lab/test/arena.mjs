// A small world without pictures for trying the AI pilots in Node: aircraft, bullets, bombs, torpedoes and one or two ships,
// with the same flight model, Instructor, damage and ballistics as the game.
import { Vector3 } from 'three';
import { AIRCRAFT } from '../src/aircraft.js';
import { Aircraft, clamp } from '../src/fm.js';
import { Instructor, TUNING } from '../src/instructor.js';
import { PlaneDamage } from '../src/damage.js';
import { STORES, GUNS } from '../src/weapons.js';
import { Pilot, handOf, alive } from '../src/ai.js';
import { muzzle, hurtOf, bombFall, BULLET_DRAG, BULLET_LIFE, GRAV, BOMB_DRAG } from '../src/ballistics.js';
import { reachOf } from '../src/airframe.js';
import { Gunner } from '../src/gunner.js';
import { steer, lookout } from '../src/helm.js';
import { touch, blow, crush, SLOW } from '../src/collide.js';
export const D = 180 / Math.PI, KN = .5144;
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const X = new Vector3(), Y = new Vector3(), Z = new Vector3();

export class Arena {
  constructor({ ground = () => 0, top = 0, seed = 1, limited = false, gunners = true, evade = false, solid = true } = {}) { this.gunners = gunners; this.evade = evade; this.solid = solid; this.bumps = []; /* solid: aircraft that touch collide, as in the game (collide.js). bumps: every time it happened */ // evade: the ships dodge (helm.js)
    this.rnd = rng(seed); this.ground = ground; this.units = []; this.fleet = []; this.bullets = []; this.bombs = []; this.torps = []; this.t = 0; this.limited = limited; this.log = [];
    this.W = { units: this.units, fleet: this.fleet, top, high: (x, z, skip) => { let h = ground(x, z); for (const s of this.fleet) if (s !== skip && !s.gone && (x - s.pos.x) ** 2 + (z - s.pos.z) ** 2 < (s.info.L * .5 + 40) ** 2) h = Math.max(h, 55); return h; }, say: (u, what, s) => this.log.push([+this.t.toFixed(1), u.ac.spec.id, what, s.info.name]) };
  }
  add(id, level, pos, head, kmh, load = 0, nation) { // nation: to let two of a kind fight each other
    const ac = new Aircraft(nation ? { ...AIRCRAFT[id], nation } : AIRCRAFT[id]); ac.spawn(new Vector3(...pos), head, kmh); ac.ctl.throttle = 1; ac.engine = 1;
    const items = ac.spec.loads[load]?.items ?? [], u = { ac, hurt: new PlaneDamage(id, this.rnd), stores: items.map(([k]) => ({ k })), dead: 0, down: null, t: ac.spec.guns.map(() => 0), shots: 0, hits: 0, rearHits: 0, took: 0, why: null };
    u.ammo = ac.spec.guns.map(g => GUNS[g.k].rounds ?? 500); let kg = 0; for (const s of u.stores) kg += STORES[s.k].kg; ac.setLoad(kg, 0);
    u.ai = new Pilot(u, level, this.rnd); u.ins = new Instructor(handOf(level, TUNING)); u.gunner = new Gunner(u, level, this.rnd); this.units.push(u); return u;
  }
  // a ship on a wide circle like the game's, or straight when R is 0
  ship(nation, [x, z], head = 0, kn = 27, info = { name: 'Carrier', type: 'carrier', L: 247, B: 25, D: 8.6, deckZ: 17 }, R = 12000) {
    const s = { nation, info, gone: false, pos: new Vector3(x, 0, z), vel: new Vector3(), fwd: new Vector3(), right: new Vector3(), head, speed: kn * KN, R, hits: [] };
    const st = s.st = { x, z, h: head, r: R ? s.speed / R : 0 }; s.G = { R }; s.way = 1; // her station goes on as if nothing happened; she leaves it to dodge and comes back to it
    s.move = dt => { st.h += st.r * dt; st.x += Math.sin(st.h) * s.speed * dt; st.z -= Math.cos(st.h) * s.speed * dt; const o = this.evade ? steer(s, st, dt, this.ground) : null; s.head = o ? o.h : st.h; s.fwd.set(Math.sin(s.head), 0, -Math.cos(s.head)); s.right.set(Math.cos(s.head), 0, Math.sin(s.head)); s.vel.copy(s.fwd).multiplyScalar(o ? o.u : s.speed); s.pos.set(o ? o.x : st.x, 0, o ? o.z : st.z); };
    s.local = p => { const dx = p.x - s.pos.x, dz = p.z - s.pos.z; return [dx * s.right.x + dz * s.right.z, -(dx * s.fwd.x + dz * s.fwd.z)]; }; // metres to starboard, metres aft
    s.move(0); this.fleet.push(s); return s;
  }
  kill(u, why) { if (u.dead) return; u.dead = this.t || 1e-3; u.why = why; }
  // a round on its way from p0 to p1 during dt: the parts of u it goes through take the damage (the game's own rule, main.js `meets`)
  shot(u, b, p0, p1, dt) { const a = u.ac, q = a.quat.clone().conjugate(), A0 = p0.clone().sub(a.pos).addScaledVector(a.vel, dt).applyQuaternion(q), A1 = p1.clone().sub(a.pos).applyQuaternion(q); A1.add(A1.clone().sub(A0).setLength(4));
    const hit = u.hurt.strike(A0, A1, hurtOf(b.dmg), b.dmg >= 5); if (!hit) return false; u.took++; b.rear ? b.by.rearHits++ : b.by.hits++; u.by = b.by; u.byRear = !!b.rear; this.fate(u); return true; }
  fate(u) { if (!u.hurt.dead && u.hurt.parts.engine <= 0) { u.hurt.dead = 'Engine destroyed'; u.hurt.lost = 'engine'; } if (u.hurt.dead && !u.dead) this.kill(u, 'shot: ' + u.hurt.dead); }
  step(dt = 1 / 60) {
    this.t += dt; if (this.evade) lookout(this.fleet, this.units, this.torps.filter(f => f.wet).map(f => ({ p: f.p, d: f.d, v: f.w.knots * KN + f.extra, left: f.w.range, gone: f.gone, by: f.by })), dt, this.rnd); for (const s of this.fleet) s.move(dt);
    for (const u of this.units) { if (u.dead) continue; const a = u.ac, ai = u.ai; ai.think(dt, this.W); a.ctl.throttle = ai.throttle; a.ctl.airbrake = ai.airbrake;
      for (let i = 0; i < 4 && !a.crashed; i++) { u.ins.update(a, ai.aim, null, dt / 4); a.step(dt / 4, this.ground); if (a.ias * 3.6 > a.spec.vne * 1.1) a.crashed ??= 'Broke up - too fast'; if (Math.abs(a.n) > a.spec.gMax * 1.75) a.crashed ??= 'Broke up - too many G'; }
      if (a.crashed) { this.kill(u, u.by && u.hurt.worst < .6 ? 'shot: ' + a.crashed.toLowerCase() + ' after the damage' : a.crashed); continue; } // a crippled aircraft that goes in was shot down, not flown badly
      u.hurt.step(dt, a.ias, Math.min(a.spec.vne * .76, a.spec.vmax * 1.12) / 3.6, a.n / a.spec.gMax); u.hurt.news.length = 0; if (!u.hurt.dead && u.hurt.parts.engine <= 0) { u.hurt.dead = 'Engine destroyed'; u.hurt.lost = 'engine'; } if (u.hurt.dead) { this.kill(u, 'burnt: ' + u.hurt.dead); continue; } a.hurt = u.hurt.worst < 1 ? u.hurt.effect : null;
      if (ai.fire) a.spec.guns.forEach((g, i) => { u.t[i] -= dt; if (u.t[i] > 0) return; u.t[i] = 1 / g.rps; if (this.limited && u.ammo[i]-- <= 0) { u.ammo[i] = 0; return; } const b = { p: new Vector3(), v: new Vector3(), life: BULLET_LIFE, dmg: g.dmg, by: u }; muzzle(a, g, b.p, b.v, .0035, this.rnd); this.bullets.push(b); u.shots++; });
      if (this.gunners && u.gunner.any) u.gunner.step(dt, this.units, (p, v, dmg) => this.bullets.push({ p: p.clone(), v: v.clone(), life: BULLET_LIFE, dmg, by: u, rear: true }), this.limited);
      if (ai.drop && u.stores.length) { const s = u.stores.shift(), w = STORES[s.k]; let kg = 0; for (const q of u.stores) kg += STORES[q.k].kg; a.setLoad(kg, 0); (w.type === 'torp' ? this.torps : this.bombs).push({ k: s.k, w, p: a.pos.clone(), v: a.vel.clone(), by: u, ship: ai.ship, alt: a.pos.y, t0: this.t }); } }
    if (this.solid) for (let i = 0; i < this.units.length; i++) { const a = this.units[i]; if (a.dead) continue; for (let j = i + 1; j < this.units.length; j++) { const b = this.units[j]; if (b.dead || a.ac.onGround && b.ac.onGround || a.bump?.u === b && this.t - a.bump.t < 1) continue;
      const hit = touch(a.body ??= { boxes: a.hurt.boxes, pos: a.ac.pos, quat: a.ac.quat, vel: a.ac.vel }, b.body ??= { boxes: b.hurt.boxes, pos: b.ac.pos, quat: b.ac.quat, vel: b.ac.vel }, dt); if (!hit || hit.v < SLOW) continue;
      a.bump = { u: b, t: this.t }; b.bump = { u: a, t: this.t }; this.bumps.push({ t: this.t, a, b, v: hit.v, pa: hit.a, pb: hit.b }); crush(a.hurt, hit.a, blow(hit.v, a.ac.mass, b.ac.mass)); crush(b.hurt, hit.b, blow(hit.v, b.ac.mass, a.ac.mass));
      for (const u of [a, b]) { if (!u.hurt.dead && u.hurt.parts.engine <= 0) { u.hurt.dead = 'Engine destroyed'; u.hurt.lost = 'engine'; } if (u.hurt.dead) this.kill(u, 'collided: ' + u.hurt.dead); } if (a.dead) break; } }
    for (let i = this.bullets.length; i--;) { const b = this.bullets[i]; b.life -= dt; b.v.y -= GRAV * dt; b.v.multiplyScalar(1 - BULLET_DRAG * dt); X.copy(b.p); b.p.addScaledVector(b.v, dt); let gone = b.life <= 0 || b.p.y < this.ground(b.p.x, b.p.z);
      if (!gone) for (const u of this.units) { if (u === b.by || u.dead || u.ac.spec.nation === b.by.ac.spec.nation) continue; Y.copy(b.p).sub(X); Z.copy(u.ac.pos).sub(X); const t = clamp(Z.dot(Y) / Y.lengthSq(), 0, 1); if (Z.addScaledVector(Y, -t).lengthSq() < (u.reach2 ??= reachOf(u.ac.spec.id) ** 2) && this.shot(u, b, X, b.p, dt)) { gone = true; break; } }
      if (gone) this.bullets.splice(i, 1); }
    for (let i = this.bombs.length; i--;) { const f = this.bombs[i], s = f.ship, deck = s ? s.info.deckZ ?? s.info.D : 0; f.v.y -= GRAV * dt; f.v.multiplyScalar(1 - BOMB_DRAG * dt); f.p.addScaledVector(f.v, dt); const [lx, lz] = s ? s.local(f.p) : [1e9, 1e9], over = Math.abs(lx) < s?.info.B / 2 && Math.abs(lz) < s?.info.L / 2;
      if (f.p.y <= (over ? deck : 0)) { s?.hits.push({ kind: 'bomb', k: f.k, hit: over, lx, lz, miss: Math.hypot(Math.max(0, Math.abs(lx) - s.info.B / 2), Math.max(0, Math.abs(lz) - s.info.L / 2)), alt: f.alt, by: f.by }); this.bombs.splice(i, 1); } }
    for (let i = this.torps.length; i--;) { const f = this.torps[i], s = f.ship; let end = null;
      if (!f.wet) { f.v.y -= GRAV * dt; f.v.multiplyScalar(1 - BOMB_DRAG * dt); f.p.addScaledVector(f.v, dt); if (f.p.y <= 0) { const v = Math.hypot(f.v.x, f.v.z); if (f.v.y < -52) end = 'broke up'; else if (f.v.y < -.9 * v) end = 'dived'; else { f.wet = true; f.d = new Vector3(f.v.x, 0, f.v.z).normalize(); f.extra = Math.min(v - f.w.knots * KN, 60); f.gone = 0; f.p.y = 0; } } }
      else { const v = f.w.knots * KN + f.extra; f.extra *= Math.exp(-dt * 2.2); f.p.addScaledVector(f.d, v * dt); f.gone += v * dt; const [lx, lz] = s ? s.local(f.p) : [1e9, 1e9]; if (s && Math.abs(lx) < s.info.B / 2 && Math.abs(lz) < s.info.L / 2) end = f.gone < 150 ? 'not armed' : 'hit'; else if (f.gone > f.w.range) end = 'ran out'; else if (s) { const c = f.p.clone().sub(s.pos); f.near = Math.min(f.near ?? 1e9, c.length()); } } // s is null for a torpedo let go at no ship (a wingman who drops when his leader does): it runs until it stops
      if (end) { s?.hits.push({ kind: 'torp', k: f.k, hit: end === 'hit', end, near: f.near, alt: f.alt, run: f.gone, by: f.by }); this.torps.splice(i, 1); } }
  }
  run(sec, until) { const n = Math.ceil(sec * 60); for (let i = 0; i < n; i++) { this.step(); if (until?.()) break; } return this; }
}
export { alive, bombFall };
