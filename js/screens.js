// Menus and pop-ups: the level map, level intro, win and lose screens, shop, league and daily gift.
import { SHELLS, ITEMS, BOOSTS } from './items.js';
import { COVES } from './terrain.js';
import { LEVELS, WORLDS, goalText } from './levels.js';
import { drawCrab, drawItem, drawBoost, drawBlock } from './art.js';
import { play } from './audio.js';
import * as meta from './meta.js';

const { save } = meta;
const $ = (id) => document.getElementById(id);
let api; // callbacks into the game, set by init()

const PEARL = '<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="#e3d5ee" stroke="#8d7aa6" stroke-width="2"/><circle cx="7.500" cy="7.500" r="2.500" fill="#fff"/></svg>'.replaceAll('.500', '.5');
const HEART = '<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17S2.500 12 2.500 7a4 4 0 0 1 7.500-2 4 4 0 0 1 7.500 2c0 5-7.500 10-7.500 10z" fill="#f4543f" stroke="#b52d2b" stroke-width="1.500"/></svg>'.replaceAll('.500', '.5');

// ---- helpers --------------------------------------------------------------------
/** Build an element. props: class, html (trusted markup only), on* handlers, or attributes. */
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) {
    if (k === 'class') e.className = props[k];
    else if (k === 'html') e.innerHTML = props[k];
    else if (k.startsWith('on')) e[k] = props[k];
    else e.setAttribute(k, props[k]);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
}
const icon = (svg) => el('span', { html: svg });
const pearls = (n) => el('span', { class: 'price' }, icon(PEARL), String(n));
const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const starRow = (n, cls = '') => el('span', { class: 'stars ' + cls, role: 'img', 'aria-label': `${n} of 3 stars` }, [0, 1, 2].map((i) => el('i', { class: i < n ? 'on' : '' }, '★')));
const button = (label, onclick, cls = '') => el('button', { class: cls, onclick: () => { play('tap'); onclick(); } }, label);

/** A small canvas drawn once. paint gets a context centred on the middle. */
export function picture(w, h, scale, paint) {
  const c = document.createElement('canvas');
  c.width = w * 2; c.height = h * 2;
  const x = c.getContext('2d');
  x.scale(2 * scale, 2 * scale); x.translate(w / 2 / scale, h / 2 / scale); paint(x);
  return c;
}
export function radios(box, ids, picked, make, choose) {
  box.replaceChildren(...ids.map((id) => {
    const b = el('button', { type: 'button', role: 'radio', 'aria-checked': id === picked, onclick: () => { play('tap'); choose(id); } });
    make(b, id);
    return b;
  }));
}
function shellPicker(box, picked, color, choose) {
  radios(box, Object.keys(SHELLS), picked, (b, id) => {
    b.append(picture(78, 72, 0.92, (c) => { c.translate(4, 32); drawCrab(c, { shell: id, color, angle: 40, health: 1, t: 0 }); }), SHELLS[id].name);
    b.title = SHELLS[id].tip;
  }, choose);
}
function show(id, ...kids) {
  const d = $(id);
  d.replaceChildren(...kids.flat().filter(Boolean));
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return d;
}
const close = (id) => $(id).open && $(id).close();

let toastTimer;
export function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3200);
}

/** A yes/no question. Resolves true for yes. */
export function ask(title, text, yes, no = 'Cancel') {
  return new Promise((done) => {
    const d = show('ask', el('h2', {}, title), el('p', {}, text),
      el('div', { class: 'pair' }, button(no, () => d.close('no')), button(yes, () => d.close('yes'), 'hot')));
    d.returnValue = 'no';
    d.onclose = () => done(d.returnValue === 'yes');
  });
}

// ---- map --------------------------------------------------------------------------
/** Update the counters that change with time or spending. */
export function refresh() {
  const h = meta.hearts();
  $('chipHearts').replaceChildren(icon(HEART), String(h.n), el('small', {}, h.n < meta.MAX_HEARTS ? clock(h.next) : 'Full'));
  $('chipPearls').replaceChildren(icon(PEARL), String(save.pearls), el('small', {}, '+'));
  $('chipStars').textContent = `★ ${meta.totalStars()} of 300`;
  $('tabDaily').classList.toggle('dot', meta.dailyState().ready);
  for (const e of document.querySelectorAll('[data-live=heart]')) e.textContent = h.n < meta.MAX_HEARTS ? `${h.n} of ${meta.MAX_HEARTS}, next in ${clock(h.next)}` : 'Full';
}

