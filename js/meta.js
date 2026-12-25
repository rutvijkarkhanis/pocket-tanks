// Everything around the levels: the save file, hearts, pearls, boosters, stars and chests,
// the daily gift, the weekly league and the shop. Pure logic, no DOM, so it can be tested.
import { rng } from './util.js';
import { BOOSTS, HAND_ITEMS } from './items.js';
import { NAMES } from './levels.js';
import { CREW } from './characters.js';

export const MAX_HEARTS = 5;
export const REGEN = 25 * 60e3;     // one heart back every 25 minutes
export const CHEST = 12;            // stars per chest
export const PRICE = { refill: 120, boosts: 90, carryOn: [60, 100, 160] };
export const carryOnPrice = (times) => PRICE.carryOn[Math.min(times, PRICE.carryOn.length - 1)];
export const PACKS = [
  { id: 'starter', name: 'Starter bundle', usd: 2.99, pearls: 500, boosts: 2, once: true },
  { id: 'p300', name: 'Handful', usd: 1.99, pearls: 300 },
  { id: 'p800', name: 'Pouch', usd: 4.99, pearls: 800 },
  { id: 'p1800', name: 'Bucket', usd: 9.99, pearls: 1800 },
  { id: 'p4000', name: 'Chest', usd: 19.99, pearls: 4000 },
  { id: 'p9000', name: 'Treasure', usd: 39.99, pearls: 9000 },
];
export const DAILY = [{ pearls: 20 }, { boost: 'spy' }, { pearls: 30 }, { boost: 'quake' }, { pearls: 40 }, { boost: 'power' }, { pearls: 100, boost: 'again' }];

/**
 * Payments. Nothing is charged in this build: `live` is false and the shop says so.
 * To take money, set `live` and make `charge` call your payment provider (Stripe,
 * the App Store or Play billing) and resolve true only once the purchase is confirmed.
 * Grant purchases from your server, not from this file, before real money is involved.
 */
export const pay = { live: false, charge: async () => true };

/** Analytics hook: set globalThis.onGameEvent to forward these to your own service. */
export const events = [];
export function track(name, data = {}) {
  events.push({ name, at: Date.now(), ...data });
  if (events.length > 300) events.shift();
  globalThis.onGameEvent?.(name, data);
}

/** Has this crew member joined yet? They do when you first beat the level they are waiting on. */
export const joined = (id, s = save) => !CREW[id].after || s.stars[CREW[id].after] > 0;

// ---- save file ----------------------------------------------------------------
const KEY = 'high-tide-grudge.v1';
const fresh = () => ({
  crab: 'pip', picks: [], battle: [], helpers: [], seen: {}, muted: false, relaxed: false, level: 1, stars: {}, pearls: 150,
  boosts: { spy: 2, power: 1, again: 1, quake: 1 },
  hearts: MAX_HEARTS, heartAt: 0, streak: 0, chests: 0,
  daily: { day: 0, last: '' }, league: { week: 0, pts: 0 }, starter: false,
});
export const save = fresh();

/** Merge a stored save over the defaults, keeping only values of the right type. */
export function load(raw) {
  const base = fresh();
  if (typeof raw?.boosts?.bubble === 'number' && raw.boosts.quake === undefined) raw.boosts.quake = raw.boosts.bubble; // Bubble became Tremor
  if (raw?.shell === 'turban' && raw.crab === undefined) raw.crab = 'marina'; // shells became characters
  for (const k in base) {
    const v = raw?.[k], d = base[k];
    if (Array.isArray(d)) { if (Array.isArray(v)) base[k] = [...new Set(v)].filter((w) => (k === 'helpers' ? CREW[w] : HAND_ITEMS.includes(w))).slice(0, 3); continue; }
    if (k === 'seen') { for (const n in v) if (v[n] === 1) d[n] = 1; continue; }
    if (typeof d === 'object') { for (const j in d) if (typeof v?.[j] === typeof d[j]) d[j] = v[j]; if (k === 'stars' && v) for (const n in v) if (v[n] >= 1 && v[n] <= 3) d[n] = v[n]; }
    else if (typeof v === typeof d && (typeof v !== 'number' || Number.isFinite(v))) base[k] = v;
  }
  base.level = Math.min(100, Math.max(1, Math.floor(base.level)));
  base.hearts = Math.min(MAX_HEARTS, Math.max(0, Math.floor(base.hearts)));
  if (!CREW[base.crab] || !joined(base.crab, base)) base.crab = 'pip';
  Object.assign(save, base);
}
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* fine without */ } }
try { load(JSON.parse(localStorage.getItem(KEY))); } catch { /* storage may be blocked */ }

