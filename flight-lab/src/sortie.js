// Who else is in the air: flights of both sides, each with a job, a ship it came from and, when it is gone, the next wave after it.
// The game (or a test) gives this file the means to make and remove aircraft; how they fly and fight is the pilots' business (ai.js).
import { Vector3 } from 'three';
import { alive, stallSpeed } from './ai.js';
import { ground } from './world.js';

const RAD = Math.PI / 180;
// what the air groups fly, by the era of the aircraft the player chose (aircraft.js: era, 'early' when it is not given)
export const KIND = { early: { USA: { fighter: 'f4f3', dive: 'sbd3', torp: 'tbf1' }, Japan: { fighter: 'a6m2', dive: 'd3a1', torp: 'b5n2' } },
  mid: { USA: { fighter: 'f4f4', dive: 'sbd3', torp: 'tbf1' }, Japan: { fighter: 'a6m3', dive: 'd3a2', torp: 'b5n2' } },
  late: { USA: { fighter: 'f6f3', dive: 'sbd5', torp: 'tbm3' }, Japan: { fighter: 'a6m5', dive: 'd4y1', torp: 'b5n2' } },
  jet: { USA: { fighter: 'f14a', dive: 'sbd5', torp: 'tbm3' }, Japan: { fighter: 'mig21', dive: 'd4y1', torp: 'b5n2' } } }; // jet: the fighters are the two jets; the bombers they cover or hunt stay the last propeller ones
export const groupOf = (spec, nation) => (KIND[spec.era] ?? KIND.early)[nation];
export const kindOf = spec => spec.role === 'Carrier fighter' ? 'fighter' : spec.role === 'Dive bomber' ? 'dive' : 'torp';
export const ALT = { fighter: 3700, dive: 3300, torp: 260 }; // m: the height each kind goes out at (torpedo aircraft higher when there is land on their way: clearWay)
const NAME = { fighter: 'fighters', dive: 'dive bombers', torp: 'torpedo bombers' };
// how many: [the player's wingmen, each flight that goes with him, patrol over each of his carriers, patrol over the enemy's first and second carrier,
// the enemy's dive bombers, torpedo bombers and their escort]
export const SIZE = { full: [3, 3, 2, 3, 2, 3, 3, 2], small: [1, 2, 1, 2, 0, 2, 0, 1] };
// a vic: number 2 on the leader's right, number 3 on his left, number 4 outside number 2. Metres right, up, behind
// The player's own flight is either side of him and ahead, where he can see it
// Aircraft are solid (collide.js), so a formation of large ones is as much wider as their wings are longer: these figures are for a span of up to 24 m (spread).
// At 45 m four-engined bombers flew wing tip to wing tip, and touched whenever one was a little out of its place
export const spread = span => Math.max(1, span / 24);
const slot = (i, out, own, span = 0) => { const k = Math.ceil(i / 2), side = i % 2 ? 1 : -1; return (own ? out.set(side * 36 * k, 9, -60 - 20 * (k - 1)) : out.set(side * 45 * k, -6 * k, 40 * k)).multiplyScalar(spread(span)); };
// the highest ground under the straight line between two points, looked at every 150 m
const landOn = (x0, z0, x1, z1) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 150)); let h = 0; for (let i = 0; i <= n; i++) h = Math.max(h, ground(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)); return h; };
// Torpedo aircraft come in low, so they begin where the way to the ship is over water: on the bearing asked for when that is clear, otherwise on the nearest
// clear one, looked for up to 96 degrees either side. Clear: no land under the line to the ship, nor under the lines to 1500 m either side of her, where they
// turn in. dir (a unit vector from the ship to where the flight begins) is turned to the bearing chosen, so that whoever asked can point the flight along it.
// Returns the height to begin at: ALT.torp over open water; where every bearing has land on it, the bearing asked for and enough height to clear that land.
// (On the Strait the ridge lies between the two carriers, and flights that began at 260 m on the far side of it flew into it.)
export function clearWay(ship, dir, d) { const x = dir.x, z = dir.z, s = ship.pos, over = (c, sn) => { const ux = x * c - z * sn, uz = x * sn + z * c, px = s.x + ux * d, pz = s.z + uz * d; return Math.max(landOn(px, pz, s.x, s.z), landOn(px, pz, s.x - uz * 1500, s.z + ux * 1500), landOn(px, pz, s.x + uz * 1500, s.z - ux * 1500)); };
  const straight = over(1, 0); if (straight <= 0) return ALT.torp;
  for (let i = 1; i <= 8; i++) for (const sg of [1, -1]) { const t = sg * i * .21, c = Math.cos(t), sn = Math.sin(t); if (over(c, sn) <= 0) { dir.set(x * c - z * sn, 0, x * sn + z * c); return ALT.torp; } }
  return Math.max(ALT.torp, straight + 150); }
