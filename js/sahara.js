'use strict';
// =====================================================================
//  sahara.js – the things that only happen in level 4, the Sahara
//  (extra letters in maps/level4.js):
//    V  a camel walking back and forth – jump on its back and ride it,
//       e.g. across a field of scorpions or over quicksand. It's friendly:
//       bumping into it doesn't hurt. It turns around at walls (#).
//    J  a dung beetle pushing a big ball – ride on the ball! It turns
//       around at walls and before quicksand.
//    L  crumbling sandstone: solid, but when you stand on it it shakes and
//       falls away – keep running! It grows back after a while.
//    I  a date palm (put the I where the trunk stands on the ground): its
//       leaves 2 tiles above the I are springy – landing on them bounces
//       you up high.
//    ~  oasis water (shallow – you can walk through it)
//    A  mud-brick wall of a desert town house (solid, like #)
//  QUICKSAND (an empty column in the bottom rows): the guinea pig sinks
//  slowly; close to the edge it can still jump out and shakes the sand off.
//  Also: now and then a SANDSTORM blows from the right and pushes the guinea
//  pig back – hide behind a wall, under a tent or a palm, or ride a camel.
//  At the start the guinea pig arrives on the camel from level 3, and at the
//  end (G) a colourful minibus takes it on to Dakar. The sky slowly turns
//  into a sunset as you go.
// =====================================================================

const SAH = {
  CAMEL_SPEED: 55,        // how fast the camel walks (pixels/s)
  CAMEL_BACK: 80,         // how high its back is – where you stand (pixels above the ground)
  BALL_SPEED: 70,         // the dung beetle's ball
  BALL_R: 21,             // ball radius (pixels)
  CRUMBLE_TIME: 0.55,     // how long sandstone holds after you step on it (s)
  CRUMBLE_BACK: 3.5,      // ...and after how long it's back
  PALM_BOUNCE: 760,       // how hard palm leaves bounce you (a normal jump is 640)
  STORM_EVERY: 26,        // a sandstorm every this many seconds...
  STORM_WARN: 3,          // ...a cloud of dust comes in from the right this long before...
  STORM_TIME: 6.5,        // ...and blowing this long
  WIND: 300,              // how hard it pushes the guinea pig back on the ground (pixels/s) – it runs only 260,
                          //   so even running forward it slides back: hide behind a wall!
  WIND_AIR: 340,          // ...and in the air
  STORM_SLOW: 0.35,       // in a sandstorm the animals (foxes, camels, beetles) only go this fast (part of their speed)
  SINK: 20,               // quicksand: how fast the guinea pig sinks (pixels/s; it's gone after about 1.5 s)
  WADE: 0.3,              // ...it can only wade slowly sideways (part of its normal speed)
  ESCAPE_DEPTH: 24,       // ...and can hop out while it's sunk less than this (pixels)
  EDGE_REACH: 16,         // ...but only when it's this close to the edge of the quicksand (pixels)
  HOP: 560,               // how hard it hops out (a normal jump is 640)
  SHAKE: 0.8,             // how long it shakes the sand off afterwards (s)
  BUS: { WALK_END: 0.7, IN_END: 1.1, LEAVE: 1.7, ACCEL: 230, TOTAL: 4.8 },   // the ending: off on the minibus
};

// ---------------------------------------------------------------------
//  Reading the map
// ---------------------------------------------------------------------
function sahData(level) {
  return level.sah || (level.sah = { movers: [], crumble: new Map(), palms: [], leaves: new Set(), water: new Set(), adobe: new Set(),
    debris: [], started: false, arriveT: 0 });
}
function sahMark(level, ch, tx, ty) {
  const s = sahData(level), ground = (ty + 1) * TILE, cx = (tx + 0.5) * TILE;
  if (ch === 'V') s.movers.push({ kind: 'camel', cx, ground, dir: 1, speed: SAH.CAMEL_SPEED, half: 42, w: 56, h: 10, phase: 0 });
  if (ch === 'J') s.movers.push({ kind: 'ball', cx, ground, dir: 1, speed: SAH.BALL_SPEED, half: SAH.BALL_R + 2, w: 28, h: 10, phase: 0, roll: 0,
    treadmill: true });                                              // (the guinea pig runs on the spot on top of it – see drawPlayer)
  if (ch === 'L') { s.crumble.set(tx + ',' + ty, { tx, ty, state: 'solid', t: 0 }); return '#'; }
  if (ch === '~') { s.water.add(tx + ',' + ty); return '#'; }
  if (ch === 'A') { s.adobe.add(tx + ',' + ty); return '#'; }
  if (ch === 'I') {                                                  // a palm: springy leaves 2 tiles above the I (just within jumping reach)
    const ly = ty - 2;
    if (ly >= 0) for (let x = tx - 2; x <= tx + 2; x++) {          // a big crown: 5 tiles of springy leaves
      if (level.grid[ly] && level.grid[ly][x] === '.') { level.grid[ly][x] = '-'; s.leaves.add(x + ',' + ly); }
    }
    s.palms.push({ x: cx, ground, top: ly * TILE, dip: 0 });
  }
  return '.';
}
function sahSetup(level) {
  const s = sahData(level);
  s.t0 = game.time;                                                // the sandstorm clock starts now
  const st = level.start || { tx: 1, ty: 0 };
  s.arrive = { x: (st.tx + 0.5) * TILE + 30, ground: (st.ty + 1) * TILE };
  if (s.adobe.size) {                                              // where the desert town is (for its mosque)
    const xs = [...s.adobe].map(k => +k.split(',')[0]);
    s.town = { x: (Math.min(...xs) + Math.max(...xs) + 1) / 2 * TILE, ground: (level.h - 2) * TILE };
  }
  for (const m of s.movers) placeMover(m);
}
function placeMover(m) {
  const top = m.kind === 'camel' ? SAH.CAMEL_BACK : SAH.BALL_R * 2;
  m.x = m.cx - m.w / 2 + (m.kind === 'camel' ? -4 * m.dir : 0); m.y = m.ground - top;
}

