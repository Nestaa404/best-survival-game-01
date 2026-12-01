// audio.js — every sound is synthesized with WebAudio: no audio files, no network.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let ambientTimer = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; return muted; },
    chop(kind) {
      if (kind === 'tree') { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.25, 70); }
      else if (kind === 'rock') { tone(220, 0.07, 'square', 0.12, 110); noise(0.05, 0.3, 2400); }
      else { tone(520, 0.07, 'sine', 0.2, 760); }
    },
    swing() { noise(0.06, 0.12, 1800); },
    hit() { noise(0.08, 0.5, 1200); tone(180, 0.1, 'square', 0.2, 90); },
    pickup() { tone(660, 0.09, 'sine', 0.22, 990); },
    craft() { tone(523, 0.12, 'sine', 0.2); setTimeout(() => tone(784, 0.16, 'sine', 0.2), 90); },
    deny() { tone(160, 0.14, 'square', 0.12, 120); },
    eat() { tone(440, 0.08, 'sine', 0.2, 620); setTimeout(() => tone(587, 0.1, 'sine', 0.18), 80); },
    hurt() { tone(110, 0.25, 'sawtooth', 0.3, 55); noise(0.15, 0.35, 700); },
    wolfDown() { tone(392, 0.14, 'sine', 0.2, 523); },
    growl() { tone(70, 0.7, 'sawtooth', 0.22, 45); tone(93, 0.6, 'sawtooth', 0.12, 60); },
    dawn() { tone(523, 0.2, 'sine', 0.18); setTimeout(() => tone(659, 0.2, 'sine', 0.18), 140); setTimeout(() => tone(784, 0.3, 'sine', 0.18), 280); },
    dusk() { tone(392, 0.25, 'sine', 0.16, 330); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.22), i * 150)); },
    lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.2), i * 220)); },
    // Soft wind/bird ambience, called from the game loop with the time of day.
    ambient(dt, isNight, rain) {
      if (!ensure() || muted) return;
      ambientTimer -= dt;
      if (ambientTimer > 0) return;
      ambientTimer = 2.5 + Math.random() * 2;
      if (rain) {
        noise(1.2, 0.05, 1400);
      } else if (!isNight && Math.random() < 0.6) {
        tone(2400 + Math.random() * 800, 0.12, 'sine', 0.03, 1800);
        setTimeout(() => tone(2600 + Math.random() * 600, 0.1, 'sine', 0.025), 140);
      } else if (isNight && Math.random() < 0.4) {
        tone(1800, 0.2, 'sine', 0.02, 1500);
      }
    },
  };
}
