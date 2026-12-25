import { rng, clamp, lerp, smooth } from './util.js';
import { Terrain } from './terrain.js';
import { World, REACH, DT } from './world.js';
import { HAND_ITEMS, ITEMS, BLOCKS } from './items.js';
import { plan } from './ai.js';

export const LOW = 760, HIGH = 560; // widest tide range, in world units
const STORM_ROUND = 12;
const TIDE_TIME = 0.6;        // seconds the water takes to move between turns
const COMBO = 4;              // break this many things with one throw to win the throw back

/**
 * Turns, hands and tides. Phases: aim, flight, settle, tide, over.
 * players: [{ name, shell, hp, cpu }] where cpu is a skill 0..1, or null for a person.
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
      const x = level ? level.spawn[i] : (i ? 1370 : 230) + (this.random() - 0.5) * 110;
      return {
        x, y: terrain.at(x), vx: 0, vy: 0, air: false, hp: p.hp, max: p.hp, shell: p.shell, energy: 0, angle: i ? 130 : 50, power: 60,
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
    this.pools = players.map((p, i) => (level ? (i ? level.foePool : level.pool) : HAND_ITEMS).filter((k) => p.cpu === null || k !== 'castle'));
    this.swing = this.random() * 6.28;
    this.tides = [];
    this.hands = players.map((p, i) => this.deal(i));
    if (level?.unlock && !this.hands[0].includes(level.unlock)) this.hands[0][1] = level.unlock; // a new find is always in your first hand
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

  deal(i) {
    const hand = ['pebble'];
    while (hand.length < 4) {
      const k = this.wash(i, hand);
      if (!k) break;
      hand.push(k);
    }
    return hand;
  }

  /**
   * Pick what the tide washes up next: weighted, never a duplicate of what is held,
   * and not the find just thrown (`was`) unless the pool has nothing else.
   */
  wash(i, held, was) {
    const ok = this.pools[i].filter((k) => !held.includes(k) || k === was);
    const pool = ok.length > 1 ? ok.filter((k) => k !== was) : ok;
    if (!pool.length) return null;
    let n = this.random() * pool.reduce((s, k) => s + ITEMS[k].weight, 0);
    return pool.find((k) => (n -= ITEMS[k].weight) < 0) ?? pool[0];
  }

  get me() { return this.world.crabs[this.active]; }
  get kind() { return this.hands[this.active][this.picked[this.active]]; }
  get round() { return Math.floor(Math.max(0, this.turn) / 2) + 1; }
  get human() { return this.phase === 'aim' && this.players[this.active].cpu === null; }

  beginTurn() {
    const crabs = this.world.crabs;
    this.turn++;
    const next = (this.active + 1) % crabs.length;
    if (!this.level || crabs[next].hp > 0) this.active = next; // a beaten guard sits out
    this.world.current = this.tide(this.turn).cur;
    const c = this.me;
    c.energy = REACH * (c.shell === 'can' ? 1.6 : 1);
    const mend = Math.min((c.shell === 'cup' ? 3 : 0) + c.regen, c.max - c.hp);
    if (mend > 0) {
      c.hp += mend;
      this.world.emit('heal', { who: this.active, n: mend, x: c.x, y: c.y });
    }
    if (!this.level && this.round >= STORM_ROUND) {
      this.world.hurt(this.active, 6);
      if (this.checkOver()) return;
    }
    this.phase = 'aim';
    this.time = 0;
    this.plan = null;
    this.world.emit('turn', { who: this.active, storm: !this.level && this.round === STORM_ROUND });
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
    if (slot > 0) {
      const k = this.wash(i, hand, kind);
      if (k) hand[slot] = k; else hand.splice(slot, 1);
      this.picked[i] = 0;
    }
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
    w.step(dt);
    if (this.phase === 'flight' && !w.busy) { this.phase = 'settle'; this.time = 0; }
    else if (this.phase === 'settle' && this.time > 0.35 && (w.still || this.time > 4)) {
      const s = this.stats[this.active], n = w.dealt[1 - this.active] || 0;
      s.dealt += n;
      s.best = Math.max(s.best, n);
      if (this.level && this.active === 0 && !this.free && w.broke >= COMBO) { // a big combo wins the throw back
        this.throwsLeft++;
        w.emit('combo', { n: w.broke });
      }
      if (this.checkOver()) return;
      if (this.free) { this.free = false; this.phase = 'aim'; this.time = 0; return; } // after a Tremor
      if (this.again && this.active === 0) { // Second wind: same crab, same tide
        this.again = false; this.bonus = true;
        this.phase = 'aim'; this.time = 0; this.plan = null;
        w.emit('turn', { who: 0, bonus: true });
        return;
      }
      this.phase = 'tide';
      this.time = 0;
      this.fromWater = w.water;
      w.emit('tide', { up: this.tide(this.turn + 1).y < w.water });
    } else if (this.phase === 'tide') {
      w.water = lerp(this.fromWater, this.tide(this.turn + 1).y, smooth(this.time / TIDE_TIME));
      if (this.time >= TIDE_TIME) this.beginTurn();
    }
  }

  stepCpu(dt) {
    const i = this.active, c = this.me, p0 = this.players[i];
    if (this.time < 0.3 || c.air) return;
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
