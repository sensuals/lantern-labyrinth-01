// The five-level plan: each labyrinth is harder for a named reason, not
// merely bigger — first a lock, then twin doors, then thin oil, then all
// systems at once under a tight par.

export const LEVEL_PLAN = [
  { name: 'Charting',    cols: 13, rows: 11, doors: 0, teleporters: 0, braziers: 1, braid: 0.00, oil: 100, drain: 0.45,
    lesson: 'Learn the fog: your parchment map fills as you walk.' },
  { name: 'First Lock',  cols: 17, rows: 13, doors: 1, teleporters: 0, braziers: 1, braid: 0.10, oil: 100, drain: 0.55,
    lesson: 'A bronze key waits off the path. The door is the shortcut.' },
  { name: 'Twin Doors',  cols: 21, rows: 15, doors: 2, teleporters: 1, braziers: 2, braid: 0.16, oil: 95,  drain: 0.62,
    lesson: 'Two locks in order — or gamble on the violet teleporter.' },
  { name: 'Thin Oil',    cols: 25, rows: 17, doors: 2, teleporters: 1, braziers: 2, braid: 0.24, oil: 80,  drain: 0.78,
    lesson: 'Oil is scarce. Wrong turns shrink your light; braziers refill it.' },
  { name: 'The Deep Chart', cols: 29, rows: 19, doors: 3, teleporters: 2, braziers: 3, braid: 0.34, oil: 85, drain: 0.85,
    lesson: 'Every system at once. Chart it all, waste nothing.' },
];

export const DEFAULT_RUN_SEED = 20261212;
