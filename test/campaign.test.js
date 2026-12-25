import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { LEVELS, UNLOCKS, levelPlayers } from '../js/levels.js';
import { ITEMS, HAND_ITEMS } from '../js/items.js';

const start = (n, cpu = null) => { const L = LEVELS[n - 1]; return new Game({ cove: L.cove, seed: L.seed, level: L, players: levelPlayers(L, 'can', cpu) }); };
const until = (g, done, max = 60 * 60 * 5) => { let n = 0; while (!done() && n++ < max) { g.step(); g.world.events.length = 0; } assert.ok(done(), 'never got there'); };
const lob = (g, power = 10, angle = 120) => { g.me.angle = angle; g.me.power = power; g.throwNow(); }; // a harmless toss behind you

test('all 100 levels are well formed', () => {
  assert.equal(LEVELS.length, 100);
  assert.deepEqual(Object.values(UNLOCKS).sort(), [...HAND_ITEMS].sort(), 'every find is unlocked somewhere');
  for (const L of LEVELS) {
    const g = start(L.n);
    assert.ok(L.throws >= 3 && L.star[1] < L.throws, `level ${L.n} stars`);
    assert.ok(L.goal === 'duel' ? g.world.crabs.length === 2 : g.total >= 3, `level ${L.n} goal`);
    for (const k of g.hands[0]) assert.ok(ITEMS[k], `level ${L.n} hand`);
    if (L.unlock) assert.ok(g.hands[0].includes(L.unlock), `level ${L.n} hands you its new find`);
    for (const t of g.world.targets) assert.ok(Math.abs(t.x - L.spawn[0]) > 200, `level ${L.n} target too close`);
    assert.equal(L.kind === 'boss', L.n % 10 === 0);
  }
});

test('the player always throws first, and a level is the same every time', () => {
  const a = start(37), b = start(37);
  until(a, () => a.phase === 'aim'); until(b, () => b.phase === 'aim');
  assert.equal(a.active, 0);
  assert.deepEqual([...a.world.terrain.sand], [...b.world.terrain.sand]);
  assert.deepEqual(a.hands, b.hands);
});

test('running out of throws loses, and carrying on gives three more', () => {
  const g = start(4); // targets, no rival
  for (let i = 0; i < LEVELS[3].throws; i++) { until(g, () => g.phase === 'aim'); lob(g); until(g, () => g.phase !== 'flight' && g.phase !== 'settle'); }
  assert.equal(g.phase, 'over');
  assert.deepEqual([g.winner, g.reason], [1, 'throws']);
  g.resume();
  until(g, () => g.phase === 'aim');
  assert.deepEqual([g.throwsLeft, g.active, g.continued], [3, 0, 1]);
});

test('a cracked shell loses, a revive restores half, and a continued win earns one star', () => {
  const g = start(1);
  until(g, () => g.phase === 'aim');
  g.world.crabs[0].hp = 1; lob(g, 12, 90); // straight up, onto your own head
  until(g, () => g.phase === 'over');
  assert.equal(g.reason, 'ko');
  g.resume();
  assert.equal(g.world.crabs[0].hp, 50);
  until(g, () => g.phase === 'aim');
  g.world.crabs[1].hp = 0; g.world.crabs[0].hp = 100; lob(g, 100);
  until(g, () => g.phase === 'over');
  assert.deepEqual([g.winner, g.stars()], [0, 1]);
});

test('boosters: bubble blocks one hit, power hits harder, second wind is a free throw', () => {
  const g = start(2);
  until(g, () => g.phase === 'aim');
  assert.ok(g.use('bubble')); assert.ok(!g.use('bubble'));
  g.world.hurt(0, 30); assert.equal(g.world.crabs[0].hp, 100);
  g.world.hurt(0, 30); assert.ok(g.world.crabs[0].hp < 100);

  const hit = (amp) => { const w = g.world.clone(), f = w.crabs[1]; w.amp = amp; w.blast({ kind: 'pebble', owner: 0, skips: 0 }, f.x, f.y - 20); return w.dealt[1]; };
  assert.ok(hit(1.6) > hit(1) * 1.4);

  g.use('again');
  const before = g.throwsLeft;
  lob(g); until(g, () => g.phase === 'aim');
  assert.deepEqual([g.active, g.throwsLeft, g.bonus], [0, before - 1, true]);
  lob(g); until(g, () => g.phase === 'aim' || g.phase === 'over');
  assert.equal(g.throwsLeft, before - 1, 'the second throw is free');
});

test('kegs blow up their neighbours, and buoys ride the tide', () => {
  const g = start(24), w = g.world;
  const keg = w.targets.find((t) => t.kind === 'keg');
  assert.ok(keg, 'level 24 has a keg');
  const n = w.targets.length;
  w.crack(keg, 99, 0);
  assert.ok(w.targets.length < n - 1, 'the blast took a neighbour too');
  const h = start(4), buoy = h.world.targets.find((t) => t.kind === 'buoy');
  if (buoy) { h.world.water = 400; h.world.step(); assert.equal(buoy.y, 406); }
});
