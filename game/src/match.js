// The match: score, clock, possession and the phases of play.
// One job: own the rules — kickoff, goals, full time — and the update
// step that ties the ball, the players and the input together.

import { BALL_R, CROSSBAR_Z, GOAL_Y, LEFT_LINE, MATCH_SECONDS, PITCH, PLAYER_R, RIGHT_LINE, TEAMS, TUNING, clamp, clockText, dist } from './config.js';
import { Ball } from './ball.js';
import { createTeams, nearestPlayer, resetPositions, separatePlayers, tryTackles, updateAI } from './players.js';

export function createWorld() {
  const world = {
    phase: 'menu', // menu | play | goal | fulltime
    players: createTeams(),
    ball: new Ball(),
    carrier: null, // the player dribbling the ball, or null while it is loose
    controlled: null, // the human's player (team 0)
    score: [0, 0],
    clock: MATCH_SECONDS,
    goalTimer: 0,
    goalInfo: null, // { team, scorer } while the banner shows
    kickoffTimer: 0,
    shotPower: 0, // 0..1 while Space is held
    shotCharging: false,
    paused: false,
    particles: [], // goal confetti
    crowd: 0, // 0..1 excitement; the crowd jumps when this is high
    message: '',
    stats: { shots: [0, 0], passes: [0, 0] },
    sounds: null, // set by main.js
  };
  resetPositions(world.players);
  world.controlled = world.players[4]; // the home forward starts on the ball
  return world;
}

/** Put the ball at the centre spot for a kickoff to `team`. */
export function kickoff(world, team) {
  resetPositions(world.players);
  world.ball.reset();
  world.carrier = null;
  world.shotPower = 0;
  world.shotCharging = false;
  world.kickoffTimer = TUNING.kickoffPause;
  world.goalInfo = null;
  // The kickoff taker is the forward of the team with the ball, standing
  // on the centre spot with the ball just ahead of him.
  const taker = world.players.find((p) => p.team === team && p.role === 'FW');
  taker.x = PITCH.x + PITCH.w / 2;
  taker.y = GOAL_Y;
  world.ball.x = taker.x + (team === 0 ? 22 : -22);
  world.ball.y = GOAL_Y;
  world.ball.free = false;
  world.carrier = taker;
  world.ball.lastTouch = team;
  if (team === 0) world.controlled = taker;
}

/** Start a fresh match from the menu. */
export function startMatch(world) {
  world.score = [0, 0];
  world.clock = MATCH_SECONDS;
  world.stats = { shots: [0, 0], passes: [0, 0] };
  world.particles = [];
  world.crowd = 0;
  world.phase = 'play';
  kickoff(world, 0);
  world.sounds?.whistle(1);
}

function endMatch(world) {
  world.phase = 'fulltime';
  world.carrier = null;
  world.ball.free = true;
  world.sounds?.whistle(2);
}

function onGoal(world, scoringTeam, scorer) {
  world.score[scoringTeam]++;
  world.phase = 'goal';
  world.goalTimer = TUNING.goalCelebrate;
  world.goalInfo = { team: scoringTeam, scorer: scorer ? scorer.name : '—' };
  world.crowd = 1;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  spawnConfetti(world, scoringTeam);
  world.sounds?.cheer();
  world.sounds?.whistle(1);
}

function spawnConfetti(world, team) {
  const gx = team === 0 ? RIGHT_LINE : LEFT_LINE;
  const colors = [TEAMS[team].kit, TEAMS[team].trim, '#ffffff', '#ffd23f'];
  for (let i = 0; i < 90; i++) {
    world.particles.push({
      x: gx + (Math.random() - 0.5) * 60,
      y: GOAL_Y + (Math.random() - 0.5) * 140,
      vx: (Math.random() - 0.5) * 260 + (team === 0 ? -120 : 120),
      vy: -Math.random() * 260 - 40,
      life: 1.4 + Math.random() * 0.8,
      color: colors[i % colors.length],
      size: 3 + Math.random() * 4,
    });
  }
}

/** The human's controlled player: nearest teammate to the ball, or the carrier. */
function pickControlled(world) {
  if (world.carrier && world.carrier.team === 0) {
    world.controlled = world.carrier;
    return;
  }
  // Otherwise control the home player nearest the ball.
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 0) continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) world.controlled = best;
}

