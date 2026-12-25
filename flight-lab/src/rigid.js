// Rigid bodies for everything a blast can throw about: parked aircraft, deck plates, gun mounts. Pure numbers, no drawing.
// All coordinates are ship axes (x starboard, y up, z aft), so a listing ship simply tilts gravity and things slide off by themselves.
// env: solid(x, y, z, hit) -> true with hit = { x, y, z (normal), d (depth) }; sea(x, y, z) -> depth under water; g, wind, flow = vectors in ship axes
import { Vector3, Quaternion } from 'three';
export class Body {
  constructor({ m, k, pts, caps = [], faces = [], cda = 2, mu = .5, bounce = .15, r }) {
    this.p = new Vector3(); this.q = new Quaternion(); this.v = new Vector3(); this.w = new Vector3(); this.m = m; this.im = 1 / m; this.ii = k.map(a => 1 / (m * a * a)); this.pts = pts; this.caps = caps; this.faces = faces; this.cda = cda; this.mu = mu; this.bounce = bounce;
    this.r = r ?? Math.max(...pts.map(a => Math.hypot(...a))); this.awake = false; this.still = 0; this.wet = 0; this.hit = 0; this.gone = false; this.R = new Float64Array(9); this.pose();
  }
  pose() { const { x, y, z, w } = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y); }
  arm(a, o) { const R = this.R; o[0] = R[0] * a[0] + R[1] * a[1] + R[2] * a[2]; o[1] = R[3] * a[0] + R[4] * a[1] + R[5] * a[2]; o[2] = R[6] * a[0] + R[7] * a[1] + R[8] * a[2]; return o; } // body axes -> ship axes
  spin(x, y, z, o) { const R = this.R, i = this.ii, a = (R[0] * x + R[3] * y + R[6] * z) * i[0], b = (R[1] * x + R[4] * y + R[7] * z) * i[1], c = (R[2] * x + R[5] * y + R[8] * z) * i[2]; o[0] = R[0] * a + R[1] * b + R[2] * c; o[1] = R[3] * a + R[4] * b + R[5] * c; o[2] = R[6] * a + R[7] * b + R[8] * c; return o; } // inverse inertia times a vector
  push(jx, jy, jz, r) { const s = this.spin(r[1] * jz - r[2] * jy, r[2] * jx - r[0] * jz, r[0] * jy - r[1] * jx, T0); this.v.x += jx * this.im; this.v.y += jy * this.im; this.v.z += jz * this.im; this.w.x += s[0]; this.w.y += s[1]; this.w.z += s[2]; }
  soft(nx, ny, nz, r) { const s = this.spin(r[1] * nz - r[2] * ny, r[2] * nx - r[0] * nz, r[0] * ny - r[1] * nx, T1); return this.im + nx * (s[1] * r[2] - s[2] * r[1]) + ny * (s[2] * r[0] - s[0] * r[2]) + nz * (s[0] * r[1] - s[1] * r[0]); } // inverse mass felt at r along n
  wake() { if (!this.gone) { this.awake = true; this.still = 0; } }
}
const T0 = [0, 0, 0], T1 = [0, 0, 0], T2 = [0, 0, 0], hit = { x: 0, y: 0, z: 0, d: 0 }, dq = new Quaternion();
const CON = Array.from({ length: 24 }, () => ({ r: [0, 0, 0], n: [0, 0, 0], d: 0, vn: 0, jn: 0, jt: [0, 0, 0], im: 0 }));

