'use strict';
// =====================================================================
//  music.js – background music, composed by the game itself while it
//  plays (Web Audio API, no music files). Every place on the journey
//  has its own little tune and instruments:
//    menu & map  a music box
//    house       "Greensleeves" (old English tune) on a harpsichord
//    London      "London Bridge Is Falling Down" – a brass band
//    Gibraltar   the Spanish "Habanera" (from Carmen) – guitar & castanets
//    Sahara      an Arabic melody (maqam hijaz) on the oud, darbuka drum
//    Dakar       West African kora harp & kalimba, djembe and sabar drums
//    the ship    the sea shanty "Drunken Sailor" on an accordion
//    Caribbean   calypso on steel drums
//    jungle      Amazon carimbó: wooden flute, maracas and drums
//    Andes       a Peruvian huayno: pan pipes, charango and bombo drum
//  (the old tunes are hundreds of years old – free for anyone to play).
//  Tunes with a written-out melody (melody: …) play exactly that; the
//  others make up a melody from the place's scale and chords.
//  N = music on / off (M still turns all sound off).
//  Volume and tempo: MUSIC and the STYLES list below.
// =====================================================================

const MUSIC = {
  VOLUME: 0.6,    // how loud the music is next to the sounds (0–1)
  on: true,
};
addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat) MUSIC.on = !MUSIC.on; });

