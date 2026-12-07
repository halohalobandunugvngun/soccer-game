// players.js — the ten on the pitch: who they are, where they stand,
// how they chase, and how they look. Home attacks right, away attacks left.
import { PITCH } from './pitch.js';

export const HOME_COLOR = '#e2574c';
export const AWAY_COLOR = '#3f8fd2';

const FORMATION = [
  // role, home x, home y, away x, away y
  { role: 'GK', hx: 140, hy: 360, ax: 1140, ay: 360 },
  { role: 'DF', hx: 330, hy: 200, ax: 950, ay: 200 },
  { role: 'DF', hx: 330, hy: 520, ax: 950, ay: 520 },
  { role: 'MF', hx: 560, hy: 360, ax: 720, ay: 360 },
  { role: 'FW', hx: 760, hy: 300, ax: 520, ay: 300 },
];

export function makeTeam(home) {
  return FORMATION.map((f, i) => ({
    id: (home ? 'H' : 'A') + (i + 1),
    team: home ? 'home' : 'away',
    role: f.role,
    num: i + 1,
    x: home ? f.hx : f.ax,
    y: home ? f.hy : f.ay,
    homeX: home ? f.hx : f.ax,
    homeY: home ? f.hy : f.ay,
    vx: 0, vy: 0,
    face: home ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    kickCooldown: 0,
  }));
}

export function clampToPitch(p) {
  p.x = Math.max(PITCH.left + 14, Math.min(PITCH.right - 14, p.x));
  p.y = Math.max(PITCH.top + 14, Math.min(PITCH.bottom - 14, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.face = Math.atan2(dy, dx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
}

function stepAI(p, ball, mates, foes, dt) {
  const attackingRight = p.team === 'home';
  const goalX = attackingRight ? PITCH.right : PITCH.left;
  const ownGoalX = attackingRight ? PITCH.left : PITCH.right;
  p.kickCooldown = Math.max(0, p.kickCooldown - dt);
  if (p.role === 'GK') {
    if (ball.owner === p) {
      // A keeper with the ball does not stand on it: he distributes.
      p.clear = true;
      return;
    }
    // The keeper lives on his line and tracks the ball — but he is human:
    // he moves at a fixed pace, so a well-placed shot beats him.
    const tx = ownGoalX + (attackingRight ? 26 : -26);
    const ty = Math.max(PITCH.goalTop + 20, Math.min(PITCH.goalBottom - 20, ball.y));
    moveToward(p, tx, ty, 180, dt);
    return;
  }
  if (ball.owner === p) {
    // With the ball: carry it at the goal, shoot when close.
    const gd = Math.hypot(goalX - p.x, 360 - p.y);
    if (gd < 240 && p.kickCooldown <= 0) {
      p.shoot = true;
      return;
    }
    moveToward(p, goalX, 360, 165, dt);
    return;
  }
  const ownerIsMate = ball.owner && ball.owner.team === p.team;
  const ownerIsFoe = ball.owner && ball.owner.team !== p.team;
  if (ownerIsMate) {
    // Support: push up into space ahead of the ball.
    const ahead = attackingRight ? 120 : -120;
    moveToward(p, p.homeX + (ball.x - 640) * 0.25 + ahead * 0.4, p.homeY + (ball.y - 360) * 0.3, 140, dt);
    return;
  }
  if (ownerIsFoe) {
    // Press: the nearest outfielder hunts, the rest hold shape.
    const chasers = mates.filter((f) => f.role !== 'GK');
    const nearest = chasers.reduce((a, b) =>
      Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b);
    if (nearest === p) {
      moveToward(p, ball.x, ball.y, 195, dt);
    } else {
      moveToward(p, p.homeX + (ball.x - 640) * 0.2, p.homeY + (ball.y - 360) * 0.2, 130, dt);
    }
    return;
  }
  // Loose ball: the nearest outfielder of each side goes for it.
  const mine = mates.filter((m) => m.role !== 'GK');
  const nearest = mine.reduce((a, b) =>
    Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b);
  if (nearest === p) {
    moveToward(p, ball.x, ball.y, 195, dt);
  } else {
    moveToward(p, p.homeX, p.homeY, 120, dt);
  }
}

export function stepTeam(team, ball, mates, foes, controlled, input, dt) {
  for (const p of team) {
    if (p === controlled) continue;
    stepAI(p, ball, mates, foes, dt);
  }
  if (controlled) stepControlled(controlled, input, dt);
}

function stepControlled(p, input, dt) {
  const SPEED = 205;
  const SPRINT = 315;
  const wantSprint = input.sprint && p.stamina > 1;
  p.sprinting = wantSprint;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - 24 * dt);
  else p.stamina = Math.min(100, p.stamina + 13 * dt);
  const speed = wantSprint ? SPRINT : SPEED;
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    p.vx = (dx / len) * speed;
    p.vy = (dy / len) * speed;
    p.face = Math.atan2(dy, dx);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
  } else {
    p.vx *= 0.8;
    p.vy *= 0.8;
  }
}

export function drawPlayer(ctx, p, controlled) {
  const color = p.team === 'home' ? HOME_COLOR : AWAY_COLOR;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 5, p.y - 22);
    ctx.lineTo(p.x + 5, p.y - 22);
    ctx.closePath();
    ctx.fill();
  }
  // Kit: circle body, shorts, head.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f4ead0';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Number, readable at speed.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.num), p.x, p.y + 9);
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffd27d';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText('GK', p.x, p.y - 16);
  }
}
