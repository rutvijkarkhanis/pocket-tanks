// Menus and pop-ups: the level map, level intro, win and lose screens, shop, league and daily gift.
import { ITEMS, BOOSTS, HAND_ITEMS } from './items.js';
import { COVES } from './terrain.js';
import { LEVELS, WORLDS, goalText, unlockedAt } from './levels.js';
import { CREW, FOES, PERKS, SPARE, fighter } from './characters.js';
import { CHAPTERS, before, after } from './story.js';
import { STAGES, WALKERS } from './stages.js';
import { PICKS } from './game.js';
import { connect, cleanCode } from './net.js';
import { drawCrab, drawItem, drawBoost, drawBlock, drawWalker } from './art.js';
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
/** A crab's portrait. who: anything with a shell, hat and colour. */
export const portrait = (who, w, h, scale, opts = {}) => picture(w, h, scale, (c) => { c.translate(-2, h / scale / 2 - 6); drawCrab(c, { shell: who.shell, hat: who.hat, color: who.color, angle: 40, health: 1, t: 0, ...opts }); });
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
    class: `node ${L.kind}${L.hard ? ' hard' : ''}`, style: `--x:${x.toFixed(3)}`,
    'aria-label': `Level ${L.n}${boss ? ', boss' : L.kind === 'duel' ? ', duel' : L.kind === 'surge' ? ', surge' : ''}${L.hard ? ', hard' : ''}${locked ? ', locked' : s ? `, ${s} of 3 stars` : ''}`,
    onclick: () => { play('tap'); intro(L.n); },
  }, el('b', {}, boss ? `Boss ${L.n}` : L.kind === 'surge' ? `Surge ${L.n}` : String(L.n)), s ? starRow(s) : null);
  b.disabled = locked;
  if (L.n === save.level) b.setAttribute('aria-current', 'true');
  return b;
}

export function map() {
  $('map').replaceChildren(...WORLDS.map((world, w) => {
    const ls = LEVELS.slice(w * 20, w * 20 + 20), got = ls.reduce((s, L) => s + (save.stars[L.n] || 0), 0);
    const xs = ls.map((_, i) => 0.5 + 0.46 * Math.sin(i * 0.95 + w));
    const line = (part) => `<svg viewBox="0 0 100 ${5 * 64}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" vector-effect="non-scaling-stroke" points="${part.map((x, i) => `${(x * 100).toFixed(1)},${i * 64 + 26}`).join(' ')}"/></svg>`;
    return el('section', { class: 'world', style: `--tint:${world.tint}` },
      el('h2', {}, world.name), el('p', {}, `Levels ${w * 20 + 1} to ${w * 20 + 20} · ${got} of 60 stars`),
      [0, 1, 2, 3].map((s) => [el('h3', {}, `Stage ${w * 4 + s + 1}: ${STAGES[w * 4 + s].name}`),
        el('div', { class: 'path' }, el('div', { class: 'line', html: line(xs.slice(s * 5, s * 5 + 5)) }), ls.slice(s * 5, s * 5 + 5).map((L, i) => node(L, xs[s * 5 + i])))]).flat());
  }));
  const L = LEVELS[save.level - 1], cur = $('map').querySelector('[aria-current]');
  if (cur) $('map').scrollTop = cur.offsetTop + cur.offsetParent.offsetTop - $('map').offsetTop - $('map').clientHeight / 2;
  $('playTitle').textContent = save.stars[100] ? 'Replay the final boss' : `Play level ${L.n}`;
  $('playLine').textContent = goalText(L);
  refresh();
}

