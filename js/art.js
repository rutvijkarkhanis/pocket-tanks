// Characters and items, drawn in code. Shared by the battlefield and the interface.
import { rad } from './util.js';

export const CRAB_COLORS = [
  { body: '#f4543f', dark: '#b52d2b', light: '#ff8a6b' },
  { body: '#3f6fe8', dark: '#2443a8', light: '#7fa6ff' },
];

const TAU = Math.PI * 2;
function disc(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function oval(c, x, y, a, b, rot, fill) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); }
function line(c, pts, w, color) {
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
}
function shape(c, pts, fill) {
  c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
}
function star(c, r, inner, n, fill, spin = 0) {
  c.fillStyle = c.strokeStyle = fill; c.lineWidth = r * 0.25; c.lineJoin = 'round'; c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = spin + (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? inner : r;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.closePath(); c.fill(); c.stroke();
}

const DRAW = {
  pebble(c) { oval(c, 0, 0, 11, 8.5, 0.2, '#6d7b86'); oval(c, -2, -2.5, 6.5, 3.5, 0.2, '#a3b0b8'); },
  skimmer(c) { oval(c, 0, 1, 13, 5, 0, '#4c5a68'); oval(c, -1, -0.5, 11, 3, 0, '#8d9ca8'); line(c, [[-7, 1.5], [7, 2]], 1.4, '#e9eef0'); },
  coconut(c) {
    disc(c, 0, 0, 12, '#5f3a24'); oval(c, -3, -4, 6, 4.5, -0.5, '#8a5a38');
    disc(c, 4, -2, 1.8, '#2f1a10'); disc(c, 7.5, 1.5, 1.8, '#2f1a10'); disc(c, 3.5, 3.5, 1.8, '#2f1a10');
  },
  urchin(c) {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; line(c, [[0, 0], [Math.cos(a) * 13, Math.sin(a) * 13]], 2, '#4b1f5e'); }
    disc(c, 0, 0, 7.5, '#6d3088'); disc(c, -2, -2.5, 3, '#a865c4');
  },
  starfish(c) { star(c, 11.5, 5, 5, '#ff8a2a'); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; disc(c, Math.cos(a) * 6, Math.sin(a) * 6, 1.4, '#ffd09a'); } disc(c, 0, 0, 1.8, '#ffd09a'); },
  arm(c) { oval(c, 0, 0, 7, 3.4, 0, '#ff8a2a'); disc(c, 1, 0, 1.3, '#ffd09a'); },
  gull(c) { // a paper cone of chips
    shape(c, [[-8, -2], [8, -2], [1, 13]], '#fdfdf8'); shape(c, [[1, -2], [8, -2], [1, 13]], '#cfd9dc');
    [[-6, -9], [-2.5, -12], [1, -10], [4.5, -11]].forEach(([x, y]) => line(c, [[x, y], [x * 0.7, -1]], 3, '#ffc93d'));
    shape(c, [[-8, -2], [8, -2], [6.5, 1], [-6.5, 1]], '#f4543f');
  },
  egg(c) { oval(c, 0, 0, 5.5, 7.5, 0, '#dff0ee'); oval(c, -1.5, -2, 2, 3, 0, '#fff'); disc(c, 2, 2, 1, '#7f9a98'); },
  puffer(c) {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; line(c, [[0, 0], [Math.cos(a) * 13, Math.sin(a) * 13]], 2, '#c98a12'); }
    disc(c, 0, 0, 10, '#ffcf3f'); oval(c, 0, 5, 7.5, 4.5, 0, '#fff6d8');
    disc(c, 4.5, -3, 3, '#fff'); disc(c, 5.3, -3, 1.5, '#1c2b33'); oval(c, 8, 2.5, 2, 1.3, 0, '#e07a3a'); shape(c, [[-9, 0], [-15, -4], [-15, 4]], '#e8a81e');
  },
  eel(c) {
    c.strokeStyle = '#0c6f63'; c.lineWidth = 6; c.lineCap = 'round';
    const wave = () => { c.beginPath(); c.moveTo(-11, 3); c.bezierCurveTo(-6, -10, 0, 12, 9, -3); c.stroke(); };
    wave(); c.strokeStyle = '#2ed3b0'; c.lineWidth = 2.4; wave();
    disc(c, 9.5, -3.5, 4, '#0c6f63'); disc(c, 10.5, -4.5, 1.4, '#fff');
    line(c, [[-6, -11], [-9, -6], [-5, -6], [-8, -1]], 1.8, '#ffe95c');
  },
  whelk(c) {
    shape(c, [[14, 0], [-7, -9], [-11, 0], [-7, 9]], '#e9a48f'); shape(c, [[14, 0], [-11, 0], [-7, 9]], '#c3705f');
    [[-5, 8], [0, 5.8], [5, 3.6]].forEach(([x, h]) => line(c, [[x - 1, -h], [x + 1.5, h]], 1.8, '#fbe0d2'));
  },
  clam(c) {
    c.fillStyle = '#b05f8c'; c.beginPath(); c.arc(0, 1, 12, 0, Math.PI); c.fill();
    c.fillStyle = '#eaa3c6'; c.beginPath(); c.arc(0, -1, 12, Math.PI, 0); c.fill();
    [-0.6, 0, 0.6].forEach((a) => line(c, [[0, -1], [Math.sin(a) * 10, -1 - Math.cos(a) * 9]], 1.4, '#b05f8c'));
    disc(c, 0, 0, 3.2, '#fff');
  },
  pearl(c) { disc(c, 0, 0, 5.5, '#e3d5ee'); disc(c, -1.6, -1.8, 2.2, '#fff'); },
  fish(c) {
    shape(c, [[-7, 0], [-15, -7], [-13, 0], [-15, 7]], '#1c6fa8'); oval(c, 1, 0, 11, 5, 0, '#2b93d1'); oval(c, 1, 2.2, 9, 2.6, 0, '#d9f2fb');
    shape(c, [[2, -2], [-9, -14], [-3, -2]], '#8bd3f2'); disc(c, 8, -1, 2, '#fff'); disc(c, 8.5, -1, 1, '#12222b');
  },
  castle(c) {
    c.fillStyle = '#e8bf74'; c.fillRect(-11, -1, 22, 12); c.fillRect(-12, -8, 7, 19); c.fillRect(5, -8, 7, 19);
    c.fillStyle = '#c9974a'; c.fillRect(8.5, -8, 3.5, 19); c.fillRect(-8.5, -8, 3.5, 19);
    [-12, -7.4, 5, 9.6].forEach((x) => { c.fillStyle = '#e8bf74'; c.fillRect(x, -11, 2.4, 3.5); });
    c.fillStyle = '#7c5423'; c.beginPath(); c.arc(0, 6, 3.4, Math.PI, 0); c.lineTo(3.4, 11); c.lineTo(-3.4, 11); c.fill();
    line(c, [[0, -1], [0, -12]], 1.4, '#7c5423'); shape(c, [[0, -13], [7, -10.5], [0, -8]], '#f4543f');
  },
  anchor(c) {
    c.strokeStyle = '#36424f'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 10.5, 0.35, Math.PI - 0.35); c.stroke();
    line(c, [[0, -8], [0, 10]], 4, '#5b6b80'); line(c, [[-6, -4], [6, -4]], 3.4, '#5b6b80');
    c.strokeStyle = '#94a6bb'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, -11, 3.2, 0, TAU); c.stroke();
    shape(c, [[-13, 1], [-6, 3], [-11, 8]], '#36424f'); shape(c, [[13, 1], [6, 3], [11, 8]], '#36424f');
  },
  kelp(c) { [-0.8, 0, 0.8].forEach((a) => { c.save(); c.rotate(a); line(c, [[0, 10], [-3, 2], [3, -5], [0, -12]], 4, '#2c8a5c'); line(c, [[0, 8], [-2, 2], [2, -5]], 1.4, '#8fe0a8'); c.restore(); }); disc(c, 0, 5, 4.5, '#7c4a21'); },
  bottle(c) { c.fillStyle = '#8fe0f5bb'; c.beginPath(); c.roundRect(-8, -5, 16, 17, 5); c.fill(); c.fillRect(-3.5, -12, 7, 8); c.fillStyle = '#a56a3a'; c.fillRect(-4, -15, 8, 5); shape(c, [[2, -3], [-5, 4], [-0.5, 4], [-3, 10], [5, 2], [0.5, 2]], '#ffd23f'); },
  toss(c) { oval(c, 0, 0, 8, 6.5, 0.2, '#6d7b86'); oval(c, -1.5, -2, 4.5, 2.6, 0.2, '#c3ced4'); },
  jelly(c) {
    [-7, -2.5, 2.5, 7].forEach((x, i) => line(c, [[x, 0], [x + 2, 5], [x - 1.5, 9], [x + 1, 13 - (i % 3)]], 2, '#c86bd8'));
    c.fillStyle = '#e58af0'; c.beginPath(); c.arc(0, 0, 11, Math.PI, 0); c.quadraticCurveTo(0, 5, -11, 0); c.fill(); oval(c, -4, -6, 3.5, 2.2, -0.5, '#fbdcff');
  },
  geyser(c) {
    [[-6, 0.5], [0, 0], [6, -0.5]].forEach(([x, a], i) => line(c, [[x * 0.3, 8], [x, i === 1 ? -12 : -6]], 5, '#7fd6f0'));
    line(c, [[0, 8], [0, -10]], 2, '#fff'); [[-8, -9], [8, -9], [0, -15]].forEach(([x, y]) => disc(c, x, y, 2.4, '#bfefff'));
    oval(c, 0, 9, 11, 4, 0, '#5b6b80'); oval(c, 0, 8, 6, 2, 0, '#1f3a4a');
  },
  snipe(c) { disc(c, 0, 0, 7, '#2443a8'); disc(c, -2, -2, 3, '#7fa6ff'); },
  limpet(c) {
    [[-6, 4, 7], [6, 5, 6.5], [0, -5, 7.5]].forEach(([x, y, r]) => {
      disc(c, x, y, r, '#3b8f7a'); disc(c, x - 1, y - 1, r * 0.68, '#7ecbb2'); disc(c, x - 1.5, y - 1.5, r * 0.26, '#e8fbf3');
    });
  },
};
/** Draw an item centred on the origin, about 26 units wide. */
export function drawItem(c, id) { DRAW[id]?.(c); }

