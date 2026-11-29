// EMBER CLASH — game logic. One job: the loop, physics, combat, rounds and timer.
// Phases: title -> intro -> fight -> roundEnd -> (intro | matchEnd) -> title/rematch.
import { GROUND_Y, FLOOR_LEFT, FLOOR_RIGHT, GRAVITY, WALK_SPEED, JUMP_VEL, MAX_HP, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import { MOVES, moveTotalFrames } from './moves.js';
import { makeFighter, resetFighterForRound, fighterHeight, fighterWidth, attackHitbox } from './fighter.js';
import { p1Actions, p2Actions } from './input.js';
import { sfx, startMusic } from './audio.js';

export function makeGame() {
  return {
    phase: 'title',
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    timerAcc: 0,
    p1: makeFighter('ember', 420, 1),
    p2: makeFighter('tempest', 860, -1),
    projectiles: [],
    sparks: [],
    damageNums: [],
    hitstop: 0,
    shake: 0,
    roundWinner: null,
    matchWinner: null,
    t: 0,
  };
}

export function startMatch(g) {
  g.p1.wins = 0;
  g.p2.wins = 0;
  g.round = 1;
  startRound(g);
}

export function startRound(g) {
  resetFighterForRound(g.p1, 420, 1);
  resetFighterForRound(g.p2, 860, -1);
  g.projectiles = [];
  g.sparks = [];
  g.damageNums = [];
  g.timer = ROUND_TIME;
  g.timerAcc = 0;
  g.hitstop = 0;
  g.shake = 0;
  g.roundWinner = null;
  g.phase = 'intro';
  g.phaseT = 0;
  sfx.round();
}

function endRound(g, winner, loser) {
  winner.wins += 1;
  g.roundWinner = winner;
  g.matchWinner = winner.wins >= ROUNDS_TO_WIN ? winner : null;
  loser.state = 'ko';
  loser.stateT = 0;
  loser.attack = null;
  g.projectiles = [];
  g.phase = g.matchWinner ? 'matchEnd' : 'roundEnd';
  g.phaseT = 0;
  g.shake = 14;
  sfx.ko();
}

function addSpark(g, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 4;
    g.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14, max: 14, size: 3 + Math.random() * 5, color });
  }
}

function addDamageNum(g, x, y, text, color) {
  g.damageNums.push({ x, y, text, color, life: 40, max: 40 });
}

function bodyBox(f) {
  const h = fighterHeight(f);
  const w = fighterWidth(f);
  return { x0: f.x - w / 2, x1: f.x + w / 2, y0: f.y - h, y1: f.y };
}

function boxesOverlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

function applyHit(g, attacker, defender, move, hx, hy) {
  const blocked = defender.blocking && defender.onGround && defender.state !== 'hit' && defender.state !== 'ko';
  if (blocked) {
    defender.hp = Math.max(0, defender.hp - move.chip);
    defender.state = 'blockstun';
    defender.stateT = 0;
    defender.attack = null;
    addSpark(g, hx, hy, '#b8f1ff', 8);
    addDamageNum(g, hx, hy - 30, `BLOCK -${move.chip}`, '#b8f1ff');
    defender.x += attacker.facing * move.pushback * 0.6;
    g.hitstop = 2;
    g.shake = Math.max(g.shake, 3);
    sfx.block();
  } else {
    defender.hp = Math.max(0, defender.hp - move.damage);
    defender.state = 'hit';
    defender.stateT = 0;
    defender.attack = null;
    defender.flash = 6;
    addSpark(g, hx, hy, attacker.def.glow, move.damage >= 13 ? 16 : 10);
    addDamageNum(g, hx, hy - 30, `-${move.damage}`, attacker.def.accent);
    defender.x += attacker.facing * move.pushback;
    g.hitstop = move.hitstop;
    g.shake = Math.max(g.shake, move.damage >= 13 ? 9 : 5);
    if (move.damage >= 13) sfx.heavyHit(); else sfx.hit();
  }
  defender.x = Math.max(FLOOR_LEFT, Math.min(FLOOR_RIGHT, defender.x));
}

function tryMeleeHit(g, attacker, defender) {
  const m = attacker.attack;
  // The projectile move has no melee hitbox: its damage comes only from the
  // travelling fireball/bolt it spawns. (Skipping it here also avoids a
  // double hit, since the move's range is the whole stage.)
  if (!m || m.key === 'projectile' || attacker.attackHit) return;
  const t = attacker.attackT;
  if (t < m.startup || t >= m.startup + m.active) return;
  const hb = attackHitbox(attacker);
  if (!hb) return;
  const bb = bodyBox(defender);
  if (defender.state === 'ko') return;
  if (boxesOverlap(hb, bb)) {
    attacker.attackHit = true;
    const hx = attacker.facing === 1 ? hb.x1 : hb.x0;
    const hy = (hb.y0 + hb.y1) / 2;
    applyHit(g, attacker, defender, m, hx, hy);
  }
}

function startAttack(f, moveKey) {
  const m = MOVES[moveKey];
  if (moveKey === 'projectile' && f.projCooldown > 0) return false;
  f.attack = m;
  f.attackT = 0;
  f.attackHit = false;
  f.state = 'attack';
  f.stateT = 0;
  return true;
}

function spawnProjectile(g, f) {
  const m = MOVES.projectile;
  const y = f.y - fighterHeight(f) * 0.62;
  g.projectiles.push({
    x: f.x + f.facing * 60,
    y,
    dir: f.facing,
    speed: m.speed,
    damage: m.damage,
    owner: f,
    color: f.def.glow,
  });
  f.projCooldown = m.cooldown;
  sfx.whoosh();
}

