// What a hit does to an aircraft. Every type has some thirty boxes (made by art/planes/data.py, kept in models.js): skin, spars,
// tanks, engine, control runs, crew. A round is followed through the boxes it crosses, and each box has its own consequence.
// The same rules for the player and for everybody else. Pure logic: the game, the AI and the Node tests share it.
import { MODELS } from './models.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// tough: how much structure there is. tanks: how easily the fuel burns (Japanese naval aircraft had no protected tanks)
export const TOUGH = { a6m2: [.75, 1.9], b5n2: [.85, 1.8], d3a1: [.9, 1.6], f4f3: [1.25, .6], sbd3: [1.3, .7], tbf1: [1.7, .6],
  a6m3: [.75, 1.9], b5n1: [.85, 1.8], d3a2: [.9, 1.6], f4f4: [1.25, .6], sbd5: [1.3, .65], tbm3: [1.7, .6],
  f6f3: [1.5, .5], f6f5: [1.5, .5], f8f1: [1.35, .55], a6m5: [.8, 1.7], d4y1: [.8, 1.9], d4y2: [.8, 1.9],
  ohka: [.9, .3], f4u1d: [1.5, .5], mig21: [1.2, .9], f14a: [1.6, .7], // the Ohka: wooden wings on a light metal body, and no fuel in it to burn (EST)
  g4m1: [1.5, 3.4], b25c: [2.3, .5], b17f: [3.2, .5], lancaster: [2.6, .6], b29: [4.2, .5] }; // the bombers: a bigger structure takes more rounds to break (EST). G4M1: 4,900 litres in wing tanks that were the wing's own skin, with no rubber and no armour: its crews' name for it was the lighter
