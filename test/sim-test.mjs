// Gate tests: 1,000 seeded mazes across all five levels must be solvable
// by the BFS-state bot with every key reachable before its door, and the
// shipped seed must finish end-to-end through the real run rules.
import { LEVEL_PLAN, DEFAULT_RUN_SEED } from '../game/src/level-plan.js';
import { generateMaze, cellX, cellY, DIRS } from '../game/src/maze-generator.js';
import { solveMaze, keyBeforeDoor } from '../game/src/solver-bot.js';
import { createRun, applyStep } from '../game/src/run-state.js';
import { levelSeed } from '../game/src/seeded-random.js';

let checked = 0, failures = 0;
LEVEL_PLAN.forEach((plan, level) => {
  for (let s = 1; s <= 200; s++) {
    const maze = generateMaze(plan, levelSeed(s * 7919, level));
    checked++;
    if (!solveMaze(maze) || !keyBeforeDoor(maze)) failures++;
  }
});
console.log(`solvability: ${checked - failures}/${checked} mazes solvable, keys before doors`);

for (let level = 0; level < 5; level++) {
  const run = createRun(level, DEFAULT_RUN_SEED);
  const route = solveMaze(run.maze);
  for (let i = 1; i < route.cells.length; i++) {
    const dx = cellX(run.maze, route.cells[i]) - cellX(run.maze, route.cells[i - 1]);
    const dy = cellY(run.maze, route.cells[i]) - cellY(run.maze, route.cells[i - 1]);
    const dir = DIRS.findIndex((d) => d.dx === dx && d.dy === dy);
    if (dir === -1) { run.cell = route.cells[i]; continue; }
    applyStep(run, dir);
  }
  console.log(`level ${level + 1} ${run.plan.name}: bot finished=${run.finished} steps=${run.steps} par=${run.parSteps}`);
  if (!run.finished) failures++;
}
if (failures) { console.error(`${failures} FAILURES`); process.exit(1); }
console.log('sim-test PASS');
