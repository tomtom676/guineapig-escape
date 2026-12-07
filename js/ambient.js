'use strict';
// =====================================================================
//  ambient.js – the sounds AROUND you in every place (all generated with
//  the Web Audio API, no sound files). They come from the left or the
//  right, and far-away ones are muffled.
//    house      the clock ticking, a cuckoo clock, a dog barking outside,
//               sparrows at the window, a car driving past outside
//    London     car horns, Big Ben chiming, buses hissing to a stop, bicycle
//               bells, a "nee-naw" siren, pigeons, people chatting
//    Gibraltar  gulls, ships' horns in the strait, waves crashing, a buoy
//               bell, macaques screeching up on the Rock
//    Sahara     gusts of wind, larks, a camel groaning, ravens, the bells of
//               a far-off caravan, a fly buzzing past
//    Dakar      gulls, ships' horns, the market, drums, cranes beeping, a
//               rooster, moped horns, containers clanking
//    the ship   waves slapping the hull, the hull creaking, chains, the
//               ship's own horn, gulls – and thunder and howling wind in the
//               storm
//    Caribbean  gulls, parrots, a steel band, ships' horns, a ship's bell,
//               waves, little coquí frogs
//    jungle     parrots and macaws, the screaming piha, toucans, howler
//               monkeys, little monkeys chattering, frogs, a woodpecker,
//               cicadas, lots of other birds
//    Andes      pan pipes, a hawk, gusts of wind, the village church bell,
//               the bells of a llama herd, a rooster far down the valley
//  The list for each place is AMB_PLACES at the bottom: [sound, every
//  this many seconds at least, at most]. The quiet "beds" under them
//  (sea, wind, insects …) are in js/sfx.js.
// =====================================================================

const AMBX = {
  CALLS: 1.0,     // how loud the sounds around you are (1 = normal, 0 = off)
};
// ---------------------------------------------------------------------
//  Building blocks
// ---------------------------------------------------------------------
function ambOut() { return !!(amb.master && amb.bus); }   // is a level's sound playing?
function ambRamp(param, pts, t0) {                                   // pts = Hz, or [[time, Hz], ...]
  if (!Array.isArray(pts)) { param.setValueAtTime(pts, t0); return; }
  param.setValueAtTime(pts[0][1], t0);
  for (let i = 1; i < pts.length; i++) param.exponentialRampToValueAtTime(Math.max(1, pts[i][1]), t0 + pts[i][0]);
}
// One sound. o = {
//   f: pitch, [[time, Hz], ...]   type: 'sine' | 'sawtooth' | 'square' | 'triangle'
//   dur, at (delay), vol, attack, release, env: [[time, 0..1], ...]
//   filt / filt2: [type, Hz or [[time, Hz]...], Q]   fm: [Hz, depth, wave] (a rough, raspy voice)
//   am: [Hz, 0..1] (trembling)   pan: -1 left … 1 right, panTo: moves there   dist: 0 near … 1 far away }
function ambPlay(o, noise) {
  if (!sfxReady() || !ambOut()) return;
  const ctx = audioCtx, t0 = ctx.currentTime + (o.at || 0) + 0.02;
  const dur = o.dur || (Array.isArray(o.f) ? o.f[o.f.length - 1][0] : 0.3), dist = o.dist || 0, stopAt = t0 + dur + 0.1;
  let src;
  if (noise) { src = ctx.createBufferSource(); src.buffer = sfxNoiseBuffer(); src.loop = true; }
  else {
    src = ctx.createOscillator(); src.type = o.type || 'sine';
    ambRamp(src.frequency, o.f, t0);
    if (o.fm) { const m = ctx.createOscillator(), d = ctx.createGain(); m.type = o.fm[2] || 'sine'; m.frequency.value = o.fm[0]; d.gain.value = o.fm[1]; m.connect(d).connect(src.frequency); m.start(t0); m.stop(stopAt); }
  }
  let node = src;
  for (const fl of [o.filt, o.filt2]) if (fl) {
    const f = ctx.createBiquadFilter(); f.type = fl[0]; f.Q.value = fl[2] || 1;
    ambRamp(f.frequency, fl[1], t0); node.connect(f); node = f;
  }
  if (dist > 0) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 - dist * 7000; node.connect(f); node = f; }   // far away: muffled
  const g = ctx.createGain(), peak = (o.vol || 0.1) * (amb.louder || 1) * SOUND.VOLUME * AMBX.CALLS * (1 - dist * 0.5);
  const a = o.attack || Math.min(0.02, dur * 0.2), r = o.release || Math.min(0.08, dur * 0.4);
  const env = o.env || [[0, 0], [a, 1], [Math.max(a, dur - r), 0.85], [dur, 0]];
  g.gain.setValueAtTime(0, t0);
  for (const [t, v] of env) g.gain.linearRampToValueAtTime(v * peak, t0 + t);
  node.connect(g); node = g;
  if (o.am) {
    const ag = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain();
    ag.gain.value = 1 - o.am[1]; l.frequency.value = o.am[0]; d.gain.value = o.am[1];
    l.connect(d).connect(ag.gain); l.start(t0); l.stop(stopAt); node.connect(ag); node = ag;
  }
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner(), pan = o.pan === undefined ? rnd(-0.7, 0.7) : o.pan;
    p.pan.setValueAtTime(clamp(pan, -1, 1), t0);
    if (o.panTo !== undefined) p.pan.linearRampToValueAtTime(clamp(o.panTo, -1, 1), t0 + dur);
    node.connect(p); node = p;
  }
  node.connect(amb.bus);
  if (noise) src.start(t0, Math.random() * 1.5); else src.start(t0);
  src.stop(stopAt);
}
const ambVoice = o => ambPlay(o, false);                             // a tone (birds, horns, voices)
const ambHiss = o => ambPlay(o, true);                               // filtered noise (wind, waves, wings, taps)
// a bell: a few overtones that ring and fade (the high ones fade quicker)
const BELL_CHURCH = [[0.5, 0.45], [1, 1], [1.19, 0.4], [1.5, 0.3], [2, 0.5], [2.52, 0.18], [3, 0.12]];
const BELL_SMALL = [[1, 1], [2.0, 0.45], [2.76, 0.35], [5.4, 0.12]];
function ambBell(f, vol, at, o) {
  o = o || {};
  const dur = o.dur || 2.5, pan = o.pan === undefined ? rnd(-0.7, 0.7) : o.pan;
  for (const [m, v] of o.parts || BELL_SMALL) {
    const d = dur * (m <= 1 ? 1 : 1 / Math.sqrt(m));
    ambVoice({ f: f * m, dur: d, vol: vol * v, at, pan, dist: o.dist || 0, env: [[0, 0], [0.004, 1], [d * 0.12, 0.5], [d * 0.45, 0.17], [d, 0]] });
  }
}
const ambPick = list => list[Math.floor(Math.random() * list.length)];
const ambSide = () => (Math.random() < 0.5 ? -1 : 1) * rnd(0.3, 0.85);  // somewhere to the left or the right

