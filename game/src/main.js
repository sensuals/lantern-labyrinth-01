// Boot and game loop: fixed-feel movement with input buffering (a step
// starts the same frame as the key press and tweens over 90 ms), held keys
// keep walking, and the timer runs only once the first step is taken.
import { createRun, applyStep, compassPulse, scoreOf } from './run-state.js';
import { drawGame, DPAD, VIEW } from './lantern-render.js';
import { stageShot } from './shot-staging.js';
import { cellX, cellY } from './maze-generator.js';
import { DEFAULT_RUN_SEED } from './level-plan.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || DEFAULT_RUN_SEED;
const shot = params.get('shot');

let levelIndex = 0;
let totalScore = 0;
let run = shot ? stageShot(shot, seed) : createRun(0, seed);
let renderX = cellX(run.maze, run.cell);
let renderY = cellY(run.maze, run.cell);
let fromX = renderX, fromY = renderY, tweenStart = 0;
const held = [];
let buffered = -1;
let audio = null;

function resize() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * devicePixelRatio);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
  canvas.style.left = `${(innerWidth - VIEW.width * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - VIEW.height * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', resize);
resize();
canvas.focus();

function blip(freq, dur = 0.07, type = 'sine', gain = 0.05) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}

const EVENT_SOUND = {
  walk: () => blip(190, 0.04, 'triangle', 0.02),
  bump: () => blip(90, 0.08, 'square', 0.03),
  locked: () => blip(140, 0.12, 'square', 0.04),
  key: () => { blip(880, 0.1); setTimeout(() => blip(1320, 0.12), 70); },
  door: () => blip(320, 0.18, 'triangle', 0.06),
  brazier: () => blip(520, 0.16, 'sine', 0.05),
  portal: () => blip(740, 0.22, 'sine', 0.06),
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22), i * 110)),
};

function tryStep(dir, now) {
  fromX = renderX; fromY = renderY;
  const event = applyStep(run, dir);
  EVENT_SOUND[event]?.();
  if (event !== 'bump' && event !== 'locked') tweenStart = now;
  else { fromX = cellX(run.maze, run.cell); fromY = cellY(run.maze, run.cell); }
  if (event === 'finish') status.textContent = `Level ${run.levelIndex + 1} charted in ${run.steps} steps.`;
  return event;
}

function nextLevel() {
  totalScore += scoreOf(run);
  levelIndex = run.levelIndex >= 4 ? 0 : run.levelIndex + 1;
  if (levelIndex === 0) totalScore = 0;
  run = createRun(levelIndex, seed + (levelIndex === 0 ? Math.floor(performance.now()) % 997 : 0));
  renderX = fromX = cellX(run.maze, run.cell);
  renderY = fromY = cellY(run.maze, run.cell);
  status.textContent = `Level ${levelIndex + 1}: ${run.plan.name}. ${run.plan.lesson}`;
}

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};
addEventListener('keydown', (event) => {
  if (event.code in KEY_DIRS) {
    event.preventDefault();
    const dir = KEY_DIRS[event.code];
    if (!held.includes(dir)) held.push(dir);
    buffered = dir;
  } else if (event.code === 'Space') {
    event.preventDefault();
    if (compassPulse(run)) blip(990, 0.14);
  } else if (event.code === 'KeyR' && !run.finished) {
    run = createRun(run.levelIndex, seed);
    renderX = fromX = cellX(run.maze, run.cell);
    renderY = fromY = cellY(run.maze, run.cell);
  } else if (event.code === 'Enter' && run.finished) {
    nextLevel();
  }
});
addEventListener('keyup', (event) => {
  const dir = KEY_DIRS[event.code];
  const at = held.indexOf(dir);
  if (at !== -1) held.splice(at, 1);
});

let touchStart = null;
canvas.addEventListener('pointerdown', (event) => {
  canvas.focus();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * VIEW.width;
  const y = (event.clientY - rect.top) / rect.height * VIEW.height;
  const pad = DPAD.find((p) => Math.hypot(p.x - x, p.y - y) <= 26);
  if (pad) { buffered = pad.dir; if (!held.includes(pad.dir)) held.push(pad.dir); }
  else if (run.finished) nextLevel();
  else touchStart = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointerup', (event) => {
  held.length = 0;
  if (!touchStart) return;
  const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
  if (Math.hypot(dx, dy) > 24) {
    buffered = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  }
  touchStart = null;
});

let last = performance.now();
let shotPainted = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    if (run.started && !run.finished) run.elapsed += dt;
    run.bump = Math.max(0, run.bump - dt * 6);
    run.flash = Math.max(0, run.flash - dt * 2.2);
    const tweenDone = now - tweenStart >= 90;
    if (tweenDone && !run.finished) {
      const dir = buffered !== -1 ? buffered : held[held.length - 1];
      buffered = -1;
      if (dir !== undefined && dir !== -1) tryStep(dir, now);
    }
  }
  const t = shot ? 1 : Math.min(1, (now - tweenStart) / 90);
  const ease = 1 - (1 - t) * (1 - t);
  const targetX = cellX(run.maze, run.cell), targetY = cellY(run.maze, run.cell);
  renderX = fromX + (targetX - fromX) * ease;
  renderY = fromY + (targetY - fromY) * ease;
  if (run.bump > 0) {
    renderX += run.facing.dx * 0.06 * Math.sin(run.bump * Math.PI);
    renderY += run.facing.dy * 0.06 * Math.sin(run.bump * Math.PI);
  }
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
  drawGame(ctx, run, { px: renderX, py: renderY, time: now / 1000, totalScore });
  if (shot && ++shotPainted === 2) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
status.textContent = `Peta Malam — The Night Chart, level ${run.levelIndex + 1}: ${run.plan.name}. ${run.plan.lesson}`;
