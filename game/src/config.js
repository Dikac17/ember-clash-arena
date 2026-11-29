// EMBER CLASH — shared constants. One job: the numbers every other module reads.
export const W = 1280;
export const H = 720;
export const GROUND_Y = 620;
export const FLOOR_LEFT = 60;
export const FLOOR_RIGHT = 1220;
export const GRAVITY = 0.9;
export const WALK_SPEED = 4.2;
export const JUMP_VEL = -16;
export const MAX_HP = 100;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Crimson Fire Brawler',
    main: '#ff3b2f',
    dark: '#8f0f08',
    glow: '#ff7a3c',
    accent: '#ffd23c',
    skin: '#f2b28a',
    hair: '#ff5a1f',
    height: 178,
    width: 64,
  },
  tempest: {
    id: 'tempest',
    name: 'TEMPEST',
    title: 'Deep-Blue Storm Striker',
    main: '#2f7bff',
    dark: '#0a2a7a',
    glow: '#5cc8ff',
    accent: '#b8f1ff',
    skin: '#c9a184',
    hair: '#2f7bff',
    height: 168,
    width: 58,
  },
};
