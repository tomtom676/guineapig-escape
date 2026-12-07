'use strict';
// =====================================================================
//  gibraltar.js – the things that only happen in level 3, the Strait of
//  Gibraltar (letters in maps/level3.js):
//    L  cable car station: two L's make one cable car going up the Rock.
//       The red cabin rides back and forth between them – stand on its roof.
//       (the L marks where the roof is when the cabin waits at that station)
//    J  dolphin in the sea row: jumps out of the water now and then –
//       land on it and it bounces you up high (hold jump to go even higher)
//    V  flying fish in the sea row: leaps out of the waves in an arc
//       (harmless – just for fun; the water ripples just before it jumps)
//  Boats (E in the sea row) bump into each other and turn around, so with
//  two boats in one stretch you have to hop from one to the other.
// =====================================================================

const GIB = {
  CABLE_SPEED: 85,       // how fast the cable car rides (pixels/s)
  CABLE_WAIT: 1.6,       // how long it waits at each station (s)
  CABIN_W: 60,           // cabin width (pixels) – its roof is what you stand on
  CABLE_UP: 34,          // how high above the roof the cable runs

  DOLPHIN_EVERY: 3.4,    // a dolphin jumps every this many seconds...
  DOLPHIN_UP: 2.3,       // ...and stays out of the water this long
  DOLPHIN_HEIGHT: 112,   // how high it jumps (pixels above the sea)
  DOLPHIN_BOUNCE: 830,   // how hard it bounces the guinea pig up (a normal jump is 640)

  FISH_EVERY: 2.6,       // a flying fish leaps every this many seconds
  FISH_WARN: 0.7,        // the water ripples this long before it leaps
  FISH_TIME: 1.0,        // how long one leap takes
  FISH_HEIGHT: 105,      // how high it leaps (pixels)
  FISH_RANGE: 3,         // how many tiles across it leaps

  BOAT_SIZE: 1.5,        // how much bigger the boats (E in the sea) are than the other enemies

  CAMEL: { WALK_END: 0.7, ON_END: 1.15, UP_END: 1.9, LEAVE: 2.2, SPEED: 70, TOTAL: 5.2 },   // the ending: off on a camel
};

// ---------------------------------------------------------------------
//  Reading the map (called from parseLevel in js/level.js)
// ---------------------------------------------------------------------
// returns the tile that goes where the letter is
function gibMark(level, ch, tx, ty, lines) {
  const g = level.gib || (level.gib = { stations: [], cars: [], dolphins: [], fish: [] });
  if (ch === 'L') g.stations.push({ x: (tx + 0.5) * TILE, y: (ty + 1) * TILE });
  if (ch === 'J') g.dolphins.push({ x0: (tx + 0.5) * TILE, sea: ty * TILE + 8, t: -0.8 - g.dolphins.length * 1.3, dir: 1, x: 0, y: 0, w: 56, h: 18, out: false, splash: [] });
  if (ch === 'V') g.fish.push({ x0: (tx + 0.5) * TILE, sea: ty * TILE + 8, t: -0.4 - g.fish.length * 1.1, dir: g.fish.length % 2 ? -1 : 1, x: 0, y: 0, ang: 0, out: false });
  const inSea = lines[ty][tx - 1] === '^' && lines[ty][tx + 1] === '^';
  return ch !== 'L' && inSea ? '^' : '.';                        // (a dolphin or fish keeps the sea under it)
}

// after the whole map is read: pair up the cable car stations
function setupGibraltar(level) {
  // bigger boats: grow from the bottom up, and as tall as the deck in the drawing (so you stand on the deck)
  for (const e of level.enemies) {
    if (!gibInSea(level, e)) continue;
    const cx = e.x + e.w / 2, by = e.y + e.h;
    e.w *= GIB.BOAT_SIZE; e.h = 15 * e.w / 30;
    e.x = cx - e.w / 2; e.y = by - e.h;
  }
  const g = level.gib;
  if (!g) return;
  for (let i = 0; i + 1 < g.stations.length; i += 2) {
    let [a, b] = [g.stations[i], g.stations[i + 1]];
    if (a.x > b.x) [a, b] = [b, a];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    g.cars.push({ a, b, len, k: 0, dir: 1, wait: GIB.CABLE_WAIT, x: a.x - GIB.CABIN_W / 2, y: a.y, w: GIB.CABIN_W, h: 10 });
  }
}

