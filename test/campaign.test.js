import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { Surge, newGame } from '../js/surge.js';
import { STAGES, WALKERS } from '../js/stages.js';
import { surgeBot } from '../tools/bot.js';
import { LEVELS, UNLOCKS, levelPlayers } from '../js/levels.js';
import { fighter, CREW, FOES } from '../js/characters.js';
import { before, after, CHAPTERS } from '../js/story.js';
import { ITEMS, HAND_ITEMS } from '../js/items.js';

const start = (n, cpu = null, helpers = []) => { const L = LEVELS[n - 1]; return newGame({ cove: L.cove, seed: L.seed, level: L, players: levelPlayers(L, fighter('pip', null, { cpu, helpers })) }); };
const until = (g, done, max = 60 * 60 * 5) => { let n = 0; while (!done() && n++ < max) { g.step(); g.world.events.length = 0; } assert.ok(done(), 'never got there'); };
const lob = (g, power = 10, angle = 120) => { g.me.angle = angle; g.me.power = power; g.throwNow(); }; // a harmless toss behind you

test('all 100 levels are well formed', () => {
  assert.equal(LEVELS.length, 100);
  for (const k of Object.values(UNLOCKS)) assert.ok(HAND_ITEMS.includes(k), `${k} is a find`);
  for (const L of LEVELS) {
    const g = start(L.n);
    assert.ok(L.goal === 'surge' || (L.throws >= 3 && L.star[1] < L.throws), `level ${L.n} stars`);
    assert.ok(L.goal === 'surge' ? g instanceof Surge && g.total === L.count : L.goal === 'duel' ? g.world.crabs.length === 2 : g.total >= 1 && g.total === L.count, `level ${L.n} goal`);
    for (const k of g.hands[0]) assert.ok(ITEMS[k], `level ${L.n} hand`);
    if (L.unlock) assert.ok(g.hands[0].includes(L.unlock), `level ${L.n} hands you its new find`);
    for (const b of g.world.blocks) {
      assert.ok(Math.abs(b.x - L.spawn[0]) > (L.goal === 'surge' ? 100 : 200) && b.x < 1580, `level ${L.n} block out of place`);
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
  const a = start(36), b = start(36);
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

test('squatters throw back at the spot they marked, unless you move or stop them', () => {
  const play = (act) => {
    const g = start(6), w = g.world;
    until(g, () => g.phase === 'aim');
    assert.equal(g.threats.length, 1);
    assert.equal(g.threats[0].x, w.crabs[0].x);
    act(g, w);
    w.crabs[0].y = w.terrain.at(w.crabs[0].x);
    const hp = w.crabs[0].hp;
    w.throwItem = () => w.tally(); // a throw that does nothing
    g.throwNow(); until(g, () => g.phase === 'tide');
    return hp - w.crabs[0].hp;
  };
  assert.ok(play(() => {}) > 8, 'standing still hurts');
  assert.equal(play((g, w) => { w.crabs[0].x -= 90; }), 0, 'walking clear does not');
  assert.equal(play((g, w) => { w.blocks = w.blocks.filter((b) => b !== g.threats[0].from); }), 0, 'nor does knocking out the thrower');
});

test('weapons are the ones you picked, and run out', () => {
  const L = LEVELS[59], me = fighter('flint', ['clam', 'whelk', 'gull']);
  const g = new Game({ cove: L.cove, seed: 1, level: L, players: levelPlayers(L, me) });
  assert.deepEqual(g.hands[0], ['pebble', 'anchor', 'clam', 'whelk', 'gull']);
  until(g, () => g.phase === 'aim');
  g.picked[0] = 4; lob(g);
  assert.deepEqual(g.hands[0], ['pebble', 'anchor', 'clam', 'whelk'], 'one gull only');
  assert.equal(g.kind, 'pebble');
});

test('new weapons: anchors gain from the drop, jellyfish sting on, geysers launch', () => {
  const g = start(10), w = g.world, foe = w.crabs[1];
  const drop = (h) => { const c = w.clone(); c.blocks = []; c.throwItem(0, 'pebble', 90, 10); c.shots = []; c.spawn('anchor', 0, foe.x, foe.y - h, 0, 0); for (let i = 0; i < 400 && c.busy; i++) c.step(); return c.dealt[1]; };
  assert.ok(drop(600) > drop(90) + 5);
  w.blast({ kind: 'jelly', owner: 0, skips: 0 }, foe.x, foe.y - 20);
  assert.equal(foe.sting, 3);
  const f = start(2), v = f.world, squat = v.blocks.find((b) => b.goal), y = squat.y;
  v.impact({ kind: 'geyser', owner: 0, x: squat.x, y: v.terrain.at(squat.x) }, false);
  let top = y; for (let i = 0; i < 60; i++) { v.step(); top = Math.min(top, squat.y); }
  assert.ok(top < y - 15 || squat.hp <= 0, 'up it goes');
});

test('the story only uses characters that exist, and is told where it can be reached', () => {
  for (const book of [before, after]) for (const [n, lines] of Object.entries(book)) {
    assert.ok(LEVELS[n - 1]);
    for (const [who, text] of lines) { assert.ok(who === null || CREW[who] || FOES[who], `${who} at ${n}`); assert.ok(text.length < 170, `${n}: ${text}`); }
    // Nobody speaks before they have joined.
    for (const [who] of lines) if (CREW[who]) assert.ok(CREW[who].after <= +n, `${who} speaks at ${n}`);
  }
  for (const c of CHAPTERS) assert.ok(before[c.at], `chapter ${c.title} opens`);
  for (const c of Object.values(CREW)) if (c.after) assert.ok(after[c.after].some(([who, t]) => who === null && t.includes(c.name)), `${c.name} joins`);
});

test('an online battle ends the same on both phones, even if their physics drift apart', () => {
  const make = (me) => new Game({ cove: 'reach', seed: 77, players: [0, 1].map((i) => fighter(i ? 'tango' : 'pip', ['clam', 'urchin', 'jelly'], { remote: i !== me })) });
  const [a, b] = [make(0), make(1)];
  for (let n = 0, busy = 0; n < 200000 && !(a.phase === 'over' && b.phase === 'over'); n++) {
    for (const [g, o] of [[a, b], [b, a]]) {
      g.step(); g.world.events.length = 0;
      if (g.outbox) { o.inbox = JSON.parse(JSON.stringify(g.outbox)); g.outbox = null; }
    }
    if (a.human !== b.human && a.turn === b.turn && a.phase === 'aim' && b.phase === 'aim') {
      const [g, o] = a.human ? [a, b] : [b, a];
      const p = { angle: g.active ? 135 : 45, power: 60 + ((busy++ * 7) % 30) };
      for (const q of [g, o]) { Object.assign(q.me, p); q.picked[q.active] = busy % q.hands[q.active].length; q.throwNow(); }
      o.world.shots.forEach((s) => (s.vx *= 1.002)); // the other phone's maths is a touch off
    }
  }
  assert.equal(a.phase, 'over'); assert.equal(b.phase, 'over');
  assert.equal(a.winner, b.winner);
  assert.deepEqual(a.world.crabs.map((c) => c.hp), b.world.crabs.map((c) => c.hp));
});

test('twenty stages, each with its own theme, weapon and squatter in time for it', () => {
  assert.equal(STAGES.length, 20);
  assert.equal(new Set(STAGES.map((s) => s.name)).size, 20);
  const met = new Set();
  for (const L of LEVELS) {
    const S = STAGES[L.stage];
    if (L.goal !== 'surge') continue;
    for (const k of L.kinds) assert.ok(WALKERS[k] && STAGES.slice(0, L.stage + 1).some((q) => q.foe === k), `${k} is too early in level ${L.n}`);
    L.kinds.forEach((k) => met.add(k));
    if (S.foe) assert.ok(LEVELS.some((q) => q.stage === L.stage && q.kinds?.includes(S.foe)), `${S.name} shows its ${S.foe}`);
    assert.equal(L.waves.length, 3);
    assert.ok(L.waves[2].length > L.waves[0].length, `level ${L.n} ends in a crowd`);
    assert.ok(S.sides ? L.waves.flat().some((q) => q.side < 0) : L.waves.flat().every((q) => q.side > 0));
  }
  assert.equal(met.size, Object.keys(WALKERS).length);
});

test('surges: doing nothing loses, playing wins, and a revive clears some room', () => {
  const run = (g, bot) => { let n = 0; while (g.phase !== 'over' && n++ < 60 * 300) { bot?.(1 / 60); g.step(); g.world.events.length = 0; } return g; };
  const idle = run(start(7));
  assert.deepEqual([idle.winner, idle.reason], [1, 'ko']);
  const near = Math.min(...idle.world.walkers.map((q) => Math.abs(q.x - idle.me.x)));
  idle.resume();
  for (let i = 0; i < 60; i++) idle.step();
  assert.ok(idle.phase === 'aim' && Math.min(...idle.world.walkers.map((q) => Math.abs(q.x - idle.me.x))) > near + 50);
  const g = start(7, null, ['marina']);
  run(g, surgeBot(g, 0.8));
  assert.equal(g.winner, 0);
  assert.equal(g.done, g.total);
  assert.ok(g.stars() >= 1);
});

test('surges: weapons recharge, pebbles are always ready, and an early release waits its turn', () => {
  const g = start(7), hand = g.hands[0].length;
  g.picked[0] = 1;
  const kind = g.kind;
  assert.equal(g.throwNow(), true);
  assert.equal(g.kind, 'pebble', 'back to pebbles');
  assert.ok(g.coolOf(kind) > 0.9);
  assert.equal(g.throwNow(), false);
  const before = g.world.shots.length;
  for (let i = 0; i < 40; i++) g.step();
  assert.ok(g.world.shots.length > before || g.reload > 0, 'the waiting throw went');
  for (let i = 0; i < 60 * ITEMS[kind].cd; i++) g.step();
  assert.equal(g.coolOf(kind), 0);
  assert.equal(g.hands[0].length, hand);
});

test('every crew member does what they say, in turns and in a surge', () => {
  const settle = (g, s) => { for (let i = 0; i < 60 * s; i++) { g.step(); g.world.events.length = 0; } };
  for (const id of Object.keys(CREW)) {
    const g = start(46, null, [id]);
    until(g, () => g.phase === 'aim');
    g.me.hp = 40;
    const throws = g.throwsLeft, left = g.world.left, hp = g.world.blocks.reduce((n, b) => n + b.hp, 0), xs = g.world.blocks.map((b) => b.x);
    assert.ok(g.assist(0), id);
    assert.equal(g.assist(0), false, 'once a level');
    until(g, () => g.phase === 'aim' || g.phase === 'over');
    assert.equal(g.throwsLeft, throws, `${id} costs no throw`);
    const w = g.world;
    if (id === 'clawdia') assert.equal(g.me.hp, 75);
    else if (id === 'tango') assert.ok(g.again);
    else if (id === 'marina') { assert.equal(g.threats.length, 0); assert.ok(w.blocks.some((b, i) => Math.abs(b.x - xs[i]) > 1)); }
    else assert.ok(w.left < left || w.blocks.reduce((n, b) => n + b.hp, 0) < hp, `${id} hits something`);

    const s = start(49, null, [id]);
    settle(s, 9);
    s.me.hp = 40; s.picked[0] = 1; s.throwNow();
    const crowd = s.world.walkers.length, health = s.world.walkers.reduce((n, q) => n + q.hp, 0);
    assert.ok(crowd > 1, 'someone to aim at');
    assert.ok(s.assist(0), id);
    if (id === 'clawdia') assert.ok(s.me.hp >= 70);
    else if (id === 'tango') { s.step(); assert.equal(s.coolOf(s.hands[0][1]), 0); }
    else if (id === 'marina') assert.ok(s.world.walkers.every((q) => q.stun > 0));
    else { const names = new Set(s.world.walkers); settle(s, 2); assert.ok([...names].reduce((n, q) => n + Math.max(0, q.hp), 0) < health, `${id} hits the crowd`); }
    assert.ok(s.helpers[0].charge < 0.2);
  }
});

test('the clock: dawdle and they go first, but you keep the throw', () => {
  const g = start(8), throws = g.throwsLeft;
  until(g, () => g.phase === 'aim');
  assert.ok(g.limit > 10 && start(1).limit === 0 && LEVELS[95].clock < LEVELS[5].clock);
  const hp = g.me.hp;
  until(g, () => g.turn === 1 && g.phase === 'aim');
  assert.equal(g.throwsLeft, throws);
  assert.ok(g.me.hp < hp, 'they threw');
});

test('nets stop a squatter throwing back; a storm bottle reaches one under a roof', () => {
  const g = start(6), w = g.world;
  until(g, () => g.phase === 'aim');
  const t = g.threats[0];
  t.from.hp = 99;
  w.blast({ kind: 'kelp', owner: 0, skips: 0 }, t.from.x, t.from.y);
  assert.ok(!g.armed(t));
  const c = start(6).world.clone(true), left = c.left;
  c.impact({ kind: 'bottle', owner: 0, skips: 0, x: 300, y: 300 }, false);
  for (let i = 0; i < 90; i++) c.step();
  assert.ok(c.left < left);
});
