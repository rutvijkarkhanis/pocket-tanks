// Balance check: a bot plays levels as the player. Usage: node tools/balance.js <from> <to> [skill] [tries]
import { Game } from '../js/game.js';
import { LEVELS, levelPlayers } from '../js/levels.js';
import { fighter } from '../js/characters.js';

const [from = 1, to = 100, skill = 0.8, tries = 2] = process.argv.slice(2).map(Number);
for (const L of LEVELS.slice(from - 1, to)) {
  let wins = 0, left = 0, hp = 0, stars = 0, why = '';
  for (let k = 0; k < tries; k++) {
    const g = new Game({ cove: L.cove, seed: L.seed, level: L, players: levelPlayers(L, fighter('pip', null, { cpu: skill })) });
    for (let i = 0; i < k * 3; i++) g.random(); // vary the bot's luck, not the level
    let n = 0;
    while (g.phase !== 'over' && n++ < 60 * 60 * 30) { g.step(); g.world.events.length = 0; }
    if (g.winner === 0) { wins++; left += g.throwsLeft; hp += g.world.crabs[0].hp; stars += g.stars(); } else why += g.phase === 'over' ? g.reason[0] : '?';
  }
  console.log(`${String(L.n).padStart(3)} ${L.kind.padEnd(5)} throws ${String(L.throws).padStart(2)}  won ${wins}/${tries}  spare ${wins ? (left / wins).toFixed(1) : '-'}  hp ${wins ? Math.round(hp / wins) : '-'}  stars ${wins ? (stars / wins).toFixed(1) : '-'} ${why}`);
}
