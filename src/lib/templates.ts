import type { ProjectFramework, WorkspaceProject } from '../types/workspace.ts';

export interface GameTemplate {
  id: string;
  name: string;
  genre: string;
  controls: string;
  description: string;
  files: Record<string, string>;
}

export const GAME_TEMPLATES: GameTemplate[] = [
  {
    id: 'orbital-dodge',
    name: 'Orbital Dodge',
    genre: 'Arcade Survival',
    controls: 'Arrow Keys or WASD to steer · Space to boost · R to restart',
    description:
      'Pilot a thruster craft through escalating asteroid fields with momentum physics, dash bursts, and score multipliers.',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Orbital Dodge</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="shell">
    <header class="hud">
      <div><strong>ORBITAL DODGE</strong></div>
      <div class="stats">
        <span>Score: <b id="score">0</b></span>
        <span>Best: <b id="best">0</b></span>
        <span>Shield: <b id="lives">3</b></span>
      </div>
      <button id="restartBtn" type="button">Restart</button>
    </header>
    <canvas id="game" width="760" height="460"></canvas>
    <footer class="hint">Arrows / WASD to steer · Space for dash · P to pause · R to restart</footer>
  </div>
  <script src="game.js" defer></script>
</body>
</html>`,
      'styles.css': `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #090d16;
  color: #e2e8f0;
  font-family: system-ui, -apple-system, sans-serif;
}
.shell {
  width: min(780px, 96vw);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hud {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: #111827;
  border: 1px solid #1e293b;
  border-radius: 8px;
  font-size: 13px;
}
.stats { display: flex; gap: 18px; font-variant-numeric: tabular-nums; }
button {
  background: #0ea5e9;
  color: #082f49;
  border: none;
  border-radius: 6px;
  padding: 6px 12px;
  font-weight: 600;
  cursor: pointer;
}
button:hover { background: #38bdf8; }
canvas {
  width: 100%;
  height: auto;
  display: block;
  background: #060911;
  border: 1px solid #1e293b;
  border-radius: 8px;
}
.hint { text-align: center; font-size: 12px; color: #94a3b8; }`,
      'game.js': `const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const livesEl = document.getElementById('lives');
const restartBtn = document.getElementById('restartBtn');

const keys = new Set();
let bestScore = 0;
let state;

function initGame() {
  state = {
    player: { x: canvas.width / 2, y: canvas.height / 2, vx: 0, vy: 0, r: 12, invuln: 0, dashCd: 0 },
    asteroids: [],
    particles: [],
    stars: Array.from({ length: 65 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      s: Math.random() * 1.8 + 0.5,
    })),
    score: 0,
    lives: 3,
    spawnTimer: 0,
    elapsed: 0,
    paused: false,
    over: false,
  };
  updateHud();
}

function updateHud() {
  scoreEl.textContent = Math.floor(state.score);
  bestEl.textContent = Math.floor(bestScore);
  livesEl.textContent = state.lives;
}

function spawnAsteroid() {
  const edge = Math.floor(Math.random() * 4);
  let x = 0, y = 0;
  if (edge === 0) { x = Math.random() * canvas.width; y = -20; }
  else if (edge === 1) { x = canvas.width + 20; y = Math.random() * canvas.height; }
  else if (edge === 2) { x = Math.random() * canvas.width; y = canvas.height + 20; }
  else { x = -20; y = Math.random() * canvas.height; }

  const angle = Math.atan2(state.player.y - y, state.player.x - x) + (Math.random() - 0.5) * 0.5;
  const speed = 110 + Math.min(200, state.elapsed * 4) + Math.random() * 70;
  state.asteroids.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: 10 + Math.random() * 14,
  });
}

function emitBurst(x, y, color) {
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 50 + Math.random() * 140;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, color });
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'r') initGame();
  if (k === 'p' && !state.over) state.paused = !state.paused;
  if (k === ' ' && !state.over && !state.paused && state.player.dashCd <= 0) {
    state.player.vx *= 2.4;
    state.player.vy *= 2.4;
    state.player.dashCd = 1.1;
    emitBurst(state.player.x, state.player.y, '#38bdf8');
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
restartBtn.addEventListener('click', initGame);

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!state.paused && !state.over) {
    state.elapsed += dt;
    state.score += dt * 25;
    if (state.score > bestScore) bestScore = state.score;

    const p = state.player;
    const accel = 980;
    if (keys.has('arrowleft') || keys.has('a')) p.vx -= accel * dt;
    if (keys.has('arrowright') || keys.has('d')) p.vx += accel * dt;
    if (keys.has('arrowup') || keys.has('w')) p.vy -= accel * dt;
    if (keys.has('arrowdown') || keys.has('s')) p.vy += accel * dt;

    p.vx *= Math.pow(0.08, dt);
    p.vy *= Math.pow(0.08, dt);
    p.x = Math.max(p.r, Math.min(canvas.width - p.r, p.x + p.vx * dt));
    p.y = Math.max(p.r, Math.min(canvas.height - p.r, p.y + p.vy * dt));
    if (p.invuln > 0) p.invuln -= dt;
    if (p.dashCd > 0) p.dashCd -= dt;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnAsteroid();
      state.spawnTimer = Math.max(0.22, 0.85 - state.elapsed * 0.015);
    }

    for (let i = state.asteroids.length - 1; i >= 0; i--) {
      const a = state.asteroids[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.x < -60 || a.x > canvas.width + 60 || a.y < -60 || a.y > canvas.height + 60) {
        state.asteroids.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(a.x - p.x, a.y - p.y);
      if (dist < a.r + p.r && p.invuln <= 0) {
        state.lives -= 1;
        p.invuln = 1.4;
        emitBurst(p.x, p.y, '#f87171');
        state.asteroids.splice(i, 1);
        if (state.lives <= 0) state.over = true;
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    updateHud();
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#334155';
  for (const s of state.stars) ctx.fillRect(s.x, s.y, s.s, s.s);

  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  for (const a of state.asteroids) {
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const p = state.player;
  if (!state.over && (p.invuln <= 0 || Math.floor(p.invuln * 12) % 2 === 0)) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (state.paused || state.over) {
    ctx.fillStyle = 'rgba(6, 9, 17, 0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText(state.over ? 'GAME OVER' : 'PAUSED', canvas.width / 2, canvas.height / 2 - 8);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(state.over ? 'Press R or click Restart to play again' : 'Press P to resume', canvas.width / 2, canvas.height / 2 + 22);
  }

  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);`,
    },
  },
  {
    id: 'brick-breaker',
    name: 'Brick Breaker',
    genre: 'Arcade Breakout',
    controls: 'Left / Right or A / D to move paddle · Space to launch · R to restart',
    description:
      'Classic paddle-and-ball brick breaker with multi-row targets, progressive ball speed, and crisp collision angles.',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Brick Breaker</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="wrap">
    <header class="bar">
      <strong>BRICK BREAKER</strong>
      <div class="meta">Score: <b id="score">0</b> · Lives: <b id="lives">3</b></div>
      <button id="restartBtn" type="button">Restart</button>
    </header>
    <canvas id="board" width="720" height="440"></canvas>
    <p class="tip">Left/Right or A/D to move · Space to launch · R to restart</p>
  </div>
  <script src="game.js" defer></script>
</body>
</html>`,
      'styles.css': `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0b0f17;
  color: #f1f5f9;
  font-family: system-ui, sans-serif;
}
.wrap { width: min(740px, 95vw); display: flex; flex-direction: column; gap: 10px; }
.bar {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 14px; background: #111827; border: 1px solid #1e293b; border-radius: 8px; font-size: 13px;
}
.meta { font-variant-numeric: tabular-nums; }
button {
  background: #0ea5e9; color: #082f49; border: 0; padding: 6px 12px;
  border-radius: 6px; font-weight: 600; cursor: pointer;
}
canvas { width: 100%; height: auto; background: #060911; border: 1px solid #1e293b; border-radius: 8px; }
.tip { margin: 0; text-align: center; font-size: 12px; color: #94a3b8; }`,
      'game.js': `const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const restartBtn = document.getElementById('restartBtn');

const keys = new Set();
const COLORS = ['#38bdf8', '#22c55e', '#f59e0b', '#fb7185'];
let g;

function buildBricks() {
  const bricks = [];
  const cols = 10, rows = 4, bw = 60, bh = 20, gap = 8, offsetX = 24, offsetY = 42;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      bricks.push({ x: offsetX + c * (bw + gap), y: offsetY + r * (bh + gap), w: bw, h: bh, alive: true, color: COLORS[r % COLORS.length] });
    }
  }
  return bricks;
}

function resetBall() {
  g.ball = { x: g.paddle.x + g.paddle.w / 2, y: g.paddle.y - 8, r: 7, vx: 240, vy: -280, stuck: true };
}

function init() {
  g = {
    paddle: { x: canvas.width / 2 - 55, y: canvas.height - 28, w: 110, h: 12 },
    bricks: buildBricks(),
    score: 0,
    lives: 3,
    won: false,
    over: false,
  };
  resetBall();
  syncHud();
}

function syncHud() {
  scoreEl.textContent = g.score;
  livesEl.textContent = g.lives;
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === ' ' && g.ball.stuck && !g.over && !g.won) g.ball.stuck = false;
  if (k === 'r') init();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
restartBtn.addEventListener('click', init);

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;

  if (!g.over && !g.won) {
    const speed = 430;
    if (keys.has('arrowleft') || keys.has('a')) g.paddle.x -= speed * dt;
    if (keys.has('arrowright') || keys.has('d')) g.paddle.x += speed * dt;
    g.paddle.x = Math.max(10, Math.min(canvas.width - g.paddle.w - 10, g.paddle.x));

    if (g.ball.stuck) {
      g.ball.x = g.paddle.x + g.paddle.w / 2;
      g.ball.y = g.paddle.y - g.ball.r - 1;
    } else {
      const b = g.ball;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x + b.r > canvas.width) { b.x = canvas.width - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); }

      if (b.vy > 0 && b.x >= g.paddle.x && b.x <= g.paddle.x + g.paddle.w && b.y + b.r >= g.paddle.y && b.y - b.r <= g.paddle.y + g.paddle.h) {
        const hit = (b.x - (g.paddle.x + g.paddle.w / 2)) / (g.paddle.w / 2);
        b.vx = hit * 340;
        b.vy = -Math.abs(b.vy) * 1.02;
        b.y = g.paddle.y - b.r - 1;
      }

      for (const br of g.bricks) {
        if (!br.alive) continue;
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          br.alive = false;
          b.vy = -b.vy;
          g.score += 100;
          syncHud();
          break;
        }
      }

      if (g.bricks.every((br) => !br.alive)) g.won = true;
      if (b.y - b.r > canvas.height) {
        g.lives -= 1;
        syncHud();
        if (g.lives <= 0) g.over = true;
        else resetBall();
      }
    }
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const br of g.bricks) {
    if (!br.alive) continue;
    ctx.fillStyle = br.color;
    ctx.fillRect(br.x, br.y, br.w, br.h);
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(g.paddle.x, g.paddle.y, g.paddle.w, g.paddle.h);

  ctx.beginPath();
  ctx.arc(g.ball.x, g.ball.y, g.ball.r, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  if (g.over || g.won) {
    ctx.fillStyle = 'rgba(6, 9, 17, 0.75)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText(g.won ? 'LEVEL CLEARED!' : 'GAME OVER', canvas.width / 2, canvas.height / 2);
  }

  requestAnimationFrame(tick);
}

init();
requestAnimationFrame(tick);`,
    },
  },
  {
    id: 'grid-snake',
    name: 'Grid Snake',
    genre: 'Classic Grid Arcade',
    controls: 'Arrow Keys or WASD to turn · Space to pause · R to restart',
    description:
      'Responsive grid-based snake game with input buffering, progressive speed scaling, and high-score tracking.',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Grid Snake</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="container">
    <div class="top">
      <strong>GRID SNAKE</strong>
      <span class="score">Score: <b id="score">0</b> · Best: <b id="best">0</b></span>
      <button id="resetBtn" type="button">Restart</button>
    </div>
    <canvas id="snakeCanvas" width="480" height="480"></canvas>
    <p class="help">Arrow Keys / WASD to steer · Space to pause · R to restart</p>
  </div>
  <script src="game.js" defer></script>
</body>
</html>`,
      'styles.css': `body {
  margin: 0; min-height: 100vh; display: grid; place-items: center;
  background: #0b0f17; color: #e2e8f0; font-family: system-ui, sans-serif;
}
.container { width: min(500px, 94vw); display: flex; flex-direction: column; gap: 10px; }
.top {
  display: flex; align-items: center; justify-content: space-between;
  background: #111827; border: 1px solid #1e293b; border-radius: 8px; padding: 10px 14px; font-size: 13px;
}
.score { font-variant-numeric: tabular-nums; }
button { background: #16a34a; color: #fff; border: 0; border-radius: 6px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
canvas { width: 100%; height: auto; background: #060911; border: 1px solid #1e293b; border-radius: 8px; }
.help { margin: 0; text-align: center; font-size: 12px; color: #94a3b8; }`,
      'game.js': `const canvas = document.getElementById('snakeCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const resetBtn = document.getElementById('resetBtn');

const GRID = 20;
const CELL = canvas.width / GRID;
let best = 0;
let snake, dir, nextDir, food, score, paused, over, stepMs, lastStep;

function spawnFood() {
  while (true) {
    const pt = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
    if (!snake.some((s) => s.x === pt.x && s.y === pt.y)) return pt;
  }
}

function init() {
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  dir = { x: 1, y: 0 };
  nextDir = dir;
  food = spawnFood();
  score = 0;
  paused = false;
  over = false;
  stepMs = 125;
  lastStep = performance.now();
  scoreEl.textContent = '0';
  bestEl.textContent = String(best);
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if ((k === 'arrowup' || k === 'w') && dir.y === 0) nextDir = { x: 0, y: -1 };
  if ((k === 'arrowdown' || k === 's') && dir.y === 0) nextDir = { x: 0, y: 1 };
  if ((k === 'arrowleft' || k === 'a') && dir.x === 0) nextDir = { x: -1, y: 0 };
  if ((k === 'arrowright' || k === 'd') && dir.x === 0) nextDir = { x: 1, y: 0 };
  if (k === ' ' && !over) paused = !paused;
  if (k === 'r') init();
});

resetBtn.addEventListener('click', init);

function draw(now) {
  if (!paused && !over && now - lastStep >= stepMs) {
    lastStep = now;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (
      head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID ||
      snake.some((seg) => seg.x === head.x && seg.y === head.y)
    ) {
      over = true;
    } else {
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10;
        if (score > best) best = score;
        scoreEl.textContent = String(score);
        bestEl.textContent = String(best);
        stepMs = Math.max(65, stepMs - 2);
        food = spawnFood();
      } else {
        snake.pop();
      }
    }
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#0f172a';
  for (let i = 1; i < GRID; i++) {
    ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, canvas.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(canvas.width, i * CELL); ctx.stroke();
  }

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(food.x * CELL + 3, food.y * CELL + 3, CELL - 6, CELL - 6);

  snake.forEach((seg, idx) => {
    ctx.fillStyle = idx === 0 ? '#38bdf8' : '#0284c7';
    ctx.fillRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4);
  });

  if (over || paused) {
    ctx.fillStyle = 'rgba(6, 9, 17, 0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(over ? 'GAME OVER' : 'PAUSED', canvas.width / 2, canvas.height / 2);
  }

  requestAnimationFrame(draw);
}

init();
requestAnimationFrame(draw);`,
    },
  },
  {
    id: 'sky-jumper',
    name: 'Sky Jumper',
    genre: '2D Platformer',
    controls: 'Left / Right or A / D to move · Space or W to jump (double jump) · R to restart',
    description:
      'Side-view 2D platformer with gravity, double-jump physics, moving ledges, and collectible energy shards.',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sky Jumper</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="shell">
    <div class="hud">
      <strong>SKY JUMPER</strong>
      <span class="stats">Shards: <b id="shards">0</b>/<b id="total">0</b> · Time: <b id="timer">0.0s</b></span>
      <button id="restartBtn" type="button">Restart</button>
    </div>
    <canvas id="stage" width="760" height="440"></canvas>
    <p class="tip">A/D or Arrows to run · W/Up/Space to jump (double-jump enabled) · R to restart</p>
  </div>
  <script src="game.js" defer></script>
</body>
</html>`,
      'styles.css': `body {
  margin: 0; min-height: 100vh; display: grid; place-items: center;
  background: #0b0f17; color: #f1f5f9; font-family: system-ui, sans-serif;
}
.shell { width: min(780px, 95vw); display: flex; flex-direction: column; gap: 10px; }
.hud {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 14px; background: #111827; border: 1px solid #1e293b; border-radius: 8px; font-size: 13px;
}
.stats { font-variant-numeric: tabular-nums; }
button { background: #0ea5e9; color: #082f49; border: 0; border-radius: 6px; padding: 6px 12px; font-weight: 600; cursor: pointer; }
canvas { width: 100%; height: auto; background: #09111f; border: 1px solid #1e293b; border-radius: 8px; }
.tip { margin: 0; text-align: center; font-size: 12px; color: #94a3b8; }`,
      'game.js': `const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const shardsEl = document.getElementById('shards');
const totalEl = document.getElementById('total');
const timerEl = document.getElementById('timer');
const restartBtn = document.getElementById('restartBtn');

const keys = new Set();
let world;

function init() {
  world = {
    player: { x: 48, y: 340, w: 22, h: 28, vx: 0, vy: 0, jumps: 2, onGround: false },
    platforms: [
      { x: 0, y: 404, w: 760, h: 36, dx: 0 },
      { x: 110, y: 325, w: 120, h: 12, dx: 0 },
      { x: 290, y: 265, w: 120, h: 12, dx: 70, baseX: 290, range: 60 },
      { x: 495, y: 210, w: 130, h: 12, dx: 0 },
      { x: 250, y: 145, w: 140, h: 12, dx: 0 },
      { x: 60, y: 175, w: 110, h: 12, dx: 0 },
    ],
    coins: [
      { x: 165, y: 295, taken: false },
      { x: 350, y: 230, taken: false },
      { x: 560, y: 175, taken: false },
      { x: 315, y: 110, taken: false },
      { x: 115, y: 140, taken: false },
    ],
    elapsed: 0,
    won: false,
  };
  totalEl.textContent = String(world.coins.length);
  shardsEl.textContent = '0';
  timerEl.textContent = '0.0s';
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (!keys.has(k) && (k === ' ' || k === 'w' || k === 'arrowup') && world.player.jumps > 0 && !world.won) {
    world.player.vy = -440;
    world.player.jumps -= 1;
    world.player.onGround = false;
  }
  keys.add(k);
  if (k === 'r') init();
});

window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
restartBtn.addEventListener('click', init);

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;

  if (!world.won) {
    world.elapsed += dt;
    timerEl.textContent = world.elapsed.toFixed(1) + 's';
    const p = world.player;
    p.vx = 0;
    if (keys.has('arrowleft') || keys.has('a')) p.vx = -250;
    if (keys.has('arrowright') || keys.has('d')) p.vx = 250;

    for (const pl of world.platforms) {
      if (pl.dx) {
        pl.x += pl.dx * dt;
        if (pl.x > pl.baseX + pl.range || pl.x < pl.baseX - pl.range) pl.dx *= -1;
      }
    }

    p.vy += 1150 * dt;
    p.x = Math.max(0, Math.min(canvas.width - p.w, p.x + p.vx * dt));
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.onGround = false;

    for (const pl of world.platforms) {
      if (p.vy >= 0 && p.x + p.w > pl.x && p.x < pl.x + pl.w && prevBottom <= pl.y + 4 && p.y + p.h >= pl.y) {
        p.y = pl.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.jumps = 2;
      }
    }

    let collected = 0;
    for (const c of world.coins) {
      if (!c.taken && Math.hypot(p.x + p.w / 2 - c.x, p.y + p.h / 2 - c.y) < 22) {
        c.taken = true;
      }
      if (c.taken) collected++;
    }
    shardsEl.textContent = String(collected);
    if (collected === world.coins.length) world.won = true;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1e293b';
  for (const pl of world.platforms) ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

  for (const c of world.coins) {
    if (c.taken) continue;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
  }

  const p = world.player;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(p.x, p.y, p.w, p.h);

  if (world.won) {
    ctx.fillStyle = 'rgba(6, 9, 17, 0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText('ALL SHARDS COLLECTED!', canvas.width / 2, canvas.height / 2);
  }

  requestAnimationFrame(loop);
}

init();
requestAnimationFrame(loop);`,
    },
  },
];

export function createBlankProjectFiles(framework: ProjectFramework, name: string): {
  entryFile: string;
  files: Record<string, string>;
} {
  if (framework === 'react') {
    return {
      entryFile: 'src/App.tsx',
      files: {
        'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${name}</title>
</head>
<body>
  <div id="root"></div>
</body>
</html>`,
        'src/index.css': `* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: #0f172a;
  color: #f8fafc;
}
.page {
  max-width: 720px;
  margin: 48px auto;
  padding: 24px;
  border: 1px solid #1e293b;
  border-radius: 12px;
  background: #111827;
}
button {
  background: #0ea5e9;
  color: #082f49;
  border: none;
  border-radius: 6px;
  padding: 8px 16px;
  font-weight: 600;
  cursor: pointer;
}`,
        'src/main.tsx': `import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);`,
        'src/App.tsx': `import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <main className="page">
      <h1>${name}</h1>
      <p>Edit src/App.tsx to build your interactive React application.</p>
      <button type="button" onClick={() => setCount((c) => c + 1)}>
        Clicks: {count}
      </button>
    </main>
  );
}`,
      },
    };
  }

  if (framework === 'game') {
    const template = GAME_TEMPLATES[0];
    return {
      entryFile: 'index.html',
      files: { ...template.files },
    };
  }

  return {
    entryFile: 'index.html',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${name}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <h1>${name}</h1>
    <p id="status">Ready to build.</p>
    <button id="actionBtn" type="button">Run Action</button>
  </main>
  <script src="app.js" defer></script>
</body>
</html>`,
      'styles.css': `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0b0f17;
  color: #f1f5f9;
  font-family: system-ui, -apple-system, sans-serif;
}
.card {
  width: min(480px, 90vw);
  padding: 24px;
  background: #111827;
  border: 1px solid #1e293b;
  border-radius: 10px;
}
button {
  background: #0ea5e9;
  color: #082f49;
  border: 0;
  border-radius: 6px;
  padding: 8px 14px;
  font-weight: 600;
  cursor: pointer;
}`,
      'app.js': `let clicks = 0;
const btn = document.getElementById('actionBtn');
const status = document.getElementById('status');
btn.addEventListener('click', () => {
  clicks += 1;
  status.textContent = 'Clicked ' + clicks + ' time' + (clicks === 1 ? '' : 's') + '.';
});`,
    },
  };
}

export function createStarterProjects(): WorkspaceProject[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'starter-task-sprint-react',
      name: 'Sprint Task Board',
      description: 'Interactive React + TypeScript kanban task tracker with live filtering and local state.',
      framework: 'react',
      entryFile: 'src/App.tsx',
      createdAt: now,
      updatedAt: now,
      source: 'starter',
      files: {
        'index.html': `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sprint Task Board</title>
</head>
<body>
  <div id="root"></div>
</body>
</html>`,
        'src/index.css': `* { box-sizing: border-box; }
body {
  margin: 0;
  background: #0b0f17;
  color: #f1f5f9;
  font-family: system-ui, -apple-system, sans-serif;
}
.wrap { max-width: 760px; margin: 32px auto; padding: 0 16px; }
.header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 18px; }
.header h1 { margin: 0; font-size: 20px; }
.meta { font-size: 13px; color: #94a3b8; font-variant-numeric: tabular-nums; }
.form { display: flex; gap: 8px; margin-bottom: 18px; }
.form input {
  flex: 1; padding: 10px 12px; border-radius: 8px; border: 1px solid #1e293b;
  background: #111827; color: #f8fafc; font-size: 14px;
}
.form button {
  padding: 10px 16px; border-radius: 8px; border: 0;
  background: #0ea5e9; color: #082f49; font-weight: 600; cursor: pointer;
}
.list { display: flex; flex-direction: column; gap: 8px; }
.item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px; background: #111827; border: 1px solid #1e293b; border-radius: 8px;
}
.item label { display: flex; align-items: center; gap: 10px; cursor: pointer; font-size: 14px; }
.done { text-decoration: line-through; color: #64748b; }
.del { background: transparent; border: 1px solid #334155; color: #cbd5e1; border-radius: 6px; padding: 4px 10px; cursor: pointer; font-size: 12px; }`,
        'src/main.tsx': `import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);`,
        'src/App.tsx': `import { useState, type FormEvent } from 'react';

interface Task {
  id: number;
  title: string;
  done: boolean;
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([
    { id: 1, title: 'Design sandbox iframe bridge', done: true },
    { id: 2, title: 'Add ZIP export verification', done: false },
    { id: 3, title: 'Connect GitHub OAuth workflow', done: false },
  ]);
  const [draft, setDraft] = useState('');

  const addTask = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setTasks((prev) => [...prev, { id: Date.now(), title: text, done: false }]);
    setDraft('');
  };

  const completed = tasks.filter((t) => t.done).length;

  return (
    <div className="wrap">
      <div className="header">
        <h1>Sprint Task Board</h1>
        <span className="meta">{completed} / {tasks.length} completed</span>
      </div>
      <form className="form" onSubmit={addTask}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a sprint task..."
        />
        <button type="submit">Add Task</button>
      </form>
      <div className="list">
        {tasks.map((task) => (
          <div className="item" key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.done}
                onChange={() =>
                  setTasks((prev) =>
                    prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
                  )
                }
              />
              <span className={task.done ? 'done' : ''}>{task.title}</span>
            </label>
            <button
              type="button"
              className="del"
              onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}`,
      },
    },
    {
      id: 'starter-orbital-dodge-game',
      name: 'Orbital Dodge Arcade',
      description: 'Playable 2D Canvas survival game with thruster physics, dash boost, and collision bursts.',
      framework: 'game',
      entryFile: 'index.html',
      createdAt: now,
      updatedAt: now,
      source: 'game-template',
      files: { ...GAME_TEMPLATES[0].files },
    },
  ];
}
