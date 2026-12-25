// A stand-in player for surges, for tests and balance.js. It throws at whoever is closest, a little off,
// about as often as a person can: skill 0..1 sets how far off and how quick.
import { ITEMS } from '../js/items.js';
import { gauss, rng } from '../js/util.js';

const deg = 180 / Math.PI;
export function surgeBot(game, skill, seed = 1) {
  const r = rng(seed), G = 420;
  let wait = 2;
  return (dt) => {
    if ((wait -= dt) > 0 || game.phase !== 'aim' || game.reload > 0) return;
    const w = game.world, me = game.me, near = w.targets(), left = near.filter((t) => Math.abs(t.x - me.x) < 1000);
    if (!left.length) return;
    wait = 0.7 + (1 - skill) * 1.5 + r() * 0.4;
    for (let i = 0; i < game.helpers.length; i++) if (game.helpers[i].charge >= 1 && (near.length > 3 || me.hp < 50)) { game.assist(i); break; }
    if (game.threats.some((t) => Math.abs(t.x - me.x) < 70) && r() < skill) for (let i = 0; i < 40; i++) w.scuttle(0, me.x < 700 ? 1 : -1);
    const crowd = (t) => left.filter((o) => Math.abs(o.x - t.x) < 90).length, t = r() < 0.6 ? left[0] : left.reduce((a, b) => (crowd(b) > crowd(a) ? b : a));
    const ready = game.hands[0].map((k, i) => [k, i]).filter(([k]) => k !== 'pebble' && k !== 'castle' && !(game.cool[k] > 0) && !ITEMS[k].self);
    const heal = game.hands[0].indexOf('limpet');
    if (heal > 0 && me.hp < 60 && !(game.cool.limpet > 0)) { game.picked[0] = heal; game.throwNow(); return; }
    game.picked[0] = ready.length && (crowd(t) > 1 || t.o.hp > 30) ? ready[(r() * ready.length) | 0][1] : 0;
    // The slowest throw that gets there, aimed where they will be.
    const drop = G * (ITEMS[game.kind].heavy || 1), sy = me.y - 40;
    const T = 0.8 + Math.abs(t.x - me.x) / 900, x = t.x + (t.o.walk && !(t.o.stun > 0) ? t.o.dir * t.o.speed * T : 0);
    const vx = (x - me.x) / T, vy = (t.y - sy - (drop * T * T) / 2) / T, shake = 1 - skill;
    me.angle = Math.min(180, Math.max(0, Math.atan2(-vy, vx) * deg + gauss(r) * shake * 9));
    me.power = Math.min(100, Math.max(10, (Math.hypot(vx, vy) - 150) / 7.8 + gauss(r) * shake * 9));
    game.throwNow();
  };
}
