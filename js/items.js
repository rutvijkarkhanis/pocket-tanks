// Everything a crab can throw. Adding an item: add an entry here and a drawing in art.js.
//   r, dmg, knock   blast radius, damage at the centre, push
//   skips, bonus    how often it can skip off water, and damage gained per skip
//   hit             what happens on impact (see World.impact)
//   weight          how often the tide washes it up
//   vs              damage multiplier against a block material
export const ITEMS = {
  pebble:   { name: 'Pebble', tip: 'Never runs out. Skips off water.', r: 48, dmg: 22, knock: 130, skips: 3, bonus: 5, hit: 'blast' },
  skimmer:  { name: 'Skimmer', tip: 'Flat stone. Up to 7 skips, +8 damage each.', vs: { glass: 2 }, r: 46, dmg: 14, knock: 150, skips: 7, bonus: 8, hit: 'blast', weight: 4 },
  coconut:  { name: 'Coconut', tip: 'Big burst that cracks stone. Floats and drifts on water.', vs: { stone: 2 }, r: 92, dmg: 38, knock: 260, hit: 'blast', float: true, size: 11, weight: 3 },
  urchin:   { name: 'Urchin', tip: 'Bounces and rolls downhill before it pops.', r: 70, dmg: 34, knock: 190, hit: 'bounce', fuse: 3, weight: 3 },
  starfish: { name: 'Starfish', tip: 'Splits into five arms at the top of its arc.', r: 40, dmg: 16, knock: 120, hit: 'blast', split: true, weight: 3 },
  gull:     { name: 'Gull bait', tip: 'Calls a gull to drop four eggs from above. Eggs smash glass.', r: 0, dmg: 0, knock: 0, hit: 'gull', weight: 3 },
  puffer:   { name: 'Pufferfish', tip: 'Little damage, enormous shove. Topples whole forts.', r: 135, dmg: 13, knock: 620, hit: 'blast', soft: true, size: 10, weight: 2 },
  eel:      { name: 'Shock eel', tip: 'Zaps every crab standing in the water nearby. Yes, you too.', r: 40, dmg: 12, knock: 60, hit: 'eel', weight: 3 },
  whelk:    { name: 'Drill whelk', tip: 'Bores through sand and chews up wood.', vs: { wood: 3 }, r: 62, dmg: 32, knock: 170, hit: 'drill', weight: 3 },
  clam:     { name: 'Clam', tip: 'Snaps open where it lands and spits pearls.', r: 40, dmg: 12, knock: 100, hit: 'clam', weight: 3 },
  fish:     { name: 'Flying fish', tip: 'Hits the water and swims on to the next crab.', r: 56, dmg: 34, knock: 200, hit: 'blast', swim: true, dry: 0.45, weight: 3 },
  castle:   { name: 'Sandcastle', tip: 'Raises a wall of sand where it lands.', r: 78, dmg: 0, knock: 0, hit: 'castle', weight: 2 },
  limpet:   { name: 'Limpets', tip: 'Patch your own shell for 22.', self: true, heal: 22, weight: 2 },
  // Spawned by the items above, never held.
  arm:   { r: 36, dmg: 13, knock: 100, hit: 'blast', size: 6 },
  egg:   { r: 40, dmg: 13, knock: 90, hit: 'blast', size: 6, vs: { glass: 2 } },
  pearl: { r: 36, dmg: 14, knock: 100, hit: 'blast', size: 5 },
  keg:   { r: 86, dmg: 42, knock: 260, hit: 'blast', size: 6 },
};
export const HAND_ITEMS = Object.keys(ITEMS).filter((id) => ITEMS[id].weight);

export const SHELLS = {
  moon:   { name: 'Moon snail', tip: 'Skips add twice the damage.' },
  turban: { name: 'Turban', tip: 'Takes 15% less damage.' },
  can:    { name: 'Tin can', tip: 'Scuttles 60% farther.' },
  cup:    { name: 'Teacup', tip: 'Mends 3 at the start of every turn.' },
};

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