// scales as semitones from the root
const SC = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygianDom: [0, 1, 4, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9], minPenta: [0, 3, 5, 7, 10],
};
// drum patterns: 16 steps per bar, 'x' = hit
//   root = MIDI note of the key, chords = scale degrees of each bar's chord (8 bars),
//   rhythms = note patterns for the melody ([step, length in steps]), lead/bass/chord = instruments
const STYLES = {
  menu:      { bpm: 84, root: 72, scale: SC.major, chords: [0, 3, 4, 0, 5, 3, 4, 0], lead: 'musicbox', bass: 'soft', chord: 'none', drums: {}, swing: 0,
               rhythms: [[[0, 4], [4, 2], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 4], [8, 8]]], vol: 0.8 },
  house:     { bpm: 96, barSteps: 12, lead: 'harpsichord', bass: 'soft', chord: 'arp3', swing: 0, drums: {}, vol: 1.4,
               // Greensleeves (3/4, A minor)
               melody: 'r:8 A4:4 | C5:8 D5:4 | E5:6 F5:2 E5:4 | D5:8 B4:4 | G4:6 A4:2 B4:4 | C5:8 A4:4 | A4:6 G#4:2 A4:4 | B4:8 G#4:4 | E4:8 A4:4 | C5:8 D5:4 | E5:6 F5:2 E5:4 | D5:8 B4:4 | G4:6 A4:2 B4:4 | C5:6 B4:2 A4:4 | G#4:6 F#4:2 G#4:4 | A4:12',
               chordSeq: 'Am | Am | G | G | Em | Am | E | E | Am | Am | G | G | Em | Am | E | Am' },
  city:      { bpm: 118, lead: 'brass', bass: 'oompah', chord: 'stab', swing: 0,
               drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
               // London Bridge Is Falling Down (C major)
               melody: 'G4:3 A4:1 G4:2 F4:2 E4:2 F4:2 G4:4 | D4:2 E4:2 F4:4 E4:2 F4:2 G4:4 | G4:3 A4:1 G4:2 F4:2 E4:2 F4:2 G4:4 | D4:4 G4:4 E4:2 C4:6 | G5:3 A5:1 G5:2 F5:2 E5:2 F5:2 G5:4 | D5:2 E5:2 F5:4 E5:2 F5:2 G5:4 | G5:3 A5:1 G5:2 F5:2 E5:2 F5:2 G5:4 | D5:4 G5:4 E5:2 C5:6',
               chordSeq: 'C | G C | C | G C | C | G C | C | G C' },
  gibraltar: { bpm: 84, lead: 'violin', bass: 'habanera', chord: 'strum', swing: 0,
               drums: { cast: 'x..xx.x.x..xx.x.', clap: '....x.......x...' },
               // the Habanera from Carmen (Bizet, 1875) – the famous sliding line, D minor
               melody: 'D5:3 C#5:1 C5:2 C5:2 B4:3 Bb4:1 A4:2 A4:2 | Ab4:3 G4:1 F4:2 F4:2 E4:2 F4:2 E4:2 D4:2 | D5:3 C#5:1 C5:2 C5:2 B4:3 Bb4:1 A4:2 A4:2 | A4:3 G4:1 F4:2 E4:2 D4:8',
               chordSeq: 'Dm | A7 | Dm | A7 Dm' },
  sahara:    { bpm: 92, lead: 'oud', bass: 'drone', droneNote: 'D3', chord: 'none', swing: 0,
               drums: { doum: 'x.......x.......', tek: '..x...x.....x.x.', ka: '.....x.......x..' },
               // an Arabic melody in maqam hijaz on D (D Eb F# G A Bb C)
               melody: 'D5:4 Eb5:2 F#5:2 G5:4 F#5:2 Eb5:2 | D5:12 C5:2 Bb4:2 | A4:4 Bb4:2 C5:2 D5:4 C5:2 Bb4:2 | A4:16 | G4:2 A4:2 Bb4:4 A4:2 G4:2 F#4:4 | G4:4 A4:2 Bb4:2 C5:8 | Bb4:2 A4:2 G4:2 F#4:2 Eb4:4 F#4:4 | D4:16',
               chordSeq: 'D | D | Gm | D | Gm | Cm | D | D' },
  africa:    { bpm: 118, root: 65, scale: SC.penta, chords: [0, 3, 4, 0, 0, 3, 4, 0], lead: 'kalimba', bass: 'roundBass', chord: 'kora', swing: 0.08,
               drums: { djembeLo: 'x.....x...x.....', djembeHi: '..xx....x.x.xx..', sabar: 'x..x.x..x..x.xx.', shaker: 'xxxxxxxxxxxxxxxx' }, rhythms: [[[0, 1], [2, 1], [3, 1], [6, 2], [8, 1], [10, 1], [12, 2], [14, 2]], [[0, 2], [3, 2], [6, 2], [8, 3], [11, 1], [12, 4]]] },
  cargo:     { bpm: 132, lead: 'accordion', bass: 'oompah', chord: 'accordionChord', swing: 0,
               drums: { kick: 'x.......x.......', snare: '....x.......x...' },
               // What Shall We Do with the Drunken Sailor? (D dorian)
               melody: 'A4:4 A4:2 A4:2 A4:4 A4:2 A4:2 | A4:4 D4:4 F4:4 A4:4 | G4:4 G4:2 G4:2 G4:4 G4:2 G4:2 | G4:4 C4:4 E4:4 G4:4 | A4:4 A4:2 A4:2 A4:4 A4:2 A4:2 | A4:4 B4:4 C5:4 D5:4 | C5:4 A4:4 G4:4 E4:4 | D4:8 D4:8 | A4:8 A4:4 A4:4 | A4:4 D4:4 F4:4 A4:4 | G4:8 G4:4 G4:4 | G4:4 C4:4 E4:4 G4:4 | A4:8 A4:4 A4:4 | A4:4 B4:4 C5:4 D5:4 | C5:4 A4:4 G4:4 E4:4 | D4:8 D4:8',
               chordSeq: 'Dm | Dm | C | C | Dm | Dm | C | Dm | Dm | Dm | C | C | Dm | Dm | C | Dm' },
  harbour:   { bpm: 112, root: 60, scale: SC.major, chords: [0, 3, 4, 0, 0, 3, 4, 0], lead: 'steelpan', bass: 'roundBass', chord: 'stab', swing: 0.1,
               drums: { kick: 'x..x..x.x..x..x.', hat: '..x...x...x...x.', clave: 'x..x..x...x.x...' }, rhythms: [[[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 1], [2, 1], [3, 2], [6, 2], [8, 3], [11, 3], [14, 2]]] },
  jungle:    { bpm: 108, root: 62, scale: SC.penta, chords: [0, 3, 4, 0, 0, 3, 4, 0], lead: 'flute', bass: 'roundBass', chord: 'banjo', swing: 0.05,
               drums: { curimbo: 'x..x..x.x..x..x.', curimboHi: '...x.......x..x.', shaker: 'xxxxxxxxxxxxxxxx' },
               rhythms: [[[0, 2], [2, 1], [3, 1], [4, 2], [6, 2], [8, 3], [11, 1], [12, 4]], [[0, 1], [1, 1], [2, 2], [4, 4], [8, 2], [10, 2], [12, 2], [14, 2]]] },
  andes:     { bpm: 132, lead: 'panpipe', bass: 'roundBass', chord: 'charango', swing: 0,
               drums: { bombo: 'x.....x.x.......', shaker: '..x...x...x...x.' },
               // a huayno from the Andes (A minor pentatonic, with its skipping long-short-short rhythm)
               melody: 'E5:2 E5:1 D5:1 C5:2 A4:2 C5:2 D5:2 E5:4 | G5:2 G5:1 E5:1 D5:2 C5:2 D5:4 E5:4 | E5:2 D5:1 C5:1 A4:2 G4:2 A4:2 C5:2 A4:4 | A4:2 A4:1 G4:1 E4:2 G4:2 A4:8 | C5:2 C5:1 D5:1 E5:2 G5:2 E5:2 D5:2 C5:4 | D5:2 D5:1 E5:1 G5:2 E5:2 D5:4 C5:4 | E5:2 D5:1 C5:1 A4:2 G4:2 A4:2 C5:2 A4:4 | A4:2 A4:1 G4:1 E4:2 G4:2 A4:8',
               chordSeq: 'Am | C | G | Am | C | G | Am | Am E' },
};

