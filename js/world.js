import { clamp, rad } from './util.js';
import { W } from './terrain.js';
import { ITEMS } from './items.js';

export const DT = 1 / 60;
export const REACH = 130;       // how far a crab may scuttle each turn
export const CRAB_R = 25;       // hit circle, centred 20 above the feet
export const TARGET_R = 18;     // targets: hit circle centred 16 above their base
const G = 420;
const DRAG = 1.15;              // water resistance on thrown things
const CURRENT = 190;            // push of a full-strength current
const SKIP_SLOPE = Math.tan(rad(30));
const SKIP_SPEED = 240;

/**
 * The physical state of a level. No drawing, no turns, no randomness: the same
 * throw always lands in the same place, so the CPU can plan on a clone of it.
 * Things worth seeing or hearing are pushed to `events`.
 */
export class World {
  constructor(terrain, crabs) {
    this.terrain = terrain;
    this.crabs = crabs;
    this.targets = [];        // { kind, x, y, hp }
    this.water = 700;
    this.current = 0;
    this.amp = 1;             // strength of the throw in flight (Power conch)
    this.shots = [];
    this.pending = [];
    this.events = [];
    this.lite = false;        // clones skip slumping and crab movement
    this.tally();
  }

  /** Reset what the last throw achieved. */
  tally() {
    this.dealt = [0, 0];       // damage taken by each crab
    this.nearest = [1e9, 1e9]; // closest blast to each crab
    this.broke = 0;            // targets destroyed
    this.tdealt = 0;           // damage done to targets
    this.tnear = 1e9;          // closest blast to any target
  }

  clone() {
    const w = new World(this.terrain.clone(), this.crabs.map((c) => ({ ...c })));
    w.targets = this.targets.map((t) => ({ ...t }));
    w.water = this.water;
    w.current = this.current;
    w.lite = true;
    return w;
  }

  emit(type, data) { if (!this.lite) this.events.push({ type, ...data }); }
  submerged(c) { return c.y - 22 > this.water; }

  throwItem(i, kind, angle, power, amp = 1) {
    this.tally();
    this.amp = amp;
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

  spawn(kind, owner, x, y, vx, vy) {
    this.shots.push({ kind, owner, x, y, vx, vy, age: 0, skips: 0, mode: 'fly', fuse: ITEMS[kind].fuse ?? Infinity, wet: y > this.water, dir: Math.sign(vx) || 1 });
  }

  get busy() { return this.shots.length > 0 || this.pending.length > 0; }

  step(dt = DT) {
    for (const t of this.targets) {
      const floor = this.terrain.at(t.x);
      t.y = t.kind === 'buoy' ? Math.min(this.water + 6, floor) : floor;
    }
    for (const p of this.pending) p.t -= dt;
    const due = this.pending.filter((p) => p.t <= 0);
    if (due.length) {
      this.pending = this.pending.filter((p) => p.t > 0);
      for (const p of due) {
        this.spawn(p.kind, p.owner, p.x, p.y, p.vx, p.vy);
        this.emit('drop', { kind: p.kind });
      }
    }
    const live = this.shots;
    this.shots = [];
    for (const s of live) if (this.stepShot(s, dt)) this.shots.push(s);
    if (this.lite) return;
    if (this.terrain.moving) for (let i = 0; i < 3; i++) this.terrain.slump();
    for (const c of this.crabs) this.stepCrab(c, dt);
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
      } else s.vy += G * dt;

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
    for (const t of this.targets)
      if (Math.hypot(s.x - t.x, s.y - (t.y - 16)) < TARGET_R + size) return this.impact(s, true);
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
          for (const t of [...this.targets])
            if (t.y > this.water + 4 && Math.abs(t.x - s.x) < 330) this.crack(t, 26, s.owner);
        }
        return false;
      }
      case 'castle':
        this.terrain.pile(s.x, it.r, 88);
        this.emit('castle', { x: s.x, y: this.terrain.at(s.x) });
        return false;
      default: return this.burst(s);
    }
  }

  burst(s) { this.blast(s, s.x, s.y); return false; }

  blast(s, x, y) {
    const it = ITEMS[s.kind], owner = this.crabs[s.owner];
    const extra = s.skips * (it.bonus || 0) * (owner.shell === 'moon' ? 2 : 1);
    const dmg = (it.dmg * (it.dry && !s.wet ? it.dry : 1) + extra) * this.amp * (owner.atk ?? 1);
    const r = it.r * (this.amp > 1 ? 1.25 : 1);
    this.terrain.carve(x, y, it.soft ? r * 0.3 : r * 0.8);
    this.emit('boom', { x, y, r, kind: s.kind, wet: y > this.water });
    this.crabs.forEach((c, i) => {
      const k = c.size || 1, dx = c.x - x, dy = c.y - 20 * k - y, d = Math.max(0, Math.hypot(dx, dy) - CRAB_R * k);
      this.nearest[i] = Math.min(this.nearest[i], d);
      if (d >= r) return;
      const f = 1 - (d / r) ** 1.5;
      this.hurt(i, dmg * f, s.skips);
      const l = Math.hypot(dx, dy) || 1, push = (it.knock * f) / k;
      c.vx += (dx / l) * push;
      c.vy += Math.min(0, (dy / l) * push) - push * 0.45;
      c.air = true;
    });
    for (const t of [...this.targets]) {
      const d = Math.max(0, Math.hypot(t.x - x, t.y - 16 - y) - TARGET_R);
      this.tnear = Math.min(this.tnear, d);
      if (d < r) this.crack(t, dmg * (1 - (d / r) ** 1.5), s.owner);
    }
  }

  /** Damage a target; kegs blow up when they break. */
  crack(t, n, owner) {
    n = Math.round(n);
    if (n < 1 || t.hp <= 0) return;
    this.tdealt += Math.min(n, t.hp);
    t.hp -= n;
    if (t.hp > 0) return this.emit('thud', { x: t.x, y: t.y });
    this.targets = this.targets.filter((o) => o !== t);
    this.broke++;
    this.emit('break', { x: t.x, y: t.y - 16, kind: t.kind });
    if (t.kind === 'keg') this.blast({ kind: 'keg', owner, skips: 0, wet: true }, t.x, t.y - 16);
  }

  hurt(i, n, skips = 0) {
    const c = this.crabs[i];
    n *= c.armor ?? 1;
    if (c.shell === 'turban') n *= 0.85;
    if (this.submerged(c)) n *= 0.75;
    n = Math.round(n);
    if (n < 1) return;
    if (c.bubble) { c.bubble = false; this.emit('pop', { x: c.x, y: c.y - 30 }); return; }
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
    const went = Math.abs(x - c.x);
    c.x = x; c.y = this.terrain.at(x);
    c.energy -= went;
    return went;
  }

  get still() { return !this.busy && !this.terrain.moving && !this.crabs.some((c) => c.air); }
}
