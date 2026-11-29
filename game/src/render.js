// EMBER CLASH — rendering.
// One job: draw everything — the two vector fighters, the HUD, sparks,
// damage numbers and banners. Fighters are original vector characters:
// Ember is lean and tall with a flame crest, Tempest is broad with a
// lightning sash. Poses are computed from state + frame, never from images.

import { CFG, clamp, lerp } from './config.js';

// ---------------------------------------------------------------- fighters

function limb(ctx, x1, y1, x2, y2, w, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Pose angles (radians, 0 = hanging straight down for arms, straight for
// legs) for each state. Returned as {armF, armB, legF, legB, lean, crouch}.
function poseFor(f, t) {
  const bob = Math.sin(t * 2.4 + f.bobPhase) * 2;
  switch (f.state) {
    case 'walk': {
      const s = Math.sin(f.walkPhase);
      return { armF: 0.5 + s * 0.35, armB: 0.5 - s * 0.35, legF: s * 0.55, legB: -s * 0.55, lean: 0.08, crouch: 0, bob: Math.abs(Math.sin(f.walkPhase)) * -3 };
    }
    case 'jump':
      return { armF: -2.4, armB: -1.8, legF: 0.9, legB: 0.4, lean: 0.12, crouch: 0, bob: 0 };
    case 'crouch':
      return { armF: 0.9, armB: 0.7, legF: 1.25, legB: 1.45, lean: 0.22, crouch: 1, bob: 0 };
    case 'attack': {
      const m = f.def.moves[f.moveKey];
      const p = clamp(f.moveT / Math.max(1, m.startup), 0, 1);
      if (f.moveKey === 'jab') {
        return { armF: lerp(0.4, -1.55, p), armB: 0.9, legF: 0.15, legB: -0.2, lean: lerp(0.05, 0.3, p), crouch: 0, bob: 0 };
      }
      if (f.moveKey === 'heavy') {
        return { armF: lerp(0.4, -2.6, p), armB: lerp(0.6, 1.4, p), legF: lerp(0, -1.5, p), legB: -0.3, lean: lerp(0.05, -0.28, p), crouch: 0, bob: 0 };
      }
      // special: both arms thrust forward, palms together.
      return { armF: lerp(0.4, -1.5, p), armB: lerp(0.6, -1.5, p), legF: 0.5, legB: -0.5, lean: lerp(0.05, 0.32, p), crouch: 0.25, bob: 0 };
    }
    case 'block':
      return { armF: -1.1, armB: -0.9, legF: 0.35, legB: -0.35, lean: -0.12, crouch: 0.15, bob: 0 };
    case 'hit':
      return { armF: -2.2, armB: -2.6, legF: 0.4, legB: -0.5, lean: -0.3, crouch: 0, bob: 0 };
    case 'ko':
      return { armF: -2.8, armB: -2.4, legF: 0.2, legB: 0.5, lean: 0, crouch: 0, bob: 0, fallen: true };
    case 'win':
      return { armF: -2.9, armB: -2.2, legF: 0.25, legB: -0.3, lean: -0.06, crouch: 0, bob: Math.sin(t * 3) * 2 };
    default: // idle
      return { armF: 0.55 + Math.sin(t * 1.8 + f.bobPhase) * 0.08, armB: 0.75, legF: 0.12, legB: -0.12, lean: 0.04, crouch: 0, bob };
  }
}

export function drawFighter(ctx, f, t) {
  const c = f.def.colours;
  const h = f.def.height;
  const scale = h / 168;
  const pose = poseFor(f, t);
  const dir = f.facing;

  const hipY = -78 * scale;
  const shoulderY = -128 * scale;
  const headY = -146 * scale;
  const crouchDrop = pose.crouch * 34 * scale;
  const leanX = Math.sin(pose.lean) * 30 * scale;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  const shW = pose.fallen ? 84 : 46;
  ctx.beginPath();
  ctx.ellipse(f.x, CFG.GROUND_Y + 8, shW * scale, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  if (pose.fallen) {
    ctx.rotate(dir * -Math.PI / 2 * 0.94);
    ctx.translate(0, -14);
  } else {
    ctx.scale(dir, 1);
  }
  ctx.translate(0, pose.bob * scale);
  if (f.flashT > 0) ctx.globalAlpha = 0.55 + (f.flashT % 2) * 0.45;

  // Legs — front leg lighter, back leg darker.
  const legLen = 74 * scale;
  const hipX = leanX * 0.4;
  const footFY = 0;
  const footFX = hipX + Math.sin(pose.legF) * legLen * 0.9;
  const footBX = hipX + Math.sin(pose.legB) * legLen * 0.9;
  const kneeFY = hipY + crouchDrop + legLen * 0.45;
  limb(ctx, hipX, hipY + crouchDrop, (hipX + footBX) / 2, kneeFY, 15 * scale, c.dark);
  limb(ctx, (hipX + footBX) / 2, kneeFY, footBX, footFY, 13 * scale, c.dark);
  limb(ctx, hipX, hipY + crouchDrop, (hipX + footFX) / 2, kneeFY, 15 * scale, c.main);
  limb(ctx, (hipX + footFX) / 2, kneeFY, footFX, footFY, 13 * scale, c.main);

  // Torso — broad for Tempest, lean for Ember.
  const chestW = f.key === 'tempest' ? 52 : 42;
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.moveTo(hipX - chestW * 0.42 * scale, hipY + crouchDrop);
  ctx.quadraticCurveTo(hipX - chestW * 0.62 * scale, shoulderY + crouchDrop * 0.5, hipX + leanX * 0.5 - chestW * 0.3 * scale, shoulderY + crouchDrop * 0.5);
  ctx.lineTo(hipX + leanX * 0.5 + chestW * 0.3 * scale, shoulderY + crouchDrop * 0.5);
  ctx.quadraticCurveTo(hipX + chestW * 0.62 * scale, shoulderY + crouchDrop * 0.5, hipX + chestW * 0.42 * scale, hipY + crouchDrop);
  ctx.closePath();
  ctx.fill();
  // Belt.
  ctx.fillStyle = c.dark;
  ctx.fillRect(hipX - chestW * 0.44 * scale, hipY + crouchDrop - 4 * scale, chestW * 0.88 * scale, 8 * scale);
  // Tempest's lightning sash.
  if (f.key === 'tempest') {
    ctx.strokeStyle = c.light;
    ctx.lineWidth = 7 * scale;
    ctx.beginPath();
    ctx.moveTo(hipX + leanX * 0.5 - chestW * 0.3 * scale, shoulderY + crouchDrop * 0.5 + 4);
    ctx.lineTo(hipX + chestW * 0.4 * scale, hipY + crouchDrop - 2);
    ctx.stroke();
    ctx.fillStyle = '#fff8c0';
    ctx.beginPath();
    ctx.moveTo(hipX + 2, shoulderY + crouchDrop * 0.5 + 12);
    ctx.lineTo(hipX + 10, shoulderY + crouchDrop * 0.5 + 22);
    ctx.lineTo(hipX + 2, shoulderY + crouchDrop * 0.5 + 32);
    ctx.lineTo(hipX + 8, shoulderY + crouchDrop * 0.5 + 42);
    ctx.lineTo(hipX - 2, shoulderY + crouchDrop * 0.5 + 54);
    ctx.closePath();
    ctx.fill();
  }

  // Arms — front arm reaches toward the opponent.
  const armLen = 58 * scale;
  const shX = hipX + leanX * 0.5;
  const shY = shoulderY + crouchDrop * 0.5;
  const handBX = shX + Math.sin(pose.armB) * armLen * 0.85;
  const handBY = shY + Math.cos(pose.armB) * armLen * 0.85;
  const handFX = shX + Math.sin(pose.armF) * armLen;
  const handFY = shY + Math.cos(pose.armF) * armLen;
  limb(ctx, shX, shY, (shX + handBX) / 2 + 4, (shY + handBY) / 2, 12 * scale, c.dark);
  limb(ctx, (shX + handBX) / 2 + 4, (shY + handBY) / 2, handBX, handBY, 11 * scale, c.dark);
  limb(ctx, shX, shY, (shX + handFX) / 2 + 4, (shY + handFY) / 2, 12 * scale, c.main);
  limb(ctx, (shX + handFX) / 2 + 4, (shY + handFY) / 2, handFX, handFY, 11 * scale, c.main);
  // Fists.
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(handBX, handBY, 9 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(handFX, handFY, 10 * scale, 0, Math.PI * 2); ctx.fill();
  // Heavy kick: the front leg is the weapon — draw a boot glow at its tip.
  if (f.state === 'attack' && f.moveKey === 'heavy' && f.moveT >= f.def.moves.heavy.startup - 2) {
    ctx.fillStyle = c.glow;
    ctx.beginPath(); ctx.arc(footFX, footFY - 6, 12 * scale, 0, Math.PI * 2); ctx.fill();
  }

  // Head.
  const hx = shX + Math.sin(pose.lean) * 12 * scale;
  const hy = headY + crouchDrop * 0.5;
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(hx, hy, 17 * scale, 0, Math.PI * 2); ctx.fill();
  // Headband.
  ctx.strokeStyle = c.main;
  ctx.lineWidth = 6 * scale;
  ctx.beginPath(); ctx.arc(hx, hy - 2, 16 * scale, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  // Eyes — determined, looking at the opponent.
  ctx.fillStyle = '#1a0d08';
  ctx.beginPath(); ctx.arc(hx + 8 * scale, hy - 1, 2.6 * scale, 0, Math.PI * 2); ctx.fill();
  // Ember's flame crest / Tempest's spiked hair.
  if (f.key === 'ember') {
    ctx.fillStyle = c.glow;
    ctx.beginPath();
    ctx.moveTo(hx - 12 * scale, hy - 12 * scale);
    ctx.quadraticCurveTo(hx - 16 * scale, hy - 34 * scale, hx - 4 * scale, hy - 26 * scale);
    ctx.quadraticCurveTo(hx - 2 * scale, hy - 42 * scale, hx + 6 * scale, hy - 26 * scale);
    ctx.quadraticCurveTo(hx + 14 * scale, hy - 32 * scale, hx + 12 * scale, hy - 12 * scale);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(hx - 14 * scale, hy - 10 * scale);
    ctx.lineTo(hx - 18 * scale, hy - 26 * scale);
    ctx.lineTo(hx - 6 * scale, hy - 18 * scale);
    ctx.lineTo(hx - 2 * scale, hy - 30 * scale);
    ctx.lineTo(hx + 6 * scale, hy - 18 * scale);
    ctx.lineTo(hx + 14 * scale, hy - 26 * scale);
    ctx.lineTo(hx + 14 * scale, hy - 10 * scale);
    ctx.closePath();
    ctx.fill();
  }

  // Block guard shimmer.
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(160,220,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(handFX, handFY - 10, 26 * scale, -Math.PI * 0.5, Math.PI * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- HUD

function healthBar(ctx, x, y, w, h, hp, maxHp, colour, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#2a0d0d';
  ctx.fillRect(x, y, w, h);
  const frac = clamp(hp / maxHp, 0, 1);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
  else ctx.fillRect(x, y, w * frac, h);
  // Damage flash edge when low.
  if (frac < 0.25) {
    ctx.strokeStyle = `rgba(255,60,40,${0.5 + 0.5 * Math.sin(Date.now() / 120)})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  }
}

export function drawHUD(ctx, g) {
  const { W } = CFG;
  const p1 = g.p1;
  const p2 = g.p2;

  // Fighter names — big and readable even when the shot is shrunk.
  ctx.textAlign = 'left';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 6;
  ctx.fillText('EMBER', 40, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('TEMPEST', W - 40, 44);
  ctx.shadowBlur = 0;

  // Health bars.
  healthBar(ctx, 40, 56, 500, 26, p1.hp, p1.maxHp, '#ff3b1f', false);
  healthBar(ctx, W - 540, 56, 500, 26, p2.hp, p2.maxHp, '#2f7bff', true);

  // Round pips.
  for (let i = 0; i < CFG.ROUNDS_TO_WIN; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffb347' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(56 + i * 28, 102, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#7fd4ff' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(W - 56 - i * 28, 102, 9, 0, Math.PI * 2); ctx.fill();
  }

  // Timer — big centre circle.
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.beginPath(); ctx.arc(W / 2, 74, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(g.timer))), W / 2, 86);

  // Round label.
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`ROUND ${g.round}`, W / 2, 132);

  // Controls footer during fights.
  ctx.font = '600 14px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('P1  A/D move · W jump · S crouch · F jab · G kick · H fireball      P2  Arrows move · , jab · . kick · / storm bolt', W / 2, CFG.H - 12);
}

// ---------------------------------------------------------------- effects

export function drawProjectiles(ctx, projectiles, t) {
  for (const pr of projectiles) {
    const pulse = 1 + Math.sin(t * 14 + pr.spin) * 0.12;
    const glow = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.radius * 2.6 * pulse);
    glow.addColorStop(0, pr.core);
    glow.addColorStop(0.35, pr.colour);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.radius * 2.6 * pulse, 0, Math.PI * 2); ctx.fill();
    // Tail.
    ctx.strokeStyle = pr.colour;
    ctx.lineWidth = pr.radius * 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pr.x - Math.sign(pr.vx) * pr.radius * 2.4, pr.y);
    ctx.lineTo(pr.x, pr.y);
    ctx.stroke();
    ctx.fillStyle = pr.core;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.radius * 0.62, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    const life = clamp(s.life / s.maxLife, 0, 1);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot + s.life * 0.12);
    ctx.globalAlpha = life;
    ctx.fillStyle = s.colour;
    const r = s.size * (0.5 + life * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.8);
    ctx.lineTo(r * 0.45, -r * 0.45);
    ctx.lineTo(r * 1.8, 0);
    ctx.lineTo(r * 0.45, r * 0.45);
    ctx.lineTo(0, r * 1.8);
    ctx.lineTo(-r * 0.45, r * 0.45);
    ctx.lineTo(-r * 1.8, 0);
    ctx.lineTo(-r * 0.45, -r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawDamageNumbers(ctx, nums) {
  ctx.textAlign = 'center';
  for (const n of nums) {
    const life = clamp(n.life / n.maxLife, 0, 1);
    ctx.globalAlpha = life;
    ctx.font = `900 ${n.big ? 44 : 30}px Arial, sans-serif`;
    ctx.fillStyle = n.colour;
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 8;
    ctx.fillText(n.text, n.x, n.y);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

export function drawBanner(ctx, text, sub, colour) {
  const { W, H } = CFG;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = colour;
  ctx.font = '900 110px Arial, sans-serif';
  ctx.fillText(text, W / 2, H / 2 - 20);
  if (sub) {
    ctx.font = '900 44px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, W / 2, H / 2 + 52);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- screens

export function drawTitle(ctx, g, t) {
  const { W, H } = CFG;
  // Dim the stage so the menu reads.
  ctx.fillStyle = 'rgba(8,4,16,0.55)';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255,80,20,0.8)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffb347';
  ctx.font = '900 96px Arial, sans-serif';
  ctx.fillText('EMBER CLASH', W / 2, 140);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px Arial, sans-serif';
  ctx.fillText('TWO-PLAYER ARENA FIGHTER  ·  BEST OF 3  ·  60 SECONDS', W / 2, 184);

  // Start button (also clickable with the mouse).
  const pulse = 1 + Math.sin(t * 4) * 0.04;
  ctx.save();
  ctx.translate(W / 2, 246);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ff3b1f';
  ctx.fillRect(-280, -26, 560, 52);
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.strokeRect(-280, -26, 560, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px Arial, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', 0, 10);
  ctx.restore();

  g.startButton = { x: W / 2 - 280, y: 246 - 26, w: 560, h: 52 };

  // Versus line between the two posed fighters.
  ctx.fillStyle = '#ff3b1f';
  ctx.font = '900 64px Arial, sans-serif';
  ctx.fillText('VS', W / 2, 470);

  // Fighter name plates above each fighter's head.
  ctx.font = '900 40px Arial, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('EMBER', 330, 396);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Fire Brawler', 330, 424);
  ctx.font = '900 40px Arial, sans-serif';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('TEMPEST', W - 330, 396);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Storm Striker', W - 330, 424);

  // Controls strip along the very bottom, clear of the fighters' feet.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 652, W, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P1 — A/D move · W jump · S crouch · F jab · G roundhouse · H fireball', W / 2, 678);
  ctx.fillText('P2 — Arrows move · , jab · . roundhouse · / storm bolt  (Numpad 1/2/3 also work)', W / 2, 706);
}
