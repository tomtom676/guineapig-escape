'use strict';
// =====================================================================
//  caribbean.js – level 7, a harbour town in the Caribbean at sunrise
//  (extra letters in maps/level7.js):
//    K  the concrete quay where the container ship is unloaded (solid)
//    N  a colourful wooden house (solid): touching N's make one house.
//       Its top row gets a tin roof, there are shuttered windows, flower
//       boxes and a door at the bottom.
//    #  higher up: stacked crates of fruit (solid)
//    A  a coconut palm (the A is where its trunk stands): now and then a
//       coconut wobbles and drops – watch its shadow on the ground!
//       Its crown (2 tiles above the A, 5 tiles wide) is springy like the
//       date palms in the Sahara: land on it and it bounces you up.
//    M  a row of M's = a hammock between two palms (put an A under each
//       end): it's springy and bounces you up.
//    R  a row of R's = a washing line between two houses: a bit springy.
//    L  the wreck of a fishing boat on the beach (solid): touching L's make one
//       boat – its bottom 2 rows are the hull, L's above them the wheelhouse.
//    D  a steel drum (1 tile tall): land on it and it bounces you up –
//       each drum plays its own note, so hop along and play a tune!
//    J  a sea turtle in the water (put it in the bottom-but-one row): it
//       surfaces for a while – stand on its shell – then dives again.
//    E  a crab: it chases you when you're close, and touching it anywhere –
//       on top too – is deadly; ^ sea urchins (from the harbour look)
//  At the start the banana net from the ship is lowered onto the quay and
//  the guinea pig hops out (a rooster crows, it's dawn). At the end (G) a
//  seaplane takes it off to the Amazon.
// =====================================================================

const CRB = {
  COCO_EVERY: 5.5,       // a palm drops a coconut about this often (s)...
  COCO_WOBBLE: 1.1,      // ...it wobbles this long first (its shadow grows on the ground)
  HAMMOCK_BOUNCE: 760,   // how hard a hammock bounces you (a normal jump is 640)
  PALM_BOUNCE: 760,      // ...a palm's crown (like the date palms in the Sahara)
  LINE_BOUNCE: 560,      // ...a washing line
  DRUM_BOUNCE: 700,      // ...a steel drum
  TURTLE_UP: 3.2,        // a turtle stays up this long...
  TURTLE_SINK: 0.8,      // ...sinks this long (jump off!)...
  TURTLE_DOWN: 2.0,      // ...stays under this long...
  TURTLE_RISE: 0.6,      // ...and comes up again this long
  TURTLE_NEXT: 1.5,      // the next turtle along (to the right) comes up this much later
  TURTLE_SIZE: 1.5,      // how big the turtles are (1 = the old size; the shell you stand on grows with it)
  CRAB_SIZE: 0.7,        // how big the crabs are (1 = the normal enemy size)
  CRAB_CHASE_RANGE: 480, // a crab this close (px, about half a screen) scuttles after the guinea pig – even when
                         // it's up on a roof or a palm: then it waits underneath for it to come down...
  CRAB_CHASE_SPEED: 1.5, // ...this much faster than it normally walks (the guinea pig is still faster)
  CRAB_SPEED_MIN: 0.6,   // each crab has its own speed: from this much of the normal speed...
  CRAB_SPEED_MAX: 1.4,   // ...to this much (times CRAB_CHASE_SPEED when chasing – still slower than the guinea pig)
  CRAB_ANGRY_RANGE: 110, // a chasing crab gets angry (raises its claws and snaps them, clacking) only this close (px)
  CRAB_SINK: 22,        // crabs wade through the sea: this much of them (px) goes under water
  INTRO: { DOWN: 1.3, OPEN: 1.55, OUT: 1.7, UP: 3.2 },          // the start: the banana net lowered onto the quay
  // the ending, off in the seaplane: walk to the end of the beach, along the float to the door,
  // look back (a heart for the harbour), hop in, the door shuts, it waves from the window, the
  // engine coughs into life, the rope's cast off, it taxis away and takes off
  PLANE: { WALK_END: 0.7, FLOAT_END: 1.25, LOOK_END: 1.9, HOP_END: 2.25, DOOR_SHUT: 2.55, ENGINE: 2.8, CAST: 3.5, TAXI: 4.1, LIFT: 5.9, TOTAL: 8.8 },
};
const STEEL_NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];   // a happy pentatonic scale

// ---------------------------------------------------------------------
//  Reading the map
// ---------------------------------------------------------------------
function crbData(level) {
  return level.crb || (level.crb = { palms: [], leaves: new Map(), hammocks: [], hamTiles: new Set(), lines: [], lineTiles: new Set(), drums: [], drumTiles: new Map(),
    turtles: [], houses: new Set(), boatTiles: new Set(), quay: new Set(), notes: [], bits: [], t: 0, started: false, intro: 0 });
}
function crbMark(level, ch, tx, ty) {
  const d = crbData(level), key = tx + ',' + ty, cx = (tx + 0.5) * TILE;
  if (ch === 'N') { d.houses.add(key); return '#'; }
  if (ch === 'L') { d.boatTiles.add(key); return '#'; }
  if (ch === 'K') { d.quay.add(key); return '#'; }
  if (ch === 'A') {                                                  // a palm: its crown (2 tiles above the A) is a platform you can jump up onto
    const lean = d.palms.length % 2 ? 1 : -1, ly = ty - 2, crownTx = tx + lean;
    const pm = { x: cx, ground: (ty + 1) * TILE, top: ly * TILE, crownX: (crownTx + 0.5) * TILE, k: d.palms.length, timer: 1.5 + d.palms.length * 1.7, coco: null, lean, dip: 0 };
    if (ly >= 0) for (let x = crownTx - 2; x <= crownTx + 2; x++) {   // a big crown: 5 tiles of springy leaves (like the date palms in the Sahara)
      if (level.grid[ly] && level.grid[ly][x] === '.') { level.grid[ly][x] = '-'; d.leaves.set(x + ',' + ly, pm); }
    }
    d.palms.push(pm);
    return '.';
  }
  if (ch === 'M' || ch === 'R') {                                    // hammock / washing line: rows of springy tiles
    const set = ch === 'M' ? d.hamTiles : d.lineTiles, list = ch === 'M' ? d.hammocks : d.lines;
    set.add(key);
    const prev = list.find(r => r.ty === ty && r.r === tx - 1);
    if (prev) prev.r = tx; else list.push({ ty, l: tx, r: tx, dip: 0, dipX: cx, k: list.length });
    return '-';
  }
  if (ch === 'D') { const dr = { x: cx, top: ty * TILE, ground: (ty + 1) * TILE, dip: 0, ring: 0 }; d.drums.push(dr); d.drumTiles.set(key, dr); return '-'; }
  // (each turtle comes up TURTLE_NEXT s after the one to its left: hop from one to the next while both are up)
  if (ch === 'J') { d.turtles.push({ kind: 'turtle', cx, surface: ty * TILE + 10, ph: -d.turtles.length * CRB.TURTLE_NEXT, w: 66 * CRB.TURTLE_SIZE, h: 10 }); return '.'; }
  return '.';
}
function crbSetup(level) {
  const d = crbData(level);
  level.passUp = new Set([...d.hamTiles, ...d.lineTiles, ...d.leaves.keys()]);   // hammocks, washing lines and palm crowns: you jump up through them
  [...d.drums].sort((a, b) => a.x - b.x).forEach((dr, i) => { dr.note = STEEL_NOTES[i % STEEL_NOTES.length]; dr.hue = i % 5; });
  // houses: touching N tiles make one house (each gets its own colours); touching L tiles make one boat
  [d.houseOf, d.houseList] = crbGroups(d.houses);
  [d.boatOf, d.boatList] = crbGroups(d.boatTiles);
  level.wadeRow = level.h - 2;                                       // crabs wade through the sea at ground level (js/enemy.js)
  const st = level.start || { tx: 2, ty: level.h - 3 };
  d.net = { x: (st.tx + 0.5) * TILE, ground: (st.ty + 1) * TILE };
  for (const t of d.turtles) placeTurtle(t, 0);
  // every crab its own speed (spread out evenly, then shuffled so slow and quick ones are mixed along the level)
  const n = level.enemies.length;
  level.enemies.forEach((e, i) => {
    const k = n > 1 ? ((i * 3 + 1) % n) / (n - 1) : 0.5;
    e.crabK = CRB.CRAB_SPEED_MIN + (CRB.CRAB_SPEED_MAX - CRB.CRAB_SPEED_MIN) * k;
  });
}
// touching tiles of a set -> groups { id, tiles, x0, x1, y0, y1 } (and which group each tile is in)
function crbGroups(set) {
  const of = new Map(), list = [];
  for (const key of set) {
    if (of.has(key)) continue;
    const g = { id: list.length, tiles: [], x0: 1e9, x1: -1, y0: 1e9, y1: -1 }, stack = [key];
    of.set(key, g);
    while (stack.length) {
      const k = stack.pop(), [x, y] = k.split(',').map(Number);
      g.tiles.push(k); g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.y0 = Math.min(g.y0, y); g.y1 = Math.max(g.y1, y);
      for (const n of [(x + 1) + ',' + y, (x - 1) + ',' + y, x + ',' + (y + 1), x + ',' + (y - 1)]) if (set.has(n) && !of.has(n)) { of.set(n, g); stack.push(n); }
    }
    list.push(g);
  }
  return [of, list];
}
// how a turtle is doing: off = how far below the surface its shell is (0 = up, a platform)
function turtleNow(t, time) {
  const C = CRB, cyc = C.TURTLE_UP + C.TURTLE_SINK + C.TURTLE_DOWN + C.TURTLE_RISE, u = wrapX(time + t.ph, cyc);
  if (u < C.TURTLE_UP) return { state: 'up', off: 0, k: u / C.TURTLE_UP };
  if (u < C.TURTLE_UP + C.TURTLE_SINK) { const k = (u - C.TURTLE_UP) / C.TURTLE_SINK; return { state: 'sink', off: 30 * k * k, k }; }
  if (u < cyc - C.TURTLE_RISE) return { state: 'down', off: 40, k: (u - C.TURTLE_UP - C.TURTLE_SINK) / C.TURTLE_DOWN };
  const k = (u - (cyc - C.TURTLE_RISE)) / C.TURTLE_RISE;
  return { state: 'rise', off: 30 * (1 - k) * (1 - k), k };
}
function placeTurtle(t, time) {
  const st = turtleNow(t, time);
  t.state = st; t.x = t.cx - t.w / 2; t.y = t.surface - 12 + st.off;
}

