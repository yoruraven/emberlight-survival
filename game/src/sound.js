// Synthesized sound, no assets: every effect is a few oscillators or a burst of
// filtered noise through one shared AudioContext, created on the first gesture.
export function createSound() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, duration, type = 'sine', volume = 1, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function noise(duration, filterFrequency = 1200, volume = 0.8, delay = 0) {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    chop() {
      noise(0.09, 900, 0.9);
      tone(140, 0.08, 'triangle', 0.5, 70);
    },
    pickup() {
      tone(660, 0.1, 'sine', 0.7, 990);
    },
    craft() {
      tone(392, 0.12, 'triangle', 0.7);
      tone(587, 0.16, 'triangle', 0.7, null, 0.09);
      tone(784, 0.22, 'sine', 0.5, null, 0.18);
    },
    eat() {
      tone(520, 0.09, 'sine', 0.6, 700);
      tone(780, 0.12, 'sine', 0.5, null, 0.08);
    },
    hurt() {
      tone(220, 0.25, 'sawtooth', 0.5, 90);
      noise(0.15, 500, 0.6);
    },
    wispDie() {
      tone(880, 0.35, 'sine', 0.5, 140);
      noise(0.25, 2400, 0.35);
    },
    snare() {
      tone(1200, 0.08, 'square', 0.35, 900);
      tone(300, 0.2, 'triangle', 0.5, 120);
    },
    dawn() {
      tone(523, 0.3, 'sine', 0.5);
      tone(659, 0.3, 'sine', 0.5, null, 0.12);
      tone(784, 0.45, 'sine', 0.5, null, 0.24);
    },
    win() {
      [523, 659, 784, 1047].forEach((frequency, i) => tone(frequency, 0.35, 'triangle', 0.6, null, i * 0.14));
    },
    lose() {
      [392, 330, 262, 196].forEach((frequency, i) => tone(frequency, 0.4, 'triangle', 0.5, null, i * 0.18));
    },
  };
}
