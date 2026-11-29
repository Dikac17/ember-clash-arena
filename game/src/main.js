// EMBER CLASH — boot and main loop.
// One job: wire the canvas, input, audio and game together, run the
// 60 fps loop, and honour ?shot= for deterministic screenshots.

import { CFG } from './config.js';
import { createGame, update, render } from './game.js';
import { createInput, attachInput, pumpInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
const game = createGame(canvas, ctx, input, audio);
window.__game = game; // debug hook: lets automated checks read state/hp

// Screenshot mode: ?shot=start|fight|winner|moves freezes one exact frame.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) applyShot(game, shot);

let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  if (game.frozen) {
    // Same frame, every time: deterministic for screenshots.
    render(game);
    return;
  }
  acc += Math.min(now - last, 100);
  last = now;
  while (acc >= STEP) {
    acc -= STEP;
    game.t += STEP / 1000;
    pumpInput(input);
    update(game);
  }
  render(game);
}

requestAnimationFrame(frame);
