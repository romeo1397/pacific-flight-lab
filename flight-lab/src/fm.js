// 6-DOF flight model. Pure maths: runs in the browser and in Node tests.
// Body axes follow three.js: x right, y up, -z forward. p = roll right, q = nose up, r = nose right.
import { Vector3, Quaternion } from 'three';
export const G = 9.80665, HP = 745.7;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const table = (t, x) => {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return lerp(t[i - 1][1], t[i][1], (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]));
  return t[t.length - 1][1];
};
export function atmosphere(h) {
  const T = 288.15 - 0.0065 * clamp(h, -100, 11000);
  return { rho: 1.225 * (T / 288.15) ** 4.2559 * (h > 11000 ? Math.exp(-(h - 11000) / 6341.6) : 1), a: Math.sqrt(1.4 * 287.05 * T) }; // above 11 km the air gets no colder, only thinner
}
export const FLAP_STAGES = [{ name: 'UP', v: 0 }, { name: 'COMBAT', v: 0.2 }, { name: 'TAKEOFF', v: 0.4 }, { name: 'LANDING', v: 1 }];
const CMA = -0.5, CMQ = -14, CMDE = 0.34, CLP = -0.5, CNB = 0.09, CNR = -0.3, CNDR = 0.02;
const cache = new Map();

export function enginePower(spec, h) { // watts at full (WEP) throttle. A type with several engines (spec.engines): `power` is one of them, this is all of them together
  const t = spec.power, top = t[t.length - 1], n = spec.engines ? spec.engines.length : 1;
  if (h <= top[0]) return table(t, h) * HP * n;
  return top[1] * HP * atmosphere(h).rho / atmosphere(top[0]).rho * n;
}
// A jet (spec.jet): { n engines, dry, wet: newtons standing still at sea level, all engines together, without and with afterburner; ramDry, ramWet: [a, b], the thrust
// grows or falls with speed as 1 + a*Mach + b*Mach^2, and no further than c if there is one (what the air intake lets through); lapse: it falls with height as (air density)^lapse up to 11 km and with the density itself above; idle: share of dry
// thrust at idle; spool: seconds the engine takes to follow the throttle }. The throttle up to 100% is dry thrust, above it (the WEP range of the piston types) the afterburner.
const RHO11 = 1.225 * (216.65 / 288.15) ** 4.2559;
export function jetThrust(spec, h, mach, wet) { // newtons at full throttle
  const j = spec.jet, { rho } = atmosphere(h), r = wet ? j.ramWet : j.ramDry, air = h > 11000 ? (RHO11 / 1.225) ** j.lapse * rho / RHO11 : (rho / 1.225) ** j.lapse;
  return (wet ? j.wet : j.dry) * air * Math.min(r[2] ?? 9, Math.max(0.3, 1 + r[0] * mach + r[1] * mach * mach));
}
// Solve zero-lift drag from the published top speed and prop efficiency from the published climb rate.
// A type with no `power` has no engine and no propeller (the Ohka): its drag is given as `cd0`, and what pushes it is `rocket`.
function calibrate(spec) {
  if (cache.has(spec.id)) return cache.get(spec.id);
  const AR = spec.span ** 2 / spec.area, k = 1 / (Math.PI * spec.oswald * AR), W = spec.mass * G;
  const c = { AR, k, slope: 2 * Math.PI * AR / (AR + 2) * 0.95, etaMax: 0.8, vEta: 30, cd0: 0.02 };
  const eta = v => c.etaMax * (1 - Math.exp(-v / c.vEta));
  for (let n = 0; spec.power && n < 30; n++) {
    const v = spec.vmax / 3.6, { rho } = atmosphere(spec.vmaxAlt), qS = 0.5 * rho * v * v * spec.area;
    c.cd0 = eta(v) * enginePower(spec, spec.vmaxAlt) / v / qS - k * (W / qS) ** 2;
    let best = 0;
    for (let u = 35; u < 110; u++) {
      const q = 0.5 * 1.225 * u * u * spec.area;
      best = Math.max(best, (eta(u) * enginePower(spec, 0) - (c.cd0 * q + k * W * W / q) * u) / W);
    }
    c.vEta = clamp(c.vEta * (1 + 0.6 * (best / spec.climb - 1)), 8, 120);
  }
  if (!spec.power) c.cd0 = spec.cd0;
  [c.mc, c.mk] = spec.mach ?? [0.62, 14]; // drag rise: the Mach number where it begins and how steeply it grows (the thick wings of 1942 by default)
  // Rescale the linear part so that the peak of the blended curve equals clMax.
  const raw = (a, s) => { const w = 1 / (1 + Math.exp(-(a - s) / 0.03)); return (1 - w) * c.slope * a + w * 1.05 * Math.sin(2 * a); };
  let s = spec.clMax / c.slope;
  for (let n = 0; n < 40; n++) {
    let m = 0; for (let a = 0; a < 0.5; a += 0.002) m = Math.max(m, a < s + 0.09 ? raw(a, s) : 0);
    s *= 1 + 0.7 * (spec.clMax / m - 1);
  }
  c.stall = s; // stall angle measured from zero lift
  const A = Math.PI * (spec.propDia ?? 0) ** 2 / 4 * (spec.engines ? spec.engines.length : 1) /* all the propeller discs together */, P = spec.power ? enginePower(spec, 0) : 0;
  c.tStatic = 0.66 * Math.cbrt(P * P * 2 * 1.225 * A);
  cache.set(spec.id, c);
  return c;
}

