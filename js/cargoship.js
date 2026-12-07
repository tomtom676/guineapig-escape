'use strict';
// =====================================================================
//  cargoship.js – level 6: on board a big container ship, crossing the
//  Atlantic from Dakar to the tropics (extra letters in maps/level6.js):
//    #  above the deck: stacked shipping containers (2 tiles tall each,
//       counted up from the deck, about 4 tiles long)
//    N  a container you can walk through (open at its ends): it's hidden
//       inside. Put N's where the bottom row of a container would be and
//       # above them (that's its roof). The start container is one too.
//    I  a refrigerated container ("reefer"): solid like #, but its roof is
//       frozen – the guinea pig slides on it like on ice.
//    R  a barrel lying on the deck: when the ship rolls it rolls down the
//       slope – rolling into you = "Ouch!", but you can jump on it and ride.
//    V  a ventilation fan on the deck (1 tile tall): land on it and the air
//       blows you up high.
//    F  a giant shark: now and then its fin comes through the water and it
//       leaps right over the ship here (right to left, 12 tiles) –
//       don't touch it from the side, but landing on it bounces you up.
//    O  a big wave splashing over the deck now and then (it soaks you).
//  An empty column in the bottom rows is an open cargo hatch – fall in and
//  it's over. The SHIP ROCKS gently all the time, to and fro: the guinea pig
//  slides a little down the slope (a container in the way holds it) and the
//  barrels roll back and forth.
//  As you go it gets to evening and a STORM is seen far away on the horizon,
//  coming nearer; then it hits (the ship rocks much harder, gusts of wind push
//  the guinea pig back, heavy rain, lightning, spray, big swells) and goes on
//  almost to the end, into the night – it clears just before the tropical coast.
//  At the start the guinea pig climbs out of the orange container it came
//  in from Dakar; at the end (G) it jumps into a net full of bananas that a
//  harbour crane lifts ashore.
// =====================================================================

const CSH = {
  ROCK_TIME: 8,          // the ship rocks to and fro all the time: once there and back in this many seconds...
  STORM_ROCK_TIME: 4.2,  // ...faster in the storm
  STORM_ROCK: 2.2,       // ...and much harder
  STORM_SEEN: 0.2,       // the storm is seen far away on the horizon this much of the level before it comes
  WIND: 70,              // in the storm, gusts of wind push the guinea pig back (pixels/s at the strongest)
  FLASH_EVERY: 3.1,      // lightning about this often in the storm (s)
  WASH_LIFE: 2.8,        // a wave pouring over the rail floods the deck for this long (s)...
  WASH_REACH: 6,         // ...spreading up to this many tiles each way (containers and hatches stop it)
  WASH_PUSH: 100,        // ...and the water pushes the guinea pig away this hard at first (pixels/s; it runs 260)
  WASH_EVERY: 4.5,       // in the storm extra rows of waves wash over the deck about this often (s)
  WASH_ROW: 4,           // waves come in a row: this many, one after another...
  WASH_GAP: 0.45,        // ...this long apart (s)...
  WASH_STEP: 4,          // ...each this many tiles further along the ship (from the bow towards the stern, right to left)
  SLIDE: 35,             // how fast the guinea pig slides down the slope at the steepest (pixels/s; it runs 260)
  SLIDE_AIR: 15,         // ...and in the air
  ICE_SLIDE: 2.2,        // ...that much more on ice
  TILT_ANGLE: 0.04,      // how much the sea seems to tilt at the steepest (radians)
  STORM: [0.42, 0.9],    // which part of the level (0 = start .. 1 = end) has the storm (almost to the end)
  BARREL_R: 15,          // barrel size (radius, pixels)
  BARREL_SPEED: 130,     // how fast barrels roll down the slope (at the steepest)
  ICE_GRIP: 0.12,        // on a frozen reefer roof it only grips this much
  VENT_BOUNCE: 790,      // how hard a ventilation fan blows you up (a normal jump is 640)
  SHARK_EVERY: 7.5,      // a giant shark leaps over the ship at each F every this many seconds...
  SHARK_WARN: 1.4,       // ...its fin is seen coming through the water this long before...
  SHARK_TIME: 2.0,       // ...the leap takes this long...
  SHARK_SPAN: 12,        // ...this many tiles across (from right to left)...
  SHARK_HEIGHT: 5.2,     // ...and this many tiles high
  SHARK_LEN: 200,        // how long the shark is (pixels; the guinea pig is 42)
  SHARK_BOUNCE: 820,     // landing on its back bounces you up this hard
  NET: { WALK_END: 0.6, HOP_END: 1.05, LIFT: 1.5, UP_END: 2.9, AWAY_END: 4.8, TOTAL: 5.8 },   // the ending
};

// ---------------------------------------------------------------------
//  Reading the map
// ---------------------------------------------------------------------
function cshData(level) {
  return level.csh || (level.csh = { barrels: [], vents: [], ventTiles: new Set(), sharks: [], waves: [], washes: [], washQueue: [],
    ice: new Set(), tunnel: new Set(), bits: [], t: 0, started: false, rock: 0, rockA: 0 });
}
function cshMark(level, ch, tx, ty) {
  const d = cshData(level), cx = (tx + 0.5) * TILE, key = tx + ',' + ty;
  if (ch === 'N') { d.tunnel.add(key); return '.'; }
  if (ch === 'I') { d.ice.add(key); return '#'; }
  if (ch === 'R') { d.barrels.push({ kind: 'barrel', cx, ground: (ty + 1) * TILE, v: 0, roll: tx, w: CSH.BARREL_R * 2, h: 10 }); return '.'; }
  if (ch === 'V') { d.ventTiles.add(key); d.vents.push({ x: cx, top: ty * TILE, ground: (ty + 1) * TILE, puff: 0 }); return '-'; }
  if (ch === 'F') { d.sharks.push({ x: cx, base: (ty + 1) * TILE, ph: d.sharks.length * 2.9 }); return '.'; }
  if (ch === 'O') { d.waves.push({ x: cx, ground: (ty + 1) * TILE, ph: d.waves.length * 2.6 }); return '.'; }
  return '.';
}
function cshSetup(level) {
  const d = cshData(level);
  const st = level.start;                                            // the container it starts in is the orange one from Dakar
  if (st && (d.tunnel.has((st.tx - 1) + ',' + st.ty) || d.tunnel.has((st.tx + 1) + ',' + st.ty))) d.tunnel.add(st.tx + ',' + st.ty);   // (the P is inside it)
  for (const b of d.barrels) placeBarrel(b);
}
function placeBarrel(b) { b.x = b.cx - CSH.BARREL_R; b.y = b.ground - CSH.BARREL_R * 2; }

// how far along the voyage we are (0..1) – evening, storm and night come with it
function cshK(lv) { return typeof sunsetProgress === 'function' ? sunsetProgress(lv) : 0; }
function cshStorm(k) {
  const [a, b] = CSH.STORM;
  return clamp(Math.min((k - a) / 0.05, (b - k) / 0.05), 0, 1);
}
function cshNight(k) { return clamp((k - CSH.STORM[1] + 0.02) / 0.08, 0, 1); }
// the storm coming: 0 nothing to see .. 1 it's right ahead (seen far away on the horizon first)
function cshApproach(k) { return clamp((k - CSH.STORM[0] + CSH.STORM_SEEN) / CSH.STORM_SEEN, 0, 1) * (k < CSH.STORM[1] ? 1 : 0); }
// wind gusts in the storm (0..1): they push the guinea pig back
function cshGust(d, storm) { return storm * Math.max(0, Math.sin(d.t * 0.8)) ** 2; }

// the ship rocking: a = -1 (leaning left as far as it goes) .. 1 (right); more than 1 in the storm
function cshTilt(d) { return { a: d.rockA }; }
// how much the sea and the sky seem to tilt (radians)
function cshTiltAngle(lv) { return lv.csh ? lv.csh.rockA * CSH.TILT_ANGLE : 0; }

// ---------------------------------------------------------------------
//  Sounds
// ---------------------------------------------------------------------
const playCreak = () => { gibTone(75, 58, 1.0, 'sawtooth', 0.04); gibTone(140, 120, 0.6, 'triangle', 0.025, 0.3); };
const playBarrelRoll = () => gibTone(95, 80, 0.16, 'triangle', 0.12);
const playVent = () => { gibTone(240, 900, 0.32, 'sawtooth', 0.07); gibSplash(); };
const playThunder = () => { gibTone(70, 30, 1.8, 'sawtooth', 0.3); gibTone(50, 25, 1.4, 'square', 0.14, 0.15); gibSplash(); };