// ---------------------------------------------------------------------
//  The sounds
// ---------------------------------------------------------------------
const AMB_SOUNDS = {
  // ---- by the sea ----
  gull() {                                                           // a herring gull: "kyaaow" and "ha-ha-ha", or a few "kyow"s
    const pan = ambSide(), dist = rnd(0.05, 0.55), k = rnd(0.9, 1.15);
    const cry = (at, len, hi) => ambVoice({ type: 'sawtooth', at, pan, dist, vol: 0.17, dur: len,
      f: [[0, 700 * k], [len * 0.25, hi * k], [len * 0.6, hi * 0.92 * k], [len, 760 * k]],
      filt: ['bandpass', 1900, 1.2], filt2: ['highpass', 700, 0.7], fm: [55, 25], attack: 0.03, release: len * 0.3 });
    if (Math.random() < 0.5) { cry(0, 0.55, 1550); const n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) cry(0.65 + i * 0.19, 0.14, 1350 - i * 30); }
    else { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) cry(i * rnd(0.3, 0.4), 0.26, rnd(1350, 1650)); }
  },
  gulls() { const g = () => ambCall('gull'); g(); setTimeout(g, rnd(300, 800)); if (Math.random() < 0.5) setTimeout(g, rnd(900, 1600)); },   // a squabbling flock
  shipHorn(near) {                                                   // a big ship's horn: one long blast, or long-short
    const base = rnd(62, 82), pan = near ? rnd(-0.15, 0.15) : ambSide(), dist = near ? 0.05 : rnd(0.45, 0.75);
    const blasts = Math.random() < 0.55 ? [[0, rnd(2.2, 3)]] : [[0, 1.6], [2.1, 0.8]];
    for (const [at, len] of blasts) for (const [m, v] of [[1, 0.24], [1.006, 0.14], [1.5, 0.12]]) ambVoice({
      type: 'sawtooth', at, pan, dist, vol: v * (near ? 1.3 : 1), dur: len + 0.5,
      f: [[0, base * m * 0.93], [0.2, base * m], [len + 0.5, base * m * 0.98]], filt: ['lowpass', 700, 0.9],
      env: [[0, 0], [0.18, 1], [len, 0.9], [len + 0.5, 0]] });
    ambHiss({ dur: 0.35, filt: ['bandpass', 900, 1], vol: 0.05, pan, dist });   // a puff of steam before it
  },
  shipHornNear() { AMB_SOUNDS.shipHorn(true); },
  waveCrash() {                                                      // a wave rolls in and breaks
    const pan = rnd(-0.8, 0.8), len = rnd(2.2, 3.2);
    ambHiss({ dur: len, filt: ['lowpass', [[0, 300], [len * 0.35, 2200], [len, 450]], 0.6], vol: 0.2, pan, env: [[0, 0], [len * 0.35, 1], [len * 0.5, 0.75], [len, 0]] });
    ambHiss({ at: len * 0.3, dur: len * 0.6, filt: ['highpass', 3200, 0.5], vol: 0.05, pan, env: [[0, 0], [0.1, 1], [len * 0.6, 0]] });   // the foam fizzing
  },
  waveSlap() {                                                       // a wave slapping the ship's hull
    const pan = rnd(-0.6, 0.6);
    ambHiss({ dur: 0.9, filt: ['lowpass', [[0, 900], [0.9, 200]], 0.8], vol: 0.25, pan, env: [[0, 0], [0.03, 1], [0.2, 0.5], [0.9, 0]] });
    ambVoice({ f: [[0, 90], [0.3, 55]], dur: 0.3, vol: 0.12, pan });
  },
  buoyBell() { const f = rnd(560, 680), pan = ambSide(); ambBell(f, 0.09, 0, { pan, dist: 0.6, dur: 2.5 }); if (Math.random() < 0.6) ambBell(f, 0.07, rnd(0.9, 1.6), { pan, dist: 0.6, dur: 2.5 }); },
  boatBell() {                                                       // a ship's bell rings in pairs: ding-ding … ding-ding
    const f = rnd(900, 1050), pan = ambSide();
    [0, 0.28, 1.1, 1.38].slice(0, Math.random() < 0.5 ? 2 : 4).forEach(at => ambBell(f, 0.1, at, { pan, dist: 0.4, dur: 1.6 }));
  },
  hullCreak() {                                                      // the steel hull groaning in the waves
    const pan = rnd(-0.6, 0.6), f = rnd(70, 110), len = rnd(0.9, 1.6);
    ambVoice({ type: 'sawtooth', f: [[0, f], [len * 0.5, f * 1.25], [len, f * 0.9]], dur: len, fm: [rnd(3, 6), f * 0.15], filt: ['bandpass', rnd(380, 600), 4], vol: 0.2, pan, attack: 0.2, release: 0.3 });
  },
  chain() {                                                          // a chain rattling on deck
    const pan = rnd(-0.7, 0.7), n = 5 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) ambBell(rnd(1500, 2400), 0.05, i * rnd(0.06, 0.12), { pan, dist: 0.3, dur: 0.25 });
  },
  clank() { const pan = ambSide(); ambBell(rnd(300, 450), 0.12, 0, { pan, dist: 0.4, dur: 1.2, parts: [[1, 1], [2.3, 0.5], [3.6, 0.3], [5.1, 0.2]] }); ambHiss({ dur: 0.12, filt: ['lowpass', 900, 1], vol: 0.12, pan, dist: 0.4 }); },   // a container banging
  thunder() {                                                        // a crack and a long rumble
    const pan = rnd(-0.5, 0.5), len = rnd(3.5, 5);
    ambHiss({ dur: 0.35, filt: ['highpass', 1200, 0.5], vol: 0.12, pan, env: [[0, 0], [0.01, 1], [0.35, 0]] });
    ambHiss({ dur: len, filt: ['lowpass', [[0, 1400], [0.4, 350], [len, 110]], 0.7], vol: 0.55, pan, env: [[0, 0], [0.04, 1], [0.6, 0.45], [1.4, 0.65], [2.2, 0.35], [len, 0]] });
  },
  windHowl() {                                                       // the gale howling in the rigging
    const len = rnd(2.5, 4), f = rnd(380, 520), pan = rnd(-0.8, 0.8);
    ambHiss({ dur: len, filt: ['bandpass', [[0, f], [len * 0.5, f * 1.5], [len, f * 0.8]], 9], vol: 0.35, pan, panTo: -pan, env: [[0, 0], [len * 0.4, 1], [len * 0.7, 0.8], [len, 0]] });
  },
  windGust() {                                                       // a gust of wind sweeping past
    const len = rnd(3, 5), pan = rnd(-0.8, 0.8);
    ambHiss({ dur: len, filt: ['bandpass', [[0, 350], [len * 0.45, rnd(900, 1300)], [len, 400]], 0.9], vol: 0.2, pan, panTo: -pan, env: [[0, 0], [len * 0.45, 1], [len, 0]] });
    if (Math.random() < 0.4) ambHiss({ at: len * 0.3, dur: len * 0.4, filt: ['highpass', 4000, 0.5], vol: 0.04, pan });   // sand hissing along
  },
  // ---- birds and animals ----
  parrot() {                                                         // an Amazon parrot: "raak! raak!" (and sometimes a whistle)
    const pan = ambSide(), dist = rnd(0, 0.5), k = rnd(0.85, 1.2), n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const at = i * rnd(0.3, 0.45), len = rnd(0.2, 0.33);
      ambVoice({ type: 'sawtooth', at, pan, dist, vol: 0.19, dur: len, f: [[0, 900 * k], [len * 0.3, 1500 * k], [len, 1050 * k]],
        fm: [rnd(90, 140), 550 * k, 'square'], filt: ['bandpass', 2300 * k, 0.9], attack: 0.015, release: len * 0.3 });
    }
    if (Math.random() < 0.4) ambVoice({ at: n * 0.42, f: [[0, 1800 * k], [0.15, 2700 * k], [0.32, 2000 * k]], dur: 0.32, vol: 0.09, pan, dist });
  },
  macaw() {                                                          // big scarlet macaws: a loud "RAAAH!", and another one answers
    const call = (pan, at, k) => { const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) {
      const len = rnd(0.38, 0.55), a = at + i * (len + rnd(0.1, 0.25));
      ambVoice({ type: 'sawtooth', at: a, pan, dist: 0.25, vol: 0.24, dur: len, f: [[0, 600 * k], [len * 0.35, 950 * k], [len, 680 * k]],
        fm: [rnd(65, 85), 420 * k, 'sawtooth'], filt: ['bandpass', 1450 * k, 0.8], filt2: ['highpass', 500, 0.7], attack: 0.03, release: len * 0.35 });
    } };
    const pan = ambSide(); call(pan, 0, rnd(0.9, 1.1)); if (Math.random() < 0.7) call(-pan * 0.8, rnd(1.4, 2), rnd(0.9, 1.1));
  },
  piha() {                                                           // the screaming piha, THE sound of the Amazon: "pee-pee-YOO!"
    const pan = ambSide(), dist = rnd(0.25, 0.5);
    ambVoice({ f: [[0, 1300], [0.22, 2700]], dur: 0.24, vol: 0.13, pan, dist, attack: 0.05 });
    ambVoice({ at: 0.32, f: [[0, 1300], [0.22, 2700]], dur: 0.24, vol: 0.13, pan, dist, attack: 0.05 });
    ambVoice({ at: 0.65, f: [[0, 2800], [0.12, 2900], [0.45, 1500]], dur: 0.45, vol: 0.15, pan, dist, attack: 0.02, release: 0.15 });
  },
  toucan() {                                                         // a toucan croaking: "krrek, krrek, krrek"
    const pan = ambSide(), n = 3 + Math.floor(Math.random() * 3), f = rnd(460, 560);
    for (let i = 0; i < n; i++) ambVoice({ type: 'sawtooth', at: i * rnd(0.22, 0.3), f: [[0, f], [0.13, f * 0.82]], dur: 0.13, am: [38, 0.8], filt: ['bandpass', 1200, 1.5], vol: 0.16, pan, dist: 0.3 });
  },
  howler() {                                                         // howler monkeys roaring far across the forest
    const len = rnd(2.4, 3.4), voices = 2 + Math.floor(Math.random() * 2), base = ambSide();
    for (let v = 0; v < voices; v++) {
      const at = v * rnd(0.3, 0.8), pan = base + rnd(-0.2, 0.2), env = [[0, 0], [len * 0.4, 1], [len * 0.7, 0.8], [len, 0]];
      ambHiss({ at, dur: len, filt: ['bandpass', [[0, 280], [len * 0.4, 480], [len, 300]], 2.5], vol: 0.3, am: [rnd(6, 8), 0.6], env, dist: 0.75, pan });
      ambVoice({ at, type: 'sawtooth', f: [[0, 110], [len * 0.4, 150], [len, 100]], dur: len, filt: ['lowpass', 500, 1], am: [rnd(6, 8), 0.5], vol: 0.12, env, dist: 0.75, pan });
    }
  },
  monkeys() {                                                        // little squirrel monkeys chattering in the trees
    const pan = ambSide(), n = 6 + Math.floor(Math.random() * 7);
    let at = 0;
    for (let i = 0; i < n; i++) { const f = rnd(1800, 2700); ambVoice({ type: 'triangle', at, f: [[0, f], [0.05, f * rnd(1.2, 1.4)]], dur: 0.06, vol: 0.1, pan: pan + rnd(-0.15, 0.15), dist: 0.3 }); at += rnd(0.05, 0.16); }
  },
  frogs() {                                                          // frogs: "ribbit", tree frogs "pink-pink", a big one "gronk"
    const pan = rnd(-0.8, 0.8), kind = Math.floor(Math.random() * 3);
    if (kind === 0) { const f = rnd(230, 300); for (let i = 0; i < 2; i++) ambVoice({ type: 'sawtooth', at: i * 0.16, f: [[0, f], [0.1, f * 1.15]], dur: 0.11, am: [42, 0.85], filt: ['bandpass', 750, 1.5], vol: 0.14, pan }); }
    else if (kind === 1) { const f = rnd(2300, 3000), n = 3 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) ambVoice({ at: i * 0.18, f: [[0, f], [0.04, f * 0.95]], dur: 0.045, vol: 0.09, pan, dist: 0.2 }); }
    else { const f = rnd(95, 130); ambVoice({ type: 'sawtooth', f: [[0, f], [0.3, f * 0.85]], dur: 0.32, am: [24, 0.7], filt: ['lowpass', 450, 1.2], vol: 0.2, pan }); }
  },
  coqui() { const pan = ambSide(); for (let i = 0; i < 2; i++) { ambVoice({ at: i * 0.8, f: [[0, 1150], [0.07, 1100]], dur: 0.08, vol: 0.09, pan, dist: 0.3 }); ambVoice({ at: i * 0.8 + 0.12, f: [[0, 1850], [0.13, 2150]], dur: 0.14, vol: 0.09, pan, dist: 0.3 }); } },   // "ko-KEE! ko-KEE!"
  woodpecker() { const pan = ambSide(), n = 12 + Math.floor(Math.random() * 8); for (let i = 0; i < n; i++) ambHiss({ at: i * 0.055, dur: 0.03, filt: ['bandpass', 1600, 4], vol: 0.22 * (1 - i / n * 0.4), attack: 0.002, release: 0.02, pan, dist: 0.6 }); },
  cicada() { const len = rnd(3.5, 5); ambHiss({ dur: len, filt: ['bandpass', rnd(4300, 5200), 6], am: [rnd(120, 160), 0.9], vol: 0.12, pan: ambSide(), dist: 0.3, env: [[0, 0], [len * 0.4, 1], [len * 0.65, 0.9], [len, 0]] }); },   // swells up and dies away
  jungleBird() {
    const kind = Math.floor(Math.random() * 3), f = rnd(1500, 3000), pan = rnd(-0.9, 0.9), dist = rnd(0.2, 0.6);
    if (kind === 0) { ambVoice({ f: [[0, f], [0.15, f * 1.6]], dur: 0.15, vol: 0.1, pan, dist }); ambVoice({ at: 0.18, f: [[0, f * 1.5], [0.2, f * 0.9]], dur: 0.2, vol: 0.1, pan, dist }); }   // a whistle up and down
    else if (kind === 1) for (let i = 0; i < 6; i++) ambVoice({ at: i * 0.07, f: [[0, f], [0.05, f * 0.8]], dur: 0.05, vol: 0.08, pan, dist });                 // a quick trill
    else ambVoice({ f: [[0, f * 0.7], [0.45, f * 1.2]], dur: 0.45, vol: 0.08, fm: [12, 120], pan, dist });                                                        // a warbling call
  },
  sparrows() { const pan = ambSide(), n = 3 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) { const f = rnd(3500, 5200); ambVoice({ at: i * rnd(0.1, 0.2), f: [[0, f], [0.05, f * rnd(0.75, 1.25)]], dur: 0.05, vol: 0.07, pan, dist: 0.6 }); } },   // cheep cheep outside the window
  desertBird() { const pan = ambSide(), f = rnd(2000, 2600), n = 5 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) ambVoice({ at: i * 0.09, f: [[0, f * rnd(0.9, 1.15)], [0.07, f * rnd(1.05, 1.35)]], dur: 0.07, vol: 0.07, pan, dist: 0.5 }); },   // a desert lark's song
  raven() { const pan = ambSide(); for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) ambVoice({ type: 'sawtooth', at: i * 0.5, f: [[0, 480], [0.12, 640], [0.35, 430]], dur: 0.35, fm: [80, 150, 'square'], filt: ['bandpass', 1200, 1.2], vol: 0.14, pan, dist: 0.5 }); },   // "kraa, kraa"
  hawk() { const pan = ambSide(); ambVoice({ type: 'triangle', f: [[0, 2600], [0.12, 3300], [0.9, 2200]], dur: 0.9, fm: [28, 70], vol: 0.11, pan, panTo: pan * 0.6, dist: 0.6, attack: 0.05, release: 0.3 }); },   // "kee-eeeer" high above the valley
  camelGrunt() {                                                     // a camel groaning somewhere in the dunes
    const pan = ambSide(), len = rnd(1, 1.5), f = rnd(85, 105);
    ambVoice({ type: 'sawtooth', f: [[0, f], [len * 0.4, f * 1.4], [len, f * 0.85]], dur: len, filt: ['bandpass', 450, 1.5], am: [22, 0.7], vol: 0.24, pan, dist: 0.5, attack: 0.1, release: 0.3 });
    ambHiss({ dur: len, filt: ['bandpass', 700, 2], am: [22, 0.7], vol: 0.06, pan, dist: 0.5 });
  },
  flies() { const pan = rnd(-0.9, 0.9), len = rnd(1.2, 2); ambVoice({ type: 'sawtooth', f: [[0, 210], [len * 0.5, 240], [len, 200]], dur: len, fm: [9, 25], filt: ['bandpass', 600, 2], vol: 0.06, pan, panTo: -pan, attack: 0.3, release: 0.4 }); },   // bzzzz past your ear
  rooster(far) {                                                     // "cock-a-doodle-doo!"
    const pan = ambSide(), dist = far ? 0.8 : 0.5;
    [[0, 0.15, 650, 800], [0.2, 0.15, 750, 850], [0.4, 0.55, 900, 700]].forEach(([at, len, a, b]) =>
      ambVoice({ type: 'sawtooth', at, f: [[0, a * 0.9], [len * 0.25, a], [len, b]], dur: len, fm: [70, 120], filt: ['bandpass', 1500, 1], vol: 0.18, pan, dist, release: len * 0.3 }));
  },
  roosterFar() { AMB_SOUNDS.rooster(true); },
  dogOutside() {                                                     // a dog barking outside: "woof! woof!"
    const pan = ambSide(), n = 2 + Math.floor(Math.random() * 3), f = rnd(300, 420);
    for (let i = 0; i < n; i++) {
      const at = i * rnd(0.28, 0.4);
      ambVoice({ type: 'sawtooth', at, f: [[0, f], [0.04, f * 1.7], [0.15, f * 0.8]], dur: 0.15, filt: ['bandpass', 900, 1.2], vol: 0.16, pan, dist: 0.75, attack: 0.01 });
      ambHiss({ at, dur: 0.1, filt: ['bandpass', 1300, 1.5], vol: 0.06, pan, dist: 0.75 });
    }
  },
  macaqueFar() { const pan = ambSide(); for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) ambVoice({ type: 'sawtooth', at: i * 0.3, f: [[0, 900], [0.08, 1600], [0.25, 1100]], dur: 0.25, fm: [60, 200], filt: ['bandpass', 1800, 1.2], vol: 0.11, pan, dist: 0.7 }); },
  // ---- town and people ----
  carHorn() { const pan = ambSide(), dist = rnd(0.3, 0.65), len = rnd(0.18, 0.4); for (const f of [400, 505]) { ambVoice({ type: 'square', f, dur: len, filt: ['lowpass', 1800, 0.8], vol: 0.07, pan, dist }); if (Math.random() < 0.4) ambVoice({ type: 'square', f, at: len + 0.12, dur: 0.18, filt: ['lowpass', 1800, 0.8], vol: 0.07, pan, dist }); } },
  mopedHorn() { const pan = ambSide(); for (let i = 0; i < 2; i++) ambVoice({ type: 'square', at: i * 0.16, f: rnd(1350, 1500), dur: 0.1, filt: ['lowpass', 2500, 0.8], vol: 0.05, pan, dist: 0.5 }); },   // "meep meep!"
  siren() {                                                          // a British siren: "nee-naw, nee-naw", driving past
    const pan = rnd(-1, -0.5) * (Math.random() < 0.5 ? -1 : 1);
    for (let i = 0; i < 8; i++) ambVoice({ type: 'square', at: i * 0.5, f: i % 2 ? 610 : 800, dur: 0.5, filt: ['lowpass', 1500, 0.8], vol: 0.045, pan: pan * (1 - i / 4), dist: 0.7 - 0.3 * Math.sin(Math.PI * i / 7), attack: 0.01, release: 0.02 });
  },
  bigBen() {                                                         // Big Ben's Westminster chimes (and sometimes the big "BONG")
    const G = 415.3, F = 370, E = 329.6, B = 246.9, pan = ambSide();
    const changes = [[G, F, E, B], [E, G, F, B], [E, F, G, E], [G, E, F, B], [B, F, G, E]];
    let at = 0;
    for (let c = 0; c < 1 + Math.floor(Math.random() * 2); c++) { for (const f of ambPick(changes)) { ambBell(f, 0.11, at, { pan, dist: 0.75, dur: 3, parts: BELL_CHURCH }); at += 0.75; } at += 0.7; }
    if (Math.random() < 0.5) for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) { at += 1.2; ambBell(164.8, 0.14, at, { pan, dist: 0.75, dur: 4.5, parts: BELL_CHURCH }); at += 1.4; }
  },
  busBrake() {                                                       // a double-decker stopping: a squeal, "psssh!", the engine idling
    const pan = ambSide();
    ambVoice({ f: [[0, 2300], [0.4, 2150]], dur: 0.4, vol: 0.03, pan, dist: 0.4 });
    ambHiss({ at: 0.45, dur: 0.75, filt: ['highpass', 3500, 0.7], vol: 0.14, pan, dist: 0.4, env: [[0, 0], [0.02, 1], [0.3, 0.6], [0.75, 0]] });
    ambVoice({ type: 'sawtooth', at: 0.3, f: [[0, 42], [1.8, 40]], dur: 1.8, filt: ['lowpass', 220, 1], am: [12, 0.4], vol: 0.12, pan, dist: 0.4, attack: 0.2, release: 0.5 });
  },
  bikeBell() { const pan = ambSide(); [0, 0.14, 0.28].slice(0, 2 + Math.floor(Math.random() * 2)).forEach(at => ambBell(2350, 0.07, at, { pan, dist: 0.25, dur: 0.7, parts: [[1, 1], [1.48, 0.4], [2.3, 0.3]] })); },   // "ring-ring!"
  pigeonsFly() { const pan = ambSide(); for (let i = 0; i < 7; i++) ambHiss({ at: i * 0.07, dur: 0.05, filt: ['bandpass', 1200, 2], vol: 0.12, pan: pan + i * 0.05, dist: 0.3 }); },   // wings clapping as pigeons take off
  chatter(n0) {                                                      // people talking a little way off (no real words)
    const people = n0 || 2 + Math.floor(Math.random() * 2);
    for (let p = 0; p < people; p++) {
      const pan = rnd(-0.8, 0.8), f = rnd(110, 230), n = 5 + Math.floor(Math.random() * 6);
      let at = rnd(0, 0.6);
      for (let i = 0; i < n; i++) {
        const len = rnd(0.08, 0.2), a = f * rnd(0.9, 1.25);
        ambVoice({ type: 'sawtooth', at, f: [[0, a], [len, a * rnd(0.85, 1.1)]], dur: len, filt: ['bandpass', rnd(550, 1300), 3], vol: 0.07, pan, dist: 0.65 });
        at += len + rnd(0.02, 0.12);
      }
    }
  },
  market() { amb.louder *= 2.5; AMB_SOUNDS.chatter(3 + Math.floor(Math.random() * 3)); amb.louder /= 2.5; if (Math.random() < 0.4) AMB_SOUNDS.mopedHorn(); },
  drums() {                                                          // djembe drums from the town: "gun-gun-pa, gun-pa-pa"
    const pan = ambSide(), beat = rnd(0.16, 0.2), bars = 2 + Math.floor(Math.random() * 2);
    const pat = ambPick([['B', '', 'S', 'S', 'B', '', 'S', ''], ['B', 'B', 'S', '', 'B', 'S', 'S', 'S'], ['B', '', 'S', 'B', '', 'S', 'S', '']]);
    for (let b = 0; b < bars; b++) pat.forEach((h, i) => {
      const at = (b * 8 + i) * beat;
      if (h === 'B') ambVoice({ at, f: [[0, 120], [0.18, 65]], dur: 0.2, vol: 0.22, pan, dist: 0.6, attack: 0.003 });
      if (h === 'S') ambHiss({ at, dur: 0.07, filt: ['bandpass', 1800, 2], vol: 0.12, pan, dist: 0.6, attack: 0.002, release: 0.05 });
      if (h === 'B') ambHiss({ at, dur: 0.05, filt: ['bandpass', 600, 2], vol: 0.06, pan, dist: 0.6, attack: 0.002 });
    });
  },
  craneBeep() { const pan = ambSide(); for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) ambVoice({ type: 'square', at: i * 0.55, f: 1000, dur: 0.25, filt: ['lowpass', 2000, 0.8], vol: 0.04, pan, dist: 0.55, attack: 0.005, release: 0.01 }); },   // a crane reversing: beep … beep … beep
  steelDrum() {                                                      // a steel band playing down the beach
    const notes = [523, 587, 659, 784, 880, 1047, 1175], pan = ambSide(), beat = rnd(0.16, 0.2);
    const rhythm = ambPick([[0, 1, 2, 3, 4.5, 5, 6], [0, 1.5, 2, 3, 4, 5.5, 6, 7], [0, 0.5, 1, 2, 3, 3.5, 4, 6]]);
    let i = Math.floor(Math.random() * 4);
    for (const r of rhythm) {
      const f = notes[i], at = r * beat * 2;
      for (const [m, v] of [[1, 1], [2, 0.5], [3, 0.2]]) ambVoice({ at, f: f * m, dur: 0.5 / Math.sqrt(m), vol: 0.07 * v, pan, dist: 0.55, attack: 0.004, env: [[0, 0], [0.004, 1], [0.06, 0.5], [0.5 / Math.sqrt(m), 0]] });
      i = clamp(i + ambPick([-2, -1, 1, 1, 2]), 0, notes.length - 1);
    }
  },
  // ---- the house ----
  clock() { amb.tick = !amb.tick; ambHiss({ dur: 0.02, filt: ['bandpass', amb.tick ? 4200 : 3400, 8], vol: 0.12, pan: 0.5, attack: 0.002, release: 0.015 }); },   // tick … tock …
  cuckoo() {                                                         // the cuckoo clock in the hall: "cu-ckoo, cu-ckoo"
    const pan = -0.5, n = 2 + Math.floor(Math.random() * 3);
    ambHiss({ dur: 0.15, filt: ['bandpass', 2500, 3], vol: 0.06, pan, dist: 0.3 });   // the little door clicking open
    for (let i = 0; i < n; i++) {
      ambVoice({ type: 'triangle', at: 0.2 + i * 0.75, f: 700, dur: 0.2, vol: 0.12, pan, dist: 0.3 });
      ambVoice({ type: 'triangle', at: 0.43 + i * 0.75, f: 560, dur: 0.32, vol: 0.12, pan, dist: 0.3 });
    }
  },
  carOutside() {                                                     // a car going past outside the window
    const dir = Math.random() < 0.5 ? 1 : -1, len = rnd(2.5, 3.5), env = [[0, 0], [len * 0.5, 1], [len, 0]];
    ambHiss({ dur: len, filt: ['lowpass', [[0, 300], [len * 0.5, 900], [len, 300]], 0.7], vol: 0.12, pan: -0.8 * dir, panTo: 0.8 * dir, env, dist: 0.6 });
    ambVoice({ type: 'sawtooth', f: [[0, 50], [len * 0.5, 65], [len, 48]], dur: len, filt: ['lowpass', 250, 1], vol: 0.08, pan: -0.8 * dir, panTo: 0.8 * dir, env, dist: 0.6 });
  },
  // ---- the Andes ----
  panpipe() {                                                        // a few breathy notes on pan pipes, far down the valley
    const scale = [392, 440, 523, 587, 659, 784, 880], n = 3 + Math.floor(Math.random() * 3), pan = ambSide();
    let i = Math.floor(Math.random() * 4), at = 0;
    for (let k = 0; k < n; k++) {
      const f = scale[i], len = k === n - 1 ? 0.9 : rnd(0.25, 0.4);
      ambVoice({ at, f, dur: len, vol: 0.1, fm: [5, 4], attack: 0.06, release: 0.2, pan, dist: 0.5 });
      ambHiss({ at, dur: len, filt: ['bandpass', f * 2, 4], vol: 0.05, attack: 0.06, pan, dist: 0.5 });
      at += len * 0.9; i = clamp(i + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2)), 0, scale.length - 1);
    }
  },
  churchBell() { const pan = ambSide(), n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) ambBell(392, 0.12, i * 1.6, { pan, dist: 0.8, dur: 4, parts: BELL_CHURCH }); },   // the village church bell tolling
  caravanBells() { const pan = ambSide(); for (let i = 0; i < 6 + Math.floor(Math.random() * 6); i++) ambBell(rnd(1800, 2600), 0.035, i * rnd(0.12, 0.3), { pan, dist: 0.75, dur: 0.4 }); },   // the little bells of a camel caravan far off
  alpacaBells() {                                                    // the bells round the necks of a llama herd, clonking as they graze
    const pan = ambSide(), n = 4 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) ambBell(rnd(650, 900), 0.06, i * rnd(0.2, 0.5), { pan: pan + rnd(-0.2, 0.2), dist: 0.55, dur: 0.6, parts: [[1, 1], [2.3, 0.5], [3.9, 0.3]] });
  },
};
// make one sound louder or quieter: 1 = as it is, 2 = twice as loud, 0.5 = half
const AMB_LOUDER = {
  gull: 2, parrot: 1.7, macaw: 1.3, toucan: 1.8, hawk: 2, panpipe: 1.6, raven: 1.8, macaqueFar: 2, hullCreak: 2.2, windHowl: 3.5,
  chatter: 2.5, market: 1.2, flies: 2, woodpecker: 2.5, cicada: 2, caravanBells: 2.2, mopedHorn: 2.5, coqui: 2, pigeonsFly: 1.5,
  sparrows: 1.6, clock: 2, cuckoo: 1.5, camelGrunt: 1.5, rooster: 1.3, roosterFar: 1, steelDrum: 1.5, howler: 1.5, monkeys: 1.5,
  boatBell: 0.7, shipHornNear: 0.8, thunder: 0.9, jungleBird: 1.4, desertBird: 1.2, buoyBell: 1.6, carOutside: 1.4,
};
function ambCall(name) {
  const s = AMB_SOUNDS[name]; if (!s) return;
  amb.louder = AMB_LOUDER[name] || 1; s(); amb.louder = 1;
}

