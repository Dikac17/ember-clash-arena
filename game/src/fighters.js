// EMBER CLASH — fighter definitions.
// One job: who the fighters are — silhouettes, stats and move tables.
// Every move has a distinct reach and recovery on purpose: jab is fast and
// short, roundhouse is long and slow, the special is a projectile with the
// longest recovery of all. Numbers come from CFG; feel comes from here.

import { CFG } from './config.js';

// Move table entry:
//   damage   hit points removed on a clean hit
//   range    how far in front of the fighter's centre the hitbox reaches
//   startup  frames before the hitbox turns on
//   active   frames the hitbox stays on
//   recovery frames after the hitbox turns off before the fighter can act
//   knock    horizontal knockback in px/frame
//   hitstop  freeze frames on a clean hit
//   chip     damage a blocking defender still takes
export const MOVE_TABLE = {
  jab: {
    key: 'jab', label: 'JAB', damage: 6, range: 78, startup: 4, active: 4,
    recovery: 9, knock: 3.2, hitstop: CFG.HITSTOP_JAB, chip: 0,
  },
  heavy: {
    key: 'heavy', label: 'ROUNDHOUSE', damage: 13, range: 128, startup: 11, active: 5,
    recovery: 19, knock: 7.5, hitstop: CFG.HITSTOP_HEAVY, chip: 1,
  },
  special: {
    key: 'special', label: 'FIREBALL', damage: 10, range: 0, startup: 15, active: 1,
    recovery: 27, knock: 5, hitstop: CFG.HITSTOP_SPECIAL, chip: 2,
  },
};

export const FIGHTER_DEFS = {
  ember: {
    key: 'ember',
    name: 'EMBER',
    title: 'Fire Brawler',
    colours: CFG.COLOURS.ember,
    // Lean, tall silhouette.
    height: 168,
    width: 62,
    crouchHeight: 108,
    walkSpeed: CFG.WALK_SPEED,
    jumpVy: CFG.JUMP_VY,
    // Ember trades a little health for speed: same HP, faster walk.
    hp: CFG.MAX_HP,
    moves: MOVE_TABLE,
    projectile: { name: 'Fireball', colour: '#ff8c1a', core: '#ffe066', radius: 17, speed: CFG.PROJECTILE_SPEED },
    crest: 'flame', // tall flame crest on the head
  },
  tempest: {
    key: 'tempest',
    name: 'TEMPEST',
    title: 'Storm Striker',
    colours: CFG.COLOURS.tempest,
    // Broad, heavy silhouette.
    height: 158,
    width: 78,
    crouchHeight: 104,
    walkSpeed: CFG.WALK_SPEED * 0.94,
    jumpVy: CFG.JUMP_VY * 0.96,
    hp: CFG.MAX_HP,
    moves: MOVE_TABLE,
    projectile: { name: 'Storm Bolt', colour: '#4da6ff', core: '#d6f2ff', radius: 16, speed: CFG.PROJECTILE_SPEED * 1.08 },
    crest: 'sash', // lightning sash across the chest
  },
};

// A live fighter: runtime state the game loop mutates. Definitions above stay
// read-only; everything that changes during a fight lives on this object.
export function makeFighter(defKey, side, x) {
  const def = FIGHTER_DEFS[defKey];
  return {
    def,
    key: defKey,
    name: def.name,
    side, // 1 = player one (starts left), 2 = player two (starts right)
    x,
    y: CFG.GROUND_Y,
    vx: 0,
    vy: 0,
    facing: side === 1 ? 1 : -1,
    hp: def.hp,
    maxHp: def.hp,
    roundsWon: 0,
    state: 'idle', // idle | walk | jump | crouch | attack | block | hit | ko | win
    stateT: 0, // frames spent in the current state
    moveKey: null,
    moveT: 0, // frames spent in the current move
    moveHasHit: false,
    blocking: false,
    crouching: false,
    onGround: true,
    walkPhase: 0,
    bobPhase: Math.random() * Math.PI * 2,
    flashT: 0, // white flash frames after being hit
  };
}

// Hurtbox of a fighter, in world coordinates. Crouching shrinks it.
export function hurtbox(f) {
  const h = f.crouching || f.state === 'crouch' ? f.def.crouchHeight : f.def.height;
  const w = f.def.width;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}
