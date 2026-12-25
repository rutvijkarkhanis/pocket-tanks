import { clamp, lerp, rng, smooth } from './util.js';
import { W, H } from './terrain.js';

import { drawCrab, drawGull, drawItem, drawBlock, drawWalker, paint } from './art.js';
import { WALKERS } from './stages.js';
import { CREW } from './characters.js';

const TAU = Math.PI * 2;
const SCENES = {
  bar:   { sky: ['#ff9f8f', '#ffd9b8'], orb: ['#fff6df', 330, 330, 52], cloud: '#fff0e4', far: '#d98f97', mid: '#a5607a', sea: ['#6fc6c4', '#2f9aa3'], sand: ['#f6cf94', '#b9744d'], wet: '#a8694c', rock: ['#7a5266', '#4d3147'], water: ['#46c2bb', '#0f6f83'], foam: '#f2fffb' },
  shelf: { sky: ['#2fb4ea', '#b6ecf2'], orb: ['#fffbe0', 1230, 210, 48], cloud: '#ffffff', far: '#7fc3cf', mid: '#3f8f9f', sea: ['#35b9cf', '#0f87ad'], sand: ['#ffe2a3', '#d29a58'], wet: '#c18a54', rock: ['#8d8a86', '#5c5b60'], water: ['#22c1cf', '#0a5f93'], foam: '#ffffff' },
  reach: { sky: ['#c2375e', '#ff9d5c'], orb: ['#fff0b8', 820, 455, 78], cloud: '#ff7f6b', far: '#a13a63', mid: '#6b2450', sea: ['#f0765c', '#8f2f5e'], sand: ['#f0a66e', '#93445a'], wet: '#8a3f52', rock: ['#5d2a50', '#381735'], water: ['#d1546a', '#4a1c56'], foam: '#ffe6d2' },
  gut:   { sky: ['#2a2f4a', '#7a6a86'], orb: ['#d9d4e6', 420, 250, 40], cloud: '#454964', far: '#3b3f5c', mid: '#272b45', sea: ['#4a6a80', '#23364f'], sand: ['#b9a98f', '#5d5560'], wet: '#5a5360', rock: ['#3a3a52', '#1e1e30'], water: ['#3f8fa0', '#12283f'], foam: '#e6f4ff', rain: true },
  pool:  { sky: ['#0b3a4f', '#2f8f8c'], orb: ['#f3ffe9', 1120, 230, 44], cloud: '#3f8d90', far: '#1f6470', mid: '#134552', sea: ['#2a8a8c', '#0d4a5e'], sand: ['#9fc4a8', '#3f6b70'], wet: '#4a7a78', rock: ['#2a4f60', '#142f40'], water: ['#1fb09f', '#06354f'], foam: '#c9fff0', night: true },
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.panel = 0;
    this.reset('bar', 1);
  }

  /** frame: the stretch of the cove [x0, x1] the camera should fit on screen. */
  reset(cove, seed, frame = [200, W - 200]) {
    this.scene = SCENES[cove];
    this.frame = [...frame];
    this.t = 0; this.shake = 0; this.flash = 0;
    this.bits = []; this.texts = []; this.rings = []; this.gulls = []; this.zaps = []; this.bolts = [];
    this.trails = new Map(); this.ghosts = [[], []];
    this.throwing = [0, 0];
    this.cam = null; this.pan = null;
    const r = rng(seed * 7 + 3);
    this.clouds = Array.from({ length: 7 }, (_, i) => ({ x: i * 290 + r() * 120, y: 120 + r() * 230, s: 0.6 + r() * 0.8, v: 3 + r() * 5 }));
    this.stars = Array.from({ length: 70 }, () => [r() * 2200 - 300, r() * 420 - 100, 0.7 + r() * 1.5]);
    this.decor = Array.from({ length: 34 }, () => ({ x: r() * W, k: (r() * 5) | 0, s: 0.7 + r() * 0.6, f: r() < 0.5 ? -1 : 1 }));
    this.motes = Array.from({ length: 46 }, () => ({ x: r() * W, d: r(), l: 8 + r() * 26 }));
  }

  /** panel: height in CSS pixels covered by the controls. */
  resize(panel) {
    const d = Math.min(devicePixelRatio || 1, 2), w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(w * d) || this.canvas.height !== Math.round(h * d)) {
      this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d);
    }
    this.d = d; this.w = w; this.h = h; this.panel = panel;
    const room = Math.max(160, h - panel), span = this.frame[1] - this.frame[0];
    this.scale = Math.min(Math.max(w / span, 0.3), room / 560);
    this.viewW = w / this.scale;
    this.base = room - (h > w ? Math.min(room * 0.24, 280 * this.scale) : 0); // on a tall screen, lift the ground into view
  }

  get canPan() { return this.viewW < this.frame[1] - this.frame[0] - 1; }
  sx(x) { return (x - this.cam) * this.scale + this.w / 2; }
  sy(y) { return this.base - (H - y) * this.scale; }
  limit(x) { return this.canPan ? clamp(x, this.frame[0] + this.viewW / 2, this.frame[1] - this.viewW / 2) : (this.frame[0] + this.frame[1]) / 2; }

  // ---- effects -----------------------------------------------------------

  spray(n, x, y, o) {
    if (this.calm.matches) n = Math.ceil(n / 4);
    for (let i = 0; i < n && this.bits.length < 700; i++) {
      const a = (o.a ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.spread ?? 2), v = o.v * (0.3 + Math.random() * 0.8);
      this.bits.push({ x: x + (Math.random() - 0.5) * (o.w || 4), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: o.r * (0.5 + Math.random()), g: o.g ?? 500, life: 0, max: (o.life || 0.9) * (0.6 + Math.random() * 0.6), color: o.color });
    }
  }
  say(x, y, text, color, size = 24) { this.texts.push({ x, y, text, color, size, life: 0 }); }

  handle(e, game) {
    const s = this.scene, water = game.world.water;
    if (e.type === 'throw') { this.throwing[e.who] = 1; this.ghosts[e.who] = []; }
    else if (e.type === 'boom') {
      const r = e.r;
      this.shake = Math.max(this.shake, r / 9);
      this.rings.push({ x: e.x, y: e.y, r, life: 0, wet: e.wet });
      this.spray(r * 0.6, e.x, e.y, { v: 90 + r * 4.2, r: 4, color: s.sand[0], spread: 3, w: r * 0.6 });
      this.spray(r * 0.25, e.x, e.y, { v: 70 + r * 3.2, r: 6, color: s.sand[1], spread: 3.4, w: r * 0.5 });
      if (e.wet) this.spray(r * 0.6, e.x, water, { v: 120 + r * 4, r: 3.5, color: s.foam, spread: 1, w: r });
    } else if (e.type === 'splash') this.spray(clamp(e.v / 18, 6, 34), e.x, e.y, { v: clamp(e.v * 0.6, 100, 420), r: 3.2, color: s.foam, spread: 1.3, w: 16 });
    else if (e.type === 'skip') {
      this.spray(16, e.x, e.y, { v: 230, r: 3, color: s.foam, spread: 1.5, w: 20 });
      this.say(e.x, e.y - 22, e.n === 1 ? 'Skip!' : `Skip ×${e.n}`, '#ffffff', 20 + e.n * 2);
    } else if (e.type === 'hurt') {
      this.say(e.x, e.y - 14, `−${e.n}`, e.n >= 30 ? '#ffe04a' : '#ffffff', 26 + Math.min(20, e.n / 2));
      if (e.n >= 45 && e.skips) this.say(e.x, e.y - 58, 'Skip shot!', '#ffe04a', 30);
    } else if (e.type === 'heal') { if (e.n > 0) this.say(e.x, e.y - 64, `+${e.n}`, '#c9ffe0', 28); }
    else if (e.type === 'break') {
      const color = { wood: '#c98b4a', stone: '#8f98a3', glass: '#bff5ee', keg: '#ffd23f', crab: '#3f6fe8' }[e.kind];
      this.spray(e.goal ? 26 : 12, e.x, e.y, { v: e.goal ? 300 : 210, r: e.kind === 'glass' ? 3 : 4.5, color, spread: 6.3, w: e.w * 0.7 });
      if (e.goal) { this.say(e.x, e.y - 34, 'Evicted!', '#ffe04a', 26); this.shake = Math.max(this.shake, 5); }
    }
    else if (e.type === 'thump') this.say(e.x, e.y, `−${e.n}`, '#ffffff', 20);
    else if (e.type === 'streak') this.say(this.cam, 420, `×${e.n}!`, '#ffe04a', 30 + Math.min(24, e.n * 2));
    else if (e.type === 'bolt') { this.bolts.push({ x: e.x, y: e.y, life: 0 }); this.flash = this.calm.matches ? 0 : 0.12; }
    else if (e.type === 'surge') { this.shake = e.last ? 14 : 5; for (const x of [this.frame[0], this.frame[1]]) this.spray(e.last ? 60 : 26, x, water, { v: e.last ? 700 : 420, r: 6, color: s.foam, spread: 1.2, w: 120, life: 1.2 }); }
    else if (e.type === 'combo') { this.say(this.cam, 430, `Combo ×${e.n}! +1 throw`, '#ffe04a', 38); }
    else if (e.type === 'quake') this.shake = 16;
    else if (e.type === 'geyser') { this.shake = Math.max(this.shake, 8); this.spray(60, e.x, e.y, { v: 640, r: 5, color: s.foam, spread: 0.35, w: 60, life: 1.1 }); }
    else if (e.type === 'counter' && !e.soft) this.say(this.cam, 400, 'Incoming!', '#ffb3a6', 32);
    else if (e.type === 'emote') { const b = game.world.crabs[e.who]; this.say(b.x, b.y - 96, e.text, '#ffffff', 26); }
    else if (e.type === 'thud') this.spray(6, e.x, e.y, { v: 120, r: 3, color: s.sand[0] });
    else if (e.type === 'drill') this.spray(20, e.x, e.y, { v: 260, r: 3.5, color: s.sand[0], w: 14 });
    else if (e.type === 'split') this.spray(12, e.x, e.y, { v: 130, r: 3, color: '#ff8a2a', spread: 6.3, g: 200 });
    else if (e.type === 'castle') this.spray(30, e.x, e.y, { v: 200, r: 4, color: s.sand[0], w: 120 });
    else if (e.type === 'gull') this.gulls.push({ x: e.x, y: e.y - 440, dir: e.dir, life: 0 });
    else if (e.type === 'zap') { this.zaps.push({ x: e.x, life: 0 }); this.flash = this.calm.matches ? 0 : 0.35; }
    else if (e.type === 'turn') { this.pan = null; if (e.bonus) this.ghosts[0] = []; if (e.storm) this.say(this.cam ?? W / 2, 380, 'Storm! Both shells lose 6 a turn', '#ffffff', 30); }
  }

  tick(dt, game) {
    if (!game.level) { // battles: keep both crabs in the picture as they walk
      const xs = game.world.crabs.map((b) => b.x);
      this.frame[0] = Math.min(this.frame[0], Math.min(...xs) - 90); this.frame[1] = Math.max(this.frame[1], Math.max(...xs) + 90);
    }
    this.t += dt;
    this.shake *= Math.exp(-7 * dt);
    this.flash = Math.max(0, this.flash - dt);
    this.throwing = this.throwing.map((v) => Math.max(0, v - dt * 3));
    for (const b of this.bits) { b.life += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    this.bits = this.bits.filter((b) => b.life < b.max);
    for (const list of ['texts', 'rings', 'zaps', 'gulls', 'bolts']) {
      const max = { texts: 1.5, rings: 0.45, zaps: 0.7, gulls: 3, bolts: 0.4 }[list];
      this[list].forEach((o) => (o.life += dt));
      this[list] = this[list].filter((o) => o.life < max);
    }
    const seen = new Map();
    for (const s of game.world.shots) {
      const tr = this.trails.get(s) || [];
      tr.push(s.x, s.y); if (tr.length > 44) tr.splice(0, 2);
      seen.set(s, tr);
      if (s.kind === game.thrown) this.ghosts[s.owner].push(s.x, s.y);
      if (s.y > game.world.water && Math.random() < 0.4) this.spray(1, s.x, s.y, { v: 30, r: 3, g: -90, life: 0.8, color: '#ffffff99' });
    }
    this.trails = seen;

    let to = this.pan;
    if (to === null) {
      const s = game.world.shots[0], g = this.gulls[0];
      to = s ? s.x : g ? g.x : game.phase === 'settle' && this.cam !== null ? this.cam : game.world.crabs[game.phase === 'tide' ? (game.active + 1) % game.world.crabs.length : game.active].x;
    }
    if (game.phase === 'over' && game.world.crabs[game.winner]) to = game.world.crabs[game.winner].x;
    to = this.limit(to);
    this.cam = this.cam === null || !this.canPan ? to : lerp(this.cam, to, 1 - Math.exp(-5 * dt));
  }

  // ---- drawing -----------------------------------------------------------

  /** ui: { aim: bool, preview: [x,y,…], attract: bool } */
  draw(game, ui) {
    const { c, scene: s, t } = this, w = game.world;
    const jx = this.calm.matches ? 0 : Math.sin(t * 71) * this.shake, jy = this.calm.matches ? 0 : Math.cos(t * 83) * this.shake;
    const k = this.d * this.scale;
    const place = (par) => c.setTransform(k, 0, 0, k, (this.w / 2) * this.d - (lerp(W / 2, this.cam, par) - jx) * k, this.base * this.d - (H - jy) * k);
    const L = this.cam - this.viewW / 2 - 60, R = this.cam + this.viewW / 2 + 60;

    c.setTransform(1, 0, 0, 1, 0, 0);
    const horizon = this.sy(500) * this.d;
    let g = c.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, s.sky[0]); g.addColorStop(1, s.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, this.canvas.width, this.canvas.height);

    place(0.1);
    if (s.night) { c.fillStyle = '#e9fff4'; for (const [x, y, r] of this.stars) { c.globalAlpha = 0.45 + 0.4 * Math.sin(t + x); c.fillRect(x, y, r, r); } c.globalAlpha = 1; }
    const [oc, ox, oy, or] = s.orb;
    c.fillStyle = oc;
    for (const [m, a] of [[2.5, 0.12], [1.6, 0.2], [1, 1]]) { c.globalAlpha = a; c.beginPath(); c.arc(ox, oy, or * m, 0, TAU); c.fill(); }
    if (s.night) { c.globalAlpha = 0.35; c.fillStyle = '#a9cfc0'; for (const [x, y, r] of [[-12, -8, 10], [14, 6, 7], [-4, 18, 6]]) { c.beginPath(); c.arc(ox + x, oy + y, r, 0, TAU); c.fill(); } }
    c.globalAlpha = 0.85; c.fillStyle = s.cloud;
    for (const o of this.clouds) {
      const x = ((o.x + t * o.v + 400) % 2500) - 450;
      c.beginPath();
      c.moveTo(x - 90 * o.s, o.y); 
      c.bezierCurveTo(x - 100 * o.s, o.y - 34 * o.s, x - 50 * o.s, o.y - 40 * o.s, x - 38 * o.s, o.y - 30 * o.s);
      c.bezierCurveTo(x - 24 * o.s, o.y - 74 * o.s, x + 34 * o.s, o.y - 68 * o.s, x + 38 * o.s, o.y - 30 * o.s);
      c.bezierCurveTo(x + 66 * o.s, o.y - 46 * o.s, x + 104 * o.s, o.y - 28 * o.s, x + 96 * o.s, o.y); c.fill();
    }
    c.globalAlpha = 1;

    place(0.25); this.headland(s.far, 0.55, 1180, false);
    place(0.4); this.headland(s.mid, 0.9, 330, true);

    place(1);
    g = c.createLinearGradient(0, 500, 0, H); g.addColorStop(0, s.sea[0]); g.addColorStop(1, s.sea[1]);
    c.fillStyle = g; c.fillRect(L, 500, R - L, 700);
    c.strokeStyle = s.foam; c.lineCap = 'round';
    for (let i = 0; i < 26; i++) { // glints on the far sea
      const y = 510 + (i % 9) * 13, x = ((i * 397 + t * 9) % 2100) - 250;
      c.globalAlpha = 0.18 + 0.16 * Math.sin(t * 1.3 + i * 2); c.lineWidth = 1.5 + (i % 9) * 0.25;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26 + (i % 5) * 16, y); c.stroke();
    }
    c.globalAlpha = 1;

    this.ground(w, L, R);
    this.drawDecor(w);
    if (ui.aim) this.aimGuide(game, ui);
    for (const q of w.blocks) { c.save(); c.translate(q.x, q.y); drawBlock(c, q, q.hp < q.max); c.restore(); }
    game.helpers.forEach((h, i) => { // the crew, standing behind you
      const x = game.helperX(i), up = Math.max(0, 0.35 - (game.time - (h.threw ?? -9))) * 60, who = CREW[h.id];
      c.save(); c.translate(x, w.terrain.at(x) - up); c.scale(0.74, 0.74);
      drawCrab(c, { shell: who.shell, hat: who.hat, color: who.color, angle: up ? 80 : 45, health: 1, t: t + i * 2.3, throwing: up / 20 });
      c.restore();
    });
    for (const q of w.walkers) { c.save(); c.translate(q.x, q.y); drawWalker(c, q, WALKERS[q.type]); c.restore(); }
    w.crabs.forEach((b, i) => this.crab(game, b, i, ui));
    for (const [shot, tr] of this.trails) this.shot(shot, tr);
    for (const o of this.gulls) {
      const p = o.life - 1.35;
      c.save(); c.translate(o.x + p * 285 * o.dir, o.y + p * p * -60); drawGull(c, t, o.dir); c.restore();
    }
    this.sea(w, L, R);
    this.menace(game);
    this.effects(w);
    if (game.level?.dark && !ui.attract) this.night(game);

    if (ui.attract) return;
    // Arrow for anything above the top of the view.
    c.setTransform(this.d, 0, 0, this.d, 0, 0);
    for (const q of w.shots) if (this.sy(q.y) < -10) {
      const x = clamp(this.sx(q.x), 20, this.w - 20);
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, 86); c.lineTo(x - 9, 100); c.lineTo(x + 9, 100); c.fill();
    }
    // Pointer to a rival who is off screen.
    const foe = w.crabs[1 - game.active];
    if (this.canPan && ui.aim && foe) {
      const x = this.sx(foe.x), y = clamp(this.sy(foe.y - 20), 110, this.base - 30);
      if (x < -10 || x > this.w + 10) {
        const dir = x < 0 ? -1 : 1, px = dir < 0 ? 30 : this.w - 30;
        c.fillStyle = paint(foe.color).body; c.beginPath(); c.arc(px, y, 17, 0, TAU); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(px + dir * 9, y); c.lineTo(px - dir * 5, y - 8); c.lineTo(px - dir * 5, y + 8); c.fill();
      }
    }
    if (s.rain && !this.calm.matches) {
      c.strokeStyle = '#ffffff38'; c.lineWidth = 1.5; c.beginPath();
      for (let i = 0; i < 70; i++) {
        const x = ((i * 97 + t * 500) % (this.w + 200)) - 100, y = (i * 61 + t * 1300) % this.h;
        c.moveTo(x, y); c.lineTo(x - 7, y + 20);
      }
      c.stroke();
    }
    if (this.flash) { c.fillStyle = `rgba(235,255,150,${this.flash})`; c.fillRect(0, 0, this.w, this.h); }
  }

  headland(color, k, x, lighthouse) {
    const c = this.c;
    c.fillStyle = color; c.beginPath(); c.moveTo(x - 620 * k, 505);
    c.bezierCurveTo(x - 420 * k, 440, x - 330 * k, 380, x - 190 * k, 385);
    c.bezierCurveTo(x - 90 * k, 390, x - 60 * k, 340, x + 40 * k, 350);
    c.bezierCurveTo(x + 150 * k, 360, x + 160 * k, 440, x + 260 * k, 450);
    c.bezierCurveTo(x + 330 * k, 455, x + 380 * k, 490, x + 460 * k, 505); c.fill();
    if (!lighthouse) return;
    const y = 352;
    c.save(); c.translate(x + 10, y);
    c.fillStyle = '#fff4ea'; c.beginPath(); c.moveTo(-15, 4); c.lineTo(-10, -84); c.lineTo(10, -84); c.lineTo(15, 4); c.fill();
    c.fillStyle = '#e8503f'; for (const a of [-20, -62]) c.fillRect(-12.5, a, 25, 17);
    c.fillStyle = '#0003'; c.beginPath(); c.moveTo(4, 4); c.lineTo(3, -84); c.lineTo(10, -84); c.lineTo(15, 4); c.fill();
    c.fillStyle = '#33424d'; c.fillRect(-14, -88, 28, 5); c.fillRect(-8, -104, 16, 16);
    c.fillStyle = '#fff3a0'; c.fillRect(-5.5, -102, 11, 12);
    c.fillStyle = '#e8503f'; c.beginPath(); c.moveTo(-11, -104); c.quadraticCurveTo(0, -120, 11, -104); c.fill();
    if (this.scene.night) {
      const a = Math.sin(this.t * 0.5) * 0.5; c.fillStyle = '#fff3a02e';
      for (const f of [0, Math.PI]) { c.save(); c.translate(0, -96); c.rotate(a * 0.3 + f); c.beginPath(); c.moveTo(0, 0); c.lineTo(620, -46); c.lineTo(620, 46); c.fill(); c.restore(); }
    }
    c.restore();
  }

  profile(arr, off, L, R, close) {
    const c = this.c, n = arr.length - 1;
    c.beginPath(); c.moveTo(L, arr[0] + off);
    for (let i = 0; i <= n; i++) c.lineTo(i * 2, arr[i] + off);
    c.lineTo(R, arr[n] + off);
    if (close) { c.lineTo(R, close); c.lineTo(L, close); c.closePath(); }
  }

  ground(w, L, R) {
    const { c, scene: s } = this, { sand, rock } = w.terrain;
    L = Math.min(L, 0); R = Math.max(R, W);
    c.save();
    this.profile(sand, 0, L, R, 3000); c.clip();
    let g = c.createLinearGradient(0, 480, 0, 900); g.addColorStop(0, s.sand[0]); g.addColorStop(1, s.sand[1]);
    c.fillStyle = g; c.fillRect(L, 0, R - L, 3000);
    c.lineJoin = 'round';
    for (const [o, a, lw] of [[30, 0.16, 5], [62, 0.13, 8]]) { c.globalAlpha = a; c.strokeStyle = s.sand[1]; c.lineWidth = lw; this.profile(sand, o, L, R); c.stroke(); }
    c.globalAlpha = 0.45; c.fillStyle = s.wet; // damp line, a little above the water
    c.beginPath(); c.moveTo(L, 3000); c.lineTo(L, w.water - 12);
    for (let x = L; x <= R; x += 40) c.lineTo(x, w.water - 12 + Math.sin(x / 70) * 4);
    c.lineTo(R, 3000); c.fill(); c.globalAlpha = 1;
    g = c.createLinearGradient(0, 480, 0, 900); g.addColorStop(0, s.rock[0]); g.addColorStop(1, s.rock[1]);
    c.fillStyle = g; this.profile(rock, 0, L, R, 3000); c.fill();
    c.globalAlpha = 0.35; c.strokeStyle = s.sand[0]; c.lineWidth = 3; this.profile(rock, 5, L, R); c.stroke();
    c.globalAlpha = 0.6; c.strokeStyle = '#fff'; c.lineWidth = 7; this.profile(sand, 0, L, R); c.stroke();
    c.restore();
  }

  drawDecor(w) {
    const { c, scene: s } = this;
    for (const d of this.decor) {
      const y = w.terrain.at(d.x), rocky = w.terrain.rockAt(d.x) - y < 4;
      if (rocky && d.k !== 4) continue;
      const wet = y > w.water + 6;
      c.save(); c.translate(d.x, y); c.scale(d.s * d.f, d.s);
      if (d.k < 2) { // kelp below the water, beach grass above it
        const n = 4, h = wet ? Math.min(70, (y - w.water) * 0.8) : 20;
        c.strokeStyle = wet ? (s.night ? '#2fd0a0' : '#2c8a5c') : (s.night ? '#5f9d84' : '#7da04a'); c.lineWidth = wet ? 5 : 2.6; c.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const x = (i - 1.5) * (wet ? 9 : 4), lean = Math.sin(this.t * 1.4 + i + d.x) * (wet ? 7 : 2.5) + (wet ? w.current * 14 : (i - 1.5) * 6);
          c.beginPath(); c.moveTo(x, 2); c.quadraticCurveTo(x - lean * 0.4, -h * 0.5, x + lean, -h * (0.7 + (i % 2) * 0.3)); c.stroke();
        }
      } else if (d.k === 2) { c.scale(0.7, 0.7); c.translate(0, 1); drawItem(c, 'starfish'); }
      else if (d.k === 3) { c.scale(0.65, 0.65); c.translate(0, -3); drawItem(c, 'clam'); }
      else { c.fillStyle = s.rock[1]; c.beginPath(); c.ellipse(0, 1, 15, 10, 0, Math.PI, 0); c.fill(); c.fillStyle = s.rock[0]; c.beginPath(); c.ellipse(-3, -2, 9, 5, 0, Math.PI, 0); c.fill(); }
      c.restore();
    }
  }

  crab(game, b, i, ui) {
    const c = this.c, active = game.active === i && game.phase === 'aim', q = game.world.shots[0], k = b.size || 1;
    const foe = game.world.crabs[1 - i] || game.world.blocks.find((o) => o.goal) || game.world.walkers[0] || { x: b.x + 100, y: b.y };
    c.save(); c.translate(b.x, b.y);
    if (b.air) c.rotate(clamp(b.vx / 900, -0.5, 0.5));
    else c.rotate(Math.atan(game.world.terrain.slope(b.x)) * 0.6);
    c.scale(k, k);
    drawCrab(c, {
      shell: b.shell, hat: b.hat, color: b.color, angle: b.angle, health: b.hp / b.max, t: this.t + i * 1.7, ko: b.hp <= 0,
      walk: Math.abs((this.lastX?.[i] ?? b.x) - b.x) > 0.05 && !b.air, look: q ? [q.x - b.x, q.y - b.y + 40] : [foe.x - b.x, foe.y - b.y],
      held: active ? game.hands[i][game.picked[i]] : null, throwing: this.throwing[i],
    });
    c.restore();
    (this.lastX ??= [])[i] = b.x;

    if (active && !ui.attract) {
      const y = b.y - 92 * k + Math.sin(this.t * 4) * 4;
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(b.x - 11, y - 10); c.lineTo(b.x + 11, y - 10); c.lineTo(b.x, y + 5); c.fill();
    }
  }

  /** Dark levels: you can only see well near your own lantern and whatever is in the air. */
  night(game) {
    const { c } = this, me = game.world.crabs[0], x = this.sx(me.x) * this.d, y = this.sy(me.y - 30) * this.d, r = 620 * this.scale * this.d;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, '#04122400'); g.addColorStop(1, '#041224a8');
    c.fillStyle = g; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Where squatters are about to throw, and who is about to. */
  menace(game) {
    const { c, t } = this;
    for (const { from, x } of game.threats) {
      if (!game.armed({ from })) continue;
      const y = game.world.terrain.at(x), r = 40 + Math.sin(t * 6) * 4;
      c.strokeStyle = '#10343d'; c.lineWidth = 8; c.beginPath(); c.ellipse(x, y, r, r * 0.3, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#ff5a45'; c.lineWidth = 4; c.stroke();
      c.fillStyle = '#ff5a45'; c.beginPath(); c.moveTo(x - 9, y - 26); c.lineTo(x + 9, y - 26); c.lineTo(x, y - 8); c.fill();
      const by = (from.walk ? from.y - 34 * from.size : from.y - from.h / 2) - 34 + Math.sin(t * 6) * 3; // the thrower, marked with a !
      c.fillStyle = '#ff5a45'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(from.x, by, 12, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(from.x - 1.8, by - 7, 3.6, 8); c.fillRect(from.x - 1.8, by + 3, 3.6, 3.6);
    }
  }

  aimGuide(game, ui) {
    const c = this.c, old = this.ghosts[game.active], p = ui.preview, me = game.me;
    if (ui.pull) { // the slingshot band, stretched the way the finger pulled
      const a = (me.angle * Math.PI) / 180, l = 24 + me.power * 0.9, hx = me.x, hy = me.y - 26, tx = hx - Math.cos(a) * l, ty = hy + Math.sin(a) * l;
      c.strokeStyle = '#10343d'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx, hy); c.lineTo(tx, ty); c.stroke();
      c.strokeStyle = '#ffd23f'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(hx, hy); c.lineTo(tx, ty); c.stroke();
      c.fillStyle = '#ffd23f'; c.strokeStyle = '#10343d'; c.lineWidth = 3; c.beginPath(); c.arc(tx, ty, 9, 0, TAU); c.fill(); c.stroke();
    }
    c.fillStyle = '#fff';
    c.globalAlpha = 0.34;
    for (let i = 0; i < old.length; i += 12) { c.beginPath(); c.arc(old[i], old[i + 1], 2.6, 0, TAU); c.fill(); }
    for (let i = 6; i < p.length; i += 8) {
      const f = ui.spy ? 0.3 : i / p.length; // the Spyglass shows the whole path at full strength
      c.globalAlpha = 1 - f * 0.7; c.beginPath(); c.arc(p[i], p[i + 1], 6 - f * 3, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }

  shot(s, tr) {
    const c = this.c;
    c.strokeStyle = '#fff'; c.lineCap = 'round';
    for (let i = 2; i < tr.length; i += 2) {
      c.globalAlpha = (i / tr.length) * 0.5; c.lineWidth = (i / tr.length) * 9;
      c.beginPath(); c.moveTo(tr[i - 2], tr[i - 1]); c.lineTo(tr[i], tr[i + 1]); c.stroke();
    }
    c.globalAlpha = 1;
    c.save(); c.translate(s.x, s.y);
    const flat = ['fish', 'whelk', 'skimmer', 'arm'].includes(s.kind);
    if (flat) { c.rotate(Math.atan2(s.vy, s.vx)); if (s.vx < 0 && s.kind !== 'whelk') c.scale(1, -1); } else c.rotate(s.age * 7 * Math.sign(s.vx || 1));
    const k = s.kind === 'puffer' ? 1 + Math.min(0.5, s.age * 0.4) : 1.1;
    c.scale(k, k); drawItem(c, s.kind); c.restore();
  }

  sea(w, L, R) {
    const { c, scene: s, t } = this, y0 = w.water, { sand } = w.terrain;
    const wave = (x) => y0 + Math.sin(x / 52 + t * 1.7) * 3 + Math.sin(x / 23 - t * 2.3) * 1.6;
    c.save();
    c.beginPath(); // everything above the sand, so water never paints over a dune
    c.moveTo(L, -500); c.lineTo(R, -500); c.lineTo(R, sand[sand.length - 1]);
    for (let i = sand.length - 1; i >= 0; i--) c.lineTo(i * 2, sand[i]);
    c.lineTo(L, sand[0]); c.clip();
    c.beginPath(); c.moveTo(L, 1000);
    for (let x = L; x <= R; x += 12) c.lineTo(x, wave(x));
    c.lineTo(R, 1000);
    const g = c.createLinearGradient(0, y0, 0, y0 + 300);
    g.addColorStop(0, s.water[0] + 'a0'); g.addColorStop(1, s.water[1] + 'd8');
    c.fillStyle = g; c.fill();
    c.strokeStyle = s.foam; c.lineCap = 'round'; // streaks show which way the current runs
    for (const m of this.motes) {
      m.x = (m.x + w.current * 1.5 + W) % W;
      c.globalAlpha = 0.12 + 0.35 * Math.abs(w.current); c.lineWidth = 2;
      const y = y0 + 22 + m.d * 210, l = m.l * w.current * 1.6;
      c.beginPath(); c.moveTo(m.x, y); c.lineTo(m.x - l, y + 0.1); c.stroke();
    }
    c.globalAlpha = 0.95; c.lineWidth = 4; c.beginPath();
    for (let x = L; x <= R; x += 12) c.lineTo(x, wave(x));
    c.stroke();
    c.globalAlpha = 0.35; c.lineWidth = 2.5; c.beginPath();
    for (let x = L; x <= R; x += 12) c.lineTo(x, wave(x + 30) + 10);
    c.stroke(); c.restore();
  }

  effects(w) {
    const { c } = this;
    for (const r of this.rings) {
      const f = r.life / 0.45, q = r.r * (0.35 + 0.75 * smooth(f * 1.4));
      c.globalAlpha = 1 - f; c.fillStyle = r.wet ? this.scene.foam : '#fff3c4'; c.beginPath(); c.arc(r.x, r.y, q, 0, TAU); c.fill();
      c.globalAlpha = (1 - f) * 0.8; c.fillStyle = this.scene.sky[1]; c.beginPath(); c.arc(r.x, r.y, q * 0.65, 0, TAU); c.fill();
    }
    for (const b of this.bits) { c.globalAlpha = Math.min(1, (1 - b.life / b.max) * 2); c.fillStyle = b.color; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill(); }
    c.lineJoin = 'round';
    for (const z of this.zaps) {
      c.globalAlpha = 1 - z.life / 0.7; c.strokeStyle = '#f6ff8a'; c.lineWidth = 4;
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        for (let x = -330; x <= 330; x += 30) c.lineTo(z.x + x, w.water + 12 + k * 26 + Math.sin(x * 3.1 + k * 9 + Math.floor(z.life * 18) * 5) * 13);
        c.stroke();
      }
    }
    for (const b of this.bolts) {
      const x = (y) => b.x + Math.sin(y * 0.09 + b.x) * 16 * Math.min(1, (b.y - y) / 80), pts = [];
      for (let y = b.y - 620; y < b.y; y += 34) pts.push([x(y) + ((y * 7) % 13) - 6, y]);
      pts.push([b.x, b.y]);
      c.globalAlpha = 1 - b.life / 0.4;
      for (const [w2, col] of [[11, '#8fe0f5'], [4.5, '#ffffff']]) { c.strokeStyle = col; c.lineWidth = w2; c.beginPath(); pts.forEach(([px, py]) => c.lineTo(px, py)); c.stroke(); }
    }
    c.textAlign = 'center';
    for (const o of this.texts) {
      const size = Math.max(o.size, 15 / this.scale) * (o.life < 0.12 ? 0.6 + o.life * 3.4 : 1);
      c.globalAlpha = Math.min(1, (1.5 - o.life) * 2.5); c.font = `800 ${size}px Grandstander, "Trebuchet MS", sans-serif`;
      c.strokeStyle = '#10343d'; c.lineWidth = size * 0.24; c.fillStyle = o.color;
      const half = c.measureText(o.text).width / 2 + 8, x = clamp(o.x, this.cam - this.viewW / 2 + half, this.cam + this.viewW / 2 - half), y = o.y - o.life * 34;
      c.strokeText(o.text, x, y); c.fillText(o.text, x, y);
    }
    c.globalAlpha = 1;
  }
}