const ARMOUR = { f4f3: .7, sbd3: .7, tbf1: .8, f4f4: .7, sbd5: .7, tbm3: .8, f6f3: .8, f6f5: .8, f8f1: .8, b25c: .8, b17f: .8, b29: .8, f4u1d: .8 }; // share of rounds from behind that the plate at the pilot's back stops
// strength: damage it takes to destroy the part (a 20 mm shell is .8, a .50 round .18, a rifle round .045).
// soak: the share of a round's energy the part takes out of it on the way through.
const KIND = {
  engine: { strength: 1, soak: 1 }, fuselage: { strength: 1.5, soak: .3 }, pilot: { strength: .22, soak: .5 }, crew: { strength: .22, soak: .5 },
  controls: { strength: .5, soak: .1 }, wing: { strength: 1.9, soak: .15 }, spar: { strength: .8, soak: .4 }, aileron: { strength: .5, soak: .08 },
  flap: { strength: .6, soak: .08 }, tank: { strength: .75, soak: .3 }, stabilizer: { strength: .8, soak: .3 }, elevator: { strength: .5, soak: .08 },
  gear: { strength: .7, soak: .4 }, fin: { strength: .8, soak: .3 }, rudder: { strength: .5, soak: .08 },
  warhead: { strength: 30, soak: 1 }, rocket: { strength: 1, soak: .8 }, // the Ohka: a steel-cased charge that stops whatever comes at the pilot from ahead, and three powder rockets in the tail. Both EST
};
const CREW = /^(gunner|observer|copilot|bombardier|radio|navigator|engineer|radar)/; // the men aboard other than the pilot. A large aircraft has several gunners: gunner_tail, gunner_top, gunner_nose, gunner_ball, gunner_left, gunner_right
const kindOf = n => CREW.test(n) ? 'crew' : n.split('_')[0];
const MEN = { gunner: 'Gunner', observer: 'Observer', copilot: 'Co-pilot', bombardier: 'Bombardier', radio: 'Radio operator', navigator: 'Navigator', engineer: 'Flight engineer', radar: 'Radar operator', gunner_tail: 'Tail gunner', gunner_top: 'Top gunner', gunner_nose: 'Nose gunner', gunner_ball: 'Ball turret gunner', gunner_left: 'Left waist gunner', gunner_right: 'Right waist gunner', gunner_fire: 'Fire control gunner' };
const SIDE = { left: 'Left', right: 'Right' };
// the words for a part, as the player reads them: "Left wing spar hit"
export function partName(k) {
  const [a, b, c] = k.split('_'), s = SIDE[b] ?? '';
  if (MEN[k]) return MEN[k];
  return ({ engine: b ? `No. ${b} engine` : 'Engine' /* several engines are counted from the left wing tip, as their crews counted them */, pilot: 'Pilot', gunner: 'Gunner', observer: 'Observer', controls: 'Control cables', fin: 'Fin', rudder: 'Rudder', warhead: 'Warhead', rocket: 'Rocket motors',
    fuselage: { front: 'Fuselage', rear: 'Rear fuselage', tail: 'Tail', nose: 'Nose' }[b], wing: `${s} wing${c === 'outer' ? ' tip' : ''}`, spar: `${s} wing spar`, aileron: `${s} aileron`, flap: `${s} flap`,
    tank: b === 'body' ? 'Fuselage tank' : `${s} wing tank`, stabilizer: `${s} tailplane`, elevator: `${s} elevator`, gear: `${s} landing gear` })[a] ?? k;
}
export const PARTS = new Proxy({}, { get: (_, k) => typeof k === 'string' ? partName(k) : undefined });
const LAYOUT = {}; // per type: the boxes, with what is needed to cross them quickly
function layout(id) {
  return LAYOUT[id] ??= MODELS[id].hit.map(b => { const r = (b.roll ?? 0) * Math.PI / 180; return { part: b.part, kind: kindOf(b.part), c: b.c, h: b.h, cos: Math.cos(r), sin: Math.sin(r), size: Math.cbrt(b.h[0] * b.h[1] * b.h[2]) }; });
}
// does the way from p to q (aircraft axes: x right, y up, z aft) cross this box made `grow` larger all round? Returns how far along (0..1), or -1
function cross(b, p, q, grow) {
  const px = p.x - b.c[0], py = p.y - b.c[1], qx = q.x - b.c[0], qy = q.y - b.c[1];
  const o = [px * b.cos + py * b.sin, -px * b.sin + py * b.cos, p.z - b.c[2]], e = [qx * b.cos + qy * b.sin, -qx * b.sin + qy * b.cos, q.z - b.c[2]];
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) { const d = e[i] - o[i], h = b.h[i] + grow; if (Math.abs(d) < 1e-9) { if (Math.abs(o[i]) > h) return -1; continue; } let a = (-h - o[i]) / d, c = (h - o[i]) / d; if (a > c) { const s = a; a = c; c = s; } t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return -1; }
  return t0;
}
export const SHELL = /wing|fuselage|stabilizer|fin|flap|aileron|elevator|rudder/; // the outside of the aircraft; the rest lies inside it
const RANK = ['pilot', 'crew', 'engine', 'rocket', 'tank', 'spar', 'controls', 'aileron', 'elevator', 'rudder', 'gear', 'flap', 'stabilizer', 'fin', 'wing', 'fuselage', 'warhead']; // which hit is worth telling about first
const WING = { inner: .4, mid: .35, outer: .25 }; // share of a wing's lift

