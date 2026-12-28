// AI pilots. A pilot looks at the world and decides four things: where the nose should point, how much throttle, whether to
// shoot and whether to let the bomb go. The Instructor then flies the aircraft there, exactly as it does for the player, and the
// same guns, damage and flight model apply: an AI pilot can do nothing that the player's aircraft could not do.
//
// The world W he is shown: { units: [{ ac, hurt, stores, ammo, dead, down, air }], fleet: [ships], top, high(x, z, skip), say(unit, what, ship) }
// high = the height an aircraft has to stay above at that point (land, rocks, ships other than `skip`); top = the highest of them.
import { Vector3 } from 'three';
import { G, clamp, lerp, smooth } from './fm.js';
import { STORES } from './weapons.js';
import { gunLead, bombFall } from './ballistics.js';

const RAD = Math.PI / 180;
// notice: seconds before he sees someone behind him. hand, margin: how hard he flies (nose response, degrees kept from the stall).
// wobble: degrees his aim wanders. lead: share of the right deflection he allows. range: opens fire inside this (m).
// cone: fires when his nose is within this many target widths. hold: seconds he keeps the trigger down after the shot is gone.
// deck: metres he keeps above the ground. smart: 0 turns and hopes, 1 breaks into the attack, 2 knows his aircraft, 3 also lets an attacker overshoot.
// bomb: metres his bombs fall wide (1 sigma). dropAlt, tol: lets go below this height once his sight is within tol metres.
// torpAt: drops from this far. torpErr: share of the ship's speed he may misjudge. All EST: tuned in test/ai.mjs.
export const SKILL = {
  rookie:  { name: 'Rookie',  notice: 2.5, hand: .75,  margin: 3.5, wobble: 1.6, lead: .5,  range: 520, cone: 2.4, hold: .7,  deck: 150, smart: 0, bomb: 60, dropAlt: 900, tol: 30, torpAt: 1300, torpErr: .4 },
  regular: { name: 'Regular', notice: 1.3, hand: .9,   margin: 2.2, wobble: .9,  lead: .85, range: 400, cone: 1.5, hold: .35, deck: 95,  smart: 1, bomb: 30, dropAlt: 680, tol: 18, torpAt: 1050, torpErr: .22 },
  veteran: { name: 'Veteran', notice: .6,  hand: 1,    margin: 1.4, wobble: .5,  lead: 1,   range: 300, cone: 1.1, hold: .2,  deck: 60,  smart: 2, bomb: 14, dropAlt: 540, tol: 11, torpAt: 880,  torpErr: .1 },
  ace:     { name: 'Ace',     notice: .25, hand: 1.08, margin: 1,   wobble: .28, lead: 1,   range: 250, cone: .9,  hold: .12, deck: 40,  smart: 3, bomb: 8,  dropAlt: 460, tol: 7,  torpAt: 720,  torpErr: .04 },
};
export const pickSkill = (rule, rnd = Math.random) => { if (SKILL[rule]) return rule; const r = rnd(); return r < .3 ? 'rookie' : r < .7 ? 'regular' : r < .92 ? 'veteran' : 'ace'; };
export const handOf = (level, base) => ({ ...base, aimGain: base.aimGain * SKILL[level].hand, stallMargin: SKILL[level].margin }); // Instructor settings for this pilot
export const alive = u => !u.dead && !u.down && !u.ac.crashed && !u.away && !u.hidden && !u.idle; // away, hidden: the other player's aircraft while he is not flying it

const R = new Vector3(), T = new Vector3(), L = new Vector3(), LOS = new Vector3(), A = new Vector3(), B = new Vector3(), P = new Vector3(), I = new Vector3(), O = new Vector3(), VH = new Vector3();
export const stallSpeed = ac => Math.sqrt(2 * ac.mass * G / (1.225 * ac.spec.area * ac.spec.clMax)); // m/s indicated
const flat = (v, out) => { out.set(v.x, 0, v.z); const l = out.length(); return l > 1e-4 ? out.divideScalar(l) : out.set(0, 0, -1); };
const turnY = (v, ang) => { const c = Math.cos(ang), s = Math.sin(ang), x = v.x * c - v.z * s; v.z = v.x * s + v.z * c; v.x = x; return v; }; // positive = to the right
const pitch = (v, y, ref) => { let h = Math.hypot(v.x, v.z); if (h < .05) { v.x = ref.x; v.z = ref.z; h = Math.hypot(v.x, v.z) || 1; } const s = Math.sqrt(Math.max(1 - y * y, 0)) / h; v.x *= s; v.z *= s; v.y = y; return v; }; // same heading, new climb angle (y = its sine)
const across = (v, a, b) => { a.set(-v.z, 0, v.x); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); b.copy(a).cross(v); }; // two directions at right angles to v
const heavier = (a, t) => t.spec.role === 'Carrier fighter' && a.mass / a.spec.area > 1.12 * t.mass / t.spec.area; // he out-turns me
const WORTH = { carrier: 1, battleship: .5, cruiser: .4, destroyer: .2 };

