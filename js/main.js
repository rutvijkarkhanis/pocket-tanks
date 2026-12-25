import { Game, LOW, HIGH } from './game.js';
import { Renderer } from './render.js';
import { ITEMS, SHELLS } from './items.js';
import { COVES } from './terrain.js';
import { DT } from './world.js';
import { drawCrab, drawItem, CRAB_COLORS } from './art.js';
import { play, setMuted, wake } from './audio.js';
import { clamp } from './util.js';

const $ = (id) => document.getElementById(id);
const RIVALS = [
  { name: 'Barnaby', short: 'Barnaby', shell: 'can', cove: 'bar', cpu: 0.15, hp: 80, line: 'Moved into your shell. Says it was empty.' },
  { name: 'Duchess Brine', short: 'Brine', shell: 'cup', cove: 'shelf', cpu: 0.4, hp: 100, line: 'Told the whole reef you walk forwards.' },
  { name: 'Old Scuttle', short: 'Scuttle', shell: 'turban', cove: 'reach', cpu: 0.58, hp: 100, line: 'Still angry about the sandwich.' },
  { name: 'Captain Nip', short: 'Nip', shell: 'moon', cove: 'pool', cpu: 0.74, hp: 110, line: 'Skips stones for a living.' },
  { name: 'Queen Undertow', short: 'Undertow', shell: 'turban', cove: 'reach', cpu: 0.88, hp: 130, line: 'Claims the tide works for her.' },
];

// ---- saved between visits ---------------------------------------------------
const KEY = 'high-tide-grudge.v1';
const save = { shell: 'moon', beaten: 0, muted: false };
try {
  const s = JSON.parse(localStorage.getItem(KEY)) || {};
  if (s.shell in SHELLS) save.shell = s.shell;
  if (Number.isInteger(s.beaten)) save.beaten = clamp(s.beaten, 0, RIVALS.length);
  save.muted = s.muted === true;
} catch { /* storage may be blocked */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* fine without */ } };

// ---- match ------------------------------------------------------------------
const view = new Renderer($('view'));
const ui = { aim: false, preview: [], attract: true };
let game, match = null;            // match: how the current duel was set up, null on the menu
let rival = Math.min(save.beaten, RIVALS.length - 1);
let dragging = null, walking = 0, ended = false, shown = '';
const newSeed = () => (Math.random() * 1e9) | 0;

function begin(setup) {
  const seed = newSeed();
  game = new Game({ ...setup, seed });
  view.reset(setup.cove, seed);
  dragging = null; walking = 0; ended = false; shown = '';
}
function attract() { // two CPU crabs keep the menu alive
  match = null; ui.attract = true;
  const cove = Object.keys(COVES)[Math.floor(Math.random() * 4)], shells = Object.keys(SHELLS);
  begin({ cove, players: [0, 1].map((i) => ({ name: '', shell: i ? shells[Math.floor(Math.random() * 4)] : save.shell, hp: 100, cpu: 0.7 })) });
  $('top').hidden = $('controls').hidden = $('quit').hidden = true;
  $('menu').hidden = false;
  document.body.classList.add('menu');
  $('banner').classList.remove('show');
  drawMenu();
}
function startMatch(setup) {
  match = setup; ui.attract = false;
  begin(setup);
  $('menu').hidden = true;
  document.body.classList.remove('menu');
  $('top').hidden = $('controls').hidden = $('quit').hidden = false;
  setup.players.forEach((p, i) => ($('plate' + i).querySelector('b').textContent = p.name));
}
const duelRival = () => {
  const r = RIVALS[rival];
  startMatch({ cove: r.cove, rival, players: [{ name: 'You', shell: save.shell, hp: 100, cpu: null }, { ...r }] });
};

// ---- small pictures -----------------------------------------------------------
function picture(w, h, scale, paint) {
  const c = document.createElement('canvas');
  c.width = w * 2; c.height = h * 2;
  const x = c.getContext('2d');
  x.scale(2 * scale, 2 * scale); x.translate(w / 2 / scale, h / 2 / scale); paint(x);
  return c;
}
function radios(box, ids, picked, make, choose) {
  box.replaceChildren(...ids.map((id) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', id === picked);
    make(b, id);
    b.onclick = () => { play('tap'); choose(id); };
    return b;
  }));
}
function shellPicker(box, picked, color, choose) {
  radios(box, Object.keys(SHELLS), picked, (b, id) => {
    b.append(picture(78, 72, 0.92, (c) => { c.translate(4, 32); drawCrab(c, { shell: id, color, angle: 40, health: 1, t: 0 }); }), SHELLS[id].name);
    b.title = SHELLS[id].tip;
  }, choose);
}

