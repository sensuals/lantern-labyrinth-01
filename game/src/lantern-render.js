// Rendering: the whole 1280x720 frame — ink-navy walls on warm sand,
// lantern fog, a parchment minimap that fills as you chart, and a HUD that
// always shows the timed, counted run. Gold is reserved for the gate and
// keys so the exit is findable from a thumbnail.
import { cellX, cellY, WALL } from './maze-generator.js';
import { lightRadius, chartedPercent, scoreOf, gradeOf } from './run-state.js';

export const VIEW = { width: 1280, height: 720 };
const MAZE_BOX = { x: 28, y: 86, w: 884, h: 596 };
const PANEL = { x: 936, y: 86, w: 316, h: 596 };
const GOLD = '#ffb52e', INK = '#1d2b53', SAND = '#e8d8b0', VIOLET = '#9b5de5';

export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_BOX.w / maze.cols, MAZE_BOX.h / maze.rows);
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - cell * maze.cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - cell * maze.rows) / 2,
  };
}

export const DPAD = [
  { dir: 0, x: 1172, y: 588, label: '▲' },
  { dir: 3, x: 1128, y: 632, label: '◀' },
  { dir: 2, x: 1172, y: 632, label: '▼' },
  { dir: 1, x: 1216, y: 632, label: '▶' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawHud(ctx, run, totalScore) {
  ctx.fillStyle = '#0d1226';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#131b3d';
  ctx.fillRect(0, 0, VIEW.width, 68);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 68, VIEW.width, 3);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = SAND;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText('PETA MALAM · THE NIGHT CHART', 28, 35);
  ctx.font = '700 19px system-ui, sans-serif';
  const items = [
    [`LEVEL ${run.levelIndex + 1}/5`, 392],
    [`TIME ${formatTime(run.elapsed)}`, 548],
    [`STEPS ${run.steps}`, 730],
    [`SCORE ${totalScore + scoreOf(run)}`, 1086],
  ];
  ctx.fillStyle = '#f4ead0';
  for (const [text, x] of items) ctx.fillText(text, x, 35);
  ctx.fillText('OIL', 872, 35);
  ctx.fillStyle = '#2a3866';
  roundRect(ctx, 918, 24, 130, 20, 9); ctx.fill();
  const oilFrac = Math.max(0, run.oil) / 100;
  ctx.fillStyle = oilFrac < 0.25 ? '#ff6b4a' : GOLD;
  if (oilFrac > 0) { roundRect(ctx, 920, 26, 126 * oilFrac, 16, 7); ctx.fill(); }
}

function drawCellFloors(ctx, run, geo, px, py, time) {
  const { maze } = run;
  const radius = lightRadius(run);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = y * maze.cols + x;
      const dist = Math.hypot(x - px, y - py);
      const lit = dist <= radius;
      const charted = run.charted.has(i);
      let fill;
      if (lit) fill = maze.deadDepth[i] >= 3 ? '#c9b183' : SAND;
      else if (charted) fill = maze.deadDepth[i] >= 3 ? '#5d5a63' : '#7d6f52';
      else fill = '#182142';
      ctx.fillStyle = fill;
      ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 1, geo.cell + 1);
      if (lit && maze.deadDepth[i] >= 3) {
        // Cold dust drifting out of a dead end: felt before you enter.
        ctx.fillStyle = 'rgba(140,180,255,0.55)';
        const dx = geo.ox + (x + 0.5 + 0.22 * Math.sin(time * 1.7 + i)) * geo.cell;
        const dy = geo.oy + (y + 0.5 + 0.22 * Math.cos(time * 1.3 + i * 2)) * geo.cell;
        ctx.beginPath(); ctx.arc(dx, dy, Math.max(1.6, geo.cell * 0.06), 0, 7); ctx.fill();
      }
    }
  }
}

