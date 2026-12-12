// Solver bot: breadth-first search over the full game state (cell, keys
// held, doors opened). It proves every maze solvable, sets the par the
// grade is measured against, and drives the screenshot autopilot.
import { openNeighbours } from './maze-generator.js';

export function solveMaze(maze) {
  const doorAt = new Map(maze.doors.map((d) => [d.cell, d.id]));
  const keyAt = new Map(maze.keys.map((k) => [k.cell, k.id]));
  const portal = new Map();
  for (const t of maze.teleporters) { portal.set(t.a, t.b); portal.set(t.b, t.a); }
  const keyCount = maze.keys.length;
  const stateId = (cell, held, opened) =>
    (cell * (1 << keyCount) + held) * (1 << keyCount) + opened;
  const startHeld = keyAt.has(maze.start) ? 1 << keyAt.get(maze.start) : 0;
  const start = stateId(maze.start, startHeld, 0);
  const prev = new Map([[start, null]]);
  const queue = [{ cell: maze.start, held: startHeld, opened: 0 }];
  let goal = null;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.cell === maze.exit) { goal = cur; break; }
    const targets = openNeighbours(maze, cur.cell);
    if (portal.has(cur.cell)) targets.push(portal.get(cur.cell));
    for (const next of targets) {
      let held = cur.held, opened = cur.opened;
      const door = doorAt.get(next);
      if (door !== undefined && !(opened & (1 << door))) {
        if (!(held & (1 << door))) continue;
        held &= ~(1 << door);
        opened |= 1 << door;
      }
      const key = keyAt.get(next);
      if (key !== undefined) held |= 1 << key;
      const id = stateId(next, held, opened);
      if (prev.has(id)) continue;
      prev.set(id, stateId(cur.cell, cur.held, cur.opened));
      queue.push({ cell: next, held, opened });
    }
  }
  if (!goal) return null;
  const cells = [];
  for (let id = stateId(goal.cell, goal.held, goal.opened); id !== null; id = prev.get(id)) {
    cells.push(Math.floor(id / ((1 << keyCount) * (1 << keyCount))));
  }
  cells.reverse();
  return { cells, steps: cells.length - 1 };
}

// Invariant: every key is reachable before its door is opened.
export function keyBeforeDoor(maze) {
  for (const key of maze.keys) {
    const blocked = new Set(maze.doors.filter((d) => d.id >= key.id).map((d) => d.cell));
    const seen = new Set([maze.start]);
    const queue = [maze.start];
    for (let head = 0; head < queue.length; head++) {
      for (const next of openNeighbours(maze, queue[head])) {
        if (seen.has(next) || blocked.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    if (!seen.has(key.cell)) return false;
  }
  return true;
}