const SHELL_ART = {
  keg(c) { c.save(); c.translate(0, 20); c.scale(1.15, 1.2); drawBlock(c, { kind: 'keg', w: 34, h: 34, y: 0 }); c.restore(); },
  moon(c) {
    disc(c, 0, 0, 25, '#b98560'); disc(c, -2, -3, 21.5, '#e9bf93'); 
    c.strokeStyle = '#9a6244'; c.lineWidth = 3.4; c.beginPath();
    for (let a = 0; a < 12.5; a += 0.2) { const r = 1.75 * a; c.lineTo(-3 + Math.cos(a) * r, -2 + Math.sin(a) * r); }
    c.stroke(); oval(c, -9, -14, 7, 3.5, -0.6, '#fbe6cb');
  },
  turban(c) {
    [[2, 9, 27, 15], [-2, -5, 21, 12], [-6, -17, 14, 9], [-9, -27, 8, 6]].forEach(([x, y, a, b]) => {
      oval(c, x, y, a, b, -0.22, '#2f7f74'); oval(c, x - 2, y - 2.5, a - 3, b - 4, -0.22, '#58b8a2');
      for (let k = -2; k <= 2; k++) oval(c, x + k * a * 0.36, y - 1 - k * a * 0.08, 2.4, 3.2, -0.2, '#f4f0d6');
    });
  },
  can(c) {
    c.save(); c.rotate(-0.28);
    c.fillStyle = '#8b9aa3'; c.fillRect(-24, -23, 48, 44); c.fillStyle = '#c4d0d6'; c.fillRect(-24, -23, 48, 10);
    c.fillStyle = '#f7c62f'; c.fillRect(-24, -12, 48, 23); c.fillStyle = '#d99b12'; c.fillRect(-24, 5, 48, 6);
    [-18, 15].forEach((y) => line(c, [[-24, y], [24, y]], 1.6, '#6f7e87'));
    c.save(); c.translate(-1, -1); c.scale(0.95, 0.95); DRAW.fish(c); c.restore();
    oval(c, -24, -1, 5, 22, 0, '#dfe7ea'); oval(c, -24, -1, 3, 17, 0, '#95a4ad'); c.restore();
  },
  cup(c) {
    c.save(); c.rotate(-0.3);
    c.strokeStyle = '#dbe6ea'; c.lineWidth = 6; c.beginPath(); c.arc(-24, 0, 10, 0.9, 5.4); c.stroke();
    c.fillStyle = '#f7fbfb'; c.beginPath(); c.moveTo(-25, 20); c.bezierCurveTo(-26, -12, -14, -24, 0, -24); c.bezierCurveTo(14, -24, 26, -12, 25, 20); c.fill();
    c.fillStyle = '#cfdde2'; c.beginPath(); c.moveTo(25, 20); c.bezierCurveTo(26, -12, 14, -24, 4, -24); c.bezierCurveTo(16, -10, 14, 6, 12, 20); c.fill();
    c.fillStyle = '#2d6fb7'; c.fillRect(-25.4, 11, 50.8, 5); c.fillStyle = '#eef5f6'; c.fillRect(-10, -29, 20, 6);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; disc(c, -4 + Math.cos(a) * 5, -4 + Math.sin(a) * 5, 3.6, '#e8557a'); } disc(c, -4, -4, 3, '#ffd54a');
    c.restore();
  },
};
// Hats sit on top of the shell, brim at the origin.
const HATS = {
  scarf(c) { oval(c, 0, 1, 15, 5, 0, '#ffd23f'); oval(c, 0, -2, 12, 6, 0, '#ffd23f'); shape(c, [[-12, 0], [-24, -5], [-22, 5]], '#e0a800'); [-6, 0, 6].forEach((x) => disc(c, x, -2, 1.7, '#f4543f')); },
  visor(c) { oval(c, 9, 1, 15, 3.5, 0.08, '#c3341f'); c.fillStyle = '#fff'; c.beginPath(); c.arc(-1, 0, 12, Math.PI, 0); c.fill(); c.fillStyle = '#f4543f'; c.fillRect(-3, -9, 4, 7); c.fillRect(-4.5, -7.5, 7, 4); },
  patch(c) { oval(c, 0, 0, 20, 5, 0, '#1c2b33'); c.fillStyle = '#1c2b33'; c.beginPath(); c.moveTo(-16, 0); c.quadraticCurveTo(0, -27, 16, 0); c.fill(); disc(c, 0, -8, 4, '#fff'); disc(c, -1.5, -8.5, 1, '#1c2b33'); disc(c, 1.5, -8.5, 1, '#1c2b33'); },
  chef(c) { c.fillStyle = '#e8eeef'; c.fillRect(-10, -9, 20, 10); [[-8, -14, 8], [0, -18, 9], [8, -14, 8]].forEach(([x, y, r]) => disc(c, x, y, r, '#fff')); },
  flower(c) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; disc(c, Math.cos(a) * 6, -4 + Math.sin(a) * 6, 5, '#fff'); } disc(c, 0, -4, 4, '#ffd23f'); },
  goggles(c) { line(c, [[-16, 2], [16, 2]], 5, '#7c4a21'); [-7, 7].forEach((x) => { disc(c, x, -1, 7, '#c9a13b'); disc(c, x, -1, 4.6, '#8fe0f5'); disc(c, x - 1.5, -2.5, 1.4, '#fff'); }); },
  bowler(c) { oval(c, 0, 0, 18, 4, 0, '#3b2a24'); c.fillStyle = '#4e382f'; c.beginPath(); c.arc(0, -1, 12, Math.PI, 0); c.fill(); c.fillStyle = '#c98b4a'; c.fillRect(-12, -5, 24, 3.5); },
  pearls(c) { [-14, -8, -2, 4, 10].forEach((x, i) => { disc(c, x, Math.abs(i - 2) * 1.6 - 3, 4, '#e3d5ee'); disc(c, x - 1, Math.abs(i - 2) * 1.6 - 4, 1.5, '#fff'); }); },
  admiral(c) { c.fillStyle = '#20386e'; c.beginPath(); c.moveTo(-22, 2); c.quadraticCurveTo(0, -30, 22, 2); c.quadraticCurveTo(0, -5, -22, 2); c.fill(); line(c, [[-20, 1], [0, -4], [20, 1]], 2.6, '#ffd23f'); disc(c, 0, -9, 3, '#ffd23f'); },
  crown(c) { shape(c, [[-14, 2], [-17, -15], [-7, -7], [0, -19], [7, -7], [17, -15], [14, 2]], '#ffd23f'); c.fillStyle = '#e0a800'; c.fillRect(-14, -2, 28, 4); disc(c, 0, -9, 2.6, '#f4543f'); },
};
HATS.pot = (c) => { c.fillStyle = '#7b8896'; c.beginPath(); c.roundRect(-17, -17, 34, 19, 4); c.fill(); c.fillStyle = '#a9b5c0'; c.fillRect(-13, -15, 6, 14); line(c, [[-20, 2], [20, 2]], 4, '#4f5b68'); };
const CRACKS = [
  [[-16, -14], [-8, -8], [-10, 0], [-2, 5]],
  [[10, -20], [6, -10], [12, -4], [7, 6]],
  [[-20, 6], [-10, 8], [-6, 16], [4, 14]],
];