function drawWalls(ctx, run, geo, px, py) {
  const { maze } = run;
  const radius = lightRadius(run);
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const i = y * maze.cols + x;
      const dist = Math.hypot(x - px, y - py);
      const charted = run.charted.has(i);
      ctx.strokeStyle = dist <= radius ? INK : charted ? '#232f57' : 'rgba(74,92,150,0.5)';
      ctx.lineWidth = Math.max(3, geo.cell * 0.16);
      const x0 = geo.ox + x * geo.cell, y0 = geo.oy + y * geo.cell, c = geo.cell;
      ctx.beginPath();
      if (maze.walls[i] & WALL.N) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + c, y0); }
      if (maze.walls[i] & WALL.W) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + c); }
      if (x === maze.cols - 1 && (maze.walls[i] & WALL.E)) { ctx.moveTo(x0 + c, y0); ctx.lineTo(x0 + c, y0 + c); }
      if (y === maze.rows - 1 && (maze.walls[i] & WALL.S)) { ctx.moveTo(x0, y0 + c); ctx.lineTo(x0 + c, y0 + c); }
      ctx.stroke();
    }
  }
}

function cellCenter(geo, maze, i) {
  return {
    x: geo.ox + (cellX(maze, i) + 0.5) * geo.cell,
    y: geo.oy + (cellY(maze, i) + 0.5) * geo.cell,
  };
}

