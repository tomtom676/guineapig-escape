'use strict';
// =====================================================================
//  sfx.js – more sounds, all generated with the Web Audio API like
//  js/sound.js (no sound files). M = sound on/off for everything.
//    • the guinea pig: jump, landing (a thump after a big fall), the happy
//      popcorn hop
//    • level complete jingle, the big fanfare when you win the game, a
//      sparkle for a new accessory, travelling on the map
//    • AMBIENCE: every place has its own background sounds – the room in the
//      house, traffic in London, the sea and gulls, desert wind, the ship's
//      engine and rain in the storm, the jungle's insects and birds, wind and
//      pan pipes in the Andes …
//    • the animals and robots make their noises when you're near them:
//      vacuum cleaners whirr, pigeons coo, macaques chatter, foxes yip,
//      goats bleat, crabs scuttle, armadillos snuffle, llamas hum
//  Volumes are in SFX below.
// =====================================================================

const SFX = {
  AMBIENCE: 0.8,        // how loud the background sounds are (0 = off, 1 = full)
  VOICE_RANGE: 380,     // animals this close (px) make their noises now and then...
  VOICE_EVERY: [2.5, 5.5], // ...every this many seconds (random between the two)
  BIG_FALL: 520,        // landing faster than this (px/s) gives a thump
};

// ---------------------------------------------------------------------
//  Building blocks
// ---------------------------------------------------------------------
function sfxReady() { return typeof soundReady === 'function' && soundReady(); }
let sfxNoiseBuf = null;
function sfxNoiseBuffer() {                                          // 2 s of white noise (loops without a click you can hear)
  if (!sfxNoiseBuf) {
    sfxNoiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const d = sfxNoiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return sfxNoiseBuf;
}
// a tone sliding from f0 to f1; vib = [speed, depth] for a wobble; dest = where it goes (default: speakers)
function sfxTone(f0, f1, dur, type, vol, delay, dest, vib, attack) {
  if (!sfxReady()) return;
  const t = audioCtx.currentTime + (delay || 0), o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  if (vib) { const l = audioCtx.createOscillator(), d = audioCtx.createGain(); l.frequency.value = vib[0]; d.gain.value = vib[1]; l.connect(d).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * SOUND.VOLUME), t + (attack || Math.min(0.02, dur * 0.3)));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || audioCtx.destination); o.start(t); o.stop(t + dur + 0.05);
}
// a burst of filtered noise (whooshes, splashes, rustles, breath)
function sfxNoise(dur, type, f0, f1, vol, delay, q, dest, attack) {
  if (!sfxReady()) return;
  const t = audioCtx.currentTime + (delay || 0), s = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  s.buffer = sfxNoiseBuffer(); s.loop = true;
  f.type = type; f.Q.value = q || 1;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * SOUND.VOLUME), t + (attack || Math.min(0.03, dur * 0.3)));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest || audioCtx.destination); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------------
//  The guinea pig
// ---------------------------------------------------------------------
function playJump() {                                                // a light springy "fwip"
  sfxTone(rnd(300, 340), rnd(620, 700), 0.13, 'sine', 0.09);
  sfxNoise(0.09, 'highpass', 2500, 4500, 0.035);
}
function playLand(surface, speed) {                                  // a paw tap; after a big fall a soft thump too
  if (typeof playStep === 'function') playStep(surface);
  const k = clamp((speed - SFX.BIG_FALL) / 500, 0, 1);
  if (k > 0) {
    sfxTone(150, 50, 0.14, 'sine', 0.12 + 0.18 * k);
    sfxNoise(0.12, 'lowpass', 700, 150, 0.06 + 0.08 * k);
  }
}
function playPopcorn() {                                             // the happy hop: a tiny double chirp
  sfxTone(1500, 2300, 0.07, 'sine', 0.06);
  sfxTone(1700, 2600, 0.07, 'sine', 0.05, 0.09);
}

