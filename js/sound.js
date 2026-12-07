'use strict';
// =====================================================================
//  sound.js – guinea pig sounds, generated with the Web Audio API
//  (no sound files needed). M = sound on/off.
// =====================================================================

const SOUND = {
  VOLUME: 0.35,   // overall volume (0–1)
  muted: false,
};

let audioCtx = null;
let noiseBuf = null;

// Browsers only allow sound after the first key press or click,
// so the audio is created/woken up on the first input.
function wakeAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    noiseBuf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.1), audioCtx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
addEventListener('keydown', e => {
  wakeAudio();
  if (e.code === 'KeyM' && !e.repeat) SOUND.muted = !SOUND.muted;
});
addEventListener('pointerdown', wakeAudio);

function soundReady() {
  return !SOUND.muted && audioCtx && audioCtx.state === 'running';
}

// a little random variation so repeated sounds aren't identical
function vary(x) { return x * (0.94 + Math.random() * 0.12); }

// One "wheek": a whistle that swoops up fast, holds and dips a little at the end.
// Two sine waves (base tone + softer octave) make it sound fuller than a plain beep.
// trill = how fast the voice trembles (Hz), depth = how much (Hz), rise = how high it swoops
function wheek(start, f, dur, vol, trill = 38, depth = 25, rise = 1.5) {
  const out = audioCtx.createGain();
  out.gain.setValueAtTime(0.0001, start);
  out.gain.exponentialRampToValueAtTime(vol * SOUND.VOLUME, start + 0.025);
  out.gain.setValueAtTime(vol * SOUND.VOLUME, start + dur * 0.6);
  out.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  out.connect(audioCtx.destination);

  const lfo = audioCtx.createOscillator();   // the trill
  lfo.frequency.value = trill;
  lfo.start(start); lfo.stop(start + dur + 0.02);

  [[1, 1], [2, 0.3]].forEach(([harm, level]) => {
    const osc = audioCtx.createOscillator(), g = audioCtx.createGain(), d = audioCtx.createGain();
    osc.type = 'sine';
    const fq = osc.frequency;
    fq.setValueAtTime(f * 0.65 * harm, start);                              // "w-"
    fq.exponentialRampToValueAtTime(f * rise * harm, start + dur * 0.35);   // "-hee-"
    fq.exponentialRampToValueAtTime(f * (rise - 0.2) * harm, start + dur);  // "-k"
    d.gain.value = depth * harm;
    lfo.connect(d).connect(fq);
    g.gain.value = level;
    osc.connect(g).connect(out);
    osc.start(start); osc.stop(start + dur + 0.02);
  });
}

// Every guinea pig from the shop has its own voice:
//   base  = how high it squeaks (Hz)
//   notes = the squeaks: [when (s), pitch × base, how long (s)]
//   trill / depth = trembling speed and amount, rise = how far each squeak swoops up
const VOICES = {
  classic: { base: 1400, notes: [[0, 1, 0.16], [0.2, 1.12, 0.24]], trill: 38, depth: 25, rise: 1.5 },     // "wheek-wheeek!"
  ginger:  { base: 1650, notes: [[0, 1, 0.1], [0.13, 1.05, 0.1], [0.26, 1.12, 0.14]], trill: 45, depth: 30, rise: 1.45 },  // perky "wik-wik-wiik!"
  snowy:   { base: 1900, notes: [[0, 1, 0.42]], trill: 30, depth: 14, rise: 1.35 },                      // one long clear whistle
  panda:   { base: 950,  notes: [[0, 1, 0.22], [0.28, 0.95, 0.26]], trill: 24, depth: 40, rise: 1.4 },   // deep, rough "whook-whook"
  swirly:  { base: 1300, notes: [[0, 1, 0.2], [0.24, 1.1, 0.22]], trill: 12, depth: 130, rise: 1.45 },   // wobbly warble
  choco:   { base: 1200, notes: [[0, 1, 0.18], [0.22, 1.08, 0.2]], trill: 30, depth: 28, rise: 1.4 },    // warm, round "wheek-wheek"
  midnight:{ base: 1050, notes: [[0, 1, 0.3]], trill: 50, depth: 35, rise: 1.3 },                       // low, purring squeak
  smoky:   { base: 1550, notes: [[0, 1, 0.12], [0.16, 0.92, 0.12]], trill: 34, depth: 20, rise: 1.5 },  // soft "wik-wuk"
  vanilla: { base: 1150, notes: [[0, 1, 0.26], [0.3, 1.18, 0.34]], trill: 26, depth: 22, rise: 1.45 },  // big, happy "wheeeek!"
  royal:   { base: 1250, notes: [[0, 1, 0.12], [0.15, 1.26, 0.12], [0.3, 1.5, 0.32]], trill: 40, depth: 18, rise: 1.4 },  // little fanfare
};

