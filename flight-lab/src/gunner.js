// The men behind the pilot: the flexible guns of the SBD, D3A1 and B5N2 and the turret and tunnel gun of the TBF.
// A gunner picks his own target, leads it, fires in bursts and can only reach what his mount lets him reach.
// The same rules for the player's aircraft and for everybody else. Pure logic: the game and the Node tests share it.
import { Vector3, Quaternion } from 'three';
import { GUNS } from './weapons.js';
import { BULLET_DRAG, BULLET_LIFE, GRAV } from './ballistics.js';

const RAD = Math.PI / 180;
// at: where the gun is (aircraft axes: x right, y up, z aft). az: degrees it swings either side of dead astern. el: lowest and highest elevation.
// tail: dead astern the fin is in the way below this elevation. over: looking forward, the wing and canopy are in the way below this.
// steady: a power turret holds its aim better than a gun swung by hand.
// man: the part in airframe.js who works it (the TBF's radioman has no box of his own). drum: rounds before he has to change the pan.
// face: where the middle of his arc lies, in degrees round from dead astern to the right (90 = the right beam, -90 = the left, 180 = dead ahead); az swings either side of that. Astern when not given.
// eye: where his head is, when that is not just ahead of and above the gun (main.js reads it for the gunner's view). The first mount of a type is the one the player sits at with V.
export const MOUNTS = {
  sbd3: [{ name: 'twin .30', k: 'm1919', n: 2, at: [0, 1.05, 2.0], az: 80, el: [-4, 70], tail: 13, man: 'gunner', rounds: 2000 }],
  d3a1: [{ name: '7.7 mm', k: 't92', n: 1, at: [0, .95, 2.0], az: 75, el: [-4, 65], tail: 11, man: 'gunner', rounds: 582, drum: 97 }],
  d4y1: [{ name: '7.7 mm', k: 't92', n: 1, at: [0, .9, 1.85], az: 75, el: [-4, 65], tail: 11, man: 'gunner', rounds: 582, drum: 97 }],
  b5n2: [{ name: '7.7 mm', k: 't92', n: 1, at: [0, .95, 2.85], az: 75, el: [-4, 65], tail: 11, man: 'gunner', rounds: 582, drum: 97 }],
  tbf1: [{ name: 'turret .50', k: 'm2', n: 1, at: [0, 1.75, 2.65], az: 180, el: [3, 85], tail: 14, over: 16, man: 'gunner', rounds: 400, steady: .75 },
    { name: 'tunnel .30', k: 'm1919', n: 1, at: [0, -.8, 3.5], az: 32, el: [-50, -5], tail: 0, man: null, rounds: 500 }],
  // G4M1: a 20 mm cannon in the tail cone, and a 7.7 mm in the blister on the back, in each side blister and in the nose. Arcs and rounds EST (six 45-round drums for the cannon, six 97-round pans a gun)
  g4m1: [{ name: 'tail 20 mm', k: 't99f', n: 1, at: [0, .31, 12.2], eye: [0, .38, 12.0], az: 40, el: [-35, 35], man: 'gunner_tail', rounds: 270, drum: 45 },
    { name: 'top 7.7 mm', k: 't92', n: 1, at: [0, 1.4, 3.3], az: 150, el: [2, 75], tail: 16, over: 12, man: 'gunner_top', rounds: 582, drum: 97 },
    { name: 'left 7.7 mm', k: 't92', n: 1, at: [-.95, .3, 5.15], face: -90, az: 55, el: [-40, 35], man: 'gunner_left', rounds: 582, drum: 97 },
    { name: 'right 7.7 mm', k: 't92', n: 1, at: [.95, .3, 5.15], face: 90, az: 55, el: [-40, 35], man: 'gunner_right', rounds: 582, drum: 97 },
    { name: 'nose 7.7 mm', k: 't92', n: 1, at: [0, 0, -7.3], eye: [0, .3, -6.8], face: 180, az: 35, el: [-35, 25], man: 'gunner_nose', rounds: 582, drum: 97 }],
  // B-25C/D: the Bendix turret far back on the fuselage; the belly turret was taken out of the strafers. Between the fins there is nothing in its way astern
  b25c: [{ name: 'turret twin .50', k: 'm2', n: 2, at: [0, 1.3, 4.55], eye: [0, 1.3, 4.4], az: 180, el: [0, 85], over: 9, man: 'gunner_top', rounds: 800, steady: .75 }],
  // B-17F: tail, Sperry top turret, Sperry ball turret, a hand-held gun in each waist window, one in the nose (the model also shows the two cheek guns: they are not mounts of their own) and one in the roof of the radio room. Arcs and rounds EST
  b17f: [{ name: 'tail twin .50', k: 'm2', n: 2, at: [0, .42, 14.6], eye: [0, .62, 13.9], az: 30, el: [-30, 30], man: 'gunner_tail', rounds: 1000 },
    { name: 'top turret twin .50', k: 'm2', n: 2, at: [0, 1.62, -2.45], eye: [0, 1.6, -2.45], az: 180, el: [0, 85], tail: 12, over: 4, man: 'gunner_top', rounds: 800, steady: .75 },
    { name: 'ball turret twin .50', k: 'm2', n: 2, at: [0, -1.72, 4.4], eye: [0, -1.6, 4.4], az: 180, el: [-88, -2], man: 'gunner_ball', rounds: 1000, steady: .75 },
    { name: 'left waist .50', k: 'm2', n: 1, at: [-1.05, .25, 6.85], eye: [-.7, .45, 6.85], face: -90, az: 55, el: [-35, 35], man: 'gunner_left', rounds: 600 },
    { name: 'right waist .50', k: 'm2', n: 1, at: [1.05, .25, 6.85], eye: [.7, .45, 6.85], face: 90, az: 55, el: [-35, 35], man: 'gunner_right', rounds: 600 },
    { name: 'nose .50', k: 'm2', n: 1, at: [0, -.3, -8.5], eye: [0, -.05, -7.6], face: 180, az: 30, el: [-30, 20], man: 'bombardier', rounds: 300 },
    { name: 'radio room .50', k: 'm2', n: 1, at: [0, 1.25, 2.75], eye: [0, 1.2, 2.5], az: 60, el: [18, 80], tail: 30, man: 'radio', rounds: 300 }],
  // Lancaster: three Frazer-Nash power turrets, all with .303 Brownings: four in the tail (2,500 rounds a gun), two on the back, two in the nose (worked by the bomb aimer). Nothing looks down. Arcs EST
  lancaster: [{ name: 'tail turret four .303', k: 'b303', n: 4, at: [0, .5, 14.2], eye: [0, .62, 13.7], az: 90, el: [-45, 60], man: 'gunner_tail', rounds: 10000, steady: .75 },
    { name: 'top turret twin .303', k: 'b303', n: 2, at: [0, 1.55, 5.3], eye: [0, 1.5, 5.3], az: 180, el: [0, 80], over: 8, man: 'gunner_top', rounds: 2000, steady: .75 },
    { name: 'nose turret twin .303', k: 'b303', n: 2, at: [0, .2, -6.9], eye: [0, .35, -6.4], face: 180, az: 95, el: [-45, 60], man: 'bombardier', rounds: 2000, steady: .75 }],  // B-29: four remote turrets and the tail guns, all twin .50s, aimed from sighting stations through the General Electric fire control: the bombardier has the two forward turrets, the gunner in the top blister
  // the upper rear one, a side gunner the lower rear one, the tail gunner his own. As the early aircraft: two guns in the upper forward turret (later four), and no 20 mm in the tail. Arcs and rounds EST
  b29: [{ name: 'tail twin .50', k: 'm2', n: 2, at: [0, .75, 19.7], eye: [0, .95, 19.0], az: 30, el: [-30, 30], man: 'gunner_tail', rounds: 2000, steady: .8 },
    { name: 'upper rear turret twin .50', k: 'm2', n: 2, at: [0, 1.65, 9.2], az: 180, el: [0, 85], tail: 20, over: 4, man: 'gunner_fire', rounds: 1000, steady: .85 },
    { name: 'upper forward turret twin .50', k: 'm2', n: 2, at: [0, 1.65, -5.0], az: 180, el: [0, 85], tail: 10, over: 2, man: 'bombardier', rounds: 1000, steady: .85 },
    { name: 'lower rear turret twin .50', k: 'm2', n: 2, at: [0, -1.4, 10.2], az: 180, el: [-85, -2], man: 'gunner_left', rounds: 1000, steady: .85 },
    { name: 'lower forward turret twin .50', k: 'm2', n: 2, at: [0, -1.65, -5.5], az: 180, el: [-85, -2], man: 'bombardier', rounds: 1000, steady: .85 }],
};
// err: degrees he is off on a steady target. lag: seconds his gun trails a target that moves across. range: m at which he opens fire.
// burst, rest: seconds, shortest and longest. spot: seconds before he is on a new target
export const GUNNERS = {
  rookie: { err: 3.0, lag: .22, range: 450, burst: [.5, 1], rest: [1, 2], spot: 2.2 },
  regular: { err: 2.1, lag: .15, range: 550, burst: [.8, 1.5], rest: [.6, 1.3], spot: 1.4 },
  veteran: { err: 1.5, lag: .1, range: 650, burst: [1, 2], rest: [.5, 1], spot: .9 },
  ace: { err: 1.1, lag: .06, range: 750, burst: [1.2, 2.4], rest: [.4, .8], spot: .6 },
};
const SPREAD = .008, RELOAD = 5; // rad: a gun held by hand scatters more than one bolted to the wing. s: to change a pan
const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), Q = new Quaternion();

