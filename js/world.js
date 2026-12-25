import { clamp, rad } from './util.js';
import { W } from './terrain.js';
import { ITEMS, BLOCKS } from './items.js';

export const DT = 1 / 60;
export const REACH = 130;       // how far a crab may scuttle each turn
export const CRAB_R = 25;       // hit circle, centred 20 above the feet
const G = 420;
const DRAG = 1.15;              // water resistance on thrown things
const CURRENT = 190;            // push of a full-strength current
const SKIP_SLOPE = Math.tan(rad(30));
const SKIP_SPEED = 240;
const HARD_LANDING = 120;       // blocks landing faster than this do damage

const overlap = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.01;
/** Distance from a point to the surface of a block (0 inside it). */
const reach = (x, y, b) => Math.hypot(Math.max(Math.abs(x - b.x) - b.w / 2, 0), Math.max(Math.abs(y - b.y) - b.h / 2, 0));

/**
 * The physical state of a level. No drawing, no turns, no randomness: the same
 * throw always lands in the same place, so the CPU can plan on a clone of it.
 * Things worth seeing or hearing are pushed to `events`.
 *
 * Blocks are upright boxes { kind, x, y, w, h, vx, vy, hp, goal, sleep } with x, y at
 * the centre. They stack, fall when their support goes, tip off ledges and crush
 * what they land on. They do not rotate, which keeps the physics small and exact.
 */
export class World {
  constructor(terrain, crabs) {
    this.terrain = terrain;
    this.crabs = crabs;
    this.blocks = [];
    this.walkers = [];        // surges: squatters on the move, see stages.js
    this.haste = 1;           // surges: stragglers speed up, so a tide never drags on
    this.mild = false;        // surges: your own blasts barely scratch you
    this.water = 700;
    this.current = 0;
    this.amp = 1;             // strength of the throw in flight (Power conch)
    this.thrower = 0;
    this.shots = [];
    this.pending = [];
    this.events = [];
    this.lite = false;        // clones: no events, slumping or crab movement
    this.rigid = true;        // simulate falling blocks (cheap clones leave them standing)
    this.tally();
  }

  /** Reset what the last throw achieved. */
  tally() {
    this.dealt = [0, 0];       // damage taken by each crab
    this.nearest = [1e9, 1e9]; // closest blast to each crab
    this.broke = 0;            // blocks destroyed, of any kind
    this.kos = 0;              // squatters knocked out
    this.tdealt = 0;           // damage done to squatters
    this.tnear = 1e9;          // closest blast to a squatter
  }

  /** full: also simulate falling blocks, which costs more. */
  clone(full = false) {
    const w = new World(this.terrain.clone(), this.crabs.map((c) => ({ ...c })));
    w.blocks = this.blocks.map((b) => ({ ...b }));
    w.water = this.water;
    w.current = this.current;
    w.lite = true;
    w.rigid = full;
    return w;
  }

