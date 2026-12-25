// The Canyon map: how an enemy fighter flies down in the canyons. Up in the open the pilot of ai.js keeps clear of every rock by climbing over it, which
// takes him out of a canyon at once. Down here he follows a line that has been laid through it: in at the west mouth, under the Great Bridge, round the
// Needle, back by the Loop and its arch, and round again. With somebody on his tail he throws the aircraft from side to side; somebody in front of him he shoots at.
// Taken by a bounce from above, or left alone by an enemy who has climbed out, he goes back to fighting in the open.
import { Vector3 } from 'three';
import { alive, stallSpeed } from './ai.js';
import { gunLead } from './ballistics.js';
const G = 9.81, STEP = 10, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// x, z from the middle of the plateau (art/islands/canyon.py), height
const IN = [[-4700, 1010, 170], [-4050, 830, 140], [-3300, 620, 115], [-2620, 120, 95], [-2240, -270, 84]];
const LAP = [[-1860, -540, 80], [-1500, -648, 76], [-1080, -625, 82], [-620, -265, 92], [-310, -60, 108], [-90, -215, 122], [130, -270, 130], [350, -200, 132], [470, 20, 130], [410, 270, 126], [190, 395, 118], [-60, 540, 104], [-290, 810, 84], [-650, 1040, 62], [-1090, 1010, 54], [-1440, 830, 66], [-1700, 420, 80], [-1780, 60, 86], [-1845, -250, 84]];
const R = new Vector3(), T = new Vector3(), P = new Vector3(), L = new Vector3(), S = new Vector3();

function smoothLine(p, closed) { const n = p.length, out = [], at = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]; for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / STEP)); for (let k = 0; k < m; k++) { const t = k / m; out.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } return out; }
let way = null, back = 0; // the points of the line, and where the lap begins in it
export function layCanyon(bowl) { const ox = bowl[0] - 120, oz = bowl[1] - 60, lap = smoothLine(LAP, true), first = smoothLine([...IN, LAP[0]], false); back = first.length; way = [...first, ...lap].map(p => new Vector3(p[0] + ox, p[2], p[1] + oz)); return way; }
export const canyonWay = () => way;
const next = (i, n) => { i += n; while (i >= way.length) i -= way.length - back; return i; };
export function nearest(p, dir = null) { let b = 0, bd = 1e18; for (let i = 0; i < way.length; i += 2) { const q = way[i], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d >= bd) continue; if (dir) { const r = way[next(i, 2)]; if ((r.x - q.x) * dir.x + (r.z - q.z) * dir.z < 0) continue; } b = i; bd = d; } return [b, Math.sqrt(bd)]; }
// a place on the line so many metres ahead of p, and the heading there (degrees)
export function ahead(p, m, dir) { const i = next(nearest(p, dir)[0], Math.round(m / STEP)), q = way[i], r = way[next(i, 3)]; return { p: q.clone(), head: Math.atan2(r.x - q.x, q.z - r.z) * 180 / Math.PI }; }

