// The campaign: 100 levels in five worlds of 20, built from rules rather than typed out.
// Every five levels are a stage with one theme (see stages.js). Three kinds of level alternate:
//   raids    squatters sit in forts, you have a few throws and a clock, and they throw back
//   surges   real time: they come up the beach in three tides, the last one a mob
//   duels    one on one with a hired rival, or a boss every tenth level
// Each world repeats one rhythm, so players learn what comes next:
//   1 2 raid · 3 surge · 4 hard · 5 duel | 6 raid · 7 surge · 8 raid · 9 hard surge · 10 boss
//   11 12 raid · 13 surge · 14 hard · 15 duel | 16 raid · 17 surge · 18 hard · 19 hard surge · 20 boss
import { clamp, rng } from './util.js';
import { FOES, hired } from './characters.js';
import { STAGES, WALKERS } from './stages.js';

export const WORLDS = [
  { cove: 'bar', name: 'Morning Bar', tint: '#ffd9b8', tide: { lo: 760, hi: 660, cur: 0.4 } },
  { cove: 'shelf', name: 'Noon Shelf', tint: '#b6ecf2', tide: { lo: 770, hi: 640, cur: 0.7 } },
  { cove: 'reach', name: 'Ember Reach', tint: '#ffb38a', tide: { lo: 780, hi: 630, cur: 1 } },
  { cove: 'pool', name: 'Moon Pool', tint: '#8fd0c4', tide: { lo: 770, hi: 620, cur: 1 } },
  { cove: 'gut', name: 'Thunder Gut', tint: '#b7b4cf', tide: { lo: 780, hi: 610, cur: 1 } },
];

/** Level number → the weapon it introduces. Sandcastles are for battles only. */
export const UNLOCKS = { 2: 'coconut', 6: 'urchin', 8: 'skimmer', 11: 'starfish', 14: 'limpet', 16: 'whelk', 21: 'anchor', 26: 'gull', 31: 'puffer', 36: 'jelly', 41: 'eel', 46: 'fish', 51: 'geyser', 56: 'clam', 66: 'kelp', 81: 'bottle' };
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

/** Which kinds of squatter have turned up by this stage. */
const arrived = (st) => STAGES.slice(0, st + 1).map((q) => q.foe).filter(Boolean);
/** How much tougher squatters are: a steady climb with a jump at every stage and every world. */
const tough = (n) => { const st = Math.floor((n - 1) / 5); return 1 + 0.16 * Math.sqrt(st) + Math.floor(st / 4) * 0.03; };
/** Some coves are easier to defend than others, so each world sends a crowd to match. */
const CROWD = [1.1, 1.45, 1.05, 0.95, 0.7], PACE = [1, 1.25, 1, 1, 1];

/**
 * The three tides of a surge: lists of { t, type, side } in the order they arrive. The first is a warm-up,
 * the second asks for more, and the last comes in packs.
 */
function tides(n, hard, r) {
  const st = Math.floor((n - 1) / 5), S = STAGES[st], here = arrived(st), out = [], t = (n - 1) / 99;
  const base = (n < 4 ? 5.5 : (9 + 10 * Math.sqrt(t)) * CROWD[Math.floor(st / 4)]) * (hard ? (n > 80 ? 0.96 : 1.15) : 1);
  [0.8, 1.35, 2.3].forEach((f, w) => {
    let left = base * f, at = 0.3;
    const list = [], gap = (n < 4 ? [2.8, 2.2, 1.9] : [2.2, 1.6, 1.3])[w] * (1 - 0.15 * t);
    const put = (type) => { list.push({ t: at, type, side: S.sides && r() < 0.5 ? -1 : 1 }); left -= WALKERS[type].cost; };
    if (S.foe && S.foe !== 'walker' && S.foe !== 'brute' && w === 0) put(S.foe); // meet the new one on its own first
    if (here.includes('brute') && w === 2 && (hard || S.foe === 'brute')) { at = 5; put('brute'); at = 0.6; }
    while (left > 0) {
      const pack = w === 0 ? 1 : w === 1 ? 1 + ((r() * 2) | 0) : 2 + ((r() * (2 + 2 * t)) | 0);
      for (let k = 0; k < pack && left > 0; k++) {
        at += k ? 0.45 : gap * (0.7 + r() * 0.6);
        const pool = here.filter((q) => q !== 'brute' && (w > 0 || q !== 'lobber' || q === S.foe));
        put(S.foe && S.foe !== 'brute' && r() < 0.3 ? S.foe : r() < 0.35 ? 'walker' : pool[(r() * pool.length) | 0]);
      }
    }
    out.push(list.sort((a, b) => a.t - b.t));
  });
  return out;
}

