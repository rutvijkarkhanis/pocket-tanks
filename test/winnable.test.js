import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../js/surge.js';
import { surgeBot } from '../tools/bot.js';
import { fighter } from '../js/characters.js';
import { LEVELS, levelPlayers } from '../js/levels.js';

// A strong bot plays the first, a middle and the last level of each kind. The full sweep is tools/balance.js.
for (const n of [1, 3, 4, 10, 48, 60, 89, 98, 99, 100])
  test(`level ${n} can be won`, () => {
    const L = LEVELS[n - 1];
    for (let k = 0; k < 4; k++) {
      const g = newGame({ cove: L.cove, seed: L.seed, level: L, players: levelPlayers(L, fighter('pip', null, { cpu: L.goal === 'surge' ? null : 0.95, helpers: ['clawdia', 'wink'] })) });
      for (let i = 0; i < k * 3; i++) g.random();
      const bot = g.surge && surgeBot(g, 0.95, k + 1);
      let steps = 0;
      while (g.phase !== 'over' && steps++ < 60 * 60 * 30) { bot && bot(1 / 60); g.step(); g.world.events.length = 0; }
      if (g.winner === 0) return;
    }
    assert.fail(`a strong bot lost level ${n} four times`);
  });