// ---- level intro --------------------------------------------------------------------
const STREAK = ['', 'a free Spyglass', 'a free Spyglass and Power conch', 'a free Spyglass, a Power conch and an extra throw'];
export async function intro(n, told = false) {
  if (!told && before[n] && !save.seen['b' + n]) { save.seen['b' + n] = 1; meta.store(); await scene(before[n], CHAPTERS.findIndex((c) => c.at === n)); }
  const L = LEVELS[n - 1], best = save.stars[n] || 0, s = Math.min(save.streak, 3), me = campaigner(L);
  const hut = [['wood', -38, -26, 14, 52], ['wood', 38, -26, 14, 52], ['crab', 0, -15, 34, 30], [n > 5 ? 'glass' : 'wood', 0, -58, 106, 12], ['crab', 0, -79, 34, 30]];
  const S = STAGES[L.stage], surge = L.goal === 'surge', fresh = surge && S.foe && L.kinds.includes(S.foe) && LEVELS.find((q) => q.kinds?.includes(S.foe)) === L ? S.foe : null;
  const art = surge
    ? el('div', { class: 'horde' }, L.kinds.map((k) => picture(72, 76, WALKERS[k].size > 1.5 ? 0.62 : WALKERS[k].fly ? 0.62 : 1, (c) => { c.translate(4, WALKERS[k].size > 1.5 ? 46 : WALKERS[k].fly ? 48 : 30); drawWalker(c, { type: k, size: WALKERS[k].size || 1, dir: -1, t: 0, hp: 1, max: 1, fly: WALKERS[k].fly }, WALKERS[k], true); })))
    : L.foe
    ? portrait(L.foe, 240, 120, 1.25 * L.foe.size, { angle: 140 })
    : picture(240, 120, 1.25, (c) => hut.forEach(([kind, x, y, w, h], i) => { c.save(); c.translate(x, y + 44); drawBlock(c, { kind, w, h, x: i, shell: i > 3 ? 'cup' : 'can' }); c.restore(); }));
  if (!surge) art.className = 'art';
  const kit = ['pebble', me.sig, ...(L.unlock && L.unlock !== me.sig ? [L.unlock] : []), ...me.picks.filter((k) => k !== L.unlock)].slice(0, PICKS + 2);
  show('sheet',
    n % 5 === 1 ? el('div', { class: 'stagecard' }, el('small', {}, `${WORLDS[L.world].name} · Stage ${L.stage + 1}`), el('b', {}, S.name), S.learn) : el('p', { class: 'note' }, `${S.name} · Level ${n}`),
    el('h2', {}, surge ? (L.hard ? 'Big surge' : 'Surge') : L.foe ? L.foe.name : L.count === 1 ? 'Evict the squatter' : 'Evict the squatters'),
    art,
    el('p', {}, goalText(L)),
    L.foe?.line && el('p', { class: 'note' }, L.foe.line),
    n === 3 && el('p', {}, el('b', {}, 'No turns here. '), 'They come up the beach and you throw as fast as you can. Weapons recharge. Tap your crew when they glow.'),
    fresh && n > 3 && el('p', {}, el('b', {}, `New: ${WALKERS[fresh].name}. `), WALKERS[fresh].tip),
    n === 4 && el('p', {}, el('b', {}, 'They throw back now. '), 'A red ring shows where. Walk out of it, or knock out the crab marked with a ! first. And there is a clock now: take too long and they go first.'),
    el('p', {}, L.kind === 'boss' && el('span', { class: 'tag red' }, 'Boss'), L.kind === 'duel' && el('span', { class: 'tag red' }, 'Duel'), L.hard && el('span', { class: 'tag red' }, 'Hard'), ' ', L.tag && el('span', { class: 'tag' }, L.tag)),
    L.unlock && el('div', { class: 'card' }, picture(46, 46, 1.45, (c) => drawItem(c, L.unlock)), el('div', {}, el('b', {}, `New weapon: ${ITEMS[L.unlock].name}`), ITEMS[L.unlock].tip)),
    el('div', { class: 'card' }, portrait(me, 46, 46, 0.55), el('div', {}, el('b', {}, me.name), el('span', { class: 'kit' }, kit.map((k) => picture(26, 26, 0.8, (c) => drawItem(c, k)))), me.helpers.length ? `With ${me.helpers.map((id) => CREW[id].name).join(' and ')}` : ''),
      button('Change', () => loadout({ title: 'Your crab and weapons', who: save, backup: true, weapons: unlockedAt(Math.max(save.level, n)), crew: Object.keys(CREW).filter((id) => meta.joined(id)), back: () => { meta.store(); intro(n, true); }, go: () => { meta.store(); intro(n, true); }, goText: 'Done' }))),
    s > 0 && el('p', {}, el('span', { class: 'tag' }, `${save.streak}-win streak`), ` You start with ${surge && s === 3 ? STREAK[3].replace('an extra throw', '20 extra shell') : STREAK[s]}.`),
    el('p', { class: 'note' }, best ? ['Best so far: ', starRow(best), '. '] : '', surge ? 'Three stars: finish with three quarters of your shell.' : `Three stars: win with ${L.star[1]} throws to spare.`),
    el('div', { class: 'pair' }, button('Back', () => close('sheet')), button('Play', () => { close('sheet'); api.startLevel(n); }, 'hot')));
}

