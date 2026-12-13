// Synthesised sound: no audio files. Short WebAudio envelopes for steps,
// steel, arrows, fire, healing and the chapter fanfares. Starts on the first
// user gesture, as browsers require; M mutes.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.15, filterFreq = 1200, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  step() { noise(0.05, 0.05, 500); },
  move() { tone(330, 0.09, 'triangle', 0.07, 440); },
  sword() { noise(0.14, 0.2, 3200); tone(180, 0.12, 'square', 0.06, 90); },
  bow() { noise(0.1, 0.12, 2400); tone(900, 0.16, 'sine', 0.05, 300); },
  fire() { noise(0.35, 0.22, 700); tone(140, 0.3, 'sawtooth', 0.05, 60); },
  heal() { tone(523, 0.18, 'sine', 0.1); tone(784, 0.24, 'sine', 0.1, null, 0.1); },
  miss() { noise(0.12, 0.1, 1800); tone(500, 0.12, 'sine', 0.04, 240); },
  crit() { noise(0.2, 0.26, 3800); tone(1200, 0.2, 'triangle', 0.12, 500); },
  death() { tone(220, 0.4, 'triangle', 0.14, 55); noise(0.3, 0.12, 400); },
  guard() { tone(392, 0.16, 'triangle', 0.1); tone(587, 0.2, 'triangle', 0.08, null, 0.08); },
  beacon() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, null, i * 0.09)); },
  turn() { tone(440, 0.1, 'triangle', 0.07); tone(554, 0.12, 'triangle', 0.07, null, 0.07); },
  victory() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.34, 'triangle', 0.12, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.16)); },
  denied() { tone(160, 0.12, 'square', 0.05, 120); },
};
