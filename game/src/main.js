// Starlight Strikers — boot and game loop.
// One job: wire the canvas, the input, the sound and the match together
// and run the frame loop. All rules live in match.js, all drawing in
// render.js.

import { CANVAS_H, CANVAS_W } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { createWorld, startMatch, updateWorld } from './match.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sounds = new SoundBank();
const world = createWorld();
world.sounds = sounds;

// Exposed for play-testing and screenshots: window.__game lets a test
// harness read the score, clock and phase without touching the page.
window.__game = world;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(world, shot);
  // Staged scenes render at once so a screenshot catches the moment.
  render(ctx, world, 1.2);
} else if (params.get('autoplay') === '1') {
  // Demo mode: the match runs itself, handy for a quick look.
  startMatch(world);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Menu and end-screen clicks.
canvas.addEventListener('mousedown', () => {
  sounds.ensure();
  if (world.phase === 'menu') {
    sounds.click();
    startMatch(world);
  }
});

let last = performance.now();
let time = 0;

function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
  last = now;
  time += dt;
  // updateWorld runs even while paused: it handles the P key that
  // unpauses, and otherwise returns early without advancing play.
  updateWorld(world, dt, input);
  render(ctx, world, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
