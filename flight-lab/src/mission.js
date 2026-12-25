// A short game: who the player is, what he has to do, when it is won or lost, and the account at the end.
// Rules only. The game tells it what happened (kill, hit, parked, down) and asks it every frame (step); it never touches the picture.
// The people are the officers who led these units in June 1942; what happens here is a what-if, not a record.
export const PERSON = { ohka: ['Special attack pilot', '721st Air Group'], sbd3: ['Lt. Richard H. Best', 'Bombing Six, USS Enterprise'], f4f3: ['Lt. James S. Gray', 'Fighting Six, USS Enterprise'], tbf1: ['Lt. Langdon K. Fieberling', 'Torpedo Eight detachment'],
  a6m2: ['Lt. Cdr. Shigeru Itaya', 'fighter unit, Akagi'], d3a1: ['Lt. Takehiko Chihaya', 'dive bomber unit, Akagi'], b5n2: ['Lt. Cdr. Shigeharu Murata', 'torpedo unit, Akagi'],
  f4f4: ['Lt. Cdr. John S. Thach', 'Fighting Three, USS Yorktown'], sbd5: ['Lt. Cdr. James D. Ramage', 'Bombing Ten, USS Enterprise'], tbm3: ['Lt. Cdr. William I. Martin', 'Torpedo Ten, USS Enterprise'],
  a6m3: ['Warrant Officer Hiroyoshi Nishizawa', '251st Air Group'], d3a2: ['Section leader', 'dive bomber unit, Zuikaku'], b5n1: ['Section leader', 'torpedo unit, Zuikaku'],
  f6f3: ['Cdr. David McCampbell', 'Fighting Fifteen, USS Essex'], f6f5: ['Lt. Eugene A. Valencia', 'Fighting Nine, USS Yorktown'], f8f1: ['Section leader', 'Fighting Nineteen'],
  a6m5: ['Section leader', '653rd Air Group, Zuikaku'], d4y1: ['Section leader', '601st Air Group, Taiho'], d4y2: ['Section leader', '601st Air Group'] };
