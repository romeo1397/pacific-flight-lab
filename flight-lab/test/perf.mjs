// Compares the flight model with the published performance figures, and measures how the mouse aim responds.
import { Vector3 } from 'three';
import { AIRCRAFT } from '../src/aircraft.js';
import { Aircraft, atmosphere, G, clamp } from '../src/fm.js';
import { Instructor, TUNING } from '../src/instructor.js';
const dt = 1 / 240, D = 180 / Math.PI; let bad = 0;
const make = (id, h, kmh, thr = 1.1) => { const a = new Aircraft(AIRCRAFT[id]); a.ctl.throttle = thr; a.engine = thr; a.spawn(new Vector3(0, h, 0), 0, kmh); return { a, i: new Instructor() }; };
const dir = (yaw, pitch) => new Vector3(Math.sin(yaw / D) * Math.cos(pitch / D), Math.sin(pitch / D), -Math.cos(yaw / D) * Math.cos(pitch / D));
const row = (n, got, want, tol, unit) => { const ok = Math.abs(got / want - 1) <= tol; if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${n.padEnd(26)} ${got.toFixed(1).padStart(7)} ${unit.padEnd(6)} target ${want}`); };
const info = (n, s) => console.log(`       ${n.padEnd(26)} ${s}`);
const check = (n, ok, s) => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${n.padEnd(26)} ${s}`); };
function level(id, h) { const { a, i } = make(id, h, AIRCRAFT[id].vmax * 0.85); // start on the fast side of the power curve
  let mean = 0; for (let t = 0; t < 200; t += dt) { mean += (a.alpha * D - mean) * dt / 3; i.update(a, dir(0, mean + clamp((h - a.pos.y) * 0.02 - a.vel.y * 0.15, -4, 4)), null, dt); a.step(dt); } return a.tas * 3.6; }
