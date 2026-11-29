// EMBER CLASH — stage.
// One job: the rooftop dojo at dusk. Dark and muted on purpose — the sky,
// city lights and lanterns stay dim so the fighters always pop against them.
// Everything here is drawn once per frame from a fixed seed; no randomness
// that could change between screenshot runs.

import { CFG } from './config.js';

// Fixed city windows so the skyline is identical every run.
const WINDOWS = [];
for (let i = 0; i < 90; i++) {
  const x = (i * 137.5) % 1280;
  const y = 300 + ((i * 61) % 150);
  WINDOWS.push({ x, y, lit: (i * 7) % 3 !== 0, w: 8 + ((i * 13) % 8) });
}

const LANTERNS = [
  { x: 150, y: 150, r: 26, hue: '#ff5a3c' },
  { x: 1130, y: 132, r: 30, hue: '#ffb347' },
  { x: 88, y: 268, r: 20, hue: '#ff5a3c' },
];

export function drawStage(ctx, t) {
  const { W, H, GROUND_Y } = CFG;

  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#12081f');
  sky.addColorStop(0.45, '#2b1030');
  sky.addColorStop(0.75, '#5a1f2b');
  sky.addColorStop(1, '#7a2f22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y + 4);

  // Low sun, half-sunk behind the skyline.
  const sun = ctx.createRadialGradient(880, 420, 10, 880, 420, 190);
  sun.addColorStop(0, 'rgba(255,150,70,0.85)');
  sun.addColorStop(0.5, 'rgba(255,90,50,0.35)');
  sun.addColorStop(1, 'rgba(255,90,50,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(640, 200, 480, 260);
  ctx.fillStyle = '#ff9a4d';
  ctx.beginPath();
  ctx.arc(880, 428, 46, 0, Math.PI * 2);
  ctx.fill();

  // Stars, faint, only high up.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 211.7) % W;
    const sy = (i * 47.3) % 150;
    ctx.globalAlpha = 0.15 + ((i * 37) % 10) / 40;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Far skyline — dark silhouettes.
  ctx.fillStyle = '#1b0f26';
  for (let i = 0; i < 16; i++) {
    const bw = 60 + ((i * 53) % 70);
    const bh = 90 + ((i * 97) % 130);
    const bx = i * 82 - 10;
    ctx.fillRect(bx, GROUND_Y - 150 - bh + 150 - 60, bw, bh + 60);
    if (i % 4 === 1) ctx.fillRect(bx + bw / 2 - 4, GROUND_Y - 150 - bh + 150 - 82, 8, 22);
  }

  // Near skyline with lit windows.
  ctx.fillStyle = '#241430';
  for (let i = 0; i < 12; i++) {
    const bw = 80 + ((i * 71) % 60);
    const bh = 60 + ((i * 43) % 90);
    const bx = i * 112 - 20;
    ctx.fillRect(bx, GROUND_Y - bh - 40, bw, bh + 40);
  }
  for (const wn of WINDOWS) {
    ctx.fillStyle = wn.lit ? 'rgba(255,196,90,0.75)' : 'rgba(120,110,160,0.35)';
    ctx.fillRect(wn.x, wn.y, wn.w, 10);
  }

  // Paper lanterns, gently swaying.
  for (const ln of LANTERNS) {
    const sway = Math.sin(t * 0.9 + ln.x) * 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ln.x, ln.y - ln.r - 26);
    ctx.lineTo(ln.x + sway, ln.y - ln.r);
    ctx.stroke();
    const glow = ctx.createRadialGradient(ln.x + sway, ln.y, 4, ln.x + sway, ln.y, ln.r * 2.2);
    glow.addColorStop(0, ln.hue + 'cc');
    glow.addColorStop(1, ln.hue + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(ln.x + sway - ln.r * 2.2, ln.y - ln.r * 2.2, ln.r * 4.4, ln.r * 4.4);
    ctx.fillStyle = ln.hue;
    ctx.beginPath();
    ctx.ellipse(ln.x + sway, ln.y, ln.r * 0.72, ln.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(ln.x + sway - ln.r * 0.5, ln.y - ln.r * 0.55, ln.r, 3);
    ctx.fillRect(ln.x + sway - ln.r * 0.5, ln.y + ln.r * 0.55 - 3, ln.r, 3);
  }

  // Rooftop floor — dark wooden planks with a centre fighting mat.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  floor.addColorStop(0, '#3a2418');
  floor.addColorStop(0.25, '#2c1a10');
  floor.addColorStop(1, '#160d08');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  for (let y = GROUND_Y + 14; y < H; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  for (let x = 40; x < W; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x - 18, H);
    ctx.stroke();
  }
  // Fighting mat: a muted crimson band with a thin gold edge.
  ctx.fillStyle = 'rgba(120,20,16,0.55)';
  ctx.fillRect(120, GROUND_Y + 8, W - 240, 34);
  ctx.strokeStyle = 'rgba(255,180,80,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(120, GROUND_Y + 8, W - 240, 34);
  ctx.fillStyle = 'rgba(255,200,120,0.35)';
  ctx.beginPath();
  ctx.arc(W / 2, GROUND_Y + 25, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,200,120,0.5)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER CLASH', W / 2, GROUND_Y + 29);
}