export class Gorge {
  constructor(on = true) { this.on = on; this.i = -1; this.up = 0; this.jink = 0; this.look = 0; }
  // true: he is flying the canyon and pilot.aim, throttle and fire are set
  fly(p, dt, W) {
    const u = p.u, a = u.ac, e = p.tgt && alive(p.tgt) ? p.tgt : null, V = Math.max(a.vel.length(), 40), low = e && e.ac.pos.y < 420;
    if (!this.on) { // back down into it only from over the line and flying along it, after somebody who is down there
      if (!low || (this.look -= dt) > 0) return false; this.look = .4; const [i, d] = nearest(a.pos, a.fwd), q = way[i], r = way[next(i, 3)]; T.copy(r).sub(q).setY(0).normalize(); if (d > 60 || a.pos.y - q.y > 450 || a.fwd.x * T.x + a.fwd.z * T.z < .85) return false; this.on = true; this.i = i; this.up = 0; }
    if (this.i < 0) this.i = nearest(a.pos, a.fwd)[0];
    for (let k = 0, d0 = way[this.i].distanceToSquared(a.pos); k < 12; k++) { const j = next(this.i, 1), d = way[j].distanceToSquared(a.pos); if (d > d0) break; this.i = j; d0 = d; }
    this.up = e && e.ac.pos.y > 560 && e.ac.pos.distanceTo(a.pos) < 3000 ? this.up + dt : 0;
    if (this.up > 5 || p.done || way[this.i].distanceTo(a.pos) > 260) { this.on = false; this.i = -1; this.look = 8; return false; }
    // a point on the line a second and a half on, moved aside when somebody sits behind him
    const chased = p.six && p.sixR < 750 || p.threat, amp = chased ? [10, 17, 22, 26][p.k.smart] : 5; this.jink += dt; const j = next(this.i, Math.round(V * 1.45 / STEP)), q = way[j], r = way[next(j, 2)]; T.copy(r).sub(q).setY(0).normalize();
    P.copy(q); const s = amp * (.7 * Math.sin(this.jink * 1.15 + p.ph[0]) + .3 * Math.sin(this.jink * 2.3 + p.ph[1])); P.x -= T.z * s; P.z += T.x * s; P.y += amp * .55 * Math.sin(this.jink * .9 + p.ph[2]); p.aim.copy(P).sub(a.pos).normalize();
    // as fast as the sharpest bend of the next four seconds allows at 4.5 g; slower when he has left the other one far behind
    let bend = 0; for (let k = 6; k <= V * 4 / STEP; k += 6) { const x = way[next(this.i, k - 6)], y = way[next(this.i, k)], z = way[next(this.i, k + 6)], c = Math.atan2(y.x - x.x, y.z - x.z) - Math.atan2(z.x - y.x, z.z - y.z); bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(c), Math.cos(c))) / (6 * STEP)); }
    let want = Math.min(bend > 0 ? Math.sqrt(4.5 * G / bend) : 200, chased ? 128 : [96, 102, 108, 114][p.k.smart]); if (e) { R.copy(e.ac.pos).sub(a.pos); if (R.length() > 900 && R.dot(a.fwd) < 0) want = Math.min(want, 86); } want = Math.max(want, 1.35 * stallSpeed(a)); p.throttle = clamp(.75 + (want - a.tas) * .09, .1, 1.1); p.airbrake = false;
    // somebody in front, and nothing but air between them: the guns
    if (e && !p.passive) { const d = R.length(); if (d < 700 && d > 40 && R.dot(a.fwd) > d * .9) { p.track(e, dt); const tb = gunLead(a, p.mv, e.ac.pos, e.ac.vel, p.k.smart >= 2 ? p.acc : null, L); L.normalize(); let clear = true; for (let k = 1; k <= 6 && clear; k++) { S.copy(a.pos).addScaledVector(L, Math.min(d, 420) * k / 6); if (W.high(S.x, S.z) > S.y - 9) clear = false; }
        if (clear && L.dot(p.aim) > .93) { p.aim.lerp(L, .8).normalize(); p.shake(p.aim, p.k.wobble); const err = Math.acos(clamp(a.fwd.dot(L), -1, 1)); p.fire = tb > 0 && d < Math.max(p.k.range, 350) && err < Math.atan2(4, d) * p.k.cone + .006; p.throttle = clamp(1.05 - (e.ac.vel.length() < a.vel.length() ? (a.vel.length() - e.ac.vel.length() - clamp((d - 150) * .2, -8, 50)) * .035 : 0), .15, 1.1); } } }
    if (a.ias < 1.25 * stallSpeed(a) && p.aim.y > 0) { p.aim.y = 0; p.aim.normalize(); }
    p.agl = a.pos.y - W.high(a.pos.x, a.pos.z); p.detour = null; p.pullT = 0; return true;
  }
}
