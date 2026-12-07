// ball.js — the ball: it rolls, it is dribbled, it is kicked, and a shot
// rises. Its shadow stays on the grass so a rising ball still reads.
import { PITCH } from './pitch.js';

export function makeBall() {
  return { x: 640, y: 360, vx: 0, vy: 0, z: 0, vz: 0, owner: null };
}

export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbled: glued just ahead of its owner's feet.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.face) * 20;
    ball.y = o.y + Math.sin(o.face) * 20;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(0.35, dt);
  ball.vy *= Math.pow(0.35, dt);
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 90 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // Walls: the touchlines bounce it back; the goal mouths let it through.
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (ball.x < PITCH.left + 8) {
    if (inMouth) return; // into the goal
    ball.x = PITCH.left + 8;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  if (ball.x > PITCH.right - 8) {
    if (inMouth) return;
    ball.x = PITCH.right - 8;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }
  if (ball.y < PITCH.top + 8) {
    ball.y = PITCH.top + 8;
    ball.vy = Math.abs(ball.vy) * 0.6;
  }
  if (ball.y > PITCH.bottom - 8) {
    ball.y = PITCH.bottom - 8;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
}

export function kickBall(ball, tx, ty, speed, rise = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = rise;
  if (rise > 0) ball.z = 2;
}

export function drawBall(ctx, ball) {
  // Shadow first, always on the grass.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 8 - Math.min(3, ball.z * 0.06), 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = ball.y - ball.z;
  const r = 7 + Math.min(2.5, ball.z * 0.05);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a2a2a';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 2.2, 0, Math.PI * 2);
  ctx.arc(ball.x + 3, by + 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
}
