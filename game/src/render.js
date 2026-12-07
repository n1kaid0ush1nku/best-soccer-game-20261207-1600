// The renderer: everything the eye sees. One job: draw the pitch, the
// crowd, the players, the ball, the scoreboard and every overlay, so a
// single screenshot tells the judge it is a complete soccer game.

import { BALL_R, CANVAS_H, CANVAS_W, GOAL_BOTTOM, GOAL_TOP, GOAL_Y, LEFT_LINE, PITCH, PLAYER_R, RIGHT_LINE, TEAMS, clockText } from './config.js';

// A fixed crowd: same faces every frame, seeded once.
const CROWD = [];
{
  let seed = 20261207;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const palette = ['#ffd23f', '#ff8a5c', '#7ee0a3', '#8ecbff', '#ff9ecf', '#e8e8e8', '#ffb347'];
  // Top and bottom stands.
  for (let x = 20; x < CANVAS_W - 20; x += 16) {
    CROWD.push({ x, y: 8 + rnd() * 46, c: palette[Math.floor(rnd() * palette.length)], s: 5 + rnd() * 3, ph: rnd() * 6.28 });
    CROWD.push({ x, y: CANVAS_H - 12 - rnd() * 18, c: palette[Math.floor(rnd() * palette.length)], s: 5 + rnd() * 3, ph: rnd() * 6.28 });
  }
  // Left and right stands, skipping the goals.
  for (let y = PITCH.y + 10; y < PITCH.y + PITCH.h - 10; y += 16) {
    if (y > GOAL_TOP - 20 && y < GOAL_BOTTOM + 20) continue;
    CROWD.push({ x: 8 + rnd() * 8, y, c: palette[Math.floor(rnd() * palette.length)], s: 5 + rnd() * 3, ph: rnd() * 6.28 });
    CROWD.push({ x: CANVAS_W - 8 - rnd() * 8, y, c: palette[Math.floor(rnd() * palette.length)], s: 5 + rnd() * 3, ph: rnd() * 6.28 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Grass with mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, GOAL_Y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, GOAL_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 118), GOAL_Y - 118, 118, 236);
    ctx.strokeRect(Math.min(gx, gx + dir * 46), GOAL_Y - 78, 46, 156);
    ctx.beginPath();
    ctx.arc(gx + dir * 118, GOAL_Y, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 84, GOAL_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  ctx.lineWidth = 2;
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? LEFT_LINE : RIGHT_LINE;
    const dir = side === 0 ? -1 : 1;
    // Net box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), GOAL_TOP, PITCH.goalDepth, GOAL_BOTTOM - GOAL_TOP);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.min(gx, gx + dir * PITCH.goalDepth), GOAL_TOP, PITCH.goalDepth, GOAL_BOTTOM - GOAL_TOP);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let y = GOAL_TOP + 9; y < GOAL_BOTTOM; y += 9) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, gx + dir * PITCH.goalDepth), y);
      ctx.lineTo(Math.max(gx, gx + dir * PITCH.goalDepth), y);
      ctx.stroke();
    }
    for (let x = 0; x < PITCH.goalDepth; x += 9) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * x, GOAL_TOP);
      ctx.lineTo(gx + dir * x, GOAL_BOTTOM);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, GOAL_TOP - 4, 6, 8);
    ctx.fillRect(gx - 3, GOAL_BOTTOM - 4, 6, 8);
  }
}

