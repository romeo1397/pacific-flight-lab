// Aircraft against aircraft. The boxes a round is followed through (airframe.js) are also what one aircraft strikes another
// with: those that make its outside (fuselage, wings, tailplane, fin, engines). Two aircraft have collided when one such box of
// the one overlaps one of the other at some moment of the step. What follows is the damage model's business: each part that was
// struck takes a blow that grows with the square of the speed they met at and with the weight of the other aircraft.
// Pure logic, no pictures: the game, the arena of the tests and Node share it.
const SOLID = /^(fuselage|wing|stabilizer|fin|engine|warhead)$/; // kinds of box (airframe.js kindOf) that are structure on the outside. Ailerons, flaps, elevators and rudder hang on these and add a hand's breadth; the rest lies inside
export const SKIN = .12; // m: every box is taken this much larger all round. The boxes are the bare structure: no fairings, no canopy, no propeller disc
const PACE = .8, MOST = 28; // m between two looks along the way they passed each other in the step, and the most looks: 22 m at 60 pictures a second is two jets head-on
export const SLOW = 3; // m/s: below this two aircraft that touch only rub (a wingman who drifts in, two on a deck)
export const HARD = 9; // a blow of this size or more ends an aircraft whatever was struck (two of one weight at 60 m/s). EST