export class Pilot {
  constructor(u, level = 'regular', rnd = Math.random) {
    const s = u.ac.spec;
    this.u = u; this.level = level; this.k = SKILL[level]; this.rnd = rnd; this.job = s.role === 'Carrier fighter' ? 'fighter' : 'strike';
    this.aim = new Vector3().copy(u.ac.fwd); this.throttle = .9; this.airbrake = false; this.fire = false; this.drop = false;
    this.passive = false; this.done = false; this.away = 0; // passive: a target that only gets out of the way. done: finished, on his way home
    this.clock = 0; this.ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
    this.tgt = null; this.seeT = rnd() * .3; this.six = null; this.sixT = 0; this.sixR = 0; this.bandit = null; this.defT = 0; this.threat = false; this.stung = -99; this.health = 99;
    this.mode = 'attack'; this.modeT = 0; this.stuck = 0; this.trig = 0; this.brk = 1; this.brkT = -99; this.crossT = 0;
    this.pullT = 0; this.planT = rnd() * .2; this.detour = null; this.wall = null; this.reach = 1e9; this.lineT = 0; this.over = 0; this.floor = this.k.deck; this.steep = false; this.skip = null; this.agl = 1e4; this.spare = 1e4;
    this.ship = null; this.phase = 'in'; this.bias = new Vector3(); this.dropT = -99; this.outT = 0; this.side = 0; this.cruise = null; this.wide = false; this.runT = 0; this.kind = 'bomb';
    this.est = 1 + (rnd() * 2 - 1) * this.k.torpErr; // what he takes the ship's speed for
    this.acc = new Vector3(); this.tv = new Vector3(); this.tvOf = null; this.sacc = new Vector3(); this.sv = new Vector3(); this.svOf = null; this.station = null; this.alt = null;
    // flying with others. lead: the unit he flies on, slot: his place beside it (m right, up, behind). ward: the unit or ship he covers, leash: how far from
    // it he goes after an enemy. cap: the ship he circles over when idle. base: the ship he goes home to. wait: he circles until told otherwise
    this.lead = null; this.slot = new Vector3(40, -5, 40); this.ward = null; this.leash = 0; this.cap = null; this.base = null; this.wait = false; this.leading = false;
    this.deck = null; /* the ship whose deck he is taking off from (sortie.js: fromShip) */
    this.free = false; this.rejoin = false; this.recovered = false; this.trim = 0; this.dropWith = false; this.leadLoad = null;
    let w = 0, m = 0; for (const g of s.guns) { const x = g.dmg * g.rps; w += x; m += x * g.mv; } this.mv = w ? m / w : 800;
  }

  think(dt, W) {
    this.clock += dt; if (this.done) this.away += dt; this.fire = this.drop = this.airbrake = this.steep = false; this.throttle = 1; this.floor = this.k.deck; this.skip = null; this.reach = 1e9; // reach: metres he means to go on the way his nose points (plan looks no farther for mountains)
    if (this.deck && this.takeOff()) return;
    this.watch(dt, W);
    if (this.lead?.ai?.done && !this.free) this.done = true; // his leader has turned for home
    if (this.gorge) { this.choose(dt, W); if (this.gorge.fly(this, dt, W)) return; } // the Canyon map: down between the walls (gorge.js)
    if (this.passive || this.wait) { if (this.threat) this.defend(dt); else this.idle(dt); this.fire = this.drop = false; }
    else if (this.done && this.base && !this.base.gone && !this.threat) this.goHome();
    else if (this.job === 'fighter') this.fighter(dt, W);
    else this.strike(dt, W);
    if (this.leading && !this.threat && !this.fire && (this.job === 'fighter' ? !this.tgt : this.phase === 'in')) this.throttle = Math.min(this.throttle, .8); // others are keeping station on him
    if (this.k.smart && this.u.hurt.fire > 0 && this.agl > 500) { pitch(this.aim, -.55, this.u.ac.fwd); this.throttle = 1.1; this.fire = false; } // on fire: a fast dive may blow it out
    this.guard(dt, W);
  }

  // ---------- off a deck: full throttle straight along her, the tail up, and away at a gentle climb; the wheels come up once he is clear. True while it lasts
  takeOff() { const a = this.u.ac, s = this.deck, c = a.ctl, h = a.pos.y - (s.info.deckZ ?? 15);
    if (s.gone || h > 60 || this.clock > 45) { c.gear = false; c.flap = 0; this.deck = null; return false; }
    this.throttle = 1; this.aim.copy(s.fwd).setY(a.onGround ? .03 : .13).normalize(); if (!a.onGround && h > 10) c.gear = false; if (h > 35) c.flap = 0; return true; }

  // ---------- who is behind me
  watch(dt, W) {
    const me = this.u, a = me.ac, k = this.k; let worst = null, wd = 0, wr = 0;
    for (const e of W.units) { if (e === me || e.ac.spec.nation === a.spec.nation || !alive(e) || !e.ac.spec.guns.length) continue;
      R.copy(a.pos).sub(e.ac.pos); const d = R.length(); if (d > 1000 || d < 1) continue;
      const on = e.ac.fwd.dot(R) / d, astern = R.dot(a.fwd) / d; if (on < .86 || astern < .1) continue; // his nose is within 30 degrees of me and he is in my rear half
      const danger = (1 - d / 1000) * (on - .8); if (danger > wd) { wd = danger; worst = e; wr = d; } }
    if (worst && worst === this.six) this.sixT += dt; else { this.six = worst; this.sixT = 0; }
    const h = me.hurt.sum; if (h < this.health - 1e-6) this.stung = this.clock; this.health = h; // being hit wakes anybody up
    const awake = this.clock - this.stung < 4;
    if (this.six && (this.sixT > k.notice || awake) && (wr < 700 || awake)) { this.defT = 1.2; this.bandit = this.six; this.sixR = wr; } else this.defT -= dt;
    this.threat = this.defT > 0 && !!this.bandit && alive(this.bandit);
  }

