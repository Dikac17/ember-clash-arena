// EMBER CLASH — screenshot scenes. One job: deterministically pose the game for
// each screenshot (?shot=title | fight | winner | moves). No randomness here:
// fixed positions, fixed HP, fixed sparks and damage numbers so renders are stable.
import { resetFighterForRound } from './fighter.js';

export function applyShot(g, shot) {
  if (!shot) return;
  const p1 = g.p1;
  const p2 = g.p2;
  if (shot === 'title') {
    g.phase = 'title';
    g.phaseT = 0;
    resetFighterForRound(p1, 260, 1);
    resetFighterForRound(p2, 1020, -1);
    p1.hp = 100; p2.hp = 100;
    return;
  }
  if (shot === 'fight') {
    g.phase = 'fight';
    g.phaseT = 0;
    g.timer = 42;
    resetFighterForRound(p1, 560, 1);
    resetFighterForRound(p2, 660, -1);
    p1.hp = 62; p2.hp = 78;
    p1.wins = 1; p2.wins = 0;
    // Mid-jab contact: Ember's fist on Tempest with a spark and a damage number.
    p1.state = 'attack';
    p1.attack = { key: 'jab', damage: 6, range: 78, height: 46, startup: 4, active: 3, recovery: 6, hitstun: 10, blockstun: 6, hitstop: 4, pushback: 4, chip: 1 };
    p1.attackT = 4;
    p2.state = 'hit';
    p2.stateT = 2;
    p2.flash = 6;
    g.sparks = [
      { x: 648, y: 500, vx: 2, vy: -1, life: 12, max: 14, size: 9, color: '#ff7a3c' },
      { x: 660, y: 512, vx: -2, vy: 1, life: 12, max: 14, size: 7, color: '#ffd23c' },
      { x: 640, y: 490, vx: 1, vy: -2, life: 12, max: 14, size: 6, color: '#ffffff' },
      { x: 668, y: 496, vx: -1, vy: -2, life: 12, max: 14, size: 5, color: '#ff7a3c' },
    ];
    g.damageNums = [{ x: 660, y: 452, text: '-6', color: '#ffd23c', life: 40, max: 40 }];
    return;
  }
  if (shot === 'winner') {
    g.phase = 'matchEnd';
    g.phaseT = 40;
    g.timer = 18;
    resetFighterForRound(p1, 520, 1);
    resetFighterForRound(p2, 760, -1);
    p1.hp = 34; p2.hp = 0;
    p1.wins = 2; p2.wins = 1;
    p2.state = 'ko';
    p2.stateT = 0;
    g.roundWinner = p1;
    g.matchWinner = p1;
    g.sparks = [
      { x: 760, y: 580, vx: 1, vy: -1, life: 12, max: 14, size: 8, color: '#ff7a3c' },
      { x: 780, y: 570, vx: -1, vy: -1, life: 12, max: 14, size: 6, color: '#ffd23c' },
    ];
    g.damageNums = [{ x: 760, y: 520, text: '-13', color: '#ffd23c', life: 40, max: 40 }];
    return;
  }
  if (shot === 'moves') {
    g.phase = 'fight';
    g.phaseT = 0;
    g.timer = 51;
    resetFighterForRound(p1, 380, 1);
    resetFighterForRound(p2, 950, -1);
    p1.hp = 88; p2.hp = 91;
    // Ember mid-roundhouse (long leg out) + his fireball travelling across the stage.
    p1.state = 'attack';
    p1.attack = { key: 'roundhouse', damage: 13, range: 128, height: 60, startup: 11, active: 4, recovery: 16, hitstun: 16, blockstun: 10, hitstop: 7, pushback: 10, chip: 2 };
    p1.attackT = 12;
    p2.blocking = true;
    p2.state = 'idle';
    g.projectiles = [{ x: 700, y: 500, dir: 1, speed: 8, damage: 9, owner: p1, color: '#ff7a3c' }];
    g.sparks = [{ x: 700, y: 500, vx: 0, vy: 0, life: 12, max: 14, size: 6, color: '#ff7a3c' }];
    g.damageNums = [];
    return;
  }
}