// ---------------------------------------------------------------------
//  Instruments (each plays one note at time t into the music bus)
// ---------------------------------------------------------------------
const mus = { style: null, bus: null, nextStep: 0, step: 0, notes: null };
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
function musOsc(type, f, t, dur, vol, a, d, dest, detune) {
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.value = f; if (detune) o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(g).connect(dest || mus.bus); o.start(t); o.stop(t + a + d + 0.05);
  return o;
}
function musFiltered(type, f, t, dur, vol, a, d, cutoff, q, detunes) {   // a note through a lowpass filter (accordion, pads…)
  const flt = audioCtx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = cutoff; flt.Q.value = q || 0.7; flt.connect(mus.bus);
  for (const dt of (detunes || [0])) musOsc(type, f, t, dur, vol, a, d, flt, dt);
}
function musNoise(t, type, f, q, vol, d) {
  const s = audioCtx.createBufferSource(), flt = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  s.buffer = sfxNoiseBuffer(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(flt).connect(g).connect(mus.bus); s.start(t, Math.random()); s.stop(t + d + 0.02);
}
const INSTR = {
  harpsichord: (f, t, d) => { musFiltered('sawtooth', f, t, d, 0.09, 0.002, 0.7, 2600, 1); musFiltered('square', f * 2, t, d, 0.025, 0.002, 0.35, 3000); },
  brass:    (f, t, d) => musFiltered('sawtooth', f, t, d, 0.075, 0.03, Math.max(0.15, d * 0.9), 1600, 1.2, [-5, 5]),
  violin:   (f, t, d) => {                                           // bowed, with vibrato
    const flt = audioCtx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 2400; flt.connect(mus.bus);
    for (const dt of [-6, 6]) { const o = musOsc('sawtooth', f, t, d, 0.045, 0.06, Math.max(0.2, d), flt, dt), l = audioCtx.createOscillator(), dg = audioCtx.createGain(); l.frequency.value = 5.8; dg.gain.value = f * 0.006; l.connect(dg).connect(o.frequency); l.start(t); l.stop(t + d + 0.4); }
  },
  flute:    (f, t, d) => { const o = musOsc('sine', f, t, d, 0.13, 0.03, Math.max(0.15, d * 0.9)), l = audioCtx.createOscillator(), dg = audioCtx.createGain(); l.frequency.value = 4.5; dg.gain.value = f * 0.004; l.connect(dg).connect(o.frequency); l.start(t); l.stop(t + d + 0.3); musNoise(t, 'bandpass', f * 1.5, 2, 0.035, 0.12); },
  musicbox: (f, t, d) => { musOsc('sine', f, t, d, 0.16, 0.003, 1.2); musOsc('sine', f * 4, t, d, 0.03, 0.002, 0.3); },
  pizz:     (f, t, d) => { musOsc('triangle', f, t, d, 0.2, 0.004, 0.18); musOsc('sine', f * 2, t, d, 0.05, 0.003, 0.1); },
  square:   (f, t, d) => musFiltered('square', f, t, d, 0.07, 0.01, Math.min(0.35, d), 2200),
  guitar:   (f, t, d) => { musFiltered('sawtooth', f, t, d, 0.12, 0.003, 0.5, 1800); musOsc('sine', f * 2, t, d, 0.03, 0.002, 0.25); },
  oud:      (f, t, d) => { musFiltered('sawtooth', f, t, d, 0.13, 0.003, 0.6, 1300, 2); musOsc('triangle', f, t, d, 0.05, 0.003, 0.5); },
  kalimba:  (f, t, d) => { musOsc('sine', f, t, d, 0.18, 0.002, 0.5); musOsc('sine', f * 5.4, t, d, 0.025, 0.001, 0.08); },
  accordion:(f, t, d) => musFiltered('sawtooth', f, t, d, 0.05, 0.04, Math.max(0.15, d - 0.04), 1500, 0.8, [-8, 8]),
  steelpan: (f, t, d) => { musOsc('sine', f, t, d, 0.16, 0.003, 0.6); musOsc('sine', f * 2, t, d, 0.06, 0.003, 0.35); musOsc('sine', f * 3.02, t, d, 0.03, 0.002, 0.2); },
  marimba:  (f, t, d) => { musOsc('sine', f, t, d, 0.2, 0.002, 0.35); musOsc('sine', f * 4, t, d, 0.04, 0.001, 0.05); },
  panpipe:  (f, t, d) => {                                           // breathy, with a little vibrato
    const o = musOsc('sine', f, t, d, 0.12, 0.05, Math.max(0.2, d)), l = audioCtx.createOscillator(), dg = audioCtx.createGain();
    l.frequency.value = 5.5; dg.gain.value = f * 0.008; l.connect(dg).connect(o.frequency); l.start(t); l.stop(t + d + 0.3);
    musNoise(t, 'bandpass', f * 2, 3, 0.05, Math.max(0.15, d * 0.8));
  },
  // bass
  soft:      (f, t, d) => musOsc('sine', f, t, d, 0.14, 0.01, d * 0.9),
  pizzBass:  (f, t, d) => musOsc('triangle', f, t, d, 0.22, 0.004, 0.2),
  pluckBass: (f, t, d) => musFiltered('sawtooth', f, t, d, 0.16, 0.004, 0.35, 600),
  roundBass: (f, t, d) => musOsc('triangle', f, t, d, 0.26, 0.006, Math.min(0.4, d)),
  oompah:    (f, t, d) => musOsc('triangle', f, t, d, 0.24, 0.004, 0.16),
  habanera:  (f, t, d) => musOsc('triangle', f, t, d, 0.24, 0.005, Math.min(0.35, d)),
  drone:     (f, t, d) => musFiltered('sawtooth', f, t, d, 0.06, 0.3, d, 400, 0.7, [-5, 5]),
  // chords
  stab:      (fs, t) => fs.forEach(f => musFiltered('square', f, t, 0.1, 0.03, 0.005, 0.12, 1800)),
  strum:     (fs, t) => fs.forEach((f, i) => musFiltered('sawtooth', f, t + i * 0.018, 0.4, 0.045, 0.003, 0.45, 1600)),
  accordionChord: (fs, t, d) => fs.forEach(f => musFiltered('sawtooth', f, t, d, 0.022, 0.05, d, 1200, 0.7, [-6, 6])),
  arp3:      (fs, t) => fs.forEach((f, i) => musFiltered('sawtooth', f, t + i * 0.03, 0.3, 0.03, 0.002, 0.35, 2200)),
  kora:      (fs, t, d, i) => { const f = fs[i % fs.length] * (i % 6 < 3 ? 2 : 4); musOsc('triangle', f, t, 0.3, 0.06, 0.002, 0.3); musOsc('sine', f * 2, t, 0.1, 0.015, 0.001, 0.1); },   // the kora harp's rippling notes
  banjo:     (fs, t) => fs.forEach((f, i) => musFiltered('square', f * 2, t + i * 0.012, 0.15, 0.025, 0.002, 0.18, 2500)),
  charango:  (fs, t) => fs.forEach((f, i) => musOsc('triangle', f * 2, t + i * 0.025, 0.2, 0.05, 0.003, 0.22)),
  // drums
  kick:   t => { const o = musOsc('sine', 120, t, 0.2, 0.35, 0.002, 0.18); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15); },
  snare:  t => { musNoise(t, 'bandpass', 1800, 0.8, 0.12, 0.12); musOsc('triangle', 190, t, 0.1, 0.06, 0.002, 0.08); },
  hat:    t => musNoise(t, 'highpass', 7000, 0.8, 0.04, 0.04),
  clap:   t => { for (let i = 0; i < 3; i++) musNoise(t + i * 0.01, 'bandpass', 1500, 1.2, 0.09, 0.05); },
  cast:   t => musNoise(t, 'bandpass', 4200, 4, 0.06, 0.025),
  doum:   t => { const o = musOsc('sine', 110, t, 0.3, 0.28, 0.002, 0.28); o.frequency.exponentialRampToValueAtTime(70, t + 0.2); },
  tek:    t => { musNoise(t, 'bandpass', 3000, 3, 0.07, 0.04); musOsc('sine', 600, t, 0.05, 0.05, 0.001, 0.04); },
  djembeLo: t => { const o = musOsc('sine', 140, t, 0.2, 0.25, 0.002, 0.2); o.frequency.exponentialRampToValueAtTime(90, t + 0.15); musNoise(t, 'lowpass', 600, 1, 0.06, 0.08); },
  djembeHi: t => { musOsc('sine', 380, t, 0.08, 0.1, 0.001, 0.07); musNoise(t, 'bandpass', 2500, 2, 0.07, 0.05); },
  shaker: t => musNoise(t, 'highpass', 6000, 0.7, 0.025, 0.05),
  clave:  t => musOsc('sine', 2400, t, 0.05, 0.06, 0.001, 0.05),
  tom:    t => { const o = musOsc('sine', 160, t, 0.25, 0.22, 0.002, 0.25); o.frequency.exponentialRampToValueAtTime(100, t + 0.2); },
  bombo:  t => { const o = musOsc('sine', 90, t, 0.35, 0.32, 0.002, 0.32); o.frequency.exponentialRampToValueAtTime(50, t + 0.25); musNoise(t, 'lowpass', 400, 1, 0.08, 0.1); },
  ka:     t => musNoise(t, 'bandpass', 2200, 2, 0.04, 0.03),
  sabar:  t => { const o = musOsc('sine', 520, t, 0.08, 0.1, 0.001, 0.08); o.frequency.exponentialRampToValueAtTime(300, t + 0.07); musNoise(t, 'highpass', 3000, 1, 0.05, 0.03); },
  curimbo: t => { const o = musOsc('sine', 110, t, 0.25, 0.26, 0.002, 0.22); o.frequency.exponentialRampToValueAtTime(70, t + 0.18); },
  curimboHi: t => { const o = musOsc('sine', 260, t, 0.1, 0.12, 0.001, 0.1); o.frequency.exponentialRampToValueAtTime(180, t + 0.08); },
  tick:   t => musNoise(t, 'bandpass', 3500, 6, 0.03, 0.02),
};

