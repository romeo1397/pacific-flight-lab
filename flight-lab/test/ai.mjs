// Are the AI pilots any good, and do they stay alive? node test/ai.mjs
// One table at a time, for tuning:  node test/ai.mjs duel a6m2 ace f4f3 rookie 16 [tail]   |   node test/ai.mjs strike sbd3 veteran 16   |   node test/ai.mjs chase sbd3 regular a6m2 regular 16
// The fights run in test/arena.mjs: no pictures, but the game's own flight model, Instructor, guns, damage and ballistics.
import { Vector3 } from 'three';
import { Arena, D } from './arena.mjs';
import { AIRCRAFT } from '../src/aircraft.js';
import { spread } from '../src/sortie.js';
import { Aircraft } from '../src/fm.js';
import { gunLead, muzzle, bombFall, BULLET_DRAG, GRAV } from '../src/ballistics.js';
import { MOUNTS, inArc, intoArc, flexLead } from '../src/gunner.js';
import { SEE, HANDLE } from '../src/helm.js';

const LEVELS = ['rookie', 'regular', 'veteran', 'ace'];
let bad = 0; const check = (n, ok, s = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${n.padEnd(46)} ${s}`); };
const flew = u => u.why && !u.why.startsWith('shot') && !u.why.startsWith('burnt') && !u.why.startsWith('collided'); // he did it to himself
const met = u => !!u.why?.startsWith('collided'); // he flew into the other one, or the other one into him (src/collide.js)

// ---------- two fighters. tail: A starts 600 to 800 m behind B; otherwise they meet from 2.4 to 3.6 km, any way round
function duel(idA, lvA, idB, lvB, seed, tail = false, sec = 240) {
  const w = new Arena({ seed }), r = w.rnd, h = 1200 + 800 * r(), b = tail ? 0 : r() * 6.28, d = tail ? 600 + 200 * r() : 2400 + 1200 * r();
  const A = w.add(idA, lvA, [0, h, 0], tail ? 0 : 360 * r(), 380);
  const B = w.add(idB, lvB, [Math.sin(b) * d + (tail ? 60 * (r() - .5) : 0), h + (tail ? 60 : 300) * (r() - .5), -Math.cos(b) * d], tail ? 0 : 360 * r(), tail ? 350 : 380, 0, 'Red'); // 'Red': so that two of a kind can fight
  w.run(sec, () => A.dead || B.dead); return { A, B, t: w.t };
}
function duels(idA, lvA, idB, lvB, N = 12, tail = false) {
  const o = { a: 0, b: 0, none: 0, self: 0, met: 0, why: {}, t: 0, rounds: [0, 0], hits: [0, 0] };
  for (let s = 1; s <= N; s++) { const r = duel(idA, lvA, idB, lvB, s, tail); if (r.A.dead && !r.B.dead) o.b++; else if (r.B.dead && !r.A.dead) o.a++; else o.none++;
    [r.A, r.B].forEach((u, i) => { if (flew(u)) { o.self++; o.why[u.why] = (o.why[u.why] ?? 0) + 1; } if (met(u)) { o.met++; o.why[u.why] = (o.why[u.why] ?? 0) + 1; } o.rounds[i] += u.shots; o.hits[i] += u.hits; }); o.t += r.t / N; }
  o.text = `${o.a} : ${o.b}, no result ${o.none}, ${o.t.toFixed(0)} s, hits ${(o.hits[0] / Math.max(o.rounds[0], 1) * 100).toFixed(1)}% : ${(o.hits[1] / Math.max(o.rounds[1], 1) * 100).toFixed(1)}%${o.self || o.met ? ' ' + JSON.stringify(o.why) : ''}`; return o;
}

// ---------- one bomber and one carrier on a steady circle
function strike(id, lv, seed, opt = {}) {
  const w = new Arena({ seed, ...opt.world }), r = w.rnd, torp = AIRCRAFT[id].role === 'Torpedo bomber', s = w.ship(AIRCRAFT[id].nation === 'USA' ? 'Japan' : 'USA', opt.ship ?? [0, 0], opt.head ?? r() * 6.28), b = opt.from ?? r() * 6.28, d = opt.dist ?? (torp ? 7500 : 6500);
  const u = w.add(id, lv, [s.pos.x + Math.sin(b) * d, opt.alt ?? (torp ? 250 : 3300), s.pos.z - Math.cos(b) * d], (b * D + 180) % 360, torp ? 300 : 320);
  const load = u.stores.length; w.run(opt.sec ?? 260, () => u.dead || u.ai.done); w.run(400, () => !w.bombs.length && !w.torps.length); return { u, s, t: w.t, dropped: load - u.stores.length };
}
function strikes(id, lv, N = 12, opt) {
  const o = { hit: 0, n: 0, none: 0, lost: 0, alt: 0, why: {} };
  for (let s = 1; s <= N; s++) { const r = strike(id, lv, s, opt); if (r.u.dead) { o.lost++; o.why[r.u.why] = (o.why[r.u.why] ?? 0) + 1; } if (!r.dropped) o.none++; for (const h of r.s.hits) { o.n++; if (h.hit) o.hit++; o.alt += h.alt; } }
  o.text = `${o.hit}/${o.n} hit, let go at ${(o.alt / Math.max(o.n, 1)).toFixed(0)} m, no drop ${o.none}/${N}, lost ${o.lost}${o.lost ? ' ' + JSON.stringify(o.why) : ''}`; return o;
}

// ---------- one table, for tuning
// ---------- a fighter comes up behind a bomber that is on its way to a ship. gunners: false leaves the back seats empty
function chases(bomber, lvB, fighter, lvF, N = 12, gunners = true) { const o = { n: N, bombers: 0, fighters: 0, rounds: 0, hits: 0, took: 0 }, sb = AIRCRAFT[bomber], alt = sb.role === 'Torpedo bomber' ? 260 : 3300;
  for (let s = 1; s <= N; s++) { const A = new Arena({ seed: s * 11 + 5, gunners }); A.ship(AIRCRAFT[fighter].nation, [0, -15000], 90, 25); const b = A.add(bomber, lvB, [0, alt, 0], 0, sb.vmax * .8, 0), f = A.add(fighter, lvF, [60, alt + 150, 700], 0, AIRCRAFT[fighter].vmax * .85);
    A.run(240, () => b.dead || f.dead || (!b.stores.length && A.bombs.length + A.torps.length === 0)); o.bombers += !!b.dead; o.fighters += !!f.dead; o.rounds += b.gunner.shots; o.hits += b.rearHits; o.took += f.took; }
  o.rate = o.hits / Math.max(o.rounds, 1); o.text = `bombers lost ${o.bombers}/${N}, fighters lost ${o.fighters}, the gunner fired ${o.rounds / N | 0} rounds a fight and hit with ${(o.rate * 100).toFixed(1)}%`; return o; }

const [mode, ...arg] = process.argv.slice(2);
if (process.env.SEE) Object.assign(SEE, JSON.parse(process.env.SEE)); if (process.env.HANDLE) for (const [k, v] of Object.entries(JSON.parse(process.env.HANDLE))) Object.assign(HANDLE[k], v); // for tuning: SEE='{"low":900}' node test/ai.mjs strike b5n2 ace 24 evade
if (mode === 'chase') { const [b = 'sbd3', lb = 'regular', f = 'a6m2', lf = 'regular', n = 16] = arg; console.log(`${f} ${lf} behind ${b} ${lb}: ${chases(b, lb, f, lf, +n).text}`); process.exit(0); }
if (mode === 'duel') { const [a = 'a6m2', la = 'regular', b = 'f4f3', lb = 'regular', n = 16, tail] = arg; console.log(`${a} ${la} against ${b} ${lb}${tail ? ', from behind' : ''}: ${duels(a, la, b, lb, +n, !!tail).text}`); process.exit(0); }
if (mode === 'strike') { const [id = 'sbd3', lv = 'regular', n = 16, evade] = arg; console.log(`${id} ${lv}${evade ? ', the ship dodges' : ''}: ${strikes(id, lv, +n, evade ? { world: { evade: true } } : undefined).text}`); process.exit(0); }

// ---------- the sums the pilots aim with
console.log('aiming');
{ const a = new Aircraft(AIRCRAFT.a6m2), g = { x: 0, y: 0, z: 0, mv: 780 }, L = new Vector3(), p = new Vector3(), v = new Vector3(), tp = new Vector3(), tv = new Vector3(), T = new Vector3(); let worst = 0;
  for (const range of [150, 300, 450, 600]) for (const cross of [0, 60, 110]) { a.spawn(new Vector3(0, 1500, 0), 0, 420); tp.set(range * .3, 1500 + range * .1, -range); tv.set(cross, -10, -90); const t = gunLead(a, g.mv, tp, tv, null, L);
    a.quat.setFromUnitVectors(new Vector3(0, 0, -1), L.clone().normalize()); a.axes(); a.vel.copy(a.fwd).multiplyScalar(420 / 3.6); muzzle(a, g, p, v, 0);
    let near = 1e9; for (let s = 0, dt = 1 / 480; s < t + .3; s += dt) { v.y -= GRAV * dt; v.multiplyScalar(1 - BULLET_DRAG * dt); p.addScaledVector(v, dt); near = Math.min(near, T.copy(tp).addScaledVector(tv, s + dt).distanceTo(p)); } worst = Math.max(worst, near); }
  check('rounds meet a crossing target', worst < 2.5, `worst miss ${worst.toFixed(2)} m between 150 and 600 m`);
  const o1 = new Vector3(), o2 = new Vector3(), bp = new Vector3(40, 620, -30), bv = new Vector3(35, -105, -20), t1 = bombFall(bp, bv, 17, o1), t2 = bombFall(bp, bv, 17, o2, 1 / 480);
  check('a bomb lands where the sight says', o1.distanceTo(o2) < 2 && Math.abs(t1 - t2) < .05, `${o1.distanceTo(o2).toFixed(2)} m between coarse and fine steps, ${t1.toFixed(2)} s`); }

// ---------- fighters: the better pilot wins, the advantage of position counts, and nobody flies into the sea
console.log('fighters');
{ const all = []; const run = (...a) => { const o = duels(...a); all.push(o); return o; };
  let o = run('f4f3', 'veteran', 'f4f3', 'rookie'); check('veteran beats rookie, same aircraft', o.a >= 9, o.text);
  o = run('a6m2', 'veteran', 'a6m2', 'regular'); check('veteran Zero is ahead of a regular one', o.a >= o.b, o.text);
  // 36 fights, not 12: the rookie gets away with about one fight in fifteen (3 or 4 of 48, the same before and after the Wildcat's weight was corrected on
  // 2026-12-24), so "none of 12" passed or failed by which twelve they were: any one figure changed anywhere moved it between 0 and 1
  o = run('a6m2', 'ace', 'f4f3', 'rookie', 36, true); check('ace behind a rookie wins, and hardly ever loses', o.a >= 21 && o.b <= 4, o.text);
  o = run('a6m2', 'regular', 'f4f3', 'regular', 12, true); check('regular Zero behind a Wildcat wins', o.a >= 9, o.text);
  o = run('f4f3', 'regular', 'a6m2', 'regular', 12, true); check('Wildcat behind a Zero loses the turning fight', o.b >= 7, o.text);
  o = run('a6m2', 'rookie', 'f4f3', 'ace', 12, true); check('rookie behind an ace throws it away', o.b >= 7, o.text);
  o = run('a6m2', 'ace', 'f4f3', 'ace'); check('aces: a fight, not a walk-over', o.a + o.b >= 8, o.text);
  const self = all.reduce((n, x) => n + x.self, 0), broke = all.reduce((n, x) => n + Object.entries(x.why).filter(([k]) => /^Broke/.test(k)).reduce((m, [, v]) => m + v, 0), 0), fights = all.length * 12;
  check('nobody breaks his own aircraft', broke === 0, `${broke} in ${fights} fights`); check('hardly anybody flies into the sea', self <= 3, `${self} in ${fights} fights`);
  const crashes = all.reduce((n, x) => n + x.met, 0) / 2; check('and hardly ever into each other', crashes <= 2, `${crashes} collisions in ${fights} fights`); }

// ---------- bombers: the scores go up with the skill, and they come out of the dive
console.log('bombers');
{ const sbd = LEVELS.map(l => strikes('sbd3', l)), d3a = LEVELS.map(l => strikes('d3a1', l)), tbf = LEVELS.map(l => strikes('tbf1', l)), b5n = LEVELS.map(l => strikes('b5n2', l)), row = t => t.map((o, i) => `${LEVELS[i]} ${o.hit}/${o.n}`).join(', ');
  check('SBD: an ace hits more often than not', sbd[3].hit >= 6 && sbd[3].hit > sbd[1].hit, row(sbd)); check('SBD: a rookie mostly misses', sbd[0].hit <= 7 && sbd[0].hit < sbd[3].hit, sbd[0].text);
  check('D3A1: scores rise with skill', d3a[0].hit < d3a[2].hit && d3a[2].hit < d3a[3].hit && d3a[3].hit / Math.max(d3a[3].n, 1) >= .4, row(d3a));
  check('TBF: regulars and better hit a steady ship', tbf.slice(1).every(o => o.hit >= 9), row(tbf)); check('B5N2: regulars and better hit a steady ship', b5n.slice(1).every(o => o.hit >= 9), row(b5n));
  const opt = { world: { evade: true } }, tbfE = LEVELS.map(l => strikes('tbf1', l, 12, opt)), b5nE = LEVELS.map(l => strikes('b5n2', l, 12, opt)), sum = t => t.reduce((n, o) => n + o.hit, 0); // the same attacks on a ship that dodges (src/helm.js)
  check('TBF: a ship that dodges is hit less than half as often', sum(tbfE) * 2 < sum(tbf), `steady ${row(tbf)}; dodging ${row(tbfE)}`); check('B5N2: a ship that dodges is hit far less often', sum(b5nE) * 1.5 < sum(b5n), `steady ${row(b5n)}; dodging ${row(b5nE)}`);
  check('they still let go at a ship that dodges', [...tbfE.slice(1), ...b5nE.slice(1)].every(o => o.none <= 1 && o.lost === 0), [...tbfE, ...b5nE].map(o => o.none).join(' ') + ' came home with the load');
  const every = [...sbd, ...d3a, ...tbf, ...b5n], lost = every.reduce((n, o) => n + o.lost, 0), none = [...sbd.slice(1), ...d3a.slice(1), ...tbf.slice(1), ...b5n.slice(1)].reduce((n, o) => n + o.none, 0);
  check('no bomber is lost without being shot at', lost === 0, `${lost} of ${every.length * 12}${lost ? ' ' + JSON.stringify(every.map(o => o.why).filter(w => Object.keys(w).length)) : ''}`); check('regulars and better always attack', none === 0, `${none} came home with the load`); }

// ---------- the men in the back seats
console.log('gunners');
{ const d = (az, el) => new Vector3(Math.sin(az / D) * Math.cos(el / D), Math.sin(el / D), Math.cos(az / D) * Math.cos(el / D)), [sbd] = MOUNTS.sbd3, [turret, tunnel] = MOUNTS.tbf1; // az: degrees from dead astern
  check('a flexible gun reaches up and behind only', inArc(sbd, d(30, 20)) && inArc(sbd, d(-60, 40)) && !inArc(sbd, d(150, 10)) && !inArc(sbd, d(20, -25)) && !inArc(sbd, d(0, 5)), 'not forward, not below, not through his own fin');
  check('the TBF covers above and below its tail', inArc(turret, d(120, 40)) && inArc(turret, d(10, 30)) && !inArc(turret, d(10, -20)) && inArc(tunnel, d(10, -20)) && !inArc(tunnel, d(10, 20)), 'turret all round above, tunnel gun below');
  const gp = new Vector3(), va = new Vector3(), tp = new Vector3(), tv = new Vector3(), dir = new Vector3(), p = new Vector3(), v = new Vector3(), T = new Vector3(); let worst = 0;
  for (const range of [120, 250, 400, 550]) for (const cross of [0, 50, 100]) { gp.set(0, 2000, 0); va.set(15, -8, -85); tp.set(range * .35, 2000 + range * .2, range); tv.set(cross, -12, -110); const t = flexLead(gp, va, 850, tp, tv, dir); p.copy(gp); v.copy(dir).multiplyScalar(850).add(va);
    let near = 1e9; for (let s = 0, dt = 1 / 480; s < t + .3; s += dt) { v.y -= GRAV * dt; v.multiplyScalar(1 - BULLET_DRAG * dt); p.addScaledVector(v, dt); near = Math.min(near, T.copy(tp).addScaledVector(tv, s + dt).distanceTo(p)); } worst = Math.max(worst, near); }
  check('a perfect gunner would hit a crossing target', worst < 2.5, `worst miss ${worst.toFixed(2)} m between 120 and 550 m`);
  { // the player in the back seat (V): the gun goes where he points it, as far as the mount lets it, and fires when he holds the trigger
    const out = new Vector3(), deg = v => [Math.atan2(v.x, v.z) * D, Math.asin(v.y) * D], near = (a, b) => Math.abs(a - b) < .01; const c1 = intoArc(sbd, d(150, 10), out), a1 = deg(out), c2 = intoArc(sbd, d(20, -25), out), a2 = deg(out), c3 = intoArc(sbd, d(0, 5), out), c4 = intoArc(turret, d(170, 5), out), c5 = intoArc(turret, d(-120, 40), out), a5 = deg(out);
    check('his gun stops at the end of its mount', c1 && near(a1[0], 80) && near(a1[1], 10) && c2 && near(a2[0], 20) && near(a2[1], -4) && !c3 && !c4 && c5 && near(a5[0], -120) && near(a5[1], 40), `asked for 150 deg off the tail, got ${a1[0].toFixed(0)}; the fin and the wing are in the way`);
    const w = new Arena({ seed: 3 }), u = w.add('sbd3', 'regular', [0, 1500, 0], 0, 300), o = u.gunner.mounts[0], shots = [], shoot = (p, v) => shots.push(v.clone().sub(u.ac.vel).normalize()), aimAt = (az, el) => d(az, el).applyQuaternion(u.ac.quat), left = o.left;
    const h = { i: 0, dir: aimAt(30, 25), fire: false }, f0 = u.gunner.step(.1, w.units, shoot, true, h), n0 = shots.length, follows = o.dir.angleTo(h.dir) < 1e-6; h.fire = true; const f1 = u.gunner.step(.1, w.units, shoot, true, h), n1 = shots.length, wide = Math.max(...shots.map(v => v.angleTo(h.dir) * D));
    check('it fires where he points, when he says so', !f0 && n0 === 0 && follows && f1 && (n1 === 4 || n1 === 5) && o.left === left - n1 && wide < .6, `${n1} rounds in 0.1 s from the twin .30, widest ${wide.toFixed(2)} deg off`);
    h.dir = aimAt(0, 5); const f2 = u.gunner.step(.1, w.units, shoot, true, h), n2 = shots.length; h.dir = aimAt(170, 30); u.gunner.step(.1, w.units, shoot, true, h); const a3 = deg(shots.at(-1).clone().applyQuaternion(u.ac.quat.clone().conjugate()));
    check('not through his own fin, not past the stop', !f2 && n2 === n1 && o.clear === true && shots.length > n2 && Math.abs(a3[0] - 80) < .6, `pointed 170 deg off the tail, the rounds left at ${a3[0].toFixed(0)}`);
    const n4 = shots.length, l4 = o.left; u.gunner.show(.1, 0, aimAt(-40, 30), shoot); check('the other player sees the rounds', shots.length - n4 >= 4 && shots.length - n4 <= 5 && o.left === l4 && shots.at(-1).angleTo(aimAt(-40, 30)) * D < .6, `${shots.length - n4} drawn, none counted`); }
  const sbdR = chases('sbd3', 'regular', 'a6m2', 'regular'), sbdA = chases('sbd3', 'ace', 'a6m2', 'regular'), sbdN = chases('sbd3', 'regular', 'a6m2', 'regular', 12, false), val = chases('d3a1', 'regular', 'f4f3', 'regular'), tbf = chases('tbf1', 'veteran', 'a6m2', 'regular');
  check('a gunner hits the fighter behind him', sbdR.hits > 0 && tbf.hits > 0 && val.rounds > 0, `SBD: ${sbdR.text}`);
  check('a better gunner hits more', sbdA.rate > sbdR.rate && sbdA.took > sbdR.took, `ace ${(sbdA.rate * 100).toFixed(1)}% against ${(sbdR.rate * 100).toFixed(1)}%; fighters lost ${sbdA.fighters} against ${sbdR.fighters}`);
  check('the fighter still wins most of the time', sbdR.bombers >= 8 && val.bombers >= 9 && sbdR.fighters <= 3 && val.fighters <= 2, `D3A1: ${val.text}`);
  check('an empty back seat fires nothing', sbdN.rounds === 0 && sbdN.fighters === 0, `without gunners: bombers lost ${sbdN.bombers}/${sbdN.n}`);
  const A = new Arena({ seed: 4 }), b = A.add('sbd3', 'ace', [0, 2000, 0], 0, 300, 0), f = A.add('a6m2', 'rookie', [30, 2040, 300], 0, 320); b.hurt.parts.gunner = 0; b.ai.passive = f.ai.passive = true; A.run(8);
  check('a dead gunner is silent', b.gunner.shots === 0, `${b.gunner.shots} rounds with a Zero 300 m behind`); }

// ---------- flying together: formation, covering, patrolling, going home
console.log('together');
{ const slotOf = (w, l) => { const s = w.ai.slot, T = new Vector3(l.ac.vel.x, 0, l.ac.vel.z).normalize(), P = l.ac.pos.clone().addScaledVector(T, -s.z); P.x -= T.z * s.x; P.z += T.x * s.x; P.y += s.y; return P.distanceTo(w.ac.pos); }, vic = (w, l, i) => { w.ai.lead = l; w.ai.slot.set((i % 2 ? 1 : -1) * 45 * Math.ceil(i / 2), -6 * Math.ceil(i / 2), 40 * Math.ceil(i / 2)).multiplyScalar(spread(w.ac.spec.span)); };
  let worst = 0, sum = 0, n = 0, lost = 0; for (const id of Object.keys(AIRCRAFT).filter(id => AIRCRAFT[id].power)) { /* types the AI flies: those with an engine */ const A = new Arena({ seed: 3 }), L = A.add(id, 'regular', [0, 1500, 0], 0, AIRCRAFT[id].vmax * .7, 0); L.ai.passive = L.ai.leading = true; // the leader circles, the others start in a heap 600 m behind
    const W = [1, 2, 3].map(i => { const w = A.add(id, 'regular', [60 * i, 1500 - 20 * i, 500 + 80 * i], 0, AIRCRAFT[id].vmax * .7, 0); vic(w, L, i); w.ai.wait = true; return w; }); A.run(150, () => { if (A.t > (AIRCRAFT[id].engines?.length > 2 ? 90 : 60)) /* a four-engined bomber needs 80 s to close the 600 m */ for (const w of W) { const e = slotOf(w, L) / spread(w.ac.spec.span); /* a formation of large aircraft is that much wider (sortie.js), and so is what counts as being out of place */ worst = Math.max(worst, e); sum += e; n++; } return false; }); lost += W.filter(w => w.dead).length + !!L.dead; }
  check('wingmen keep station on a circling leader', worst < 110 && sum / n < 45 && !lost, `on average ${(sum / n).toFixed(0)} m out of the slot, at worst ${worst.toFixed(0)} m`);
  { const A = new Arena({ seed: 9 }), ship = A.ship('Japan', [0, -12000], 90, 25), L = A.add('sbd3', 'veteran', [0, 3300, 0], 0, 300, 0), W = [1, 2].map(i => { const w = A.add('sbd3', 'regular', [50 * i, 3290, 60 * i], 0, 300, 0); vic(w, L, i); return w; }); L.ai.leading = true; let together = 0, k = 0;
    A.run(300, () => { if (L.ai.phase === 'in' && A.t > 30) { together += W.filter(w => !w.ai.free && w.ac.pos.distanceTo(L.ac.pos) < 250).length; k += 2; } return [L, ...W].every(u => u.dead || !u.stores.length) && A.bombs.length === 0 && W.every(w => w.dead || w.ai.rejoin); });
    const all = [L, ...W], bombs = ship.hits.length, back = W.filter(w => w.ai.rejoin).length;
    check('a section goes in behind its leader and joins up again', all.every(u => !u.stores.length) && together / Math.max(k, 1) > .8 && back === 2, `${bombs} bombs on one ship (${ship.hits.filter(h => h.hit).length} hits), in formation ${(together / Math.max(k, 1) * 100).toFixed(0)}% of the way in, ${back} of 2 back on his wing`); }
  { const A = new Arena({ seed: 5 }), home = A.ship('USA', [0, 0], 0, 25), caps = [0, 1].map(i => { const u = A.add('f4f3', 'veteran', [1500 + 200 * i, 2800, 0], 0, 330); u.ai.cap = u.ai.ward = home; u.ai.leash = 8000; u.ai.capAlt = 2800; return u; }), raid = [0, 1, 2].map(i => A.add('d3a1', 'regular', [80 * i, 3300, -16000 - 60 * i], 180, 300, 0)); let far = 0;
    A.run(60, () => { far = Math.max(far, ...caps.map(u => Math.hypot(u.ac.pos.x - home.pos.x, u.ac.pos.z - home.pos.z))); return false; }); const stay = far; A.run(300, () => raid.every(u => u.dead || !u.stores.length));
    check('fighters over a ship stay there, then meet a raid', stay < 4500 && raid.filter(u => u.dead).length >= 1, `strayed ${Math.round(stay)} m while nothing came; ${raid.filter(u => u.dead).length} of 3 dive bombers shot down, ${home.hits.filter(h => h.hit).length} bombs hit`); }
  { const A = new Arena({ seed: 7 }), ward = A.add('sbd3', 'regular', [0, 3000, 0], 0, 290, 0), esc = A.add('f4f3', 'veteran', [70, 3320, 240], 0, 300), zero = A.add('a6m2', 'regular', [400, 3400, 6500], 0, 430); A.ship('Japan', [0, -40000], 90, 25); esc.ai.lead = esc.ai.ward = ward; esc.ai.slot.set(70, 320, 240); esc.ai.leash = 3000; let near = 0, k = 0, went = false;
    A.run(25, () => { near += esc.ac.pos.distanceTo(ward.ac.pos) < 700; k++; return false; }); A.run(240, () => { if (esc.ai.tgt === zero) went = true; return zero.dead || ward.dead || esc.dead; });
    check('an escort stays with its charge and turns on the attacker', near / k > .7 && went, `with the bomber ${(near / k * 100).toFixed(0)}% of the time before the Zero came; ${zero.dead ? 'Zero shot down' : ward.dead ? 'bomber lost' : esc.dead ? 'escort lost' : 'nobody down'}`); }
  { const A = new Arena({ seed: 2 }), home = A.ship('USA', [3000, 9000], 40, 25), u = A.add('tbf1', 'regular', [0, 900, 0], 0, 300, 0); u.stores.length = 0; u.ai.base = home; u.ai.done = true; A.run(400, () => u.ai.recovered || u.dead);
    check('a pilot who is done finds his ship again', u.ai.recovered && !u.dead, `${u.dead ? u.why : 'back over her stern'} after ${A.t | 0} s`); } }

// ---------- the ground: out of a dive, over a hill, round a ridge
console.log('ground');
{ let lost = [], n = 0; // every aircraft, every pilot: nose 65 degrees down at 900 m and 420 km/h, with nothing to do but live
  for (const id of Object.keys(AIRCRAFT).filter(id => AIRCRAFT[id].power)) for (const lv of LEVELS) { const w = new Arena({ seed: 3 }), u = w.add(id, lv, [0, 900, 0], 0, 420), a = u.ac, dir = new Vector3(0, -Math.sin(65 / D), -Math.cos(65 / D)); u.ai.passive = true;
    a.quat.setFromUnitVectors(new Vector3(0, 0, -1), dir); a.axes(); a.vel.copy(dir).multiplyScalar(420 / 3.6); u.ai.aim.copy(dir); w.run(25, () => u.dead); n++; if (u.dead) lost.push(`${id} ${lv}: ${u.why}`); }
  check('every pilot pulls out of a steep dive', !lost.length, lost.length ? lost.join('; ') : `${n} dives from 900 m`);
  const hill = (x, z) => Math.max(0, 500 - .5 * Math.hypot(x, z + 3000)); lost = []; n = 0; // two fighters with a 500 m hill exactly between them, both low
  for (const lv of LEVELS) for (const [ia, ib] of [['a6m2', 'f4f3'], ['f4f3', 'a6m2']]) { const w = new Arena({ seed: 5, ground: hill, top: 500 }), A = w.add(ia, lv, [0, 150, 0], 0, 330), B = w.add(ib, lv, [0, 150, -6000], 180, 330); w.run(70, () => A.dead || B.dead || A.ac.pos.distanceTo(B.ac.pos) < 700); n += 2; for (const u of [A, B]) if (flew(u)) lost.push(`${u.ac.spec.id} ${lv}: ${u.why}`); }
  check('fighters get past a hill between them', !lost.length, lost.length ? lost.join('; ') : `${n} pilots`);
  const ridge = (x, z) => Math.max(0, 300 - .6 * Math.abs(z + 3500)) * Math.min(1, Math.max(0, (3500 - Math.abs(x)) / 500)); lost = []; n = 0; let came = 0; // a 300 m ridge 7 km long across the way to the ship
  for (const lv of LEVELS) for (const id of ['tbf1', 'b5n2', 'sbd3']) { const r = strike(id, lv, 7, { world: { ground: ridge, top: 300 }, ship: [0, -9000], head: 1.57, from: Math.PI, dist: 9000, alt: id === 'sbd3' ? 1200 : 150, sec: 320 }); n++; if (flew(r.u)) lost.push(`${id} ${lv}: ${r.u.why}`); else if (!r.u.stores.length) came++; }
  check('bombers get over a ridge and still attack', !lost.length && came >= n - 2, lost.length ? lost.join('; ') : `${came} of ${n} attacked`); }

console.log(bad ? `\n${bad} check(s) failed` : '\nall AI checks passed'); process.exit(bad ? 1 : 0);
