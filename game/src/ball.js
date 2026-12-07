// The ball: position, height, spin of play. One job: move the ball,
// bounce it off the boards, and know when it crosses a goal line.

import { BALL_R, CROSSBAR_Z, GOAL_BOTTOM, GOAL_TOP, LEFT_LINE, PITCH, RIGHT_LINE, TUNING } from './config.js';

export class Ball {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.z = 0; // height above the grass; shots rise
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.free = true; // true while loose; false while a player dribbles it
    this.lastTouch = -1; // team id of the last player to touch it
    this.shot = false; // true when the ball was shot, not passed
    this.noPickupFor = null; // the kicker may not trap his own kick at once
    this.noPickupTimer = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  /** A driven kick toward a point: power 0..1 sets speed and loft. */
  kickToward(tx, ty, power, loft = 1, kicker = null) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = TUNING.shotSpeed + power * TUNING.shotPower;
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    this.vz = (TUNING.shotLoft + power * TUNING.shotLoftPower) * loft;
    this.free = true;
    this.shot = true;
    this.noPickupFor = kicker;
    this.noPickupTimer = 0.5;
  }

  /** A flat ground pass toward a point, no loft. */
  passToward(tx, ty, speed = TUNING.passSpeed, kicker = null) {
    this.kickToward(tx, ty, 0, 0);
    const d = Math.hypot(tx - this.x, ty - this.y) || 1;
    this.vx = ((tx - this.x) / d) * speed;
    this.vy = ((ty - this.y) / d) * speed;
    this.vz = 0;
    this.shot = false;
    this.noPickupFor = kicker;
    this.noPickupTimer = 0.5;
  }

  update(dt) {
    if (this.noPickupTimer > 0) this.noPickupTimer -= dt;
    if (!this.free) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: gravity pulls a lofted ball back to the grass.
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= TUNING.gravity * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = -this.vz * TUNING.ballBounce;
        if (Math.abs(this.vz) < 24) this.vz = 0;
      }
    }
    // Ground friction slows a rolling ball.
    const damp = Math.exp(-TUNING.ballFriction * dt);
    this.vx *= damp;
    this.vy *= damp;
    if (this.speed < 4) {
      this.vx = 0;
      this.vy = 0;
    }
    // Boards keep the ball in play, except inside a goal mouth.
    const inMouth = this.y > GOAL_TOP && this.y < GOAL_BOTTOM;
    if (this.x < LEFT_LINE + BALL_R) {
      if (inMouth && this.z < CROSSBAR_Z) {
        // It is in the goal; leave x alone so the goal check sees it.
      } else {
        this.x = LEFT_LINE + BALL_R;
        this.vx = Math.abs(this.vx) * 0.55;
      }
    }
    if (this.x > RIGHT_LINE - BALL_R) {
      if (inMouth && this.z < CROSSBAR_Z) {
        // In the goal.
      } else {
        this.x = RIGHT_LINE - BALL_R;
        this.vx = -Math.abs(this.vx) * 0.55;
      }
    }
    if (this.y < PITCH.y + BALL_R) {
      this.y = PITCH.y + BALL_R;
      this.vy = Math.abs(this.vy) * 0.55;
    }
    if (this.y > PITCH.y + PITCH.h - BALL_R) {
      this.y = PITCH.y + PITCH.h - BALL_R;
      this.vy = -Math.abs(this.vy) * 0.55;
    }
  }

  /**
   * Which goal, if any, the ball has crossed: 0 means the left goal (team 1
   * scores there), 1 means the right goal (team 0 scores there). A ball over
   * the crossbar does not count.
   */
  goalScored() {
    const inMouth = this.y > GOAL_TOP && this.y < GOAL_BOTTOM;
    if (!inMouth || this.z >= CROSSBAR_Z) return -1;
    if (this.x < LEFT_LINE - 4) return 1; // into the left goal: away scores
    if (this.x > RIGHT_LINE + 4) return 0; // into the right goal: home scores
    return -1;
  }
}
