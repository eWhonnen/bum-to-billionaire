const paths = {
  team: '<circle cx="9" cy="8" r="3"/><path d="M3 19v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3M16 5a3 3 0 0 1 0 6m2 2a4 4 0 0 1 3 4v2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10 5h4m-3 13h2"/>',
  pause: '<path d="M9 5H7v14h2zm8 0h-2v14h2z"/>',
  play: '<path d="m9 5 10 7-10 7z"/>',
  fast: '<path d="m4 5 8 7-8 7zm9 0 8 7-8 7z"/>',
  rotate: '<path d="M3 12a9 9 0 1 1 3 7l-3-3m0 5v-5h5"/>',
  left: '<path d="M6 11a7 7 0 1 1 1 6M6 5v6h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
  box: '<path d="m3 7 9-4 9 4v10l-9 4-9-4zm0 0 9 4 9-4m-9 4v10M7 5l10 4"/>',
  key: '<circle cx="8" cy="10" r="5"/><path d="m11 13 8 8m-3-3 3-3"/>',
};

export const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;

let context, ambiance, streetFilter, streetVolume;
export function audioContext() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return null;
  context ??= new Context();
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
}

export function ambientAudio(on) {
  if (on && !ambiance) {
    const audio = audioContext();
    if (!audio) return;
    const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    let sample = 0;
    for (let i = 0; i < samples.length; i++) {
      sample = (sample + (Math.random() * 2 - 1) * 0.035) / 1.034;
      samples[i] = sample;
    }
    const air = audio.createBufferSource();
    air.buffer = buffer;
    air.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 265;
    const volume = audio.createGain();
    volume.gain.value = 0.17;
    air.connect(filter).connect(volume).connect(audio.destination);
    air.start();
    ambiance = air;
    streetFilter = filter;
    streetVolume = volume;
  } else if (!on && ambiance) {
    ambiance.stop();
    ambiance = streetFilter = streetVolume = undefined;
  }
}

export function streetMix(proximity) {
  if (!streetFilter || !streetVolume) return;
  const time = context.currentTime;
  streetFilter.frequency.setTargetAtTime(205 + proximity * 360, time, 0.32);
  streetVolume.gain.setTargetAtTime(0.12 + proximity * 0.095, time, 0.32);
}