// can the mount point that way? d: direction in aircraft axes, length 1
const round = a => a > 180 ? a - 360 : a < -180 ? a + 360 : a;
export function inArc(m, d) {
  const el = Math.asin(Math.max(-1, Math.min(1, d.y))) / RAD, az = Math.atan2(d.x, d.z) / RAD; // 0 = dead astern
  if (Math.abs(m.face ? round(az - m.face) : az) > m.az || el < m.el[0] || el > m.el[1]) return false;
  if (m.tail && Math.abs(az) < 2.5 && el < m.tail) return false; // his own fin and rudder
  if (m.over && Math.abs(az) > 115 && el < m.over) return false; // his own wing, canopy and propeller
  return true;
}
// The direction nearest to d (aircraft axes, length 1) that the mount can reach, written to out. False when his own tail or wing is in the way there
export function intoArc(m, d, out) {
  const el = Math.max(m.el[0], Math.min(m.el[1], Math.asin(Math.max(-1, Math.min(1, d.y))) / RAD)), az = m.face ? round(m.face + Math.max(-m.az, Math.min(m.az, round(Math.atan2(d.x, d.z) / RAD - m.face)))) : Math.max(-m.az, Math.min(m.az, Math.atan2(d.x, d.z) / RAD)), c = Math.cos(el * RAD);
  out.set(Math.sin(az * RAD) * c, Math.sin(el * RAD), Math.cos(az * RAD) * c); return !(m.tail && Math.abs(az) < 2.5 && el < m.tail) && !(m.over && Math.abs(az) > 115 && el < m.over);
}
// Where to point a gun at gp, carried along at va, for its rounds (speed mv) to meet a target at tp moving with tv.
// out: that direction, length 1. Returns the time of flight, 0 when out of reach
export function flexLead(gp, va, mv, tp, tv, out) {
  let t = tp.distanceTo(gp) / mv, s = t;
  for (let i = 0; i < 5; i++) {
    s = (1 - Math.exp(-BULLET_DRAG * t)) / BULLET_DRAG; out.copy(tp).addScaledVector(tv, t).sub(gp).addScaledVector(va, -s); out.y += GRAV / BULLET_DRAG * (t - s);
    const q = out.length() / mv * BULLET_DRAG; if (q > .9) return 0; t = -Math.log(1 - q) / BULLET_DRAG; }
  if (t > BULLET_LIFE * .9) return 0; out.normalize(); return t;
}