function node(L, x) {
  const s = save.stars[L.n] || 0, locked = L.n > save.level, boss = L.kind === 'boss';
  const b = el('button', {
    class: `node ${L.kind}`, style: `--x:${x.toFixed(3)}`,
    'aria-label': `Level ${L.n}${boss ? ', boss' : L.kind === 'hard' ? ', hard' : ''}${locked ? ', locked' : s ? `, ${s} of 3 stars` : ''}`,
    onclick: () => { play('tap'); intro(L.n); },
  }, el('b', {}, boss ? `Boss ${L.n}` : String(L.n)), s ? starRow(s) : null);
  b.disabled = locked;
  if (L.n === save.level) b.setAttribute('aria-current', 'true');
  return b;
}

export function map() {
  $('map').replaceChildren(...WORLDS.map((world, w) => {
    const ls = LEVELS.slice(w * 20, w * 20 + 20), got = ls.reduce((s, L) => s + (save.stars[L.n] || 0), 0);
    const xs = ls.map((_, i) => 0.5 + 0.46 * Math.sin(i * 0.95 + w));
    const line = `<svg viewBox="0 0 100 ${20 * 64}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" vector-effect="non-scaling-stroke" points="${xs.map((x, i) => `${(x * 100).toFixed(1)},${i * 64 + 26}`).join(' ')}"/></svg>`;
    return el('section', { class: 'world', style: `--tint:${world.tint}` },
      el('h2', {}, world.name), el('p', {}, `Levels ${w * 20 + 1} to ${w * 20 + 20} · ${got} of 60 stars`),
      el('div', { class: 'path' }, el('div', { class: 'line', html: line }), ls.map((L, i) => node(L, xs[i]))));
  }));
  const L = LEVELS[save.level - 1], cur = $('map').querySelector('[aria-current]');
  if (cur) $('map').scrollTop = cur.offsetTop + cur.offsetParent.offsetTop - $('map').offsetTop - $('map').clientHeight / 2;
  $('playTitle').textContent = save.stars[100] ? 'Replay the final boss' : `Play level ${L.n}`;
  $('playLine').textContent = goalText(L);
  refresh();
}

// ---- level intro --------------------------------------------------------------------
const STREAK = ['', 'a free Spyglass', 'a free Spyglass and Power conch', 'a free Spyglass, a Power conch and an extra throw'];
export function intro(n) {
  const L = LEVELS[n - 1], best = save.stars[n] || 0, s = Math.min(save.streak, 3);
  const hut = [['wood', -38, -26, 14, 52], ['wood', 38, -26, 14, 52], ['crab', 0, -15, 34, 30], [n > 5 ? 'glass' : 'wood', 0, -58, 106, 12], ['crab', 0, -79, 34, 30]];
  const art = L.foe
    ? picture(240, 120, 1.5, (c) => { c.translate(-8, 36); c.scale(L.foe.size, L.foe.size); drawCrab(c, { shell: L.foe.shell, color: 1, angle: 140, health: 1, t: 0 }); })
    : picture(240, 120, 1.25, (c) => hut.forEach(([kind, x, y, w, h], i) => { c.save(); c.translate(x, y + 44); drawBlock(c, { kind, w, h, x: i, shell: i > 3 ? 'cup' : 'can' }); c.restore(); }));
  art.className = 'art';
  show('sheet',
    el('p', { class: 'note' }, `${WORLDS[L.world].name} · Level ${n}`),
    el('h2', {}, L.foe ? L.foe.name : L.count === 1 ? 'Evict the squatter' : 'Evict the squatters'),
    art,
    el('p', {}, goalText(L)),
    L.foe?.line && el('p', { class: 'note' }, L.foe.line),
    el('p', {}, L.kind === 'boss' && el('span', { class: 'tag red' }, 'Boss'), L.kind === 'hard' && el('span', { class: 'tag red' }, 'Hard level'), ' ', L.tag && el('span', { class: 'tag' }, L.tag)),
    L.unlock && el('div', { class: 'card' }, picture(46, 46, 1.45, (c) => drawItem(c, L.unlock)), el('div', {}, el('b', {}, `New find: ${ITEMS[L.unlock].name}`), ITEMS[L.unlock].tip)),
    s > 0 && el('p', {}, el('span', { class: 'tag' }, `${save.streak}-win streak`), ` You start with ${STREAK[s]}.`),
    el('p', { class: 'note' }, best ? ['Best so far: ', starRow(best), '. '] : '', `Three stars: win with ${L.star[1]} throws to spare.`),
    el('div', { class: 'pair' }, button('Back', () => close('sheet')), button('Play', () => { close('sheet'); api.startLevel(n); }, 'hot')));
}

