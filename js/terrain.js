import { clamp, lerp, rng } from './util.js';

export const W = 1600;
export const H = 900;
const COL = 2;
const N = W / COL + 1;
const REPOSE = 1.15 * COL; // steepest drop between neighbours that loose sand will hold

export const COVES = {
  bar:   { name: 'Morning Bar', tip: 'A low sandbar between two dunes' },
  shelf: { name: 'Noon Shelf', tip: 'Stone steps under the sand' },
  reach: { name: 'Ember Reach', tip: 'A wide, deep channel' },
  pool:  { name: 'Moon Pool', tip: 'A sea stack blocks the flat shot' },
  gut:   { name: 'Thunder Gut', tip: 'Two spires and a storm overhead' },
};

const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

/**
 * Sand over rock, stored as surface heights (y grows downward).
 * Sand can be blown away, piled up, and slumps when too steep. Rock is permanent.
 */
export class Terrain {
  constructor(sand, rock) { this.sand = sand; this.rock = rock; this.moving = false; }

  /** vary: add seeded humps and hollows, so levels in one cove differ. */
  static make(cove, seed, vary = false) {
    const r = rng(seed);
    const p = [r(), r(), r(), r()].map((v) => v * 6.28);
    const sand = new Float32Array(N), rock = new Float32Array(N);
    const mid = 800 + (r() - 0.5) * 120;
    const feats = vary ? Array.from({ length: 1 + ((r() * 2) | 0) }, () => ({ c: 430 + r() * 740, w: 60 + r() * 90, h: (r() - 0.35) * 150 })) : [];
    for (let i = 0; i < N; i++) {
      const x = i * COL;
      const wob = Math.sin(x / 90 + p[0]) * 9 + Math.sin(x / 43 + p[1]) * 4 + Math.sin(x / 210 + p[2]) * 16;
      let y, k;
      if (cove === 'bar') {
        y = 790 - 220 * bump(x, 220, 230) - 220 * bump(x, 1380, 230) - 150 * bump(x, mid, 150);
        k = y + 70;
      } else if (cove === 'shelf') {
        const d = Math.abs(x - 800), step = Math.floor(clamp(d + 30, 0, 760) / 190);
        k = 815 - step * 62;
        y = k - 30 - 14 * Math.sin(x / 60 + p[3]);
      } else if (cove === 'reach') {
        y = 830 - 290 * bump(x, 170, 250) - 290 * bump(x, 1430, 250);
        k = y + 95;
      } else if (cove === 'gut') {
        y = 800 - 235 * bump(x, 190, 215) - 235 * bump(x, 1410, 215);
        const spires = 330 * Math.exp(-(((x - mid + 270) / 46) ** 4)) + 250 * Math.exp(-(((x - mid - 250) / 40) ** 4));
        k = Math.min(y + 65, 815 - spires + Math.sin(x / 7) * 3);
      } else {
        y = 790 - 210 * bump(x, 240, 240) - 210 * bump(x, 1360, 240);
        const stack = 800 - 340 * Math.exp(-(((x - mid) / 58) ** 4));
        k = Math.min(y + 70, stack + Math.sin(x / 9) * 4);
      }
      rock[i] = clamp(k, 0, 880);
      let f = 0;
      for (const q of feats) f += q.h * bump(x, q.c, q.w);
      sand[i] = Math.max(150, Math.min(y + wob - f, rock[i]));
    }
    const t = new Terrain(sand, rock);
    for (let i = 0; i < 400 && t.slump(); i++);
    t.moving = false;
    return t;
  }

  clone() { return new Terrain(this.sand.slice(), this.rock); }

  at(x) {
    const f = clamp(x, 0, W) / COL, i = Math.min(f | 0, N - 2);
    return lerp(this.sand[i], this.sand[i + 1], f - i);
  }
  rockAt(x) { return this.rock[clamp(Math.round(x / COL), 0, N - 1)]; }
  slope(x) { return (this.at(x + 8) - this.at(x - 8)) / 16; }

  /** Level a stretch into a sandbank no lower than `top`, and return its height. */
  flatten(x0, x1, top) {
    const a = Math.max(0, Math.round(x0 / COL)), b = Math.min(N - 1, Math.round(x1 / COL));
    let sum = 0;
    for (let i = a; i <= b; i++) sum += this.sand[i];
    const y = Math.min(sum / (b - a + 1), top);
    for (let i = a; i <= b; i++) { this.rock[i] = Math.max(this.rock[i], y + 30); this.sand[i] = y; }
    return y;
  }
  settle() { for (let i = 0; i < 400 && this.slump(); i++); this.moving = false; }

  /** Remove a disc of sand; anything above it falls in. */
  carve(x, y, r) {
    const a = Math.max(0, Math.ceil((x - r) / COL)), b = Math.min(N - 1, Math.floor((x + r) / COL));
    for (let i = a; i <= b; i++) {
      const h = Math.sqrt(r * r - (i * COL - x) ** 2);
      const gone = y + h - Math.max(this.sand[i], y - h);
      if (gone > 0) this.sand[i] = Math.min(this.sand[i] + gone, this.rock[i]);
    }
    this.moving = true;
  }

  pile(x, r, h) {
    for (let i = 0; i < N; i++) {
      const d = Math.abs(i * COL - x) / r;
      if (d < 1) this.sand[i] = Math.max(120, this.sand[i] - h * Math.min(1, (1 - d) * 2.4));
    }
    this.moving = true;
  }

  /** One relaxation pass. Returns true while sand is still sliding. */
  slump() {
    const s = this.sand, k = this.rock;
    let most = 0;
    for (let i = 0; i < N - 1; i++) {
      const d = s[i + 1] - s[i], over = Math.abs(d) - REPOSE;
      if (over <= 0) continue;
      const hi = d > 0 ? i : i + 1, lo = d > 0 ? i + 1 : i;
      const m = Math.min(over * 0.4, k[hi] - s[hi]);
      if (m <= 0) continue;
      s[hi] += m; s[lo] -= m;
      if (m > most) most = m;
    }
    return (this.moving = most > 0.15);
  }
}