export class Gunner {
  // u: the aircraft he sits in ({ ac, hurt, dead, down }). level: one of GUNNERS
  constructor(u, level = 'regular', rnd = Math.random) {
    this.u = u; this.k = GUNNERS[level] ?? GUNNERS.regular; this.rnd = rnd; this.clock = rnd() * 9; this.call = null; this.shots = 0;
    this.mounts = (MOUNTS[u.ac.spec.id] ?? MOUNTS[u.ac.spec.model] ?? []).map(m => { const g = GUNS[m.k]; return { m, mv: g.mv, rps: g.rps, dmg: { rifle: 1, heavy: 2.5, cannon: 5 }[g.class], left: m.rounds, pan: m.drum ?? 0, reload: 0, t: 0, burst: 0, rest: rnd() * 1.5, look: rnd() * .25, foe: null, since: 0, firing: false, ph: [rnd() * 7, rnd() * 7, rnd() * 7, rnd() * 7], dir: new Vector3(0, 0, 1), gp: new Vector3() }; });
  }
  get any() { return this.mounts.length > 0; }
  alive(o) { return !o.m.man || (this.u.hurt.parts[o.m.man] ?? 1) > 0; }
  // rounds left in all, for the HUD
  get left() { let n = 0; for (const o of this.mounts) n += o.left; return n; }
  get full() { return this.mounts.every(o => o.left >= o.m.rounds); }
  // dt: seconds. units: every aircraft in the air. shoot(p, v, dmg): a round leaves. limited: the rounds are counted.
  // hand: the player has taken one of the guns himself: { i: which mount, dir: where he points it (world, length 1), fire: trigger held }.
  // That gun goes where he points it, as far as the mount allows (o.clear: nothing of his own aircraft in the way), and fires when he says so.
  // Returns true while any of his guns is firing
  step(dt, units, shoot, limited = false, hand = null) {
    const u = this.u, a = u.ac, k = this.k; this.clock += dt; let firing = false; if (u.dead || u.down || u.hurt.dead || a.crashed || a.onGround) return false;
    Q.copy(a.quat).conjugate();
    for (const o of this.mounts) { const m = o.m; o.firing = false; if (!this.alive(o)) continue;
      if (o.reload > 0) { o.reload -= dt; continue; } if (limited && o.left <= 0) continue;
      const gp = o.gp.set(m.at[0], m.at[1], m.at[2]).applyQuaternion(a.quat).add(a.pos), far = k.range * 1.5;
      if (hand && o === this.mounts[hand.i ?? 0]) { o.foe = null; o.burst = 0; o.clear = intoArc(m, Y.copy(hand.dir).applyQuaternion(Q), Z); o.dir.copy(Z).applyQuaternion(a.quat); if (!(hand.fire && o.clear)) continue; } else {
      if ((o.look -= dt) <= 0) { o.look = .25; let best = null, bs = 1e9; // who is the most dangerous within reach of this gun?
        for (const f of units) { if (f === u || f.dead || f.down || f.hurt?.dead || f.ac.spec.nation === a.spec.nation && !f.duel || f.away || f.hidden || f.idle) continue; /* duel: the other player in a duel is the enemy whatever he flies */ Y.copy(f.ac.pos).sub(gp); const d = Y.length(); if (d > far) continue; Z.copy(Y).divideScalar(d); const nose = -f.ac.fwd.dot(Z); // 1: he points straight at us
          if (!inArc(m, Z.applyQuaternion(Q))) continue; const s = d - 220 * nose - (f === o.foe ? 60 : 0); if (s < bs) { bs = s; best = f; } }
        if (best !== o.foe) { o.foe = best; o.since = 0; if (best) this.call = best; } }
      const f = o.foe; if (!f) { o.burst = 0; continue; } o.since += dt;
      if (f.dead || f.down || f.hurt?.dead) { o.foe = null; continue; }
      // where he thinks the target is: a little behind where it really is when it moves across, and never quite steady
      const hurt = m.man ? 1 - (u.hurt.parts[m.man] ?? 1) : 0, wild = k.err * RAD * (m.steady ?? 1) * (1 + .4 * Math.abs(a.n - 1)) * (1 + 2 * hurt), T = this.clock;
      Y.copy(f.ac.vel).sub(a.vel); Z.copy(f.ac.pos).addScaledVector(Y, -k.lag);
      if (!flexLead(gp, a.vel, o.mv, Z, f.ac.vel, o.dir)) { o.burst = 0; continue; }
      const d = f.ac.pos.distanceTo(gp); Y.set(0, 1, 0).cross(o.dir); if (Y.lengthSq() < 1e-6) Y.set(1, 0, 0); Y.normalize(); Z.copy(o.dir).cross(Y);
      o.dir.addScaledVector(Y, wild * (.7 * Math.sin(T * 1.9 + o.ph[0]) + .5 * Math.sin(T * 4.3 + o.ph[1]))).addScaledVector(Z, wild * (.7 * Math.sin(T * 2.3 + o.ph[2]) + .5 * Math.sin(T * 5.1 + o.ph[3]))).normalize();
      const can = d < k.range && o.since > k.spot && inArc(m, Y.copy(o.dir).applyQuaternion(Q));
      if (o.burst > 0) { o.burst -= dt; if (o.burst <= 0) o.rest = k.rest[0] + (k.rest[1] - k.rest[0]) * this.rnd(); } else if (o.rest > 0) o.rest -= dt; else if (can) o.burst = k.burst[0] + (k.burst[1] - k.burst[0]) * this.rnd();
      if (!(o.burst > 0 && can)) continue; }
      o.firing = firing = true; o.t -= dt;
      while (o.t <= 0) { o.t += 1 / (o.rps * m.n); if (limited) { if (o.left <= 0) break; o.left--; } if (o.pan && --o.pan <= 0) { o.pan = m.drum; o.reload = RELOAD; o.burst = 0; }
        Y.copy(o.dir); Y.x += (this.rnd() - .5) * SPREAD; Y.y += (this.rnd() - .5) * SPREAD; Y.z += (this.rnd() - .5) * SPREAD; Y.normalize().multiplyScalar(o.mv).add(a.vel); this.shots++; shoot(gp, Y, o.dmg); if (o.reload > 0) break; } }
    return firing;
  }
  // The other player's aircraft: mount i fires along dir (world, length 1) because his machine says so. Nothing is aimed or counted here
  show(dt, i, dir, shoot) {
    const o = this.mounts[i], a = this.u.ac; if (!o) return; const m = o.m, gp = o.gp.set(m.at[0], m.at[1], m.at[2]).applyQuaternion(a.quat).add(a.pos); o.t = Math.max(o.t, -.2) - dt;
    while (o.t <= 0) { o.t += 1 / (o.rps * m.n); Y.copy(dir); Y.x += (this.rnd() - .5) * SPREAD; Y.y += (this.rnd() - .5) * SPREAD; Y.z += (this.rnd() - .5) * SPREAD; Y.normalize().multiplyScalar(o.mv).add(a.vel); shoot(gp, Y, o.dmg); }
  }
}
// where a gunner would tell his pilot the enemy is: "5 o'clock high"
export function clockOf(a, p) {
  X.copy(p).sub(a.pos); const d = X.length(); X.applyQuaternion(Q.copy(a.quat).conjugate()).divideScalar(Math.max(d, 1)); let h = Math.round(Math.atan2(X.x, -X.z) / RAD / 30); if (h <= 0) h += 12;
  return `${h} o'clock${X.y > .26 ? ' high' : X.y < -.26 ? ' low' : ''}`;
}
