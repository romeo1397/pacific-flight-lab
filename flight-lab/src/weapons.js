// Guns and stores of 1941-42, as plain numbers for the game rules. Masses in kg, lengths in m, speeds in m/s unless named otherwise.
// Sources: the Wikipedia articles of each type and "List of Japanese World War II navy bombs"; see CREDITS.md. EST = rounded or estimated.
export const GUNS = { // shell = projectile mass in grams, he = bursting shell, class = what the damage rules should look at
  t97: { name: '7.7 mm Type 97', cal: 7.7, rps: 11, mv: 750, shell: 11, he: false, class: 'rifle' },
  t92: { name: '7.7 mm Type 92 (flexible)', cal: 7.7, rps: 10, mv: 750, shell: 11, he: false, class: 'rifle' },
  t99f: { name: '20 mm Type 99-1 (flexible)', cal: 20, rps: 8.7, mv: 600, shell: 128, he: true, class: 'cannon' }, // the tail gun of the G4M: the Zero's cannon on a pivot, fed from 45-round drums
  t99: { name: '20 mm Type 99-1', cal: 20, rps: 8.7, mv: 600, shell: 128, he: true, class: 'cannon', rounds: 60 },
  m2: { name: '.50 in M2 (12.7 mm)', cal: 12.7, rps: 13, mv: 870, shell: 46, he: false, class: 'heavy', rounds: 450 },
  m2b: { name: '.50 in M2 (12.7 mm)', cal: 12.7, rps: 13, mv: 870, shell: 46, he: false, class: 'heavy', rounds: 240 }, // the F4F-4: six guns, and the same weight of ammunition shared among them
  m2c: { name: '.50 in M2 (12.7 mm)', cal: 12.7, rps: 13, mv: 870, shell: 46, he: false, class: 'heavy', rounds: 400 },
  m2d: { name: '.50 in M2 (12.7 mm)', cal: 12.7, rps: 13, mv: 870, shell: 46, he: false, class: 'heavy', rounds: 300 },
  t99m: { name: '20 mm Type 99-1, 100-round drum', cal: 20, rps: 8.7, mv: 600, shell: 128, he: true, class: 'cannon', rounds: 100 },
  t99b: { name: '20 mm Type 99-2', cal: 20, rps: 8, mv: 750, shell: 128, he: true, class: 'cannon', rounds: 100 },
  m2s: { name: '.50 in M2, synchronised', cal: 12.7, rps: 11, mv: 870, shell: 46, he: false, class: 'heavy' },
  m1919: { name: '.30 in M1919 (7.62 mm)', cal: 7.62, rps: 20, mv: 850, shell: 9.7, he: false, class: 'rifle' },
  // The fast guns of the jets. One bullet in the game stands for `per` rounds fired together (rps and rounds are counted in such bullets), and does the harm of all of them (dmg):
  // a hundred rounds a second would otherwise be a hundred bullets a second to move and to send. The M61 fires 100 a second and carries 675; the GSh-23L 56 a second and 200.
  m61: { name: '20 mm M61A1 Vulcan', cal: 20, rps: 25, per: 4, mv: 1030, shell: 100, he: true, class: 'cannon', rounds: 169, dmg: 20 },
  gsh23: { name: '23 mm GSh-23L', cal: 23, rps: 14, per: 4, mv: 715, shell: 175, he: true, class: 'cannon', rounds: 50, dmg: 25 },
  b303: { name: '.303 in Mk II (7.7 mm)', cal: 7.7, rps: 19, mv: 744, shell: 11.3, he: false, class: 'rifle' }, // the Browning in the Lancaster's turrets: 1,150 rounds a minute
};
export const STORES = { // he = explosive in kg; type: gp = thin case, blast; sap = goes through a few decks first; ap = through armour, small charge; torp = hits below the waterline
  us100: { name: '100 lb bomb', type: 'gp', kg: 45, he: 25, d: .21, l: .95 },
  us500: { name: '500 lb bomb', type: 'gp', kg: 227, he: 120, d: .36, l: 1.5 },
  us1000: { name: '1,000 lb bomb', type: 'gp', kg: 454, he: 240, d: .48, l: 1.8 },
  mk13: { name: 'Mark 13 torpedo', type: 'torp', kg: 1005, he: 272, d: .57, l: 4.09, knots: 33.5, range: 5760 },
  jp60: { name: '60 kg bomb (Type 97 No. 6)', type: 'gp', kg: 60, he: 23, d: .20, l: 1.0 },
  jp250: { name: '250 kg bomb (Type 99 No. 25)', type: 'sap', kg: 250, he: 60, d: .30, l: 1.75 },
  jp250l: { name: '250 kg land bomb (Type 98 No. 25)', type: 'gp', kg: 241, he: 96, d: .30, l: 1.8 },
  jp800: { name: '800 kg AP bomb (Type 99 No. 80)', type: 'ap', kg: 800, he: 30, d: .41, l: 2.4 },
  t91: { name: 'Type 91 torpedo', type: 'torp', kg: 848, he: 204, d: .45, l: 5.49, knots: 42, range: 2000 },
  tank330: { name: '330 L drop tank', type: 'tank', kg: 260, he: 0, d: .56, l: 2.1 },
  jp500: { name: '500 kg bomb (Type 2 No. 50)', type: 'sap', kg: 500, he: 100, d: .38, l: 2.3 }, // filling EST
  tank150: { name: '150 gal drop tank', type: 'tank', kg: 450, he: 0, d: .6, l: 2.6 },
  tank58: { name: '58 gal drop tank', type: 'tank', kg: 175, he: 0, d: .42, l: 1.9 },
  // rockets (type 'rocket'): burn = seconds the motor pushes, accel = m/s2 while it does, drag = 1/m (deceleration = drag * speed^2). Fired forward, not dropped (main.js, fallAll)
  hvar: { name: '5 in rocket', type: 'rocket', kg: 61, he: 3.4, d: .127, l: 1.83, burn: 1.2, accel: 350, drag: 7.6e-5 }, // HVAR, 1944: 419 m/s faster than the aircraft at burn-out, a 20 kg head with 3.4 kg of TNT
  tallboy: { name: '12,000 lb Tallboy', type: 'sap', kg: 5443, he: 2358, d: .97, l: 6.35 }, // Barnes Wallis's deep penetration bomb, 1944: 5.4 t, 2.4 t of Torpex, dropped from height by the Lancasters of No. 617 Squadron (it sank the Tirpitz). damage.js: what it does to a ship
  // heavier bombs, and what a bomber is for (2026-12-25). Weights and fillings: the ordnance tables quoted in CREDITS.md; sizes EST where no table gave them
  us1600: { name: '1,600 lb AP bomb', type: 'ap', kg: 726, he: 98, d: .36, l: 2.1 }, // AN-Mk 1: armour piercing, 215 lb of Explosive D, for the dive bombers against big ships
  us2000: { name: '2,000 lb bomb', type: 'gp', kg: 955, he: 507, d: .59, l: 2.35 }, // AN-M66: 2,106 lb, 1,117 lb of TNT
  us4000: { name: '4,000 lb bomb', type: 'gp', kg: 1907, he: 1525, d: .87, l: 2.97 }, // AN-M56 light case: 4,205 lb, 3,362 lb of TNT
  cookie: { name: '4,000 lb "Cookie"', type: 'gp', kg: 1786, he: 1360, d: .76, l: 2.79 }, // the RAF's HC Mk I blast bomb: a thin drum of Amatol (filling EST)
  grandslam: { name: '22,000 lb Grand Slam', type: 'sap', kg: 9979, he: 4144, d: 1.17, l: 7.7 }, // the Tallboy's big brother, 1945: 4.1 t of Torpex, one to a Lancaster B.I Special
  pumpkin: { name: '10,000 lb Pumpkin bomb', type: 'gp', kg: 5340, he: 2900, d: 1.52, l: 3.25 }, // the practice round of the 509th Composite Group: the casing of the plutonium bomb, filled with 6,300 lb of Composition B
  // type 'nuke': it does not wait for the ground. burst = metres above what lies under it, arm = seconds after release before it can go off, kt = yield, wait = seconds before another is aboard when ammunition is unlimited
  littleboy: { name: 'Little Boy atomic bomb', type: 'nuke', kg: 4400, he: 0, kt: 15, burst: 580, arm: 3, wait: 60, d: .71, l: 3.05 }, // 6 August 1945: 15 kilotons, set off 580 m up. One to a B-29
  tinytim: { name: '11.75 in Tiny Tim rocket', type: 'rocket', kg: 569, he: 67, d: .298, l: 3.12, burn: 1, accel: 245, drag: 4e-5 }, // 1945: a 500 lb semi-armour-piercing bomb with a rocket motor behind it, 1,255 lb in all, 246 m/s faster than the aircraft at burn-out
  pod50: { name: 'Twin .50 gun pod', type: 'pod', kg: 160, he: 0, d: .3, l: 2.2 }, // type 'pod': hung, never dropped; its guns are in the load's own `guns` (aircraft.js). Weight EST
  ohka: { name: '1,200 kg warhead', type: 'sap', kg: 1200, he: 520, d: .60, l: 1.73 }, // the nose of the Ohka: never hung or dropped, it goes off when the aircraft itself hits. Filling 515 to 530 kg in the sources; size EST
};
export const SHIP_TORPEDOES = { // launched by destroyers, never carried by aircraft
  t93: { name: 'Type 93 ("Long Lance")', cal: 610, kg: 2700, he: 490, fast: { knots: 49, range: 22000 }, slow: { knots: 35, range: 40400 }, ships: ['kagero'] },
  mk15: { name: 'Mark 15', cal: 533, kg: 1559, he: 224, fast: { knots: 45, range: 5500 }, slow: { knots: 26.5, range: 13700 }, ships: ['fletcher'] },
};
