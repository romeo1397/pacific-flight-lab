// Legend: one pilot's war, a chapter at a time. Each chapter is one of the game's missions with its own aircraft, load, sky and story;
// the next opens when the one before is won. What is kept between visits (localStorage 'flightlab.legend'): for each chapter whether it
// is done, the best score, and the enemy pilots chosen for it. Rules only: no picture, no page.
// The chapters follow the real days of Lt. Richard H. Best, who led Bombing Six from USS Enterprise. What happens when you fly them is
// a what-if, not a record. Texts are English here; the Chinese is in i18n.js.
// A chapter: mission = an id of MISSIONS; start = 'deck' or 'air'; load = the name of one of the aircraft's loads; sky = an id of WEATHER;
// min = minutes (else the mission's own); need 'deck' = a strike is won once the carrier cannot fly aircraft; up = seconds he must have
// been in the air before a landing counts; rename = what the enemy carrier is called that day; own = what his own carrier is called; skill = the enemy pilots it starts with;
// plane = the aircraft of that day when it is not the pilot's usual one; aim { type, group, name } = the strike goes for an enemy ship of that class (of that group of ships.js), under that name,
// instead of the carrier; anchor = her group lies still; calm = no enemy aircraft come up; raid: false = none come for his carrier; hits = the strike is also won once she has
// taken that many bombs or torpedoes from his side.
// A pilot: nation = the navy he flies for (the other side's aircraft are shut while he is chosen); plane = what he flew, which is what a chapter
// starts with unless it names its own (plane) or the player picks another of that navy.
export const SKILLS = [['rookie', 'Rookies'], ['regular', 'Regulars'], ['veteran', 'Veterans'], ['ace', 'Aces']];
export const LEGENDS = {
  best: { name: 'Lt. Richard H. Best', unit: 'Bombing Six, USS Enterprise', nation: 'USA', plane: 'sbd3',
    intro: 'Richard Best leads the dive bombers of USS Enterprise through the first six months of the war. Five chapters, from the evening of Pearl Harbor to the evening of Midway.',
    chapters: [
      { id: 'first', title: 'The First Night', when: '7 December 1941, evening · west of Oahu', mission: 'land', start: 'deck', load: 'Guns only', sky: 'dusk', min: 8, up: 40, skill: 'rookie',
        story: 'Enterprise is a day late from Wake when the radio brings the news from Pearl Harbor. All afternoon her bombers search for a fleet that has already gone. Now the light is failing, the ship is darkened, and nobody on board has ever done this in a war.',
        task: 'Take off, fly a circuit and bring her back aboard before dark. Gear and flaps down, 140 km/h over the stern.',
        won: 'You are aboard. Below, the hangar deck is quiet. Tomorrow Enterprise enters Pearl Harbor and everyone will see what was done there.',
        lost: 'The landing signal officer waves you off into the dark. Go round again.' },
      { id: 'taroa', title: 'Taroa', when: '1 February 1942 · Maloelap Atoll, Marshall Islands', mission: 'island', start: 'air', load: '500 lb + 2 x 100 lb bombs', sky: 'clear', skill: 'rookie',
        story: 'The first American blow of the war. Bombing Six has been over Kwajalein since sunrise; now the twin-engined bombers from Taroa are finding Enterprise. Best takes nine aircraft back to the place they come from.',
        task: 'Destroy the aircraft on the airfield before they can fly again. The fighters over the field are awake.',
        won: 'The field at Taroa burns behind you. Enterprise runs for home at thirty knots, with one near miss to show for the day.',
        lost: 'The bombers at Taroa are still whole, and they know where Enterprise is.' },
      { id: 'akagi', title: 'Akagi', when: '4 June 1942, 10:22 · north-west of Midway', mission: 'strike', need: 'deck', start: 'air', load: '1,000 lb bomb', sky: 'clear', min: 10, skill: 'regular',
        story: 'The torpedo squadrons have gone in low and not come back. Two groups of dive bombers arrive over the Japanese carriers in the same minute, and by a mistake both go for Kaga. Best pulls out of the dive and takes his two wingmen across to the next deck in line. She is the flagship, and her hangars are full of armed and fuelled aircraft.',
        task: 'Put one bomb into her flight deck. Three aircraft, three bombs: it has to be now.',
        won: 'One bomb, amidships, among the aircraft on the hangar deck. Akagi burns through the night and is sunk by her own destroyers in the morning.',
        lost: 'Akagi turns into the wind and begins to launch.' },
      { id: 'hiryu', title: 'The Fourth Carrier', when: '4 June 1942, 17:05 · north-west of Midway', mission: 'strike', need: 'deck', rename: 'IJN Hiryu', start: 'air', load: '1,000 lb bomb', sky: 'dusk', min: 10, skill: 'veteran',
        story: 'Three carriers are burning, but the fourth got away under the cloud, and her aircraft have stopped Yorktown dead in the water. In the late afternoon she is found. What is left of three bombing squadrons goes out together, into the sun, against every fighter she has left.',
        task: 'Stop Hiryu from flying aircraft. Her fighters will be on you before you can push over.',
        won: 'Four hits forward. Hiryu will not launch again. Best is one of only two pilots who ever put a bomb into two carriers on the same day.',
        lost: 'Hiryu recovers her aircraft and turns east in the dusk.' },
      { id: 'home', title: 'Last Landing', when: '4 June 1942, dusk · USS Enterprise', mission: 'land', start: 'air', load: 'Guns only', sky: 'dusk', min: 6, up: 5, skill: 'rookie',
        story: 'Since the morning flight there has been a taste of caustic soda from a faulty oxygen bottle, and now Best is coughing blood into his glove. The deck ahead is the last one he will ever land on. He does not know that yet.',
        task: 'Land aboard Enterprise.',
        won: 'The doctors find tuberculosis. Richard Best never flies again and leaves the Navy in 1944. He flew in combat for six months, and on one day in June he changed the war.',
        lost: 'Not yet. Go round again.' },
    ] },
  // Two Japanese squadron leaders (2026-12-24). Each day was looked up in more than one account; where accounts disagree the text says so or keeps
  // out of it, and where the game departs from the day (a ship that stands in for another, open sea for a harbour, a flight that never happened) the chapter says so itself.
  murata: { name: 'Lt. Cdr. Shigeharu Murata', unit: 'Carrier attack unit, Akagi, later Shokaku', nation: 'Japan', plane: 'b5n2',
    intro: 'Shigeharu Murata leads the torpedo aircraft of Akagi, and later of Shokaku, through the first eleven months of the war. In the Japanese Navy they call him the god of the torpedo attack. Five chapters, from Battleship Row to the Santa Cruz Islands.',
    chapters: [
      { id: 'row', title: 'Battleship Row', when: '7 December 1941, 07:57 · Pearl Harbor', mission: 'strike', start: 'air', load: 'Type 91 torpedo', sky: 'clear', min: 10, aim: { type: 'battleship', group: 'Battle Line', name: 'USS West Virginia' }, anchor: true, skill: 'rookie', calm: true,
        story: 'Since September Murata has drilled forty crews over Kagoshima Bay to drop a torpedo into twelve metres of water, with wooden fins on its tail to keep it out of the mud. Now the battleships lie moored along Ford Island, some of them in pairs. He brings Akagi\'s twelve in low from the south-east, across the navy yard.',
        task: 'Sink USS West Virginia at her mooring, or leave her unable to move. She cannot turn away: choose your line and take your time.',
        won: 'West Virginia takes at least seven torpedoes and settles upright on the bottom; Oklahoma, at the next berth, rolls over. Murata signals that he has torpedoed the battleships, with great effect. All twelve of Akagi\'s torpedo aircraft return; five of Kaga\'s do not.',
        lost: 'West Virginia is still afloat at her mooring, and by now every gun in the harbour is manned.' },
      { id: 'aboard', title: 'Back Aboard', when: '7 December 1941, mid-morning · north of Oahu', mission: 'land', start: 'air', load: 'Guns only', sky: 'cloudy', min: 6, up: 5, skill: 'rookie',
        story: 'The carriers wait some two hundred miles north of Oahu. The first wave is back over them a little after ten, in ones and twos. Murata brings Akagi\'s torpedo aircraft down her wake; all twelve have come back.',
        task: 'Land aboard Akagi.',
        won: 'You are aboard. By about noon the last aircraft has landed, and the fleet turns for home without sending a third strike. Twenty-nine aircraft and fifty-five airmen have not returned.',
        lost: 'Not yet. Go round again.' },
      { id: 'trinco', title: 'Trincomalee', when: '9 April 1942, 07:30 · Trincomalee, Ceylon', mission: 'island', start: 'air', load: '6 x 60 kg bombs', sky: 'clear', skill: 'regular',
        story: 'In four months the carriers have struck Rabaul, Darwin, Java and Colombo, and there has been no fleet to torpedo. So Akagi\'s torpedo aircraft carry bombs and fly level, high up, behind Fuchida. Today Murata leads her second squadron against the British base at Trincomalee: the dockyard, the barracks, and the airfield at China Bay.',
        task: 'Destroy the aircraft on the airfield at China Bay. The base has had warning, and its fighters are already up.',
        won: 'In the record Akagi\'s bombs fall on the dockyard; the airfield is Shokaku\'s target, and fourteen aircraft are destroyed there on the ground. The harbour itself was almost empty: the British fleet had been warned and had sailed. Later that morning nine British bombers reach Akagi unseen, and their bombs fall just clear of her.',
        lost: 'The aircraft at China Bay are still whole when the formation turns back out to sea.' },
      { id: 'midway', title: 'The Strike That Never Flew', when: '4 June 1942, 10:20 · north-west of Midway', mission: 'strike', start: 'deck', load: 'Type 91 torpedo', sky: 'clear', min: 14, skill: 'regular',
        story: 'Since dawn Akagi has beaten off one attack after another, and nothing has touched her. In her hangar Murata\'s eighteen torpedo aircraft stand armed and fuelled for the American carriers that a scout found earlier in the morning. In history they never fly: at 10:26 three dive bombers come down on Akagi, and one bomb among those aircraft is enough. This chapter is a what-if. It starts six minutes earlier, with Murata on the flight deck and his engine running.',
        task: 'Take off, find the American carrier and stop her, before her dive bombers finish yours.',
        won: 'A what-if, and a costly one for the other side. In history Akagi burned through the night and was sunk by her own destroyers in the morning. Murata got off her alive.',
        lost: 'This is how it went. Akagi burned through the night and was sunk by her own destroyers in the morning. Murata got off her alive.' },
      { id: 'hornet', title: 'Hornet', when: '26 October 1942, 09:10 · north of the Santa Cruz Islands', mission: 'strike', start: 'air', load: 'Type 91 torpedo', sky: 'cloudy', min: 10, rename: 'USS Hornet', own: 'IJN Shokaku', skill: 'veteran',
        story: 'At Midway his eighteen torpedo aircraft stood armed in Akagi\'s hangar when the bomb fell among them; he never took off. In August, off the Solomons, only the dive bombers were sent. Now he leads the first strike from Shokaku: twenty torpedo aircraft, twenty-one dive bombers and their fighters, against a carrier sighted this morning.',
        task: 'Leave USS Hornet dead in the water. Her fighters are up, and every ship round her will be firing.',
        won: 'Three bombs and two torpedoes stop Hornet; she is abandoned that evening and sunk in the night. Murata\'s aircraft is hit as it passes her and burns: some accounts say it fell into the sea, others that he flew it into the ship. He was thirty-three.',
        lost: 'Hornet steams on. Of the twenty torpedo aircraft that left Shokaku, few are left to try again.' },
    ] },
  egusa: { name: 'Lt. Cdr. Takashige Egusa', unit: 'Carrier bomber unit, Soryu', nation: 'Japan', plane: 'd3a1',
    intro: 'Takashige Egusa leads the dive bombers of Soryu through the first four months of the war. In the Japanese Navy they call him the god of dive bombing. Four chapters, from the second wave over Pearl Harbor to the Indian Ocean.',
    chapters: [
      { id: 'nevada', title: 'The Second Wave', when: '7 December 1941, 08:55 · Pearl Harbor', mission: 'strike', start: 'air', load: '250 kg bomb', sky: 'cloudy', min: 10, aim: { type: 'battleship', group: 'Battle Line', name: 'USS Nevada' }, own: 'IJN Soryu', skill: 'rookie', hits: 5, raid: false,
        story: 'The second wave arrives an hour after the first, over a harbour that is awake, under smoke and broken cloud. Egusa has seventy-eight dive bombers, and the carriers they were meant for are not in port. One battleship is under way, alone, heading down the channel for the sea. A ship sunk there would close the harbour.',
        task: 'Hit USS Nevada hard enough to stop her before she reaches open water: five bombs.',
        won: 'Five or six bombs hit Nevada, and she is run aground off Hospital Point so that she will not block the channel. Whether Egusa himself dived on her or on a cruiser at the navy yard, the accounts do not agree. Fourteen of the dive bombers do not come back.',
        lost: 'Nevada clears the channel and reaches the open sea.' },
      { id: 'peary', title: 'Darwin', when: '19 February 1942, 10:00 · Darwin harbour, Australia', mission: 'strike', start: 'air', load: '250 kg bomb', sky: 'clear', min: 10, aim: { type: 'destroyer', group: 'Battle Line', name: 'USS Peary' }, anchor: true, own: 'IJN Soryu', skill: 'regular', raid: false,
        story: 'Four carriers send 188 aircraft against the port that supplies Java. The level bombers go first, over the wharf and the town. Then the dive bombers choose their ships. Out in the harbour lies an American destroyer with steam up and her anchor not yet home. Egusa takes Soryu\'s first nine down on her.',
        task: 'Sink USS Peary before she can get under way. In this game the harbour is open water, and the ships lying round her are larger than those at Darwin.',
        won: 'Peary is hit by five bombs and sinks stern first; eighty-eight of her crew die with her. Around her the harbour is full of burning ships.',
        lost: 'Peary gets her anchor up and works out into the harbour.' },
      { id: 'cornwall', title: 'Easter Sunday', when: '5 April 1942, 13:38 · south-west of Ceylon', mission: 'strike', start: 'air', load: '250 kg bomb', sky: 'clear', min: 10, aim: { type: 'cruiser', name: 'HMS Cornwall' }, own: 'IJN Soryu', skill: 'rookie', calm: true, hits: 2,
        story: 'A seaplane has found two British heavy cruisers running south at high speed to rejoin their fleet. They have no aircraft over them. Egusa brings fifty-three dive bombers round to come down out of the sun, gives the leading ship to Hiryu\'s squadron and takes the second, Cornwall, himself.',
        task: 'Stop HMS Cornwall: two bombs on her will do it. She is fast and will turn hard under the dive. In this game she has a task force round her; on the day the two cruisers were alone.',
        won: 'Both cruisers are gone in less than twenty minutes, and four hundred and twenty-four men with them. The squadrons claim nearly nine hits for every ten bombs, and every aircraft returns.',
        lost: 'Cornwall is still afloat when the last bomb has gone.' },
      { id: 'home', title: 'Soryu', when: '5 April 1942, afternoon · south-west of Ceylon', mission: 'land', start: 'air', load: 'Guns only', sky: 'clear', min: 6, up: 5, own: 'IJN Soryu', skill: 'rookie',
        story: 'Since December the ships under his sight have been battleships, cruisers and a destroyer, and few have got away. Egusa brings Soryu\'s dive bombers back to a deck that no enemy bomb has ever touched.',
        task: 'Land aboard Soryu.',
        won: 'At Midway, on 4 June, three bombs set Soryu on fire with his dive bombers still in her hangar; Egusa is badly burned and has not flown. On 15 June 1944, at dusk, he leads eight twin-engined bombers against the American carriers off Saipan. None of the eight comes back.',
        lost: 'Not yet. Go round again.' },
    ] },
};
const KEY = 'flightlab.legend'; let book = {}; try { book = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') ?? {}; } catch { /* no storage: nothing is kept */ }
const keep = () => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(book)); } catch { /* storage off */ } };
const page = (pilot, id) => ((book[pilot] ??= {})[id] ??= {});
// Two more things are kept, each under a name of its own so that a spoilt one never costs him his chapters: where he was in the menu ('flightlab.legend.at':
// the pilot and the chapter), and the flight he left before it ended ('flightlab.save': main.js writes it every few seconds and reads it back; one flight).
const AT = 'flightlab.legend.at', SAVE = 'flightlab.save', read = k => { try { return JSON.parse(globalThis.localStorage?.getItem(k) ?? 'null'); } catch { return null; } },
  write = (k, v) => { try { v == null ? globalThis.localStorage?.removeItem(k) : globalThis.localStorage?.setItem(k, JSON.stringify(v)); } catch { /* storage off, or full */ } };
