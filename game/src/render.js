// EMBER CLASH — rendering. One job: draw the stage, fighters, projectiles, HUD and screens.
// Canvas 2D only. The stage is dark on purpose so the bright fighters read at a glance.
import { W, H, GROUND_Y, MAX_HP, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import { fighterHeight, fighterWidth } from './fighter.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStage(ctx, t) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#12082e');
  sky.addColorStop(0.45, '#3b1155');
  sky.addColorStop(0.75, '#8a2a4d');
  sky.addColorStop(1, '#1a0b26');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y + 2);
  // Low sun, low on the left where the towers are shortest.
  ctx.save();
  ctx.shadowColor = '#ff8a3c';
  ctx.shadowBlur = 60;
  ctx.fillStyle = '#ff9a4d';
  ctx.beginPath();
  ctx.arc(180, 300, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.arc(180, 300, 38, 0, Math.PI * 2);
  ctx.fill();
  // City skyline silhouettes with lit windows.
  const layers = [
    { y: 470, c: '#1c1038', h: [120, 190, 150, 210, 140, 180] },
    { y: 520, c: '#150a2c', h: [180, 240, 200, 260, 190, 230] },
  ];
  layers.forEach((L, li) => {
    ctx.fillStyle = L.c;
    let x = -20;
    L.h.forEach((bh, i) => {
      const bw = 180 + ((i * 37 + li * 53) % 60);
      ctx.fillRect(x, L.y - bh, bw, bh + 120);
      // Antenna on some towers.
      if (i % 2 === 0) ctx.fillRect(x + bw / 2 - 2, L.y - bh - 26, 4, 26);
      // Windows.
      ctx.fillStyle = i % 2 ? '#ffd23c' : '#5cc8ff';
      for (let wy = L.y - bh + 14; wy < L.y - 20; wy += 26) {
        for (let wx = x + 14; wx < x + bw - 14; wx += 30) {
          if (((wx * 7 + wy * 13 + li) % 5) < 2) ctx.fillRect(wx, wy, 10, 12);
        }
      }
      ctx.fillStyle = L.c;
      x += bw + 14;
    });
  });
  // (No big sign on the stage itself: the HUD — names, health bars, timer —
  // lives up here, and the title screen carries the game's name.)
  // Rooftop floor.
  const fl = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  fl.addColorStop(0, '#2a2138');
  fl.addColorStop(0.15, '#241b30');
  fl.addColorStop(1, '#120a1c');
  ctx.fillStyle = fl;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = '#ff3b2f';
  ctx.fillRect(0, GROUND_Y, W, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = 40; x < W; x += 160) ctx.fillRect(x, GROUND_Y + 22, 110, 3);
  // String lights.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,210,60,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.quadraticCurveTo(640, 210, W, 150);
  ctx.stroke();
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24) * W;
    const y = 150 + Math.sin((i / 24) * Math.PI) * 58;
    ctx.fillStyle = i % 3 === 0 ? '#ffd23c' : (i % 3 === 1 ? '#ff5a4d' : '#5cc8ff');
    ctx.beginPath();
    ctx.arc(x, y + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  void t;
}

