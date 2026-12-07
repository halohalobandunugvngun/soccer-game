// pitch.js — the ground: its measurements, the painted grass, the goals
// and the crowd in the stands. Nothing here moves; it is the stage.
export const PITCH = {
  left: 100, top: 80, right: 1180, bottom: 640,
  goalTop: 290, goalBottom: 430, goalDepth: 34,
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The crowd: fixed dots in the stands, coloured by scarf, so the stands
// read as people rather than noise. Excitement makes them bounce.
export function buildCrowd(seed = 11) {
  const rand = mulberry32(seed);
  const colors = ['#e2574c', '#3f8fd2', '#f4ead0', '#ffd27d', '#58b368', '#c084fc'];
  const dots = [];
  for (let y = 14; y < 66; y += 13) {
    for (let x = 30; x < 1250; x += 13) {
      if (rand() < 0.82) dots.push({ x: x + rand() * 6, y, top: true, c: colors[Math.floor(rand() * colors.length)], p: rand() * Math.PI * 2 });
    }
  }
  for (let y = 658; y < 706; y += 13) {
    for (let x = 30; x < 1250; x += 13) {
      if (rand() < 0.82) dots.push({ x: x + rand() * 6, y, top: false, c: colors[Math.floor(rand() * colors.length)], p: rand() * Math.PI * 2 });
    }
  }
  return dots;
}

export function drawPitch(ctx, crowd, excitement, time) {
  // Stands.
  ctx.fillStyle = '#1c2436';
  ctx.fillRect(0, 0, 1280, 72);
  ctx.fillRect(0, 648, 1280, 72);
  for (const d of crowd) {
    const bounce = excitement > 0.05 ? Math.abs(Math.sin(time * 9 + d.p)) * 7 * excitement : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass: mown stripes.
  const { left, top, right, bottom } = PITCH;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#378c44';
    ctx.fillRect(left + (i * (right - left)) / 12, top, (right - left) / 12 + 1, bottom - top);
  }
  // Touchline and markings, all white.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  ctx.beginPath();
  ctx.moveTo((left + right) / 2, top);
  ctx.lineTo((left + right) / 2, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc((left + right) / 2, (top + bottom) / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc((left + right) / 2, (top + bottom) / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(left, 210, 130, 300);
  ctx.strokeRect(right - 130, 210, 130, 300);
  ctx.strokeRect(left, 290, 56, 140);
  ctx.strokeRect(right - 56, 290, 56, 140);
  // Penalty spots and arcs.
  ctx.beginPath();
  ctx.arc(left + 96, 360, 4, 0, Math.PI * 2);
  ctx.arc(right - 96, 360, 4, 0, Math.PI * 2);
  ctx.fill();
  // Goals: posts and nets, drawn as white frames with mesh.
  drawGoal(ctx, left, 'left');
  drawGoal(ctx, right, 'right');
}

function drawGoal(ctx, x, side) {
  const { goalTop, goalBottom, goalDepth } = PITCH;
  const dir = side === 'left' ? -1 : 1;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(Math.min(x, x + dir * goalDepth), goalTop, goalDepth, goalBottom - goalTop);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, goalTop);
  ctx.lineTo(x + dir * goalDepth, goalTop);
  ctx.lineTo(x + dir * goalDepth, goalBottom);
  ctx.lineTo(x, goalBottom);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let gy = goalTop + 14; gy < goalBottom; gy += 14) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + dir * goalDepth, gy);
    ctx.stroke();
  }
  for (let gx = 8; gx < goalDepth; gx += 11) {
    ctx.beginPath();
    ctx.moveTo(x + dir * gx, goalTop);
    ctx.lineTo(x + dir * gx, goalBottom);
    ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 3, goalTop - 4, 6, 10);
  ctx.fillRect(x - 3, goalBottom - 6, 6, 10);
}
