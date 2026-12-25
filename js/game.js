import { rng, clamp, lerp, smooth } from './util.js';
import { Terrain } from './terrain.js';
import { World, REACH, DT } from './world.js';
import { HAND_ITEMS, ITEMS, BLOCKS } from './items.js';
import { plan } from './ai.js';

export const LOW = 760, HIGH = 560; // widest tide range, in world units
const STORM_ROUND = 12;
const TIDE_TIME = 0.6;        // seconds the water takes to move between turns
export const PICKS = 3;        // weapons you choose before a match
const COMBO = 4;              // break this many things with one throw to win the throw back

/**
 * Turns, hands and tides. Phases: aim, flight, settle, tide, over.
 * players: [{ name, shell, perk, sig, picks, hp, cpu, remote }] where cpu is a skill 0..1, or null for a
 *        person; remote marks a person on another phone, whose throws arrive through main.js.
 * level: a campaign level from levels.js. Player 0 then has a throw limit and a goal;
 *        without one it is a plain duel to the last shell.
 */
export class Game {
  constructor({ cove, seed, players, level = null }) {
    this.random = rng(seed);
    this.cove = cove;
    this.players = players;
    this.level = level;
    const terrain = Terrain.make(cove, seed, !!level);
    this.tideRule = level?.tide || { lo: LOW, hi: HIGH, cur: 1 };
    let ground = 0;
    if (level) { // sandbanks for the fort and the player, so neither starts under water
      ground = terrain.flatten(level.pad[0], level.pad[1], this.tideRule.hi - 14);
      terrain.flatten(level.spawn[0] - 55, level.spawn[0] + 55, this.tideRule.hi - 12);
      terrain.settle();
    }
    const crabs = players.map((p, i) => {
      const x = level ? level.spawn[i] : (i ? 1260 : 340) + (this.random() - 0.5) * 110;
      return {
        x, y: terrain.at(x), vx: 0, vy: 0, air: false, hp: p.hp, max: p.hp, shell: p.shell, perk: p.perk || p.shell, hat: p.hat, color: p.color ?? i, sting: 0, energy: 0, angle: i ? 130 : 50, power: 60,
        size: p.size || 1, atk: p.atk ?? 1, armor: p.armor ?? 1, regen: p.regen || 0,
      };
    });
    this.world = new World(terrain, crabs);
    this.world.blocks = (level?.blocks || []).map((b) => ({
      kind: b.kind, x: b.x, y: ground - b.b - b.h / 2, w: b.w, h: b.h, vx: 0, vy: 0, calm: 0, sleep: false,
      hp: b.hp || BLOCKS[b.kind].hp, max: b.hp || BLOCKS[b.kind].hp, goal: b.kind === 'crab', big: b.big, shell: b.shell,
    }));
    this.total = this.world.left;
    this.goal = level?.goal || 'duel';
    this.throwsLeft = level ? level.throws : Infinity;
    this.continued = 0;
    this.spy = this.amp = this.again = this.bonus = this.free = false; // boosters in play
    this.net = players.some((p) => p.remote);
    this.synced = true;       // online: both phones agree on how the last throw ended
    this.threats = [];        // raids: where squatters will throw after this turn, [{ from, x }]
    this.countering = false;
    this.limit = players[0].cpu === null && level?.clock || 0; // seconds to throw before the turn is lost, or 0 for no clock
    this.helpers = (level && players[0].helpers || []).map((id, i) => ({ id, charge: 1, toss: 1.5 + i * 1.7 }));
    this.swing = this.random() * 6.28;
    this.tides = [];
    this.hands = players.map((p, i) => this.arm(p, i));
    this.ammo = this.hands.map((h) => Object.fromEntries(h.map((k) => [k, ITEMS[k].ammo ?? Infinity])));
    this.picked = players.map(() => 0);
    this.stats = players.map(() => ({ dealt: 0, best: 0, skips: 0 }));
    this.turn = -1;
    this.active = level ? crabs.length - 1 : 1 - (this.random() < 0.5 ? 0 : 1);
    this.winner = null;
    this.reason = null;
    this.phase = 'tide';
    this.time = TIDE_TIME;
    this.world.water = this.fromWater = this.tide(0).y;
  }

  /** The tide on turn n. The next few are shown to players, so they never change once made. */
  tide(n) {
    const T = this.tideRule;
    while (this.tides.length <= n) {
      const k = this.tides.length, wave = Math.sin(this.swing + k * 0.85);
      const y = lerp(T.lo, T.hi, clamp(0.5 + wave * 0.5 + (this.random() - 0.5) * 0.25, 0, 1));
      const c = this.random() * 2 - 1;
      const cur = T.rip ? (c < 0 ? -1 : 1) : (Math.round(c * 3) / 3) * T.cur;
      this.tides.push({ y, cur: cur || 0 });
    }
    return this.tides[n];
  }

