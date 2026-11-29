// EMBER CLASH — fighter state. One job: one fighter's body, health and move state.
// A fighter is a plain object; game.js owns the rules, render.js owns the drawing.
import { FIGHTERS, GROUND_Y, MAX_HP } from './config.js';

export function makeFighter(id, x, facing) {
  const def = FIGHTERS[id];
  return {
    id,
    def,
    name: def.name,
    x, // centre x
    y: GROUND_Y, // feet y
    vx: 0,
    vy: 0,
    facing, // 1 = faces right, -1 = faces left
    hp: MAX_HP,
    wins: 0,
    onGround: true,
    crouching: false,
    blocking: false,
    state: 'idle', // idle | walk | jump | crouch | attack | hit | blockstun | ko
    stateT: 0, // frames in current state
    attack: null, // MOVES entry while attacking
    attackT: 0, // frames into the current attack
    attackHit: false, // this attack already connected once
    projCooldown: 0,
    walkPhase: 0,
    flash: 0, // white hit-flash frames
  };
}

export function resetFighterForRound(f, x, facing) {
  f.x = x;
  f.y = GROUND_Y;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = MAX_HP;
  f.onGround = true;
  f.crouching = false;
  f.blocking = false;
  f.state = 'idle';
  f.stateT = 0;
  f.attack = null;
  f.attackT = 0;
  f.attackHit = false;
  f.projCooldown = 0;
  f.flash = 0;
}

export function fighterHeight(f) {
  if (f.state === 'ko') return 46;
  if (f.crouching || f.state === 'crouch') return Math.round(f.def.height * 0.62);
  return f.def.height;
}

export function fighterWidth(f) {
  return f.def.width;
}

// Where an attack's hitbox reaches: [x0, x1, yTop, yBottom] in stage space.
export function attackHitbox(f) {
  const m = f.attack;
  if (!m) return null;
  const dir = f.facing;
  const chestY = f.y - fighterHeight(f) * 0.62;
  const x0 = dir === 1 ? f.x : f.x - m.range;
  const x1 = dir === 1 ? f.x + m.range : f.x;
  return { x0, x1, y0: chestY - m.height / 2, y1: chestY + m.height / 2 };
}
