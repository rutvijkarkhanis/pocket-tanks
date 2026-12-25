// The campaign in 20 stages of five levels. Each stage has one theme: something to learn, forts that
// reward it, and usually a new weapon or a new kind of squatter. levels.js builds the levels from this.
//   learn    the lesson, shown when the stage opens
//   mat      what forts are mostly built from; plans: which fort plans to favour
//   foe      the squatter (see WALKERS) that first appears in this stage's surges
//   tide     a rule for the water: 'high', 'low' or 'rip'
//   dark     the aiming line is cut short
//   sides    surges come from both ends of the beach
export const STAGES = [
  { name: 'First Throws', learn: 'Pull back, aim high, let go. Hit a tower low and it falls.', mat: 'wood', foe: 'walker' },
  { name: 'On a Roll', learn: 'Urchins bounce and roll downhill. Aim for the slope, not the crab.', mat: 'wood', foe: 'runner' },
  { name: 'Crowd Control', learn: 'Spread out. One starfish covers a whole stretch of beach.', mat: 'wood', plans: ['bridge', 'pile', 'hut'] },
  { name: 'Timber', learn: 'Chew through the legs and let the roof do the rest.', mat: 'wood', plans: ['hut', 'bridge'], foe: 'pot' },
  { name: 'Stone Cold', learn: 'Stone shrugs off pebbles. Drop something heavy from high up.', mat: 'stone', plans: ['tower', 'bunker', 'hut'] },
  { name: 'Look Up', learn: 'Open roofs and glass are weak from above. So are you: watch the sky.', mat: 'glass', plans: ['bunker', 'hut'], foe: 'kite' },
  { name: 'Push Off', learn: 'You do not have to break a fort. Shove it over.', mat: 'wood', plans: ['tower', 'pile'] },
  { name: 'The Sting', learn: 'Some hits keep hurting. Sting the tough ones first, then move on.', mat: 'stone', foe: 'lobber' },
  { name: 'Rip Current', learn: 'The current runs at full strength. Lean your aim against it.', mat: 'wood', tide: 'rip' },
  { name: 'Something Swims', learn: 'High water all day. Let the sea carry your throw.', mat: 'glass', tide: 'high' },
  { name: 'Blow-out', learn: 'What goes up lands hard. Launch them.', mat: 'stone', plans: ['tower', 'bridge'] },
  { name: 'Powder Keg', learn: 'Kegs chain. Find the one that starts it all.', mat: 'wood', kegs: true, foe: 'keg' },
  { name: 'Lights Out', learn: 'Your aiming line is short in the dark. Trust your arm.', mat: 'stone', dark: true },
  { name: 'Tangle', learn: 'Tangled crabs cannot walk or throw. Hold some back while you deal with the rest.', mat: 'wood' },
  { name: 'Both Sides', learn: 'They come from both ends now. Turn around.', mat: 'glass', sides: true },
  { name: 'Low Water', learn: 'No sea to slow them down, and they have sent the big one.', mat: 'stone', tide: 'low', foe: 'brute' },
  { name: 'Storm Front', learn: 'Lightning ignores walls. Save it for the crab you cannot reach.', mat: 'stone', plans: ['bunker', 'hut'] },
  { name: 'Black Water', learn: 'Dark, and the current is running. Everything you know, by feel.', mat: 'stone', dark: true, tide: 'rip' },
  { name: 'All Hands', learn: 'Both sides, every kind of crab. Lean on your crew.', mat: 'wood', kegs: true, sides: true },
  { name: 'King Tide', learn: 'Everything at once.', mat: 'stone', kegs: true, tide: 'high' },
];

/**
 * Squatters on the move, for surges. cost: how much of a tide's budget one uses up.
 * hp, speed (units a second), bite (damage when it reaches you), size.
 */
export const WALKERS = {
  walker: { name: 'Squatter', tip: 'One good hit.', hp: 18, speed: 50, bite: 9, cost: 1, shell: 'can', hat: null, color: 1 },
  runner: { name: 'Sprinter', tip: 'Weak, but very fast.', hp: 9, speed: 112, bite: 6, cost: 1.2, shell: 'moon', hat: 'visor', color: { body: '#f0b429', dark: '#a8750c', light: '#ffe08a' }, size: 0.85 },
  pot: { name: 'Pothead', tip: 'Slow, and takes a beating.', hp: 62, speed: 33, bite: 14, cost: 3, shell: 'cup', hat: 'pot', color: { body: '#5b6b80', dark: '#36424f', light: '#94a6bb' }, size: 1.15 },
  kite: { name: 'Kite crab', tip: 'Flies over everything, then drops on you.', hp: 9, speed: 70, bite: 9, cost: 1.6, shell: 'turban', hat: null, color: { body: '#ee5c97', dark: '#ab2f63', light: '#ff9cc4' }, size: 0.85, fly: true },
  lobber: { name: 'Lobber', tip: 'Stops halfway and throws at you. Step out of the red ring.', hp: 24, speed: 46, bite: 8, cost: 2.4, shell: 'can', hat: 'bowler', color: { body: '#a04fc4', dark: '#6b2c8a', light: '#d193ec' } },
  keg: { name: 'Keg runner', tip: 'Blows up. Best done near its friends.', hp: 12, speed: 60, bite: 22, cost: 1.6, shell: 'keg', hat: null, color: { body: '#d64533', dark: '#7d1a1a', light: '#ff8a6b' } },
  brute: { name: 'The Big One', tip: 'Enormous. Everything you have, please.', hp: 130, speed: 21, bite: 25, cost: 9, shell: 'turban', hat: 'admiral', color: { body: '#a8324f', dark: '#6d1a30', light: '#e0708b' }, size: 2 },
};