/** Shoot toward the other goal; the aim point is the far post nearest the aim. */
function shoot(world, player, aimX, aimY, power) {
  const goalX = player.team === 0 ? RIGHT_LINE : LEFT_LINE;
  const goalY = clamp(aimY, GOAL_Y - 44, GOAL_Y + 44);
  world.ball.free = true;
  world.ball.kickToward(goalX, goalY, power, 1, player);
  // Keep the shot under the bar: cap its rise so that, by the time it
  // reaches the goal line, it has dropped back below the crossbar. A
  // close shot stays flat and fast; a long one arcs and drops in.
  const speed = TUNING.shotSpeed + power * TUNING.shotPower;
  const flightTime = Math.max(0.05, Math.abs(goalX - player.x) / speed);
  const vzCap = (CROSSBAR_Z - 6 + (TUNING.gravity / 2) * flightTime * flightTime) / flightTime;
  world.ball.vz = Math.min(world.ball.vz, Math.max(20, vzCap));
  world.ball.lastTouch = player.team;
  world.carrier = null;
  world.stats.shots[player.team]++;
  world.sounds?.kick(power);
  void aimX;
}

/** Pass to the best teammate in the direction the player faces (or the mouse). */
function passBall(world, player, target) {
  let receiver = null;
  if (target) {
    receiver = nearestPlayer(world.players, target, player.team);
    if (receiver === player) receiver = null;
  }
  if (!receiver) {
    // Best teammate ahead: most aligned with where the player faces.
    let bestScore = -Infinity;
    for (const mate of world.players) {
      if (mate.team !== player.team || mate === player) continue;
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      const align = (dx * player.faceX + dy * player.faceY) / d;
      const score = align * 2 - d / 500;
      if (score > bestScore) {
        bestScore = score;
        receiver = mate;
      }
    }
  }
  if (!receiver) return;
  const lead = 0.22;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  world.ball.free = true;
  world.ball.passToward(tx, ty, undefined, player);
  world.ball.lastTouch = player.team;
  receiver.receiveTimer = 1.2;
  world.carrier = null;
  world.stats.passes[player.team]++;
  world.sounds?.kick(0.25);
}

/** A loose ball is picked up by the nearest player who can reach it. */
function tryPickup(world) {
  const ball = world.ball;
  if (!ball.free || ball.z > 14) return;
  // A shot must slow down before anyone can trap it; a pass is trappable.
  if (ball.speed > (ball.shot ? 300 : 520)) return;
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    // The kicker cannot trap his own kick for a beat after striking it.
    if (ball.noPickupTimer > 0 && p === ball.noPickupFor) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && bestD < PLAYER_R + BALL_R + 6) {
    world.carrier = best;
    ball.free = false;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.lastTouch = best.team;
    if (best.receiveTimer > 0) best.receiveTimer = 0;
  }
}

