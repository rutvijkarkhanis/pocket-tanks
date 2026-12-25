// The campaign: 100 levels in five worlds of 20, built from rules rather than typed out.
// Each world repeats one rhythm, so players learn what kind of level comes next:
//   1 breather · 4, 8 targets · 7 hard · 10 mid boss · 11 breather · 14, 18 targets · 16 hard · 20 world boss
// New finds arrive one at a time, each on a level that hands you only that find.
import { clamp, rng } from './util.js';

export const WORLDS = [
  { cove: 'bar', name: 'Morning Bar', tint: '#ffd9b8', tide: { lo: 760, hi: 650, cur: 0.4 } },
  { cove: 'shelf', name: 'Noon Shelf', tint: '#b6ecf2', tide: { lo: 770, hi: 610, cur: 0.7 } },
  { cove: 'reach', name: 'Ember Reach', tint: '#ffb38a', tide: { lo: 780, hi: 580, cur: 1 } },
  { cove: 'pool', name: 'Moon Pool', tint: '#8fd0c4', tide: { lo: 760, hi: 570, cur: 1 } },
  { cove: 'gut', name: 'Thunder Gut', tint: '#b7b4cf', tide: { lo: 770, hi: 560, cur: 1 } },
];

/** Level number → the find it introduces. */
export const UNLOCKS = { 3: 'skimmer', 5: 'coconut', 9: 'urchin', 12: 'starfish', 15: 'limpet', 22: 'whelk', 26: 'clam', 33: 'gull', 42: 'puffer', 46: 'eel', 62: 'fish', 66: 'castle' };

export const NAMES = ['Pip', 'Gritty', 'Salty Sue', 'Clawdia', 'Mr. Pinch', 'Shelly', 'Bubbles', 'Dune', 'Kelpie', 'Snips', 'Marina', 'Old Flint', 'Coral', 'Nudge', 'Tango', 'Brack', 'Sprat', 'Wink'];
const SHELLS = ['can', 'cup', 'turban', 'moon'];
const BOSSES = [
  ['Barnaby', 'can', 'Moved into your shell. Says it was empty.', {}],
  ['Duchess Brine', 'cup', 'Told the whole reef you walk forwards. Mends 4 a turn.', { regen: 4 }],
  ['Old Scuttle', 'turban', 'Still angry about the sandwich. Thick shell.', { armor: 0.8 }],
  ['Lady Limpet', 'cup', 'Never lets go of anything. Mends 6 a turn.', { regen: 6 }],
  ['Captain Nip', 'moon', 'Skips stones for a living.', {}],
  ['Baron Barnacle', 'turban', 'Has not moved since spring. Very thick shell.', { armor: 0.7 }],
  ['Madame Murk', 'cup', 'Knows what you did at low tide. Mends 4 a turn.', { regen: 4 }],
  ['Iron Greta', 'can', 'Her tin is rated for deep water.', { armor: 0.72 }],
  ['Admiral Riptide', 'moon', 'Commands a fleet of one.', {}],
  ['Queen Undertow', 'turban', 'Claims the tide works for her. Thick shell, mends 3 a turn.', { armor: 0.8, regen: 3 }],
];

function make(n) {
  const w = Math.floor((n - 1) / 20), p = ((n - 1) % 20) + 1, world = WORLDS[w], t = (n - 1) / 99, r = rng(n * 7919 + 13);
  const boss = p % 10 === 0, smash = [4, 8, 14, 18].includes(p), hard = p === 7 || p === 16, easy = p === 1 || p === 11;
  const guard = smash && (p === 8 || p === 18);
  const unlocked = Object.keys(UNLOCKS).filter((k) => k <= n).map((k) => UNLOCKS[k]);

  const tide = { ...world.tide };
  let tag = null;
  if (p === 5) { tide.lo = tide.hi = Math.max(tide.hi, 620); tag = 'Spring tide: the water stays high'; }
  if (p === 13) { tide.hi = tide.lo; tag = 'Ebb: the water stays low'; }
  if (p === 17) { tide.rip = true; tag = 'Rip current: full strength every turn'; }

  let foe = null;
  if (!smash || guard) {
    const [name, shell, line, perks] = boss ? BOSSES[n / 10 - 1] : [NAMES[(n * 7) % NAMES.length], SHELLS[(n * 3) % 4], null, {}];
    foe = {
      name, shell, line, ...perks,
      hp: Math.round(((45 + 75 * t) * (boss ? 1.35 : hard ? 1.15 : 1)) / 5) * 5,
      cpu: clamp(0.08 + 0.62 * t + (hard ? 0.1 : 0) + (boss ? 0.08 : 0) - (easy ? 0.1 : 0), 0.05, 0.85),
      atk: (0.55 + 0.33 * t) * (boss ? 0.68 : guard ? 0.7 : 1), size: boss ? 1.4 : 1, rage: boss,
    };
  }

  const x0 = 230 + (r() - 0.5) * 80, x1 = n <= 2 ? 950 : n <= 5 ? 1150 : 1370 + (r() - 0.5) * 100;
  const targets = [];
  let throws;
  if (smash) {
    // Targets stand in pairs, close enough that one good throw (or a keg) takes both.
    const count = 3 + w + (p > 10 ? 1 : 0), pairs = Math.ceil(count / 2), span = guard ? 660 : 880;
    const cx = Array.from({ length: pairs }, (_, k) => 560 + (k + 0.5) * (span / pairs) + (r() - 0.5) * 60 - 31);
    for (let i = 0; i < count; i++)
      targets.push({ x: Math.round(cx[i >> 1] + (i % 2) * 62), kind: n > 60 && i === 0 ? 'chest' : n > 20 && i % 4 === 1 ? 'keg' : 'auto' });
    throws = Math.ceil(count * 0.75) + 2 + (guard ? 1 : 0) + (n > 60 ? 2 : 0);
  } else {
    throws = Math.ceil(foe.hp / (foe.armor || 1) / (13 + 5 * t)) + (boss ? 4 : hard ? 1 : 2);
  }

  return {
    n, world: w, cove: world.cove, seed: n * 7919 + 13,
    goal: smash ? 'smash' : 'duel', kind: boss ? 'boss' : smash ? 'smash' : hard ? 'hard' : 'duel',
    throws, star: [Math.max(1, Math.ceil(throws * 0.2)), Math.max(2, Math.ceil(throws * 0.4))],
    tide, tag, unlock: UNLOCKS[n] || null,
    pool: UNLOCKS[n] ? [UNLOCKS[n]] : unlocked, foePool: unlocked.filter((k) => k !== 'castle'),
    spawn: foe ? [x0, x1] : [x0], targets, foe,
  };
}

export const LEVELS = Array.from({ length: 100 }, (_, i) => make(i + 1));

export const levelPlayers = (L, shell, cpu = null) => [{ name: 'You', shell, hp: 100, cpu }, ...(L.foe ? [L.foe] : [])];

export function goalText(L) {
  if (L.goal === 'duel') return `Crack ${L.foe.name}’s shell in ${L.throws} throws.`;
  return `Smash all ${L.targets.length} targets in ${L.throws} throws${L.foe ? `, while ${L.foe.name} throws back` : ''}.`;
}
