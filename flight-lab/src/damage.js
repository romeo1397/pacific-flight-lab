// Damage as it happens inside a ship: every hit lands in a compartment, and what is in there decides what follows.
// No total hit points. A ship is lost when the water wins, when it rolls over, or when a magazine goes.
// Layouts are simplified (EST); ship axes: x starboard, y up from the waterline, z aft from amidships.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const LABEL = { magazine: 'Magazine', boiler: 'Boiler room', engine: 'Engine room', hangar: 'Hangar', avgas: 'Aviation fuel', steering: 'Steering gear', bridge: 'Bridge', void: 'Hull', crew: 'Crew spaces', tubes: 'Torpedo tubes', deck: 'Flight deck', gun: 'Main battery' };
// one slice per watertight section, from the bow: [type, share of length]
const PLAN = {
  carrier: [['void', .07], ['crew', .07], ['avgas', .06], ['magazine', .09], ['boiler', .09], ['boiler', .09], ['boiler', .09], ['engine', .10], ['engine', .10], ['magazine', .08], ['avgas', .05], ['crew', .06], ['steering', .05]],
  battleship: [['void', .08], ['crew', .09], ['magazine', .09], ['magazine', .08], ['boiler', .09], ['boiler', .09], ['engine', .10], ['engine', .09], ['magazine', .10], ['crew', .11], ['steering', .08]],
  cruiser: [['void', .08], ['crew', .09], ['magazine', .13], ['crew', .07], ['boiler', .10], ['boiler', .10], ['engine', .10], ['engine', .09], ['magazine', .10], ['crew', .08], ['steering', .06]],
  tone: [['void', .07], ['crew', .07], ['magazine', .12], ['magazine', .10], ['boiler', .10], ['boiler', .10], ['boiler', .09], ['engine', .10], ['engine', .10], ['crew', .09], ['steering', .06]], // all four turrets forward, so all magazines are forward too
  destroyer: [['void', .09], ['magazine', .11], ['crew', .12], ['boiler', .11], ['boiler', .11], ['engine', .12], ['engine', .10], ['magazine', .11], ['crew', .06], ['steering', .07]],
};
// men aboard, from the Wikipedia infoboxes (Portland: wartime figure). Where they are at action stations is an estimate: share of the men below decks per room, men at each deck mount
export const CREW = { cv6: 2217, sodak: 1793, fletcher: 329, akagi: 1630, haruna: 1360, kagero: 240, portland: 952, tone: 874 };
const SHARE = { crew: 3, void: .3, magazine: .6, boiler: 1.1, engine: 1.1, avgas: .3, steering: .3, hangar: 1.6, bridge: 1.2, tubes: .4 }, GUNNERS = { l20: 3, q40: 9, us5: 10, us5t: 18, us525: 9, jp25: 6, jp127: 12 }, TURRET = { battleship: 70, cruiser: 34 };
const GRADE = { // armour: metres a bomb still travels after the armoured deck; tds: share of a torpedo hit the side protection soaks up
  carrier: { tds: .45, deckArmour: .35, hull: 1, crew: 1 }, battleship: { tds: .62, deckArmour: .85, hull: 1.35, crew: 1.15 }, cruiser: { tds: .18, deckArmour: .35, hull: .95, crew: 1 }, destroyer: { tds: 0, deckArmour: 0, hull: .75, crew: .9 } };