/** One frame of the match. `input` may be null in staged screenshots. */
export function updateWorld(world, dt, input) {
  // Confetti and crowd excitement always animate.
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 300 * dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  world.crowd = Math.max(0, world.crowd - dt * 0.25);

  if (world.phase === 'menu') {
    // Idle sway behind the title screen.
    updateAI(world.players, world.ball, null, null, dt);
    separatePlayers(world.players);
    return;
  }

  if (world.phase === 'fulltime') {
    if (input?.confirmPressed) {
      input.clearKey('Enter');
      input.clearKey('KeyR');
      startMatch(world);
      return;
    }
    const click = input?.consumeClick();
    if (click) startMatch(world);
    return;
  }

  if (world.phase === 'goal') {
    world.goalTimer -= dt;
    world.ball.update(dt);
    if (world.goalTimer <= 0) {
      // The team that conceded kicks off.
      const conceding = world.goalInfo.team === 0 ? 1 : 0;
      world.phase = 'play';
      kickoff(world, conceding);
    }
    return;
  }

  // Phase 'play'.
  if (input) {
    if (input.down('KeyP') && !world._pPressed) {
      world._pPressed = true;
      world.paused = !world.paused;
    }
    if (!input.down('KeyP')) world._pPressed = false;
  }
  if (world.paused) return;
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    endMatch(world);
    return;
  }
  if (world.kickoffTimer > 0) {
    world.kickoffTimer -= dt;
    // Players hold still for the beat after a kickoff.
    world.ball.update(dt);
    return;
  }

  pickControlled(world);
  const me = world.controlled;

  // --- Human control ---
  if (me && world.carrier === me) {
    const mv = input ? input.moveVector() : { x: 0, y: 0 };
    const sprinting = input ? input.sprinting : false;
    const moving = mv.x !== 0 || mv.y !== 0;
    const cap = me.speedCap(sprinting) * TUNING.dribbleFactor;
    if (moving) {
      me.x += mv.x * cap * dt;
      me.y += mv.y * cap * dt;
      me.faceX = mv.x;
      me.faceY = mv.y;
      me.spendStamina(sprinting, true, dt);
    } else {
      me.spendStamina(false, false, dt);
    }
    me.clampToPitch();
    // The ball rides at the carrier's feet, just ahead.
    world.ball.x = me.x + me.faceX * (PLAYER_R + BALL_R - 2);
    world.ball.y = me.y + me.faceY * (PLAYER_R + BALL_R - 2);
    world.ball.z = 0;
  } else if (me) {
    const mv = input ? input.moveVector() : { x: 0, y: 0 };
    const sprinting = input ? input.sprinting : false;
    const moving = mv.x !== 0 || mv.y !== 0;
    const cap = me.speedCap(sprinting);
    if (moving) {
      me.x += mv.x * cap * dt;
      me.y += mv.y * cap * dt;
      me.faceX = mv.x;
      me.faceY = mv.y;
    }
    me.spendStamina(sprinting, moving, dt);
    me.clampToPitch();
  }

  // Shooting: hold Space to charge, release to shoot.
  if (input) {
    if (world.carrier === me && input.shootHeld) {
      world.shotCharging = true;
      world.shotPower = Math.min(1, world.shotPower + dt / 0.9);
    } else if (world.shotCharging && !input.shootHeld) {
      world.shotCharging = false;
      if (world.carrier === me) {
        const aimY = input.mouse.y;
        shoot(world, me, input.mouse.x, aimY, Math.max(0.25, world.shotPower));
      }
      world.shotPower = 0;
    }
    // Pass: X, or click the pitch to pass toward that spot.
    if (world.carrier === me && input.passPressed) {
      input.clearKey('KeyX');
      input.clearKey('KeyJ');
      passBall(world, me, null);
    }
    const click = input.consumeClick();
    if (click && world.carrier === me) {
      const goalX = me.team === 0 ? RIGHT_LINE : LEFT_LINE;
      const nearGoal = Math.abs(me.x - goalX) < 300;
      if (nearGoal && click.y > GOAL_Y - 60 && click.y < GOAL_Y + 60) {
        shoot(world, me, click.x, click.y, 0.7);
      } else {
        passBall(world, me, click);
      }
    }
  }

  // --- AI, ball, tackles, pickups ---
  updateAI(world.players, world.ball, world.carrier, me, dt);
  separatePlayers(world.players);

  // An AI carrier dribbles: move the ball with him and let him shoot or pass.
  if (world.carrier && world.carrier !== me) {
    const c = world.carrier;
    const goalX = c.team === 0 ? RIGHT_LINE : LEFT_LINE;
    const goalDist = Math.abs(c.x - goalX);
    const toGoalY = Math.abs(c.y - GOAL_Y);
    if (goalDist < 240 && toGoalY < 90 && Math.random() < dt * 0.9) {
      shoot(world, c, goalX, GOAL_Y + (Math.random() - 0.5) * 60, 0.55 + Math.random() * 0.4);
    } else if (Math.random() < dt * 0.5) {
      passBall(world, c, null);
    } else {
      // Dribble toward the goal, weaving slightly.
      const dirX = c.team === 0 ? 1 : -1;
      const weave = Math.sin(world.clock * 2 + c.slot) * 0.4;
      c.x += dirX * TUNING.walkSpeed * TUNING.dribbleFactor * dt;
      c.y += weave * 60 * dt;
      c.faceX = dirX;
      c.faceY = weave;
      c.clampToPitch();
      world.ball.x = c.x + c.faceX * (PLAYER_R + BALL_R - 2);
      world.ball.y = c.y + c.faceY * (PLAYER_R + BALL_R - 2);
    }
  }

  const stealer = tryTackles(world.players, world.carrier, world.ball, dt);
  if (stealer) {
    world.carrier = null;
    world.sounds?.kick(0.2);
  }
  world.ball.update(dt);
  tryPickup(world);

  // --- Goals ---
  const scored = world.ball.goalScored();
  if (scored >= 0) {
    const scorer = world.ball.lastTouch === scored
      ? nearestPlayer(world.players, world.ball, scored)
      : null;
    onGoal(world, scored, scorer);
  }
}

export { clockText };
