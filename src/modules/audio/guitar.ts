import { stringFrequencies } from "../../shared/chords.ts";

export type Guitar = {
  resume: () => Promise<void>;
  strum: (frets: readonly number[], when?: number) => void;
  level: () => number;
};

// A live DelayNode adds 128 samples and the note comes out flat.
function renderPluck(sampleRate: number, frequency: number): Float32Array {
  const seconds = 1.5;
  const length = Math.floor(sampleRate * seconds);
  const out = new Float32Array(length);
  const period = Math.max(2, Math.round(sampleRate / frequency));
  const delay = new Float32Array(period);
  let index = 0;
  const impulse = Math.max(1, Math.round(sampleRate * 0.003));
  const feedback = 0.992;
  let peak = 0.0001;

  for (let sampleIndex = 0; sampleIndex < length; sampleIndex += 1) {
    const noise = sampleIndex < impulse ? Math.random() * 2 - 1 : 0;
    const averaged = (delay[index] + delay[(index + 1) % period]) * 0.5;
    const sample = noise + feedback * averaged;
    delay[index] = sample;
    out[sampleIndex] = sample;
    const abs = sample < 0 ? -sample : sample;
    if (abs > peak) peak = abs;
    index += 1;
    if (index >= period) index = 0;
  }

  const scale = 0.85 / peak;
  const fade = Math.round(sampleRate * 0.02);
  for (let sampleIndex = 0; sampleIndex < length; sampleIndex += 1) {
    let value = out[sampleIndex] * scale;
    if (sampleIndex >= length - fade) value *= (length - sampleIndex) / fade;
    out[sampleIndex] = value;
  }
  return out;
}

export function createGuitar(): Guitar {
  const ctx = new AudioContext();
  const nylon = ctx.createBiquadFilter();
  nylon.type = "highshelf";
  nylon.frequency.value = 2500;
  nylon.gain.value = -8;

  const body = ctx.createBiquadFilter();
  body.type = "lowshelf";
  body.frequency.value = 180;
  body.gain.value = 5;

  const air = ctx.createBiquadFilter();
  air.type = "peaking";
  air.frequency.value = 280;
  air.Q.value = 0.7;
  air.gain.value = 3;

  const master = ctx.createGain();
  master.gain.value = 0.9;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 12;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.2;

  nylon.connect(body);
  body.connect(air);
  air.connect(master);
  master.connect(compressor);
  compressor.connect(ctx.destination);

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  master.connect(analyser);
  const time = new Uint8Array(analyser.fftSize);

  return {
    resume: () => (ctx.state === "suspended" ? ctx.resume() : Promise.resolve()),
    strum(frets, when = ctx.currentTime) {
      stringFrequencies(frets).forEach((frequency, index) => {
        const rendered = renderPluck(ctx.sampleRate, frequency);
        const buffer = ctx.createBuffer(1, rendered.length, ctx.sampleRate);
        buffer.getChannelData(0).set(rendered);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = 0.34;
        source.connect(gain);
        gain.connect(nylon);
        const start = when + index * 0.018;
        source.start(start);
        source.stop(start + buffer.duration);
      });
    },
    level() {
      analyser.getByteTimeDomainData(time);
      let sum = 0;
      for (let index = 0; index < time.length; index += 1) {
        const sample = (time[index] - 128) / 128;
        sum += sample * sample;
      }
      return Math.sqrt(sum / time.length);
    },
  };
}

if (import.meta.env.DEV) {
  Object.assign(window, { __createGuitar: createGuitar });
}
