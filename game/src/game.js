// EMBER CLASH — game state machine.
// One job: the fight itself — states (title / intro / fight / round end /
// match end), the round timer, hit-stop, screen shake, KO slow-mo, sparks
// and damage numbers. Drawing lives in render.js, moves in moves.js.

import { CFG, clamp } from './config.js';
import { makeFighter } from './fighters.js';
import {
  startMove, tryHit, spawnProjectile, updateProjectile,
  projectileDue, moveLength, separate,
} from './moves.js';
import {
  P1_KEYS, readStick, readStickP2, consumePress, consumeClick, consumeAnyKey,
} from './input.js';
import { drawStage } from './stage.js';
import {
  drawFighter, drawHUD, drawProjectiles, drawSparks, drawDamageNumbers,
  drawBanner, drawTitle,
} from './render.js';
import { sfx, unlockAudio, startMusic } from './audio.js';

export function createGame(canvas, ctx, input, audio) {
  const g = {
    canvas, ctx, input, audio,
    // title | intro | fight | roundEnd | matchEnd
    state: 'title',
    stateT: 0,
    round: 1,
    timer: CFG.ROUND_TIME,
    timerFrames: 0,
    p1: makeFighter('ember', 1, 330),
    p2: makeFighter('tempest', 2, 950),
    projectiles: [],
    sparks: [],
    numbers: [],
    hitstop: 0,
    shake: 0,
    koSlowmo: 0,
    banner: null, // {text, sub, colour, t}
    roundWinner: null,
    matchWinner: null,
    t: 0, // global animation clock (seconds)
    frozen: false, // screenshot mode: render the same frame forever
    startButton: null,
  };
  resetPositions(g);
  return g;
}

function resetPositions(g) {
  g.p1.x = 440;
  g.p2.x = 840;
  for (const f of [g.p1, g.p2]) {
    f.y = CFG.GROUND_Y;
    f.vx = 0;
    f.vy = 0;
    f.hp = f.maxHp;
    f.state = 'idle';
    f.stateT = 0;
    f.moveKey = null;
    f.flashT = 0;
    f.blocking = false;
    f.crouching = false;
    f.onGround = true;
  }
  g.p1.facing = 1;
  g.p2.facing = -1;
  g.projectiles = [];
  g.sparks = [];
  g.numbers = [];
  g.hitstop = 0;
  g.shake = 0;
  g.koSlowmo = 0;
  g.banner = null;
  g.roundWinner = null;
  g.timer = CFG.ROUND_TIME;
  g.timerFrames = 0;
}

function startRound(g) {
  resetPositions(g);
  g.state = 'intro';
  g.stateT = 0;
  g.banner = { text: `ROUND ${g.round}`, sub: 'FIGHT!', colour: '#ffb347', t: 0 };
}

function startMatch(g) {
  g.p1.roundsWon = 0;
  g.p2.roundsWon = 0;
  g.round = 1;
  g.matchWinner = null;
  startRound(g);
}

function endRound(g, winner, reason) {
  g.roundWinner = winner;
  winner.roundsWon += 1;
  const loser = winner === g.p1 ? g.p2 : g.p1;
  loser.state = 'ko';
  loser.stateT = 0;
  loser.hp = 0;
  winner.state = 'win';
  winner.stateT = 0;
  g.state = 'roundEnd';
  g.stateT = 0;
  g.koSlowmo = CFG.KO_SLOWMO_FRAMES;
  g.shake = CFG.SHAKE_MAX;
  sfx.ko(g.audio);
  if (reason === 'ko') {
    g.banner = { text: 'K.O.', sub: `${winner.name} WINS THE ROUND`, colour: '#ff3b1f', t: 0 };
  } else {
    g.banner = { text: 'TIME UP', sub: `${winner.name} WINS THE ROUND`, colour: '#ffb347', t: 0 };
  }
}

function endMatch(g) {
  g.matchWinner = g.p1.roundsWon >= CFG.ROUNDS_TO_WIN ? g.p1 : g.p2;
  g.state = 'matchEnd';
  g.stateT = 0;
  g.banner = { text: `${g.matchWinner.name} WINS!`, sub: 'CHAMPION OF THE ROOFTOP', colour: '#ffb347', t: 0 };
}

function addSpark(g, x, y, colour, big) {
  const n = big ? 10 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
    g.sparks.push({
      x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8,
      vx: Math.cos(a) * (2 + Math.random() * 3),
      vy: Math.sin(a) * (2 + Math.random() * 3),
      rot: Math.random() * Math.PI,
      size: big ? 9 + Math.random() * 6 : 6 + Math.random() * 4,
      colour, life: 14 + Math.random() * 6, maxLife: 20,
    });
  }
}

function addNumber(g, x, y, text, colour, big) {
  g.numbers.push({ x, y, text, colour, big: !!big, life: 42, maxLife: 42 });
}