// ---- menu ---------------------------------------------------------------------
function drawMenu() {
  shellPicker($('shells'), save.shell, 0, (id) => { save.shell = id; store(); game.world.crabs[0].shell = id; drawMenu(); });
  $('shellTip').textContent = SHELLS[save.shell].tip;
  const r = RIVALS[rival];
  $('rivalName').textContent = r.name; $('rivalLine').textContent = r.line;
  $('ladder').replaceChildren(...RIVALS.map((q, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small');
    b.disabled = i > save.beaten;
    s.textContent = i < save.beaten ? 'Beaten' : i === save.beaten ? 'Next' : 'Locked';
    b.append(q.short, s);
    if (i === rival) b.setAttribute('aria-current', 'true');
    b.onclick = () => { play('tap'); rival = i; drawMenu(); };
    li.append(b); return li;
  }));
}
const duo = { shell: 'turban', cove: 'bar' };
function drawSetup() {
  shellPicker($('shells2'), duo.shell, 1, (id) => { duo.shell = id; drawSetup(); });
  radios($('coves'), Object.keys(COVES), duo.cove, (b, id) => {
    const s = document.createElement('small'); s.textContent = COVES[id].tip; b.append(COVES[id].name, s);
  }, (id) => { duo.cove = id; drawSetup(); });
}
$('play').onclick = duelRival;
$('two').onclick = () => { drawSetup(); $('setup').showModal(); };
$('setupBack').onclick = () => $('setup').close();
$('setupGo').onclick = () => {
  $('setup').close();
  startMatch({ cove: duo.cove, players: [{ name: 'Red', shell: save.shell, hp: 100, cpu: null }, { name: 'Blue', shell: duo.shell, hp: 100, cpu: null }] });
};
$('how').onclick = () => $('help').showModal();
$('helpClose').onclick = () => $('help').close();
$('quit').onclick = attract;
$('mute').onclick = () => { save.muted = !save.muted; store(); showMute(); };
function showMute() { setMuted(save.muted); $('mute').setAttribute('aria-pressed', !save.muted); }

// ---- result -------------------------------------------------------------------
function finish() {
  ended = true;
  const w = game.winner, [a, b] = match.players, solo = 'rival' in match, won = solo && w === 0;
  if (won && match.rival === save.beaten) { save.beaten++; store(); }
  const last = match.rival === RIVALS.length - 1;
  $('resultTitle').textContent = w < 0 ? 'Both shells cracked' : solo ? (won ? (last ? 'The cove is yours' : 'Grudge settled') : `${b.name} wins`) : `${match.players[w].name} wins`;
  $('resultLine').textContent = w < 0 ? 'Nobody gets the cove.' : won ? (last ? 'Every rival has moved out.' : `${b.name} is looking for a new shell.`) : solo ? 'Watch the tide chart and try again.' : 'The loser fetches the next shell.';
  const rows = [['Damage dealt', 'dealt'], ['Best throw', 'best'], ['Most skips', 'skips']];
  $('score').replaceChildren(...[[a.name, '', b.name], ...rows.map(([l, k]) => [game.stats[0][k], l, game.stats[1][k]])].flatMap((r) =>
    r.map((t, i) => { const e = document.createElement(i === 1 ? 'dt' : 'dd'); e.textContent = t; return e; })));
  $('again').textContent = won && !last ? `Next: ${RIVALS[match.rival + 1].name}` : 'Rematch';
  const i = Math.max(0, w), c = $('victor').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 360, 240); c.translate(172, 215); c.scale(2.7, 2.7);
  drawCrab(c, { shell: match.players[i].shell, color: i, angle: 68, health: w < 0 ? 0.1 : 1, t: 1, ko: w < 0, held: w < 0 ? null : 'starfish' });
  $('result').showModal();
}
$('again').onclick = () => {
  $('result').close();
  if (!('rival' in match)) return startMatch(match);
  if (game.winner === 0 && match.rival < RIVALS.length - 1) rival = match.rival + 1;
  duelRival();
};
$('toMenu').onclick = () => { $('result').close(); rival = Math.min(save.beaten, RIVALS.length - 1); attract(); };
$('result').addEventListener('cancel', (e) => { e.preventDefault(); $('toMenu').click(); });

