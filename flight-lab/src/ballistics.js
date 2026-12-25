// Where bullets and bombs go. Pure maths: the game, the AI pilots and the Node tests all use the same rules.
import { Vector3 } from 'three';
export const CONV = 280;            // m: the guns are harmonised to meet here
export const BULLET_DRAG = .22;     // 1/s
export const BULLET_LIFE = 2.2;     // s
export const BOMB_DRAG = .012;      // 1/s
export const HIT_R2 = 17;           // m2: a round passing this close to the middle of an aircraft hits it
export const GRAV = 9.81;
export const hurtOf = dmg => dmg > 5 ? .16 * dmg /* a bullet that stands for several shells (the jets' guns) */ : dmg >= 5 ? .8 : dmg > 2 ? .18 : .045; // what one round does to the part of an aircraft it hits. By the energy it brings: a rifle round 3 kJ, a .50 round 17 kJ (it was .14 until 2026-12-24: a Zero stood two dozen of them), a 20 mm shell 23 kJ and its charge
const X = new Vector3(), Y = new Vector3();

// A round leaves gun g of aircraft a: p = where, v = how fast. Rounds go where the nose points, a little high so that they
// are on the line again at the harmonisation range; the sideways slip of the aircraft is taken out.
export function muzzle(a, g, p, v, spread = .0035, rnd = Math.random) {
  const T = CONV / g.mv; p.set(g.x, g.y, g.z).applyQuaternion(a.quat).add(a.pos);
  X.copy(a.pos).addScaledVector(a.fwd, CONV).sub(p); Y.copy(a.vel).addScaledVector(a.fwd, -a.vel.dot(a.fwd)); X.addScaledVector(Y, -T); X.y += .5 * GRAV * T * T; X.normalize();
  X.x += (rnd() - .5) * spread; X.y += (rnd() - .5) * spread; X.z += (rnd() - .5) * spread;
  v.copy(X).multiplyScalar(mvOf(g)).add(a.vel);
}
const mvOf = g => g.mv;

// Where the nose has to point for rounds fired now to meet a target at tp that moves with tv (and accelerates with ta).
// out: from the shooter to that point, not normalised. Returns the time of flight, 0 when the target is out of reach.
export function gunLead(a, mv, tp, tv, ta, out) {
  let t = 0;
  for (let i = 0; i < 4; i++) {
    out.copy(tp).addScaledVector(tv, t); if (ta) out.addScaledVector(ta, .5 * t * t); out.sub(a.pos);
    const d = out.length(), vb = mv + a.vel.dot(out) / Math.max(d, 1), q = d * BULLET_DRAG / vb; if (q > .9) return 0;
    t = -Math.log(1 - q) / BULLET_DRAG;
  }
  out.y += .5 * GRAV * t * (t - CONV / mv); // the rounds start a little high and are back on the line at CONV
  return t;
}

// A bomb let go at p with velocity v: where it meets the height `floor`. out: that point. Returns the time of fall.
export function bombFall(p, v, floor, out, dt = 1 / 30) {
  let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z, t = 0; const k = 1 - BOMB_DRAG * dt;
  while (y > floor && t < 60) { vy -= GRAV * dt; vx *= k; vy *= k; vz *= k; const y0 = y; x += vx * dt; y += vy * dt; z += vz * dt; t += dt;
    if (y <= floor && y0 > y) { const f = (floor - y) / (y0 - y); x -= vx * dt * f; z -= vz * dt * f; t -= dt * f; y = floor; } }
  out.set(x, floor, z); return t;
}
