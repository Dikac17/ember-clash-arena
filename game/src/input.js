// EMBER CLASH — input. One job: keyboard + mouse state, nothing else.
// P1: A/D move, W jump, S crouch, F jab, G roundhouse, H projectile.
// P2: Arrows move/jump/crouch, comma jab, period roundhouse, slash projectile.
// Mouse: click for menus (start / rematch). Enter also starts.
export function makeInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // keys pressed this frame (edge-triggered)
    mouse: { x: 0, y: 0, clicked: false },
  };
}

export function attachInput(input, canvas) {
  const GAME_KEYS = [
    'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH',
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    'Comma', 'Period', 'Slash', 'Enter', 'Space',
  ];
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => { input.keys.clear(); input.pressed.clear(); });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    input.mouse.clicked = true;
  });
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

// P1 controls resolved to actions; dir is +1 when the opponent is to the right.
export function p1Actions(input, facingRight) {
  const k = input.keys;
  const p = input.pressed;
  return {
    left: k.has('KeyA'),
    right: k.has('KeyD'),
    jump: p.has('KeyW'),
    crouch: k.has('KeyS'),
    jab: p.has('KeyF'),
    roundhouse: p.has('KeyG'),
    projectile: p.has('KeyH'),
    // Blocking = holding AWAY from the opponent.
    block: facingRight ? k.has('KeyA') : k.has('KeyD'),
  };
}

export function p2Actions(input, facingRight) {
  const k = input.keys;
  const p = input.pressed;
  return {
    left: k.has('ArrowLeft'),
    right: k.has('ArrowRight'),
    jump: p.has('ArrowUp'),
    crouch: k.has('ArrowDown'),
    jab: p.has('Comma'),
    roundhouse: p.has('Period'),
    projectile: p.has('Slash'),
    block: facingRight ? k.has('ArrowLeft') : k.has('ArrowRight'),
  };
}
