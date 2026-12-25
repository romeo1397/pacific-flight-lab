# Pacific Flight Lab: a Pacific War air combat game in your browser

[![Play online](https://img.shields.io/badge/play-online-ffd27a?style=for-the-badge)](https://pacific-flight-lab.pages.dev) [![License: MIT](https://img.shields.io/badge/license-MIT-34525f?style=for-the-badge)](LICENSE)

A free, open-source World War II flight game that you play online, in the browser, with nothing to install. Fly the dive bombers, torpedo bombers, fighters and heavy bombers of the Pacific War against aircraft carriers, battleships, cruisers and destroyers, alone or with a friend. Point the mouse where you want to go and the aircraft flies itself there; the rest is yours: the dive, the torpedo run, the deck landing.

**Play it: https://pacific-flight-lab.pages.dev** (a desktop browser with a mouse; nothing to install)

[中文说明](README.zh-CN.md)

![A navy-blue aircraft pulls away from a burning aircraft carrier](docs/over-a-burning-carrier.jpg)

| | |
|---|---|
| ![An attack on a battleship](docs/attack-on-battleship.jpg) | ![An aircraft climbs away from a ship it has just hit](docs/pulling-away.jpg) |
| ![A flight deck full of aircraft under attack](docs/flight-deck-under-attack.jpg) | ![A bomb goes off on a carrier](docs/carrier-hit.jpg) |

Every picture was taken in the game with its photo mode.

## What is in it

- **27 aircraft**, each with its own flight model, loads and damage: A6M2 / A6M3 / A6M5 Zero, D3A Val, B5N Kate, D4Y Suisei, G4M Betty, MXY-7 Ohka, F4F Wildcat, F6F Hellcat, F8F Bearcat, F4U Corsair, SBD Dauntless, TBF / TBM Avenger, B-25 Mitchell, B-17, Lancaster, B-29, and two jets from a later war, the F-14A and the MiG-21bis.
- **Mouse aim**: an instructor moves the controls for you, in the manner of War Thunder's arcade mode. Throttle, flaps, gear and dive brakes are yours.
- **Ships that take damage where they are hit**: carriers, battleships, cruisers and destroyers with compartments, fires, flooding and a cut-away view of every hit. They steer away from torpedoes and shoot back.
- **Weapons with their own ways**: dive bombing, level bombing through a bombsight, torpedoes that must be dropped low and slow, skip bombing, rockets, Tallboy and Grand Slam, and heat-seeking missiles against flares for the jets.
- **Missions**: carrier strike, fleet defence, island strike, carrier landing, free flight; three maps: an atoll, a strait and a canyon to chase through.
- **Legends**: chapters that follow Lt. Richard H. Best, Lt. Cdr. Shigeharu Murata and Lt. Cdr. Takashige Egusa through days they flew, with a saved game for each.
- **A flying lesson** of two minutes, offered on a first visit: the controls one at a time, with nothing shooting back.
- **Two players over the internet**: a joint strike (the two of you on one side against the enemy carrier, each seeing what the other's bombs and torpedoes do to her), a duel, or a carrier battle. The host sends a link; the two browsers talk to each other directly (WebRTC), through a relay when they must.
- **Gunner seats** on the aircraft that had them, a **photo mode** (P), a chart (M), English and Chinese.

It is a game about machines and how they were flown, told as a reconstruction of history. The places on the maps are invented.

## Keys

| Key | What it does |
|---|---|
| Mouse | steer |
| Left click | guns |
| Space | bomb, torpedo, rocket or missile |
| Shift / Ctrl, wheel | throttle |
| W S, A D, Q E | nose, roll, rudder by hand |
| F, G, H, B | flaps, gear, airbrake, wheel brakes |
| V | view: chase, cockpit, gunner |
| T | bombsight |
| R | flares (jets) |
| C (hold), X (hold) | look around, watch the bomb |
| Z, right click | zoom |
| P | photo mode |
| M | chart |
| Enter | back in the air after going down |
| Esc | menu |

The whole list is in the menu under Keys.

## Run it on your own machine

You need a recent Node.js (it is made with 25) and Python 3.

```bash
git clone https://github.com/romeo1397/pacific-flight-lab.git
cd pacific-flight-lab/flight-lab
npm install
python3 tools/serve.py
```

Then open http://localhost:8950. There is no build step: the browser loads the files in `flight-lab/src` as they are.

Two players on one network: `python3 tools/serve.py --lan`, and the other player opens the address it prints.

### Tests

```bash
cd flight-lab
npm test                 # missions, the link between two players, ships that steer, missiles, the Chinese texts
npm run test:ai          # the pilots the game flies
npm run test:bombers     # bombs against ships
```

## Put your own copy on the internet

The game's site is static files plus one small function for the two-player rooms, on Cloudflare Pages.

```bash
cd flight-lab
python3 tools/web.py          # writes dist/: only what a browser needs
wrangler pages deploy --branch main
```

- The rooms need a D1 database bound as `DB`. `wrangler.toml` names the one of the public site: make your own with `wrangler d1 create` and put its id there.
- A relay for players whose routers will not let them connect directly is optional: set the Pages secrets `TURN_KEY_ID` and `TURN_KEY_TOKEN` to a Cloudflare Realtime TURN key. Without them only direct connections are made.
- `tools/web.py` also writes `robots.txt` and `sitemap.xml`; change `SITE` there and the addresses in `index.html` to yours.

## Where things are

| Folder | What is there |
|---|---|
| `flight-lab/src` | the game: `fm.js` flight model, `instructor.js` mouse aim, `aircraft.js` and `weapons.js` data, `damage.js` and `airframe.js` damage to ships and aircraft, `ai.js` and `sortie.js` the other pilots, `net.js` two players, `ocean.js` the sea, `main.js` the rest |
| `flight-lab/assets` | models and textures the game loads |
| `flight-lab/test` | tests that run in Node |
| `flight-lab/tools` | the local server, the packer for the site |
| `flight-lab/functions` | the rooms of the site (Cloudflare Pages function) |
| `art/` | the scripts that build the aircraft, ships and islands in Blender. There are no `.blend` files: every model is made by code |

Rendering is [three.js](https://threejs.org).

## How it was made

The code, the models and the textures were written with AI coding assistants (Claude) directed by one person: playing it, complaining and asking for changes. Figures for the aircraft come from published tables; where a number is an estimate the code says `EST`, and `flight-lab/CREDITS.md` says where each thing came from.

## Licence

| What | Licence | What it asks |
|---|---|---|
| The code | [MIT](LICENSE) | keep the copyright notice and the licence text with it |
| The artwork: models, textures, maps, pictures, and the scripts in `art/` that build them | [CC BY 4.0](LICENSE-ASSETS.md) | credit Pacific Flight Lab, with a link, where people can see it |
| Six aircraft models (both Zeros, the F4F, SBD, D3A and TBF), made from three-view drawings by Kaboldy on Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | credit, and share changed versions under the same licence |

**The name.** "Pacific Flight Lab" is the name of this game and of its site, and no licence here gives a right to it. A changed version, or a copy on another site, needs a name of its own and must not be presented as the original. Saying that it is based on Pacific Flight Lab is welcome.

If you build something on this, a link back is appreciated even where the licence does not ask for it. The details are in [`NOTICE.md`](NOTICE.md) and [`flight-lab/CREDITS.md`](flight-lab/CREDITS.md).

This project has no connection with Gaijin Entertainment or War Thunder, or with any other game or its publisher.