/**
 * Hermit crab standing on the origin, roughly 70 units wide.
 * o: { shell, hat, color (an index into CRAB_COLORS, or { body, dark, light }), angle, health 0..1, t, walk, look:[x,y], held, ko, throwing 0..1 }
 */
export const paint = (color) => CRAB_COLORS[color] || color;
export function drawCrab(c, o) {
  const { body, dark, light } = paint(o.color), t = o.t || 0;
  const left = o.angle > 90, e = left ? 180 - o.angle : o.angle, bob = Math.sin(t * 2.4) * 1.1;
  c.save();
  if (left) c.scale(-1, 1);

  for (let i = 0; i < 4; i++) { // legs
    const s = o.walk ? Math.sin(t * 16 + i * 1.7) * 5 : 0, x = -10 + i * 9;
    line(c, [[x, -12], [x + (i - 1) * 5, -15 + bob], [x + (i - 1.2) * 9 + s, -Math.max(0, s)]], 5, i % 2 ? body : dark);
  }
  c.save(); // shell
  c.translate(-11, -31 + bob); c.rotate(o.ko ? -0.5 : 0);
  SHELL_ART[o.shell](c);
  if (o.shell !== 'keg') CRACKS.forEach((k, i) => { if (o.health < [0.7, 0.45, 0.22][i]) { line(c, k, 3.6, '#2a1a1f'); line(c, k.map(([x, y]) => [x + 1.4, y + 1.4]), 1, '#ffffff88'); } });
  if (HATS[o.hat]) { c.translate(...{ moon: [-2, -23], turban: [-9, -31], can: [-6, -21], cup: [-7, -25] }[o.shell]); c.rotate(-0.16); HATS[o.hat](c); }
  c.restore();

  oval(c, 13, -16 + bob, 17, 12, 0.1, dark); oval(c, 13, -18 + bob, 15.5, 10, 0.1, body); oval(c, 10, -22 + bob, 8, 3.6, 0, light);
  c.strokeStyle = '#4a1420'; c.lineWidth = 2; c.beginPath(); // mouth
  if (o.ko) c.arc(20, -10 + bob, 4, Math.PI, 0); else c.arc(19, -16 + bob, 4.5, 0.2, 2.6);
  c.stroke();

  const claw = (s, open) => { // pincer pointing along +x
    c.save(); c.scale(s, s);
    c.fillStyle = dark; c.beginPath(); c.moveTo(-5, 0); c.bezierCurveTo(-3, 13, 12, 12, 19, 3 + open); c.bezierCurveTo(12, 5, 7, 4, 4, 0); c.fill();
    c.fillStyle = body; c.beginPath(); c.moveTo(-5, 1); c.bezierCurveTo(-5, -15, 12, -15, 21, -3 - open); c.bezierCurveTo(12, -4, 8, -1, 4, 1); c.fill();
    c.strokeStyle = light; c.lineWidth = 2; c.beginPath(); c.moveTo(-1, -7); c.quadraticCurveTo(6, -12, 13, -8); c.stroke(); c.restore();
  };
  c.save(); c.translate(29, -7 + bob); c.rotate(0.25); claw(0.55, 1); c.restore();

  const blink = o.ko || (t * 0.37) % 1 > 0.965; // eyes
  [[11, 9], [20, 22]].forEach(([a, b], i) => {
    const y = -43 + i * 2 + bob;
    line(c, [[a, -24 + bob], [b, y]], 3.6, dark); disc(c, b, y, 6.4, '#fff');
    if (o.ko) { line(c, [[b - 3, y - 3], [b + 3, y + 3]], 2, '#1b2430'); line(c, [[b + 3, y - 3], [b - 3, y + 3]], 2, '#1b2430'); }
    else if (blink) { disc(c, b, y, 6.6, body); line(c, [[b - 5, y + 1], [b + 5, y + 1]], 1.6, dark); }
    else {
      let lx = 1, ly = -0.2;
      if (o.look) { lx = o.look[0] * (left ? -1 : 1); ly = o.look[1]; const l = Math.hypot(lx, ly) || 1; lx /= l; ly /= l; }
      disc(c, b + lx * 2.6, y + ly * 2.6, 3.2, '#1b2430'); disc(c, b + lx * 2.6 - 1, y + ly * 2.6 - 1.2, 1.1, '#fff');
    }
  });

  if (!o.ko) { // throwing arm
    const a = -rad(e), reach = 19 + (o.throwing || 0) * 9, x = 8 + Math.cos(a) * reach, y = -22 + bob + Math.sin(a) * reach;
    line(c, [[8, -20 + bob], [x, y]], 7, dark); line(c, [[8, -21 + bob], [x, y - 1]], 3.5, body);
    c.translate(x, y); c.rotate(a);
    if (o.held) { c.save(); c.translate(16, -1); c.scale(0.72, 0.72); drawItem(c, o.held); c.restore(); }
    claw(0.95, o.held ? 4 : 1);
  }
  c.restore();
}