// ---------------------------------------------------------------------
//  Sounds
// ---------------------------------------------------------------------
const playSteelPan = f => { gibTone(f, f * 0.996, 0.7, 'sine', 0.28); gibTone(f * 2, f * 1.995, 0.4, 'sine', 0.1); gibTone(f * 3.01, f * 3, 0.18, 'triangle', 0.04); };
const playRooster = () => {                                          // "cock-a-doodle-doo!"
  gibTone(520, 700, 0.12, 'sawtooth', 0.07); gibTone(700, 640, 0.14, 'sawtooth', 0.07, 0.14);
  gibTone(640, 920, 0.2, 'sawtooth', 0.07, 0.3); gibTone(920, 560, 0.55, 'sawtooth', 0.07, 0.5);
};
const playCoconut = () => { gibTone(200, 90, 0.12, 'square', 0.18); gibTone(900, 400, 0.05, 'triangle', 0.06, 0.02); };
const playClack = () => { gibTone(1900, 1500, 0.04, 'square', 0.06); gibTone(1300, 1000, 0.035, 'square', 0.05, 0.07); };   // claws: clack-clack!
const playHammock =() => { gibTone(180, 360, 0.22, 'triangle', 0.3); };
const playPlaneEngine = () => { gibTone(70, 150, 1.4, 'sawtooth', 0.12); gibTone(140, 300, 1.4, 'square', 0.04); };
const playCough = () => { for (let i = 0; i < 3; i++) gibTone(90 - i * 10, 50, 0.1, 'sawtooth', 0.14, i * 0.15); };   // the engine coughing: put-put-put
const playPlaneRoar =() => { gibTone(150, 190, 2.2, 'sawtooth', 0.12); gibTone(300, 380, 2.2, 'square', 0.04); };

// ---------------------------------------------------------------------
//  Update – before the guinea pig moves
// ---------------------------------------------------------------------
function crbBefore(lv, p, dt) {
  const d = lv.crb;
  if (!d) return;
  d.t += dt;
  // the start: the banana net comes down onto the quay; it hops out
  if (d.intro < CRB.INTRO.UP) {
    d.intro += dt;
    if (d.intro < 0.05 + dt && !d.crowed) { d.crowed = true; d.crowAt = 0.4; }
    if (d.intro < CRB.INTRO.OUT) {                                   // inside the net (hidden among the bananas)
      const n = netNow(d);
      p.x = d.net.x - p.w / 2; p.y = n.bottom - 8 - p.h; p.vx = 0; p.vy = 0; p.onGround = false; p.facing = 1; p.hidden = true;
    } else if (!d.hopped) { d.hopped = true; p.hidden = false; p.y = d.net.ground - 30 - p.h; p.vy = -420; p.vx = 60; playCoin(); }
  }
  if (d.crowAt !== undefined && d.t >= d.crowAt) { d.crowAt = undefined; d.crowT = d.t; playRooster(); }
  for (const b of d.bits) { b.t += dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  d.bits = d.bits.filter(b => b.t < b.life);
  for (const n of d.notes) { n.t += dt; n.y -= 40 * dt; n.x += Math.sin(n.t * 6 + n.k) * 20 * dt; }
  d.notes = d.notes.filter(n => n.t < 1.4);
  for (const r of [...d.hammocks, ...d.lines]) r.dip = Math.max(0, r.dip - dt * 2.2);
  for (const dr of d.drums) { dr.dip = Math.max(0, dr.dip - dt * 4); dr.ring = Math.max(0, dr.ring - dt * 1.5); }
  for (const pm of d.palms) pm.dip = Math.max(0, pm.dip - dt * 2);
  // coconuts: a palm now and then drops one
  for (const pm of d.palms) {
    const c = pm.coco;
    if (!c) {
      pm.timer -= dt;
      if (pm.timer <= 0) { pm.coco = { state: 'wobble', t: 0, x: pm.crownX - pm.lean * 6 + 8, y: pm.top + 26, vy: 0 }; }
    } else if (c.state === 'wobble') {
      c.t += dt;
      if (c.t >= CRB.COCO_WOBBLE) { c.state = 'fall'; c.t = 0; }
    } else if (c.state === 'fall') {
      c.vy += 1500 * dt; c.y += c.vy * dt;
      if (c.y >= pm.ground - 10) {
        c.y = pm.ground - 10; c.state = 'ground'; c.t = 0;
        if (Math.abs(p.x - c.x) < VIEW_W) playCoconut();
        crbSpray(d, c.x, pm.ground, 6, 0.4, '#e8cf8a');
      }
    } else if (c.state === 'ground') {
      c.t += dt; c.x += Math.max(0, 1 - c.t) * 30 * pm.lean * dt;  // it rolls a little, then splits
      if (c.t > 2.2) { pm.coco = null; pm.timer = CRB.COCO_EVERY * (0.8 + 0.4 * ((pm.k * 7) % 5) / 5); }
    }
  }
  // crabs: one that spots the guinea pig (not too far off, and not below it) scuttles after it –
  // up to the edge of a gap or a wall, or right under it when it's up on a roof or a palm:
  // there it stops and waits, snapping its claws
  lv.enemies.forEach((e, i) => {
    // in the sea it sinks down so only its eyes and claws poke out (it walks along the bottom)
    const inSea = tileAt(lv, Math.floor((e.x + e.w / 2) / TILE), lv.wadeRow) !== '#';
    e.sink = (e.sink || 0) + ((inSea ? CRB.CRAB_SINK : 0) - (e.sink || 0)) * Math.min(1, dt * 8);
    const k = e.crabK || 1;
    e.chaseDir = 0; e.speedK = k;
    if (!e.alive || !e.onGround || p.hidden || p.riding === e) return;
    const spread = ((i % 5) - 2) * 12;                               // (each crab waits a little to one side, so they don't all pile up in one spot)
    const dx = (p.x + p.w / 2 + spread) - (e.x + e.w / 2), dy = (p.y + p.h) - (e.y + e.h);
    if (Math.abs(dx) > CRB.CRAB_CHASE_RANGE || dy > TILE) return;
    if (Math.abs(dx) < 4) { e.chaseDir = e.dir; e.speedK = 0; return; }   // right under it: wait there
    const want = Math.sign(dx), aheadX = want > 0 ? e.x + e.w + 1 : e.x - 1, col = Math.floor(aheadX / TILE);
    const fy = Math.floor((e.y + e.h + 1) / TILE), floor = tileAt(lv, col, fy), body = tileAt(lv, col, Math.floor((e.y + e.h - 2) / TILE));
    const blocked = (floor !== '#' && floor !== '-' && fy !== lv.wadeRow) || body === '#';   // (the sea's no obstacle: crabs wade through it)
    e.dir = e.chaseDir = want;
    e.speedK = blocked ? 0 : CRB.CRAB_CHASE_SPEED * k;
  });
  // a chasing crab gets angry only when it's really close: then it snaps its claws, clacking
  // (you hear just one at a time, so it doesn't turn into a racket)
  let anyAngry = false;
  for (const e of lv.enemies) {
    const dist = Math.hypot((p.x + p.w / 2) - (e.x + e.w / 2), (p.y + p.h / 2) - (e.y + e.h / 2));
    e.angry = !!e.chaseDir && dist < CRB.CRAB_ANGRY_RANGE;
    if (e.angry) anyAngry = true;
  }
  d.clackT = (d.clackT || 0) - dt;
  if (anyAngry && d.clackT <= 0) { playClack(); d.clackT = 0.28 + Math.random() * 0.12; }
  // turtles surfacing and diving (carrying a guinea pig standing on one)
  for (const t of d.turtles) {
    const ox = t.x, oy = t.y, was = t.state && t.state.state;
    placeTurtle(t, d.t);
    t.dy = t.y - oy;
    if (t.state.state === 'rise' && was === 'down' && Math.abs(p.x - t.cx) < VIEW_W) gibSplash();
    if (t.state.state === 'sink' && was === 'up' && Math.abs(p.x - t.cx) < VIEW_W && typeof playGulp === 'function') playGulp();   // diving: blub-blub (js/sfx.js)
    if (p.riding === t) {
      if (t.state.off > 14) p.riding = null;                         // it dived: the guinea pig is in the water!
      else { moveX(p, lv, t.x - ox); p.y = t.y - p.h; }
    }
  }
}
function crbSpray(d, x, y, n, power, col) {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = (100 + Math.random() * 160) * power;
    d.bits.push({ x: x + (Math.random() - 0.5) * 16, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50 * power, t: 0, life: 0.5 + Math.random() * 0.4, r: 1.5 + Math.random() * 2, col });
  }
}
// where the banana net is at the start
function netNow(d) {
  const I = CRB.INTRO, t = d.intro, sm = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  let bottom = d.net.ground, open = 0;
  if (t < I.DOWN) bottom = d.net.ground - 160 * (1 - sm(t / I.DOWN));
  else open = sm((t - I.DOWN) / (I.OPEN - I.DOWN));
  const up = t > I.OUT ? sm((t - I.OUT) / (I.UP - I.OUT)) : 0;
  return { bottom, open, up, hook: bottom - 140 - up * 220 };       // (the crane's hook, high above the net)
}

// ---------------------------------------------------------------------
//  Update – after the guinea pig has moved. Returns true if it got hurt.
// ---------------------------------------------------------------------
function crbAfter(lv, p, wasRiding) {
  const d = lv.crb;
  if (!d) return false;
  if (p.vy >= 0) p.springy = false;
  for (const e of lv.enemies) if (e.chaseDir) e.dir = e.chaseDir;   // (a chasing crab keeps facing the guinea pig, even when it's waiting at an edge)
  for (const t of d.turtles) {                                       // standing on a turtle's shell (while it's up)
    if (t.state.off > 14) continue;
    const over = p.x < t.x + t.w && p.x + p.w > t.x;
    if (over && p.vy >= 0 && p.prevY + p.h <= t.y + 10 + Math.max(0, -(t.dy || 0)) && p.y + p.h >= t.y - 1) {
      if (wasRiding !== t) playVacuumLand();
      p.y = t.y - p.h; p.vy = 0; p.onGround = true; p.riding = t;
    }
  }
  for (const pm of d.palms) {                                        // a falling coconut: bonk!
    const c = pm.coco;
    if (c && c.state === 'fall') {
      const nx = clamp(c.x, p.x, p.x + p.w), ny = clamp(c.y, p.y, p.y + p.h);
      if ((nx - c.x) ** 2 + (ny - c.y) ** 2 < 10 * 10) return 'bonk';
    }
  }
  if (p.onGround && !p.riding) {                                     // springy things: hammocks, washing lines, steel drums
    const ty = Math.floor((p.y + p.h + 1) / TILE), col = Math.floor((p.x + p.w / 2) / TILE), key = col + ',' + ty, cx = p.x + p.w / 2;
    if (d.leaves.has(key)) {                                         // springy palm leaves: boing!
      p.vy = -CRB.PALM_BOUNCE; p.onGround = false; p.springy = true;
      d.leaves.get(key).dip = 1;
      playSpring();
    } else if (d.hamTiles.has(key)) {
      p.vy = -CRB.HAMMOCK_BOUNCE; p.onGround = false; p.springy = true;
      const r = d.hammocks.find(q => q.ty === ty && col >= q.l && col <= q.r); if (r) { r.dip = 1; r.dipX = cx; }
      playHammock();
    } else if (d.lineTiles.has(key)) {
      p.vy = -CRB.LINE_BOUNCE; p.onGround = false; p.springy = true;
      const r = d.lines.find(q => q.ty === ty && col >= q.l && col <= q.r); if (r) { r.dip = 1; r.dipX = cx; }
      playHammock();
    } else if (d.drumTiles.has(key)) {
      const dr = d.drumTiles.get(key);
      p.vy = -CRB.DRUM_BOUNCE; p.onGround = false; p.springy = true;
      dr.dip = 1; dr.ring = 1;
      playSteelPan(dr.note);
      for (let i = 0; i < 2; i++) d.notes.push({ x: dr.x + (i ? 12 : -10), y: dr.top - 8, t: 0, k: Math.random() * 6, hue: dr.hue });
    }
  }
  return false;
}

