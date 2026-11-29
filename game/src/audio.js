// EMBER CLASH — sound. One job: WebAudio synth SFX + a simple music loop.
// No audio files, no network. Everything is oscillators + noise through one AudioContext,
// created lazily on the first user gesture (browsers block audio before that).
let ctx = null;
let master = null;
let musicTimer = null;
let musicStep = 0;

export function ensureAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  } catch (e) {
    return false;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !master) return;
  try {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch (e) { /* audio must never break the game */ }
}

function noise(dur, vol, lowpass) {
  if (!ctx || !master) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
  } catch (e) { /* audio must never break the game */ }
}

export const sfx = {
  hit() { tone(160, 0.12, 'square', 0.5, 60); noise(0.09, 0.4, 900); },
  heavyHit() { tone(110, 0.2, 'square', 0.6, 40); noise(0.16, 0.5, 700); },
  block() { tone(1200, 0.06, 'square', 0.25, 900); tone(2400, 0.05, 'sine', 0.15); },
  whoosh() { noise(0.14, 0.25, 2400); },
  jump() { tone(280, 0.12, 'sine', 0.2, 560); },
  ko() { tone(70, 0.7, 'sawtooth', 0.7, 28); noise(0.6, 0.6, 500); tone(140, 0.5, 'square', 0.4, 35); },
  round() { tone(523, 0.12, 'square', 0.3); tone(784, 0.18, 'square', 0.3); },
  select() { tone(660, 0.08, 'square', 0.3); tone(880, 0.1, 'square', 0.3); },
};

// A tense little loop: driving bass + sparse lead, 8 steps at 132 BPM.
const BASS = [55, 0, 55, 65.4, 55, 0, 82.4, 73.4];
const LEAD = [440, 0, 523, 0, 659, 0, 587, 0];
export function startMusic() {
  if (!ctx || musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const i = musicStep % 8;
    musicStep++;
    if (BASS[i]) tone(BASS[i], 0.22, 'triangle', 0.28);
    if (LEAD[i]) tone(LEAD[i], 0.18, 'square', 0.07);
    if (musicStep % 4 === 0) noise(0.03, 0.08, 4000);
  }, 227);
}
export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