// ---------------------------------------------------------------------
//  Update – before the guinea pig moves
// ---------------------------------------------------------------------
function cshBefore(lv, p, dt) {
  const d = lv.csh;
  if (!d) return;
  d.t += dt; d.dt = dt;
  if (!d.started) { d.started = true; d.hornAt = 0.6; }
  if (d.hornAt !== undefined && d.t >= d.hornAt) { d.hornAt = undefined; playShipHorn(); }
  const k = cshK(lv), storm = cshStorm(k);
  // the ship rocks gently to and fro all the time (harder and faster in the storm)
  d.rock += dt * Math.PI * 2 / (CSH.ROCK_TIME + (CSH.STORM_ROCK_TIME - CSH.ROCK_TIME) * storm);
  const s = Math.sin(d.rock);
  d.rockA = s * (1 + (CSH.STORM_ROCK - 1) * storm);
  const tilt = cshTilt(d);
  if (Math.abs(s) > 0.97 && !d.creaked) { d.creaked = true; if (game.state === 'play') playCreak(); }   // creaking as it leans over
  if (Math.abs(s) < 0.5) d.creaked = false;
  // ice: on a frozen reefer roof it hardly grips
  const col = Math.floor((p.x + p.w / 2) / TILE), row = Math.floor((p.y + p.h + 1) / TILE);
  const onIce = p.onGround && !p.riding && d.ice.has(col + ',' + row);
  p.grip = onIce ? CSH.ICE_GRIP : 1;
  if (p.shakeOff > 0) p.shakeOff = Math.max(0, p.shakeOff - dt);
  for (const b of d.bits) { b.t += dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  d.bits = d.bits.filter(b => b.t < b.life);
  // barrels roll down the slope, stopping at containers, hatches and each other
  const R = CSH.BARREL_R;
  for (const b of d.barrels) {
    const ox = b.x;
    const target = Math.abs(tilt.a) > 0.25 ? tilt.a * CSH.BARREL_SPEED : 0;   // (on an almost level deck it stops)
    if (target) b.v += clamp(target - b.v, -220 * dt, 220 * dt);
    else b.v -= clamp(b.v, -260 * dt, 260 * dt);
    if (b.v) {
      const nx = b.cx + b.v * dt, front = nx + Math.sign(b.v) * R, ftx = Math.floor(front / TILE), gr = Math.round(b.ground / TILE);
      const wall = tileAt(lv, ftx, gr - 1) === '#' || d.tunnel.has(ftx + ',' + (gr - 1)), hole = tileAt(lv, ftx, gr) !== '#';
      const bump = d.barrels.some(o => o !== b && o.ground === b.ground && Math.abs(o.cx - nx) < 2 * R && Math.sign(o.cx - b.cx) === Math.sign(b.v));
      if (wall || hole || bump) { if (Math.abs(b.v) > 80) playBarrelRoll(); b.v = 0; }
      else b.cx = nx;
    }
    b.roll += (b.cx - (ox + R)) / R;
    if (Math.abs(b.v) > 60) { b.rumble = (b.rumble || 0) - dt; if (b.rumble <= 0) { b.rumble = 0.35; if (Math.abs(p.x - b.cx) < VIEW_W * 0.6) playBarrelRoll(); } }
    const oy = b.y;
    placeBarrel(b);
    b.dy = b.y - oy;
    if (p.riding === b) { moveX(p, lv, b.x - ox); p.y = b.y - p.h; }
  }
  for (const v of d.vents) v.puff = Math.max(0, v.puff - dt * 2);
  for (const s of d.sharks) {                                        // the shark bursting out of the sea, and diving back in: splash!
    const st = sharkNow(s, d.t), ph = st ? st.phase : null, near = Math.abs(p.x - s.x) < VIEW_W;
    if (ph === 'leap' && s.was !== 'leap') { dryBits(d, s.x + CSH.SHARK_SPAN * TILE / 2, s.base, 30, 1.4); if (near) { gibSplash(); playWave(); } }
    if (ph !== 'leap' && s.was === 'leap') { dryBits(d, s.x - CSH.SHARK_SPAN * TILE / 2, s.base, 30, 1.4); if (near) { gibSplash(); playWave(); } }
    s.was = ph;
  }
  // the slope: the guinea pig slides down it (a container in the way holds it)
  if (game.state === 'play') {
    const push = (p.onGround ? CSH.SLIDE : CSH.SLIDE_AIR) * (onIce ? CSH.ICE_SLIDE : 1);
    moveX(p, lv, tilt.a * push * dt);
    const gust = cshGust(d, storm);                                  // storm wind blowing it back (a container ahead shelters it)
    if (gust > 0.05) moveX(p, lv, -CSH.WIND * gust * (p.onGround ? 1 : 1.3) * dt);
  }
  const gust = cshGust(d, storm);
  if (gust > 0.3 && !d.gusting) { d.gusting = true; if (typeof sahWind === 'function') sahWind(3.2); }
  if (gust < 0.1) d.gusting = false;
  const ap = cshApproach(k);                                         // far-away thunder as the storm comes
  if (ap > 0.15 && storm < 0.5 && wrapX(d.t, 2.3) < dt && Math.random() < 0.5) gibTone(55, 35, 1.4, 'sawtooth', 0.04 + 0.08 * ap);
  // waves splashing over the deck soak it
  for (const w of d.waves) {
    const st = waveNow(w, d.t);
    if (st.state === 'splash' && !w.played) { w.played = true; if (Math.abs(p.x - w.x) < VIEW_W) playWave(); dryBits(d, w.x, w.ground, 14, 1); washRow(lv, d, w.x); }
    if (st.state !== 'splash') w.played = false;
    if (st.state === 'splash' && Math.abs(p.x + p.w / 2 - w.x) < DKR.WAVE_REACH && p.y + p.h > w.ground - 100) { p.soaked = true; p.dryT = 0.5; }
  }
  // in the storm, big waves keep pouring over the rail somewhere ahead and flooding the deck
  if (storm > 0.5) {
    d.washT = (d.washT === undefined ? 1 : d.washT) - dt;
    if (d.washT <= 0) {
      d.washT = CSH.WASH_EVERY * (0.7 + Math.random() * 0.6);
      washRow(lv, d, cam.x + VIEW_W * (0.75 + Math.random() * 0.2));    // a row of waves starting ahead, rolling back along the deck
    }
  }
  for (const q of d.washQueue) if (d.t >= q.at) { addWash(lv, d, q.x); if (Math.abs(p.x - q.x) < VIEW_W) playWave(); }   // the next wave of a row
  d.washQueue = d.washQueue.filter(q => d.t < q.at);
  for (const w of d.washes) w.t += dt;
  d.washes = d.washes.filter(w => w.t < CSH.WASH_LIFE);
  for (const w of d.washes) {                                        // the flood pushes the guinea pig away (it can still run against it)
    const hw = washHalf(w), cx = p.x + p.w / 2, k = 1 - w.t / CSH.WASH_LIFE;
    if (w.t < 0.25 || Math.abs(p.y + p.h - w.ground) > 3 || p.riding) continue;
    if (cx < w.l || cx > w.r || Math.abs(cx - w.x) > hw) continue;
    moveX(p, lv, Math.sign(cx - w.x || 1) * CSH.WASH_PUSH * k * k * (1 + 0.4 * storm) * dt);   // (strong at first, then it drains away)
    p.soaked = true; p.dryT = 0.5;
    if (Math.random() < 0.3) dryBits(d, cx, w.ground - 2, 1, 0.3);
  }
  if (storm > 0.3 && !p.soaked && !underCover(lv, p)) { p.soaked = true; p.dryT = 0.5; }   // (the rain gets it wet too)
  if (p.soaked) {
    p.dryT -= dt;
    if (Math.random() < 0.4) dryBits(d, p.x + p.w / 2 + (Math.random() - 0.5) * p.w * 0.6, p.y + p.h - 4, 1, 0.05);
    if (p.dryT <= 0 && p.onGround && storm < 0.3) {
      p.soaked = false; p.shakeOff = DKR.SHAKE;
      dryBits(d, p.x + p.w / 2, p.y + p.h / 2, 28, 1); playDryShake();
    }
  }
  // lightning in the storm
  if (storm > 0.6) {
    const f = wrapX(d.t, CSH.FLASH_EVERY);
    if (f < 0.05 && !d.flashed) { d.flashed = true; playThunder(); }
    if (f > 1) d.flashed = false;
  }
}
// A wave pouring over the rail at x: the water floods the deck there and spreads both ways – until a
// container stops it, or it pours down into an open hatch.
// waves come in a row: the first at x now, the next ones one after another further back along the ship
// (where a container stands or a hatch is open, that wave lands on the next bit of open deck instead)
function washRow(lv, d, x) {
  const row = lv.h - 3, open = c => tileAt(lv, c, row) !== '#' && !d.tunnel.has(c + ',' + row) && tileAt(lv, c, row + 1) === '#';
  let cx = x, n = 0;
  while (n < CSH.WASH_ROW && cx > x - CSH.WASH_ROW * CSH.WASH_STEP * TILE * 2 && cx > 0) {
    if (open(Math.floor(cx / TILE))) { addWashSoon(d, cx, n * CSH.WASH_GAP); n++; cx -= CSH.WASH_STEP * TILE; }
    else cx -= TILE;
  }
}
function addWashSoon(d, x, delay) { d.washQueue.push({ x, at: d.t + delay }); }
function addWash(lv, d, x) {
  const ground = (lv.h - 2) * TILE, col = Math.floor(x / TILE), row = lv.h - 3;
  const stop = c => tileAt(lv, c, row) === '#' || d.tunnel.has(c + ',' + row) || tileAt(lv, c, row + 1) !== '#';
  if (stop(col)) return;                                             // (no wave over a container or into an open hatch here)
  let l = col, r = col;
  while (l > col - CSH.WASH_REACH && !stop(l - 1)) l--;
  while (r < col + CSH.WASH_REACH && !stop(r + 1)) r++;
  d.washes.push({ x, ground, t: 0, l: l * TILE, r: (r + 1) * TILE,
    holeL: tileAt(lv, l - 1, row + 1) !== '#', holeR: tileAt(lv, r + 1, row + 1) !== '#' });   // (water pours into a hatch at that end)
}
// how far the flood has spread from where it came over (pixels)
function washHalf(w) { const k = Math.min(1, w.t / (CSH.WASH_LIFE * 0.45)); return 20 + CSH.WASH_REACH * TILE * (1 - (1 - k) * (1 - k)); }
function drawWash(w) {
  const k = w.t / CSH.WASH_LIFE, g = w.ground, t = game.time;
  // the wave coming over the rail: a thick curtain of green water and foam falling onto the deck
  if (w.t < 0.7) {
    const a = Math.min(1, w.t / 0.12) * (1 - Math.max(0, (w.t - 0.35) / 0.35)), top = g - 70 - 30 * Math.sin(Math.min(1, w.t / 0.3) * Math.PI / 2);
    ctx.fillStyle = 'rgba(60,140,165,' + 0.75 * a + ')';
    ctx.beginPath(); ctx.moveTo(w.x - 70, g); ctx.quadraticCurveTo(w.x - 60, top, w.x, top - 10); ctx.quadraticCurveTo(w.x + 60, top, w.x + 70, g); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,' + 0.85 * a + ')';
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.arc(w.x + i * 15, top + Math.abs(i) * 6 + Math.sin(t * 20 + i) * 3, 9 - Math.abs(i), 0, Math.PI * 2); ctx.fill(); }
  }
  if (w.t < 0.15) return;
  // the flood rushing along the deck, getting shallower as it drains away
  const hw = washHalf(w), x0 = Math.max(w.l, w.x - hw), x1 = Math.min(w.r, w.x + hw), a = 1 - k * 0.7;
  const depth = 26 * (1 - k) ** 1.3 + 3;
  const surf = x => g - depth * (0.75 + 0.25 * Math.cos(Math.min(1, Math.abs(x - w.x) / Math.max(20, hw)) * Math.PI / 2)) + Math.sin(x * 0.07 - t * 9 * Math.sign(x - w.x)) * 3 * (1 - k);
  const body = ctx.createLinearGradient(0, g - depth - 4, 0, g + 2);
  body.addColorStop(0, 'rgba(90,175,200,' + 0.9 * a + ')'); body.addColorStop(1, 'rgba(25,90,120,' + 0.9 * a + ')');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(x0, g + 2);
  for (let x = x0; x <= x1; x += 6) ctx.lineTo(x, surf(x));
  ctx.lineTo(x1, surf(x1)); ctx.lineTo(x1, g + 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,' + 0.85 * a + ')'; ctx.lineWidth = 2.5;   // a white frothy edge along the top
  ctx.beginPath(); for (let x = x0; x <= x1; x += 6) (x === x0 ? ctx.moveTo(x, surf(x)) : ctx.lineTo(x, surf(x))); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,' + 0.55 * a + ')';              // streaks of foam rushing outwards
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1, dist = wrapX(i * 37 + t * 160, Math.max(30, hw)), fx = w.x + side * dist;
    if (fx < x0 || fx > x1) continue;
    ctx.fillRect(fx - 6, g - depth * 0.45 - (i % 3) * 4, 12, 2);
  }
  for (const [fx, side] of [[x0, -1], [x1, 1]]) {                    // a curling wall of foam at the rushing fronts
    if ((side < 0 && x0 <= w.l + 1) || (side > 0 && x1 >= w.r - 1)) continue;   // (stopped at a container or a hatch)
    for (let j = 0; j < 4; j++) circle(fx - side * j * 7, g - depth * (0.9 - j * 0.15), 8 - j * 1.5, 'rgba(255,255,255,' + 0.85 * a + ')');
  }
  for (const [stopX, side] of [[w.l, -1], [w.r, 1]]) {               // splashing up against a container
    const atEnd = side < 0 ? x0 <= w.l + 1 : x1 >= w.r - 1;
    if (!atEnd || (side < 0 ? w.holeL : w.holeR)) continue;
    for (let j = 0; j < 4; j++) circle(stopX - side * (4 + j * 5), g - depth - 6 - Math.abs(Math.sin(t * 8 + j)) * 14 * (1 - k), 5 - j, 'rgba(255,255,255,' + 0.8 * a + ')');
  }
  for (const [hole, ex, side] of [[w.holeL, w.l, -1], [w.holeR, w.r, 1]]) {   // pouring down into an open hatch
    if (!hole || (side < 0 ? x0 > w.l + 1 : x1 < w.r - 1)) continue;
    const fx = side < 0 ? ex - 12 : ex, fall = ctx.createLinearGradient(0, g - depth, 0, g + 64);
    fall.addColorStop(0, 'rgba(90,175,200,' + 0.85 * a + ')'); fall.addColorStop(1, 'rgba(90,175,200,0)');
    ctx.fillStyle = fall; ctx.fillRect(fx, g - depth, 12, depth + 64);
    ctx.fillStyle = 'rgba(255,255,255,' + 0.6 * a + ')';
    for (let j = 0; j < 4; j++) ctx.fillRect(fx + 2 + (j % 2) * 5, g + wrapX(t * 160 + j * 17, 60), 2, 8);
  }
}