// ---------------------------------------------------------------------
//  The sky: sunrise the whole level (crbSky can still do the brighter morning)
// ---------------------------------------------------------------------
const CRB_SKY = [   // [k, sky top, sky bottom, sea top, sea bottom]
  [0.00, '#2e3466', '#f59a76', '#3a5a86', '#d98c6a'],
  [0.18, '#4a64a8', '#ffc58a', '#2f78a8', '#7fb5c4'],
  [0.40, '#3fa0e0', '#ffe9b8', '#1f8fc2', '#45c1d9'],
  [1.00, '#2fa8ee', '#c9f1ff', '#1f8fc2', '#45c1d9'],
];
function crbSky(k) {
  let i = 0;
  while (i < CRB_SKY.length - 2 && k > CRB_SKY[i + 1][0]) i++;
  const a = CRB_SKY[i], b = CRB_SKY[i + 1], f = clamp((k - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3, 4].map(j => mixColor(a[j], b[j], f));
}
function crbBackground(lv) {
  const k = 0, [top, bot, seaTop, seaBot] = crbSky(k), t = game.time;   // (k = 0: it stays sunrise the whole level)
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, top); sky.addColorStop(0.75, bot); sky.addColorStop(1, bot);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const dawn = clamp(1 - k / 0.3, 0, 1);
  if (dawn > 0) for (let i = 0; i < 30; i++) {                       // the last stars fading
    ctx.fillStyle = 'rgba(255,255,240,' + (dawn * 0.7 * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 3))) + ')';
    ctx.fillRect((i * 211 + 30) % VIEW_W, (i * 47) % 160, 1.6, 1.6);
  }
  const ground = floorScreenY(lv), horizon = ground - 150;
  // the sun just rising behind us (in the east, on the left) – it stays low and orange the whole level
  const sx = 170, sy = horizon + 30;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 220);
  glow.addColorStop(0, 'rgba(255,200,150,0.9)'); glow.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, sy, 220, 0, Math.PI * 2); ctx.fill();
  circle(sx, sy, 36, '#ff9a52');
  // fluffy trade-wind clouds, pink at dawn
  for (let i = 0; i < 6; i++) {
    const cx = wrapX(i * 260 - cam.x * 0.06 + t * 7, VIEW_W + 300) - 150, cy = 60 + (i % 3) * 34;
    const col = mixColor('#ffb3a7', '#ffffff', Math.min(1, k * 2.5));
    ctx.globalAlpha = 0.85;
    for (const [dx, dy, r] of [[0, 0, 22], [22, -10, 20], [44, 0, 24], [22, 6, 22]]) circle(cx + dx, cy + dy, r, col);
    ctx.globalAlpha = 1;
  }
  // a green volcanic island far away, with a little town and a white church
  const o1 = cam.x * 0.08;
  for (let i = -1; i < 3; i++) {
    const ix = i * 900 - wrapX(o1, 900) + 520;
    ctx.fillStyle = mixColor('#46607a', '#3f8a54', Math.min(1, k * 2));
    ctx.beginPath(); ctx.moveTo(ix - 230, horizon + 2); ctx.quadraticCurveTo(ix - 120, horizon - 40, ix - 40, horizon - 95); ctx.quadraticCurveTo(ix, horizon - 112, ix + 40, horizon - 92);
    ctx.quadraticCurveTo(ix + 140, horizon - 30, ix + 260, horizon + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,' + 0.5 * Math.min(1, k * 2) + ')'; oval(ix + 6, horizon - 118, 40, 10, ctx.fillStyle);   // a cloud on the peak
    for (let h = 0; h < 7; h++) { ctx.fillStyle = ['#f6d5a8', '#f3a6a0', '#a8e0e0', '#fff3c4'][h % 4]; ctx.fillRect(ix - 150 + h * 16, horizon - 10 - (h % 3) * 4, 10, 8); }
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(ix + 120, horizon - 22, 10, 18); poly([[ix + 118, horizon - 22], [ix + 125, horizon - 34], [ix + 132, horizon - 22]], '#f4f1ea');
  }
  // the turquoise sea, with the sun's glitter on it
  const sea = ctx.createLinearGradient(0, horizon, 0, VIEW_H);
  sea.addColorStop(0, seaTop); sea.addColorStop(1, seaBot);
  ctx.fillStyle = sea; ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  ctx.fillStyle = 'rgba(255,240,200,' + (0.35 + 0.3 * dawn) + ')';
  for (let i = 0; i < 14; i++) ctx.fillRect(sx - 30 + Math.sin(t * 2 + i) * 14 - i * 2, horizon + 6 + i * 8, 60 + i * 4, 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = 0; i < 28; i++) { const wx = wrapX(i * 89 - cam.x * 0.3 + Math.sin(t + i) * 6, VIEW_W), wy = horizon + 12 + (i * 37) % (ground - horizon - 10); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 6, wy - 3, wx + 12, wy); }
  ctx.stroke();
  // sailing boats and a little fishing boat bobbing at anchor
  const o2 = cam.x * 0.25;
  for (let i = -1; i < 4; i++) {
    const bx = i * 420 - wrapX(o2, 420) + 200, by = horizon + 26 + (i % 2) * 18, bob = Math.sin(t * 1.4 + i) * 2;
    poly([[bx - 24, by + bob], [bx + 24, by + bob], [bx + 16, by + 9 + bob], [bx - 16, by + 9 + bob]], ['#f4f1ea', '#2e86c1', '#e74c3c', '#f1c40f'][(i + 8) % 4]);
    ctx.fillStyle = '#5a4030'; ctx.fillRect(bx - 1, by - 40 + bob, 2, 40);
    poly([[bx + 1, by - 38 + bob], [bx + 1, by - 2 + bob], [bx + 22, by - 4 + bob]], '#fdfbf6');
    poly([[bx - 1, by - 34 + bob], [bx - 1, by - 4 + bob], [bx - 16, by - 4 + bob]], 'rgba(253,251,246,0.85)');
  }
  // palms along the beach behind
  const o3 = cam.x * 0.6;
  for (let i = -1; i < 5; i++) {
    const px = i * 300 - wrapX(o3, 300) + 140, sway = Math.sin(t * 1.2 + i) * 0.06;
    ctx.strokeStyle = mixColor('#5a4a3a', '#8a6a44', Math.min(1, k * 2)); ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, ground); ctx.quadraticCurveTo(px + 18, ground - 80, px + 4, ground - 150); ctx.stroke(); ctx.lineCap = 'butt';
    for (let f = 0; f < 6; f++) {
      ctx.save(); ctx.translate(px + 4, ground - 150); ctx.rotate(f * 1.05 + sway);
      oval(28, 0, 30, 7, mixColor('#2f5a3a', f % 2 ? '#3f9a4a' : '#2f8a3a', Math.min(1, k * 2)), 0.25);
      ctx.restore();
    }
  }
  // frigatebirds gliding high up
  ctx.strokeStyle = 'rgba(30,30,40,0.6)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 2; i++) {
    const gx = wrapX(i * 470 + t * 18, VIEW_W + 100) - 50, gy = 70 + i * 40 + Math.sin(t * 0.7 + i) * 10;
    ctx.beginPath(); ctx.moveTo(gx - 16, gy - 2); ctx.lineTo(gx - 6, gy - 6); ctx.lineTo(gx, gy); ctx.lineTo(gx + 6, gy - 6); ctx.lineTo(gx + 16, gy - 2); ctx.stroke();
  }
}

