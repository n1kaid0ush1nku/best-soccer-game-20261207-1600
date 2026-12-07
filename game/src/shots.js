// Staged scenes for screenshots: ?shot=start | play | goal | end.
// One job: put the live game into a photogenic state using only the
// game's own state — the screenshots are real renders of this code.

import { GOAL_Y, LEFT_LINE, PITCH, RIGHT_LINE } from './config.js';
import { kickoff } from './match.js';

/**
 * Arrange a scene. Called once at boot when the URL carries ?shot=.
 * The match underneath keeps running, so the frame is a real moment
 * of play, not a still image.
 */
export function applyShot(world, name) {
  const players = world.players;
  const ball = world.ball;
  const home = (slot) => players[slot];
  const away = (slot) => players[5 + slot];

  if (name === 'start') {
    // Kickoff: both teams in formation, ball on the centre spot, 0–0.
    world.phase = 'play';
    world.score = [0, 0];
    world.clock = 120;
    kickoff(world, 0);
    // Hold the kickoff pose: players stay in formation for the cover shot.
    world.kickoffTimer = 5;
    return;
  }

  if (name === 'play') {
    // Mid-match action: 1–0, the home forward driving at goal with a
    // defender closing in and the keeper set.
    world.phase = 'play';
    world.score = [1, 0];
    world.clock = 72;
    world.stats.shots = [4, 2];
    world.stats.passes = [9, 7];
    kickoff(world, 1);
    world.kickoffTimer = 0;
    world.carrier = home(4);
    ball.free = false;
    home(4).x = 690;
    home(4).y = 330;
    home(4).faceX = 1;
    home(4).faceY = 0.2;
    ball.x = home(4).x + 20;
    ball.y = home(4).y + 4;
    away(1).x = 720;
    away(1).y = 300;
    away(3).x = 640;
    away(3).y = 420;
    home(3).x = 560;
    home(3).y = 470;
    away(0).x = RIGHT_LINE - 40;
    away(0).y = GOAL_Y - 20;
    world.controlled = home(4);
    return;
  }

  if (name === 'goal') {
    // The moment after a goal: ball in the net, banner up, crowd roaring.
    world.phase = 'goal';
    world.score = [2, 1];
    world.clock = 38;
    world.stats.shots = [7, 5];
    world.stats.passes = [14, 11];
    world.goalTimer = 2.4;
    world.goalInfo = { team: 0, scorer: 'Flint' };
    world.crowd = 1;
    ball.free = true;
    ball.x = RIGHT_LINE + 14;
    ball.y = GOAL_Y + 8;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    home(4).x = RIGHT_LINE - 130;
    home(4).y = GOAL_Y - 40;
    home(3).x = RIGHT_LINE - 200;
    home(3).y = GOAL_Y + 70;
    away(0).x = RIGHT_LINE - 34;
    away(0).y = GOAL_Y + 30;
    away(1).x = RIGHT_LINE - 150;
    away(1).y = GOAL_Y - 90;
    // Confetti, as the match spawns it on a real goal.
    for (let i = 0; i < 70; i++) {
      world.particles.push({
        x: RIGHT_LINE + (Math.random() - 0.5) * 120,
        y: GOAL_Y + (Math.random() - 0.5) * 220,
        vx: (Math.random() - 0.5) * 200 - 80,
        vy: -Math.random() * 200 - 30,
        life: 1.2 + Math.random() * 0.8,
        color: ['#e8491d', '#ffd23f', '#ffffff'][i % 3],
        size: 3 + Math.random() * 4,
      });
    }
    return;
  }

  if (name === 'end') {
    // Full time: the final whistle has gone, 2–1 to the Foxes.
    world.phase = 'fulltime';
    world.score = [2, 1];
    world.clock = 0;
    world.stats.shots = [9, 6];
    world.stats.passes = [18, 15];
    ball.free = true;
    ball.x = PITCH.x + PITCH.w / 2;
    ball.y = GOAL_Y;
    return;
  }

  void LEFT_LINE;
}