// how the sandstorm is now: 'calm', 'warn' (k = 0..1 as it comes) or 'storm'
function stormNow(lv) {
  const t = wrapX(game.time - lv.sah.t0, SAH.STORM_EVERY), calm = SAH.STORM_EVERY - SAH.STORM_WARN - SAH.STORM_TIME;
  if (t < calm) return { state: 'calm', k: 0 };
  if (t < calm + SAH.STORM_WARN) return { state: 'warn', k: (t - calm) / SAH.STORM_WARN };
  return { state: 'storm', k: (t - calm - SAH.STORM_WARN) / SAH.STORM_TIME };
}

// how hard the wind blows right now: 0 calm .. 1 full sandstorm (the first gusts come with the dust cloud)
function windStrength(lv) {
  const st = stormNow(lv);
  if (st.state === 'warn') return st.k * 0.3;
  if (st.state === 'storm') return Math.max(0.3, Math.min(1, st.k * 6, (1 - st.k) * 6));
  return 0;
}

// ---------------------------------------------------------------------
//  Sounds
// ---------------------------------------------------------------------
function sahWind(dur) {
  if (typeof soundReady !== 'function' || !soundReady()) return;
  const t = audioCtx.currentTime, src = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(900, t + dur * 0.5); f.frequency.linearRampToValueAtTime(350, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35 * SOUND.VOLUME, t + 0.6);
  g.gain.setValueAtTime(0.35 * SOUND.VOLUME, t + dur - 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(audioCtx.destination); src.start(t); src.stop(t + dur + 0.05);
}
const playSandPlop = () => { gibTone(190, 80, 0.35, 'sine', 0.35); gibSplash(); };
const playShakeOff = () => { for (let i = 0; i < 6; i++) gibTone(260 + (i % 2) * 60, 180, 0.06, 'sawtooth', 0.08, i * 0.09); };
const playSpring = () => { gibTone(200, 520, 0.22, 'triangle', 0.45); gibTone(700, 900, 0.1, 'sine', 0.12, 0.08); };
const playCrumble = () => { gibTone(160, 60, 0.3, 'sawtooth', 0.12); gibSplash(); };
const playBusHorn = () => { gibTone(420, 410, 0.25, 'square', 0.12); gibTone(520, 510, 0.25, 'square', 0.1); gibTone(420, 410, 0.3, 'square', 0.12, 0.32); gibTone(520, 510, 0.3, 'square', 0.1, 0.32); };

// ---------------------------------------------------------------------
//  Update – before the guinea pig moves
// ---------------------------------------------------------------------
function sahBefore(lv, p, dt) {
  const s = lv.sah;
  if (!s) return;
  if (!s.started) {                                                // arriving: hop down from the kneeling camel
    s.started = true;
    p.x = s.arrive.x - 4 - p.w / 2; p.y = s.arrive.ground - 54 - p.h; p.vy = -260; p.vx = 0;
  }
  s.arriveT += dt;
  p.sandPrevX = p.x; s.dt = dt;                                    // (for wading slowly through quicksand)
  if (p.shakeOff > 0) p.shakeOff = Math.max(0, p.shakeOff - dt);
  for (const b of s.sandBits || []) { b.t += dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  if (s.sandBits) s.sandBits = s.sandBits.filter(b => b.t < b.life);
  // in a sandstorm all the animals struggle against the wind and go slowly
  const slow = 1 - (1 - SAH.STORM_SLOW) * Math.min(1, windStrength(lv) / 0.3);
  for (const e of lv.enemies) e.speedK = slow;
  for (const m of s.movers) {                                      // camels and dung beetle balls walk back and forth
    const ox = m.x;
    m.cx += m.dir * m.speed * slow * dt;
    const row = Math.floor(m.ground / TILE) - 1, edge = m.cx + m.dir * m.half;
    const wall = tileAt(lv, Math.floor(edge / TILE), row) === '#';
    const pit = m.kind === 'ball' && tileAt(lv, Math.floor(edge / TILE), row + 1) !== '#';
    if (wall || pit) { m.dir *= -1; m.cx += m.dir * m.speed * slow * dt; }
    m.phase += dt * (m.kind === 'camel' ? 5 : 1) * slow;
    if (m.kind === 'ball') m.roll += m.dir * m.speed * slow * dt / SAH.BALL_R;
    placeMover(m);
    if (p.riding === m) { moveX(p, lv, m.x - ox); p.y = m.y - p.h; }
  }
  for (const c of s.crumble.values()) {                            // crumbling sandstone
    if (c.state === 'shake') {
      c.t += dt;
      if (c.t >= SAH.CRUMBLE_TIME) {
        c.state = 'gone'; c.t = 0; lv.grid[c.ty][c.tx] = '.';
        s.debris.push({ x: c.tx * TILE, y: c.ty * TILE, vy: 0, rot: 0, t: 0 }); playCrumble();
      }
    } else if (c.state === 'gone') {
      c.t += dt;
      if (c.t >= SAH.CRUMBLE_BACK && !overlaps(p, { x: c.tx * TILE, y: c.ty * TILE, w: TILE, h: TILE })) { c.state = 'solid'; lv.grid[c.ty][c.tx] = '#'; }
    }
  }
  for (const d of s.debris) { d.t += dt; d.vy += 1400 * dt; d.y += d.vy * dt; d.rot += dt * 3; }
  s.debris = s.debris.filter(d => d.t < 1.2);
  for (const pl of s.palms) pl.dip = Math.max(0, pl.dip - dt * 2);
  // the sandstorm pushes the guinea pig back (unless it's sheltered or riding)
  const st = stormNow(lv);
  if (st.state === 'storm' && !s.windOn) { s.windOn = true; sahWind(SAH.STORM_TIME); }
  if (st.state !== 'storm') s.windOn = false;
  if (st.state === 'storm' && !p.riding && !sheltered(lv, p) && game.state === 'play') {
    moveX(p, lv, -(p.onGround ? SAH.WIND : SAH.WIND_AIR) * dt);
  }
}

// is there a wall just to the right (where the wind comes from) or a roof above?
function sheltered(lv, p) {
  const row = Math.floor((p.y + p.h - 2) / TILE), tx = Math.floor((p.x + p.w) / TILE);
  for (let x = tx; x <= tx + 2; x++) if (tileAt(lv, x, row) === '#') return true;
  const cx = Math.floor((p.x + p.w / 2) / TILE), ty = Math.floor(p.y / TILE);
  for (let y = ty - 1; y >= ty - 4; y--) { const t = tileAt(lv, cx, y); if (t === '-' || t === '#') return true; }
  return false;
}

// ---------------------------------------------------------------------
//  Update – after the guinea pig has moved
// ---------------------------------------------------------------------
function sahAfter(lv, p, wasRiding) {
  const s = lv.sah;
  if (!s) return false;
  if (p.vy >= 0) p.springy = false;
  for (const m of s.movers) {                                      // landing on (or staying on) a camel or a ball
    const over = p.x < m.x + m.w && p.x + p.w > m.x;
    if (over && p.vy >= 0 && p.prevY + p.h <= m.y + 10 && p.y + p.h >= m.y - 1) {
      if (wasRiding !== m) playVacuumLand();
      p.y = m.y - p.h; p.vy = 0; p.onGround = true; p.riding = m;
    }
  }
  if (quicksand(lv, p)) return 'sink';
  oasisWater(lv, p);
  if (p.onGround && !p.riding) {
    const ty = Math.floor((p.y + p.h + 1) / TILE);
    for (let tx = Math.floor(p.x / TILE); tx <= Math.floor((p.x + p.w - 0.01) / TILE); tx++) {   // stepped on crumbling sandstone
      const c = s.crumble.get(tx + ',' + ty);
      if (c && c.state === 'solid') { c.state = 'shake'; c.t = 0; }
    }
    const cx = Math.floor((p.x + p.w / 2) / TILE);
    if (s.leaves.has(cx + ',' + ty)) {                             // springy palm leaves: boing!
      p.vy = -SAH.PALM_BOUNCE; p.onGround = false; p.springy = true;
      const pl = s.palms.find(q => Math.abs(q.x - (cx + 0.5) * TILE) < TILE * 2.6 && Math.abs(q.top - ty * TILE) < 2);
      if (pl) pl.dip = 1;
      playSpring();
    }
  }
  return false;
}

// ---------------------------------------------------------------------
//  Quicksand: fall in and the guinea pig slowly sinks. Close to the edge,
//  while it hasn't sunk too far, it can still hop out (jump) – and then it
//  shakes the sand off. Sink all the way and it's "Ouch!".
//  Returns true if it sank.
// ---------------------------------------------------------------------
function quicksand(lv, p) {
  const s = lv.sah, surf = (lv.h - 2) * TILE + 8, dt = s.dt || 1 / 60;
  const col = Math.floor((p.x + p.w / 2) / TILE);
  if (!p.inSand && !p.riding && isPit(lv, col, lv.h - 2) && p.y + p.h > surf + 1 && p.vy >= 0) {   // just fell in
    p.inSand = true; p.sandHop = false;
    p.y = surf + 2 - p.h; p.vy = 0;
    sandSpray(s, p.x + p.w / 2, surf, 10, 0.5);
    playSandPlop();
  }
  if (!p.inSand) return false;
  if (p.onGround) {                                                // made it out onto firm sand: shake it all off!
    p.inSand = false; p.sandHop = false; p.shakeOff = SAH.SHAKE;
    sandSpray(s, p.x + p.w / 2, p.y + p.h / 2, 26, 1);
    playShakeOff();
    return false;
  }
  const depth = p.y + p.h - surf;
  if (p.sandHop && (p.vy < 0 || depth < 0)) return false;          // hopping out – let it fly
  p.sandHop = false;
  // stuck in the sand: sinking slowly, wading slowly
  p.y = p.prevY + SAH.SINK * dt;
  p.vy = 0;
  p.x = p.sandPrevX + (p.x - p.sandPrevX) * SAH.WADE;
  if (depth > p.h + 2) return 'sink';                              // gone under
  // close to the edge and not too deep yet? then a jump gets it out
  let l = col, r = col;
  while (isPit(lv, l - 1, lv.h - 2)) l--;
  while (isPit(lv, r + 1, lv.h - 2)) r++;
  const nearEdge = p.x - l * TILE < SAH.EDGE_REACH || (r + 1) * TILE - (p.x + p.w) < SAH.EDGE_REACH;
  if (queued.jump && depth < SAH.ESCAPE_DEPTH && nearEdge) {
    p.vy = -SAH.HOP; p.sandHop = true;
    sandSpray(s, p.x + p.w / 2, surf, 8, 0.4);
  }
  return false;
}
// ---------------------------------------------------------------------
//  Oasis water: wading through it gets the guinea pig wet (splashing as
//  it goes); back on dry sand it shakes the water off like a wet dog.
// ---------------------------------------------------------------------
function oasisWater(lv, p) {
  const s = lv.sah;
  if (!p.onGround || p.riding) return;
  const ty = Math.floor((p.y + p.h + 1) / TILE), col = Math.floor((p.x + p.w / 2) / TILE);
  const inWater = s.water.has(col + ',' + ty);
  if (inWater) {
    if (!p.wet) { sandSpray(s, p.x + p.w / 2, p.y + p.h, 12, 0.6, true); gibSplash(); }
    p.wet = true;
    s.splashT = (s.splashT || 0) - (s.dt || 1 / 60);
    if (Math.abs(p.vx) > 40 && s.splashT <= 0) {                  // splish-splash as it wades
      s.splashT = 0.12;
      sandSpray(s, p.x + p.w / 2 - Math.sign(p.vx) * 10, p.y + p.h, 3, 0.35, true);
    }
  } else if (p.wet && tileAt(lv, col, ty) === '#') {               // out on dry sand: shake it off!
    p.wet = false; p.shakeOff = SAH.SHAKE;
    sandSpray(s, p.x + p.w / 2, p.y + p.h / 2, 30, 1, true);
    playShakeOff();
  }
}

function sandSpray(s, x, y, n, power, water) {
  s.sandBits = s.sandBits || [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
    const v = (120 + Math.random() * 160) * power;
    s.sandBits.push({ x: x + (Math.random() - 0.5) * 20, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * power, t: 0, life: 0.5 + Math.random() * 0.4, r: 1.5 + Math.random() * 2, water: !!water });
  }
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
// over the guinea pig: the quicksand it's sinking into, and flying sand
function sahDrawOver(lv) {
  const s = lv.sah;
  if (!s) return;
  const p = game.player;
  if (p.inSand && game.state !== 'levelDone') {
    const surf = (lv.h - 2) * TILE + 8, col = Math.floor((p.x + p.w / 2) / TILE);
    let l = col, r = col;
    while (isPit(lv, l - 1, lv.h - 2)) l--;
    while (isPit(lv, r + 1, lv.h - 2)) r++;
    ctx.fillStyle = '#b8894a'; ctx.fillRect(l * TILE, surf, (r - l + 1) * TILE, 2 * TILE - 8);
    const cx = p.x + p.w / 2, a = game.time * 3;                 // sand swirling round it
    ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(cx, surf + 3, p.w * 0.7, 4, 0, a, a + Math.PI * 1.4); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, surf + 3, p.w * 0.45, 2.5, 0, -a, -a + Math.PI * 1.2); ctx.stroke();
    ctx.fillStyle = '#d9a95e'; ctx.beginPath(); ctx.ellipse(cx, surf + 1, p.w * 0.55, 3, 0, 0, Math.PI * 2); ctx.fill();
    const depth = p.y + p.h - surf;
    if (depth > SAH.ESCAPE_DEPTH * 0.5 && depth < SAH.ESCAPE_DEPTH) {   // "jump now!" – little arrows near the edge
      ctx.fillStyle = 'rgba(255,240,200,' + (0.5 + 0.5 * Math.sin(game.time * 12)) + ')';
      poly([[cx - 6, p.y - 10], [cx + 6, p.y - 10], [cx, p.y - 18]], ctx.fillStyle);
    }
  }
  if (p.wet && game.state !== 'levelDone') {                       // wading: the water comes up over its paws
    const ty = Math.floor((p.y + p.h + 1) / TILE), col = Math.floor((p.x + p.w / 2) / TILE);
    for (let c = col - 2; c <= col + 2; c++) {
      if (!s.water.has(c + ',' + ty) || !p.onGround) continue;
      const x = c * TILE, y = ty * TILE;
      ctx.fillStyle = 'rgba(70,160,205,0.75)'; ctx.fillRect(x, y - 3, TILE, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x, y - 3, TILE, 1.5);
    }
    if (p.onGround) {                                              // little rings round it
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + p.h - 1, p.w * 0.55 + Math.sin(game.time * 4) * 3, 3, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (Math.random() < 0.3) sandSpray(s, p.x + p.w / 2 + (Math.random() - 0.5) * p.w * 0.6, p.y + p.h, 1, 0.05, true);   // dripping in the air
  }
  for (const b of s.sandBits || []) {
    ctx.globalAlpha = Math.max(0, 1 - b.t / b.life);
    if (b.water) circle(b.x, b.y, b.r * 0.9, b.r > 2.5 ? '#5fb8d8' : '#bfe6f5');   // water drops
    else circle(b.x, b.y, b.r, b.r > 2.5 ? '#d9a95e' : '#f0cc88');                // sand grains
  }
  ctx.globalAlpha = 1;
}
// tiles this place draws itself (called from THEMES.sahara.tile); returns true if it drew the tile
function sahTile(lv, t, tx, ty, x, y) {
  const s = lv.sah;
  if (!s) return false;
  const key = tx + ',' + ty;
  if (t === '-' && s.leaves.has(key)) return true;                 // palm leaves are drawn with the palm
  if (t !== '#') return false;
  const c = s.crumble.get(key);
  if (c) {                                                         // a thin crust of sand bridging the gap, shaking when stepped on
    const k = c.state === 'shake' ? c.t / SAH.CRUMBLE_TIME + 0.3 : 0;
    drawSandBridge(lv, tx, ty, x + Math.sin(game.time * 60) * 2 * k, y, k);
    return true;
  }
  if (s.water.has(key)) {                                          // oasis water over sand
    ctx.fillStyle = '#d9a95e'; ctx.fillRect(x, y, TILE, TILE);
    const w = ctx.createLinearGradient(0, y, 0, y + 16);
    w.addColorStop(0, '#5fb8d8'); w.addColorStop(1, '#2f8fb8');
    ctx.fillStyle = w; ctx.fillRect(x, y + 2, TILE, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(x + wrapX(tx * 9 + game.time * 8, 24), y + 5, 7, 1.5); ctx.fillRect(x + wrapX(tx * 5 + 12 - game.time * 6, 26), y + 10, 5, 1.5);
    for (const side of [-1, 1]) {                                  // reeds at the edges of the pool
      if (s.water.has((tx + side) + ',' + ty)) continue;
      const rx = side < 0 ? x + 2 : x + TILE - 4;
      ctx.strokeStyle = '#4f8a3a'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { ctx.moveTo(rx + i * 2 * -side, y + 6); ctx.quadraticCurveTo(rx + i * 2 * -side + side * 3, y - 8, rx + i * 3 * -side + side * 5, y - 16 - i * 3); }
      ctx.stroke();
      oval(rx + side * 5, y - 18, 1.6, 4, '#7a4a2a');              // bulrush head
    }
    return true;
  }
  if (s.adobe.has(key)) { drawAdobe(lv, tx, ty, x, y); return true; }
  return false;
}
// A crumbly bridge: the same sand as the dunes on top (so it looks like the dune crest carries on),
// a thin crumbly sandstone crust underneath with a ragged bottom edge, cracks, and sand always
// trickling down from it – more and more while it shakes. k = 0 calm .. ~1.3 about to fall.
function drawSandBridge(lv, tx, ty, x, y, k) {
  const s = lv.sah, solid = (a) => tileAt(lv, a, ty) === '#' && !s.crumble.has(a + ',' + ty);
  const h = (i) => 17 + ((tx * 7 + i * 5) % 9);                     // ragged bottom edge
  ctx.fillStyle = '#c98552';                                        // crumbly crust underneath
  ctx.beginPath(); ctx.moveTo(x, y + 8);
  for (let i = 0; i <= 4; i++) ctx.lineTo(x + i * 8, y + h(i));
  ctx.lineTo(x + TILE, y + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(120,60,30,0.35)'; ctx.fillRect(x, y + 13, TILE, 2);
  ctx.fillStyle = '#e9b96c'; ctx.fillRect(x, y, TILE, 10);          // the sand on top, like the dunes
  ctx.fillStyle = '#f6d593'; ctx.fillRect(x, y, TILE, 5);
  if (solid(tx - 1)) { ctx.fillStyle = '#e9b96c'; poly([[x - 2, y], [x + 10, y], [x - 2, y + 20]], '#e9b96c'); }       // blends into the dune it hangs from
  if (solid(tx + 1)) { poly([[x + TILE + 2, y], [x + TILE - 10, y], [x + TILE + 2, y + 20]], '#e9b96c'); }
  ctx.strokeStyle = 'rgba(110,55,25,' + (0.45 + 0.4 * Math.min(1, k)) + ')'; ctx.lineWidth = 1.2;   // cracks, deeper when it shakes
  ctx.beginPath(); ctx.moveTo(x + 8 + (tx % 3) * 5, y + 2); ctx.lineTo(x + 12 + (tx % 2) * 3, y + 9); ctx.lineTo(x + 10, y + 15);
  if (k > 0.5) { ctx.moveTo(x + 24, y + 1); ctx.lineTo(x + 20, y + 8); ctx.lineTo(x + 25, y + 14); }
  ctx.stroke();
  const n = 1 + Math.round(k * 4);                                  // sand trickling down into the quicksand
  for (let i = 0; i < n; i++) {
    const fx = x + 5 + ((tx * 11 + i * 9) % 24), ph = (game.time * (0.9 + k) + i * 0.37 + tx * 0.21) % 1;
    ctx.fillStyle = 'rgba(233,185,108,' + (0.9 * (1 - ph)) + ')';
    ctx.fillRect(fx, y + h(2) + ph * 70, 1.6, 3);
    ctx.fillRect(fx + 2, y + h(2) + ((ph + 0.5) % 1) * 70, 1.4, 2);
  }
}
// mud-brick house wall (like in old desert towns such as Chinguetti)
function drawAdobe(lv, tx, ty, x, y) {
  const s = lv.sah, has = (a, b) => s.adobe.has(a + ',' + b) || tileAt(lv, a, b) === '#';
  ctx.fillStyle = '#c98b5a'; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(120,70,40,0.35)';                          // rows of mud bricks
  for (let r = 0; r < 4; r++) for (let b = (r % 2) * 8 - 8; b < TILE; b += 16) ctx.fillRect(x + Math.max(0, b), y + r * 8 + 7, 1.5, 1), ctx.fillRect(x + Math.max(0, b), y + r * 8, 14, 1);
  const top = !has(tx, ty - 1);
  if (top) {                                                       // flat roof with a little parapet and wooden beam ends
    ctx.fillStyle = '#b57848'; ctx.fillRect(x, y, TILE, 5);
    ctx.fillStyle = '#c98b5a';
    if (!has(tx - 1, ty)) poly([[x, y], [x + 4, y - 7], [x + 8, y]], '#c98b5a');
    if (!has(tx + 1, ty)) poly([[x + TILE - 8, y], [x + TILE - 4, y - 7], [x + TILE, y]], '#c98b5a');
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x + 6, y + 8, 5, 3); ctx.fillRect(x + 21, y + 8, 5, 3);
  } else if ((tx * 3 + ty) % 4 === 0 && has(tx, ty + 1)) {          // a small dark window
    ctx.fillStyle = '#3a2416'; fillRound(x + 10, y + 9, 12, 14, 5);
    ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x + 9, y + 22, 14, 2);
  } else if (!has(tx, ty + 1) || ty === lv.h - 3) {                  // at the bottom: a wooden door now and then
    if ((tx * 5) % 3 === 0) { ctx.fillStyle = '#6b4a2b'; fillRound(x + 8, y + 6, 16, TILE - 6, 7); ctx.fillStyle = '#d4a017'; ctx.fillRect(x + 20, y + 18, 2, 2); }
  }
  if (!has(tx - 1, ty)) { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, y, 3, TILE); }
  if (!has(tx + 1, ty)) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + TILE - 3, y, 3, TILE); }
}

