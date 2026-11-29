// EMBER CLASH — move execution.
// One job: turn a move key into hitboxes, hits, projectiles and knockback.
// Pure functions over fighter objects; the game loop owns timing and state.

import { CFG, clamp } from './config.js';
import { hurtbox } from './fighters.js';

// Start a move. Returns false when the fighter cannot act right now.
export function startMove(f, moveKey) {
  if (!f.onGround) return false;
  if (f.state === 'attack' || f.state === 'hit' || f.state === 'ko') return false;
  const move = f.def.moves[moveKey];
  if (!move) return false;
  f.state = 'attack';
  f.stateT = 0;
  f.moveKey = moveKey;
  f.moveT = 0;
  f.moveHasHit = false;
  f.vx = 0;
  return true;
}

// Is the fighter's hitbox live on this frame? (jab / heavy only; the special
// spawns a projectile instead, handled by projectileDue below.)
export function attackHitbox(f) {
  if (f.state !== 'attack' || !f.moveKey) return null;
  const move = f.def.moves[f.moveKey];
  if (move.key === 'special') return null;
  if (f.moveT < move.startup || f.moveT >= move.startup + move.active) return null;
  const reach = move.range;
  const yTop = f.y - f.def.height + 26;
  const yBot = f.y - 34;
  const x0 = f.facing === 1 ? f.x : f.x - reach;
  return { x: x0, y: yTop, w: reach, h: yBot - yTop, move };
}

// The special's projectile spawns on exactly this frame of the move.
export function projectileDue(f) {
  if (f.state !== 'attack' || f.moveKey !== 'special') return false;
  return f.moveT === f.def.moves.special.startup;
}

// Total frames of a move, for recovery checks.
export function moveLength(f) {
  const m = f.def.moves[f.moveKey];
  return m.startup + m.active + m.recovery;
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Try to land the attacker's live hitbox on the defender.
// Returns a hit report {kind:'hit'|'block'|'whiff', damage, x, y} or null
// when there is no live hitbox this frame.
export function tryHit(attacker, defender) {
  const box = attackHitbox(attacker);
  if (!box) return null;
  if (attacker.moveHasHit) return null;
  const hb = hurtbox(defender);
  if (!overlap(box, hb)) return null;
  attacker.moveHasHit = true;
  const move = box.move;
  const hitX = defender.x - defender.facing * defender.def.width * 0.4;
  const hitY = defender.y - defender.def.height * 0.62;
  if (defender.blocking && defender.onGround) {
    defender.hp = Math.max(0, defender.hp - move.chip);
    defender.vx = defender.facing * -move.knock * 0.5;
    return { kind: 'block', damage: move.chip, x: hitX, y: hitY, move };
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.vx = defender.facing * -move.knock;
  defender.state = 'hit';
  defender.stateT = 0;
  defender.moveKey = null;
  defender.flashT = 6;
  return { kind: 'hit', damage: move.damage, x: hitX, y: hitY, move };
}

// --- Projectiles -----------------------------------------------------------

export function spawnProjectile(owner) {
  const p = owner.def.projectile;
  // Chest height: low enough to clip both fighters' hurtboxes (Ember's
  // top is 438, Tempest's is 448), high enough to read as a thrown bolt.
  return {
    owner,
    name: p.name,
    x: owner.x + owner.facing * 58,
    y: CFG.GROUND_Y - 100,
    vx: owner.facing * p.speed,
    colour: p.colour,
    core: p.core,
    radius: p.radius,
    damage: owner.def.moves.special.damage,
    knock: owner.def.moves.special.knock,
    dead: false,
    spin: 0,
  };
}

export function updateProjectile(pr, foe) {
  pr.x += pr.vx;
  pr.spin += 0.35;
  if (pr.x < CFG.ARENA_LEFT - 60 || pr.x > CFG.ARENA_RIGHT + 60) { pr.dead = true; return null; }
  const hb = hurtbox(foe);
  const hit = pr.x + pr.radius > hb.x && pr.x - pr.radius < hb.x + hb.w
    && pr.y + pr.radius > hb.y && pr.y - pr.radius < hb.y + hb.h;
  if (!hit) return null;
  pr.dead = true;
  const hitX = pr.x;
  const hitY = pr.y;
  if (foe.blocking && foe.onGround) {
    foe.hp = Math.max(0, foe.hp - 2);
    foe.vx = foe.facing * -2.5;
    return { kind: 'block', damage: 2, x: hitX, y: hitY, move: foe.def.moves.special };
  }
  foe.hp = Math.max(0, foe.hp - pr.damage);
  foe.vx = foe.facing * -pr.knock;
  foe.state = 'hit';
  foe.stateT = 0;
  foe.moveKey = null;
  foe.flashT = 6;
  return { kind: 'hit', damage: pr.damage, x: hitX, y: hitY, move: foe.def.moves.special };
}

// Push two overlapping fighters apart so they cannot stand inside each other.
export function separate(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minGap) return;
  const push = (minGap - Math.abs(dx)) / 2;
  const dir = dx === 0 ? 1 : Math.sign(dx);
  a.x = clamp(a.x - push * dir, CFG.ARENA_LEFT, CFG.ARENA_RIGHT);
  b.x = clamp(b.x + push * dir, CFG.ARENA_LEFT, CFG.ARENA_RIGHT);
}
