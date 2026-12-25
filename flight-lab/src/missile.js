// Short-range heat-seeking missiles and the flares that fool them: the rules only. Nothing is drawn here and nothing is sent; the game (main.js) gives
// this file the aircraft and takes back what happened. Metres, seconds, kilograms; the world's axes (x right, y up, z back).
//
// What a seeker sees is heat. An aircraft is hotter from behind than from ahead, hotter with the throttle open and much hotter in afterburner; a flare is
// hotter than either for a second or two and then fades. A missile follows the hottest thing inside its narrow field of view, so a flare let go while the
// missile is still far, with the throttle pulled back and a hard turn, takes it away; a flare let go too late, or with the afterburner lit, does not.
// Kept simple on purpose: no radar missiles, no chaff (chaff fools radar, and there is none here), no clouds or sun.
import { Vector3 } from 'three';

const G = 9.81, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// kg = at launch, he = explosive, burn/accel = the motor, drag = 1/m (deceleration = drag * speed^2), g = the most it can pull at full speed, gimbal = how far off its own nose
// the seeker can look, fov = half the angle it sees at once, cone = how far off the aircraft's nose a target may be at launch, range = how far it sees a tail in afterburner-less
// full throttle (m), front = how much of that is left from dead ahead, fuze = it goes off this close, life = seconds until it destroys itself.
// Figures after the published ones for each type, rounded; ranges are the short ones of a dogfight, not the brochure's.
export const MISSILES = {
  aim9: { name: 'AIM-9 Sidewinder', kg: 86, he: 9.4, d: .127, l: 2.87, burn: 2.6, accel: 240, drag: 3.4e-5, g: 30, gimbal: 55, fov: 2.2, cone: 22, range: 5200, front: .5, fuze: 9, life: 22 },
  r60: { name: 'R-60', kg: 44, he: 3, d: .12, l: 2.1, burn: 2.2, accel: 260, drag: 4.6e-5, g: 34, gimbal: 45, fov: 2.6, cone: 20, range: 4200, front: .45, fuze: 7, life: 16 },
};
export const FLARE = { heat: 1.7, life: 3.2, drag: .9 }; // a flare: so many times an aircraft at full throttle seen from behind when it lights, fading to nothing over `life` seconds

// how hot an aircraft is to a seeker looking along `los` (a unit vector from the seeker to it). ac: { fwd, ctl: { throttle }, engine (0..1), burner (true in afterburner) }
export function heatOf(ac, los) { const power = (.3 + .7 * clamp(ac.ctl?.throttle ?? 1, 0, 1)) * (ac.burner ? 2.4 : 1) * clamp(ac.engine ?? 1, .15, 1) * (ac.spec && !ac.spec.jet ? .35 : 1) /* a piston engine's exhaust is a third of a jet pipe */, tail = los.dot(ac.fwd); return power * (.7 + .3 * tail); } // tail: 1 = looking up its jet pipe, -1 = nose on
const flareHeat = f => FLARE.heat * clamp(1 - f.t / FLARE.life, 0, 1) ** .7;
const D = new Vector3(), LOS = new Vector3(), A = new Vector3(), R = new Vector3();

// The flares in the air. pop(p, v): one let go at p from an aircraft moving at v. Each falls, slows and burns out.
export class Flares {
  constructor() { this.list = []; }
  pop(p, v, by = null) { const f = { p: new Vector3().copy(p), v: new Vector3().copy(v).multiplyScalar(.82).add(D.set(0, -14, 0)), t: 0, by }; this.list.push(f); return f; }
  step(dt) { for (let i = this.list.length; i--;) { const f = this.list[i]; f.t += dt; if (f.t > FLARE.life) { this.list.splice(i, 1); continue; } f.v.multiplyScalar(1 - FLARE.drag * dt); f.v.y -= G * .6 * dt; f.p.addScaledVector(f.v, dt); } }
}

// Which aircraft the seeker of a missile still on the rail would take: the hottest one inside `cone` of the nose and near enough to be seen. units: [{ ac, dead, down }]
// Returns { u, tone } (tone 0..1: how good the lock is, for the growl in the pilot's ears) or null.
export function lockOn(spec, ac, units, me = null) {
  let best = null; for (const u of units) { if (u === me || u.dead || u.down || u.hidden || u.away || !u.ac || u.ac.onGround) continue; D.copy(u.ac.pos).sub(ac.pos); const d = D.length(); if (d < 150 || d > spec.range * 2.6) continue; D.divideScalar(d);
    const off = Math.acos(clamp(D.dot(ac.fwd), -1, 1)) * 180 / Math.PI; if (off > spec.cone) continue; const h = heatOf(u.ac, D), reach = spec.range * Math.sqrt(h) * (1 + (spec.front - 1) * 0); /* the heat already carries the aspect */ if (d > reach) continue;
    const tone = clamp(1 - d / reach, 0, 1) * (1 - .5 * off / spec.cone); if (!best || tone > best.tone) best = { u, tone }; }
  return best;
}