function drawGate(ctx, run, geo, time) {
  const p = cellCenter(geo, run.maze, run.maze.exit);
  const c = geo.cell;
  const pulse = 0.75 + 0.25 * Math.sin(time * 3);
  ctx.save();
  ctx.beginPath();
  ctx.rect(MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16);
  ctx.clip();
  const beam = ctx.createLinearGradient(0, p.y - c * 3.4, 0, p.y);
  beam.addColorStop(0, 'rgba(255,181,46,0)');
  beam.addColorStop(1, `rgba(255,181,46,${0.34 * pulse})`);
  ctx.fillStyle = beam;
  ctx.fillRect(p.x - c * 0.34, p.y - c * 3.4, c * 0.68, c * 3.4);
  ctx.restore();
  ctx.fillStyle = `rgba(255,181,46,${0.28 * pulse})`;
  ctx.beginPath(); ctx.arc(p.x, p.y, c * 0.85, 0, 7); ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(3, c * 0.13);
  ctx.beginPath();
  ctx.moveTo(p.x - c * 0.34, p.y + c * 0.42);
  ctx.lineTo(p.x - c * 0.34, p.y - c * 0.1);
  ctx.arc(p.x, p.y - c * 0.1, c * 0.34, Math.PI, 0);
  ctx.lineTo(p.x + c * 0.34, p.y + c * 0.42);
  ctx.stroke();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(p.x, p.y + c * 0.08, c * 0.13, 0, 7); ctx.fill();
  ctx.font = `800 ${Math.max(11, c * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.fillText('EXIT', p.x, p.y - c * 0.72);
  ctx.textAlign = 'left';
}

function drawKeyGlyph(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.4, s * 0.16);
  ctx.beginPath(); ctx.arc(x - s * 0.22, y - s * 0.18, s * 0.24, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.05, y - s * 0.02);
  ctx.lineTo(x + s * 0.36, y + s * 0.36);
  ctx.moveTo(x + s * 0.18, y + s * 0.18); ctx.lineTo(x + s * 0.34, y + s * 0.08);
  ctx.moveTo(x + s * 0.3, y + s * 0.3); ctx.lineTo(x + s * 0.44, y + s * 0.2);
  ctx.stroke();
}

function drawEntities(ctx, run, geo, time) {
  const { maze } = run;
  const c = geo.cell;
  for (const door of maze.doors) {
    if (run.openedDoors.has(door.id)) continue;
    const p = cellCenter(geo, maze, door.cell);
    ctx.fillStyle = '#6e4520';
    roundRect(ctx, p.x - c * 0.42, p.y - c * 0.42, c * 0.84, c * 0.84, c * 0.12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(2, c * 0.07);
    for (const off of [-0.24, 0, 0.24]) {
      ctx.beginPath(); ctx.moveTo(p.x + off * c, p.y - c * 0.4); ctx.lineTo(p.x + off * c, p.y + c * 0.4); ctx.stroke();
    }
    drawKeyGlyph(ctx, p.x, p.y, c * 0.5, '#ffe1a0');
  }
  for (const key of maze.keys) {
    if (run.takenKeys.has(key.id)) continue;
    const p = cellCenter(geo, maze, key.cell);
    const bob = Math.sin(time * 2.6 + key.id) * c * 0.05;
    ctx.fillStyle = 'rgba(255,181,46,0.3)';
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, c * 0.42, 0, 7); ctx.fill();
    drawKeyGlyph(ctx, p.x, p.y + bob, c * 0.72, '#c47b12');
  }
  for (const brazier of maze.braziers) {
    const p = cellCenter(geo, maze, brazier.cell);
    const lit = run.litBraziers.has(brazier.cell);
    ctx.fillStyle = '#4a3421';
    ctx.beginPath();
    ctx.moveTo(p.x - c * 0.3, p.y + c * 0.12); ctx.lineTo(p.x + c * 0.3, p.y + c * 0.12);
    ctx.lineTo(p.x + c * 0.16, p.y + c * 0.38); ctx.lineTo(p.x - c * 0.16, p.y + c * 0.38);
    ctx.closePath(); ctx.fill();
    const flame = lit ? 0.5 : 1;
    ctx.fillStyle = '#ff8c3b';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - c * 0.08 * flame, c * 0.16, c * 0.3 * flame, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffd23b';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - c * 0.02, c * 0.08, c * 0.16 * flame, 0, 0, 7);
    ctx.fill();
  }
  for (const portal of maze.teleporters) {
    for (const cell of [portal.a, portal.b]) {
      const p = cellCenter(geo, maze, cell);
      ctx.strokeStyle = VIOLET;
      ctx.lineWidth = Math.max(2.6, c * 0.1);
      ctx.beginPath(); ctx.arc(p.x, p.y, c * (0.34 + 0.05 * Math.sin(time * 3 + portal.id)), 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(199,160,255,0.8)';
      ctx.beginPath(); ctx.arc(p.x, p.y, c * 0.2, time * 2, time * 2 + 4.2); ctx.stroke();
    }
  }
  // Fading footprints make backtracking readable.
  ctx.fillStyle = 'rgba(90,64,32,0.5)';
  run.trail.forEach((cell, idx) => {
    if (idx % 2) return;
    const p = cellCenter(geo, maze, cell);
    ctx.globalAlpha = 0.12 + 0.5 * (idx / Math.max(1, run.trail.length));
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.8, c * 0.07), 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawWalker(ctx, run, geo, px, py, time) {
  const c = geo.cell;
  const x = geo.ox + (px + 0.5) * c, y = geo.oy + (py + 0.5) * c;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, c * lightRadius(run));
  glow.addColorStop(0, 'rgba(255,205,92,0.34)');
  glow.addColorStop(0.55, 'rgba(255,170,60,0.13)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - c * 5, y - c * 5, c * 10, c * 10);
  ctx.fillStyle = '#b33a2b';
  ctx.beginPath();
  ctx.moveTo(x, y - c * 0.42);
  ctx.quadraticCurveTo(x + c * 0.34, y - c * 0.05, x + c * 0.3, y + c * 0.4);
  ctx.lineTo(x - c * 0.3, y + c * 0.4);
  ctx.quadraticCurveTo(x - c * 0.34, y - c * 0.05, x, y - c * 0.42);
  ctx.fill();
  ctx.strokeStyle = '#7e2418'; ctx.lineWidth = Math.max(2, c * 0.05); ctx.stroke();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(x, y - c * 0.16, c * 0.16, 0, 7); ctx.fill();
  ctx.fillStyle = '#26355f';
  ctx.beginPath(); ctx.arc(x, y - c * 0.24, c * 0.17, Math.PI, 0); ctx.fill();
  const lx = x + run.facing.dx * c * 0.38, ly = y + run.facing.dy * c * 0.38 + Math.sin(time * 6) * c * 0.02;
  ctx.fillStyle = '#3a2c14';
  roundRect(ctx, lx - c * 0.13, ly - c * 0.17, c * 0.26, c * 0.34, c * 0.06); ctx.fill();
  ctx.fillStyle = '#ffd23b';
  ctx.beginPath(); ctx.arc(lx, ly, c * 0.1, 0, 7); ctx.fill();
  if (run.elapsed < run.pulseUntil) {
    const ex = cellX(run.maze, run.maze.exit), ey = cellY(run.maze, run.maze.exit);
    const angle = Math.atan2(ey - py, ex - px);
    ctx.save();
    ctx.translate(x + Math.cos(angle) * c * 0.95, y + Math.sin(angle) * c * 0.95);
    ctx.rotate(angle);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(c * 0.34, 0); ctx.lineTo(-c * 0.2, -c * 0.2); ctx.lineTo(-c * 0.2, c * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawParchmentMap(ctx, run, time) {
  const { maze } = run;
  ctx.fillStyle = '#efe0ba';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, 356, 14); ctx.fill();
  ctx.strokeStyle = '#b3924f'; ctx.lineWidth = 3;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, 356, 14); ctx.stroke();
  ctx.fillStyle = '#5a4322';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText(run.plan.name.toUpperCase(), PANEL.x + 18, PANEL.y + 28);
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#8a5a12';
  ctx.textAlign = 'right';
  ctx.fillText(`CHARTED ${chartedPercent(run)}%`, PANEL.x + PANEL.w - 16, PANEL.y + 28);
  ctx.textAlign = 'left';
  const mapBox = { x: PANEL.x + 18, y: PANEL.y + 48, w: PANEL.w - 36, h: 258 };
  const cell = Math.min(mapBox.w / maze.cols, mapBox.h / maze.rows);
  const ox = mapBox.x + (mapBox.w - cell * maze.cols) / 2;
  const oy = mapBox.y + (mapBox.h - cell * maze.rows) / 2;
  ctx.fillStyle = '#e2cf9e';
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);
  for (const i of run.charted) {
    ctx.fillStyle = '#c8a869';
    ctx.fillRect(ox + cellX(maze, i) * cell, oy + cellY(maze, i) * cell, cell + 0.5, cell + 0.5);
  }
  ctx.strokeStyle = 'rgba(90,67,34,0.75)';
  ctx.lineWidth = Math.max(1, cell * 0.14);
  for (const i of run.charted) {
    const x = ox + cellX(maze, i) * cell, y = oy + cellY(maze, i) * cell;
    ctx.beginPath();
    if (maze.walls[i] & WALL.N) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (maze.walls[i] & WALL.W) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    ctx.stroke();
  }
  const mark = (i, draw) => draw(ox + (cellX(maze, i) + 0.5) * cell, oy + (cellY(maze, i) + 0.5) * cell);
  if (run.charted.has(maze.exit) || run.elapsed < run.pulseUntil) {
    mark(maze.exit, (x, y) => {
      ctx.fillStyle = '#c47b12';
      ctx.font = `800 ${Math.max(13, cell * 1.5)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText('★', x, y + 1); ctx.textAlign = 'left';
    });
  }
  for (const key of maze.keys) {
    if (!run.takenKeys.has(key.id) && run.charted.has(key.cell)) {
      mark(key.cell, (x, y) => drawKeyGlyph(ctx, x, y, Math.max(10, cell), '#8a5a12'));
    }
  }
  // The red thread of your route, stitched across the parchment chart.
  ctx.strokeStyle = 'rgba(179,58,43,0.75)';
  ctx.lineWidth = Math.max(1.6, cell * 0.22);
  ctx.beginPath();
  run.trail.forEach((i, idx) => {
    const x = ox + (cellX(maze, i) + 0.5) * cell;
    const y = oy + (cellY(maze, i) + 0.5) * cell;
    if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  mark(run.cell, (x, y) => {
    ctx.fillStyle = '#b33a2b';
    ctx.beginPath(); ctx.arc(x, y, Math.max(4, cell * 0.42 + Math.sin(time * 5)), 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.fillStyle = '#5a4322';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`Par ${run.parSteps} steps · ${formatTime(run.parTime)}`, PANEL.x + 18, PANEL.y + 332);
  ctx.textAlign = 'right';
  ctx.fillText(`Keys ${run.keysHeld.size} · Pulses ${run.pulses}`, PANEL.x + PANEL.w - 16, PANEL.y + 332);
  ctx.textAlign = 'left';
}

function drawSideNotes(ctx, run) {
  ctx.fillStyle = '#f4ead0';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('REACH THE GOLDEN GATE', PANEL.x + 4, PANEL.y + 392);
  ctx.font = '500 15.5px system-ui, sans-serif';
  ctx.fillStyle = '#c9d2f2';
  const words = run.plan.lesson.split(' ');
  let line = '', y = PANEL.y + 420;
  for (const word of words) {
    if ((line + word).length > 34) { ctx.fillText(line, PANEL.x + 4, y); y += 22; line = ''; }
    line += word + ' ';
  }
  if (line) ctx.fillText(line, PANEL.x + 4, y);
  const legend = [
    [GOLD, 'gold gate = exit'], ['#c47b12', 'bronze key + door'],
    [VIOLET, 'violet teleporter'], ['#ff8c3b', 'brazier refills oil'],
    ['#8cb4ff', 'cold dust = dead end'],
  ];
  y += 34;
  ctx.font = '600 15px system-ui, sans-serif';
  for (const [color, text] of legend) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(PANEL.x + 12, y - 1, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8ecfb';
    ctx.fillText(text, PANEL.x + 28, y);
    y += 24;
  }
  for (const pad of DPAD) {
    ctx.fillStyle = 'rgba(42,56,102,0.85)';
    ctx.beginPath(); ctx.arc(pad.x, pad.y, 22, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a6ea8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f4ead0';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText(pad.label, pad.x, pad.y + 1); ctx.textAlign = 'left';
  }
}

function drawFinish(ctx, run, totalScore, isLast) {
  ctx.fillStyle = 'rgba(8,11,28,0.62)';
  ctx.fillRect(0, 68, VIEW.width, VIEW.height - 68);
  const box = { x: 340, y: 150, w: 600, h: 420 };
  ctx.fillStyle = '#efe0ba';
  roundRect(ctx, box.x, box.y, box.w, box.h, 20); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 5;
  roundRect(ctx, box.x, box.y, box.w, box.h, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a4322';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText(isLast ? 'THE DEEP CHART IS YOURS' : `${run.plan.name.toUpperCase()} CHARTED`, 640, box.y + 52);
  ctx.save();
  ctx.translate(640, box.y + 150);
  ctx.rotate(-0.06);
  ctx.strokeStyle = '#b33a2b'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.stroke();
  ctx.fillStyle = '#b33a2b';
  ctx.font = '800 76px Georgia, serif';
  ctx.fillText(gradeOf(run), 0, 6);
  ctx.restore();
  ctx.fillStyle = '#3d2c14';
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillText(`TIME ${formatTime(run.elapsed)}   ·   PAR ${formatTime(run.parTime)}`, 640, box.y + 252);
  ctx.fillText(`STEPS ${run.steps}   ·   PAR ${run.parSteps}   ·   CHARTED ${chartedPercent(run)}%`, 640, box.y + 292);
  ctx.fillText(`OIL LEFT ${Math.round(run.oil)}   ·   SCORE ${totalScore + scoreOf(run)}`, 640, box.y + 332);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#8a5a12';
  ctx.fillText(isLast ? 'Press Enter to chart a new run' : 'Press Enter for the next labyrinth', 640, box.y + 380);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, run, view) {
  const geo = mazeGeometry(run.maze);
  drawHud(ctx, run, view.totalScore);
  ctx.fillStyle = '#101736';
  roundRect(ctx, MAZE_BOX.x - 10, MAZE_BOX.y - 10, MAZE_BOX.w + 20, MAZE_BOX.h + 20, 16); ctx.fill();
  drawCellFloors(ctx, run, geo, view.px, view.py, view.time);
  drawEntities(ctx, run, geo, view.time);
  drawGate(ctx, run, geo, view.time);
  drawWalls(ctx, run, geo, view.px, view.py);
  drawWalker(ctx, run, geo, view.px, view.py, view.time);
  if (run.flash > 0) {
    ctx.fillStyle = `rgba(255,213,92,${0.22 * run.flash})`;
    ctx.fillRect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h);
  }
  drawParchmentMap(ctx, run, view.time);
  drawSideNotes(ctx, run);
  ctx.fillStyle = '#aeb9dd';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Arrow keys / WASD — walk · Space — compass pulse · R — restart level', 28, 706);
  if (run.elapsed < run.messageUntil && !run.finished) {
    ctx.font = '700 18px system-ui, sans-serif';
    const w = ctx.measureText(run.message).width + 36;
    ctx.fillStyle = 'rgba(13,18,38,0.88)';
    roundRect(ctx, 28 + (MAZE_BOX.w - w) / 2, 636, w, 38, 12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    roundRect(ctx, 28 + (MAZE_BOX.w - w) / 2, 636, w, 38, 12); ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.textAlign = 'center';
    ctx.fillText(run.message, 28 + MAZE_BOX.w / 2, 656);
    ctx.textAlign = 'left';
  }
  if (run.finished) drawFinish(ctx, run, view.totalScore, run.levelIndex === 4);
}