  emit(type, data) { if (!this.lite) this.events.push({ type, ...data }); }
  /** Everyone worth hitting, closest to player 0 first. */
  targets() {
    const p = this.crabs[0], f = this.crabs[1], up = (o, y) => ({ o, x: o.x, y });
    return [...this.walkers.map((q) => up(q, q.y - 16)), ...this.blocks.filter((b) => b.goal).map((b) => up(b, b.y)), ...(f && f.hp > 0 ? [up(f, f.y - 20)] : [])]
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  }
  /** Hurt a target straight away, whatever is in between. */
  strike({ o, x, y }, n) {
    this.emit('bolt', { x, y });
    if (o.walk) { o.stun = Math.max(o.stun, 1.2); this.thump(o, n); }
    else if (o.goal) this.crack(o, n);
    else this.hurt(this.crabs.indexOf(o), n);
  }
  /** Push everyone away from crab i and leave them dazed. */
  shove(i, v, stun) {
    const c = this.crabs[i];
    for (const q of this.walkers) { q.fly = false; q.air = true; q.vx = (Math.sign(q.x - c.x) || 1) * v; q.vy = -170; q.stun = Math.max(q.stun, stun); }
    for (const b of this.blocks) if (b.goal || this.walkers.length === 0) { b.vx += (Math.sign(b.x - c.x) || 1) * v * 0.35; b.vy -= 40; }
    this.crabs.forEach((o, j) => { if (j !== i) { o.vx += (Math.sign(o.x - c.x) || 1) * v; o.vy = -150; o.air = true; } });
    this.wake();
  }
  submerged(c) { return c.y - 22 > this.water; }
  get left() { let n = 0; for (const b of this.blocks) if (b.goal) n++; return n; }
  get restless() { return this.rigid && this.blocks.some((b) => !b.sleep); }
  get busy() { return this.shots.length > 0 || this.pending.length > 0; }
  get still() { return !this.busy && !this.restless && !this.terrain.moving && !this.crabs.some((c) => c.air); }
  wake() { for (const b of this.blocks) { b.sleep = false; b.calm = 0; } }

  throwItem(i, kind, angle, power, amp = 1) {
    this.tally();
    this.amp = amp;
    this.thrower = i;
    const c = this.crabs[i], a = rad(angle), v = 150 + power * 7.8, k = c.size || 1;
    this.emit('throw', { kind, who: i });
    if (ITEMS[kind].self) {
      const was = c.hp;
      c.hp = Math.min(c.max, c.hp + ITEMS[kind].heal);
      this.emit('heal', { who: i, n: Math.round(c.hp - was), x: c.x, y: c.y });
      return;
    }
    this.spawn(kind, i, c.x + Math.cos(a) * 32 * k, c.y - (24 + Math.sin(a) * 32) * k, Math.cos(a) * v, -Math.sin(a) * v);
  }

  /** A squatter lobs something over its walls, to land at x. It passes through blocks. */
  snipe(b, x, dmg) {
    const y = this.terrain.at(x), T = 1 + Math.abs(x - b.x) / 1100, sy = b.y - b.h / 2 - 10;
    this.shots.push({ kind: 'snipe', owner: -1, dmg, x: b.x, y: sy, vx: (x - b.x) / T, vy: (y - sy - (G * T * T) / 2) / T, age: 0, skips: 0, mode: 'fly', fuse: Infinity, wet: false, dir: Math.sign(x - b.x) });
  }

  /** Throw something for player 0 from x, on an arc that lands on a target. */
  lob(kind, x, t) {
    const sy = this.terrain.at(x) - 40, tx = t.x + (t.o.walk && !t.o.air && !(t.o.stun > 0) ? t.o.dir * t.o.speed * 0.9 : 0), T = 1 + Math.abs(tx - x) / 1000;
    this.spawn(kind, 0, x, sy, (tx - x) / T, (t.y - sy - (G * (ITEMS[kind].heavy || 1) * T * T) / 2) / T);
  }

  spawn(kind, owner, x, y, vx, vy) {
    this.shots.push({ kind, owner, x, y, vx, vy, age: 0, skips: 0, mode: 'fly', fuse: ITEMS[kind].fuse ?? Infinity, wet: y > this.water, dir: Math.sign(vx) || 1 });
  }

  /** The Tremor booster: jolt and chip everything that is built. */
  quake() {
    this.tally();
    this.emit('quake', {});
    [...this.blocks].forEach((b, i) => { b.vx += i % 2 ? 40 : -40; b.vy = -60; this.crack(b, b.goal ? 4 : 6); });
    for (const q of [...this.walkers]) { q.stun = Math.max(q.stun, 1.5); this.thump(q, 8); }
    this.wake();
  }