// behind the tiles: the arriving caravan, palms, the town's mosque
function sahDrawBack(lv) {
  const s = lv.sah;
  if (!s) return;
  if (s.town) drawMosque(s.town.x, s.town.ground);
  const wind = windStrength(lv);
  for (const pl of s.palms) drawPalm(pl, wind);
  // the caravan that brought the guinea pig: two camels walk off to the left, the one it rode follows
  const a = s.arrive, t = s.arriveT;
  for (const [dx, pack] of [[-150, '#2e6fb0'], [-270, '#2e8b57']]) drawCamelFacing(a.x + dx - 45 * t, a.ground, 1, t * 5 + dx, pack, true, -1);
  const up = clamp((t - 2.2) / 0.8, 0, 1), walk = t > 3.1 ? 50 * (t - 3.1) : 0;
  if (a.x - walk > -200) drawCamelFacing(a.x - walk, a.ground, up, walk > 0 ? t * 5 : 0, '#b5261e', false, -1);
}
function drawCamelFacing(x, ground, up, phase, rug, packs, facing) {
  ctx.save(); ctx.translate(x, 0); ctx.scale(facing, 1);
  drawCamel(0, ground, up, phase, rug, packs);
  ctx.restore();
}
// a big date palm; wind = 0..1 bends it over to the left in a sandstorm, its fronds streaming and flapping
function drawPalm(pl, wind) {
  const w = wind || 0, g = pl.ground, top = pl.top + 4 + pl.dip * 6 + w * 6;
  const x = pl.x, cx = x - 34 * w + Math.sin(game.time * 7) * 4 * w;   // the crown is blown to the left
  const p0 = [x - 6, g], c = [x + 14 - 16 * w, (g + top) / 2], p2 = [cx, top + 6];
  const at = k => [(1 - k) ** 2 * p0[0] + 2 * k * (1 - k) * c[0] + k * k * p2[0], (1 - k) ** 2 * p0[1] + 2 * k * (1 - k) * c[1] + k * k * p2[1]];
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 15; ctx.lineCap = 'round';  // thick trunk, slightly bent (more in the wind)
  ctx.beginPath(); ctx.moveTo(...p0); ctx.quadraticCurveTo(...c, ...p2); ctx.stroke();
  ctx.strokeStyle = '#6f5235'; ctx.lineWidth = 2.5;
  for (let k = 0.08; k < 0.9; k += 0.09) {                        // rings on the trunk
    const [bx, by] = at(k);
    ctx.beginPath(); ctx.moveTo(bx - 8, by); ctx.lineTo(bx + 8, by - 4); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  for (const [dx, dy, col] of [[-14, 12, '#8a5a1e'], [-5, 15, '#a0661f'], [5, 15, '#8a5a1e'], [14, 12, '#a0661f'], [0, 21, '#8a5a1e']]) {
    circle(cx + dx - 6 * w + Math.sin(game.time * 9 + dx) * 2 * w, top + dy, 6, col);   // bunches of dates, swinging
  }
  for (let f = 0; f < 9; f++) {                                    // a big crown of fronds; the top is the springy part
    const a = -Math.PI + f * Math.PI / 8, len = 82 + (f % 2) * 10;
    const calm = a * 0.92 + Math.sin(game.time * 1.5 + f) * 0.03;
    const blown = -Math.PI + (calm + Math.PI) * 0.35 + Math.sin(game.time * 13 + f * 1.7) * 0.14;   // all pointing left, flapping
    ctx.save(); ctx.translate(cx, top + 6); ctx.rotate(calm + (blown - calm) * w * 0.85);
    ctx.fillStyle = f % 2 ? '#4f9a4f' : '#3f8a44';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -16 - pl.dip * 5, len, 8 + Math.abs(Math.cos(a)) * 14); ctx.quadraticCurveTo(len * 0.5, 4, 0, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,30,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -9, len, 8 + Math.abs(Math.cos(a)) * 14); ctx.stroke();
    ctx.restore();
  }
}
// the mosque of the desert town: a square stone minaret with little pinnacles
function drawMosque(x, ground) {
  const w = 52, top = ground - 7 * TILE;
  ctx.fillStyle = '#b8895f'; ctx.fillRect(x - 130, ground - 3 * TILE, 260, 3 * TILE);   // the low prayer hall behind the houses
  ctx.fillStyle = '#c99a6a'; ctx.fillRect(x - w / 2, top, w, ground - top);
  ctx.fillStyle = 'rgba(90,50,30,0.25)';                            // rough stone courses
  for (let y = top + 10; y < ground; y += 12) ctx.fillRect(x - w / 2, y, w, 2);
  ctx.fillStyle = '#4a2e1c'; for (const wy of [top + 30, top + 80, top + 130]) fillRound(x - 5, wy, 10, 16, 5);   // narrow windows
  for (let i = 0; i < 4; i++) {                                    // pinnacles at the top, each with an ostrich egg
    const px = x - w / 2 + 4 + i * ((w - 14) / 3);
    poly([[px, top], [px + 3, top - 16], [px + 6, top]], '#c99a6a');
    oval(px + 3, top - 18, 2.6, 3.4, '#f4ecd8');
  }
  ctx.fillStyle = '#c99a6a'; ctx.fillRect(x - 5, top - 30, 10, 30);
  oval(x, top - 33, 3.4, 4.4, '#f4ecd8');
}