// ---------------------------------------------------------------------
//  Sounds (small and simple, made with the Web Audio API like js/sound.js)
// ---------------------------------------------------------------------
function gibTone(f0, f1, dur, type, vol, delay) {
  if (typeof soundReady !== 'function' || !soundReady()) return;
  const t = audioCtx.currentTime + (delay || 0);
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol * SOUND.VOLUME, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function gibSplash() {
  if (typeof soundReady !== 'function' || !soundReady()) return;
  const t = audioCtx.currentTime, src = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.35);
  g.gain.setValueAtTime(0.25 * SOUND.VOLUME, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  src.connect(f).connect(g).connect(audioCtx.destination); src.start(t); src.stop(t + 0.42);
}
const playBoing = () => { gibTone(260, 720, 0.25, 'sine', 0.5); gibTone(900, 1300, 0.12, 'sine', 0.15, 0.05); };   // dolphin bounce (+ a happy click)
const playCableClunk = () => gibTone(140, 70, 0.18, 'triangle', 0.4);
const playCamelGrunt = () => { gibTone(110, 70, 0.45, 'sawtooth', 0.18); gibTone(95, 60, 0.35, 'sawtooth', 0.12, 0.25); };

// ---------------------------------------------------------------------
//  Update – before the guinea pig moves: cable cars (carrying it), dolphins,
//  flying fish and the boats bumping into each other
// ---------------------------------------------------------------------
function updateGibBefore(lv, p, dt) {
  const g = lv.gib;
  if (!g) return;
  for (const c of g.cars) {
    const ox = c.x, oy = c.y;
    if (c.wait > 0) {
      c.wait -= dt;
    } else {
      c.k += c.dir * GIB.CABLE_SPEED * dt / c.len;
      if (c.k >= 1 || c.k <= 0) { c.k = clamp(c.k, 0, 1); c.dir *= -1; c.wait = GIB.CABLE_WAIT; playCableClunk(); }
    }
    const e = c.k * c.k * (3 - 2 * c.k) * 0.3 + c.k * 0.7;   // eases in and out a little at the stations
    c.x = c.a.x + (c.b.x - c.a.x) * e - c.w / 2;
    c.y = c.a.y + (c.b.y - c.a.y) * e;
    if (p.riding === c) { moveX(p, lv, c.x - ox); p.y = c.y - p.h; }
    c.dy = c.y - oy;
  }
  for (const d of g.dolphins) {
    d.t += dt;
    if (d.t >= GIB.DOLPHIN_EVERY) { d.t -= GIB.DOLPHIN_EVERY; d.dir *= -1; }
    const k = d.t / GIB.DOLPHIN_UP, was = d.out;
    d.out = d.t > 0 && k < 1;
    const kk = clamp(k, 0, 1), hgt = Math.sin(Math.PI * kk) * GIB.DOLPHIN_HEIGHT;
    d.k = kk; d.hgt = hgt;
    d.x = d.x0 + (kk - 0.5) * 36 * d.dir - d.w / 2;
    d.y = d.sea - hgt - 4;
    d.ang = -Math.cos(Math.PI * kk) * 0.8 * d.dir;                // nose up on the way up, down on the way down
    if (d.out !== was && Math.abs(p.x - d.x0) < VIEW_W) { gibSplash(); if (d.out && typeof playDolphinChirp === 'function') playDolphinChirp(); d.splash.push({ x: d.x0 + (was ? 18 : -18) * d.dir, t: 0 }); }
    for (const s of d.splash) s.t += dt;
    d.splash = d.splash.filter(s => s.t < 0.6);
  }
  for (const f of g.fish) {
    f.t += dt;
    if (f.t >= GIB.FISH_EVERY) { f.t -= GIB.FISH_EVERY; f.dir *= -1; }
    const k = f.t / GIB.FISH_TIME;
    const fwas = f.out;
    f.out = f.t > 0 && k < 1;
    if (f.out !== fwas && Math.abs(p.x - f.x0) < VIEW_W && typeof playFishLeap === 'function') playFishLeap();   // splish! (js/sfx.js)
    f.warn = f.t > GIB.FISH_EVERY - GIB.FISH_WARN || f.t < 0;
    const kk = clamp(k, 0, 1), span = GIB.FISH_RANGE * TILE;
    f.x = f.x0 + (kk - 0.5) * span * f.dir;
    f.y = f.sea - Math.sin(Math.PI * kk) * GIB.FISH_HEIGHT;
    f.ang = -Math.cos(Math.PI * kk) * 0.9 * f.dir;
  }
  // boats bump into each other and both turn around
  const boats = lv.enemies.filter(e => e.alive && gibInSea(lv, e));
  for (let i = 0; i < boats.length; i++) for (let j = i + 1; j < boats.length; j++) {
    const [a, b] = boats[i].x < boats[j].x ? [boats[i], boats[j]] : [boats[j], boats[i]];
    if (a.x + a.w >= b.x - 2 && a.dir > 0 && b.dir < 0) { a.dir = -1; b.dir = 1; }
  }
}

// ---------------------------------------------------------------------
//  Update – after the guinea pig has moved: standing on a cabin, bouncing
//  off a dolphin. Returns true if it got hurt (nothing here hurts at the moment).
// ---------------------------------------------------------------------
function updateGibAfter(lv, p, wasRiding) {
  const g = lv.gib;
  if (!g) return false;
  if (p.vy >= 0) p.springy = false;
  for (const c of g.cars) {                                       // landing on (or staying on) a cabin roof
    const over = p.x < c.x + c.w && p.x + p.w > c.x;
    if (over && p.vy >= 0 && p.prevY + p.h <= c.y + 10 + Math.max(0, -(c.dy || 0)) && p.y + p.h >= c.y - 1) {
      if (wasRiding !== c) playVacuumLand();
      p.y = c.y - p.h; p.vy = 0; p.onGround = true; p.riding = c;
    }
  }
  for (const d of g.dolphins) {                                   // boing!
    if (!d.out || d.hgt < 28) continue;
    const over = p.x < d.x + d.w - 6 && p.x + p.w > d.x + 6;
    if (over && p.vy > 0 && p.prevY + p.h <= d.y + 14 && p.y + p.h >= d.y) {
      p.y = d.y - p.h; p.vy = -GIB.DOLPHIN_BOUNCE; p.onGround = false; p.springy = true; p.riding = null;
      d.happy = 0.6; playBoing();
    }
    if (d.happy) d.happy = Math.max(0, d.happy - 1 / 60);
  }
  return false;
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
// behind the tiles: the cable car pylons, the cable and the cabins
function drawGibBack(lv) {
  const g = lv.gib;
  if (!g) return;
  const groundY = (lv.h - 4) * TILE;                              // the land surface
  for (const c of g.cars) {
    const up = GIB.CABLE_UP, a = c.a, b = c.b;
    const ux = (b.x - a.x) / c.len, uy = (b.y - a.y) / c.len;
    const pa = [a.x - ux * 44, a.y - up - uy * 44], pb = [b.x + ux * 44, b.y - up + uy * 44];   // tops of the two pylons
    for (const [px, py] of [pa, pb]) drawPylon(lv, px, py - 6, groundY);
    // the little ticket hut next to the bottom station
    const hs = 1.7, hx = pa[0] - 22 - 66 * hs;                      // hs = how big the hut is
    ctx.save(); ctx.translate(hx, groundY); ctx.scale(hs, hs);       // (drawn at size 1, bottom-left corner at 0,0)
    ctx.fillStyle = '#fbf8f0'; ctx.fillRect(0, -48, 66, 48);
    poly([[-6, -46], [33, -64], [72, -46]], '#c4572f');
    ctx.fillStyle = '#6f8fa8'; ctx.fillRect(8, -38, 18, 14);
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(16, -38, 2, 14); ctx.fillRect(8, -32, 18, 2);
    ctx.fillStyle = '#7a4a2a'; ctx.fillRect(38, -30, 16, 30);
    circle(51, -15, 1.2, '#d4a017');
    ctx.fillStyle = '#c8102e'; fillRound(4, -60, 58, 11, 2);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CABLE CAR', 33, -54.5);
    ctx.restore();
    // the cable
    ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
    // the cabin hanging from it; its roof is the platform
    const cx = c.x + c.w / 2, top = c.y;
    ctx.strokeStyle = '#4a4f57'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, top - up + 1); ctx.lineTo(cx, top); ctx.stroke();
    circle(cx, top - up + 1, 4, '#4a4f57');
    ctx.fillStyle = '#c8102e'; fillRound(c.x, top, c.w, 40, 6);
    ctx.fillStyle = '#9a0c23'; ctx.fillRect(c.x, top, c.w, 5);
    ctx.fillStyle = '#bfe0f2'; for (let i = 0; i < 3; i++) fillRound(c.x + 6 + i * 17, top + 10, 14, 15, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 3; i++) ctx.fillRect(c.x + 8 + i * 17, top + 12, 3, 11);
    ctx.fillStyle = '#f4f1ea'; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('GIBRALTAR', cx, top + 32);
  }
}
function drawPylon(lv, x, top, groundY) {
  ctx.strokeStyle = '#6b7178'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 12, groundY); ctx.lineTo(x - 3, top); ctx.moveTo(x + 12, groundY); ctx.lineTo(x + 3, top);
  for (let y = groundY; y > top + 10; y -= 22) {                  // criss-cross lattice
    const w1 = 3 + 9 * (y - top) / (groundY - top), w2 = 3 + 9 * (y - 22 - top) / (groundY - top);
    ctx.moveTo(x - w1, y); ctx.lineTo(x + w2, y - 22); ctx.moveTo(x + w1, y); ctx.lineTo(x - w2, y - 22);
  }
  ctx.stroke();
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(x - 10, top - 4, 20, 6);
  circle(x, top - 2, 5, '#2b2f36'); circle(x, top - 2, 2, '#9aa0a6');
}

