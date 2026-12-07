// match.js — the match itself: the score, the clock, kick-offs and goals.
// A goal is the ball crossing a goal line inside the mouth.
import { PITCH } from './pitch.js';

export const MATCH_SECONDS = 180;

export function makeMatch() {
  return {
    home: 0,
    away: 0,
    clock: MATCH_SECONDS,
    phase: 'title', // title | playing | goal | fulltime
    banner: '',
    bannerUntil: 0,
    excitement: 0,
    lastScorer: null,
    goalAt: 0,
  };
}

export function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function resetKickoff(home, away, ball, concedingTeam) {
  for (const p of [...home, ...away]) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.face = p.team === 'home' ? 0 : Math.PI;
    p.shoot = false;
  }
  ball.x = 640;
  ball.y = 360;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  // The team that conceded kicks off.
  const kickoffTeam = concedingTeam === 'home' ? away : home;
  const striker = kickoffTeam.find((p) => p.role === 'FW');
  ball.owner = striker;
  striker.x = 640;
  striker.y = 330;
  striker.face = striker.team === 'home' ? 0 : Math.PI;
}

export function checkGoal(match, ball) {
  if (match.phase !== 'playing') return null;
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (!inMouth || ball.owner) return null;
  if (ball.x < PITCH.left - 4) {
    match.away++;
    return 'away';
  }
  if (ball.x > PITCH.right + 4) {
    match.home++;
    return 'home';
  }
  return null;
}

export function celebrateGoal(match, team, now) {
  match.phase = 'goal';
  match.goalAt = now;
  match.banner = team === 'home' ? 'GOAL! EMBER ROVERS' : 'GOAL! TIDE UNITED';
  match.bannerUntil = now + 2600;
  match.excitement = 1;
  match.lastScorer = team;
}
