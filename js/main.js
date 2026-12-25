import { Game, LOW, HIGH } from './game.js';
import { Renderer } from './render.js';
import { ITEMS, SHELLS, BOOSTS } from './items.js';
import { DT } from './world.js';
import { drawItem, drawBoost, CRAB_COLORS } from './art.js';
import { play, setMuted, wake } from './audio.js';
import { clamp } from './util.js';
import { LEVELS, WORLDS, levelPlayers } from './levels.js';
import * as meta from './meta.js';
import * as screens from './screens.js';

const { save } = meta;
const { picture, radios } = screens;
const $ = (id) => document.getElementById(id);

// ---- match ------------------------------------------------------------------
const view = new Renderer($('view'));
const ui = { aim: false, preview: [], attract: true, spy: false };
let game, match = null;            // match: how the current game was set up, null on the map
let dragging = null, walking = 0, ended = false, shown = '', hurry = false;

function begin(setup) {
  const seed = setup.level ? setup.level.seed : (Math.random() * 1e9) | 0;
  game = new Game({ cove: setup.cove, players: setup.players, level: setup.level || null, seed });
  view.reset(setup.cove, seed, setup.level?.frame);
  dragging = null; hurry = false; walking = 0; ended = false; shown = '';
}
function toMap() { // two CPU crabs keep the map screen alive, in the world you have reached
  match = null; ui.attract = true;
  const shells = Object.keys(SHELLS), cove = WORLDS[LEVELS[save.level - 1].world].cove;
  begin({ cove, players: [0, 1].map((i) => ({ name: '', shell: i ? shells[Math.floor(Math.random() * 4)] : save.shell, hp: 100, cpu: 0.7 })) });
  $('top').hidden = $('controls').hidden = $('quit').hidden = true;
  $('menu').hidden = false;
  document.body.classList.add('menu');
  $('banner').classList.remove('show');
  screens.map();
}
function startMatch(setup) {
  match = setup; ui.attract = false;
  begin(setup);
  $('menu').hidden = true;
  document.body.classList.remove('menu');
  $('top').hidden = $('controls').hidden = $('quit').hidden = false;
  $('boosts').hidden = $('throws').hidden = !setup.level;
}
function startLevel(n) {
  if (meta.hearts().n < 1) return screens.noHearts();
  const L = LEVELS[n - 1];
  startMatch({ level: L, cove: L.cove, players: levelPlayers(L, save.shell) });
  // A win streak starts you with free boosters, which is what makes it hurt to lose.
  if (save.streak >= 1) game.spy = true;
  if (save.streak >= 2) game.amp = true;
  if (save.streak >= 3) game.throwsLeft++;
  meta.track('level_start', { n, streak: save.streak });
}
function finish() {
  ended = true;
  const L = match.level;
  if (!L) return screens.versusResult(match, game);
  if (game.winner === 0) {
    const stars = game.stars();
    screens.win({ L, stars, reward: meta.winLevel(L, stars) });
  } else screens.fail({ L, game });
}
async function quit() {
  if (!match) return;
  if (match.level && !ended) {
    const text = `You’ll lose a heart${save.streak ? ` and your ${save.streak}-win streak` : ''}.`;
    if (!(await screens.ask('Leave this level?', text, 'Leave', 'Stay'))) return;
    meta.loseLevel(match.level, 'quit');
  }
  toMap();
}
screens.init({
  startLevel, toMap,
  startVersus: (cove, shell) => startMatch({ cove, players: [{ name: 'Red', shell: save.shell, hp: 100, cpu: null }, { name: 'Blue', shell, hp: 100, cpu: null }] }),
  rematch: () => startMatch(match),
  resume: () => { meta.track('carry_on', { n: match.level.n, why: game.reason }); game.resume(); ended = false; shown = ''; },
  giveUp: () => { meta.loseLevel(match.level, game.reason); toMap(); },
  setShell: (id) => { if (!match) game.world.crabs[0].shell = id; },
});
$('quit').onclick = quit;
$('mute').onclick = () => { save.muted = !save.muted; meta.store(); showMute(); };
function showMute() { setMuted(save.muted); $('mute').setAttribute('aria-pressed', !save.muted); }

