// Determinism: generating and solving every level twice must produce
// byte-identical summaries — no Math.random or clock leaks into the maze.
import { createHash } from 'node:crypto';
import { LEVEL_PLAN, DEFAULT_RUN_SEED } from '../game/src/level-plan.js';
import { generateMaze } from '../game/src/maze-generator.js';
import { solveMaze } from '../game/src/solver-bot.js';
import { levelSeed } from '../game/src/seeded-random.js';

function fingerprint() {
  const parts = LEVEL_PLAN.map((plan, level) => {
    const maze = generateMaze(plan, levelSeed(DEFAULT_RUN_SEED, level));
    return JSON.stringify({
      walls: [...maze.walls], start: maze.start, exit: maze.exit,
      doors: maze.doors, keys: maze.keys, braziers: maze.braziers,
      teleporters: maze.teleporters, par: solveMaze(maze).steps,
    });
  });
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

const first = fingerprint();
const second = fingerprint();
console.log('run1', first);
console.log('run2', second);
if (first !== second) { console.error('NON-DETERMINISTIC'); process.exit(1); }
console.log('determinism PASS');