  // ---------- fighters
  fighter(dt, W) {
    this.choose(dt, W); const e = this.tgt, u = this.u;
    if (u.ammo && u.ammo.length && u.ammo.every(n => n <= 0)) this.done = true; // nothing left to shoot with
    if (this.k.smart) { const g = u.hurt.groups; if (g.engine < .45 || u.hurt.oil > 0 || Math.min(g.left, g.right, g.tail) < .35 || g.pilot < .6) this.done = true; } // too badly hit to fight on
    if (this.done) { const from = this.threat ? this.bandit : e; if (!from) return this.loiter(); this.modeT = this.clock; return this.extend(dt, from); }
    if (this.threat && !(this.k.smart < 2 && this.trig > 0)) { this.mode = 'attack'; return this.defend(dt); } // the green ones stare at their own target
    if (!e) return this.idle(dt);
    if (this.mode === 'extend') return this.extend(dt, e);
    (this.station ??= new Vector3()).copy(e.ac.pos); this.alt = Math.max(e.ac.pos.y, 500);
    this.attack(dt, e);
  }
  choose(dt, W) {
    this.seeT -= dt; if (this.seeT > 0 && this.tgt && alive(this.tgt) && !this.tgt.ac.onGround) return; this.seeT = .5;
    const me = this.u, a = me.ac, post = this.leash ? this.post() : null; let best = null, bs = 1e9;
    for (const e of W.units) { if (e === me || e.ac.spec.nation === a.spec.nation || !alive(e) || e.ac.onGround || (e.air ?? 99) < 8) continue; // leaves alone whoever stands on a deck or has just left it
      R.copy(e.ac.pos).sub(a.pos); const d = R.length(); if (d > 12000) continue;
      if (post && e !== this.bandit && e.ac.pos.distanceTo(post) > this.leash) continue; // not his business: he stays with what he covers
      const s = d * (e === this.tgt ? .7 : 1) * (1.25 - .25 * R.dot(a.fwd) / Math.max(d, 1)) * (post && e.stores?.length && e.ac.spec.role !== 'Carrier fighter' ? .6 : 1); if (s < bs) { bs = s; best = e; } } // whoever covers something goes for the loaded bombers first
    if (best !== this.tgt) { this.tgt = best; this.mode = 'attack'; this.stuck = 0; this.trig = 0; }
  }
  track(e, dt) { const v = e.ac.vel; if (this.tvOf !== e) { this.tvOf = e; this.tv.copy(v); this.acc.set(0, 0, 0); } else if (dt > 0) { T.copy(v).sub(this.tv).divideScalar(dt); this.acc.lerp(T, Math.min(1, dt * 4)); this.tv.copy(v); } } // how he is turning
  attack(dt, e) {
    const a = this.u.ac, k = this.k, t = e.ac, aim = this.aim;
    R.copy(t.pos).sub(a.pos); const d = Math.max(R.length(), 1); LOS.copy(R).divideScalar(d); this.reach = d + 600;
    const closure = -T.copy(t.vel).sub(a.vel).dot(LOS), tail = t.fwd.dot(LOS), off = Math.acos(clamp(a.fwd.dot(LOS), -1, 1)); // tail 1: I look at his tail, -1: head-on
    this.track(e, dt); this.throttle = 1.05;
    if (d > 1400) { // far: cut the corner, and arrive with height in hand
      const tt = clamp(d / Math.max(closure, 60), 0, 15) * .6; aim.copy(t.pos).addScaledVector(t.vel, tt).sub(a.pos);
      if (k.smart >= 2) aim.y += clamp(300 - (a.pos.y - t.pos.y), 0, 500) * smooth(1400, 4000, d);
      aim.normalize(); this.trig = 0; return; }
    const onMe = -t.fwd.dot(LOS);
    const tb = gunLead(a, this.mv, t.pos, t.vel, k.smart >= 2 ? this.acc : null, L); L.normalize();
    aim.copy(LOS).lerp(L, k.lead * smooth(1100, 450, d)).normalize(); this.shake(aim, k.wobble);
    if (tail > .2 && off < .7) { // on his tail: close in, but do not overrun him
      const want = clamp((d - 140) * .22, -8, 70); this.throttle = clamp(1.05 - (closure - want) * .035, .15, 1.1);
      if (k.smart >= 2 && closure > want + 30 && d < 380) { aim.y += .22; aim.normalize(); } } // much too fast: up and over, trading the speed for height
    if (off > 1.05) { // he is far off the nose: a hard turn towards him, downhill when slow, uphill when there is speed to spare
      const corner = stallSpeed(a) * Math.sqrt(a.spec.gMax), sideOf = R.dot(a.right) >= 0 ? 1 : -1, y = a.ias < .75 * corner ? -.3 : a.ias > 1.05 * corner ? .3 : 0;
      if (k.smart) { flat(a.fwd, aim); turnY(aim, sideOf * 100 * RAD); aim.y = this.agl > 300 || y > 0 ? y : 0; aim.normalize(); } }
    const err = Math.acos(clamp(a.fwd.dot(aim), -1, 1)), wide = Math.atan2(4, d) * k.cone + .003;
    const reach = lerp(k.range, Math.max(k.range, 850), smooth(60, 160, closure)); // nose to nose everybody opens fire early: there is no second chance, and steady aim decides
    if (tb > 0 && d < reach && err < wide) this.trig = k.hold; else this.trig -= dt;
    this.fire = this.trig > 0 && d < reach * 1.5 && err < wide * 4 + .05;
    if (d < 55 || closure > 20 && d < 320 && d / closure < .9) { aim.copy(LOS).multiplyScalar(.45).addScaledVector(a.up, 1).normalize(); this.fire = false; } // never rams
    if (k.smart >= 2 && heavier(a, t) && d < 600 && off > 1.6 && onMe < .5 && closure < 0) { this.mode = 'extend'; this.modeT = this.clock; } // the heavier aircraft loses a turning fight: once past him and he is looking elsewhere, keep going, and come back with speed
  }
  extend(dt, e) { // away from him, downhill while there is room, and back when far enough
    const a = this.u.ac, aim = this.aim; R.copy(a.pos).sub(e.ac.pos); const d = R.length(); flat(R, aim);
    aim.y = this.agl > 900 ? -.3 : this.agl > 350 ? -.1 : .02; aim.normalize(); this.throttle = 1.1;
    if (!this.done && (d > 1500 || this.clock - this.modeT > 20)) this.mode = 'attack';
  }
  defend(dt) { // someone is on his tail: a hard turn towards him, and keep it up
    const a = this.u.ac, k = this.k, t = this.bandit.ac, aim = this.aim;
    R.copy(t.pos).sub(a.pos); const d = Math.max(R.length(), 1), closure = -T.copy(t.vel).sub(a.vel).dot(R) / d;
    if (this.clock - this.brkT > 6) this.brk = k.smart ? (R.dot(a.right) >= 0 ? 1 : -1) : this.rnd() < .5 ? 1 : -1; this.brkT = this.clock; // the rookie turns any way
    flat(a.fwd, aim); turnY(aim, this.brk * 105 * RAD); this.reach = 0; /* he is turning: what lies far off on that bearing is not on his way */
    const slow = a.ias < 1.5 * stallSpeed(a), dive = k.smart >= 2 && heavier(a, t) && this.agl > 900 && a.ias * 3.6 < .62 * a.spec.vne; // he out-turns me: take it downhill, where his controls go stiff
    aim.y = a.fwd.y < -.35 && !dive ? .1 : dive ? -.45 : slow && this.agl > 400 ? -.25 : -.04; aim.normalize(); this.throttle = 1.1;
    if (k.smart >= 3 && d < 220 && closure > 15) this.throttle = .1; // he comes too fast: let him fly out in front
  }

