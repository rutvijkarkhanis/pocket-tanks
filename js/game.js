import { rng, clamp, lerp, smooth } from './util.js';
import { Terrain } from './terrain.js';
import { World, REACH, DT } from './world.js';
import { HAND_ITEMS, ITEMS } from './items.js';
import { plan } from './ai.js';

export const LOW = 760, HIGH = 560; // tide range in world units
const STORM_ROUND = 12;

/**
 * Turns, hands and tides. Phases: aim, flight, settle, tide, over.
 * players: [{ name, shell, hp, cpu }] where cpu is a skill 0..1, or null for a person.
 */
export class Game {
  constructor({ cove, seed, players }) {
    this.random = rng(seed);
    this.cove = cove;
    this.players = players;
    const terrain = Terrain.make(cove, seed);
    const crabs = players.map((p, i) => {
      const x = (i ? 1370 : 230) + (this.random() - 0.5) * 110;
      return { x, y: terrain.at(x), vx: 0, vy: 0, air: false, hp: p.hp, max: p.hp, shell: p.shell, energy: 0, angle: i ? 130 : 50, power: 60 };
    });
    this.world = new World(terrain, crabs);
    this.swing = this.random() * 6.28;
    this.tides = [];
    this.hands = players.map((p, i) => this.deal(i));
    this.picked = [0, 0];
    this.stats = players.map(() => ({ dealt: 0, best: 0, skips: 0 }));
    this.turn = -1;
    this.active = 1 - (this.random() < 0.5 ? 0 : 1);
    this.winner = null;
    this.phase = 'tide';
    this.time = 1.2;
    this.world.water = this.fromWater = this.tide(0).y;
  }

  /** The tide on turn n. The next few are shown to players, so they never change once made. */
  tide(n) {
    while (this.tides.length <= n) {
      const k = this.tides.length, wave = Math.sin(this.swing + k * 0.85);
      const y = lerp(LOW, HIGH, clamp(0.5 + wave * 0.5 + (this.random() - 0.5) * 0.25, 0, 1));
      const cur = Math.round((this.random() * 2 - 1) * 3) / 3;
      this.tides.push({ y, cur: cur || 0 });
    }
    return this.tides[n];
  }

  deal(i) {
    const hand = ['pebble'];
    while (hand.length < 4) hand.push(this.wash(i, hand));
    return hand;
  }

  /** Pick what the tide washes up next: weighted, and never a duplicate of what is held. */
  wash(i, held) {
    const pool = HAND_ITEMS.filter((k) => !held.includes(k) && !(this.players[i].cpu !== null && k === 'castle'));
    let n = this.random() * pool.reduce((s, k) => s + ITEMS[k].weight, 0);
    return pool.find((k) => (n -= ITEMS[k].weight) < 0) ?? pool[0];
  }

  get me() { return this.world.crabs[this.active]; }
  get kind() { return this.hands[this.active][this.picked[this.active]]; }
  get round() { return Math.floor(Math.max(0, this.turn) / 2) + 1; }
  get human() { return this.phase === 'aim' && this.players[this.active].cpu === null; }

  beginTurn() {
    this.turn++;
    this.active = 1 - this.active;
    this.world.current = this.tide(this.turn).cur;
    const c = this.me;
    c.energy = REACH * (c.shell === 'can' ? 1.6 : 1);
    if (c.shell === 'cup' && c.hp < c.max) {
      const n = Math.min(3, c.max - c.hp);
      c.hp += n;
      this.world.emit('heal', { who: this.active, n, x: c.x, y: c.y });
    }
    if (this.round >= STORM_ROUND) {
      this.world.hurt(this.active, 6);
      if (this.checkOver()) return;
    }
    this.phase = 'aim';
    this.time = 0;
    this.plan = null;
    this.world.emit('turn', { who: this.active, storm: this.round === STORM_ROUND });
  }

  throwNow() {
    if (this.phase !== 'aim') return;
    const i = this.active, slot = this.picked[i], kind = this.kind;
    this.world.throwItem(i, kind, this.me.angle, this.me.power);
    this.thrown = kind;
    if (slot > 0) { this.hands[i][slot] = this.wash(i, this.hands[i]); this.picked[i] = 0; }
    this.phase = 'flight';
    this.time = 0;
  }

  checkOver() {
    const [a, b] = this.world.crabs;
    if (a.hp > 0 && b.hp > 0) return false;
    this.winner = a.hp > 0 ? 0 : b.hp > 0 ? 1 : -1;
    this.phase = 'over';
    this.time = 0;
    this.world.emit('over', { winner: this.winner });
    return true;
  }

  step(dt = DT) {
    this.time += dt;
    const w = this.world;
    if (this.phase === 'aim' && this.players[this.active].cpu !== null) this.stepCpu(dt);
    w.step(dt);
    if (this.phase === 'flight' && !w.busy) { this.phase = 'settle'; this.time = 0; }
    else if (this.phase === 'settle' && this.time > 0.7 && (w.still || this.time > 5)) {
      const s = this.stats[this.active], n = w.dealt[1 - this.active];
      s.dealt += n;
      s.best = Math.max(s.best, n);
      if (this.checkOver()) return;
      this.phase = 'tide';
      this.time = 0;
      this.fromWater = w.water;
      w.emit('tide', { up: this.tide(this.turn + 1).y < w.water });
    } else if (this.phase === 'tide') {
      w.water = lerp(this.fromWater, this.tide(this.turn + 1).y, smooth(this.time / 1.2));
      if (this.time >= 1.2) this.beginTurn();
    }
  }

  stepCpu(dt) {
    const i = this.active, c = this.me;
    if (this.time < 0.7 || c.air) return;
    if (!this.plan) {
      this.plan = plan(this.world, i, this.hands[i], this.players[i].cpu, this.random);
      this.planAt = this.time;
    }
    const p = this.plan;
    if (p.moveTo !== null) {
      const d = p.moveTo - c.x;
      if (Math.abs(d) > 2 && this.world.scuttle(i, Math.sign(d), dt)) { this.planAt = this.time; return; }
      p.moveTo = null;
    }
    this.picked[i] = this.hands[i].indexOf(p.kind);
    const k = 1 - Math.exp(-6 * dt);
    c.angle += (p.angle - c.angle) * k;
    c.power += (p.power - c.power) * k;
    if (this.time - this.planAt > 1.3) { c.angle = p.angle; c.power = p.power; this.throwNow(); }
  }
}