// ---- story ----------------------------------------------------------------------------
/** Play a scene, a line per tap. chapter: index of the chapter it opens, or -1. */
export function scene(lines, chapter = -1) {
  return new Promise((done) => {
    let i = -1;
    const next = () => {
      if (++i >= lines.length) { close('scene'); return done(); }
      play('tap');
      const [who, text] = lines[i], c = who === null ? null : CREW[who] || FOES[who], left = who in CREW;
      show('scene',
        el('div', { class: `stage${left ? '' : ' right'}` }, c ? portrait(c, 220, 190, left ? 2 : 2.3, { angle: left ? 40 : 140 }) : chapter >= 0 && el('div', { class: 'chapter' }, el('small', {}, `Chapter ${chapter + 1}`), CHAPTERS[chapter].title)),
        el('div', { class: 'say' }, c && el('b', {}, c.name), el('p', {}, text),
          el('div', { class: 'pair' }, button('Skip', () => { i = lines.length; next(); }), button(i === lines.length - 1 ? 'Go' : 'Next', next, 'hot'))));
      $('scene').querySelector('.hot').focus();
    };
    next();
  });
}
/** The scene that follows a first win, if there is one. */
export async function epilogue(n) {
  if (!after[n] || save.seen['a' + n]) return;
  save.seen['a' + n] = 1; meta.store();
  await scene(after[n]);
}

// ---- crab and weapons --------------------------------------------------------------------
/** Top up a hand of picks, newest weapons first, so nobody starts with an empty slot. */
const filled = (picks, weapons, sig) => {
  const ok = picks.filter((k) => weapons.includes(k) && k !== sig);
  for (const k of [...weapons].reverse()) if (ok.length < PICKS && k !== sig && !ok.includes(k)) ok.push(k);
  return ok.slice(0, PICKS);
};
/** Who backs you up: your choice, then whoever joined last. At most two, and never the crab you are playing. */
const backup = () => { const ok = (id) => id !== save.crab && meta.joined(id); return [...new Set([...save.helpers.filter(ok), ...Object.keys(CREW).reverse().filter(ok)])].slice(0, 2); };
function backupPicker(again) {
  const on = backup(), ids = Object.keys(CREW).filter((id) => id !== save.crab && meta.joined(id));
  return [el('h3', {}, 'Fighting beside you: pick two'), el('div', { class: 'crew' }, ids.map((id) => el('button', { type: 'button', 'aria-pressed': on.includes(id), onclick: () => {
    play('tap');
    if (!on.includes(id)) save.helpers = [...on, id].slice(-2);
    again();
  } }, portrait(CREW[id], 78, 72, 0.85), CREW[id].power, el('small', {}, CREW[id].does))))];
}
/** The player's own fighter for a level. */
export const campaigner = (L) => fighter(save.crab, filled(save.picks, unlockedAt(Math.max(save.level, L.n)), CREW[save.crab].sig), { name: 'You', helpers: backup() });

/** Choose a crab and three weapons. who: { crab, picks }, changed in place. */
function loadout(o, tip) {
  const { who, crew, weapons } = o, c = CREW[who.crab], again = (t) => { const y = $('sheet').scrollTop; loadout(o, t); $('sheet').scrollTop = y; };
  who.picks = who.picks.filter((k) => weapons.includes(k) && k !== c.sig);
  const crabs = el('div', { class: 'crew', role: 'radiogroup', 'aria-label': 'Crab' });
  radios(crabs, Object.keys(CREW), who.crab, (b, id) => {
    b.append(portrait(CREW[id], 78, 72, 0.85), CREW[id].name);
    if (!crew.includes(id)) { b.disabled = true; b.append(el('small', {}, `Beat level ${CREW[id].after}`)); }
  }, (id) => { who.crab = id; again(); });
  const kit = (k, on, extra) => el('button', { type: 'button', 'aria-pressed': on, title: ITEMS[k].tip, onclick: () => {
    play('tap');
    if (extra) return again(k);
    if (on) who.picks = who.picks.filter((q) => q !== k); else who.picks = [...who.picks, k].slice(-PICKS);
    again(k);
  } }, picture(46, 46, 1.35, (x) => drawItem(x, k)), ITEMS[k].name, el('small', {}, extra || `×${ITEMS[k].ammo}`));
  show('sheet', el('h2', {}, o.title), crabs,
    el('p', {}, el('b', {}, `${c.name}: `), `${PERKS[c.perk]}. `, el('span', { class: 'note' }, c.line)),
    ...(o.backup ? backupPicker(again) : []),
    el('h3', {}, `Weapons: ${who.picks.length} of ${PICKS} picked`),
    el('div', { class: 'arsenal' }, kit(c.sig, true, `Always ×${ITEMS[c.sig].ammo}`), weapons.filter((k) => k !== c.sig).map((k) => kit(k, who.picks.includes(k)))),
    el('p', { class: 'note', 'aria-live': 'polite' }, tip ? `${ITEMS[tip].name}: ${ITEMS[tip].tip}` : 'Tap a weapon to pick it. Pebbles never run out, and empty slots are filled for you.'),
    o.extra?.(again),
    el('div', { class: 'pair' }, button('Back', o.back), button(o.goText || 'Next', () => { who.picks = filled(who.picks, weapons, c.sig); o.go(); }, 'hot')));
}