// is the storm on (on the container ship)?
function ambStorm() { const lv = game.level; return lv && lv.csh && typeof cshStorm === 'function' && typeof cshK === 'function' ? cshStorm(cshK(lv)) : 0; }
const STORM = () => ambStorm() > 0.35, CALM = () => ambStorm() < 0.2;

// ---------------------------------------------------------------------
//  What you hear in each place: beds = quiet background layers (see
//  js/sfx.js), calls = [sound, every this many seconds at least, at most,
//  (only when …)]
// ---------------------------------------------------------------------
const AMB_PLACES = {
  house:     { beds: [['room', 0.05]],
               calls: [['clock', 1, 1], ['cuckoo', 35, 60], ['dogOutside', 14, 28], ['sparrows', 8, 16], ['carOutside', 18, 35]] },
  city:      { beds: [['rumble', 0.1], ['wind', 0.02]],
               calls: [['carHorn', 5, 11], ['bigBen', 45, 80], ['busBrake', 12, 22], ['bikeBell', 14, 26], ['siren', 30, 55], ['pigeonsFly', 10, 18], ['chatter', 7, 14]] },
  gibraltar: { beds: [['sea', 0.1], ['wind', 0.03]],
               calls: [['gull', 3, 7], ['gulls', 12, 22], ['shipHorn', 16, 30], ['waveCrash', 6, 11], ['buoyBell', 9, 18], ['macaqueFar', 20, 35]] },
  sahara:    { beds: [['wind', 0.05]],
               calls: [['windGust', 7, 14], ['desertBird', 9, 18], ['camelGrunt', 16, 30], ['raven', 18, 32], ['caravanBells', 30, 50], ['flies', 20, 40]] },
  africa:    { beds: [['sea', 0.08], ['rumble', 0.04]],
               calls: [['gull', 4, 9], ['shipHorn', 14, 26], ['market', 5, 10], ['drums', 20, 40], ['craneBeep', 12, 22], ['rooster', 30, 55], ['mopedHorn', 10, 20], ['clank', 8, 16]] },
  cargo:     { beds: [['sea', 0.09], ['engine', 0.04], ['rain', 0]],
               calls: [['gull', 8, 16, CALM], ['waveSlap', 4, 8], ['hullCreak', 6, 12], ['chain', 10, 18], ['clank', 12, 22], ['shipHornNear', 40, 70, CALM], ['thunder', 6, 13, STORM], ['windHowl', 5, 10, STORM]] },
  harbour:   { beds: [['sea', 0.08]],
               calls: [['gull', 4, 9], ['parrot', 5, 10], ['steelDrum', 18, 32], ['shipHorn', 22, 40], ['boatBell', 15, 28], ['waveCrash', 7, 13], ['coqui', 6, 12]] },
  jungle:    { beds: [['insects', 0.022], ['river', 0.035]],
               calls: [['parrot', 4, 8], ['macaw', 9, 16], ['piha', 12, 22], ['toucan', 8, 15], ['howler', 20, 35], ['monkeys', 10, 18], ['frogs', 3, 7], ['woodpecker', 14, 26], ['cicada', 18, 30], ['jungleBird', 2, 5]] },
  andes:     { beds: [['wind', 0.045]],
               calls: [['panpipe', 9, 16], ['hawk', 14, 26], ['windGust', 8, 15], ['churchBell', 30, 55], ['alpacaBells', 10, 18], ['roosterFar', 35, 60]] },
};
