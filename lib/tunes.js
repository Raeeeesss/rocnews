/**
 * Short tunes for special days, played by the page itself with Web Audio (no
 * sound files). Browsers do not let a web notification choose its own sound, so
 * these play only while RocNews is open. Christmas is the "Jingle Bells" chorus
 * (1857) and New Year is "Auld Lang Syne" (1788), both out of copyright; the
 * others are our own few notes.
 * Each note is [MIDI number, start beat, length in beats]; drums are [start beat, strength].
 */
const TUNES = {
  christmas: { bpm: 200, voice: 'bell', notes: [[76, 0, 1], [76, 1, 1], [76, 2, 2], [76, 4, 1], [76, 5, 1], [76, 6, 2], [76, 8, 1], [79, 9, 1], [72, 10, 1.5], [74, 11.5, 0.5], [76, 12, 4]], jingle: 14 },
  newyear: { bpm: 132, voice: 'bell', notes: [[67, 0, 1], [72, 1, 1.5], [72, 2.5, 0.5], [72, 3, 1], [76, 4, 1], [74, 5, 1.5], [72, 6.5, 0.5], [74, 7, 1], [76, 8, 3], [84, 8, 3]] },
  onam: { bpm: 150, voice: 'pluck', notes: [[67, 0, 1], [69, 1, 1], [72, 2, 1], [74, 3, 1], [76, 4, 1.5], [74, 5.5, 0.5], [72, 6, 2]], drums: [[0, 1], [0.5, 0.5], [1, 0.7], [1.5, 0.5], [2, 1], [2.5, 0.5], [3, 0.7], [3.25, 0.5], [3.5, 0.7], [3.75, 0.5], [4, 1], [4.5, 0.6], [5, 0.8], [5.25, 0.6], [5.5, 0.8], [5.75, 0.6], [6, 1]] },
  vishu: { bpm: 120, voice: 'pluck', notes: [[72, 0, 1], [76, 0.5, 1], [79, 1, 1], [81, 1.5, 1], [79, 2.5, 0.5], [84, 3, 3]] },
  diwali: { bpm: 170, voice: 'bell', notes: [[72, 0, 0.5], [76, 0.5, 0.5], [79, 1, 0.5], [84, 1.5, 1], [81, 2.5, 0.5], [84, 3, 0.5], [88, 3.5, 3]], jingle: 4 },
  eid: { bpm: 96, voice: 'soft', notes: [[69, 0, 1], [72, 1, 0.5], [74, 1.5, 0.5], [76, 2, 1.5], [74, 3.5, 0.5], [72, 4, 0.5], [74, 4.5, 2.5]] },
  republic: { bpm: 126, voice: 'soft', notes: [[67, 0, 0.75], [67, 0.75, 0.25], [72, 1, 1], [76, 2, 1], [79, 3, 3], [72, 3, 3], [76, 3, 3]], drums: [[0, 0.8], [1, 1], [2, 0.8], [3, 1]] },
  chime: { bpm: 120, voice: 'bell', notes: [[72, 0, 1], [76, 0.5, 1], [79, 1, 1], [84, 1.5, 3]] },
};
TUNES.independence = TUNES.republic;

const PARTIALS = {
  bell: { type: 'sine', parts: [[1, 1], [2, 0.45], [3, 0.2], [4.2, 0.12]], ring: 1.1 },
  pluck: { type: 'triangle', parts: [[1, 1], [2, 0.3]], ring: 0.5 },
  soft: { type: 'triangle', parts: [[1, 1], [2, 0.15]], ring: 0.7 },
};

export const tuneFor = (id) => TUNES[id] || TUNES.chime;

/** Seconds a tune lasts, ringing out included. */
export function tuneSeconds(id) {
  const t = tuneFor(id);
  return Math.max(...t.notes.map(([, at, len]) => at + len)) * (60 / t.bpm) + PARTIALS[t.voice].ring;
}

function noise(ctx) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Schedules a tune on an AudioContext (or OfflineAudioContext), starting now. */
export function playTune(ctx, id, { volume = 0.22 } = {}) {
  const tune = tuneFor(id);
  const { type, parts, ring } = PARTIALS[tune.voice];
  const beat = 60 / tune.bpm;
  const t0 = ctx.currentTime + 0.05;
  const out = ctx.createGain();
  out.gain.value = volume;
  out.connect(ctx.destination);

  const tone = (freq, at, seconds, level, wave) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(level, at + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(env).connect(out);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
    return osc;
  };
  for (const [midi, start, len] of tune.notes) {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    for (const [ratio, level] of parts) tone(freq * ratio, t0 + start * beat, (len * beat + ring) / Math.sqrt(ratio), level * 0.6, type);
  }
  for (const [start, level] of tune.drums || []) {
    const at = t0 + start * beat;
    tone(190, at, 0.16, level * 0.9, 'sine').frequency.exponentialRampToValueAtTime(85, at + 0.14);
  }
  if (tune.jingle) {
    const shaker = noise(ctx);
    for (let i = 0; i < tune.jingle; i += 1) {
      const src = ctx.createBufferSource();
      const high = ctx.createBiquadFilter();
      const env = ctx.createGain();
      const at = t0 + i * beat;
      src.buffer = shaker;
      high.type = 'highpass';
      high.frequency.value = 7000;
      env.gain.setValueAtTime(0.25, at);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
      src.connect(high).connect(env).connect(out);
      src.start(at);
    }
  }
}
