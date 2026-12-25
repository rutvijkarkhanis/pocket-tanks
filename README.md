# High Tide Grudge

A physics slingshot game for phones. Squatter crabs have built forts on your beach: pull back, let go, and bring the forts down on them.

It has a 100-level campaign across five coves, with stars, hearts, pearls, boosters, chests, a daily gift and a weekly league. See [DESIGN.md](DESIGN.md) for how the levels and the economy are built, and what is still a stub (payments and the online league).

What makes it its own game:

- **The tide is the terrain.** The water moves every turn. Under water, throws slow down and drift with the current. A chart shows the next five turns, so you can plan around it.
- **Skip shots.** A flat, fast throw bounces off the water and gains damage with each skip.
- **Loose sand.** Craters slump, dunes collapse, sandcastles make cover. Rock stays put.
- **Pick your weapons.** Choose a crab and three of 17 weapons before each match. Each has a few throws; pebbles never run out. Weapons unlock through the campaign and are all open in battles.
- **Forts that fall.** Wood, stone and glass blocks stack, topple and crush what they land on. Kegs blow up their neighbours. Break four things with one throw and you win the throw back.
- **Each find suits a material.** Whelks chew wood, coconuts crack stone, eggs and skimmers smash glass, a pufferfish shoves a whole fort over.
- **Everyone fights back.** Squatters mark a spot and throw at it after your turn: walk clear, or knock the thrower out first. Hired rivals and bosses walk, aim and throw.
- **Themed stages.** Twenty stages of five levels. Each has one lesson, forts that reward it, and usually a new weapon or a new kind of squatter.
- **Surges.** Real-time levels: three tides of squatters come up the beach, the last one a mob. Weapons recharge, and you throw as fast as you can.
- **A crew that fights.** Two friends come to every level. They throw on their own in a surge, and each has a power you call on.
- **A clock.** In turn-based levels, take too long and they go first. Relaxed pace (in the ? menu) switches it off and slows surges.
- **A story.** Five chapters about who sold Shell Lane, with four crabs who join along the way.
- **Battles.** Online with a room code, two players on one phone, or against the computer.


## Run it

Needs Node 18 or later. There is nothing to install.

```
npm start   # http://localhost:8080
npm test    # simulation, campaign and economy tests
node tools/balance.js 1 100   # bot plays every level (about a minute)
```

## Online play

`js/net.js` connects two phones directly over WebRTC using [PeerJS](https://peerjs.com) (bundled in `js/vendor/`, MIT). A room code is all it takes: no accounts, and no names are sent. Each phone learns the other's network address, as in any direct connection.

Both phones simulate each throw, then the thrower sends the exact result, so small differences between phones never add up. Before a real launch, know that:

- The introduction goes through PeerJS's free public server, a shared community service with no guarantees. Run your own with the `peer` package and point `globalThis.PEER_SERVER` at it.
- There is no relay (TURN) server of your own, so some mobile networks will not connect. Wi-Fi usually does.
- Nothing checks for cheating. Ranked play or prizes need a server that referees.

## Android

The game is a web app built for touch: one-finger slingshot controls, portrait or landscape, notch-safe layout, no scrolling or zooming. It is installable as it stands: `manifest.webmanifest`, the icons in `icons/` and the offline cache in `sw.js` let Chrome on Android add it to the home screen, full screen, and run it without a connection.

Checked so far in Chromium with Pixel 7 emulation (touch input, both orientations, install files, offline reload), and the APK builds. Not yet run on a physical phone or an emulator.

### Build the APK

The Android app is a [Capacitor](https://capacitorjs.com) 8 wrapper in `android/`. It bundles the game files, so the app needs no network. It runs full screen, and Android's back button leaves a level (after asking) or closes the app from the map.

You need Node 22 or later, JDK 21, and the Android SDK (platform 36, build-tools 36) with `ANDROID_HOME` set. Android Studio installs the last two.

```
npm install
npm run android:apk    # copies the game to www/, syncs, builds
# → android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

`npm run android:sync` only copies and syncs; `npm run android:open` opens the project in Android Studio. Run a sync after any change to the game files.

The APK is a debug build, for installing on your own phones. Google Play wants a signed bundle instead.

### Build for Google Play

Put your upload key's details in `android/keystore.properties`, which git ignores:

```
storeFile=/full/path/to/upload-key.jks
storePassword=...
keyAlias=upload
```

Raise `versionCode` in `android/app/build.gradle` by one for every upload, then:

```
npm run android:bundle
# → android/app/build/outputs/bundle/release/app-release.aab
```

The app id, `com.hightidegrudge.game`, cannot change after the first upload. Before charging anyone, wire Google Play Billing to `pay.charge` in `js/meta.js`.

## iPhone

**Home screen, no computer needed.** Serve the repo with GitHub Pages (Settings → Pages → Deploy from a branch → this branch, `/ (root)`), open the address in Safari, then Share → Add to Home Screen. Pages needs the repo to be public, or a paid GitHub plan.

**Native app, no Mac needed.** `.github/workflows/ios.yml` builds the Capacitor project in `ios/` on a GitHub Mac whenever the game changes. Download `high-tide-grudge-ipa` from the run in the Actions tab, unzip it, and install the `.ipa` from a Windows PC or Mac with a tool such as Sideloadly, which signs it with your Apple ID. With a free Apple ID the app stops after 7 days and has to be installed again. The Apple Developer Program ($99 a year) removes that and adds TestFlight and the App Store.

The game has been played in WebKit (Safari's engine) on Linux, and the app builds. Neither has been run on a physical iPhone.

## Controls

| | Mouse or touch | Keys |
|---|---|---|
| Aim and throw | Touch anywhere, pull back, let go | Arrows (Shift for fine), then Space |
| Speed up a throw | Hold a finger down while it flies | |
| Walk | Hold the arrow buttons | A, D |
| Choose a find | Tap it | 1 to 5 |
| Call your crew | Tap their picture | Q, E |

## Code

| File | Job |
|---|---|
| `js/characters.js`, `js/story.js` | The crew, the bosses and the scenes |
| `js/net.js` | Online rooms |
| `js/stages.js` | The 20 stage themes and the kinds of squatter in surges |
| `js/surge.js` | Real-time levels |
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