  step(dt = DT) {
    for (const p of this.pending) p.t -= dt;
    const due = this.pending.filter((p) => p.t <= 0);
    if (due.length) {
      this.pending = this.pending.filter((p) => p.t > 0);
      for (const p of due) {
        if (p.bolt) { if (p.bolt.o.hp > 0) this.strike({ o: p.bolt.o, x: p.bolt.o.x, y: p.bolt.o.y - 16 }, p.n); continue; }
        this.spawn(p.kind, p.owner, p.x, p.y, p.vx, p.vy);
        this.emit('drop', { kind: p.kind });
      }
    }
    const live = this.shots;
    this.shots = [];
    for (const s of live) if (this.stepShot(s, dt)) this.shots.push(s);
    if (this.rigid) this.stepBlocks(dt);
    if (this.lite) return;
    if (this.terrain.moving) { for (let i = 0; i < 3; i++) this.terrain.slump(); this.wake(); }
    for (const c of this.crabs) this.stepCrab(c, dt);
    for (const q of [...this.walkers]) this.stepWalker(q, dt);
  }

  /** Advance one shot. Returns false when it is spent. */
  stepShot(s, dt) {
    const it = ITEMS[s.kind];
    s.age += dt;
    s.fuse -= dt;
    if (s.fuse <= 0) return this.burst(s);

    if (s.mode === 'drill') {
      s.x += s.vx * dt; s.y += s.vy * dt;
      this.terrain.carve(s.x, s.y, 17);
      if (s.y > this.terrain.rockAt(s.x) - 6) return this.burst(s);
    } else if (s.mode === 'swim') {
      s.x += s.dir * 430 * dt;
      const floor = this.terrain.at(s.x);
      s.y += (clamp(this.water + 34, this.water + 12, floor - 14) - s.y) * Math.min(1, 9 * dt);
      s.vx = s.dir * 430; s.vy = 0;
      if (floor < this.water + 14) return this.burst(s);
    } else {
      const wet = s.y > this.water;
      if (wet) {
        s.vy += G * (it.float ? -1.5 : 0.45) * dt;
        const k = Math.exp(-(it.float ? 2.6 : DRAG) * dt);
        s.vx = s.vx * k + this.current * (it.float ? 420 : CURRENT) * dt;
        s.vy *= k;
      } else s.vy += G * (it.heavy || 1) * dt;

      const rising = s.vy < 0;
      s.x += s.vx * dt; s.y += s.vy * dt;

      if (it.split && !rising && !wet) {
        for (let k = -2; k <= 2; k++) this.spawn('arm', s.owner, s.x, s.y, s.vx + k * 48, s.vy - 30 + Math.abs(k) * 12);
        this.emit('split', { x: s.x, y: s.y });
        return false;
      }
      const under = s.y > this.water;
      if (under && !wet) {
        const speed = Math.hypot(s.vx, s.vy);
        if (s.skips < (it.skips || 0) && speed > SKIP_SPEED && s.vy < Math.abs(s.vx) * SKIP_SLOPE
          && this.terrain.at(s.x) > this.water + 6) {
          s.y = this.water - 1;
          s.vy *= -0.74; s.vx *= 0.92; s.skips++;
          this.emit('skip', { x: s.x, y: this.water, n: s.skips, who: s.owner });
        } else {
          this.emit('splash', { x: s.x, y: this.water, v: speed });
          s.vx *= 0.75; s.vy *= 0.6; s.wet = true;
          if (it.float) s.fuse = Math.min(s.fuse, 2.6);
          if (it.swim) { s.mode = 'swim'; s.fuse = 2.8; s.dir = Math.sign(s.vx) || 1; }
        }
      } else if (!under && wet) {
        if (it.float) { s.y = this.water + 0.5; s.vy = 0; }
        else this.emit('splash', { x: s.x, y: this.water, v: 160 });
      }
    }

    const size = it.size || 8;
    for (let i = 0; i < this.crabs.length; i++) {
      const c = this.crabs[i], k = c.size || 1;
      if (i === s.owner && s.age < 0.35) continue;
      if (Math.hypot(s.x - c.x, s.y - (c.y - 20 * k)) < CRAB_R * k + size) return this.impact(s, true);
    }
    if (s.owner < 0 && s.age < 0.4) return true; // a squatter's shot clearing its own fort
    if (s.owner >= 0) for (const b of this.blocks) if (reach(s.x, s.y, b) < size) return this.impact(s, true);
    if (s.owner >= 0) for (const q of this.walkers) if (Math.hypot(s.x - q.x, s.y - (q.y - 17 * q.size)) < 19 * q.size + size) return this.impact(s, true);
    if (s.mode !== 'drill' && s.y >= this.terrain.at(s.x)) return this.impact(s, false);
    return s.x > -300 && s.x < W + 300 && s.age < 12;
  }