// in front: camels, the dung beetle, falling sandstone, the sandstorm
function sahDrawFront(lv) {
  const s = lv.sah;
  if (!s) return;
  for (const m of s.movers) {
    if (m.kind === 'camel') {
      ctx.save(); ctx.translate(m.cx, m.ground); ctx.scale(0.8, 0.8); ctx.translate(-m.cx, -m.ground);
      drawCamelFacing(m.cx, m.ground, 1, m.phase, null, false, m.dir);   // (no saddle – you ride on its bare hump)
      ctx.restore();
    } else drawBeetleBall(m);
  }
  for (const d of s.debris) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - d.t / 1.2);
    for (const [ox, oy, sz] of [[4, 4, 12], [18, 2, 10], [8, 18, 11], [20, 16, 9]]) {
      ctx.save(); ctx.translate(d.x + ox + sz / 2, d.y + oy + sz / 2 + d.t * 20 * (ox / 10)); ctx.rotate(d.rot * (ox > 10 ? 1 : -1));
      ctx.fillStyle = ox > 10 ? '#e9b96c' : '#c98552'; ctx.fillRect(-sz / 2, -sz / 2, sz, sz * 0.7); ctx.restore();
    }
    ctx.restore();
  }
  drawSandstorm(lv);
}
function drawBeetleBall(m) {
  const r = SAH.BALL_R, bx = m.cx, by = m.ground - r;
  ctx.fillStyle = 'rgba(40,25,10,0.25)'; ctx.beginPath(); ctx.ellipse(bx, m.ground, r, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(bx, by); ctx.rotate(m.roll);              // the ball, rolling
  circle(0, 0, r, '#7a5a34');
  ctx.fillStyle = '#5e4426'; for (const [a, d] of [[0, 9], [2, 13], [4, 7], [5.2, 14], [1, 15]]) circle(Math.cos(a) * d, Math.sin(a) * d, 3, '#5e4426');
  ctx.fillStyle = '#9a7a4e'; for (const [a, d] of [[0.6, 12], [3, 10], [4.6, 15]]) circle(Math.cos(a) * d, Math.sin(a) * d, 2, '#9a7a4e');
  ctx.restore();
  // the beetle behind it, pushing with its back legs up on the ball
  const kx = bx - m.dir * (r + 9), ky = m.ground - 9, step = Math.sin(m.phase * 14) * 2;
  ctx.save(); ctx.translate(kx, ky); ctx.scale(-m.dir, 1);
  ctx.strokeStyle = '#1c1e22'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, 2); ctx.lineTo(-10, 9 + step); ctx.moveTo(2, 3); ctx.lineTo(4, 9 - step);
  ctx.moveTo(-6, -2); ctx.lineTo(-13, -8); ctx.lineTo(-15, -12);    // back legs up on the ball
  ctx.stroke();
  oval(0, 0, 9, 6.5, '#1c1e22'); oval(-2, -2, 5, 3, '#3a4a5a');      // shiny black shell
  oval(8, 1, 4, 3.5, '#1c1e22');                                      // head
  ctx.restore();
}

