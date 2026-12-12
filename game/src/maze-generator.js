// Maze generation: recursive backtracker for long winding corridors with
// readable dead ends, then braiding opens loops so later levels offer real
// route choices. Placement puts the golden gate at the farthest cell, keys
// in side branches before their doors, braziers at far junctions and
// teleporter pairs across the map. The solver bot verifies every placement.
import { mulberry32, shuffled, pick } from './seeded-random.js';

export const WALL = { N: 1, E: 2, S: 4, W: 8 };
export const DIRS = [
  { dx: 0, dy: -1, wall: WALL.N, opposite: WALL.S, name: 'north' },
  { dx: 1, dy: 0, wall: WALL.E, opposite: WALL.W, name: 'east' },
  { dx: 0, dy: 1, wall: WALL.S, opposite: WALL.N, name: 'south' },
  { dx: -1, dy: 0, wall: WALL.W, opposite: WALL.E, name: 'west' },
];

export const cellIndex = (maze, x, y) => y * maze.cols + x;
export const cellX = (maze, i) => i % maze.cols;
export const cellY = (maze, i) => Math.floor(i / maze.cols);

export function openNeighbours(maze, i) {
  const x = cellX(maze, i), y = cellY(maze, i), out = [];
  for (const d of DIRS) {
    if (maze.walls[i] & d.wall) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    out.push(cellIndex(maze, nx, ny));
  }
  return out;
}

function carveBacktracker(maze, rng) {
  const seen = new Uint8Array(maze.cols * maze.rows);
  const stack = [maze.start];
  seen[maze.start] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const x = cellX(maze, cur), y = cellY(maze, cur);
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows &&
        !seen[cellIndex(maze, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = pick(rng, options);
    const next = cellIndex(maze, x + d.dx, y + d.dy);
    maze.walls[cur] &= ~d.wall;
    maze.walls[next] &= ~d.opposite;
    seen[next] = 1;
    stack.push(next);
  }
}

function braidDeadEnds(maze, rng, fraction) {
  if (!fraction) return;
  const dead = [];
  for (let i = 0; i < maze.walls.length; i++) {
    if (openNeighbours(maze, i).length === 1 && i !== maze.start) dead.push(i);
  }
  for (const i of shuffled(rng, dead)) {
    if (rng() > fraction) continue;
    const x = cellX(maze, i), y = cellY(maze, i);
    const closed = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return (maze.walls[i] & d.wall) && nx >= 0 && ny >= 0 &&
        nx < maze.cols && ny < maze.rows;
    });
    if (!closed.length) continue;
    const d = pick(rng, closed);
    const next = cellIndex(maze, x + d.dx, y + d.dy);
    maze.walls[i] &= ~d.wall;
    maze.walls[next] &= ~d.opposite;
  }
}

export function bfsDistances(maze, from, blocked = new Set()) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const prev = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[from] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur)) {
      if (dist[next] !== -1 || blocked.has(next)) continue;
      dist[next] = dist[cur] + 1;
      prev[next] = cur;
      queue.push(next);
    }
  }
  return { dist, prev };
}

export function pathFrom(prev, to) {
  const path = [];
  for (let cur = to; cur !== -1; cur = prev[cur]) path.push(cur);
  return path.reverse();
}

// Depth of each cell inside a dead-end branch (leaf pruning). The renderer
// tints these cells colder, so a dead end is felt before you enter it.
export function deadEndDepths(maze) {
  const depth = new Int32Array(maze.cols * maze.rows);
  const degree = new Int32Array(maze.cols * maze.rows);
  for (let i = 0; i < degree.length; i++) degree[i] = openNeighbours(maze, i).length;
  let frontier = [];
  for (let i = 0; i < degree.length; i++) {
    if (degree[i] === 1 && i !== maze.start && i !== maze.exit) frontier.push(i);
  }
  let level = 1;
  const pruned = new Uint8Array(degree.length);
  while (frontier.length) {
    const next = [];
    for (const i of frontier) {
      if (pruned[i]) continue;
      pruned[i] = 1;
      depth[i] = level;
      for (const n of openNeighbours(maze, i)) {
        if (--degree[n] === 1 && n !== maze.start && n !== maze.exit && !pruned[n]) next.push(n);
      }
    }
    frontier = next;
    level++;
  }
  return depth;
}

