// EMBER CLASH — sound.
// One job: every sound is synthesized with WebAudio — no audio files, no
// network. The context is created lazily on the first real gesture, so a
// page load or a screenshot run stays silent and error-free.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    musicOn: false,
    musicTimer: null,
    beat: 0,
  };
}

// Call from a key/click handler. Safe to call repeatedly; no-ops after init.
export function unlockAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.42;
    audio.master.connect(audio.ctx.destination);
  } catch (err) {
    audio.ctx = null; // sound stays off; the game must never crash over audio
  }
}

function tone(audio, { freq, freqEnd, dur, type, vol, when = 0 }) {
  if (!audio.ctx || !audio.master) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(audio, { dur, vol, filterFreq, when = 0 }) {
  if (!audio.ctx || !audio.master) return;
  const t0 = audio.ctx.currentTime + when;
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filt = audio.ctx.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = filterFreq;
  filt.Q.value = 0.9;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filt);
  filt.connect(g);
  g.connect(audio.master);
  src.start(t0);
}

export const sfx = {
  hit(audio) { noise(audio, { dur: 0.12, vol: 0.9, filterFreq: 900 }); tone(audio, { freq: 180, freqEnd: 60, dur: 0.12, type: 'square', vol: 0.5 }); },
  heavy(audio) { noise(audio, { dur: 0.2, vol: 1.0, filterFreq: 500 }); tone(audio, { freq: 120, freqEnd: 40, dur: 0.22, type: 'sawtooth', vol: 0.55 }); },
  block(audio) { tone(audio, { freq: 620, freqEnd: 520, dur: 0.07, type: 'triangle', vol: 0.5 }); noise(audio, { dur: 0.06, vol: 0.35, filterFreq: 2400 }); },
  whoosh(audio) { noise(audio, { dur: 0.16, vol: 0.4, filterFreq: 1400 }); },
  jump(audio) { tone(audio, { freq: 300, freqEnd: 560, dur: 0.12, type: 'sine', vol: 0.3 }); },
  fireball(audio) { noise(audio, { dur: 0.3, vol: 0.5, filterFreq: 700 }); tone(audio, { freq: 220, freqEnd: 90, dur: 0.28, type: 'sawtooth', vol: 0.25 }); },
  ko(audio) {
    tone(audio, { freq: 220, freqEnd: 36, dur: 0.7, type: 'sawtooth', vol: 0.7 });
    noise(audio, { dur: 0.5, vol: 0.9, filterFreq: 300 });
    tone(audio, { freq: 440, freqEnd: 440, dur: 0.1, type: 'square', vol: 0.3, when: 0.05 });
  },
  ui(audio) { tone(audio, { freq: 740, freqEnd: 980, dur: 0.08, type: 'sine', vol: 0.35 }); },
  round(audio) { tone(audio, { freq: 523, dur: 0.14, type: 'square', vol: 0.35 }); tone(audio, { freq: 784, dur: 0.22, type: 'square', vol: 0.35, when: 0.14 }); },
};

// A quiet two-bar loop: low pulse + sparse plucks. Starts on first gesture,
// stops on mute. Deliberately sparse so it never fights the hit sounds.
export function startMusic(audio) {
  if (!audio.ctx || audio.musicOn) return;
  audio.musicOn = true;
  const bassNotes = [55, 55, 65.41, 49];
  const pluckNotes = [220, 261.63, 329.63, 392];
  audio.musicTimer = window.setInterval(() => {
    if (!audio.ctx || audio.ctx.state !== 'running') return;
    const step = audio.beat % 8;
    if (step % 2 === 0) tone(audio, { freq: bassNotes[((audio.beat / 2) | 0) % 4], dur: 0.5, type: 'triangle', vol: 0.16 });
    if (step === 0 || step === 3 || step === 6) {
      tone(audio, { freq: pluckNotes[(audio.beat * 7) % 4], dur: 0.24, type: 'sine', vol: 0.1 });
    }
    audio.beat += 1;
  }, 240);
}

export function stopMusic(audio) {
  audio.musicOn = false;
  if (audio.musicTimer) { window.clearInterval(audio.musicTimer); audio.musicTimer = null; }
}