export class Aircraft {
  constructor(spec) {
    this.spec = spec; this.c = calibrate(spec); this.mass = spec.mass; this.cda = 0; this.rel = 0;
    const m = spec.mass, b = spec.span, L = spec.length;
    const [gp, gq, gr] = spec.gyr ?? [0.25, 0.38, 0.39]; // radii of gyration as shares of half span, half length and their mean: engines out on the wings make an aircraft slower to roll and to swing (spec.gyr)
    this.I = { p: m * (gp * b / 2) ** 2, q: m * (gq * L / 2) ** 2, r: m * (gr * (b + L) / 4) ** 2 };
    this.pos = new Vector3(); this.vel = new Vector3(); this.wind = new Vector3(); this.air = new Vector3(); /* air: speed through the air, vel: over the ground */ this.quat = new Quaternion();
    this.p = this.q = this.r = 0;
    this.ctl = { aileron: 0, elevator: 0, rudder: 0, throttle: 1, flap: 0, gear: false, airbrake: false, brake: false };
    this.engine = 0.9; this.flap = 0; this.gear = spec.fixedGear ? 1 : 0; this.airbrake = 0;
    this.right = new Vector3(1, 0, 0); this.up = new Vector3(0, 1, 0); this.fwd = new Vector3(0, 0, -1);
    this.alpha = this.beta = 0; this.n = 1; this.sep = 0; this.tas = this.ias = 0; this.onGround = false; this.crashed = null;
    const z0 = L * 0.62;
    const [mw, tw] = spec.wheels ?? [[1.6, -1.75, -0.9], [0, -0.42, z0]];
    this.wheels = [new Vector3(...mw), new Vector3(-mw[0], mw[1], mw[2]), new Vector3(...tw)]; this.noseWheel = tw[2] < mw[2]; // the third wheel is under the tail, or under the nose (the jets)
    this.restPitch = this.noseWheel ? Math.atan2(mw[1] - tw[1], mw[2] - tw[2]) : Math.atan2(tw[1] - mw[1], tw[2] - mw[2]); // nose-up angle when parked
    this.restHeight = -(mw[1] * Math.cos(this.restPitch) - mw[2] * Math.sin(this.restPitch)) - 0.045;
    this.burner = false; this.reheat = 0; this.thrust = 0; this.liftK = 1; this.sweep = spec.sweep ? spec.sweep[0][1] : 0; // jets: burner = the afterburner is lit, reheat = how far (0..1), thrust = newtons now; liftK: what the Mach number leaves of the lift; sweep: degrees, where a wing swings
    this.rollScale = 1; this.torqueScale = 0.35; this.hurt = null; // hurt: what battle damage takes away, see PlaneDamage.effect
    // Rockets (spec.rocket: { n, thrust N, burn s, fuel kg, each }): ctl.rocket is how many the pilot has asked for so far, 0 to n; it only ever goes up.
    // rocket.left = not yet lit, rocket.t[i] = seconds motor i still burns, rocket.thrust = newtons now, rocket.spent = kg of propellant gone
    this.rocket = null; this.impact = null; if (spec.rocket) { this.ctl.rocket = 0; this.rocket = { left: spec.rocket.n, lit: 0, t: new Array(spec.rocket.n).fill(0), thrust: 0, spent: 0 }; }
  }
  setLoad(kg, cda) { this.mass = this.spec.mass - (this.spec.included ?? 0) + kg; this.cda = cda; if (this.rocket) this.mass -= this.rocket.spent; } // stores: extra mass and drag area (m2)
  spawn(pos, headingDeg, kmh) {
    this.pos.copy(pos); this.quat.setFromAxisAngle(new Vector3(0, 1, 0), -headingDeg * Math.PI / 180);
    this.axes(); this.vel.copy(this.fwd).multiplyScalar(kmh / 3.6); this.p = this.q = this.r = 0; this.crashed = null; this.impact = null;
    const R = this.rocket; if (R) { this.mass += R.spent; R.left = this.spec.rocket.n; R.lit = R.thrust = R.spent = 0; R.t.fill(0); this.ctl.rocket = 0; } // a new aircraft: all its rockets unlit
    this.sense();
  }
  axes() { this.right.set(1, 0, 0).applyQuaternion(this.quat); this.up.set(0, 1, 0).applyQuaternion(this.quat); this.fwd.set(0, 0, -1).applyQuaternion(this.quat); }
  sense() {
    const { rho, a } = atmosphere(this.pos.y); this.rho = rho; this.sound = a;
    this.air.copy(this.vel).sub(this.wind); this.tas = this.air.length(); this.ias = this.tas * Math.sqrt(rho / 1.225);
    const u = this.air.dot(this.fwd), v = this.air.dot(this.right), w = this.air.dot(this.up);
    this.alpha = this.tas > 1 ? Math.atan2(-w, u) : 0; this.beta = this.tas > 1 ? Math.atan2(v, Math.hypot(u, w)) : 0;
    this.qS = 0.5 * rho * this.tas ** 2 * this.spec.area;
  }
  // zero-lift angle and stall angle (body frame) for the current flap setting
  get aZero() { return -0.035 - this.flap * this.spec.clFlap / this.c.slope; }
  get aStall() { return this.aZero + this.c.stall + this.flap * (this.spec.clFlap / this.c.slope - 0.035); }
  maxRoll() { // rad/s
    const k = this.ias * 3.6, t = this.spec.roll;
    return (k < t[0][0] ? t[0][1] * k / t[0][0] : table(t, k)) * Math.PI / 180 * this.rollScale;
  }
  lift(alpha) {
    const a = alpha - this.aZero, s = this.aStall - this.aZero, m = Math.abs(a);
    const w = 1 / (1 + Math.exp(-(m - (a > 0 ? s : 0.75 * s)) / 0.03));
    this.sep = w;
    return (1 - w) * this.c.slope * clamp(a, -0.6, 0.6) + w * 1.05 * Math.sin(2 * a);
  }
  trimAlpha() { return this.aZero + clamp(this.mass * G / Math.max(this.qS, 1) / (this.c.slope * this.liftK), 0, this.c.stall * 0.8); }