export const WEAPONS = { crash: { kg: 2500, he: 25, pen: 2.5 }, crashTorp: { kg: 850, he: 200, pen: 3 }, /* an aircraft that flies into a ship: two or three tons at speed and its fuel, through a wooden deck and no further; and the torpedo it still carried, going off where it struck. Bombs aboard count as themselves. EST */ hvar: { kg: 21, he: 3.4, pen: 3 }, /* the head of a 5 in rocket: a small semi-armour-piercing shell, arriving fast */ bomb60: { kg: 60, he: 24, pen: 3.5 }, bomb250: { kg: 250, he: 60, pen: 11 }, bomb454: { kg: 454, he: 200, pen: 9.5 }, torp: { kg: 800, he: 215 },
  us100: { kg: 45, he: 25, pen: 2.5 }, us500: { kg: 227, he: 120, pen: 7 }, us1000: { kg: 454, he: 240, pen: 9.5 }, jp60: { kg: 60, he: 23, pen: 3 }, jp250: { kg: 250, he: 60, pen: 11 }, jp250l: { kg: 241, he: 96, pen: 6 }, jp500: { kg: 500, he: 100, pen: 15.5 }, jp800: { kg: 800, he: 30, pen: 24 }, ohka: { kg: 1200, he: 520, pen: 7 },
  tallboy: { kg: 5443, he: 2358, pen: 14 }, grandslam: { kg: 9979, he: 4144, pen: 16 }, us1600: { kg: 726, he: 98, pen: 17 }, us2000: { kg: 955, he: 507, pen: 11 }, tinytim: { kg: 569, he: 67, pen: 5 },
  us4000: { kg: 1907, he: 1525, pen: 2.5 }, cookie: { kg: 1786, he: 1360, pen: 2 }, pumpkin: { kg: 5340, he: 2900, pen: 4 }, /* thin cases: they burst on the first deck or the second. pen of all of these: EST */
  littleboy: { kg: 4400, he: 4500, pen: 12 }, atom1: { kg: 4400, he: 4500, pen: 12 }, atom2: { kg: 3000, he: 620, pen: 1.5 }, atom3: { kg: 450, he: 240, pen: 1 } }; /* the atomic bomb does not hit a ship: main.js (atom) deals her blows of these three kinds by how far she lies from the burst (crushed and opened; swept by blast and fire; her upper works torn). littleboy itself only if one falls on a deck unarmed. All EST */ /* Tallboy: it goes through any deck there is; pen is how far its delay fuze lets it travel inside the ship before it bursts (EST). BIG below is the one rule made for it; test/bombers.mjs shows what comes of it for every ship */ // pen (m through ordinary decks): EST. The Ohka's is how far it goes in before its fuzes fire, not what it can pierce

