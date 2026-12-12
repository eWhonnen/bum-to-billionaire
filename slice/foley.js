let noise;
function noiseBuffer(audio) {
  if (noise?.sampleRate === audio.sampleRate) return noise;
  noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.46), audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return noise;
}

const textures = {
  pack: [[0, 1780, 0.16, 0.08], [0.15, 920, 0.07, 0.045], [0.24, 290, 0.06, 0.05]],
  ship: [[0, 510, 0.11, 0.07], [0.12, 2240, 0.06, 0.045]],
  steps: [[0, 315, 0.065, 0.025]],
  door: [[0, 810, 0.30, 0.025], [0.27, 300, 0.08, 0.032]],
  lease: [[0, 560, 0.22, 0.07], [0.29, 1300, 0.18, 0.05]],
  reward: [[0, 1210, 0.28, 0.035], [0.24, 2360, 0.19, 0.035]],
  sign: [[0, 2530, 0.13, 0.042]],
  stage: [[0, 450, 0.10, 0.055], [0.18, 305, 0.17, 0.045]],
};

export function foley(audio, event, volume = 1) {
  if (audio?.state !== 'running') return;
  for (const [delay, frequency, length, level] of textures[event] ?? []) {
    const start = audio.currentTime + delay;
    const source = audio.createBufferSource();
    source.buffer = noiseBuffer(audio);
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(frequency, start);
    band.Q.value = event === 'pack' ? 1.35 : 0.75;
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(level * volume, start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(band).connect(envelope).connect(audio.destination);
    source.start(start, 0, length);
  }
}
