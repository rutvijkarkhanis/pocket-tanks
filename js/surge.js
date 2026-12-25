// Surges: levels in real time. Squatters come up the beach in three tides, each worse than the last,
// and you throw as fast as you can reload. Weapons recharge instead of running out, and your crew
// throws alongside you.
import { Game } from './game.js';
import { REACH, DT } from './world.js';
import { ITEMS } from './items.js';
import { WALKERS } from './stages.js';
import { clamp, lerp, smooth } from './util.js';

export const RELOAD = 0.5;           // seconds between throws
const REST = 3.2;                    // the lull before each tide
const HURRY = 15;                    // the next tide stops waiting for stragglers after this long
const TOSS = 3.4;                    // seconds between a crew member's own throws
const CHARGE = 26;                   // seconds for a crew power to come back; knockouts speed it up

export class Surge extends Game {
  constructor(o) {
    super(o);
    this.wave = -1;
    this.queue = [];
    this.done = 0;
    this.total = this.level.waves.reduce((n, w) => n + w.length, 0);
    this.reload = 0; this.cool = {}; this.rush = 0; this.lob = 0; this.streak = 0; this.streakT = 0; this.queued = false;
    this.world.mild = true;
    this.world.walkers = [];
    this.turn = 0; this.active = 0; this.phase = 'aim'; this.time = 0;
    this.me.energy = REACH;
    this.next();
  }
  get surge() { return true; }
  get human() { return this.phase === 'aim' && this.players[0].cpu === null; }
  /** How much of the surge has been beaten, 0..1. */
  get progress() { return this.done / this.total; }
  armed(t) { return this.world.walkers.includes(t.from) && !(t.from.stun > 0); }
  coolOf(kind) { return kind === 'pebble' ? this.reload / RELOAD : (this.cool[kind] || 0) / ITEMS[kind].cd; }

  next() {
    this.wave++;
    this.clock = this.wave ? -REST : -1; this.idle = 0; this.world.haste = 1;
    this.queue = this.level.waves[this.wave].slice();
    this.fromWater = this.world.water;
    this.world.emit('surge', { n: this.wave, last: this.wave === this.level.waves.length - 1 });
  }

  add({ type, side }) {
    const k = WALKERS[type], w = this.world, [l, r] = this.level.frame, x = side < 0 ? l - 40 : r + 40, hard = this.level.tough;
    const hp = Math.round(k.hp * hard);
    w.walkers.push({ type, walk: true, x, y: w.terrain.at(x) - (k.fly ? 230 : 0), vx: 0, vy: 0, air: false, hp, max: hp, speed: k.speed * (this.level.pace || 1) * (0.9 + this.random() * 0.2), bite: k.bite,
      size: k.size || 1, fly: !!k.fly, dir: -side, chew: 0, lobs: type === 'lobber' ? 2 : 0, stun: 0, sting: 0, aim: 1.5 + this.random() * 2, t: this.random() * 9 });
  }

  throwNow() {
    if (this.phase !== 'aim') return false;
    const kind = this.kind;
    if (this.reload > 0) { this.queued = true; return false; } // let go a moment early: it goes as soon as it can
    if (this.cool[kind] > 0 && !this.rush) return false;
    this.queued = false;
    const w = this.world, { kos, broke } = w; // keep the running count: a throw may land after the next one leaves
    w.throwItem(0, kind, this.me.angle, this.me.power, this.amp ? 1.6 : 1);
    w.kos = kos; w.broke = broke;
    this.amp = false;
    this.reload = this.rush ? 0.2 : RELOAD;
    if (kind !== 'pebble') { this.cool[kind] = this.rush ? 0 : ITEMS[kind].cd; if (!this.rush) this.picked[0] = 0; }
    return true;
  }

  has(k) { return k === 'power' ? this.amp : k === 'again' ? this.rush > 0 : k === 'spy' ? this.spy : false; }
  use(k) {
    if (this.has(k)) return false;
    if (k === 'quake') this.world.quake();
    else if (k === 'power') this.amp = true;
    else if (k === 'again') this.rush = 5;
    else { this.spy = true; this.spyT = 12; }
    return true;
  }