// ---- hearts -------------------------------------------------------------------
/** Hearts now, after any that have grown back. next: ms until the next one. */
export function hearts(now = Date.now()) {
  while (save.hearts < MAX_HEARTS && now - save.heartAt >= REGEN) { save.hearts++; save.heartAt += REGEN; }
  return { n: save.hearts, next: save.hearts < MAX_HEARTS ? save.heartAt + REGEN - now : 0 };
}
function loseHeart(now) {
  if (hearts(now).n === MAX_HEARTS) save.heartAt = now;
  save.hearts = Math.max(0, save.hearts - 1);
}

// ---- pearls and boosters ---------------------------------------------------------
export function spend(n, what) {
  if (save.pearls < n) return false;
  save.pearls -= n;
  store(); track('spend', { n, what });
  return true;
}
export function refill() { if (!spend(PRICE.refill, 'refill')) return false; save.hearts = MAX_HEARTS; store(); return true; }
export function buyBoosts(k) { if (!spend(PRICE.boosts, k)) return false; save.boosts[k] += 3; store(); return true; }
export function useBoost(k) { save.boosts[k]--; store(); track('boost', { k }); }
/** Add a bought pack. Call only after the charge has gone through. */
export function grant(pack) {
  save.pearls += pack.pearls;
  if (pack.boosts) for (const k in BOOSTS) save.boosts[k] += pack.boosts;
  if (pack.once) save.starter = true;
  store(); track('purchase', { id: pack.id, usd: pack.usd, live: pay.live });
}

// ---- levels -------------------------------------------------------------------
export const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

/** Record a win. Returns what it earned, for the result screen. */
export function winLevel(L, stars, now = Date.now()) {
  const prev = save.stars[L.n] || 0, first = !prev, boss = L.kind === 'boss';
  let pearls = Math.max(0, stars - prev) * 4 + (first ? (boss ? 40 : 6) : 0);
  save.stars[L.n] = Math.max(prev, stars);
  if (L.n === save.level && L.n < 100) save.level++;
  save.streak++;
  league(now);
  const pts = 10 + 5 * stars + (boss ? 10 : 0);
  save.league.pts += pts;
  const chests = [];
  while (save.chests < Math.floor(totalStars() / CHEST)) {
    const k = Object.keys(BOOSTS)[save.chests % 4];
    save.chests++; save.boosts[k]++; pearls += 35; chests.push(k);
  }
  save.pearls += pearls;
  store(); track('level_win', { n: L.n, stars, first });
  return { pearls, pts, chests, first };
}
/** Record a loss or a walk-out: a heart and the streak go. */
export function loseLevel(L, why, now = Date.now()) {
  save.streak = 0;
  loseHeart(now);
  store(); track('level_lose', { n: L.n, why });
}

// ---- daily gift ------------------------------------------------------------------
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
/** ready: can claim today. day: index into DAILY of the next gift. A missed day starts over. */
export function dailyState(now = Date.now()) {
  const d = new Date(now), today = dayKey(d), yesterday = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
  const kept = save.daily.last === today || save.daily.last === yesterday;
  return { ready: save.daily.last !== today, day: kept ? save.daily.day % 7 : 0, today };
}
export function claimDaily(now = Date.now()) {
  const s = dailyState(now);
  if (!s.ready) return null;
  const gift = DAILY[s.day];
  save.pearls += gift.pearls || 0;
  if (gift.boost) save.boosts[gift.boost]++;
  save.daily = { day: s.day + 1, last: s.today };
  store(); track('daily', { day: s.day });
  return gift;
}

// ---- weekly league ---------------------------------------------------------------
// The other crabs on the board are computer rivals whose scores grow through the week.
// A real leaderboard needs a server; swap `board` for a fetch when you have one.
const RIVALS = [...NAMES, 'Barnaby'];
const PRIZES = [150, 100, 60];
function board(week, days, mine) {
  const rows = RIVALS.map((name, i) => {
    const r = rng(week * 131 + i);
    return { name, pts: Math.round(((25 + r() * 95) * (0.8 + 0.4 * r()) * days) / 5) * 5 };
  });
  rows.push({ name: 'You', pts: mine, you: true });
  return rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : 1));
}
/** This week's table. Weeks start on Monday (UTC). ended: last week's result, paid out once. */
export function league(now = Date.now()) {
  const day = now / 864e5 + 3, week = Math.floor(day / 7), into = day - week * 7;
  let ended = null;
  if (save.league.week !== week) {
    if (save.league.week && save.league.pts > 0) {
      const rank = board(save.league.week, 7, save.league.pts).findIndex((r) => r.you) + 1;
      const prize = PRIZES[rank - 1] ?? (rank <= 10 ? 30 : 0);
      save.pearls += prize;
      ended = { rank, prize };
    }
    save.league = { week, pts: 0 };
    store();
  }
  return { rows: board(week, into, save.league.pts), ends: (7 - into) * 864e5, ended };
}
