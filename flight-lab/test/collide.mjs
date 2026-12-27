// Aircraft against aircraft (src/collide.js): do they touch when they should, never when they should not, and what does it do to them?  node test/collide.mjs
import { Vector3, Quaternion } from 'three';
import { AIRCRAFT, modelOf } from '../src/aircraft.js';
import { PlaneDamage } from '../src/damage.js';
import { touch, blow, crush, shapeOf, HARD, SKIN } from '../src/collide.js';
import { rng, Arena } from './arena.mjs';

let bad = 0; const check = (n, ok, s = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${n.padEnd(58)} ${s}`); };
const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), BACK = new Vector3(0, 0, 1);
// an aircraft at p, heading h degrees (0 = towards -z), nose up by `pitch` and rolled by `bank` degrees, going v m/s the way its nose points
function plane(id, p, h = 0, v = 100, pitch = 0, bank = 0, rnd) {
  const quat = new Quaternion().setFromAxisAngle(UP, -h * Math.PI / 180).multiply(new Quaternion().setFromAxisAngle(RIGHT, pitch * Math.PI / 180)).multiply(new Quaternion().setFromAxisAngle(BACK, -bank * Math.PI / 180));
  const hurt = new PlaneDamage(modelOf(id), rnd); return { id, hurt, boxes: hurt.boxes, pos: new Vector3(...p), quat, vel: new Vector3(0, 0, -1).applyQuaternion(quat).multiplyScalar(v), mass: AIRCRAFT[id].mass };
}
// let them fly for `sec` seconds in steps of dt and say whether they ever touched (as the game looks: once a step, at the end of it)
function pass(A, B, sec, dt) { for (let t = 0; t < sec; t += dt) { A.pos.addScaledVector(A.vel, dt); B.pos.addScaledVector(B.vel, dt); const hit = touch(A, B, dt); if (hit) return hit; } return null; }
const meet = (idA, idB, off, v = 100, dt = 1 / 60, phase = 0) => pass(plane(idA, [0, 1000, 300 + phase], 0, v), plane(idB, [off[0], 1000 + off[1], -300], 180, v), 600 / v / 2 + 1, dt); // nose to nose, B to the right of A and above it by `off`

console.log('Two Zeros nose to nose (span 12 m)');
{ const h = meet('a6m2', 'a6m2', [0, 0]); check('dead ahead: they collide', !!h, h ? `${h.a.join(',')} | ${h.b.join(',')} at ${h.v.toFixed(0)} m/s` : '');
  check('  and the speed is the speed they closed at', h && Math.abs(h.v - 200) < 1);
  const w = meet('a6m2', 'a6m2', [10.5, 0]); check('10.5 m to the side: the wing tips touch', !!w && w.a.every(k => /wing_right_outer/.test(k)) && w.b.every(k => /wing_right_outer/.test(k)), w ? `${w.a} | ${w.b}` : ''); // each has the other on its right
  check('12.5 m to the side: they pass', !meet('a6m2', 'a6m2', [12.5, 0]));
  const f = meet('a6m2', 'a6m2', [0, 1.9]); check('1.9 m above: the upper one takes the fin off the lower', !!f && f.a.includes('fin'), f ? `${f.a} | ${f.b}` : '');
  check('3 m above: they pass', !meet('a6m2', 'a6m2', [0, 3])); }

console.log('Nothing slips through between two looks');
{ let miss = 0, n = 0; const r = rng(7);
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) for (const v of [60, 150, 250, 350]) for (let i = 0; i < 40; i++) { n++; if (!meet(r() < .5 ? 'a6m2' : 'f14a', r() < .5 ? 'f4f3' : 'mig21', [(r() - .5) * 6, (r() - .5) * .8], v, dt, r() * 30)) miss++; }
  check('head-on within 3 m, 120 to 700 m/s closing, 30 to 144 Hz', miss === 0, `${n - miss}/${n}`);
  miss = 0; n = 0; for (const dt of [1 / 30, 1 / 60]) for (const v of [80, 160]) for (let i = 0; i < 40; i++) { n++; const d = v * .5 + r() * 3, A = plane('f6f3', [0, 1000, d], 0, v), B = plane('a6m5', [d + (r() - .5) * 4, 1000 + (r() - .5), 0], 270, v); if (!pass(A, B, 1.2, dt)) miss++; } // B comes from the right at the same height, and both are at the crossing at the same time, give or take 2 m
  check('crossing at right angles at the same height', miss === 0, `${n - miss}/${n}`);
  miss = 0; n = 0; for (const dt of [1 / 30, 1 / 60]) for (const v of [100, 200]) for (let i = 0; i < 40; i++) { n++; const x = 1 + r() * 4, A = plane('b17f', [0, 1000, 0], 0, 80), B = plane('a6m2', [x, 1000 + v * .5, -80 * .5 + (r() - .5) * 2], 0, v, -90); if (!pass(A, B, 1, dt)) miss++; } // straight down through her wing
  check('a dive straight through a wing', miss === 0, `${n - miss}/${n}`); }

console.log('And nothing touches that is not there');
{ const r = rng(3); let hits = 0, n = 0; for (let i = 0; i < 4000; i++) { n++; const A = plane('b29', [0, 1000, 0], r() * 360, 120, (r() - .5) * 40, (r() - .5) * 120), B = plane('f4u1d', [0, 1000, 0], r() * 360, 150, (r() - .5) * 60, (r() - .5) * 180);
    const d = new Vector3().randomDirection().multiplyScalar(shapeOf(A.boxes).r + shapeOf(B.boxes).r + .5 + r() * 40); B.pos.copy(d); B.vel.copy(A.vel); if (touch(A, B, 1 / 60)) hits++; } // flying together, farther apart than their longest reach
  check('two aircraft farther apart than they are long', hits === 0, `${hits}/${n}`);
  const A = plane('a6m2', [0, 1000, 0], 0, 100), B = plane('a6m2', [14, 1000, 4], 0, 100); check('a wingman 14 m out and 4 m back', !pass(A, B, 5, 1 / 60));
  const C = plane('b17f', [0, 1000, 0], 0, 80), E = plane('a6m2', [0, 1004, -2], 0, 80); check('a fighter 4 m over a bomber\'s back', !pass(C, E, 3, 1 / 60));
  const F = plane('b17f', [0, 1000, 0], 0, 80), H = plane('a6m2', [0, 1001.2, 2], 0, 80); const t = pass(F, H, 1, 1 / 60); check('and one that sits down on it', !!t && t.a.some(k => /fuselage/.test(k)), t ? `${t.a} | ${t.b}` : ''); }

console.log('Every type has a shape');
{ let ok = true, text = []; for (const id in AIRCRAFT) { const s = AIRCRAFT[id], sh = shapeOf(new PlaneDamage(modelOf(id)).boxes), want = Math.hypot(s.span / 2, s.length * .75); if (sh.solid.length < 8 || sh.r > want + 2 || sh.r < s.span / 2 - .6) { ok = false; text.push(`${id}: ${sh.solid.length} boxes, reach ${sh.r.toFixed(1)} m, span ${s.span}`); } }
  check(`${Object.keys(AIRCRAFT).length} types: eight boxes or more, and a reach that fits the span`, ok, text.join('; ')); }

console.log('What it does to them');
{ const r = rng(11), run = (idA, idB, v, parts, N = 200) => { let dead = 0; for (let i = 0; i < N; i++) { const h = new PlaneDamage(modelOf(idA), r); crush(h, parts, blow(v, AIRCRAFT[idA].mass, AIRCRAFT[idB].mass)); if (h.dead) dead++; } return dead / N; };
  check('blow: two of one weight at 20 m/s is 1', Math.abs(blow(20, 2500, 2500) - 1) < 1e-9); check('blow: the lighter takes more', blow(100, 2400, 50000) > 10 * blow(100, 50000, 2400));
  check('60 m/s and more between two of one weight is the end, whatever was struck', blow(60, 3000, 3000) >= HARD && [['fin'], ['engine'], ['wing_left_outer'], ['stabilizer_right'], ['fuselage_front']].every(p => run('f6f3', 'f6f3', 62, p) === 1));
  const tip = run('a6m2', 'a6m2', 3, ['wing_left_outer']), kiss = new PlaneDamage('a6m2', r); crush(kiss, ['wing_left_outer'], blow(3, 2400, 2400)); check('wing tips at 3 m/s: a dent', tip === 0 && kiss.parts.wing_left_outer > .95, `tip ${kiss.parts.wing_left_outer.toFixed(3)}`);
  const z20 = run('a6m2', 'f6f3', 20, ['wing_left_mid']), h20 = run('f6f3', 'a6m2', 20, ['wing_left_mid']); check('wings at 20 m/s: the Zero loses its wing more often than the Hellcat', z20 > h20 && z20 > .6, `Zero ${(z20 * 100).toFixed(0)}%, Hellcat ${(h20 * 100).toFixed(0)}%`);
  const z = run('a6m2', 'b29', 150, ['engine']), b = run('b29', 'a6m2', 150, ['wing_right_mid']), bf = run('b29', 'a6m2', 150, ['fuselage_rear']); check('a Zero into a B-29 at 150 m/s: the Zero always, the B-29 by where', z === 1 && b > .5 && bf < b, `Zero ${(z * 100).toFixed(0)}%, B-29 wing ${(b * 100).toFixed(0)}%, fuselage ${(bf * 100).toFixed(0)}%`);
  const why = new PlaneDamage('f4f3', r); crush(why, ['wing_right_inner'], 20); check('the wing that was struck is the wing that comes off', why.dead === 'Right wing lost' && why.lost === 'right', why.dead);
  const tail = new PlaneDamage('f4f3', r); crush(tail, ['fin', 'stabilizer_left'], 20); check('struck on the tail: the tail', tail.lost === 'tail', tail.dead); }

console.log('The AI pilots look out for each other (ai.js traffic)');
{ const duel = (idA, lvA, idB, lvB, seed, blind) => { const w = new Arena({ seed }), r = w.rnd, h = 1200 + 800 * r(), b = r() * 6.28, d = 2400 + 1200 * r(), A = w.add(idA, lvA, [0, h, 0], 360 * r(), 380), B = w.add(idB, lvB, [Math.sin(b) * d, h + 300 * (r() - .5), -Math.cos(b) * d], 360 * r(), 380, 0, 'Red');
    if (blind) A.ai.traffic = B.ai.traffic = () => 0; w.run(200, () => A.dead || B.dead); return w.bumps.length; }, sets = [['a6m2', 'regular', 'f4f3', 'regular'], ['a6m2', 'ace', 'f4f3', 'ace'], ['f6f3', 'veteran', 'a6m5', 'veteran'], ['a6m2', 'rookie', 'f4f3', 'rookie']];
  let blind = 0, looking = 0, n = 0; for (const s of sets) for (let seed = 1; seed <= 16; seed++) { n++; blind += duel(...s, seed, true); looking += duel(...s, seed, false); }
  check('two fighters that meet: none collide', looking === 0, `${looking} collisions in ${n} fights; ${blind} when neither looks out`);
  const head = (seed, off, blind) => { const w = new Arena({ seed }), A = w.add('f6f3', 'veteran', [0, 1500, 0], 0, 420), B = w.add('a6m5', 'veteran', [off, 1500, -2600], 180, 420, 0); if (blind) A.ai.traffic = B.ai.traffic = () => 0; w.run(14, () => A.dead || B.dead); return w.bumps.length; }; // each has the other dead ahead and goes for him
  let hit = 0, miss = 0, m = 0; for (let seed = 1; seed <= 8; seed++) for (const off of [0, 4, 9]) { m++; hit += head(seed, off, true); miss += head(seed, off, false); }
  check('nose to nose, each going for the other: they go round', miss === 0, `${miss} of ${m} collide; ${hit} of ${m} when neither looks out`); }

console.log('And what it costs');
{ const r = rng(5), far = [], near = []; for (let i = 0; i < 400; i++) { far.push([plane('a6m2', [r() * 4000, 1000, r() * 4000], r() * 360), plane('f4f3', [r() * 4000, 1000, r() * 4000], r() * 360)]); near.push([plane('b17f', [0, 1000, 0], r() * 360, 80, 0, 20), plane('a6m2', [(r() - .5) * 20, 1000 + (r() - .5) * 4, (r() - .5) * 20], r() * 360, 150)]); }
  let t0 = performance.now(); for (let k = 0; k < 250; k++) for (const [A, B] of far) touch(A, B, 1 / 60); const tf = (performance.now() - t0) * 1e3 / 1e5;
  t0 = performance.now(); let n = 0; for (let k = 0; k < 5; k++) for (const [A, B] of near) if (touch(A, B, 1 / 60)) n++; const tn = (performance.now() - t0) / 2000;
  check('a pair far apart', tf < 2, `${tf.toFixed(2)} microseconds`); check('a pair in each other\'s reach', tn < .05, `${tn.toFixed(4)} ms, ${n / 5 | 0} of 400 touching`);
  check('forty aircraft: every pair, every picture', tf * 780 / 1000 < .5, `${(tf * 780 / 1000).toFixed(2)} ms`); }
console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exit(bad ? 1 : 0);