// ---------------------------------------------------------------------
//  Tiles
// ---------------------------------------------------------------------
const CRB_HOUSE_COLS = [['#f7b5c4', '#5bb5b0'], ['#8ed6cf', '#e86a5a'], ['#ffe08a', '#3f86c4'], ['#c6e88a', '#b5527a'], ['#d7c4f0', '#e8a23a'], ['#ffc29a', '#2e9a6a']];
function crbTile(lv, t, tx, ty, x, y) {
  const d = lv.crb, key = tx + ',' + ty;
  if (!d) return THEMES.harbour.baseTile(lv, t, tx, ty, x, y);
  if (t === '-' && (d.hamTiles.has(key) || d.lineTiles.has(key) || d.drumTiles.has(key) || d.leaves.has(key))) return;   // (drawn whole)
  if (t === '#' && d.houses.has(key)) return drawCrbHouseTile(lv, d, tx, ty, x, y);
  if (t === '#' && d.boatTiles.has(key)) return drawCrbBoatTile(d, key);
  if (t === '#' && d.quay.has(key)) return drawQuayTile(lv, d, tx, ty, x, y);
  if (t === '#' && ty < lv.h - 2) return drawCrateTile(lv, tx, ty, x, y);
  THEMES.harbour.baseTile(lv, t, tx, ty, x, y);
}
// A house is drawn whole (by the first of its tiles that's drawn): however many tiles tall it
// is, it has only 1 or 2 tall floors – a door and windows downstairs, a balcony and windows upstairs.
function drawCrbHouseTile(lv, d, tx, ty, x, y) {
  const h = d.houseOf.get(tx + ',' + ty);
  if (!d.drawnHouses) d.drawnHouses = new Set();
  if (d.drawnHouses.has(h)) return;
  d.drawnHouses.add(h);
  drawCrbHouse(h);
}
function drawCrbHouse(h) {
  const [wall, trim] = CRB_HOUSE_COLS[h.id % CRB_HOUSE_COLS.length];
  const X = h.x0 * TILE, Y = h.y0 * TILE, W = (h.x1 - h.x0 + 1) * TILE, H = (h.y1 - h.y0 + 1) * TILE, cols = h.x1 - h.x0 + 1;
  const floors = H >= 3 * TILE ? 2 : 1, fh = H / floors;
  ctx.fillStyle = wall; ctx.fillRect(X, Y, W, H);
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = Y + 7; y < Y + H; y += 8) ctx.fillRect(X, y, W, 1.5);   // wooden siding
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(X, Y, 3, H);
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(X + W - 3, Y, 3, H);
  const wh = Math.min(fh - 26, 64), mid = Math.floor(cols / 2);
  for (let f = 0; f < floors; f++) {
    const top = Y + f * fh, ground = f === floors - 1;
    const wy = top + (fh - wh) / 2 + (ground ? 2 : 4);
    for (let c = 0; c < cols; c++) {
      const cx = X + (c + 0.5) * TILE;
      if (ground && c === mid) {                                     // the front door, with a little step and a lamp
        const dh = Math.min(fh - 6, 56), dy = top + fh - dh;
        ctx.fillStyle = trim; fillRound(cx - 11, dy, 22, dh, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(cx - 8, dy + 4, 6, dh * 0.35); ctx.fillRect(cx + 2, dy + 4, 6, dh * 0.35);
        circle(cx + 6, dy + dh * 0.6, 1.8, '#f1c40f');
        ctx.fillStyle = '#c9b89a'; ctx.fillRect(cx - 14, top + fh - 3, 28, 3);
        circle(cx + 17, dy + 4, 3, '#f7dc6f');                       // a little lamp by the door
      } else if (ground ? (c % 2 === 1 || cols <= 3) : c % 2 === 0) {
        drawCrbWindow(cx, wy, wh, trim, ground && (c + h.id) % 3 !== 0, c + f);   // (upstairs: tall windows onto the balcony)
      }
    }
    if (!ground) {                                                   // a white balcony railing along the upper floor
      const by = top + fh - 4;
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(X, by + 3, W, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 3, by - 14, W + 6, 3); ctx.fillRect(X - 3, by, W + 6, 4);
      for (let bx = X + 2; bx < X + W; bx += 7) ctx.fillRect(bx, by - 12, 2, 12);
    }
  }
  // corrugated tin roof with a white fretwork trim under it
  ctx.fillStyle = ['#c0392b', '#2e8b57', '#d35400', '#2471a3'][h.id % 4];
  ctx.fillRect(X - 5, Y - 7, W + 10, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; for (let i = 0; i < W + 10; i += 5) ctx.fillRect(X - 5 + i, Y - 7, 2, 9);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < W / 8; i++) { ctx.beginPath(); ctx.arc(X + 4 + i * 8, Y + 2, 3.5, 0, Math.PI); ctx.fill(); }
  // bougainvillea climbing up the right corner
  for (let i = 0; i < Math.floor(H / 6); i++) circle(X + W - 3 + Math.sin(i * 2.1 + h.id) * 4, Y + 8 + i * 6, 3, i % 2 ? '#e84393' : '#d63384');
  ctx.fillStyle = '#3f9a4a'; for (let i = 0; i < H / 14; i++) ctx.fillRect(X + W - 6, Y + 10 + i * 14, 5, 2);
}
// The wreck of a fishing boat on the beach (L tiles, drawn whole like the houses): its bottom 2 rows
// are the hull – the deck's on top – and any L's above that are the wheelhouse.
function drawCrbBoatTile(d, key) {
  const b = d.boatOf.get(key);
  if (!d.drawnHouses) d.drawnHouses = new Set();
  if (d.drawnHouses.has(b)) return;
  d.drawnHouses.add(b);
  drawCrbBoat(d, b);
}
function drawCrbBoat(d, b) {
  let hx0 = 1e9, hx1 = -1, cx0 = 1e9, cx1 = -1, cy0 = 1e9;
  for (const k of b.tiles) {
    const [x, y] = k.split(',').map(Number);
    if (y >= b.y1 - 1) { hx0 = Math.min(hx0, x); hx1 = Math.max(hx1, x); }
    else { cx0 = Math.min(cx0, x); cx1 = Math.max(cx1, x); cy0 = Math.min(cy0, y); }
  }
  const X = hx0 * TILE, R = (hx1 + 1) * TILE, deck = (b.y1 - 1) * TILE, bottom = (b.y1 + 1) * TILE, t = game.time;
  const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5; return s - Math.floor(s); };   // (the same "random" damage every frame)
  // the mast, snapped off: a jagged stump, the top half fallen across the deck, a torn rag still on it
  const mx = X + 40;
  ctx.fillStyle = '#5e4630';
  ctx.beginPath(); ctx.moveTo(mx - 3, deck); ctx.lineTo(mx - 3, deck - 70); ctx.lineTo(mx - 1, deck - 76); ctx.lineTo(mx + 1, deck - 68); ctx.lineTo(mx + 3, deck - 79); ctx.lineTo(mx + 3, deck); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(mx + 14, deck - 6); ctx.rotate(-0.28);
  ctx.fillRect(0, -3, 120, 6); ctx.fillStyle = '#4a3726'; for (let i = 0; i < 4; i++) ctx.fillRect(4 + i * 3, -3, 1.5, 6);   // (splintered end)
  ctx.restore();
  ctx.fillStyle = 'rgba(190,170,120,0.85)';                          // what's left of the flag
  ctx.beginPath(); ctx.moveTo(mx + 3, deck - 66); ctx.lineTo(mx + 18, deck - 62 + Math.sin(t * 4) * 2); ctx.lineTo(mx + 12, deck - 58); ctx.lineTo(mx + 20, deck - 54 + Math.sin(t * 4 + 1) * 2); ctx.lineTo(mx + 3, deck - 52); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,45,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath();   // a loose stay hanging down
  ctx.moveTo(mx, deck - 70); ctx.quadraticCurveTo(mx + 30, deck - 20, mx + 22, deck + 18); ctx.stroke();
  // the wheelhouse: peeling, its windows broken, one boarded up, the door hanging off, the roof rusted through
  if (cx1 >= 0) {
    const WX = cx0 * TILE + 4, WW = (cx1 - cx0 + 1) * TILE - 8, WY = cy0 * TILE, WH = deck - WY;
    ctx.fillStyle = '#c9c4b4'; ctx.fillRect(WX, WY, WW, WH);
    ctx.fillStyle = '#8a7a62'; for (let i = 0; i < 6; i++) fillRound(WX + rnd(i) * (WW - 20), WY + 6 + rnd(i + 9) * (WH - 20), 8 + rnd(i + 3) * 14, 5 + rnd(i + 5) * 8, 3);   // bare wood
    ctx.fillStyle = 'rgba(140,70,30,0.35)'; for (let i = 0; i < 4; i++) ctx.fillRect(WX + 8 + i * WW / 4, WY + 34, 3, 18 + rnd(i + 20) * 20);   // rust streaks
    const ww = (WW - 20) / 3 - 8;
    for (let i = 0; i < 3; i++) {
      const wx = WX + 10 + i * (WW - 20) / 3, wy = WY + 14;
      ctx.fillStyle = '#1c2630'; fillRound(wx, wy, ww, 20, 3);
      if (i === 1) {                                                 // boarded up
        ctx.fillStyle = '#7a5a3a'; ctx.save(); ctx.translate(wx + ww / 2, wy + 10);
        ctx.rotate(0.25); ctx.fillRect(-ww / 2 - 4, -8, ww + 8, 5); ctx.rotate(-0.5); ctx.fillRect(-ww / 2 - 4, 3, ww + 8, 5); ctx.restore();
      } else {                                                       // shards of glass left in the frame
        ctx.fillStyle = 'rgba(160,200,220,0.45)';
        poly([[wx, wy], [wx + ww * 0.5, wy], [wx, wy + 12]], ctx.fillStyle);
        poly([[wx + ww, wy + 20], [wx + ww, wy + 6], [wx + ww * 0.6, wy + 20]], ctx.fillStyle);
      }
    }
    // the door hanging off one hinge
    ctx.fillStyle = '#1c2630'; ctx.fillRect(WX + WW / 2 - 10, WY + 40, 20, WH - 40);
    ctx.save(); ctx.translate(WX + WW / 2 - 10, WY + 42); ctx.rotate(-0.35);
    ctx.fillStyle = '#5b7f94'; fillRound(-2, 0, 18, WH - 44, 2); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(2, 6, 10, 2); ctx.restore();
    // the roof: rusty, with holes, one corner bent up
    ctx.fillStyle = '#8a4a2a'; ctx.fillRect(WX - 6, WY - 6, WW - 10, 8);
    poly([[WX + WW - 16, WY - 6], [WX + WW + 8, WY - 16], [WX + WW + 10, WY - 9], [WX + WW - 16, WY + 2]], '#7a3f22');
    ctx.fillStyle = 'rgba(40,20,10,0.6)'; for (let i = 0; i < 3; i++) ctx.fillRect(WX + 14 + i * 46, WY - 4, 7 + rnd(i + 30) * 8, 4);
    // seaweed hanging off the roof edge
    ctx.strokeStyle = '#3d6b3a'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) { const sx = WX + 6 + rnd(i + 40) * (WW - 12); ctx.beginPath(); ctx.moveTo(sx, WY); ctx.quadraticCurveTo(sx + 4 + Math.sin(t * 1.5 + i) * 2, WY + 10, sx - 2, WY + 18 + rnd(i + 44) * 12); ctx.stroke(); }
  }
  // what's left of the deck rail: a few crooked posts
  ctx.fillStyle = '#b8b2a2';
  for (let i = 0; i < 9; i++) {
    if (rnd(i + 50) < 0.35) continue;
    const px = X + 6 + i * (R - X - 40) / 8;
    ctx.save(); ctx.translate(px, deck); ctx.rotate((rnd(i + 60) - 0.5) * 0.7); ctx.fillRect(-1, -6 - rnd(i + 70) * 6, 2, 6 + rnd(i + 70) * 6); ctx.restore();
  }
  ctx.fillRect(X + 60, deck - 11, 70, 2); ctx.fillRect(R - 150, deck - 10, 46, 2);
  // the hull: faded turquoise paint peeling off the planks, a big hole stove in, barnacles and weed
  const hull = () => { ctx.beginPath(); ctx.moveTo(X - 6, deck - 4); ctx.lineTo(R + 14, deck - 14); ctx.quadraticCurveTo(R + 4, bottom - 18, R - 30, bottom - 2);
    ctx.lineTo(X + 10, bottom - 2); ctx.quadraticCurveTo(X - 2, bottom - 20, X - 6, deck - 4); ctx.closePath(); };
  ctx.save(); hull(); ctx.fillStyle = '#6e9c92'; ctx.fill(); ctx.clip();
  ctx.fillStyle = '#8a6a44'; for (let i = 0; i < 9; i++) fillRound(X + rnd(i + 80) * (R - X), deck + rnd(i + 90) * 44, 14 + rnd(i + 100) * 30, 6 + rnd(i + 110) * 8, 3);   // bare wood
  ctx.fillStyle = 'rgba(230,225,210,0.55)'; ctx.fillRect(X - 10, deck + 6, R - X + 30, 5);   // the old white stripe
  ctx.fillStyle = '#7a3a2a'; ctx.fillRect(X - 10, bottom - 16, R - X + 30, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = X; x < R + 20; x += 22) ctx.fillRect(x, deck, 1.5, bottom - deck);   // planks
  ctx.fillStyle = 'rgba(140,70,30,0.4)'; for (let i = 0; i < 3; i++) ctx.fillRect(X + 92 + i * 34 - 2, deck + 34, 4, 20);   // rust under the portholes
  // the hole: dark inside, broken plank ends sticking out
  const hx = X + (R - X) * 0.62, hy = deck + 26;
  ctx.fillStyle = '#1a1410';
  ctx.beginPath(); ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 20, hy - 14); ctx.lineTo(hx - 6, hy - 8); ctx.lineTo(hx + 8, hy - 18); ctx.lineTo(hx + 30, hy - 6);
  ctx.lineTo(hx + 26, hy + 12); ctx.lineTo(hx + 6, hy + 20); ctx.lineTo(hx - 14, hy + 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6a44'; poly([[hx - 30, hy - 2], [hx - 10, hy + 2], [hx - 28, hy + 4]], '#8a6a44'); poly([[hx + 26, hy + 6], [hx + 4, hy + 4], [hx + 22, hy + 10]], '#7a5a3a'); poly([[hx - 4, hy - 8], [hx + 2, hy + 6], [hx + 6, hy - 12]], '#8a6a44');
  // barnacles along the waterline and weed draped on the keel
  for (let i = 0; i < 26; i++) circle(X + 14 + rnd(i + 120) * (R - X - 40), bottom - 18 + rnd(i + 140) * 8, 1.5 + rnd(i + 160) * 2, i % 3 ? '#d9d3c3' : '#b8b0a0');
  ctx.restore();
  ctx.strokeStyle = '#3d6b3a'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i++) { const sx = X + 20 + rnd(i + 180) * (R - X - 60); ctx.beginPath(); ctx.moveTo(sx, bottom - 20); ctx.quadraticCurveTo(sx + 5, bottom - 10, sx - 1, bottom - 2); ctx.stroke(); }
  // the name, half worn away
  ctx.fillStyle = 'rgba(240,235,220,0.6)'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('IS  BE A', R - 80, deck + 32);
  for (let i = 0; i < 3; i++) {                                      // portholes, one smashed
    circle(X + 90 + i * 34, deck + 30, 5, i === 1 ? '#1a1410' : '#7f95a0');
    ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X + 90 + i * 34, deck + 30, 5, 0, Math.PI * 2); ctx.stroke();
  }
  // half sunk in the sand: a heap drifted up against it
  ctx.fillStyle = '#e8cf8a';
  ctx.beginPath(); ctx.moveTo(X - 20, bottom); ctx.quadraticCurveTo(X + 20, bottom - 16, X + 70, bottom - 8); ctx.quadraticCurveTo((X + R) / 2, bottom - 2, R - 80, bottom - 10);
  ctx.quadraticCurveTo(R - 30, bottom - 18, R + 20, bottom); ctx.closePath(); ctx.fill();
  // an old crate and a broken oar washed up by it
  ctx.fillStyle = '#9a7a4e'; ctx.save(); ctx.translate(R + 26, bottom - 7); ctx.rotate(0.2); ctx.fillRect(-9, -9, 18, 14); ctx.restore();
  ctx.fillStyle = '#7a5a3a'; ctx.save(); ctx.translate(X - 26, bottom - 3); ctx.rotate(-0.12); ctx.fillRect(-26, -2, 40, 3); ctx.fillRect(10, -5, 14, 8); ctx.restore();
}
// a tall window with open louvred shutters (and maybe a flower box); (cx, y) = its top middle, wh = its height
function drawCrbWindow(cx, y, wh, trim, flowers, seed) {
  ctx.fillStyle = '#2a3a48'; ctx.fillRect(cx - 8, y, 16, wh);
  ctx.fillStyle = 'rgba(255,240,190,0.35)'; ctx.fillRect(cx - 7, y + 1, 5, wh * 0.4);
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(cx - 1, y, 2, wh); ctx.fillRect(cx - 8, y + wh * 0.45, 16, 1.5);
  ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = 1.5; ctx.strokeRect(cx - 8, y, 16, wh);
  ctx.fillStyle = trim; ctx.fillRect(cx - 15, y - 1, 6, wh + 2); ctx.fillRect(cx + 9, y - 1, 6, wh + 2);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let i = 3; i < wh; i += 3) { ctx.fillRect(cx - 15, y + i, 6, 1); ctx.fillRect(cx + 9, y + i, 6, 1); }
  if (flowers) {
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(cx - 10, y + wh, 20, 4);
    for (let i = 0; i < 4; i++) circle(cx - 7 + i * 5, y + wh - 1, 2.4, ['#e84393', '#f1c40f', '#ff6b6b', '#fd79a8'][(i + seed) % 4]);
    ctx.fillStyle = '#3f9a4a'; ctx.fillRect(cx - 9, y + wh - 1, 18, 1.5);
  }
}
function drawQuayTile(lv, d, tx, ty, x, y) {
  ctx.fillStyle = '#a9a294'; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + (tx * 13) % 26, y + 14, 5, 2); ctx.fillRect(x, y + TILE - 1, TILE, 1);
  if (!d.quay.has(tx + ',' + (ty - 1))) {
    ctx.fillStyle = '#c8c1b2'; ctx.fillRect(x, y, TILE, 4);
    ctx.fillStyle = '#e8c547'; ctx.fillRect(x, y + 5, TILE, 2);
    if (tx % 6 === 1) { ctx.fillStyle = '#3a3f46'; fillRound(x + 8, y - 12, 16, 12, 4); ctx.fillRect(x + 6, y - 14, 20, 4); }   // a bollard
  }
}
function drawCrateTile(lv, tx, ty, x, y) {                          // a wooden crate of fruit
  ctx.fillStyle = '#c9965a'; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = '#a8763f'; for (let i = 0; i < 4; i++) ctx.fillRect(x, y + 2 + i * 8, TILE, 2);
  ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
  if (tileAt(lv, tx, ty - 1) !== '#') {                              // fruit heaped on top
    const kind = (tx * 3 + ty) % 3;
    for (let i = 0; i < 4; i++) {
      if (kind === 0) { ctx.save(); ctx.translate(x + 6 + i * 7, y + 1); ctx.rotate(-0.6 + i * 0.3); oval(0, -2, 3, 7, '#f1c40f'); ctx.restore(); }   // bananas
      else circle(x + 6 + i * 7, y - 1, 4, kind === 1 ? ['#ff8c42', '#e74c3c'][i % 2] : '#8bc34a');   // mangoes / limes
    }
  }
  ctx.fillStyle = 'rgba(60,30,10,0.45)'; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ((tx + ty) % 2 === 0) ctx.fillText('FRUTA', x + TILE / 2, y + TILE / 2 + 2);
}