function make(n) {
  const w = Math.floor((n - 1) / 20), p = ((n - 1) % 20) + 1, world = WORLDS[w], t = (n - 1) / 99, r = rng(n * 7919 + 13);
  const stage = Math.floor((n - 1) / 5), S = STAGES[stage];
  const boss = p % 10 === 0, duel = p === 5 || p === 15, surge = [3, 7, 9, 13, 17, 19].includes(p), hard = [4, 9, 14, 18, 19].includes(p), easy = p === 1 || p === 11;
  const unlocked = unlockedAt(n);

  const tide = { ...world.tide };
  let tag = null;
  if (S.tide === 'high') { tide.lo = tide.hi + 10; tag = 'High water'; }
  if (S.tide === 'low') { tide.hi = tide.lo; tag = 'Low water'; }
  if (S.tide === 'rip') { tide.rip = true; tag = 'Rip current'; }
  if (S.dark) tag = tag ? `Dark · ${tag}` : 'Dark';

  const base = {
    n, world: w, stage, cove: world.cove, seed: n * 7919 + 13, hard, dark: !!S.dark, tide, tag, unlock: UNLOCKS[n] || null, pool: unlocked, foe: null,
    clock: n < 4 ? 0 : Math.round(26 - 0.8 * stage), // seconds to throw, in turns
  };
  if (surge) {
    const px = S.sides ? 800 : 360, wall = [];
    // A bit of driftwood to hide behind. They will chew through it.
    for (const d of S.sides ? [-1, 1] : [1]) for (let i = 0; i < 1 + (n > 20); i++) wall.push({ kind: n > 50 ? 'stone' : 'wood', x: px + d * 120, b: i * 32, w: 32, h: 32 });
    const waves = tides(n, hard, r);
    return { ...base, goal: 'surge', kind: 'surge', waves, tough: tough(n), pace: PACE[w], throws: 0, star: [0, 0], counter: null, clock: 0,
      kinds: [...new Set(waves.flat().map((q) => q.type))], count: waves.flat().length,
      spawn: [px], blocks: wall, pad: [px - (S.sides ? 190 : 150), px + 190], frame: S.sides ? [230, 1370] : [px - 160, 1340] };
  }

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
    throws = Math.ceil(foe.hp / (13 + 5 * t)) + 3;
  } else {
    const kinds = ['tower', 'hut', 'pile', 'bridge', 'bunker'].slice(0, n < 6 ? 2 : n < 11 ? 3 : n < 24 ? 4 : 5);
    const count = n <= 2 ? 1 : n <= 24 && !hard ? 2 : 3;
    let x = px + 330 + r() * 50;
    for (let i = 0; i < count; i++) {
      const kind = n === 1 ? 'tower' : n === 2 ? 'hut' : S.plans && r() < 0.7 ? S.plans[(r() * S.plans.length) | 0] : kinds[(r() * kinds.length) | 0];
      const m = r() < 0.65 ? S.mat : ['wood', 'glass', 'stone'][(r() * (n > 20 ? 3 : 2)) | 0];
      const k = easy ? 1 : 1 + Math.min(2, (r() * (1.2 + t * 2.4)) | 0);
      const cx = x + WIDTH[kind] / 2;
      for (const piece of PLANS[kind](m, k, r() < 0.3 ? 'glass' : m)) add(cx, piece);
      x += WIDTH[kind];
      if (n > 20 && r() < (S.kegs ? 0.75 : 0.3)) { add(x + 24, ['keg', 0, 0, 26, 34]); x += 40; }
      x += 46;
    }
    right = x - 46;
    const crabs = blocks.filter((b) => b.kind === 'crab').length;
    throws = Math.max(3, Math.ceil(crabs * 0.72) + (hard ? 1 : 2) + (n > 40));
  }
  const left = Math.min(...blocks.map((b) => b.x - b.w / 2));
  for (const b of blocks) b.x = Math.round(b.x);

  return {
    ...base, goal: foe ? 'duel' : 'raid', kind: boss ? 'boss' : duel ? 'duel' : 'raid',
    throws, star: [1, Math.max(2, Math.ceil(throws * 0.4))],
    counter: foe || n < 4 ? null : { n: n < 30 || easy ? 1 : n < 70 ? 2 : 3, dmg: Math.round(16 + 12 * t) }, // squatters who throw back each turn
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
  if (L.goal === 'surge') return 'Hold the beach through three tides.';
  if (L.goal === 'duel') return `Crack ${L.foe.name}’s shell in ${L.throws} throws.`;
  return L.count === 1 ? `Knock out the squatter in ${L.throws} throws.` : `Knock out all ${L.count} squatters in ${L.throws} throws.`;
}