// A charge of more than 640 kg (of the weapons above only the Tallboy: 2.4 t). The rules in bomb() wreck the rooms round the burst and start fires, but they open the hull only a little: right for a bomb
// that bursts between decks, wrong for one that lifts the ship. So a big charge also tears the bottom out under the rooms within its reach, wherever in the hull it bursts (one that has gone right through
// a small ship bursts under her keel); it breaks a destroyer's back; and beside a ship it opens the side as a torpedo does. BIG is 0 for every other weapon, so nothing changes for them. TEAR: EST, set so that
// one Tallboy seldom sinks a battleship and two do about half the time (Tirpitz: crippled by one in September 1944, capsized after two and several near misses in November). What sinks a ship here is
// water against her reserve of buoyancy, so making the tear stronger or wider changes little: one hit floods its own neighbourhood and no more.
const BIG = w => Math.max(0, Math.cbrt(w.he / 60) - 2.2), TEAR = 2, REACH = 1.5; /* REACH: the bottom is torn over one and a half times the radius in which rooms are wrecked (31 m for the Tallboy) */
export class ShipDamage {
  constructor(info, rnd = Math.random) {
    this.info = info; this.rnd = rnd; this.g = GRADE[info.type]; this.t = 0; this.events = []; this.comps = []; this.wounds = []; this.sunk = null; this.list = 0; this.trim = 0; this.sink = 0; this.rudderJam = null; this.flightDeck = 1; this.guns = info.mounts.map(() => 1); this.turrets = info.turrets.map(() => 1);
    const L = info.L, B = info.B, T = info.T; let z = -L / 2, n = 0;
    for (const [type, share] of PLAN[info.id] ?? PLAN[info.type]) { const z1 = z + share * L, zc = (z + z1) / 2, beam = Math.max(this.beam(zc), .5), len = z1 - z; /* .5: the foremost section of a destroyer has its middle ahead of the waterline; it still has some width and holds some water */
      for (const side of [-1, 0, 1]) { const w = side ? .27 : .46, x0 = side ? side * beam * .73 : 0; this.comps.push({ i: this.comps.length, sec: n, side, type: side ? 'void' : type, z0: z, z1, x: x0, hw: beam * w / (side ? 2 : 1), y0: -T, y1: info.D * .55, vol: len * beam * 2 * w * .5 * (T + 1.5) * .72, flood: 0, breach: 0, fire: 0, hp: 1, leak: 0 }); } z = z1; n++; }
    this.sections = n; const box = (type, z0, z1, x0, x1, y0, y1) => this.comps.push({ i: this.comps.length, sec: -1, side: 0, type, z0, z1, x: (x0 + x1) / 2, hw: (x1 - x0) / 2, y0, y1, vol: 0, flood: 0, breach: 0, fire: 0, hp: 1, leak: 0, up: true });
    if (info.type === 'carrier') { const h = info.deckZ; for (let i = 0; i < 4; i++) box('hangar', -L * .37 + i * L * .19, -L * .37 + (i + 1) * L * .19, -B * .44, B * .44, info.D * .7, h - .8); }
    if (info.type === 'destroyer') for (const k of info.nation === 'USA' ? [.50, .65] : [.51, .71]) box('tubes', (k - .5) * L - 4, (k - .5) * L + 4, -2, 2, info.D, info.D + 2.5);
    const br = info.type === 'carrier' ? (info.nation === 'USA' ? [-.08 * L, .08 * L, 10, 17] : [-.10 * L, -.04 * L, -18, -13]) : info.type === 'battleship' ? [-.16 * L, .10 * L, -7, 7] : info.type === 'cruiser' ? (info.id === 'tone' ? [-.10 * L, .0, -5, 5] : [-.20 * L, -.09 * L, -5, 5]) : [-.23 * L, -.12 * L, -3.4, 3.4]; box('bridge', ...br, info.deckZ ?? info.D, (info.deckZ ?? info.D) + 12);
    this.reserve = info.disp * (info.type === 'destroyer' ? .34 : .38); this.people(); this.GM = info.type === 'destroyer' ? .9 : info.type === 'cruiser' ? 1.3 : info.type === 'carrier' ? 1.7 : 2.3; this.area = L * B * .74 * 1.025;
  }
  people() { // names for the rooms, and who is in them
    const seen = {}, many = {}; for (const c of this.comps) if (!c.side) many[c.type] = (many[c.type] ?? 0) + 1;
    for (const c of this.comps) { const n = seen[c.type] = (seen[c.type] ?? 0) + (c.side ? 0 : 1), l = LABEL[c.type]; c.name = c.side ? `${c.side < 0 ? 'Port' : 'Starboard'} side` : many[c.type] < 2 ? l : many[c.type] === 2 && !/engine|tubes/.test(c.type) ? `${n === 1 ? 'Forward' : 'After'} ${l.toLowerCase()}` : `${l} ${n}`; }
    this.aboard = CREW[this.info.id] ?? 300; this.killed = 0; this.gunners = this.info.mounts.map(m => GUNNERS[m.k] ?? 5); this.manned = this.guns.map(() => 1); this.order = this.guns.map(() => .04 + .92 * Math.random()); this.smothered = this.guns.map(() => false); this.fight = 1; this.beat = 0; this.onDeck = this.info.type === 'carrier' ? 160 : 0; const rest = Math.max(this.aboard * .5, this.aboard - this.gunners.reduce((a, b) => a + b, 0) - this.turrets.length * (TURRET[this.info.type] ?? 0) - this.onDeck), w = this.comps.reduce((a, c) => a + (c.side ? 0 : SHARE[c.type]), 0); for (const c of this.comps) c.men = c.side ? 0 : rest * SHARE[c.type] / w; }
  lose(c, share) { const n = c.men * clamp(share * (.6 + .8 * Math.random()), 0, 1); c.men -= n; this.killed += n; }
  // which deck guns can still fire. order: every gun has its own breaking point, so a ship in trouble falls silent gun by gun
  works(i) { return this.guns[i] > 0 && this.manned[i] >= .4 && this.order[i] < this.fight && !this.smothered[i]; }
  get gunsLeft() { let n = 0; for (let i = 0; i < this.guns.length; i++) if (this.works(i)) n++; return this.guns.length ? n / this.guns.length : 1; }
  battle() { const heel = Math.abs(this.list), r = this.water / this.reserve; // called twice a second
    this.fight = this.sunk || this.broken || heel > .30 || Math.abs(this.trim) > .13 ? 0 : clamp(1.15 - r * 1.25, 0, 1) * (this.power < .05 ? .55 : 1) * (this.bridgeUp === false ? .8 : 1) * clamp(1.1 - 1.8 * this.killed / this.aboard, 0, 1) * clamp(1.4 - heel * 4, 0, 1);
    const hot = this.comps.filter(c => c.fire > .30 && (c.up || c.y1 > 1)); this.info.mounts.forEach((m, i) => { this.smothered[i] = hot.some(c => m.p[2] > c.z0 - 4 && m.p[2] < c.z1 + 4 && c.fire > .3 + this.order[i] * .7); }); }
  loseGun(i, share) { const n = this.gunners[i] * clamp(share, 0, 1); this.gunners[i] -= n; this.killed += n; }
  loseDeck(n) { n = Math.min(this.onDeck, n); this.onDeck -= n; this.killed += n; }
  beam(z) { const w = this.info.wl; for (let i = 1; i < w.length; i++) if (z <= w[i][0]) { const [a, b] = [w[i - 1], w[i]]; return Math.max(0, a[1] + (b[1] - a[1]) * (z - a[0]) / Math.max(b[0] - a[0], .01)); } return .5; } // half the width of the waterline there. Never less than nothing: ahead of the stem the table would be carried on below zero (the hull is shorter at the waterline than over all)
  say(type, data = {}) { this.events.push({ type, ...data }); }
  wound(p, r, hot = 1) { this.wounds.push({ x: p.x, y: p.y, z: p.z, r, hot }); if (this.wounds.length > 14) { this.wounds.sort((a, b) => b.r - a.r); this.wounds.length = 14; } }
  near(p, r) { return this.comps.map(c => { const dz = Math.max(c.z0 - p.z, 0, p.z - c.z1), dx = Math.max(Math.abs(p.x - c.x) - c.hw, 0), dy = Math.max(c.y0 - p.y, 0, p.y - c.y1); return [c, Math.hypot(dx, dy, dz)]; }).filter(a => a[1] < r).sort((a, b) => a[1] - b[1]); }
  ignite(c, v) { const k = { hangar: 1.5, avgas: 2.2, magazine: .8, boiler: .9, engine: .7, tubes: 1.2, crew: .6, bridge: .6, void: .15, steering: .4 }[c.type] ?? .4; if (c.flood < .6) c.fire = clamp(c.fire + v * k, 0, 1.6); }
  damageGuns(p, r) { this.info.mounts.forEach((m, i) => { const d = Math.hypot(m.p[0] - p.x, m.p[1] - p.y, m.p[2] - p.z); if (d < r && this.guns[i] > 0) { this.guns[i] -= (1.25 - d / r) * 1.1; this.loseGun(i, (1.2 - d / r) * (this.guns[i] > 0 ? .4 : 1)); } }); this.info.turrets.forEach((t, i) => { if (Math.hypot(t.p[0] - p.x, t.p[1] - p.y, t.p[2] - p.z) < r * .6 && this.turrets[i] > 0) { this.turrets[i] -= .7; if (this.turrets[i] <= 0) { this.killed += (TURRET[this.info.type] ?? 0) * .5; this.say('lost', { what: 'gun', p }); } } }); }
  hurt(c, v, p) { if (v > .02) this.lose(c, v * .36); const was = c.hp; c.hp = Math.max(0, c.hp - v); if (was > .35 && c.hp <= .35) { this.say('lost', { what: c.type, p }); if (c.type === 'steering') this.rudderJam = (this.rnd() - .5) * 2; } }