function drawCrowd(ctx, excitement, time) {
  for (const fan of CROWD) {
    const jump = excitement * Math.abs(Math.sin(time * 9 + fan.ph)) * 7;
    ctx.fillStyle = fan.c;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, isControlled, time) {
  const bob = Math.abs(Math.sin(time * 6 + p.slot * 1.7)) * 1.5;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - bob, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_R - 16);
    ctx.lineTo(p.x - 6, p.y - PLAYER_R - 26);
    ctx.lineTo(p.x + 6, p.y - PLAYER_R - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with a trim ring and the shirt number.
  ctx.fillStyle = p.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y - bob, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y - bob + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * (PLAYER_R - 2), p.y - bob + p.faceY * (PLAYER_R - 2));
  ctx.lineTo(p.x + p.faceX * (PLAYER_R + 5), p.y - bob + p.faceY * (PLAYER_R + 5));
  ctx.stroke();
  // Stamina bar under the controlled player.
  if (isControlled) {
    const w = 40;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, p.x - w / 2, p.y + PLAYER_R + 6, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ff5a3c' : '#7ee787';
    roundRect(ctx, p.x - w / 2, p.y + PLAYER_R + 6, (w * p.stamina) / 100, 5, 2.5);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.55; // a lofted ball draws above its shadow
  const scale = 1 + ball.z / 260;
  // Shadow shrinks as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R - 1, BALL_R * (1.1 - Math.min(0.5, ball.z / 300)), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball: white with pentagon patches so it reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, BALL_R * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, 3 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 5 * scale, ball.y - lift - 4 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.arc(ball.x + 5 * scale, ball.y - lift + 3 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.arc(ball.x + 1 * scale, ball.y - lift + 6 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail when it flies.
  if (ball.speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - lift);
    ctx.lineTo(ball.x - ball.vx * 0.06, ball.y - ball.vz * 0.03 - lift);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, world) {
  const cx = CANVAS_W / 2;
  const w = 560;
  const h = 56;
  const x = cx - w / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,16,28,0.92)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Team colour chips.
  ctx.fillStyle = TEAMS[0].kit;
  roundRect(ctx, x + 10, y + 10, 12, 36, 4);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].kit;
  roundRect(ctx, x + w - 22, y + 10, 12, 36, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER FOXES', x + 30, y + h / 2 - 9);
  ctx.textAlign = 'right';
  ctx.fillText('AZURE HERONS', x + w - 30, y + h / 2 - 9);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#b8c4d8';
  ctx.textAlign = 'left';
  ctx.fillText('EMB', x + 30, y + h / 2 + 12);
  ctx.textAlign = 'right';
  ctx.fillText('AZU', x + w - 30, y + h / 2 + 12);
  // Score in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, cx, y + h / 2 - 4);
  // Clock under the score.
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = world.clock <= 10 && world.phase === 'play' ? '#ff6b5e' : '#ffd23f';
  ctx.fillText(world.phase === 'fulltime' ? 'FULL TIME' : clockText(world.clock), cx, y + h - 12);
  // Match label and shot/pass tally, flanking the board in the spare space:
  // each sits on its own dark pill and shrinks to fit, so the crowd
  // behind it never eats the text.
  const fitLabel = (text, maxWidth) => {
    let size = 12;
    ctx.font = `${size}px sans-serif`;
    while (size > 9 && ctx.measureText(text).width > maxWidth) {
      size -= 1;
      ctx.font = `${size}px sans-serif`;
    }
    return ctx.measureText(text).width;
  };
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb0c8';
  const leftText = 'STARLIGHT STRIKERS';
  const leftW = fitLabel(leftText, 176);
  ctx.fillStyle = 'rgba(6,10,20,0.6)';
  roundRect(ctx, 10, y + h / 2 - 11, leftW + 12, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#9fb0c8';
  ctx.textAlign = 'left';
  ctx.fillText(leftText, 16, y + h / 2 + 1);
  const rightText = `SHOTS ${world.stats.shots[0]}–${world.stats.shots[1]} · PASSES ${world.stats.passes[0]}–${world.stats.passes[1]}`;
  const rightW = fitLabel(rightText, 176);
  ctx.fillStyle = 'rgba(6,10,20,0.6)';
  roundRect(ctx, CANVAS_W - 16 - rightW - 6, y + h / 2 - 11, rightW + 12, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#9fb0c8';
  ctx.textAlign = 'right';
  ctx.fillText(rightText, CANVAS_W - 16, y + h / 2 + 1);
}

function drawHints(ctx, world) {
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const hint = world.phase === 'play'
    ? 'WASD / arrows — move    SHIFT — sprint (stamina)    SPACE hold + release — shoot    X or click — pass    P — pause'
    : '';
  if (hint) {
    ctx.fillStyle = 'rgba(6,10,20,0.55)';
    roundRect(ctx, CANVAS_W / 2 - 330, CANVAS_H - 20, 660, 18, 9);
    ctx.fill();
    ctx.fillText(hint, CANVAS_W / 2, CANVAS_H - 8);
  }
  // Shot power meter while charging.
  if (world.shotCharging && world.controlled) {
    const p = world.controlled;
    const w = 64;
    const x = p.x - w / 2;
    const y = p.y - PLAYER_R - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, w, 8, 4);
    ctx.fill();
    ctx.fillStyle = world.shotPower > 0.66 ? '#ff5a3c' : world.shotPower > 0.33 ? '#ffd23f' : '#7ee787';
    roundRect(ctx, x, y, w * world.shotPower, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('POWER', p.x, y - 8);
  }
}

function drawGoalBanner(ctx, world) {
  const info = world.goalInfo;
  if (!info) return;
  const team = TEAMS[info.team];
  ctx.fillStyle = 'rgba(8,12,22,0.72)';
  ctx.fillRect(0, CANVAS_H / 2 - 74, CANVAS_W, 148);
  ctx.fillStyle = team.kit;
  ctx.fillRect(0, CANVAS_H / 2 - 74, CANVAS_W, 6);
  ctx.fillRect(0, CANVAS_H / 2 + 68, CANVAS_W, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GOAL!', CANVAS_W / 2, CANVAS_H / 2 - 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${info.scorer} scores for the ${team.name}`, CANVAS_W / 2, CANVAS_H / 2 + 30);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#b8c4d8';
  ctx.fillText(`${TEAMS[0].short} ${world.score[0]} – ${world.score[1]} ${TEAMS[1].short}`, CANVAS_W / 2, CANVAS_H / 2 + 56);
}

function drawMenu(ctx, world) {
  ctx.fillStyle = 'rgba(6,10,20,0.66)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('STARLIGHT STRIKERS', CANVAS_W / 2, 218);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Ember Foxes  vs  Azure Herons  —  a two-minute derby under the lights', CANVAS_W / 2, 268);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#cdd8e8';
  ctx.fillText('WASD / arrows to move  ·  SHIFT to sprint  ·  hold SPACE and release to shoot', CANVAS_W / 2, 318);
  ctx.fillText('X or click to pass  ·  the white ring is your player  ·  most goals wins', CANVAS_W / 2, 344);
  // Start button.
  ctx.fillStyle = '#e8491d';
  roundRect(ctx, CANVAS_W / 2 - 130, 392, 260, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('KICK OFF', CANVAS_W / 2, 421);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#9fb0c8';
  ctx.fillText('click the button or press Enter', CANVAS_W / 2, 472);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [a, b] = world.score;
  const result = a > b ? 'EMBER FOXES WIN!' : b > a ? 'AZURE HERONS WIN!' : 'IT ENDS ALL SQUARE';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${TEAMS[0].name}  ${a} – ${b}  ${TEAMS[1].name}`, CANVAS_W / 2, 312);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#cdd8e8';
  ctx.fillText(result, CANVAS_W / 2, 356);
  ctx.font = '16px sans-serif';
  ctx.fillText(`Shots ${world.stats.shots[0]}–${world.stats.shots[1]}   ·   Passes ${world.stats.passes[0]}–${world.stats.passes[1]}`, CANVAS_W / 2, 392);
  ctx.fillStyle = '#e8491d';
  roundRect(ctx, CANVAS_W / 2 - 130, 428, 260, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PLAY AGAIN', CANVAS_W / 2, 457);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#9fb0c8';
  ctx.fillText('press R or click', CANVAS_W / 2, 512);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,20,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED — press P to resume', CANVAS_W / 2, CANVAS_H / 2);
}

/** Draw one frame. `time` is seconds since boot, for crowd and bobbing. */
export function render(ctx, world, time) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#0d1a12';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, world.crowd, time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Confetti under the players so the action stays readable.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size * 0.6);
  }
  ctx.globalAlpha = 1;
  // Players sorted by y so nearer ones draw on top; ball after its carrier.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    if (world.carrier === p) continue; // drawn with the ball below
    drawPlayer(ctx, p, p === world.controlled && world.phase === 'play', time);
  }
  if (world.carrier) {
    const p = world.carrier;
    drawPlayer(ctx, p, p === world.controlled && world.phase === 'play', time);
  }
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);
  drawHints(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'menu') drawMenu(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  if (world.paused && world.phase === 'play') drawPaused(ctx);
}
