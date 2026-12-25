# High Tide Grudge

A turn-based artillery duel between hermit crabs. Set an angle and power, throw what the beach gives you, and crack the other shell first.

What makes it its own game:

- **The tide is the terrain.** The water moves every turn. Under water, throws slow down and drift with the current. A chart shows the next five turns, so you can plan around it.
- **Skip shots.** A flat, fast throw bounces off the water and gains damage with each skip.
- **Loose sand.** Craters slump, dunes collapse, sandcastles make cover. Rock stays put.
- **Finds, not a shop.** You hold endless pebbles plus three finds from a pool of 12. Throw one and the tide washes up another.
- **Shells matter.** Each of the four shells has its own perk.

Play the ladder of five rivals, or two players on one screen.

## Run it

Needs Node 18 or later. There is nothing to install.

```
npm start   # http://localhost:8080
npm test    # simulation tests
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
| `js/game.js` | Turns, hands and tides |
| `js/ai.js` | CPU rivals, which plan by playing throws out on a clone |
| `js/render.js`, `js/art.js` | Canvas scene, characters and items |
| `js/audio.js` | Synthesised sound |
| `js/main.js` | Menus, controls and the frame loop |
