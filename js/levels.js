// The campaign: 100 levels in five worlds of 20, built from rules rather than typed out.
// Most levels are raids: squatter crabs sit in forts of wood, stone and glass, and you
// have a few throws to knock them all out while they throw back. Levels 5 and 15 of each
// world are duels with a hired rival, and every tenth level is a boss.
// Each world repeats one rhythm, so players learn what comes next:
//   1 breather · 5 duel · 7 hard · 10 mid boss · 11 breather · 15 duel · 16 hard · 20 world boss
// New weapons arrive one at a time, each on a level that hands it to you.
import { clamp, rng } from './util.js';
import { FOES, hired } from './characters.js';

export const WORLDS = [
  { cove: 'bar', name: 'Morning Bar', tint: '#ffd9b8', tide: { lo: 760, hi: 660, cur: 0.4 } },
  { cove: 'shelf', name: 'Noon Shelf', tint: '#b6ecf2', tide: { lo: 770, hi: 640, cur: 0.7 } },
  { cove: 'reach', name: 'Ember Reach', tint: '#ffb38a', tide: { lo: 780, hi: 630, cur: 1 } },
  { cove: 'pool', name: 'Moon Pool', tint: '#8fd0c4', tide: { lo: 770, hi: 620, cur: 1 } },
  { cove: 'gut', name: 'Thunder Gut', tint: '#b7b4cf', tide: { lo: 780, hi: 610, cur: 1 } },
];

/** Level number → the weapon it introduces. Sandcastles are for battles only. */
export const UNLOCKS = { 3: 'coconut', 5: 'urchin', 8: 'limpet', 9: 'starfish', 12: 'whelk', 16: 'skimmer', 22: 'clam', 24: 'anchor', 26: 'gull', 32: 'puffer', 36: 'jelly', 42: 'eel', 46: 'fish', 52: 'geyser' };
export const unlockedAt = (n) => Object.keys(UNLOCKS).filter((k) => k <= n).map((k) => UNLOCKS[k]);

export const NAMES = ['Pip', 'Gritty', 'Salty Sue', 'Clawdia', 'Mr. Pinch', 'Shelly', 'Bubbles', 'Dune', 'Kelpie', 'Snips', 'Marina', 'Old Flint', 'Coral', 'Nudge', 'Tango', 'Brack', 'Sprat', 'Wink'];
// Fort plans. Each piece is [kind, x from the middle, height of its base, width, height].
// A squatter is ['crab', x, base]; the builder gives it a size.
const PLANS = {
  tower: (m, k) => [...Array.from({ length: k }, (_, i) => [m, 0, i * 38, 38, 38]), ['crab', 0, k * 38]],
  hut: (m, k, roof) => Array.from({ length: k }, (_, f) => {
    const w = 38 - f * 5, b = f * 64;
    return [[m, -w, b, 14, 52], [m, w, b, 14, 52], ['crab', 0, b], [roof, 0, b + 52, w * 2 + 30, 12]];
  }).flat(),
  pile: (m) => [[m, -40, 0, 38, 38], [m, 0, 0, 38, 38], [m, 40, 0, 38, 38], [m, -20, 38, 38, 38], [m, 20, 38, 38, 38], ['crab', 0, 76]],
  bridge: (m, k) => [[m, -62, 0, 34, 34], [m, -62, 34, 34, 34], [m, 62, 0, 34, 34], [m, 62, 34, 34, 34], [m, 0, 68, 160, 12], ['crab', 0, 80], k > 1 ? ['keg', 0, 0, 26, 34] : ['crab', 0, 0]],
  bunker: () => [['stone', -38, 0, 16, 46], ['stone', 38, 0, 16, 46], ['crab', 0, 0], ['glass', 0, 46, 104, 10]],
};
const WIDTH = { tower: 38, hut: 106, pile: 118, bridge: 160, bunker: 104 };