function applyHit(g, attacker, defender, report) {
  const big = report.move.key === 'heavy' || report.move.key === 'special';
  if (report.kind === 'block') {
    addSpark(g, report.x, report.y, '#9fd8ff', false);
    g.hitstop = CFG.HITSTOP_BLOCK;
    g.shake = Math.max(g.shake, 3);
    sfx.block(g.audio);
    if (report.damage > 0) addNumber(g, report.x, report.y - 30, `-${report.damage}`, '#9fd8ff', false);
    return;
  }
  addSpark(g, report.x, report.y, report.move.key === 'special' ? '#7fd4ff' : '#ffd23e', big);
  addNumber(g, report.x, report.y - 34, `-${report.damage}`, '#ffffff', big);
  g.hitstop = report.move.hitstop;
  g.shake = Math.max(g.shake, big ? CFG.SHAKE_MAX : 5);
  if (big) sfx.heavy(g.audio); else sfx.hit(g.audio);
  if (defender.hp <= 0) endRound(g, attacker, 'ko');
}

// --- per-fighter update ----------------------------------------------------

function updateFighter(g, f, foe, stick) {
  f.stateT += 1;
  if (f.flashT > 0) f.flashT -= 1;

  // Face the opponent whenever free to act.
  if (f.state !== 'attack' && f.state !== 'hit' && f.state !== 'ko') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  if (f.state === 'ko' || f.state === 'win') {
    f.vx *= 0.9;
    f.x = clamp(f.x + f.vx, CFG.ARENA_LEFT, CFG.ARENA_RIGHT);
    return;
  }

  if (f.state === 'hit') {
    f.x = clamp(f.x + f.vx, CFG.ARENA_LEFT, CFG.ARENA_RIGHT);
    f.vx *= 0.85;
    if (f.stateT > 14) { f.state = 'idle'; f.stateT = 0; }
    return;
  }

  if (f.state === 'attack') {
    f.moveT += 1;
    if (projectileDue(f)) {
      g.projectiles.push(spawnProjectile(f));
      sfx.fireball(g.audio);
    }
    if (f.moveT >= moveLength(f)) {
      f.state = 'idle';
      f.stateT = 0;
      f.moveKey = null;
    }
    return;
  }

  // Blocking: hold away from the opponent while standing on the ground.
  f.blocking = stick.back && f.onGround && !stick.crouch;
  f.crouching = stick.crouch && f.onGround;
  f.state = f.blocking ? 'block' : f.crouching ? 'crouch' : 'idle';

  if (stick.jump && f.onGround) {
    f.vy = f.def.jumpVy;
    f.onGround = false;
    f.state = 'jump';
    sfx.jump(g.audio);
  }

  if (f.onGround) {
    if (stick.toward && !f.blocking) {
      f.vx = f.facing * f.def.walkSpeed;
      f.state = 'walk';
      f.walkPhase += 0.22;
    } else if (stick.back && !f.blocking) {
      f.vx = -f.facing * f.def.walkSpeed * 0.7;
      f.state = 'walk';
      f.walkPhase += 0.18;
    } else {
      f.vx *= CFG.FRICTION;
      if (Math.abs(f.vx) < 0.1) f.vx = 0;
    }
  } else {
    f.state = 'jump';
    if (stick.toward) f.vx = f.facing * CFG.AIR_DRIFT;
    else if (stick.back) f.vx = -f.facing * CFG.AIR_DRIFT;
  }

  // Attacks (grounded only; a buffered press still lands thanks to input.js).
  if (f.onGround && !f.blocking) {
    if (stick.jab && startMove(f, 'jab')) sfx.whoosh(g.audio);
    else if (stick.heavy && startMove(f, 'heavy')) sfx.whoosh(g.audio);
    else if (stick.special && startMove(f, 'special')) sfx.whoosh(g.audio);
  }

  // Gravity + floor.
  f.vy += CFG.GRAVITY;
  f.y += f.vy;
  f.x = clamp(f.x + f.vx, CFG.ARENA_LEFT, CFG.ARENA_RIGHT);
  if (f.y >= CFG.GROUND_Y) {
    f.y = CFG.GROUND_Y;
    f.vy = 0;
    f.onGround = true;
    if (f.state === 'jump') f.state = 'idle';
  } else {
    f.onGround = false;
  }
}

// --- main update -----------------------------------------------------------