  /** What a player carries: endless pebbles, their signature weapon, and three more. */
  arm(p, i) {
    const L = this.level, pool = (L ? L.pool : HAND_ITEMS).filter((k) => k !== p.sig && (p.cpu === null || k !== 'castle'));
    const picks = [];
    if (!i && L?.unlock && L.unlock !== p.sig) picks.push(L.unlock); // a new find is always in your hand
    for (const k of p.picks || []) if (HAND_ITEMS.includes(k) && k !== p.sig && !picks.includes(k) && picks.length < PICKS) picks.push(k);
    if (!p.picks) while (picks.length < PICKS && pool.some((k) => !picks.includes(k))) {
      const rest = pool.filter((k) => !picks.includes(k));
      picks.push(rest[(this.random() * rest.length) | 0]);
    }
    return ['pebble', ...(p.sig ? [p.sig] : []), ...picks];
  }

  get me() { return this.world.crabs[this.active]; }
  get kind() { return this.hands[this.active][this.picked[this.active]]; }
  get round() { return Math.floor(Math.max(0, this.turn) / 2) + 1; }
  get human() { const p = this.players[this.active]; return this.phase === 'aim' && p.cpu === null && !p.remote; }

  beginTurn() {
    const crabs = this.world.crabs;
    this.turn++;
    const next = (this.active + 1) % crabs.length;
    if (!this.level || crabs[next].hp > 0) this.active = next; // a beaten guard sits out
    this.world.current = this.tide(this.turn).cur;
    const c = this.me;
    c.energy = c.held ? 0 : REACH * (c.perk === 'can' ? 1.6 : 1);
    c.held = false;
    const mend = Math.min((c.perk === 'cup' ? 3 : 0) + c.regen, c.max - c.hp);
    if (mend > 0) {
      c.hp += mend;
      this.world.emit('heal', { who: this.active, n: mend, x: c.x, y: c.y });
    }
    if (c.sting > 0) {
      c.sting--;
      this.world.hurt(this.active, 8);
      if (this.checkOver()) return;
    }
    if (!this.level && this.round >= STORM_ROUND) {
      this.world.hurt(this.active, 6);
      if (this.checkOver()) return;
    }
    this.phase = 'aim';
    this.time = 0;
    this.plan = null;
    this.wander = null;
    if (this.muzzled && this.active) { this.muzzled = false; this.world.emit('slow', { who: this.active, whistle: true }); return this.ebb(); } // Marina's whistle
    if (this.level?.counter) this.menace();
    this.world.emit('turn', { who: this.active, storm: !this.level && this.round === STORM_ROUND });
  }

  /**
   * Squatters pick where they will throw once you have had your turn. The spots are shown,
   * so you can walk clear, or knock out the thrower and stop the throw altogether.
   */
  menace() {
    const { n, dmg } = this.level.counter, crabs = this.world.blocks.filter((b) => b.goal), x = this.world.crabs[0].x;
    const side = this.random() < 0.5 ? -1 : 1;
    this.threats = [];
    while (this.threats.length < n && crabs.length) {
      const from = crabs.splice((this.random() * crabs.length) | 0, 1)[0];
      this.threats.push({ from, x: clamp(x + [0, side * 95, -side * 170][this.threats.length], 40, 1560), dmg });
    }
  }

  /** Can this squatter still make the throw it was planning? */
  armed(t) { return this.world.blocks.includes(t.from) && !t.from.held; }

  /** Where helper i stands. */
  helperX(i) { return Math.max(30, this.level.spawn[0] - 66 - i * 48); }

  /**
   * Call on a crew member. In a turn each can be called once a level and it costs no throw;
   * in a surge they recharge. Returns false if they are not ready.
   */
  assist(i) {
    const h = this.helpers[i], w = this.world;
    if (!h || h.charge < 1 || this.phase !== 'aim' || this.active !== 0) return false;
    const near = w.targets(), live = this.surge, me = w.crabs[0];
    h.charge = 0; h.threw = this.time;
    if (!live) w.tally();
    w.amp = 1; w.thrower = 0;
    w.emit('assist', { who: h.id, i });
    if (h.id === 'pip') for (let k = 0; k < (live ? 7 : 3) && near.length; k++) w.lob('pebble', this.helperX(i) + k * 6, near[k % near.length]);
    else if (h.id === 'marina') {
      w.shove(0, live ? 330 : 150, 2);
      this.threats = [];
      if (!live && w.crabs[1]) this.muzzled = true;
    } else if (h.id === 'flint') near.slice(0, live ? 4 : 2).forEach((t, k) => w.pending.push({ t: 0.15 + k * 0.2, kind: 'anchor', owner: 0, x: t.x, y: t.y - 420, vx: 0, vy: 60 }));
    else if (h.id === 'clawdia') { const n = Math.min(35, me.max - me.hp); me.hp += n; w.emit('heal', { who: 0, n: Math.round(n), x: me.x, y: me.y }); }
    else if (h.id === 'tango') { if (live) this.rush = 5; else this.again = true; }
    else for (const t of near) w.strike(t, live ? 16 : t.o.goal ? 8 : 16);
    if (!live) { this.free = true; this.phase = 'flight'; this.time = 0; }
    return true;
  }

