# Two IJN legends: Murata and Egusa. Research notes

Files beside this one: `legends-new.js` (the two pilots), `legends-new-zh.js` (Chinese), `check.mjs` (run `node check.mjs`: lists strings without Chinese, unused Chinese keys, and any mission, load, sky, skill or field the game does not know; it prints three "ok" lines now).

Times are the local time kept at the target (for the cruisers on 5 April, the ships' own clocks) unless marked JST, the Tokyo time the Japanese fleet kept everywhere. Sources I could not open myself are marked "search extract": the site refused automated readers, or the text is a PDF, which I did not download.

## What each chapter needs from the game

| Pilot | Chapter id | Day | Mission | aim | anchor | rename | own |
|---|---|---|---|---|---|---|---|
| murata | `row` | 7 Dec 1941 | strike | battleship, `USS West Virginia` | yes | | |
| murata | `aboard` | 7 Dec 1941 | land | | | | |
| murata | `trinco` | 9 Apr 1942 | island | | | | |
| murata | `hornet` | 26 Oct 1942 | strike | | | `USS Hornet` | `IJN Shokaku` |
| egusa | `nevada` | 7 Dec 1941 | strike | battleship, `USS Nevada` | no: she was under way | | `IJN Soryu` |
| egusa | `peary` | 19 Feb 1942 | strike | destroyer, `USS Peary` | yes | | `IJN Soryu` |
| egusa | `cornwall` | 5 Apr 1942 | strike | cruiser, `HMS Cornwall` | no | | `IJN Soryu` |
| egusa | `hermes` | 9 Apr 1942 | strike | | no | `HMS Hermes` | `IJN Soryu` |
| egusa | `home` | 9 Apr 1942 | land | | | | `IJN Soryu` |

No chapter uses `plane`: in every chapter here Murata flew the B5N2 and Egusa the D3A1. The Akagi chapters need no `own`, because the Japanese home carrier is already Akagi.

## Two chapters where the player is given another squadron's target

Both pilots flew on these days, in these raids. In the record the bombs of their own squadrons fell somewhere the game cannot offer. Each `won` text begins "In the record" and says what really happened. They are the two places where I bent the rule that a chapter is what he did, and the main developer should decide whether to keep them.

- **`trinco`.** Murata led Akagi's second squadron of level bombers over Trincomalee, and Akagi's target was the naval dockyard. The airfield at China Bay, which is what the `island` mission is, was Shokaku's target in the same raid. To carry his real part the game would need installations as targets, for instance an option on the island mission that puts twelve buildings and tanks in place of twelve aircraft. Without it there is no honest fourth chapter for Murata between Pearl Harbor and Santa Cruz: every flight of his I can confirm in those months was level bombing of a harbour.
- **`hermes`.** Egusa brought Soryu's 18 in the strike of 85 sent to sink Hermes, but she went down under the bombs of the squadrons ahead of him and his went on to merchant ships. Dropping this chapter is clean: Egusa then has four chapters, and `home` needs no change, because its story does not mention Hermes and he did land aboard Soryu that afternoon.

## Other things the game does not have (none is silently assumed)

1. **A win on hits, for `nevada`.** A strike is won when the target is sunk or dead in the water. Nevada was neither: five or six 250 kg bombs set her on fire and she was run aground on purpose. In `damage.js` a battleship's armoured deck stops most 250 kg bombs, so a section of dive bombers will rarely bring a battleship to "Dead in the water". Suggested: a chapter option `hits: 5`, "a strike is also won once the target has taken this many bombs or torpedoes from your side" (`Mission.ships` already counts them for each ship). Without it the chapter is true to the day but may be close to unwinnable. The fallback is `aim: { type: 'cruiser', name: 'USS New Orleans' }, anchor: true`, the other account of what Egusa himself attacked.
2. **An 800 kg land bomb, for `trinco`.** Each of the 91 B5N at Trincomalee carried one 800 kg bomb for land targets. The game's only 800 kg bomb is the armour-piercing Type 99 No. 80 with 30 kg of explosive, the wrong weapon against parked aircraft. The file uses `6 x 60 kg bombs` so that the chapter can be played today. If an 800 kg land bomb is added to `weapons.js` and to the B5N2's loads, change the chapter's `load` (I did not verify the bomb's designation or filling: look them up before adding it).
3. **British ships and aircraft.** `HMS Cornwall` will be drawn as a Portland-class cruiser and `HMS Hermes` as an Enterprise-class carrier. The real ships were a three-funnelled County-class cruiser and a 10,850-ton carrier with no aircraft aboard. The defenders will be American aircraft. In the record Cornwall had no air cover at all, and Hermes none until she was sinking, so the enemy fighters in both chapters are the game's, not history's.
4. **Old American ships.** `USS West Virginia` and `USS Nevada` will be drawn as South Dakota-class battleships and `USS Peary` as a Fletcher. The real ships were a Colorado-class and a Nevada-class battleship and a four-funnelled Clemson-class destroyer of 1920.
5. **A harbour.** Pearl Harbor and Darwin were attacks inside harbours, over land, on moored ships. `anchor: true` gives a stopped ship in open water.
6. **A moving deck.** The Japanese carriers were pitching heavily on 7 December 1941. The game keeps carriers level for landings.
7. **A Ginga.** Egusa's last flight cannot be flown: see the end of his section.