/** The gull that answers Gull bait. */
/** A squatter on the move. q: { type, size, dir, t, hp, max, fly, air, stun, tangled, sting } plus its look from WALKERS. */
export function drawWalker(c, q, look, still = false) {
  const k = 0.7 * (q.size || 1);
  c.save(); c.scale(k, k);
  if (q.air) c.rotate(Math.sin(q.t * 14) * 0.5);
  if (q.fly) { // hangs from a kite
    line(c, [[-6, -34], [-10, -78]], 2, '#fff');
    c.save(); c.translate(-12, -100); c.rotate(Math.sin(q.t * 3) * 0.12);
    shape(c, [[0, -34], [30, 0], [0, 30], [-30, 0]], '#ffd23f'); shape(c, [[0, -34], [30, 0], [0, 0]], '#f4543f'); shape(c, [[0, 30], [-30, 0], [0, 0]], '#f4543f');
    line(c, [[-30, 0], [30, 0]], 2, '#7c4a21'); line(c, [[0, -34], [0, 30]], 2, '#7c4a21'); c.restore();
  }
  const f = q.hp / q.max;
  drawCrab(c, { shell: look.shell, hat: look.hat, color: look.color, angle: q.dir > 0 ? 35 : 145, health: f < 0.35 ? 0.2 : f < 0.7 ? 0.5 : 1, t: q.t, walk: !still && !q.stun && !q.fly, look: [q.dir, -0.1], ko: q.stun > 0 && !q.tangled });
  if (q.tangled) [-14, 0, 14].forEach((x) => line(c, [[x - 8, -2], [x + 4, -14], [x - 5, -26], [x + 6, -38]], 4, '#2c8a5c'));
  if (q.sting > 0) for (let i = 0; i < 3; i++) disc(c, Math.sin(q.t * 5 + i * 2) * 20, -30 + Math.cos(q.t * 4 + i * 2) * 16, 3, '#e58af0');
  if (q.stun > 0 && !q.tangled) for (let i = 0; i < 3; i++) { c.save(); c.translate(8 + Math.cos(q.t * 6 + i * 2.1) * 18, -62 + Math.sin(q.t * 6 + i * 2.1) * 5); star(c, 4, 2, 5, '#ffd23f'); c.restore(); }
  c.restore();
}
export function drawGull(c, t, dir) {
  c.save(); c.scale(dir, 1);
  const f = Math.sin(t * 11) * 15;
  shape(c, [[-4, -2], [-20, -10 - f], [-34, -4 - f * 1.3], [-14, 4]], '#b9c8d0');
  oval(c, 0, 0, 20, 8.5, -0.06, '#fff'); oval(c, 0, 3.5, 16, 4, 0, '#dbe5ea'); shape(c, [[-16, -2], [-30, -4], [-28, 4]], '#eef4f6');
  shape(c, [[8, -3], [-2, -16 - f], [-14, -14 - f * 1.4], [-10, 2]], '#d3dfe5');
  disc(c, 19, -6, 7.5, '#fff'); disc(c, 21, -8, 1.5, '#1b2430'); shape(c, [[25, -8], [37, -4], [25, -2]], '#ffab2e');
  c.restore();
}