// ---- win and lose ---------------------------------------------------------------------
const victor = (shell, color, opts = {}) => {
  const c = picture(240, 150, 1.8, (x) => { x.translate(-6, 36); drawCrab(x, { shell, color, angle: 68, health: 1, t: 1, held: 'starfish', ...opts }); });
  c.className = 'art';
  return c;
};

export function win({ L, stars, reward }) {
  const total = meta.totalStars(), last = L.n === 100;
  show('result',
    victor(save.shell, 0),
    starRow(stars, 'huge'),
    el('h2', {}, last ? 'The cove is yours' : ['', 'Scraped through', 'Nicely done', 'Perfect tide'][stars]),
    el('p', {}, last ? 'Every rival has moved out.' : L.foe ? `${L.foe.name} is looking for a new shell.` : 'Not a squatter left.'),
    el('ul', { class: 'rewards' },
      reward.pearls > 0 && el('li', {}, pearls(`+${reward.pearls} pearls`)),
      reward.chests.map((k) => el('li', {}, `Star chest opened: ${BOOSTS[k].name}`)),
      el('li', {}, `+${reward.pts} league points`),
      el('li', {}, `Win streak: ${save.streak}`)),
    el('div', { class: 'meter gold' }, el('i', { style: `width:${((total % meta.CHEST) / meta.CHEST) * 100}%` })),
    el('p', { class: 'note' }, `Next star chest: ${total % meta.CHEST} of ${meta.CHEST} stars`),
    el('div', { class: 'pair' },
      button('Map', () => { close('result'); api.toMap(); }),
      last ? button('Play again', () => { close('result'); api.startLevel(L.n); }, 'hot')
        : button(`Level ${L.n + 1}`, () => { close('result'); api.toMap(); intro(L.n + 1); }, 'hot')));
  [0, 1, 2].slice(0, stars).forEach((i) => setTimeout(() => play('star', { n: i }), 250 + i * 220));
}

export function fail({ L, game }) {
  const ko = game.reason === 'ko', price = meta.carryOnPrice(game.continued), foe = game.world.crabs[1], left = game.world.left;
  const done = L.goal === 'raid' ? 1 - left / game.total : 1 - foe.hp / foe.max;
  const near = L.goal === 'raid' ? (left === 1 ? 'Just one squatter left.' : `${left} of ${game.total} squatters left.`) : `${L.foe.name} had ${Math.ceil(foe.hp)} shell left.`;
  const carryOn = () => {
    if (!meta.spend(price, ko ? 'revive' : 'throws')) return shop(() => fail({ L, game }));
    play('coin'); close('fail'); api.resume();
  };
  show('fail',
    el('h2', {}, ko ? 'Your shell cracked' : 'Out of throws'),
    el('p', {}, done >= 0.75 ? 'So close. ' : '', near),
    el('div', { class: 'meter' }, el('i', { style: `width:${Math.max(4, done * 100)}%` })),
    save.streak > 0 && el('p', {}, el('span', { class: 'tag' }, `${save.streak}-win streak`), ' Giving up ends it.'),
    el('button', { class: 'big', onclick: carryOn }, el('b', {}, ko ? 'Revive with half your shell' : 'Keep going: 3 more throws'), el('small', {}, pearls(price), ` · you have ${save.pearls}`)),
    el('div', { class: 'pair' },
      button('Give up', () => { close('fail'); api.giveUp(); }),
      button('Shop', () => shop(() => fail({ L, game })))),
    el('p', { class: 'note' }, 'Giving up costs a heart.'));
}