// is the guinea pig inside a container (out of the rain)?
function underCover(lv, p) { return lv.csh.tunnel.has(Math.floor((p.x + p.w / 2) / TILE) + ',' + Math.floor((p.y + p.h - 2) / TILE)); }

// ---------------------------------------------------------------------
//  Update – after the guinea pig has moved. Returns true if it got hurt.
// ---------------------------------------------------------------------
function cshAfter(lv, p, wasRiding) {
  const d = lv.csh;
  if (!d) return false;
  if (p.vy >= 0) p.springy = false;
  p.hidden = underCover(lv, p);                                      // inside a container: no shadow peeking out under it
  const R = CSH.BARREL_R;
  for (const pl of d.barrels) {                                      // standing on a barrel
    const over = p.x < pl.x + pl.w && p.x + p.w > pl.x;
    if (over && p.vy >= 0 && p.prevY + p.h <= pl.y + 10 + Math.max(0, -(pl.dy || 0)) && p.y + p.h >= pl.y - 1) {
      if (wasRiding !== pl) playVacuumLand();
      p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.riding = pl;
    }
  }
  for (const b of d.barrels) {                                       // bumping into a barrel
    if (p.riding === b) continue;
    const body = { x: b.cx - R + 3, y: b.ground - 2 * R + 6, w: 2 * R - 6, h: 2 * R - 6 };
    if (!overlaps(p, body)) continue;
    if (Math.abs(b.v) > 50) return 'hit';                            // a rolling barrel: ouch!
    moveX(p, lv, (p.x + p.w / 2 < b.cx ? body.x - (p.x + p.w) : body.x + body.w - p.x));   // a still one is in the way
  }
  for (const s of d.sharks) {                                        // the shark: land on its back = boing, touch it = ouch
    const st = sharkNow(s, d.t);
    if (!st || st.phase !== 'leap' || st.bounced || p.hidden) continue;   // (hiding in a container it's safe from the shark)
    for (const c of sharkBody(st)) {
      if (c.y > s.base - 14) continue;                               // (not while it's still down by the water)
      const nx = clamp(c.x, p.x, p.x + p.w), ny = clamp(c.y, p.y, p.y + p.h);
      if ((nx - c.x) ** 2 + (ny - c.y) ** 2 > c.r * c.r) continue;
      if (p.vy > 0 && p.prevY + p.h <= c.y - c.r * 0.4) {
        p.vy = -CSH.SHARK_BOUNCE; p.springy = true; p.onGround = false; s.bouncedAt = s.cycle;
        playBoing();
        break;
      }
      return 'bite';
    }
  }
  if (p.onGround && !p.riding) {                                     // a ventilation fan blows it up high
    const ty = Math.floor((p.y + p.h + 1) / TILE), col = Math.floor((p.x + p.w / 2) / TILE);
    if (d.ventTiles.has(col + ',' + ty)) {
      p.vy = -CSH.VENT_BOUNCE; p.onGround = false; p.springy = true;
      const v = d.vents.find(q => Math.abs(q.x - (col + 0.5) * TILE) < 2 && q.top === ty * TILE);
      if (v) v.puff = 1;
      playVent();
    }
  }
  return false;
}
// The giant shark at an F: first its fin is seen coming through the water ('warn'), then it
// leaps right over the ship from right to left ('leap') and dives back in. null = it's away.
function sharkNow(s, t) {
  const u = wrapX(t + s.ph, CSH.SHARK_EVERY);
  s.cycle = Math.floor((t + s.ph) / CSH.SHARK_EVERY);
  if (u < CSH.SHARK_WARN) return { phase: 'warn', k: u / CSH.SHARK_WARN };
  const k = (u - CSH.SHARK_WARN) / CSH.SHARK_TIME;
  if (k > 1) return null;
  const span = CSH.SHARK_SPAN * TILE, H = CSH.SHARK_HEIGHT * TILE;
  const dx = -span, dy = -Math.PI * Math.cos(Math.PI * k) * H;       // which way it's flying (for its tilt)
  return { phase: 'leap', k, x: s.x + span / 2 - k * span, y: s.base - 10 - Math.sin(Math.PI * k) * H, ang: Math.atan2(dy, -dx), bounced: s.bouncedAt === s.cycle };
}
// its body as a few circles along its length (for touching it)
// (it's drawn facing left and tilted by ang: a point lx along its body is at x - lx·cos, y + lx·sin)
function sharkBody(st) {
  const L = CSH.SHARK_LEN, c = Math.cos(st.ang), sn = Math.sin(st.ang);
  return [[0.4, 13], [0.2, 19], [0, 21], [-0.2, 18], [-0.38, 12]].map(([f, r]) => ({ x: st.x - f * L * c, y: st.y + f * L * sn, r: r * L / 150 }));
}

