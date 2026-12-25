# High Tide Grudge

A physics slingshot game for phones. Squatter crabs have built forts on your beach: pull back, let go, and bring the forts down on them.

It has a 100-level campaign across five coves, with stars, hearts, pearls, boosters, chests, a daily gift and a weekly league. See [DESIGN.md](DESIGN.md) for how the levels and the economy are built, and what is still a stub (payments and the online league).

What makes it its own game:

- **The tide is the terrain.** The water moves every turn. Under water, throws slow down and drift with the current. A chart shows the next five turns, so you can plan around it.
- **Skip shots.** A flat, fast throw bounces off the water and gains damage with each skip.
- **Loose sand.** Craters slump, dunes collapse, sandcastles make cover. Rock stays put.
- **Finds, not a shop for weapons.** You hold endless pebbles plus up to three finds. Throw one and the tide washes up another. The 12 finds unlock through the campaign.
- **Forts that fall.** Wood, stone and glass blocks stack, topple and crush what they land on. Kegs blow up their neighbours. Break four things with one throw and you win the throw back.
- **Each find suits a material.** Whelks chew wood, coconuts crack stone, eggs and skimmers smash glass, a pufferfish shoves a whole fort over.
- **Two kinds of level.** Evict every squatter within a throw limit, or, every tenth level, crack a boss who throws back from behind a wall.

Two players can also duel on one screen.

## Run it

Needs Node 18 or later. There is nothing to install.

```
npm start   # http://localhost:8080
npm test    # simulation, campaign and economy tests
node tools/balance.js 1 100   # bot plays every level (about a minute)
```

## Android

The game is a web app built for touch: one-finger slingshot controls, portrait or landscape, notch-safe layout, no scrolling or zooming. It is installable as it stands: `manifest.webmanifest`, the icons in `icons/` and the offline cache in `sw.js` let Chrome on Android add it to the home screen, full screen, and run it without a connection.

Checked so far in Chromium with Pixel 7 emulation (touch input, both orientations, install files, offline reload). Not yet run on a physical phone.

To ship on Google Play, host the folder on HTTPS and wrap it one of two ways. Neither is set up in this repo yet:

- **Trusted Web Activity** (Bubblewrap): smallest app, updates when the site updates. Needs a Digital Asset Links file on the host.
- **Capacitor**: bundles the files into the app, and is the easier route to Google Play Billing for the pearl packs.

## Controls

| | Mouse or touch | Keys |
|---|---|---|
| Aim and throw | Touch anywhere, pull back, let go | Arrows (Shift for fine), then Space |
| Speed up a throw | Hold a finger down while it flies | |
| Scuttle (Versus) | | A, D |
| Choose a find | Tap it | 1 to 4 |

## Code

| File | Job |
|---|---|
| `js/world.js` | Physics. Deterministic, no drawing, can be cloned |
| `js/terrain.js` | Sand, rock, slumping and the four coves |
| `js/items.js` | Every find and shell, as data |
| `js/game.js` | Turns, hands, tides, throw limits and boosters |
| `js/levels.js` | The 100 levels, built from rules |
| `js/meta.js` | Save file, hearts, pearls, chests, daily gift, league, shop |
| `js/screens.js` | Map, level intro, win and lose screens, shop |
| `js/ai.js` | CPU rivals, which plan by playing throws out on a clone |
| `js/render.js`, `js/art.js` | Canvas scene, characters and items |
| `js/audio.js` | Synthesised sound |
| `js/main.js` | Controls, in-game panels and the frame loop |