// Grain picked up: the guinea pig squeaks happily – in its own voice
const SQUEAK_VOLUME = 0.22;   // how loud the squeaks are (was 0.45)
function playCoin(skin) {
  if (!soundReady()) return;
  const v = VOICES[(skin || selectedSkin()).id] || VOICES.classic;
  const t = audioCtx.currentTime, f = vary(v.base);
  for (const [when, pitch, dur] of v.notes) wheek(t + when, f * pitch, dur, SQUEAK_VOLUME, v.trill, v.depth, v.rise);
}

// Death: dull "bonk" (no squeak – the guinea pig only squeaks when it finds a grain)
function playDeath() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(200, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.35);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.8 * SOUND.VOLUME, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t); osc.stop(t + 0.42);
}

// Landed on top of a robot vacuum: hollow plastic "tock" + a happy little beep from the robot
function playVacuumLand() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(220, t + 0.06);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.6 * SOUND.VOLUME, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t); osc.stop(t + 0.1);
  const beep = audioCtx.createOscillator(), bg = audioCtx.createGain();
  beep.type = 'square';
  beep.frequency.value = 1320;
  bg.gain.setValueAtTime(0.0001, t + 0.1);
  bg.gain.exponentialRampToValueAtTime(0.12 * SOUND.VOLUME, t + 0.11);
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  beep.connect(bg).connect(audioCtx.destination);
  beep.start(t + 0.1); beep.stop(t + 0.2);
}

// Cat woken up – and furious: a sharp "HHHSSS!" hiss, then a growling "MRRRAAOWW!"
function playCatAngry() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;

  // hiss: noise through a high-pass filter, sharp start
  const hiss = audioCtx.createBufferSource(), hp = audioCtx.createBiquadFilter(), hg = audioCtx.createGain();
  hiss.buffer = noiseBuf; hiss.loop = true;
  hp.type = 'highpass'; hp.frequency.value = 2500;
  hg.gain.setValueAtTime(0.0001, t);
  hg.gain.exponentialRampToValueAtTime(0.7 * SOUND.VOLUME, t + 0.02);
  hg.gain.setValueAtTime(0.7 * SOUND.VOLUME, t + 0.3);
  hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  hiss.connect(hp).connect(hg).connect(audioCtx.destination);
  hiss.start(t); hiss.stop(t + 0.47);

  // growling yowl: low buzzy voice, rough tremolo, "mrr-AA-oww" mouth filter
  const s = t + 0.4, d = 0.8;
  const osc = audioCtx.createOscillator(), filter = audioCtx.createBiquadFilter(), gain = audioCtx.createGain();
  const trem = audioCtx.createOscillator(), tremDepth = audioCtx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(190, s);
  osc.frequency.linearRampToValueAtTime(330, s + d * 0.45);
  osc.frequency.linearRampToValueAtTime(170, s + d);
  filter.type = 'bandpass'; filter.Q.value = 4;
  filter.frequency.setValueAtTime(500, s);
  filter.frequency.linearRampToValueAtTime(1600, s + d * 0.45);
  filter.frequency.linearRampToValueAtTime(600, s + d);
  gain.gain.setValueAtTime(0.0001, s);
  gain.gain.exponentialRampToValueAtTime(0.9 * SOUND.VOLUME, s + 0.08);
  gain.gain.setValueAtTime(0.9 * SOUND.VOLUME, s + d * 0.75);
  gain.gain.exponentialRampToValueAtTime(0.0001, s + d);
  trem.frequency.value = 26;                       // the "rrrr" growl
  tremDepth.gain.value = 0.35 * SOUND.VOLUME;
  trem.connect(tremDepth).connect(gain.gain);
  osc.connect(filter).connect(gain).connect(audioCtx.destination);
  osc.start(s); osc.stop(s + d + 0.02);
  trem.start(s); trem.stop(s + d + 0.02);
}

// Shop: soft click when browsing / selecting
function playShopTick() {
  if (!soundReady()) return;
  ting(audioCtx.currentTime, 1200, 0.06, 0.25);
}

// Shop: bought a guinea pig – happy rising "ka-ching!"
function playBuy() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  [1047, 1319, 1568, 2093].forEach((f, i) => ting(t + i * 0.07, f, 0.35, 0.3));
}