  // a bomb passes through decks until its fuse runs out, then bursts in whatever is there
  bomb(kind, p, dir = { x: 0, y: -1, z: 0 }) {
    const w = WEAPONS[kind], arm = this.g.deckArmour, hitDeck = p.y; let depth = w.pen * (.55 + .7 * this.rnd()); const armourAt = this.info.type === 'carrier' ? this.info.D * .55 : this.info.D * .5;
    if (arm && hitDeck - depth < armourAt && this.rnd() < arm) depth = Math.max(.8, hitDeck - armourAt); if (kind === 'bomb60') depth = Math.min(depth, 3);
    const k = depth / Math.max(.2, -dir.y), q = { x: p.x + dir.x * k * .5, y: hitDeck - depth, z: p.z + dir.z * k * .5 }, R = Math.cbrt(w.he) * 1.55, hit = this.near(q, R), main = hit[0]?.[0] ?? this.near(q, 99)[0][0];
    this.wound(p, Math.cbrt(w.he) * .82, 1); this.damageGuns(p, R * 1.7);
    for (const [c, d] of hit) { const f = (1 - d / R) * Math.cbrt(w.he / 60) / this.g.hull; this.hurt(c, .62 * f, q); this.ignite(c, .55 * f * (.5 + this.rnd())); if (c.sec >= 0 && q.y < 1.5) c.breach += .10 * f; if (c.sec >= 0) c.leak += .25 * f; if (c.type === 'magazine' && c === main && this.rnd() < .30 * f) this.detonate(c); if (c.type === 'tubes' && this.rnd() < .5 * f) this.cook(c); }
    const big = BIG(w); if (big) { const qb = { x: q.x, y: Math.max(q.y, -this.info.T), z: q.z }; for (const [c, d] of this.near(qb, R * REACH)) if (c.sec >= 0) c.breach += TEAR * big * (1 - d / (R * REACH)) / this.g.hull; if (this.info.type === 'destroyer') this.broken = true; }
    if (this.info.type === 'carrier' && Math.abs(p.y - this.info.deckZ) < 2) { this.flightDeck = Math.max(0, this.flightDeck - .22 * Math.cbrt(w.he / 60)); this.loseDeck(this.onDeck * .05 * Math.cbrt(w.he)); }
    this.say('bomb', { p, q, he: w.he, comp: main.type, hits: hit.map(h => h[0].i) }); return main.type;
  }
  nearMiss(kind, p) { const w = WEAPONS[kind], d = Math.max(0, Math.abs(p.x) - this.beam(p.z)), R = Math.cbrt(w.he) * 2.6; if (d > R || Math.abs(p.z) > this.info.L / 2 + 3) return false; const f = (1 - d / R) / this.g.hull; for (const [c, e] of this.near({ x: Math.sign(p.x) * this.beam(p.z), y: -2, z: p.z }, 5 + 8 * BIG(w))) if (c.sec >= 0) { c.breach += (.13 + .9 * BIG(w)) * f * (1 - e / (6 + 8 * BIG(w))); c.leak += .15 * f; } this.say('nearmiss', { p }); return true; }
  torpedo(p) { // opens the side below the waterline over 10 to 15 metres
    const side = Math.sign(p.x) || 1, soak = this.g.tds, q = { x: side * this.beam(p.z) * .9, y: -Math.min(3.5, this.info.T * .7), z: p.z }; let main = null;
    for (const c of this.comps) { if (c.sec < 0) continue; const dz = Math.max(c.z0 - q.z, 0, q.z - c.z1); if (dz > 6.5) continue; const f = (1 - dz / 9) / this.g.hull;
      if (c.side === side) { c.breach += 1.5 * f; c.hp = 0; c.hit = true; main ??= c; } if (!c.side) { const in_ = 1 - soak * (.7 + .6 * this.rnd()); if (in_ > .15) { c.breach += .75 * f * in_; this.hurt(c, .9 * f * in_, q); this.ignite(c, .35 * in_); if (c.type === 'magazine' && dz === 0 && this.rnd() < .20 * in_) this.detonate(c); main = c; } c.leak += .3 * f; } if (c.side === -side) c.leak += .06 * f; }
    this.wound({ ...q, y: -.6 }, this.info.type === 'destroyer' ? 4.2 : 5.4, .5); if (this.info.type === 'destroyer') { this.broken = true; for (const c of this.comps) if (c.sec >= 0 && Math.abs((c.z0 + c.z1) / 2 - q.z) < this.info.L * .2) c.breach += .6; }
    if (Math.abs(p.z) > this.info.L * .43 && p.z > 0) { this.rudderJam ??= (this.rnd() - .5) * 2; this.say('lost', { what: 'steering', p: q }); } this.say('torpedo', { p: q, comp: main?.type ?? 'void' }); return main?.type;
  }
  strafe(p, dmg) { // machine guns and cannon: gun crews take cover or fall, splinters and small fires, never a hole that matters. dmg: 1 rifle calibre, 2.5 = 12.7 mm, 5 = 20 mm
    this.info.mounts.forEach((m, i) => { const d = Math.hypot(m.p[0] - p.x, m.p[1] - p.y, m.p[2] - p.z); if (d < 3 && this.guns[i] > 0) { this.manned[i] = Math.max(0, this.manned[i] - dmg * .09); this.loseGun(i, dmg * .018 * (1 - d / 4)); } }); this.loseDeck(this.rnd() < .05 * dmg ? 1 : 0);
    if (this.rnd() < .006 * dmg) { const c = this.near(p, 3.5).find(a => a[0].up || a[0].type === 'crew')?.[0]; if (c) { this.lose(c, .006); this.ignite(c, .10); } } }
  cook(c) { c.cooked = true; c.hp = 0; this.lose(c, .45); const p = { x: c.x, y: Math.max(c.y1, 1), z: (c.z0 + c.z1) / 2 }; this.wound(p, c.type === 'hangar' ? 6.5 : 4.5, 1); this.damageGuns(p, 14); for (const [n] of this.near(p, 12)) { this.hurt(n, .3, p); this.ignite(n, .35); if (n.sec >= 0) n.leak += .1; } if (c.type === 'hangar') this.flightDeck = Math.max(0, this.flightDeck - .3); this.say('secondary', { p, comp: c.type }); }
  detonate(c) { if (this.sunk) return; const p = { x: 0, y: 2, z: (c.z0 + c.z1) / 2 }; this.wound({ ...p, y: this.info.D }, this.info.type === 'destroyer' ? 8 : 13, 1); this.broken = true; this.damageGuns(p, this.info.L * .22); for (const n of this.comps) { const d = Math.abs((n.z0 + n.z1) / 2 - p.z); if (d < this.info.L * .17) { n.breach += this.info.type === 'destroyer' ? 9 : 2.5; n.hp = 0; this.lose(n, .95); this.ignite(n, .9); } else { this.lose(n, .15); n.leak += .5; if (this.info.type === 'destroyer') n.breach += 1.1; } } this.say('magazine', { p }); }

