// The players: who they are, where they stand, and how they think.
// One job: build both teams and run the AI — pressing, supporting,
// goalkeeping — while the human drives one player.

import { FORMATION, GOAL_Y, LEFT_LINE, PITCH, PLAYER_R, RIGHT_LINE, TEAMS, TUNING, clamp, dist, mirrorX } from './config.js';

export class Player {
  constructor(team, slot) {
    const def = TEAMS[team];
    const f = FORMATION[slot];
    this.team = team;
    this.slot = slot;
    this.role = f.role;
    this.num = f.num;
    this.name = def.names[slot];
    this.kit = def.kit;
    this.trim = def.trim;
    // Home formation is drawn for team 0; team 1 mirrors across the centre.
    this.homeX = team === 0 ? f.x : mirrorX(f.x);
    this.homeY = f.y;
    this.x = this.homeX;
    this.y = this.homeY;
    this.vx = 0;
    this.vy = 0;
    this.faceX = team === 0 ? 1 : -1;
    this.faceY = 0;
    this.stamina = 100;
    this.tackleTimer = 0; // how long this player has stayed on the carrier
    this.tackleCooldown = 0;
    this.receiveTimer = 0; // a pass is coming to this player
  }

  get tired() {
    return this.stamina < TUNING.tiredBelow;
  }

  /** Top speed right now: sprinting costs stamina, tired legs are slower. */
  speedCap(sprinting) {
    let cap = TUNING.walkSpeed;
    if (sprinting && this.stamina > 0) cap = TUNING.sprintSpeed;
    if (this.tired) cap *= 0.78;
    return cap;
  }

  /** Move toward a point at up to `cap` px/s, facing the movement. */
  steer(tx, ty, cap, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    const step = Math.min(cap * dt, d);
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    this.faceX = dx / d;
    this.faceY = dy / d;
  }

  spendStamina(sprinting, moving, dt) {
    if (sprinting && moving && this.stamina > 0) {
      this.stamina = Math.max(0, this.stamina - TUNING.sprintDrain * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + TUNING.staminaRegen * dt);
    }
  }

  clampToPitch() {
    this.x = clamp(this.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
    this.y = clamp(this.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  }
}

/** Build both teams: five players each, goalkeeper first. */
export function createTeams() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let slot = 0; slot < 5; slot++) players.push(new Player(team, slot));
  }
  return players;
}

/** Where a player stands when play resets for a kickoff. */
export function resetPositions(players) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.faceX = p.team === 0 ? 1 : -1;
    p.faceY = 0;
    p.tackleTimer = 0;
    p.receiveTimer = 0;
  }
}

/**
 * One AI tick for every player the human is not driving. `world` carries
 * the ball, the carrier, the clock and the phase; `dt` is seconds.
 */
export function updateAI(players, ball, carrier, controlled, dt) {
  for (const p of players) {
    if (p === controlled) continue;
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    const cap = p.speedCap(false);
    const myGoalX = p.team === 0 ? LEFT_LINE : RIGHT_LINE;

    if (p.role === 'GK') {
      updateGoalkeeper(p, ball, carrier, myGoalX, dt);
    } else if (carrier && carrier.team === p.team) {
      // We have the ball: spread out to offer a pass.
      const spreadX = p.homeX + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.35;
      const spreadY = p.homeY + (ball.y - GOAL_Y) * 0.25;
      p.steer(spreadX, spreadY, cap * 0.8, dt);
    } else if (carrier && carrier.team !== p.team) {
      // They have the ball: the two nearest outfielders press, the rest
      // drop back between the ball and our goal.
      const pressers = nearestOutfielders(players, carrier, p.team, 2);
      if (pressers.includes(p)) {
        const lead = 0.25; // run at where the carrier is heading
        p.steer(carrier.x + carrier.vx * lead, carrier.y + carrier.vy * lead, cap * 1.05, dt);
      } else {
        const gx = myGoalX + (p.team === 0 ? 1 : -1) * 130;
        p.steer((p.homeX + gx) / 2, p.homeY * 0.4 + ball.y * 0.6, cap * 0.75, dt);
      }
    } else {
      // Loose ball: the nearest player of each team chases it.
      const chasers = nearestOutfielders(players, ball, p.team, 1);
      if (chasers.includes(p)) {
        p.steer(ball.x, ball.y, cap * 1.08, dt);
      } else {
        p.steer(p.homeX, p.homeY, cap * 0.7, dt);
      }
    }
    // A pass is coming: run onto the ball.
    if (p.receiveTimer > 0) {
      p.receiveTimer -= dt;
      p.steer(ball.x, ball.y, cap * 1.1, dt);
    }
    p.spendStamina(false, false, dt);
    p.clampToPitch();
  }
}

function updateGoalkeeper(p, ball, carrier, myGoalX, dt) {
  const cap = p.speedCap(false);
  const onLine = p.team === 0 ? myGoalX + 34 : myGoalX - 34;
  const ballComing = carrier && carrier.team !== p.team && ball.x !== undefined;
  // Track the ball along the line, but stay close to goal.
  const targetY = clamp(ball.y, GOAL_Y - 90, GOAL_Y + 90);
  if (ballComing && Math.abs(ball.x - myGoalX) < 260 && ball.free === false) {
    // The carrier is close and dribbling in: rush out to smother it.
    p.steer(ball.x + (p.team === 0 ? 26 : -26), ball.y, cap * 1.15, dt);
  } else if (ball.free && Math.abs(ball.x - myGoalX) < 130 && ball.z < 30) {
    // A loose ball near the box: come and claim it.
    p.steer(ball.x, ball.y, cap * 1.1, dt);
  } else {
    p.steer(onLine, targetY, cap, dt);
  }
  // The keeper never wanders far from his line.
  const maxOut = 150;
  if (p.team === 0) p.x = clamp(p.x, myGoalX + 10, myGoalX + maxOut);
  else p.x = clamp(p.x, myGoalX - maxOut, myGoalX - 10);
  p.clampToPitch();
}

/** The `n` nearest outfield players of a team to a point. */
export function nearestOutfielders(players, point, team, n) {
  return players
    .filter((p) => p.team === team && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, point.x, point.y) - dist(b.x, b.y, point.x, point.y))
    .slice(0, n);
}

/** Nearest player of a team to a point, any role. */
export function nearestPlayer(players, point, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    const d = dist(p.x, p.y, point.x, point.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * Tackling: a defender who stays glued to the carrier wins the ball.
 * Returns the new carrier when a steal happens, else null.
 */
export function tryTackles(players, carrier, ball, dt) {
  if (!carrier) return null;
  for (const p of players) {
    if (p.team === carrier.team || p.tackleCooldown > 0) continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < TUNING.tackleRange + PLAYER_R) {
      p.tackleTimer += dt;
      if (p.tackleTimer >= TUNING.tackleHold) {
        p.tackleTimer = 0;
        p.tackleCooldown = 1.0;
        // The ball spills loose toward the tackler's goal.
        ball.free = true;
        ball.x = carrier.x + (p.team === 0 ? -18 : 18);
        ball.y = carrier.y;
        ball.vx = (p.team === 0 ? -1 : 1) * 120;
        ball.vy = (Math.random() - 0.5) * 120;
        ball.lastTouch = p.team;
        return p;
      }
    } else {
      p.tackleTimer = 0;
    }
  }
  return null;
}

/** Keep players from standing on top of each other. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