// Shop: not enough grains – low "nuh-uh"
function playDenied() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  [0, 0.14].forEach(d => {
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = 'square'; osc.frequency.value = 160;
    gain.gain.setValueAtTime(0.0001, t + d);
    gain.gain.exponentialRampToValueAtTime(0.15 * SOUND.VOLUME, t + d + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.11);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t + d); osc.stop(t + d + 0.12);
  });
}

// Slipped off an edge: a quick scrabbling slide "shhhrrp" (paws sliding, no squeak)
function playSlip() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  const src = audioCtx.createBufferSource(), filter = audioCtx.createBiquadFilter(), gain = audioCtx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  filter.type = 'bandpass'; filter.Q.value = 2;
  filter.frequency.setValueAtTime(2600, t);
  filter.frequency.exponentialRampToValueAtTime(500, t + 0.35);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.7 * SOUND.VOLUME, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  src.connect(filter).connect(gain).connect(audioCtx.destination);
  src.start(t); src.stop(t + 0.42);
  stepGain = 2;
  for (let i = 0; i < 4; i++) knock(t + i * 0.06, 400 - i * 40, 200, 0.25, 0.04);   // paws scrabbling
}

// A pigeon lets one go: tiny "plip" (high and quick)
function playPlop() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime, osc = audioCtx.createOscillator(), g = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1400, t); osc.frequency.exponentialRampToValueAtTime(500, t + 0.08);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * SOUND.VOLUME, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  osc.connect(g).connect(audioCtx.destination); osc.start(t); osc.stop(t + 0.12);
}

// ...and it lands on the pavement: wet "splat"
function playSplat() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime, src = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  src.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.1);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * SOUND.VOLUME, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  src.connect(f).connect(g).connect(audioCtx.destination); src.start(t); src.stop(t + 0.11);
}

// A car in the fog honks: short "beep-beep"
function playCarHorn() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  for (const when of [0, 0.18]) {
    const out = audioCtx.createGain(), lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    out.gain.setValueAtTime(0.0001, t + when); out.gain.exponentialRampToValueAtTime(0.13 * SOUND.VOLUME, t + when + 0.01);
    out.gain.setValueAtTime(0.13 * SOUND.VOLUME, t + when + 0.1); out.gain.exponentialRampToValueAtTime(0.0001, t + when + 0.14);
    out.connect(lp).connect(audioCtx.destination);
    for (const f of [440, 554]) { const o = audioCtx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(out); o.start(t + when); o.stop(t + when + 0.15); }
  }
}

// Train door: "ding-dong" chime, then the doors close with a soft hiss
function playTrainDoor() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  [[0, 880], [0.28, 698]].forEach(([when, f]) => {
    const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + when);
    g.gain.exponentialRampToValueAtTime(0.35 * SOUND.VOLUME, t + when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + when + 0.6);
    osc.connect(g).connect(audioCtx.destination); osc.start(t + when); osc.stop(t + when + 0.65);
  });
  const hiss = audioCtx.createBufferSource(), hg = audioCtx.createGain(), hf = audioCtx.createBiquadFilter();
  hiss.buffer = noiseBuf; hiss.loop = true; hf.type = 'highpass'; hf.frequency.value = 2500;
  hg.gain.setValueAtTime(0.0001, t + 0.3); hg.gain.exponentialRampToValueAtTime(0.12 * SOUND.VOLUME, t + 0.4);
  hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  hiss.connect(hf).connect(hg).connect(audioCtx.destination); hiss.start(t + 0.3); hiss.stop(t + 0.85);
}

// Train horn as it leaves: two deep notes played together
function playTrainHorn() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime, out = audioCtx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.22 * SOUND.VOLUME, t + 0.06);
  out.gain.setValueAtTime(0.22 * SOUND.VOLUME, t + 0.7);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
  const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
  out.connect(lp).connect(audioCtx.destination);
  for (const f of [311, 370]) {
    const osc = audioCtx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f;
    osc.connect(out); osc.start(t); osc.stop(t + 1.05);
  }
}

// Cat flap swinging: hollow plastic "clack" (strength 0..1)
function playFlap(strength) {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  stepGain = 2.5 * strength;
  knock(t, 650, 380, 0.5, 0.06, 'triangle');
  noiseHit(t, 'bandpass', 2200, 3, 0.5, 0.04);
}