  // ---------- bombers
  strike(dt, W) {
    const st = this.u.stores, led = this.lead && alive(this.lead);
    if (led && this.rejoin) return this.form(dt); // his load is gone: back on the leader's wing
    if (led && this.dropWith) { const n = this.lead.drops ?? 0; if (st.length && n > (this.leadLoad ?? n)) this.drop = true; this.leadLoad = n; return this.form(dt); } // against the land he has no aim of his own: he lets go when his leader does
    if (led && st.length && !this.free) { if (!this.commit(W)) return this.form(dt); this.free = true; this.phase = 'in'; this.side = 0; this.cruise = null; }
    if (st.length && (!this.ship || this.ship.gone)) { this.ship = this.pickShip(W); this.phase = 'in'; this.side = 0; }
    if (!st.length && this.phase !== 'out') { this.phase = 'out'; this.outT = this.clock; }
    if (!this.ship) return this.loiter();
    this.follow(this.ship, dt);
    if (this.phase === 'out') return this.leave();
    if (this.phase === 'round') return this.round();
    this.kind = STORES[st[0].k].type === 'torp' ? 'torp' : 'bomb';
    if (this.kind === 'torp') this.torpedo(dt, W); else this.dive(W);
  }
  pickShip(W) { const a = this.u.ac; let best = null, bs = 0; for (const s of W.fleet) { if (s.gone || s.nation === a.spec.nation) continue; const sc = (WORTH[s.info.type] ?? .3) / (1 + s.pos.distanceTo(a.pos) / 20000); if (sc > bs) { bs = sc; best = s; } } return best; }
  follow(s, dt) { if (this.svOf !== s) { this.svOf = s; this.sv.copy(s.vel); this.sacc.set(0, 0, 0); } else if (dt > 0) { T.copy(s.vel).sub(this.sv).divideScalar(dt); this.sacc.lerp(T, Math.min(1, dt * .8)); this.sv.copy(s.vel); } } // how the ship is turning
  ahead(s, t, out) { return out.copy(s.pos).addScaledVector(s.vel, t).addScaledVector(this.sacc, this.k.smart >= 2 ? .5 * t * t : 0); } // where the ship will be
  weave(aim, amp) { turnY(aim, amp * Math.sin(this.clock * .9 + this.ph[2])); }

  dive(W) {
    const a = this.u.ac, k = this.k, s = this.ship, deck = s.info.deckZ ?? s.info.D, h = a.pos.y - deck, aim = this.aim, V = Math.max(a.vel.length(), 40);
    this.skip = s;
    if (this.phase === 'in') { // over to the ship at height, then over on one wing when it is steeply below
      // An aircraft without dive brakes cannot do that: in a steep dive from 2600 m a B5N went through its never-exceed speed and broke up before the pilot
      // could ease out. It glide-bombs: in at `gate` above her deck, so low that 30 degrees down to the height he lets go at leaves no time to gather too much
      // speed, and with the engine throttled back before he goes down. Arriving higher than that, or too close for 30 degrees, he circles down outside her first (wide)
      const glide = !a.spec.airbrake, gate = k.dropAlt + 420, steep = (glide ? 30 : h > 1800 ? (k.smart ? 68 : 58) : h > 900 ? 50 : 36) * RAD, vh = Math.max(Math.hypot(a.vel.x, a.vel.z), 40);
      R.copy(s.pos).sub(a.pos); R.y = 0; this.ahead(s, clamp(R.length() / vh, 0, 90) + h / (110 * Math.sin(steep)), P); R.copy(P).sub(a.pos); R.y = 0; const dist = R.length(), over = h / Math.tan(steep) + vh * 4.5; // over: from here he goes down
      if (this.cruise == null) this.wide = false; this.cruise ??= glide ? deck + gate : dist > 6000 ? Math.max(a.pos.y, 2600) : a.pos.y;
      if (glide) { if (!this.wide && dist < over + 200 && (h > gate + 150 || dist < h * 1.1)) this.wide = true; else if (this.wide && h <= gate + 100 && dist > over + 250) this.wide = false; if (dist < over + 1500 || a.pos.y > this.cruise + 150) this.throttle = a.pos.y > this.cruise + 150 ? .25 : .45; } // coming down to that height with the engine nearly closed: it is all the brake he has
      flat(R, aim); if (this.wide) { T.set(-aim.z, 0, aim.x); aim.multiplyScalar(clamp((dist - Math.max(over + 500, 1800)) / 700, -1.2, 1.2)).add(T); } // round her, that far out
      aim.y = clamp((this.cruise - a.pos.y) / 600, glide ? -.18 : -.1, .08) * (this.wide ? aim.length() : 1); aim.normalize();
      if (this.threat) this.weave(aim, .3); else if (k.smart && dist < 5500) this.weave(aim, .1); // the guns below need a steady target
      if (!this.wide && dist <= over) { /* going over takes a few seconds */ this.phase = 'dive'; const r = k.bomb * Math.sqrt(-2 * Math.log(1 - this.rnd() * .999)), b = this.rnd() * 6.283; this.bias.set(Math.cos(b) * r, 0, Math.sin(b) * r); W.say?.(this.u, 'dive', s); }
      return; }
    this.floor = deck + 25; this.steep = true; this.airbrake = !!a.spec.airbrake; this.throttle = a.spec.airbrake ? .3 : .1;
    const tf = bombFall(a.pos, a.vel, deck, I); this.ahead(s, tf, P).add(this.bias); P.y = deck; // I: where a bomb let go now would land. P: where he believes the ship will be then
    const miss = Math.hypot(I.x - P.x, I.z - P.z);
    T.copy(P).sub(a.pos).normalize(); VH.copy(a.vel).divideScalar(V); const lined = smooth(.8, .95, VH.dot(T));
    if (lined > 0) { O.copy(a.pos).addScaledVector(a.vel, h / Math.max(-a.vel.y, 5)).sub(I); O.y = 0; if (O.length() > h * .5) O.setLength(h * .5); P.addScaledVector(O, lined); } // the bomb falls short of where the flight path points: aim that much beyond
    aim.copy(P).sub(a.pos).normalize(); if (lined > 0) aim.addScaledVector(a.fwd, lined).addScaledVector(VH, -lined).normalize(); // the nose is not the flight path: carry the difference
    if (a.vel.y < -35 && (h < k.dropAlt && miss < k.tol || h < k.dropAlt * .75 || this.pullT > 0)) this.letGo();
  }
  letGo() { if (this.clock - this.dropT > .14) { this.drop = true; this.dropT = this.clock; } } // one after the other

