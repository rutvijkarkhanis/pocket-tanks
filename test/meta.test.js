import test from 'node:test';
import assert from 'node:assert/strict';
import * as meta from '../js/meta.js';
import { LEVELS } from '../js/levels.js';

const { save } = meta;
const T = Date.UTC(2026, 11, 23, 12); // a Wednesday

test('a fresh save, and a damaged one, both load safely', () => {
  meta.load(null);
  assert.deepEqual([save.level, save.hearts, save.pearls], [1, 5, 150]);
  meta.load({ level: 'x', hearts: 99, pearls: NaN, crab: 'marina', picks: ['clam', 'clam', 'nonsense', 7], stars: { 3: 2, 4: 9 }, boosts: { spy: 7, power: 'no' } });
  assert.deepEqual([save.level, save.hearts, save.pearls, save.crab, save.picks], [1, 5, 150, 'marina', ['clam']]);
  assert.deepEqual([save.stars, save.boosts.spy, save.boosts.power], [{ 3: 2 }, 7, 1]);
  meta.load({ shell: 'turban', muted: true }); // a save from before there were characters
  assert.deepEqual([save.crab, save.muted, save.level], ['marina', true, 1]);
  meta.load({ crab: 'wink' });
  assert.equal(save.crab, 'pip', 'nobody joins before their level is beaten');
  meta.load({ crab: 'wink', stars: { 60: 1 } });
  assert.equal(save.crab, 'wink');
});

test('hearts are lost on a loss and grow back one at a time', () => {
  meta.load(null);
  meta.loseLevel(LEVELS[0], 'ko', T);
  meta.loseLevel(LEVELS[0], 'ko', T + 60e3);
  assert.equal(meta.hearts(T + 60e3).n, 3);
  assert.equal(meta.hearts(T + meta.REGEN - 1).n, 3);
  assert.deepEqual(meta.hearts(T + meta.REGEN), { n: 4, next: meta.REGEN });
  assert.equal(meta.hearts(T + meta.REGEN * 9).n, 5);
  for (let i = 0; i < 9; i++) meta.loseLevel(LEVELS[0], 'ko', T + meta.REGEN * 9);
  assert.equal(save.hearts, 0);
  assert.ok(meta.refill());
  assert.deepEqual([save.hearts, save.pearls], [5, 150 - meta.PRICE.refill]);
});

test('winning pays once per star, opens chests, and builds the streak', () => {
  meta.load(null);
  const a = meta.winLevel(LEVELS[0], 2, T);
  assert.deepEqual([a.pearls, a.first, save.level, save.streak], [14, true, 2, 1]);
  assert.equal(meta.winLevel(LEVELS[0], 2, T).pearls, 0, 'no pay for the same stars again');
  assert.equal(meta.winLevel(LEVELS[0], 3, T).pearls, 4);
  let chests = 0;
  for (let n = 2; n <= 8; n++) chests += meta.winLevel(LEVELS[n - 1], 3, T).chests.length;
  assert.deepEqual([meta.totalStars(), chests, save.chests], [24, 2, 2]);
  meta.loseLevel(LEVELS[8], 'throws', T);
  assert.equal(save.streak, 0);
  assert.equal(save.level, 9, 'progress is never lost');
});

test('spending never goes below zero, and carrying on costs more each time', () => {
  meta.load({ pearls: 50 });
  assert.equal(meta.spend(60), false);
  assert.equal(save.pearls, 50);
  assert.deepEqual([0, 1, 2, 7].map(meta.carryOnPrice), [60, 100, 160, 160]);
  meta.grant(meta.PACKS[0]);
  assert.deepEqual([save.pearls, save.boosts.spy, save.starter], [550, 4, true]);
});

test('the daily gift is once a day, and a missed day starts over', () => {
  meta.load(null);
  const day = 864e5;
  assert.deepEqual(meta.claimDaily(T), { pearls: 20 });
  assert.equal(meta.claimDaily(T + 3600e3), null);
  assert.deepEqual(meta.claimDaily(T + day), { boost: 'spy' });
  assert.equal(meta.dailyState(T + day * 2).day, 2);
  assert.equal(meta.dailyState(T + day * 3).day, 0);
});

test('the league ranks you, resets weekly and pays last week out once', () => {
  meta.load(null);
  let l = meta.league(T);
  assert.equal(l.rows.length, 20);
  assert.equal(l.rows.at(-1).you, true);
  for (let n = 1; n <= 60; n++) meta.winLevel(LEVELS[n - 1], 3, T);
  l = meta.league(T);
  assert.equal(l.rows[0].you, true);
  const pearls = save.pearls;
  const next = meta.league(T + 7 * 864e5);
  assert.deepEqual(next.ended, { rank: 1, prize: 150 });
  assert.deepEqual([save.pearls, save.league.pts], [pearls + 150, 0]);
  assert.equal(meta.league(T + 7 * 864e5).ended, null);
});