// One missile in flight. step() returns null while it flies on, { hit: unit, miss: metres } when its fuze went off beside an aircraft, { gone: why } when it is spent.
export class Missile {
  // p, v: the launching aircraft's place and velocity; dir: its nose; target: the unit the seeker had (lockOn), or null for one fired blind
  constructor(spec, p, v, dir, target, by = null, rnd = Math.random) { this.spec = spec; this.p = new Vector3().copy(p); this.v = new Vector3().copy(v); this.dir = new Vector3().copy(dir).normalize(); this.t = 0; this.target = target; this.by = by; this.rnd = rnd;
    this.look = target ? new Vector3().copy(target.ac.pos).sub(this.p).normalize() : new Vector3().copy(this.dir); /* the seeker already looks at what it was locked on to */ this.on = target ? 'aircraft' : null; this.flare = null; this.los = new Vector3(); this.had = false; this.near = 1e9; this.judged = new Set(); }
  // what the seeker follows this step: the target, or a flare that took it. flares: Flares
  see(flares) { const s = this.spec, fov = Math.cos(s.fov * 5 * Math.PI / 180) /* it keeps what it has over a wider angle than it first finds things in */, gim = Math.cos(s.gimbal * Math.PI / 180);
    let heat = 0, at = null; const t = this.target;
    if (t && !t.dead && !t.down && !t.hidden && !t.away) { D.copy(t.ac.pos).sub(this.p); const d = D.length() || 1; D.divideScalar(d); if (D.dot(this.dir) > gim && D.dot(this.look) > fov && d < s.range * 3) { heat = heatOf(t.ac, D); at = t.ac.pos; this.on = 'aircraft'; } }
    if (this.flare && this.flare.t < FLARE.life) { D.copy(this.flare.p).sub(this.p).normalize(); if (D.dot(this.dir) > gim) { const h = flareHeat(this.flare); if (h > heat * .8) { heat = h; at = this.flare.p; this.on = 'flare'; } else this.flare = null; } else this.flare = null; } else this.flare = null;
    // a new flare inside the field of view: the seeker is drawn to it as often as it is the hotter of the two. Judged once for each flare
    if (flares) for (const f of flares.list) { if (this.judged.has(f) || f.by === this.by) continue; D.copy(f.p).sub(this.p).normalize(); if (D.dot(this.look) < Math.cos(s.fov * 2.2 * Math.PI / 180)) continue; this.judged.add(f);
      const h = flareHeat(f), mine = this.on === 'flare' ? flareHeat(this.flare) : heat, odds = h / (h + mine * 1.25); if (this.rnd() < odds) { this.flare = f; heat = h; at = f.p; this.on = 'flare'; } }
    if (!at) this.on = null; return at; }
  step(dt, flares = null) {
    const s = this.spec; this.t += dt; if (this.t > s.life) return { gone: 'spent' }; const sp = this.v.length() || 1;
    const at = this.t > .35 ? this.see(flares) : null; // the first moments it flies straight off the rail, clear of its own aircraft
    if (at) { // proportional navigation: turn at four times the rate the line of sight turns, which flies it to where the target will be
      LOS.copy(at).sub(this.p); const d = LOS.length() || 1; LOS.divideScalar(d); if (this.had) { R.copy(LOS).sub(this.los).divideScalar(dt); const closing = Math.max(sp * .5, -D.copy(this.target?.ac?.vel ?? this.v).sub(this.v).dot(LOS));
        A.copy(R).multiplyScalar(4 * closing); const most = s.g * G * clamp((sp / 600) ** 2, .08, 1), a = A.length(); if (a > most) A.multiplyScalar(most / a); this.v.addScaledVector(A, dt); }
      this.los.copy(LOS); this.had = true; this.look.copy(LOS); }
    else { this.had = false; }
    const v1 = this.v.length() || 1; this.dir.copy(this.v).divideScalar(v1); if (!at && this.t > .35) this.look.copy(this.dir);
    if (this.t < s.burn) this.v.addScaledVector(this.dir, s.accel * dt); this.v.y -= G * dt * (at ? .15 : 1); /* guided: it holds itself up while it has speed */ this.v.multiplyScalar(1 - s.drag * v1 * dt * Math.exp(-Math.max(this.p.y, 0) / 9000)); /* thinner air higher up */
    const p0 = D.copy(this.p); this.p.addScaledVector(this.v, dt);
    // the fuze: the nearest it came to the target's middle during this step
    const t = this.target; if (t && !t.dead && !t.down && this.t > .5) { A.copy(t.ac.pos).sub(p0); R.copy(this.p).sub(p0); const L2 = R.lengthSq() || 1, k = clamp(A.dot(R) / L2, 0, 1), miss = A.addScaledVector(R, -k).length();
      if (miss < s.fuze) return { hit: t, miss }; if (miss > this.near + 30 && this.near < 60) return { gone: 'missed' }; this.near = Math.min(this.near, miss); }
    if (this.t > s.burn + 1 && v1 < 170) return { gone: 'slow' }; if (this.p.y < 0) return { gone: 'water' };
    return null;
  }
}
// what a warhead does to the aircraft it went off beside: 1 = destroyed, down to nothing at twice the fuze distance
export const harm = (spec, miss) => clamp(1.25 * (1 - miss / (2 * spec.fuze)), 0, 1);