// ---- in-game panels -------------------------------------------------------------
function drawTide() {
  const first = game.phase === 'aim' || game.phase === 'flight' ? game.turn : game.turn + 1, s = view.scene, n = game.world.crabs.length;
  const cells = [];
  for (let k = 0; k < 5; k++) {
    const turn = Math.max(0, first) + k, t = game.tide(turn), y = 38 - ((LOW - t.y) / (LOW - HIGH)) * 26;
    const who = (game.active + Math.max(0, turn - game.turn)) % n; // turns alternate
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
  const i = game.players[game.active].cpu === null ? game.active : 0, hand = game.hands[i];
  radios($('hand'), hand.map((_, n) => n), game.picked[i], (b, n) => {
    b.append(picture(46, 46, 1.45, (c) => drawItem(c, hand[n])));
    b.setAttribute('aria-label', ITEMS[hand[n]].name); b.title = ITEMS[hand[n]].tip;
  }, (n) => pick(n));
}
function drawBoosts() {
  $('boosts').replaceChildren(...Object.keys(BOOSTS).map((k) => {
    const n = save.boosts[k], b = document.createElement('button');
    b.append(picture(30, 30, 1.05, (c) => drawBoost(c, k)), n > 0 ? `×${n}` : '+');
    b.title = `${BOOSTS[k].name}: ${BOOSTS[k].tip}`;
    b.setAttribute('aria-label', `${BOOSTS[k].name}, ${n} left`);
    b.setAttribute('aria-pressed', game.has(k));
    b.onclick = () => useBoost(k);
    return b;
  }));
}
function useBoost(k) {
  if (!game.human || game.active !== 0) return;
  if (game.has(k)) return banner(`${BOOSTS[k].name} is already on`);
  if (save.boosts[k] < 1) return screens.shop(() => (shown = ''));
  if (k === 'quake' && !game.world.blocks.length) return banner('Nothing here to shake');
  game.use(k); meta.useBoost(k); play('pop');
  banner(`${BOOSTS[k].name}: ${BOOSTS[k].tip}`);
}
/** Refresh the DOM only when something it shows has changed. */
function sync() {
  const w = game.world, L = match.level, flags = Object.keys(BOOSTS).map((k) => [save.boosts[k], game.has(k)]);
  const key = [game.turn, game.phase, game.picked, game.hands, w.crabs.map((c) => c.hp), w.left, game.throwsLeft, flags].join('|');
  if (key !== shown) {
    shown = key;
    drawTide(); drawHand();
    if (L) drawBoosts();
    const plate = (i, name, part, text) => {
      const p = $('plate' + i);
      p.classList.toggle('on', game.phase === 'aim' && game.active === i);
      p.querySelector('b').textContent = name;
      p.querySelector('i').style.width = part * 100 + '%';
      p.querySelector('span').textContent = text;
    };
    w.crabs.forEach((c, i) => plate(i, match.players[i].name, c.hp / c.max, `Shell ${Math.round(c.hp)} of ${c.max}`));
    if (game.goal === 'raid') plate(1, 'Squatters', w.left / game.total, `${w.left} of ${game.total} left`);
    $('throwsN').textContent = Math.max(0, game.throwsLeft);
    $('throws').classList.toggle('low', game.throwsLeft <= 2);
    $('controls').classList.toggle('wait', !game.human);
    $('controls').inert = !game.human;
  }
}
let bannerTimer;
function banner(text) {
  $('banner').textContent = text; $('banner').classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('show'), 2200);
}

// ---- controls -------------------------------------------------------------------
// Slingshot: touch anywhere, pull back, let go. The throw goes the opposite way to the pull.
const ARM = 26;                    // pixels of pull before a release counts as a throw
const pick = (n) => {
  if (!game.human || n >= game.hands[game.active].length) return;
  game.picked[game.active] = n;
  banner(`${ITEMS[game.kind].name}: ${ITEMS[game.kind].tip}`);
};
const fire = () => { if (game.human && !game.me.air) { dragging = null; walking = 0; game.throwNow(); } };

const canvas = $('view');
canvas.onpointerdown = (e) => {
  if (!match || !e.isPrimary) return;
  hurry = !game.human;             // holding a finger down while things fly speeds them up
  if (!game.human) return;
  dragging = { sx: e.clientX, sy: e.clientY, armed: false };
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!dragging || !game.human) return;
  const dx = dragging.sx - e.clientX, dy = e.clientY - dragging.sy, d = Math.hypot(dx, dy);
  dragging.armed = d >= ARM;
  if (!dragging.armed) return;
  let a = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (a < 0) a = dx > 0 ? 0 : 180;
  game.me.angle = a;
  game.me.power = clamp(10 + (d - ARM) * (90 / Math.min(230, Math.min(view.w, view.h) * 0.5)), 10, 100);
};
canvas.onpointerup = () => { hurry = false; const go = dragging?.armed; dragging = null; if (go) fire(); };
canvas.onpointercancel = () => { hurry = false; dragging = null; };
canvas.oncontextmenu = (e) => e.preventDefault();

