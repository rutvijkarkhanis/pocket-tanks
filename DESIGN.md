# How the campaign is designed

What the best free-to-play level games do, and how High Tide Grudge uses each idea. File names say where to change it.

## Levels (`js/levels.js`)

| Lesson, and who does it well | In this game |
|---|---|
| **Short levels with one clear goal** (Angry Birds, Candy Crush) | Every level is "evict these squatters", "crack this boss" or "hold the beach". About a minute: there is no rival turn to wait for outside boss levels, flight runs at 1.3× speed, and holding a finger down runs it at 3×. |
| **A move limit creates the near miss** (Candy Crush, Royal Match) | The throw limit. Running out with the rival on 10 shell is what makes a player want three more throws. |
| **Teach one thing at a time** (Mario, Angry Birds) | Twenty themed stages (`js/stages.js`). A stage opens by naming its lesson and handing you the weapon that suits it, its forts reward that weapon, and its last level is the exam. 16 weapons and seven kinds of squatter arrive one at a time. |
| **A rhythm players can feel** (Candy Crush episodes) | Each world of 20 repeats: raids, then a surge at 3, 7, 9, 13, 17 and 19, duels at 5 and 15, bosses at 10 and 20. Hard levels are 4, 9, 14, 18 and 19. |
| **Sawtooth difficulty, not a ramp** (Royal Match) | Rival skill, shell and damage climb across all 100 levels, but hard levels and bosses spike above the line and the level after each boss drops below it. |
| **Variety from mixing a few rules** (Peggle, Worms) | Five coves, seeded terrain, three tide twists (spring tide, ebb, rip current), five fort plans in wood, stone and glass with kegs that chain, and ten bosses with perks. Falling blocks crush what they land on, and breaking four things with one throw wins the throw back (Angry Birds, Boom Blox). |
| **Three stars for mastery** (Angry Birds) | Stars come from throws left over, so finished levels are worth replaying. |

## Retention and money (`js/meta.js`, `js/screens.js`)

| Lesson | In this game |
|---|---|
| **A map that shows the journey** (Candy Crush Saga) | Scrolling map of all 100 levels, with stars, worlds and bosses in view. |
| **Lives pace the session and give losing a cost** | Five hearts. A loss costs one. One returns every 25 minutes, or refill for 120 pearls. Wins are free, so a player on a roll never stops. |
| **Sell the continue, at the moment of the near miss** | Out of throws: 3 more for 60 pearls. Shell cracked: revive for 60. The price rises to 100, then 160, within one level. The screen shows how close the player was. |
| **A win streak that is painful to lose** (Royal Match) | 1, 2 and 3 wins in a row start the next level with a free Spyglass, a Power conch and an extra throw. A loss resets it, and the lose screen says so. |
| **Boosters as the everyday sink** | Spyglass, Power conch, Second wind, Tremor. Won from chests and daily gifts, sold three for 90 pearls. |
| **Always one more bar to fill** | Throws left, stars per world, a star chest every 12 stars, league rank. |
| **A reason to come back tomorrow** | Seven-day daily gift that restarts if a day is missed. Weekly league with pearl prizes. |
| **One hard currency, simple packs** | Pearls, from $1.99 to $39.99, and a one-time starter bundle. |

## What is not real yet

- **Payments.** `pay.live` in `js/meta.js` is false. The shop says so and adds pearls for free. Before charging anyone, connect a payment provider and grant purchases from a server; a save file in the browser can be edited by the player.
- **The league.** The other crabs are computer rivals with scores that grow through the week, and the screen says so. A real leaderboard needs a server.
- **Progress** is saved in the browser only. Accounts and cloud saves need a server too.
- **Analytics.** `track()` records level starts, wins, losses, carry-ons and purchases. Set `globalThis.onGameEvent` to send them somewhere.

## Tuning

`node tools/balance.js <from> <to> [skill] [tries]` plays levels with a bot and prints win rate, throws to spare and stars. For surges the bot throws about as often as a person. At 0.5 it wins nearly every surge in the first two worlds, about two in three in the third, and few in the last. Doing nothing loses every surge within about 75 seconds. In turn-based levels a bot at 0.75 wins about 85% of runs, and the levels it lost were all won by a bot at 0.95. Real players will differ, so tune from `track()` data once people are playing: the usual target is that most levels are won on the first or second try and hard levels take three to five.

## Lines this design does not cross

Prices are shown before every spend, nothing is charged without a confirmation, there are no fake timers or fake discounts, and the computer rivals in the league are labelled. Loot-box rules, age ratings and refund law differ by country, so check them before launch.

## Story, characters and battles

What we took from other artillery games, and what we did with it:

| Seen in | Here |
|---|---|
| Pocket Tanks: a weapon shop before the match, and online play | Pick three of 15 weapons before every match, each with a few throws |
| ShellShock Live: a loadout and upgrades around one tank | Six crabs, each with a perk and a signature weapon |
| Worms: humour and personality carry the game, and multiplayer keeps people | A comic story in short, skippable scenes; three kinds of battle; quick chat online |

**Nobody stands still.** From level 3, squatters show a red ring where they will throw after your turn (one at first, two from level 30, three from 70). It gives each turn three questions: where do I stand, who do I hit first, and what do I throw? Levels 5 and 15 of each world are duels.

**Characters are never sold for power.** They join by beating levels 10, 20, 40 and 60, and all six are open in battles so friends start level.

## Stages, surges and the crew

**Why surges.** Turn-based levels reward thinking; on their own they let players take as long as they like. Surges are the opposite, and alternating the two keeps both fresh. Lane-defence games such as Plants vs. Zombies show how well a calm first wave, a busier second and a flood at the end work. We kept that shape and nothing else: there are no lanes and nothing to plant. You aim every throw yourself, over ground that craters and slumps, while the sea rises with each tide.

**What makes the last tide chaotic.** It is almost three times the first, comes in packs instead of one by one, and mixes every kind of squatter met so far. Stragglers speed up after ten seconds, so a surge never drags on.

**Each kind asks a different question.** Sprinters: are you quick? Potheads: do you have something heavy? Kite crabs: are you looking up? Lobbers: are you moving? Keg runners: who are they standing next to? The Big One: have you saved anything?

**The crew.** You play one crab and bring two. Knockouts charge their powers, so a player under pressure who keeps hitting gets help sooner. Every new friend changes how all earlier levels can be played.

**Pressure is optional.** Relaxed pace turns the clock off and runs surges at 65% speed, with the same rewards.
