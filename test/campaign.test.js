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
  for (const k of Object.values(UNLOCKS)) assert.ok(HAND_ITEMS.includes(k), `${k} is a find`);
  for (const L of LEVELS) {
    const g = start(L.n);
    assert.ok(L.throws >= 3 && L.star[1] < L.throws, `level ${L.n} stars`);
    assert.ok(L.goal === 'duel' ? g.world.crabs.length === 2 : g.total >= 1 && g.total === L.count, `level ${L.n} goal`);
    for (const k of g.hands[0]) assert.ok(ITEMS[k], `level ${L.n} hand`);
    if (L.unlock) assert.ok(g.hands[0].includes(L.unlock), `level ${L.n} hands you its new find`);
    for (const b of g.world.blocks) {
      assert.ok(Math.abs(b.x - L.spawn[0]) > 200 && b.x < 1580, `level ${L.n} block out of place`);
      assert.ok(b.y + b.h / 2 < L.tide.hi + 1 || b.kind !== 'crab', `level ${L.n} squatter starts under water`);
    }
    // Forts must stand until something hits them.
    const was = g.world.blocks.map((b) => [b.x, b.y]);
    for (let i = 0; i < 120; i++) g.world.step();
    assert.equal(g.world.blocks.length, was.length, `level ${L.n} fort breaks by itself`);
    g.world.blocks.forEach((b, i) => assert.ok(Math.abs(b.x - was[i][0]) < 1 && Math.abs(b.y - was[i][1]) < 1, `level ${L.n} fort sags`));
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
  const g = start(4); // a raid, no rival
  for (let i = 0; i < LEVELS[3].throws; i++) { until(g, () => g.phase === 'aim'); lob(g); until(g, () => g.phase !== 'flight' && g.phase !== 'settle'); }
  assert.equal(g.phase, 'over');
  assert.deepEqual([g.winner, g.reason], [1, 'throws']);
  g.resume();
  until(g, () => g.phase === 'aim');
  assert.deepEqual([g.throwsLeft, g.active, g.continued], [3, 0, 1]);
});

test('a cracked shell loses, a revive restores half, and a continued win earns one star', () => {
  const g = start(10);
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

test('boosters: power hits harder, second wind is a free throw, tremor costs no throw', () => {
  const g = start(10);
  until(g, () => g.phase === 'aim');
  const hit = (amp) => { const w = g.world.clone(), f = w.crabs[1]; w.amp = amp; w.blast({ kind: 'pebble', owner: 0, skips: 0 }, f.x, f.y - 20); return w.dealt[1]; };
  assert.ok(hit(1.6) > hit(1) * 1.4);

  g.use('again');
  const before = g.throwsLeft;
  lob(g); until(g, () => g.phase === 'aim');
  assert.deepEqual([g.active, g.throwsLeft, g.bonus], [0, before - 1, true]);
  lob(g); until(g, () => g.phase === 'aim' || g.phase === 'over');
  assert.equal(g.throwsLeft, before - 1, 'the second throw is free');

  const r = start(6), hp = r.world.blocks.map((b) => b.hp), throws = r.throwsLeft;
  until(r, () => r.phase === 'aim');
  r.use('quake');
  until(r, () => r.phase === 'aim');
  assert.ok(r.world.blocks.some((b, i) => b.hp < hp[i]), 'the tremor chips blocks');
  assert.deepEqual([r.throwsLeft, r.active], [throws, 0]);
});

test('forts fall: take out the bottom and the squatter on top comes down with it', () => {
  const g = start(1), w = g.world; // one wooden tower with a squatter on top
  const crab = w.blocks.find((b) => b.goal), base = w.blocks.filter((b) => !b.goal).sort((a, b) => b.y - a.y)[0];
  const y = crab.y;
  w.crack(base, 999);
  until(g, () => w.still);
  assert.ok(crab.y > y + 20 || crab.hp <= 0, 'the squatter fell');
});

test('falling stone crushes what it lands on, and kegs take their neighbours with them', () => {
  const g = start(1), w = g.world, ground = w.terrain.at(900);
  w.blocks = [
    { kind: 'crab', x: 900, y: ground - 15, w: 34, h: 30, vx: 0, vy: 0, hp: 12, max: 12, goal: true },
    { kind: 'stone', x: 900, y: ground - 300, w: 38, h: 38, vx: 0, vy: 0, hp: 60, max: 60 },
  ];
  until(g, () => w.still);
  assert.equal(w.left, 0, 'crushed');

  w.blocks = [
    { kind: 'keg', x: 900, y: w.terrain.at(900) - 17, w: 26, h: 34, vx: 0, vy: 0, hp: 8, max: 8 },
    { kind: 'crab', x: 940, y: w.terrain.at(940) - 15, w: 34, h: 30, vx: 0, vy: 0, hp: 12, max: 12, goal: true },
  ];
  w.crack(w.blocks[0], 99);
  assert.equal(w.left, 0, 'the blast took the squatter too');
});

test('breaking four things with one throw wins the throw back', () => {
  const g = start(1), w = g.world;
  until(g, () => g.phase === 'aim');
  const n = g.throwsLeft, x = w.crabs[0].x - 300, y = w.terrain.at(x);
  for (let i = 0; i < 4; i++) w.blocks.push({ kind: 'glass', x: x + i * 5, y: y - 210 - i * 30, w: 20, h: 20, vx: 0, vy: 0, hp: 1, max: 1 });
  let combo = false;
  lob(g, 10, 90);
  for (let i = 0; i < 4000 && g.phase !== 'aim' && g.phase !== 'over'; i++) { g.step(); combo ||= w.events.some((e) => e.type === 'combo'); w.events.length = 0; }
  assert.ok(combo, 'combo called');
  assert.equal(g.throwsLeft, n);
});