// ---------------------------------------------------------------------
//  Jingles
// ---------------------------------------------------------------------
function playLevelDone() {                                           // "ta-da-da-daaa!"
  [[523, 0, 0.16], [659, 0.11, 0.16], [784, 0.22, 0.16], [1047, 0.34, 0.5]].forEach(([f, d, len]) => {
    sfxTone(f, f, len, 'triangle', 0.14, d); sfxTone(f * 2, f * 2, len * 0.8, 'sine', 0.04, d);
  });
  sfxTone(523, 523, 0.5, 'sine', 0.06, 0.34); sfxTone(659, 659, 0.5, 'sine', 0.05, 0.34);   // a chord under the last note
}
function playWinFanfare() {                                          // the whole journey done: a big fanfare and sparkles
  const tune = [[392, 0, 0.14], [523, 0.15, 0.14], [659, 0.3, 0.14], [784, 0.45, 0.3], [659, 0.8, 0.14], [784, 0.95, 0.14], [1047, 1.1, 0.9]];
  tune.forEach(([f, d, len]) => { sfxTone(f, f, len, 'triangle', 0.15, d); sfxTone(f / 2, f / 2, len, 'sine', 0.06, d); });
  [523, 659, 784].forEach(f => sfxTone(f, f, 0.9, 'sine', 0.05, 1.1));
  for (let i = 0; i < 8; i++) sfxTone(rnd(1800, 3200), rnd(1800, 3200), 0.18, 'sine', 0.04, 1.4 + i * 0.09);
}
function playAccessory() {                                           // a new accessory: a magic sparkle
  for (let i = 0; i < 7; i++) { const f = 1500 + i * 230; sfxTone(f, f * 1.01, 0.25, 'sine', 0.05, 0.6 + i * 0.07); }
}

// ---------------------------------------------------------------------
//  The map of the journey
// ---------------------------------------------------------------------
function playTravelStart(bySea) {
  if (bySea) { sfxTone(98, 96, 1.1, 'sawtooth', 0.07); sfxTone(147, 145, 1.1, 'sawtooth', 0.04); sfxNoise(0.8, 'lowpass', 900, 300, 0.1); }   // the ship's horn
  else { sfxTone(1200, 1700, 0.12, 'sine', 0.07); sfxTone(1300, 1900, 0.16, 'sine', 0.07, 0.15); }                                         // "wheek, let's go!"
}
function playTravelStep(bySea) {
  if (bySea) sfxNoise(0.7, 'lowpass', 700, 250, 0.05, 0, 0.7, null, 0.3);                 // waves along the hull
  else { sfxNoise(0.03, 'bandpass', 2200, 1800, 0.05, 0, 2); sfxTone(300, 200, 0.03, 'sine', 0.04); }   // little paws
}
function playArrive() { sfxTone(784, 784, 0.16, 'triangle', 0.1); sfxTone(1047, 1047, 0.32, 'triangle', 0.1, 0.14); }

// ---------------------------------------------------------------------
//  Things that were still quiet in some places
// ---------------------------------------------------------------------
function playFishLeap() { sfxNoise(0.25, 'bandpass', 2500, 900, 0.08, 0, 1.2); sfxTone(900, 1400, 0.08, 'sine', 0.04); }   // flying fish: "splish!"
function playDolphinChirp() { for (let i = 0; i < 4; i++) sfxTone(rnd(2600, 3200), rnd(3400, 4200), 0.05, 'sine', 0.05, i * 0.06); }   // eek-eek-eek!
function playGulp() { sfxTone(420, 180, 0.18, 'sine', 0.12); sfxTone(300, 120, 0.15, 'sine', 0.08, 0.12); }   // a turtle diving: "blub-blub"
function playUnderBubbles() { for (let i = 0; i < 3; i++) sfxTone(rnd(500, 800), rnd(900, 1300), 0.05, 'sine', 0.04, i * 0.08); }

