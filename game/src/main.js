// EMBER CLASH — bootstrap. One job: wire canvas + input + game loop together.
import { W, H } from './config.js';
import { makeGame, update } from './game.js';
import { render } from './render.js';
import { makeInput, attachInput, endFrame } from './input.js';
import { ensureAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const game = makeGame();
const input = makeInput();
attachInput(input, canvas);
window.addEventListener('pointerdown', ensureAudio, { once: true });
window.addEventListener('keydown', ensureAudio, { once: true });

// Deterministic screenshot scenes: ?shot=title|fight|winner|moves
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  // Freeze the posed scene: render it every frame without advancing the fight.
  applyShot(game, shot);
  const draw = () => { render(ctx, game, game.t); requestAnimationFrame(draw); };
  draw();
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(100, now - last);
    last = now;
    update(game, input, dt);
    render(ctx, game, game.t);
    endFrame(input);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// Exposed for headless play-tests: window.__game lets a test drive keys and read HP.
window.__game = game;
window.__input = input;