function farCells(maze, rng, count, forbidden, minDist) {
  const { dist } = bfsDistances(maze, maze.start);
  const pool = [];
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] >= minDist && !forbidden.has(i)) pool.push(i);
  }
  pool.sort((a, b) => dist[b] - dist[a]);
  const chosen = [];
  for (const i of shuffled(rng, pool.slice(0, Math.max(count * 6, 12)))) {
    if (chosen.every((c) => Math.abs(cellX(maze, c) - cellX(maze, i)) +
        Math.abs(cellY(maze, c) - cellY(maze, i)) >= 6)) chosen.push(i);
    if (chosen.length >= count) break;
  }
  return chosen;
}

export function generateMaze(plan, seed) {
  const rng = mulberry32(seed);
  const maze = {
    cols: plan.cols, rows: plan.rows,
    walls: new Uint8Array(plan.cols * plan.rows).fill(15),
    start: 0, exit: 0, doors: [], keys: [], braziers: [], teleporters: [],
    seed, plan,
  };
  maze.start = cellIndex(maze, 0, plan.rows - 1);
  carveBacktracker(maze, rng);
  braidDeadEnds(maze, rng, plan.braid);

  const { dist, prev } = bfsDistances(maze, maze.start);
  let farthest = maze.start;
  for (let i = 0; i < dist.length; i++) if (dist[i] > dist[farthest]) farthest = i;
  maze.exit = farthest;
  const solution = pathFrom(prev, maze.exit);
  const onSolution = new Set(solution);
  maze.solution = solution;
  maze.deadDepth = deadEndDepths(maze);

  // Doors sit on the solution path; each key hides in a branch reachable
  // without passing that door, so the detour is a choice, never a lock-out.
  const taken = new Set([maze.start, maze.exit]);
  for (let k = 0; k < plan.doors; k++) {
    const at = solution[Math.floor(solution.length * (0.45 + 0.18 * k))];
    if (at && !taken.has(at)) { maze.doors.push({ cell: at, id: maze.doors.length }); taken.add(at); }
  }
  for (const door of maze.doors) {
    const k = door.id;
    // A key must be reachable with its own and every later door still shut;
    // earlier doors may already be open, so they do not block the search.
    const blocked = new Set(maze.doors.filter((d) => d.id >= k).map((d) => d.cell));
    const reach = bfsDistances(maze, maze.start, blocked).dist;
    const branches = [];
    for (let i = 0; i < reach.length; i++) {
      if (reach[i] > 4 && !onSolution.has(i) && !taken.has(i)) branches.push(i);
    }
    branches.sort((a, b) => (maze.deadDepth[b] - maze.deadDepth[a]) || (reach[b] - reach[a]));
    const keyCell = branches[Math.floor(rng() * Math.min(6, branches.length))];
    if (keyCell === undefined) continue;
    maze.keys.push({ cell: keyCell, id: k });
    taken.add(keyCell);
  }
  // A door whose key could not be placed would lock the maze: drop it.
  const keyed = new Set(maze.keys.map((k) => k.id));
  maze.doors = maze.doors.filter((d) => keyed.has(d.id));

  maze.braziers = farCells(maze, rng, plan.braziers, taken, 8)
    .map((cell) => { taken.add(cell); return { cell }; });

  for (let t = 0; t < plan.teleporters; t++) {
    const pair = farCells(maze, rng, 2, taken, 6);
    if (pair.length < 2) break;
    maze.teleporters.push({ a: pair[0], b: pair[1], id: t });
    taken.add(pair[0]); taken.add(pair[1]);
  }
  return maze;
}
