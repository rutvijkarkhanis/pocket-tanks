import test from 'node:test';
import assert from 'node:assert/strict';
import { Terrain, COVES } from '../js/terrain.js';
import { World } from '../js/world.js';
import { Game } from '../js/game.js';
import { ITEMS } from '../js/items.js';
import { rate } from '../js/ai.js';

const crab = (x, y, extra = {}) => ({ x, y, vx: 0, vy: 0, air: false, hp: 100, max: 100, shell: 'can', energy: 130, angle: 45, power: 60, ...extra });
const flat = (y) => new Terrain(new Float32Array(801).fill(y), new Float32Array(801).fill(880));
const run = (w) => { let n = 0; while (w.busy && n++ < 2000) w.step(); assert.ok(!w.busy, 'throw never ended'); };

test('slumping moves sand without creating or losing any', () => {
  const t = Terrain.make('bar', 7);
  t.pile(500, 80, 90);
  const sum = () => t.sand.reduce((a, b) => a + b, 0), before = sum();
  let n = 0;
  while (t.slump() && n++ < 5000);
  assert.ok(n < 5000, 'sand never settled');
  assert.ok(Math.abs(sum() - before) < 5);
});

test('blasts never dig into rock', () => {
  const t = Terrain.make('pool', 3);
  for (let x = 0; x <= 1600; x += 40) t.carve(x, t.at(x), 90);
  t.sand.forEach((y, i) => assert.ok(y <= t.rock[i] + 0.01));
});

test('flat throws skip off water and gain damage, steep ones sink', () => {
  const make = () => { const w = new World(flat(800), [crab(100, 600), crab(1500, 800)]); w.lite = true; w.water = 640; return w; };
  const a = make(); a.lite = false; a.crabs[0].air = false; a.throwItem(0, 'skimmer', 5, 100);
  run(a);
  assert.ok(a.events.filter((e) => e.type === 'skip').length >= 2);
  const b = make(); b.lite = false; b.throwItem(0, 'skimmer', 75, 60);
  run(b);
  assert.equal(b.events.filter((e) => e.type === 'skip').length, 0);
});

test('the current bends things under water only', () => {
  const land = (water, current) => {
    const w = new World(flat(800), [crab(300, 500), crab(1500, 800)]);
    w.lite = true; w.water = water; w.current = current;
    w.throwItem(0, 'pebble', 80, 50);
    let x; while (w.busy) { x = w.shots[0].x; w.step(); }
    return x;
  };
  assert.ok(land(560, 1) > land(560, -1) + 40);
  assert.equal(land(850, 1), land(850, -1));
});

test('the eel only shocks crabs standing in water', () => {
  for (const [water, hit] of [[700, true], [790, false]]) {
    const w = new World(flat(800), [crab(200, 780), crab(900, hit ? 800 : 780)]);
    w.lite = true; w.water = water;
    w.shots.push({ kind: 'eel', owner: 0, x: 1080, y: 760, vx: 0, vy: 50, age: 1, skips: 0, mode: 'fly', fuse: Infinity, wet: hit });
    run(w);
    assert.equal(w.dealt[1] > 0, hit);
  }
});

test('every item ends, from every cove', () => {
  for (const cove in COVES) for (const kind in ITEMS) for (const angle of [10, 45, 80, 130]) {
    const g = new Game({ cove, seed: 5, players: [0, 1].map(() => ({ name: 'x', shell: 'cup', hp: 100, cpu: 0.5 })) });
    const n = rate(g.world, 0, kind, angle, 70);
    assert.ok(Number.isFinite(n));
    g.world.throwItem(0, kind, angle, 70);
    run(g.world);
  }
});

test('planning on a clone leaves the real match untouched', () => {
  const g = new Game({ cove: 'bar', seed: 9, players: [0, 1].map(() => ({ name: 'x', shell: 'moon', hp: 100, cpu: 1 })) });
  const before = JSON.stringify([g.world.crabs, [...g.world.terrain.sand]]);
  rate(g.world, 0, 'whelk', 45, 60);
  assert.equal(JSON.stringify([g.world.crabs, [...g.world.terrain.sand]]), before);
});

test('CPU matches finish in every cove, and the stronger crab usually wins', () => {
  let strong = 0, games = 0, turns = 0;
  for (const cove in COVES) for (let seed = 1; seed <= 6; seed++) {
    const g = new Game({ cove, seed: seed * 31, players: [
      { name: 'weak', shell: 'can', hp: 100, cpu: 0.3 }, { name: 'strong', shell: 'can', hp: 100, cpu: 0.95 }] });
    let n = 0;
    while (g.phase !== 'over' && n++ < 60 * 60 * 20) { g.step(); g.world.events.length = 0; }
    assert.equal(g.phase, 'over', `${cove}/${seed} never finished`);
    games++; turns += g.turn + 1; if (g.winner === 1) strong++;
  }
  console.log(`strong won ${strong}/${games}, ${(turns / games).toFixed(1)} turns on average`);
  assert.ok(strong / games > 0.65);
});