/** A fort block centred on the origin. hurt: it has taken a knock. */
export function drawBlock(c, b, hurt) {
  const { w, h } = b, x = -w / 2, y = -h / 2;
  if (b.kind === 'crab') { // a squatter: a small rival crab, facing the player
    const k = b.big ? 0.84 : 0.66;
    c.save(); c.translate(3, h / 2); c.scale(k, k);
    drawCrab(c, { shell: b.shell, color: 1, angle: 150, health: hurt ? 0.4 : 1, t: b.x, look: [-1, hurt ? 0.6 : -0.1] });
    c.restore();
    return;
  }
  if (b.kind === 'keg') {
    c.save(); c.translate(0, h / 2); c.scale(w / 34, h / 34);
    c.fillStyle = '#b5332e'; c.beginPath(); c.moveTo(-13, 0); c.quadraticCurveTo(-19, -17, -13, -34); c.lineTo(13, -34); c.quadraticCurveTo(19, -17, 13, 0); c.fill();
    c.fillStyle = '#7d1a1a'; c.beginPath(); c.moveTo(5, 0); c.quadraticCurveTo(11, -17, 5, -34); c.lineTo(13, -34); c.quadraticCurveTo(19, -17, 13, 0); c.fill();
    c.fillStyle = '#ffd23f'; c.fillRect(-15.5, -29, 31, 4); c.fillRect(-15.5, -9, 31, 4);
    c.translate(-1, -17); star(c, 6, 2.6, 6, '#ffd23f'); c.restore();
    return;
  }
  const [face, edge, lite] = { wood: ['#c98b4a', '#8a5526', '#e3ab6c'], stone: ['#8f98a3', '#5d6672', '#b4bcc6'], glass: ['#8fe0d6cc', '#3fa79bcc', '#e6fffbcc'] }[b.kind];
  c.fillStyle = edge; c.fillRect(x, y, w, h);
  c.fillStyle = face; c.fillRect(x + 2, y + 2, w - 4, h - 5);
  c.fillStyle = lite; c.fillRect(x + 2, y + 2, w - 4, 3);
  c.strokeStyle = edge; c.lineWidth = 1.5; c.beginPath();
  if (b.kind === 'wood') { // grain along the long side
    if (w >= h) for (let i = 1; i < 3; i++) { c.moveTo(x + 5, y + (h * i) / 3); c.lineTo(x + w - 5, y + (h * i) / 3); }
    else for (let i = 1; i < 3; i++) { c.moveTo(x + (w * i) / 3, y + 5); c.lineTo(x + (w * i) / 3, y + h - 5); }
  } else if (b.kind === 'stone') { c.moveTo(x + w * 0.2, y + h * 0.35); c.lineTo(x + w * 0.45, y + h * 0.35); c.moveTo(x + w * 0.55, y + h * 0.7); c.lineTo(x + w * 0.8, y + h * 0.7); }
  else { c.strokeStyle = '#ffffffcc'; c.moveTo(x + 5, y + h - 4); c.lineTo(x + Math.min(w * 0.4, 22), y + 4); }
  c.stroke();
  if (hurt) line(c, [[x + w * 0.3, y + 2], [x + w * 0.45, y + h * 0.4], [x + w * 0.35, y + h * 0.6], [x + w * 0.55, y + h - 2]], 2.2, '#2a1a1f');
}

