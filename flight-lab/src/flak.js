// Ships shooting at aircraft. Every deck mount turns, leads its target and fires; shells need time to arrive, so a pilot who
// changes course is missed. Tracers and black bursts are particles; whether something hits is decided when the shell arrives.
// Ranges and speeds: rounded published figures; accuracy and rates of fire: EST, tuned so that a determined attack usually survives.
import * as THREE from 'three';
import { emit, SMOKE, FLASH, SPARK, TRACER } from './fx.js';
import { fleet } from './ships.js';
const V3 = THREE.Vector3, R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, gauss = () => (R() + R() + R() + R() - 2) * 1.73;
// v: muzzle speed m/s, drag 1/s, reach m, every: seconds between shots shown, spread: share of the range, hit: damage of one hit, burst: radius of a time-fused shell
export const KINDS = { l20: { v: 820, drag: .55, reach: 1500, every: .20, spread: .017, hit: .30 }, q40: { v: 850, drag: .28, reach: 3300, every: .26, spread: .013, hit: .75 }, jp25: { v: 870, drag: .45, reach: 2100, every: .19, spread: .019, hit: .42 },
  us5: { v: 780, drag: .16, reach: 8200, every: 4.2, spread: .016, burst: 26, hit: .55 }, us5t: { v: 780, drag: .16, reach: 8200, every: 2.6, spread: .016, burst: 26, hit: .55 }, us525: { v: 650, drag: .17, reach: 7000, every: 4.4, spread: .018, burst: 24, hit: .5 }, jp127: { v: 710, drag: .16, reach: 7600, every: 3.6, spread: .021, burst: 24, hit: .5 } };
const a = new V3(), b = new V3(), c = new V3(), v = new V3(), NIL = new V3(), UP = new V3(0, 1, 0), queue = [];
export const flak = { shots: 0, bursts: 0, hits: 0, near: 0, on: true, luck: { USA: [.09, .45], Japan: [.50, 1.9] } }; // luck: share of the shells passing within 3.4 m that really hit; the same for splinters of a near burst // counters for the tests
export function clearFlak() { queue.length = 0; for (const s of fleet) { s.fc = null; s.aim?.forEach(x => { if (x.y < 9) x.set(0, .12); }); } }
const wrap = x => Math.atan2(Math.sin(x), Math.cos(x)), flight = (k, d) => { const q = d * k.drag / k.v; return q > .97 ? null : -Math.log(1 - q) / k.drag; };

function choose(s, planes) { // nearest enemy aircraft; the one closing in counts as nearer
  let best = null, bd = 9000; for (const u of planes) { if (u.gone || u.ac.spec.nation === s.nation || u.ac.crashed || u.ac.onGround) continue; let d = u.ac.pos.distanceTo(s.pos); if (d > 9000 || u.ac.pos.y > 7000) continue; a.copy(s.pos).sub(u.ac.pos); if (a.dot(u.ac.vel) > 0) d *= .8; if (u.dead || u.down) d *= 3; if (d < bd) { bd = d; best = u; } } return best; }
function shoot(s, i, k, m, fc, from, sound) {
  const u = fc.u, t0 = u.ac; let t = flight(k, from.distanceTo(t0.pos)); if (t === null) return false; for (let n = 0; n < 2; n++) { a.copy(t0.pos).addScaledVector(t0.vel, t); const q = flight(k, a.distanceTo(from)); if (q === null) return false; t = q; }
  const d = a.distanceTo(from); if (d > k.reach * 1.05) return false; const wide = k.spread * d * (1 + 2.2 * Math.exp(-fc.t / 4)) * (1 + .5 * (1 - (s.wreck?.dmg.power ?? 1))) + 1.5; b.set(gauss(), gauss(), gauss()).multiplyScalar(wide); if (k.burst) { c.copy(a).sub(from).normalize(); b.addScaledVector(c, gauss() * (30 + d * .018)); if (R() < .45) { const ahead = 180 + 620 * R(); b.multiplyScalar(1.6).addScaledVector(c.copy(t0.vel).normalize(), ahead); } } /* almost half the heavy guns put up a curtain ahead of the target */ a.add(b); if (a.y < 6) a.y = 6 + 6 * R();
  const e = (1 - Math.exp(-k.drag * t)) / k.drag; v.copy(a).sub(from); v.y += 4.905 * t * t; v.divideScalar(e); queue.push({ t, p: a.clone(), k, u, luck: flak.luck[s.nation] }); flak.shots++;
  if (k.burst) { c.copy(v).normalize(); emit(FLASH, b.copy(from).addScaledVector(c, 4), NIL, .09, 1.2, 4.5, 1, 0, 0, 1); emit(SMOKE, b, c.multiplyScalar(14).add(s.vel), 2.2 + R(), .8, 4.5, .5, 2.4, .6, .55); }
  else { emit(TRACER, from, v, Math.min(t * (1.02 + .35 * R()), 3.8), .13, .13, 1, k.drag, 0, s.nation === 'USA' ? 0 : 1); if (R() < .25) emit(FLASH, b.copy(from).addScaledVector(c.copy(v).normalize(), 2), NIL, .05, .4, 1.3, 1, 0, 0, 1); }
  sound(k.burst ? 'gun5' : 'guns', from); return true; }

