'use strict';
// =====================================================================
//  dakar.js – the things that only happen in level 5, the harbour of
//  Dakar (extra letters in maps/level5.js):
//    J  a pirogue (painted fishing boat) bobbing in a gap of harbour water:
//       put the J in the bottom-but-one row, in the water. Jump onto it –
//       it rocks up and down on the waves, so time your jumps.
//    L  the container route: the L's from left to right are its stops. A
//       truck backs in along the quay and lowers a container at the first
//       L; a crane carries it to the next L, another crane on to the next…
//       At the last L (e.g. on top of a pile) it rests a while, then it's
//       gone and the next truck comes. The container is open at both ends:
//       the guinea pig walks or jumps in, rides hidden inside and can get
//       out at either end any time. The L is where the guinea pig stands
//       inside it at that stop (on the quay: the row right above the quay).
//    V  a forklift driving back and forth on the quay. Its roof is safe to
//       ride on, but don't run into the forks at the front! It turns round
//       at walls and at the water.
//    M  a fish market stall (put the M where the stall stands): its striped
//       awning 2 tiles above the M is a platform. A cat guards the fish and
//       now and then a pelican swoops down low to pinch one – don't let it
//       hit you!
//    O  a spot where a big wave splashes up over the quay now and then –
//       it soaks the guinea pig, which then shakes itself dry.
//    R  mooring rope: a row of R's is a thick rope between two bollards.
//       It's springy – land on it and it bounces you up.
//  At the start the minibus from the Sahara drops the guinea pig off; at
//  the end (G) it hides in a crate that a crane lifts onto a big ship.
//  The sky slowly turns to evening and the lights come on.
// =====================================================================

const DKR = {
  BOAT_BOB: 16,          // how far a pirogue rocks up and down (pixels)
  BOAT_SPEED: 1.6,       // ...and how fast
  CRANE_SPEED: 80,       // how fast a crane carries its container (pixels/s)
  CRANE_WAIT: 1.6,       // how long the container waits at each stop before a crane takes it (s)
  CRANE_LIFT: 48,        // how high a crane lifts it before carrying it across (pixels)
  TRUCK_SPEED: 70,       // the truck bringing the container (pixels/s)
  TRUCK_BED: 30,         // how high its bed is (pixels)
  TRUCK_LOWER: 1.2,      // how long it takes to lower the container onto the quay (s)
  PORT_REST: 5,          // how long the container stays at the last stop (on the pile) (s)
  PORT_GAP: 1.5,         // ...then it's gone, and the next truck comes this much later (s)
  BOX_W: 112,            // crane container size (pixels): you ride inside it (open doors at both ends)
  BOX_H: 64,
  BOX_ROOF: 10,          // how thick its roof is (it bumps the guinea pig's head when it jumps inside)
  FORK_SPEED: 75,        // forklift speed (pixels/s)
  ROPE_BOUNCE: 720,      // how hard a mooring rope bounces you (a normal jump is 640)
  WAVE_EVERY: 7,         // a wave splashes up at each O every this many seconds
  WAVE_SWELL: 1.2,       // ...the water swells up this long before
  WAVE_SPLASH: 0.8,      // ...and the splash lasts this long
  WAVE_REACH: 56,        // how far to each side of the O the splash reaches (pixels)
  SHAKE: 0.8,            // how long it shakes itself dry (s)
  PELICAN_EVERY: 9,      // a pelican swoops over each fish stall every this many seconds...
  PELICAN_SWOOP: 3.2,    // ...taking this long – touching it = "Ouch!"
  // the ending: walk into a container, doors shut, the crane puts it on the ship, off it sails
  CRATE: { WALK_END: 1.0, DOORS: 1.5, HOOK_DOWN: 2.3, LIFT: 3.1, MOVE: 4.6, DROP: 5.3, SAIL: 6.0, TOTAL: 9.0 },
};

// ---------------------------------------------------------------------
//  Reading the map
// ---------------------------------------------------------------------
function dkrData(level) {
  return level.dkr || (level.dkr = { plats: [], stations: [], stalls: [], awning: new Set(), waves: [], ropes: [], ropeTiles: new Set(),
    bits: [], started: false, t: 0 });
}
function dkrMark(level, ch, tx, ty, lines) {
  const d = dkrData(level), cx = (tx + 0.5) * TILE;
  if (ch === 'J') {                                                  // a pirogue bobbing in the water
    d.plats.push({ kind: 'boat', cx, base: (ty + 1) * TILE - 10, w: 84, h: 10, ph: d.plats.length * 1.7 });
    return '.';
  }
  if (ch === 'L') { d.stations.push({ x: cx, y: (ty + 1) * TILE }); return '.'; }
  if (ch === 'V') { d.plats.push({ kind: 'fork', cx, ground: (ty + 1) * TILE, dir: 1, w: 52, h: 10 }); return '.'; }
  if (ch === 'M') {                                                  // fish stall: its awning 2 tiles up is a platform
    const ay = ty - 2;
    for (let x = tx - 1; x <= tx + 1; x++) if (level.grid[ay] && level.grid[ay][x] === '.') { level.grid[ay][x] = '-'; d.awning.add(x + ',' + ay); }
    d.stalls.push({ cx, ground: (ty + 1) * TILE, top: ay * TILE, k: d.stalls.length });
    return '.';
  }
  if (ch === 'O') { d.waves.push({ x: cx, ground: (ty + 1) * TILE, ph: d.waves.length * 2.6 }); return '.'; }
  if (ch === 'R') {                                                  // mooring rope: a springy platform
    d.ropeTiles.add(tx + ',' + ty);
    const prev = d.ropes.find(r => r.ty === ty && r.r === tx - 1);
    if (prev) prev.r = tx; else d.ropes.push({ ty, l: tx, r: tx, dip: 0, dipX: cx });
    return '-';
  }
  return '.';
}
function dkrSetup(level) {
  const d = dkrData(level);
  portSetup(level, d);                                               // the truck, the cranes and their container (the L's)
  const st = level.start || { tx: 1, ty: 0 };
  d.arrive = { door: (st.tx + 0.5) * TILE - 10, ground: (st.ty + 1) * TILE };
  for (const p of d.plats) placePlat(p, 0);
}
// where the guinea pig stands on something it rides (a container: on its floor inside, or on its roof)
function standY(p, pl) { return pl.kind === 'crane' && p.dkrRoof ? pl.y - DKR.BOX_H : pl.y; }
function placePlat(p, t) {
  if (p.kind === 'boat') {                                           // rocks up and down (and tilts a little)
    p.bob = Math.sin(t * DKR.BOAT_SPEED + p.ph);
    p.x = p.cx - p.w / 2; p.y = p.base - 12 - DKR.BOAT_BOB / 2 - p.bob * DKR.BOAT_BOB / 2;
  } else if (p.kind === 'fork') {
    p.x = p.cx - p.w / 2 - 10 * p.dir; p.y = p.ground - 58;           // the cab roof (behind the forks)
  }
}

