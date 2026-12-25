// Who is who. CREW are playable; FOES are the ten bosses. Both use the same looks:
// a colour, a shell and a hat, all drawn in art.js.
const paint = (body, dark, light) => ({ body, dark, light });
const RED = paint('#f4543f', '#b52d2b', '#ff8a6b'), BLUE = paint('#3f6fe8', '#2443a8', '#7fa6ff'), TEAL = paint('#1fa99a', '#0f6f67', '#6fdccd'),
  GOLD = paint('#e8961e', '#a5620b', '#ffc56b'), PLUM = paint('#a04fc4', '#6b2c8a', '#d193ec'), PINK = paint('#ee5c97', '#ab2f63', '#ff9cc4'),
  LIME = paint('#6fae2e', '#437312', '#aee06c'), SLATE = paint('#5b6b80', '#36424f', '#94a6bb'), WINE = paint('#a8324f', '#6d1a30', '#e0708b');

/** What makes a crab different in play. The first four belong to a shell; see World and Game for the rest. */
export const PERKS = {
  moon: 'Skips add twice the damage',
  turban: 'Takes 15% less damage',
  can: 'Walks 60% farther each turn',
  cup: 'Mends 3 shell every turn',
  fury: 'Hits 30% harder below half shell',
  sight: 'Sees twice as far along the throw',
};

// power, does: what they do when you call on them as a helper (see Game.assist).
// after: the level you must beat before they join. sig: a weapon they always carry, on top of the ones you pick.
export const CREW = {
  pip:     { name: 'Pip', shell: 'moon', perk: 'moon', hat: 'scarf', color: RED, sig: 'skimmer', power: 'Stone shower', does: 'Pelts the nearest crabs with pebbles', after: 0, line: 'Went for a swim. Came back homeless.' },
  marina:  { name: 'Marina', shell: 'turban', perk: 'turban', hat: 'visor', color: TEAL, sig: 'puffer', power: 'Whistle', does: 'Blows everyone back and stops them throwing', after: 0, line: 'Lifeguard. Off duty. Still blowing the whistle.' },
  flint:   { name: 'Old Flint', shell: 'can', perk: 'can', hat: 'patch', color: GOLD, sig: 'anchor', power: 'Anchors away', does: 'Drops anchors out of the sky', after: 10, line: 'Forty years at sea. Mostly under it.' },
  clawdia: { name: 'Clawdia', shell: 'cup', perk: 'cup', hat: 'chef', color: PLUM, sig: 'jelly', power: 'Chowder', does: 'Mends 35 of your shell', after: 20, line: 'Runs the best kitchen on the reef. Do not ask what is in it.' },
  tango:   { name: 'Tango', shell: 'moon', perk: 'fury', hat: 'flower', color: PINK, sig: 'starfish', power: 'Encore', does: 'Your next throw is doubled. In a surge, five seconds with no reload', after: 40, line: 'Takes two to fight. Has been practising alone.' },
  wink:    { name: 'Wink', shell: 'can', perk: 'sight', hat: 'goggles', color: LIME, sig: 'eel', power: 'Lights on', does: 'Shocks every crab on the beach', after: 60, line: 'Saw this coming. Saw you coming, too.' },
};

export const FOES = [
  { name: 'Barnaby', shell: 'can', color: BLUE, hat: 'bowler', line: 'Moved into your shell. Says it was empty.' },
  { name: 'Duchess Brine', shell: 'cup', color: PLUM, hat: 'pearls', line: 'Told the whole reef you walk forwards. Mends 4 a turn.', regen: 4 },
  { name: 'Old Scuttle', shell: 'turban', color: GOLD, hat: 'patch', line: 'Still angry about the sandwich. Thick shell.', armor: 0.8 },
  { name: 'Lady Limpet', shell: 'cup', color: PINK, hat: 'flower', line: 'Never lets go of anything. Mends 6 a turn.', regen: 6 },
  { name: 'Captain Nip', shell: 'moon', color: BLUE, hat: 'admiral', line: 'Skips stones for a living.' },
  { name: 'Baron Barnacle', shell: 'turban', color: SLATE, hat: 'bowler', line: 'Has not moved since spring. Very thick shell.', armor: 0.7 },
  { name: 'Madame Murk', shell: 'cup', color: TEAL, hat: 'pearls', line: 'Knows what you did at low tide. Mends 4 a turn.', regen: 4 },
  { name: 'Iron Greta', shell: 'can', color: SLATE, hat: 'goggles', line: 'Her tin is rated for deep water.', armor: 0.72 },
  { name: 'Admiral Riptide', shell: 'moon', color: WINE, hat: 'admiral', line: 'Commands a fleet of one.' },
  { name: 'Queen Undertow', shell: 'turban', color: PLUM, hat: 'crown', line: 'Claims the tide works for her. Thick shell, mends 3 a turn.', armor: 0.8, regen: 3 },
];

export const SPARE = BLUE;                              // worn by player two when both pick the same crab
const LOOKS = [BLUE, LIME, SLATE, TEAL, GOLD, WINE], HATS = ['bowler', 'patch', 'goggles', 'visor', 'scarf', 'flower'];
/** A look for a hired rival, picked by number so a level always shows the same one. */
export const hired = (n) => ({ shell: ['can', 'cup', 'turban', 'moon'][n % 4], color: LOOKS[n % LOOKS.length], hat: HATS[(n * 5 + 1) % HATS.length] });

/** A player for a Game, from a crew id. picks: the weapons chosen, or null to draw some. */
export const fighter = (id, picks, more = {}) => {
  const c = CREW[id];
  return { id, name: c.name, shell: c.shell, perk: c.perk, hat: c.hat, color: c.color, sig: c.sig, picks, hp: 100, cpu: null, ...more };
};