  step(dt, ground) {
    const s = this.spec, c = this.c, ctl = this.ctl, m = this.mass;
    // actuators
    const go = (v, t, r) => v + clamp(t - v, -r * dt, r * dt);
    this.flap = go(this.flap, s.noFlap ? 0 : ctl.flap, 0.35); this.airbrake = go(this.airbrake, ctl.airbrake && s.airbrake ? 1 : 0, 1.2);
    if (s.noGear) ctl.gear = false; else if (!s.fixedGear) this.gear = go(this.gear, ctl.gear ? 1 : 0, 0.3);
    const J = s.jet, H = this.hurt;
    if (s.power) this.engine += (clamp(ctl.throttle, 0, 1.1) - this.engine) * (1 - Math.exp(-dt / 0.55));
    else if (J) { this.engine += (clamp(ctl.throttle, 0, 1) - this.engine) * (1 - Math.exp(-dt / J.spool)); this.reheat = go(this.reheat, ctl.throttle > 1.02 && this.engine > 0.92 && !(H && H.power < 0.5) ? 1 : 0, 1.6); this.burner = this.reheat > 0.25; } // the afterburner lights once the engine is at full dry thrust, and not on an engine shot half to pieces
    else this.engine = 0;
    this.axes(); this.sense();
    const V = Math.max(this.tas, 1), qS = this.qS, a = this.alpha, mach = V / this.sound;
    if (s.liftM) this.liftK = table(s.liftM, mach); if (s.sweep) this.sweep = go(this.sweep, table(s.sweep, mach), 7.5); // the wing swings by itself with the Mach number, 7.5 degrees a second
    // forces
    const cl = this.lift(a) * (H ? H.lift : 1) * this.liftK, sep = this.sep;
    const ge = clamp((this.pos.y - (ground ? ground(this.pos.x, this.pos.z) : 0)) / s.span, 0.1, 1);
    const prop = s.power ? Math.max(0, 0.35 - this.engine) * 0.05 : 0;
    // dragM, inducedM (the jets): tables against the Mach number of the drag at no lift, and of how much dearer lift gets. Without them: the drag found by calibrate() and the rise of c.mc, c.mk
    const cd = (s.dragM ? table(s.dragM, mach) : c.cd0) + c.k * cl * cl * (0.6 + 0.4 * ge) * (1 - sep) * (s.inducedM ? table(s.inducedM, mach) : 1) + sep * 2 * Math.sin(a - this.aZero) ** 2 + 0.5 * this.beta ** 2 + prop
      + 0.015 * this.flap + 0.055 * this.flap ** 2 + (s.fixedGear ? 0 : 0.022 * this.gear) + s.airbrake * this.airbrake + this.cda / s.area
      + (s.dragM ? 0 : c.mk * Math.max(0, mach - c.mc) ** 2) + (H ? c.cd0 * (H.drag - 1) : 0);
    const vhat = this._v ??= new Vector3(), F = this._F ??= new Vector3(), T = this._T ??= new Vector3();
    vhat.copy(this.air).divideScalar(V);
    const L = T.copy(this.right).cross(vhat); // lift axis: perpendicular to airflow, in the plane of symmetry
    if (L.lengthSq() > 1e-6) L.normalize();
    F.set(0, 0, 0).addScaledVector(L, cl * qS).addScaledVector(vhat, -cd * qS).addScaledVector(this.right, -0.65 * this.beta * qS);
    const share = this.engine <= 1 ? 0.92 * this.engine : 0.92 + 0.8 * (this.engine - 1);
    const P = s.power ? enginePower(s, this.pos.y) * share * (H ? H.power : 1) : 0; this.powerNow = P;
    const eta = c.etaMax * (1 - Math.exp(-V / c.vEta));
    const E = s.engines; let Mr = 0;
    if (!E) F.addScaledVector(this.fwd, Math.min(eta * P / V, c.tStatic * share * (H ? H.power : 1) * this.rho / 1.225));
    else { // several engines, each on its own thrust line [x, y, z]: an engine that gives less than the others turns the nose towards itself. P above is what they all give together
      const n = E.length, P1 = enginePower(s, this.pos.y) * share / n, hp = H ? H.engines : null; let sum = 0, drag = 0; this.yawEng = 0;
      for (let i = 0; i < n; i++) { const f = hp ? hp[i] : H ? H.power : 1, Ti = Math.min(eta * P1 * f / V, c.tStatic / n * share * f * this.rho / 1.225), Di = Math.max(0, 0.35 - this.engine * f) * 0.05 / n * qS; /* a propeller that is not driven holds the aircraft back: its share of what `prop` is for one engine */
        sum += Ti; drag += Di; this.yawEng -= E[i][0] * (Ti - Di); }
      F.addScaledVector(this.fwd, sum).addScaledVector(vhat, prop * qS - drag); /* cd above took `prop` for all engines alike: put right here */ Mr = this.yawEng; }
    if (J) { const full = jetThrust(s, this.pos.y, mach, false), dry = full * (J.idle + (1 - J.idle) * this.engine ** 1.6); this.thrust = (dry + (jetThrust(s, this.pos.y, mach, true) - full) * this.reheat) * (H ? H.power : 1); F.addScaledVector(this.fwd, this.thrust); }
    const R = this.rocket; if (R) { const k = s.rocket; let T = 0; // solid rockets: once lit a motor burns out, there is no stopping it. Thrust along the nose, the same at any speed and height
      while (R.lit < Math.min(ctl.rocket | 0, k.n) && !(H && H.rockets === false)) { R.t[R.lit++] = k.burn; R.left--; }
      for (let i = 0; i < R.lit; i++) if (R.t[i] > 0) { const d = Math.min(dt, R.t[i]); T += k.thrust * d / dt; R.t[i] -= d; R.spent += k.fuel * d / k.burn; this.mass -= k.fuel * d / k.burn; }
      R.thrust = T; F.addScaledVector(this.fwd, T); }
    // moments
    const hb = s.span / (2 * V), hc = s.mac / (2 * V);
    const clp = CLP * (1 - 1.15 * sep);
    let Mp = qS * s.span * (-CLP * 1.05 * this.maxRoll() * hb * (H ? ctl.aileron * H.aileron + H.roll : ctl.aileron) * (1 - 0.6 * sep) + clp * this.p * hb - 0.03 * this.beta);
    let Mq = qS * s.mac * (CMA * (a - this.trimAlpha()) + CMQ * this.q * hc + CMDE * ctl.elevator * (H ? H.elevator ?? H.control : 1) - 0.12 * sep - (H && H.control < .1 ? .10 : 0));
    Mr += qS * s.span * (CNB * (s.fin ?? 1) * this.beta * (H ? H.yawStab ?? 1 : 1) + CNR * (s.fin ?? 1) * this.r * hb + CNDR * ctl.rudder * (H ? H.rudder ?? H.control : 1) - 0.004 * ctl.aileron);
    Mp -= this.torqueScale * P / 160 * (1 - smooth(45, 75, this.ias)); // autotrim takes over with speed
    // ground contact
    this.onGround = false;
    if (ground) this.contact(ground, F, (x, y, z) => { Mq += x; Mr -= y; Mp -= z; });
    this.n = F.dot(this.up) / (m * G);
    F.y -= m * G;
    this.vel.addScaledVector(F, dt / m); this.pos.addScaledVector(this.vel, dt);
    const I = this.I, p = this.p, q = this.q, r = this.r; // Euler coupling, signs for (x, -y, -z)
    this.p += dt * (Mp + (I.q - I.r) * q * r) / I.p; this.q += dt * (Mq + (I.r - I.p) * p * r) / I.q; this.r += dt * (Mr + (I.p - I.q) * p * q) / I.r;
    const lim = 6; this.p = clamp(this.p, -lim, lim); this.q = clamp(this.q, -lim, lim); this.r = clamp(this.r, -lim, lim);
    const dq = this._dq ??= new Quaternion(), w = Math.hypot(this.p, this.q, this.r);
    if (w > 1e-9) { const h = Math.sin(w * dt / 2) / w; dq.set(this.q * h, -this.r * h, -this.p * h, Math.cos(w * dt / 2)); this.quat.multiply(dq).normalize(); }
  }

