// Run state for one level: the walker, lantern oil, keys, the charted map
// and the counted score. Pure logic with no DOM, so the solver bot, the
// tests and the screenshot autopilot all drive the exact rules the player
// feels. A wrong turn costs oil, and shrinking oil shrinks the light.
import { generateMaze, cellX, cellY, DIRS } from './maze-generator.js';
import { solveMaze } from './solver-bot.js';
import { levelSeed } from './seeded-random.js';
import { LEVEL_PLAN } from './level-plan.js';

export function createRun(levelIndex, runSeed) {
  const plan = LEVEL_PLAN[levelIndex];
  const maze = generateMaze(plan, levelSeed(runSeed, levelIndex));
  const par = solveMaze(maze);
  const run = {
    levelIndex, plan, maze,
    parSteps: par ? par.steps : maze.solution.length,
    parTime: (par ? par.steps : 60) * 0.30,
    cell: maze.start,
    facing: { dx: 1, dy: 0 },
    steps: 0, elapsed: 0, started: false, finished: false,
    oil: plan.oil, keysHeld: new Set(), keysUsed: 0,
    openedDoors: new Set(), takenKeys: new Set(), litBraziers: new Set(),
    pulses: 3, pulseUntil: 0, pulseCost: 0,
    charted: new Set(), trail: [maze.start],
    portalCooldown: -1, message: plan.lesson, messageUntil: 6,
    bump: 0, flash: 0,
  };
  chartAround(run);
  return run;
}

export function lightRadius(run) {
  return 1.7 + (Math.max(0, run.oil) / 100) * 2.9;
}

export function chartAround(run) {
  const r = lightRadius(run) * 0.82;
  const cx = cellX(run.maze, run.cell), cy = cellY(run.maze, run.cell);
  const reach = Math.ceil(r);
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= r) run.charted.add(y * run.maze.cols + x);
    }
  }
}

export function chartedPercent(run) {
  return Math.round((run.charted.size / (run.maze.cols * run.maze.rows)) * 100);
}

export function scoreOf(run) {
  const raw = 1000 + 250 * (run.levelIndex + 1) - 2 * run.steps -
    5 * run.elapsed + 3 * Math.max(0, run.oil) + 100 * run.keysUsed - run.pulseCost;
  return Math.max(0, Math.round(raw));
}

export function gradeOf(run) {
  const stepRatio = run.steps / Math.max(1, run.parSteps);
  if (stepRatio <= 1.15 && run.elapsed <= run.parTime * 1.3) return 'S';
  if (stepRatio <= 1.45) return 'A';
  if (stepRatio <= 1.9) return 'B';
  return 'C';
}

// One attempted step. Returns an event name the renderer and sound use:
// 'walk', 'bump', 'locked', 'key', 'door', 'brazier', 'portal', 'finish'.
export function applyStep(run, dirIndex) {
  if (run.finished) return 'done';
  const dir = DIRS[dirIndex];
  run.facing = { dx: dir.dx, dy: dir.dy };
  const maze = run.maze;
  if (maze.walls[run.cell] & dir.wall) { run.bump = 1; return 'bump'; }
  const nx = cellX(maze, run.cell) + dir.dx;
  const ny = cellY(maze, run.cell) + dir.dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) { run.bump = 1; return 'bump'; }
  const next = ny * maze.cols + nx;
  const door = maze.doors.find((d) => d.cell === next);
  let event = 'walk';
  if (door && !run.openedDoors.has(door.id)) {
    if (!run.keysHeld.has(door.id)) {
      run.message = 'Locked. A bronze key opens this door.';
      run.messageUntil = run.elapsed + 3;
      run.bump = 1;
      return 'locked';
    }
    run.keysHeld.delete(door.id);
    run.openedDoors.add(door.id);
    run.keysUsed++;
    event = 'door';
    run.message = 'The bronze key turns. Shortcut open.';
    run.messageUntil = run.elapsed + 3;
  }
  run.cell = next;
  run.steps++;
  run.started = true;
  run.oil = Math.max(0, run.oil - run.plan.drain);
  run.trail.push(next);
  if (run.trail.length > 90) run.trail.shift();

  const key = maze.keys.find((k) => k.cell === next && !run.takenKeys.has(k.id));
  if (key) {
    run.takenKeys.add(key.id);
    run.keysHeld.add(key.id);
    event = 'key';
    run.message = 'Bronze key taken. Find its door.';
    run.messageUntil = run.elapsed + 3;
  }
  const brazier = maze.braziers.find((b) => b.cell === next && !run.litBraziers.has(b.cell));
  if (brazier) {
    run.litBraziers.add(brazier.cell);
    run.oil = Math.min(100, run.oil + 48);
    event = 'brazier';
    run.message = 'Brazier lit. Lantern oil refilled.';
    run.messageUntil = run.elapsed + 3;
  }
  const portal = maze.teleporters.find((t) => t.a === next || t.b === next);
  if (portal && run.portalCooldown !== next) {
    const dest = portal.a === next ? portal.b : portal.a;
    run.cell = dest;
    run.portalCooldown = dest;
    run.trail.push(dest);
    event = 'portal';
    run.flash = 1;
    run.message = 'The violet ring throws you across the dark.';
    run.messageUntil = run.elapsed + 3;
  } else if (run.portalCooldown !== run.cell) {
    run.portalCooldown = -1;
  }
  chartAround(run);
  if (run.cell === maze.exit) {
    run.finished = true;
    run.flash = 1;
    return 'finish';
  }
  return event;
}

export function compassPulse(run) {
  if (run.finished || run.pulses <= 0) return false;
  run.pulses--;
  run.pulseCost += 50;
  run.pulseUntil = run.elapsed + 3;
  run.message = 'Compass pulse: follow the gold arrow.';
  run.messageUntil = run.elapsed + 3;
  return true;
}
