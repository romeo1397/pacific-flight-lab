// "Instructor": turns the direction the player points the mouse at into stick and rudder.
// Idea (point the mouse, plane flies there; keys override one axis) follows War Thunder and
// brihernandez/MouseFlight (MIT). The control law below is our own: it works out the acceleration
// needed to swing the nose onto the target, banks the lift vector into it, then pulls.
import { Vector3 } from 'three';
import { G, clamp, lerp, smooth, DERIV } from './fm.js';
const RAD = Math.PI / 180;
export const TUNING = {
  aimGain: 2.3,        // how eagerly the nose swings to the mouse (1/s)
  rollGain: 2.4,       // how eagerly it banks (1/s)
  bankStart: 1.3,      // deg off target where banking starts to replace rudder
  bankFull: 12.5,         // deg off target where it banks fully into the turn
  bankSpeed: 115,      // m/s: above this, small corrections stop getting steeper with speed
  rudderAssist: 2.4,   // rudder for small corrections
  pathPitch: 0.36,      // 0 = nose jumps onto the target first, 1 = waits for the flight path
  pushAngle: 22,       // deg below the nose it will push instead of rolling over
  stallMargin: 1.2,    // deg of AoA kept in hand before the stall
  keyRate: 5,          // how fast keyboard stick inputs build up (1/s)
  rollScale: 1.0,      // multiplies the aircraft's roll rate
};
export class Instructor {
  constructor(tuning = TUNING) { this.t = tuning; this.key = { pitch: 0, roll: 0, yaw: 0 }; this.e = new Vector3(0, 1, 0); this.a = new Vector3(); this.h = new Vector3(); this.x = new Vector3(); }
  update(ac, aim, manual, dt) {
    const k = this.key, c = ac.ctl, s = ac.spec, fe = s.feel ?? {}, t = this.f ??= {}; Object.assign(t, this.t); t.aimGain *= fe.nose ?? 1; t.rollGain *= fe.bank ?? 1; // each type answers in its own way
    const heavy = fe.stiff ? lerp(1, fe.stiff[2], smooth(fe.stiff[0], fe.stiff[1], ac.ias * 3.6)) : 1; // the elevator gets heavy with speed
    for (const i of ['pitch', 'roll', 'yaw']) k[i] += clamp((manual?.[i] || 0) - k[i], -t.keyRate * dt, t.keyRate * dt);
    ac.rollScale = t.rollScale;
    const V = Math.max(ac.tas, 25), cos = clamp(ac.fwd.dot(aim), -1, 1), ang = Math.acos(cos), deg = ang / RAD;
    if (ang > 0.0005 && ang < 3.05) this.e.copy(aim).addScaledVector(ac.fwd, -cos).normalize();
    // gravity to hold, perpendicular to the nose
    const h = this.h.set(0, 1, 0).addScaledVector(ac.fwd, -ac.fwd.y), hl = h.length(); if (hl > 0.05) h.divideScalar(hl); else h.copy(ac.up);
    const hold = G * hl, rate = Math.min(t.aimGain * ang, 1.6), pull = V * rate;
    // --- bank: point the lift vector at (turn + gravity)
    const side = this.x.copy(ac.fwd).cross(h);
    const ex = this.e.dot(side), ey = this.e.dot(h);
    // Bank steers the flight path (nose error minus sideslip); the rudder only points the nose. Without this the
    // rudder swings the nose onto the target, the path lags behind, and the nose weathercocks off again.
    const path = ang * ex - ac.beta * (1 - smooth(8, 25, deg)) * Math.max(0, ac.up.dot(h));
    const off = Math.max(deg * Math.abs(ex), Math.abs(path) / RAD);
    const X = clamp(t.aimGain * path, -1.6, 1.6) * Math.min(V, t.bankSpeed) * lerp(0.35, 1, smooth(t.bankStart, t.bankFull, off));
    let Y = pull * ey + hold;
    Y = lerp(Math.max(Y, 0.45 * G), Y, smooth(t.pushAngle, t.pushAngle * 1.9, deg) * 1);
    const a = this.a.copy(side).multiplyScalar(X).addScaledVector(h, Y), size = a.length();
    const bankErr = size > 0.01 ? Math.atan2(a.dot(ac.right), a.dot(ac.up)) : 0;
    const pMax = Math.max(ac.maxRoll(), 0.15);
    let want = clamp(t.rollGain * bankErr * clamp(size / (0.4 * G), 0, 1), -pMax, pMax);
    const manualPitch = Math.abs(k.pitch) > 0.02, manualRoll = Math.abs(k.roll) > 0.02;
    if (manualPitch) want = 0;
    let ail = clamp((want + 0.55 * (want - ac.p)) / pMax, -1, 1);
    if (manualRoll) ail = k.roll;
    // --- pull: normal acceleration along the aircraft's own up axis
    const aligned = manualRoll ? 1 : smooth(-0.1, 0.8, Math.cos(bankErr));
    const lag = t.pathPitch / 0.72 * (ac.onGround ? 0 : ac.n - ac.up.y) * G / (V * t.aimGain) * (1 - smooth(10, 30, deg)) * clamp(1 + Math.cos(bankErr), 0, 1);
    let nz = V * clamp(t.aimGain * (ang * this.e.dot(ac.up) + lag), -1.6, 1.6) + G * ac.up.y;
    if (deg > t.pushAngle) nz = lerp(Math.min(Math.max(nz, 0), 1.2 * G), nz, aligned);
    if (manualPitch) nz = k.pitch > 0 ? lerp(G * ac.up.y, s.gMax * G, k.pitch) : lerp(G * ac.up.y, s.gMin * G, -k.pitch);
    nz = clamp(nz, 0.6 * s.gMin * G, s.gMax * heavy * G);
    const qS = Math.max(ac.qS, 200), hc = s.mac / (2 * V);
    const aDes = clamp(ac.aZero + nz * ac.mass / (qS * ac.c.slope), ac.aZero - 0.6 * ac.c.stall, ac.aStall - t.stallMargin * RAD);
    const nReal = (aDes - ac.aZero) * qS * ac.c.slope / ac.mass * (1 - 0.25 * ac.sep), qSS = clamp((nReal - G * ac.up.y) / V, -1.5, 1.5);
    c.elevator = clamp(-(DERIV.CMA * (aDes - ac.trimAlpha()) + DERIV.CMQ * qSS * hc) / DERIV.CMDE + 2.2 * (aDes - ac.alpha) + 1 * (qSS - ac.q), -1, 1);
    c.aileron = clamp(ail, -1, 1);
    // --- rudder: small corrections, otherwise keep the ball centred
    const yawErr = Math.atan2(aim.dot(ac.right), Math.max(cos, 0.05));
    const fine = 1 - smooth(t.bankStart * 2, t.bankFull * 1.5, deg);
    // the rudder now damps yaw rate all the time, with a gain sized to each type's own yaw inertia and fin, and the elevator loop above answers pitch rate more firmly, so the nose settles on the mouse instead of swinging back off it
    const kick = t.rudderAssist * 9, damp = clamp(1.6 * Math.sqrt(kick * ac.I.r / (qS * s.span * DERIV.CNDR)) + DERIV.CNR * (s.fin ?? 1) * s.span / (2 * V * DERIV.CNDR), 1, 12);
    c.rudder = Math.abs(k.yaw) > 0.02 ? k.yaw : clamp(kick * yawErr * fine + 2.5 * ac.beta * (1 - 0.7 * fine) - damp * (ac.r + G * ac.right.y / V - ac.p * Math.tan(clamp(ac.alpha, -0.4, 0.4))), -1, 1);
    // several engines, and they do not pull alike (one is out): he holds the rudder against it, as much as that takes (fm.js leaves the turning moment in ac.yawEng)
    if (ac.yawEng && Math.abs(k.yaw) <= 0.02) c.rudder = clamp(c.rudder - ac.yawEng / (qS * s.span * DERIV.CNDR * (ac.hurt ? ac.hurt.rudder ?? ac.hurt.control : 1) + 1), -1, 1);
  }
}