  contact(ground, F, addM) {
    const s = this.spec, m = this.mass, P = this._P ??= new Vector3(), A = this._A ??= new Vector3(), v = this._pv ??= new Vector3(), w = this._w ??= new Vector3(), f = this._f ??= new Vector3();
    const g0 = ground(this.pos.x, this.pos.z);
    if (this.pos.y > g0 + 12) return;
    w.set(this.q, -this.r, -this.p).applyQuaternion(this.quat);
    const inv = this._inv ??= new Quaternion(); inv.copy(this.quat).conjugate();
    const probe = (local, k, c, muRoll, muSide, isBody) => {
      P.copy(local).applyQuaternion(this.quat); A.copy(P).add(this.pos);
      const gh = ground(A.x, A.z), d = gh - A.y; if (d <= 0) return;
      v.copy(w).cross(P).add(this.vel); const dv = ground.vel?.(A.x, A.z); if (dv) v.sub(dv); // a deck moves
      if (s.noGear) { this.impact ??= { p: A.clone(), v: this.vel.clone(), sea: gh <= 0.5 }; this.crashed ??= gh <= 0.5 ? 'Hit the sea' : 'Crashed'; return; } // nothing to land on: whatever it touches ends the flight. impact: where, how fast, and whether that was water
      if (gh <= 0.5) { this.crashed ??= 'Ditched in the sea'; return; }
      if (d > 1.5) { this.crashed ??= 'Crashed'; return; } // flew into the side of something
      if (isBody ? v.y < -4 || v.length() > 25 : v.y < -7.5) { this.crashed ??= isBody ? 'Crashed' : 'Gear collapsed - too hard'; return; }
      this.onGround = true; this.rel = v.length();
      const N = Math.max(0, k * d - c * v.y); f.set(0, N, 0);
      const fx = this._gx ??= new Vector3(), sx = this._gs ??= new Vector3();
      fx.copy(this.fwd).setY(0).normalize(); sx.set(-fx.z, 0, fx.x);
      const vf = v.dot(fx), vs = v.dot(sx);
      f.addScaledVector(fx, -N * muRoll * clamp(vf / 0.5, -1, 1)).addScaledVector(sx, -N * muSide * clamp(vs / 1.2, -1, 1));
      F.add(f); const M = A.copy(P).cross(f).applyQuaternion(inv); addM(M.x, M.y, M.z);
    };
    const kMain = m * G / 2 / 0.09, cMain = 2 * Math.sqrt(kMain * m / 2) * 0.55;
    if (this.gear > 0.9) {
      const mw = this.wheels[0], cr = Math.cos(this.restPitch), sr = Math.sin(this.restPitch), mu = this.ctl.brake ? this.noseWheel ? (this.spec.jet ? 0.4 : 0.32) /* the bombers' ground runs were set with .32, the jets' with .4 */ : Math.min(0.32, 0.7 * (mw.z * cr + mw.y * sr) / (mw.y * cr - mw.z * sr)) : 0.025; // never enough brake to tip over from a three-point stance; with a wheel under the nose there is nothing to tip over
      probe(this.wheels[0], kMain, cMain, mu, 0.7); probe(this.wheels[1], kMain, cMain, mu, 0.7);
      probe(this.wheels[2], kMain * 0.5, cMain * 0.4, 0.05, 0.5);
    }
    this._belly ??= s.touch ? s.touch.map(p => new Vector3(...p)) : [new Vector3(0, -0.75, -1.5), new Vector3(0, -0.5, 3), new Vector3(s.span / 2, 0.2, 0), new Vector3(-s.span / 2, 0.2, 0), new Vector3(0, 0, -s.length * 0.36)];
    for (const b of this._belly) probe(b, kMain * 2, cMain, 0.5, 0.5, true);
    if (s.bumper) probe(this._bump ??= new Vector3(...s.bumper), kMain, cMain, 0.3, 0.5); // the skid under a jet's tail: pulled up too far on the runway it scrapes, and no more
  }
}
export const DERIV = { CMA, CMQ, CMDE, CNR, CNDR };