/** A booster icon centred on the origin, about 26 wide. */
export function drawBoost(c, id) {
  if (id === 'spy') {
    c.save(); c.rotate(-0.5);
    c.fillStyle = '#7c5423'; c.fillRect(-13, -3, 10, 6); c.fillStyle = '#a56a30'; c.fillRect(-4, -4.5, 9, 9);
    c.fillStyle = '#ffd23f'; c.fillRect(-4.5, -5, 2.5, 10); c.fillRect(4, -6.5, 3, 13); c.fillStyle = '#c98b4a'; c.fillRect(6, -6, 6, 12);
    oval(c, 12.5, 0, 2.4, 6.4, 0, '#9fe3f5'); c.restore();
  } else if (id === 'power') {
    star(c, 13, 7, 8, '#ffd23f'); c.save(); c.rotate(-0.5); c.scale(0.75, 0.75); DRAW.whelk(c); c.restore();
  } else if (id === 'again') {
    c.strokeStyle = '#2a9d8f'; c.lineWidth = 4; c.lineCap = 'round';
    for (const a of [0, Math.PI]) {
      c.save(); c.rotate(a); c.beginPath(); c.arc(0, 0, 9, -2.6, -0.4); c.stroke();
      shape(c, [[12.5, -1], [4.5, -3], [9, -10]], '#2a9d8f'); c.restore();
    }
  } else { // tremor: a cracked slab with shake marks
    c.fillStyle = '#8f98a3'; c.fillRect(-10, -3, 20, 12); c.fillStyle = '#b4bcc6'; c.fillRect(-10, -3, 20, 3);
    line(c, [[-2, -3], [1, 2], [-2, 5], [1, 9]], 2, '#2a1a1f');
    for (const d of [-1, 1]) { line(c, [[d * 13, -9], [d * 10, -5]], 2.4, '#ff8a2a'); line(c, [[d * 6, -12], [d * 5, -7]], 2.4, '#ff8a2a'); }
  }
}