  torpedo(dt, W) {
    const a = this.u.ac, k = this.k, s = this.ship, w = STORES[this.u.stores[0].k], vw = w.knots * .5144, aim = this.aim;
    const runAlt = [70, 55, 42, 34][k.smart], vh = Math.max(Math.hypot(a.vel.x, a.vel.z), 40), h = Math.max(a.pos.y, 1);
    this.skip = s; this.floor = Math.max(runAlt - 18, 16);
    // a torpedo dropped now: so long in the air, then through the water at its own speed. P: where it would meet the ship
    const tf = Math.sqrt(2 * h / G), air = vh * tf, boost = Math.min(Math.max(vh - vw, 0), 60) / 2.2; let t = tf, D = 0;
    for (let i = 0; i < 8; i++) { P.copy(s.pos).addScaledVector(s.vel, t * this.est).addScaledVector(this.sacc, k.smart >= 2 ? .5 * t * t : 0); R.copy(P).sub(a.pos); R.y = 0; D = R.length(); t = Math.min(tf + Math.max(0, D - air - boost) / vw, 240); }
    if (this.phase === 'in') { // to a point off his beam (the old hands: off his bow), coming down on the way, then turn in
      T.copy(a.pos).sub(s.pos); T.y = 0; const range = T.length(), b = (k.smart >= 2 ? 62 : 90) * RAD, far = k.smart ? 2000 : 1600;
      if (!this.side) { this.side = T.dot(s.right) >= 0 ? 1 : -1; if (this.dry(W, s, this.side, b, far) && !this.dry(W, s, -this.side, b, far)) this.side = -this.side; } // his own side of her, unless there is land where he would turn in and run, and none on the other
      O.copy(s.pos).addScaledVector(s.vel, clamp(range / vh, 0, 80)).addScaledVector(s.right, this.side * Math.sin(b) * far).addScaledVector(s.fwd, Math.cos(b) * far).sub(a.pos); O.y = 0; const dIP = O.length();
      // Land between him and that point: he stays above it, and comes down behind it no steeper than a loaded aircraft should. Without this he let down
      // towards a ship on the far side of an island and met the island (the Strait: the ridge between the two carriers)
      if ((this.lineT -= dt) <= 0) { this.lineT = .5; const n = Math.max(1, Math.ceil(Math.min(dIP, (W.top + 80) / .12) / 150)), ux = O.x / Math.max(dIP, 1), uz = O.z / Math.max(dIP, 1); let need = 0; for (let i = 0; i <= n; i++) { const h = W.high(a.pos.x + ux * 150 * i, a.pos.z + uz * 150 * i, s); if (h > 1) need = Math.max(need, h + 80 - 18 * i); } this.over = need; } // 18 m down for every 150 m on: a slope of .12
      flat(O, aim); const want = Math.max(lerp(runAlt, Math.max(a.pos.y, runAlt), smooth(1500, 5500, dIP + far)), this.over); aim.y = clamp((want - a.pos.y) / 400, -.16, .1); aim.normalize(); this.reach = dIP + 800;
      if (this.threat) this.weave(aim, .3); else if (k.smart && range < 6000) this.weave(aim, .1);
      if (dIP < 450 || range < far * .8) { this.phase = 'run'; this.runT = this.clock; this.brg0 = null; this.brgW = 0; this.wall = null; W.say?.(this.u, 'torpedo', s); } // wall: a mountain he climbed for on the way is behind him now
      return; }
    // low and level, nose on the meeting point. That point slides along the ship's track as he closes in (a slow torpedo saves much time for every metre), so he leads it
    const brg = Math.atan2(R.x, -R.z), turn = this.brg0 === null ? 0 : Math.atan2(Math.sin(brg - this.brg0), Math.cos(brg - this.brg0)) / Math.max(dt, 1e-3); this.brg0 = brg; this.brgW = lerp(this.brgW, turn, Math.min(1, dt * 2.5));
    flat(R, aim); turnY(aim, clamp(this.brgW * 1.3, -.4, .4)); aim.y = clamp((runAlt - a.pos.y) / 200 - a.vel.y / vh * .5, -.15, .15) + a.alpha; aim.normalize(); this.reach = D + 500; /* he turns away at the ship: a mountain behind her is no reason to climb out of the run */
    const off = Math.acos(clamp((a.vel.x * R.x + a.vel.z * R.z) / (vh * Math.max(D, 1)), -1, 1)), water = D - air - boost; // water: metres the torpedo would have to run
    if (a.pos.y < 120 && Math.abs(a.vel.y) < 8 && water > 220 && water < w.range * .85 && D < k.torpAt * Math.min(1, .5 + vw / 43.2) && off < [5, 3.5, 2, 1.2][k.smart] * RAD) return this.letGo();
    if (water < 220 || this.clock - this.runT > 45) { this.phase = 'round'; this.outT = this.clock; this.side = 0; } // too close, or no shot from here: out and round again
  }
  // is there land where he would turn in on that side of her, or between there and the ship? (b, far: bearing off her bow and distance of that point)
  dry(W, s, side, b, far) { const x = s.pos.x + (s.right.x * side * Math.sin(b) + s.fwd.x * Math.cos(b)) * far, z = s.pos.z + (s.right.z * side * Math.sin(b) + s.fwd.z * Math.cos(b)) * far; for (let i = 0; i <= 8; i++) if (W.high(x + (s.pos.x - x) * i / 10, z + (s.pos.z - z) * i / 10, s) > 20) return true; return false; }
  round() { const a = this.u.ac, aim = this.aim; R.copy(a.pos).sub(this.ship.pos); R.y = 0; const d = R.length(); flat(R, aim); this.reach = Math.max(4000 - d, 800); aim.y = clamp((80 - this.agl) / 300, -.1, .1); aim.normalize(); this.throttle = 1.1; if (d > 3200 || this.clock - this.outT > 40) this.phase = 'in'; }
  leave() { // straight on through the pull-out, then away from the ship, low while the guns can reach
    const a = this.u.ac, k = this.k, aim = this.aim, t = this.clock - this.outT; R.copy(a.pos).sub(this.ship.pos); R.y = 0; const d = R.length();
    if (this.kind === 'bomb' && t < 5) flat(a.vel, aim); else flat(R, aim);
    if (t < 45 && d < 5000) { const low = k.smart ? 45 : 110; this.floor = Math.min(this.floor, low * .6); aim.y = clamp((low - this.agl) / 300, -.25, .12); this.throttle = 1.1; if (k.smart && t > 5) this.weave(aim, .22); } else aim.y = .08;
    aim.normalize(); const led = this.lead && alive(this.lead); if (led && t > 20 && d > 2500) this.rejoin = true; else if (d > 7500 || t > 120) this.done = true;
  }