const held = new Set();
let fine = false;
addEventListener('keydown', (e) => {
  wake();
  fine = e.shiftKey;
  if (!match || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase(), tag = e.target.tagName;
  if (k === 'escape') { e.preventDefault(); return void setTimeout(quit, 50); } // later, or this same key press closes the question
  if (k.startsWith('arrow')) { if (tag === 'INPUT') return; held.add(k); e.preventDefault(); }
  else if (k === 'a' || k === 'd') held.add(k);
  else if (k >= '1' && k <= '4') pick(k - 1);
  else if ((k === ' ' || k === 'enter') && tag !== 'BUTTON') { e.preventDefault(); if (!e.repeat) fire(); }
});
addEventListener('keyup', (e) => { fine = e.shiftKey; held.delete(e.key.toLowerCase()); });
addEventListener('blur', () => { held.clear(); walking = 0; });
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(type, wake); // iPhones only allow sound once a touch ends

function steer(dt) {
  if (!game.human) return;
  const c = game.me, v = fine ? 8 : 42, on = (k) => (held.has(k) ? 1 : 0);
  c.angle = clamp(c.angle + (on('arrowleft') - on('arrowright')) * v * dt, 0, 180);
  c.power = clamp(c.power + (on('arrowup') - on('arrowdown')) * v * dt, 10, 100);
  const d = walking || on('d') - on('a');
  if (d) { game.world.scuttle(game.active, d, dt); view.pan = null; }
}

/**
 * The path of the throw being aimed, from the real physics. Normally only its start:
 * enough to aim by, not enough to be sure. The Spyglass booster shows all of it.
 */
function preview() {
  const w = game.world.clone(), pts = [], kind = game.kind, all = game.spy && game.active === 0;
  if (ITEMS[kind].self) return pts;
  w.throwItem(game.active, kind, game.me.angle, game.me.power);
  for (let i = 0; i < (all ? 700 : 54) && w.shots.length && (all || (w.shots.length === 1 && w.shots[0].kind === kind)); i++) {
    pts.push(w.shots[0].x, w.shots[0].y); w.step(DT);
  }
  return pts;
}

// ---- loop -----------------------------------------------------------------------
let last = performance.now(), owed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // Nobody wants to watch a slow lob: everything but aiming runs fast, faster with a finger held down.
  const speed = !match || game.phase === 'aim' ? 1 : hurry ? 3 : 1.3;
  owed = Math.min(owed + ((now - last) / 1000) * speed, 0.1);
  last = now;
  const paused = match && document.querySelector('dialog[open]');
  view.resize(match ? $('controls').offsetHeight : 0);
  while (owed >= DT) {
    owed -= DT;
    if (paused) continue;
    steer(DT);
    game.step(DT);
    for (const e of game.world.events.splice(0)) {
      view.handle(e, game);
      if (e.type === 'skip') game.stats[e.who].skips = Math.max(game.stats[e.who].skips, e.n);
      if (!match) continue;
      play(e.type === 'over' && match.level && game.winner !== 0 ? 'lose' : e.type, e);
      if (e.type === 'turn') {
        const p = match.players[e.who];
        banner(e.bonus ? 'Second wind: throw again' : p.cpu !== null ? `${p.name} is up to something…` : p.name === 'You' ? 'Your turn' : `${p.name}’s turn`);
      }
    }
    view.tick(DT, game);
  }
  ui.aim = !ui.attract && game.human;
  ui.spy = ui.aim && game.spy && game.active === 0;
  ui.preview = ui.aim ? preview() : [];
  ui.pull = ui.aim && !!dragging?.armed;
  view.draw(game, ui);
  if (match) {
    sync();
    if (game.phase === 'over' && game.time > 1.6 && !ended) finish();
  } else if (game.phase === 'over' && game.time > 2.5) toMap();
}

// Inside the Android app the files are already on the phone; on the web, a service worker keeps them for offline play.
const native = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.App : null;
if (native) native.addListener('backButton', () => { // Android's back: leave the level (after asking), or the app from the map
  if (document.querySelector('dialog[open]')) return; // a question is on screen: answer it with its own buttons
  if (match) quit(); else native.exitApp();
});
else if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
showMute();
toMap();
requestAnimationFrame(frame);