// over the tiles: dolphins, flying fish, splashes
function drawGibFront(lv) {
  const g = lv.gib;
  if (!g) return;
  for (const f of g.fish) {
    if (f.warn) {                                                  // ripples where it's about to jump
      const k = (game.time * 3) % 1, sx = f.x0 - GIB.FISH_RANGE * TILE / 2 * f.dir * (f.t < 0 ? 1 : -1);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, f.sea + 2, 6 + k * 14, 2 + k * 3, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (!f.out) continue;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang); ctx.scale(f.dir * 1.4, 1.4);
    poly([[-3, -2], [-9, -12 - Math.sin(game.time * 30) * 2], [4, -3]], 'rgba(170,215,240,0.9)');   // the big wing-like fin, fluttering
    oval(0, 0, 11, 4.5, '#2f6fa8'); oval(1, 1.5, 9, 2.4, '#e4f0f6');
    poly([[-10, 0], [-16, -5], [-15, 0], [-16, 5]], '#2f6fa8');        // tail
    circle(7, -1, 1.4, '#111');
    ctx.restore();
  }
  for (const d of g.dolphins) {
    for (const s of d.splash) {                                    // splash where it went in or out
      const k = s.t / 0.6;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * (1 - k)) + ')';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(s.x + i * 7, d.sea - Math.sin(Math.PI * k) * (14 - Math.abs(i) * 3), 3, 0, Math.PI * 2); ctx.fill(); }
    }
    if (!d.out) continue;
    const cx = d.x + d.w / 2, cy = d.y + 12;
    ctx.save(); ctx.beginPath(); ctx.rect(cx - 80, cy - 200, 160, d.sea - cy + 200 + 2); ctx.clip();   // under the water you can't see it
    ctx.translate(cx, cy); ctx.rotate(d.ang); ctx.scale(d.dir, 1);
    poly([[-4, -9], [-12, -21], [4, -9]], '#557f9e');               // dorsal fin
    oval(0, 0, 28, 10, '#6f93ad');                                  // body
    oval(2, 4, 22, 5, '#dbe7ef');                                   // pale belly
    poly([[-24, -2], [-38, -12], [-34, 0], [-38, 10]], '#6f93ad');  // tail
    oval(30, 3, 8, 3.5, '#6f93ad');                                 // beak
    poly([[2, 6], [-6, 14], [8, 8]], '#557f9e');                    // flipper
    circle(19, -2, 2, '#111'); circle(19.6, -2.6, 0.7, '#fff');
    ctx.strokeStyle = '#3d5a70'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(28, 1, 5, 0.3, 1.4); ctx.stroke();   // smile
    if (d.happy > 0) { ctx.fillStyle = '#ff9db0'; ctx.globalAlpha = d.happy; oval(14, 3, 3, 2, '#ff9db0'); ctx.globalAlpha = 1; }
    ctx.restore();
  }
}

