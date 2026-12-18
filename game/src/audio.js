// Tiny WebAudio synth — no audio files, no network. Short shaped blips for
// playing a card, striking, taking damage and the end of the duel.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.12, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.06, 'triangle', 0.05),
  play: () => { tone(392, 0.1, 'triangle', 0.07); tone(587, 0.14, 'triangle', 0.07, null, 0.07); },
  spell: () => tone(880, 0.22, 'sine', 0.07, 440),
  hit: () => tone(160, 0.16, 'sawtooth', 0.09, 70),
  hurt: () => tone(220, 0.2, 'square', 0.06, 110),
  heal: () => { tone(523, 0.12, 'sine', 0.06); tone(784, 0.18, 'sine', 0.06, null, 0.1); },
  turn: () => tone(440, 0.09, 'triangle', 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, null, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, null, i * 0.16)),
};
