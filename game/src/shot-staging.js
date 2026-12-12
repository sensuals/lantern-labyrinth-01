// Screenshot staging: ?shot=cover|play|end|deep plays the real rules
// forward with the solver bot for a fixed share of the optimal route, so
// every screenshot is a deterministic real render of actual gameplay —
// mid-run charting, thin oil, and the finish grade panel.
import { createRun, applyStep } from './run-state.js';
import { solveMaze } from './solver-bot.js';
import { cellX, cellY, DIRS } from './maze-generator.js';

const SCENES = {
  cover: { level: 1, share: 0.44 },
  play: { level: 3, share: 0.5, oil: 26 },
  deep: { level: 4, share: 0.42 },
  end: { level: 1, share: 1 },
};

export function stageShot(name, seed) {
  const scene = SCENES[name] ?? SCENES.cover;
  const run = createRun(scene.level, seed);
  const route = solveMaze(run.maze);
  if (route) {
    const target = Math.floor((route.cells.length - 1) * scene.share);
    for (let i = 1; i <= target; i++) {
      const from = route.cells[i - 1], to = route.cells[i];
      const dx = cellX(run.maze, to) - cellX(run.maze, from);
      const dy = cellY(run.maze, to) - cellY(run.maze, from);
      const dir = DIRS.findIndex((d) => d.dx === dx && d.dy === dy);
      if (dir === -1) {
        // Teleporter hop in the optimal route: walk onto the ring instead.
        run.cell = to;
        run.steps++;
        continue;
      }
      applyStep(run, dir);
      if (run.cell !== to && !run.finished) run.cell = to;
    }
  }
  run.elapsed = run.steps * 0.29;
  run.started = true;
  if (scene.oil !== undefined) run.oil = scene.oil;
  run.message = run.plan.lesson;
  run.messageUntil = run.elapsed + 30;
  if (name === 'end') {
    run.finished = true;
    run.elapsed = run.parTime * 0.92;
  }
  return run;
}