// ---------------------------------------------------------------------
//  The container route (the L's, left to right): a truck backs in along
//  the quay and lowers a container at the first stop; crane 1 lifts it and
//  carries it to the next stop, crane 2 on to the next… At the last stop
//  it rests a while, then it's gone and the next truck comes.
// ---------------------------------------------------------------------
function portSetup(lv, d) {
  const st = d.stations.sort((a, b) => a.x - b.x);
  if (st.length < 2) return;
  const box = { kind: 'crane', w: DKR.BOX_W, h: 10, x: 0, y: 0, wait: 1, alpha: 0, n: 0, gone: true };
  d.plats.push(box);
  const cranes = st.slice(0, -1).map((a, i) => {
    const b = st[i + 1], top = Math.min(a.y, b.y) - DKR.CRANE_LIFT, boomY = top - DKR.BOX_H - 110;
    return { a, b, top, boomY, right: i > 0, tx: a.x, hookY: boomY + 90, attached: false };   // (the first crane's tower on the left, the others' on the right)
  });
  const row = Math.round(st[0].y / TILE);                            // the truck comes from where this stretch of quay starts
  let c = Math.floor(st[0].x / TILE);
  while (tileAt(lv, c - 1, row) === '#') c--;
  const truckStart = c * TILE + 124;                                 // (the whole truck, cab and all, on the quay)
  d.port = { st, box, cranes, truckStart, phase: 'gone', t: DKR.PORT_GAP - 0.4, hop: 0, truck: null, beep: 0 };
  box.x = truckStart - box.w / 2; box.y = st[0].y - DKR.TRUCK_BED;
}
// a point along the crane's path: straight up, across, straight down
function hopPath(c) {
  const pts = [[c.a.x, c.a.y], [c.a.x, c.top], [c.b.x, c.top], [c.b.x, c.b.y]];
  let len = 0; const segs = [];
  for (let i = 0; i < 3; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push(l); len += l; }
  return { pts, segs, len };
}
function portUpdate(P, p, dt) {
  if (!P) return;
  const box = P.box, st = P.st;
  P.t += dt;
  let moving = false;
  if (P.phase === 'gone') {
    if (P.t >= DKR.PORT_GAP) {                                       // the next truck comes with a new container
      P.phase = 'truck'; P.t = 0; P.hop = 0; box.gone = false; box.n++; box.alpha = 0;
      P.truck = { x: P.truckStart, alpha: 0, leaving: false };
    }
  } else if (P.phase === 'truck') {                                  // backing in along the quay (beep, beep)
    const tr = P.truck;
    tr.x = Math.min(st[0].x, tr.x + DKR.TRUCK_SPEED * dt);
    tr.alpha = box.alpha = Math.min(1, P.t / 0.8);
    box.x = tr.x - box.w / 2; box.y = st[0].y - DKR.TRUCK_BED; moving = true;
    P.beep -= dt;
    if (P.beep <= 0) { P.beep = 0.55; if (Math.abs(p.x - tr.x) < VIEW_W) gibTone(1150, 1150, 0.16, 'square', 0.05); }
    if (tr.x >= st[0].x) { P.phase = 'lower'; P.t = 0; }
  } else if (P.phase === 'lower') {                                  // ...lowers the container onto the quay
    const k = Math.min(1, P.t / DKR.TRUCK_LOWER);
    box.y = st[0].y - DKR.TRUCK_BED * (1 - k * k * (3 - 2 * k)); moving = true;
    if (k >= 1) { P.phase = 'wait'; P.t = 0; P.truck.leaving = true; playCableClunk(); }
  } else if (P.phase === 'wait') {                                   // waiting at a stop for the next crane to hook on
    if (P.t >= DKR.CRANE_WAIT && P.cranes[P.hop].attached) { P.phase = 'hop'; P.t = 0; P.path = hopPath(P.cranes[P.hop]); playCableClunk(); }
  } else if (P.phase === 'hop') {                                    // a crane carries it: up, across, down
    const path = P.path, dur = path.len / DKR.CRANE_SPEED, k = Math.min(1, P.t / dur);
    let s = (k * k * (3 - 2 * k) * 0.4 + k * 0.6) * path.len, i = 0;
    while (i < 2 && s > path.segs[i]) { s -= path.segs[i]; i++; }
    const f = path.segs[i] ? Math.min(1, s / path.segs[i]) : 1, a = path.pts[i], b = path.pts[i + 1];
    box.x = a[0] + (b[0] - a[0]) * f - box.w / 2; box.y = a[1] + (b[1] - a[1]) * f; moving = true;
    if (k >= 1) {
      playCableClunk(); P.hop++; P.t = 0;
      P.phase = P.hop < P.cranes.length ? 'wait' : 'rest';
    }
  } else if (P.phase === 'rest') {                                   // resting on the pile...
    if (P.t >= DKR.PORT_REST) { P.phase = 'fade'; P.t = 0; }
  } else if (P.phase === 'fade') {                                   // ...and then it's gone
    box.alpha = Math.max(0, 1 - P.t / 0.6);
    if (box.alpha <= 0) {
      P.phase = 'gone'; P.t = 0; box.gone = true;
      box.x = P.truckStart - box.w / 2; box.y = st[0].y - DKR.TRUCK_BED;
    }
  }
  box.wait = moving ? 0 : 1;                                         // (containerAfter: 0 = on the move)
  if (P.truck && P.truck.leaving) {                                  // the empty truck drives off the way it came
    P.truck.x -= DKR.TRUCK_SPEED * 1.3 * dt;
    P.truck.alpha = clamp((P.truck.x - P.truckStart + 60) / 120, 0, 1);
    if (P.truck.alpha <= 0) P.truck = null;
  }
  // the cranes: the one whose turn it is moves its trolley over the container, lowers the
  // hook and hooks on; after dropping it off it goes back to wait at its pick-up stop
  P.cranes.forEach((c, i) => {
    const carrying = P.phase === 'hop' && P.hop === i, picking = P.phase === 'wait' && P.hop === i;
    const hookOn = box.y - DKR.BOX_H - 26;
    if (carrying) { c.tx = box.x + box.w / 2; c.hookY = hookOn; c.attached = true; return; }
    c.tx += clamp(c.a.x - c.tx, -140 * dt, 140 * dt);
    const target = picking && Math.abs(c.tx - c.a.x) < 1 ? hookOn : c.boomY + 90;
    c.hookY += clamp(target - c.hookY, -120 * dt, 120 * dt);
    c.attached = picking && Math.abs(c.hookY - hookOn) < 1;
  });
}