// Short clean tone (used for the key jingle)
function ting(start, f, dur, vol) {
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = f;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol * SOUND.VOLUME, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(start); osc.stop(start + dur + 0.02);
}

// Key picked up: bright metallic "ting-ting-ting!"
function playKey() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  ting(t, 1568, 0.25, 0.35);
  ting(t + 0.09, 2093, 0.25, 0.35);
  ting(t + 0.18, 2637, 0.4, 0.35);
}

// Door unlocked: "click-clack" of the lock
function playUnlock() {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  [0, 0.09].forEach((d, i) => {
    const src = audioCtx.createBufferSource(), filter = audioCtx.createBiquadFilter(), gain = audioCtx.createGain();
    src.buffer = noiseBuf;
    filter.type = 'bandpass';
    filter.frequency.value = i ? 1400 : 2600;
    gain.gain.setValueAtTime(0.6 * SOUND.VOLUME, t + d);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.04);
    src.connect(filter).connect(gain).connect(audioCtx.destination);
    src.start(t + d); src.stop(t + d + 0.05);
  });
}

// Step: soft little paw tap
// How loud the paw steps are: 1 = exactly as loud as the guinea pig's squeak.
// (0.5 = half as loud, 2 = twice as loud)
const STEP_VOLUME = 1;

// Each surface sounds different and some are naturally quieter (short, muffled
// sounds seem quieter than a long squeak). These boosts were measured so that
// every kind of step comes out as loud as the squeak.
const SURFACE_GAIN = { wood: 2.67, soft: 5.14, cloth: 4.03, plastic: 6.47, grass: 2.51, stone: 3, sand: 3 };
let stepGain = 1;   // set by playStep for the surface being walked on

// short burst of filtered noise (the "texture" of a step)
function noiseHit(t, filterType, freq, q, vol, dur) {
  const src = audioCtx.createBufferSource(), filter = audioCtx.createBiquadFilter(), gain = audioCtx.createGain();
  src.buffer = noiseBuf;
  src.playbackRate.value = vary(1);
  filter.type = filterType; filter.frequency.value = vary(freq); filter.Q.value = q;
  gain.gain.setValueAtTime(vol * stepGain * STEP_VOLUME * SOUND.VOLUME, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(audioCtx.destination);
  src.start(t); src.stop(t + dur + 0.01);
}

// short falling tone (the "body" of a step: a knock or a thump)
function knock(t, f0, f1, vol, dur, type) {
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(vary(f0), t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  gain.gain.setValueAtTime(vol * stepGain * STEP_VOLUME * SOUND.VOLUME, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t); osc.stop(t + dur + 0.01);
}

// Paw step – sounds different depending on what the guinea pig walks on
function playStep(surface) {
  if (!soundReady()) return;
  const t = audioCtx.currentTime;
  stepGain = SURFACE_GAIN[surface] || SURFACE_GAIN.wood;
  switch (surface) {
    case 'soft':      // sofa cushions, plush cat tree: quiet muffled "fff"
      noiseHit(t, 'lowpass', 450, 0.7, 0.55, 0.07);
      knock(t, 90, 60, 0.25, 0.06);
      break;
    case 'cloth':     // tablecloth over a wooden table: soft tap with a dull knock
      noiseHit(t, 'lowpass', 900, 0.7, 0.6, 0.05);
      knock(t, 220, 140, 0.35, 0.05);
      break;
    case 'plastic':   // top of the robot vacuum: hollow "tik"
      knock(t, 900, 600, 0.35, 0.035, 'triangle');
      noiseHit(t, 'bandpass', 3000, 4, 0.4, 0.02);
      break;
    case 'grass':     // outdoors: rustling "shff" plus a soft thump in the soil
      noiseHit(t, 'highpass', 2500, 0.7, 0.45, 0.09);
      knock(t, 120, 60, 0.4, 0.06);
      break;
    case 'stone':     // pavement, mountain rock: hard little "tik"
      noiseHit(t, 'highpass', 3200, 0.8, 0.7, 0.025);
      knock(t, 520, 320, 0.4, 0.03);
      break;
    case 'sand':      // beach: soft crunchy "shk"
      noiseHit(t, 'bandpass', 1400, 0.8, 0.6, 0.08);
      knock(t, 90, 55, 0.3, 0.05);
      break;
    default:          // 'wood' – wooden floor, chair, bookcase, shelves: crisp "tok"
      noiseHit(t, 'bandpass', 1800, 1.5, 0.9, 0.035);
      knock(t, 320, 180, 0.55, 0.05);
  }
}
