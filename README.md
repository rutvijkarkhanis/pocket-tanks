# High Tide Grudge

A turn-based artillery duel between hermit crabs. Set an angle and power, throw what the beach gives you, and crack the other shell first.

It has a 100-level campaign across five coves, with stars, hearts, pearls, boosters, chests, a daily gift and a weekly league. See [DESIGN.md](DESIGN.md) for how the levels and the economy are built, and what is still a stub (payments and the online league).

What makes it its own game:

- **The tide is the terrain.** The water moves every turn. Under water, throws slow down and drift with the current. A chart shows the next five turns, so you can plan around it.
- **Skip shots.** A flat, fast throw bounces off the water and gains damage with each skip.
- **Loose sand.** Craters slump, dunes collapse, sandcastles make cover. Rock stays put.
- **Finds, not a shop for weapons.** You hold endless pebbles plus up to three finds. Throw one and the tide washes up another. The 12 finds unlock through the campaign.
- **Two kinds of level.** Crack a rival's shell, or smash crates, buoys, kegs and chests, always within a throw limit.

Two players can also duel on one screen.

## Run it

Needs Node 18 or later. There is nothing to install.

```
npm start   # http://localhost:8080
npm test    # simulation, campaign and economy tests
node tools/balance.js 1 100   # bot plays every level (about a minute)
```

## Controls

| | Mouse or touch | Keys |
|---|---|---|
| Aim and power | Drag from your crab, or the sliders | Arrows (Shift for fine) |
| Scuttle | Arrow buttons | A, D |
| Choose a find | Tap it | 1 to 4 |
| Throw | Throw button | Space |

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
