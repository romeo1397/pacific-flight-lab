// The MXY-7 Ohka Model 11: a glider with three rockets and a warhead, measured against what was published about it. node test/ohka.mjs
// What is measured stands beside what the sources say; where the sources differ, all of them are printed (CREDITS.md has the links). perf.mjs does not fly it: it has no engine.
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { AIRCRAFT } from '../src/aircraft.js';
import { Aircraft, atmosphere, G, clamp } from '../src/fm.js';
import { Instructor } from '../src/instructor.js';
import { PlaneDamage } from '../src/airframe.js';
import { ShipDamage, WEAPONS } from '../src/damage.js';
import { STORES } from '../src/weapons.js';
import { MODELS } from '../src/models.js';
const dt = 1 / 240, D = 180 / Math.PI, S = AIRCRAFT.ohka; let bad = 0;
const dir = (yaw, pitch) => new Vector3(Math.sin(yaw / D) * Math.cos(pitch / D), Math.sin(pitch / D), -Math.cos(yaw / D) * Math.cos(pitch / D));
const check = (n, ok, s = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${n.padEnd(40)} ${s}`); }, info = (n, s) => console.log(`       ${n.padEnd(40)} ${s}`);
const make = (h, kmh, spec = S) => { const a = new Aircraft(spec); a.spawn(new Vector3(0, h, 0), 0, kmh); return { a, i: new Instructor() }; }, sea = () => 0, fin = a => [a.pos.x, a.pos.y, a.pos.z, a.vel.x, a.vel.y, a.vel.z, a.p, a.q, a.r, a.mass].every(Number.isFinite);
const tas = (ias, h) => ias * Math.sqrt(1.225 / atmosphere(h).rho);
// holds an indicated speed with the nose alone, as a glider pilot does: too fast, nose up
function glide(a, i, kmh, sec, each) { let pit = -6; for (let t = 0; t < sec; t += dt) { const e = a.ias * 3.6 - kmh; pit = clamp(pit + e * .012 * dt, -40, 10); i.update(a, dir(0, pit + e * .12), null, dt); a.step(dt, sea); each?.(t); if (a.crashed) break; } }
// holds a height: the nose is put where the flight path comes out level (perf.mjs does the same)
function level(a, i, h, sec, each) { let mean = a.alpha * D; for (let t = 0; t < sec; t += dt) { mean += (a.alpha * D - mean) * dt / 3; i.update(a, dir(0, mean + clamp((h - a.pos.y) * .02 - a.vel.y * .15, -4, 4)), null, dt); a.step(dt, sea); if (each?.(t) === false) break; } }

console.log(`${S.name}: ${S.mass} kg on ${S.area} m2 (${(S.mass / S.area).toFixed(0)} kg/m2; published 356.7), span ${S.span} m, aspect ratio ${(S.span ** 2 / S.area).toFixed(2)}`);
console.log('glide');
{ let best = [0, 0, 0]; const rows = [];
  for (let v = 300; v <= 520; v += 20) { const { a, i } = make(4500, tas(v, 4500)); const eh = () => a.pos.y + a.vel.lengthSq() / (2 * G); let x0 = 0, y0 = 0; glide(a, i, v, 70, t => { if (!x0 && t > 40) { x0 = -a.pos.z; y0 = eh(); } }); const r = (-a.pos.z - x0) / (y0 - eh()); /* height and speed together: at a steady indicated speed the true speed falls on the way down, and that alone carries it 8% farther */ rows.push(`${v}: ${r.toFixed(1)}`); if (r > best[0]) best = [r, v, -a.vel.y]; }
  info('lift over drag by indicated speed, km/h', rows.join('  '));
  check('best lift over drag', best[0] > 9.6 && best[0] < 10.8, `${best[0].toFixed(1)} at ${best[1]} km/h indicated, sinking ${best[2].toFixed(1)} m/s   published: least glide angle 5.58 deg = 1 in 10.2 (US Navy summary, August 1945); 16 deg 20 min = 1 in 3.4 (US wartime estimate, June 1945); it was flown at 370 to 450 km/h`);
  const { a, i } = make(6000, tas(best[1], 6000)); let t1 = 0; glide(a, i, best[1], 900, t => { t1 = t; }); const km = -a.pos.z / 1000;
  check('range from 6,000 m without rockets', km > 50 && km < 70 && !!a.crashed, `${km.toFixed(0)} km in ${(t1 / 60).toFixed(1)} min   published: 2 miles per 1,000 ft = 63 km from this height (US Navy); 37 km from 7,000 m as planned by its own side; 20 to 25 miles from the ceiling (US wartime estimate)`);
  info('', 'the planning figure is half of what the wing can do: it kept height in hand for the run in and the dive'); }
{ const { a, i } = make(3000, 380); let last = 999, want = 330; glide(a, i, 330, 20); for (let t = 0; t < 150 && a.sep < .5; t += dt) { want -= dt; const e = a.ias * 3.6 - want; i.update(a, dir(0, Math.asin(a.fwd.y) * D + clamp(e * .3, -3, 3)), null, dt); a.step(dt, sea); if (a.n > .97 && a.sep < .3) last = Math.min(last, a.ias * 3.6); } /* slower by 1 km/h every second until the wing lets go */
  const calc = Math.sqrt(2 * S.mass * G / (1.225 * S.area * S.clMax)) * 3.6;
  check('stall, slowed until the wing lets go', Math.abs(last / calc - 1) < .08, `${last.toFixed(0)} km/h indicated (from clMax ${S.clMax}: ${calc.toFixed(0)})   published: nothing for the Model 11; the K-1 trainer, far lighter and with flaps, landed at 210 to 222 km/h`); }

console.log('rockets');
const burn = (mode, spec = S, h = 3500) => { const { a, i } = make(h, 463, spec), R = a.rocket; let top = 0, at = 0, t0 = -1, acc = 0, v0 = 0; // from 463 km/h, the fastest it was flown without power (January 1945)
  level(a, i, h, 6); v0 = a.tas * 3.6; level(a, i, h, 60, t => { if (t0 < 0) { t0 = t; a.ctl.rocket = mode === 'together' ? 3 : 1; } if (mode !== 'together' && R.lit < 3 && R.t[R.lit - 1] <= 0) a.ctl.rocket = R.lit + 1; if (R.thrust > 0) acc = Math.max(acc, (R.thrust - 0) / a.mass); if (a.tas * 3.6 > top) { top = a.tas * 3.6; at = t - t0; } return t - t0 < 45; }); return { top, at, acc, v0, a }; };
{ const one = burn('in turn'), all = burn('together'), en = { ...S, id: 'ohka-267', rocket: { ...S.rocket, thrust: 2616 } }, one2 = burn('in turn', en), all2 = burn('together', en), R = S.rocket;
  info('three motors', `${R.thrust} N each for ${R.burn} s, ${R.fuel} kg of powder each: ${(R.thrust * R.burn / R.fuel / G).toFixed(0)} s specific impulse, ${(3 * R.thrust / S.mass / G).toFixed(2)} g with all three`);
  check('level at 3,500 m, lit one after another', Math.abs(one.top / 648 - 1) < .08, `${one.v0.toFixed(0)} -> ${one.top.toFixed(0)} km/h after ${one.at.toFixed(0)} s   published: 648 km/h at 3,500 m`);
  check('level at 3,500 m, all three together', all.top > one.top && all.top < 800, `${all.v0.toFixed(0)} -> ${all.top.toFixed(0)} km/h after ${all.at.toFixed(0)} s, ${(all.acc / G).toFixed(2)} g at first`);
  info('the same with 2,616 N a motor', `in turn ${one2.top.toFixed(0)} km/h, together ${all2.top.toFixed(0)} km/h   (the "800 kg in all" of most English-language tables: it cannot reach the published 648)`);
  const a = one.a; check('burnt out, lighter, no second firing', a.rocket.left === 0 && a.rocket.thrust === 0 && Math.abs(S.mass - a.mass - 3 * R.fuel) < .01 && (a.ctl.rocket = 3, a.step(dt, sea), a.rocket.thrust === 0), `${a.mass.toFixed(1)} kg after ${S.mass}`);
  a.spawn(new Vector3(0, 3000, 0), 0, 400); check('a new aircraft has all three again', a.rocket.left === 3 && a.ctl.rocket === 0 && Math.abs(a.mass - S.mass) < 1e-6 && a.impact === null);
  const { a: b } = make(3000, 400); b.hurt = { ...new PlaneDamage('ohka').effect, rockets: false }; b.ctl.rocket = 3; b.step(dt, sea); check('wrecked motors do not light', b.rocket.left === 3 && b.rocket.thrust === 0); }

console.log('dive');
const dive = (deg, rockets) => { const { a, i } = make(7000, 400); let top = 0, mach = 0, g = 0, ok = true; for (let t = 0; t < 200 && !a.crashed; t += dt) { if (rockets && a.pos.y < 3500) a.ctl.rocket = 3; i.update(a, dir(0, -deg), null, dt); a.step(dt, sea); ok &&= fin(a); if (a.pos.y < 3000 && a.tas * 3.6 > top) { top = a.tas * 3.6; mach = a.tas / a.sound; } g = Math.max(g, Math.abs(a.n)); } return { top, mach, ok, a, g }; };
{ const d30 = dive(30), d45 = dive(45), d50 = dive(50), d90 = dive(88), r50 = dive(50, true);
  info('fastest below 3,000 m, from 7,000 m', `30 deg ${d30.top.toFixed(0)}, 45 deg ${d45.top.toFixed(0)}, 50 deg ${d50.top.toFixed(0)}, straight down ${d90.top.toFixed(0)} km/h (Mach ${d90.mach.toFixed(2)}); 50 deg with the rockets lit at 3,500 m ${r50.top.toFixed(0)} km/h`);
  check('terminal dive', d50.top > 900 && d50.top < 1010 && d45.top > 900 && d90.top < 1040, `${d50.top.toFixed(0)} km/h at 50 deg   published: 927 (terminal dive, Francillon), 933 at about 50 deg, 983 at 45 deg (O'Neill), 1,000 and 1,040 elsewhere; never-exceed 1,018`);
  check('under the speed where the game breaks it up', r50.top < S.vne * 1.1 && d90.top < S.vne * 1.1, `vne ${S.vne} km/h, breaks up at ${(S.vne * 1.1).toFixed(0)} indicated`);
  check('nothing runs away at these speeds', d30.ok && d45.ok && d50.ok && d90.ok && r50.ok && Math.max(d50.g, d90.g, r50.g) < S.gMax * 1.75, `all numbers finite, most g ${Math.max(d50.g, d90.g, r50.g).toFixed(1)}`);
  check('it ends in the sea', d50.a.crashed === 'Hit the sea' && d50.a.impact?.sea === true && d50.a.impact.p.y < 1 && d50.a.impact.v.length() > 200, `"${d50.a.crashed}", impact at ${(d50.a.impact.v.length() * 3.6).toFixed(0)} km/h`); }

console.log('mouse aim');
{ const { a, i } = make(5000, tas(380, 5000)), aim = dir(0, -1); let stall = 0, n = 0, lo = 9e9, hi = 0, yaw = 0; for (let t = 0; t < 150; t += dt) { i.update(a, aim, null, dt); a.step(dt, sea); if (t > 90) { const v = a.ias * 3.6; lo = Math.min(lo, v); hi = Math.max(hi, v); stall = Math.max(stall, a.sep); yaw = Math.max(yaw, Math.abs(Math.atan2(a.fwd.x, -a.fwd.z)) * D); n++; } }
  const path = Math.atan2(-a.vel.y, Math.hypot(a.vel.x, a.vel.z)) * D;
  check('holds a glide with the mouse still', hi - lo < 15 && stall < .1 && yaw < .5 && a.fwd.angleTo(aim) * D < .6 && path > 5 && path < 7.5, `nose ${(a.fwd.angleTo(aim) * D).toFixed(2)} deg off the mouse, flight path ${path.toFixed(1)} deg down, ${lo.toFixed(0)} to ${hi.toFixed(0)} km/h, heading within ${yaw.toFixed(2)} deg`); }
{ const rows = []; let worst = 0, okAll = true;
  for (const [h, far, side, lit] of [[5000, 14000, 900, 4000], [3000, 9000, -1500, 0], [6000, 6000, 600, 2500], [1500, 8000, 0, 5000]]) { const { a, i } = make(h, tas(400, h)), T = new Vector3(side, 0, -far), aim = new Vector3(); let t = 0;
    for (; t < 400 && !a.crashed; t += dt) { aim.copy(T).sub(a.pos); const d = aim.length(); aim.normalize(); if (lit && d < lit) a.ctl.rocket = 3; i.update(a, aim, null, dt); a.step(dt, sea); okAll &&= fin(a); }
    const miss = a.impact ? Math.hypot(a.impact.p.x - T.x, a.impact.p.z - T.z) : 9e9; worst = Math.max(worst, miss); rows.push(`${h} m, ${(far / 1000).toFixed(0)} km: ${miss.toFixed(1)} m off at ${(a.vel.length() * 3.6).toFixed(0)} km/h, ${(Math.atan2(-a.vel.y, Math.hypot(a.vel.x, a.vel.z)) * D).toFixed(0)} deg down`); }
  check('dives onto a point on the sea', worst < 12 && okAll, rows.join('; ')); }
{ const deck = (x, z) => Math.abs(x) < 15 && z < -2990 && z > -3200 ? 18 : 0, { a, i } = make(400, 500), T = new Vector3(0, 10, -3100), aim = new Vector3(); a.ctl.gear = true; // a wall 18 m high, 30 m wide across the way
  for (let t = 0; t < 60 && !a.crashed; t += dt) { i.update(a, aim.copy(T).sub(a.pos).normalize(), null, dt); a.step(dt, deck); }
  check('whatever it touches ends it', a.crashed === 'Crashed' && a.impact && !a.impact.sea && Math.abs(a.impact.p.z + 2990) < 3 && a.gear === 0 && a.ctl.gear === false, `"${a.crashed}" at z ${a.impact?.p.z.toFixed(1)}, ${a.impact?.p.y.toFixed(1)} m up, ${(a.impact?.v.length() * 3.6).toFixed(0)} km/h; no gear to lower`); }

console.log('damage');
{ const seed = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, d = new PlaneDamage('ohka', seed(5)), parts = Object.keys(d.parts);
  check('its own parts', d.has('warhead') && d.has('rocket') && !d.has('engine') && !d.has('gear_left') && !d.has('flap_left') && MODELS.ohka.hit.filter(b => b.part === 'fin').length === 2, `${parts.length} parts, ${MODELS.ohka.hit.length} boxes`);
  const front = d.strike({ x: 0, y: 0, z: -8 }, { x: 0, y: .2, z: 4 }, .14, false, true); check('from ahead the warhead stops a round', front.list[0] === 'warhead' && !front.list.includes('pilot'), front.list.join(', '));
  d.fire = .6; d.fireAt = 'rocket'; for (let t = 0; t < 30; t += .1) d.step(.1, 60, 150, .2); for (let n = 0; n < 60; n++) d.hit(.14); const e = d.effect; check('no number goes wrong without an engine', Object.values(e).every(v => typeof v === 'boolean' || Number.isFinite(v)) && !('engine' in d.parts), `power ${e.power}, rockets ${e.rockets}, faults: ${d.faults.join(', ') || 'none'}`);
  const k = new PlaneDamage('ohka', seed(9)); k.wound(9, 'rocket'); check('motors shot to pieces', k.effect.rockets === false && k.faults.includes('ROCKETS DEAD') && k.news.includes('Rocket motors wrecked'), k.news.join('; ')); }
{ const { ships } = JSON.parse(readFileSync(new URL('../assets/ships/ships.json', import.meta.url))), seed = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, N = 40, W = WEAPONS.ohka, rows = [];
  check('the warhead is in both tables', STORES.ohka?.kg === 1200 && W?.kg === 1200 && W.he === STORES.ohka.he && W.pen > 0, `${W.kg} kg, ${W.he} kg of explosive (sources: 515 to 530 kg), goes ${W.pen} m deep (EST)`);
  const run = (id, kind) => { let sunk = 0, mag = 0; for (let n = 0; n < N; n++) { const r = seed(n * 7919 + 13), s = ships[id], d = new ShipDamage(s, r), top = s.deckZ ?? s.D; d.bomb(kind, { x: (r() - .5) * s.B * .6, y: top * (.4 + .6 * r()), z: (r() - .5) * s.L * .7 }, { x: .5, y: -.5, z: .7 }); for (let t = 0; t < 1800 && !(d.sunk && d.t - d.sunkAt > 5); t++) d.step(1); sunk += !!d.sunk; mag += d.events.some(e => e.type === 'magazine'); } return [sunk, mag]; };
  let sa = 0, sb = 0; for (const id of ['fletcher', 'kagero', 'portland', 'cv6', 'sodak']) { if (!ships[id]) continue; const [a] = run(id, 'ohka'), [b] = run(id, 'us1000'); sa += a; sb += b; rows.push(`${ships[id].name ?? id} ${Math.round(a / N * 100)}% (1,000 lb bomb ${Math.round(b / N * 100)}%)`); }
  check('one hit: sunk within half an hour', sa >= sb && sa > 0, rows.join(', ') + '   on record: USS Mannert L. Abele broke in two and sank; one went clean through the bow of USS Stanly and burst beyond her'); }

console.log(bad ? `\n${bad} check(s) failed` : '\nall Ohka checks passed'); process.exit(bad ? 1 : 0);