export function versusResult(match, game) {
  const w = game.winner, i = Math.max(0, w), [a, b] = match.players;
  const rows = [['Damage dealt', 'dealt'], ['Best throw', 'best'], ['Most skips', 'skips']];
  show('result',
    victor(match.players[i].shell, i, w < 0 ? { ko: true, held: null, health: 0.1 } : {}),
    el('h2', {}, w < 0 ? 'Both shells cracked' : `${match.players[w].name} wins`),
    el('p', {}, w < 0 ? 'Nobody gets the cove.' : 'The loser fetches the next shell.'),
    el('dl', { id: 'score' }, [[a.name, '', b.name], ...rows.map(([l, k]) => [game.stats[0][k], l, game.stats[1][k]])].flatMap((r) => r.map((t, j) => el(j === 1 ? 'dt' : 'dd', {}, String(t))))),
    el('div', { class: 'pair' }, button('Map', () => { close('result'); api.toMap(); }), button('Rematch', () => { close('result'); api.rematch(); }, 'hot')));
}

// ---- shop, hearts, league, daily, shell --------------------------------------------------
let afterShop = null;
export function shop(then) {
  if (then !== undefined) afterShop = then;
  const again = () => { refresh(); shop(); };
  const buyPack = async (p) => {
    const ok = meta.pay.live
      ? await meta.pay.charge(p)
      : await ask('Test checkout', `Payments are not connected in this build, so nothing is charged. Add ${p.pearls} pearls${p.boosts ? ` and ${p.boosts} of each booster` : ''}?`, 'Add them');
    if (ok) { meta.grant(p); play('coin'); toast(`${p.pearls} pearls added`); again(); }
  };
  const refillButton = el('button', { 'aria-label': `Refill hearts for ${meta.PRICE.refill} pearls`, onclick: () => (meta.refill() ? (play('coin'), again()) : toast('Not enough pearls')) }, pearls(meta.PRICE.refill));
  refillButton.disabled = meta.hearts().n >= meta.MAX_HEARTS;
  const d = show('shop',
    el('h2', {}, 'Shop'),
    el('p', {}, 'You have ', pearls(save.pearls), ' pearls.'),
    el('h3', {}, 'Pearls'),
    !meta.pay.live && el('p', { class: 'note' }, 'Test build: payments are not connected, so packs are free for now.'),
    el('div', { class: 'packs' }, meta.PACKS.filter((p) => !(p.once && save.starter)).map((p) =>
      el('button', { class: p.once ? 'wide' : '', onclick: () => buyPack(p) }, el('b', {}, pearls(p.pearls)), p.once ? `${p.name}: plus ${p.boosts} of each booster` : p.name, el('span', {}, `$${p.usd}`)))),
    el('h3', {}, 'Hearts'),
    el('div', { class: 'card' }, icon(HEART), el('div', {}, el('b', {}, 'Refill all hearts'), el('span', { 'data-live': 'heart' })), refillButton),
    el('h3', {}, 'Boosters'),
    Object.keys(BOOSTS).map((k) => el('div', { class: 'card' }, picture(46, 46, 1.5, (c) => drawBoost(c, k)),
      el('div', {}, el('b', {}, `${BOOSTS[k].name} · you have ${save.boosts[k]}`), BOOSTS[k].tip),
      el('button', { 'aria-label': `Buy 3 ${BOOSTS[k].name} for ${meta.PRICE.boosts} pearls`, onclick: () => (meta.buyBoosts(k) ? (play('coin'), again()) : toast('Not enough pearls')) }, '3 for ', pearls(meta.PRICE.boosts)))),
    el('div', { class: 'pair' }, el('span'), button('Done', () => close('shop'))));
  d.onclose = () => { const f = afterShop; afterShop = null; refresh(); f?.(); };
  refresh();
}

export function noHearts() {
  show('sheet',
    el('h2', {}, 'Out of hearts'),
    el('p', {}, 'Losing a level costs a heart, and one grows back every 25 minutes.'),
    el('p', {}, icon(HEART), ' ', el('b', { 'data-live': 'heart' })),
    el('button', { class: 'big', onclick: () => { if (meta.refill()) { play('coin'); close('sheet'); refresh(); toast('Hearts refilled'); } else shop(noHearts); } }, el('b', {}, 'Refill now'), el('small', {}, pearls(meta.PRICE.refill), ` · you have ${save.pearls}`)),
    el('p', { class: 'note' }, 'Versus on one screen is always free.'),
    el('div', { class: 'pair' }, button('Back', () => close('sheet')), button('Shop', () => shop(noHearts))));
  refresh();
}