---

# Lt. Cdr. Shigeharu Murata (村田重治), 1909-1942

Born 9 April 1909, Shimabara, Nagasaki. Naval Academy 58th class (1930). Carrier attack pilot. In 1940-41 at Yokosuka he worked on torpedo attack in shallow water. Hikotaicho (flying group leader) of Akagi from 27 September 1941 and lieutenant commander from 15 October 1941; of Shokaku from July 1942. Killed 26 October 1942, aged 33. Promoted two ranks to captain after his death. Known as 雷撃の神様, "the god of torpedo attack".

Sources for the outline: https://en.wikipedia.org/wiki/Shigeharu_Murata (cites Lundstrom, *The First Team and the Guadalcanal Campaign*; Chambers, *Nakajima B5N 'Kate' and B6N 'Jill' Units*; the air group action reports of Akagi and Shokaku at JACAR) · https://ja.wikipedia.org/wiki/村田重治 (cites Yamamoto Teiichiro, 『海軍魂』; Okumiya; Toyoda).

**Before the war, not a chapter.** On 12 December 1937 Murata, with the 13th Air Group, led the B4Y level bombers that sank the American river gunboat USS Panay on the Yangtze (both Wikipedia articles). It is one of his best documented flights, but it was an attack on a neutral ship and the game has no B4Y.

## 1. `row`: Battleship Row
- **Date, place:** 7 December 1941, first torpedoes on the battleships 07:57, Pearl Harbor.
- **Unit, ship:** Akagi. He led the 40 torpedo-armed B5N2 of the first wave (Akagi 12, Kaga 12, Soryu 8, Hiryu 8) and Akagi's 12 himself.
- **Aircraft, weapon:** B5N2, Type 91 torpedo with wooden tail fins for water about 12 m deep. Training since September over Kagoshima Bay.
- **What happened:** Akagi's and Kaga's 24 came in from the south-east, over Hickam Field and the navy yard, against the battleships moored along Ford Island; Soryu's and Hiryu's 16 attacked from the west. Akagi's aircraft torpedoed West Virginia, Oklahoma and California. West Virginia took seven torpedoes (some counts go to nine) and two bombs and settled upright; Oklahoma capsized.
- **Outcome:** five torpedo aircraft lost, all Kaga's. Akagi lost none.
- **Certain:** his command, the numbers for each carrier, the losses, which ships Akagi's aircraft hit. **Less certain:** that his own torpedo hit West Virginia at 07:57. Several accounts say so (Warfare History Network, HistoryNet, through search extracts) and none contradicts it, but none cites the action report. The `won` text therefore says what happened to West Virginia and does not credit a torpedo to him. His signal is given in Japanese accounts as 「我、敵主力ヲ雷撃ス、効果甚大」; I did not find its time. Torpedo hits in total: Japanese claim 36 of 40, American counts about 19 to 23.
- **Sources:** https://navweaps.com/index_oob/OOB_WWII_Pacific/OOB_WWII_Pearl_Harbor.php · https://en.wikipedia.org/wiki/Attack_on_Pearl_Harbor_order_of_battle · https://www.combinedfleet.com/Akagi.htm · https://en.wikipedia.org/wiki/Japanese_aircraft_carrier_Akagi (Lengerer; Parshall and Tully) · https://ja.wikipedia.org/wiki/真珠湾攻撃 · https://note.com/onemore1152/n/nf8ad2e184018
- **Mission chosen:** `strike`, `aim` battleship named USS West Virginia, `anchor: true`, load `Type 91 torpedo`, sky `clear`, enemy `rookie` (no American fighter reached the torpedo aircraft).
- **Not honest in the game:** points 4 and 5.