// ---------------------------------------------------------------------
//  Colours of the voyage: day, evening, storm, night
// ---------------------------------------------------------------------
const CSH_SKY = [   // [k, sky top, sky bottom, sea top, sea bottom]
  [0.00, '#5fa8e0', '#cfeaf7', '#2b7bb0', '#4fa3cf'],
  [0.28, '#5a8fd0', '#f5d9a8', '#2b6f9f', '#4f93bf'],
  [0.40, '#3d4f8f', '#f09a5a', '#2a5a86', '#b5785a'],
  [0.46, '#3a434d', '#69737d', '#2a3d4a', '#3e5563'],
  [0.66, '#2c333c', '#545e68', '#22313c', '#304555'],
  [0.86, '#1e242d', '#3c444f', '#182530', '#25394a'],   // (the storm goes on into the night)
  [0.95, '#0d1530', '#2a3a66', '#0f2238', '#1b3554'],
  [1.00, '#0b1229', '#22325c', '#0d1e33', '#183050'],
];
function cshSky(k) {
  let i = 0;
  while (i < CSH_SKY.length - 2 && k > CSH_SKY[i + 1][0]) i++;
  const a = CSH_SKY[i], b = CSH_SKY[i + 1], f = clamp((k - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3, 4].map(j => mixColor(a[j], b[j], f));
}

function drawCargoBackground(lv) {
  const k = cshK(lv), [top, bot, seaTop, seaBot] = cshSky(k), storm = cshStorm(k), night = cshNight(k);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, top); sky.addColorStop(0.7, bot); sky.addColorStop(1, bot);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (night > 0) for (let i = 0; i < 60; i++) {                      // stars
    ctx.fillStyle = 'rgba(255,255,240,' + (night * (0.4 + 0.6 * Math.abs(Math.sin(game.time * 1.3 + i * 7)))) + ')';
    ctx.fillRect((i * 173 + 40) % VIEW_W, (i * 59) % 260, i % 5 ? 1.5 : 2.5, i % 5 ? 1.5 : 2.5);
  }
  if (k < 0.45) {                                                    // the sun, going down
    const sy = 90 + 260 * clamp(k / 0.42, 0, 1), a = 1 - storm;
    const glow = ctx.createRadialGradient(760, sy, 10, 760, sy, 170);
    glow.addColorStop(0, 'rgba(255,230,160,' + 0.8 * a + ')'); glow.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(760, sy, 170, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a; circle(760, sy, 34, mixColor('#fff1b8', '#ff8a4a', clamp(k / 0.42, 0, 1))); ctx.globalAlpha = 1;
  }
  if (night > 0) {                                                   // the moon
    ctx.globalAlpha = night; circle(200, 90, 26, '#f4f1dc'); circle(212, 82, 24, top); ctx.globalAlpha = 1;
  }
  // clouds: white puffs by day, heavy and dark in the storm
  for (let i = 0; i < 6; i++) {
    const cx = wrapX(i * 230 - cam.x * 0.08 - game.time * 6, VIEW_W + 300) - 150, cy = 60 + (i % 3) * 38;
    const col = storm > 0 ? 'rgba(50,56,64,' + (0.85 * storm) + ')' : 'rgba(255,255,255,' + (0.7 * (1 - night) * (1 - k) * (1 - cshApproach(k))) + ')';
    for (const [dx, dy, r] of [[0, 0, 30], [28, -10, 26], [56, 0, 30], [26, 8, 28]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r * (1 + storm * 0.6), 0, Math.PI * 2); ctx.fill(); }
  }
  // the sea, tilting as the ship rolls
  const ground = floorScreenY(lv), horizon = ground - 150;
  ctx.save();
  ctx.translate(VIEW_W / 2, horizon); ctx.rotate(cshTiltAngle(lv));
  const ap = cshApproach(k);
  if (ap > 0 && storm < 1) drawDistantStorm(ap * (1 - storm));
  const sea = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sea.addColorStop(0, seaTop); sea.addColorStop(1, seaBot);
  ctx.fillStyle = sea; ctx.fillRect(-VIEW_W, 0, VIEW_W * 2, VIEW_H);
  if (storm > 0) {                                                   // big rolling swells in the storm
    for (let row = 0; row < 4; row++) {
      const y0 = 10 + row * 34, amp = (6 + row * 4) * storm, sp = game.time * (1.2 + row * 0.3);
      ctx.fillStyle = 'rgba(15,28,38,' + 0.35 * storm + ')';
      ctx.beginPath(); ctx.moveTo(-VIEW_W, y0 + 30);
      for (let x = -VIEW_W; x <= VIEW_W; x += 20) ctx.lineTo(x, y0 - Math.abs(Math.sin(x * 0.012 + sp + row)) * amp);
      ctx.lineTo(VIEW_W, y0 + 30); ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.55 * storm) + ')';   // white caps (lots in the storm)
  for (let i = 0; i < 40 + storm * 40; i++) {
    const wx = wrapX(i * 97 - cam.x * 0.3 + game.time * (20 + storm * 110), VIEW_W * 2) - VIEW_W, wy = 6 + (i * 37) % 150;
    ctx.fillRect(wx, wy, 8 + (i % 4) * 5 + storm * 18, 2 + storm * 1.5);
  }
  if (night > 0 || k < 0.4) {                                        // the moon's (or the sun's) path on the water
    ctx.fillStyle = night > 0 ? 'rgba(244,241,220,' + 0.35 * night + ')' : 'rgba(255,230,160,' + 0.4 * (1 - k / 0.4) + ')';
    for (let i = 0; i < 12; i++) ctx.fillRect((night > 0 ? -280 : 280) - 20 + Math.sin(game.time * 2 + i) * 10, 8 + i * 9, 40 - i * 2, 2);
  }
  const ships = cam.x * 0.15;                                        // a few other ships far away
  for (let i = -1; i < 3; i++) {
    const sx = i * 700 - wrapX(ships, 700) - VIEW_W / 2 + 200;
    ctx.fillStyle = mixColor('#4a5560', '#141c2c', night); ctx.fillRect(sx, -10, 90, 10); ctx.fillRect(sx + 66, -24, 16, 14);
    for (let c = 0; c < 4; c++) { ctx.fillStyle = mixColor(['#a33', '#357', '#3a6', '#b73'][c], '#1a2233', night); ctx.fillRect(sx + 6 + c * 14, -18, 12, 8); }
    if (night > 0) circle(sx + 74, -26, 2, '#fff6c8');
  }
  // at the end of the voyage the tropical coast appears: green hills, palms, little houses with lights
  const coast = clamp((k - 0.86) / 0.1, 0, 1);                       // (as the storm clears)
  if (coast > 0) {
    ctx.globalAlpha = coast;
    const cx0 = 600 - cam.x * 0.05 + 300 * (1 - coast) - VIEW_W / 2;
    ctx.fillStyle = mixColor('#3f7a46', '#14261c', night);
    ctx.beginPath(); ctx.moveTo(cx0 - 200, 1);
    for (let x = 0; x <= 900; x += 60) ctx.lineTo(cx0 - 200 + x, -18 - Math.sin(x * 0.012) * 22 - (x % 120 ? 0 : 8));
    ctx.lineTo(cx0 + 700, 1); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 9; i++) {                                    // little houses with lit windows
      const hx = cx0 - 120 + i * 70;
      ctx.fillStyle = mixColor(['#f2d16b', '#e58a6b', '#f4f1ea', '#7cc5c9'][i % 4], '#2a2a3a', night * 0.7); ctx.fillRect(hx, -14, 18, 12);
      if (night > 0) { ctx.fillStyle = 'rgba(255,220,130,' + night + ')'; ctx.fillRect(hx + 6, -10, 5, 4); }
    }
    for (let i = 0; i < 7; i++) {                                    // palms
      const px = cx0 - 160 + i * 110;
      ctx.strokeStyle = mixColor('#6b5236', '#1a1712', night); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, -10); ctx.quadraticCurveTo(px + 4, -30, px + 2, -44); ctx.stroke();
      ctx.strokeStyle = mixColor('#3f8a44', '#10241a', night); ctx.lineWidth = 3;
      ctx.beginPath(); for (const a of [-2.6, -2, -1.2, -0.5]) { ctx.moveTo(px + 2, -44); ctx.lineTo(px + 2 + Math.cos(a) * 14, -44 + Math.sin(a) * 6 + 6); } ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // the ship's railing along the side of the deck (behind the containers)
  const rail = mixColor('#e8e4da', '#5a6070', Math.max(night, storm * 0.5));
  ctx.fillStyle = rail;
  ctx.fillRect(0, ground - 34, VIEW_W, 3); ctx.fillRect(0, ground - 18, VIEW_W, 2);
  for (let x = -wrapX(cam.x, 48); x < VIEW_W; x += 48) ctx.fillRect(x, ground - 34, 3, 34);
  if (storm > 0) { ctx.fillStyle = 'rgba(30,36,44,' + 0.25 * storm + ')'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
}

// The storm far away ahead (to the right), seen before it comes: a dark wall of cloud on the
// horizon with grey curtains of rain under it and lightning flickering inside. a = 0..1 as it nears.
// (drawn in the tilted frame of the sea: the horizon is at y = 0)
function drawDistantStorm(a) {
  const x0 = VIEW_W * (0.8 - 0.8 * a) - VIEW_W / 2 + 60, h = 50 + 150 * a;   // it comes nearer: further left and taller
  const t = game.time, base = -h * 0.3, x1 = x0 + VIEW_W * 1.6;
  // grey curtains of rain hanging from it down to the sea
  for (let i = 0; i < 14; i++) {
    const rx = x0 + 20 + i * 52 + Math.sin(t * 0.4 + i * 1.3) * 10, w = 26 + (i % 3) * 14;
    const g = ctx.createLinearGradient(0, base, 0, 0);
    g.addColorStop(0, 'rgba(60,68,80,' + (0.55 + 0.3 * a) + ')'); g.addColorStop(1, 'rgba(60,68,80,' + 0.15 * a + ')');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(rx, base); ctx.lineTo(rx + w, base); ctx.lineTo(rx + w - 14, 0); ctx.lineTo(rx - 14, 0); ctx.closePath(); ctx.fill();
  }
  // the cloud bank: one dark silhouette with a lumpy top, tallest a little way in (like a thunderhead)
  const taper = x => { const k = clamp((x - x0) / 140, 0, 1); return k * k * (3 - 2 * k); };   // (its front edge slopes down softly)
  const top = x => base - taper(x) * (h * (0.45 + 0.55 * Math.exp(-(((x - x0 - 180) / 220) ** 2))) + Math.abs(Math.sin(x * 0.045)) * h * 0.12);
  const g = ctx.createLinearGradient(0, base - h, 0, base);
  g.addColorStop(0, 'rgb(' + (92 - 30 * a) + ',' + (98 - 30 * a) + ',' + (110 - 30 * a) + ')'); g.addColorStop(1, 'rgb(' + (40 - 10 * a) + ',' + (45 - 10 * a) + ',' + (54 - 10 * a) + ')');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x0, base);
  for (let x = x0; x <= x1; x += 14) ctx.lineTo(x, top(x));
  ctx.lineTo(x1, base); ctx.closePath(); ctx.fill();
  for (let x = x0 + 60; x < x1; x += 34) { ctx.beginPath(); ctx.arc(x, top(x) + 8, (16 + (x % 3) * 4) * taper(x), Math.PI, 0); ctx.fill(); }   // puffy edge
  // lightning flickering inside it, now and then a bolt down to the sea
  const flick = wrapX(t, 2.3) < 0.1 || wrapX(t + 0.8, 3.7) < 0.07;
  if (flick && a > 0.1) {
    const fx = x0 + 100 + (Math.floor(t / 2.3) * 137) % 360, fy = base - h * 0.5;
    const glow = ctx.createRadialGradient(fx, fy, 4, fx, fy, 90);
    glow.addColorStop(0, 'rgba(200,210,255,0.75)'); glow.addColorStop(1, 'rgba(200,210,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(fx - 90, fy - 90, 180, 180);
    if (wrapX(t, 2.3) < 0.1) {
      ctx.strokeStyle = 'rgba(235,240,255,0.95)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(fx, base);
      let yy = base, xx = fx;
      for (let s = 0; s < 4; s++) { xx += ((s * 31 + Math.round(fx)) % 24) - 12; yy -= base / 4; ctx.lineTo(xx, yy); }
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------------
//  Tiles: the steel deck, open hatches, stacked containers
// ---------------------------------------------------------------------
const CSH_BOX_COLS = ['#b5261e', '#2468a8', '#2e8b57', '#d9822b', '#16a085', '#7f8c8d', '#8e44ad', '#c0392b', '#3a7ca5'];
function cshKind(lv, tx, ty) {
  if (tx < 0 || tx >= lv.w || ty < 0) return null;                 // (outside the map counts as a wall – but not a container)
  const d = lv.csh, key = tx + ',' + ty;
  if (d.ice.has(key)) return 'ice';
  if (d.tunnel.has(key) || (tileAt(lv, tx, ty) === '#' && ty < lv.h - 2)) return 'box';
  return null;
}
// which container this tile belongs to: containers are 2 tiles tall (counted up from the deck) and about 4 long
function cshPiece(lv, tx, ty) {
  const deck = lv.h - 3, band = Math.floor((deck - ty) / 2), bTop = deck - band * 2 - 1, bBot = deck - band * 2;
  const kind = cshKind(lv, tx, ty);
  let l = tx, r = tx;
  while (cshKind(lv, l - 1, ty) === kind) l--;
  while (cshKind(lv, r + 1, ty) === kind) r++;
  const len = r - l + 1, n = Math.max(1, Math.floor(len / 4)), piece = Math.floor((tx - l) * n / len);
  return { kind, band, bTop, bBot, pl: l + Math.ceil(piece * len / n), pr: l + Math.ceil((piece + 1) * len / n) - 1, id: band * 7 + piece * 3 + l };
}
function drawCargoTile(lv, tx, ty, x, y) {
  const b = cshPiece(lv, tx, ty), d = lv.csh, has = (a, c) => cshKind(lv, a, c) === b.kind;
  const isTop = ty === b.bTop || !has(tx, ty - 1), isBot = ty === b.bBot || !has(tx, ty + 1);
  const isL = tx === b.pl, isR = tx === b.pr, ice = b.kind === 'ice';
  // the orange container from Dakar (the one it starts in)
  const st = lv.start, orange = st && st.ty >= b.bTop && st.ty <= b.bBot + 0 && st.tx >= b.pl && st.tx <= b.pr;
  const col = ice ? '#e9eef1' : orange ? '#e67e22' : CSH_BOX_COLS[b.id % CSH_BOX_COLS.length];
  ctx.fillStyle = col; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = ice ? 'rgba(90,110,130,0.18)' : 'rgba(0,0,0,0.16)';   // ribbed sides
  const y0 = isTop ? y + 6 : y, y1 = isBot ? y + TILE - 6 : y + TILE;
  for (let r = (isL ? 9 : 3); r < TILE - (isR ? 6 : 0); r += 7) ctx.fillRect(x + r, y0, 2.5, y1 - y0);
  if (isTop) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y, TILE, 3);
    if (ice) {                                                       // frost on the roof, and little icicles
      ctx.fillStyle = '#cfefff'; ctx.fillRect(x, y - 2, TILE, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(x + (tx * 7) % 24, y - 2, 6, 2);
      for (let i = 0; i < 3; i++) poly([[x + 4 + i * 11, y + 3], [x + 8 + i * 11, y + 3], [x + 6 + i * 11, y + 9 + (tx + i) % 3 * 3]], '#dff4ff');
      if (Math.sin(game.time * 3 + tx * 1.7) > 0.96) circle(x + 10 + (tx * 5) % 14, y, 2, '#ffffff');   // sparkle
    }
  }
  if (isBot) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y + TILE - 3, TILE, 3); }
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  if (isL) ctx.fillRect(x, y, 5, TILE);
  if (isR) ctx.fillRect(x + TILE - 5, y, 5, TILE);
  ctx.fillStyle = '#3a3f46';                                         // corner castings
  if (isL && isTop) ctx.fillRect(x, y, 6, 5);
  if (isR && isTop) ctx.fillRect(x + TILE - 6, y, 6, 5);
  if (isL && isBot) ctx.fillRect(x, y + TILE - 5, 6, 5);
  if (isR && isBot) ctx.fillRect(x + TILE - 6, y + TILE - 5, 6, 5);
  if (ice && isL && isBot) {                                         // the reefer's cooling unit, with its fan
    ctx.fillStyle = '#5b6670'; ctx.fillRect(x + 5, y + 4, 22, 22);
    circle(x + 16, y + 15, 8, '#2b3138');
    ctx.save(); ctx.translate(x + 16, y + 15); ctx.rotate(game.time * 12);
    ctx.fillStyle = '#9aa6b0'; ctx.fillRect(-7, -1.5, 14, 3); ctx.fillRect(-1.5, -7, 3, 14); ctx.restore();
  }
  if (d.tunnel.has(tx + ',' + ty)) {                                 // a walk-through container: dark doorway at an open end
    for (const s of [-1, 1]) {
      if (cshKind(lv, tx + s, ty) || tileAt(lv, tx + s, ty) === '#') continue;
      const g = ctx.createLinearGradient(s < 0 ? x : x + TILE, 0, s < 0 ? x + 14 : x + TILE - 14, 0);
      g.addColorStop(0, 'rgba(10,8,6,0.85)'); g.addColorStop(1, 'rgba(10,8,6,0)');
      ctx.fillStyle = g; ctx.fillRect(s < 0 ? x + 5 : x + TILE - 19, y + 3, 14, TILE - 6);
    }
  }
}
function drawDeckTile(lv, tx, ty, x, y) {
  const night = cshNight(cshK(lv));
  ctx.fillStyle = mixColor('#5d6a6f', '#3a4450', night * 0.6); ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, y + TILE - 1, TILE, 1); if (tx % 3 === 0) ctx.fillRect(x, y, 1, TILE);
  if (tileAt(lv, tx, ty - 1) !== '#' || cshKind(lv, tx, ty - 1)) {
    ctx.fillStyle = '#7d8a90'; ctx.fillRect(x, y, TILE, 4);
    ctx.fillStyle = '#e8c547'; ctx.fillRect(x, y + 6, TILE, 2);      // painted walkway line
    for (const s of [-1, 1]) if (isPit(lv, tx + s, ty)) {            // the raised edge of an open hatch, striped yellow and black
      const ex = s < 0 ? x : x + TILE - 8;
      ctx.fillStyle = '#2b2f36'; ctx.fillRect(ex, y - 8, 8, 12);
      ctx.fillStyle = '#e8c547'; for (let i = 0; i < 3; i++) ctx.fillRect(ex, y - 8 + i * 4, 8, 2);
    }
  }
}
function drawHatchTile(lv, tx, ty, x, y) {                          // an open cargo hatch: a deep dark hold
  const top = ty === lv.h - 2, g = ctx.createLinearGradient(0, y, 0, y + TILE);
  g.addColorStop(0, top ? '#1c2329' : '#0e1216'); g.addColorStop(1, top ? '#0e1216' : '#06080a');
  ctx.fillStyle = g; ctx.fillRect(x, y, TILE, TILE);
  if (top) {
    ctx.fillStyle = 'rgba(120,140,150,0.25)';                        // dim shapes of containers far down in the hold
    ctx.fillRect(x + 2, y + 18, TILE - 4, 14);
    ctx.fillStyle = '#2b2f36'; ctx.fillRect(x, y, TILE, 3);
  }
}
function cshTile(lv, t, tx, ty, x, y) {
  const d = lv.csh;
  if (!d) return;
  if (t === '#') { if (ty >= lv.h - 2) drawDeckTile(lv, tx, ty, x, y); else drawCargoTile(lv, tx, ty, x, y); return; }
  if (d.tunnel.has(tx + ',' + ty)) return;                           // (walk-through containers are drawn over the guinea pig)
  if (t === '-') {
    if (d.ventTiles.has(tx + ',' + ty)) return;                      // (fans are drawn as a whole)
    ctx.fillStyle = '#4a5560'; ctx.fillRect(x, y, TILE, 8);           // steel grating walkway
    ctx.fillStyle = '#6d7a85'; for (let i = 2; i < TILE; i += 5) ctx.fillRect(x + i, y + 1, 2, 6);
    ctx.fillStyle = '#e8c547'; ctx.fillRect(x, y, TILE, 2);
    return;
  }
  if (isPit(lv, tx, ty)) drawHatchTile(lv, tx, ty, x, y);
}

// ---------------------------------------------------------------------
//  Drawing the things on deck
// ---------------------------------------------------------------------
// behind the tiles: the ship's bridge at the start, the mast at the bow, fans
function cshDrawBack(lv) {
  const d = lv.csh;
  if (!d) return;
  const ground = (lv.h - 2) * TILE, night = cshNight(cshK(lv)), lit = night > 0.2;
  // the bridge (the tall white superstructure at the back of the ship)
  const bx = -40, bw = 340, btop = ground - 400;
  ctx.fillStyle = mixColor('#f1efe8', '#7a7e88', night * 0.7); ctx.fillRect(bx, btop, bw, ground - btop);
  ctx.fillStyle = mixColor('#d9d6cc', '#62666f', night * 0.7);
  for (let y = btop + 60; y < ground; y += 56) ctx.fillRect(bx, y, bw + 30, 6);   // decks with railings
  for (let y = btop + 70; y < ground - 40; y += 56) for (let x = bx + 20; x < bx + bw - 20; x += 34) {
    ctx.fillStyle = lit ? 'rgba(255,214,130,' + (0.5 + 0.5 * night) + ')' : '#2f4b63'; ctx.fillRect(x, y + 12, 20, 16);
  }
  ctx.fillStyle = '#2f4b63'; ctx.fillRect(bx - 20, btop, bw + 60, 30);   // the bridge windows across the top, with wings
  ctx.fillStyle = lit ? 'rgba(160,220,255,0.7)' : '#9fc4e0'; for (let x = bx - 14; x < bx + bw + 30; x += 22) ctx.fillRect(x, btop + 6, 16, 16);
  circle(bx - 18, btop + 15, 4, '#ff3b3b'); circle(bx + bw + 38, btop + 15, 4, '#3bff6a');   // red and green navigation lights
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(bx + 150, btop - 70, 6, 70);   // radar mast
  ctx.save(); ctx.translate(bx + 153, btop - 72); ctx.scale(Math.cos(game.time * 2), 1);
  ctx.fillStyle = '#d0d4d8'; ctx.fillRect(-26, -3, 52, 6); ctx.restore();
  ctx.fillStyle = '#c0392b'; ctx.fillRect(bx + 230, btop - 90, 60, 90);   // the funnel with a white band
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(bx + 230, btop - 60, 60, 14);
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(bx + 230, btop - 96, 60, 8);
  for (let i = 0; i < 4; i++) {                                      // smoke
    const k = (game.time * 0.3 + i / 4) % 1;
    ctx.fillStyle = 'rgba(110,110,115,' + (0.35 * (1 - k)) + ')';
    ctx.beginPath(); ctx.arc(bx + 260 - k * 80, btop - 104 - k * 70, 10 + k * 22, 0, Math.PI * 2); ctx.fill();
  }
  // the mast at the bow, with its light
  const mx = lv.w * TILE - 150;
  ctx.fillStyle = '#d6d2c6'; ctx.fillRect(mx - 4, ground - 300, 8, 300); ctx.fillRect(mx - 30, ground - 250, 60, 5);
  circle(mx, ground - 304, 5, lit ? '#fff6c8' : '#bfbfbf');
  for (const s of d.sharks) drawSharkFin(lv, s, d.t);                // a shark's fin coming through the water
  // ventilation fans (their tops are the springy part)
  for (const v of d.vents) {
    const x = v.x, top = v.top;
    ctx.fillStyle = '#7f8c8d'; ctx.fillRect(x - 9, top + 8, 18, v.ground - top - 8);
    ctx.fillStyle = '#95a5a6'; fillRound(x - 16, top, 32, 10, 4);
    ctx.fillStyle = '#2b2f36'; ctx.fillRect(x - 13, top + 3, 26, 3);
    ctx.fillStyle = '#e8c547'; ctx.fillRect(x - 9, v.ground - 8, 18, 3);
  }
}
// in front of the tiles: barrels, the shark, waves, steam and drops
function cshDrawFront(lv) {
  const d = lv.csh;
  if (!d) return;
  for (const v of d.vents) {                                         // air blowing out of the fans
    for (let i = 0; i < 3; i++) {
      const k = (game.time * 1.6 + i / 3) % 1, a = 0.25 * (1 - k) + 0.5 * v.puff;
      ctx.fillStyle = 'rgba(235,240,245,' + a + ')';
      ctx.beginPath(); ctx.ellipse(v.x + Math.sin(game.time * 3 + i) * 4, v.top - 6 - k * (30 + 60 * v.puff), 8 + k * 10, 4 + k * 4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const b of d.barrels) drawBarrel(b);
  for (const s of d.sharks) drawShark(s, d.t);
  for (const w of d.waves) drawWave(w, d.t);
  for (const w of d.washes) drawWash(w);
  for (const b of d.bits) {
    ctx.globalAlpha = Math.max(0, 1 - b.t / b.life);
    circle(b.x, b.y, b.r * 0.9, b.r > 2.5 ? '#5fb8d8' : '#bfe6f5');
  }
  ctx.globalAlpha = 1;
}
function drawBarrel(b) {
  const R = CSH.BARREL_R, cx = b.cx, cy = b.ground - R;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(cx, b.ground, R, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(b.roll);
  circle(0, 0, R, '#2468a8'); circle(0, 0, R - 4, '#2b78bd');         // a blue steel drum seen from its end
  ctx.strokeStyle = '#174d7c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, Math.PI * 2); ctx.stroke();
  circle(R - 8, 0, 2.5, '#d0d4d8'); circle(-R + 9, 2, 1.8, '#174d7c');   // the cap (so you can see it roll)
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-2, -R + 3, 4, 6);
  ctx.restore();
}
// the giant shark leaping over the deck (drawn facing left, tilted along its flight)
function drawShark(s, t) {
  const st = sharkNow(s, t);
  if (!st || st.phase !== 'leap') return;
  const L = CSH.SHARK_LEN, h = L / 2;
  ctx.save(); ctx.translate(st.x, st.y); ctx.scale(-1, 1); ctx.rotate(st.ang);
  const grey = '#5f7381', dark = '#4a5c69', belly = '#e3e9ec';
  poly([[-h * 0.78, -3], [-h * 1.2, -h * 0.48 + Math.sin(t * 14) * 4], [-h * 1.06, 0], [-h * 1.22, h * 0.36 - Math.sin(t * 14) * 4], [-h * 0.78, 5]], dark);   // tail, swishing
  poly([[-h * 0.05, -h * 0.26], [h * 0.12, -h * 0.68], [h * 0.3, -h * 0.24]], dark);   // the big dorsal fin
  ctx.fillStyle = grey;                                               // the body
  ctx.beginPath(); ctx.moveTo(h, 2);
  ctx.quadraticCurveTo(h * 0.55, -h * 0.34, -h * 0.1, -h * 0.28); ctx.quadraticCurveTo(-h * 0.6, -h * 0.22, -h * 0.82, -4);
  ctx.lineTo(-h * 0.82, 5); ctx.quadraticCurveTo(-h * 0.4, h * 0.22, h * 0.15, h * 0.22); ctx.quadraticCurveTo(h * 0.75, h * 0.2, h, 2); ctx.fill();
  ctx.fillStyle = belly;                                              // pale belly
  ctx.beginPath(); ctx.moveTo(h * 0.95, 5); ctx.quadraticCurveTo(h * 0.7, h * 0.19, h * 0.15, h * 0.2); ctx.quadraticCurveTo(-h * 0.35, h * 0.2, -h * 0.75, 4);
  ctx.quadraticCurveTo(-h * 0.2, h * 0.06, h * 0.95, 5); ctx.fill();
  poly([[h * 0.3, h * 0.12], [h * 0.02, h * 0.5], [h * 0.48, h * 0.16]], dark);   // pectoral fin
  ctx.strokeStyle = dark; ctx.lineWidth = 1.5;                       // gills
  ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(h * 0.42 - i * 6, -h * 0.12); ctx.quadraticCurveTo(h * 0.38 - i * 6, 0, h * 0.42 - i * 6, h * 0.1); } ctx.stroke();
  circle(h * 0.72, -h * 0.08, 3.2, '#111'); circle(h * 0.73, -h * 0.09, 1, '#fff');   // eye
  ctx.fillStyle = '#2a1a1a';                                          // open mouth full of teeth
  ctx.beginPath(); ctx.moveTo(h * 0.98, 5); ctx.lineTo(h * 0.6, 9); ctx.lineTo(h * 0.62, 16); ctx.lineTo(h * 0.9, 10); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) { poly([[h * 0.64 + i * 6, 9], [h * 0.66 + i * 6 + 2, 13], [h * 0.68 + i * 6 + 3, 8.5]], '#fff'); }
  ctx.restore();
  // drops streaming off it
  ctx.fillStyle = 'rgba(190,230,245,0.7)';
  for (let i = 0; i < 6; i++) circle(st.x + 30 + i * 9 - (game.time * 120 + i * 13) % 18, st.y + 18 + ((game.time * 300 + i * 23) % 40), 1.8, 'rgba(190,230,245,0.7)');
}
// its fin cutting through the water alongside the ship, coming for the leap (drawn behind the deck)
function drawSharkFin(lv, s, t) {
  const st = sharkNow(s, t);
  if (!st || st.phase !== 'warn') return;
  const start = s.x + CSH.SHARK_SPAN * TILE / 2, x = start + 260 * (1 - st.k), y = s.base - 40;
  ctx.globalAlpha = Math.min(1, st.k * 4);
  poly([[x - 26, y], [x - 4, y - 50], [x + 30, y]], '#4a5c69');      // a big fin
  ctx.fillStyle = 'rgba(255,255,255,0.8)';                           // white water round it and a long wake behind
  ctx.fillRect(x - 30, y - 2, 64, 3);
  for (let i = 0; i < 7; i++) ctx.fillRect(x + 30 + i * 16, y - 2 + (i % 2) * 3, 16 - i * 2, 2.5);
  ctx.globalAlpha = 1;
}
// over the guinea pig: walk-through containers, then night, rain and lightning
function cshDrawOver(lv) {
  const d = lv.csh;
  if (!d) return;
  const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(lv.w - 1, Math.floor((cam.x + VIEW_W) / TILE));
  for (let ty = 0; ty < lv.h; ty++) for (let tx = x0; tx <= x1; tx++) if (d.tunnel.has(tx + ',' + ty)) {
    drawCargoTile(lv, tx, ty, tx * TILE, ty * TILE);
    if (tileAt(lv, tx, ty - 1) === '#') drawCargoTile(lv, tx, ty - 1, tx * TILE, (ty - 1) * TILE);   // (and its roof, so not even an ear shows)
  }
  const k = cshK(lv), storm = cshStorm(k), night = cshNight(k), cx = Math.round(cam.x), cy = Math.round(cam.y);
  const dark = 0.3 * night + 0.28 * storm;
  if (dark > 0) { ctx.fillStyle = 'rgba(10,16,40,' + dark + ')'; ctx.fillRect(cx, cy, VIEW_W, VIEW_H); }
  if (night > 0) {                                                   // lights on the containers at night
    const ground = (lv.h - 2) * TILE;
    for (let x = Math.floor(cam.x / 320) * 320 + 160; x < cam.x + VIEW_W + 320; x += 320) {
      const g = ctx.createRadialGradient(x, ground - 20, 4, x, ground - 20, 140);
      g.addColorStop(0, 'rgba(255,220,150,' + 0.28 * night + ')'); g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 140, ground - 160, 280, 200);
    }
  }
  if (storm > 0) {                                                   // heavy rain, slanting with the wind (more in the gusts)
    const gust = cshGust(d, storm), slant = 10 + 22 * gust;
    ctx.strokeStyle = 'rgba(200,215,230,' + 0.6 * storm + ')'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 260 * storm; i++) {
      const rx = wrapX(i * 89 - game.time * (300 + 500 * gust), VIEW_W + 120) - 30, ry = wrapX(i * 53 + game.time * 1100, VIEW_H + 40) - 20;
      ctx.moveTo(cx + rx, cy + ry); ctx.lineTo(cx + rx - slant, cy + ry + 22);
    }
    ctx.stroke();
    const ground = (lv.h - 2) * TILE;                                // spray blowing over the deck
    for (let i = 0; i < 5; i++) {
      const ph = wrapX(game.time * 0.7 + i * 0.37, 1.6);
      if (ph > 0.6) continue;
      const sx = cx + VIEW_W - ((i * 263 + Math.floor(game.time * 0.7 + i * 0.37) * 397) % VIEW_W), k2 = ph / 0.6;
      ctx.fillStyle = 'rgba(220,235,245,' + 0.55 * (1 - k2) * storm + ')';
      for (let j = 0; j < 6; j++) { ctx.beginPath(); ctx.arc(sx - k2 * 120 - j * 14, ground - 20 - Math.sin(k2 * Math.PI) * 60 - j * 6, 10 + j * 2, 0, Math.PI * 2); ctx.fill(); }
    }
    const f = wrapX(d.t, CSH.FLASH_EVERY), f2 = f - 0.22;            // lightning (a double flash)
    const fl = storm > 0.6 ? Math.max(f < 0.15 ? 1 - f / 0.15 : 0, f2 > 0 && f2 < 0.2 ? 1 - f2 / 0.2 : 0) : 0;
    if (fl > 0) {
      ctx.fillStyle = 'rgba(235,240,255,' + 0.7 * fl * storm + ')'; ctx.fillRect(cx, cy, VIEW_W, VIEW_H);
      if (f < 0.4) {
        const lx = cx + 200 + (Math.floor(d.t / CSH.FLASH_EVERY) * 337) % 560;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(lx, cy);
        let yy = cy, xx = lx;
        for (let s = 0; s < 6; s++) { xx += ((s * 37 + lx) % 40) - 20; yy += 30; ctx.lineTo(xx, yy); }
        ctx.stroke();
      }
    }
  }
}

