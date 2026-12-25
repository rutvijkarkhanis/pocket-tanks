// Balance check: a bot plays levels as the player. Usage: node tools/balance.js <from> <to> [skill] [tries]
import { newGame } from '../js/surge.js';
import { surgeBot } from './bot.js';
import { LEVELS, levelPlayers } from '../js/levels.js';
import { CREW, fighter } from '../js/characters.js';

const [from = 1, to = 100, skill = 0.8, tries = 2] = process.argv.slice(2).map(Number);
for (const L of LEVELS.slice(from - 1, to)) {
  let wins = 0, left = 0, hp = 0, stars = 0, time = 0, why = '';
  for (let k = 0; k < tries; k++) {
    const g = newGame({ cove: L.cove, seed: L.seed, level: L, players: levelPlayers(L, fighter('pip', null, { cpu: L.goal === 'surge' ? null : skill, helpers: Object.keys(CREW).filter((id) => id !== 'pip' && CREW[id].after < L.n).slice(-2) })) });
    for (let i = 0; i < k * 3; i++) g.random(); // vary the bot's luck, not the level
    let n = 0;
    const bot = g.surge && surgeBot(g, skill, k + 1);
    while (g.phase !== 'over' && n++ < 60 * 60 * 30) { bot && bot(1 / 60); g.step(); g.world.events.length = 0; }
    time += n / 60 / tries;
    if (g.winner === 0) { wins++; left += L.goal === 'surge' ? 0 : g.throwsLeft; hp += g.world.crabs[0].hp; stars += g.stars(); } else why += g.phase === 'over' ? g.reason[0] : '?';
  }
  console.log(`${String(L.n).padStart(3)} ${L.kind.padEnd(5)} ${L.goal === 'surge' ? `crowd ${String(L.count).padStart(3)} ${Math.round(time)}s` : `throws ${String(L.throws).padStart(2)}`}  won ${wins}/${tries}  spare ${wins ? (left / wins).toFixed(1) : '-'}  hp ${wins ? Math.round(hp / wins) : '-'}  stars ${wins ? (stars / wins).toFixed(1) : '-'} ${why}`);
}
