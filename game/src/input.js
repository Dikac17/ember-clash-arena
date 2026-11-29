// EMBER CLASH — input.
// One job: keyboard + mouse state, the two players' control maps, and a tiny
// input buffer so a move pressed a few frames early still comes out.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', crouch: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', crouch: 'ArrowDown',
  jab: 'Numpad1', heavy: 'Numpad2', special: 'Numpad3',
};

// Fallback attack keys for player two (laptops without a numpad).
export const P2_FALLBACK = { jab: 'Comma', heavy: 'Period', special: 'Slash' };

const BUFFER_FRAMES = 8;

export function createInput() {
  return {
    held: new Set(), // currently-down codes
    pressed: [], // {code, frame} queue, consumed by the game loop
    frame: 0,
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    anyKey: false, // any key pressed since last read (menus)
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    input.held.add(e.code);
    input.pressed.push({ code: e.code, frame: input.frame });
    input.anyKey = true;
  });
  window.addEventListener('keyup', (e) => input.held.delete(e.code));
  window.addEventListener('blur', () => input.held.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    input.mouse.clicked = true;
    input.anyKey = true;
  });
}

// Drop presses older than the buffer window; call once per frame.
export function pumpInput(input) {
  input.frame += 1;
  const cutoff = input.frame - BUFFER_FRAMES;
  while (input.pressed.length && input.pressed[0].frame < cutoff) input.pressed.shift();
}

// Did this code get pressed within the buffer window? Consumes the press.
export function consumePress(input, ...codes) {
  for (let i = input.pressed.length - 1; i >= 0; i--) {
    if (codes.includes(input.pressed[i].code)) {
      input.pressed.splice(i, 1);
      return true;
    }
  }
  return false;
}

export function consumeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}

export function consumeAnyKey(input) {
  const v = input.anyKey;
  input.anyKey = false;
  return v;
}

// Read one player's directional intent this frame, relative to the fighter's
// facing. "Back" means away from the opponent: holding it blocks.
export function readStick(input, keys, facing) {
  const left = input.held.has(keys.left);
  const right = input.held.has(keys.right);
  const toward = facing === 1 ? right : left;
  const back = facing === 1 ? left : right;
  return {
    toward,
    back,
    jump: input.held.has(keys.jump),
    crouch: input.held.has(keys.crouch),
    jab: consumePress(input, keys.jab),
    heavy: consumePress(input, keys.heavy),
    special: consumePress(input, keys.special),
  };
}

export function readStickP2(input, facing) {
  const stick = readStick(input, P2_KEYS, facing);
  if (!stick.jab) stick.jab = consumePress(input, P2_FALLBACK.jab);
  if (!stick.heavy) stick.heavy = consumePress(input, P2_FALLBACK.heavy);
  if (!stick.special) stick.special = consumePress(input, P2_FALLBACK.special);
  return stick;
}
