// Starlight Strikers — pitch geometry, teams and tuning constants.
// One job: every number the rest of the game agrees on lives here.

export const CANVAS_W = 960;
export const CANVAS_H = 700;

// The pitch rectangle. The scoreboard lives above it (y 0..70); the crowd
// stands in the band around the pitch.
export const PITCH = {
  x: 30,
  y: 84,
  w: 900,
  h: 560,
  goalHalf: 54, // half the width of a goal mouth
  goalDepth: 30,
};

export const GOAL_Y = PITCH.y + PITCH.h / 2; // centre of both goal mouths
export const GOAL_TOP = GOAL_Y - PITCH.goalHalf;
export const GOAL_BOTTOM = GOAL_Y + PITCH.goalHalf;
export const LEFT_LINE = PITCH.x;
export const RIGHT_LINE = PITCH.x + PITCH.w;

export const MATCH_SECONDS = 120; // a two-minute match
export const PLAYER_R = 15;
export const BALL_R = 9;
export const CROSSBAR_Z = 26; // a shot must stay under this to count

// Two original clubs, invented for this game.
export const TEAMS = [
  {
    id: 0,
    name: 'Ember Foxes',
    short: 'EMB',
    kit: '#e8491d',
    trim: '#ffd23f',
    socks: '#7a1e05',
    attack: +1, // attacks the right-hand goal
    names: ['Ash', 'Bram', 'Cinder', 'Ember', 'Flint'],
  },
  {
    id: 1,
    name: 'Azure Herons',
    short: 'AZU',
    kit: '#2f6fed',
    trim: '#eaf2ff',
    socks: '#0d2a63',
    attack: -1, // attacks the left-hand goal
    names: ['Ari', 'Bay', 'Corin', 'Dune', 'Ezra'],
  },
];

// Roles, in home-formation coordinates (team 0 attacks right). Team 1 mirrors.
export const FORMATION = [
  { role: 'GK', x: 70, y: GOAL_Y, num: 1 },
  { role: 'DF', x: 250, y: PITCH.y + 150, num: 2 },
  { role: 'DF', x: 250, y: PITCH.y + PITCH.h - 150, num: 3 },
  { role: 'MF', x: 440, y: GOAL_Y, num: 7 },
  { role: 'FW', x: 610, y: GOAL_Y, num: 9 },
];

export const TUNING = {
  walkSpeed: 168,
  sprintSpeed: 238,
  dribbleFactor: 0.82, // carrying the ball slows a player a little
  sprintDrain: 30, // stamina per second while sprinting
  staminaRegen: 16, // stamina per second otherwise
  tiredBelow: 25, // under this, top speed falls off
  ballFriction: 1.6, // per second, exponential damping on the ground
  ballBounce: 0.45, // how much vertical speed survives a bounce
  gravity: 620, // px/s^2 pulling a lofted ball down
  shotSpeed: 300, // base shot speed, plus power * shotPower
  shotPower: 340,
  shotLoft: 90, // base upward speed of a shot, plus power * shotLoftPower
  shotLoftPower: 150,
  passSpeed: 430,
  tackleRange: 20,
  tackleHold: 0.32, // seconds a defender must stay close to win the ball
  goalCelebrate: 2.8, // seconds the goal banner stays up
  kickoffPause: 1.2, // seconds of stillness after a kickoff reset
};

/** Mirror a home-formation x across the pitch centre for the away team. */
export function mirrorX(x) {
  return CANVAS_W - x;
}

/** Clamp a value into [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Format seconds as M:SS for the clock. */
export function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