function make(n) {
  const w = Math.floor((n - 1) / 20), p = ((n - 1) % 20) + 1, world = WORLDS[w], t = (n - 1) / 99, r = rng(n * 7919 + 13);
  const boss = p % 10 === 0, hard = p === 7 || p === 16, easy = p === 1 || p === 11, duel = p === 5 || p === 15;
  const unlocked = unlockedAt(n);

  const tide = { ...world.tide };
  let tag = null;
  if (p === 5) { tide.lo = tide.hi; tag = 'Spring tide: the water stays high'; }
  if (p === 13) { tide.hi = tide.lo; tag = 'Ebb: the water stays low'; }
  if (p === 17) { tide.rip = true; tag = 'Rip current: full strength every turn'; }

  const px = 400 + Math.round((r() - 0.5) * 40), blocks = [];
  const add = (cx, piece) => {
    const [kind, dx, b, pw, ph] = piece;
    if (kind !== 'crab') return blocks.push({ kind, x: cx + dx, b, w: pw, h: ph });
    const big = n > 40 && r() < 0.25;
    blocks.push({ kind, x: cx + dx, b, w: big ? 42 : 34, h: big ? 36 : 30, hp: big ? 30 : 12, big, shell: ['can', 'cup', 'turban', 'moon'][(r() * 4) | 0] });
  };

  let foe = null, throws, right;
  if (boss) {
    const bx = px + 560;
    foe = {
      ...FOES[n / 10 - 1], boss: n / 10 - 1, size: 1.4, rage: true,
      hp: Math.round(((45 + 75 * t) * 1.35) / 5) * 5,
      cpu: clamp(0.16 + 0.62 * t, 0.05, 0.85), atk: (0.55 + 0.33 * t) * (n > 60 ? 0.46 : 0.62),
    };
    // A wall in front of the boss, and a keg behind it for anyone who can lob.
    const m = () => (r() < 0.2 + 0.4 * t ? 'stone' : 'wood');
    for (let i = 0; i < 3; i++) add(bx - 96, [m(), 0, i * 34, 34, 34]);
    for (let i = 0; i < 2; i++) add(bx - 132, [m(), 0, i * 34, 34, 34]);
    if (n > 10) add(bx + 78, ['keg', 0, 0, 26, 34]);
    right = bx + 110;
    throws = Math.ceil(foe.hp / (foe.armor || 1) / (13 + 5 * t)) + 4 + (n > 60) * 2;
  } else if (duel) { // a hired rival, one on one, behind a low wall
    const bx = px + 560;
    foe = {
      name: NAMES[(n * 7) % NAMES.length], ...hired(n), line: 'Paid by the hour to be in your way.',
      hp: Math.round((45 + 75 * t) / 5) * 5, cpu: clamp(0.1 + 0.62 * t, 0.1, 0.8), atk: 0.5 + 0.2 * t,
    };
    for (let i = 0; i < 1 + (n > 20); i++) add(bx - 130, ['wood', 0, i * 34, 34, 34]);
    right = bx + 40;
    throws = Math.ceil(foe.hp / (13 + 5 * t)) + 4;
  } else {
    const kinds = ['tower', 'hut', 'pile', 'bridge', 'bunker'].slice(0, n <= 2 ? 1 : n < 6 ? 2 : n < 14 ? 3 : n < 24 ? 4 : 5);
    const count = n <= 3 ? 1 : n <= 30 && !hard ? 2 : 3;
    let x = px + 330 + r() * 50;
    for (let i = 0; i < count; i++) {
      const kind = n === 1 ? 'tower' : n === 2 ? 'hut' : kinds[(r() * kinds.length) | 0];
      const m = r() < 0.18 * w + (hard ? 0.1 : 0) ? 'stone' : r() < 0.25 ? 'glass' : 'wood';
      const k = easy ? 1 : 1 + Math.min(2, (r() * (1.2 + t * 2.4)) | 0);
      const cx = x + WIDTH[kind] / 2;
      for (const piece of PLANS[kind](m, k, r() < 0.3 ? 'glass' : m)) add(cx, piece);
      x += WIDTH[kind];
      if (n > 20 && r() < 0.35) { add(x + 24, ['keg', 0, 0, 26, 34]); x += 40; }
      x += 46;
    }
    right = x - 46;
    const crabs = blocks.filter((b) => b.kind === 'crab').length;
    throws = Math.max(3, Math.ceil(crabs * 0.8) + (hard ? 1 : 2) + (n > 40));
  }
  const left = Math.min(...blocks.map((b) => b.x - b.w / 2));
  for (const b of blocks) b.x = Math.round(b.x);

  return {
    n, world: w, cove: world.cove, seed: n * 7919 + 13,
    goal: foe ? 'duel' : 'raid', kind: boss ? 'boss' : duel ? 'duel' : hard ? 'hard' : 'raid',
    throws, star: [1, Math.max(2, Math.ceil(throws * 0.4))],
    tide, tag, unlock: UNLOCKS[n] || null,
    pool: unlocked,
    counter: foe || n < 3 ? null : { n: n < 30 || easy ? 1 : n < 70 ? 2 : 3, dmg: Math.round(16 + 12 * t) }, // squatters who throw back each turn
    spawn: foe ? [px, px + 560] : [px], foe, blocks,
    count: blocks.filter((b) => b.kind === 'crab').length,
    pad: [left - 60, right + 60],          // the sandbank the fort stands on
    frame: [px - 200, right + 110],        // what the camera must show
  };
}

export const LEVELS = Array.from({ length: 100 }, (_, i) => make(i + 1));

/** me: a fighter from characters.js. */
export const levelPlayers = (L, me) => [me, ...(L.foe ? [L.foe] : [])];

export function goalText(L) {
  if (L.goal === 'duel') return `Crack ${L.foe.name}’s shell in ${L.throws} throws.`;
  return L.count === 1 ? `Knock out the squatter in ${L.throws} throws.` : `Knock out all ${L.count} squatters in ${L.throws} throws.`;
}
