// Everything a crab can throw. Adding an item: add an entry here and a drawing in art.js.
//   r, dmg, knock   blast radius, damage at the centre, push
//   skips, bonus    how often it can skip off water, and damage gained per skip
//   hit             what happens on impact (see World.impact)
//   ammo            how many you carry into a match. Only things with ammo can be picked
//   cd              seconds to recharge in a surge, where nothing runs out
//   vs              damage multiplier against a block material
export const ITEMS = {
  pebble:   { name: 'Pebble', tip: 'Never runs out. Skips off water.', r: 48, dmg: 22, knock: 130, skips: 3, bonus: 5, hit: 'blast' },
  skimmer:  { name: 'Skimmer', tip: 'Flat stone. Up to 7 skips, +8 damage each.', vs: { glass: 2 }, r: 46, dmg: 14, knock: 150, skips: 7, bonus: 8, hit: 'blast', ammo: 3, cd: 4 },
  coconut:  { name: 'Coconut', tip: 'Big burst that cracks stone. Floats and drifts on water.', vs: { stone: 2 }, r: 92, dmg: 38, knock: 260, hit: 'blast', float: true, size: 11, ammo: 1, cd: 9 },
  urchin:   { name: 'Urchin', tip: 'Bounces and rolls downhill before it pops.', r: 70, dmg: 34, knock: 190, hit: 'bounce', fuse: 3, ammo: 2, cd: 6 },
  starfish: { name: 'Starfish', tip: 'Splits into five arms at the top of its arc.', r: 40, dmg: 16, knock: 120, hit: 'blast', split: true, ammo: 2, cd: 6 },
  gull:     { name: 'Gull bait', tip: 'Calls a gull to drop four eggs from above. Eggs smash glass.', r: 0, dmg: 0, knock: 0, hit: 'gull', ammo: 1, cd: 12 },
  puffer:   { name: 'Pufferfish', tip: 'Little damage, enormous shove. Topples whole forts.', r: 135, dmg: 13, knock: 620, hit: 'blast', soft: true, size: 10, ammo: 2, cd: 9 },
  eel:      { name: 'Shock eel', tip: 'Zaps every crab standing in the water nearby. Yes, you too.', r: 40, dmg: 12, knock: 60, hit: 'eel', ammo: 2, cd: 9 },
  whelk:    { name: 'Drill whelk', tip: 'Bores through sand and chews up wood.', vs: { wood: 3 }, r: 62, dmg: 32, knock: 170, hit: 'drill', ammo: 2, cd: 6 },
  clam:     { name: 'Clam', tip: 'Snaps open where it lands and spits pearls.', r: 40, dmg: 12, knock: 100, hit: 'clam', ammo: 2, cd: 7 },
  fish:     { name: 'Flying fish', tip: 'Hits the water and swims on to the next crab.', r: 56, dmg: 34, knock: 200, hit: 'blast', swim: true, dry: 0.45, ammo: 2, cd: 7 },
  castle:   { name: 'Sandcastle', tip: 'Raises a wall of sand where it lands.', r: 78, dmg: 0, knock: 0, hit: 'castle', ammo: 2, cd: 12 },
  limpet:   { name: 'Limpets', tip: 'Patch your own shell for 22.', self: true, heal: 22, ammo: 1, cd: 20 },
  anchor:   { name: 'Anchor', tip: 'Heavy. The farther it falls, the harder it hits. Wrecks stone.', vs: { stone: 2.5, wood: 1.5 }, r: 52, dmg: 20, knock: 150, hit: 'blast', heavy: 1.35, size: 12, ammo: 2, cd: 7 },
  jelly:    { name: 'Jellyfish', tip: 'Stings for 8 more at the start of each of the next 3 turns.', vs: { crab: 2 }, r: 74, dmg: 12, knock: 60, hit: 'blast', soft: true, sting: 3, size: 10, ammo: 2, cd: 8 },
  geyser:   { name: 'Geyser', tip: 'Blows everything above it into the air. What goes up lands hard.', r: 70, dmg: 20, knock: 0, hit: 'geyser', ammo: 2, cd: 9 },
  kelp:     { name: 'Kelp net', tip: 'Tangles whoever it lands on. Tangled crabs cannot walk or throw back.', r: 120, dmg: 9, knock: 40, hit: 'blast', soft: true, tangle: true, size: 10, ammo: 2, cd: 9 },
  bottle:   { name: 'Storm bottle', tip: 'Three bolts of lightning, straight through any roof.', r: 40, dmg: 8, knock: 60, hit: 'storm', bolt: 24, size: 9, ammo: 1, cd: 16 },
  // Spawned by the items above, or thrown by squatters. Never held.
  snipe: { r: 46, dmg: 1, knock: 90, hit: 'blast', soft: true, size: 7 },
  toss:  { r: 46, dmg: 9, knock: 70, hit: 'blast', soft: true, size: 7 }, // a crew member's own throw
  arm:   { r: 36, dmg: 13, knock: 100, hit: 'blast', size: 6 },
  egg:   { r: 40, dmg: 13, knock: 90, hit: 'blast', size: 6, vs: { glass: 2 } },
  pearl: { r: 36, dmg: 14, knock: 100, hit: 'blast', size: 5 },
  keg:   { r: 86, dmg: 42, knock: 260, hit: 'blast', size: 6 },
};
export const HAND_ITEMS = Object.keys(ITEMS).filter((id) => ITEMS[id].ammo);

// Boosters: bought or won, used by the player during a campaign level.
export const BOOSTS = {
  spy:    { name: 'Spyglass', tip: 'Shows the whole path of this throw.' },
  power:  { name: 'Power conch', tip: 'This throw hits 60% harder and wider.' },
  again:  { name: 'Second wind', tip: 'Throw twice this turn. The extra throw is free.' },
  quake:  { name: 'Tremor', tip: 'Shakes every block and squatter right now. Costs no throw.' },
};

// What forts are built from. Blocks fall, slide and crush whatever they land on;
// the heavier the block, the harder it lands. Squatters are the crabs you are evicting.
export const BLOCKS = {
  wood:  { hp: 22, mass: 1 },
  stone: { hp: 60, mass: 2.6 },
  glass: { hp: 7, mass: 0.7 },
  keg:   { hp: 8, mass: 1 },      // blows up when broken
  crab:  { hp: 12, mass: 0.8 },   // a squatter
};