export function update(g) {
  const { input } = g;
  g.stateT += 1;
  if (g.banner) g.banner.t += 1;

  switch (g.state) {
    case 'title': {
      // Idle poses on the stage, facing each other.
      g.p1.x = 330; g.p2.x = 950;
      g.p1.y = CFG.GROUND_Y; g.p2.y = CFG.GROUND_Y;
      g.p1.state = 'idle'; g.p2.state = 'idle';
      g.p1.facing = 1; g.p2.facing = -1;
      const click = consumeClick(input);
      const startPressed = consumePress(input, 'Enter', 'Space')
        || (click && g.startButton
          && click.x >= g.startButton.x && click.x <= g.startButton.x + g.startButton.w
          && click.y >= g.startButton.y && click.y <= g.startButton.y + g.startButton.h);
      if (startPressed) {
        unlockAudio(g.audio);
        sfx.ui(g.audio);
        startMusic(g.audio);
        startMatch(g);
      }
      break;
    }
    case 'intro': {
      if (g.stateT === 1) sfx.round(g.audio);
      if (g.stateT > 75) {
        g.state = 'fight';
        g.stateT = 0;
        g.banner = null;
      }
      break;
    }
    case 'fight': {
      // Round timer.
      g.timerFrames += 1;
      if (g.timerFrames % 60 === 0) g.timer -= 1;
      if (g.timer <= 0) {
        const winner = g.p1.hp === g.p2.hp ? null : (g.p1.hp > g.p2.hp ? g.p1 : g.p2);
        if (winner) endRound(g, winner, 'time');
        else { g.timer = CFG.ROUND_TIME; g.timerFrames = 0; } // draw: replay the round
        break;
      }
      if (g.hitstop > 0) { g.hitstop -= 1; break; }

      const s1 = readStick(input, P1_KEYS, g.p1.facing);
      const s2 = readStickP2(input, g.p2.facing);
      updateFighter(g, g.p1, g.p2, s1);
      updateFighter(g, g.p2, g.p1, s2);
      separate(g.p1, g.p2);

      const r1 = tryHit(g.p1, g.p2);
      if (r1) applyHit(g, g.p1, g.p2, r1);
      const r2 = tryHit(g.p2, g.p1);
      if (r2) applyHit(g, g.p2, g.p1, r2);

      for (const pr of g.projectiles) {
        const rep = updateProjectile(pr, pr.owner === g.p1 ? g.p2 : g.p1);
        if (rep) applyHit(g, pr.owner, pr.owner === g.p1 ? g.p2 : g.p1, rep);
      }
      g.projectiles = g.projectiles.filter((p) => !p.dead);
      break;
    }
    case 'roundEnd': {
      if (g.koSlowmo > 0) { g.koSlowmo -= 1; break; } // freeze the KO moment
      updateFighter(g, g.p1, g.p2, { toward: false, back: false, jump: false, crouch: false, jab: false, heavy: false, special: false });
      updateFighter(g, g.p2, g.p1, { toward: false, back: false, jump: false, crouch: false, jab: false, heavy: false, special: false });
      if (g.stateT > 150) {
        if (g.p1.roundsWon >= CFG.ROUNDS_TO_WIN || g.p2.roundsWon >= CFG.ROUNDS_TO_WIN) {
          endMatch(g);
        } else {
          g.round += 1;
          startRound(g);
        }
      }
      break;
    }
    case 'matchEnd': {
      const click = consumeClick(input);
      const again = consumePress(input, 'KeyR', 'Enter', 'Space') || click;
      if (again && g.stateT > 60) {
        unlockAudio(g.audio);
        sfx.ui(g.audio);
        startMatch(g);
      }
      break;
    }
  }

  // Particles always animate (except during hit-stop freeze above).
  if (g.state !== 'fight' || g.hitstop === 0) {
    for (const s of g.sparks) {
      s.x += s.vx; s.y += s.vy; s.vy += 0.15; s.life -= 1;
    }
    g.sparks = g.sparks.filter((s) => s.life > 0);
    for (const n of g.numbers) { n.y -= 0.9; n.life -= 1; }
    g.numbers = g.numbers.filter((n) => n.life > 0);
  }
  if (g.shake > 0) g.shake *= 0.86;
  if (g.shake < 0.3) g.shake = 0;
}

// --- render ----------------------------------------------------------------

export function render(g) {
  const { ctx } = g;
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake * 2, (Math.random() - 0.5) * g.shake * 2);
  }
  drawStage(ctx, g.t);

  if (g.state === 'title') {
    drawFighter(ctx, g.p1, g.t);
    drawFighter(ctx, g.p2, g.t);
    drawTitle(ctx, g, g.t);
    ctx.restore();
    return;
  }

  drawProjectiles(ctx, g.projectiles, g.t);
  // Far fighter first so the near one overlaps correctly.
  const order = g.p1.x < g.p2.x ? [g.p1, g.p2] : [g.p2, g.p1];
  drawFighter(ctx, order[0], g.t);
  drawFighter(ctx, order[1], g.t);
  drawSparks(ctx, g.sparks);
  drawDamageNumbers(ctx, g.numbers);
  drawHUD(ctx, g);

  if (g.state === 'intro' && g.banner) {
    drawBanner(ctx, g.banner.text, g.banner.sub, g.banner.colour);
  } else if ((g.state === 'roundEnd' || g.state === 'matchEnd') && g.banner) {
    // KO flash behind the banner.
    if (g.stateT < 12) {
      ctx.fillStyle = `rgba(255,240,200,${0.5 - g.stateT * 0.04})`;
      ctx.fillRect(-20, -20, CFG.W + 40, CFG.H + 40);
    }
    drawBanner(ctx, g.banner.text, g.banner.sub, g.banner.colour);
    if (g.state === 'matchEnd') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px Arial, sans-serif';
      ctx.fillText('PRESS R OR CLICK FOR A REMATCH', CFG.W / 2, CFG.H / 2 + 104);
    }
  }
  ctx.restore();
}