  /** The clock ran out: you keep the throw, but they do not wait for you. */
  stall() {
    this.world.tally();
    this.world.emit('slow', { who: 0 });
    this.stalled = true;
    this.phase = 'settle'; this.time = 0;
  }

  /** Is this booster switched on right now? */
  has(k) { return k === 'power' ? this.amp : k === 'again' ? this.again || this.bonus : k === 'spy' ? this.spy : false; }

  /** Switch a booster on for player 0. Returns false if it already is. */
  use(k) {
    if (this.has(k)) return false;
    if (k === 'quake') { // happens at once, then the turn carries on
      this.world.quake();
      this.free = true; this.phase = 'settle'; this.time = 0;
    } else if (k === 'power') this.amp = true;
    else if (k === 'again') this.again = true;
    else this.spy = true;
    return true;
  }

  throwNow() {
    if (this.phase !== 'aim') return;
    const i = this.active, slot = this.picked[i], kind = this.kind, hand = this.hands[i];
    this.world.throwItem(i, kind, this.me.angle, this.me.power, i === 0 && this.amp ? 1.6 : 1);
    this.thrown = kind;
    if (i === 0) {
      this.amp = this.spy = false;
      if (this.bonus) this.bonus = false; else this.throwsLeft--;
    }
    if (--this.ammo[i][kind] <= 0) { hand.splice(slot, 1); this.picked[i] = 0; }
    this.synced = !this.net;
    this.phase = 'flight';
    this.time = 0;
  }

  /** Who has won, if anyone: { winner, reason } or null. */
  verdict() {
    const [a, b] = this.world.crabs;
    if (!this.level) return a.hp > 0 && b.hp > 0 ? null : { winner: a.hp > 0 ? 0 : b.hp > 0 ? 1 : -1 };
    if (a.hp <= 0) return { winner: 1, reason: 'ko' };
    if (this.goal === 'raid' ? !this.world.left : b.hp <= 0) return { winner: 0 };
    if (this.throwsLeft <= 0 && !this.again) return { winner: 1, reason: 'throws' };
    return null;
  }

  checkOver() {
    const v = this.verdict();
    if (!v) return false;
    this.winner = v.winner;
    this.reason = v.reason || null;
    this.phase = 'over';
    this.time = 0;
    this.world.emit('over', { winner: this.winner });
    return true;
  }

  /** Carry on after a lost level: three more throws, or half a shell back. */
  resume() {
    const c = this.world.crabs[0];
    if (this.reason === 'ko') c.hp = Math.ceil(c.max / 2); else this.throwsLeft += 3;
    this.continued++;
    this.winner = this.reason = null;
    this.active = this.world.crabs.length - 1; // so the player throws next
    this.phase = 'tide';
    this.time = 0;
    this.fromWater = this.world.water;
  }

  /** Stars for a won level: more throws to spare, more stars. A continue caps it at one. */
  stars() {
    if (!this.level || this.winner !== 0) return 0;
    if (this.continued) return 1;
    const [two, three] = this.level.star;
    return 1 + (this.throwsLeft >= two) + (this.throwsLeft >= three);
  }