// a Barbary macaque walking, facing right (origin = feet, made for 30 px width)
function drawMacaque(a) {
  const step = Math.sin(a) * 2;
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';   // tail curling up behind
  ctx.beginPath(); ctx.moveTo(-10, -13);
  ctx.quadraticCurveTo(-19, -14 + Math.sin(a * 0.5) * 2, -19, -22); ctx.quadraticCurveTo(-19, -27, -15 + Math.sin(a * 0.5), -27); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#8a6a4a';
  ctx.fillRect(-9 + step, -8, 3, 8); ctx.fillRect(-4 - step, -8, 3, 8); ctx.fillRect(5 + step, -8, 3, 8); ctx.fillRect(9 - step, -8, 3, 8);
  oval(0, -12, 12, 7, '#b08a62');                                            // furry body
  oval(-2, -15, 8, 4, '#c29a70');
  oval(12, -18, 6.5, 6, '#b08a62');                                          // head
  oval(14.5, -17, 4, 4, '#e8a8a0');                                          // pink face
  circle(13.5, -18.5, 0.9, '#111'); circle(16, -18.5, 0.9, '#111');
  ctx.fillStyle = '#7a4a40'; ctx.fillRect(14, -15, 2.5, 0.8);               // mouth
  oval(7.5, -20, 2, 2.2, '#9a7452');                                         // ear
}

