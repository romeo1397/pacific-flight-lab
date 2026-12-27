// Aircraft data. Units: m, kg, hp, km/h. Published figures come from the Wikipedia spec tables (Francillon / Angelucci / Green &
// Swanborough as cited there); SBD-3 and D3A1 from the sources in CREDITS.md. EST = estimate, waiting for calibration against
// War Thunder telemetry (tools/wt-record.mjs). `mass` is the published loaded weight; `included` is the part of it that is stores.
// feel: how eagerly the nose and the bank follow the mouse, and [from, to, share]: how the elevator gets heavy with speed (all EST).
// fin: how much harder the tail holds the nose straight than on the 1942 types (1 when not given). The heavy late types need it: without it
// their weight outgrows the yaw stiffness, which is the same for all, and the nose swings past the mouse and back. EST.
import { GUNS, STORES } from './weapons.js';
import { portal } from './portal.js';
const gun = (k, x, y, z) => ({ k, x, y, z, rps: GUNS[k].rps, mv: GUNS[k].mv, dmg: GUNS[k].dmg ?? { rifle: 1, heavy: 2.5, cannon: 5 }[GUNS[k].class] }), pair = (k, x, y, z) => [gun(k, x, y, z), gun(k, -x, y, z)];
const rockets = (...at) => at.flatMap(([x, y]) => [['hvar', x, -.15, y], ['hvar', -x, -.15, y]]), /* 5 in rockets under the wings: [metres out, height of the rocket's middle], 11 cm under the wing's skin as measured on the model there. Fired a pair at a time from the inside outwards */ two = (k, x) => [[k, x, 0], [k, -x, 0]], none = { name: 'Guns only', items: [] };
// a store: [type, x, z offset]. |x| > 1 hangs under the wing, otherwise under the belly
export const AIRCRAFT = {
  a6m2: { id: 'a6m2', name: 'A6M2 Zero', nation: 'Japan', role: 'Carrier fighter', note: 'Turns and climbs best, heavy controls and fragile in a fast dive',
    mass: 2410, span: 12.0, length: 9.06, area: 22.44, mac: 2.0, power: [[0, 940], [4200, 950]], vmax: 533, vmaxAlt: 4550, climb: 15.7, vne: 630,
    clMax: 1.45, clFlap: .55, oswald: .8, gMax: 7, gMin: -3, propDia: 2.9, engine: { cyl: 14, blades: 3, ratio: .6875, rpm: 2550 }, // EST; engine: sound only
    roll: [[257, 56], [370, 52], [402, 50], [521, 37], [600, 28]], // steady roll rate [IAS km/h, deg/s]: NACA 868 as quoted by secondary sources
    feel: { nose: 1.08, bank: 1.05, stiff: [380, 600, .6] }, airbrake: 0, fixedGear: false, flapVmax: 320, gearVmax: 300, flapDeg: 60, tailUp: true,
    guns: [...pair('t97', .22, .55, -1.9), ...pair('t99', 1.95, -.22, -.8)], rear: [],
    loads: [none, { name: '330 L drop tank', items: [['tank330', 0, 0]] }, { name: '2 x 60 kg bombs', items: two('jp60', 2.75) }] },
  f4f3: { id: 'f4f3', name: 'F4F-3 Wildcat', nation: 'USA', role: 'Carrier fighter', note: 'Tough, steady in a dive, rolls well at speed, climbs slowly',
    mass: 3176, span: 11.58, length: 8.76, area: 24.15, mac: 2.15, power: [[0, 1200], [3500, 1050], [6400, 1000]], vmax: 532.7, vmaxAlt: 6400, climb: 11.7, vne: 720, // vmaxAlt, vne EST
    clMax: 1.42, clFlap: .5, oswald: .78, gMax: 7.5, gMin: -3.5, propDia: 2.97, engine: { cyl: 14, blades: 3, ratio: .667, rpm: 2700 },
    roll: [[248, 56], [386, 69], [547, 62], [720, 45]], feel: { nose: .96, bank: 1, stiff: [480, 720, .8] }, airbrake: 0, fixedGear: false, flapVmax: 330, gearVmax: 320, flapDeg: 43,
    guns: [...pair('m2', 2.02, -.05, -.75), ...pair('m2', 2.22, -.04, -.75)], rear: [],
    loads: [none, { name: '2 x 100 lb bombs', items: two('us100', 2.7) }, { name: '2 x 58 gal tanks', items: two('tank58', 2.7) }] },
  sbd3: { id: 'sbd3', name: 'SBD-3 Dauntless', nation: 'USA', role: 'Dive bomber', note: 'Slow but honest; perforated dive brakes hold it steady straight down',
    mass: 4267, span: 12.66, length: 10.09, area: 30.19, mac: 2.5, power: [[0, 1000], [1500, 950], [4600, 800]], vmax: 402, vmaxAlt: 4300, climb: 6.0, vne: 685, // power curve, vmaxAlt, climb, vne EST
    clMax: 1.45, clFlap: .6, oswald: .78, gMax: 6.5, gMin: -3, propDia: 3.3, engine: { cyl: 9, blades: 3, ratio: .667, rpm: 2350 },
    roll: [[250, 45], [400, 50], [600, 32]], feel: { nose: .92, bank: .92, stiff: [450, 685, .8] }, airbrake: .095, /* about 440 km/h in a 70 deg dive */ fixedGear: false, flapVmax: 300, gearVmax: 330, flapDeg: 42,
    guns: pair('m2s', .14, .72, -2.0), rear: [{ k: 'm1919', n: 2, arc: 'up and behind' }],
    loads: [{ name: '1,000 lb bomb', items: [['us1000', 0, 0]] }, { name: '500 lb + 2 x 100 lb bombs', items: [['us500', 0, 0], ...two('us100', 2.55)] }, none, { name: '1,600 lb AP bomb', items: [['us1600', 0, 0]] }] },
  d3a1: { id: 'd3a1', name: 'D3A1 Val', nation: 'Japan', role: 'Dive bomber', note: 'Light on the controls for a bomber, turns almost like a fighter once the bomb is gone',
    mass: 3650, included: 250, span: 14.365, length: 10.195, area: 34.9, mac: 2.55, power: [[0, 1000], [3000, 990]], vmax: 386, vmaxAlt: 3000, climb: 8.2, vne: 550, // climb, vne EST
    clMax: 1.45, clFlap: .5, oswald: .8, gMax: 6.5, gMin: -3, propDia: 3.0, engine: { cyl: 14, blades: 3, ratio: .7, rpm: 2500 },
    roll: [[250, 45], [370, 46], [550, 30]], feel: { nose: 1, bank: 1, stiff: [380, 550, .7] }, airbrake: .08, fixedGear: true, flapVmax: 290, gearVmax: 9999, flapDeg: 45,
    guns: pair('t97', .16, .80, -.8), rear: [{ k: 't92', n: 1, arc: 'up and behind' }],
    loads: [{ name: '250 kg bomb + 2 x 60 kg', items: [['jp250', 0, 0], ...two('jp60', 4.75)] }, { name: '250 kg bomb', items: [['jp250', 0, 0]] }, { name: '250 kg land bomb', items: [['jp250l', 0, 0]] }, none] },
  tbf1: { id: 'tbf1', sight: 'Norden', name: 'TBF-1 Avenger', nation: 'USA', role: 'Torpedo bomber', note: 'Big, strong and stable; flies like a truck and carries everything inside',
    mass: 7214, included: 1005, span: 16.5, length: 12.19, area: 45.5, mac: 3.0, power: [[0, 1700], [3600, 1450]], vmax: 436, vmaxAlt: 3660, climb: 7.3, vne: 580, // power curve, vne EST
    clMax: 1.45, clFlap: .6, oswald: .8, gMax: 5, gMin: -2.2, propDia: 3.96, engine: { cyl: 14, blades: 3, ratio: .5625, rpm: 2600 },
    roll: [[230, 34], [350, 38], [520, 26]], feel: { nose: .78, bank: .72, stiff: [350, 580, .65] }, airbrake: 0, fixedGear: false, flapVmax: 260, gearVmax: 280, flapDeg: 40, tailUp: true, bay: true,
    guns: [gun('m1919', .3, .75, -2.2)], rear: [{ k: 'm2', n: 1, arc: 'turret, all round above' }, { k: 'm1919', n: 1, arc: 'below and behind' }],
    loads: [{ name: 'Mark 13 torpedo', items: [['mk13', 0, 0]] }, { name: '4 x 500 lb bombs', items: [['us500', .2, -.9], ['us500', -.2, -.9], ['us500', .2, .9], ['us500', -.2, .9]] }, none, { name: '2,000 lb bomb', items: [['us2000', 0, 0]] }] },
  b5n2: { id: 'b5n2', sight: 'Type 90', name: 'B5N2 Kate', nation: 'Japan', role: 'Torpedo bomber', note: 'Large wing, gentle at low speed over the water; no guns that fire forward',
    mass: 3800, included: 800, span: 15.518, length: 10.3, area: 37.7, mac: 2.7, power: [[0, 1000], [3000, 970]], vmax: 378, vmaxAlt: 3600, climb: 6.5, vne: 480, // vne EST
    clMax: 1.45, clFlap: .55, oswald: .8, gMax: 5, gMin: -2.2, propDia: 3.2, engine: { cyl: 14, blades: 3, ratio: .6875, rpm: 2550 },
    roll: [[220, 38], [330, 40], [470, 26]], feel: { nose: .86, bank: .84, stiff: [320, 480, .65] }, airbrake: 0, fixedGear: false, flapVmax: 250, gearVmax: 260, flapDeg: 45,
    guns: [], rear: [{ k: 't92', n: 1, arc: 'up and behind' }],
    loads: [{ name: 'Type 91 torpedo', items: [['t91', 0, 0]] }, { name: '800 kg AP bomb', items: [['jp800', 0, 0]] }, { name: '2 x 250 kg bombs', items: [['jp250', .45, 0], ['jp250', -.45, 0]] }, { name: '6 x 60 kg bombs', items: [-1.1, 0, 1.1].flatMap(z => [['jp60', .4, z], ['jp60', -.4, z]]) }, none] },
  // ---- more marks of the same airframes. model: the type whose model, collision boxes and racks they use. era: which air groups they meet (sortie.js)
  f4f4: { id: 'f4f4', model: 'f4f3', era: 'mid', name: 'F4F-4 Wildcat', nation: 'USA', role: 'Carrier fighter', note: 'Six guns and folding wings: heavier than the F4F-3, so it climbs and turns worse and fires for half as long',
    mass: 3368, span: 11.58, length: 8.76, area: 24.15, mac: 2.15, power: [[0, 1200], [3500, 1050], [5800, 1000]], vmax: 512, vmaxAlt: 5900, climb: 9.75, vne: 720, // power curve, vne EST
    clMax: 1.42, clFlap: .5, oswald: .78, gMax: 7.5, gMin: -3.5, propDia: 2.97, engine: { cyl: 14, blades: 3, ratio: .667, rpm: 2700 },
    roll: [[248, 54], [386, 66], [547, 60], [720, 44]], feel: { nose: .93, bank: .98, stiff: [480, 720, .8] }, airbrake: 0, fixedGear: false, flapVmax: 330, gearVmax: 320, flapDeg: 43,
    guns: [...pair('m2b', 2.02, -.05, -.75), ...pair('m2b', 2.22, -.04, -.75), ...pair('m2b', 2.42, -.03, -.75)], rear: [],
    loads: [none, { name: '2 x 100 lb bombs', items: two('us100', 2.7) }, { name: '2 x 58 gal tanks', items: two('tank58', 2.7) }] },
  sbd5: { id: 'sbd5', model: 'sbd3', era: 'late', name: 'SBD-5 Dauntless', nation: 'USA', role: 'Dive bomber', note: 'The Dauntless of 1943-44: 200 hp more, a little faster, the same steady dive',
    mass: 4245, span: 12.66, length: 10.09, area: 30.19, mac: 2.5, power: [[0, 1200], [1700, 1150], [4600, 900]], vmax: 410, vmaxAlt: 4265, climb: 8.6, vne: 685, // power curve, vne EST
    clMax: 1.45, clFlap: .6, oswald: .78, gMax: 6.5, gMin: -3, propDia: 3.3, engine: { cyl: 9, blades: 3, ratio: .667, rpm: 2500 },
    roll: [[250, 45], [400, 50], [600, 32]], feel: { nose: .92, bank: .92, stiff: [450, 685, .8] }, airbrake: .095, fixedGear: false, flapVmax: 300, gearVmax: 330, flapDeg: 42,
    guns: pair('m2s', .14, .72, -2.0), rear: [{ k: 'm1919', n: 2, arc: 'up and behind' }],
    loads: [{ name: '1,000 lb bomb', items: [['us1000', 0, 0]] }, { name: '1,000 lb + 2 x 100 lb bombs', items: [['us1000', 0, 0], ...two('us100', 2.55)] }, { name: '500 lb + 2 x 100 lb bombs', items: [['us500', 0, 0], ...two('us100', 2.55)] }, none, { name: '1,600 lb AP bomb', items: [['us1600', 0, 0]] }, { name: '1,000 lb bomb + 2 gun pods', items: [['us1000', 0, 0], ...two('pod50', 2.55)], guns: [...pair('m2c', 2.45, -.76, -.6), ...pair('m2c', 2.65, -.76, -.6)] }] },
  tbm3: { id: 'tbm3', model: 'tbf1', era: 'late', sight: 'Norden', name: 'TBM-3 Avenger', nation: 'USA', role: 'Torpedo bomber', note: 'The Avenger as General Motors built it from 1944: more power, and two .50s in the wings',
    mass: 7444, included: 1005, span: 16.5, length: 12.19, area: 45.5, mac: 3.0, power: [[0, 1900], [1400, 1750], [4500, 1450]], vmax: 444, vmaxAlt: 5030, climb: 8.0, vne: 580, // power curve, climb, vne EST
    clMax: 1.45, clFlap: .6, oswald: .8, gMax: 5, gMin: -2.2, propDia: 3.96, engine: { cyl: 14, blades: 3, ratio: .5625, rpm: 2600 },
    roll: [[230, 34], [350, 38], [520, 26]], feel: { nose: .78, bank: .72, stiff: [350, 580, .65] }, airbrake: 0, fixedGear: false, flapVmax: 260, gearVmax: 280, flapDeg: 40, tailUp: true, bay: true,
    guns: pair('m2c', 2.55, -.3, -.7), rear: [{ k: 'm2', n: 1, arc: 'turret, all round above' }, { k: 'm1919', n: 1, arc: 'below and behind' }],
    loads: [{ name: 'Mark 13 torpedo', items: [['mk13', 0, 0]] }, { name: '4 x 500 lb bombs', items: [['us500', .2, -.9], ['us500', -.2, -.9], ['us500', .2, .9], ['us500', -.2, .9]] }, { name: '8 x 5 in rockets', items: rockets([2.7, -.27], [3.15, -.21], [3.6, -.15], [4.05, -.09]) }, none, { name: '2,000 lb bomb', items: [['us2000', 0, 0]] }, { name: '2 x Tiny Tim rockets', items: [['tinytim', 1.3, 0], ['tinytim', -1.3, 0]] }] },
  a6m3: { id: 'a6m3', model: 'a6m2', era: 'mid', name: 'A6M3 Zero Model 22', nation: 'Japan', role: 'Carrier fighter', note: 'The Zero of 1943: a two-speed blower for height and 100 rounds a cannon; a little heavier on the controls',
    mass: 2679, span: 12.0, length: 9.121, area: 22.44, mac: 2.0, power: [[0, 1130], [2850, 1100], [6000, 980]], vmax: 541, vmaxAlt: 6000, climb: 16.5, vne: 630, // vne EST
    clMax: 1.45, clFlap: .55, oswald: .8, gMax: 7, gMin: -3, propDia: 3.05, engine: { cyl: 14, blades: 3, ratio: .6875, rpm: 2700 },
    roll: [[257, 55], [370, 51], [402, 49], [521, 36], [630, 26]], feel: { nose: 1.05, bank: 1.03, stiff: [380, 630, .6] }, airbrake: 0, fixedGear: false, flapVmax: 320, gearVmax: 300, flapDeg: 60, tailUp: true,
    guns: [...pair('t97', .22, .55, -1.9), ...pair('t99m', 1.95, -.22, -.8)], rear: [],
    loads: [none, { name: '330 L drop tank', items: [['tank330', 0, 0]] }, { name: '2 x 60 kg bombs', items: two('jp60', 2.75) }] },
  d3a2: { id: 'd3a2', model: 'd3a1', era: 'mid', name: 'D3A2 Val Model 22', nation: 'Japan', role: 'Dive bomber', note: 'The Val with 300 hp more: quicker to the target and away, as light on the controls as before',
    mass: 3800, included: 250, span: 14.365, length: 10.231, area: 34.9, mac: 2.55, power: [[0, 1300], [3000, 1200], [6200, 1100]], vmax: 430, vmaxAlt: 6200, climb: 9.1, vne: 560, // vne EST
    clMax: 1.45, clFlap: .5, oswald: .8, gMax: 6.5, gMin: -3, propDia: 3.0, engine: { cyl: 14, blades: 3, ratio: .7, rpm: 2600 },
    roll: [[250, 45], [370, 46], [560, 30]], feel: { nose: 1, bank: 1, stiff: [380, 560, .7] }, airbrake: .08, fixedGear: true, flapVmax: 290, gearVmax: 9999, flapDeg: 45,
    guns: pair('t97', .16, .80, -.8), rear: [{ k: 't92', n: 1, arc: 'up and behind' }],
    loads: [{ name: '250 kg bomb + 2 x 60 kg', items: [['jp250', 0, 0], ...two('jp60', 4.75)] }, { name: '250 kg bomb', items: [['jp250', 0, 0]] }, { name: '250 kg land bomb', items: [['jp250l', 0, 0]] }, none] },
  b5n1: { id: 'b5n1', model: 'b5n2', sight: 'Type 90', name: 'B5N1 Kate', nation: 'Japan', role: 'Torpedo bomber', note: 'The first Kate, with the 770 hp Hikari: a little slower, the same gentle wing',
    mass: 3700, included: 800, span: 15.518, length: 10.3, area: 37.7, mac: 2.7, power: [[0, 770], [3000, 840]], vmax: 368, vmaxAlt: 2000, climb: 6.4, vne: 470, // vne EST
    clMax: 1.45, clFlap: .55, oswald: .8, gMax: 5, gMin: -2.2, propDia: 3.2, engine: { cyl: 9, blades: 3, ratio: .6875, rpm: 2200 },
    roll: [[220, 38], [330, 40], [470, 26]], feel: { nose: .86, bank: .84, stiff: [320, 470, .65] }, airbrake: 0, fixedGear: false, flapVmax: 250, gearVmax: 260, flapDeg: 45,
    guns: [], rear: [{ k: 't92', n: 1, arc: 'up and behind' }],
    loads: [{ name: 'Type 91 torpedo', items: [['t91', 0, 0]] }, { name: '800 kg AP bomb', items: [['jp800', 0, 0]] }, { name: '2 x 250 kg bombs', items: [['jp250', .45, 0], ['jp250', -.45, 0]] }, none] },
  f6f3: { id: 'f6f3', era: 'late', name: 'F6F-3 Hellcat', nation: 'USA', role: 'Carrier fighter', note: 'Nearly twice the power of a Wildcat under a very big wing: fast, tough and steady. Fight a Zero above 350 km/h',
    mass: 5528, span: 13.06, length: 10.24, area: 31.03, mac: 2.5, power: [[0, 2000], [1800, 1950], [4700, 1800], [6700, 1650]], vmax: 605, vmaxAlt: 7000, climb: 15.5, vne: 770, // power curve EST
    clMax: 1.5, clFlap: .55, oswald: .8, gMax: 7.5, gMin: -3.5, propDia: 3.99, engine: { cyl: 18, blades: 3, ratio: .5, rpm: 2700 },
    roll: [[250, 50], [400, 72], [560, 66], [770, 42]], feel: { nose: .92, bank: .95, stiff: [500, 770, .8] }, fin: 1.45, airbrake: 0, fixedGear: false, flapVmax: 315, gearVmax: 370, flapDeg: 50, tailUp: true, // roll EST
    guns: [...pair('m2c', 2.33, -.6, -.85), ...pair('m2c', 2.53, -.58, -.85), ...pair('m2c', 2.73, -.56, -.85)], rear: [],
    loads: [none, { name: '150 gal drop tank', items: [['tank150', 0, 0]] }, { name: '2 x 500 lb bombs', items: two('us500', 1.25) }] },
  f6f5: { id: 'f6f5', model: 'f6f3', era: 'late', name: 'F6F-5 Hellcat', nation: 'USA', role: 'Carrier fighter', note: 'The Hellcat of 1944-45: water injection, lighter ailerons at speed, and racks for two 1,000 lb bombs',
    mass: 5714, span: 13.06, length: 10.24, area: 31.03, mac: 2.5, power: [[0, 2200], [1800, 2100], [4700, 1950], [7000, 1700]], vmax: 629, vmaxAlt: 7100, climb: 16.5, vne: 770, // power curve EST
    clMax: 1.5, clFlap: .55, oswald: .8, gMax: 7.5, gMin: -3.5, propDia: 3.99, engine: { cyl: 18, blades: 3, ratio: .5, rpm: 2700 },
    roll: [[250, 54], [400, 78], [560, 74], [770, 50]], feel: { nose: .92, bank: 1, stiff: [500, 770, .8] }, fin: 1.45, airbrake: 0, fixedGear: false, flapVmax: 315, gearVmax: 370, flapDeg: 50, tailUp: true, // roll EST
    guns: [...pair('m2c', 2.33, -.6, -.85), ...pair('m2c', 2.53, -.58, -.85), ...pair('m2c', 2.73, -.56, -.85)], rear: [],
    loads: [none, { name: '150 gal drop tank', items: [['tank150', 0, 0]] }, { name: '2 x 1,000 lb bombs', items: two('us1000', 1.25) }, { name: '2 x 500 lb bombs', items: two('us500', 1.25) }, { name: '6 x 5 in rockets', items: rockets([2.5, -.92], [2.95, -.865], [3.4, -.81]) }, { name: '2 x Tiny Tim rockets', items: [['tinytim', 1.25, 0], ['tinytim', -1.25, 0]] }] },
  f8f1: { id: 'f8f1', era: 'late', name: 'F8F-1 Bearcat', nation: 'USA', role: 'Carrier fighter', note: 'A Hellcat engine in the smallest airframe that would take it: nothing on a deck climbs like it. It reached the fleet as the war ended',
    mass: 4354, span: 10.92, length: 8.61, area: 22.67, mac: 2.2, power: [[0, 2100], [1500, 2100], [4900, 1850], [6700, 1600]], vmax: 678, vmaxAlt: 6000, climb: 23.2, vne: 800, // power curve, vne EST
    clMax: 1.5, clFlap: .5, oswald: .8, gMax: 7.5, gMin: -3.5, propDia: 3.84, engine: { cyl: 18, blades: 4, ratio: .45, rpm: 2800 },
    roll: [[250, 60], [420, 95], [600, 80], [800, 50]], feel: { nose: 1.02, bank: 1.08, stiff: [520, 800, .8] }, fin: 1.6, airbrake: 0, fixedGear: false, flapVmax: 300, gearVmax: 320, flapDeg: 40, tailUp: true, // roll EST
    guns: [...pair('m2d', 2.35, -.5, -.55), ...pair('m2d', 2.55, -.48, -.55)], rear: [],
    loads: [none, { name: '150 gal drop tank', items: [['tank150', 0, 0]] }, { name: '2 x 1,000 lb bombs', items: two('us1000', 2.75) }, { name: '4 x 5 in rockets', items: rockets([2.35, -.74], [2.8, -.69]) }] },
  a6m5: { id: 'a6m5', era: 'late', name: 'A6M5 Zero Model 52', nation: 'Japan', role: 'Carrier fighter', note: 'The Zero of 1943-45: clipped round tips, thicker skin for a faster dive, long-barrelled cannon. Still no armour',
    mass: 2733, span: 11.0, length: 9.121, area: 21.3, mac: 2.0, power: [[0, 1130], [2850, 1100], [6000, 980]], vmax: 565, vmaxAlt: 6000, climb: 16.8, vne: 667,
    clMax: 1.45, clFlap: .55, oswald: .8, gMax: 7, gMin: -3, propDia: 3.05, engine: { cyl: 14, blades: 3, ratio: .6875, rpm: 2700 },
    roll: [[257, 62], [370, 60], [402, 58], [521, 44], [660, 30]], feel: { nose: 1.04, bank: 1.06, stiff: [400, 660, .62] }, airbrake: 0, fixedGear: false, flapVmax: 320, gearVmax: 300, flapDeg: 60, tailUp: true, // roll EST
    guns: [...pair('t97', .22, .55, -1.9), ...pair('t99b', 1.95, -.22, -.8)], rear: [],
    loads: [none, { name: '330 L drop tank', items: [['tank330', 0, 0]] }, { name: '2 x 60 kg bombs', items: two('jp60', 2.75) }] },
  d4y1: { id: 'd4y1', era: 'late', name: 'D4Y1 Suisei ("Judy")', nation: 'Japan', role: 'Dive bomber', note: 'As fast as a fighter with its bomb inside the fuselage. A liquid-cooled engine the mechanics cursed, and no armour',
    mass: 3650, included: 250, span: 11.5, length: 10.22, area: 23.6, mac: 2.05, power: [[0, 1200], [1700, 1100], [4500, 1010]], vmax: 552, vmaxAlt: 4750, climb: 11.5, vne: 720, // power curve, climb, vne EST
    clMax: 1.42, clFlap: .55, oswald: .8, gMax: 7, gMin: -3, propDia: 3.2, engine: { cyl: 12, blades: 3, ratio: .645, rpm: 2500 },
    roll: [[250, 58], [380, 62], [560, 42], [720, 28]], feel: { nose: 1, bank: 1, stiff: [420, 720, .7] }, fin: 1.3, airbrake: .07, fixedGear: false, flapVmax: 300, gearVmax: 320, flapDeg: 45, tailUp: true, bay: true, // roll EST
    guns: pair('t97', .13, .5, -2.45), rear: [{ k: 't92', n: 1, arc: 'up and behind' }],
    loads: [{ name: '500 kg bomb', items: [['jp500', 0, 0]] }, { name: '250 kg bomb', items: [['jp250', 0, 0]] }, none] },
  d4y2: { id: 'd4y2', model: 'd4y1', era: 'late', name: 'D4Y2 Suisei Model 12', nation: 'Japan', role: 'Dive bomber', note: 'The Suisei with the 1,400 hp Atsuta 32: faster still, and still nothing between the crew and a bullet',
    mass: 3835, included: 250, span: 11.5, length: 10.22, area: 23.6, mac: 2.05, power: [[0, 1400], [1700, 1340], [5000, 1280]], vmax: 579, vmaxAlt: 5250, climb: 13.0, vne: 720, // power curve, climb, vne EST
    clMax: 1.42, clFlap: .55, oswald: .8, gMax: 7, gMin: -3, propDia: 3.2, engine: { cyl: 12, blades: 3, ratio: .645, rpm: 2600 },
    roll: [[250, 58], [380, 62], [560, 42], [720, 28]], feel: { nose: 1, bank: 1, stiff: [420, 720, .7] }, fin: 1.3, airbrake: .07, fixedGear: false, flapVmax: 300, gearVmax: 320, flapDeg: 45, tailUp: true, bay: true, // roll EST
    guns: pair('t97', .13, .5, -2.45), rear: [{ k: 't92', n: 1, arc: 'up and behind' }],
    loads: [{ name: '500 kg bomb', items: [['jp500', 0, 0]] }, { name: '250 kg bomb', items: [['jp250', 0, 0]] }, none] },
  // ---- MXY-7 Ohka Model 11: a piloted bomb, let go from under a G4M2e at height. No engine, no propeller, no wheels, no flaps, no guns, nothing to drop: the nose is the bomb.
  // No `power`: the flight model takes the drag from `cd0` and the push from `rocket` { n motors, thrust N each, burn s each, fuel kg each }, lit one after another or together (ctl.rocket).
  // Published: span, length, wing area, loaded weight, 648 km/h level at 3,500 m, dive speeds of 930 to 1,000 km/h. EST: cd0 and oswald (set for the 1 in 10.6 glide of the US Navy's 1945
  // summary), clMax, mach (where the drag rise begins, how steep: set for the published dive), roll, feel, fin, the g limits. rocket.thrust: the sources differ threefold, see CREDITS.md.
  // noGear: whatever it touches ends the flight (fm.js leaves `impact` behind). warhead: what it does to a ship then (weapons.js STORES, damage.js WEAPONS). touch: the points that can touch.
  // start: how the game should put it in the air (released at 6,000 m and 320 km/h, EST from the accounts). hidden: not on the menu until the game knows how to fly it.
  ohka: { id: 'ohka', era: 'late', name: 'MXY-7 Ohka Model 11', nation: 'Japan', role: 'Special attack', note: 'A 1,200 kg warhead with wings and three rockets, let go from under a bomber: it glides far, dives at 900 km/h, and does not come back',
    mass: 2140, span: 5.12, length: 6.07, area: 6.0, mac: 1.2, cd0: .026, vmax: 648, vmaxAlt: 3500, climb: 0, vne: 1020,
    clMax: 1.3, clFlap: 0, oswald: .78, gMax: 6, gMin: -3, propDia: 0, mach: [.74, 10], rocket: { n: 3, thrust: 7600, burn: 9, fuel: 44.5 },
    roll: [[250, 55], [400, 100], [600, 115], [800, 80], [1000, 45]], feel: { nose: 1, bank: 1, stiff: [550, 950, .5] }, fin: 1.5, airbrake: 0, fixedGear: false, noGear: true, noFlap: true, flapVmax: 0, gearVmax: 0, flapDeg: 0, tailUp: false,
    touch: [[0, 0, -2.36], [0, -.37, -.6], [0, -.33, 3], [2.56, .06, .45], [-2.56, .06, .45], [1.05, .78, 3.3], [-1.05, .78, 3.3], [0, 0, 3.7]], warhead: 'ohka', start: { alt: 6000, kmh: 320 },
    guns: [], rear: [], loads: [{ name: '1,200 kg warhead', items: [] }] },
  // ---- F4U-1D Corsair, 1944-45. Published: span, length, wing area, loaded weight, 684 km/h (425 mph) at 6,100 m, propeller. The climb is 2,890, 3,100 or 3,120 ft/min in the sources: 15.8 m/s here.
  // EST: the power curve with height (2,250 hp with water injection low down), vne, roll, feel, fin, the g limits. hidden: not on the menu until the game is told to show it.
  f4u1d: { id: 'f4u1d', era: 'late', name: 'F4U-1D Corsair', nation: 'USA', role: 'Carrier fighter', note: 'The bent-wing fighter-bomber of 1944-45: very fast, quick in the roll, and it carries eight rockets or a ton of bombs. A long nose to see past on the deck',
    mass: 5461, span: 12.5, length: 10.16, area: 29.17, mac: 2.45, power: [[0, 2250], [1500, 2250], [4000, 2100], [6100, 1900], [7000, 1750]], vmax: 684, vmaxAlt: 6100, climb: 15.8, vne: 820,
    clMax: 1.5, clFlap: .55, oswald: .8, gMax: 7.5, gMin: -3.5, propDia: 4.06, engine: { cyl: 18, blades: 3, ratio: .5, rpm: 2700 },
    roll: [[250, 60], [420, 88], [600, 80], [820, 52]], feel: { nose: .94, bank: 1.02, stiff: [520, 820, .8] }, fin: 1.45, airbrake: 0, fixedGear: false, flapVmax: 330, gearVmax: 370, flapDeg: 50, tailUp: true,
    guns: [...pair('m2c', 2.55, -.78, -.83), ...pair('m2c', 2.75, -.75, -.81), ...pair('m2c', 2.95, -.72, -.79)], rear: [],
    loads: [none, { name: '2 x 1,000 lb bombs', items: two('us1000', 1.25) }, { name: '8 x 5 in rockets', items: rockets([3.4, -.9], [3.85, -.82], [4.3, -.74], [4.75, -.66]) }, { name: '150 gal drop tank', items: [['tank150', 0, 0]] }, { name: '2 x Tiny Tim rockets', items: [['tinytim', 1.25, 0], ['tinytim', -1.25, 0]] }] },
  // ---- The jets. No `power`: what pushes them is `jet` (fm.js jetThrust): dry and wet = newtons standing still at sea level without and with afterburner, all engines together; ramDry, ramWet = how
  // the thrust changes with the Mach number (1 + a*M + b*M*M); lapse = with height; pipe = radius of the jet pipe (the flame). The throttle above 100% lights the afterburner (ac.burner).
  // dragM, inducedM: drag against the Mach number. vmax is the top speed at SEA LEVEL (the game starts flights at a share of vmax); top = [km/h, at metres, Mach] is the published one at height.
  // nation = the side it flies on, flag and type = what the menu should say instead of nation and role. wheels: the third one is under the nose. No deck start: 1,500 m of runway.
  // ---- MiG-21bis, 1972. Published (Jane's 1992-93 by way of Wikipedia): span, area, 8,725 kg, thrust 40.2 / 69.6 kN, Mach 2.05 at 13,000 m, 1,300 km/h at sea level, take-off run 830 m, landing 250 km/h.
  // EST: the thrust with speed and height, the drag table (set so that both published speeds come out), roll, g limits (8.5 is the figure usually given), feel, fin.
  // The climb of 225 m/s that is often quoted needs the engine's emergency rating (97 kN under 4,000 m), which is not here: with the ordinary afterburner about 150.
  mig21: { id: 'mig21', era: 'jet', name: 'MiG-21bis', nation: 'Japan', flag: 'USSR', role: 'Carrier fighter', type: 'Jet fighter', note: 'A small delta with one big engine: Mach 2 high up, a fast roll and a hard first turn, but the turn eats its speed. A twin 23 mm gun, four R-60 heat-seeking missiles, flares',
    mass: 8725, span: 7.154, length: 14.7, area: 23, mac: 4.0, cd0: .0205, vmax: 1300, vmaxAlt: 0, top: [2175, 13000, 2.05], climb: 150, ceiling: 17500, takeoff: 830, vne: 1350,
    jet: { n: 1, dry: 40180, wet: 69580, ramDry: [-.45, .35], ramWet: [-.305, .457, 2], lapse: .75, idle: .06, spool: 1.6, pipe: .5 },
    dragM: [[0, .0205], [.8, .0205], [.9, .0225], [1, .035], [1.06, .0455], [1.2, .0455], [1.5, .040], [2.05, .034], [2.5, .032]], inducedM: [[0, 1], [.85, 1], [1.1, 1.6], [2.05, 2.4]],
    clMax: 1.2, clFlap: .25, oswald: .8, gMax: 8.5, gMin: -3, roll: [[300, 70], [500, 140], [800, 180], [1100, 150], [1350, 100]], feel: { nose: .94, bank: 1.02, stiff: [900, 1350, .7] }, fin: 1.5,
    airbrake: .03, fixedGear: false, flapVmax: 500, gearVmax: 600, flapDeg: 25, tailUp: true, slab: .26, wheels: [[1.39, -1.75, .6], [0, -1.77, -4.1]], touch: [[0, -.66, 0], [3.58, -.2, 2.5], [-3.58, -.2, 2.5], [0, -.3, -7.6], [0, 2.4, 5.2]], bumper: [0, -.92, 4.6],
    guns: [gun('gsh23', 0, -.69, -2)], rear: [], missiles: { k: 'r60', n: 4 }, flares: 30, loads: [{ name: '4 x R-60 missiles', items: [] }] },
  // ---- F-14A Tomcat, 1974. Published: span 19.54 m spread and 11.65 m swept, wing area 52.5 m2, Mach 2.34 (2,485 km/h) at 12,190 m, Mach 1.2 (1,470 km/h) at sea level, 7.5 g, take-off run 760 m,
  // two TF30-P-414A of 93 kN with afterburner (54.9 kN dry is the figure usually given; one source read here differs), M61A1 with 675 rounds. Empty 18,191 kg.
  // EST: 24,000 kg (about 60% fuel and four Sidewinders), the climb of 155 m/s (30,000 ft/min is quoted for the A), the thrust with speed and height, the drag tables, roll, feel, fin.
  // sweep: degrees of wing sweep against the Mach number; the wing moves by itself (ac.sweep). What the sweep does to lift and drag is in liftM, dragM and inducedM, which are tables of the same Mach number.
  f14a: { id: 'f14a', era: 'jet', name: 'F-14A Tomcat', nation: 'USA', role: 'Carrier fighter', type: 'Jet fighter', note: 'Two engines, two seats and wings that sweep back by themselves as it gains speed: spread, it turns with anything; swept, it passes Mach 2. A six-barrel 20 mm gun, four Sidewinders, flares',
    mass: 24000, span: 19.54, length: 19.1, area: 52.5, mac: 2.98, cd0: .0215, vmax: 1470, vmaxAlt: 0, top: [2485, 12190, 2.34], climb: 155, ceiling: 16000, takeoff: 760, vne: 1500,
    jet: { n: 2, dry: 109900, wet: 185900, ramDry: [-.5, .33], ramWet: [-.304, .378, 2.03], lapse: .8, idle: .06, spool: 2.2, pipe: .55 }, sweep: [[0, 20], [.6, 20], [.7, 22], [.8, 35], [.9, 50], [1, 65], [1.1, 68]],
    dragM: [[0, .0215], [.6, .0215], [.85, .0225], [.95, .028], [1.05, .04], [1.2, .041], [1.6, .036], [2, .032], [2.34, .03], [2.6, .029]], inducedM: [[0, 1.25], [.6, 1.25], [.75, 1.5], [.85, 2.1], [.95, 3], [1.2, 4.5], [2, 6.5], [2.4, 7]], liftM: [[0, 1], [.7, 1], [.9, .82], [1.1, .62], [2.4, .5]],
    clMax: 1.6, clFlap: .65, oswald: .7, gMax: 7.5, gMin: -3, roll: [[300, 60], [500, 120], [800, 170], [1100, 150], [1500, 100]], feel: { nose: .86, bank: 1.02, stiff: [1000, 1500, .7] }, fin: 1.5,
    airbrake: .035, fixedGear: false, flapVmax: 420, gearVmax: 520, flapDeg: 35, tailUp: true, slab: .26, taileron: .12, wheels: [[2.5, -1.97, 1.1], [0, -2, -5.9]], touch: [[0, -.8, -3], [0, -1.2, 2], [9.7, .1, 2.4], [-9.7, .1, 2.4], [0, -.2, -10.3], [1.4, 2.9, 7], [-1.4, 2.9, 7]], bumper: [0, -1.05, 7.5],
    guns: [gun('m61', -.63, -.3, -6.9)], rear: [], missiles: { k: 'aim9', n: 4 }, flares: 30, loads: [{ name: '4 x AIM-9 Sidewinder', items: [] }] },
  // ---- Land-based bombers with engines on the wings (2026-12). What they add to a spec:
  // engines: where each engine pulls, from the left wing tip to the right, as [x, y, z] in aircraft axes (m). `power` is then the power of ONE engine; the flight model pulls at each of
  //   these points with that engine's share, so an engine that is out turns the nose towards it (fm.js), and the damage rules know each as its own part: engine_1, engine_2 ... (airframe.js).
  // gyr: radii of gyration in roll, pitch and yaw as shares of half the span, half the length and a quarter of their sum (the single-engined types use .25, .38, .39): engines and fuel
  //   out on the wings make a bomber slow to start and to stop rolling and yawing. EST, from the usual textbook shares for twins and four-engined types (Roskam).
  // wheels: [a main wheel, the tail or nose wheel] where the tyres meet the ground, from the model (src/models.js); the single-engined types all stand on one generic set in fm.js.
  // touch: the points that scrape first with the wheels up (belly, wing tips, nose, the engines' undersides).
  // stick: how many bombs leave together at one press, when main.js learns to drop more than one (it drops one a press today).
  // hidden: not on the menu until main.js has what such an aircraft needs (several gun positions, a start from the airfield).
  // G4M1 Model 11. Published (Francillon, and the Wikipedia article): span, length, wing area, 9,500 kg loaded, Kasei 11 of 1,530 hp for take-off, 1,410 hp at 2,000 m and 1,340 hp at 4,000 m,
  // 428 km/h at 4,200 m, 7,000 m in 18 minutes, propeller 3.4 m. EST: climb at sea level (550 m/min is the figure usually printed), vne, clMax, the g limits, roll, feel, gyr.
  g4m1: { id: 'g4m1', sight: 'Type 90', name: 'G4M1 Model 11 ("Betty")', nation: 'Japan', role: 'Medium bomber', note: 'A torpedo carried a very long way by two engines, and nothing to stop a bullet: the wing is one unprotected fuel tank. A 20 mm cannon in the tail',
    mass: 9500, included: 848, span: 24.89, length: 19.97, area: 78.125, mac: 3.4, power: [[0, 1530], [2000, 1410], [2900, 1270], [4000, 1340], [8000, 800]], vmax: 428, vmaxAlt: 4200, climb: 9.2, vne: 520,
    engines: [[-3, -.12, -3.54], [3, -.12, -3.54]], gyr: [.31, .33, .42], wheels: [[3, -2.5, -.8], [0, -.77, 10.15]], touch: [[0, -1.1, -1.5], [0, -.9, 3], [12.4, .3, .6], [-12.4, .3, .6], [0, -.3, -7.2], [3, -.9, -2.6], [-3, -.9, -2.6]],
    clMax: 1.45, clFlap: .6, oswald: .8, gMax: 4, gMin: -1.8, propDia: 3.4, engine: { cyl: 14, blades: 3, ratio: .684, rpm: 2450 },
    roll: [[200, 16], [300, 22], [420, 19], [520, 12]], feel: { nose: .62, bank: .55, stiff: [300, 520, .6] }, airbrake: 0, fixedGear: false, flapVmax: 240, gearVmax: 260, flapDeg: 40, stick: 4,
    guns: [], rear: [{ k: 't99f', n: 1, arc: 'tail' }, { k: 't92', n: 1, arc: 'above' }, { k: 't92', n: 1, arc: 'left beam' }, { k: 't92', n: 1, arc: 'right beam' }, { k: 't92', n: 1, arc: 'nose' }],
    loads: [{ name: 'Type 91 torpedo', items: [['t91', 0, .5, -1.2]] }, { name: '800 kg AP bomb', items: [['jp800', 0, .2, -1.2]] }, { name: '4 x 250 kg bombs', items: [-.95, .95].flatMap(z => [['jp250', .3, z, -1.2], ['jp250', -.3, z, -1.2]]) },
      { name: '12 x 60 kg bombs', items: [-1.5, -.9, -.3, .3, .9, 1.5].flatMap(z => [['jp60', .3, z, -1.18], ['jp60', -.3, z, -1.18]]) }, none] }, // the bay had no doors: the torpedo and the bombs hang half out of the belly (the fourth number is the height of a store's middle)
  // B-25C/D as the low-level strafers of the Fifth Air Force flew it in 1943 (the battle of the Bismarck Sea): eight fixed .50s and bombs skipped off the water into a ship's side.
  // Published (the B-25C tables, after Baugher and the Wikipedia article): span, length, wing area, 20,300 lb empty and 34,000 lb at most, R-2600-13 of 1,700 hp for take-off,
  // 284 mph at 15,000 ft, 15,000 ft in 16.5 min, ceiling 21,200 ft, 3,000 lb of bombs. EST: the weight flown here (33,500 lb), the power above take-off height, climb at sea level at
  // full power (the published time to height is at rated power: test/bombers.mjs flies it at 100% throttle, which is 92% of this table), vne, clMax, g limits, roll, feel, gyr.
  // No bombsight: the strafers left the bombardier and his sight at home. A nose wheel type sits level; tailUp folds the nose wheel as it does a tail wheel (a number: by how many radians).
  b25c: { id: 'b25c', sight: 'Norden', era: 'mid', name: 'B-25C Mitchell', nation: 'USA', role: 'Medium bomber', note: 'The strafer of the Bismarck Sea: eight .50s firing forward, and bombs let go at mast height to skip into a ship\'s side. A turret on the back',
    mass: 15195, included: 1362, span: 20.6, length: 16.13, area: 56.67, mac: 3.0, power: [[0, 1700], [1250, 1700], [2300, 1500], [3660, 1450], [7500, 850]], vmax: 457, vmaxAlt: 4572, climb: 7.4, vne: 547,
    engines: [[-2.95, .3, -3.24], [2.95, .3, -3.24]], gyr: [.31, .33, .42], wheels: [[2.95, -2.2, .7], [0, -2.2, -4.3]], touch: [[0, -.9, -1.5], [0, -.7, 3], [10.2, .5, .3], [-10.2, .5, .3], [0, -.4, -5.6], [2.95, -.6, -2.4], [-2.95, -.6, -2.4]],
    clMax: 1.45, clFlap: .6, oswald: .8, gMax: 3.8, gMin: -1.5, propDia: 3.83, engine: { cyl: 14, blades: 3, ratio: .5625, rpm: 2600 },
    roll: [[250, 20], [350, 28], [450, 25], [550, 15]], feel: { nose: .58, bank: .52, stiff: [330, 547, .6] }, airbrake: 0, fixedGear: false, flapVmax: 265, gearVmax: 275, flapDeg: 45, tailUp: 1.6, bay: true, stick: 2,
    deck: [90, -3], /* it may start from a carrier, as sixteen B-25Bs did from USS Hornet on 18 April 1942: metres aft of midships and to starboard of the centre line where it stands (to port, so the wing clears the island). It cannot come back aboard */
    guns: [...pair('m2c', .17, -.1, -6.1), ...pair('m2c', .17, -.36, -6.1), ...pair('m2c', .74, -.17, -3.45), ...pair('m2c', .74, -.43, -3.45)], rear: [{ k: 'm2', n: 2, arc: 'turret, all round above' }],
    loads: [{ name: '6 x 500 lb bombs', items: [-.8, 0, .8].flatMap(z => [['us500', .25, z], ['us500', -.25, z]]) }, { name: '3 x 1,000 lb bombs', items: [['us1000', 0, -1.1], ['us1000', .28, .8], ['us1000', -.28, .8]] },
      { name: '12 x 100 lb bombs', items: [-1.25, -.75, -.25, .25, .75, 1.25].flatMap(z => [['us100', .2, z], ['us100', -.2, z]]) }, none, { name: '2,000 lb bomb', items: [['us2000', 0, 0]] }] },
  // B-17F: the Fortress of 1942-43, the mark the Fifth Air Force flew from Port Moresby (the G with the chin turret came to Europe late in 1943 and hardly to the Pacific at all).
  // Published (Baugher's B-17F page, Wikipedia "Boeing B-17 Flying Fortress", Bowers, Boeing Aircraft since 1916): span, length, wing area, 34,000 lb empty, 55,000 lb gross, 56,500 lb at most,
  // R-1820-97 with turbo-superchargers, 1,200 hp held to 25,000 ft, 299 mph at 25,000 ft, 20,000 ft in 25.7 min, ceiling 37,500 ft, 6,000 lb of bombs on a long flight, 8,000 lb at most inside.
  // EST: the power above 25,000 ft, climb at sea level (set so that the time to height fits), vne (305 mph indicated, as remembered from the manual), clMax, g limits, roll, feel, gyr.
  // Bombs hang in two stacks either side of the catwalk (the fourth number is each one's height); the bay doors hide them.
  b17f: { id: 'b17f', era: 'mid', sight: 'Norden', name: 'B-17F Flying Fortress', nation: 'USA', role: 'Heavy bomber', note: 'Four engines that hold their power to 7,600 m, ten men and ten .50s looking every way. Slow to turn, slow to climb, hard to bring down',
    mass: 24948, included: 2724, span: 31.62, length: 22.78, area: 131.92, mac: 4.5, power: [[0, 1200], [7620, 1200], [9500, 1080], [11500, 860], [13500, 600]], vmax: 481, vmaxAlt: 7620, climb: 5.4, vne: 491,
    engines: [[-7.3, -.02, -3.69], [-3.45, -.34, -4.29], [3.45, -.34, -4.29], [7.3, -.02, -3.69]], gyr: [.34, .33, .45], wheels: [[3.45, -2.7, -1.25], [0, -1.15, 9.5]],
    touch: [[0, -1.14, -2], [0, -1.75, 4.4], [15.6, .4, .9], [-15.6, .4, .9], [0, -.6, -8.2], [3.45, -1.35, -3], [-3.45, -1.35, -3], [7.3, -.8, -2.6], [-7.3, -.8, -2.6]],
    clMax: 1.4, clFlap: .4, oswald: .8, gMax: 3, gMin: -1.2, propDia: 3.53, engine: { cyl: 9, blades: 3, ratio: .5625, rpm: 2500 },
    roll: [[200, 10], [300, 16], [400, 14], [490, 9]], feel: { nose: .5, bank: .45, stiff: [380, 491, .85] }, airbrake: 0, fixedGear: false, flapVmax: 237, gearVmax: 260, flapDeg: 45, tailUp: true, bay: true, stick: 6,
    guns: [], rear: [{ k: 'm2', n: 2, arc: 'tail' }, { k: 'm2', n: 2, arc: 'turret, all round above' }, { k: 'm2', n: 2, arc: 'turret, all round below' }, { k: 'm2', n: 1, arc: 'left beam' }, { k: 'm2', n: 1, arc: 'right beam' }, { k: 'm2', n: 1, arc: 'nose' }, { k: 'm2', n: 1, arc: 'above' }],
    loads: [{ name: '12 x 500 lb bombs', items: [0, 1, 2, 3, 4, 5].flatMap(i => [['us500', .45, .55, -.85 + .37 * i], ['us500', -.45, .55, -.85 + .37 * i]]) }, { name: '6 x 1,000 lb bombs', items: [0, 1, 2].flatMap(i => [['us1000', .45, .55, -.8 + .5 * i], ['us1000', -.45, .55, -.8 + .5 * i]]) },
      { name: '8 x 1,000 lb bombs', items: [0, 1, 2, 3].flatMap(i => [['us1000', .45, .55, -.8 + .5 * i], ['us1000', -.45, .55, -.8 + .5 * i]]) }, none, { name: '2 x 2,000 lb bombs', items: [['us2000', .45, .55, -.5], ['us2000', -.45, .55, -.5]] }] },
  // Lancaster B.I: flown for the Allied side (nation 'USA' is the side in this game; flag says whose aircraft it is). The Tallboy is No. 617 Squadron's load of 1944; the rest is the ordinary bomber.
  // Published (Wikipedia "Avro Lancaster", after Mason, The Avro Lancaster; the Pilot's Notes for stall and limits, as remembered): span, length, wing area, 36,900 lb empty, 63,000 lb for the
  // performance figures, 68,000 lb at most, Merlin XX of 1,280 hp for take-off, 282 mph at 13,000 ft and 63,000 lb, 720 ft/min at 9,200 ft, ceiling 21,400 ft at 63,000 lb, 20,000 ft in 41.6 min,
  // 14,000 lb of bombs, stall 92 mph with wheels and flaps down at 50,000 lb, 360 mph the limit in a dive. EST: power between the rated heights, climb at sea level, clMax, g limits, roll, feel, gyr.
  // The British 1,000 lb and 500 lb bombs are the game's American ones (same weight class; STORES has no British entries). The bay is 10 m long and its middle is 0.9 m behind the centre of gravity.
  lancaster: { id: 'lancaster', strip: 29500, era: 'late', sight: 'SABS', name: 'Lancaster B.I', nation: 'USA', flag: 'Britain', role: 'Heavy bomber', note: 'The night bomber with the longest bomb bay of the war: fourteen 1,000 lb bombs, or one Tallboy of five and a half tons for a battleship. Rifle-calibre guns only',
    mass: 28576, included: 6356, span: 31.09, length: 21.18, area: 120.5, mac: 4.2, power: [[0, 1280], [1830, 1480], [2800, 1340], [3730, 1490], [6100, 1050], [8000, 780]], vmax: 454, vmaxAlt: 3960, climb: 4.6, vne: 579,
    engines: [[-7.3, .15, -3.64], [-3.15, -.2, -4.24], [3.15, -.2, -4.24], [7.3, .15, -3.64]], gyr: [.34, .33, .45], wheels: [[3.15, -3.6, -.9], [0, -1.25, 12]],
    touch: [[0, -1.35, -2], [0, -1.35, 4], [15.4, 1.3, 1.3], [-15.4, 1.3, 1.3], [0, -.9, -6.8], [3.15, -1.2, -3], [-3.15, -1.2, -3], [7.3, -.5, -2.5], [-7.3, -.5, -2.5], [4.95, -.95, 12.3], [-4.95, -.95, 12.3]],
    clMax: 1.4, clFlap: .75, oswald: .8, gMax: 3, gMin: -1.2, propDia: 3.96, engine: { cyl: 12, blades: 3, ratio: .42, rpm: 3000 },
    roll: [[250, 14], [300, 18], [400, 16], [550, 10]], feel: { nose: .5, bank: .5, stiff: [400, 579, .85] }, airbrake: 0, fixedGear: false, flapVmax: 320, gearVmax: 320, flapDeg: 56, bay: true, stick: 7,
    guns: [], rear: [{ k: 'b303', n: 4, arc: 'tail' }, { k: 'b303', n: 2, arc: 'turret, all round above' }, { k: 'b303', n: 2, arc: 'nose' }],
    loads: [{ name: '14 x 1,000 lb bombs', items: [-2, -1, 0, 1, 2].flatMap(i => [-.5, 0, .5].map(x => ['us1000', x, .9 + 1.9 * i, -1.0])).slice(0, 14) }, { name: '12,000 lb Tallboy', items: [['tallboy', 0, .9, -.9]] },
      { name: '14 x 500 lb bombs', items: [-2, -1, 0, 1, 2].flatMap(i => [-.5, 0, .5].map(x => ['us500', x, .9 + 1.9 * i, -1.05])).slice(0, 14) }, none, { name: '22,000 lb Grand Slam', items: [['grandslam', 0, .9, -.9]] }, { name: '4,000 lb Cookie + 6 x 1,000 lb bombs', items: [['cookie', 0, -2.3, -1.0], ...[0, 1, 2].flatMap(i => [.3, -.3].map(x => ['us1000', x, .9 + 1.9 * i, -1.0]))] }] },  // B-29 Superfortress, 1944-45. Published (Wikipedia "Boeing B-29 Superfortress"; J. Baugher's B-29 pages; the Airplane Commander Training Manual for the stall, as remembered): span, length, wing area,
  // 74,500 lb empty, 120,000 lb loaded and 133,500 lb at most, four R-3350-23 of 2,200 hp held to 25,000 ft by turbo-superchargers, 357 mph at 25,000 ft, 900 ft/min, 20,000 ft in 38 min, ceiling 31,850 ft,
  // 20,000 lb of bombs at most, propellers 16 ft 7 in. THE WEIGHT: the published figures are for about 120,000 lb, which needed the 2,600 m runways of the Marianas. From this game's 1,450 m strip the
  // B-29 flies at 105,000 lb (47,627 kg: 10,000 lb of bombs and fuel for a short flight); test/bombers.mjs flies the climb and the ceiling at 120,000 lb, where the published figures belong.
  // EST: the weight flown, power above 25,000 ft, climb at sea level, clMax and clFlap (stall 118 mph clean and 99 mph with full flap at 100,000 lb, as remembered), the 300 mph limit, g limits, roll, feel, gyr.
  b29: { id: 'b29', era: 'late', sight: 'Norden', name: 'B-29 Superfortress', nation: 'USA', role: 'Heavy bomber', note: 'The biggest bomber of the war: pressure cabins, guns aimed from sighting blisters, ten tons of bombs at most. From this short strip it flies with half of that',
    mass: 47627, included: 4540, span: 43.05, length: 30.18, area: 161.3, mac: 4.0, power: [[0, 2200], [7620, 2200], [9500, 1900], [11500, 1450], [13500, 1000]], vmax: 575, vmaxAlt: 7620, climb: 5.7, vne: 483,
    engines: [[-11.4, .3, -3.49], [-5.6, -.1, -4.24], [5.6, -.1, -4.24], [11.4, .3, -3.49]], gyr: [.29, .33, .45], wheels: [[5.6, -2.95, 1.2], [0, -2.95, -7.1]],
    touch: [[0, -1.45, -3], [0, -1.45, 5], [21.4, 1.25, 2], [-21.4, 1.25, 2], [0, -.8, -9.9], [5.6, -.95, -3.6], [-5.6, -.95, -3.6], [11.4, -.5, -2.9], [-11.4, -.5, -2.9], [0, 1.3, 19.6], [0, 5.4, 18.6]], /* the tail point is set 0.9 m above the real underside: the flight model has no wing incidence, so this aircraft has to lift its nose 4 degrees further than the real one to fly off, and would strike its tail */
    clMax: 1.55, clFlap: .95, oswald: .8, gMax: 3, gMin: -1.2, propDia: 5.05, engine: { cyl: 18, blades: 4, ratio: .35, rpm: 2400 },
    roll: [[250, 10], [300, 13], [400, 12], [480, 9]], feel: { nose: .45, bank: .4, stiff: [380, 483, .85] }, airbrake: 0, fixedGear: false, flapVmax: 290, gearVmax: 290, flapDeg: 45, tailUp: 1.6, bay: true, stick: 10,
    guns: [], rear: [{ k: 'm2', n: 2, arc: 'tail' }, { k: 'm2', n: 2, arc: 'turret, all round above' }, { k: 'm2', n: 2, arc: 'turret, all round above' }, { k: 'm2', n: 2, arc: 'turret, all round below' }, { k: 'm2', n: 2, arc: 'turret, all round below' }],
    loads: [{ name: '20 x 500 lb bombs', items: [0, 1, 2, 3, 4].flatMap(i => [-2.95, 3.65].flatMap(z => [.45, -.45].map(x => ['us500', x, z, -1.1 + .4 * i]))) },
      { name: '12 x 1,000 lb bombs', items: [0, 1, 2].flatMap(i => [-2.95, 3.65].flatMap(z => [.5, -.5].map(x => ['us1000', x, z, -1.0 + .55 * i]))) },
      { name: '40 x 500 lb bombs', items: [0, 1, 2, 3, 4].flatMap(i => [-3.85, 2.75, -2.05, 4.55].flatMap(z => [.45, -.45].map(x => ['us500', x, z, -1.1 + .4 * i]))) }, none, { name: 'Little Boy atomic bomb', items: [['littleboy', 0, -2.95, -.6]] }, { name: '10,000 lb Pumpkin bomb', items: [['pumpkin', 0, -2.95, -.5]] }, { name: '4 x 4,000 lb bombs', items: [-2.95, 3.65].flatMap(z => [['us4000', 0, z, -1.0], ['us4000', 0, z, -.05]]) }] },
};
// A copy made for a games portal can be packed without the Ohka or the atomic bomb (tools/portal/pack.py --without=atom,ohka; portal.js reads it from the page).
// They are taken out here, before any other file has read the list: the menu, the loaders and the pages of the site never hear of them. On our own site nothing is left out.
if (portal.without.has('ohka')) for (const id of Object.keys(AIRCRAFT)) if (AIRCRAFT[id].warhead) delete AIRCRAFT[id];
if (portal.without.has('atom')) for (const s of Object.values(AIRCRAFT)) s.loads = s.loads.filter(l => !l.items.some(i => STORES[i[0]]?.type === 'nuke'));
export const modelOf = id => AIRCRAFT[id]?.model ?? id; // the type whose model and collision boxes this one uses
