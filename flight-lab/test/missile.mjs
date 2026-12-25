// node test/missile.mjs: the heat-seeking missile and the flares against a target that flies a set figure. No game, no drawing.
import { Vector3 } from 'three';
import { MISSILES, Missile, Flares, lockOn, heatOf, harm } from '../src/missile.js';

let bad = 0; const check = (what, ok, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what.padEnd(64)} ${note}`); if (!ok) bad++; };
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const DT = 1 / 120;
// a target: starts at p flying along heading h (degrees: 0 = north = -z) at v m/s, turns at `g` (level turn) from `from` seconds on, throttle and burner as given
const target = (p, h, v, o = {}) => { const r = h * Math.PI / 180, u = { ac: { pos: new Vector3(...p), vel: new Vector3(Math.sin(r) * v, 0, -Math.cos(r) * v), fwd: new Vector3(Math.sin(r), 0, -Math.cos(r)), ctl: { throttle: o.throttle ?? 1 }, engine: 1, burner: !!o.burner }, t: 0 };
  u.step = dt => { u.t += dt; const a = u.ac; if (o.g && u.t >= (o.from ?? 0)) { const w = Math.sqrt(Math.max(o.g * o.g - 1, 0)) * 9.81 / v * (o.left ? -1 : 1) * dt, c = Math.cos(w), s = Math.sin(w), x = a.vel.x, z = a.vel.z; a.vel.x = x * c - z * s; a.vel.z = x * s + z * c; a.fwd.copy(a.vel).normalize(); }
    if (o.idleAt != null && u.t >= o.idleAt) { a.ctl.throttle = 0; a.burner = false; } a.pos.addScaledVector(a.vel, dt); }; return u; };
// one shot from the origin at 3000 m, flying north at 250 m/s. flare: { every, from, n } seconds. Returns { hit, miss, t, why, on }
const shot = (spec, tg, o = {}) => { const fl = new Flares(), p = new Vector3(0, 3000, 0), v = new Vector3(0, 0, -250), dir = new Vector3(0, 0, -1), m = new Missile(spec, p, v, dir, o.blind ? null : tg, 'me', rng(o.seed ?? 1)); let next = o.flare?.from ?? 1e9, left = o.flare?.n ?? 0;
  for (let t = 0; t < 40; t += DT) { tg.step(DT); if (t >= next && left > 0) { fl.pop(tg.ac.pos, tg.ac.vel, tg); next += o.flare.every; left--; } fl.step(DT); const r = m.step(DT, fl); if (r) return { hit: !!r.hit, miss: r.miss ?? null, t: +m.t.toFixed(1), why: r.gone ?? 'fuze', on: m.on }; } return { hit: false, t: 40, why: 'time' }; };
const many = (n, f) => { let h = 0; for (let i = 0; i < n; i++) if (f(i + 1).hit) h++; return h; };

for (const [k, s] of Object.entries(MISSILES)) {
  console.log(`\n${s.name}`);
  const tail = () => target([0, 3000, -1800], 0, 240);
  let r = shot(s, tail()); check('hits a target flying straight away, 1.8 km ahead', r.hit, `${r.why} after ${r.t} s, ${r.miss?.toFixed(1) ?? '-'} m`);
  r = shot(s, target([300, 3100, -1500], 60, 230, { g: 5, from: 1 })); check('hits a target that turns at 5 g', r.hit, `${r.why} after ${r.t} s`);
  r = shot(s, target([0, 3000, -1200], 0, 240, { g: 8.5, from: 1.2, idleAt: 1.2 })); check('a target at 8.5 g is flown at, hit or near miss', r.hit || r.why === 'missed', `${r.why} after ${r.t} s`);
  r = shot(s, tail(), { blind: true }); check('fired without a lock it hits nothing', !r.hit, r.why);
  const plain = many(30, i => shot(s, target([0, 3000, -2200], 0, 240, { g: 6, from: 2 }), { seed: i }));
  const fooled = many(30, i => shot(s, target([0, 3000, -2200], 0, 240, { g: 6, from: 2, idleAt: 1.5 }), { seed: i, flare: { from: 1.5, every: .35, n: 8 } }));
  const burner = many(30, i => shot(s, target([0, 3000, -2200], 0, 240, { g: 6, from: 2, burner: true }), { seed: i, flare: { from: 1.5, every: .35, n: 8 } }));
  const late = many(30, i => shot(s, target([0, 3000, -2200], 0, 240, { g: 6, from: 2 }), { seed: i, flare: { from: 5.2, every: .35, n: 2 } }));
  check('without flares most shots hit', plain >= 24, `${plain} of 30`);
  check('flares, throttle back and a turn defeat most shots', fooled <= 9, `${fooled} of 30 hit`);
  check('flares with the afterburner lit work worse than with the throttle back', burner > fooled, `${burner} of 30 hit against ${fooled}`);
  check('two flares let go at the last moment save few', late > fooled, `${late} of 30 hit against ${fooled}`);
  // the lock before launch
  const me = { pos: new Vector3(0, 3000, 0), fwd: new Vector3(0, 0, -1) }, U = (p, h, o) => target(p, h, 240, o);
  check('a tail 2 km ahead gives a lock', !!lockOn(s, me, [U([0, 3000, -2000], 0)]));
  check('nothing 30 degrees off the nose', !lockOn(s, me, [U([1200, 3000, -1600], 0)]));
  check('a tail too far away gives none', !lockOn(s, me, [U([0, 3000, -s.range * 1.3], 0)]));
  const far = s.range * .85; check('head-on it locks only closer than from behind', !!lockOn(s, me, [U([0, 3000, -far], 0)]) && !lockOn(s, me, [U([0, 3000, -far], 180)]));
  check('an afterburner is seen from farther', !lockOn(s, me, [U([0, 3000, -s.range * 1.3], 0)]) && !!lockOn(s, me, [U([0, 3000, -s.range * 1.3], 0, { burner: true })]));
  const two = [U([0, 3000, -2500], 0), U([100, 3000, -1200], 0)]; check('of two it takes the better one', lockOn(s, me, two)?.u === two[1]);
  check('the warhead: beside it destroyed, at twice the fuze distance unharmed', harm(s, 1) === 1 && harm(s, s.fuze * 2) === 0 && harm(s, s.fuze) > 0 && harm(s, s.fuze) < 1, `${harm(s, s.fuze).toFixed(2)} at the fuze distance`);
}
const los = new Vector3(0, 0, -1), ac = (fx, fz, throttle, burner) => ({ fwd: new Vector3(fx, 0, fz), ctl: { throttle }, engine: 1, burner });
console.log('\nheat'); check('tail hotter than nose, throttle hotter than idle, burner hottest', heatOf(ac(0, -1, 1), los) > heatOf(ac(0, 1, 1), los) && heatOf(ac(0, -1, 1), los) > heatOf(ac(0, -1, 0), los) && heatOf(ac(0, -1, 1, true), los) > heatOf(ac(0, -1, 1), los));
console.log(bad ? `\n${bad} check(s) failed` : '\nall missile checks passed'); process.exit(bad ? 1 : 0);