  impact(s, direct) {
    const it = ITEMS[s.kind];
    switch (it.hit) {
      case 'bounce': {
        if (direct) return this.burst(s);
        const m = this.terrain.slope(s.x), l = Math.hypot(m, 1);
        const nx = m / l, ny = -1 / l, d = s.vx * nx + s.vy * ny;
        s.y = this.terrain.at(s.x) - 1;
        if (d < 0) {
          const e = d < -60 ? 1.5 : 1; // small knocks roll instead of bouncing
          s.vx -= e * d * nx; s.vy -= e * d * ny;
          if (d < -60) this.emit('thud', { x: s.x, y: s.y });
        }
        return true;
      }
      case 'drill': {
        if (direct || s.mode === 'drill') return this.burst(s);
        const v = Math.hypot(s.vx, s.vy) || 1;
        s.mode = 'drill'; s.fuse = 0.55;
        s.vx *= 260 / v; s.vy *= 260 / v;
        this.emit('drill', { x: s.x, y: s.y });
        return true;
      }
      case 'gull': {
        const dir = s.x < W / 2 ? 1 : -1;
        this.emit('gull', { x: s.x, y: s.y, dir });
        for (let k = 0; k < 4; k++)
          this.pending.push({ t: 1.1 + k * 0.16, kind: 'egg', owner: s.owner, x: s.x + dir * (k - 1.5) * 46, y: s.y - 420, vx: 0, vy: 120 });
        return false;
      }
      case 'clam': {
        this.blast(s, s.x, s.y);
        for (let k = -1; k <= 1; k++)
          this.pending.push({ t: 0.35 + (k + 1) * 0.12, kind: 'pearl', owner: s.owner, x: s.x, y: Math.min(s.y, this.terrain.at(s.x)) - 30, vx: k * 62, vy: -330 });
        return false;
      }
      case 'eel': {
        this.blast(s, s.x, s.y);
        if (s.y > this.water - 4) {
          this.emit('zap', { x: s.x, y: Math.max(s.y, this.water) });
          this.crabs.forEach((c, i) => {
            if (c.y > this.water + 4 && Math.abs(c.x - s.x) < 330) this.hurt(i, 26);
          });
          for (const b of [...this.blocks])
            if (b.y + b.h / 2 > this.water + 4 && Math.abs(b.x - s.x) < 330) this.crack(b, b.goal ? 26 : 8);
          for (const q of [...this.walkers]) if (q.y > this.water + 4 && Math.abs(q.x - s.x) < 330) { q.stun = Math.max(q.stun, 1.5); this.thump(q, 26); }
        }
        return false;
      }
      case 'geyser': {
        const r = it.r * (this.amp > 1 ? 1.25 : 1), k = this.amp * (this.crabs[s.owner].atk ?? 1);
        this.terrain.carve(s.x, s.y, 22);
        this.emit('geyser', { x: s.x, y: this.terrain.at(s.x) });
        this.crabs.forEach((c, i) => {
          this.nearest[i] = Math.min(this.nearest[i], Math.abs(c.x - s.x));
          if (Math.abs(c.x - s.x) < r + 12) { this.hurt(i, it.dmg * k * this.fury(s.owner)); c.vy = -430; c.vx += (c.x - s.x) * 1.5; c.air = true; }
        });
        for (const b of [...this.blocks]) {
          if (b.goal) this.tnear = Math.min(this.tnear, Math.abs(b.x - s.x));
          if (Math.abs(b.x - s.x) < r + b.w / 2) { b.vy = -330 / Math.sqrt(BLOCKS[b.kind].mass); b.vx += (b.x - s.x) * 0.8; this.crack(b, 5 * k); }
        }
        for (const q of [...this.walkers]) if (Math.abs(q.x - s.x) < r + 30) { q.fly = false; q.air = true; q.vy = -470 / Math.sqrt(q.size); q.vx += (q.x - s.x) * 1.2; this.thump(q, 10 * k); }
        this.wake();
        return false;
      }
      case 'storm': {
        this.blast(s, s.x, s.y);
        this.targets().sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x)).slice(0, 3)
          .forEach((t, i) => this.pending.push({ t: 0.3 + i * 0.18, bolt: t, n: it.bolt * this.amp }));
        return false;
      }
      case 'castle':
        this.terrain.pile(s.x, it.r, 88);
        this.wake();
        this.emit('castle', { x: s.x, y: this.terrain.at(s.x) });
        return false;
      default: return this.burst(s);
    }
  }

  /** Tango hits harder once below half shell. */
  fury(i) { const c = this.crabs[i]; return c?.perk === 'fury' && c.hp < c.max / 2 ? 1.3 : 1; }

  burst(s) { this.blast(s, s.x, s.y); return false; }

  blast(s, x, y) {
    const it = ITEMS[s.kind], owner = this.crabs[s.owner], sniped = s.owner < 0;
    const extra = s.skips * (it.bonus || 0) * (owner?.perk === 'moon' ? 2 : 1) + (it.heavy ? Math.max(0, s.vy - 200) / 14 : 0);
    const dmg = sniped ? s.dmg : (it.dmg * (it.dry && !s.wet ? it.dry : 1) + extra) * this.amp * (owner.atk ?? 1) * this.fury(s.owner);
    const r = it.r * (this.amp > 1 && !sniped ? 1.25 : 1);
    this.terrain.carve(x, y, it.soft ? r * 0.3 : r * 0.8);
    this.emit('boom', { x, y, r, kind: s.kind, wet: y > this.water });
    this.crabs.forEach((c, i) => {
      const k = c.size || 1, dx = c.x - x, dy = c.y - 20 * k - y, d = Math.max(0, Math.hypot(dx, dy) - CRAB_R * k);
      this.nearest[i] = Math.min(this.nearest[i], d);
      if (d >= r) return;
      const f = 1 - (d / r) ** 1.5;
      this.hurt(i, dmg * f * (this.mild && !i && !sniped ? 0.25 : 1), s.skips);
      if (it.tangle) c.held = true;
      if (this.mild && !i && !sniped) return;
      if (it.sting) c.sting = it.sting;
      const l = Math.hypot(dx, dy) || 1, push = (it.knock * f) / k;
      c.vx += (dx / l) * push;
      c.vy += Math.min(0, (dy / l) * push) - push * 0.45;
      c.air = true;
    });
    if (sniped) return;
    for (const b of [...this.blocks]) {
      if (b.hp <= 0) continue;
      const d = reach(x, y, b);
      if (b.goal) this.tnear = Math.min(this.tnear, d);
      if (d >= r) continue;
      const f = 1 - (d / r) ** 1.5, dx = b.x - x, dy = b.y - y, l = Math.hypot(dx, dy) || 1, push = (it.knock * f) / BLOCKS[b.kind].mass;
      b.vx += (dx / l) * push;
      b.vy += Math.min(0, (dy / l) * push) - push * 0.3;
      if (it.tangle) b.held = true;
      this.crack(b, dmg * f * (it.vs?.[b.kind] ?? 1));
    }
    for (const q of [...this.walkers]) {
      const dx = q.x - x, dy = q.y - 17 * q.size - y, d = Math.max(0, Math.hypot(dx, dy) - 19 * q.size);
      if (d >= r) continue;
      const f = 1 - (d / r) ** 1.5, l = Math.hypot(dx, dy) || 1, push = (it.knock * f) / (q.size * q.size);
      q.vx += (dx / l) * push; q.vy += Math.min(0, (dy / l) * push) - push * 0.4;
      if (push > 45) q.air = true;
      if (it.sting) q.sting = it.sting + 1;
      if (it.tangle) { q.stun = 4.5; q.tangled = true; if (q.fly) { q.fly = false; q.air = true; } }
      this.thump(q, dmg * f * (it.vs?.crab ?? 1));
    }
    this.wake();
  }

  /** Damage a block. Kegs blow up when they break. */
  crack(b, n) {
    n = Math.round(n);
    if (n < 1 || b.hp <= 0) return;
    if (b.goal) this.tdealt += Math.min(n, b.hp);
    b.hp -= n;
    if (b.hp > 0) return;
    this.blocks = this.blocks.filter((o) => o !== b);
    this.broke++;
    if (b.goal) this.kos++;
    this.emit('break', { x: b.x, y: b.y, kind: b.kind, goal: !!b.goal, w: b.w });
    this.wake();
    if (b.kind === 'keg') this.blast({ kind: 'keg', owner: this.thrower, skips: 0, wet: true }, b.x, b.y);
  }

  /** Damage a walker. */
  thump(q, n) {
    n = Math.round(n);
    if (n < 1 || q.hp <= 0) return;
    q.hp -= n;
    if (q.hp > 0) { this.emit('thump', { x: q.x, y: q.y - 44 * q.size, n }); return; }
    this.walkers = this.walkers.filter((o) => o !== q);
    this.kos++;
    this.emit('break', { x: q.x, y: q.y - 16, kind: 'crab', goal: true, w: 34 * q.size, type: q.type });
    if (q.type === 'keg') this.blast({ kind: 'keg', owner: 0, skips: 0, wet: true }, q.x, q.y - 16);
  }

  /** Move a walker towards player 0, chewing through anything in the way. */
  stepWalker(q, dt) {
    if (q.hp <= 0) return;
    q.t += dt;
    q.stun = Math.max(0, q.stun - dt);
    if (!q.stun) q.tangled = false;
    if (q.sting > 0) { const was = Math.ceil(q.sting); q.sting -= dt; if (Math.ceil(q.sting) < was) { this.thump(q, 8); if (q.hp <= 0) return; } }
    const p = this.crabs[0], d = p.x - q.x, floor = this.terrain.at(q.x);
    if (q.air) {
      q.vy += G * dt;
      q.x = clamp(q.x + q.vx * dt, -60, W + 60); q.y += q.vy * dt;
      if (q.y < floor) return;
      q.y = floor; q.air = false; q.vx = 0;
      const v = q.vy; q.vy = 0;
      if (v > 330) this.thump(q, (v - 330) / 7);
      return;
    }
    if (q.stun) { if (!q.fly) q.y = floor; return; }
    q.dir = Math.sign(d) || 1;
    if (q.fly) { // drifts in on a kite, lets go above you
      q.x += q.dir * q.speed * dt;
      q.y += (Math.min(floor - 170, p.y - 215) + Math.sin(q.t * 2) * 14 - q.y) * Math.min(1, 1.5 * dt);
      if (Math.abs(d) < 60) { q.fly = false; q.air = true; q.vx = d; }
      return;
    }
    if (Math.abs(d) < 34 + 12 * q.size && Math.abs(p.y - q.y) < 70) { // got you
      if (q.type === 'keg') return this.thump(q, 999), this.hurt(0, q.bite);
      this.hurt(0, q.bite);
      q.air = true; q.vx = -q.dir * 170 / q.size; q.vy = -190 / q.size; q.stun = 0.5;
      return;
    }
    if (q.lobs > 0 && Math.abs(d) < 560) { q.y = floor; return; }
    const step = (q.dir * q.speed * this.haste * dt * (q.y > this.water + 10 ? 0.8 : 1)) / (1 + Math.min(1.2, 0.5 * Math.abs(this.terrain.slope(q.x)))), nx = q.x + step, hw = 15 * q.size;
    for (const b of this.blocks) if (Math.abs(b.x - nx) < b.w / 2 + hw && Math.abs(b.y - (floor - 16)) < b.h / 2 + 14 && Math.sign(b.x - q.x) === q.dir) {
      if ((q.chew -= dt) <= 0) { q.chew = 0.6; this.crack(b, 3 + q.bite / 3); this.emit('thud', { x: b.x, y: b.y }); }
      q.y = floor;
      return;
    }
    q.x = nx; q.y = this.terrain.at(nx);
  }

  stepBlocks(dt) {
    if (!this.blocks.some((b) => !b.sleep)) return;
    const bs = this.blocks.slice().sort((a, b) => b.y + b.h / 2 - (a.y + a.h / 2)); // lowest first, so stacks settle upward
    for (const b of bs) {
      if (b.sleep || b.hp <= 0) continue;
      const m = BLOCKS[b.kind].mass, wet = b.y > this.water;
      b.vy += G * (wet ? 0.5 : 1) * dt;
      if (wet) { const k = Math.exp(-2 * dt); b.vx *= k; b.vy *= k; }

      if (b.vx) { // sideways: stopped by steep ground and by other blocks, which it shoves
        b.x += b.vx * dt;
        const dir = Math.sign(b.vx), edge = b.x + (dir * b.w) / 2;
        if (edge < 20 || edge > W - 20 || this.terrain.at(edge) < b.y + b.h / 2 - 12) { b.x -= b.vx * dt; b.vx = 0; }
        else for (const o of bs) if (o !== b && o.hp > 0 && overlap(b, o)) {
          b.x = o.x - dir * ((o.w + b.w) / 2);
          o.vx += (b.vx * 0.6 * m) / BLOCKS[o.kind].mass; o.sleep = false; o.calm = 0;
          const v = Math.abs(b.vx);
          b.vx *= -0.15;
          if (v > HARD_LANDING) { this.crack(o, ((v - HARD_LANDING) / 8) * m); this.crack(b, (v - HARD_LANDING) / 14); }
          break;
        }
      }
      if (b.hp <= 0) continue;

      const v = b.vy; // down: lands on the ground or on the block below
      b.y += v * dt;
      let ground = false, under = null;
      const floor = Math.min(this.terrain.at(b.x - b.w / 2 + 2), this.terrain.at(b.x), this.terrain.at(b.x + b.w / 2 - 2));
      if (b.y + b.h / 2 >= floor) { b.y = floor - b.h / 2; ground = true; }
      for (const o of bs) if (o !== b && o.hp > 0 && overlap(b, o)) {
        const px = (o.w + b.w) / 2 - Math.abs(b.x - o.x), py = (o.h + b.h) / 2 - Math.abs(b.y - o.y);
        if (py > px) b.x += Math.sign(b.x - o.x || 1) * px;
        else if (b.y < o.y) { b.y = o.y - (o.h + b.h) / 2; under = o; }
        else if (b.vy < 0) { b.y = o.y + (o.h + b.h) / 2; b.vy = 0; }
      }
      if (!ground && !under) { b.calm = 0; continue; }

      b.vy = 0;
      if (v > HARD_LANDING) {
        this.emit('thud', { x: b.x, y: b.y });
        if (under) this.crack(under, ((v - HARD_LANDING) / 8) * m);
        this.crack(b, (v - HARD_LANDING) / 14);
        if (b.hp <= 0) continue;
      }
      // A block is steady only if its middle is over what holds it up; otherwise it tips off.
      let lo = 1e9, hi = -1e9;
      if (!ground) for (const o of bs)
        if (o !== b && o.hp > 0 && Math.abs(b.y + b.h / 2 - (o.y - o.h / 2)) < 1 && Math.abs(b.x - o.x) < (b.w + o.w) / 2) {
          lo = Math.min(lo, o.x - o.w / 2); hi = Math.max(hi, o.x + o.w / 2);
        }
      if (!ground && (b.x < lo || b.x > hi)) { b.vx += (b.x < lo ? -1 : 1) * 500 * dt; b.calm = 0; }
      else {
        b.vx *= 0.88;
        if (Math.abs(b.vx) >= 6) b.calm = 0;
        else { b.vx = 0; if (++b.calm > 12) b.sleep = true; }
      }
    }

    // Blocks that fall on a rival crab hurt it, then slide off.
    this.crabs.forEach((c, i) => {
      if (c.hp <= 0) return;
      const k = c.size || 1;
      for (const b of this.blocks) {
        if (b.sleep || reach(c.x, c.y - 20 * k, b) >= CRAB_R * k * 0.8) continue;
        const v = Math.hypot(b.vx, b.vy), dir = Math.sign(b.x - c.x) || 1;
        if (v > HARD_LANDING) this.hurt(i, ((v - HARD_LANDING) / 9) * BLOCKS[b.kind].mass);
        b.x += dir * 4; b.vx = dir * 90; b.vy = Math.min(b.vy, -40);
      }
    });
  }

  hurt(i, n, skips = 0) {
    const c = this.crabs[i];
    n *= c.armor ?? 1;
    if (c.perk === 'turban') n *= 0.85;
    if (this.submerged(c)) n *= 0.75;
    n = Math.round(n);
    if (n < 1) return;
    c.hp = Math.max(0, c.hp - n);
    this.dealt[i] += n;
    this.emit('hurt', { who: i, n, skips, x: c.x, y: c.y - 50 * (c.size || 1) });
  }

  stepCrab(c, dt) {
    const floor = this.terrain.at(c.x);
    if (!c.air) {
      if (floor > c.y + 3) c.air = true;
      else { c.y = floor; return; }
    }
    const wet = c.y - 10 > this.water;
    c.vy += G * (wet ? 0.5 : 1.3) * dt;
    if (wet) { const k = Math.exp(-1.8 * dt); c.vx *= k; c.vy *= k; }
    c.x += c.vx * dt; c.y += c.vy * dt;
    if (c.x < 34 || c.x > W - 34) { c.x = clamp(c.x, 34, W - 34); c.vx *= -0.5; }
    const g = this.terrain.at(c.x);
    if (c.y >= g) {
      c.y = g;
      if (c.vy > 170) { c.vy *= -0.3; c.vx *= 0.55; this.emit('thud', { x: c.x, y: c.y }); }
      else { c.vx = c.vy = 0; c.air = false; }
    }
  }

  /** Walk crab i; returns the distance covered. */
  scuttle(i, dir, dt = DT) {
    const c = this.crabs[i];
    if (c.air || c.energy <= 0) return 0;
    const step = Math.min(c.energy, 95 * dt) * dir, x = clamp(c.x + step, 34, W - 34);
    if (this.terrain.at(x + dir * 5) - c.y < -13) return 0; // too steep to climb
    const k = c.size || 1; // walls stop you, unless you are stepping away from them
    for (const b of this.blocks) if (Math.sign(b.x - c.x) === dir && reach(x, c.y - 20 * k, b) < 20 * k) return 0;
    const went = Math.abs(x - c.x);
    c.x = x; c.y = this.terrain.at(x);
    c.energy -= went;
    return went;
  }
}
