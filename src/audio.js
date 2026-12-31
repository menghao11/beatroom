// Each voice is a playable drum one-shot. An audio clock schedules the click and demo.
let context;
let output;
let noise;
let audible = true;
export function audioClock() {
  if (context) return context;
  context = new AudioContext();
  output = context.createGain();
  output.gain.value = audible ? .73 : 0;
  const limiter = context.createDynamicsCompressor();
  output.connect(limiter).connect(context.destination);
  noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
  return context;
}
export function mute(muted) {
  audible = !muted;
  if (output) output.gain.setTargetAtTime(audible ? .73 : 0, context.currentTime, .015);
}
function envelope(source, target, at, duration, gain) {
  const volume = context.createGain();
  volume.gain.setValueAtTime(.0001, at);
  volume.gain.exponentialRampToValueAtTime(gain, at + .003);
  volume.gain.exponentialRampToValueAtTime(.0001, at + duration);
  source.connect(volume).connect(target);
  source.start(at);
  source.stop(at + duration + .008);
}
function tone(at, frequency, end, duration, gain, type = 'sine', outputNode = output) {
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, at);
  osc.frequency.exponentialRampToValueAtTime(end, at + duration * .58);
  envelope(osc, outputNode, at, duration, gain);
}
function filteredNoise(at, type, frequency, duration, gain, outputNode = output) {
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  envelope(source, filter, at, duration, gain);
  filter.connect(outputNode);
}
export function sound(id, at, outputNode) {
  audioClock();
  at = Math.max(at ?? context.currentTime, context.currentTime);
  const freqs = { high:215, mid:160, floor:113 };
  if (id === 'kick') {
    tone(at, 151, 44, .34, .92, 'sine', outputNode);
    filteredNoise(at, 'lowpass', 850, .042, .16, outputNode);
  } else if (id === 'snare') {
    tone(at, 220, 126, .126, .34, 'triangle', outputNode);
    filteredNoise(at, 'highpass', 1020, .20, .61, outputNode);
  } else if (id in freqs) {
    tone(at, freqs[id] * 1.32, freqs[id], .33, .63, 'sine', outputNode);
    tone(at, freqs[id] * 2.11, freqs[id] * 1.89, .14, .15, 'triangle', outputNode);
    filteredNoise(at, 'lowpass', 1880, .052, .17, outputNode);
  } else if (id === 'hat') {
    filteredNoise(at, 'highpass', 6900, .095, .33, outputNode);
    tone(at, 3911, 3722, .032, .028, 'triangle', outputNode);
  } else if (id === 'crash' || id === 'ride') {
    const crash = id === 'crash';
    filteredNoise(at, 'highpass', crash ? 3720 : 5500, crash ? 1.3 : .60, crash ? .51 : .23, outputNode);
    tone(at, crash ? 833 : 2210, crash ? 820 : 2100, crash ? .60 : .41, .09, 'triangle', outputNode);
    tone(at, 4111, 4011, .42, .055, 'sine', outputNode);
  } else {
    tone(at, id === 'accent' ? 1260 : 830, id === 'accent' ? 1000 : 650, .07, .22, 'triangle', outputNode);
  }
}
export function transportOutput() {
  const bus = audioClock().createGain();
  bus.connect(output);
  return bus;
}

export function playBacking(buffer, start, offset, bus) {
  const source = audioClock().createBufferSource();
  source.buffer = buffer;
  source.connect(bus);
  source.start(start, offset);
  return source;
}

export function crowdCheer(bus, strength) {
  const clock = audioClock();
  const at = clock.currentTime;
  filteredNoise(at, 'bandpass', 820, 1.5, .18 + .19*strength,bus);
  filteredNoise(at+.08, 'bandpass', 1360, 1.15, .08 + .11*strength,bus);
  tone(at+.085, 1470, 2390, .43, .075, 'sine',bus);
  tone(at+.32, 2005, 1200, .31, .053, 'sine',bus);
  tone(at+.58, 1280, 2080, .35, .045, 'sine',bus);
}