// ---------------------------------------------------------------------
//  Composing: each place's 8 bars (always the same tune for a place)
// ---------------------------------------------------------------------
function musRandom(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function noteMidi(n) {                                               // 'C#5', 'Bb4' → MIDI number
  const m = n.match(/^([A-G])([#b]?)(-?\d)$/);
  return 12 * (+m[3] + 1) + NOTE_PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
function musParseMelody(st) {                                        // 'A4:4 C5:8 r:2 …' (lengths in 16th notes, | only for reading)
  const bs = st.barSteps || 16, notes = [];
  let pos = 0;
  for (const tok of st.melody.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [n, len] = tok.split(':'), l = +len;
    if (n !== 'r') notes.push([Math.floor(pos / bs), pos % bs, noteMidi(n), l]);
    pos += l;
  }
  return { notes, bars: Math.ceil(pos / bs) };
}
// a chord by name ('Am', 'G', 'A7', 'Bb', 'F#m') → its notes (MIDI) around octave 4
function namedChord(name, oct) {
  const m = name.match(/^([A-G])([#b]?)(m|7|m7|dim)?$/), pc = NOTE_PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), root = 60 + pc + 12 * (oct || 0);
  const q = m[3] || '';
  return q === 'm' || q === 'm7' ? [root, root + 3, root + 7] : q === 'dim' ? [root, root + 3, root + 6] : q === '7' ? [root, root + 4, root + 10] : [root, root + 4, root + 7];
}
function musChordAt(st, bar, s) {                                    // which chord is playing now: notes and bass root (MIDI)
  const bs = st.barSteps || 16;
  if (st.chordSeq) {
    if (!st._chords) st._chords = st.chordSeq.split('|').map(b => b.trim().split(/\s+/));
    const halves = st._chords[bar % st._chords.length], name = halves[s < bs / 2 ? 0 : halves.length - 1];
    const ns = namedChord(name, 0); let root = ns[0] - 24; if (root < 40) root += 12;
    return { notes: ns, root };
  }
  const ch = st.chords[bar % st.chords.length];
  return { notes: chordNotes(st, ch, 0), root: chordNotes(st, ch, -2)[0] };
}
function musCompose(name) {
  const st = STYLES[name];
  if (st.melody) return musParseMelody(st);
  return { notes: musComposeMade(name), bars: 8 };
}
function musComposeMade(name) {
  const st = STYLES[name], sc = st.scale, n = sc.length;
  const deg = d => st.root + sc[((d % n) + n) % n] + 12 * Math.floor(d / n);   // scale degree → MIDI note
  let seed = 0; for (const ch of name) seed = seed * 31 + ch.charCodeAt(0);
  const rand = musRandom(seed), notes = [];                          // [bar, step, midi, lengthSteps, track]
  const bars = [];
  for (let b = 0; b < 4; b++) {                                      // phrase A (bars 0–3), then A again with a new ending (4–7)
    const rh = st.rhythms[Math.floor(rand() * st.rhythms.length)], ch = st.chords[b];
    let d = ch + Math.floor(rand() * 3);
    const bar = [];
    rh.forEach(([s, len], i) => {
      if (s === 0 || s === 8) d = ch + [0, 2, 4][Math.floor(rand() * 3)] * (n === 5 ? 0.5 : 1);   // strong beats: a chord note
      else d += Math.floor(rand() * 5) - 2;
      d = Math.round(clamp(d, -2, n + 4));
      bar.push([s, deg(d), len]);
    });
    bars.push(bar);
  }
  for (let b = 0; b < 8; b++) {
    let bar = bars[b % 4];
    if (b === 7) bar = [[0, deg(st.chords[7] + 2), 4], [4, deg(st.chords[7] + 1), 4], [8, deg(0), 8]];   // the last bar lands home
    else if (b === 6) bar = bars[2].map(([s, m, l]) => [s, m + (sc.includes(2) ? 2 : 0), l]);
    for (const [s, m, l] of bar) notes.push([b, s, m, l, 'lead']);
  }
  return notes;
}
function chordNotes(st, d, oct) {
  const sc = st.scale, n = sc.length, deg = k => st.root + sc[((k % n) + n) % n] + 12 * Math.floor(k / n) + 12 * (oct || 0);
  return n === 5 ? [deg(d), deg(d + 2), deg(d + 3)] : [deg(d), deg(d + 2), deg(d + 4)];
}

// ---------------------------------------------------------------------
//  Playing: a little scheduler that queues the notes a moment ahead
// ---------------------------------------------------------------------
function musWanted() {
  if (!MUSIC.on || SOUND.muted) return null;
  if (game.state === 'title' || game.state === 'map') return 'menu';
  if (game.state === 'win' || game.state === 'bye') return null;      // (the fanfare plays / you've quit)                              // (the fanfare plays)
  if (game.level && STYLES[game.level.theme]) return game.level.theme;
  return 'menu';
}
function musStop() {
  if (!mus.bus) return;
  const b = mus.bus, t = audioCtx.currentTime;
  b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(Math.max(0.0001, b.gain.value), t); b.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  setTimeout(() => { try { b.disconnect(); } catch (e) { /* ignore */ } }, 1500);
  mus.bus = null; mus.style = null;
}
function musStart(name) {
  const st = STYLES[name];
  const tune = musCompose(name);
  mus.style = name; mus.notes = tune.notes; mus.bars = tune.bars; mus.step = 0;
  mus.bus = audioCtx.createGain();
  const vol = MUSIC.VOLUME * SOUND.VOLUME * (st.vol || 1), t = audioCtx.currentTime;
  mus.bus.gain.setValueAtTime(0.0001, t); mus.bus.gain.exponentialRampToValueAtTime(vol, t + 1.5);
  mus.bus.connect(audioCtx.destination);
  mus.nextStep = t + 0.1;
}
function musPlayStep(st, step, t, stepDur) {
  const bs = st.barSteps || 16, bar = Math.floor(step / bs) % mus.bars, s = step % bs;
  for (const [b, ns, m, len] of mus.notes) if (b === bar && ns === s) INSTR[st.lead](midiHz(m), t, len * stepDur);
  const ch = musChordAt(st, bar, s), root = ch.root, fs = ch.notes.map(midiHz);
  // bass
  if (st.bass === 'drone') { if (s === 0) INSTR.drone(midiHz(st.droneNote ? noteMidi(st.droneNote) : st.root - 12), t, stepDur * bs); }
  else if (st.bass === 'habanera') { const pat = { 0: root, 3: root, 4: root + 7, 6: root + 4, 8: root, 11: root, 12: root + 7, 14: root + 4 }; if (pat[s] !== undefined) INSTR.habanera(midiHz(pat[s]), t, stepDur * (s % 4 === 0 ? 3 : 1.5)); }
  else if (st.bass === 'oompah' || st.bass === 'pizzBass') { if (s % 4 === 0) INSTR[st.bass](midiHz(s % 8 === 0 ? root : root + 7), t, stepDur * 2); }
  else if (bs === 12) { if (s === 0) INSTR[st.bass](midiHz(root), t, stepDur * 11); }
  else if (s === 0 || s === 6 || s === 10) INSTR[st.bass](midiHz(s === 6 ? root + 7 : root), t, stepDur * (s === 0 ? 5 : 3));
  // chords
  if (st.chord !== 'none') {
    if (st.chord === 'accordionChord') { if (s === 0 || s === 8) INSTR.accordionChord(fs, t, stepDur * 6); }
    else if (st.chord === 'stab') { if (s % 4 === 2) INSTR.stab(fs, t); }
    else if (st.chord === 'arp3') { if (s === 4 || s === 8) INSTR.arp3(fs, t); }
    else if (st.chord === 'kora') { if (s % 2 === 0) INSTR.kora(fs, t, stepDur, s / 2 + bar); }
    else if (st.chord === 'banjo') { if (s % 4 === 2) INSTR.banjo(fs, t); }
    else if (s % 4 === 0 || (st.chord === 'charango' && s % 4 === 2)) INSTR[st.chord](fs, t);
  }
  for (const k in st.drums) if (st.drums[k][s] === 'x') INSTR[k](t);
}
// called every frame from update() in js/game.js
function updateMusic() {
  if (!audioCtx || audioCtx.state !== 'running') return;
  const want = musWanted();
  if (want !== mus.style) { musStop(); if (want) musStart(want); }
  if (!mus.bus) return;
  const st = STYLES[mus.style], stepDur = 60 / st.bpm / 4;
  if (mus.nextStep < audioCtx.currentTime - 0.3) mus.nextStep = audioCtx.currentTime + 0.05;   // (the game was paused / in the background: don't play a pile of old notes)
  while (mus.nextStep < audioCtx.currentTime + 0.25) {             // queue the next notes a moment ahead
    const swing = (mus.step % 2 === 1) ? st.swing * stepDur : 0;
    musPlayStep(st, mus.step, mus.nextStep + swing, stepDur);
    mus.nextStep += stepDur; mus.step++;
  }
}