// the sandstorm: a dust wall coming from the right, then sand blowing across everything
function drawSandstorm(lv) {
  const st = stormNow(lv), cx = Math.round(cam.x), cy = Math.round(cam.y);
  if (st.state === 'calm') return;
  if (st.state === 'warn') {
    const k = st.k, w = 60 + 260 * k;
    const g = ctx.createLinearGradient(cx + VIEW_W - w, 0, cx + VIEW_W, 0);
    g.addColorStop(0, 'rgba(214,170,100,0)'); g.addColorStop(1, 'rgba(200,150,80,' + (0.25 + 0.5 * k) + ')');
    ctx.fillStyle = g; ctx.fillRect(cx + VIEW_W - w, cy, w, VIEW_H);
    return;
  }
  const fade = Math.min(1, st.k * 6, (1 - st.k) * 6);
  ctx.fillStyle = 'rgba(214,170,100,' + (0.38 * fade) + ')'; ctx.fillRect(cx, cy, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(240,210,150,' + (0.7 * fade) + ')'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {                                    // sand streaks flying to the left
    const sx = wrapX(i * 137 - game.time * 760, VIEW_W + 120) - 60, sy = (i * 53 + Math.sin(game.time * 3 + i) * 10) % VIEW_H;
    ctx.moveTo(cx + sx, cy + sy); ctx.lineTo(cx + sx + 26 + (i % 3) * 10, cy + sy - 2);
  }
  ctx.stroke();
}

