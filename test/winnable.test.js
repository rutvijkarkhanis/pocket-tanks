import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { fighter } from '../js/characters.js';
import { LEVELS, levelPlayers } from '../js/levels.js';

// A strong bot plays the first, a middle and the last level of each kind. The full sweep is tools/balance.js.
for (const n of [1, 4, 10, 47, 60, 97, 100])
  test(`level ${n} can be won`, () => {
    const L = LEVELS[n - 1];
    for (let k = 0; k < 4; k++) {
      const g = new Game({ cove: L.cove, seed: L.seed, level: L, players: levelPlayers(L, fighter('pip', null, { cpu: 0.95 })) });
      for (let i = 0; i < k * 3; i++) g.random();
      let steps = 0;
      while (g.phase !== 'over' && steps++ < 60 * 60 * 30) { g.step(); g.world.events.length = 0; }
      if (g.winner === 0) return;
    }
    assert.fail(`a strong bot lost level ${n} four times`);
  });