## 2. `aboard`: Back Aboard
- **Date, place:** 7 December 1941, from about 10:00, some 200 miles north of Oahu.
- **What happened:** the first aircraft began landing at about ten and the last were aboard by about noon (US National Park Service; other accounts put the last landing nearer one o'clock). The ships had been pitching and rolling in a heavy sea at the launch before dawn. No third strike was sent. Losses for the day: 29 aircraft and 55 airmen, besides the crews of the midget submarines.
- **Certain:** that he came back to Akagi (all twelve of her torpedo aircraft did); the losses; the sea at the launch. **Not confirmed:** the sea at the time of landing, and how many damaged aircraft were pushed overboard afterwards (one account says 19, because of battle damage). The story text keeps to the launch.
- **Sources:** https://www.nps.gov/articles/pearlattackww2.htm (search extract) · https://www.usni.org/magazines/proceedings/1952/september/i-led-air-attack-pearl-harbor (Fuchida; search extract) · https://warfarehistorynetwork.com/article/how-many-japanese-planes-were-shot-down-during-pearl-harbor/ (search extract)
- **Mission chosen:** `land`, start `air`, sky `cloudy`, `up: 5`, no option.
- **Why it is here:** it is the one landing of his that belongs to a known day, and it gives the legend a fourth chapter without inventing a combat flight. It can be dropped without harm to the other three.

## 3. `trinco`: Trincomalee
- **Date, place:** 9 April 1942, bombing from about 07:30, Trincomalee, Ceylon.
- **Unit, ship:** Akagi's 18 B5N2, in a strike of 91 B5N and 38 or 41 A6M from five carriers, all under Fuchida.
- **Aircraft, weapon:** B5N2, one 800 kg bomb each, level bombing.
- **What happened:** radar found the raid at 07:06 and 15 Hurricanes got up; the harbour had been emptied the night before. Soryu's aircraft bombed first at about 07:30, then Hiryu's, Akagi's and Zuikaku's. Most bombs fell on the dockyard; the merchant ship Sagaing was set on fire and the monitor Erebus near-missed. On the airfield at China Bay seven Swordfish, four Fulmars, two Albacores and an unserviceable Hurricane were destroyed on the ground: fourteen aircraft. Eight Hurricanes were shot down or forced down. The Japanese lost three Zeros and one B5N of Hiryu's. At 10:48 (another account says 10:25) nine Blenheims of No. 11 Squadron RAF reached the carriers unseen; their three nearest bombs fell close to Akagi. Five Blenheims were lost.
- **Certain:** that Murata flew it. Akagi's action report for 9 April has Fuchida in the lead aircraft and "Lt. Commander Murata flying the lead aircraft of the second chutai" (Parshall, quoting the kodochosho). **The plan of targets** (English Wikipedia, from Shores, Cull and Izawa and from Piegzik): Akagi and Soryu the naval arsenal and its buildings; Hiryu the headquarters, barracks and gun positions; Shokaku the airfield at China Bay and the seaplane base; Zuikaku the naval commander's and governor's quarters and barracks. So the airfield was not Akagi's target: see the section near the top.
- **Sources:** http://www.combinedfleet.com/ThreeMoreWhoppers.htm · https://en.wikipedia.org/wiki/Air_raid_on_Ceylon_(9_April_1942) · https://en.wikipedia.org/wiki/Indian_Ocean_raid · https://ja.wikipedia.org/wiki/セイロン沖海戦 · https://www.combinedfleet.com/Akagi.htm
- **Mission chosen:** `island`, the only mission in which bombers attack a base, sky `clear`, enemy `regular`.
- **Not honest in the game:** the target (above); the bomb (point 2); the island is an atoll; the fighters will be American.
- **The same months:** the same action reports show Murata leading one of the three divisions of Akagi's level bombers at Tjilatjap, Java, on 5 March 1942. Nothing I could read names him at Rabaul (20 January, 20 B5N from Akagi), Darwin (19 February, 18 B5N, which bombed the wharf) or Colombo (5 April, 17 B5N against "ground facilities and ships"). He very probably flew all three. The story text says only that "the carriers" struck those places.

## Not flown: Midway, 4 June 1942
Akagi's 18 B5N2 under Murata were the reserve strike against ships, armed with torpedoes. They were being rearmed with bombs from about 07:15 and with torpedoes again from about 07:45, and stood armed and fuelled in the upper hangar when the bomb from Best's section hit at 10:26 (Parshall and Tully, as cited in https://en.wikipedia.org/wiki/Japanese_aircraft_carrier_Akagi). Murata did not take off and got away from the ship. This is the other side of chapter 3 of the Best legend. Told in the story of `hornet`.

## Not flown: Eastern Solomons, 24 August 1942
On Shokaku. Both strikes were dive bombers, under Seki and then Takahashi Sadamu; the torpedo aircraft were held back and never launched (English Wikipedia on Murata, from Lundstrom; http://www.combinedfleet.com/shokaku.htm). Told in the story of `hornet`.

## 4. `hornet`: Hornet
- **Date, place:** 26 October 1942, attack 09:10 to 09:20, north of the Santa Cruz Islands. Launched about 05:25 JST, which is 07:25 local.
- **Unit, ship:** Shokaku. He led the first strike: 20 B5N2 with torpedoes and 4 A6M from Shokaku, 21 D3A under Lt. Takahashi Sadamu and 8 A6M from Zuikaku, 9 A6M from Zuiho, and two contact aircraft.
- **What happened:** Zuiho's nine fighters left the escort to attack an American strike passing the other way. Enterprise was hidden under a rain squall and the whole strike went for Hornet. The dive bombers hit her with three bombs; a damaged dive bomber (WO Sato Shigeyuki) flew into her stack; the torpedo aircraft came in from two sides and put two torpedoes into her starboard side between 09:13 and 09:17, which stopped her; a second damaged aircraft crashed into her forward. She was taken in tow, torpedoed again by Junyo's aircraft at 15:23, abandoned, and finished by Japanese destroyers at 01:35 on 27 October. Hornet's own dive bombers wrecked Shokaku's flight deck at 09:27.
- **Sources disagree:**
  - *How he died.* English Wikipedia, from Lundstrom: his B5N "was hit by anti-aircraft artillery and went down in flames" after the drop, and his torpedo "appeared to have been among the two that hit". Japanese accounts (ja.wikipedia and every popular Japanese account I read) say he flew the burning aircraft into Hornet. The two aircraft that certainly hit the ship were dive bombers. One English page credits a Wildcat pilot, which nothing else supports. The `won` text gives the first two versions and chooses neither.
  - *Torpedo hits.* Two (the American damage report and most histories); the Japanese Wikipedia account of the battle gives one.
  - *Losses of the first strike.* Over the target about 10 torpedo aircraft, 12 dive bombers and some fighters (English Wikipedia, from Hammel). Counting ditchings, 16 of Shokaku's 20 torpedo aircraft and 17 of Zuikaku's 21 dive bombers were gone by the end of the day (ja.wikipedia).
  - *His rank.* Lieutenant commander; the combinedfleet.com record of Shokaku calls him "Lt."
- **Sources:** https://en.wikipedia.org/wiki/Battle_of_the_Santa_Cruz_Islands (Hammel, Lundstrom, Frank) · https://ja.wikipedia.org/wiki/南太平洋海戦 · http://www.combinedfleet.com/shokaku.htm · https://en.wikipedia.org/wiki/Shigeharu_Murata · https://warhistory.org/article/battle-of-santa-cruz-part-i/ · https://ibiblio.org/hyperwar/USN/WarDamageReports/WarDamageReportCV8/WarDamageReportCV8.html (search extract)
- **Mission chosen:** `strike`, `rename: 'USS Hornet'` (the enemy carrier model is her sister Enterprise: right for once), `own: 'IJN Shokaku'` (Shokaku will be drawn as Akagi), load `Type 91 torpedo`, sky `cloudy`, enemy `veteran`. The default win, dead in the water, is exactly what the first strike did.

## Murata: not confirmed
- Which ship his own torpedo hit at Pearl Harbor, and the time of his signal.
- Whether he flew at Rabaul, Darwin and Colombo.
- The names of his observer and radio operator on 26 October 1942. I believe they were Saito Masaji and Mizuki Tokunobu but found no page that says so; the texts do not name them.
- Whether his aircraft fell into the sea or hit the ship.
- The sea when the first wave landed on 7 December 1941.

---

# Lt. Cdr. Takashige Egusa (江草隆繁), 1909-1944

Born 4 September 1909, Hiroshima prefecture. Naval Academy 58th class, the same as Murata. Dive bomber pilot from 1933; Ryujo, China, instructor at Yokosuka. Hikotaicho of Soryu from 1941. Badly burned at Midway. From August 1943 flying group leader of the 521st Air Group, with the new twin-engined P1Y Ginga. Killed 15 June 1944, aged 34. Promoted two ranks to captain after his death. Known as 艦爆の神様, "the god of dive bombing". His aircraft at Pearl Harbor is said to have worn yellow tiger stripes over dark green.

Sources for the outline: https://ja.wikipedia.org/wiki/江草隆繁 (cites Uehara, 『艦爆隊長江草隆繁』; Egusa Kiyoko, 『二つの時代』; the Japanese edition of Peter C. Smith; Senshi Sosho 43) · https://soranokakera.lekumo.biz/tesr/2015/09/post-f55b.html. English Wikipedia has no article on him (checked 24 December 2026). The one English biography is Peter C. Smith, *Fist from the Sky* (2005), which I could not read; its publisher's description says he was "badly burned at Midway".

## 1. `nevada`: The Second Wave
- **Date, place:** 7 December 1941, attack from about 08:54, Pearl Harbor.
- **Unit, ship:** Soryu. He led all the dive bombers of the second wave: 78 D3A1 over the target (Soryu 17, Hiryu 17, Akagi 18, Kaga 26). The wave as a whole was Shimazaki's.
- **Aircraft, weapon:** D3A1, one 250 kg Type 99 No. 25 bomb.
- **What happened:** the dive bombers had been meant for the carriers, which were not in port. Under smoke and cloud (one account says a low overcast of 70 to 90 per cent) they scattered over battleships, cruisers, destroyers and auxiliaries. Nevada, the only battleship under way, was attacked by about 14 aircraft as she came down the channel, took five bombs at about 09:00 and perhaps a sixth at 09:07, was ordered aground at 09:10 and beached at Hospital Point. Others hit Pennsylvania, Cassin, Downes and Shaw in the docks and Raleigh at her berth, and near-missed Honolulu, St. Louis and Helena. About 15 hits for 78 bombs.
- **Outcome:** 14 dive bombers lost, the heaviest loss of any group that day. One Japanese page says Egusa's own aircraft came home holed and leaking fuel.
- **Sources disagree on what Egusa himself attacked:**
  - *Nevada.* Two articles in the US Naval Institute's *Naval History* (December 2021 and December 2026; search extracts) say Egusa led part of two chutai, 14 aircraft, against Nevada, hoping to sink her in the channel. The Japanese Wikipedia article on him also names Nevada and Pennsylvania as targets of his force.
  - *The cruiser New Orleans, at the navy yard.* Mark Stille, *Pacific Carrier War* (Osprey), excerpted at theaviationgeekclub.com: "He selected heavy cruiser New Orleans but missed."
  - *Nothing.* The Japanese Wikipedia article repeats a story that his aircraft carried a bomb kept for a carrier and brought it home. I found it nowhere else.
  - *Which squadron bombed Nevada.* The combinedfleet.com record gives Soryu's targets as Pennsylvania, California, Maryland and Helena, and Akagi's as Maryland, Raleigh, Neosho and Shaw. English Wikipedia's article on Soryu says it cannot be told which aircraft attacked which ship.
- **Answer to the brief's question:** Nevada was under way and was the dive bombers' best-known target, the ship they hit hardest. Whether Egusa and Soryu's aircraft were the ones that dived on her is disputed. The chapter makes her the target and its `won` text says the accounts do not agree.
- **Sources:** https://theaviationgeekclub.com/the-attack-on-pearl-harbor-the-second-wave/ · https://www.usni.org/magazines/naval-history/2021/december/second-wave-attack-battleship-row · https://www.usni.org/magazines/naval-history/2026/december/victory-undermined · https://pacificeagles.net/?p=1750 (with a correcting comment by Alan Zimm) · https://navweaps.com/index_oob/OOB_WWII_Pacific/OOB_WWII_Pearl_Harbor.php · https://www.combinedfleet.com/soryu-2015PreReady.htm · https://ja.wikipedia.org/wiki/真珠湾攻撃
- **Mission chosen:** `strike`, `aim` battleship named USS Nevada, no anchor, `own: 'IJN Soryu'`, load `250 kg bomb`, sky `cloudy`, enemy `rookie` (a few American fighters were up; the losses were to guns).
- **Not honest in the game:** points 1, 4 and 5. Counts of his dive bombers differ by source (75, 78, 80, 81); 78 is the number that attacked.

## Not a chapter: Wake Island, 21 to 23 December 1941
Soryu and Hiryu were detached to support the second landing. On 21 December 29 D3A and 18 A6M (Soryu 14 and 9) bombed and strafed the batteries without opposition; on 22 December 33 B5N and 6 A6M went, the last two Wildcats shot down two of Soryu's B5N and were lost; on 23 December Soryu flew five supporting strikes. No source I read names Egusa, though as Soryu's dive bomber leader he presumably led on the 21st. Wake had two flyable aircraft left, so the game's airfield mission would be false.
Sources: https://www.combinedfleet.com/soryu-2015PreReady.htm · https://www.ibiblio.org/hyperwar/USMC/Wake/USMC-M-Wake-3.html (search extract)

## 2. `peary`: Darwin
- **Date, place:** 19 February 1942, about 10:00, Darwin harbour.
- **Unit, ship:** Soryu, 18 D3A1, in a raid of 188 aircraft from four carriers under Fuchida (81 B5N, 71 D3A, 36 A6M).
- **What happened:** the level bombers bombed the wharf and the town first; the dive bombers then took ships and the two airfields. The destroyer USS Peary had steam up, but her anchor was "short-stayed" and still held her. She was hit by about five 250 kg bombs, lost her stern and sank stern first with 88 dead (older counts 80, 81 or 91). One Soryu D3A was damaged by a P-40 and ditched on the way home; its crew was saved. "A fine day", says one Australian account.
- **Certain:** Japan's official history (Senshi Sosho, p. 351, quoted by Tom Lewis) credits a unit of Soryu's dive bombers under Egusa, its first company of nine aircraft, with a destroyer sunk; Pacific Eagles says the same. **Disputed:** when Peary sank. The American report, by an officer who was not aboard, says attacked about 10:45 and sunk about 13:00. Lewis, from eyewitnesses and the wreck, says she had settled by about 10:30.
- **Sources:** https://navyhistory.au/occasional-paper-131-destroyer-doomed-from-the-start-the-rewritten-story-of-uss-pearys-final-combat-action-in-darwin-1942/ (Dr Tom Lewis) · https://pacificeagles.net/the-bombing-of-darwin/ · https://en.wikipedia.org/wiki/Bombing_of_Darwin · https://www.ozatwar.com/darwin02.htm · https://www.combinedfleet.com/soryu-2015PreReady.htm
- **Mission chosen:** `strike`, `aim` destroyer named USS Peary, `anchor: true`, `own: 'IJN Soryu'`, load `250 kg bomb`, sky `clear`, enemy `regular` (ten P-40s were in the air or taking off).
- **Not honest in the game:** points 4 and 5. Ships sunk at Darwin are counted as 8, 9 or 11; the text gives no number.

## Not a chapter: Pecos and Edsall, 1 March 1942
Soryu's dive bombers helped to sink the oiler USS Pecos and, at dusk, the destroyer USS Edsall. The nine from Soryu that bombed Edsall were led by Lt. Koite, not Egusa (https://en.wikipedia.org/wiki/USS_Edsall_(DD-219)).

## 3. `cornwall`: Easter Sunday
- **Date, place:** 5 April 1942, 13:38 to about 13:55 by the ships' clocks (16:38 JST; English Wikipedia's article on the raid gives 14:40 to 14:55, in another zone), about 200 miles south-west of Ceylon.
- **Unit, ship:** Soryu. He led 53 D3A1: Soryu 18, Hiryu 18 under Lt. Kobayashi Michio, Akagi 17 under Lt. Abe Zenji.
- **Aircraft, weapon:** D3A1; 37 carried the 250 kg ordinary bomb and 16 the 242 kg land bomb.
- **What happened:** the cruisers Dorsetshire, leading, and Cornwall, at about 27 knots, had been found by a seaplane from Tone. They had no air cover. Egusa attacked out of the sun. Dorsetshire sank in about eight minutes at about 13:50 and Cornwall a few minutes later; 424 men died and 1,122 were picked up the next day. No Japanese aircraft was lost.
- **Which ship was his: I correct the brief here.** Robert Stuart (2019, from the Japanese action reports and British reports; search extracts) has Egusa keep the trailing cruiser, Cornwall, for Soryu and send Hiryu against the leader, Dorsetshire, with Egusa and two wingmen diving first at 13:38. The combinedfleet.com record of Soryu agrees: Soryu and nine of Akagi's on Cornwall, the rest of Akagi's and all of Hiryu's on Dorsetshire. The Japanese Wikipedia article on Dorsetshire has Hiryu's 18 bombing a "Dorsetshire-type" cruiser at 16:38 to 16:43 JST. Fuchida's memoir has Egusa say "1st Carrier Division take the first ship, 2nd Carrier Division the second", which fits none of this. The chapter's target is therefore **Cornwall**, not Dorsetshire.
- **Hit rate:** 87, 88 or about 90 per cent, repeated everywhere, are the squadrons' claims. British counts are about nine or ten hits and several near misses on each ship. The text says "claim".
- **Sources:** https://www.combinedfleet.com/CornwallDorsetshireX-RStuart-Adobe.pdf (search extracts) · https://www.combinedfleet.com/soryu-2015PreReady.htm · https://en.wikipedia.org/wiki/Easter_Sunday_Raid (Shores, Cull and Izawa; Stuart) · https://ja.wikipedia.org/wiki/ドーセットシャー_(重巡洋艦) · https://ja.wikipedia.org/wiki/セイロン沖海戦 · https://en.wikipedia.org/wiki/HMS_Dorsetshire_(40) · https://navyhistory.au/?p=10080 (a survivor: "warm, calm ocean")
- **Mission chosen:** `strike`, `aim` cruiser named HMS Cornwall, `own: 'IJN Soryu'`, load `250 kg bomb`, sky `clear`, enemy `rookie`.
- **Not honest in the game:** point 3.

## 4. `hermes`: Hermes
- **Date, place:** 9 April 1942, bombing 10:40 to 10:50, off Batticaloa on the east coast of Ceylon.
- **Unit, ship:** Soryu, 18 D3A1, in a strike of 85 D3A from five carriers (Akagi 17, Soryu 18, Hiryu 18, Zuikaku 14, Shokaku 18) with nine A6M, under Lt. Cdr. Takahashi Kakuichi of Shokaku.
- **What happened:** Hermes, with no aircraft aboard, and the destroyer Vampire were found by a seaplane from Haruna. Hermes was hit by about 40 bombs and sank at 10:55 with 307 dead; Vampire sank at 11:02. The corvette Hollyhock, the tankers Athelstane and British Sergeant and the freighter Norviken were sunk farther along the coast. Fulmars arrived as Hermes sank. Four or five D3A were lost.
- **The correction: Egusa's squadron did not bomb Hermes.** The Japanese action reports as tabulated in ja.wikipedia give the bombs dropped on her as Shokaku 18, Zuikaku 14, Hiryu 11 and Akagi 2: 45 bombs and 37 claimed hits, the "82 per cent" often attached to Egusa's name. Soryu is not in that table. **Which ships Soryu's 18 did bomb is disputed.** English Wikipedia's article on the raid says in its text that Akagi's and Hiryu's aircraft sank Athelstane and Hollyhock and that Soryu's then attacked British Sergeant and Norviken, while its own table gives Athelstane to Soryu; its article on Hollyhock credits Soryu, its article on Akagi credits Akagi, and its list of ships sunk credits Hiryu. The `won` text says only "the merchant ships farther along the coast".
- **Sources:** https://ja.wikipedia.org/wiki/セイロン沖海戦 · https://en.wikipedia.org/wiki/Air_raid_on_Ceylon_(9_April_1942) (Shores, Cull and Izawa; Piegzik; Stephenson) · https://en.wikipedia.org/wiki/HMS_Hermes_(95) · https://en.wikipedia.org/wiki/HMS_Hollyhock_(K64) · https://www.combinedfleet.com/soryu-2015PreReady.htm
- **Mission chosen:** `strike`, `rename: 'HMS Hermes'`, `own: 'IJN Soryu'`, load `250 kg bomb`, sky `clear`, enemy `regular`. See the section near the top before keeping it.

## 5. `home`: Soryu
- **Date, place:** 9 April 1942, afternoon, east of Ceylon. After this day the fleet withdrew to Japan.
- **Mission chosen:** `land`, start `air`, `own: 'IJN Soryu'`, `up: 5`. It carries the end of his story, as the last chapter of the Best legend does.
- **Certain:** that the strike returned to the carriers that afternoon. **Not claimed:** that this was his last deck landing; he will have flown aboard again before Midway.

## Not flown: Midway, 4 June 1942
Soryu's 18 D3A were the reserve strike against ships and stayed aboard. Three bombs from Yorktown's dive bombers hit her between 10:25 and 10:29; she was abandoned and sank that evening with more than 700 dead. Egusa was badly burned. He did not fly in the battle; the Japanese Wikipedia article says so directly. One forum post says he was blown from the deck into the sea, which I could not confirm. Told in the `won` text of `home`.

## Not flown here: his last flight, 15 June 1944
- **What happened:** on the day the Americans landed on Saipan, P1Y Ginga of the 521st Air Group attacked Task Force 58 at dusk west of the Marianas. Ten Ginga with five Zeros set out; two bombers turned back; the rest reached Task Groups 58.2 and 58.3 between Rota and Saipan, low and fast. Torpedoes passed close to Lexington and Enterprise. Every bomber that attacked was shot down, by ships' guns as far as either side records; two night-fighter Corsairs also engaged.
- **Sources disagree:** *the base*: Yap (ja.wikipedia, Aviation of Japan), Peleliu (one Japanese page), or "staging through Yap from Peleliu" (Dunn), which reconciles them. *The number*: eight (ja.wikipedia), ten (Aviation of Japan), ten of which two turned back (Dunn), eight and a detachment of two (a Japanese summary). The text says eight attacked and none came back, and does not name the base. *The American count*: Enterprise's report speaks of seven torpedo aircraft, six shot down. English Wikipedia's article on the P1Y says the type flew no combat mission before 1945, which this action contradicts.
- **Sources:** http://www.missingaircrew.com/yapsum.asp (Richard L. Dunn) · https://ja.wikipedia.org/wiki/江草隆繁 · http://www.aviationofjapan.com/2021/04/gallant-ginga-from-rising.html (search extract) · http://www.cv6.org/ship/logs/action19440606-0017.htm (search extract) · https://coldwar.org/RB-29/HTML/81lexingtonstys/04.03Lexchron.htm
- **Why it is not a chapter:** the game has no P1Y, no twin-engined Japanese bomber and no shore base for Japan. A carrier aircraft in its place would put the wrong machine into the best-known fact about his death. If a Ginga is ever modelled, this is his sixth chapter: `mission: 'strike'`, `plane` the Ginga, `start: 'air'`, a Type 91 torpedo, `sky: 'dusk'`, `rename: 'USS Lexington'`, enemy `ace`; the `won` text of `home` should then stop at Midway.

## Egusa: not confirmed
- What he himself attacked at Pearl Harbor: Nevada, New Orleans, or nothing.
- That he led Soryu's dive bombers at Wake on 21 December 1941 and at Ambon on 24 January 1942.
- Which ships Soryu's 18 bombed on 9 April 1942.
- How he left Soryu at Midway.
- The base and the number of aircraft of his last flight.
- The tiger-striped aircraft: told by several Japanese sources; I know of no photograph.