// Draw one fighter. Silhouettes differ: Ember is taller with flame hair and a
// crimson gi; Tempest is leaner, storm-blue, with a lightning bolt on the chest.
export function drawFighter(ctx, f, t) {
  const h = fighterHeight(f);
  const w = fighterWidth(f);
  const d = f.def;
  const dir = f.facing;
  const x = f.x;
  const feet = f.y;
  const top = feet - h;
  const crouch = f.crouching || f.state === 'crouch';
  const ko = f.state === 'ko';
  ctx.save();
  ctx.translate(x, feet);
  ctx.scale(dir, 1);
  if (f.flash > 0) ctx.globalAlpha = 0.75;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 4, w * 0.75, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (ko) {
    // Lying flat, stars circling.
    ctx.rotate(0);
    ctx.fillStyle = d.main;
    rr(ctx, -w * 0.9, -34, w * 1.8, 34, 10);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(w * 1.0, -16, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23c';
    for (let i = 0; i < 3; i++) {
      const a = t * 0.12 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(w * 1.0 + Math.cos(a) * 26, -46 + Math.sin(a) * 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin(t * 0.06) * 1.5;
  const legH = h * 0.42;
  const torsoH = h * 0.34;
  const torsoY = -legH - torsoH + bob * 0.3;
  // Legs.
  ctx.fillStyle = '#1b1430';
  if (f.state === 'jump') {
    ctx.fillRect(-w * 0.32, -legH * 0.7, w * 0.26, legH * 0.7);
    ctx.fillRect(w * 0.08, -legH * 0.55, w * 0.26, legH * 0.55);
  } else if (crouch) {
    ctx.fillRect(-w * 0.42, -legH * 0.45, w * 0.8, legH * 0.45);
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 8 : 0;
    ctx.fillRect(-w * 0.34 + swing, -legH, w * 0.24, legH);
    ctx.fillRect(w * 0.10 - swing, -legH, w * 0.24, legH);
  }
  // Roundhouse leg extended.
  const atk = f.attack;
  const atkT = f.attackT;
  if (atk && atk.key === 'roundhouse' && atkT >= atk.startup && atkT < atk.startup + atk.active + 4) {
    ctx.fillStyle = d.main;
    ctx.fillRect(0, torsoY + torsoH * 0.35, w * 1.55, 16);
    ctx.fillStyle = d.accent;
    ctx.fillRect(w * 1.35, torsoY + torsoH * 0.35, 18, 16);
  }
  // Torso (gi) with belt.
  ctx.fillStyle = d.main;
  ctx.shadowColor = d.glow;
  ctx.shadowBlur = 18;
  rr(ctx, -w * 0.42, torsoY, w * 0.84, torsoH, 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = d.accent;
  ctx.fillRect(-w * 0.42, torsoY + torsoH - 10, w * 0.84, 8);
  // Chest emblem: flame for Ember, bolt for Tempest.
  ctx.fillStyle = '#ffffff';
  if (f.id === 'ember') {
    ctx.beginPath();
    ctx.moveTo(0, torsoY + 8);
    ctx.quadraticCurveTo(12, torsoY + 22, 0, torsoY + 34);
    ctx.quadraticCurveTo(-12, torsoY + 22, 0, torsoY + 8);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(4, torsoY + 8);
    ctx.lineTo(-6, torsoY + 24);
    ctx.lineTo(0, torsoY + 24);
    ctx.lineTo(-4, torsoY + 38);
    ctx.lineTo(8, torsoY + 21);
    ctx.lineTo(2, torsoY + 21);
    ctx.closePath();
    ctx.fill();
  }
  // Head.
  const headY = torsoY - 26;
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(2, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  // Headband.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-14, headY - 12, 32, 6);
  ctx.fillRect(-16, headY - 10, 6, 18);
  // Hair: flame spikes (Ember) / swept storm spikes (Tempest).
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  if (f.id === 'ember') {
    ctx.moveTo(-16, headY - 6);
    ctx.lineTo(-12, headY - 34);
    ctx.lineTo(-4, headY - 16);
    ctx.lineTo(2, headY - 38);
    ctx.lineTo(10, headY - 16);
    ctx.lineTo(18, headY - 28);
    ctx.lineTo(18, headY - 4);
    ctx.closePath();
  } else {
    ctx.moveTo(-16, headY - 4);
    ctx.lineTo(-18, headY - 22);
    ctx.lineTo(-6, headY - 14);
    ctx.lineTo(0, headY - 30);
    ctx.lineTo(10, headY - 14);
    ctx.lineTo(20, headY - 22);
    ctx.lineTo(18, headY - 2);
    ctx.closePath();
  }
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#111';
  ctx.fillRect(8, headY - 4, 5, 4);
  // Arms. Jab arm extends forward; projectile pose raises both hands.
  const armY = torsoY + 12;
  ctx.fillStyle = d.main;
  if (atk && atk.key === 'jab' && atkT >= atk.startup - 1 && atkT < atk.startup + atk.active + 3) {
    ctx.fillRect(0, armY, w * 1.15, 13);
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(w * 1.15, armY + 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.main;
    ctx.fillRect(-w * 0.42, armY + torsoH * 0.5, w * 0.5, 12);
  } else if (atk && atk.key === 'projectile' && atkT >= atk.startup - 2 && atkT < atk.startup + 6) {
    ctx.fillRect(-w * 0.1, armY, w * 0.95, 12);
    ctx.fillRect(-w * 0.1, armY + 16, w * 0.95, 12);
    ctx.fillStyle = d.glow;
    ctx.beginPath();
    ctx.arc(w * 0.95, armY + 12, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.blocking) {
    // Guard: both forearms up in front of the face.
    ctx.fillRect(-w * 0.1, armY - 22, w * 0.7, 12);
    ctx.fillRect(-w * 0.1, armY - 8, w * 0.7, 12);
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(w * 0.6, armY - 16, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-w * 0.42, armY, w * 0.62, 12);
    ctx.fillRect(-w * 0.42, armY + 16, w * 0.62, 12);
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(w * 0.2, armY + 6, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawProjectile(ctx, p) {
  ctx.save();
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 26;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
  ctx.fill();
  // Trail.
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = p.color;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(p.x - p.dir * i * 18, p.y, 14 - i * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    ctx.fillStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawDamageNumbers(ctx, nums) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Arial, sans-serif';
  for (const n of nums) {
    ctx.globalAlpha = Math.max(0, n.life / n.max);
    ctx.fillStyle = n.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(n.text, n.x, n.y);
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.restore();
}

function healthBar(ctx, x, y, w, hp, flip, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  rr(ctx, x - 3, y - 3, w + 6, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, 24);
  const frac = Math.max(0, hp / MAX_HP);
  const fillW = Math.round(w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd23c');
  ctx.fillStyle = frac < 0.25 ? '#ff2222' : grad;
  if (flip) ctx.fillRect(x + w - fillW, y, fillW, 24);
  else ctx.fillRect(x, y, fillW, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, w, 8);
}

export function drawHUD(ctx, g) {
  const p1 = g.p1;
  const p2 = g.p2;
  // Names big above bars.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = '#ff6a5e';
  ctx.shadowColor = '#ff3b2f';
  ctx.shadowBlur = 10;
  ctx.fillText('EMBER', 60, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6aa8ff';
  ctx.shadowColor = '#2f7bff';
  ctx.fillText('TEMPEST', 1220, 44);
  ctx.restore();
  healthBar(ctx, 60, 56, 480, p1.hp, false, '#ff3b2f');
  healthBar(ctx, 740, 56, 480, p2.hp, true, '#2f7bff');
  // Timer.
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.beginPath();
  ctx.arc(640, 70, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, Math.ceil(g.timer))), 640, 72);
  ctx.restore();
  // Round pips.
  for (let i = 0; i < ROUNDS_TO_WIN; i++) {
    ctx.fillStyle = i < p1.wins ? '#ff3b2f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(90 + i * 26, 106, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.wins ? '#2f7bff' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1190 - i * 26, 106, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('P1  A/D move · W jump · S crouch · F jab · G roundhouse · H fireball', 60, 132);
  ctx.textAlign = 'right';
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ crouch · , jab · . roundhouse · / bolt', 1220, 132);
}

function bigText(ctx, text, y, size, color, glow) {
  ctx.save();
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glow;
  ctx.shadowBlur = 30;
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 8;
  ctx.strokeText(text, 640, y);
  ctx.fillText(text, 640, y);
  ctx.restore();
}

export function drawTitle(ctx, t) {
  ctx.fillStyle = 'rgba(8,4,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  const pulse = 1 + Math.sin(t * 0.05) * 0.03;
  ctx.save();
  ctx.translate(640, 210);
  ctx.scale(pulse, pulse);
  ctx.font = 'bold 92px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff3b2f';
  ctx.shadowBlur = 40;
  ctx.fillStyle = '#ff4d3d';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 10;
  ctx.strokeText('EMBER CLASH', 0, 0);
  ctx.fillText('EMBER CLASH', 0, 0);
  ctx.restore();
  bigText(ctx, 'TWO-PLAYER ARENA FIGHTER', 300, 30, '#ffd23c', '#ff8a3c');
  // Versus mini-cards.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = '#ff6a5e';
  ctx.fillText('EMBER', 500, 380);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText('VS', 640, 380);
  ctx.fillStyle = '#6aa8ff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('TEMPEST', 780, 380);
  ctx.font = '16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Crimson Fire Brawler', 500, 408);
  ctx.fillText('Deep-Blue Storm Striker', 780, 408);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('P1 — A/D move · W jump · S crouch · F jab · G roundhouse · H fireball', 640, 470);
  ctx.fillText('P2 — Arrow keys move/jump/crouch · , jab · . roundhouse · / storm bolt', 640, 498);
  ctx.fillText('Hold AWAY from your opponent to block · Best of 3 rounds · 60 seconds', 640, 526);
  ctx.restore();
  const blink = Math.sin(t * 0.09) > 0;
  if (blink) bigText(ctx, 'CLICK  or  PRESS ENTER  to START', 600, 30, '#ffffff', '#ffd23c');
}

export function drawIntro(ctx, g) {
  bigText(ctx, `ROUND ${g.round}`, 300, 64, '#ffffff', '#ffd23c');
  bigText(ctx, 'FIGHT!', 400, 84, '#ff4d3d', '#ff3b2f');
}

export function drawRoundEnd(ctx, g) {
  if (g.phase === 'roundEnd' || g.phase === 'matchEnd') {
    const winner = g.roundWinner;
    const text = g.phase === 'matchEnd' ? `${winner.name} WINS THE MATCH!` : `${winner.name} WINS THE ROUND!`;
    bigText(ctx, 'K.O.', 250, 110, '#ff2222', '#ff3b2f');
    bigText(ctx, text, 360, 44, '#ffd23c', '#ff8a3c');
    if (g.phase === 'matchEnd') {
      bigText(ctx, 'CLICK or PRESS ENTER for REMATCH', 460, 26, '#ffffff', '#ffffff');
    }
  }
}

export function render(ctx, g, t) {
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawStage(ctx, t);
  for (const p of g.projectiles) drawProjectile(ctx, p);
  drawFighter(ctx, g.p2, t);
  drawFighter(ctx, g.p1, t);
  drawSparks(ctx, g.sparks);
  drawDamageNumbers(ctx, g.damageNums);
  ctx.restore();
  drawHUD(ctx, g);
  if (g.phase === 'title') drawTitle(ctx, t);
  if (g.phase === 'intro') drawIntro(ctx, g);
  if (g.phase === 'roundEnd' || g.phase === 'matchEnd') drawRoundEnd(ctx, g);
}