export class PlaneDamage {
  constructor(id, rnd = Math.random) {
    if (typeof id === 'function') { rnd = id; id = null; }
    this.id = MODELS[id] ? id : 'a6m2'; this.rnd = rnd; [this.tough, this.tanks] = TOUGH[id] ?? [1, 1]; this.boxes = layout(this.id);
    this.parts = {}; for (const b of this.boxes) this.parts[b.part] = 1;
    this.eng = Object.keys(this.parts).filter(k => /^engine_\d/.test(k)); if (!this.eng.length) this.eng = null; this.oils = null; // eng: the engines of a type that has several (engine_1 ... from the left). oils: which of them are losing oil, and how fast
    this.fire = 0; this.fireAt = null; this.oil = 0; this.leak = 0; this.dead = null; this.lost = null; this.news = []; // news: what has just happened, for whoever tells the player
  }
  has(k) { return k in this.parts; }
  // ---------- where
  // the part nearest to a point (aircraft axes): for blast and splinters, which have no path
  at(p) { let best = null, bd = 1e9; for (const b of this.boxes) { const dx = Math.max(Math.abs(p.x - b.c[0]) - b.h[0], 0), dy = Math.max(Math.abs(p.y - b.c[1]) - b.h[1], 0), dz = Math.max(Math.abs(p.z - b.c[2]) - b.h[2], 0), d = dx * dx + dy * dy + dz * dz - (b.kind === 'wing' || b.kind === 'fuselage' ? 0 : .02); if (d < bd) { bd = d; best = b; } } return best.part; }
  // blast or splinters at p: the skin nearest to it takes v, and now and then something under that skin takes a share
  blast(p, v) { if (this.dead) return null; let skin = null, sd = 1e9, inner = null, id = 1e9;
    for (const b of this.boxes) { const d = Math.hypot(Math.max(Math.abs(p.x - b.c[0]) - b.h[0], 0), Math.max(Math.abs(p.y - b.c[1]) - b.h[1], 0), Math.max(Math.abs(p.z - b.c[2]) - b.h[2], 0)); if (SHELL.test(b.kind)) { if (d < sd) { sd = d; skin = b; } } else if (d < id) { id = d; inner = b; } }
    this.wound(v * .7, skin.part); if (inner && id < sd + 1.2 && this.rnd() < .35) this.wound(v * .4, inner.part); return skin.part; }
  // a round on its way from p to q (aircraft axes), doing v to what it meets. he: it bursts on the first thing it touches.
  // Returns null when it touches nothing, otherwise { part: the hit worth telling about, x, y, z: where it went in, list: every part hurt }
  strike(p, q, v, he = false, dry = false, grow = GROW) {
    if (this.dead) return null; const met = [];
    for (const b of this.boxes) { const t = cross(b, p, q, grow); if (t >= 0) met.push([t, b]); }
    if (!met.length) return null; met.sort((a, b) => a[0] - b[0]);
    const wound = dry ? () => { } : (v, k) => this.wound(v, k), t = met[0][0], at = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t }, list = [], fromBehind = q.z < p.z;
    if (he) { // the shell bursts where it goes in: the first part takes it, what lies within reach takes a share
      list.push(met[0][1].part); wound(v * 1.3, met[0][1].part);
      for (const b of this.boxes) { if (b === met[0][1] || list.includes(b.part)) continue; const d = Math.hypot(Math.max(Math.abs(at.x - b.c[0]) - b.h[0], 0), Math.max(Math.abs(at.y - b.c[1]) - b.h[1], 0), Math.max(Math.abs(at.z - b.c[2]) - b.h[2], 0)); if (d < REACH) { list.push(b.part); wound(v * .65 * (1 - d / REACH), b.part); } }
    } else { let e = 1; // a solid round goes on through, losing something in everything it crosses
      for (const [, b] of met) { if (e < .12 || list.length > 3) break; if (list.includes(b.part)) continue;
        if (b.kind === 'pilot' && fromBehind && this.rnd() < (ARMOUR[this.id] ?? 0)) { e = 0; list.push('armour'); break; }
        list.push(b.part); wound(v * e, b.part); e *= 1 - KIND[b.kind].soak; } }
    const told = list.filter(k => k !== 'armour').sort((a, b) => RANK.indexOf(kindOf(a)) - RANK.indexOf(kindOf(b)))[0] ?? null;
    return { part: told, ...at, list };
  }
  // ---------- what
  // v damage to a part; with no part named, to any part by its size (flak, tests)
  hit(v, part) { if (this.dead) return null; if (!part || !(part in this.parts)) { let w = 0; for (const b of this.boxes) w += b.size; let r = this.rnd() * w; for (const b of this.boxes) { r -= b.size; if (r <= 0) { part = b.part; break; } } } this.wound(v, part); return part; }
  wound(v, k) {
    if (this.dead) return; const q = this.parts, kind = kindOf(k), was = q[k], small = Math.min(1, v / .14); v /= this.tough; // small: a rifle-calibre round seldom sets anything alight
    q[k] = Math.max(0, was - v / KIND[kind].strength * (.6 + .8 * this.rnd()));
    if (k === 'engine') { if (this.rnd() < v * .9 * this.tanks * small) this.light('engine'); if (!this.oil && this.rnd() < v * 2.4 * Math.sqrt(small)) { this.oil = .35 + .65 * this.rnd(); this.news.push('Oil leak: the engine will not last'); } }
    else if (kind === 'engine') { if (this.rnd() < v * .9 * this.tanks * small) this.light(k); if (!this.oils?.[k] && this.rnd() < v * 2.4 * Math.sqrt(small)) { (this.oils ??= {})[k] = .35 + .65 * this.rnd(); this.news.push(`${partName(k)}: oil leak`); } } // one engine of several: its own fire, its own oil
    if (kind === 'tank') { if (this.rnd() < v * 1.5 * this.tanks * small) this.light(k); else if (this.rnd() < v * 3) this.leak = Math.max(this.leak, .5); if (q[k] <= .02 && this.fire > 0) q[k] = Math.max(q[k], .25); } // a tank burns before it bursts
    if (q[k] > 0 || was <= 0) return;
    const side = k.includes('left') ? 'left' : k.includes('right') ? 'right' : null;
    if (kind === 'spar') this.kill(`${SIDE[side]} wing lost`, side);
    else if (k === 'fuselage_tail' || k === 'fuselage_rear') this.kill('Tail lost', 'tail');
    else if (k === 'fuselage_front') this.kill('Broke up in the air', 'all');
    else if (kind === 'stabilizer' && q.stabilizer_left <= 0 && q.stabilizer_right <= 0) this.kill('Tail lost', 'tail');
    else if (kind === 'pilot') { if (q.copilot > 0) this.news.push('Pilot killed: the co-pilot has the controls'); else this.kill('Pilot killed', 'pilot'); }
    else if (k === 'copilot' && q.pilot <= 0) this.kill('Both pilots killed', 'pilot');
    else if (kind === 'crew') this.news.push(`${partName(k)} killed`);
    else if (kind === 'controls') this.news.push('Control cables cut');
    else if (kind === 'gear' || kind === 'rocket') this.news.push(`${partName(k)} wrecked`); // rockets: those not yet lit will not light now
    else if (kind === 'warhead') this.kill('Warhead exploded', 'all');
  }
  light(k) { if (this.fire <= 0) { this.fireAt = k; this.news.push(k === 'engine' ? 'Engine on fire' : `${partName(k)} on fire`); } this.fire = Math.max(this.fire, k === 'engine' || this.eng?.includes(k) ? .5 : .65); }
  kill(why, lost) { if (this.dead) return; this.dead = why; this.lost = lost; if (lost !== 'tail' && lost !== 'pilot') this.fire = Math.max(this.fire, .6); }
  // time passes. speed (m/s indicated) above `blow` blows a fire out; load = g pulled as a share of what the sound airframe stands
  step(dt, speed, blow = 150, load = 0) {
    const q = this.parts; if (this.dead) return;
    if (this.oil > 0 && q.engine > 0) { q.engine = Math.max(0, q.engine - this.oil * .011 * dt); if (q.engine <= 0) this.news.push('Engine seized'); }
    if (this.oils) for (const e in this.oils) if (q[e] > 0) { q[e] = Math.max(0, q[e] - this.oils[e] * .011 * dt); if (q[e] <= 0) this.news.push(`${partName(e)}: seized`); }
    if (this.fire > 0) { const k = this.fireAt ?? 'engine';
      this.fire += (speed > blow ? -.25 : this.tanks > 1 ? .01 : -.03) * dt; if (this.fire <= 0) { this.fire = 0; this.fireAt = null; this.news.push('Fire out'); return; }
      if ('engine' in q) q.engine = Math.max(k === 'engine' ? 0 : Math.min(.1, q.engine), q.engine - (k === 'engine' ? .03 : .008) * dt); // a fire elsewhere leaves the engine a tenth, but gives nothing back: an engine already below that, or dead, stays as it is
      else if (this.eng?.includes(k)) q[k] = Math.max(0, q[k] - .03 * dt); // one of several engines burns: the others run on
      if (kindOf(k) === 'tank') { const burn = this.tanks > 1 ? BURN : 1; /* a tank with no protection: nothing slows the fuel that feeds the fire */ q[k] = Math.max(0, q[k] - .03 * dt * this.tanks * burn); const side = k.includes('left') ? 'left' : k.includes('right') ? 'right' : null; if (side) q[`spar_${side}_inner`] = Math.max(0, q[`spar_${side}_inner`] - .012 * dt * this.tanks * burn); // the fire eats the spar next to it
        if (q[k] <= 0) return this.kill('Fuel tank exploded', 'fuel'); if (side && q[`spar_${side}_inner`] <= 0) return this.kill(`${SIDE[side]} wing burnt off`, side); }
      else { const t = Object.keys(q).filter(n => kindOf(n) === 'tank'); if (t.length && this.rnd() < .02 * dt * this.tanks) { this.fireAt = t[this.rnd() * t.length | 0]; this.news.push('The fire has reached the fuel'); } } }
    for (const side of ['left', 'right']) { const s = Math.min(q[`spar_${side}_inner`], q[`spar_${side}_mid`]); if (s < .8 && Math.abs(load) > .35 + .8 * s) this.kill(`${SIDE[side]} wing folded under the load`, side); } // a shot-up spar does not stand a hard pull
  }
  // ---------- how it flies now (read by the flight model)
  get effect() {
    const q = this.parts, k = this.dead ? 1 : 0, d = v => 1 - v, wing = s => WING.inner * d(q[`wing_${s}_inner`]) + WING.mid * d(q[`wing_${s}_mid`]) + WING.outer * d(q[`wing_${s}_outer`]), L = wing('left'), R = wing('right');
    const tailLost = this.lost === 'tail', stab = (q.stabilizer_left + q.stabilizer_right) / 2, cables = .12 + .88 * q.controls;
    const elevator = tailLost ? .04 : cables * (.15 + .85 * (q.elevator_left + q.elevator_right) / 2) * (.3 + .7 * stab), rudder = tailLost ? .04 : cables * (.1 + .9 * q.rudder) * (.4 + .6 * q.fin);
    const E = this.eng ? this.eng.map(e => k ? 0 : clamp(q[e] * 1.6, 0, 1)) : null, pilot = 'copilot' in q ? Math.min(d(q.pilot), d(q.copilot)) /* two pilots: the sounder one flies */ : d(q.pilot);
    const out = { power: E ? E.reduce((a, b) => a + b, 0) / E.length : k ? 0 : clamp((q.engine ?? 1) * 1.6, 0, 1), rockets: (q.rocket ?? 1) > 0, lift: 1 - .22 * (L + R) - (k && this.lost !== 'pilot' ? .3 : 0),
      roll: k && (this.lost === 'left' || this.lost === 'right') ? (this.lost === 'right' ? 2.2 : -2.2) : (R - L) * .42 + (d(q.aileron_right) - d(q.aileron_left)) * .05,
      drag: 1 + .55 * (L + R) + .25 * d(stab) + .3 * d((q.fuselage_front + q.fuselage_rear) / 2) + k * (this.lost === 'pilot' ? 0 : 1.5),
      aileron: k ? 0 : (.12 + .88 * (q.aileron_left + q.aileron_right) / 2) * (1 - .25 * (L + R)), elevator, rudder, control: Math.min(elevator, rudder), yawStab: tailLost ? .1 : .3 + .7 * q.fin,
      pilot, gear: (q.gear_left ?? 1) > .35 && (q.gear_right ?? 1) > .35, flaps: q.flap_left > .3 && q.flap_right > .3 };
    if (E) out.engines = E; /* each engine's share of its power, from the left: the flight model turns the nose towards the weaker side */ return out;
  }
  // the old five words, for whoever wants the state at a glance (the AI's decision to go home, the tests)
  get groups() { const q = this.parts, m = (...k) => Math.min(...k.map(n => q[n] ?? 1)), tanks = Object.keys(q).filter(n => kindOf(n) === 'tank');
    return { engine: this.eng ? this.eng.reduce((a, e) => a + q[e], 0) / this.eng.length : q.engine ?? 1, left: m('spar_left_inner', 'spar_left_mid', 'wing_left_inner', 'wing_left_mid'), right: m('spar_right_inner', 'spar_right_mid', 'wing_right_inner', 'wing_right_mid'), tail: m('fuselage_rear', 'fuselage_tail', 'controls', 'fin') * Math.min(1, (q.stabilizer_left + q.stabilizer_right) / 1.2), fuel: m(...tanks), pilot: q.pilot }; }
  get worst() { let w = 1; for (const k in this.parts) w = Math.min(w, this.parts[k]); return this.oil || this.leak ? Math.min(w, .9) : w; }
  get sum() { let s = 0; for (const k in this.parts) s += this.parts[k]; return s; }
  get smoke() { return this.fire > 0 ? 1 : this.oil > 0 || this.parts.engine < .55 || this.oils || this.eng?.some(e => this.parts[e] < .55) ? .5 : 0; }
  // what is wrong, in the words of an instrument panel
  get faults() { const q = this.parts, f = [], S = { left: 'L', right: 'R' }; if (this.fire > 0) f.push('FIRE'); if (q.engine <= 0) f.push('ENGINE DEAD'); else if (this.oil > 0) f.push('OIL LEAK'); else if (q.engine < .6) f.push('ENGINE DAMAGED');
    if (this.eng) this.eng.forEach((e, i) => { if (q[e] <= 0) f.push(`ENGINE ${i + 1}: DEAD`); else if (this.oils?.[e]) f.push(`ENGINE ${i + 1}: OIL LEAK`); else if (q[e] < .6) f.push(`ENGINE ${i + 1}: DAMAGED`); });
    if (this.leak) f.push('FUEL LEAK');
    for (const s of ['left', 'right']) { if (Math.min(q[`spar_${s}_inner`], q[`spar_${s}_mid`]) < .6) f.push(`${S[s]} SPAR WEAK`); if (q[`aileron_${s}`] < .5) f.push(`${S[s]} AILERON`); }
    if (q.controls < .6) f.push('CONTROL CABLES'); if ((q.elevator_left + q.elevator_right) / 2 < .6) f.push('ELEVATOR'); if (q.rudder < .5 || q.fin < .5) f.push('RUDDER'); if (q.rocket <= 0) f.push('ROCKETS DEAD');
    if ((q.gear_left ?? 1) <= .35 || (q.gear_right ?? 1) <= .35) f.push('GEAR'); if (q.flap_left <= .3 || q.flap_right <= .3) f.push('FLAPS'); if (q.pilot < .97) f.push('PILOT WOUNDED');
    for (const c of ['gunner', 'observer']) if (c in q && q[c] <= 0) f.push(`${c.toUpperCase()} DEAD`);
    for (const c in q) if (c !== 'gunner' && c !== 'observer' && CREW.test(c) && q[c] <= 0) f.push(`${partName(c).toUpperCase()} DEAD`); return f; }
}
const BURN = 2.5; // how much faster an unprotected tank burns out than a self-sealing one: a Zero alight has some seven seconds, not seventeen
const REACH = 1.15; // m: how far the burst of a cannon shell tears at what is around it
export const GROW = .3; // m: a round passing this close to a part still hits it (the boxes are the bare structure, and nobody aims to the centimetre)
// how far any part of the aircraft is from its middle: a round farther off than this needs no closer look
export const reachOf = id => { let r = 0; for (const b of layout(MODELS[id] ? id : 'a6m2')) r = Math.max(r, Math.hypot(Math.abs(b.c[0]) + b.h[0], Math.abs(b.c[1]) + b.h[1], Math.abs(b.c[2]) + b.h[2])); return r + GROW + .5; };