  verdict() {
    if (this.me.hp <= 0) return { winner: 1, reason: 'ko' };
    if (this.wave === this.level.waves.length - 1 && !this.queue.length && !this.world.walkers.length) return { winner: 0 };
    return null;
  }
  /** After a revive: half a shell, and room to breathe. */
  resume() {
    this.me.hp = Math.ceil(this.me.max / 2);
    this.continued++;
    this.winner = this.reason = null;
    this.phase = 'aim'; this.time = 0; this.threats = [];
    this.world.shove(0, 420, 2.5);
    for (const h of this.helpers) h.charge = 1;
  }
  stars() {
    if (this.winner !== 0) return 0;
    if (this.continued) return 1;
    const f = this.me.hp / this.me.max;
    return 1 + (f >= 0.4) + (f >= 0.75);
  }

  step(dt = DT) {
    this.time += dt;
    const w = this.world, c = this.me, T = this.level.waves.length;
    w.step(dt);
    if (this.phase !== 'aim') return;

    // The tide comes in with each wave.
    this.clock += dt;
    const { lo, hi } = this.tideRule, to = lerp(lo, hi, T > 1 ? this.wave / (T - 1) : 1);
    w.water = lerp(this.fromWater, to, smooth(clamp(1 + this.clock / REST, 0, 1)));
    w.current = this.tide(this.wave).cur;
    while (this.queue.length && this.queue[0].t <= this.clock) this.add(this.queue.shift());

    this.reload = Math.max(0, this.reload - dt);
    this.rush = Math.max(0, this.rush - dt);
    for (const k in this.cool) this.cool[k] = this.rush ? 0 : Math.max(0, this.cool[k] - dt);
    if (this.spy && (this.spyT = (this.spyT ?? 12) - dt) <= 0) { this.spy = false; this.spyT = 12; }
    c.energy = Math.min(REACH, c.energy + 45 * dt);
    if (c.perk === 'cup') c.hp = Math.min(c.max, c.hp + 0.5 * dt);
    if (this.queued && !this.reload) this.throwNow();

    // Knockouts: quick ones in a row build a streak, and every one charges the crew.
    if (w.kos) {
      this.done += w.kos; this.streak += w.kos; this.streakT = 1.6;
      for (const h of this.helpers) h.charge = Math.min(1, h.charge + 0.035 * w.kos);
      if (this.streak >= 3) w.emit('streak', { n: this.streak });
      w.kos = 0;
    }
    if ((this.streakT -= dt) <= 0) this.streak = 0;

    this.helpers.forEach((h, i) => { // the crew throw at whoever is closest
      h.charge = Math.min(1, h.charge + dt / CHARGE);
      if ((h.toss -= dt) > 0) return;
      const q = w.targets()[i];
      h.toss = q ? TOSS : 0.3;
      if (q) { w.lob('toss', this.helperX(i), q); h.threw = this.time; }
    });

    for (const q of w.walkers) { // lobbers take aim, then throw
      if (!q.lobs || q.stun > 0 || q.air || Math.abs(q.x - c.x) > 660 || (q.aim -= dt) > 0) continue;
      q.aim = 5; q.lobs--;
      this.threats.push({ from: q, x: c.x, dmg: Math.round(9 * this.level.tough), at: this.time + 1.3 });
    }
    for (const t of this.threats) if (this.time >= t.at && this.armed(t)) { w.snipe(t.from, t.x, t.dmg); w.emit('counter', { n: 1, soft: true }); }
    this.threats = this.threats.filter((t) => this.time < t.at && this.armed(t));

    if (this.checkOver()) return;
    if (!this.queue.length) {
      this.idle += dt;
      w.haste = 1 + Math.max(0, this.idle - 10) * 0.08;
      if (this.wave < T - 1 && (!w.walkers.length || this.idle > HURRY)) this.next();
    }
  }
}

/** The right kind of game for a level. */
export const newGame = (o) => new (o.level?.goal === 'surge' ? Surge : Game)(o);