// ---------------------------------------------------------------------
//  Sounds
// ---------------------------------------------------------------------
const playRope = () => { gibTone(150, 320, 0.25, 'triangle', 0.4); gibTone(90, 60, 0.2, 'sine', 0.2, 0.02); };
const playWave = () => { gibSplash(); gibTone(120, 60, 0.6, 'sine', 0.2); };
const playShipHorn = () => { gibTone(98, 96, 1.2, 'sawtooth', 0.14); gibTone(147, 145, 1.2, 'sawtooth', 0.08); };
const playCrateLid = () => gibTone(220, 110, 0.12, 'square', 0.15);
const playDryShake = () => { for (let i = 0; i < 6; i++) gibTone(300 + (i % 2) * 80, 200, 0.05, 'sawtooth', 0.07, i * 0.08); };

// ---------------------------------------------------------------------
//  Update – before the guinea pig moves
// ---------------------------------------------------------------------
function dkrBefore(lv, p, dt) {
  const d = lv.dkr;
  if (!d) return;
  d.dt = dt; d.t += dt;
  if (!d.started) {                                                  // hopping out of the minibus's back door
    d.started = true;
    p.x = d.arrive.door - p.w / 2 + 4; p.y = d.arrive.ground - 30 - p.h; p.vy = -240; p.vx = 0; p.facing = 1;
  }
  if (p.shakeOff > 0) p.shakeOff = Math.max(0, p.shakeOff - dt);
  for (const b of d.bits) { b.t += dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  d.bits = d.bits.filter(b => b.t < b.life);
  for (const pl of d.plats) {
    const ox = pl.x, oy = pl.y;
    if (pl.kind === 'crane') portUpdate(d.port, p, dt);
    else if (pl.kind === 'fork') {                                 // drives back and forth, turning at walls and water
      pl.cx += pl.dir * DKR.FORK_SPEED * dt;
      const front = pl.cx + pl.dir * 46, row = Math.floor(pl.ground / TILE);
      if (tileAt(lv, Math.floor(front / TILE), row - 1) === '#' || tileAt(lv, Math.floor(front / TILE), row) !== '#') {
        pl.dir *= -1; pl.cx += pl.dir * DKR.FORK_SPEED * dt;
      }
      placePlat(pl, d.t);
    } else placePlat(pl, d.t);
    pl.dy = pl.y - oy;
    if (p.riding === pl && !pl.gone) { moveX(p, lv, pl.x - ox); p.y = standY(p, pl) - p.h; }
  }
  for (const r of d.ropes) r.dip = Math.max(0, r.dip - dt * 2.5);
  // waves: when one splashes over the guinea pig it gets soaked
  for (const w of d.waves) {
    const st = waveNow(w, d.t);
    if (st.state === 'splash' && !w.played) { w.played = true; if (Math.abs(p.x - w.x) < VIEW_W) playWave(); dryBits(d, w.x, w.ground, 14, 1); }
    if (st.state !== 'splash') w.played = false;
    if (st.state === 'splash' && Math.abs(p.x + p.w / 2 - w.x) < DKR.WAVE_REACH && p.y + p.h > w.ground - 100) { p.soaked = true; p.dryT = 0.5; }
  }
  if (p.soaked && !(p.riding && p.riding.kind === 'boat')) {          // dripping... then shake it all off
    p.dryT -= dt;
    if (Math.random() < 0.4) dryBits(d, p.x + p.w / 2 + (Math.random() - 0.5) * p.w * 0.6, p.y + p.h - 4, 1, 0.05);
    if (p.dryT <= 0 && p.onGround) {
      p.soaked = false; p.shakeOff = DKR.SHAKE;
      dryBits(d, p.x + p.w / 2, p.y + p.h / 2, 28, 1); playDryShake();
    }
  }
}
function waveNow(w, t) {
  const k = wrapX(t + w.ph, DKR.WAVE_EVERY), calm = DKR.WAVE_EVERY - DKR.WAVE_SWELL - DKR.WAVE_SPLASH;
  if (k < calm) return { state: 'calm', k: 0 };
  if (k < calm + DKR.WAVE_SWELL) return { state: 'swell', k: (k - calm) / DKR.WAVE_SWELL };
  return { state: 'splash', k: (k - calm - DKR.WAVE_SWELL) / DKR.WAVE_SPLASH };
}
function dryBits(d, x, y, n, power) {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = (120 + Math.random() * 170) * power;
    d.bits.push({ x: x + (Math.random() - 0.5) * 20, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * power, t: 0, life: 0.5 + Math.random() * 0.4, r: 1.5 + Math.random() * 2 });
  }
}

// ---------------------------------------------------------------------
//  Update – after the guinea pig has moved. Returns true if it got hurt.
// ---------------------------------------------------------------------
function dkrAfter(lv, p, wasRiding) {
  const d = lv.dkr;
  if (!d) return false;
  if (p.vy >= 0) p.springy = false;
  p.hidden = false;
  for (const pl of d.plats) {                                        // standing on a boat, in a container or on the forklift roof
    if (pl.kind === 'crane') { if (!pl.gone) { const h = containerAfter(lv, pl, p, wasRiding); if (h) return h; } continue; }
    const over = p.x < pl.x + pl.w && p.x + p.w > pl.x;
    if (over && p.vy >= 0 && p.prevY + p.h <= pl.y + 10 + Math.max(0, -(pl.dy || 0)) && p.y + p.h >= pl.y - 1) {
      if (wasRiding !== pl) playVacuumLand();
      p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.riding = pl;
    }
    if (pl.kind === 'fork') {                                        // the forks at the front: ouch!
      const fx = pl.dir > 0 ? pl.cx + 22 : pl.cx - 22 - 34;
      if (p.riding !== pl && overlaps(p, { x: fx, y: pl.ground - 16, w: 34, h: 14 })) return 'hit';
    }
  }
  for (const s of d.stalls) {                                        // a swooping pelican: ouch!
    const pos = pelicanPos(s, d.t);
    if (pos && overlaps(p, { x: pos.x - 16, y: pos.y - 10, w: 40, h: 18 })) return 'bite';
  }
  if (p.onGround && !p.riding) {                                     // landed on a mooring rope: boing!
    const ty = Math.floor((p.y + p.h + 1) / TILE), col = Math.floor((p.x + p.w / 2) / TILE);
    if (d.ropeTiles.has(col + ',' + ty)) {
      p.vy = -DKR.ROPE_BOUNCE; p.onGround = false; p.springy = true;
      const r = d.ropes.find(q => q.ty === ty && col >= q.l && col <= q.r);
      if (r) { r.dip = 1; r.dipX = p.x + p.w / 2; }
      playRope();
    }
  }
  return false;
}