  step(dt = DT) {
    this.time += dt;
    const w = this.world;
    if (this.phase === 'aim' && this.players[this.active].cpu !== null) this.stepCpu(dt);
    else if (this.limit && this.active === 0 && this.phase === 'aim' && this.time > this.limit) this.stall();
    w.step(dt);
    if (this.phase === 'flight' && !w.busy) { this.phase = 'settle'; this.time = 0; }
    else if (this.phase === 'settle' && this.time > 0.35 && (w.still || this.time > 4)) {
      if (!this.synced) { // whoever threw has the last word on how it ended
        if (!this.players[this.active].remote) this.outbox = this.snapshot();
        else if (this.inbox?.turn === this.turn) { this.restore(this.inbox); this.inbox = null; }
        else return;
        this.synced = true;
      }
      if (this.countering) { // the squatters have had their say
        this.countering = false;
        if (this.checkOver()) return;
        return this.ebb();
      }
      const s = this.stats[this.active], n = w.dealt[1 - this.active] || 0;
      s.dealt += n;
      s.best = Math.max(s.best, n);
      if (this.level && this.active === 0 && !this.free && w.broke >= COMBO) { // a big combo wins the throw back
        this.throwsLeft++;
        w.emit('combo', { n: w.broke });
      }
      if (this.checkOver()) return;
      if (this.free) { this.free = false; this.phase = 'aim'; this.time = 0; return; } // after a Tremor
      const slow = this.stalled; this.stalled = false;
      if (this.again && this.active === 0 && !slow) { // Second wind: same crab, same tide
        this.again = false; this.bonus = true;
        this.phase = 'aim'; this.time = 0; this.plan = null;
        w.emit('turn', { who: 0, bonus: true });
        return;
      }
      const live = this.threats.filter((t) => this.armed(t));
      for (const b of w.blocks) b.held = false;
      this.threats = [];
      if (live.length) {
        w.tally();
        for (const t of live) w.snipe(t.from, t.x, t.dmg);
        w.emit('counter', { n: live.length });
        this.countering = true;
        this.phase = 'flight'; this.time = 0;
        return;
      }
      this.ebb();
    } else if (this.phase === 'tide') {
      w.water = lerp(this.fromWater, this.tide(this.turn + 1).y, smooth(this.time / TIDE_TIME));
      if (this.time >= TIDE_TIME) this.beginTurn();
    }
  }

  /** The turn is done: let the water move. */
  ebb() {
    this.phase = 'tide';
    this.time = 0;
    this.fromWater = this.world.water;
    this.world.emit('tide', { up: this.tide(this.turn + 1).y < this.world.water });
  }

  /** What the other phone needs to end up with the same beach. */
  snapshot() {
    const w = this.world;
    return { turn: this.turn, sand: Array.from(w.terrain.sand, (y) => Math.round(y * 10)), crabs: w.crabs.map((c) => [c.x, c.y, c.hp, c.sting]), dealt: [...w.dealt] };
  }
  restore(s) {
    const w = this.world, ok = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
    if (!ok(s.sand, w.terrain.sand.length) || !ok(s.dealt, 2) || s.crabs?.length !== 2 || !s.crabs.every((c) => ok(c, 4))) return;
    s.sand.forEach((y, i) => (w.terrain.sand[i] = Math.min(y / 10, w.terrain.rock[i])));
    w.terrain.moving = true;
    w.crabs.forEach((c, i) => { const [x, y, hp, sting] = s.crabs[i]; Object.assign(c, { x: clamp(x, 34, 1566), y, hp: clamp(hp, 0, c.max), sting, vx: 0, vy: 0, air: false }); });
    w.dealt = s.dealt;
  }

  stepCpu(dt) {
    const i = this.active, c = this.me, p0 = this.players[i];
    if (this.time < 0.3 || c.air) return;
    if (this.wander === null) { // rivals keep moving; a crab in a squatter's sights steps out of them
      const near = this.threats.find((t) => Math.abs(t.x - c.x) < 78), other = this.threats.find((t) => t !== near);
      this.wander = near ? Math.sign(c.x - near.x || (other ? near.x - other.x : 1)) * 85 : i && this.random() < 0.7 ? (this.random() < 0.5 ? -1 : 1) * (45 + this.random() * 70) : 0;
    }
    if (this.wander) {
      const d = this.world.scuttle(i, Math.sign(this.wander), dt);
      this.wander = d && Math.abs(this.wander) > d ? this.wander - Math.sign(this.wander) * d : 0;
      return;
    }
    if (!this.plan) {
      const skill = p0.cpu + (p0.rage && c.hp < c.max / 2 ? 0.15 : 0);
      this.plan = plan(this.world, i, this.hands[i], skill, this.random, i === 0 && this.goal === 'raid');
      this.planAt = this.time;
    }
    const p = this.plan;
    if (p.moveTo !== null) {
      const d = p.moveTo - c.x;
      if (Math.abs(d) > 2 && this.world.scuttle(i, Math.sign(d), dt)) { this.planAt = this.time; return; }
      p.moveTo = null;
    }
    this.picked[i] = Math.max(0, this.hands[i].indexOf(p.kind));
    const k = 1 - Math.exp(-10 * dt);
    c.angle += (p.angle - c.angle) * k;
    c.power += (p.power - c.power) * k;
    if (this.time - this.planAt > 0.7) { c.angle = p.angle; c.power = p.power; this.throwNow(); }
  }
}