function stepFighter(g, f, foe, act) {
  f.stateT++;
  if (f.flash > 0) f.flash--;
  if (f.projCooldown > 0) f.projCooldown--;
  // Face the opponent when free.
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }
  if (f.state === 'hit' || f.state === 'blockstun') {
    const stun = f.state === 'hit' ? (f.attack ? 0 : 14) : 8;
    if (f.stateT >= stun) { f.state = 'idle'; f.stateT = 0; }
    return;
  }
  if (f.state === 'ko') return;
  if (f.state === 'attack') {
    const m = f.attack;
    f.attackT++;
    if (m.key === 'projectile' && f.attackT === m.startup) spawnProjectile(g, f);
    if (f.attackT >= moveTotalFrames(m)) {
      f.attack = null;
      f.state = 'idle';
      f.stateT = 0;
    }
    return;
  }
  // Blocking: hold away from the opponent while standing on the ground.
  f.blocking = !!act.block && f.onGround && !act.crouch;
  if (f.blocking) {
    f.state = 'idle';
    f.vx = 0;
    return;
  }
  f.crouching = !!act.crouch && f.onGround;
  if (act.jump && f.onGround) {
    f.vy = JUMP_VEL;
    f.onGround = false;
    f.state = 'jump';
    f.stateT = 0;
    sfx.jump();
    return;
  }
  if (!f.onGround) {
    f.state = 'jump';
    return;
  }
  if (f.crouching) { f.state = 'crouch'; f.vx = 0; return; }
  const move = (act.right ? 1 : 0) - (act.left ? 1 : 0);
  if (move !== 0) {
    f.vx = move * WALK_SPEED;
    f.state = 'walk';
    f.walkPhase += 0.25;
    // Never walk through the opponent: keep a body gap.
    const gap = fighterWidth(f) / 2 + fighterWidth(foe) / 2 + 4;
    const next = f.x + f.vx;
    if (move === 1 && foe.x > f.x && next + gap > foe.x && foe.x - f.x < gap + 40) f.vx = 0;
    if (move === -1 && foe.x < f.x && next - gap < foe.x && f.x - foe.x < gap + 40) f.vx = 0;
  } else {
    f.vx = 0;
    f.state = 'idle';
  }
  if (act.jab) { startAttack(f, 'jab'); sfx.whoosh(); return; }
  if (act.roundhouse) { startAttack(f, 'roundhouse'); sfx.whoosh(); return; }
  if (act.projectile) { startAttack(f, 'projectile'); return; }
}

function stepPhysics(f) {
  f.x += f.vx;
  if (!f.onGround) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.onGround = true; if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; } }
  }
  f.x = Math.max(FLOOR_LEFT, Math.min(FLOOR_RIGHT, f.x));
}

function stepProjectiles(g) {
  for (const p of g.projectiles) {
    p.x += p.dir * p.speed;
    const target = p.owner === g.p1 ? g.p2 : g.p1;
    if (target.state !== 'ko') {
      const bb = bodyBox(target);
      if (p.x > bb.x0 && p.x < bb.x1 && p.y > bb.y0 && p.y < bb.y1) {
        applyHit(g, p.owner, target, MOVES.projectile, p.x, p.y);
        p.dead = true;
      }
    }
    if (p.x < 0 || p.x > 1280) p.dead = true;
  }
  g.projectiles = g.projectiles.filter((p) => !p.dead);
}

function stepFx(g) {
  for (const s of g.sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.15; s.life--; }
  g.sparks = g.sparks.filter((s) => s.life > 0);
  for (const n of g.damageNums) { n.y -= 1.2; n.life--; }
  g.damageNums = g.damageNums.filter((n) => n.life > 0);
  if (g.shake > 0) g.shake = Math.max(0, g.shake - 1);
}

export function update(g, input, dt) {
  g.t++;
  g.phaseT++;
  const p1 = g.p1;
  const p2 = g.p2;
  if (g.phase === 'title') {
    if (input.pressed.has('Enter') || input.mouse.clicked) {
      startMatch(g);
      startMusic();
    }
    return;
  }
  if (g.phase === 'intro') {
    if (g.phaseT >= 70) { g.phase = 'fight'; g.phaseT = 0; }
    return;
  }
  if (g.phase === 'roundEnd') {
    if (g.phaseT >= 110) { g.round++; startRound(g); }
    return;
  }
  if (g.phase === 'matchEnd') {
    if ((input.pressed.has('Enter') || input.mouse.clicked) && g.phaseT > 30) startMatch(g);
    return;
  }
  // Fight phase.
  if (g.hitstop > 0) { g.hitstop--; stepFx(g); return; }
  g.timerAcc += dt;
  if (g.timerAcc >= 1000) {
    g.timerAcc -= 1000;
    g.timer = Math.max(0, g.timer - 1);
  }
  const a1 = p1Actions(input, p1.facing === 1);
  const a2 = p2Actions(input, p2.facing === 1);
  stepFighter(g, p1, p2, a1);
  stepFighter(g, p2, p1, a2);
  stepPhysics(p1);
  stepPhysics(p2);
  tryMeleeHit(g, p1, p2);
  tryMeleeHit(g, p2, p1);
  stepProjectiles(g);
  stepFx(g);
  // Round end checks.
  if (p1.hp <= 0 && p2.hp <= 0) endRound(g, p1.hp >= p2.hp ? p1 : p2, p1.hp >= p2.hp ? p2 : p1);
  else if (p1.hp <= 0) endRound(g, p2, p1);
  else if (p2.hp <= 0) endRound(g, p1, p2);
  else if (g.timer <= 0) {
    if (p1.hp === p2.hp) endRound(g, p1, p2); // draw goes to P1 by hp tiebreak, round still counts
    else if (p1.hp > p2.hp) endRound(g, p1, p2);
    else endRound(g, p2, p1);
  }
}