// ---------------------------------------------------------------------
//  Buoys: a short bit of ground (up to 3 tiles) standing alone in the sea
//  is drawn as a big red-and-white buoy instead of a rocky island. You
//  stand on its flat top; boats turn around at it like at a rock.
// ---------------------------------------------------------------------
function buoyRun(lv, tx) {                                            // [first, last] column of the buoy, or null
  const row = lv.h - 4;
  if (tileAt(lv, tx, row) !== '#' || tx <= 0 || tx >= lv.w - 1) return null;
  let l = tx, r = tx;
  while (l > 0 && tileAt(lv, l - 1, row) === '#') l--;
  while (r < lv.w - 1 && tileAt(lv, r + 1, row) === '#') r++;
  return r - l < 3 && gibSea(lv, l - 1) && gibSea(lv, r + 1) ? [l, r] : null;
}
function drawBuoy(lv, l, r) {
  const top = (lv.h - 4) * TILE, w = (r - l + 1) * TILE, cx = l * TILE + w / 2;
  const sea = (lv.h - 3) * TILE + 8, bob = Math.sin(game.time * 2 + cx) * 1.2;
  ctx.save(); ctx.translate(0, bob);
  // the light on a little mast at the back, blinking
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(cx - 2, top - 30, 4, 30);
  circle(cx, top - 32, 5, Math.floor(game.time * 1.5) % 2 ? '#ffe066' : '#b89a2a');
  if (Math.floor(game.time * 1.5) % 2) {
    const g = ctx.createRadialGradient(cx, top - 32, 2, cx, top - 32, 20);
    g.addColorStop(0, 'rgba(255,230,120,0.6)'); g.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, top - 32, 20, 0, Math.PI * 2); ctx.fill();
  }
  // the round body getting wider down to the water, in red and white stripes
  const bw = w / 2 - 2, bot = sea + 14;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(cx - bw + 4, top + 4); ctx.lineTo(cx + bw - 4, top + 4);
  ctx.quadraticCurveTo(cx + bw + 4, (top + bot) / 2, cx + bw - 2, bot); ctx.lineTo(cx - bw + 2, bot);
  ctx.quadraticCurveTo(cx - bw - 4, (top + bot) / 2, cx - bw + 4, top + 4); ctx.closePath();
  ctx.fillStyle = '#d7263d'; ctx.fill(); ctx.clip();
  ctx.fillStyle = '#f4f6f8'; for (let y = top + 14; y < bot; y += 20) ctx.fillRect(cx - bw - 6, y, 2 * bw + 12, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(cx - bw + 6, top, 4, bot - top);   // shine
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(cx + bw - 10, top, 8, bot - top);        // shade on the far side
  ctx.restore();
  // the flat top you stand on
  ctx.fillStyle = '#9a1c2c'; fillRound(cx - bw + 2, top, 2 * bw - 4, 6, 3);
  ctx.fillStyle = '#c9ced4'; ctx.fillRect(cx - bw + 6, top + 1, 2 * bw - 12, 1.5);
  ctx.restore();
}