// ---------------------------------------------------------------------
//  Animal and robot voices (played for the nearest one, now and then)
// ---------------------------------------------------------------------
const AMB_VOICES = {
  city: () => { sfxTone(420, 360, 0.22, 'sine', 0.06, 0, null, [9, 18]); sfxTone(400, 330, 0.32, 'sine', 0.06, 0.26, null, [9, 18]); },   // pigeon: "coo-rooo"
  gibraltar: (e, lv) => {
    if (typeof gibInSea === 'function' && gibInSea(lv, e)) { for (let i = 0; i < 5; i++) sfxTone(70, 60, 0.07, 'square', 0.05, i * 0.13); return; }   // a little boat engine: put-put-put
    [0, 0.12, 0.26].forEach((d, i) => sfxTone(700 + i * 80, 1000 + i * 120, 0.1, 'triangle', 0.05, d));   // a macaque chattering
  },
  sahara: () => { sfxTone(900, 1500, 0.08, 'sawtooth', 0.025); sfxTone(1000, 1600, 0.1, 'sawtooth', 0.025, 0.14); },   // a fennec fox: "yip-yip"
  africa: () => sfxTone(330, 300, 0.55, 'sawtooth', 0.04, 0, null, [7, 30]),            // a goat: "meh-eh-eh"
  harbour: () => { for (let i = 0; i < 4; i++) sfxNoise(0.02, 'bandpass', 3500, 3000, 0.05, i * 0.05, 6); },   // a crab scuttling: tik-tik-tik
  jungle: () => { for (let i = 0; i < 3; i++) sfxNoise(0.07, 'bandpass', 1400, 900, 0.07, i * 0.12, 3); },   // an armadillo snuffling
  andes: () => sfxTone(260, 290, 0.45, 'sine', 0.06, 0, null, [5, 6], 0.12),             // a llama humming: "mmmm?"
};

// ---------------------------------------------------------------------
//  Ambience: a soft background "bed" for each place plus little sounds
//  now and then (gulls, birds, horns, pan pipes …). It fades in when a
//  level starts and out on the map or the start screen.
// ---------------------------------------------------------------------
// (the list of sounds for each place, AMB_PLACES, is in js/ambient.js)
const amb = { theme: null, master: null, bus: null, bedBus: null, beds: {}, cool: {}, voiceCool: 2, vac: null };