// ---------------------------------------------------------------------
//  The goal: a net full of bananas on the deck. The guinea pig hops in,
//  a harbour crane lifts the net up and swings it ashore.
// ---------------------------------------------------------------------
function netScene() { const cs = game.state === 'levelDone' ? game.cutscene : null; return cs && cs.kind === 'theme' && game.level.theme === 'cargo' ? cs : null; }
function netGeom(g) { const ground = g.y + g.h; return { ground, x: g.x + g.w / 2 + 34, boomY: ground - 400 }; }
function netState(G, t, cs) {
  const C = CSH.NET, sm = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  let x = G.x, bottom = G.ground, lifted = 0;
  if (cs && t > C.LIFT) {
    lifted = sm((t - C.LIFT) / 0.5);
    bottom = G.ground - 170 * sm((t - C.LIFT) / (C.UP_END - C.LIFT));
    x = G.x + 520 * sm((t - C.UP_END) / (C.AWAY_END - C.UP_END));
    bottom -= 40 * sm((t - C.UP_END) / (C.AWAY_END - C.UP_END));
  }
  return { x, bottom, lifted };
}
function drawNetGoal(g) {
  const cs = netScene(), t = cs ? cs.t : 0, G = netGeom(g), S = netState(G, t, cs), C = CSH.NET;
  // the harbour crane's boom reaching over the ship from the quay (off to the right)
  const by = G.boomY;
  ctx.fillStyle = '#e8b923'; ctx.fillRect(G.x - 120, by - 12, 1400, 14);
  ctx.strokeStyle = '#c99a12'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let x = G.x - 110; x < G.x + 1270; x += 28) { ctx.moveTo(x, by - 10); ctx.lineTo(x + 14, by); ctx.lineTo(x + 28, by - 10); }
  ctx.stroke();
  circle(G.x - 116, by - 16, 4, Math.floor(game.time * 2) % 2 ? '#ff4d4d' : '#7a1f1f');
  const hook = S.bottom - 78;
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(S.x - 14, by + 2, 28, 9);
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(S.x, by + 11); ctx.lineTo(S.x, hook); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(S.x, hook + 6, 6, Math.PI * 1.1, Math.PI * 2.1); ctx.stroke();
  // the guinea pig hopping in (behind the bananas and the net)
  if (cs && t >= C.WALK_END && t < C.HOP_END) {
    const k = (t - C.WALK_END) / (C.HOP_END - C.WALK_END), size = game.player.w / 30;
    ctx.save(); ctx.translate(G.x - 46 + k * 46, G.ground - Math.sin(k * Math.PI) * 60 - k * 20); ctx.scale(size, size);
    drawGuineaPig(game.time * 22, true); ctx.restore();
  }
  drawBananaNet(S.x, S.bottom, S.lifted, hook);
  if (!cs) drawSignpost({ x: g.x - 60, y: g.y, w: g.w, h: g.h }, 'TO THE QUAY', '#7a5434');
}
// a cargo net full of banana bunches: a heap on the deck, a bag when lifted (lifted 0..1)
function drawBananaNet(x, bottom, lifted, hook) {
  const w = 74 - 14 * lifted, h = 56 + 14 * lifted, top = bottom - h;
  ctx.strokeStyle = '#b8a07a'; ctx.lineWidth = 2;                    // ropes up to the hook
  ctx.beginPath(); for (const dx of [-w / 2 + 4, -w / 6, w / 6, w / 2 - 4]) { ctx.moveTo(x + dx * (1 - 0.6 * lifted), top + 10); ctx.lineTo(x, hook + 10); } ctx.stroke();
  const bunch = (bx, by, s) => {                                     // a bunch of green-yellow bananas
    ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
    for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate(-0.8 + i * 0.4); oval(0, -9, 4, 11, i % 2 ? '#e8d24a' : '#c9d34a'); ctx.restore(); }
    ctx.fillStyle = '#6b5236'; ctx.fillRect(-2, -4, 4, 6);
    ctx.restore();
  };
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; if (lifted < 0.2) { ctx.beginPath(); ctx.ellipse(x, bottom, w / 2 + 6, 5, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const [dx, dy, s] of [[-20, -8, 1.1], [0, -10, 1.2], [20, -8, 1.1], [-10, -30, 1.1], [12, -30, 1.1], [0, -46, 1]]) bunch(x + dx * (1 - 0.25 * lifted), bottom + dy * (1 + 0.2 * lifted), s);
  ctx.strokeStyle = 'rgba(150,120,80,0.95)'; ctx.lineWidth = 1.6;    // the net over it all
  ctx.beginPath();
  ctx.moveTo(x - w / 2, bottom); ctx.quadraticCurveTo(x - w / 2 - 4, top + 6, x, top); ctx.quadraticCurveTo(x + w / 2 + 4, top + 6, x + w / 2, bottom); ctx.closePath();
  ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.beginPath();
  for (let i = -6; i <= 6; i++) { ctx.moveTo(x + i * 12 - 40, bottom); ctx.lineTo(x + i * 12 + 40, top - 10); ctx.moveTo(x + i * 12 + 40, bottom); ctx.lineTo(x + i * 12 - 40, top - 10); }
  ctx.stroke();
  ctx.restore();
}
function drawPigToNet(p, cs) {
  if (cs.t >= CSH.NET.WALK_END) return;
  const G = netGeom(game.level.goal), floor = G.ground;
  const from = cs.startX + p.w / 2, to = G.x - 46;
  const k0 = Math.min(1, cs.t / CSH.NET.WALK_END), x = from + (to - from) * (k0 * (2 - k0));
  const size = p.w / 30, bob = Math.abs(Math.sin(cs.t * 14)) * 2;
  ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.beginPath(); ctx.ellipse(x, floor, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, floor - bob); ctx.scale((to >= from ? 1 : -1) * size, size);
  drawGuineaPig(cs.t * 22, false);
  ctx.restore();
}

// ---------------------------------------------------------------------
//  Hooking all of this into the game
// ---------------------------------------------------------------------
THEMES.cargo = {
  surface: 'stone',
  letters: 'NIRVFO',              // (not B: that's the bookcase everywhere)
  mark: cshMark,
  setup: cshSetup,
  before: cshBefore,
  after: cshAfter,
  background: drawCargoBackground,
  tile: cshTile,
  drawBack: cshDrawBack,
  drawFront: cshDrawFront,
  drawOver: cshDrawOver,
  goal: drawNetGoal,
  goalScene: {
    TOTAL: CSH.NET.TOTAL, BANNER_AT: CSH.NET.UP_END, MSG: 'Land ho! Welcome to the tropics!',
    update(cs) {
      if (!cs.hop && cs.t >= CSH.NET.HOP_END) { cs.hop = true; playCoin(); }
      if (!cs.lift && cs.t >= CSH.NET.LIFT) { cs.lift = true; playCableClunk(); }
    },
    drawPig: drawPigToNet,
  },
};
