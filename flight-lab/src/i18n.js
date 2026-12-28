// The game in Chinese. Every text is still written in English where it is made; this file turns it into Chinese on its way to the
// screen: the text nodes of the page (a MutationObserver) and whatever is drawn on a canvas (fillText, strokeText, measureText).
// English is the default and costs nothing: with English chosen none of this is switched on.
// tr(text): a whole string from the table D, else its lines and its pieces (parted by two or more spaces) one by one, else the first
// sentence pattern in RULES that fits, else the text as it came. A new English string that is in neither shows up in English.
const KEY = 'flightlab.lang';
export const lang = { now: 'en' }; try { if (localStorage.getItem(KEY) === 'zh') lang.now = 'zh'; } catch { /* storage off */ }
// A link can ask for a language (?lang=zh from the Chinese pages of the site): it is taken as if chosen in the menu, and leaves the address, so that a later choice in the menu holds after a reload
try { const q = typeof location !== 'undefined' && /[?&]lang=(zh|en)\b/.exec(location.search); if (q) { lang.now = q[1]; const u = new URL(location.href); u.searchParams.delete('lang'); history.replaceState(null, '', u); localStorage.setItem(KEY, q[1]); } } catch { /* storage off: the language still holds for this visit */ }

const D = {
  // ---------- photo mode
  'Photo mode': '拍照模式', 'No photo mode in a two-player game': '双人对战里不能用拍照模式', 'Picture saved in your downloads': '图片已存到“下载”文件夹', 'The picture could not be saved': '图片没能存下来', 'photo mode: stop, look around, save a picture': '拍照模式：暂停、环顾、存图',
  'Mouse: look around · Wheel: closer or further · W A S D Q E: move · Z X: lens · ← →: tilt · T: next subject · 1 2 3 4: you, enemy aircraft, enemy ship, your carrier · Space (hold): slow motion · Enter: save the picture · R: reset · H: hide this · P: back to the flight': '鼠标：环顾 · 滚轮：拉近或拉远 · W A S D Q E：移动 · Z X：镜头焦距 · ← →：倾斜 · T：下一个拍摄对象 · 1 2 3 4：自己、敌机、敌舰、自己的航母 · 空格（按住）：慢动作 · Enter：保存图片 · R：复位 · H：隐藏这段字 · P：回到飞行',
  // ---------- legend: Murata and Egusa
  "Carrier attack unit, Akagi, later Shokaku": "赤城舰攻队，后调翔鹤",
  "Battleship Row": "战列舰大街",
  "7 December 1941, 07:57 · Pearl Harbor": "1941 年 12 月 7 日 07:57 · 珍珠港",
  "Since September Murata has drilled forty crews over Kagoshima Bay to drop a torpedo into twelve metres of water, with wooden fins on its tail to keep it out of the mud. Now the battleships lie moored along Ford Island, some of them in pairs. He brings Akagi's twelve in low from the south-east, across the navy yard.": "从九月起，村田就带着四十个机组在鹿儿岛湾苦练：把鱼雷投进只有十二米深的水里，雷尾加装木制稳定翼，免得它一头扎进泥里。现在，战列舰沿着福特岛系泊，有的两两并靠。他带着赤城的十二架飞机从东南方向低空进入，掠过海军船厂。",
  "Sink USS West Virginia at her mooring, or leave her unable to move. She cannot turn away: choose your line and take your time.": "把西弗吉尼亚号击沉在泊位上，或者让她再也动不了。她无法转向规避：选好航线，不必着急。",
  "West Virginia takes at least seven torpedoes and settles upright on the bottom; Oklahoma, at the next berth, rolls over. Murata signals that he has torpedoed the battleships, with great effect. All twelve of Akagi's torpedo aircraft return; five of Kaga's do not.": "西弗吉尼亚号至少中了七条鱼雷，平稳地坐沉到海底；相邻泊位上的俄克拉何马号倾覆。村田发报：已雷击敌战列舰，效果甚大。赤城的十二架鱼雷机全部返航；加贺有五架没有回来。",
  "West Virginia is still afloat at her mooring, and by now every gun in the harbour is manned.": "西弗吉尼亚号仍然浮在泊位上，而这时港内每一门炮都已有人就位。",
  "Back Aboard": "返航着舰",
  "7 December 1941, mid-morning · north of Oahu": "1941 年 12 月 7 日上午 · 瓦胡岛以北",
  "Land aboard Akagi.": "在赤城上着舰。",
  "You are aboard. By about noon the last aircraft has landed, and the fleet turns for home without sending a third strike. Twenty-nine aircraft and fifty-five airmen have not returned.": "你着舰了。到中午前后，最后一架飞机也已降落，舰队没有再派出第三波，掉头返航。二十九架飞机和五十五名飞行员没有回来。",
  "Trincomalee": "亭可马里",
  "9 April 1942, 07:30 · Trincomalee, Ceylon": "1942 年 4 月 9 日 07:30 · 锡兰亭可马里",
  "In four months the carriers have struck Rabaul, Darwin, Java and Colombo, and there has been no fleet to torpedo. So Akagi's torpedo aircraft carry bombs and fly level, high up, behind Fuchida. Today Murata leads her second squadron against the British base at Trincomalee: the dockyard, the barracks, and the airfield at China Bay.": "四个月里，航母部队先后空袭了拉包尔、达尔文、爪哇和科伦坡，却始终没有一支舰队可供雷击。于是赤城的鱼雷机改挂炸弹，跟在渊田后面从高空水平轰炸。今天村田率领赤城的第二中队，轰炸英军在亭可马里的基地：船坞、兵营，还有中国湾机场。",
  "Destroy the aircraft on the airfield at China Bay. The base has had warning, and its fighters are already up.": "摧毁中国湾机场上的飞机。基地已经得到预警，战斗机早已升空。",
  "In the record Akagi's bombs fall on the dockyard; the airfield is Shokaku's target, and fourteen aircraft are destroyed there on the ground. The harbour itself was almost empty: the British fleet had been warned and had sailed. Later that morning nine British bombers reach Akagi unseen, and their bombs fall just clear of her.": "按史实，赤城队的炸弹落在船坞上；机场是翔鹤队的目标，有十四架飞机在那里被炸毁在地面。港内其实几乎是空的：英国舰队事先得到警报，已经出海。当天上午晚些时候，九架英军轰炸机神不知鬼不觉地飞到赤城上空，炸弹就落在舰旁。",
  "The aircraft at China Bay are still whole when the formation turns back out to sea.": "编队掉头飞回海上时，中国湾机场上的飞机依然完好。",
  "Hornet": "大黄蜂号",
  "26 October 1942, 09:10 · north of the Santa Cruz Islands": "1942 年 10 月 26 日 09:10 · 圣克鲁斯群岛以北",
  "At Midway his eighteen torpedo aircraft stood armed in Akagi's hangar when the bomb fell among them; he never took off. In August, off the Solomons, only the dive bombers were sent. Now he leads the first strike from Shokaku: twenty torpedo aircraft, twenty-one dive bombers and their fighters, against a carrier sighted this morning.": "在中途岛，他的十八架鱼雷机挂好了鱼雷停在赤城机库里，那枚炸弹就落在它们中间；他根本没能起飞。八月在所罗门海域，出击的只有俯冲轰炸机。现在他从翔鹤率领第一波攻击队：二十架鱼雷机、二十一架俯冲轰炸机和护航战斗机，目标是今天早晨发现的一艘航母。",
  "Leave USS Hornet dead in the water. Her fighters are up, and every ship round her will be firing.": "把大黄蜂号打瘫在海上。她的战斗机已经升空，周围每一艘军舰都会开火。",
  "Three bombs and two torpedoes stop Hornet; she is abandoned that evening and sunk in the night. Murata's aircraft is hit as it passes her and burns: some accounts say it fell into the sea, others that he flew it into the ship. He was thirty-three.": "三枚炸弹和两条鱼雷让大黄蜂号停了下来；当晚她被弃舰，夜里沉没。村田的座机在掠过她时中弹起火：有的记载说它坠入海中，也有的说他驾机撞向了这艘航母。他终年三十三岁。",
  "Hornet steams on. Of the twenty torpedo aircraft that left Shokaku, few are left to try again.": "大黄蜂号继续航行。从翔鹤起飞的二十架鱼雷机，已经剩不下几架能再攻一次了。",
  "USS West Virginia": "西弗吉尼亚号",
  "USS Hornet": "大黄蜂号",
  "IJN Shokaku": "翔鹤",
  "Lt. Cdr. Takashige Egusa": "江草隆繁少佐",
  "Carrier bomber unit, Soryu": "苍龙舰爆队",
  "The Second Wave": "第二波",
  "7 December 1941, 08:55 · Pearl Harbor": "1941 年 12 月 7 日 08:55 · 珍珠港",
  "The second wave arrives an hour after the first, over a harbour that is awake, under smoke and broken cloud. Egusa has seventy-eight dive bombers, and the carriers they were meant for are not in port. One battleship is under way, alone, heading down the channel for the sea. A ship sunk there would close the harbour.": "第二波比第一波晚到一个小时，港口已经惊醒，上空是浓烟和碎云。江草手里有七十八架俯冲轰炸机，可它们原本要对付的航母并不在港内。有一艘战列舰已经起航，独自沿着水道驶向外海。要是把她炸沉在那里，整个港口就被堵死了。",
  "Five or six bombs hit Nevada, and she is run aground off Hospital Point so that she will not block the channel. Whether Egusa himself dived on her or on a cruiser at the navy yard, the accounts do not agree. Fourteen of the dive bombers do not come back.": "内华达号中了五六枚炸弹，为了不堵塞水道，在医院角抢滩搁浅。至于江草本人俯冲轰炸的究竟是她，还是海军船厂里的一艘巡洋舰，各种记载说法不一。有十四架俯冲轰炸机没有回来。",
  "Nevada clears the channel and reaches the open sea.": "内华达号驶出水道，开进了外海。",
  "Darwin": "达尔文",
  "19 February 1942, 10:00 · Darwin harbour, Australia": "1942 年 2 月 19 日 10:00 · 澳大利亚达尔文港",
  "Four carriers send 188 aircraft against the port that supplies Java. The level bombers go first, over the wharf and the town. Then the dive bombers choose their ships. Out in the harbour lies an American destroyer with steam up and her anchor not yet home. Egusa takes Soryu's first nine down on her.": "四艘航母出动 188 架飞机，空袭这座为爪哇输送补给的港口。水平轰炸机先到，炸了码头和市区。接着俯冲轰炸机各自挑选舰船。港内停着一艘美国驱逐舰，锅炉已经升汽，锚却还没有起完。江草带着苍龙的头九架飞机向她俯冲。",
  "Peary is hit by five bombs and sinks stern first; eighty-eight of her crew die with her. Around her the harbour is full of burning ships.": "皮尔里号中了五枚炸弹，舰艉先沉；八十八名舰员随舰阵亡。在她周围，港内到处是燃烧的船只。",
  "Peary gets her anchor up and works out into the harbour.": "皮尔里号起了锚，驶进了港湾。",
  "Easter Sunday": "复活节星期日",
  "5 April 1942, 13:38 · south-west of Ceylon": "1942 年 4 月 5 日 13:38 · 锡兰西南",
  "A seaplane has found two British heavy cruisers running south at high speed to rejoin their fleet. They have no aircraft over them. Egusa brings fifty-three dive bombers round to come down out of the sun, gives the leading ship to Hiryu's squadron and takes the second, Cornwall, himself.": "一架水上飞机发现了两艘英国重巡洋舰，正高速南下，去同主力舰队会合。她们头顶没有一架飞机掩护。江草带着五十三架俯冲轰炸机绕到背着太阳的方向，把领头的那艘交给飞龙队，第二艘康沃尔号留给自己。",
  "Both cruisers are gone in less than twenty minutes, and four hundred and twenty-four men with them. The squadrons claim nearly nine hits for every ten bombs, and every aircraft returns.": "不到二十分钟，两艘巡洋舰都沉了，四百二十四人随舰阵亡。各中队报称每十枚炸弹将近有九枚命中，所有飞机全部返航。",
  "Cornwall is still afloat when the last bomb has gone.": "最后一枚炸弹投完，康沃尔号还浮在海面上。",
  "Soryu": "苍龙",
  "Land aboard Soryu.": "在苍龙上着舰。",
  "At Midway, on 4 June, three bombs set Soryu on fire with his dive bombers still in her hangar; Egusa is badly burned and has not flown. On 15 June 1944, at dusk, he leads eight twin-engined bombers against the American carriers off Saipan. None of the eight comes back.": "6 月 4 日在中途岛，三枚炸弹让苍龙燃起大火，他的俯冲轰炸机还停在机库里；江草严重烧伤，这一仗他没有起飞。1944 年 6 月 15 日黄昏，他率领八架双发轰炸机攻击塞班岛外海的美国航母。八架无一返航。",
  "USS Nevada": "内华达号",
  "USS Peary": "皮尔里号",
  "HMS Cornwall": "康沃尔号",
  "IJN Soryu": "苍龙",
  "Shigeharu Murata leads the torpedo aircraft of Akagi, and later of Shokaku, through the first eleven months of the war. In the Japanese Navy they call him the god of the torpedo attack. Five chapters, from Battleship Row to the Santa Cruz Islands.": "村田重治先后率领赤城和翔鹤的鱼雷机，打完了战争的头十一个月。日本海军里的人叫他“雷击之神”。一共五章，从战列舰大街到圣克鲁斯群岛。",
  "The carriers wait some two hundred miles north of Oahu. The first wave is back over them a little after ten, in ones and twos. Murata brings Akagi's torpedo aircraft down her wake; all twelve have come back.": "航母在瓦胡岛以北大约两百海里的地方等着。十点刚过，第一波的飞机三三两两地回到航母上空。村田带着赤城的鱼雷机顺着她的航迹下降；十二架全都回来了。",
  "The Strike That Never Flew": "没能起飞的攻击队",
  "4 June 1942, 10:20 · north-west of Midway": "1942 年 6 月 4 日 10:20 · 中途岛西北",
  "Since dawn Akagi has beaten off one attack after another, and nothing has touched her. In her hangar Murata's eighteen torpedo aircraft stand armed and fuelled for the American carriers that a scout found earlier in the morning. In history they never fly: at 10:26 three dive bombers come down on Akagi, and one bomb among those aircraft is enough. This chapter is a what-if. It starts six minutes earlier, with Murata on the flight deck and his engine running.": "从天亮起，赤城打退了一波又一波攻击，一发都没有挨上。机库里，村田的十八架鱼雷机已经挂好鱼雷、加满了油，准备去打早上侦察机发现的美国航母。历史上它们没能起飞：10 点 26 分，三架俯冲轰炸机扑向赤城，一枚炸弹落在这些飞机中间，就够了。这一章是一次推演：从六分钟之前开始，村田在飞行甲板上，发动机已经转起来了。",
  "Take off, find the American carrier and stop her, before her dive bombers finish yours.": "起飞，找到美国航母，把她打瘫，要赶在她的俯冲轰炸机毁掉你的航母之前。",
  "A what-if, and a costly one for the other side. In history Akagi burned through the night and was sunk by her own destroyers in the morning. Murata got off her alive.": "这是一次推演，对面付出了很大的代价。历史上，赤城烧了一整夜，第二天早上由自己的驱逐舰击沉。村田活着离开了她。",
  "This is how it went. Akagi burned through the night and was sunk by her own destroyers in the morning. Murata got off her alive.": "历史就是这样的。赤城烧了一整夜，第二天早上由自己的驱逐舰击沉。村田活着离开了她。",
  "Takashige Egusa leads the dive bombers of Soryu through the first four months of the war. In the Japanese Navy they call him the god of dive bombing. Four chapters, from the second wave over Pearl Harbor to the Indian Ocean.": "江草隆繁率领苍龙的俯冲轰炸机，打完了战争的头四个月。日本海军里的人叫他“舰爆之神”。一共四章，从珍珠港上空的第二波，到印度洋。",
  "Hit USS Nevada hard enough to stop her before she reaches open water: five bombs.": "重创内华达号，在她驶入开阔海面之前让她停下来：要命中五枚炸弹。",
  "Sink USS Peary before she can get under way. In this game the harbour is open water, and the ships lying round her are larger than those at Darwin.": "趁皮尔里号还没开动，把她击沉。在这个游戏里，港口是一片开阔的海面，她周围停着的军舰也比达尔文港里的大。",
  "Stop HMS Cornwall: two bombs on her will do it. She is fast and will turn hard under the dive. In this game she has a task force round her; on the day the two cruisers were alone.": "打瘫康沃尔号：命中两枚炸弹就够。她航速很快，会在你俯冲时急转规避。在这个游戏里，她身边有一整支特混舰队；历史上那天，两艘巡洋舰是孤零零的。",
  "5 April 1942, afternoon · south-west of Ceylon": "1942 年 4 月 5 日下午 · 锡兰西南",
  "Since December the ships under his sight have been battleships, cruisers and a destroyer, and few have got away. Egusa brings Soryu's dive bombers back to a deck that no enemy bomb has ever touched.": "从十二月起，他瞄准镜里出现过战列舰、巡洋舰和驱逐舰，逃掉的没有几艘。江草带着苍龙的俯冲轰炸机，飞回那块还从未挨过敌人炸弹的甲板。",
  // ---------- legend (legend.js)
  'Continue the flight': '继续这次飞行', 'Start the chapter again': '重新开始这一章', 'Your flight goes on from where you left it': '从上次离开的地方继续飞行',
  Legend: '传奇征途', 'Free play': '自由游玩', Chapter: '章节', 'Fly this chapter': '开始这一章', 'Win the chapter before this one first': '先打赢上一章', 'Carrier landing': '航母着舰', 'Time is up: you are not aboard': '时间到：你还没有着舰',
  'Esc: menu. The last chapter is done': 'Esc：菜单。最后一章已完成', 'Esc: menu, where the next chapter is open · Backspace: fly it again': 'Esc：回菜单，下一章已解锁 · Backspace：再飞一次',
  'Richard Best leads the dive bombers of USS Enterprise through the first six months of the war. Five chapters, from the evening of Pearl Harbor to the evening of Midway.': '理查德·贝斯特率领企业号的俯冲轰炸机，打完了战争的头六个月。一共五章，从珍珠港那天傍晚，到中途岛那天傍晚。',
  'The First Night': '第一夜', '7 December 1941, evening · west of Oahu': '1941 年 12 月 7 日傍晚 · 瓦胡岛以西',
  'Enterprise is a day late from Wake when the radio brings the news from Pearl Harbor. All afternoon her bombers search for a fleet that has already gone. Now the light is failing, the ship is darkened, and nobody on board has ever done this in a war.': '企业号从威克岛返航晚了一天，无线电里传来珍珠港的消息。整个下午，她的轰炸机都在搜索一支早已离开的舰队。现在天快黑了，全舰灯火管制，舰上没有一个人在战时做过这件事。',
  'Take off, fly a circuit and bring her back aboard before dark. Gear and flaps down, 140 km/h over the stern.': '起飞，绕一圈，在天黑前把飞机降回舰上。放下起落架和襟翼，以 140 km/h 飞过舰尾。',
  'You are aboard. Below, the hangar deck is quiet. Tomorrow Enterprise enters Pearl Harbor and everyone will see what was done there.': '你着舰了。下面的机库甲板一片安静。明天企业号驶进珍珠港，所有人都会亲眼看到那里发生了什么。',
  'The landing signal officer waves you off into the dark. Go round again.': '着舰指挥官挥旗让你复飞，你又飞进了黑暗。再来一圈。',
  Taroa: '塔罗阿', '1 February 1942 · Maloelap Atoll, Marshall Islands': '1942 年 2 月 1 日 · 马绍尔群岛马洛埃拉普环礁',
  'The first American blow of the war. Bombing Six has been over Kwajalein since sunrise; now the twin-engined bombers from Taroa are finding Enterprise. Best takes nine aircraft back to the place they come from.': '美国在这场战争中的第一次反击。第 6 轰炸机中队从日出起就在夸贾林上空；现在塔罗阿起飞的双发轰炸机找到了企业号。贝斯特带着九架飞机，飞向它们的老巢。',
  'Destroy the aircraft on the airfield before they can fly again. The fighters over the field are awake.': '趁机场上的飞机再次起飞之前把它们摧毁。机场上空的战斗机已经有了防备。',
  'The field at Taroa burns behind you. Enterprise runs for home at thirty knots, with one near miss to show for the day.': '塔罗阿机场在你身后燃烧。企业号以三十节的航速返航，这一天只挨了一枚近失弹。',
  'The bombers at Taroa are still whole, and they know where Enterprise is.': '塔罗阿的轰炸机完好无损，而且它们知道企业号在哪里。',
  Akagi: '赤城', '4 June 1942, 10:22 · north-west of Midway': '1942 年 6 月 4 日 10:22 · 中途岛西北',
  'The torpedo squadrons have gone in low and not come back. Two groups of dive bombers arrive over the Japanese carriers in the same minute, and by a mistake both go for Kaga. Best pulls out of the dive and takes his two wingmen across to the next deck in line. She is the flagship, and her hangars are full of armed and fuelled aircraft.': '鱼雷机中队低空突入，没有回来。两队俯冲轰炸机在同一分钟飞到日本航母上空，却因为一个误会都扑向了加贺。贝斯特改出俯冲，带着两架僚机横飞向队列里的下一艘航母。她是旗舰，机库里停满了挂好弹、加满油的飞机。',
  'Put one bomb into her flight deck. Three aircraft, three bombs: it has to be now.': '把一枚炸弹投进她的飞行甲板。三架飞机，三枚炸弹：就是现在。',
  'One bomb, amidships, among the aircraft on the hangar deck. Akagi burns through the night and is sunk by her own destroyers in the morning.': '一枚炸弹命中舰体中部，落在机库甲板的飞机中间。赤城烧了整整一夜，第二天早晨被自己的驱逐舰击沉。',
  'Akagi turns into the wind and begins to launch.': '赤城转向迎风，开始放飞飞机。',
  'The Fourth Carrier': '第四艘航母', '4 June 1942, 17:05 · north-west of Midway': '1942 年 6 月 4 日 17:05 · 中途岛西北',
  'Three carriers are burning, but the fourth got away under the cloud, and her aircraft have stopped Yorktown dead in the water. In the late afternoon she is found. What is left of three bombing squadrons goes out together, into the sun, against every fighter she has left.': '三艘航母在燃烧，但第四艘躲在云下逃脱了，她的飞机把约克城号打得瘫在海上。傍晚前她被找到了。三个轰炸机中队剩下的飞机合在一起，迎着太阳出击，对面是她剩下的全部战斗机。',
  'Stop Hiryu from flying aircraft. Her fighters will be on you before you can push over.': '让飞龙无法再起降飞机。你还没来得及推杆俯冲，她的战斗机就会扑上来。',
  'Four hits forward. Hiryu will not launch again. Best is one of only two pilots who ever put a bomb into two carriers on the same day.': '舰艏连中四弹。飞龙再也放不出飞机了。在同一天里把炸弹投中两艘航母的飞行员，历史上只有两位，贝斯特是其中之一。',
  'Hiryu recovers her aircraft and turns east in the dusk.': '飞龙收回了她的飞机，在暮色中转向东去。',
  'Last Landing': '最后一次着舰', '4 June 1942, dusk · USS Enterprise': '1942 年 6 月 4 日黄昏 · 企业号',
  'Since the morning flight there has been a taste of caustic soda from a faulty oxygen bottle, and now Best is coughing blood into his glove. The deck ahead is the last one he will ever land on. He does not know that yet.': '从上午那次飞行起，嘴里就一直有故障氧气瓶漏出的烧碱味，现在贝斯特把血咳在了手套里。前面这块甲板，是他这辈子降落的最后一块。他自己还不知道。',
  'Land aboard Enterprise.': '在企业号上着舰。',
  'The doctors find tuberculosis. Richard Best never flies again and leaves the Navy in 1944. He flew in combat for six months, and on one day in June he changed the war.': '医生查出了肺结核。理查德·贝斯特从此再没有飞过，1944 年离开海军。他只打了六个月的仗，却在六月的那一天改变了这场战争。',
  'Not yet. Go round again.': '还不行。再来一圈。', 'IJN Hiryu': '飞龙',
  // ---------- menu
  'Point the mouse where you want to go. The aircraft flies itself there. Enemy ships and fighters shoot back, and enemy bombers go for your carrier.': '把鼠标指向你想去的方向，飞机会自己飞过去。敌舰和敌战斗机会还击，敌轰炸机会攻击你的航母。',
  Mission: '任务', Carries: '挂载', Weather: '天气', Ammunition: '弹药', 'Enemy fire': '敌方火力', 'In the air': '空中兵力', 'Enemy pilots': '敌方飞行员', 'Two players': '双人对战', Language: '语言',
  'Host a game': '创建对战', Duel: '对决', 'Carrier battle': '航母对战', 'The host chooses the game': '玩法由主机决定', 'Enter: a new aircraft': 'Enter：换一架新飞机', 'The other player has lost his last aircraft': '对方的最后一架飞机也没了', 'A new battle': '新的一局', Draw: '平局', 'Time is up: neither carrier can fly aircraft any more': '时间到：两艘航母都已无法起降飞机', 'Time is up: both carriers are still in action': '时间到：两艘航母都仍有战斗力',
  'Connected. Carrier battle: knock out the other carrier before yours is lost. Bombers start near the enemy carrier, fighters over their own. Each of you has six aircraft; two aircraft of the same navy fight on the same side.': '已连接。航母对战：在自己的航母被打瘫之前，先打瘫对方的航母。轰炸机从敌方航母附近开始，战斗机从自己航母上空开始。每人有六架飞机；两人选同一国的飞机就是同一边。', 'Join a game': '加入对战', Leave: '离开', "over the internet (asks Google's and Cloudflare's servers for your public address)": '隔着互联网（向 Google 和 Cloudflare 的服务器查询你的公网地址）',
  Copy: '复制', Connect: '连接', 'Start in the air': '空中开始', 'Loading ships': '正在加载舰船', 'Start on the runway': '从跑道起飞', 'Start on the carrier': '从航母起飞', 'Carriers not available': '航母不可用',
  'Free flight': '自由飞行', 'Carrier strike': '攻击航母', 'Fleet defence': '舰队防空', 'Island strike': '攻击岛屿机场',
  'Unlimited, reloads at once': '无限，立即装填', 'Limited, land to rearm': '有限，降落后补给', 'Can shoot you down': '会被击落', 'You are invincible': '你无敌',
  Squadrons: '多个中队', 'A few': '少量', Alone: '独自一人', Mixed: '混合', Rookies: '新手', Regulars: '普通', Veterans: '老手', Aces: '王牌', 'Do not attack': '不攻击',
  Rookie: '新手', Regular: '普通', Veteran: '老手', Ace: '王牌', Player: '玩家', Japan: '日本', USA: '美国',
  'Carrier fighter': '舰载战斗机', 'Dive bomber': '俯冲轰炸机', 'Torpedo bomber': '鱼雷轰炸机', Fighters: '战斗机', 'Dive bombers': '俯冲轰炸机', 'Torpedo bombers': '鱼雷轰炸机', 'Your flight': '你的小队',
  Clear: '晴', Cloudy: '多云', Overcast: '阴', Dawn: '拂晓', Dusk: '黄昏', Noon: '正午', Morning: '上午', Evening: '傍晚', Storm: '风暴', Haze: '薄雾', Night: '夜间', Sunset: '日落', Sunrise: '日出', 'Broken cloud': '碎云', 'Scattered cloud': '疏云', Fair: '晴间多云', Squalls: '阵雨', Squall: '暴风雨', volume: '音量',
  // keys
  Mouse: '鼠标', steer: '转向', 'throttle up / down': '加 / 减油门', 'nose down / up': '机头下 / 上', roll: '滚转', rudder: '方向舵', 'next flap setting': '下一档襟翼', 'landing gear': '起落架', 'airbrake (bombers)': '减速板（轰炸机）',
  'wheel brakes': '机轮刹车', 'Left click': '左键', fire: '开火', Space: '空格', 'drop bomb or torpedo, fire a rocket': '投弹、投雷或发射火箭弹', 'X (hold)': 'X（按住）', 'watch bomb / look around': '看炸弹 / 环顾', 'zoom in / out': '放大 / 缩小', 'Right click': '右键',
  'zoom (hold)': '放大（按住）', 'free look (hold)': '自由视角（按住）', 'view: chase / cockpit / rear gun': '视角：追尾 / 座舱 / 后座机枪', 'bombsight (B5N, TBF / TBM, bombers)': '投弹镜（B5N、TBF / TBM、轰炸机）', 'another gun (bombers, in the gun view)': '换炮位（轰炸机，机枪视角下）', 'Nobody is left at that gun': '那个炮位已经没有人了', 'Britain, heavy bomber': '英国 · 重型轰炸机', 'Too heavy for the airstrip with this load: started in the air': '这个挂载对跑道来说太重：改为空中出发', 'feel settings': '手感设置', Wheel: '滚轮', throttle: '油门', chart: '海图', 'sound on / off': '声音开 / 关',
  'after going down: back in the air near there': '被击落后：在附近空中重生', 'restart flight': '重新开始', menu: '菜单',
  // feel panel
  'Feel settings': '手感设置', 'Mouse and camera': '鼠标和镜头', 'mouse sensitivity': '鼠标灵敏度', 'camera follow speed': '镜头跟随速度', 'camera distance': '镜头距离', 'camera height': '镜头高度', 'field of view': '视野',
  'scroll throttle (minus = reversed)': '滚轮油门（负数 = 反向）', Instructor: '飞行助手', 'nose response': '机头响应', 'bank response': '坡度响应', 'roll rate x': '滚转速率 ×', 'bank starts at (deg)': '开始压坡度（度）', 'full bank at (deg)': '满坡度（度）',
  'rudder assist': '方向舵辅助', 'pitch smoothness': '俯仰平滑', 'push over up to (deg)': '最大推杆角（度）', 'stall margin (deg)': '失速余量（度）', 'key response': '按键响应', 'Settings copied': '设置已复制', 'Copy settings': '复制设置', 'Reset to default': '恢复默认',
  // ---------- aircraft
  'A6M2 Zero': 'A6M2 零战二一型', 'A6M3 Zero Model 22': 'A6M3 零战二二型', 'A6M5 Zero Model 52': 'A6M5 零战五二型', 'D3A1 Val': 'D3A1 九九舰爆', 'D3A2 Val Model 22': 'D3A2 九九舰爆二二型', 'D4Y1 Suisei ("Judy")': 'D4Y1 彗星', 'D4Y2 Suisei Model 12': 'D4Y2 彗星一二型',
  'B5N2 Kate': 'B5N2 九七舰攻', 'B5N1 Kate': 'B5N1 九七舰攻一号', 'F4F-3 Wildcat': 'F4F-3 野猫', 'F4F-4 Wildcat': 'F4F-4 野猫', 'F6F-3 Hellcat': 'F6F-3 地狱猫', 'F6F-5 Hellcat': 'F6F-5 地狱猫', 'F8F-1 Bearcat': 'F8F-1 熊猫',
  'SBD-3 Dauntless': 'SBD-3 无畏', 'SBD-5 Dauntless': 'SBD-5 无畏', 'TBF-1 Avenger': 'TBF-1 复仇者', 'TBM-3 Avenger': 'TBM-3 复仇者',
  'Turns and climbs best, heavy controls and fragile in a fast dive': '转弯和爬升最好；高速俯冲时舵面沉重、机体脆弱',
  'Tough, steady in a dive, rolls well at speed, climbs slowly': '结实，俯冲稳定，高速滚转好，爬升慢',
  'Slow but honest; perforated dive brakes hold it steady straight down': '慢但可靠；带孔的俯冲减速板让它垂直俯冲也稳',
  'Light on the controls for a bomber, turns almost like a fighter once the bomb is gone': '作为轰炸机操纵很轻，投弹后转弯几乎像战斗机',
  'Big, strong and stable; flies like a truck and carries everything inside': '又大又结实又稳；飞起来像卡车，挂载全在机身里',
  'Large wing, gentle at low speed over the water; no guns that fire forward': '机翼大，贴海低速飞行很温和；没有向前射击的机枪',
  'Six guns and folding wings: heavier than the F4F-3, so it climbs and turns worse and fires for half as long': '六挺机枪和折叠翼：比 F4F-3 重，爬升和转弯更差，射击时间只有一半',
  'The Dauntless of 1943-44: 200 hp more, a little faster, the same steady dive': '1943–44 年的无畏：多 200 马力，快一点，俯冲一样稳',
  'The Avenger as General Motors built it from 1944: more power, and two .50s in the wings': '通用汽车 1944 年起生产的复仇者：马力更大，机翼里有两挺 12.7 mm 机枪',
  'The Zero of 1943: a two-speed blower for height and 100 rounds a cannon; a little heavier on the controls': '1943 年的零战：二速增压器改善高空性能，每门机炮 100 发；操纵稍重',
  'The Val with 300 hp more: quicker to the target and away, as light on the controls as before': '多 300 马力的九九舰爆：进入和脱离更快，操纵和以前一样轻',
  'The first Kate, with the 770 hp Hikari: a little slower, the same gentle wing': '最早的九七舰攻，770 马力“光”发动机：稍慢一些，机翼同样温和',
  'Nearly twice the power of a Wildcat under a very big wing: fast, tough and steady. Fight a Zero above 350 km/h': '马力将近野猫的两倍，机翼很大：快、结实、稳。和零战缠斗要保持 350 km/h 以上',
  'The Hellcat of 1944-45: water injection, lighter ailerons at speed, and racks for two 1,000 lb bombs': '1944–45 年的地狱猫：喷水加力，高速副翼更轻，可挂两枚 1,000 磅炸弹',
  'A Hellcat engine in the smallest airframe that would take it: nothing on a deck climbs like it. It reached the fleet as the war ended': '把地狱猫的发动机装进能容下它的最小机体：舰载机里爬升第一。战争结束时才到舰队',
  'The Zero of 1943-45: clipped round tips, thicker skin for a faster dive, long-barrelled cannon. Still no armour': '1943–45 年的零战：截短的圆翼尖，加厚蒙皮俯冲更快，长身管机炮。仍然没有装甲',
  'As fast as a fighter with its bomb inside the fuselage. A liquid-cooled engine the mechanics cursed, and no armour': '炸弹收在机身里，速度和战斗机一样快。液冷发动机让地勤叫苦，没有装甲',
  'The Suisei with the 1,400 hp Atsuta 32: faster still, and still nothing between the crew and a bullet': '换装 1,400 马力“热田”三二型的彗星：更快，机组和子弹之间依然毫无遮挡',
  'MXY-7 Ohka Model 11': '樱花一一型', 'Special attack': '特别攻击机', '1,200 kg warhead': '1,200 kg 弹头', Warhead: '弹头', 'Rocket motors': '火箭发动机', 'Warhead exploded': '弹头爆炸', 'ROCKETS DEAD': '火箭损毁', 'Hit the sea': '撞进海里',
  'Space: light a rocket motor. Three, nine seconds each': '空格：点燃一台火箭发动机。共三台，每台燃烧九秒', 'the island airfield': '岛上机场', 'No flaps': '没有襟翼', 'No landing gear': '没有起落架', 'No rocket motor left': '火箭发动机已用完',
  'First rocket motor lit': '第一台火箭发动机点火', 'Second rocket motor lit': '第二台火箭发动机点火', 'Third and last rocket motor lit': '第三台、也是最后一台火箭发动机点火', 'Special attack pilot': '特攻队员', '721st Air Group': '第七二一海军航空队',
  'A 1,200 kg warhead with wings and three rockets, let go from under a bomber: it glides far, dives at 900 km/h, and does not come back': '装了机翼和三枚火箭的 1,200 kg 弹头，由轰炸机挂载投放：滑翔得远，俯冲时速 900 km/h，有去无回',
  'F4U-1D Corsair': 'F4U-1D 海盗', 'The bent-wing fighter-bomber of 1944-45: very fast, quick in the roll, and it carries eight rockets or a ton of bombs. A long nose to see past on the deck': '1944–45 年的倒海鸥翼战斗轰炸机：速度极快，滚转灵活，能挂八枚火箭弹或近一吨炸弹。机头很长，在甲板上要绕着它看路',
  'MiG-21bis': '米格-21比斯', 'A small delta with one big engine: Mach 2 high up, a fast roll and a hard first turn, but the turn eats its speed. A twin 23 mm gun, four R-60 heat-seeking missiles, flares': '小三角翼加一台大发动机：高空能到 2 马赫，滚转快，第一圈转得狠，但一转弯速度就掉。一门双管 23 mm 机炮、四枚 R-60 红外格斗弹、热焰弹', '4 x R-60 missiles': '4 枚 R-60 导弹', 'Jet fighter': '喷气式战斗机', 'USSR, jet fighter': '苏联，喷气式战斗机', 'USA, jet fighter': '美国，喷气式战斗机', USSR: '苏联',
  'F-14A Tomcat': 'F-14A 雄猫', 'Two engines, two seats and wings that sweep back by themselves as it gains speed: spread, it turns with anything; swept, it passes Mach 2. A six-barrel 20 mm gun, four Sidewinders, flares': '双发双座，机翼随速度自动后掠：展开时谁都转得过，后掠时能超过 2 马赫。一门六管 20 mm 机炮、四枚响尾蛇导弹、热焰弹', '4 x AIM-9 Sidewinder': '4 枚“响尾蛇”导弹',
  // the bombers with engines on the wings (aircraft.js from g4m1 on): their names, notes, gun positions, crews and what their engines report
  'Medium bomber': '中型轰炸机', 'Heavy bomber': '重型轰炸机', 'G4M1 Model 11 ("Betty")': 'G4M1 一式陆攻一一型',
  'A torpedo carried a very long way by two engines, and nothing to stop a bullet: the wing is one unprotected fuel tank. A 20 mm cannon in the tail': '两台发动机把一条鱼雷送到很远的地方，却没有任何东西能挡子弹：整个机翼就是一个没有防护的油箱。机尾有一门 20 mm 机炮',
  'Tail 20 mm': '机尾 20 mm', 'Top 7.7 mm': '背部 7.7 mm', 'Left 7.7 mm': '左侧 7.7 mm', 'Right 7.7 mm': '右侧 7.7 mm', 'Nose 7.7 mm': '机首 7.7 mm', Above: '上方', 'Left beam': '左侧', 'Right beam': '右侧', Nose: '机首',
  'No. 1 engine': '1 号发动机', 'No. 2 engine': '2 号发动机', 'No. 3 engine': '3 号发动机', 'No. 4 engine': '4 号发动机', ENGINE: '发动机', DEAD: '停车', DAMAGED: '受损', Seized: '卡死', 'Oil leak': '漏滑油',
  'Co-pilot': '副驾驶', Bombardier: '投弹手', 'Radio operator': '通信员', 'Tail gunner': '尾炮手', 'Top gunner': '背部机枪手', 'Nose gunner': '机首机枪手', 'Ball turret gunner': '球形炮塔机枪手', 'Left waist gunner': '左侧机枪手', 'Right waist gunner': '右侧机枪手', 'Fire control gunner': '火控机枪手',
  'The co-pilot has the controls': '副驾驶接手操纵', 'Both pilots': '两名飞行员', 'CO-PILOT DEAD': '副驾驶阵亡', 'BOMBARDIER DEAD': '投弹手阵亡', 'RADIO OPERATOR DEAD': '通信员阵亡', 'TAIL GUNNER DEAD': '尾炮手阵亡', 'TOP GUNNER DEAD': '背部机枪手阵亡', 'NOSE GUNNER DEAD': '机首机枪手阵亡',
  'B-17F Flying Fortress': 'B-17F 空中堡垒', 'Turret, all round below': '炮塔，下方全向', 'Tail twin .50': '机尾双联 12.7 mm', 'Top turret twin .50': '背部炮塔双联 12.7 mm', 'Ball turret twin .50': '球形炮塔双联 12.7 mm',
  'Left waist .50': '左腰 12.7 mm', 'Right waist .50': '右腰 12.7 mm', 'Nose .50': '机首 12.7 mm', 'Radio room .50': '无线电舱 12.7 mm',
  'Four engines that hold their power to 7,600 m, ten men and ten .50s looking every way. Slow to turn, slow to climb, hard to bring down': '四台发动机到 7,600 米仍保持功率，十名机组、十挺 12.7 mm 机枪守住各个方向。转弯慢，爬升慢，很难击落',
  'Lancaster B.I': '兰开斯特 B.I', Britain: '英国', '12,000 lb Tallboy': '12,000 磅“高脚柜”炸弹', 'Tail turret four .303': '机尾炮塔四联 7.7 mm', 'Top turret twin .303': '背部炮塔双联 7.7 mm', 'Nose turret twin .303': '机首炮塔双联 7.7 mm',
  'The night bomber with the longest bomb bay of the war: fourteen 1,000 lb bombs, or one Tallboy of five and a half tons for a battleship. Rifle-calibre guns only': '二战中弹舱最长的夜间轰炸机：十四枚 1,000 磅炸弹，或一枚五吨半、专打战列舰的“高脚柜”炸弹。只有步枪口径的机枪',
  'SABS bombsight: the cross is where a bomb let go now would fall. The mouse turns the aircraft, Space drops. T: back to the pilot': '稳定自动投弹镜：十字是现在投弹的落点。鼠标左右转向，空格投弹。按 T 回到飞行员',
  'B-29 Superfortress': 'B-29 超级堡垒', 'Radar operator': '雷达员', 'RADAR OPERATOR DEAD': '雷达员阵亡', 'Upper rear turret twin .50': '后上炮塔双联 12.7 mm', 'Upper forward turret twin .50': '前上炮塔双联 12.7 mm', 'Lower rear turret twin .50': '后下炮塔双联 12.7 mm', 'Lower forward turret twin .50': '前下炮塔双联 12.7 mm',
  'The biggest bomber of the war: pressure cabins, guns aimed from sighting blisters, ten tons of bombs at most. From this short strip it flies with half of that': '二战中最大的轰炸机：增压座舱，机枪由观瞄泡罩遥控瞄准，最多可带十吨炸弹。从这条短跑道起飞只带一半',
  Navigator: '领航员', 'Flight engineer': '机械师', 'NAVIGATOR DEAD': '领航员阵亡', 'FLIGHT ENGINEER DEAD': '机械师阵亡', 'B-25C Mitchell': 'B-25C 米切尔', 'Turret twin .50': '炮塔双联 12.7 mm',
  'The strafer of the Bismarck Sea: eight .50s firing forward, and bombs let go at mast height to skip into a ship\'s side. A turret on the back': '俾斯麦海的扫射机：八挺 12.7 mm 机枪向前开火，在桅杆高度投弹，让炸弹在水面弹跳后撞上船舷。背上有一座炮塔',
  'BALL TURRET GUNNER DEAD': '球形炮塔机枪手阵亡', 'LEFT WAIST GUNNER DEAD': '左侧机枪手阵亡', 'RIGHT WAIST GUNNER DEAD': '右侧机枪手阵亡', 'FIRE CONTROL GUNNER DEAD': '火控机枪手阵亡',
  'Guns only': '只带机枪', 'Mark 13 torpedo': 'Mark 13 鱼雷', 'Type 91 torpedo': '九一式鱼雷', 'Up and behind': '后上方', 'Turret, all round above': '炮塔，上方全向', 'Below and behind': '后下方',
  'Twin .30': '双联 7.62 mm', 'Turret .50': '炮塔 12.7 mm', 'Tunnel .30': '腹部 7.62 mm',
  // parts and what happens to them
  Engine: '发动机', Pilot: '飞行员', Gunner: '机枪手', Observer: '观察员', 'Control cables': '操纵钢索', Fin: '垂直尾翼', Rudder: '方向舵', Fuselage: '机身', 'Rear fuselage': '后机身', Tail: '尾部', 'Fuselage tank': '机身油箱',
  'Oil leak: the engine will not last': '漏滑油：发动机撑不了多久', 'Tail lost': '尾部折断', 'Broke up in the air': '空中解体', 'Pilot killed': '飞行员阵亡', 'Control cables cut': '操纵钢索被打断', 'Engine on fire': '发动机起火', 'Engine seized': '发动机卡死',
  'Fire out': '火灭了', 'Fuel tank exploded': '油箱爆炸', 'The fire has reached the fuel': '火烧到了燃油', 'Engine destroyed': '发动机被毁',
  FIRE: '起火', 'ENGINE DEAD': '发动机停车', 'OIL LEAK': '漏滑油', 'ENGINE DAMAGED': '发动机受损', 'FUEL LEAK': '漏油', 'L SPAR WEAK': '左翼梁受损', 'R SPAR WEAK': '右翼梁受损', 'L AILERON': '左副翼', 'R AILERON': '右副翼', 'CONTROL CABLES': '操纵钢索',
  ELEVATOR: '升降舵', RUDDER: '方向舵', GEAR: '起落架', FLAPS: '襟翼', 'PILOT WOUNDED': '飞行员受伤', 'GUNNER DEAD': '机枪手阵亡', 'OBSERVER DEAD': '观察员阵亡', AIRBRAKE: '减速板', INVINCIBLE: '无敌', STALL: '失速', OVERSPEED: '超速',
  DOWN: '放下', MOVING: '收放中', READY: '就绪', FIRING: '射击中', 'CHANGING THE PAN': '换弹盘', UP: '收起', COMBAT: '战斗', TAKEOFF: '起飞', LANDING: '着陆',
  // ---------- flying
  'Back in the air': '回到空中', 'Flaps shot away': '襟翼被打掉了', 'Fixed landing gear': '固定式起落架', 'Gear locked on the ground': '在地面上起落架锁定', 'Landing gear wrecked: it will not come down': '起落架损毁：放不下来',
  'Rear gun: the mouse aims, left button fires. The aircraft flies level. V: back to the pilot': '后座机枪：鼠标瞄准，左键开火。飞机自动平飞。按 V 回到飞行员',
  'The rear gun is out of action': '后座机枪无法使用', 'The bombsight is for bombs: there is none aboard': '投弹镜只能用来投炸弹：机上没有炸弹', Map: '地图', Graphics: '画质', Automatic: '自动', High: '高', Low: '低', 'Leave the two-player link first, then change the graphics': '先断开双人连接，再改画质', 'Graphics set to low for this machine: the menu can change it': '这台机器已改用低画质：可以在菜单里改回', Atoll: '环礁', Strait: '海峡', Canyon: '峡谷', 'Canyon chase': '峡谷追逐', 'Follow him into the canyon. Mind the arches: they are rock': '跟他钻进峡谷。小心石拱：撞上就坠毁', 'Leave the two-player link first, then change the map': '先断开双人连接，再换地图', 'Nothing to drop': '没有可投的挂载', 'Empty: land on your carrier or the airfield to rearm': '弹药打光了：降落到航母或机场补给', 'Nothing left to drop': '已经没有挂载了', 'Not on the ground': '在地面上不行',
  'Torpedo away: hold X to follow it': '鱼雷已投下：按住 X 跟随观察', 'Hold X to watch it fall': '按住 X 看它落下', 'The torpedo fell on the deck and did not arm: drop it into the water, 500 m or more away': '鱼雷落在甲板上，没有解除保险：要投进水里，距离 500 m 以上',
  'The torpedo hit land': '鱼雷撞上了陆地', 'The torpedo broke up: drop it from below 130 m': '鱼雷摔坏了：要在 130 m 以下投放', 'The torpedo dived to the bottom: fly level when you drop it': '鱼雷扎进了海底：投放时要平飞', 'Torpedo running': '鱼雷航行中',
  'The torpedo had not armed yet: drop it 500 m or more away': '鱼雷还没解除保险：要在 500 m 以外投放', 'The torpedo ran ashore': '鱼雷冲上了岸', 'Torpedo at the end of its run': '鱼雷航程耗尽',
  'Broke up - too fast': '空中解体：速度太快', 'Broke up - too many G': '空中解体：过载太大', 'Flew into the rocks': '撞上了岩石', 'Caught a wire': '钩住了拦阻索', Crashed: '坠毁', 'Ditched in the sea': '迫降在海上', 'Gear collapsed - too hard': '起落架折断：着陆太重',
  'Ready. The deck crew moved you back for take-off': '就绪。甲板人员已把你推回起飞位置', 'Ready for take-off': '可以起飞', 'Flaps retracted - too fast': '襟翼已收起：速度太快', 'Gear retracted - too fast': '起落架已收起：速度太快',
  'The ships': '舰炮', 'Your gunner': '你的机枪手', Flak: '高射炮', 'The other player': '对方玩家', 'The airfield': '机场', 'Your carrier': '你的航母', 'The enemy carrier': '敌方航母', Airfield: '机场',
  'Enter: back to your start': 'Enter：回到出发点', 'Let go nearer this time. Space: light a rocket motor': '这次投放得更近。空格：点燃一台火箭发动机', 'Enter: a new aircraft, near the other player': 'Enter：换一架新飞机，在对手附近', 'Paused': '已暂停', 'Click to fly on. Esc: menu': '点一下画面继续飞。Esc：菜单', 'Enter or Backspace: fly it again': 'Enter 或 Backspace：再飞一次', 'Enter: back in the air near here': 'Enter：在附近空中重生', 'Backspace: start again': 'Backspace：重新开始', 'Press Enter to fly again': '按 Enter 再飞一次',
  // ---------- the controls on a touch screen (index.html, #touch)
  'THR': '油门', 'Zoom': '放大', 'View': '视角', 'Menu': '菜单', 'Sight': '瞄准镜', 'Airbrake': '减速板', 'Brake': '刹车', 'Flaps': '襟翼', 'Gear': '起落架', 'Drop': '投弹', 'Fire': '开火', 'Rocket': '火箭', 'Missile': '导弹', 'Fly again': '再飞一次', 'Start again': '重新开始', 'Turn your phone sideways to fly': '把手机横过来再飞', 'Tap to fly on': '点一下屏幕继续飞', 'Loading…': '加载中…', 'The first flight takes a few seconds to load on a phone': '手机上第一次起飞要加载几秒',
  'On a phone or tablet the controls are on the screen: the stick, or a finger dragged across the picture, steers; the slider on the left is the throttle.': '在手机或平板上，操作键就在屏幕上：推摇杆，或者用手指在画面上拖动，都能控制方向；左边的滑条是油门。',
  'Backspace: fly it again': 'Backspace：再飞一次', 'Esc: menu': 'Esc：菜单', 'Or fly on': '或者继续飞', 'M: close the chart': 'M：关闭海图',
  'No wheels: it starts in the air': '没有起落架：只能空中出发', 'A jet needs more deck than a carrier has': '喷气机需要更长的甲板：不能从航母起飞', 'Too big for a carrier: airfield only': '太大，上不了航母：只能从机场起飞', 'No carrier of its navy here': '这里没有它所属海军的航母',
  'Off the deck, as from USS Hornet in 1942. Full flap is set: hold Shift, keep the nose up': '从甲板起飞，就像 1942 年从大黄蜂号上那样。襟翼已全放：按住 Shift，保持机头向上',
  'How to play': '怎么玩', 'The aircraft': '飞机一览', 'Questions and answers': '常见问题', 'Privacy': '隐私政策',
  // ---------- the flying lesson
  'First time here?': '第一次来？', 'A flying lesson of two minutes shows the controls, one at a time. Nothing shoots back.': '两分钟的飞行教学，一次教一个操作。没有人向你开火。', 'Fly the lesson': '开始教学', 'No, thanks': '不用了', 'Fly the flying lesson': '重飞一次飞行教学', 'Esc: leave the lesson': 'Esc：退出教学', 'Good.': '很好。',
  'Move the mouse. The aircraft flies to the white circle by itself.': '移动鼠标。飞机会自己飞向白色圆圈。', 'Hold Ctrl to close the throttle. Then hold Shift to open it again.': '按住 Ctrl 收油门，再按住 Shift 把油门推回去。', 'Left click: fire the guns.': '鼠标左键：开火。',
  'Hold C and move the mouse: look around. Let go to look ahead again.': '按住 C 再移动鼠标：环顾四周。松开回到正前方。', 'V changes the seat: the cockpit, the rear gun, and behind the aircraft again. Press it until you are back.': 'V 切换座位：座舱、后座机枪，再回到机尾后方。一直按到回来为止。',
  'The enemy carrier is ahead, under the orange mark. Dive at her and press Space to drop the bomb.': '敌方航母就在前方，橙色标记下面。朝它俯冲，按空格投弹。', 'Hold X to watch the bomb fall.': '按住 X 看炸弹落下。',
  'That is the whole of it. Esc opens the menu: missions, 27 aircraft, the legends and two players. M: chart. Enter after going down: back in the air.': '就这些。Esc 打开菜单：任务、27 架飞机、传奇履历和双人联机都在那里。M：海图。被击落后按 Enter：回到空中。',
  // ---------- two players
  'Joint strike': '协同攻击', teammate: '队友', Teammate: '队友', You: '你', 'Aircraft lost': '损失的飞机', 'Your teammate shot down an enemy aircraft': '队友击落了一架敌机', 'Your teammate has lost his last aircraft': '队友的最后一架飞机也没了', 'Your teammate is still flying: the battle goes on': '队友还在飞：战斗继续',
  'Connected. Joint strike: the two of you fly for the same navy and knock out the enemy carrier together. Each of you sees what the other does to her. The host chooses the navy; each of you has six aircraft.': '已连接。协同攻击：你们两人同属一方海军，一起击毁敌方航母。对方给敌舰造成的伤害，你这边也看得到。海军由主机决定；每人有六架飞机。',
  'The other player left': '对方离开了', 'The other player is not flying yet': '对方还没起飞', Duel: '对决',
  'Connected. Pick an aircraft and start in the air: you meet head-on, three kilometres apart. Enter after going down puts you back in the air, three kilometres ahead of the other player.': '已连接。选一架飞机从空中开始：你们相距三公里迎头相遇。被击落后按 Enter 回到空中，出现在对手前方三公里处。',
  'Making your code…': '正在生成你的代码…', '1. Send your code to the other player.  2. Paste the code he sends back, then press Connect.': '1. 把你的代码发给对方。  2. 粘贴对方发回的代码，然后按“连接”。',
  "Paste the host's code, then press Connect.": '粘贴主机的代码，然后按“连接”。', 'Copied.': '已复制。', 'Select the code and copy it by hand.': '请选中代码手动复制。', "Paste the other player's code first.": '请先粘贴对方的代码。', 'Connecting…': '正在连接…',
  'Send your code back to the host. The game connects as soon as he has pasted it.': '把你的代码发回给主机。对方粘贴后游戏就会连上。',
  'Looking for a host on this network… If he is somewhere else, paste his code and press Connect.': '正在这个网络里找主机… 如果对方不在这个网络里，就粘贴他的代码再按“连接”。', 'Found the host. Connecting…': '找到主机了，正在连接…',
  'Credits and licences': '素材来源与许可',
  'Click to take the controls again. Esc: menu': '点一下画面重新接管操纵。Esc：菜单',
  'The host sets the game and its rules. You choose your aircraft and what it carries.': '房主决定玩法和规则。你只选自己的飞机和挂载。', 'The battle is over. The host starts the next one.': '这一局结束了，下一局由房主开始。',
  'Route: through the relay. Slower than a direct connection.': '线路：经过中继，比直连慢。', 'Route: direct between the two machines.': '线路：两台机器直连。',
  'Route: direct between the two machines, over IPv6.': '线路：两台机器经 IPv6 直连。', 'This network has IPv6.': '本机网络有 IPv6。', 'This network has no IPv6.': '本机网络没有 IPv6。', 'The other player has IPv6.': '对方有 IPv6。', 'The other player has no IPv6.': '对方没有 IPv6。',
  'IPv4: a public address was found.': 'IPv4：找到了公网地址。', 'IPv4: a strict router, with a new port for every destination. A direct connection seldom works.': 'IPv4：路由器很严格，每个目的地换一个端口，很难直连。', 'IPv4: no public address was found.': 'IPv4：没有找到公网地址。',
  'Both have IPv6 and the game still goes through the relay: a firewall in one of the routers stops the direct way.': '两边都有 IPv6，但还是走了中继：有一边路由器的防火墙挡住了直连。', 'For a direct connection both need IPv6: it is turned on in the router.': '要直连，两边都得有 IPv6：在路由器里打开。',
  'Pacific Flight Lab is a free flight game that runs in the browser: 27 aircraft of the Pacific War and after, carriers to bomb and to land on, and games for two over the internet. It needs JavaScript and WebGL.': 'Pacific Flight Lab 是一个在浏览器里运行的免费飞行游戏：27 种太平洋战争及之后的飞机，可以轰炸航母、在甲板上降落，也可以两个人联网对战。需要浏览器开启 JavaScript 和 WebGL。',
  'Checking the connection…': '正在检查线路…', 'Route: through the slow relay. It stalls when the line loses packets.': '线路：慢速中继，线路丢包时会卡住。',
  'The bomb skipped off the water': '炸弹在水面上弹跳了',
  'No missile left: land to rearm': '导弹打完了：落地补充', 'No flares left: land to rearm': '热焰弹用完了：落地补充', 'Missile away: no lock': '导弹发射：未锁定', 'drop bomb or torpedo, fire a rocket or missile': '投炸弹或鱼雷，发射火箭弹或导弹', 'let a flare go (jets)': '放热焰弹（喷气机）',
  'Aircraft crash': '飞机撞击', 'Torpedo aboard': '机上鱼雷', 'T: bombsight, to aim from high up. Space drops': 'T：投弹瞄准镜，高空瞄准用。空格投弹',
  'Space: missile, once it says LOCK. R: flares, hold it for a string of them': '空格：出现 LOCK 后发射导弹。R：放热焰弹，按住可连续释放', 'let a flare go, hold for a string of them (jets)': '释放热焰弹，按住连放（喷气机）',
  // heavy bombs, the atomic bomb, Tiny Tim, gun pods (2026-12-25)
  '1,600 lb AP bomb': '1,600 磅穿甲弹', '2,000 lb bomb': '2,000 磅炸弹', '2 x 2,000 lb bombs': '2 枚 2,000 磅炸弹', '4,000 lb bomb': '4,000 磅炸弹', '4 x 4,000 lb bombs': '4 枚 4,000 磅炸弹', '4,000 lb "Cookie"': '4,000 磅“曲奇”高爆弹', '4,000 lb Cookie + 6 x 1,000 lb bombs': '4,000 磅“曲奇” + 6 枚 1,000 磅炸弹',
  '22,000 lb Grand Slam': '22,000 磅“大满贯”炸弹', '10,000 lb Pumpkin bomb': '10,000 磅“南瓜”炸弹', 'Little Boy atomic bomb': '“小男孩”原子弹', '11.75 in Tiny Tim rocket': '11.75 英寸“小蒂姆”火箭弹', '2 x Tiny Tim rockets': '2 枚“小蒂姆”火箭弹', 'Twin .50 gun pod': '双联 12.7 mm 机枪吊舱', '1,000 lb bomb + 2 gun pods': '1,000 磅炸弹 + 2 个机枪吊舱',
  'The next bomb is aboard': '下一枚炸弹已装好', 'Bomb away: turn and get clear of it': '炸弹已投下：马上转向，离它越远越好', 'Caught in the atomic blast': '被原子弹爆炸吞没', 'Atomic blast': '原子弹爆炸',
  'Rocket away': '火箭弹发射', '5 in rocket': '5 英寸火箭弹', '6 x 5 in rockets': '6 枚 5 英寸火箭弹', '4 x 5 in rockets': '4 枚 5 英寸火箭弹', '8 x 5 in rockets': '8 枚 5 英寸火箭弹',
  'Opening a room…': '正在开房间…', 'Paste the link the host sent you, then press Connect.': '粘贴主机发给你的链接，然后按“连接”。', 'That is not a link to a room.': '这不是房间的链接。',
  "The game's site did not answer": '游戏网站没有回应', 'This room is no longer open: ask the host for a new link': '这个房间已经关闭：请主机再发一个新链接', 'Someone else has already joined this room': '已经有别人进了这个房间',
  'Someone else answered first, or the host started again': '已经有别人先连上了，或者主机重新开了一局', 'The table on the server did not answer': '服务器上的房间没有回应', 'Nobody came': '一直没有人来', 'The wait was given up': '已停止等待',
  "Only if it will not connect: this machine's LAN or VPN address": '只在连不上时填：本机的局域网或 VPN 地址', 'Your code appears here': '你的代码会出现在这里', "Paste the other player's code or link here": '把对方的代码或链接粘贴到这里',
  'This is not a connection code': '这不是连接代码', 'This is not a connection code, or part of it is missing': '这不是连接代码，或者不完整', 'The two machines could not reach each other': '两台电脑无法连通', 'Connection lost': '连接断开', 'Connected again. The battle goes on.': '已重新连接，战斗继续。', 'The link was lost. Your room is open again: waiting for the other player to come back…': '连接断了。你的房间已重新打开：等对方回来…',
  'The link was lost. Waiting for the host to open the room again…': '连接断了。正在等主机重新打开房间…', 'The room could not be opened again. Host a new game and send the new link.': '房间没能重新打开。请重新创建对战，把新链接发给对方。',
  'The other player did not come back. Host a new game to play together again.': '对方没有回来。要再一起玩，请重新创建对战。', 'The host did not come back': '主机没有回来',
  'Whole screen': '全屏', 'While flying': '飞行时全屏', 'Slow? Press Esc and set Graphics to Low under Mission and settings': '卡顿？按 Esc，在“任务与设置”里把画质调到“低”',
  "This is not a host's code": '这不是主机的代码', 'This is not an answer to your code': '这不是对你代码的回应', 'You left': '你离开了',
  // ---------- ships
  'USS Enterprise': '企业号', 'USS Yorktown': '约克城号', 'USS Essex': '埃塞克斯号', 'USS South Dakota': '南达科他号', 'USS Portland': '波特兰号', 'USS Fletcher': '弗莱彻号', "USS O'Bannon": '奥班农号', 'USS Nicholas': '尼古拉斯号', 'USS Radford': '拉德福德号',
  'USS Indianapolis': '印第安纳波利斯号', 'USS Jenkins': '詹金斯号', 'USS Taylor': '泰勒号', 'USS Strong': '斯特朗号', 'USS Indiana': '印第安纳号', 'USS Massachusetts': '马萨诸塞号', 'USS Chevalier': '谢瓦利埃号', 'USS De Haven': '德黑文号', 'USS Saufley': '索夫利号',
  'IJN Akagi': '赤城', 'IJN Kaga': '加贺', 'IJN Tone': '利根', 'IJN Haruna': '榛名', 'IJN Kagero': '阳炎', 'IJN Nowaki': '野分', 'IJN Arashi': '岚', 'IJN Maikaze': '舞风', 'IJN Hiei': '比叡', 'IJN Kirishima': '雾岛', 'IJN Chikuma': '筑摩', 'IJN Yukikaze': '雪风',
  'IJN Amatsukaze': '天津风', 'IJN Hagikaze': '萩风', 'IJN Tanikaze': '谷风', 'IJN Kuroshio': '黑潮', 'IJN Oyashio': '亲潮', 'IJN Hayashio': '早潮', 'IJN Shiranui': '不知火', 'IJN Tokitsukaze': '时津风',
  'Task Force 16': '第 16 特混舰队', 'Task Force 17': '第 17 特混舰队', 'Battle Line': '战列舰队', 'Carrier Striking Force': '航母机动部队', 'Vanguard Force': '前卫部队', 'Second Carrier': '第二航母', 'Destroyer Squadron': '驱逐舰战队',
  Magazine: '弹药库', 'Boiler room': '锅炉舱', 'Engine room': '轮机舱', Hangar: '机库', 'Aviation fuel': '航空燃油库', 'Steering gear': '舵机', Bridge: '舰桥', Hull: '船体', 'Crew spaces': '船员舱', 'Torpedo tubes': '鱼雷发射管', 'Flight deck': '飞行甲板', 'Main battery': '主炮',
  Sinking: '正在下沉', Critical: '濒临沉没', 'Dead in the water': '失去动力', Burning: '起火', Flooding: '进水', 'Under way': '航行中', Sunk: '沉没', 'Knocked out': '瘫痪', 'Out of action': '失去战斗力', 'Flight deck wrecked': '飞行甲板被毁', 'No damage': '无损伤',
  Exploded: '爆炸', Destroyed: '被毁', Wrecked: '损毁', 'Badly damaged': '重创', Damaged: '受损', 'On fire': '起火', Shaken: '受震', 'No compartment damaged': '没有舱室受损', 'Elevator blown off': '升降机被炸飞',
  'Armed aircraft exploding in the hangar': '机库内挂弹的飞机殉爆', 'Aviation fuel explosion': '航空燃油爆炸', 'Torpedo tubes exploded': '鱼雷发射管爆炸', 'MAGAZINE EXPLODED': '弹药库爆炸', 'Near miss, hull leaking': '近失弹，船体漏水',
  'Torpedo hit, flooding': '中雷，进水', 'Torpedo hit, back broken': '中雷，龙骨折断',
  // ---------- missions
  'No task and no clock. Squadrons of both sides are in the air, and Enter puts you back near where you went down.': '没有任务也不计时。双方的中队都在空中，被击落后按 Enter 会在附近重生。',
  'Your last aircraft is lost': '你的最后一架飞机也损失了', 'The airfield is out of action': '机场已瘫痪', Time: '用时', 'Enemy aircraft shot down': '击落敌机', 'Aircraft destroyed on the ground': '地面击毁飞机', 'Bombs on enemy ships': '命中敌舰的炸弹',
  'Torpedoes into enemy ships': '命中敌舰的鱼雷', 'Ships hit': '被命中的敌舰', 'Your aircraft lost': '你损失的飞机', 'Friends lost': '友机损失', Score: '得分', 'Narrow victory': '险胜', Victory: '胜利', Defeat: '失败',
  'Lt. Richard H. Best': '理查德·贝斯特上尉', 'Bombing Six, USS Enterprise': '企业号第 6 轰炸机中队', 'Lt. James S. Gray': '詹姆斯·格雷上尉', 'Fighting Six, USS Enterprise': '企业号第 6 战斗机中队', 'Lt. Langdon K. Fieberling': '兰登·菲伯林上尉',
  'Torpedo Eight detachment': '第 8 鱼雷机中队分遣队', 'Lt. Cdr. Shigeru Itaya': '板谷茂少佐', 'Fighter unit, Akagi': '赤城战斗机队', 'Lt. Takehiko Chihaya': '千早猛彦大尉', 'Dive bomber unit, Akagi': '赤城舰爆队', 'Lt. Cdr. Shigeharu Murata': '村田重治少佐',
  'Torpedo unit, Akagi': '赤城舰攻队', 'Lt. Cdr. John S. Thach': '约翰·萨奇少校', 'Fighting Three, USS Yorktown': '约克城号第 3 战斗机中队', 'Lt. Cdr. James D. Ramage': '詹姆斯·拉梅奇少校', 'Bombing Ten, USS Enterprise': '企业号第 10 轰炸机中队',
  'Lt. Cdr. William I. Martin': '威廉·马丁少校', 'Torpedo Ten, USS Enterprise': '企业号第 10 鱼雷机中队', 'Warrant Officer Hiroyoshi Nishizawa': '西泽广义飞曹长', '251st Air Group': '第 251 航空队', 'Section leader': '小队长',
  'Dive bomber unit, Zuikaku': '瑞鹤舰爆队', 'Torpedo unit, Zuikaku': '瑞鹤舰攻队', 'Cdr. David McCampbell': '戴维·麦坎贝尔中校', 'Fighting Fifteen, USS Essex': '埃塞克斯号第 15 战斗机中队', 'Lt. Eugene A. Valencia': '尤金·瓦伦西亚上尉',
  'Fighting Nine, USS Yorktown': '约克城号第 9 战斗机中队', 'Fighting Nineteen': '第 19 战斗机中队', '653rd Air Group, Zuikaku': '瑞鹤第 653 航空队', '601st Air Group, Taiho': '大凤第 601 航空队', '601st Air Group': '第 601 航空队', 'Carrier air group': '舰载机队',
};
// ---------- the menu: the kinds of aircraft, the stage and the figures under it, what is folded away
Object.assign(D, {
  'Land-based bombers': '陆基轰炸机', Jets: '喷气机', Special: '特攻机', 'Drag to turn': '拖动旋转',
  'Top speed': '最大速度', Climb: '爬升率', 'Loaded weight': '起飞重量', 'Wing span': '翼展', Guns: '机枪机炮', 'Gun positions': '自卫炮位', Bombsight: '投弹镜', Missiles: '导弹', Flares: '热焰弹', None: '无', Mach: '马赫',
  Norden: '诺顿', 'Type 90': '九〇式', SABS: '稳定自动式',
  'Mission and settings': '任务与设置', Keys: '按键', 'Bomb marker': '炸弹落点标记', On: '开', Off: '关', Connected: '已连接',
  'Unlimited ammunition': '弹药无限', 'Limited ammunition': '弹药有限', Invincible: '无敌',
  'Mixed pilots': '敌方水平混合', 'Rookie pilots': '敌方新手', 'Regular pilots': '敌方普通', 'Veteran pilots': '敌方老手', 'Ace pilots': '敌方王牌', 'Enemy does not attack': '敌机不攻击',
});
const TELE = { FPS: '帧率', SIGHT: '瞄具', SEAT: '炮位', THR: '油门', SPD: '速度', ALT: '高度', CLIMB: '爬升', G: '过载', MSL: '导弹', FLARE: '焰弹', GUNS: '机枪', REAR: '后座', LOAD: '挂载', FLAPS: '襟翼', GEAR: '起落' }; // two characters each: the values stay in one column
const PART = { wing: '翼', 'wing tip': '翼尖', 'wing spar': '翼梁', aileron: '副翼', flap: '襟翼', 'wing tank': '翼油箱', tailplane: '水平尾翼', elevator: '升降舵', 'landing gear': '起落架', 'wing lost': '翼折断', 'wing burnt off': '翼烧断', 'wing folded under the load': '翼过载折断' };
const side = s => /^l/i.test(s) ? '左' : '右';
// sentence patterns, the particular before the general. Each gets the parts the pattern caught and returns the Chinese
const RULES = [
  // a joint strike (before 'Hits on …', which would take its line)
  [/^Hits on enemy ships: you (\d+), teammate (\d+)$/, (a, b) => `命中敌舰：你 ${a}，队友 ${b}`], [/^teammate's aircraft (\d+)$/, a => `队友剩余飞机 ${a}`], [/^Teammate: (torpedo|bomb) hit(?: on (.+))?$/, (k, s) => `队友的${k === 'torpedo' ? '鱼雷' : '炸弹'}命中${s ? tr(s) : ''}`],
  [/^Your teammate is down: he has (\d+) aircraft left$/, n => `队友被击落：他还剩 ${n} 架飞机`], [/^Joint strike: you fly for the host's navy\. Your aircraft is now the (.+)$/, n => `协同攻击：你和主机同属一方海军。你的飞机已换成${tr(n)}`],
  [/^Hit (.+) (\d+) times: (\d+) so far$/, (e, n, g) => `命中${tr(e)} ${n} 次：已命中 ${g} 次`], [/^(.+) has taken (\d+) hits and is out of the fight$/, (e, n) => `${tr(e)}中弹 ${n} 次，退出战斗`],
  [/^That day he flew the (.+)\. Any aircraft of the (US|Japanese) Navy may be taken instead: choose it in the list below\.$/, (n, k) => `那天他飞的是${tr(n)}。也可以换成${k === 'US' ? '美国' : '日本'}海军的任意一架飞机：在下面的列表里选。`],
  [/^Photo mode: (.+)$/, n => `拍照模式：${tr(n)}`],
  // legend
  [/^(\d+)\. (.+?)( ✓)?( ▸)?$/, (n, t, ok, on) => `${n}. ${tr(t)}${ok ?? ''}${on ?? ''}`], [/^A flight of this chapter is kept: (\d+:\d+) on the clock, aircraft (\d+)$/, (t, n) => `这一章有一次没飞完的飞行：还剩 ${t}，飞机 ${n} 架`], [/^Done\. Best score (\d+)$/, n => `已完成。最高得分 ${n}`], [/^Flown (\d+) times, not yet won$/, n => `飞过 ${n} 次，还没打赢`],
  [/^Land aboard (.+)$/, h => `在${tr(h)}上着舰`], [/^Take off, fly a circuit and land aboard (.+)$/, h => `起飞，绕一圈，再降回${tr(h)}`], [/^Wreck the flight deck of (.+)$/, e => `炸毁${tr(e)}的飞行甲板`], [/^Fighters are taking off from (.+)$/, e => `${tr(e)}上的战斗机正在起飞`], [/^You are aboard (.+)$/, h => `你已在${tr(h)}上着舰`], [/^((?:USS|IJN|HMS) [^:]+) cannot fly aircraft any more$/, e => `${tr(e)}已无法起降飞机`],
  [/^(.+?)\. Bring your aircraft back aboard (.+) within (\d+) minutes\. You have (\d+) aircraft\.$/, (who, h, min, n) => `${tr(who)}。在 ${min} 分钟内把飞机降回${tr(h)}。你有 ${n} 架飞机。`],
  [/^(Japan|USA), (.+)$/, (a, b) => `${tr(a)} · ${tr(b)}`], [/^(\d+) km\/h, climb ([\d.]+) m\/s$/, (a, b) => `${a} km/h，爬升 ${b} m/s`],
  [/^AA (\d+)%$/, a => `防空 ${a}%`], [/^ping (\d+) ms$/, a => `延迟 ${a} ms`], [/^you (\d+) : (\d+) him$/, (a, b) => `你 ${a} : ${b} 对方`], [/^aircraft (\d+)$/, a => `剩余飞机 ${a}`],
  // the briefings
  [/^(.+?)\. (?:Take the bombers to (.+) and keep her fighters off them\.|Lead your section against (.+)\.) Leave her sinking or dead in the water within (\d+) minutes, or at least unable to fly aircraft, and do not lose (.+)\. You have (\d+) aircraft\.$/,
    (who, t1, t2, min, h, n) => `${tr(who)}。${t1 ? `护送轰炸机前往${tr(t1)}，挡住她的战斗机。` : `率领你的小队攻击${tr(t2)}。`}在 ${min} 分钟内把她击沉或打到失去动力，至少让她无法起降飞机，同时不要失去${tr(h)}。你有 ${n} 架飞机。`],
  [/^(.+?)\. You are let go at ([\d,]+) m, 11 km from (.+)\. Space lights a rocket motor: three of them, nine seconds each\. There is no way back\.$/, (who, alt, t) => `${tr(who)}。你在 ${alt} m 高度被投放，距离${tr(t)} 11 km。空格点燃一台火箭发动机：共三台，每台燃烧九秒。有去无回。`],
  [/^Now: (high|low) · (\S+) pictures a second · (\d+) × (\d+) · (.*)$/, (q, f, w, h, g) => `当前：${q === 'low' ? '低' : '高'} · 每秒 ${f} 帧 · ${w} × ${h} · ${g === 'graphics card unknown' ? '显卡未知' : g}`],
  [/^Crashed into (.+)$/, a => `撞上了${tr(a)}`], [/^[Cc]ollided with the other player$/, () => '与对方相撞'], [/^[Cc]ollided with a parked (.+)$/, a => `撞上了停放的${tr(a)}`], [/^[Cc]ollided with (.+?)(: it went down)?$/, (a, b) => `与${tr(a)}相撞${b ? '：对方坠落' : ''}`], [/^The next bomb is aboard in (\d+) s$/, a => `下一枚炸弹 ${a} 秒后装好`],
  [/^(\d+) km\/h on its rockets$/, a => `火箭推进时 ${a} km/h`],
  [/^(.+?)\. Raids are coming in on (.+)\. Keep her under way for (\d+) minutes; better still, keep her flight deck in action\. You have (\d+) aircraft\.( Best flown in a fighter\.)?$/,
    (who, h, min, n, f) => `${tr(who)}。敌机正在空袭${tr(h)}。让她继续航行 ${min} 分钟；最好保住她的飞行甲板。你有 ${n} 架飞机。${f ? '这个任务最好驾驶战斗机。' : ''}`],
  [/^(.+?)\. The landing goes in at dawn\. Destroy (\d+) of the (\d+) aircraft on the island airfield within (\d+) minutes: bombs or guns\. Your section drops when you drop\.( A torpedo is no use here\.)? You have (\d+) aircraft\.$/,
    (who, need, all, min, t, n) => `${tr(who)}。登陆在拂晓开始。在 ${min} 分钟内摧毁岛上机场 ${all} 架飞机中的 ${need} 架：用炸弹或机枪都行。你投弹时小队跟着投。${t ? '鱼雷在这里没用。' : ''}你有 ${n} 架飞机。`],
  [/^(.+) · (.+)$/, (a, b) => `${tr(a)} · ${tr(b)}`], [/^((?:Lt\.|Cdr\.|Warrant Officer|Section leader|Special attack pilot)[^,]*), (.+)$/, (a, b) => `${tr(b)} ${tr(a)}`],
  // missions
  [/^Time is up: (.+) cannot fly aircraft any more, and neither can (.+)$/, (a, b) => `时间到：${tr(a)}已无法起降飞机，${tr(b)}也一样`], [/^Time is up: (.+) is afloat but cannot fly aircraft any more$/, a => `时间到：${tr(a)}还浮着，但已无法起降飞机`],
  [/^Time is up: (.+) cannot fly aircraft any more$/, a => `时间到：${tr(a)}已无法起降飞机`],
  [/^Time is up: (.+) is still in action$/, a => `时间到：${tr(a)}仍有战斗力`], [/^Time is up: (\d+) of (\d+) aircraft destroyed, (\d+) were needed$/, (a, b, c) => `时间到：摧毁了 ${a} / ${b} 架飞机，需要 ${c} 架`],
  [/^([^:]+) is going down$/, a => `${tr(a)}正在下沉`], [/^([^:]+) is capsizing$/, a => `${tr(a)}正在倾覆`], [/^([^:]+) is burning and dead in the water$/, a => `${tr(a)}起火并失去动力`], [/^([^:]+) is lost$/, a => `${tr(a)}沉没了`],
  [/^([^:]+) is under way, but her flight deck is wrecked$/, a => `${tr(a)}仍在航行，但飞行甲板已毁`], [/^([^:]+) is still in action$/, a => `${tr(a)}仍有战斗力`],
  [/^Knock out (.+)$/, a => `击毁${tr(a)}`], [/^Keep (.+) under way$/, a => `保护${tr(a)}继续航行`], [/^Destroy the aircraft on the airfield: (\d+) of (\d+)$/, (a, b) => `摧毁机场上的飞机：${a} / ${b}`], [/^Hits on (.+)$/, a => `${tr(a)}被命中`],
  [/^(\d+) by you(?:, (\d+) by your gunner)?(?:, (\d+) by your flight)?(?:, (\d+) by other friends)?(?:, (\d+) by the ships' guns)?$/, (a, b, c, d, e) => `你 ${a}${b ? `，机枪手 ${b}` : ''}${c ? `，你的小队 ${c}` : ''}${d ? `，其他友军 ${d}` : ''}${e ? `，舰炮 ${e}` : ''}`],
  [/^(\d+) of your flight, (\d+) others$/, (a, b) => `你的小队 ${a}，其他 ${b}`], [/^(\d+) of (\d+)$/, (a, b) => `${a} / ${b}`], [/^(\d+) \((.+)\)$/, (a, b) => `${a}（${tr(b)}）`],
  [/^((?:USS|IJN|HMS) [^,]+(?:, (?:USS|IJN|HMS) [^,]+)+)$/, a => a.split(', ').map(tr).join('、')], [/^((?:USS|IJN|HMS) .+?) \((.+)\)$/, (a, b) => `${tr(a)}（${tr(b)}）`],
  // flying and fighting
  [/^(Type 90|Norden) bombsight: the cross is where a bomb let go now would fall(, the diamond where the ship will be by then)?\. The mouse turns the aircraft, Space drops\. T: back to the pilot$/, (a, b) => `${a === 'Norden' ? '诺顿' : '九〇式'}投弹镜：十字是现在投弹的落点${b ? '，菱形是炸弹落地时军舰会到的位置' : ''}。鼠标左右转向，空格投弹。按 T 回到飞行员`],
  [/^Waiting for the other player\. On this network he opens (.+) and presses Join a game\. Anywhere else: send him your code and paste his\.$/, a => `正在等对方。同一个网络里：让他打开 ${a.replace(/ or /g, ' 或 ')}，再点“加入对战”。不在同一个网络：把你的代码发给他，再粘贴他的。`],
  [/^The other player is on the (.+) map and you are on (.+): choose the same map in the menu, then connect again$/, (a, b) => `对方用的是“${tr(a)}”地图，你用的是“${tr(b)}”：先在菜单里选同一张地图，再重新连接`],
  [/^([^:]+) has no bombsight$/, a => `${tr(a)}没有投弹镜`], [/^FALL ([\d.]+) s$/, a => `下落 ${a} 秒`],
  [/^Rearming and repairing: (\d+)$/, a => `正在补给和修理：${a}`], [/^ON FIRE: dive faster than (\d+) km\/h to blow it out$/, a => `着火了：俯冲到 ${a} km/h 以上把火吹灭`],
  [/^(.+): the mouse aims, left button fires\. 1-(\d): another gun\. V: back to the pilot$/, (a, b) => `${tr(a)}：鼠标瞄准，左键开火。按 1–${b} 换炮位，按 V 回到飞行员`],
  [/^Hold Shift for throttle, then lift the mouse at (\d+) km\/h$/, a => `按住 Shift 加油门，到 ${a} km/h 时把鼠标往上抬`], [/^([^:]+) has no airbrake$/, a => `${tr(a)}没有减速板`], [/^([^:]+) has no flares$/, a => `${tr(a)}没有热焰弹`], [/^Missile away: (.+)$/, a => `导弹发射：${tr(a)}`], [/^Missile hit: (.+)$/, a => `导弹命中：${tr(a)}`], [/^(\d+) x (AIM-9 Sidewinder|R-60)(   LOCK)?$/, (a, b, c) => `${a} 枚 ${b === 'R-60' ? 'R-60' : '响尾蛇'}${c ? '   已锁定' : ''}`], [/^Mach ([\d.]+), climb ([\d.]+) m\/s$/, (a, b) => `${a} 马赫，爬升 ${b} m/s`], [/^That did not work: (.+)$/, a => `没有成功：${tr(a)}`], [/^Looking for room ([A-Z0-9]{6})…$/, a => `正在找房间 ${a}…`], [/^Back in room ([A-Z0-9]{6})\. Waiting for the (other player|host)…$/, (a, b) => `已回到房间 ${a}。正在等${b === 'host' ? '主机' : '对方'}…`], [/^Connected again\. (.+)$/, a => `已重新连接。${tr(`Connected. ${a}`).replace(/^已连接。/, '')}`], [/^Copied\. (.+)$/, a => `已复制。${tr(a)}`],
  [/^Room ([A-Z0-9]{6}) is open\. Send the code to the other player: he presses Join a game, pastes it and presses Connect\.$/, a => `房间 ${a} 已开。把这段代码发给对方：他按“加入对战”，粘贴进去再按“连接”。`],
  [/^Room ([A-Z0-9]{6}) is open\. Send the link to the other player: the game connects as soon as he opens it\.$/, a => `房间 ${a} 已开。把链接发给对方：他一打开，游戏就连上。`],
  [/^You shot him down: (\d+) : (\d+)$/, (a, b) => `你击落了对方：${a} : ${b}`], [/^He went down \((.+)\): (\d+) : (\d+)$/, (a, b, c) => `对方坠落（${tr(a)}）：${b} : ${c}`],
  [/^Shot down by (.+)$/, a => `被${tr(a)}击落`], [/^([^:]+) shot down(?: by (.+)|: (.+))?$/, (a, b, c) => `${tr(a)}被击落${b ? `（${tr(b)}）` : c ? `：${tr(c)}` : ''}`],
  [/^([^:]+) diving on (.+)$/, (a, b) => `${tr(a)}正在俯冲轰炸${tr(b)}`], [/^([^:]+) starting a torpedo run on (.+)$/, (a, b) => `${tr(a)}开始对${tr(b)}进行鱼雷攻击`],
  [/^([^:]+) broke up in the air$/, a => `${tr(a)}空中解体`], [/^([^:]+) crashed$/, a => `${tr(a)}坠毁`],
  [/^Your gunner hit (?:his|the) (.+)$/, a => `你的机枪手击中了敌机的${tr(a)}`], [/^(.+), (\d+) o'clock( high| low)?$/, (a, b, c) => `${tr(a)}，${b} 点钟方向${c === ' high' ? '，偏高' : c === ' low' ? '，偏低' : ''}`],
  [/^Your No\. (\d+)$/, a => `你的 ${a} 号机`], [/^No\. (\d+)$/, a => `${a} 号机`], [/^Friendly (.+)$/, a => `友军${tr(a)}`], [/^Enemy (.+)$/, a => `敌军${tr(a)}`],
  [/^(.+) \((Rookie|Regular|Veteran|Ace|player)\)$/, (a, b) => `${tr(a)}（${tr(b)}）`],
  // ships
  [/^parked (.+) on fire$/, a => `甲板上的${tr(a)}起火`], [/^parked (.+) destroyed$/, a => `甲板上的${tr(a)}被毁`], [/^(\d+) hits, last: (.+)$/, (a, b) => `命中 ${a} 次，最近一次：${tr(b)}`],
  [/^(?:(\d[\d,]*) )?killed, of ([\d,]+) aboard$/, (a, b) => `${a ? a + ' ' : ''}人阵亡（全舰 ${b} 人）`], [/^(\d+) deck guns? lost$/, a => `损失 ${a} 门甲板炮`],
  [/^(port|starboard) side$/i, a => /^p/i.test(a) ? '左舷' : '右舷'], [/^(forward|after) (.+)$/i, (a, b) => `${/^f/i.test(a) ? '前' : '后'}${tr(b)}`],
  // loads
  [/^(\d+) x (.+)$/, (a, b) => `${a} × ${tr(b)}`], [/^(.+) \+ (.+)$/, (a, b) => `${tr(a)} + ${tr(b)}`], [/^([\d,]+) lb bombs?$/, a => `${a} 磅炸弹`], [/^([\d,]+) lb$/, a => `${a} 磅`], [/^(\d+) kg bombs?$/, a => `${a} kg 炸弹`],
  [/^(\d+) kg land bombs?$/, a => `${a} kg 陆用炸弹`], [/^(\d+) kg AP bombs?$/, a => `${a} kg 穿甲弹`], [/^(\d+) gal (?:drop )?tanks?$/, a => `${a} 加仑副油箱`], [/^(\d+) L drop tanks?$/, a => `${a} L 副油箱`],
  // parts
  [/^([^:,]+) hit$/, a => `${tr(a)}中弹`], [/^([^:,]+) on fire$/, a => `${tr(a)}起火`], [/^([^:,]+) killed$/, a => `${tr(a)}阵亡`], [/^([^:,]+) wrecked$/, a => `${tr(a)}损毁`],
  [/^(left|right) (.+)$/i, (a, b) => PART[b.toLowerCase()] ? side(a) + PART[b.toLowerCase()] : null],
  // the general shapes last
  [/^([A-Za-z][A-Za-z ]*) (\d+)$/, (a, b) => `${tr(a)} ${b}`], [/^([^:]+): (.+)$/, (a, b) => `${tr(a)}：${tr(b)}`], [/^(.+) \((.+)\)$/, (a, b) => `${tr(a)}（${tr(b)}）`],
  [/^((?:[a-z]+(?: [a-z]+){0,3}, )+[a-z]+(?: [a-z]+){0,3})$/, a => a.split(', ').map(tr).join('，')],
];
const cache = new Map(), cap = s => s.charAt(0).toUpperCase() + s.slice(1), UNITS = /\b(km\/h|m\/s|km|mm|ms|kg|lb|m|x|WEP)\b/g;
export function tr(s) {
  if (lang.now !== 'zh' || typeof s !== 'string' || !/[A-Za-z]/.test(s)) return s;
  let o = D[s]; if (o !== undefined) return o; o = cache.get(s); if (o !== undefined) return o;
  if (s.includes('\n')) return s.split('\n').map(tr).join('\n');
  const core = s.trim(); if (core.length !== s.length) { const i = s.indexOf(core); return s.slice(0, i) + tr(core) + s.slice(i + core.length); }
  let m = /^SEAT\s+(\d+\/\d+) (.*)$/.exec(s); if (m) return `${TELE.SEAT}  ${m[1]} ${tr(m[2])}`; m = /^(FPS|THR|SPD|ALT|CLIMB|G|MSL|FLARE|GUNS|REAR|LOAD|FLAPS|GEAR|SIGHT)\s+(.*)$/.exec(s); if (m) return `${TELE[m[1]]}  ${tr(m[2])}`;
  if (!/[A-Za-z]/.test(s.replace(UNITS, ''))) return s; // numbers with their units
  if (/ {2,}/.test(s)) return s.split(/( {2,})/).map((p, i) => i % 2 ? p : tr(p)).join('');
  o = D[cap(s)]; if (o === undefined) for (const [re, f] of RULES) { m = re.exec(s); if (m) { o = f(...m.slice(1)) ?? undefined; if (o !== undefined) break; } }
  o ??= s; if (cache.size > 4000) cache.clear(); cache.set(s, o); return o;
}

// ---------- the page
const seen = new WeakMap(), SKIP = /^(SCRIPT|STYLE|TEXTAREA)$/; // seen: text node -> { src: the English it was given, out: what we wrote instead }
function node(n) { const v = n.nodeValue, r = seen.get(n); if (r && r.out === v) return; const out = tr(v); seen.set(n, { src: v, out }); if (out !== v) n.nodeValue = out; }
function hint(el) { if (el.placeholder === undefined || !el.getAttribute('placeholder')) return; el.dataset.en ??= el.getAttribute('placeholder'); el.setAttribute('placeholder', tr(el.dataset.en)); }
function walk(el) {
  if (el.nodeType === 3) { if (!el.parentElement || !SKIP.test(el.parentElement.tagName)) node(el); return; } if (el.nodeType !== 1 || SKIP.test(el.tagName) && !el.placeholder) return;
  hint(el); el.querySelectorAll?.('[placeholder]').forEach(hint); const it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n; (n = it.nextNode());) if (!SKIP.test(n.parentElement.tagName)) node(n);
}
const watch = typeof MutationObserver === 'undefined' ? null : new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') walk(m.target); else for (const n of m.addedNodes) walk(n); } });
// what is drawn on a canvas: the HUD, the chart, the cut-away of a ship
const C = typeof CanvasRenderingContext2D === 'undefined' ? null : CanvasRenderingContext2D.prototype, raw = C && { fillText: C.fillText, strokeText: C.strokeText, measureText: C.measureText };
function canvas(on) { if (!C) return; if (!on) { Object.assign(C, raw); return; }
  C.fillText = function (t, ...a) { return raw.fillText.call(this, tr(String(t)), ...a); }; C.strokeText = function (t, ...a) { return raw.strokeText.call(this, tr(String(t)), ...a); }; C.measureText = function (t) { return raw.measureText.call(this, tr(String(t))); }; }
function apply() {
  if (typeof document === 'undefined') return; const zh = lang.now === 'zh'; document.documentElement.lang = zh ? 'zh-CN' : 'en'; for (const a of document.querySelectorAll('a[data-zh]')) a.href = zh ? a.dataset.zh : a.dataset.en; /* the site's pages for reading, in the same language */ canvas(zh); watch?.disconnect();
  if (zh) { walk(document.body); watch?.observe(document.body, { subtree: true, childList: true, characterData: true }); return; }
  const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = it.nextNode());) { const r = seen.get(n); if (r && n.nodeValue === r.out) n.nodeValue = r.src; }
  document.querySelectorAll('[placeholder][data-en]').forEach(el => el.setAttribute('placeholder', el.dataset.en));
}
export function setLang(l) { lang.now = l === 'zh' ? 'zh' : 'en'; cache.clear(); try { localStorage.setItem(KEY, lang.now); } catch { /* storage off */ } apply(); }
apply();
