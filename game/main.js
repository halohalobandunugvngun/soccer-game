// main.js — Derby Under Lights: 5-a-side under the floodlights.
// Ember Rovers (red) vs Tide United (blue), three minutes, most goals wins.
// You are the ringed player: arrows move, Shift sprints, Space passes,
// Enter shoots, click a teammate to pass to them.
import { PITCH, buildCrowd, drawPitch } from './pitch.js';
import { makeTeam, stepTeam, drawPlayer, HOME_COLOR, AWAY_COLOR } from './players.js';
import { makeBall, stepBall, kickBall, drawBall } from './ball.js';
import { makeMatch, fmtClock, resetKickoff, checkGoal, celebrateGoal, MATCH_SECONDS } from './match.js';
import { ensureAudio, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 1);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const els = {
  homeScore: document.getElementById('home-score'),
  awayScore: document.getElementById('away-score'),
  clock: document.getElementById('match-clock'),
  staminaBar: document.getElementById('stamina-bar'),
  banner: document.getElementById('banner'),
  titleEl: document.getElementById('title-screen'),
  endEl: document.getElementById('end-screen'),
  endTitle: document.getElementById('end-title'),
  endStats: document.getElementById('end-stats'),
};

const crowd = buildCrowd(SEED);
const home = makeTeam(true);
const away = makeTeam(false);
const ball = makeBall();
const match = makeMatch();
let controlled = home.find((p) => p.role === 'FW');
ball.owner = controlled;
controlled.x = 640;
controlled.y = 330;

const input = { left: false, right: false, up: false, down: false, sprint: false };
let kickCooldownUntil = 0;
let tackleAt = new Map();

addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = true;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') input.up = true;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') input.down = true;
  if (e.key === 'Shift') input.sprint = true;
  if (e.key === ' ') { tryPass(); e.preventDefault(); }
  if (e.key === 'Enter') tryShoot();
  if (e.key === 'Enter' && match.phase === 'title') startMatch();
  if (e.key === 'Enter' && match.phase === 'fulltime') location.search = '';
  ensureAudio();
});
addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = false;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') input.up = false;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') input.down = false;
  if (e.key === 'Shift') input.sprint = false;
});
canvas.addEventListener('click', (e) => {
  if (match.phase !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 1280;
  const y = ((e.clientY - rect.top) / rect.height) * 720;
  passToPoint(x, y);
});
document.getElementById('start-btn').addEventListener('click', () => { ensureAudio(); startMatch(); });
document.getElementById('again-btn').addEventListener('click', () => { location.search = ''; });

function startMatch() {
  match.phase = 'playing';
  els.titleEl.classList.add('hidden');
  sfx.whistle();
}

function nearestHomeToBall() {
  return home.reduce((a, b) =>
    Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b);
}

function pickPassTarget() {
  const mates = home.filter((p) => p !== controlled);
  const fx = Math.cos(controlled.face);
  const fy = Math.sin(controlled.face);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - controlled.x;
    const dy = m.y - controlled.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx / d) * fx + (dy / d) * fy;
    const score = align * 2 - d / 500 + (m.x > controlled.x ? 0.4 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function doPass(target) {
  if (ball.owner !== controlled || performance.now() < kickCooldownUntil) return;
  kickBall(ball, target.x + target.vx * 0.25, target.y + target.vy * 0.25, 470, 0);
  ball.noPickup = controlled;
  ball.noPickupUntil = performance.now() + 280;
  kickCooldownUntil = performance.now() + 400;
  sfx.kick();
}

function tryPass() {
  if (match.phase !== 'playing') return;
  const target = pickPassTarget();
  if (target) doPass(target);
}

function passToPoint(x, y) {
  if (ball.owner !== controlled || performance.now() < kickCooldownUntil) return;
  const mates = home.filter((p) => p !== controlled);
  const target = mates.reduce((a, b) =>
    Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b);
  doPass(target);
}

function tryShoot() {
  if (match.phase !== 'playing' || ball.owner !== controlled) return;
  if (performance.now() < kickCooldownUntil) return;
  const spread = (Math.random() - 0.5) * 80;
  kickBall(ball, PITCH.right, 360 + spread, 690, 26);
  ball.noPickup = controlled;
  ball.noPickupUntil = performance.now() + 350;
  kickCooldownUntil = performance.now() + 450;
  sfx.kick();
}

function pickupAndTackles(now) {
  // A free ball is trapped by the first player who reaches it. A fast ball
  // (a shot) is harder to trap: only a body right on its path stops it.
  if (!ball.owner) {
    const speed = Math.hypot(ball.vx, ball.vy);
    const radius = speed > 400 ? 12 : 22;
    for (const p of [...home, ...away]) {
      if (ball.noPickup === p && now < ball.noPickupUntil) continue;
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < radius) {
        ball.owner = p;
        ball.vx = 0;
        ball.vy = 0;
        return;
      }
    }
  } else {
    // Tackle: a defender close to the carrier wins the ball.
    const carrier = ball.owner;
    const foes = carrier.team === 'home' ? away : home;
    for (const f of foes) {
      if (Math.hypot(f.x - carrier.x, f.y - carrier.y) < 14) {
        const last = tackleAt.get(f.id) || 0;
        if (now - last > 2000) {
          tackleAt.set(f.id, now);
          ball.owner = null;
          ball.vx = Math.cos(f.face) * 120;
          ball.vy = Math.sin(f.face) * 120;
          ball.noPickup = carrier;
          ball.noPickupUntil = now + 300;
          return;
        }
      }
    }
  }
}

function aiKicks() {
  for (const p of [...home, ...away]) {
    if (p.shoot && ball.owner === p) {
      p.shoot = false;
      p.kickCooldown = 0.8;
      const goalX = p.team === 'home' ? PITCH.right : PITCH.left;
      const spread = (Math.random() - 0.5) * 80;
      kickBall(ball, goalX, 360 + spread, 640, 22);
      ball.noPickup = p;
      ball.noPickupUntil = performance.now() + 350;
      sfx.kick();
    }
    if (p.clear && ball.owner === p) {
      p.clear = false;
      p.kickCooldown = 0.8;
      // Out to a teammate upfield, or down the middle if nobody is open.
      const mates = (p.team === 'home' ? home : away).filter((m) => m !== p && m.role !== 'GK');
      const upfield = mates.filter((m) => (p.team === 'home' ? m.x > 640 : m.x < 640));
      const target = (upfield[0] || mates[0] || { x: 640, y: 360 });
      kickBall(ball, target.x, target.y, 430, 8);
      ball.noPickup = p;
      ball.noPickupUntil = performance.now() + 350;
      sfx.kick();
    }
  }
}

function step(dt, now) {
  if (match.phase !== 'playing' && match.phase !== 'goal') return;
  match.clock -= dt;
  match.excitement = Math.max(0, match.excitement - dt * 0.25);
  if (match.phase === 'goal') {
    // Play is frozen while the crowd celebrates; only the banner runs out.
    if (now > match.bannerUntil) {
      resetKickoff(home, away, ball, match.lastScorer === 'home' ? 'away' : 'home');
      match.phase = 'playing';
      match.banner = '';
    }
    return;
  }
  if (match.clock <= 0) {
    match.clock = 0;
    match.phase = 'fulltime';
    const winner = match.home > match.away ? 'Ember Rovers win!' : match.away > match.home ? 'Tide United win!' : 'A draw under the lights.';
    els.endTitle.textContent = 'FULL TIME';
    els.endStats.innerHTML = `
      <div><b>Ember Rovers ${match.home} — ${match.away} Tide United</b></div>
      <div>${winner}</div>`;
    els.endEl.classList.remove('hidden');
    sfx.whistle();
    return;
  }
  // Control follows the ball: its owner, or the nearest Rover when loose.
  if (ball.owner && ball.owner.team === 'home') controlled = ball.owner;
  else if (!ball.owner || ball.owner.team === 'away') controlled = nearestHomeToBall();
  stepTeam(home, ball, home, away, controlled, input, dt);
  stepTeam(away, ball, away, home, null, input, dt);
  stepBall(ball, dt);
  pickupAndTackles(now);
  aiKicks();
  const scorer = checkGoal(match, ball);
  if (scorer) {
    celebrateGoal(match, scorer, now);
    sfx.goal();
  }
}

function draw(now) {
  drawPitch(ctx, crowd, match.excitement, now / 1000);
  for (const p of away) drawPlayer(ctx, p, false);
  for (const p of home) drawPlayer(ctx, p, p === controlled && match.phase === 'playing');
  drawBall(ctx, ball);
  els.homeScore.textContent = String(match.home);
  els.awayScore.textContent = String(match.away);
  els.clock.textContent = fmtClock(match.clock);
  els.staminaBar.style.width = `${Math.max(0, controlled.stamina)}%`;
  els.staminaBar.classList.toggle('low', controlled.stamina < 25);
  if (match.banner && now < match.bannerUntil) {
    els.banner.textContent = match.banner;
    els.banner.classList.remove('hidden');
  } else {
    els.banner.classList.add('hidden');
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) step(dt, now);
  draw(now);
  requestAnimationFrame(frame);
}

// ---- screenshot states: ?shot=start|play|end&seed=1 sets a fixed scene ----
function applyShot() {
  if (!SHOT) return;
  if (SHOT === 'start') {
    match.phase = 'title';
    resetKickoff(home, away, ball, 'away');
    ball.owner = home.find((p) => p.role === 'FW');
    controlled = ball.owner;
  } else if (SHOT === 'play') {
    match.phase = 'playing';
    els.titleEl.classList.add('hidden');
    match.home = 1;
    match.away = 0;
    match.clock = 83;
    match.excitement = 0.45;
    const fw = home.find((p) => p.role === 'FW');
    fw.x = 1010;
    fw.y = 330;
    fw.face = 0;
    fw.stamina = 64;
    fw.vx = 60;
    ball.owner = fw;
    controlled = fw;
    const df = away.find((p) => p.role === 'DF');
    df.x = 960;
    df.y = 290;
    const gk = away.find((p) => p.role === 'GK');
    gk.x = 1150;
    gk.y = 345;
  } else if (SHOT === 'end') {
    match.phase = 'fulltime';
    els.titleEl.classList.add('hidden');
    match.home = 2;
    match.away = 1;
    match.clock = 0;
    match.excitement = 0.8;
    ball.x = 640;
    ball.y = 360;
    ball.owner = null;
    els.endTitle.textContent = 'FULL TIME';
    els.endStats.innerHTML = `
      <div><b>Ember Rovers 2 — 1 Tide United</b></div>
      <div>Ember Rovers win!</div>`;
    els.endEl.classList.remove('hidden');
  }
  draw(performance.now());
}

applyShot();
requestAnimationFrame(frame);