export const legend = {
  // what is kept of a chapter: { done, best, skill, tries }
  of: (pilot, id) => book[pilot]?.[id] ?? {},
  // a chapter can be flown once the one before it is done
  open: (pilot, i) => i <= 0 || !!book[pilot]?.[LEGENDS[pilot].chapters[i - 1].id]?.done,
  skill: (pilot, ch) => book[pilot]?.[ch.id]?.skill ?? ch.skill,
  setSkill(pilot, id, k) { page(pilot, id).skill = k; keep(); },
  // a flight of the chapter has ended
  record(pilot, id, won, score, skill) { const p = page(pilot, id); p.tries = (p.tries ?? 0) + 1; if (won) { p.done = true; if (score >= (p.best ?? -1)) { p.best = score; p.bestSkill = skill; } } keep(); return p; },
  // where he goes on: the first chapter not yet done, else the last
  next(pilot) { const c = LEGENDS[pilot].chapters, i = c.findIndex(x => !book[pilot]?.[x.id]?.done); return c[i < 0 ? c.length - 1 : i].id; },
  forget(pilot) { delete book[pilot]; keep(); },
  at() { const a = read(AT); return a && LEGENDS[a.pilot] ? a : null; }, stay(pilot, id) { write(AT, pilot ? { pilot, id } : null); },
  flight() { const f = read(SAVE); return f && f.v === 1 && LEGENDS[f.pilot]?.chapters.some(c => c.id === f.id) ? f : null; }, keepFlight(f) { write(SAVE, f); }, dropFlight() { write(SAVE, null); },
};