// ---------------------------------------------------------------------
//  The souk in Morocco: a ledge (-) with the ground 2–4 tiles below and
//  nothing in between becomes a market stall with a striped awning – the
//  awning is the platform you can stand on.
// ---------------------------------------------------------------------
function marketBelow(lv, tx, ty) {
  for (let k = 1; k <= 4; k++) {
    const t = tileAt(lv, tx, ty + k);
    if (t === '#') return k >= 2 ? k : 0;
    if (t !== '.') return 0;
  }
  return 0;
}
function drawMarketStall(lv, tx, ty, x, y, gd) {
  const ground = (ty + gd) * TILE;
  let s = tx; while (tileAt(lv, s - 1, ty) === '-') s--;            // where this stall starts
  const [c1, c2] = [['#c0392b', '#f4ecd8'], ['#2e8b57', '#f4ecd8'], ['#1f4e8a', '#f1c40f']][(s * 7) % 3];
  ctx.fillStyle = 'rgba(90,50,30,0.3)'; ctx.fillRect(x, y + 10, TILE, ground - 22 - y - 10);   // shady inside of the stall
  ctx.fillStyle = '#6b4a2b';                                          // corner posts
  if (tileAt(lv, tx - 1, ty) !== '-') ctx.fillRect(x + 2, y + 8, 4, ground - y - 8);
  if (tileAt(lv, tx + 1, ty) !== '-') ctx.fillRect(x + TILE - 6, y + 8, 4, ground - y - 8);
  // the counter with things for sale
  const cy = ground - 22;
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(x, cy, TILE, 22);
  ctx.fillStyle = '#a8743f'; ctx.fillRect(x, cy, TILE, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(x + 4, cy + 8, TILE - 8, 2);
  const kind = (tx * 5 + s) % 4;
  if (kind === 0) {                                                   // pyramids of spices
    [['#c0392b', 6], ['#f1c40f', 16], ['#e67e22', 26]].forEach(([c, px]) => poly([[x + px - 5, cy], [x + px, cy - 9], [x + px + 5, cy]], c));
  } else if (kind === 1) {                                            // a tagine pot
    oval(x + 16, cy - 2, 11, 3, '#b5523b');
    poly([[x + 7, cy - 3], [x + 16, cy - 16], [x + 25, cy - 3]], '#c96a3f');
    circle(x + 16, cy - 16, 2, '#8a3a1d');
  } else if (kind === 2) {                                            // a pile of oranges
    for (const [ox, oy] of [[8, -3], [15, -3], [22, -3], [11.5, -8], [18.5, -8], [15, -13]]) circle(x + ox, cy + oy, 3.4, '#f39c12');
  } else {                                                            // a brass teapot and little tea glasses
    oval(x + 12, cy - 6, 6, 5.5, '#d4a017'); poly([[x + 17, cy - 8], [x + 23, cy - 12], [x + 18, cy - 5]], '#d4a017');
    ctx.fillStyle = '#b8860b'; ctx.fillRect(x + 11, cy - 14, 2, 3);
    for (const gx of [24, 28]) { ctx.fillStyle = 'rgba(200,230,240,0.8)'; ctx.fillRect(x + gx, cy - 7, 3, 7); ctx.fillStyle = '#b5523b'; ctx.fillRect(x + gx, cy - 4, 3, 4); }
  }
  if ((tx - s) % 2 === 1) {                                           // a brass lantern hanging from the awning
    ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + TILE / 2, y + 12); ctx.lineTo(x + TILE / 2, y + 20); ctx.stroke();
    const glow = ctx.createRadialGradient(x + TILE / 2, y + 27, 1, x + TILE / 2, y + 27, 16);
    glow.addColorStop(0, 'rgba(255,210,120,0.6)'); glow.addColorStop(1, 'rgba(255,210,120,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + TILE / 2, y + 27, 16, 0, Math.PI * 2); ctx.fill();
    poly([[x + 12, y + 22], [x + 20, y + 22], [x + 22, y + 28], [x + 16, y + 34], [x + 10, y + 28]], '#c9a227');
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x + 14, y + 24, 4, 6);
  }
  // the striped awning on top (the part you stand on) with a scalloped edge
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? c2 : c1; ctx.fillRect(x + i * 8, y, 8, 10); }
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? c2 : c1; ctx.beginPath(); ctx.arc(x + i * 8 + 4, y + 10, 4, 0, Math.PI); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y, TILE, 2);
}