// where a strike of this kind is when the game begins: so far from the ship it is going for, on the side it comes from. For torpedo aircraft `from` may be
// turned to a bearing that is clear of land (clearWay): read the heading from it after this call, not before
export function inbound(ship, from, kind, out = new Vector3()) { const d = kind === 'torp' ? 7500 : kind === 'dive' ? 6500 : 6800, alt = kind === 'torp' ? clearWay(ship, from, d) : ALT[kind]; return out.copy(ship.pos).addScaledVector(from, d).setY(alt); }

export class Sorties {
  // g: { make(id) -> a new unit with .ac, not yet placed; pilot(u, level): gives it u.ai and the rest; remove(u); level(nation) -> a skill;
  //      deckOK(ship) -> can she launch; deck(nation) -> a carrier of that side that can; up() -> is the player in the air; home(nation) -> a carrier of that side still afloat }
  constructor(g) { this.g = g; this.flights = []; this.t = 0; this.tick = 0; this.me = null; }
  reset() { this.flights.length = 0; this.t = 0; this.tick = 0; }
  add(f) { f = { units: [], wave: 0, next: null, gap: 75, hold: false, player: false, lead: null, ...f }; f.kind = kindOf({ role: f.role }); this.flights.push(f); return f; }
  // puts a flight in the air: its leader at `at`, heading `head` degrees, the others in their slots (wide: so many times farther apart)
  launch(f, at, head, kmh, wide = 1) {
    f.wave++; f.next = null; const h = head * RAD, fx = Math.sin(h), fz = -Math.cos(h), S = new Vector3();
    const own = f.player || f.guest != null; /* a flight whose leader is a player: every aircraft made here is a wingman */
    for (let n = 0; n < f.n; n++) { const i = own ? n + 1 : n, u = this.g.make(f.id), a = u.ac; if (i) slot(i, S, own, a.spec.span).multiplyScalar(wide); else S.set(0, 0, 0);
      a.spawn(new Vector3(at.x + fz * -S.x - fx * S.z, Math.max(at.y + S.y, 60), at.z + fx * S.x - fz * S.z), head, kmh ?? Math.max(1.7 * stallSpeed(a) * 3.6, a.spec.vmax * .7)); a.ctl.throttle = .9; a.engine = 1; a.ctl.airbrake = false; a.ctl.flap = 0;
      this.g.pilot(u, f.level ?? this.g.level(f.nation)); u.flight = f; u.no = i + 1; f.units.push(u); }
    this.order(f); return f; }
  // off the deck of her carrier: already flying, strung out ahead of the ship, and closing up as they go
  // An enemy flight that can use a deck starts on it instead (g.spot, given by the game): one aircraft at a time from the take-off place, the next when the
  // deck ahead is clear (step). Those of the player's own side still begin in the air: he may be standing on that deck himself
  fromShip(f) { if (this.g.spot && f.base && !f.base.field && this.me && f.nation !== this.me.ac.spec.nation && this.g.deckFit(f.id)) { f.wave++; f.next = null; f.deckQ = f.n; f.deckT = this.t; return f; }
    const s = f.base, at = new Vector3().copy(s.pos).addScaledVector(s.fwd, 1100).setY((s.info.deckZ ?? 15) + 180); return this.launch(f, at, Math.atan2(s.fwd.x, -s.fwd.z) / RAD, null, 4); }
  // who leads, who follows, who covers whom. Done again and again: leaders fall
  order(f) {
    const me = this.me && alive(this.me) ? this.me : null, live = f.units.filter(u => alive(u) && !u.ai.recovered), own = f.player || f.guest !== undefined, lead = f.player ? me : f.guest !== undefined ? (f.guest && alive(f.guest) ? f.guest : null) : live[0]; f.lead = lead ?? live[0] ?? null;
    const wf = f.ward, ward = wf ? (wf.player ? me : wf.lead && alive(wf.lead) ? wf.lead : null) : null, fighter = f.kind === 'fighter'; let i = own ? 1 : 0;
    for (const u of live) { const p = u.ai; p.base = f.base && !f.base.gone ? f.base : this.g.home(f.nation); p.leading = false; p.wait = false;
      if (u === lead || !lead) { p.lead = null; p.leading = live.length > 1; if (f.job === 'escort' && ward) { p.lead = ward; p.slot.set(70, 320, 240); } if (!lead && f.player) { p.lead = null; } p.wait = f.hold; i = Math.max(i, 1); }
      else { p.lead = lead; slot(i++, p.slot, own, Math.max(u.ac.spec.span, lead.ac.spec.span)); p.dropWith = !!f.follow; }
      if (f.job === 'cap') { p.cap = p.ward = f.base && !f.base.gone ? f.base : null; p.leash = 8000; p.capAlt = 2800; }
      else if (f.job === 'escort') { p.ward = ward; p.leash = ward ? 3000 : 0; }
      else if (fighter) { p.ward = null; p.leash = p.lead ? 2800 : 0; } // a wingman fights what comes near his leader
      if (f.job === 'strike' && f.target && !f.target.gone && !p.ship) p.ship = f.target; }
  }
  // the flights for a player in this aircraft. mode: 'air' (already on the way) or anything else (he starts on a deck or a field)
  // m: { id: 'free', 'strike', 'defend' or 'island' (mission.js), field: the airfield as a ship that does not move, target: the ship his side goes for when it is not the enemy's carrier,
  // cap: false = no enemy fighters over their carriers, raid: false = no enemy strike on his carrier (chapters of a legend) }
  start(me, fleet, mode, size = 'full', m = {}) {
    this.reset(); this.me = me; const id = m.id ?? 'free', strike = id === 'free' || id === 'strike'; const N = SIZE[size] ?? SIZE.full, spec = me.ac.spec, mine = spec.nation, theirs = mine === 'USA' ? 'Japan' : 'USA', kind = kindOf(spec), japan = mine === 'Japan', air = mode === 'air';
    const cv = n => fleet.filter(s => s.nation === n && s.info.type === 'carrier' && !s.gone), my = cv(mine), en = cv(theirs), home = my[0], target = en[0]; if (!home || !target) return this; const goal = m.target && !m.target.gone ? m.target : target; /* goal: the ship his side goes for, which a chapter may name; target stays the enemy's carrier, where their aircraft come from */
    const from = new Vector3(japan ? -1 : 1, 0, .55).normalize(), a = me.ac, mh = Math.atan2(a.fwd.x, -a.fwd.z) / RAD, P = new Vector3();
    const mk = (nation, k, n, job, o) => n > 0 ? this.add({ name: `${nation === mine ? 'Friendly' : 'Enemy'} ${NAME[k]}`, nation, id: groupOf(spec, nation)[k], role: k === 'fighter' ? 'Carrier fighter' : k === 'dive' ? 'Dive bomber' : 'Torpedo bomber', n, job, ...o }) : null;
    // his own flight
    const wing = this.add({ name: 'Your flight', nation: mine, id: spec.id, role: spec.role, n: spec.noGear ? 0 : N[0], job: 'wing', player: true, /* nobody else flies an Ohka: he goes alone, under the fighters */ base: home, target: strike ? goal : null, follow: id === 'island', level: 'regular' });
    if (wing.n) air ? this.launch(wing, a.pos, mh, a.vel.length() * 3.6) : this.launch(wing, P.copy(home.pos).addScaledVector(home.right, 700).setY(600), mh);
    // the rest of the strike: the other bombers, and fighters to cover him when he flies a bomber himself
    for (const k of ['dive', 'torp', 'fighter']) { if (k === kind || id === 'defend' || !strike && k !== 'fighter') continue; const f = mk(mine, k, N[1], k === 'fighter' ? 'escort' : 'strike', { base: home, target: goal, ward: k === 'fighter' ? wing : null, hold: !air }); if (!f) continue; // in a mission the other bombers are only leaving the deck now: his own section goes in first
      if (!air || id === 'strike' && k !== 'fighter') this.fromShip(f); else if (k === 'fighter') this.launch(f, P.copy(a.pos).addScaledVector(a.fwd, -240).setY(a.pos.y + 320), mh); else { const way = from.clone(); inbound(goal, way, k, P); this.launch(f, P, Math.atan2(-way.x, way.z) / RAD); } } // way: the bearing they are put on, which for torpedo aircraft is one clear of land
    // fighters over the carriers of both sides
    if (id !== 'island') my.forEach(s => { const f = mk(mine, 'fighter', N[2], 'cap', { base: s }); if (f) this.launch(f, P.copy(s.pos).addScaledVector(s.right, 1500).setY(2800), Math.atan2(s.fwd.x, -s.fwd.z) / RAD); });
    if (strike && m.cap !== false) en.forEach((s, j) => { const f = mk(theirs, 'fighter', N[3 + Math.min(j, 1)], 'cap', { base: s }); if (f) this.launch(f, P.copy(s.pos).addScaledVector(s.right, 1500).setY(2800), Math.atan2(s.fwd.x, -s.fwd.z) / RAD); });
    if (strike && m.cap !== false && this.g.spot) en.forEach((s, j) => mk(theirs, 'fighter', Math.ceil(N[3 + Math.min(j, 1)] / 2), 'cap', { base: s, alert: 6000, once: true })); // and some kept on her deck, which take off when he comes within 6 km: easy to catch as they roll, a nuisance once they are up
    if (id === 'island' && m.field) { const s = m.field, f = mk(theirs, 'fighter', N[3] + 1, 'cap', { base: s, gap: 70 }); if (f) this.launch(f, P.copy(s.pos).addScaledVector(s.right, 1500).setY(2800), 0); return this; } // fighters from the field, and more of them while it lasts
    if (m.raid === false) return this; // a chapter in which nobody comes for his carrier
    // the enemy's own strike, on its way to his carrier: again and again when the game is to keep her afloat
    const gap = id === 'defend' ? 45 : 100, near = id === 'defend' ? 1500 : 0, more = id === 'defend' ? 1 : 0;
    const dir = new Vector3().copy(target.pos).sub(home.pos).setY(0).normalize(), way = new Vector3(), over = new Vector3(); let cover = null;
    for (const [k, n, d] of [['dive', N[5] + more, 9000], ['torp', N[6] + more, 10000]]) { const f = mk(theirs, k, n, 'strike', { base: target, target: home, gap, raid: id === 'defend' ? { ship: home, dir: dir.clone(), d: d - near, alt: ALT[k] } : null }); if (!f) continue;
      way.copy(dir); const alt = k === 'torp' ? clearWay(home, way, d - near) : ALT[k]; this.launch(f, P.copy(home.pos).addScaledVector(way, d - near).setY(alt), Math.atan2(-way.x, way.z) / RAD); if (!cover) { cover = f; over.copy(way); } } // the torpedo aircraft on a bearing clear of land, as near to the line between the carriers as there is one
    if (cover) { const f = mk(theirs, 'fighter', N[7], 'escort', { base: target, ward: cover, gap, raid: id === 'defend' ? { ship: home, dir: dir.clone(), d: 9250 - near, alt: ALT.dive + 350 } : null }); if (f) this.launch(f, P.copy(cover.lead.ac.pos).addScaledVector(over, 250).setY(ALT.dive + 350), Math.atan2(-over.x, over.z) / RAD); }
    return this;
  }
  // The other player's own flight (two players, carrier battle, on the host's machine): aircraft like his, led by `u`, his aircraft as this machine shows it.
  // It goes up once in a battle, beside him, when he is first seen flying (step). Called again when the unit that shows him is replaced, and with nothing when he has left:
  // what is left of the flight then flies on by itself.
  wing(u, fleet, size = 'full') { let f = this.flights.find(f => f.guest !== undefined); if (!u) { if (f) f.guest = null; return null; }
    if (f && !f.wave) { this.flights.splice(this.flights.indexOf(f), 1); f = null; } /* not yet in the air: he may have changed his aircraft, or his navy */
    if (f) { f.guest = u; return f; } const spec = u.ac.spec, cv = own => fleet.find(s => (s.nation === spec.nation) === own && s.info.type === 'carrier' && !s.gone) ?? null;
    return this.add({ name: 'His flight', nation: spec.nation, id: spec.id, role: spec.role, n: spec.noGear ? 0 : (SIZE[size] ?? SIZE.full)[0], job: 'wing', guest: u, base: cv(true), target: cv(false), level: 'regular' }); }
  // the next raid on a ship: from so far out, each time from a little farther round
  raid(f) { const o = f.raid, t = (f.wave % 2 ? 1 : -1) * .45 * Math.ceil(f.wave / 2), c = Math.cos(t), s = Math.sin(t), way = new Vector3(o.dir.x * c - o.dir.z * s, 0, o.dir.x * s + o.dir.z * c), alt = f.kind === 'torp' ? clearWay(o.ship, way, o.d) : o.alt;
    return this.launch(f, new Vector3(o.ship.pos.x + way.x * o.d, alt, o.ship.pos.z + way.z * o.d), Math.atan2(-way.x, way.z) / RAD); }
  step(dt) {
    this.t += dt; if ((this.tick -= dt) > 0) return; this.tick = .5;
    for (const f of this.flights) {
      for (let i = f.units.length; i--;) { const u = f.units[i], p = u.ai; if (p.recovered || p.done && p.away > 240 || (u.dead || u.ac.crashed) && this.t - (u.goneT ??= this.t) > 18) { if (p.recovered) f.back = (f.back ?? 0) + 1; this.g.remove(u); f.units.splice(i, 1); } }
      if (f.hold && this.g.up()) f.hold = false;
      if (f.alert) { const s = f.base; if (s && !s.gone && this.g.deckOK(s) && this.g.near(s, f.alert)) { f.alert = 0; this.fromShip(f); } continue; } /* the fighters kept on deck: up when an enemy player comes this near */
      if (f.deckQ) { const s = f.base; if (!s || s.gone || !this.g.deckOK(s)) f.deckQ = 0; /* her deck is wrecked: those not yet off stay aboard */
        else if (this.t >= f.deckT && this.g.clear(s)) { const u = this.g.make(f.id); this.g.spot(u, s); this.g.pilot(u, f.level ?? this.g.level(f.nation)); u.ai.deck = s; u.flight = f; u.no = f.n - f.deckQ + 1; f.units.push(u); if (f.deckQ-- === f.n) this.g.say?.(f, s); f.deckT = this.t + 7; }
        this.order(f); continue; }
      if (f.once && f.wave && !f.units.some(u => alive(u))) continue; /* scrambled once: no second wave */
      if (f.guest !== undefined) { const g = f.guest, a = g?.ac; if (!f.wave && f.n && g && alive(g) && !a.onGround && a.pos.y > 150) { const v = a.vel.length() * 3.6; this.launch(f, a.pos, Math.atan2(a.fwd.x, -a.fwd.z) / RAD, v > 250 ? v : null); } else this.order(f); continue; } /* once, and no second wave: as with the host's own flight */
      if (!f.units.some(u => alive(u)) && !f.player) { f.next ??= this.t + f.gap; if (this.t >= f.next) { if (f.raid && !f.raid.ship.gone) this.raid(f); else { const b = f.base && !f.base.gone && this.g.deckOK(f.base) ? f.base : f.base?.field ? null : this.g.deck?.(f.nation); if (b) { f.base = b; this.fromShip(f); } else f.next = this.t + 30; } } continue; } // from another carrier of his side when his own cannot launch // the next wave, when her deck can still send one
      this.order(f); }
  }
}