function climb(id) { let best = 0, at = 0; for (let v = 170; v <= 300; v += 15) { const { a, i } = make(id, 50, v); let pit = 10, y0 = 0, s = 0; for (let t = 0; t < 40; t += dt) { pit = clamp(pit + (a.ias * 3.6 - v) * 0.02 * dt * 8, -5, 35); i.update(a, dir(0, pit + (a.ias * 3.6 - v) * 0.25), null, dt); a.step(dt); if (t > 25) { s ||= t; y0 ||= a.pos.y; } } const r = (a.pos.y - y0) / (40 - s); if (r > best) { best = r; at = v; } } return [best, at]; }
function turn(id, flap = 0) { const { a, i } = make(id, 500, 330); a.ctl.flap = flap; let head = 0, last = null, t0 = 0, t, h0 = 0, out = null, v = 0, n = 0; for (t = 0; t < 120; t += dt) { const yaw = Math.atan2(a.fwd.x, -a.fwd.z) * D; i.update(a, dir(yaw + 75, clamp((500 - a.pos.y) * 0.06 - a.vel.y * 0.15, -20, 20)), null, dt); a.step(dt); const hd = Math.atan2(a.vel.x, -a.vel.z) * D; if (last !== null) head += ((hd - last + 540) % 360) - 180; last = hd; if (t > 45 && !t0) { t0 = t; h0 = head; } if (t0) { v += a.ias; n++; if (head - h0 >= 360) { out = t - t0; break; } } } return [out ?? NaN, v / n * 3.6]; }
function roll(id, kmh) { let sum = 0; for (const sgn of [1, -1]) { const { a, i } = make(id, 1000, kmh); let m = 0; for (let t = 0; t < 1.6; t += dt) { i.update(a, a.fwd.clone(), { roll: sgn }, dt); a.step(dt); m = Math.max(m, a.p * sgn); } sum += m; } return sum / 2 * D; }
function stall(id, flap) { const { a } = make(id, 0, 200); a.flap = flap; a.sense(); let m = 0; for (let x = 0; x < 0.5; x += 0.002) { const c = a.lift(x); if (x < a.aStall + 0.05) m = Math.max(m, c); } return Math.sqrt(2 * a.spec.mass * G / (1.225 * a.spec.area * m)) * 3.6; }
function snap(id, yaw, pitch, kmh = 350) { // move the mouse by a fixed angle and hold it there
  const { a, i } = make(id, 2500, kmh, 1); for (let t = 0; t < 3; t += dt) { i.update(a, dir(0, 0), null, dt); a.step(dt); }
  const aim = dir(yaw, pitch); let reach = null, settle = 0, over = 0, tail = 0, maxA = 0;
  const zoom = pitch > 45, level0 = dir(yaw, 0); // no 1942 fighter can hold a steep climb: point back at the horizon after 9 s
  for (let t = 0; t < 25; t += dt) { if (zoom && t > 9) { aim.copy(level0); } i.update(a, aim, null, dt); a.step(dt); const e = a.fwd.angleTo(aim) * D; if (e < 1 && reach === null) reach = t; if (reach !== null && !zoom) over = Math.max(over, e); if (e > 0.6) settle = t; if (t > (zoom ? 23 : 20)) tail = Math.max(tail, e); maxA = Math.max(maxA, a.sep); }
  return { reach, settle, over, tail, bank: Math.acos(clamp(a.up.y, -1, 1)) * D, maxA };
}
export { snap };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(AIRCRAFT).filter(id => AIRCRAFT[id].power); // node test/perf.mjs [id ...]: run the types side by side to save time. Only types with an engine: the Ohka has test/ohka.mjs
if (!process.env.SWEEP) for (const id of ids) {
  const s = AIRCRAFT[id]; console.log(`\n${s.name}`);
  row('top speed at altitude', level(id, s.vmaxAlt), s.vmax, 0.03, 'km/h'); info('top speed at sea level', `${level(id, 30).toFixed(0)} km/h`);
  const [c, v] = climb(id); row(`climb (best at ${v} km/h)`, c, s.climb, 0.08, 'm/s');
  for (const [k, w] of s.roll.slice(0, 3)) row(`roll rate at ${k} km/h`, roll(id, k), w, 0.12, 'deg/s');
  info('stall clean / full flap', `${stall(id, 0).toFixed(0)} / ${stall(id, 1).toFixed(0)} km/h`);
  const [t0, v0] = turn(id), [t1, v1] = turn(id, 0.2); info('sustained 360 turn', `${t0.toFixed(1)} s at ${v0.toFixed(0)} km/h, combat flap ${t1.toFixed(1)} s at ${v1.toFixed(0)}`);
  for (const [n, y, p] of [['right 2', 2, 0], ['right 5', 5, 0], ['up 10', 0, 10], ['down 10', 0, -10], ['right 30', 30, 0], ['right 90', 90, 0], ['behind 170', 170, 0], ['down 60', 0, -60], ['up 60', 0, 60]]) {
    const r = snap(id, y, p); check(`mouse ${n} deg`, r.reach !== null && r.tail < 1.2 && r.over < 4, `reach ${r.reach?.toFixed(2)} s, settled ${r.settle.toFixed(1)} s, overshoot ${r.over.toFixed(1)}, residual ${r.tail.toFixed(2)}, bank ${r.bank.toFixed(0)}, stall ${(r.maxA * 100).toFixed(0)}%`);
  }
}
if (!process.env.SWEEP) { const { STORES } = await import('../src/weapons.js'), { WEAPONS } = await import('../src/damage.js'), carried = [...new Set(Object.values(AIRCRAFT).flatMap(s => s.loads.flatMap(l => l.items.map(([k]) => k))))], none = carried.filter(k => !STORES[k] || !['tank', 'torp', 'pod'].includes(STORES[k].type) && !WEAPONS[k]);
  console.log('stores'); check('every bomb can hurt a ship', !none.length, none.length ? `not in the ships' table (damage.js): ${none.join(' ')}` : `${carried.length} kinds carried`); }
if (!process.env.SWEEP) { console.log(bad ? `\n${bad} check(s) failed` : '\nall checks passed'); process.exit(bad ? 1 : 0); }
