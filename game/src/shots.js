// EMBER CLASH — screenshot states.
// One job: the four ?shot= states the cover and gallery images are taken
// from. Each one sets exact positions, HP, poses and effects, then freezes
// the simulation so the frame is identical on every render.

import { CFG } from './config.js';
import { spawnProjectile } from './moves.js';

function setFighter(f, patch) {
  Object.assign(f, patch);
  f.stateT = patch.stateT ?? 0;
  f.moveT = patch.moveT ?? 0;
}

function sparkAt(g, x, y, colour, big) {
  for (let i = 0; i < (big ? 10 : 6); i++) {
    const a = (i / (big ? 10 : 6)) * Math.PI * 2;
    g.sparks.push({
      x: x + Math.cos(a) * 10, y: y + Math.sin(a) * 10,
      vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5,
      rot: a, size: big ? 12 : 8, colour, life: 16, maxLife: 20,
    });
  }
}

// shot=start — the title screen: both fighters posed, names and controls.
function shotStart(g) {
  g.state = 'title';
  g.t = 0.6;
  g.p1.x = 330; g.p2.x = 950;
  g.p1.y = CFG.GROUND_Y; g.p2.y = CFG.GROUND_Y;
  g.p1.state = 'idle'; g.p2.state = 'idle';
  g.p1.facing = 1; g.p2.facing = -1;
  g.p1.hp = 100; g.p2.hp = 100;
}

// shot=fight — mid-fight: Ember lands a jab on Tempest, big spark, bars
// partly drained, timer at 42, first round.
function shotFight(g) {
  g.state = 'fight';
  g.round = 1;
  g.timer = 42;
  g.p1.hp = 72; g.p2.hp = 58;
  g.p1.x = 560; g.p2.x = 668;
  g.p1.y = CFG.GROUND_Y; g.p2.y = CFG.GROUND_Y;
  g.p1.facing = 1; g.p2.facing = -1;
  setFighter(g.p1, { state: 'attack', moveKey: 'jab', moveT: 5, stateT: 5, flashT: 0 });
  setFighter(g.p2, { state: 'hit', stateT: 3, flashT: 5 });
  g.t = 0.6;
  sparkAt(g, 640, 470, '#ffd23e', true);
  g.numbers.push({ x: 640, y: 420, text: '-6', colour: '#ffffff', big: false, life: 42, maxLife: 42 });
}

// shot=winner — the round is over: Tempest down at 0 HP, huge K.O. banner,
// Ember in a victory pose.
function shotWinner(g) {
  g.state = 'roundEnd';
  g.stateT = 20;
  g.round = 1;
  g.timer = 12;
  g.p1.hp = 64; g.p2.hp = 0;
  g.p1.roundsWon = 1; g.p2.roundsWon = 0;
  g.p1.x = 700; g.p2.x = 880;
  g.p1.y = CFG.GROUND_Y; g.p2.y = CFG.GROUND_Y;
  g.p1.facing = 1; g.p2.facing = -1;
  setFighter(g.p1, { state: 'win', stateT: 20, flashT: 0 });
  setFighter(g.p2, { state: 'ko', stateT: 20, flashT: 0 });
  g.t = 0.6;
  g.banner = { text: 'K.O.', sub: 'EMBER WINS THE ROUND', colour: '#ff3b1f', t: 0 };
  sparkAt(g, 880, 560, '#ffd23e', true);
}

// shot=moves — the special in flight: Ember's fireball crossing the screen
// while Tempest blocks, Ember still in recovery.
function shotMoves(g) {
  g.state = 'fight';
  g.round = 2;
  g.timer = 51;
  g.p1.hp = 88; g.p2.hp = 90;
  g.p1.roundsWon = 1; g.p2.roundsWon = 0;
  g.p1.x = 420; g.p2.x = 920;
  g.p1.y = CFG.GROUND_Y; g.p2.y = CFG.GROUND_Y;
  g.p1.facing = 1; g.p2.facing = -1;
  setFighter(g.p1, { state: 'attack', moveKey: 'special', moveT: 26, stateT: 26, flashT: 0 });
  setFighter(g.p2, { state: 'block', stateT: 10, blocking: true, flashT: 0 });
  const pr = spawnProjectile(g.p1);
  pr.x = 700; // mid-flight, range visible between the fighters
  g.projectiles = [pr];
  g.t = 0.6;
}

const SHOTS = { start: shotStart, fight: shotFight, winner: shotWinner, moves: shotMoves };

// Apply a ?shot= state and freeze the game: the loop renders this exact
// frame on every animation frame, so a screenshot is stable and repeatable.
// Returns true when a shot was applied.
export function applyShot(g, name) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(g);
  g.frozen = true;
  g.hitstop = 0;
  g.shake = 0;
  return true;
}