  // ---------- flying with others
  // where what he covers is: his ward, the ship he caps, or his leader
  post() { const w = this.ward; return w?.ac ? (alive(w) ? w.ac.pos : null) : w && !w.gone ? w.pos : this.cap && !this.cap.gone ? this.cap.pos : this.lead && alive(this.lead) ? this.lead.ac.pos : null; }
  // nothing to shoot at: on the leader's wing, or over the ship he guards, or round in a circle
  idle(dt) { if (this.lead && alive(this.lead)) return this.form(dt); const c = this.cap; if (c && !c.gone) { (this.station ??= new Vector3()).copy(c.pos).addScaledVector(c.vel, 40); this.alt = this.capAlt ?? 2800; } return this.loiter(); }
  // keep his place beside the leader: fly the leader's course, corrected by how far he is out of his slot; the throttle keeps him abreast
  form(dt) {
    const a = this.u.ac, l = this.lead.ac, aim = this.aim, s = this.slot, v = a.vel.length(), V = l.vel.length();
    if (l.onGround || V < 1.25 * stallSpeed(a)) { (this.station ??= new Vector3()).copy(l.pos); this.alt = l.pos.y + 450; return this.loiter(); } // the leader is on a deck, or too slow to stay with: wait overhead
    flat(l.vel, T); P.copy(l.pos).addScaledVector(T, -s.z); P.x -= T.z * s.x; P.z += T.x * s.x; P.y += s.y; R.copy(P).sub(a.pos); const d = R.length(), along = R.dot(T);
    if (d > 700) { aim.copy(P).addScaledVector(l.vel, clamp(d / Math.max(v, 60), 0, 14) * .85).sub(a.pos).normalize(); this.throttle = along > 0 ? 1.1 : .55; return; } // far out: cut the corner to where the slot will be
    aim.copy(l.vel).multiplyScalar(2.6).add(R).normalize(); const e = along * .3 + (V - v); this.trim = clamp(this.trim + e * dt * .015, -.45, .45); this.throttle = clamp(.72 + this.trim + e * .07, .05, 1.1);
  }
  // is it time to leave the formation and attack? Takes the leader's ship as his own. The player's wingmen go by what he flies at
  commit(W) {
    const l = this.lead, la = l.ai, a = l.ac, torp = STORES[this.u.stores[0].k].type === 'torp'; let s = la ? (la.job === 'strike' ? la.ship : null) : null;
    if (!la) { let bs = 0; const want = this.u.flight?.target; /* the ship the flight was sent for counts four times: a destroyer named in the orders is not passed over for the battleship beside her */ for (const x of W.fleet) { if (x.gone || x.nation === a.spec.nation) continue; R.copy(x.pos).sub(a.pos); R.y = 0; const d = R.length(); if (d > 7000) continue; const sc = (WORTH[x.info.type] ?? .3) * (x === want ? 4 : 1) * (1.4 + R.dot(a.fwd) / Math.max(d, 1)) / (1 + d / 3000); if (sc > bs) { bs = sc; s = x; } } }
    if (!s || s.gone) return false; R.copy(s.pos).sub(a.pos); R.y = 0; const d = R.length();
    if (la ? la.phase === 'in' && d > (torp ? 3600 : 2600) : d > (torp ? 3800 : 3200) && !(l.stores && !l.stores.length)) return false; // the leader has not gone in yet
    this.ship = s; return true;
  }
  // back to the ship he came from: down to circuit height astern of her; the game takes him aboard when he is there
  goHome() { const a = this.u.ac, s = this.base, aim = this.aim; R.copy(s.pos).addScaledVector(s.vel, 25).addScaledVector(s.fwd, -500).sub(a.pos); R.y = 0; const d = R.length(); flat(R, aim); this.reach = d + 500;
    const want = lerp(130, Math.max(700, Math.min(a.pos.y, 2500)), smooth(1500, 7000, d)); aim.y = clamp((want - a.pos.y) / 500, -.22, .15); aim.normalize(); this.throttle = d > 3500 ? .9 : .6; this.skip = s;
    if (d < 600 && a.pos.y < 300) this.recovered = true; }

  // ---------- nothing to do: circle
  loiter() { const a = this.u.ac, aim = this.aim, c = this.station ??= new Vector3().copy(a.pos); this.alt ??= Math.max(a.pos.y, 400);
    R.copy(a.pos).sub(c); R.y = 0; const d = R.length(); if (d > 1) R.divideScalar(d); else R.set(1, 0, 0);
    aim.set(-R.z, 0, R.x).addScaledVector(R, clamp((1800 - d) / 700, -1.2, 1.2)).normalize(); aim.y = clamp((this.alt - a.pos.y) / 700, -.25, .25); aim.normalize(); this.throttle = .8; this.reach = d > 2600 ? d : 0; } // on the circle he is always turning

  shake(v, deg) { if (!deg) return; deg *= 1 + 3 * (1 - this.u.hurt.parts.pilot); /* a wounded man aims worse */ const t = this.clock, p = this.ph, x = (Math.sin(t * 1.3 + p[0]) + .6 * Math.sin(t * 3.1 + p[1])) * .62, y = (Math.sin(t * 1.7 + p[2]) + .6 * Math.sin(t * 2.6 + p[3])) * .62;
    across(v, A, B); v.addScaledVector(A, x * deg * RAD).addScaledVector(B, y * deg * RAD).normalize(); } // an unsteady hand