export const person = spec => PERSON[spec.id] ?? PERSON[spec.model] ?? ['Section leader', spec.nation === 'USA' ? 'carrier air group' : 'carrier air group'];
export const MISSIONS = { free: { name: 'Free flight', min: 0 }, strike: { name: 'Carrier strike', min: 12 }, defend: { name: 'Fleet defence', min: 8 }, island: { name: 'Island strike', min: 10 }, land: { name: 'Carrier landing', min: 8, legend: true } }; // legend: only met as a chapter (legend.js), not in the menu's list
export const LIVES = 3, PARKED = 12, NEED = 8; // aircraft the player may lose; aircraft standing on the airfield, and how many of them have to burn
const fighter = spec => spec.role === 'Carrier fighter', torp = spec => spec.role === 'Torpedo bomber', clock = s => `${Math.floor(Math.max(s, 0) / 60)}:${String(Math.floor(Math.max(s, 0) % 60)).padStart(2, '0')}`;
// what he is told before he starts
export function brief(id, spec, home, target) {
  const who = person(spec), h = home?.info.name ?? 'your carrier', t = target?.info.name ?? 'the enemy carrier', m = MISSIONS[id];
  if (spec.noGear && m) return `${who[0]}, ${who[1]}. You are let go at ${spec.start.alt.toLocaleString('en')} m, 11 km from ${id === 'island' ? 'the island airfield' : t}. Space lights a rocket motor: three of them, nine seconds each. There is no way back.`;
  if (id === 'strike') return `${who[0]}, ${who[1]}. ${fighter(spec) ? `Take the bombers to ${t} and keep her fighters off them.` : `Lead your section against ${t}.`} Leave her sinking or dead in the water within ${m.min} minutes, or at least unable to fly aircraft, and do not lose ${h}. You have ${LIVES} aircraft.`;
  if (id === 'defend') return `${who[0]}, ${who[1]}. Raids are coming in on ${h}. Keep her under way for ${m.min} minutes; better still, keep her flight deck in action. You have ${LIVES} aircraft.${fighter(spec) ? '' : ' Best flown in a fighter.'}`;
  if (id === 'island') return `${who[0]}, ${who[1]}. The landing goes in at dawn. Destroy ${NEED} of the ${PARKED} aircraft on the island airfield within ${m.min} minutes: bombs or guns. Your section drops when you drop.${torp(spec) ? ' A torpedo is no use here.' : ''} You have ${LIVES} aircraft.`;
  if (id === 'land') return `${who[0]}, ${who[1]}. Bring your aircraft back aboard ${h} within ${m.min} minutes. You have ${LIVES} aircraft.`;
  return 'No task and no clock. Squadrons of both sides are in the air, and Enter puts you back near where you went down.';
}
export class Mission {
  // a chapter of a legend may add: def { name, min } in place of the mission's own, need 'deck' (a strike is won as soon as the carrier cannot fly aircraft), hits (a strike is also won once the target has taken that many bombs or torpedoes from his side), and for a landing air() (is he flying?), aboard() (is he standing on his carrier?), up (seconds he must have flown first)
  // team: two players of one navy against the other navy's carrier (main.js, a joint strike). It is won and lost as a strike flown alone; battle is set as well, for what the two machines share
  // battle: two players, one carrier each (main.js): his own carrier dead in the water loses it as well, time up with both in the same state is a draw; lives: aircraft he may lose
  // o: { spec, home, target, out(ship) -> '' while she is in action, 'sunk', 'knocked out' (dead in the water, or filling), or 'out of action' while she steams but cannot fly aircraft }
  constructor(id, o) { this.id = MISSIONS[id] ? id : 'free'; this.def = MISSIONS[this.id]; Object.assign(this, o); this.t = 0; this.lives = this.max = o.lives ?? LIVES; this.over = null; this.parkedDown = 0; this.ships = new Map();
    this.s = { you: 0, gunner: 0, flight: 0, friend: 0, flak: 0, bombs: { you: 0, flight: 0, friend: 0 }, torps: { you: 0, flight: 0, friend: 0 }, taken: 0, parked: { you: 0, flight: 0, friend: 0 }, lost: 0, wing: 0, friends: 0 }; }
  get free() { return this.id === 'free'; } get left() { return this.def.min * 60 - this.t; }
  // an aircraft went down. who: 'you', 'gunner', 'flight' (his wingmen), 'friend', 'flak' or null; side: 'foe', 'wing' or 'friend'
  kill(side, who) { if (this.over) return; const s = this.s; if (side === 'foe') { if (who && who in s) s[who]++; } else if (side === 'wing') s.wing++; else s.friends++; }
  // a bomb or a torpedo on a ship
  hit(ship, isTorp, who) { if (this.over) return; if (who === 'you') this.lastHit = ship; if (who === 'foe') { if (ship === this.home) this.s.taken++; return; } const k = isTorp ? this.s.torps : this.s.bombs; if (who in k) { k[who]++; this.ships.set(ship, (this.ships.get(ship) ?? 0) + 1); } }
  parked(who) { if (this.over) return; this.parkedDown++; if (who in this.s.parked) this.s.parked[who]++; }
  // the player is down. False when that was his last aircraft
  down() { if (this.free || this.over) return true; this.s.lost++; if (--this.lives > 0) return true; this.end(false, 'Your last aircraft is lost'); return false; }
  end(won, why, narrow) { if (!this.over) this.over = { won, why, narrow: !!narrow, t: this.t }; } // narrow: won, but not by much
  step(dt) {
    if (this.free || this.over) return; this.t += dt; const T = this.left, mine = this.out(this.home), theirs = this.target ? this.out(this.target) : '', h = this.home?.info.name, e = this.target?.info.name;
    if (this.id === 'land') { if (this.air?.()) this.flown = (this.flown ?? 0) + dt; else if ((this.flown ?? 0) >= (this.up ?? 0) && this.aboard?.()) this.end(true, `You are aboard ${h}`); if (!this.over && (mine === 'sunk' || T <= 0)) this.end(false, mine === 'sunk' ? `${h} is lost` : 'Time is up: you are not aboard'); }
    else if (this.id === 'strike') { const got = this.ships.get(this.target) ?? 0; if (theirs === 'sunk' || theirs === 'knocked out') this.end(true, theirs === 'sunk' ? `${e} is going down` : `${e} is burning and dead in the water`); else if (this.hits && got >= this.hits) this.end(true, `${e} has taken ${got} hits and is out of the fight`); else if (theirs && this.need === 'deck') this.end(true, `${e} cannot fly aircraft any more`); else if (mine === 'sunk' || this.battle && !this.team && mine === 'knocked out') this.end(false, mine === 'sunk' ? `${h} is lost` : `${h} is burning and dead in the water`); else if (T <= 0 && this.battle && !this.team && !!theirs === !!mine) { this.end(false, theirs ? 'Time is up: neither carrier can fly aircraft any more' : 'Time is up: both carriers are still in action'); this.over.draw = true; } else if (T <= 0 && this.battle && !this.team && mine) this.end(false, `Time is up: ${h} cannot fly aircraft any more`); else if (T <= 0) this.end(!!theirs && !mine, theirs ? mine ? `Time is up: ${e} cannot fly aircraft any more, and neither can ${h}` : `Time is up: ${e} is afloat but cannot fly aircraft any more` : `Time is up: ${e} is still in action`, !!theirs && !mine); }
    else if (this.id === 'defend') { if (mine === 'sunk' || mine === 'knocked out') this.end(false, mine === 'sunk' ? `${h} is lost` : `${h} is burning and dead in the water`); else if (T <= 0) this.end(true, mine ? `${h} is under way, but her flight deck is wrecked` : `${h} is still in action`, !!mine); }
    else if (this.id === 'island') { if (this.parkedDown >= NEED) this.end(true, 'The airfield is out of action'); else if (T <= 0) this.end(false, `Time is up: ${this.parkedDown} of ${PARKED} aircraft destroyed, ${NEED} were needed`); }
  }
  // two lines for the top of the screen while it runs
  get lines() { if (this.free) return null; const e = this.target?.info.name, h = this.home?.info.name, st = this.state ?? (() => '');
    const task = this.id === 'land' ? (this.up ?? 0) > 5 && (this.flown ?? 0) < this.up ? `Take off, fly a circuit and land aboard ${h}` : `Land aboard ${h}` : this.id === 'strike' ? this.need === 'deck' ? `Wreck the flight deck of ${e}` : this.hits ? `Hit ${e} ${this.hits} times: ${this.ships.get(this.target) ?? 0} so far` : `Knock out ${e}` : this.id === 'defend' ? `Keep ${h} under way` : `Destroy the aircraft on the airfield: ${this.parkedDown} of ${NEED}`;
    const about = this.id === 'island' || this.id === 'land' ? '' : this.id === 'strike' ? `   ${e}: ${st(this.target) || 'no damage'}   ${h}: ${st(this.home) || 'no damage'}` : `   ${h}: ${st(this.home) || 'no damage'}`;
    return [task, `${clock(this.left)}   aircraft ${this.lives}${about}`]; }
  get score() { const s = this.s, o = this.over; return Math.max(0, Math.round((o?.won ? o.narrow ? 500 : 1000 : 0) + (o?.won ? Math.max(0, this.def.min * 60 - o.t) * 1.5 : 0) + 120 * s.you + 90 * s.gunner + 40 * s.flight + 200 * s.bombs.you + 300 * s.torps.you + 60 * (s.bombs.flight + s.torps.flight) + 80 * s.parked.you + 30 * s.parked.flight - 200 * s.lost - 60 * s.wing)); }
  // the account at the end: a title, the reason, and rows of [what, how many]
  get report() { const s = this.s, o = this.over, who = person(this.spec), n = (a, b, c) => `${a} by you${b ? `, ${b} by your flight` : ''}${c ? `, ${c} by other friends` : ''}`, rows = [];
    rows.push(['Time', clock(o?.t ?? this.t)]); rows.push(['Enemy aircraft shot down', `${s.you} by you${s.gunner ? `, ${s.gunner} by your gunner` : ''}${s.flight ? `, ${s.flight} by your flight` : ''}${s.friend ? `, ${s.friend} by other friends` : ''}${s.flak ? `, ${s.flak} by the ships' guns` : ''}`]);
    if (this.id === 'island') rows.push(['Aircraft destroyed on the ground', `${this.parkedDown} of ${PARKED}: ${n(s.parked.you, s.parked.flight, s.parked.friend)}`]);
    else { rows.push(['Bombs on enemy ships', n(s.bombs.you, s.bombs.flight, s.bombs.friend)]); rows.push(['Torpedoes into enemy ships', n(s.torps.you, s.torps.flight, s.torps.friend)]);
      const hurt = [...this.ships.keys()].map(x => `${x.info.name}${this.out(x) ? ' (' + this.out(x) + ')' : ''}`); if (hurt.length) rows.push(['Ships hit', hurt.join(', ')]); if (this.home) rows.push([`Hits on ${this.home.info.name}`, `${s.taken}${this.out(this.home) ? ' (' + this.out(this.home) + ')' : ''}`]); }
    rows.push(['Your aircraft lost', `${s.lost} of ${this.max}`]); rows.push(['Friends lost', `${s.wing} of your flight, ${s.friends} others`]); rows.push(['Score', String(this.score)]);
    return { title: o ? (o.draw ? 'Draw' : o.won ? o.narrow ? 'Narrow victory' : 'Victory' : 'Defeat') : this.def.name, why: o?.why ?? '', who: `${who[0]}, ${who[1]} · ${this.def.name}`, rows }; }
}