// ---- win and lose ---------------------------------------------------------------------
const victor = (who, opts = {}) => {
  const c = portrait(who, 240, 150, 1.6, { angle: 68, t: 1, held: 'starfish', ...opts });
  c.className = 'art';
  return c;
};

export function win({ L, stars, reward }) {
  const total = meta.totalStars(), last = L.n === 100, joins = reward.first && Object.values(CREW).find((c) => c.after === L.n);
  show('result',
    victor(CREW[save.crab]),
    starRow(stars, 'huge'),
    el('h2', {}, last ? 'The cove is yours' : ['', 'Scraped through', 'Nicely done', 'Perfect tide'][stars]),
    el('p', {}, last ? 'Every rival has moved out.' : L.foe ? `${L.foe.name} is looking for a new shell.` : L.goal === 'surge' ? 'The beach held. All three tides of it.' : 'Not a squatter left.'),
    el('ul', { class: 'rewards' },
      reward.pearls > 0 && el('li', {}, pearls(`+${reward.pearls} pearls`)),
      reward.first && L.n % 5 === 0 && el('li', {}, el('span', { class: 'tag' }, `Stage ${L.stage + 1} cleared: ${STAGES[L.stage].name}`)),
      joins && el('li', {}, `${joins.name} can now be played`),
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
  const ko = game.reason === 'ko', price = meta.carryOnPrice(game.continued), foe = game.world.crabs[1], left = game.world.left, surge = L.goal === 'surge';
  const done = surge ? game.progress : L.goal === 'raid' ? 1 - left / game.total : 1 - foe.hp / foe.max;
  const near = surge ? `You held out until ${['the first', 'the second', 'the King'][game.wave]} tide, with ${game.total - game.done} still to come.` : L.goal === 'raid' ? (left === 1 ? 'Just one squatter left.' : `${left} of ${game.total} squatters left.`) : `${L.foe.name} had ${Math.ceil(foe.hp)} shell left.`;
  const carryOn = () => {
    if (!meta.spend(price, ko ? 'revive' : 'throws')) return shop(() => fail({ L, game }));
    play('coin'); close('fail'); api.resume();
  };
  show('fail',
    el('h2', {}, ko ? 'Your shell cracked' : 'Out of throws'),
    el('p', {}, done >= 0.75 ? 'So close. ' : '', near),
    el('div', { class: 'meter' }, el('i', { style: `width:${Math.max(4, done * 100)}%` })),
    save.streak > 0 && el('p', {}, el('span', { class: 'tag' }, `${save.streak}-win streak`), ' Giving up ends it.'),
    el('button', { class: 'big', onclick: carryOn }, el('b', {}, surge ? 'Revive and push them back' : ko ? 'Revive with half your shell' : 'Keep going: 3 more throws'), el('small', {}, pearls(price), ` · you have ${save.pearls}`)),
    el('div', { class: 'pair' },
      button('Give up', () => { close('fail'); api.giveUp(); }),
      button('Shop', () => shop(() => fail({ L, game })))),
    el('p', { class: 'note' }, 'Giving up costs a heart.'));
}

export function versusResult(match, game) {
  const w = game.winner, i = Math.max(0, w), [a, b] = match.players, me = match.online ? match.me : 0;
  const rows = [['Damage dealt', 'dealt'], ['Best throw', 'best'], ['Most skips', 'skips']];
  show('result',
    victor(match.players[i], w < 0 ? { ko: true, held: null, health: 0.1 } : {}),
    el('h2', {}, w < 0 ? 'Both shells cracked' : match.players[w].name === 'You' ? 'You win' : `${match.players[w].name} wins`),
    el('p', {}, w < 0 ? 'Nobody gets the cove.' : (match.online || match.cpu) && w !== me ? 'Rematch?' : 'The loser fetches the next shell.'),
    el('dl', { id: 'score' }, [[a.name, '', b.name], ...rows.map(([l, k]) => [game.stats[0][k], l, game.stats[1][k]])].flatMap((r) => r.map((t, j) => el(j === 1 ? 'dt' : 'dd', {}, String(t))))),
    el('p', { class: 'note', id: 'rematchNote' }),
    el('div', { class: 'pair' }, button('Map', () => { close('result'); api.toMap(); }), button('Rematch', () => { if (!match.online) close('result'); api.rematch(); }, 'hot')));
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
    el('p', { class: 'note' }, 'Battles are always free, online or off.'),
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

/** The crew, and the story so far. */
function crewSheet() {
  const names = { b: before, a: after };
  loadout({ title: 'Your crew', who: save, backup: true, weapons: unlockedAt(save.level), crew: Object.keys(CREW).filter((id) => meta.joined(id)), goText: 'Done',
    back: () => { meta.store(); close('sheet'); api.setCrab(); }, go: () => { meta.store(); close('sheet'); api.setCrab(); },
    extra: () => el('div', {}, el('h3', {}, 'The story so far'), el('div', { class: 'chapters' }, CHAPTERS.map((c, i) => {
      const scenes = Object.keys(save.seen).filter((k) => { const n = +k.slice(1); return n >= c.at && n < c.at + 20 && names[k[0]]?.[n]; })
        .sort((x, y) => +x.slice(1) - +y.slice(1) || (x[0] === 'b' ? -1 : 1));
      const b = button(`${i + 1}. ${scenes.length ? c.title : 'Not yet reached'}`, async () => { for (const [j, k] of scenes.entries()) await scene(names[k[0]][+k.slice(1)], j ? -1 : i); });
      b.disabled = !scenes.length;
      return b;
    }))) });
}

// ---- battles: online, one screen, or the computer ------------------------------------------
const duo = { a: { crab: 'pip', picks: [] }, b: { crab: 'marina', picks: [] }, cove: 'bar', skill: 0.6 };
const everyone = Object.keys(CREW);
/** Two fighters from two choices, never in the same colour. */
export function pair(a, b, more = [{}, {}]) {
  const p = [fighter(a.crab, a.picks, more[0]), fighter(b.crab, b.picks, more[1])];
  if (a.crab === b.crab) p[1].color = SPARE;
  return p;
}
const covePicker = (again) => {
  const box = el('div', { id: 'coves', role: 'radiogroup', 'aria-label': 'Cove' });
  radios(box, Object.keys(COVES), duo.cove, (b, id) => b.append(COVES[id].name, el('small', {}, COVES[id].tip)), (id) => { duo.cove = id; again(); });
  return [el('h3', {}, 'Cove'), box];
};
function battle() {
  if (!duo.a.picks.length) duo.a = { crab: save.crab, picks: [...save.battle] };
  const card = (title, text, go) => el('button', { class: 'mode', onclick: () => { play('tap'); go(); } }, el('b', {}, title), text);
  const keep = () => { save.battle = [...duo.a.picks]; meta.store(); };
  const mine = (title, go, extra) => loadout({ title, who: duo.a, weapons: HAND_ITEMS, crew: everyone, back: battle, go: () => { keep(); go(); }, extra });
  show('sheet', el('h2', {}, 'Battle'), el('p', {}, 'One against one, last shell standing. Every crab and weapon is open here, and it never costs a heart.'),
    card('Play a friend online', 'Two phones, anywhere. Share a room code.', () => mine('Your crab and weapons', online, covePicker)),
    card('Two players, one phone', 'Take turns on this device.', () => mine('Player one', () => loadout({ title: 'Player two', who: duo.b, weapons: HAND_ITEMS, crew: everyone, goText: 'Start',
      back: battle, go: () => { close('sheet'); api.startVersus({ cove: duo.cove, players: pair(duo.a, duo.b) }); } }), covePicker)),
    card('Against the computer', 'It walks, aims and throws back.', () => mine('Your crab and weapons', () => {
      const foe = everyone[(Math.random() * everyone.length) | 0];
      close('sheet');
      api.startVersus({ cove: duo.cove, cpu: true, players: pair(duo.a, { crab: foe, picks: null }, [{ name: 'You' }, { cpu: duo.skill }]) });
    }, (again) => {
      const box = el('div', { class: 'pair three', role: 'radiogroup', 'aria-label': 'Difficulty' });
      radios(box, [0.35, 0.6, 0.92], duo.skill, (b, v) => b.append({ 0.35: 'Easy', 0.6: 'Fair', 0.92: 'Sharp' }[v]), (v) => { duo.skill = v; again(); });
      return [el('h3', {}, 'How good is it?'), box, ...covePicker(again)];
    })),
    el('div', { class: 'pair' }, el('span'), button('Close', () => close('sheet'))));
}

let room = null; // the open connection, while still in the menu
function leaveRoom() { room?.close(); room = null; }
function online(problem) {
  leaveRoom();
  const input = el('input', { id: 'code', 'aria-label': 'Room code', placeholder: 'CODE', maxlength: 8, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false' });
  const join = () => { const code = cleanCode(input.value); if (code.length === 5) wait(code); else input.focus(); };
  input.onkeydown = (e) => { if (e.key === 'Enter') join(); };
  show('sheet', el('h2', {}, 'Play a friend online'),
    problem && el('p', { class: 'problem', role: 'alert' }, problem),
    el('button', { class: 'big', onclick: () => { play('tap'); wait(null); } }, el('b', {}, 'Create a room'), el('small', {}, 'You get a code to send to your friend')),
    el('h3', {}, 'Have a code?'), el('div', { class: 'join' }, input, button('Join', join, 'hot')),
    el('div', { class: 'pair' }, button('Back', battle), el('span')));
}
function wait(code) {
  const status = (...kids) => show('sheet', el('h2', {}, code ? 'Joining' : 'Your room'), ...kids, el('div', { class: 'pair' }, button('Cancel', () => online()), el('span')));
  status(el('p', { role: 'status' }, 'Connecting…'));
  let playing = false;
  const mine = { crab: duo.a.crab, picks: [...duo.a.picks] }, net = room = connect(code, {
    code: (c) => status(el('p', {}, 'Tell your friend to choose Battle, Play a friend online, and enter:'), el('p', { class: 'code' }, c),
      navigator.share && button('Share the code', () => navigator.share({ text: `Fight me in High Tide Grudge. Room code: ${c}` }).catch(() => {})),
      el('p', { class: 'note', role: 'status' }, 'Waiting for them to join. Keep this open.')),
    open: () => net.send({ t: 'hello', ...mine }),
    lost: (why) => { if (playing) api.netLost(why); else { room = null; online(why); } },
    message: (m) => {
      if (playing) return api.netMessage(m);
      if (m.t !== 'hello' || !CREW[m.crab] || !Array.isArray(m.picks)) return;
      const theirs = { crab: m.crab, picks: m.picks.filter((k) => HAND_ITEMS.includes(k)).slice(0, PICKS) };
      playing = true; room = null; close('sheet');
      api.startOnline({ net, host: !code, mine, theirs, cove: duo.cove });
    },
  });
}

export function init(callbacks) {
  api = callbacks;
  $('play').onclick = () => intro(save.level);
  $('chipHearts').onclick = () => (meta.hearts().n ? shop() : noHearts());
  $('chipPearls').onclick = $('tabShop').onclick = () => shop();
  $('tabLeague').onclick = league;
  $('tabDaily').onclick = daily;
  $('tabCrew').onclick = crewSheet;
  $('tabDuo').onclick = battle;
  $('sheet').addEventListener('close', leaveRoom);
  $('scene').addEventListener('cancel', (e) => e.preventDefault());
  $('how').onclick = () => $('help').showModal();
  $('helpClose').onclick = () => $('help').close();
  for (const id of ['result', 'fail']) $(id).addEventListener('cancel', (e) => e.preventDefault());
  setInterval(refresh, 1000);
  const { ended } = meta.league();
  if (ended) toast(ended.prize ? `Last week you finished ${ended.rank} in the league: ${ended.prize} pearls` : `Last week you finished ${ended.rank} in the league`);
}
