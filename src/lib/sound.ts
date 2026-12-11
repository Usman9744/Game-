// Tiny synthesized sound effects (no audio files needed).
let ctx: AudioContext | null = null;
let muted = localStorage.getItem('gm-muted') === '1';

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem('gm-muted', m ? '1' : '0');
}

function tone(freq: number, dur = 0.12, type: OscillatorType = 'sine', gain = 0.08, delay = 0) {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    /* audio not available */
  }
}

export const sfx = {
  join: () => { tone(523, 0.1, 'triangle'); tone(784, 0.15, 'triangle', 0.08, 0.08); },
  lock: () => tone(880, 0.08, 'square', 0.04),
  tick: () => tone(1200, 0.05, 'square', 0.03),
  pop: (i = 0) => tone(400 + (i % 8) * 60, 0.09, 'triangle', 0.06),
  objection: () => { tone(220, 0.25, 'sawtooth', 0.07); tone(165, 0.35, 'sawtooth', 0.07, 0.18); },
  merge: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, i * 0.08)),
  reject: () => { tone(300, 0.2, 'square', 0.05); tone(200, 0.3, 'square', 0.05, 0.15); },
  fanfare: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, i * 0.13)),
  start: () => [392, 523, 659].forEach((f, i) => tone(f, 0.15, 'triangle', 0.07, i * 0.09)),
};