// A crane container: it's open at both ends, so the guinea pig can walk in at a stop
// or jump in on the way (it's hidden inside), and walk or jump out at either end any
// time – even on the way (over the water = splash!). Its roof is solid to stand on too. Being under one when it comes
// down = squashed. Returns true if it got hurt.
function containerAfter(lv, pl, p, wasRiding) {
  const H = DKR.BOX_H, top = pl.y - H, roof = top + DKR.BOX_ROOF, moving = pl.wait <= 0, lift = Math.max(0, -(pl.dy || 0));
  const land = (y, onRoof) => {
    if (wasRiding !== pl) playVacuumLand();
    p.y = y - p.h; p.vy = 0; p.onGround = true; p.riding = pl; p.dkrRoof = onRoof;
  };
  const over = p.x < pl.x + pl.w && p.x + p.w > pl.x;
  if (over && p.vy >= 0 && p.prevY + p.h <= top + 10 + lift && p.y + p.h >= top - 1) { land(top, true); return; }   // on the roof
  const cx = p.x + p.w / 2;
  const inside = over && p.prevY >= roof - 2 && p.prevY + p.h <= pl.y + 10 + lift;   // (also jumping in through an open end on the way)
  if (inside) {
    p.hidden = true;                                                 // (no shadow showing under the container)
    if (p.y < roof) { p.y = roof; p.vy = Math.max(0, p.vy); }        // jumped: bump its head
    if (p.vy >= 0 && p.y + p.h >= pl.y - 1) land(pl.y, false);
    return;
  }
  if (moving && overlaps(p, { x: pl.x, y: top, w: pl.w, h: H })) {
    if (pl.dy > 0) return 'squash';                                  // it comes down on top of the guinea pig: squashed!
    // otherwise a moving container shoves it aside
    const sides = cx > pl.x + pl.w / 2 ? [pl.x + pl.w, pl.x - p.w] : [pl.x - p.w, pl.x + pl.w];
    for (const nx of sides) { const ox = p.x; if (!moveX(p, lv, nx - p.x)) break; p.x = ox; }
  }
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
function dkrTile(lv, t, tx, ty) {                                   // tiles drawn by something else (awnings, ropes)
  const d = lv.dkr, key = tx + ',' + ty;
  return !!d && t === '-' && (d.awning.has(key) || d.ropeTiles.has(key));
}

// behind the tiles: the minibus leaving, cranes, fish stalls, rope bollards
function dkrDrawBack(lv) {
  const d = lv.dkr;
  if (!d) return;
  const a = d.arrive;                                                // the minibus that brought it drives off
  if (typeof drawMinibus === 'function' && d.t < 6) {
    const drive = d.t > 1.4 ? 0.5 * 160 * (d.t - 1.4) ** 2 : 0;
    ctx.save(); ctx.translate(-drive, 0);                            // (it faces left and drives off that way, back where it came from)
    drawMinibus({ x: a.door - 22 - 12, w: 24, y: a.ground - 64, h: 64 }, true);
    ctx.restore();
  }
  if (d.port) {
    for (const c of d.port.cranes) drawPortCrane(lv, c, d.port.box);
    if (d.port.truck) drawTruck(d.port);
  }
  for (const s of d.stalls) drawFishStall(s, d.t);
  for (const r of d.ropes) drawRope(lv, r);
}
function drawPortCrane(lv, c, box) {
  const ground = (lv.h - 2) * TILE, boomY = c.boomY, lo = Math.min(c.a.x, c.b.x), hi = Math.max(c.a.x, c.b.x);
  const towerX = c.right ? hi + 100 : lo - 90;                       // (tower on the left, or on the right behind the pile)
  const boomL = c.right ? lo - 70 : towerX - 50, boomR = c.right ? towerX + 60 : hi + 70;
  ctx.fillStyle = '#e8b923';                                         // tower (a lattice of yellow steel)
  ctx.fillRect(towerX - 10, boomY, 6, ground - boomY); ctx.fillRect(towerX + 14, boomY, 6, ground - boomY);
  ctx.strokeStyle = '#c99a12'; ctx.lineWidth = 2; ctx.beginPath();
  for (let y = ground; y > boomY + 10; y -= 26) { ctx.moveTo(towerX - 7, y); ctx.lineTo(towerX + 17, y - 26); ctx.moveTo(towerX + 17, y); ctx.lineTo(towerX - 7, y - 26); }
  ctx.stroke();
  ctx.fillStyle = '#e8b923'; ctx.fillRect(boomL, boomY - 10, boomR - boomL, 12);                    // the boom
  ctx.fillStyle = '#5a5f66'; ctx.fillRect(c.right ? boomR - 30 : boomL, boomY - 6, 30, 20);         // counterweight (behind the tower)
  ctx.fillStyle = '#d0a018'; ctx.fillRect(towerX - 16, boomY - 30, 38, 22);                        // operator's cab
  ctx.fillStyle = '#9fc4e0'; ctx.fillRect(towerX - 10, boomY - 26, 26, 10);
  const tip = c.right ? boomL + 4 : boomR - 4;
  circle(tip, boomY - 12, 4, Math.floor(game.time * 2) % 2 ? '#ff4d4d' : '#7a1f1f');               // red warning light
  const cx = c.tx, hy = c.hookY;                                     // trolley, cable and the spreader on the hook
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(cx - 12, boomY + 2, 24, 8);
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, boomY + 10); ctx.lineTo(cx, hy); ctx.stroke();
  if (c.attached && !box.gone) {                                     // hooked on: chains down to the container's corners
    const top = box.y - DKR.BOX_H;
    ctx.globalAlpha = box.alpha;
    ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(cx, hy); ctx.lineTo(box.x + 6, top); ctx.moveTo(cx, hy); ctx.lineTo(box.x + box.w - 6, top); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#e8b923'; fillRound(cx - 6, hy - 6, 12, 8, 2);
}
// the truck: it backs in (cab on the left) and its two lifting arms lower the container onto the quay
function drawTruck(P) {
  const tr = P.truck, g = P.st[0].y, x = tr.x, box = P.box;
  const loaded = !tr.leaving, armTop = loaded ? box.y - DKR.BOX_H - 6 : g - DKR.TRUCK_BED - 40;
  ctx.save(); ctx.globalAlpha = tr.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x - 30, g, 100, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a3f46'; ctx.fillRect(x - 118, g - 24, 182, 8);                               // chassis
  ctx.fillStyle = '#5a5f66'; ctx.fillRect(x - 60, g - DKR.TRUCK_BED - 2, 124, 8);                  // flat bed
  for (const s of [-1, 1]) {                                         // the lifting arms at both ends of the bed
    const ax = x + s * 62 - 3;
    ctx.fillStyle = '#d35400'; ctx.fillRect(ax, armTop, 6, g - DKR.TRUCK_BED - armTop);
    ctx.fillRect(ax + (s < 0 ? 0 : -10), armTop, 16, 5);
    if (loaded) { ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ax + 3 - s * 8, armTop + 4); ctx.lineTo(ax + 3 - s * 10, box.y - DKR.BOX_H + 2); ctx.stroke(); }
  }
  ctx.fillStyle = '#2980b9'; fillRound(x - 122, g - 66, 52, 46, 6);                                // the cab (on the left: it's reversing)
  ctx.fillStyle = '#9fc4e0'; fillRound(x - 116, g - 60, 22, 16, 3);
  ctx.fillStyle = '#1f6391'; ctx.fillRect(x - 122, g - 30, 52, 4);
  circle(x - 120, g - 28, 3, '#ffd36b');                                                            // headlight
  if (!tr.leaving) circle(x + 62, g - 26, 3, Math.floor(game.time * 4) % 2 ? '#ff9a1f' : '#8a4a10');   // reversing light
  for (const wx of [x - 96, x + 18, x + 44]) { circle(wx, g - 10, 10, '#111'); circle(wx, g - 10, 4, '#9aa0a6'); }
  ctx.restore();
}
// a crane container, open at both ends; drawn in front of the guinea pig, so it's hidden inside
function containerColor(pl) { const cols = ['#c0392b', '#2980b9', '#27ae60', '#e67e22', '#8e44ad']; return cols[(pl.n || 0) % cols.length]; }
function drawContainerFront(pl) {
  if (pl.gone) return;
  ctx.save(); ctx.globalAlpha = pl.alpha === undefined ? 1 : pl.alpha;
  drawContainerBox(pl);
  ctx.restore();
}
function drawContainerBox(pl) {
  const c = containerColor(pl), x = pl.x, w = pl.w, h = DKR.BOX_H, top = pl.y - h;
  ctx.fillStyle = c; ctx.fillRect(x, top, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let r = 9; r < w - 9; r += 7) ctx.fillRect(x + r, top + 6, 2.5, h - 12);   // ribbed sides
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, top, w, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, pl.y - 3, w, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, top, 5, h); ctx.fillRect(x + w - 5, top, 5, h);   // corner posts
}
function dkrDrawOver(lv) {
  const d = lv.dkr;
  if (!d) return;
  for (const pl of d.plats) if (pl.kind === 'crane') drawContainerFront(pl);
}
function drawFishStall(s, t) {
  const x0 = s.cx - 1.5 * TILE, w = 3 * TILE, top = s.top, g = s.ground;
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x0 + 3, top + 6, 4, g - top - 6); ctx.fillRect(x0 + w - 7, top + 6, 4, g - top - 6);   // posts
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(x0 + 6, g - 24, w - 12, 24);                                                           // table
  ctx.fillStyle = '#a8743f'; ctx.fillRect(x0 + 4, g - 26, w - 8, 4);
  for (let i = 0; i < 3; i++) {                                      // baskets of fish
    const bx = x0 + 16 + i * 30;
    ctx.fillStyle = '#c9a26a'; fillRound(bx - 12, g - 36, 24, 12, 4);
    for (let f = 0; f < 3; f++) {
      ctx.save(); ctx.translate(bx - 6 + f * 6, g - 38 - (f % 2) * 3); ctx.rotate(-0.3 + f * 0.3);
      oval(0, 0, 6, 2.4, ['#9fb4c4', '#c0c8d0', '#7f9aaf'][(f + i + s.k) % 3]); poly([[-6, 0], [-9, -2.5], [-9, 2.5]], '#7f9aaf');
      ctx.restore();
    }
  }
  const cols = [['#2e86c1', '#f4f1ea'], ['#c0392b', '#f1c40f'], ['#27ae60', '#f4f1ea']][s.k % 3];
  for (let i = 0; i < 12; i++) { ctx.fillStyle = cols[i % 2]; ctx.fillRect(x0 + i * 8, top, 8, 10); }        // striped awning (the platform)
  for (let i = 0; i < 12; i++) { ctx.fillStyle = cols[i % 2]; ctx.beginPath(); ctx.arc(x0 + i * 8 + 4, top + 10, 4, 0, Math.PI); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x0, top, w, 2);
  if (s.k % 2 === 0) drawStallCat(x0 + w + 8, g, t + s.k);            // a cat keeping an eye on the fish
}
function drawStallCat(x, g, t) {
  ctx.save(); ctx.translate(x, g);
  ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 3; ctx.lineCap = 'round';   // tail swishing
  ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-16, -6, -14 + Math.sin(t * 3) * 4, -18); ctx.stroke(); ctx.lineCap = 'butt';
  oval(0, -9, 8, 9, '#3a3a3a'); oval(1, -24, 6, 5.5, '#3a3a3a');
  poly([[-4, -27], [-3, -34], [0, -28]], '#3a3a3a'); poly([[3, -28], [6, -34], [6, -27]], '#3a3a3a');
  circle(-1, -24, 1.2, Math.sin(t * 0.7) > 0.95 ? '#3a3a3a' : '#f1c40f'); circle(3.5, -24, 1.2, Math.sin(t * 0.7) > 0.95 ? '#3a3a3a' : '#f1c40f');   // blinking eyes
  oval(1, -2, 6, 2.5, '#3a3a3a');
  ctx.restore();
}
function drawRope(lv, r) {
  const ground = (lv.h - 2) * TILE, y = r.ty * TILE + 4, xl = r.l * TILE - 8, xr = (r.r + 1) * TILE + 8;
  for (const bx of [xl, xr]) {                                       // iron bollards
    ctx.fillStyle = '#2b2f36'; ctx.fillRect(bx - 7, y - 6, 14, ground - y + 6);
    fillRound(bx - 11, y - 12, 22, 9, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(bx - 5, y - 4, 3, ground - y);
  }
  const sag = 6 + r.dip * 22, mx = r.dip > 0 ? r.dipX : (xl + xr) / 2;
  ctx.strokeStyle = '#a07a4a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(xl, y - 4); ctx.quadraticCurveTo(mx, y + sag * 2 - 4, xr, y - 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(80,50,20,0.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(xl, y - 4); ctx.quadraticCurveTo(mx, y + sag * 2 - 4, xr, y - 4); ctx.stroke();
  ctx.setLineDash([]); ctx.lineCap = 'butt';
}

// in front: boats, containers, the forklift, waves, pelicans, water drops
function dkrDrawFront(lv) {
  const d = lv.dkr;
  if (!d) return;
  for (const pl of d.plats) {
    if (pl.kind === 'boat') drawBoat(pl);
    else if (pl.kind === 'fork') drawForklift(pl);
  }
  for (const w of d.waves) drawWave(w, d.t);
  for (const s of d.stalls) drawPelican(s, d.t);
  for (const b of d.bits) {
    ctx.globalAlpha = Math.max(0, 1 - b.t / b.life);
    circle(b.x, b.y, b.r * 0.9, b.r > 2.5 ? '#5fb8d8' : '#bfe6f5');
  }
  ctx.globalAlpha = 1;
}
function drawBoat(pl) {
  const cols = [['#2e86c1', '#f1c40f', '#c0392b'], ['#27ae60', '#f39c12', '#f4f1ea'], ['#c0392b', '#f1c40f', '#27ae60']][Math.round(pl.ph / 1.7) % 3];
  ctx.save(); ctx.translate(pl.cx, pl.y + 12); ctx.rotate(Math.cos(game.time * DKR.BOAT_SPEED + pl.ph) * 0.05);
  const len = pl.w - 16;
  poly([[-len / 2 - 8, -12], [len / 2 + 8, -12], [len / 2 - 4, 6], [-len / 2 + 4, 6]], cols[0]);
  ctx.fillStyle = cols[1]; ctx.fillRect(-len / 2 + 2, -8, len - 4, 3);
  ctx.fillStyle = cols[2]; ctx.fillRect(-len / 2 + 6, -2, len - 12, 2);
  poly([[len / 2 + 8, -12], [len / 2 + 15, -20], [len / 2 + 4, -12]], cols[0]);
  poly([[-len / 2 - 8, -12], [-len / 2 - 15, -20], [-len / 2 - 4, -12]], cols[0]);
  ctx.fillStyle = '#f4f1ea'; for (let i = -2; i <= 2; i++) circle(i * 12, -4, 1.8, '#f4f1ea');   // painted dots
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';                          // little waves round it
  ctx.fillRect(pl.cx - pl.w / 2 - 6 + Math.sin(game.time * 3) * 3, pl.base + 2, 10, 2);
  ctx.fillRect(pl.cx + pl.w / 2 - 4 - Math.sin(game.time * 3) * 3, pl.base + 2, 10, 2);
}
function drawForklift(pl) {
  const g = pl.ground, cx = pl.cx;
  ctx.save(); ctx.translate(cx, g); ctx.scale(pl.dir, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 0, 40, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a5f66'; ctx.fillRect(22, -60, 5, 56); ctx.fillRect(30, -60, 5, 56);          // the mast at the front
  ctx.fillStyle = '#9aa0a6'; ctx.fillRect(28, -14, 30, 4); ctx.fillRect(28, -8, 30, 4);            // the forks (dangerous!)
  ctx.fillStyle = '#e8b923'; fillRound(-34, -30, 58, 24, 5);                                        // body
  ctx.fillStyle = '#c99a12'; ctx.fillRect(-34, -22, 58, 3);
  ctx.fillStyle = '#4a4f57'; fillRound(-40, -34, 14, 30, 4);                                        // counterweight at the back
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 3;                                                   // cab frame and roof
  ctx.beginPath(); ctx.moveTo(-24, -30); ctx.lineTo(-24, -58); ctx.moveTo(14, -30); ctx.lineTo(18, -58); ctx.stroke();
  ctx.fillStyle = '#2b2f36'; fillRound(-30, -62, 54, 6, 2);
  ctx.fillStyle = '#3a3f46'; fillRound(-16, -44, 14, 14, 3);                                        // empty seat
  for (const wx of [-20, 12]) { circle(wx, -6, 7, '#111'); circle(wx, -6, 3, '#9aa0a6'); }
  circle(-38, -40, 3, Math.floor(game.time * 3) % 2 ? '#ff9a1f' : '#8a4a10');                       // orange beacon
  ctx.restore();
}
function drawWave(w, t) {
  const st = waveNow(w, t), g = w.ground, x = w.x;
  if (st.state === 'swell') {                                        // the water bulging up at the edge of the quay
    const h = 6 + st.k * 16;
    ctx.fillStyle = 'rgba(47,143,184,0.85)';
    ctx.beginPath(); ctx.moveTo(x - 50, g + 14); ctx.quadraticCurveTo(x, g + 14 - h * 2, x + 50, g + 14); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x - 12, g + 12 - h, 24, 2);
  } else if (st.state === 'splash') {                                // a big white splash shooting up over the quay
    const k = st.k, h = Math.sin(Math.PI * Math.min(1, k * 1.3)) * 135;
    for (let i = -6; i <= 6; i++) {
      const sx = x + i * 9 + Math.sin(i * 3 + k * 6) * 3, sy = g + 10 - h * (1 - Math.abs(i) / 8) - Math.sin(i + k * 9) * 6;
      ctx.fillStyle = 'rgba(95,184,216,' + (0.75 * (1 - k * 0.8)) + ')';      // the column of water
      ctx.fillRect(sx - 5, sy, 10, g + 10 - sy);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * (1 - k * 0.6)) + ')';     // white foam on top
      ctx.beginPath(); ctx.arc(sx, sy, 10 - Math.abs(i) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
  }
}
// where a stall's pelican is (or null while it's away): every PELICAN_EVERY seconds it swoops
// down low over the awning to pinch a fish – watch out, it knocks the guinea pig off!
function pelicanPos(s, t) {
  const k = wrapX(t + s.k * 3.1, DKR.PELICAN_EVERY) / DKR.PELICAN_SWOOP;
  if (k > 1) return null;
  return { k, x: s.cx - 160 + k * 320, y: s.top - 16 - 190 * (1 - Math.sin(Math.PI * k)) };
}
function drawPelican(s, t) {                                         // now and then it swoops down and pinches a fish
  const pos = pelicanPos(s, t);
  if (!pos) return;
  const { k, x, y } = pos;
  const flap = Math.sin(t * 9) * (k > 0.4 && k < 0.6 ? 0.2 : 1);
  ctx.save(); ctx.translate(x, y);
  oval(0, 0, 16, 7, '#f4f1ea'); oval(13, -6, 6, 5.5, '#f4f1ea');
  poly([[17, -7], [36, -3], [17, -2]], '#f39c12'); oval(26, -1, 9, 3.5, '#f5b041');               // long beak with its pouch
  if (k > 0.5) { ctx.save(); ctx.translate(26, 2); oval(0, 0, 6, 2.4, '#9fb4c4'); ctx.restore(); }   // the stolen fish
  circle(14, -8, 1.2, '#111');
  ctx.fillStyle = '#d8d4cc'; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(8, -2); ctx.lineTo(-2 + flap * 4, -2 - 22 * flap); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2f36'; ctx.beginPath(); ctx.moveTo(-2 + flap * 4, -2 - 22 * flap); ctx.lineTo(1 + flap * 3, -2 - 15 * flap); ctx.lineTo(-5 + flap * 3, -2 - 15 * flap); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// ---------------------------------------------------------------------
//  The goal: a container on the quay with its doors open. The guinea pig
//  walks in, the doors shut, the big crane lifts it onto the ship's deck
//  – and off the ship sails with the guinea pig hidden inside.
// ---------------------------------------------------------------------
function crateScene() { const cs = game.state === 'levelDone' ? game.cutscene : null; return cs && cs.kind === 'theme' && game.level.theme === 'africa' ? cs : null; }
const GOAL_COLOR = '#e67e22';
// where everything is (from the G): the container's left end is at the G
function goalGeom(g) {
  const ground = g.y + g.h, boxL = g.x - 4, cx0 = boxL + DKR.BOX_W / 2, shipX = cx0 + 360;
  return { ground, boxL, cx0, shipX, deck: ground - 120, slotX: shipX + 98, boomY: ground - 330, carry: ground - 200 };
}
// where the container and the crane's spreader are at time t of the ending
function goalState(G, t, cs) {
  const C = DKR.CRATE, H = DKR.BOX_H, sm = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const above = b => b - H - 6, rest = G.boomY + 50;                 // (the spreader sits just on top of the roof)
  const S = { x: G.cx0, bottom: G.ground, hook: rest, on: false, doors: 1, shipDx: 0, onShip: false };
  if (!cs) return S;
  S.doors = 1 - sm((t - C.WALK_END) / (C.DOORS - C.WALK_END));
  if (t < C.DOORS) S.hook = rest;
  else if (t < C.HOOK_DOWN) S.hook = rest + (above(G.ground) - rest) * sm((t - C.DOORS) / (C.HOOK_DOWN - C.DOORS));
  else if (t < C.LIFT) { S.bottom = G.ground + (G.carry - G.ground) * sm((t - C.HOOK_DOWN) / (C.LIFT - C.HOOK_DOWN)); S.on = true; }
  else if (t < C.MOVE) { S.bottom = G.carry; S.x = G.cx0 + (G.slotX - G.cx0) * sm((t - C.LIFT) / (C.MOVE - C.LIFT)); S.on = true; }
  else if (t < C.DROP) { S.x = G.slotX; S.bottom = G.carry + (G.deck - G.carry) * sm((t - C.MOVE) / (C.DROP - C.MOVE)); S.on = true; }
  else { S.x = G.slotX; S.bottom = G.deck; S.onShip = true; S.hook = above(G.deck) + (rest - above(G.deck)) * sm((t - C.DROP - 0.2) / 0.8); }
  if (S.on) S.hook = above(S.bottom);
  if (t > C.SAIL) S.shipDx = 0.5 * 90 * (t - C.SAIL) ** 2;             // the ship slowly picks up speed
  return S;
}
function drawCrateGoal(g) {
  const cs = crateScene(), t = cs ? cs.t : 0, G = goalGeom(g), S = goalState(G, t, cs);
  drawCargoShip(G.shipX, G.ground, G.deck, S.shipDx);
  const bx = S.x + (S.onShip ? S.shipDx : 0);
  if (S.doors > 0) drawGoalDoors(bx - DKR.BOX_W / 2, S.bottom, S.doors);
  drawGoalBox(bx, S.bottom);
  drawGoalCrane(G, S);
}
// the big crane on the quay: tower by the container, boom reaching out over the ship
function drawGoalCrane(G, S) {
  const tx = G.boxL - 60, by = G.boomY, ground = G.ground, W = DKR.BOX_W, end = G.slotX + 130;
  ctx.fillStyle = '#e8b923';
  ctx.fillRect(tx - 14, by, 8, ground - by); ctx.fillRect(tx + 18, by, 8, ground - by);
  ctx.strokeStyle = '#c99a12'; ctx.lineWidth = 2.5; ctx.beginPath();
  for (let y = ground; y > by + 14; y -= 30) { ctx.moveTo(tx - 10, y); ctx.lineTo(tx + 22, y - 30); ctx.moveTo(tx + 22, y); ctx.lineTo(tx - 10, y - 30); }
  ctx.stroke();
  ctx.fillStyle = '#e8b923'; ctx.fillRect(tx - 70, by - 12, end - tx + 70, 14);                        // the boom
  ctx.strokeStyle = '#c99a12'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let x = tx + 30; x < end - 10; x += 28) { ctx.moveTo(x, by - 10); ctx.lineTo(x + 14, by); ctx.lineTo(x + 28, by - 10); }
  ctx.stroke();
  ctx.fillStyle = '#5a5f66'; ctx.fillRect(tx - 70, by - 8, 36, 24);                                      // counterweight
  ctx.fillStyle = '#d0a018'; ctx.fillRect(tx - 18, by - 36, 46, 26);                                     // operator's cab
  ctx.fillStyle = '#9fc4e0'; ctx.fillRect(tx - 12, by - 31, 34, 12);
  circle(end - 5, by - 16, 4, Math.floor(game.time * 2) % 2 ? '#ff4d4d' : '#7a1f1f');                   // red warning light
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(S.x - 16, by + 2, 32, 9);                                      // trolley, cables, spreader
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 1.6; ctx.beginPath();
  ctx.moveTo(S.x - 8, by + 11); ctx.lineTo(S.x - 20, S.hook); ctx.moveTo(S.x + 8, by + 11); ctx.lineTo(S.x + 20, S.hook); ctx.stroke();
  ctx.fillStyle = '#e8b923'; ctx.fillRect(S.x - W / 2 + 4, S.hook, W - 8, 6);
  ctx.fillStyle = '#c99a12'; ctx.fillRect(S.x - W / 2 + 4, S.hook + 4, W - 8, 2);
  if (S.on) { ctx.fillStyle = '#2b2f36'; for (const dx of [-W / 2 + 6, W / 2 - 10]) ctx.fillRect(S.x + dx, S.hook + 6, 4, 6); }   // twistlocks
}
// the container's doors (at its left end) swung open – k: 1 = wide open, 0 = shut
function drawGoalDoors(x, bottom, k) {
  const h = DKR.BOX_H, top = bottom - h, ox = x - 26 * k;
  const door = [[x, top + 1], [ox, top + 1 + 7 * k], [ox, bottom - 1 - 5 * k], [x, bottom - 1]];
  poly(door, GOAL_COLOR); poly(door, 'rgba(0,0,0,0.28)');
  ctx.strokeStyle = '#4a4f57'; ctx.lineWidth = 2;
  for (const f of [0.35, 0.7]) { const dx = x - 26 * k * f; ctx.beginPath(); ctx.moveTo(dx, top + 4 + 7 * k * f); ctx.lineTo(dx, bottom - 4 - 5 * k * f); ctx.stroke(); }
}
function drawGoalBox(cx, bottom) {
  drawContainerBox({ x: cx - DKR.BOX_W / 2, y: bottom, w: DKR.BOX_W, n: 3 });
}
function drawCargoShip(x, ground, deck, dx) {
  ctx.save(); ctx.translate(dx, 0);
  ctx.fillStyle = '#1f3c6e';                                         // hull
  ctx.beginPath(); ctx.moveTo(x - 90, deck); ctx.lineTo(x + 600, deck); ctx.lineTo(x + 600, ground + 40); ctx.lineTo(x - 60, ground + 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b5261e'; ctx.fillRect(x - 70, ground - 16, 670, 56);   // red bottom paint at the waterline
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x - 88, deck, 690, 5);
  for (let i = 0; i < 10; i++) circle(x - 40 + i * 50, deck + 40, 5, '#9fc4e0');                     // portholes
  const ccols = ['#c0392b', '#2980b9', '#27ae60', '#e67e22', '#8e44ad'];
  for (let i = 2; i < 5; i++) for (let s = 0; s < 2; s++) {          // big containers on deck (the first spot is kept free for ours)
    const bx = x + 30 + i * 68, by = deck - 34 - s * 34;
    ctx.fillStyle = ccols[(i * 2 + s) % ccols.length]; ctx.fillRect(bx, by, 64, 32);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let r = 5; r < 60; r += 7) ctx.fillRect(bx + r, by + 4, 2, 24);
  }
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x - 70, deck - 70, 70, 70);  // the bridge tower at the back
  ctx.fillStyle = '#1f3c6e'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 64 + i * 16, deck - 62, 12, 8);
  ctx.fillStyle = '#e8b923'; ctx.fillRect(x - 50, deck - 100, 26, 30);   // funnel
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(x - 50, deck - 104, 26, 6);
  for (let i = 0; i < 4; i++) {                                      // smoke
    const k = (game.time * 0.3 + i / 4) % 1;
    ctx.fillStyle = 'rgba(120,120,125,' + (0.4 * (1 - k)) + ')';
    ctx.beginPath(); ctx.arc(x - 37 - k * 60, deck - 110 - k * 60, 6 + k * 14, 0, Math.PI * 2); ctx.fill();
  }
  if (sunsetProgress(game.level) > 0.6) for (let i = 0; i < 4; i++) circle(x - 64 + i * 16 + 6, deck - 58, 3, '#ffe9a8');   // lights on in the evening
  if (dx > 0) {                                                      // churning white water at the stern as it sets off
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 6; i++) {
      const k = (game.time * 1.5 + i / 6) % 1;
      ctx.beginPath(); ctx.ellipse(x - 70 - k * 70, ground + 4 + (i % 2) * 6, 10 + k * 16, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
// the guinea pig walks into the container (it disappears behind its side wall)
function drawPigToCrate(p, cs) {
  if (cs.t >= DKR.CRATE.WALK_END) return;
  const G = goalGeom(game.level.goal), floor = G.ground;
  const from = cs.startX + p.w / 2, to = G.cx0 + 8;
  const k0 = Math.min(1, cs.t / DKR.CRATE.WALK_END), x = from + (to - from) * (k0 * (2 - k0));
  const size = p.w / 30, bob = Math.abs(Math.sin(cs.t * 14)) * 2;
  ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.beginPath(); ctx.ellipse(x, floor, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, floor - bob); ctx.scale((to >= from ? 1 : -1) * size, size);
  drawGuineaPig(cs.t * 22, false);
  ctx.restore();
  drawGoalBox(G.cx0, floor);                                         // the side wall goes over it
}

// ---------------------------------------------------------------------
//  Evening in the harbour (used by THEMES.africa.background): k = 0 .. 1
// ---------------------------------------------------------------------
function dakarSky(lv) { return typeof sunsetProgress === 'function' ? sunsetProgress(lv) : 0; }

// ---------------------------------------------------------------------
//  Hooking all of this into the game
// ---------------------------------------------------------------------
Object.assign(THEMES.africa, {
  letters: 'JLVMOR',
  mark: dkrMark,
  setup: dkrSetup,
  before: dkrBefore,
  after: dkrAfter,
  drawBack: dkrDrawBack,
  drawFront: dkrDrawFront,
  drawOver: dkrDrawOver,             // the containers' roofs and posts go over the guinea pig riding inside
  goal: drawCrateGoal,
  goalScene: {
    TOTAL: DKR.CRATE.TOTAL, BANNER_AT: DKR.CRATE.SAIL + 0.3, MSG: 'Stowed away on the ship!',
    update(cs) {
      const C = DKR.CRATE, dt = cs.t - (cs.prevT || 0);
      cs.prevT = cs.t;
      if (!cs.lid && cs.t >= C.WALK_END + 0.2) { cs.lid = true; playCrateLid(); }       // the doors shut behind it
      if (!cs.hook && cs.t >= C.HOOK_DOWN) { cs.hook = true; playCableClunk(); }
      if (!cs.drop && cs.t >= C.DROP) { cs.drop = true; playCableClunk(); }
      if (!cs.horn && cs.t >= C.SAIL - 0.4) { cs.horn = true; playShipHorn(); }
      // the camera turns to the crane and the ship, so the whole scene is in view
      const G = goalGeom(game.level.goal), target = clamp(G.cx0 - 230, 0, game.level.w * TILE - VIEW_W);
      cam.x += (target - cam.x) * Math.min(1, dt * 2.5);
    },
    drawPig: drawPigToCrate,
  },
});
