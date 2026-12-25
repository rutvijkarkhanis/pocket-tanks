import { ITEMS } from './items.js';
import { clamp, gauss } from './util.js';
import { DT } from './world.js';

/**
 * Play one throw out on a clone and say how good it was for player i.
 * prize: score squatters knocked out instead of damage to the other crab.
 * full: let blocks fall, to see collapses. Much slower, so used only on the best ideas.
 */
export function rate(world, i, kind, angle, power, prize = false, full = false) {
  const w = world.clone(full);
  w.throwItem(i, kind, angle, power);
  for (let n = 0; n < 900 && (w.busy || w.restless); n++) w.step(DT);
  let score = -w.dealt[i] * 1.3 - (w.crabs[i].hp <= 0 ? 500 : 0);
  if (prize) return score + w.kos * 40 + w.tdealt * 1.5 + w.broke * 4 + Math.max(0, 6 - w.tnear / 40);
  const foe = 1 - i;
  if (w.crabs[foe]) score += w.dealt[foe] + (w.crabs[foe].hp <= 0 ? 60 : 0) + Math.max(0, 6 - w.nearest[foe] / 40);
  return score;
}

function search(world, i, kinds, da, dp, prize) {
  const goal = prize ? world.blocks.find((b) => b.goal) : world.crabs[1 - i];
  const right = !goal || goal.x > world.crabs[i].x, found = [];
  for (const kind of kinds)
    for (let e = 4; e <= 84; e += da)
      for (let power = 28; power <= 100; power += dp) {
        const angle = right ? e : 180 - e;
        found.push({ kind, angle, power, score: rate(world, i, kind, angle, power, prize) });
      }
  return found.sort((a, b) => b.score - a.score);
}

/**
 * Choose a throw. skill 0..1 sets how shaky the claw is and how often the
 * crab settles for something other than its best idea.
 */
export function plan(world, i, hand, skill, random, prize = false) {
  const me = world.crabs[i];
  const kinds = [...new Set(hand)].filter((k) => !ITEMS[k].self && k !== 'castle');
  let from = world, moveTo = null, found = search(world, i, kinds, 7, 8, prize);

  // Nothing good from here: see whether a short walk opens up a shot.
  if (found[0].score < 9 && me.energy > 20) {
    for (const f of [-0.95, -0.5, 0.5, 0.95]) {
      const w = world.clone(), c = w.crabs[i];
      const dir = Math.sign(f), goal = me.energy * Math.abs(f);
      for (let went = 0; went < goal;) { const d = w.scuttle(i, dir); if (!d) break; went += d; }
      const alt = search(w, i, ['pebble'], 9, 12, prize);
      if (alt[0].score > found[0].score + 2) { found = alt; from = w; moveTo = c.x; }
    }
    if (moveTo !== null) found = search(from, i, kinds, 7, 8, prize);
  }

  if (prize) { // look again at the best ideas, this time letting the fort fall down
    found = found.slice(0, 14);
    for (const f of found) f.score = rate(from, i, f.kind, f.angle, f.power, true, true);
    found.sort((a, b) => b.score - a.score);
  }
  let best = found[skill < 0.6 && random() > skill + 0.3 ? Math.min(found.length - 1, 1 + ((random() * 12) | 0)) : 0];
  for (const [da, dp] of prize ? [[2.5, 3]] : [[2.5, 3], [1, 1.2]])
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      const angle = clamp(best.angle + x * da, 0, 180), power = clamp(best.power + y * dp, 10, 100);
      const score = rate(from, i, best.kind, angle, power, prize, prize);
      if (score > best.score) best = { kind: best.kind, angle, power, score };
    }

  if (hand.includes('limpet') && me.hp < me.max * 0.6 && best.score < 24)
    return { kind: 'limpet', angle: me.angle, power: me.power, moveTo: null };

  const shake = 1 - skill;
  return {
    kind: best.kind,
    angle: clamp(best.angle + gauss(random) * shake * 6, 0, 180),
    power: clamp(best.power + gauss(random) * shake * 7, 10, 100),
    moveTo,
  };
}