// ---------------------------------------------------------------------
//  The goal: a colourful Senegalese minibus ("car rapide") to Dakar
// ---------------------------------------------------------------------
function busScene() { const cs = game.state === 'levelDone' ? game.cutscene : null; return cs && cs.kind === 'theme' && game.level.theme === 'sahara' ? cs : null; }
// flip = true: the bus faces left (mirrored round its back door), e.g. when it drops the guinea pig off in Dakar
function drawMinibus(g, flip) {
  const cs = busScene(), t = cs ? cs.t : 0, B = SAH.BUS;
  const dx = t > B.LEAVE ? 0.5 * B.ACCEL * (t - B.LEAVE) ** 2 : 0;
  const ground = g.y + g.h, door = g.x + g.w / 2 + 22 + dx;          // its open back door is just past the goal post
  const x0 = door - 22, x1 = x0 + 200, top = ground - 104, bot = ground - 16;
  ctx.save();
  if (flip) { ctx.translate(2 * door, 0); ctx.scale(-1, 1); }
  ctx.translate(dx > 0 ? Math.sin(t * 50) * 0.6 : 0, dx > 0 ? Math.abs(Math.sin(t * 20)) * -1 : 0);
  ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.beginPath(); ctx.ellipse((x0 + x1) / 2, ground, 104, 6, 0, 0, Math.PI * 2); ctx.fill();
  // roof rack with luggage
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(x0 + 16, top - 4, 160, 3);
  for (const [bx, bw, bh, c] of [[24, 34, 16, '#b5261e'], [62, 26, 22, '#2e6fb0'], [92, 40, 14, '#d6a64a'], [136, 30, 18, '#2e8b57']]) { ctx.fillStyle = c; fillRound(x0 + bx, top - 4 - bh, bw, bh, 4); }
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 + 20, top - 12); ctx.lineTo(x0 + 172, top - 14); ctx.stroke();
  // the body: yellow on top, blue below, a rounded nose at the front (right)
  ctx.fillStyle = '#f2c200';
  ctx.beginPath(); ctx.moveTo(x0, top + 8); ctx.quadraticCurveTo(x0, top, x0 + 10, top); ctx.lineTo(x1 - 40, top);
  ctx.quadraticCurveTo(x1 - 14, top + 2, x1 - 6, top + 34); ctx.lineTo(x1, top + 50); ctx.lineTo(x1, bot); ctx.lineTo(x0, bot); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1f6fb5'; ctx.fillRect(x0, top + 54, x1 - x0, bot - top - 54);
  ctx.fillStyle = '#f4f6f8'; ctx.fillRect(x0, top + 50, x1 - x0, 4);
  // windows, and painted patterns
  ctx.fillStyle = '#bfe0f2';
  for (let i = 0; i < 4; i++) fillRound(x0 + 40 + i * 30, top + 12, 24, 26, 4);
  ctx.beginPath(); ctx.moveTo(x1 - 40, top + 12); ctx.lineTo(x1 - 20, top + 12); ctx.lineTo(x1 - 10, top + 38); ctx.lineTo(x1 - 40, top + 38); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 6; i++) { circle(x0 + 30 + i * 26, top + 70, 5, ['#e74c3c', '#2ecc71', '#f4f6f8'][i % 3]); circle(x0 + 30 + i * 26, top + 70, 2, '#f2c200'); }   // painted flowers
  ctx.fillStyle = '#f2c200'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.translate(x0 + 110, top + 80); if (flip) ctx.scale(-1, 1); ctx.fillText('DAKAR', 0, 0); ctx.restore();   // (never written backwards)
  ctx.fillStyle = '#e74c3c'; ctx.fillRect(x0, top + 40, x1 - x0 - 2, 3);
  // headlight, bumper
  circle(x1 - 5, bot - 20, 5, '#fff3b0'); ctx.fillStyle = '#9aa0a6'; ctx.fillRect(x1 - 14, bot - 6, 16, 5); ctx.fillRect(x0 - 2, bot - 6, 14, 5);
  // the open back door
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(x0 + 4, top + 10, 28, bot - top - 12);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x0 + 7, top + 13, 22, 10);
  // wheels
  for (const wx of [x0 + 40, x1 - 40]) { circle(wx, ground - 12, 12, '#111'); circle(wx, ground - 12, 5, '#9aa0a6'); }
  // the guinea pig hopping in
  if (cs && t >= B.WALK_END && t < B.IN_END + 0.05) {
    const k = (t - B.WALK_END) / (B.IN_END - B.WALK_END), size = game.player.w / 30;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k * 0.9);
    ctx.translate(door - 4 + k * 8, ground - Math.sin(k * Math.PI) * 26 - k * 14);
    ctx.scale(size * (1 - k * 0.3), size * (1 - k * 0.3));
    drawGuineaPig(game.time * 22, true);
    ctx.restore();
  }
  ctx.restore();
  if (dx > 0) for (let i = 0; i < 4; i++) {                        // exhaust puffs at the back
    const k = ((t - B.LEAVE) * 2 + i / 4) % 1;
    ctx.fillStyle = 'rgba(120,110,100,' + (0.45 * (1 - k)) + ')';
    ctx.beginPath(); ctx.arc(x0 - 8 - k * 40, ground - 10 - k * 18, 5 + k * 12, 0, Math.PI * 2); ctx.fill();
  }
}
function drawPigToBus(p, cs) {                                       // ending, part 1: running up to the door
  if (cs.t >= SAH.BUS.WALK_END) return;
  const g = game.level.goal, floor = g.y + g.h;
  const from = cs.startX + p.w / 2, to = g.x + g.w / 2 + 18;
  const k0 = Math.min(1, cs.t / SAH.BUS.WALK_END), x = from + (to - from) * (k0 * (2 - k0));
  const size = p.w / 30, bob = Math.abs(Math.sin(cs.t * 14)) * 2;
  ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.beginPath(); ctx.ellipse(x, floor, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, floor - bob); ctx.scale((to >= from ? 1 : -1) * size, size);
  drawGuineaPig(cs.t * 22, false);
  ctx.restore();
}

// ---------------------------------------------------------------------
//  The sky slowly turns into a sunset as you cross the desert
//  (called from THEMES.sahara.background; k = 0 at the start .. 1 at the end)
// ---------------------------------------------------------------------
function mixColor(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = s => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * k);
  return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
}
function sunsetProgress(lv) { return clamp(cam.x / Math.max(1, lv.w * TILE - VIEW_W), 0, 1); }

// ---------------------------------------------------------------------
//  Hooking all of this into the game
// ---------------------------------------------------------------------
Object.assign(THEMES.sahara, {
  letters: 'VJLI~A',
  mark: sahMark,
  setup: sahSetup,
  before: sahBefore,
  after: sahAfter,
  drawBack: sahDrawBack,
  drawFront: sahDrawFront,
  drawOver: sahDrawOver,
  goalScene: {
    TOTAL: SAH.BUS.TOTAL, BANNER_AT: SAH.BUS.LEAVE + 0.7, MSG: 'Next stop: Dakar!',
    update(cs) { if (!cs.honk && cs.t >= SAH.BUS.LEAVE) { cs.honk = true; playBusHorn(); } },
    drawPig: drawPigToBus,
  },
});