// a seagull for the flying birds (F) in this level – white with grey wings and black tips
function drawGull(b, f, bs) {
  ctx.save(); ctx.translate(b.x, b.y + Math.sin(b.flap * 3) * 3); ctx.scale(b.dir * bs, bs);
  poly([[-9, -1], [-15, -2], [-15, 2], [-8, 2]], '#e8ecef');      // tail
  oval(0, 0, 10, 4.8, '#f7f9fa');                                 // body
  oval(9, -3.5, 4.2, 3.8, '#f7f9fa');                             // head
  circle(10.5, -4.4, 0.8, '#111');
  poly([[12.8, -3.6], [17.5, -3], [12.8, -2]], '#f1c40f');        // yellow beak
  circle(15.5, -2.7, 0.6, '#e74c3c');                             // the red spot on it
  ctx.fillStyle = '#b8c2ca';                                      // wing going up and down, with a black tip
  ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(5, -2); ctx.lineTo(-3 + f * 2, -2 - 13 * f); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath(); ctx.moveTo(-3 + f * 2, -2 - 13 * f); ctx.lineTo(-1.2 + f * 1.4, -2 - 9 * f); ctx.lineTo(-4.4 + f * 1.4, -2 - 9 * f); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------
//  The goal: a camel caravan. The first camel kneels; the guinea pig hops
//  onto its saddle, it stands up and the caravan sets off for the Sahara.
// ---------------------------------------------------------------------
function camelScene() { const cs = game.state === 'levelDone' ? game.cutscene : null; return cs && cs.kind === 'theme' && game.level.theme === 'gibraltar' ? cs : null; }

function drawCaravan(g) {
  const cs = camelScene(), t = cs ? cs.t : 0, C = GIB.CAMEL;
  const ground = g.y + g.h, x0 = g.x + g.w / 2 + 34;               // the first camel stands just past the goal post
  const walk = t > C.LEAVE ? C.SPEED * (t - C.LEAVE) + 18 * (t - C.LEAVE) ** 2 : 0;
  const up = !cs ? 0 : clamp((t - C.ON_END) / (C.UP_END - C.ON_END), 0, 1);
  const phase = t > C.LEAVE ? (t - C.LEAVE) * 7 : 0;
  // the two camels behind with the baggage, roped to the first one
  for (const [dx, pack] of [[130, '#2e6fb0'], [245, '#2e8b57']]) {
    drawCamel(x0 + dx + walk, ground, 1, phase + dx * 0.02, pack, true);
  }
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x0 + 56 + walk, ground - 70 + (1 - up) * 38); ctx.quadraticCurveTo(x0 + 100 + walk, ground - 50, x0 + 130 - 36 + walk, ground - 62); ctx.stroke();
  // the first camel, with the colourful saddle for the guinea pig
  const saddle = drawCamel(x0 + walk, ground, cs ? up : 0, phase, '#b5261e', false);
  // a little wooden sign on a stake at the goal: this way to the Sahara
  const sx0 = g.x + g.w / 2 - 6;
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(sx0 - 2, ground - 40, 4, 40);
  ctx.fillStyle = '#c9794a'; poly([[sx0 - 22, ground - 46], [sx0 + 16, ground - 46], [sx0 + 24, ground - 38], [sx0 + 16, ground - 30], [sx0 - 22, ground - 30]], '#c9794a');
  ctx.fillStyle = '#fff8e6'; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SAHARA', sx0, ground - 38);
  if (cs && t >= C.WALK_END) {                                     // the guinea pig on the saddle
    const k = clamp((t - C.WALK_END) / (C.ON_END - C.WALK_END), 0, 1);
    const sx = g.x + g.w / 2 + (saddle.x - g.x - g.w / 2) * k, sy = ground + (saddle.y - ground) * k - Math.sin(Math.PI * k) * 26;
    ctx.save(); ctx.translate(sx, sy); const size = game.player.w / 30; ctx.scale(size, size);
    drawGuineaPig(k < 1 ? t * 22 : null, k > 0 && k < 1);
    ctx.restore();
  }
}