// ---- in-game panels -------------------------------------------------------------
function drawTide() {
  const first = game.phase === 'aim' || game.phase === 'flight' ? game.turn : game.turn + 1, s = view.scene;
  const cells = [];
  for (let k = 0; k < 5; k++) {
    const n = Math.max(0, first) + k, t = game.tide(n), y = 38 - ((LOW - t.y) / (LOW - HIGH)) * 26;
    // Turns alternate, so whoever is active on turn `game.turn` also gets every second one after it.
    const who = (n - game.turn) % 2 === 0 ? game.active : 1 - game.active;
    const a = Math.abs(t.cur), d = Math.sign(t.cur), l = 5 + a * 9;
    const arrow = a ? `<path d="M${19 - d * l} 49h${d * l * 2}m${-d * 5} -4l${d * 5} 4l${-d * 5} 4" fill="none" stroke="#10343d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : '<circle cx="19" cy="49" r="2.5" fill="#10343d"/>';
    cells.push(`<div><svg viewBox="0 0 38 56"><rect width="38" height="42" fill="#d9ecea"/><path d="M0 ${y}q9.5 -4 19 0t19 0V42H0z" fill="${s.water[1]}"/><circle cx="19" cy="7" r="4" fill="${CRAB_COLORS[who].body}"/>${arrow}</svg>${k ? '+' + k : 'Now'}</div>`);
  }
  $('tide').innerHTML = cells.join('');
  $('tide').setAttribute('aria-label', 'Tide for the next five turns: ' + [0, 1, 2, 3, 4].map((k) => {
    const t = game.tide(Math.max(0, first) + k), h = (LOW - t.y) / (LOW - HIGH);
    return `${h < 0.33 ? 'low' : h < 0.67 ? 'middle' : 'high'}, current ${t.cur ? (t.cur < 0 ? 'left' : 'right') : 'still'}`;
  }).join('; '));
}
function drawHand() {
  const i = game.human ? game.active : match.players[0].cpu === null && match.players[1].cpu === null ? game.active : 0;
  radios($('hand'), [0, 1, 2, 3], game.picked[i], (b, n) => {
    const id = game.hands[i][n];
    b.append(picture(46, 46, 1.45, (c) => drawItem(c, id)), ITEMS[id].name); b.title = ITEMS[id].tip;
  }, (n) => pick(n));
  $('tip').textContent = ITEMS[game.hands[i][game.picked[i]]].tip;
}
/** Refresh the DOM only when something it shows has changed. */
function sync() {
  const w = game.world, me = game.me, key = [game.turn, game.phase, game.picked, game.hands, w.crabs.map((c) => c.hp)].join('|');
  if (key !== shown) {
    shown = key;
    drawTide(); drawHand();
    w.crabs.forEach((c, i) => {
      const p = $('plate' + i);
      p.classList.toggle('on', game.phase === 'aim' && game.active === i);
      p.querySelector('i').style.width = (c.hp / c.max) * 100 + '%';
      p.querySelector('span').textContent = `Shell ${Math.round(c.hp)} of ${c.max}`;
    });
    $('controls').classList.toggle('wait', !game.human);
    $('controls').inert = !game.human;
    $('throw').textContent = game.human && ITEMS[game.kind].self ? 'Use' : 'Throw';
  }
  if (game.human) {
    const e = me.angle > 90 ? 180 - me.angle : me.angle;
    const put = (id, v) => { if ($(id).value !== v) $(id).value = v; };
    put('angle', String(Math.round(180 - me.angle))); put('power', String(Math.round(me.power)));
    put('angleOut', `${Math.round(e)}° ${me.angle > 90 ? 'left' : me.angle < 90 ? 'right' : 'up'}`); put('powerOut', String(Math.round(me.power)));
    $('energy').style.width = Math.max(0, me.energy / (130 * (me.shell === 'can' ? 1.6 : 1))) * 100 + '%';
  }
}
let bannerTimer;
function banner(text) {
  $('banner').textContent = text; $('banner').classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('show'), 1900);
}

// ---- controls -------------------------------------------------------------------
const pick = (n) => { if (game.human) game.picked[game.active] = n; };
const fire = () => { if (game.human && !game.me.air) { dragging = null; walking = 0; game.throwNow(); } };
$('throw').onclick = fire;
$('angle').oninput = (e) => { if (game.human) game.me.angle = 180 - e.target.value; };
$('power').oninput = (e) => { if (game.human) game.me.power = +e.target.value; };
for (const [id, d] of [['left', -1], ['right', 1]]) {
  $(id).onpointerdown = (e) => { walking = d; e.currentTarget.setPointerCapture(e.pointerId); };
  $(id).onpointerup = $(id).onpointercancel = $(id).onlostpointercapture = () => (walking = 0);
}

const canvas = $('view');
canvas.onpointerdown = (e) => {
  if (!match || !e.isPrimary) return;
  const c = game.me, x = view.sx(c.x), y = view.sy(c.y - 24);
  if (game.human && (!view.canPan || Math.hypot(e.clientX - x, e.clientY - y) < 60)) dragging = { aim: true, x, y, moved: false, sx: e.clientX, sy: e.clientY };
  else if (view.canPan) dragging = { aim: false, sx: e.clientX, cam: view.cam };
  else return;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!dragging) return;
  if (!dragging.aim) { view.pan = view.limit(dragging.cam - (e.clientX - dragging.sx) / view.scale); return; }
  if (!game.human) return;
  if (!dragging.moved && Math.hypot(e.clientX - dragging.sx, e.clientY - dragging.sy) < 5) return;
  dragging.moved = true;
  const dx = e.clientX - dragging.x, dy = dragging.y - e.clientY, d = Math.hypot(dx, dy);
  if (d < 14) return;
  let a = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (a < 0) a = dx > 0 ? 0 : 180;
  game.me.angle = a;
  game.me.power = clamp(10 + (d - 14) * (90 / Math.min(260, view.w * 0.42)), 10, 100);
};
canvas.onpointerup = canvas.onpointercancel = () => (dragging = null);

const held = new Set();
addEventListener('keydown', (e) => {
  wake();
  if (!match || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase(), tag = e.target.tagName;
  if (k === 'escape') return attract();
  if (k.startsWith('arrow')) { if (tag === 'INPUT') return; held.add(k); e.preventDefault(); }
  else if (k === 'a' || k === 'd') held.add(k);
  else if (k >= '1' && k <= '4') pick(k - 1);
  else if ((k === ' ' || k === 'enter') && tag !== 'BUTTON') { e.preventDefault(); if (!e.repeat) fire(); }
});
addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
addEventListener('blur', () => { held.clear(); walking = 0; });
addEventListener('pointerdown', wake);

function steer(dt, fine) {
  if (!game.human) return;
  const c = game.me, v = fine ? 8 : 42, on = (k) => (held.has(k) ? 1 : 0);
  c.angle = clamp(c.angle + (on('arrowleft') - on('arrowright')) * v * dt, 0, 180);
  c.power = clamp(c.power + (on('arrowup') - on('arrowdown')) * v * dt, 10, 100);
  const d = walking || on('d') - on('a');
  if (d) { game.world.scuttle(game.active, d, dt); view.pan = null; }
}
let fine = false;
addEventListener('keydown', (e) => (fine = e.shiftKey)); addEventListener('keyup', (e) => (fine = e.shiftKey));

/** The start of the throw, from the real physics: enough to aim by, not enough to be sure. */
function preview() {
  const w = game.world.clone(), pts = [], kind = game.kind;
  if (ITEMS[kind].self) return pts;
  w.throwItem(game.active, kind, game.me.angle, game.me.power);
  for (let i = 0; i < 44 && w.shots.length === 1 && w.shots[0].kind === kind; i++) { pts.push(w.shots[0].x, w.shots[0].y); w.step(DT); }
  return pts;
}

// ---- loop -----------------------------------------------------------------------
let last = performance.now(), owed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  owed = Math.min(owed + (now - last) / 1000, 0.1);
  last = now;
  const paused = match && document.querySelector('dialog[open]:not(#result)');
  view.resize(match ? $('controls').offsetHeight : 0);
  while (owed >= DT) {
    owed -= DT;
    if (paused) continue;
    steer(DT, fine);
    game.step(DT);
    for (const e of game.world.events.splice(0)) {
      view.handle(e, game);
      if (e.type === 'skip') game.stats[e.who].skips = Math.max(game.stats[e.who].skips, e.n);
      if (!match) continue;
      play(e.type, e);
      if (e.type === 'turn') {
        const p = match.players[e.who];
        banner(p.cpu !== null ? `${p.name} is up to something…` : p.name === 'You' ? 'Your turn' : `${p.name}’s turn`);
      }
    }
    view.tick(DT, game);
    if (match) view.shake = Math.min(view.shake, 14);
  }
  ui.aim = !ui.attract && game.human;
  ui.preview = ui.aim ? preview() : [];
  view.draw(game, ui);
  if (match) {
    sync();
    if (game.phase === 'over' && game.time > 1.8 && !ended) finish();
  } else if (game.phase === 'over' && game.time > 2.5) attract();
}

showMute();
attract();
requestAnimationFrame(frame);