  step(dt) {
    this.t += dt; const L = this.info.L; let W = 0, Mx = 0, Mz = 0, boilers = 0, nb = 0, eng = 0, ne = 0; this.pw = this.power ?? 1; const crew = this.g.crew * (this.bridgeUp ? 1 : .7) * (.45 + .55 * this.pw);
    for (const c of this.comps) {
      if (c.sec >= 0) { // water: in through holes, through strained bulkheads from the neighbours, out through the pumps
        let q = c.breach * .032 * (1 - c.flood) * (1 + this.sink * .12); for (const n of this.comps) if (n.sec >= 0 && n !== c && Math.abs(n.sec - c.sec) + Math.abs(n.side - c.side) === 1 && n.flood > c.flood + .02) q += (.0012 + .010 * (c.leak + n.leak)) * (n.flood - c.flood) * (n.flood > .5 ? 1 : .4);
        if (this.sunk) q += .03 * (1 - c.flood); const pump = c.breach < .35 ? .0035 * crew * (c.flood > 0 ? 1 : 0) : 0; c.flood = clamp(c.flood + (q - pump) * dt, 0, 1); c.breach = Math.max(0, c.breach - (c.breach < .5 ? .0016 * crew * dt : 0)); if (c.flood > .5) c.fire = Math.max(0, c.fire - .2 * dt); if (c.flood > .7 && !c.drowned) { c.drowned = true; this.lose(c, .12); }
        const w = c.flood * c.vol * 1.025; W += w; Mx += w * c.x; Mz += w * (c.z0 + c.z1) / 2; }
      if (c.fire > 0) { // fire: feeds on what is stored there, spreads, reaches magazines; damage control works against it
        const fuel = { hangar: .012, avgas: .018, tubes: .006, magazine: .004 }[c.type] ?? -.001; c.burnt = (c.burnt ?? 0) + c.fire * dt; c.men && this.lose(c, .0012 * c.fire * dt); const left = c.burnt > 95 ? -.02 : 0; c.fire = clamp(c.fire + (fuel * Math.min(1, c.fire * 1.6) + left - .0125 * crew * (1.15 - .5 * Math.min(1, c.fire))) * dt, 0, 1.6); this.hurt(c, .006 * c.fire * dt, { x: c.x, y: c.y1, z: (c.z0 + c.z1) / 2 });
        if (c.fire > .35 && this.rnd() < .010 * c.fire * dt) { const n = this.near({ x: c.x, y: (c.y0 + c.y1) / 2, z: (c.z0 + c.z1) / 2 }, L * .11).map(a => a[0]).filter(n => n !== c && n.fire < .1 && n.type !== 'void'); if (n.length) this.ignite(n[this.rnd() * n.length | 0], .3); }
        if (!c.cooked && c.fire > .5 && (c.type === 'hangar' || c.type === 'avgas' || c.type === 'tubes') && this.rnd() < .022 * c.fire * dt) this.cook(c); if (c.type === 'magazine' && c.fire > .55 && c.flood < .3) { if (this.rnd() < .5 && c.fire > .3) c.fire -= .02 * crew * dt; if (this.rnd() < .006 * c.fire * dt) this.detonate(c); } }
      if (c.type === 'boiler') { nb++; boilers += c.hp > .35 && c.flood < .4 ? 1 : 0; } if (c.type === 'engine') { ne++; eng += c.hp > .35 && c.flood < .4 ? 1 : 0; } if (c.type === 'bridge') this.bridgeUp = c.hp > .3; if (c.type === 'steering' && this.rudderJam === null && c.flood > .7) this.rudderJam = (this.rnd() - .5) * 1.2; }
    for (let i = 0; i < this.manned.length; i++) if (this.manned[i] < 1) this.manned[i] = Math.min(1, this.manned[i] + dt * .02); // other men take over an abandoned gun after a while
    this.power = Math.min(boilers / nb, eng / ne); this.water = W; const r = W / this.reserve, ease = 1 - Math.exp(-dt / 9), heel = Math.atan(Mx / (this.info.disp * this.GM)) * (1 + 1.6 * r); this.list += (clamp(heel, -1.4, 1.4) - this.list) * ease; this.trim += (clamp(Mz / (this.info.disp * L * .95), -.22, .22) - this.trim) * ease;
    if (!this.sunk && (r > 1 || Math.abs(this.list) > .56)) { this.sunk = Math.abs(this.list) > .56 ? 'capsized' : 'foundered'; this.sunkAt = this.t; this.say('sunk', { how: this.sunk }); }
    if (this.sunk) { const a = this.t - this.sunkAt; this.sink += (.05 + .035 * a) * dt; this.list += Math.sign(this.list || 1) * (this.sunk === 'capsized' ? .032 : .006) * dt * (Math.abs(this.list) < 2.6 ? 1 : 0); this.trim = clamp(this.trim + Math.sign(this.trim || (this.broken ? 1 : .01)) * .004 * a * dt * .5, -.9, .9); this.power = 0; } else this.sink = W / this.area;
    if ((this.beat -= dt) <= 0) { this.beat = .5; this.battle(); }
    this.speed = Math.cbrt(clamp(this.power, 0, 1)) * (1 - .45 * clamp(r, 0, 1)) * (Math.abs(this.list) > .3 ? .6 : 1);
  }
  get fires() { return this.comps.filter(c => c.fire > .08); } get state() { return this.sunk ? 'Sinking' : this.water > this.reserve * .6 ? 'Critical' : this.power < .05 ? 'Dead in the water' : this.fires.some(c => c.fire > .6) ? 'Burning' : this.water > this.reserve * .12 ? 'Flooding' : 'Under way'; }
}

// Aircraft: see airframe.js
export { PlaneDamage, PARTS, TOUGH } from './airframe.js';
