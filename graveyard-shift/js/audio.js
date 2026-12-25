// All sound is made on the fly, so there are no audio files to load.
let ac, out, musicBus, noiseBuf, on = true, musicOn = true, mood = 'hub', timer, beat = 0, nextT = 0, tense = 0;

export function wake() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { ac = new A(); } catch { return; }
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = on ? .55 : 0; out.connect(comp);
    musicBus = ac.createGain(); musicBus.gain.value = musicOn ? .5 : 0; musicBus.connect(out);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextT = ac.currentTime + .1; timer = setInterval(music, 90);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function sleep() { ac?.suspend().catch(() => {}); }
export function setSound(s, m) { on = s; musicOn = m; if (ac) { out.gain.value = s ? .55 : 0; musicBus.gain.value = m ? .5 : 0; } }
export function setMood(m) { mood = m; }
export function setTension(t) { tense = t; }

function tone(f, to, dur, type = 'square', vol = .2, when = 0, bus = out) {
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
}
function hiss(dur, f, q = 1, vol = .3, type = 'bandpass', to = f, when = 0, bus = out) {
  const t = ac.currentTime + when, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
const S = {
  swing: () => hiss(.13, 900, 1.2, .16, 'bandpass', 2600),
  hit: () => { hiss(.09, 420, .8, .38, 'lowpass', 160); tone(170, 60, .09, 'triangle', .28); },
  crit: () => { hiss(.14, 700, .8, .45, 'lowpass', 160); tone(260, 50, .16, 'square', .16); },
  shot: () => { hiss(.05, 2600, 1, .2, 'highpass'); tone(520, 140, .06, 'square', .08); },
  zap: () => { tone(1500, 200, .12, 'sawtooth', .08); hiss(.1, 4200, 3, .16); },
  bigzap: () => { for (let i = 0; i < 4; i++) tone(1900 - i * 260, 120, .2, 'sawtooth', .08, i * .045); hiss(.4, 3200, 1, .24, 'bandpass', 500); },
  slam: () => { tone(120, 28, .45, 'sine', .7); hiss(.35, 500, .7, .5, 'lowpass', 70); },
  whirl: () => hiss(.22, 500, 1.4, .24, 'bandpass', 1500),
  shout: () => { tone(150, 210, .4, 'sawtooth', .16); tone(226, 315, .4, 'sawtooth', .1); },
  throw: () => hiss(.2, 600, 1, .16, 'bandpass', 1800),
  fire: () => hiss(.7, 700, .6, .42, 'lowpass', 180),
  rush: () => { for (let i = 0; i < 4; i++) tone(330 * (1 + i * .25), 380 * (1 + i * .25), .1, 'square', .08, i * .05); },
  dodge: () => hiss(.18, 380, .9, .22, 'bandpass', 1400),
  hurt: () => { tone(210, 80, .16, 'sawtooth', .2); hiss(.1, 300, .7, .3, 'lowpass'); },
  foeshot: () => tone(330, 620, .16, 'sine', .14),
  die: () => { tone(220, 46, .22, 'sawtooth', .1); hiss(.18, 320, .8, .24, 'lowpass', 90); },
  boom: () => { tone(90, 24, .6, 'sine', .7); hiss(.6, 900, .5, .55, 'lowpass', 70); },
  cash: () => { tone(1250, 1250, .05, 'square', .06); tone(1870, 1870, .1, 'square', .06, .05); },
  drink: () => { hiss(.12, 3000, 1, .2, 'highpass'); tone(300, 620, .25, 'sine', .16, .08); },
  item: () => { tone(660, 660, .08, 'triangle', .14); tone(880, 880, .12, 'triangle', .14, .07); },
  prime: () => [523, 659, 784].forEach((f, i) => tone(f, f, .3, 'triangle', .16, i * .08)),
  cursed: () => { [220, 277, 330, 440, 554, 880].forEach((f, i) => tone(f, f, .9, 'triangle', .15, i * .07)); tone(55, 55, 1.4, 'sawtooth', .12); },
  level: () => [392, 494, 587, 784, 988].forEach((f, i) => tone(f, f, .45, 'square', .07, i * .08)),
  ui: () => tone(700, 900, .05, 'sine', .1),
  no: () => tone(180, 130, .14, 'square', .08),
  smash: () => { hiss(.18, 1800, .7, .3, 'bandpass', 500); tone(240, 90, .12, 'triangle', .2); },
  train: () => { [311, 370, 415, 554].forEach(f => tone(f, f * .98, 1.1, 'sawtooth', .07)); hiss(1.1, 300, .5, .5, 'lowpass', 900); },
  roar: () => { tone(80, 40, 1.2, 'sawtooth', .3); tone(121, 52, 1.2, 'sawtooth', .22); hiss(1.1, 300, 1, .4, 'lowpass', 100); },
  stairs: () => [0, .16, .32, .48].forEach((t, i) => { hiss(.08, 260 - i * 30, 1, .3, 'lowpass', 100, t); }),
  dead: () => [330, 294, 247, 165].forEach((f, i) => tone(f, f * .97, .7, 'triangle', .18, i * .26)),
};
const last = {};
export function sfx(n) {
  if (!ac || !on || ac.state !== 'running') return;
  const t = ac.currentTime; if (last[n] && t - last[n] < .045) return; last[n] = t; S[n]?.();
}

// A slow, uneasy loop: a drone, a bass pulse and sparse notes that change with the place.
const KEYS = {
  hub: { root: 55, bpm: 66, notes: [0, 3, 7, 10, 12, 15], drum: 0 }, subway: { root: 49, bpm: 84, notes: [0, 1, 7, 8, 12], drum: .6 },
  mall: { root: 58.3, bpm: 92, notes: [0, 4, 6, 7, 11, 12], drum: .7 }, tower: { root: 43.7, bpm: 100, notes: [0, 1, 6, 7, 13], drum: 1 },
};
const semi = n => Math.pow(2, n / 12);
function music() {
  if (!ac || ac.state !== 'running' || !on || !musicOn) { if (ac) nextT = ac.currentTime + .1; return; }
  if (nextT < ac.currentTime - 1) nextT = ac.currentTime + .1;
  while (nextT < ac.currentTime + .25) {
    const k = KEYS[mood] || KEYS.hub, st = 60 / (k.bpm + tense * 24) / 2, w = Math.max(0, nextT - ac.currentTime), b = beat % 32;
    if (b === 0) for (const [m, v] of [[1, .13], [1.498, .06], [2.006, .05]]) pad(k.root * m, st * 33, v, w);
    if (b === 16 && Math.random() < .7) pad(k.root * semi(k.notes[1]) * 2, st * 15, .045, w);
    if (b % 4 === 0 || (tense && b % 2 === 0)) tone(k.root * (b >= 24 ? semi(k.notes[1]) : 1), k.root * .98, st * 1.7, 'triangle', .26, w, musicBus);
    if (k.drum || tense) { if (b % 8 === 0) tone(105, 36, .22, 'sine', .4 * (k.drum || .7), w, musicBus); if (b % 8 === 4) hiss(.12, 1500, .8, .1 * (k.drum || .7), 'bandpass', 700, w, musicBus); if (b % 2 && Math.random() < .5 + tense * .4) hiss(.03, 7000, 1, .05, 'highpass', 7000, w, musicBus); }
    if (Math.random() < (mood === 'hub' ? .24 : .13)) { const f = k.root * 8 * semi(k.notes[Math.floor(Math.random() * k.notes.length)]); tone(f, f, 1.3, mood === 'mall' ? 'triangle' : 'sine', .075, w, musicBus); tone(f, f, 1, 'sine', .028, w + st * 1.5, musicBus); }
    beat++; nextT += st;
  }
}
function pad(f, dur, vol, when) {
  const t = ac.currentTime + when, o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(130, t); l.frequency.linearRampToValueAtTime(420, t + dur / 2); l.frequency.linearRampToValueAtTime(130, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(l).connect(g).connect(musicBus); o.start(t); o.stop(t + dur + .05);
}
