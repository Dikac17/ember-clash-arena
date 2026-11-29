// EMBER CLASH — move definitions. One job: every attack's reach, damage and recovery.
// Reach is measured in pixels from the attacker's chest; recovery is the frames after
// the active hit window before the fighter can act again. Distinct on purpose:
// jab is short + fast, roundhouse is long + slow, projectile is longest + slowest.
export const MOVES = {
  jab: {
    key: 'jab',
    label: 'JAB',
    damage: 6,
    range: 78,
    height: 46,
    startup: 4, // frames before the hit lands
    active: 3, // frames the hitbox is live
    recovery: 6, // frames after the hit before you can act
    hitstun: 10,
    blockstun: 6,
    hitstop: 4,
    pushback: 4,
    chip: 1,
  },
  roundhouse: {
    key: 'roundhouse',
    label: 'ROUNDHOUSE',
    damage: 13,
    range: 128,
    height: 60,
    startup: 11,
    active: 4,
    recovery: 16,
    hitstun: 16,
    blockstun: 10,
    hitstop: 7,
    pushback: 10,
    chip: 2,
  },
  projectile: {
    key: 'projectile',
    label: 'FIREBALL / STORM BOLT',
    damage: 9,
    range: 9999,
    height: 34,
    startup: 15,
    active: 2,
    recovery: 22,
    hitstun: 13,
    blockstun: 8,
    hitstop: 5,
    pushback: 6,
    chip: 1,
    speed: 8,
    cooldown: 45, // frames before another projectile may be thrown
  },
};

export function moveTotalFrames(move) {
  return move.startup + move.active + move.recovery;
}