// planes: [player, ...others]; o: { eye, sound(type, position), hit(aircraft, damage, position), pass(distance, position) }
export function updateFlak(dt, planes, o) {
  for (const s of fleet) { if (!s.aim) continue; const D = s.wreck?.dmg; if (s.gone || D?.fight === 0 || !flak.on) { s.fc = null; continue; } const fc = s.fc ??= { u: null, t: 0, look: R() * .5, cool: s.info.mounts.map(() => R() * 3) };
    if ((fc.look -= dt) <= 0) { fc.look = .5; const u = choose(s, planes); if (u !== fc.u) { fc.u = u; fc.t = 0; } } if (!fc.u) continue; fc.t += dt; const P = fc.u.ac.pos, dist = P.distanceTo(s.pos), M = s.info.mounts; if (dist > 9500) { fc.u = null; continue; }
    s.mesh.updateWorldMatrix(false, false); a.copy(P).sub(s.pos); const lx = a.x * s.right.x + a.z * s.right.z, lz = -(a.x * s.fwd.x + a.z * s.fwd.z), ly = P.y; // target in ship axes
    for (let i = 0; i < M.length; i++) { const m = M[i], k = KINDS[m.k], A = s.aim[i]; if (!k || A.y > 9 || (D && !D.works(i))) continue; const x = lx - m.p[0], y = ly - m.p[1], z = lz - m.p[2], flat = Math.hypot(x, z), r = Math.hypot(flat, y); if (r > k.reach * 1.25) continue;
      const turn = wrap(Math.atan2(-x, -z) - m.yaw), up = Math.atan2(y, flat), limit = up > 1.15 ? 3.2 : m.side ? 1.35 : 2.45, can = Math.abs(turn) < limit, w = (k.burst ? .7 : 1.6) * dt; A.x += clamp(wrap(clamp(turn, -limit, limit) - A.x), -w, w); A.y += clamp(clamp(up + r * .00002, -.05, 1.45) - A.y, -w, w);
      fc.cool[i] -= dt; if (fc.cool[i] > 0 || !can || r > k.reach || Math.abs(wrap(turn - A.x)) > .3) continue; fc.cool[i] = k.every * (.75 + .5 * R()) * (D && D.power < .05 && k.burst ? 2.2 : 1);
      if (!k.burst && (fc.rest ??= [])[i] > 0) { fc.rest[i] -= k.every; continue; } if (!k.burst && R() < .035) (fc.rest ??= [])[i] = .8 + 1.6 * R(); // magazines run dry, crews reload
      b.set(m.p[0], m.p[1] + m.h, m.p[2]).applyMatrix4(s.mesh.matrixWorld); shoot(s, i, k, m, fc, c.copy(b).clone(), o.sound); } }
  for (let i = queue.length; i--;) { const q = queue[i]; if ((q.t -= dt) > 0) continue; queue.splice(i, 1); const u = q.u, d = u.ac.pos.distanceTo(q.p), me = u === planes[0];
    if (q.k.burst) { flak.bursts++; burst(q.p); o.sound('flak', q.p); if (d < q.k.burst && !u.ac.crashed) { const f = 1 - d / q.k.burst; if (R() < f * q.luck[1]) { flak.hits++; o.hit(u, q.k.hit * f * (.5 + R()), q.p, 'splinters'); } } else if (me && d < 60) flak.near++; }
    else if (d < 3.4 && !u.ac.crashed && R() < q.luck[0]) { flak.hits++; o.hit(u, q.k.hit * (.7 + .6 * R()), q.p, 'shell'); } else if (me && d < 32) { flak.near++; o.pass(d, q.p); } }
}
function burst(p) { emit(FLASH, p, NIL, .10, 3, 9, 1, 0, 0, 1); for (let i = 0; i < 5; i++) { v.randomDirection().multiplyScalar(9 + 8 * R()); emit(SMOKE, p, v, 12 + 12 * R(), 3.2, 11 + 9 * R(), i ? .25 : 1.2, 2.6, -.2, .035 + .05 * R()); } for (let i = 0; i < 5; i++) emit(SPARK, p, v.randomDirection().multiplyScalar(60 + 80 * R()), .25 + .3 * R(), .06, .03, 1, 1.5, 0, 1); }