function move(b, env, dt) {
  const v = b.v, w = b.w, g = env.g; let rx = v.x - env.wind.x, ry = v.y - env.wind.y, rz = v.z - env.wind.z; const s = Math.hypot(rx, ry, rz), k = Math.min(.5 * 1.22 * b.cda * s * b.im * dt, .2);
  v.x += g.x * dt - rx * k; v.y += g.y * dt - ry * k; v.z += g.z * dt - rz * k; const ws = Math.hypot(w.x, w.y, w.z), damp = Math.max(0, 1 - (.12 + .02 * ws) * dt); w.multiplyScalar(ws > 14 ? 14 / ws * damp : damp);
  b.p.addScaledVector(v, dt); dq.set(w.x * dt / 2, w.y * dt / 2, w.z * dt / 2, 0).multiply(b.q); b.q.set(b.q.x + dq.x, b.q.y + dq.y, b.q.z + dq.z, b.q.w + dq.w).normalize(); b.pose();
  let n = 0, under = 0; for (const a of b.pts) { const r = b.arm(a, T2), x = b.p.x + r[0], y = b.p.y + r[1], z = b.p.z + r[2], dep = env.sea(x, y, z); if (dep > 0) under++; if (n < 24 && env.solid(x, y, z, hit)) { const c = CON[n++]; c.r[0] = r[0]; c.r[1] = r[1]; c.r[2] = r[2]; c.n[0] = hit.x; c.n[1] = hit.y; c.n[2] = hit.z; c.d = hit.d; c.jn = 0; c.jt[0] = c.jt[1] = c.jt[2] = 0; c.im = b.soft(hit.x, hit.y, hit.z, r); c.vn = (v.x + w.y * r[2] - w.z * r[1]) * hit.x + (v.y + w.z * r[0] - w.x * r[2]) * hit.y + (v.z + w.x * r[1] - w.y * r[0]) * hit.z; } }
  if (under) { const f = under / b.pts.length, up = f * Math.max(.45, 1.25 - b.wet * .10); if (!b.wet) b.splash = Math.hypot(v.x, v.y, v.z); b.wet += dt; const d = Math.min(1, 2.4 * f * dt); v.x += (env.flow.x - v.x) * d - g.x * up * dt; v.y += (env.flow.y - v.y) * d - g.y * up * dt; v.z += (env.flow.z - v.z) * d - g.z * up * dt; w.multiplyScalar(1 - d); }
  let peak = 0; for (let it = 0; it < 4 && n; it++) for (let i = 0; i < n; i++) { const c = CON[i], r = c.r, N = c.n, ux = v.x + w.y * r[2] - w.z * r[1], uy = v.y + w.z * r[0] - w.x * r[2], uz = v.z + w.x * r[1] - w.y * r[0], vn = ux * N[0] + uy * N[1] + uz * N[2];
    const goal = c.vn < -1.2 ? -b.bounce * c.vn : 0, was = c.jn; c.jn = Math.max(0, was + (goal - vn) / c.im); const dj = c.jn - was; b.push(N[0] * dj, N[1] * dj, N[2] * dj, r); if (c.jn * b.im > peak && c.vn < -1.2) peak = c.jn * b.im;
    const tx = ux - N[0] * vn, ty = uy - N[1] * vn, tz = uz - N[2] * vn, tl = Math.hypot(tx, ty, tz); if (tl > 1e-4) { const e = b.soft(tx / tl, ty / tl, tz / tl, r), jt = c.jt, a = jt[0] - tx / e, d = jt[1] - ty / e, f = jt[2] - tz / e, l = Math.hypot(a, d, f), m = l > b.mu * c.jn ? b.mu * c.jn / l : 1, X = a * m - jt[0], Y = d * m - jt[1], Z = f * m - jt[2]; jt[0] += X; jt[1] += Y; jt[2] += Z; b.push(X, Y, Z, r); } }
  if (n) { let mx = 0, my = 0, mz = 0; for (let i = 0; i < n; i++) { const c = CON[i], N = c.n, need = Math.min(c.d - .02, .6) * .3 - (mx * N[0] + my * N[1] + mz * N[2]); if (need > 0) { mx += N[0] * need; my += N[1] * need; mz += N[2] * need; } } b.p.x += mx; b.p.y += my; b.p.z += mz; }
  b.hit = Math.max(b.hit, peak); const slow = v.lengthSq() + w.lengthSq() * 2 < .05; b.still = slow && n ? b.still + dt : 0; if (b.still > .5) { b.awake = false; v.set(0, 0, 0); w.set(0, 0, 0); }
}
// nearest points of two segments
const A0 = [0, 0, 0], A1 = [0, 0, 0], B0 = [0, 0, 0], B1 = [0, 0, 0], ra = [0, 0, 0], rb = [0, 0, 0];
function touch(a, b) { // capsules against capsules, one contact per pair
  for (const ca of a.caps) { a.arm(ca.a, A0); a.arm(ca.b, A1); for (const cb of b.caps) { b.arm(cb.a, B0); b.arm(cb.b, B1);
    const px = a.p.x + A0[0], py = a.p.y + A0[1], pz = a.p.z + A0[2], ox = b.p.x + B0[0], oy = b.p.y + B0[1], oz = b.p.z + B0[2], dx = A1[0] - A0[0], dy = A1[1] - A0[1], dz = A1[2] - A0[2], ex = B1[0] - B0[0], ey = B1[1] - B0[1], ez = B1[2] - B0[2], wx = px - ox, wy = py - oy, wz = pz - oz;
    const aa = dx * dx + dy * dy + dz * dz + 1e-9, ee = ex * ex + ey * ey + ez * ez + 1e-9, f = ex * wx + ey * wy + ez * wz, c = dx * wx + dy * wy + dz * wz, bb = dx * ex + dy * ey + dz * ez, den = aa * ee - bb * bb; let s = den > 1e-6 ? Math.min(1, Math.max(0, (bb * f - c * ee) / den)) : .5, t = (bb * s + f) / ee; if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / aa)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (bb - c) / aa)); }
    const nx = wx + dx * s - ex * t, ny = wy + dy * s - ey * t, nz = wz + dz * s - ez * t, l = Math.hypot(nx, ny, nz), R = ca.r + cb.r; if (l >= R || l < 1e-5) continue; const X = nx / l, Y = ny / l, Z = nz / l;
    ra[0] = A0[0] + dx * s; ra[1] = A0[1] + dy * s; ra[2] = A0[2] + dz * s; rb[0] = B0[0] + ex * t; rb[1] = B0[1] + ey * t; rb[2] = B0[2] + ez * t; const V = a.v, W = a.w, U = b.v, Q = b.w;
    const vn = (V.x + W.y * ra[2] - W.z * ra[1] - U.x - Q.y * rb[2] + Q.z * rb[1]) * X + (V.y + W.z * ra[0] - W.x * ra[2] - U.y - Q.z * rb[0] + Q.x * rb[2]) * Y + (V.z + W.x * ra[1] - W.y * ra[0] - U.z - Q.x * rb[1] + Q.y * rb[0]) * Z;
    if (vn < -.1) { const j = -1.15 * vn / (a.soft(X, Y, Z, ra) + b.soft(X, Y, Z, rb)); if (!b.awake && j * b.im < .35) { a.push(X * j, Y * j, Z * j, ra); } else { a.push(X * j, Y * j, Z * j, ra); b.push(-X * j, -Y * j, -Z * j, rb); b.wake(); } a.hit = Math.max(a.hit, j * a.im); b.hit = Math.max(b.hit, j * b.im); }
    const fix = Math.min(R - l, .5) * .08; a.p.x += X * fix; a.p.y += Y * fix; a.p.z += Z * fix; if (b.awake) { b.p.x -= X * fix; b.p.y -= Y * fix; b.p.z -= Z * fix; } } }
}
export function step(bodies, env, dt) { // call with a fixed dt of 1/120 s
  for (const b of bodies) if (b.awake) move(b, env, dt);
  for (let i = 0; i < bodies.length; i++) { const a = bodies[i]; if (!a.awake || !a.caps.length) continue; for (let j = 0; j < bodies.length; j++) { const b = bodies[j]; if (i === j || b.gone || !b.caps.length || (b.awake && j < i)) continue; const d = a.r + b.r; if (a.p.distanceToSquared(b.p) < d * d) touch(a, b); } }
}
// Reflected impulse of a ground burst, Pa s: a power-law fit to the usual TNT curves (EST), W in kg, d in m
export const KICK = 1.5; // game feel: 1 = the plain curve
export const impulse = (W, d) => { const c = Math.cbrt(W); return 900 * KICK * c * Math.pow(Math.max(d / c, .55), -1.35); };
const fa = [0, 0, 0];
// lift: extra share of the push that goes straight up, for bursts below the deck that vent through the hole
export function blast(bodies, c, W, shield = () => 1, lift = 0) { // pushes every face of every body; returns [body, impulse per square metre at its centre]
  const out = []; for (const b of bodies) { if (b.gone) continue; const D = b.p.distanceTo(c), i0 = impulse(W, D) * shield(b); if (i0 < 25) continue; let dv = 0;
    for (const f of b.faces) { const r = b.arm(f.at, fa), x = b.p.x + r[0] - c.x, y = b.p.y + r[1] - c.y, z = b.p.z + r[2] - c.z, d = Math.max(Math.hypot(x, y, z), .5), ux = x / d, uy = y / d, uz = z / d, R = b.R, lx = Math.abs(R[0] * ux + R[3] * uy + R[6] * uz), ly = Math.abs(R[1] * ux + R[4] * uy + R[7] * uz), lz = Math.abs(R[2] * ux + R[5] * uy + R[8] * uz);
      const j = Math.min(impulse(W, d) * shield(b) * (lx * f.area[0] + ly * f.area[1] + lz * f.area[2]), 30 * b.m / b.faces.length); b.push(ux * j, uy * j + lift * j, uz * j, r); dv += j * b.im; } if (dv > .5) b.wake(); else { b.v.set(0, 0, 0); b.w.set(0, 0, 0); } out.push([b, i0]); } return out;
}