function league() {
  const { rows, ends } = meta.league(), d = Math.floor(ends / 864e5), h = Math.floor((ends % 864e5) / 36e5);
  show('sheet',
    el('h2', {}, 'Cove League'),
    el('p', {}, `You are ${rows.findIndex((r) => r.you) + 1} of ${rows.length}. Win levels to score. This week ends in ${d ? `${d} d ` : ''}${h} h.`),
    el('p', { class: 'note' }, 'Top three win 150, 100 and 60 pearls. Fourth to tenth win 30. The other crabs are computer rivals.'),
    el('ol', { class: 'board' }, rows.map((r) => el('li', { class: r.you ? 'you' : '' }, el('span', {}, r.name), el('b', {}, String(r.pts))))),
    el('div', { class: 'pair' }, el('span'), button('Done', () => close('sheet'))));
}

const giftText = (g) => [g.pearls && `${g.pearls} pearls`, g.boost && BOOSTS[g.boost].name].filter(Boolean).join(' + ');
function daily() {
  const s = meta.dailyState();
  show('sheet',
    el('h2', {}, 'Daily gift'),
    el('p', {}, 'Come back every day for seven days. Miss a day and it starts over.'),
    el('div', { class: 'week' }, meta.DAILY.map((g, i) => el('div', { class: i < s.day ? 'got' : i === s.day && s.ready ? 'next' : '' }, el('b', {}, `Day ${i + 1}`), giftText(g)))),
    s.ready
      ? el('button', { class: 'big', onclick: () => { const g = meta.claimDaily(); if (g) { play('coin'); toast(`You got ${giftText(g)}`); } close('sheet'); refresh(); } }, el('b', {}, `Claim day ${s.day + 1}`), el('small', {}, giftText(meta.DAILY[s.day])))
      : el('p', { class: 'centre' }, el('span', { class: 'tag' }, 'Claimed today. Come back tomorrow.')),
    el('div', { class: 'pair' }, el('span'), button('Done', () => close('sheet'))));
}

function shell() {
  const box = el('div', { class: 'shellrow', role: 'radiogroup', 'aria-label': 'Shell' });
  shellPicker(box, save.shell, 0, (id) => { save.shell = id; meta.store(); api.setShell(id); shell(); });
  show('sheet', el('h2', {}, 'Pick your shell'), box, el('p', {}, SHELLS[save.shell].tip),
    el('div', { class: 'pair' }, el('span'), button('Done', () => close('sheet'))));
}

const duo = { shell: 'turban', cove: 'bar' };
function setup() {
  shellPicker($('shells2'), duo.shell, 1, (id) => { duo.shell = id; setup(); });
  radios($('coves'), Object.keys(COVES), duo.cove, (b, id) => b.append(COVES[id].name, el('small', {}, COVES[id].tip)), (id) => { duo.cove = id; setup(); });
  if (!$('setup').open) $('setup').showModal();
}

export function init(callbacks) {
  api = callbacks;
  $('play').onclick = () => intro(save.level);
  $('chipHearts').onclick = () => (meta.hearts().n ? shop() : noHearts());
  $('chipPearls').onclick = $('tabShop').onclick = () => shop();
  $('tabLeague').onclick = league;
  $('tabDaily').onclick = daily;
  $('tabShell').onclick = shell;
  $('tabDuo').onclick = setup;
  $('setupBack').onclick = () => $('setup').close();
  $('setupGo').onclick = () => { $('setup').close(); api.startVersus(duo.cove, duo.shell); };
  $('how').onclick = () => $('help').showModal();
  $('helpClose').onclick = () => $('help').close();
  for (const id of ['result', 'fail']) $(id).addEventListener('cancel', (e) => e.preventDefault());
  setInterval(refresh, 1000);
  const { ended } = meta.league();
  if (ended) toast(ended.prize ? `Last week you finished ${ended.rank} in the league: ${ended.prize} pearls` : `Last week you finished ${ended.rank} in the league`);
}