  // ---------- what keeps him alive, whatever he wanted to do
  guard(dt, W) {
    const a = this.u.ac, aim = this.aim, v = a.vel, V = Math.max(v.length(), 30), vh = Math.hypot(v.x, v.z);
    // other aircraft are solid (collide.js): seven times a second he looks who will pass too close, and goes round. Pressing: all the stick away from it; otherwise a lean that way
    this.jamT = (this.jamT ?? 0) - dt; if (this.jamT <= 0) { this.jamT = .14; this.jam = this.traffic(W); }
    if (this.jam >= 1) { aim.copy(v).divideScalar(V).addScaledVector(this.dodge, 1.3).normalize(); this.fire = false; } else if (this.jam > 0) aim.addScaledVector(this.dodge, .9 * this.jam).normalize();
    // faster than the airframe likes: close the throttle, then ease the nose up
    this.dv = lerp(this.dv ?? 0, (a.ias - (this.v0 ?? a.ias)) / Math.max(dt, 1e-3), Math.min(1, dt * 3)); this.v0 = a.ias; // how fast the speed is changing
    const fast = (a.ias + Math.max(this.dv, 0) * 3) * 3.6 / a.spec.vne; // where the speed will be in three seconds
    if (fast > .86) { this.throttle = Math.min(this.throttle, lerp(1, 0, smooth(.86, .93, fast))); if (fast > .92 && a.spec.airbrake) this.airbrake = true;
      if (fast > .9) { const y = lerp(v.y / V, .2, smooth(.9, 1, fast)); if (aim.y < y) pitch(aim, y, a.fwd); } }
    // too slow to hang on the propeller: the nose may not point higher than the speed allows
    const vs = stallSpeed(a), cap = lerp(-.18, 1, smooth(1.2 * vs, 2.2 * vs, a.ias + Math.min(this.dv, 0) * 2.5)); if (aim.y > cap) pitch(aim, cap, a.fwd);
    // land in the way: round it or over it (looked at five times a second, and only when low enough to matter)
    this.planT -= dt; if (this.planT <= 0) { this.planT = .2; this.detour = a.pos.y < W.top + 250 ? this.plan(W) : null; }
    if (this.detour) { if (this.detour.turn) turnY(aim, this.detour.turn); const y = this.detour.grad / Math.hypot(1, this.detour.grad); if (aim.y < y) { pitch(aim, y, a.fwd); if (y > 0 && fast < .8) this.throttle = Math.max(this.throttle, 1); } } // uphill for the land with all the engine has: a wingman who throttled back to keep his place, or a leader who waits for his flight, would stall into the slope
    // the ground and the sea: the height he needs to level out from here, and what is under the way out
    const st = a.spec.feel?.stiff, heavy = st ? lerp(1, st[2], smooth(st[0], st[1], a.ias * 3.6)) : 1; // the elevator gets heavy with speed
    const nMax = clamp(a.qS * a.spec.clMax * .8 / (a.mass * G), 1.3, a.spec.gMax * .85 * heavy) * (a.hurt ? clamp(a.hurt.control * a.hurt.lift, .4, 1) : 1), R0 = V * V / (G * Math.max(nMax - 1, .3));
    const sin0 = clamp(v.y / V, -1, 1); T.set(-v.x * sin0 / V, 1 - sin0 * sin0, -v.z * sin0 / V); // T: the way to pull, straight up from the flight path
    const bank = T.lengthSq() > .01 ? Math.acos(clamp(a.up.dot(T.normalize()), -1, 1)) : 0, tRoll = .35 + .8 * bank / Math.max(a.maxRoll(), .4); // seconds until the lift points that way
    const vy1 = v.y - (sin0 < 0 ? G * tRoll * .7 * smooth(1, 1.9, bank) : 0), V1 = V + (sin0 < 0 ? -G * sin0 * tRoll : 0), sinG = clamp(vy1 / V1, -1, 1), R1 = R0 * (V1 / V) ** 2; // by then he is steeper and faster
    const lose = sin0 < 0 || vy1 < 0 ? (-v.y - vy1) / 2 * tRoll + R1 * (1 - Math.sqrt(1 - sinG * sinG)) : 0;
    const hx = vh > 1 ? v.x / vh : a.fwd.x, hz = vh > 1 ? v.z / vh : a.fwd.z, reach = vh * (tRoll + 2) + (sinG < 0 ? R1 * -sinG : 0), n = Math.max(3, Math.ceil(reach / 45));
    let top = 0; for (let i = 0; i <= n; i++) top = Math.max(top, W.high(a.pos.x + hx * reach * i / n, a.pos.z + hz * reach * i / n, this.skip));
    const spare = a.pos.y - lose * 1.2 - top - this.floor; this.agl = a.pos.y - top; this.spare = spare;
    if (spare < 0) this.pullT = .5; else this.pullT -= dt;
    if (this.pullT > 0) { aim.set(hx, 0, hz); if (this.detour?.turn) turnY(aim, this.detour.turn * .6); pitch(aim, clamp(.3 - spare / 150, .25, .8), a.fwd); this.throttle = fast > .8 ? 0 : 1.1; this.airbrake = fast > .8 && !!a.spec.airbrake; this.fire = false; } // pull out, now
    else if (!this.steep) { const y = -Math.max(spare, 0) / (2.2 * V); if (aim.y < y) pitch(aim, y, a.fwd); } // level off gently: never sink faster than the room below allows
  }
  // Other aircraft in his way. For each one near him: when will it be nearest, going on as both go now, and how near? Too near is nearer than half of both spans
  // and a margin, and the margin grows with the time still to go (10 m x t^2): in that time either of them can turn that far. Sets this.dodge, the way to go to
  // miss the worst of them, and returns how pressing it is (1 and more: now). Of two pilots dead ahead of each other each turns to his own right, and the lower
  // one goes under. The one he is attacking he lets come nearer than anybody else: he is shooting at him. EST: the times and the margin, tuned in test/collide.mjs
  traffic(W) {
    const me = this.u, a = me.ac, V = Math.max(a.vel.length(), 1), seen = this.seen ??= new Map(); let worst = 0; this.dodge ??= new Vector3(); if (seen.size > 40) seen.clear(); // seen: how fast each one near him was closing at the last look
    for (const u of W.units) { if (u === me || u.dead || u.ac.crashed || u.ac.onGround) continue; const o = u.ac; R.copy(o.pos).sub(a.pos); const d2 = R.lengthSq(); if (d2 > 810000) continue;
      T.copy(o.vel).sub(a.vel); const vv = T.lengthSq(), rt = R.dot(T), room = (a.spec.span + o.spec.span) * .5 + 6, tgt = u === this.tgt, far = tgt ? 1.9 : 3, t = vv > 4 && rt < 0 ? Math.min(-rt / vv, far) : 0;
      const mate = this.lead && (u === this.lead && u.ai?.think || u.ai?.lead === this.lead) || u.ai?.lead === me; /* a leader who is a player is watched like anybody else: nobody knows what he will do next */ if (mate) { const d = Math.sqrt(d2), near = room * .6 + 3; if (d < near && (1 - d / near) * .8 > worst) { worst = (1 - d / near) * .8; this.dodge.copy(R).divideScalar(-Math.max(d, 1)); } continue; } // his own formation flies close on purpose: he only eases away from one who is almost touching
      P.copy(R).addScaledVector(T, t); const miss = P.length(), wide = room + 10 * t * t; if (miss > wide) continue;
      const sure = miss < room ? 1 : 1 - (miss - room) / (wide - room), closing = t > 0 ? -rt / Math.sqrt(d2) : 0;
      let press = t > 0 ? sure * 1.4 * smooth(far, tgt ? 1.25 : 1.5, t) * smooth(2, 8, closing) : (1 - miss / room) * .5; // not closing: they fly side by side, and he only leans away
      if (d2 < 32400) { const was = seen.get(u), grow = was !== undefined ? clamp((closing - was) / .14, 0, 80) : 0, gap = Math.max(Math.sqrt(d2) - room, 0); seen.set(u, closing); // within 180 m: are they closing faster and faster? Two who turn towards each other are, and the straight lines say nothing of it until it is too late
        if (grow > 8 && closing > 8) press = Math.max(press, 1.4 * smooth(far, 1.3, (Math.sqrt(closing * closing + 2 * grow * gap) - closing) / grow)); }
      if (press <= worst) continue; worst = press;
      const along = P.dot(a.vel) / V; P.addScaledVector(a.vel, -along / V); // where the other will be then, seen across the way this one is going
      if (P.lengthSq() > 2.25) this.dodge.copy(P).normalize().negate(); else this.dodge.copy(a.right).setY(R.y > 0 ? -.8 : .8).normalize(); }
    return worst;
  }
  // is there land between him and where he wants to go? null: no. Otherwise how far to turn and how steeply to climb
  plan(W) {
    const a = this.u.ac, aim = this.aim, V = Math.max(Math.hypot(a.vel.x, a.vel.z), 40), look = clamp(V * 9, 500, 1300), vs = stallSpeed(a);
    const zoom = Math.max(0, a.tas * a.tas - (1.4 * vs) ** 2) / (2 * G) * .7, can = clamp(a.spec.climb / V + zoom / look, .06, .7), clear = this.floor * .7 + 10; // can: the slope he can climb, speed traded for height included
    let hx = aim.x, hz = aim.z; const hl = Math.hypot(hx, hz); if (hl < .2) { hx = a.vel.x / V; hz = a.vel.z / V; } else { hx /= hl; hz /= hl; }
    let hi = 0; const need = ang => { const c = Math.cos(ang), s = Math.sin(ang), x = hx * c - hz * s, z = hx * s + hz * c; let g = -9; hi = 0; for (let d = 50; d <= look; d += 50) { const h = W.high(a.pos.x + x * d, a.pos.z + z * d, this.skip); if (h > 1) { g = Math.max(g, (h + clear - a.pos.y) / d); hi = Math.max(hi, h + clear); } } return g; }; // hi: the height that clears the ground on the bearing last asked for
    const want = hl < .2 ? -9 : aim.y / hl, g0 = need(0), crest = hi;
    // Farther on than that: a slow aircraft needs kilometres to climb a ridge, so he looks as far as it would take him to climb from here to the highest
    // ground there is, at the rate he can keep up (in steps of 150 m: this is about mountains, not rocks). What he sees there only makes him climb, and climb
    // in time; turning away is still decided by the ground close ahead. Before this the torpedo aircraft saw the ridge of the Strait from 1300 m and flew into it
    const steady = clamp(a.spec.climb * .8 / V, .04, .5), far = Math.min(this.reach, (W.top + clear - a.pos.y) / steady, 9000); let gf = -9, cf = 0;
    for (let d = look + 150; d <= far; d += 150) { const h = W.high(a.pos.x + hx * d, a.pos.z + hz * d, this.skip); if (h > 1) { gf = Math.max(gf, (h + clear - a.pos.y) / d); cf = Math.max(cf, h + clear); } }
    if (gf > steady && cf - a.pos.y > 150) this.wall = { y: Math.max(this.wall?.y ?? 0, cf), t: 40 }; // too high to get over in a straight climb from here: he begins now, as hard as he can
    if (this.wall && (a.pos.y > this.wall.y || (this.wall.t -= .2) < 0)) this.wall = null; // over it, or long ago
    if (g0 <= want + .01) return this.wall ? { turn: 0, grad: can } : gf > want + .01 ? { turn: 0, grad: Math.min(gf + .03, can) } : null; // nothing in the way just now; with a mountain he had to turn from still ahead, he goes on climbing
    if (g0 <= can) return { turn: 0, grad: Math.max(g0, Math.min(gf, can)) + .03 };
    // A mountain, not a rock: more than 150 m above him and too steep to get over from here. He remembers how high it is, and until he is above that
    // he climbs as hard as the aircraft can while he keeps clear of it. Without this he turned away level, came back as low as before, and in the end flew into it
    if (crest - a.pos.y > 150) this.wall = { y: Math.max(this.wall?.y ?? 0, crest), t: 40 }; const up = this.wall ? can : 0;
    const first = this.detour?.turn < 0 ? -1 : 1; let least = { turn: 0, grad: can, g: g0 };
    for (const m of [.45, .9, 1.4, 2.2]) for (const sg of [first, -first]) { const g = need(sg * m); if (g <= Math.max(want, 0) + .01) return { turn: sg * m, grad: Math.max(g, up) }; if (g < least.g) least = { turn: sg * m, grad: Math.max(Math.min(g + .03, can), up), g }; }
    return least;
  }
}