// ---------------------------------------------------------------------
//  Drawing the things in town
// ---------------------------------------------------------------------
// behind the tiles: the container ship and the crane at the start, palms, hammocks, washing lines, drums
function crbDrawBack(lv) {
  const d = lv.crb;
  if (!d) return;
  d.drawnHouses = new Set();                                         // (each house is drawn whole, once per frame – see drawCrbHouseTile)
  const ground = (lv.h - 2) * TILE, t = game.time;
  // the container ship it came on, moored along the quay (its bow just in view at the start)
  const sx = d.net.x + 140;
  ctx.fillStyle = '#1f3c6e'; ctx.beginPath(); ctx.moveTo(-900, ground - 150); ctx.lineTo(sx - 300, ground - 150); ctx.quadraticCurveTo(sx - 230, ground - 140, sx - 200, ground - 40); ctx.lineTo(-900, ground - 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b5261e'; ctx.fillRect(-900, ground - 60, sx - 300 + 900 + 70, 20);
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-900, ground - 152, sx - 300 + 900, 5);
  const cols = ['#b5261e', '#2468a8', '#2e8b57', '#d9822b', '#16a085', '#7f8c8d'];
  for (let i = 0; i < 8; i++) for (let s = 0; s < 3; s++) { const bx = -880 + i * 70, by = ground - 152 - (s + 1) * 30; if (bx + 64 > sx - 310) continue; ctx.fillStyle = cols[(i * 2 + s) % cols.length]; ctx.fillRect(bx, by, 64, 28); ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let r = 4; r < 60; r += 7) ctx.fillRect(bx + r, by + 3, 2, 22); }
  // the quay crane that just unloaded the bananas
  const cx = d.net.x, boomY = ground - 330, n = netNow(d), legL = cx - 170, legR = cx + 60;
  ctx.fillStyle = '#e8b923';
  for (const lx of [legL, legR]) {                                  // two lattice legs
    ctx.fillStyle = '#e8b923'; ctx.fillRect(lx - 8, boomY, 6, ground - boomY); ctx.fillRect(lx + 12, boomY, 6, ground - boomY);
    ctx.strokeStyle = '#c99a12'; ctx.lineWidth = 2; ctx.beginPath();
    for (let y = ground; y > boomY + 14; y -= 24) { ctx.moveTo(lx - 5, y); ctx.lineTo(lx + 15, y - 24); ctx.moveTo(lx + 15, y); ctx.lineTo(lx - 5, y - 24); }
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b923'; ctx.fillRect(legL - 8, boomY + 40, legR - legL + 26, 8);   // a cross beam between them
  ctx.fillStyle = '#d0a018'; ctx.fillRect(legR - 14, boomY - 34, 40, 24); ctx.fillStyle = '#9fc4e0'; ctx.fillRect(legR - 8, boomY - 30, 28, 10);   // the operator's cab
  ctx.fillStyle = '#e8b923'; ctx.fillRect(legL - 260, boomY - 12, legR - legL + 340, 14);
  ctx.fillStyle = '#5a5f66'; ctx.fillRect(legR + 40, boomY - 8, 34, 24);
  circle(legL - 256, boomY - 16, 4, Math.floor(t * 2) % 2 ? '#ff4d4d' : '#7a1f1f');
  const hook = n.hook;
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(cx - 14, boomY + 2, 28, 9);
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, boomY + 11); ctx.lineTo(cx, hook); ctx.stroke();
  // the bananas left on the quay
  if (d.intro >= CRB.INTRO.OPEN) drawBananaHeap(d.net.x, d.net.ground);
  // the rooster on a bollard, crowing at dawn
  drawRooster(d.net.x + 150, d.net.ground - 12, d.crowT !== undefined && d.t - d.crowT < 1.1);
  for (const pm of d.palms) drawCoconutPalm(pm);
  for (const r of d.hammocks) drawHammock(lv, r);
  for (const r of d.lines) drawWashingLine(lv, r);
  for (const dr of d.drums) drawSteelDrum(dr);
}
function drawBananaHeap(x, ground) {
  for (const [dx, dy, s] of [[-26, 0, 1], [-8, 0, 1.1], [12, 0, 1], [28, 0, 0.9], [-16, -14, 1], [4, -16, 1.1], [20, -12, 0.9]]) {
    ctx.save(); ctx.translate(x + dx, ground - 6 + dy); ctx.scale(s, s);
    for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate(-0.8 + i * 0.4); oval(0, -8, 3.6, 10, i % 2 ? '#e8d24a' : '#c9d34a'); ctx.restore(); }
    ctx.fillStyle = '#6b5236'; ctx.fillRect(-2, -3, 4, 5);
    ctx.restore();
  }
}
function drawRooster(x, y, crowing) {
  ctx.fillStyle = '#3a3f46'; fillRound(x - 10, y, 20, 12, 4); ctx.fillRect(x - 12, y - 2, 24, 4);   // the bollard it stands on
  ctx.save(); ctx.translate(x, y - 2);
  ctx.strokeStyle = '#e0a020'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-2, -6); ctx.moveTo(3, 0); ctx.lineTo(3, -6); ctx.stroke();
  for (const [a, c] of [[-2.4, '#1e6b3a'], [-2.0, '#2a3a8a'], [-1.6, '#1e6b3a']]) { ctx.save(); ctx.translate(-6, -14); ctx.rotate(a); oval(8, 0, 9, 3, c); ctx.restore(); }   // tail feathers
  oval(0, -13, 9, 7, '#b5461e'); oval(-2, -12, 5, 4, '#d9822b');
  const head = crowing ? -0.5 : 0;
  ctx.save(); ctx.translate(6, -19); ctx.rotate(head);
  oval(0, 0, 4.5, 5, '#c0581e'); poly([[-1, -5], [1, -9], [3, -5], [5, -8], [5, -3]], '#e02020');   // comb
  poly([[4, -1], [9, crowing ? -3 : 0], [4, 1.5]], '#f1c40f');
  if (crowing) poly([[4, 1.5], [9, 3], [4, 2.5]], '#f1c40f');
  oval(4, 4, 1.6, 2.4, '#e02020'); circle(2, -1, 1, '#111');
  ctx.restore();
  ctx.restore();
  if (crowing) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('♪', x + 18, y - 34 - Math.sin(game.time * 8) * 3); }
}
function drawCoconutPalm(pm) {
  const g = pm.ground, x = pm.x, top = pm.top + 8 + pm.dip * 6, lean = pm.lean, sway = Math.sin(game.time * 1.3 + pm.k) * 0.05;
  const tx = pm.crownX;
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, g); ctx.quadraticCurveTo(x + lean * 2, (g + top) / 2, tx, top); ctx.stroke();
  ctx.strokeStyle = '#6f5235'; ctx.lineWidth = 2;
  for (let i = 1; i < 9; i++) { const k = i / 9, bx = x + (tx - x) * k * k, by = g - (g - top) * k; ctx.beginPath(); ctx.moveTo(bx - 6, by); ctx.lineTo(bx + 6, by - 3); ctx.stroke(); }
  ctx.lineCap = 'butt';
  for (let f = 0; f < 8; f++) {                                     // fronds
    const a = -Math.PI + f * Math.PI / 7 + sway, len = 80 + (f % 2) * 10;   // (as wide as its 5 springy tiles)
    ctx.save(); ctx.translate(tx, top); ctx.rotate(a);
    ctx.fillStyle = f % 2 ? '#3f9a4a' : '#2f8a3a';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -12 - pm.dip * 5, len, 10 + Math.abs(Math.cos(a)) * 10); ctx.quadraticCurveTo(len * 0.5, 3, 0, 0); ctx.fill();
    ctx.restore();
  }
  for (const [dx, dy] of [[-6, 8], [6, 9], [0, 14]]) circle(tx + dx, top + dy, 6, '#6b4a2b');   // coconuts still up there
  const c = pm.coco;
  if (!c) return;
  if (c.state !== 'ground') {                                        // its shadow on the ground, growing as it comes
    const k = c.state === 'wobble' ? 0.3 * c.t / CRB.COCO_WOBBLE : 0.3 + 0.7 * clamp((c.y - (top + 16)) / (g - top), 0, 1);
    ctx.fillStyle = 'rgba(40,25,10,' + (0.15 + 0.3 * k) + ')'; ctx.beginPath(); ctx.ellipse(c.x, g, 6 + 10 * k, 2 + 2 * k, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (c.state === 'wobble') { circle(c.x + Math.sin(game.time * 40) * 2, c.y, 9, '#7a5534'); circle(c.x - 3, c.y - 3, 2, 'rgba(255,255,255,0.25)'); }
  else if (c.state === 'fall') { circle(c.x, c.y, 9, '#7a5534'); circle(c.x - 3, c.y - 3, 2, 'rgba(255,255,255,0.25)'); }
  else {                                                             // on the ground, split open
    const open = Math.min(1, c.t * 3);
    ctx.save(); ctx.translate(c.x - 4 * open, c.y); ctx.rotate(-0.4 * open); ctx.fillStyle = '#7a5534'; ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-1, -7, 2, 14); ctx.restore();
    ctx.save(); ctx.translate(c.x + 4 * open, c.y); ctx.rotate(0.4 * open); ctx.fillStyle = '#7a5534'; ctx.beginPath(); ctx.arc(0, 0, 9, -Math.PI * 0.5, Math.PI * 0.5); ctx.fill(); ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-1, -7, 2, 14); ctx.restore();
  }
}
function drawHammock(lv, r) {
  const y = r.ty * TILE + 6, xl = r.l * TILE - 10, xr = (r.r + 1) * TILE + 10;
  const sag = 10 + r.dip * 22, mx = r.dip > 0 ? r.dipX : (xl + xr) / 2;
  const cols = ['#e74c3c', '#f1c40f', '#27ae60', '#2e86c1', '#e67e22'];
  ctx.strokeStyle = '#c9a874'; ctx.lineWidth = 2;                    // ropes to the trunks
  ctx.beginPath(); ctx.moveTo(xl - 10, y - 10); ctx.lineTo(xl + 8, y); ctx.moveTo(xr + 10, y - 10); ctx.lineTo(xr - 8, y); ctx.stroke();
  for (let s = 0; s < 5; s++) {                                     // the striped cloth, sagging
    ctx.strokeStyle = cols[(s + r.k) % cols.length]; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(xl + 6, y - 4 + s * 2); ctx.quadraticCurveTo(mx, y + sag * 2 - 6 + s * 2, xr - 6, y - 4 + s * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);   // fringe
  ctx.beginPath(); ctx.moveTo(xl + 6, y + 6); ctx.quadraticCurveTo(mx, y + sag * 2 + 6, xr - 6, y + 6); ctx.stroke(); ctx.setLineDash([]);
}
function drawWashingLine(lv, r) {
  const y = r.ty * TILE + 4, xl = r.l * TILE - 4, xr = (r.r + 1) * TILE + 4;
  const sag = 6 + r.dip * 18, mx = r.dip > 0 ? r.dipX : (xl + xr) / 2, t = game.time;
  ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(xl, y); ctx.quadraticCurveTo(mx, y + sag * 2, xr, y); ctx.stroke();
  const at = u => { const a = 1 - u; return { x: a * a * xl + 2 * a * u * mx + u * u * xr, y: a * a * y + 2 * a * u * (y + sag * 2) + u * u * y }; };
  const cl = ['#e74c3c', '#f1c40f', '#3498db', '#ffffff', '#9b59b6', '#2ecc71'];
  const n = Math.max(2, Math.floor((xr - xl) / 30));
  for (let i = 0; i < n; i++) {                                     // clothes pegged on it, flapping in the breeze
    const p = at((i + 0.5) / n), flap = Math.sin(t * 4 + i * 1.7) * 3, c = cl[(i + r.k * 2) % cl.length];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(t * 3 + i) * 0.08);
    if (i % 3 === 0) { ctx.fillStyle = c; ctx.fillRect(-9, 0, 18, 6); ctx.fillRect(-13 + flap * 0.3, 0, 6, 9); ctx.fillRect(7 + flap * 0.3, 0, 6, 9); ctx.fillRect(-7, 5, 14, 12 + flap * 0.3); }   // a T-shirt
    else if (i % 3 === 1) { ctx.fillStyle = c; ctx.fillRect(-3, 0, 5, 12); ctx.fillRect(-3 + flap * 0.4, 10, 9, 4); }   // a sock
    else { ctx.fillStyle = c; ctx.fillRect(-8, 0, 16, 5); ctx.fillRect(-8, 4, 7, 14 + flap * 0.3); ctx.fillRect(1, 4, 7, 14 - flap * 0.3); }   // shorts
    ctx.fillStyle = '#a07a4a'; ctx.fillRect(-2, -3, 3, 5);         // peg
    ctx.restore();
  }
}
function drawSteelDrum(dr) {
  const x = dr.x, top = dr.top + 6 + dr.dip * 3, g = dr.ground;
  const rims = ['#e74c3c', '#f1c40f', '#27ae60', '#2e86c1', '#9b59b6'];
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 2;                    // stand legs
  ctx.beginPath(); ctx.moveTo(x - 10, top + 12); ctx.lineTo(x - 14, g); ctx.moveTo(x + 10, top + 12); ctx.lineTo(x + 14, g); ctx.moveTo(x - 12, g - 8); ctx.lineTo(x + 12, g - 8); ctx.stroke();
  const body = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
  body.addColorStop(0, '#8e9aa4'); body.addColorStop(0.45, '#eef3f6'); body.addColorStop(1, '#7c8790');
  ctx.fillStyle = body; ctx.fillRect(x - 16, top, 32, 14);           // the chrome skirt
  ctx.fillStyle = rims[dr.hue]; ctx.fillRect(x - 16, top + 10, 32, 3);
  const pan = ctx.createRadialGradient(x - 4, top - 1, 2, x, top, 18);  // the shiny bowl with its note patches
  pan.addColorStop(0, '#ffffff'); pan.addColorStop(0.6, '#c9d3da'); pan.addColorStop(1, '#8e9aa4');
  ctx.fillStyle = pan; ctx.beginPath(); ctx.ellipse(x, top, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(80,90,100,0.6)'; ctx.lineWidth = 0.8;
  for (const [ox, rx] of [[-7, 4], [7, 4], [0, 3]]) { ctx.beginPath(); ctx.ellipse(x + ox, top + (ox ? 0 : -1), rx, 1.4, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,120,200,0.35)'; ctx.beginPath(); ctx.ellipse(x, top, 13, 3, 0, 0.2, 1.4); ctx.stroke();   // a rainbow sheen
  if (dr.ring > 0) {                                                 // ringing!
    ctx.strokeStyle = 'rgba(255,255,255,' + 0.7 * dr.ring + ')'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, top, 16 + (1 - dr.ring) * 20, 4.5 + (1 - dr.ring) * 6, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
// in front: turtles (and the water over them), falling notes, sand and spray
function crbDrawFront(lv) {
  const d = lv.crb;
  if (!d) return;
  for (const t of d.turtles) drawTurtle(t);
  for (const n of d.notes) {
    ctx.globalAlpha = Math.max(0, 1 - n.t / 1.4);
    ctx.fillStyle = ['#e74c3c', '#f1c40f', '#27ae60', '#2e86c1', '#9b59b6'][n.hue];
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(n.k > 3 ? '♫' : '♪', n.x, n.y);
  }
  ctx.globalAlpha = 1;
  for (const b of d.bits) {
    ctx.globalAlpha = Math.max(0, 1 - b.t / b.life);
    circle(b.x, b.y, b.r * 0.9, b.col || (b.r > 2.5 ? '#5fb8d8' : '#bfe6f5'));
  }
  ctx.globalAlpha = 1;
}
function drawTurtle(t) {
  const S = CRB.TURTLE_SIZE, st = t.state, x = t.cx, y = t.y + 13 * S - 1, time = game.time;   // (the top of the shell = t.y)
  if (st.state === 'down' || st.off > 26) {                          // under water: a dark shape and bubbles
    ctx.fillStyle = 'rgba(20,70,80,0.35)'; ctx.beginPath(); ctx.ellipse(x, t.surface + 22, 30 * S, 9 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 4; i++) { const k = (time * 1.2 + i / 4) % 1; circle(x - 10 + i * 7, t.surface + 6 - k * 10, 1.5 + k, 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')'); }
    return;
  }
  const paddle = Math.sin(time * 3 + t.ph) * 0.4;
  ctx.save(); ctx.translate(x, y); ctx.scale(S, S);
  for (const [fx, s] of [[-20, -1], [18, 1]]) { ctx.save(); ctx.translate(fx, 2); ctx.rotate(s * (0.4 + paddle)); oval(s * 9, 3, 11, 4, '#5f8f4a'); ctx.restore(); }   // flippers
  const look = Math.sin(time * 0.8 + t.ph) * 2;
  oval(30 + look, -2, 8, 6, '#6f9f55'); circle(33 + look, -4, 1.5, '#111');   // head
  ctx.fillStyle = '#6b5a2e'; ctx.beginPath(); ctx.ellipse(0, 0, 30, 13, 0, Math.PI, 0); ctx.fill();   // the shell (you stand on top)
  ctx.fillStyle = '#8a7a3e';
  for (const [hx, hy] of [[-14, -6], [0, -9], [14, -6], [-6, -2], [8, -2]]) { ctx.beginPath(); ctx.ellipse(hx, hy, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#4d4220'; ctx.fillRect(-30, -1, 60, 3);
  ctx.restore();
  // the water lapping over its sides (deeper as it sinks)
  ctx.fillStyle = 'rgba(42,159,208,0.55)'; ctx.fillRect(x - 44 * S, t.surface, 88 * S, 14 * S);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(x - 40 * S + Math.sin(time * 3) * 3, t.surface - 1, 10, 2); ctx.fillRect(x + 28 * S - Math.sin(time * 3) * 3, t.surface - 1, 10, 2);
  if (st.state === 'sink') for (let i = 0; i < 3; i++) circle(x - 16 + i * 16, t.surface - 2 - (time * 30 + i * 7) % 8, 2, 'rgba(255,255,255,0.8)');   // bubbles: it's going under!
}
// over the guinea pig: the banana net at the start (it's inside, among the bananas)
function crbDrawOver(lv) {
  const d = lv.crb;
  if (!d || d.intro >= CRB.INTRO.UP) return;
  const n = netNow(d), x = d.net.x, bottom = n.bottom - n.up * 220;
  const w = 70 - 14 * (1 - n.open) + 30 * n.open, h = 64 * (1 - n.open) + 20, top = bottom - h, hook = n.hook;
  ctx.strokeStyle = '#b8a07a'; ctx.lineWidth = 2;                    // ropes up to the hook
  ctx.beginPath(); for (const dx of [-w / 2 + 4, -w / 6, w / 6, w / 2 - 4]) { ctx.moveTo(x + dx * (1 - 0.6 * (1 - n.open)), top + 8); ctx.lineTo(x, hook + 8); } ctx.stroke();
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, hook + 6, 6, Math.PI * 1.1, Math.PI * 2.1); ctx.stroke();
  if (n.up === 0 && n.open < 0.9) {                                  // full of bananas (the guinea pig is in there!)
    for (const [dx, dy] of [[-18, -8], [0, -10], [18, -8], [-9, -28], [10, -28], [0, -46]]) {
      ctx.save(); ctx.translate(x + dx, bottom + dy); for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate(-0.8 + i * 0.4); oval(0, -8, 4, 11, i % 2 ? '#e8d24a' : '#c9d34a'); ctx.restore(); } ctx.restore();
    }
  }
  ctx.strokeStyle = 'rgba(150,120,80,0.95)'; ctx.lineWidth = 1.6;    // the net
  ctx.beginPath(); ctx.moveTo(x - w / 2, bottom); ctx.quadraticCurveTo(x - w / 2 - 4, top + 6, x, top); ctx.quadraticCurveTo(x + w / 2 + 4, top + 6, x + w / 2, bottom); ctx.closePath(); ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.beginPath(); for (let i = -6; i <= 6; i++) { ctx.moveTo(x + i * 12 - 40, bottom); ctx.lineTo(x + i * 12 + 40, top - 10); ctx.moveTo(x + i * 12 + 40, bottom); ctx.lineTo(x + i * 12 - 40, top - 10); } ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------
//  The goal: a little red-and-white seaplane at the end of the jetty.
//  The guinea pig hops in and off it flies – to the Amazon!
// ---------------------------------------------------------------------
function planeScene() { const cs = game.state === 'levelDone' ? game.cutscene : null; return cs && cs.kind === 'theme' && game.level.theme === 'harbour' ? cs : null; }
// where things are: the end of the beach ('edge' – the float starts right there), the plane's door
// (its x, at the water line) and where the guinea pig stands on the float before hopping in
function planeGeom(g) { const ground = g.y + g.h, edge = g.x + g.w / 2 + 6, door = edge + 46; return { ground, edge, door, stand: door - 30, water: ground + 10 }; }
const crbSmooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function planeState(G, t, cs) {
  const C = CRB.PLANE;
  let dx = 0, dy = 0, ang = 0, prop = 0, door = 1, dip = 0, shake = 0, pigIn = false;
  if (cs) {
    if (t > C.WALK_END && t < C.FLOAT_END + 0.4) dip += Math.sin(clamp((t - C.WALK_END) / 0.5, 0, 1) * Math.PI) * 2;   // it steps onto the float
    if (t > C.HOP_END) { const u = t - C.HOP_END; dip += Math.exp(-u * 4) * Math.sin(u * 14) * 4; }                     // ...and lands inside: the plane rocks
    door = 1 - crbSmooth((t - C.HOP_END) / (C.DOOR_SHUT - C.HOP_END));
    pigIn = t > C.DOOR_SHUT;
    prop = clamp((t - C.ENGINE) / (C.TAXI - C.ENGINE), 0, 1);
    if (t > C.ENGINE && t < C.TAXI) shake = (Math.random() - 0.5) * (t < C.ENGINE + 0.7 ? 2.5 : 1);   // the engine coughing, then running
    if (t > C.TAXI) dx = 0.5 * 160 * (t - C.TAXI) ** 2;
    if (t > C.LIFT) { const u = t - C.LIFT; dy = -0.5 * 90 * u * u - 30 * u; ang = -Math.min(0.28, u * 0.25); }
  }
  return { dx, dy: dy + dip + shake, ang, prop, door, pigIn, taxi: cs && t > C.TAXI && t < C.LIFT + 0.3, wave: cs ? t - C.DOOR_SHUT : -1 };
}
function drawSeaplaneGoal(g) {
  const cs = planeScene(), t = cs ? cs.t : 0, G = planeGeom(g), S = planeState(G, t, cs), C = CRB.PLANE;
  const px = G.door + S.dx, py = G.water + S.dy;
  // the mooring post and rope: cast off before it moves – then it lies slack in the water
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(G.edge + 8, G.ground - 18, 8, 50); ctx.fillStyle = '#5a3d22'; ctx.fillRect(G.edge + 6, G.ground - 20, 12, 4);
  ctx.strokeStyle = '#c9a874'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(G.edge + 12, G.ground - 14);
  if (!cs || t < C.CAST) ctx.quadraticCurveTo(G.edge + 30, G.water - 4, G.door + 60 + S.dx, G.water - 12 + S.dy);
  else { const k = crbSmooth((t - C.CAST) / 0.4); ctx.quadraticCurveTo(G.edge + 24, G.water + 4 * k, G.edge + 40 + 20 * k, G.water + 2); }
  ctx.stroke();
  drawSeaplane(px, py, S, cs ? t : 0);
  // the engine coughing into life: puffs of smoke from the nose
  if (cs && t > C.ENGINE && t < C.TAXI + 0.5) {
    for (let i = 0; i < 6; i++) {
      const u = (t - C.ENGINE - i * 0.12); if (u < 0 || u > 1.2) continue;
      ctx.fillStyle = 'rgba(90,90,95,' + (0.5 * (1 - u / 1.2)) + ')';
      ctx.beginPath(); ctx.arc(px + 112 - u * 70, py - 60 - u * 26 + Math.sin(i * 2) * 4, 5 + u * 10, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (S.taxi) {                                                      // spray from the floats and a wake behind
    for (let i = 0; i < 8; i++) {
      const k = (game.time * 3 + i / 8) % 1;
      ctx.fillStyle = 'rgba(255,255,255,' + 0.7 * (1 - k) + ')';
      ctx.beginPath(); ctx.arc(px - 40 - k * 80, G.water - k * 20 + (i % 2) * 6, 4 + k * 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (cs && t > C.TAXI) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
    const tail = Math.max(G.door, px - 260);
    ctx.moveTo(tail, G.water + 2); ctx.lineTo(px - 50, G.water + 1); ctx.moveTo(tail + 30, G.water + 7); ctx.lineTo(px - 46, G.water + 5); ctx.stroke();
  }
  if (!cs) drawSignpost({ x: g.x - 46, y: g.y, w: g.w, h: g.h }, 'AMAZON AIR', '#c0392b');
}
// a little high-wing seaplane on two floats, facing right; (x, water) = its door at the water line
function drawSeaplane(x, water, S, t) {
  ctx.save(); ctx.translate(x, water); ctx.rotate(S.ang);
  const bob = S.dx === 0 ? Math.sin(game.time * 2) * 1.5 : 0;
  ctx.translate(0, bob);
  // floats and their struts
  ctx.strokeStyle = '#4a4f57'; ctx.lineWidth = 3; ctx.beginPath();
  for (const sx of [-10, 60]) { ctx.moveTo(sx, -34); ctx.lineTo(sx + 6, -8); } ctx.stroke();
  ctx.fillStyle = '#d9dde1'; ctx.beginPath(); ctx.moveTo(-50, -8); ctx.lineTo(104, -8); ctx.quadraticCurveTo(122, -8, 124, -2); ctx.lineTo(-44, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c0392b'; ctx.fillRect(-48, -6, 150, 2);
  // the fuselage: white with a red stripe
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath(); ctx.moveTo(-110, -60); ctx.lineTo(-60, -44); ctx.lineTo(80, -40); ctx.quadraticCurveTo(110, -42, 116, -56);
  ctx.quadraticCurveTo(112, -78, 84, -80); ctx.lineTo(20, -84); ctx.lineTo(-60, -68); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(-104, -61); ctx.lineTo(-60, -52); ctx.lineTo(112, -50); ctx.lineTo(112, -45); ctx.lineTo(-60, -47); ctx.closePath(); ctx.fill();
  poly([[-110, -60], [-128, -98], [-104, -98], [-74, -66]], '#c0392b');   // tail fin
  poly([[-116, -62], [-140, -58], [-104, -56]], '#e8e8e8');
  // windows: the (empty) cockpit and a cabin window – with the guinea pig looking out once it's in
  ctx.fillStyle = '#9fc4e0'; fillRound(52, -78, 30, 18, 4); fillRound(14, -78, 26, 16, 3);
  if (S.pigIn) {
    ctx.save(); ctx.beginPath(); ctx.rect(14, -78, 26, 16); ctx.clip();
    const pop = crbSmooth(S.wave / 0.3), size = game.player.w / 30 * 0.62;
    ctx.translate(26, -58 + (1 - pop) * 14 - Math.abs(Math.sin(S.wave * 9)) * (S.wave < 1.4 ? 2 : 0)); ctx.scale(size, size);
    drawGuineaPig(null, false); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(16, -76, 5, 8);   // (a glint on the glass)
  }
  // the door (open until the guinea pig is in)
  if (S.door > 0) { ctx.fillStyle = '#2b2f36'; fillRound(-12, -76, 20, 30, 3); ctx.save(); ctx.translate(-12, -76); ctx.scale(1 - 1.6 * S.door, 1); ctx.fillStyle = '#e8eaec'; fillRound(0, 0, 20, 30, 3); ctx.restore(); }
  else { ctx.strokeStyle = '#b8bec4'; ctx.lineWidth = 1.5; ctx.strokeRect(-12, -76, 20, 30); }
  // the high wing on top
  ctx.fillStyle = '#c0392b'; fillRound(-30, -92, 130, 9, 4);
  ctx.strokeStyle = '#4a4f57'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(30, -48); ctx.lineTo(70, -86); ctx.stroke();
  // the nose and the propeller
  ctx.fillStyle = '#2b2f36'; fillRound(112, -66, 10, 18, 4);
  if (S.prop < 0.4) {                                                // still: you can see the blades turning slowly
    ctx.save(); ctx.translate(124, -57); ctx.rotate(game.time * S.prop * 30);
    ctx.fillStyle = '#3a3f46'; ctx.fillRect(-2, -22, 4, 44); ctx.restore();
  } else {                                                           // fast: a blur
    ctx.fillStyle = 'rgba(80,85,90,' + (0.25 + 0.2 * Math.sin(game.time * 60)) + ')'; ctx.beginPath(); ctx.ellipse(124, -57, 3, 24, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
// the guinea pig until it's inside: along the beach, onto the float, a look back, then a hop in
function drawPigToPlane(p, cs) {
  const C = CRB.PLANE, t = cs.t;
  if (t >= C.HOP_END) return;
  const G = planeGeom(game.level.goal), S = planeState(G, t, cs), size = p.w / 30;
  const floatTop = G.water - 8 + S.dy + Math.sin(game.time * 2) * 1.5;   // (the float bobs with the plane)
  let x, y, face = 1, legs = null, air = false, sx = 1, sy = 1, clipDoor = false;
  if (t < C.WALK_END) {                                              // trotting to the end of the beach
    const from = cs.startX + p.w / 2, k = t / C.WALK_END;
    x = from + (G.edge - from) * (k * (2 - k)); y = G.ground; legs = t * 22; face = G.edge >= from ? 1 : -1;
    y -= Math.abs(Math.sin(t * 14)) * 2;
  } else if (t < C.FLOAT_END) {                                      // carefully along the float to the door
    const k = crbSmooth((t - C.WALK_END) / (C.FLOAT_END - C.WALK_END));
    x = G.edge + (G.stand - G.edge) * k; y = G.ground + (floatTop - G.ground) * k; legs = t * 16;
  } else if (t < C.LOOK_END) {                                       // a last look back at the harbour, a happy hop and a heart
    const k = (t - C.FLOAT_END) / (C.LOOK_END - C.FLOAT_END);
    x = G.stand; y = floatTop; face = k > 0.15 && k < 0.8 ? -1 : 1;
    const hop = k > 0.3 && k < 0.6 ? Math.sin((k - 0.3) / 0.3 * Math.PI) : 0;
    y -= hop * 12; air = hop > 0.05;
    if (k > 0.35) {
      const u = (k - 0.35) / 0.65, hx = x - 14, hy = y - 40 - u * 30;
      ctx.globalAlpha = 1 - u; ctx.fillStyle = '#e84393';
      ctx.beginPath(); ctx.arc(hx - 3, hy, 3.5, Math.PI, 0); ctx.arc(hx + 3, hy, 3.5, Math.PI, 0); ctx.lineTo(hx, hy + 7); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (k > 0.85) { sy = 1 - (k - 0.85) / 0.15 * 0.15; sx = 1 + (k - 0.85) / 0.15 * 0.08; }   // crouching to jump
  } else {                                                           // the hop up into the doorway
    const k = (t - C.LOOK_END) / (C.HOP_END - C.LOOK_END), doorY = G.water - 46 + S.dy;
    x = G.stand + (G.door - 2 - G.stand) * k; y = floatTop + (doorY - floatTop) * k - Math.sin(k * Math.PI) * 26; air = true; legs = t * 22;
    clipDoor = k > 0.6;
  }
  if (t < C.WALK_END) { ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.beginPath(); ctx.ellipse(x, G.ground, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.save();
  if (clipDoor) { ctx.beginPath(); ctx.rect(-1e4, -1e4, G.door - 12 + 1e4, 2e4); ctx.rect(G.door - 12, G.water - 76 + S.dy, 20, 30); ctx.clip('evenodd'); }   // (disappears through the doorway)
  ctx.translate(x, y); ctx.scale(face * size * sx, size * sy);
  drawGuineaPig(legs, air);
  ctx.restore();
}

// ---------------------------------------------------------------------
//  Hooking all of this into the game (the harbour look gets these extras)
// ---------------------------------------------------------------------
THEMES.harbour.baseTile = THEMES.harbour.tile;                     // (the plain sand, rock, pier, urchins and sea)
THEMES.harbour.baseEnemy = THEMES.harbour.enemy;                   // (the crab drawing)
// an angry crab (it's spotted the guinea pig): claws held up high, snapping fast, frowning, hopping
function drawAngryCrab(e) {
  withEnemy(e, a => {
    const t = game.time * 22 + e.x, snap = (Math.sin(t) > 0 ? 1 : 0) * 5 + Math.abs(Math.sin(t)) * 2, hop = -Math.abs(Math.sin(t * 0.5)) * 2;
    ctx.translate(0, hop);
    ctx.strokeStyle = '#a93226'; ctx.lineWidth = 1.6;                // legs, scuttling
    ctx.beginPath();
    for (const side of [-1, 1]) for (let l = 0; l < 3; l++) {
      const lx = side * (5 + l * 3), k = Math.sin(a * 2 + l) * 2;
      ctx.moveTo(lx, -6); ctx.lineTo(lx + side * 4, -3 + k); ctx.lineTo(lx + side * 5, 0 - hop);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -7, 13, 7, 0, Math.PI, 0); ctx.fillStyle = '#d62c1a'; ctx.fill();   // redder with rage
    ctx.fillRect(-13, -7, 26, 2);
    oval(-4, -11, 4, 2, 'rgba(255,255,255,0.25)');
    for (const side of [-1, 1]) {                                    // claws up high, snapping open and shut
      ctx.strokeStyle = '#d62c1a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(side * 10, -9); ctx.lineTo(side * 14, -20); ctx.stroke();
      oval(side * 15, -23, 4.5, 3.5, '#d62c1a');
      ctx.fillStyle = '#8e2418'; ctx.beginPath(); ctx.moveTo(side * 15, -23); ctx.lineTo(side * 21, -27 - snap); ctx.lineTo(side * 20, -22); ctx.fill();
      ctx.beginPath(); ctx.moveTo(side * 15, -22); ctx.lineTo(side * 21, -20 + snap * 0.5); ctx.lineTo(side * 19, -24); ctx.fill();
    }
    ctx.strokeStyle = '#a93226'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3, -13); ctx.lineTo(-3, -18); ctx.moveTo(3, -13); ctx.lineTo(3, -18); ctx.stroke();
    circle(-3, -19, 2, '#fff'); circle(3, -19, 2, '#fff'); circle(-2.4, -18.6, 1.1, '#111'); circle(3.6, -18.6, 1.1, '#111');
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2; ctx.beginPath();   // frowning brows
    ctx.moveTo(-5.5, -22.5); ctx.lineTo(-1, -20.5); ctx.moveTo(5.5, -22.5); ctx.lineTo(1, -20.5); ctx.stroke();
  });
}
function drawCrabBody(e) { if (e.angry) drawAngryCrab(e); else THEMES.harbour.baseEnemy(e); }
// a crab, sunk down in the sea when it's wading through it: the water's drawn again over its body
function drawCrbCrab(e) {
  const lv = game.level, sink = e.sink || 0;
  if (sink < 0.5) return drawCrabBody(e);
  ctx.save(); ctx.translate(0, sink); drawCrabBody(e); ctx.restore();
  const surface = lv.wadeRow * TILE + 10, bottom = e.y + e.h + sink + 4;
  for (let tx = Math.floor((e.x - 8) / TILE); tx <= Math.floor((e.x + e.w + 8) / TILE); tx++) {
    if (tileAt(lv, tx, lv.wadeRow) === '#') continue;                 // (only over the sea, not the sand)
    const x0 = Math.max(tx * TILE, e.x - 8), x1 = Math.min((tx + 1) * TILE, e.x + e.w + 8);
    ctx.fillStyle = '#2f8fb8'; ctx.fillRect(x0, surface, x1 - x0, bottom - surface);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.7)';                           // ripples round it
  const w = Math.sin(game.time * 6 + e.x * 0.1) * 2;
  ctx.fillRect(e.x - 6 + w, surface - 1, 8, 2); ctx.fillRect(e.x + e.w - 2 - w, surface - 1, 8, 2);
}
Object.assign(THEMES.harbour, {
  enemy: drawCrbCrab,
  letters: 'NKAMRDJL',
  enemySize: CRB.CRAB_SIZE,                                          // smaller crabs (level.js shrinks them from the feet up)
  enemiesDeadly: true,                                               // you can't jump on the crabs: any touch = "Ouch!" (js/game.js)
  mark: crbMark,
  setup: crbSetup,
  before: crbBefore,
  after: crbAfter,
  background: crbBackground,
  tile: crbTile,
  drawBack: crbDrawBack,
  drawFront: crbDrawFront,
  drawOver: crbDrawOver,
  goal: drawSeaplaneGoal,
  goalScene: {
    TOTAL: CRB.PLANE.TOTAL, BANNER_AT: CRB.PLANE.LIFT + 0.3, MSG: 'Next stop: the Amazon!',
    update(cs) {
      const C = CRB.PLANE;
      if (!cs.step && cs.t >= C.WALK_END) { cs.step = true; playVacuumLand(); }                       // onto the float
      if (!cs.hop && cs.t >= C.LOOK_END) { cs.hop = true; playCoin(); }                               // hop in
      if (!cs.door && cs.t >= C.DOOR_SHUT - 0.05) { cs.door = true; playCrateLid(); }                 // the door shuts
      if (!cs.cough && cs.t >= C.ENGINE) { cs.cough = true; playCough(); }                            // the engine coughs...
      if (!cs.engine && cs.t >= C.ENGINE + 0.45) { cs.engine = true; playPlaneEngine(); }             // ...and starts
      if (!cs.cast && cs.t >= C.CAST) { cs.cast = true; gibSplash(); }                                // the rope's cast off: splash
      if (!cs.roar && cs.t >= C.TAXI) { cs.roar = true; playPlaneRoar(); }
    },
    drawPig: drawPigToPlane,
  },
});