// a camel seen from the side, facing right. up = 0 kneeling .. 1 standing. Returns where its saddle top is.
function drawCamel(x, ground, up, phase, rug, packs) {
  const leg = 10 + 46 * up, by = ground - leg - 14;                  // body height
  ctx.fillStyle = 'rgba(40,25,10,0.25)'; ctx.beginPath(); ctx.ellipse(x, ground, 44, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8895a';
  [-28, -16, 16, 28].forEach((lx, i) => {                           // legs, swinging as it walks
    const sw = Math.sin(phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 7 * up;
    ctx.save(); ctx.translate(x + lx, by + 8); ctx.rotate(-sw / 40);
    if (up > 0.2) { ctx.fillRect(-3, 0, 6, leg + 6); ctx.fillStyle = '#8a6440'; ctx.fillRect(-4, leg + 3, 8, 3); ctx.fillStyle = '#b8895a'; }
    else { oval(lx > 0 ? 6 : -6, leg + 2, 10, 4, '#a9794c'); ctx.fillStyle = '#b8895a'; }   // folded under it
    ctx.restore();
  });
  oval(x, by, 40, 17, '#c99a66');                                   // body
  oval(x - 4, by - 16, 20, 15, '#c99a66');                          // the hump
  ctx.strokeStyle = '#c99a66'; ctx.lineWidth = 3; ctx.lineCap = 'round';   // tail
  ctx.beginPath(); ctx.moveTo(x - 38, by - 4); ctx.quadraticCurveTo(x - 46, by + 4, x - 42, by + 14 + Math.sin(phase) * 2); ctx.stroke();
  ctx.lineCap = 'butt';
  const nod = Math.sin(phase * 0.5) * 2;
  poly([[x + 26, by - 10], [x + 36, by - 4], [x + 54, by - 36 + nod], [x + 44, by - 42 + nod]], '#c99a66');   // neck
  oval(x + 56, by - 42 + nod, 13, 7, '#c99a66');                     // head
  oval(x + 66, by - 40 + nod, 5, 4.5, '#b8895a');                    // nose
  circle(x + 54, by - 45 + nod, 1.5, '#111');
  oval(x + 47, by - 49 + nod, 2.5, 3.5, '#a9794c');                  // ear
  ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 66, by - 38 + nod); ctx.lineTo(x + 70, by - 36 + nod); ctx.stroke();
  // rug over the hump: stripes and tassels (rug = null: a bare camel without a saddle)
  if (rug) {
    const cols = [rug, '#f1c40f', '#1f4e8a', rug];
    for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[i]; ctx.fillRect(x - 22 + i * 10, by - 22, 10, 26); }
    ctx.fillStyle = '#f4ecd8'; for (let i = 0; i < 5; i++) circle(x - 20 + i * 10, by + 6, 2, '#f4ecd8');
  }
  if (packs) {                                                       // baggage: rolled carpets and pots
    ctx.fillStyle = '#7b1e2b'; fillRound(x - 30, by - 12, 18, 22, 6);
    ctx.fillStyle = '#d6a64a'; fillRound(x + 14, by - 12, 16, 20, 6);
    circle(x - 4, by - 36, 7, '#a0522d'); ctx.fillStyle = '#7a3a1d'; ctx.fillRect(x - 6, by - 45, 4, 4);
  }
  return { x: x - 4, y: by - 30 };
}

function drawPigToCamel(p, cs) {                                    // ending, part 1: running up to the camel
  if (cs.t >= GIB.CAMEL.WALK_END) return;
  const g = game.level.goal, floor = g.y + g.h;
  const from = cs.startX + p.w / 2, to = g.x + g.w / 2;
  const k0 = Math.min(1, cs.t / GIB.CAMEL.WALK_END), x = from + (to - from) * (k0 * (2 - k0));
  const size = p.w / 30, bob = Math.abs(Math.sin(cs.t * 14)) * 2;
  ctx.fillStyle = 'rgba(40,25,10,0.28)';
  ctx.beginPath(); ctx.ellipse(x, floor, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, floor - bob); ctx.scale((to >= from ? 1 : -1) * size, size);
  drawGuineaPig(cs.t * 22, false);
  ctx.restore();
}
function updateCamelScene(cs) {
  if (!cs.grunt && cs.t >= GIB.CAMEL.ON_END) { cs.grunt = true; playCamelGrunt(); }
}

// ---------------------------------------------------------------------
//  Hooking all of this into the game (js/level.js and js/game.js call these)
// ---------------------------------------------------------------------
Object.assign(THEMES.gibraltar, {
  letters: 'LJV',                    // the extra map letters this place understands
  mark: gibMark,                     // reading one of them
  setup: setupGibraltar,             // after the whole map is read
  before: updateGibBefore,           // every frame, before the guinea pig moves
  after: updateGibAfter,             // ...and after it has moved (true = it got hurt)
  drawBack: drawGibBack,             // drawn behind the tiles
  drawFront: drawGibFront,           // drawn over the tiles and enemies
  goalScene: {                       // the ending: off on a camel
    TOTAL: GIB.CAMEL.TOTAL, BANNER_AT: GIB.CAMEL.LEAVE + 0.8, MSG: 'Off to the Sahara by camel!',
    update: updateCamelScene, drawPig: drawPigToCamel,
  },
});
