// WebAudio synth sounds, no files: a soft plip for planting, a splash for
// watering, a two-note chime for harvest, a bright blip for coins, and a low
// buzz when the game refuses an action. Nothing here runs until the player
// first interacts, so browsers allow the AudioContext.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = undefined;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context || null;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + when);
    amp.gain.setValueAtTime(0.0001, ctx.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + when + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  function splash() {
    const ctx = ensure();
    if (!ctx) return;
    // Filtered noise falling in pitch reads as water.
    const length = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(500, ctx.currentTime + 0.18);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.25, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    noise.connect(filter).connect(amp).connect(ctx.destination);
    noise.start();
  }

  return {
    plant() { tone(420, 0.12, 'sine', 0.18); tone(640, 0.1, 'sine', 0.12, 0.05); },
    water() { splash(); },
    harvest() { tone(660, 0.12, 'triangle', 0.2); tone(880, 0.18, 'triangle', 0.2, 0.09); },
    coin() { tone(1180, 0.1, 'sine', 0.16); tone(1560, 0.14, 'sine', 0.14, 0.07); },
    denied() { tone(140, 0.18, 'square', 0.1); },
    day() { tone(523, 0.14, 'triangle', 0.16); tone(784, 0.2, 'triangle', 0.16, 0.1); },
    over() { tone(392, 0.2, 'triangle', 0.18); tone(523, 0.2, 'triangle', 0.18, 0.15); tone(659, 0.34, 'triangle', 0.18, 0.3); },
  };
}