const SHAPE = new WeakMap(); // per set of boxes (one per type): the solid ones, each with its axes in the aircraft's frame, and how far the farthest corner is from the middle
export function shapeOf(boxes) {
  let s = SHAPE.get(boxes); if (s) return s; let r = 0;
  const solid = boxes.filter(b => SOLID.test(b.kind)).map(b => { const h = [b.h[0] + SKIN, b.h[1] + SKIN, b.h[2] + SKIN]; r = Math.max(r, Math.hypot(Math.abs(b.c[0]) + h[0], Math.abs(b.c[1]) + h[1], Math.abs(b.c[2]) + h[2]));
    return { part: b.part, kind: b.kind, c: b.c, h, r: Math.hypot(h[0], h[1], h[2]), u: [b.cos, b.sin, 0, -b.sin, b.cos, 0, 0, 0, 1] }; }); // u: the box's own x, y and z (a wing box is rolled by the dihedral)
  SHAPE.set(boxes, s = { solid, r }); return s;
}
// the three axes of an aircraft in the world, as nine numbers: right, up, back
function axes(q, m) { const { x, y, z, w } = q; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y + z * w); m[2] = 2 * (x * z - y * w); m[3] = 2 * (x * y - z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z + x * w); m[6] = 2 * (x * z + y * w); m[7] = 2 * (y * z - x * w); m[8] = 1 - 2 * (x * x + y * y); return m; }
const MA = new Float64Array(9), MB = new Float64Array(9), C = new Float64Array(9), R = new Float64Array(9), AR = new Float64Array(9), T = [0, 0, 0];
// do two boxes overlap? a: a box of A in A's frame. cb, ub: the middle and the axes of a box of B, in A's frame too. hb: its half sizes
function overlap(a, cb, ub, hb) {
  const ua = a.u, ha = a.h, dx = cb[0] - a.c[0], dy = cb[1] - a.c[1], dz = cb[2] - a.c[2];
  for (let i = 0; i < 3; i++) { T[i] = dx * ua[3 * i] + dy * ua[3 * i + 1] + dz * ua[3 * i + 2]; for (let j = 0; j < 3; j++) { const v = ua[3 * i] * ub[3 * j] + ua[3 * i + 1] * ub[3 * j + 1] + ua[3 * i + 2] * ub[3 * j + 2]; R[3 * i + j] = v; AR[3 * i + j] = Math.abs(v) + 1e-6; } }
  for (let i = 0; i < 3; i++) if (Math.abs(T[i]) > ha[i] + hb[0] * AR[3 * i] + hb[1] * AR[3 * i + 1] + hb[2] * AR[3 * i + 2]) return false;
  for (let j = 0; j < 3; j++) if (Math.abs(T[0] * R[j] + T[1] * R[3 + j] + T[2] * R[6 + j]) > ha[0] * AR[j] + ha[1] * AR[3 + j] + ha[2] * AR[6 + j] + hb[j]) return false;
  for (let i = 0; i < 3; i++) { const i1 = (i + 1) % 3, i2 = (i + 2) % 3; for (let j = 0; j < 3; j++) { const j1 = (j + 1) % 3, j2 = (j + 2) % 3; // the nine axes across one edge of each
    if (Math.abs(T[i2] * R[3 * i1 + j] - T[i1] * R[3 * i2 + j]) > ha[i1] * AR[3 * i2 + j] + ha[i2] * AR[3 * i1 + j] + hb[j1] * AR[3 * i + j2] + hb[j2] * AR[3 * i + j1]) return false; } }
  return true;
}
// Did A and B touch during the last dt seconds? Each: { boxes (PlaneDamage.boxes), pos, quat, vel } as they are at the end of it.
// They are taken to have gone straight and not to have turned in that time. Returns null, or { a, b: the parts of each that
// struck (the first to touch), p: where, in the world, v: the speed they met at, m/s }
export function touch(A, B, dt) {
  const sa = shapeOf(A.boxes), sb = shapeOf(B.boxes), dx = B.pos.x - A.pos.x, dy = B.pos.y - A.pos.y, dz = B.pos.z - A.pos.z, vx = (B.vel.x - A.vel.x) * dt, vy = (B.vel.y - A.vel.y) * dt, vz = (B.vel.z - A.vel.z) * dt;
  const way = Math.hypot(vx, vy, vz), reach = sa.r + sb.r, k = way > 1e-9 ? Math.min(1, Math.max(0, (dx * vx + dy * vy + dz * vz) / (way * way))) : 0; // k: how far back along the step B was nearest to A
  if ((dx - vx * k) ** 2 + (dy - vy * k) ** 2 + (dz - vz * k) ** 2 > reach * reach) return null;
  axes(A.quat, MA); axes(B.quat, MB); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[3 * i + j] = MA[3 * i] * MB[3 * j] + MA[3 * i + 1] * MB[3 * j + 1] + MA[3 * i + 2] * MB[3 * j + 2]; // C: B's axes as A sees them
  const nb = sb.solid.length, cb = sb._c ??= new Float64Array(nb * 3), ub = sb._u ??= new Float64Array(nb * 9), mid = [0, 0, 0], ax = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let n = 0; n < nb; n++) { const b = sb.solid[n]; for (let i = 0; i < 3; i++) { cb[3 * n + i] = C[3 * i] * b.c[0] + C[3 * i + 1] * b.c[1] + C[3 * i + 2] * b.c[2]; for (let j = 0; j < 3; j++) ub[9 * n + 3 * j + i] = C[3 * i] * b.u[3 * j] + C[3 * i + 1] * b.u[3 * j + 1] + C[3 * i + 2] * b.u[3 * j + 2]; } }
  const steps = Math.min(MOST, Math.max(1, Math.ceil(way / PACE))), pa = new Set(), pb = new Set(); let at = null, small = 1e9;
  for (let s = steps; s >= 0 && !at; s--) { const f = s / steps, wx = dx - vx * f, wy = dy - vy * f, wz = dz - vz * f, tx = wx * MA[0] + wy * MA[1] + wz * MA[2], ty = wx * MA[3] + wy * MA[4] + wz * MA[5], tz = wx * MA[6] + wy * MA[7] + wz * MA[8]; // where B was, f of the step ago, as A sees it
    if (tx * tx + ty * ty + tz * tz > reach * reach) continue;
    for (let n = 0; n < nb; n++) { const b = sb.solid[n]; mid[0] = cb[3 * n] + tx; mid[1] = cb[3 * n + 1] + ty; mid[2] = cb[3 * n + 2] + tz; let set = false;
      for (const a of sa.solid) { const ex = mid[0] - a.c[0], ey = mid[1] - a.c[1], ez = mid[2] - a.c[2], rr = a.r + b.r; if (ex * ex + ey * ey + ez * ez > rr * rr) continue;
        if (!set) { for (let i = 0; i < 9; i++) ax[i] = ub[9 * n + i]; set = true; } if (!overlap(a, mid, ax, b.h)) continue;
        pa.add(a.part); pb.add(b.part); const sm = Math.min(a.r, b.r); if (sm < small) { small = sm; const c = a.r < b.r ? a.c : mid; at = { x: A.pos.x + c[0] * MA[0] + c[1] * MA[3] + c[2] * MA[6], y: A.pos.y + c[0] * MA[1] + c[1] * MA[4] + c[2] * MA[7], z: A.pos.z + c[0] * MA[2] + c[1] * MA[5] + c[2] * MA[8] }; } } } } // where: the middle of the smallest box that struck
  return at ? { a: [...pa], b: [...pb], p: at, v: way / Math.max(dt, 1e-6) } : null;
}
// The size of the blow one aircraft takes: 1 = two of one weight meeting at 20 m/s, which is what a cannon shell and a bit does to
// the part it bursts on. The lighter aircraft takes more of it. EST: no measurement, set so that a touch of the wings at walking
// pace dents, at 70 km/h a spar may go, and above 200 km/h nothing is left to fly
export const blow = (v, mine, his) => (v / 20) ** 2 * 2 * his / (mine + his);
// What a blow of size e does to an aircraft (hurt: its PlaneDamage) whose `parts` were struck. A wing box that is struck takes its
// spar with it; a blow of HARD or more is the end of it: the wing that was struck comes off, or the tail, or it breaks up.
// Returns the parts that took it
export function crush(hurt, parts, e) {
  if (hurt.dead || !(e > 0)) return [];
  for (const k of parts) { if (!hurt.has(k)) continue; hurt.wound(e, k); const m = /^wing_(left|right)_(\w+)$/.exec(k); if (m && !hurt.dead && hurt.has(`spar_${m[1]}_${m[2]}`)) hurt.wound(e, `spar_${m[1]}_${m[2]}`); if (hurt.dead) return parts; }
  if (e >= HARD) { const w = parts.find(k => /^wing_(left|right)/.test(k)), side = w?.includes('left') ? 'left' : 'right';
    if (w) hurt.kill(`${side === 'left' ? 'Left' : 'Right'} wing lost`, side); else if (parts.some(k => /^(fuselage_tail|fuselage_rear|stabilizer|fin)/.test(k))) hurt.kill('Tail lost', 'tail'); else hurt.kill('Broke up in the air', 'all'); }
  return parts;
}
