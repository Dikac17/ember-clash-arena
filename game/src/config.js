// EMBER CLASH — tuning constants.
// One job: every number the rest of the game balances against lives here,
// so a balance pass touches this file and nothing else.

export const CFG = {
  // Canvas (logical resolution; the page scales it with CSS).
  W: 1280,
  H: 720,

  // Arena floor.
  GROUND_Y: 606,
  ARENA_LEFT: 70,
  ARENA_RIGHT: 1210,

  // Physics (per frame at 60 fps).
  GRAVITY: 0.72,
  JUMP_VY: -13.5,
  WALK_SPEED: 3.4,
  AIR_DRIFT: 2.2,
  FRICTION: 0.8,

  // Fighters.
  MAX_HP: 100,
  ROUNDS_TO_WIN: 2,
  ROUND_TIME: 60, // seconds
  PUSHBACK_SOFT: 1.2,

  // Feel.
  SHAKE_MAX: 9,
  KO_SLOWMO_FRAMES: 70,
  HITSTOP_JAB: 4,
  HITSTOP_HEAVY: 7,
  HITSTOP_SPECIAL: 6,
  HITSTOP_BLOCK: 3,

  // Projectiles.
  PROJECTILE_SPEED: 7.5,

  // Colours.
  COLOURS: {
    ember: { main: '#ff3b1f', dark: '#8f1200', light: '#ffb347', glow: '#ff7a2f', skin: '#e8a06a' },
    tempest: { main: '#2f7bff', dark: '#0b2a6b', light: '#7fd4ff', glow: '#4da6ff', skin: '#c98d5f' },
  },
};

// Damage numbers, sparks and banners never touch these; they read them.
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