function ambBed(kind, vol) {                                         // one looping layer of filtered noise (or a drone)
  const g = audioCtx.createGain(); g.gain.value = vol; g.connect(amb.bedBus);
  const node = { gain: g, base: vol, stops: [] };
  const lfo = (hz, depth, param) => { const o = audioCtx.createOscillator(), d = audioCtx.createGain(); o.frequency.value = hz; d.gain.value = depth; o.connect(d).connect(param); o.start(); node.stops.push(o); };
  if (kind === 'engine') {                                           // the ship's engine: a low drone
    const o = audioCtx.createOscillator(), f = audioCtx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 46; f.type = 'lowpass'; f.frequency.value = 160;
    o.connect(f).connect(g); o.start(); node.stops.push(o); lfo(0.5, vol * 0.3, g.gain); return node;
  }
  const s = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter();
  s.buffer = sfxNoiseBuffer(); s.loop = true; s.start(0, Math.random() * 1.9); node.stops.push(s);
  const set = (type, hz, q) => { f.type = type; f.frequency.value = hz; f.Q.value = q; };
  if (kind === 'sea') { set('lowpass', 520, 0.5); lfo(0.13, vol * 0.7, g.gain); lfo(0.07, 180, f.frequency); }      // waves swelling and breaking
  else if (kind === 'wind') { set('bandpass', 600, 0.6); lfo(0.07, 260, f.frequency); lfo(0.11, vol * 0.6, g.gain); }
  else if (kind === 'rumble') { set('lowpass', 220, 0.7); lfo(0.05, vol * 0.3, g.gain); }
  else if (kind === 'room') set('lowpass', 260, 0.5);
  else if (kind === 'rain') set('highpass', 2600, 0.4);
  else if (kind === 'river') { set('bandpass', 1100, 0.5); lfo(0.3, vol * 0.25, g.gain); }
  else if (kind === 'insects') { set('bandpass', 5200, 7); lfo(17, vol * 0.8, g.gain); }   // cicadas: a trilling buzz
  s.connect(f).connect(g);
  return node;
}
function ambStart(theme) {
  const place = AMB_PLACES[theme];
  amb.theme = theme;
  amb.master = audioCtx.createGain(); amb.master.gain.value = 0.0001; amb.master.connect(audioCtx.destination);
  amb.bus = audioCtx.createGain(); amb.bus.gain.value = 1; amb.bus.connect(amb.master);                  // the little sounds (they already include SOUND.VOLUME)
  amb.bedBus = audioCtx.createGain(); amb.bedBus.gain.value = SOUND.VOLUME * 2.5; amb.bedBus.connect(amb.master);   // the beds (a bit louder: filtered noise sounds quiet)
  amb.beds = {}; amb.cool = {};
  if (!place) return;
  for (const [kind, vol] of place.beds) amb.beds[kind] = ambBed(kind, vol);
  for (const [name, a, b] of place.calls) amb.cool[name] = rnd(a * 0.3, b * 0.6);
  if (theme === 'house') {                                           // the robot vacuums' whirr (louder the nearer one is)
    const o = audioCtx.createOscillator(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 118; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.5; g.gain.value = 0;
    o.connect(f).connect(g).connect(amb.bedBus); o.start();
    amb.vac = { o, g };
  }
}
function ambStop() {
  if (!amb.master) return;
  const m = amb.master, t = audioCtx.currentTime, stops = Object.values(amb.beds).flatMap(b => b.stops).concat(amb.vac ? [amb.vac.o] : []);
  m.gain.cancelScheduledValues(t); m.gain.setValueAtTime(Math.max(0.0001, m.gain.value), t); m.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  for (const s of stops) { try { s.stop(t + 0.85); } catch (e) { /* already stopped */ } }
  setTimeout(() => { try { m.disconnect(); } catch (e) { /* ignore */ } }, 1000);
  amb.master = null; amb.bus = null; amb.bedBus = null; amb.theme = null; amb.beds = {}; amb.vac = null;
}
// (ambCall – the sounds around you – is in js/ambient.js)
// ---------------------------------------------------------------------
//  Even more: the little things around the guinea pig (called from
//  updateAmbience while you play)
//    • whatever it rides makes its own noise: a cable car hums, a camel
//      plods, the beetle's ball rumbles, boats creak and putter, the
//      forklift chugs, capybaras and turtles paddle, the condor's wings
//      whoosh, llamas clip-clop
//    • London: cars rev as they come out of the side streets, pigeons flap
//      (and gulls cry by the sea)
//    • Dakar: forklifts beep when they're near
//    • Sahara: scorpions rattle when you're close
//    • the ship: the frozen reefer roof scrapes under your paws, a
//      container door clunks when you go in or out
//    • the jungle: monkeys mutter while they wait to throw
// ---------------------------------------------------------------------
const sfxW = { seen: new WeakSet(), t: {}, hidden: false };
function sfxEvery(key, period, dt) {                                 // true once every 'period' seconds while it keeps being asked
  sfxW.t[key] = (sfxW.t[key] === undefined ? 0 : sfxW.t[key]) - dt;
  if (sfxW.t[key] <= 0) { sfxW.t[key] = period; return true; }
  return false;
}
function playCarPass(big) {                                          // a car revving out of a side street
  sfxTone(big ? 45 : 60, big ? 70 : 105, 1.3, 'sawtooth', big ? 0.05 : 0.04, 0, null, null, 0.4);
  sfxNoise(1.2, 'lowpass', 300, 900, 0.06, 0, 0.7, null, 0.5);
}
function playWings(n) { for (let i = 0; i < (n || 3); i++) sfxNoise(0.06, 'bandpass', 1100, 700, 0.06, i * 0.09, 1.5); }
function playLocked() {                                              // the door's locked: rattle-rattle, "nope"
  for (let i = 0; i < 3; i++) { sfxTone(180, 140, 0.05, 'square', 0.06, i * 0.08); sfxNoise(0.04, 'bandpass', 2500, 2000, 0.05, i * 0.08, 3); }
  sfxTone(300, 220, 0.2, 'triangle', 0.06, 0.3);
}
function playRespawn() { sfxTone(500, 1000, 0.18, 'sine', 0.08); sfxTone(750, 1500, 0.15, 'sine', 0.05, 0.1); }   // back again: a little "pop!"

function sfxWorld(lv, p, dt) {
  const px = p.x + p.w / 2, r = p.riding;
  // riding things
  if (r) {
    const gibCar = lv.gib && lv.gib.cars && lv.gib.cars.includes(r), condor = lv.and && lv.and.condors && lv.and.condors.includes(r);
    const enemy = lv.enemies.includes(r);
    if (gibCar && sfxEvery('ride', 0.5, dt)) { sfxTone(118, 122, 0.55, 'sawtooth', 0.025, 0, null, null, 0.1); sfxTone(236, 240, 0.55, 'sine', 0.015, 0, null, null, 0.1); }
    else if (condor && r.flying && sfxEvery('ride', 0.95, dt)) sfxNoise(0.45, 'lowpass', 500, 200, 0.09, 0, 0.6, null, 0.15);
    else if (r.kind === 'camel' && sfxEvery('ride', 0.45, dt)) { sfxTone(90, 50, 0.1, 'sine', 0.1); sfxNoise(0.08, 'bandpass', 1400, 900, 0.05, 0, 0.8); }
    else if (r.kind === 'ball' && sfxEvery('ride', 0.3, dt)) sfxNoise(0.3, 'lowpass', 300, 200, 0.07, 0, 0.7, null, 0.1);
    else if (r.kind === 'boat' && sfxEvery('ride', 1.2, dt)) sfxTone(160, 130, 0.4, 'triangle', 0.04, 0, null, [6, 8], 0.1);   // wood creaking
    else if (r.kind === 'fork' && sfxEvery('ride', 0.2, dt)) sfxTone(55, 50, 0.12, 'square', 0.04);
    else if ((r.kind === 'capybara' || r.kind === 'turtle') && sfxEvery('ride', 0.8, dt)) sfxNoise(0.18, 'bandpass', 900, 500, 0.06, 0, 1);
    else if (enemy && lv.theme === 'andes' && Math.abs(r.vx || 0) > 5 && sfxEvery('ride', 0.32, dt)) { sfxTone(900, 700, 0.04, 'triangle', 0.06); sfxTone(700, 560, 0.04, 'triangle', 0.05, 0.13); }   // clip-clop
    else if (enemy && lv.theme === 'gibraltar' && sfxEvery('ride', 0.14, dt)) sfxTone(72, 62, 0.07, 'square', 0.04);   // the boat's engine
  }
  // cars coming out of the side streets in London
  if (lv.crossings) for (const cr of lv.crossings) for (const c of cr.cars) {
    if (sfxW.seen.has(c)) continue;
    sfxW.seen.add(c);
    if (Math.abs(cr.cx - px) < VIEW_W) playCarPass(c.bus || c.kind === 'bus');
  }
  // birds flying overhead: pigeons in the city, gulls by the sea
  if (lv.birds && lv.birds.some(b => Math.abs(b.x - px) < 320) && sfxEvery('birds', 1.7, dt)) {
    playWings(3);
    if (Math.random() < 0.4) { if (lv.theme === 'city') AMB_VOICES.city(); else ambCall('gull'); }
  }
  // Dakar: forklifts beeping
  if (lv.dkr && lv.dkr.plats.some(f => f.kind === 'fork' && Math.abs(f.cx - px) < 300) && sfxEvery('fork', 1.1, dt)) {
    sfxTone(1050, 1050, 0.12, 'square', 0.03); sfxTone(1050, 1050, 0.12, 'square', 0.03, 0.22);
  }
  // Sahara: scorpions rattling when you're close
  if (lv.theme === 'sahara') {
    const tx = Math.floor(px / TILE), ty = Math.floor((p.y + p.h) / TILE);
    let close = false;
    for (let x = tx - 3; x <= tx + 3 && !close; x++) for (let y = ty - 2; y <= ty + 1; y++) if (tileAt(lv, x, y) === '^') { close = true; break; }
    if (close && sfxEvery('scorp', 1.3, dt)) for (let i = 0; i < 5; i++) sfxNoise(0.025, 'bandpass', 4200, 3800, 0.04, i * 0.04, 5);
  }
  // the container ship: frozen reefer roofs scraping, container doors clunking
  if (lv.csh) {
    const key = Math.floor(px / TILE) + ',' + Math.floor((p.y + p.h + 1) / TILE);
    if (p.onGround && lv.csh.ice.has(key) && Math.abs(p.vx) > 40 && sfxEvery('ice', 0.22, dt)) sfxNoise(0.18, 'highpass', 5000, 7000, 0.04, 0, 0.7);
    if (!!p.hidden !== sfxW.hidden) { sfxW.hidden = !!p.hidden; sfxTone(110, 70, 0.15, 'square', 0.05); sfxNoise(0.1, 'lowpass', 800, 300, 0.06); }
  }
  // the jungle: monkeys muttering while they wait to throw
  if (lv.amz && lv.amz.monkeys.some(m => Math.abs(m.x - px) < 420 && m.throwT > 0.6) && sfxEvery('monkey', 3.2, dt)) {
    sfxTone(500, 650, 0.12, 'triangle', 0.035); sfxTone(520, 420, 0.15, 'triangle', 0.03, 0.16);
  }
}

// called every frame from update() in js/game.js
function updateAmbience(dt) {
  if (!audioCtx) return;
  const lv = game.level, playing = lv && ['play', 'dead', 'levelDone'].includes(game.state) && !game.testLevel;
  const want = playing && SFX.AMBIENCE > 0 ? lv.theme : null;
  if (amb.theme !== want) { ambStop(); if (want && audioCtx.state === 'running') ambStart(want); }
  if (!amb.master) return;
  const target = SOUND.muted ? 0.0001 : SFX.AMBIENCE;                 // fade in (and follow the M key)
  amb.master.gain.value += (target - amb.master.gain.value) * Math.min(1, dt * 1.5);
  const place = AMB_PLACES[amb.theme], p = game.player;
  if (!place || !p || SOUND.muted) return;
  if (game.state === 'play') sfxWorld(lv, p, dt);
  for (const [name, a, b, when] of place.calls) {                    // the sounds around you now and then
    amb.cool[name] -= dt;
    if (amb.cool[name] <= 0) { amb.cool[name] = rnd(a, b); if (!when || when()) ambCall(name); }
  }
  if (amb.theme === 'cargo' && typeof cshStorm === 'function' && typeof cshK === 'function') {   // rain and higher seas in the storm
    const storm = cshStorm(cshK(lv));
    if (amb.beds.rain) amb.beds.rain.gain.gain.value = 0.16 * storm;
  }
  // the nearest animal (or robot) makes its noise now and then
  let near = null, nd = SFX.VOICE_RANGE;
  for (const e of lv.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x + e.w / 2 - (p.x + p.w / 2), e.y + e.h / 2 - (p.y + p.h / 2));
    if (d < nd) { nd = d; near = e; }
  }
  if (amb.vac) amb.vac.g.gain.value = near ? 0.05 * (1 - nd / SFX.VOICE_RANGE) : 0;   // the vacuums whirr continuously
  amb.voiceCool -= dt;
  if (amb.voiceCool <= 0) {
    amb.voiceCool = rnd(SFX.VOICE_EVERY[0], SFX.VOICE_EVERY[1]);
    const voice = AMB_VOICES[amb.theme];
    if (near && voice && game.state === 'play') voice(near, lv);
  }
}
