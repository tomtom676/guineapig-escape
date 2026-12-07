'use strict';
// =====================================================================
//  amazon.js – level 8, the Amazon jungle (extra letters in maps/level8.js):
//    I  a row of I's = an electric eel lying across a muddy pool (put it in
//       the bottom-but-one row, over a hole): you can walk along its back –
//       but now and then it glows, crackles... and ZAPS. Don't be on it then!
//    J  a capybara swimming in the river (bottom-but-one row): like the
//       turtles in the Caribbean it stays up for a while – stand on its back –
//       then ducks under (just its eyes, ears and nose stick out) and comes
//       up again. Each one to the right comes up a little later.
//    L  a giant water lily leaf on a pond (bottom-but-one row, over a hole):
//       stand on it and it slowly sinks under you – keep hopping!
//    N  a piranha in the water (bottom-but-one row, over a hole): every
//       now and then bubbles rise... and it leaps out, snapping. Ouch!
//    O  a monkey sitting up in a tree (put it on a ledge or a stump): when
//       the guinea pig comes near it throws fruit at it – keep moving!
//    V  a liana hanging from up here (the V is where it's tied to a branch):
//       jump at it and the guinea pig grabs it and swings. ← → swing harder,
//       jump to let go – flying off the way it's swinging.
// =====================================================================

const AMZ = {
  EEL_CALM: 2.6,         // an eel lies still this long (s)...
  EEL_WARN: 1.0,         // ...then glows and crackles this long (get off!)...
  EEL_ZAP: 0.7,          // ...then zaps this long: touching it or standing on it = "Ouch!"
  EEL_NEXT: 1.3,         // the next eel along zaps this much later
  EEL_REACH: 14,         // the zap reaches this far above its back (px) – jump and you're safe
  CAPY_UP: 3.2,          // a capybara stays up this long...
  CAPY_SINK: 0.8,        // ...ducks under this long (jump off!)...
  CAPY_DOWN: 1.8,        // ...stays under this long...
  CAPY_RISE: 0.6,        // ...and comes up again this long
  CAPY_NEXT: 1.4,        // the next capybara along (to the right) comes up this much later
  CAPY_W: 92,            // how wide a capybara's back is (px)
  RIVER: '#7a6a3a',      // the colour of the muddy Amazon water
  LILY_W: 84,            // how wide a water lily leaf is (px)
  LILY_HOLD: 2.0,        // a lily leaf holds a guinea pig this long (s) before it's gone under (long enough to wait out a piranha)...
  LILY_RECOVER: 0.9,     // ...and floats back up this long after it hops off
  LILY_DEPTH: 16,        // how far it sinks before it's under (px)
  PIRANHA_WAIT: 2.0,     // a piranha lurks this long (s)...
  PIRANHA_WARN: 0.6,     // ...bubbles rise this long...
  PIRANHA_LEAP: 0.9,     // ...then it's out of the water this long
  PIRANHA_HEIGHT: 120,   // how high it leaps (px)
  PIRANHA_NEXT: 0.9,     // the next piranha along leaps this much later
  PIRANHA_SIZE: 1.6,     // how big piranhas are (1 = small; its bite grows with it)
  MONKEY_RANGE: 400,     // a monkey this close (px, sideways) throws fruit at the guinea pig...
  MONKEY_EVERY: 4.5,     // ...about this often (s) (was 2.6 – now less often)
  MONKEY_SIZE: 0.85,     // how big monkeys are (0.85 = as big as the very first monkey)
  FRUIT_GRAVITY: 800,    // how fast thrown fruit falls (px/s²)
  CURL_NEAR: 120,        // an armadillo curls up into a harmless ball when the guinea pig comes this close (px)...
  CURL_FAR: 170,         // ...and uncurls once it's been further away than this...
  CURL_WAIT: 1.2,        // ...for this long (s)
  VINE_LEN: 150,        // how long a liana is (px)
  VINE_GRAVITY: 1700,    // how hard it swings back down (bigger = faster swinging)
  VINE_PUMP: 4.5,        // how much ← → push the swing (rad/s²)
  VINE_JUMP: 330,        // the extra hop up when letting go (px/s)
  VINE_REGRAB: 0.35,     // after letting go, it can't grab a liana again for this long (s)
};

// ---------------------------------------------------------------------
//  Reading the map
// ---------------------------------------------------------------------
function amzData(level) {
  return level.amz || (level.amz = { eels: [], capys: [], lilies: [], piranhas: [], monkeys: [], fruits: [], splats: [], vines: [], hold: null, regrab: 0, t: 0, sparks: [] });
}
function amzMark(level, ch, tx, ty) {
  const d = amzData(level), cx = (tx + 0.5) * TILE;
  if (ch === 'I') {                                                  // touching I's in a row make one eel
    const prev = d.eels.find(e => e.ty === ty && e.r === tx - 1);
    if (prev) prev.r = tx; else d.eels.push({ ty, l: tx, r: tx });
    return '.';
  }
  if (ch === 'J') {
    d.capys.push({ kind: 'capybara', cx, surface: ty * TILE + 10, ph: -d.capys.length * AMZ.CAPY_NEXT, w: AMZ.CAPY_W, h: 10, look: d.capys.length % 2 ? 1 : -1 });
    return '.';
  }
  if (ch === 'L') {
    const top0 = ty * TILE;                                          // (level with the bank: you can walk straight off it)
    d.lilies.push({ kind: 'lily', cx, x: cx - AMZ.LILY_W / 2, w: AMZ.LILY_W, h: 10, top0, y: top0, surface: ty * TILE + 10, sink: 0, flower: d.lilies.length % 3 === 1 });
    return '.';
  }
  if (ch === 'N') { d.piranhas.push({ cx, surface: ty * TILE + 12, ph: -d.piranhas.length * AMZ.PIRANHA_NEXT, dir: d.piranhas.length % 2 ? -1 : 1 }); return '.'; }
  if (ch === 'V') { d.vines.push({ ax: cx, ay: ty * TILE + 4, len: AMZ.VINE_LEN, ang: 0, w: 0, ph: d.vines.length * 1.7 }); return '.'; }
  if (ch === 'O') { d.monkeys.push({ x: cx, feet: (ty + 1) * TILE, cool: 1 + d.monkeys.length * 0.4, throwT: 9, face: -1 }); return '.'; }
  return '.';
}
function amzSetup(level) {
  const d = amzData(level);
  d.eels.sort((a, b) => a.l - b.l).forEach((e, i) => {
    e.x = e.l * TILE; e.w = (e.r - e.l + 1) * TILE; e.top = e.ty * TILE; e.surface = e.ty * TILE + 10;   // (its back level with the ground: just walk on)
    e.y = e.top; e.h = 10; e.kind = 'eel'; e.ph = -i * AMZ.EEL_NEXT; e.state = eelNow(e, 0);
  });
  for (const c of d.capys) placeCapy(c, 0);
  amzFindObstacles(level);
  level.enemiesAvoidSpikes = true;                                  // the armadillos turn round at brambles (js/enemy.js)
  d.monkeys.sort((a, b) => a.x - b.x); d.piranhas.forEach(f => { f.state = piranhaNow(f, 0); });
}
// how an eel is doing right now: calm / warn / zap, and k = 0..1 through that part
function eelNow(e, time) {
  const A = AMZ, cyc = A.EEL_CALM + A.EEL_WARN + A.EEL_ZAP, u = wrapX(time + e.ph, cyc);
  if (u < A.EEL_CALM) return { state: 'calm', k: u / A.EEL_CALM };
  if (u < A.EEL_CALM + A.EEL_WARN) return { state: 'warn', k: (u - A.EEL_CALM) / A.EEL_WARN };
  return { state: 'zap', k: (u - A.EEL_CALM - A.EEL_WARN) / A.EEL_ZAP };
}
// how a capybara is doing: off = how far below the surface its back is (0 = up, a platform)
function capyNow(c, time) {
  const A = AMZ, cyc = A.CAPY_UP + A.CAPY_SINK + A.CAPY_DOWN + A.CAPY_RISE, u = wrapX(time + c.ph, cyc);
  if (u < A.CAPY_UP) return { state: 'up', off: 0, k: u / A.CAPY_UP };
  if (u < A.CAPY_UP + A.CAPY_SINK) { const k = (u - A.CAPY_UP) / A.CAPY_SINK; return { state: 'sink', off: 30 * k * k, k }; }
  if (u < cyc - A.CAPY_RISE) return { state: 'down', off: 40, k: (u - A.CAPY_UP - A.CAPY_SINK) / A.CAPY_DOWN };
  const k = (u - (cyc - A.CAPY_RISE)) / A.CAPY_RISE;
  return { state: 'rise', off: 30 * (1 - k) * (1 - k), k };
}
function placeCapy(c, time) {
  const st = capyNow(c, time);
  c.state = st; c.x = c.cx - c.w / 2; c.y = c.surface - 12 + st.off;
}

// ---------------------------------------------------------------------
//  Sounds
// ---------------------------------------------------------------------
const playEelCrackle = () => { for (let i = 0; i < 3; i++) gibTone(2400 + Math.random() * 800, 1800, 0.03, 'square', 0.04, i * 0.09); };
const playMonkey = () => { gibTone(520, 760, 0.1, 'triangle', 0.12); gibTone(560, 820, 0.1, 'triangle', 0.12, 0.13); gibTone(600, 900, 0.12, 'triangle', 0.1, 0.26); };   // "oo-oo-aa!"
const playVineGrab = () => { gibTone(300, 420, 0.08, 'triangle', 0.14); };
const playVineLetGo = () => { gibTone(380, 640, 0.14, 'triangle', 0.16); };   // wheee!
const playCurl = () => { gibTone(500, 260, 0.12, 'triangle', 0.14); gibTone(900, 700, 0.05, 'square', 0.04, 0.1); };   // (curling up: fwump-click)
const playFruitSplat = () => { gibTone(180, 60, 0.12, 'sawtooth', 0.1); };
const playEelZap = () => { gibTone(70, 55, 0.6, 'sawtooth', 0.2); gibTone(1400, 900, 0.5, 'square', 0.06); gibTone(3000, 2500, 0.15, 'square', 0.04, 0.1); };

// ---------------------------------------------------------------------
//  Update – before the guinea pig moves
// ---------------------------------------------------------------------
function amzBefore(lv, p, dt) {
  const d = lv.amz;
  if (!d) return;
  d.t += dt;
  for (const e of d.eels) {                                          // eels: calm -> crackling -> ZAP
    const was = e.state.state;
    e.state = eelNow(e, d.t);
    const near = Math.abs(p.x - e.x) < VIEW_W;
    if (near && e.state.state === 'warn' && was === 'calm') playEelCrackle();
    if (near && e.state.state === 'zap' && was !== 'zap') playEelZap();
    if (e.state.state !== 'calm' && Math.random() < (e.state.state === 'zap' ? 0.9 : 0.25)) {   // sparks fly
      d.sparks.push({ x: e.x + Math.random() * e.w, y: e.top + 2, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 140, t: 0 });
    }
  }
  for (const s of d.sparks) { s.t += dt; s.vy += 500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  d.sparks = d.sparks.filter(s => s.t < 0.35);
  for (const c of d.capys) {                                         // capybaras ducking under and coming up (carrying a guinea pig on one)
    const ox = c.x, oy = c.y, was = c.state && c.state.state;
    placeCapy(c, d.t);
    c.dy = c.y - oy;
    if (c.state.state === 'rise' && was === 'down' && Math.abs(p.x - c.cx) < VIEW_W) gibSplash();
    if (p.riding === c) {
      if (c.state.off > 14) p.riding = null;                         // it ducked under: the guinea pig's in the river!
      else { moveX(p, lv, c.x - ox); p.y = c.y - p.h; }
    }
  }
  for (const e of d.eels) if (p.riding === e) p.y = e.top - p.h;   // (eels don't move)
  // armadillos: curl up into a ball when the guinea pig comes near (then they're harmless), uncurl later
  for (const e of lv.enemies) {
    const dist = Math.hypot((p.x + p.w / 2) - (e.x + e.w / 2), (p.y + p.h / 2) - (e.y + e.h / 2));
    e.curl = e.curl || 0; e.away = e.away || 0;
    if (dist < AMZ.CURL_NEAR && !p.hidden) { if (!e.curled) playCurl(); e.curled = true; e.away = 0; }
    else if (dist > AMZ.CURL_FAR) { e.away += dt; if (e.away > AMZ.CURL_WAIT) e.curled = false; }
    e.curl = clamp(e.curl + (e.curled ? dt / 0.2 : -dt / 0.4), 0, 1);
    e.harmless = e.curl > 0.4;
    e.speedK = e.curl > 0 ? 0 : undefined;                           // (curled up: it doesn't walk)
  }
  // lianas: swaying gently, or swinging with a guinea pig hanging on
  d.regrab = Math.max(0, d.regrab - dt);
  for (const v of d.vines) {
    if (d.hold === v) {
      const inp = readInput(), pump = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      v.w += (-(AMZ.VINE_GRAVITY / v.len) * Math.sin(v.ang) + pump * AMZ.VINE_PUMP) * dt;
      v.w *= 1 - 0.25 * dt;
      v.ang += v.w * dt;
      if (Math.abs(v.ang) > 1.25) { v.ang = Math.sign(v.ang) * 1.25; v.w = 0; }
      if (queued.jump) {                                             // let go: fly off the way it's swinging
        const vx = v.len * Math.cos(v.ang) * v.w, vy = -v.len * Math.sin(v.ang) * v.w;
        p.vx = clamp(vx, -PLAYER.RUN, PLAYER.RUN); p.vy = Math.min(vy, 0) - AMZ.VINE_JUMP; p.springy = true;
        if (Math.abs(vx) > 20) p.facing = Math.sign(vx);
        d.hold = null; d.regrab = AMZ.VINE_REGRAB; queued.jump = false; p.jumpBuffer = 0;
        playVineLetGo();
      }
    } else {                                                         // swaying in the breeze (and settling after a swing)
      const target = Math.sin(d.t * 1.1 + v.ph) * 0.12;
      v.w += ((target - v.ang) * 6 - v.w * 1.5) * dt; v.ang += v.w * dt;
    }
  }
  // water lilies: sinking under a guinea pig, floating back up when it's gone
  for (const l of d.lilies) {
    const on = p.riding === l;
    l.under = Math.max(0, (l.under || 0) - dt); l.skip = Math.max(0, (l.skip || 0) - dt);
    if (l.under > 0) l.sink = 1;                                     // (stays under a moment before floating back up)
    else l.sink = clamp(l.sink + (on ? dt / AMZ.LILY_HOLD : -dt / AMZ.LILY_RECOVER), 0, 1);
    l.y = l.top0 + l.sink * AMZ.LILY_DEPTH;
    if (on) {
      if (l.sink >= 1) { p.riding = null; l.under = 0.8; gibSplash(); }   // it's gone under: into the pond!
      else {
        p.y = l.y - p.h;
        // walking off it onto the bank: step up the little bit the leaf has sunk (instead of bumping into the bank)
        const inp = readInput(), dir = ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) || Math.sign(p.vx); if (dir) {
          const col = Math.floor((dir > 0 ? p.x + p.w + 2 : p.x - 2) / TILE), row = Math.floor((p.y + p.h - 1) / TILE);
          if (tileAt(lv, col, row) === '#' && p.y + p.h - row * TILE <= AMZ.LILY_DEPTH + 2 && tileAt(lv, col, row - 1) !== '#') { p.y = row * TILE - p.h; p.riding = null; l.skip = 0.3; }
        }
      }
    }
  }
  // piranhas: lurking, bubbles, then a leap
  for (const f of d.piranhas) {
    const was = f.state && f.state.state;
    f.state = piranhaNow(f, d.t);
    if (f.state.state === 'leap' && was !== 'leap' && Math.abs(p.x - f.cx) < VIEW_W) gibSplash();
    if (f.state.state === 'warn' && was !== 'warn' && Math.abs(p.x - f.cx) < VIEW_W && typeof playUnderBubbles === 'function') playUnderBubbles();   // bubbles rising (js/sfx.js)
  }
  // monkeys: throw fruit at the guinea pig when it's near
  for (const m of d.monkeys) {
    m.cool -= dt; m.throwT += dt;
    const dx = (p.x + p.w / 2) - m.x;
    if (Math.abs(dx) < VIEW_W) m.face = Math.sign(dx) || m.face;
    if (m.cool <= 0 && Math.abs(dx) < AMZ.MONKEY_RANGE && !p.hidden) {
      const S = AMZ.MONKEY_SIZE, x0 = m.x + m.face * 14 * S, y0 = m.feet - 36 * S, tx = p.x + p.w / 2, ty = p.y + p.h / 2;
      const T = clamp(Math.abs(tx - x0) / 320, 0.55, 1.1);
      d.fruits.push({ x: x0, y: y0, vx: (tx - x0) / T, vy: (ty - y0) / T - 0.5 * AMZ.FRUIT_GRAVITY * T, spin: 0, kind: d.fruits.length % 3 });
      m.cool = AMZ.MONKEY_EVERY + Math.random() * 1.0; m.throwT = 0;
      playMonkey();
    }
  }
  for (const fr of d.fruits) {                                       // flying fruit: splat when it hits the ground
    fr.vy += AMZ.FRUIT_GRAVITY * dt; fr.x += fr.vx * dt; fr.y += fr.vy * dt; fr.spin += dt * 10;
    const t = tileAt(lv, Math.floor(fr.x / TILE), Math.floor((fr.y + 6) / TILE));
    if (t === '#' || t === '-' || fr.y > lv.h * TILE) { fr.dead = true; d.splats.push({ x: fr.x, y: fr.y + 4, t: 0, kind: fr.kind }); if (Math.abs(fr.x - p.x) < VIEW_W) playFruitSplat(); }
  }
  d.fruits = d.fruits.filter(fr => !fr.dead);
  for (const s of d.splats) s.t += dt;
  d.splats = d.splats.filter(s => s.t < 1.2);
}
// how a piranha is doing: lurk / warn (bubbles) / leap, and where it is (y = its middle)
function piranhaNow(f, time) {
  const A = AMZ, cyc = A.PIRANHA_WAIT + A.PIRANHA_WARN + A.PIRANHA_LEAP, u = wrapX(time + f.ph, cyc);
  if (u < A.PIRANHA_WAIT) return { state: 'lurk', k: u / A.PIRANHA_WAIT, x: f.cx, y: f.surface + 20 };
  if (u < A.PIRANHA_WAIT + A.PIRANHA_WARN) return { state: 'warn', k: (u - A.PIRANHA_WAIT) / A.PIRANHA_WARN, x: f.cx, y: f.surface + 20 };
  const k = (u - A.PIRANHA_WAIT - A.PIRANHA_WARN) / A.PIRANHA_LEAP;
  return { state: 'leap', k, x: f.cx + (k - 0.5) * 36 * f.dir, y: f.surface + 20 - Math.sin(k * Math.PI) * (A.PIRANHA_HEIGHT + 20) };
}

// ---------------------------------------------------------------------
//  Update – after the guinea pig has moved. Returns true if it got hurt.
// ---------------------------------------------------------------------
function amzAfter(lv, p, wasRiding) {
  const d = lv.amz;
  if (!d) return false;
  // hanging on a liana: the guinea pig goes where the end of it goes
  if (!d.hold && d.regrab <= 0 && !p.onGround && !p.hidden) {
    for (const v of d.vines) {                                       // grab one by jumping into its lower part
      let caught = false;
      for (let k = 0.4; k <= 1.001 && !caught; k += 0.1) {
        const x = v.ax + Math.sin(v.ang) * v.len * k, y = v.ay + Math.cos(v.ang) * v.len * k;
        caught = x > p.x - 4 && x < p.x + p.w + 4 && y > p.y - 4 && y < p.y + p.h + 4;
      }
      if (caught) { d.hold = v; v.w = clamp(p.vx / v.len, -2.5, 2.5); playVineGrab(); break; }   // (it keeps the swing of its run-up)
    }
  }
  if (d.hold) {
    const v = d.hold, ex = v.ax + Math.sin(v.ang) * v.len, ey = v.ay + Math.cos(v.ang) * v.len;
    p.x = ex - p.w / 2; p.y = ey - 6; p.vx = v.len * Math.cos(v.ang) * v.w; p.vy = 0; p.onGround = false; p.riding = null; p.springy = false;
    if (Math.abs(v.w) > 0.3) p.facing = Math.sign(v.w);
  }
  // standing on a capybara's back (while it's up) or on an eel
  const stand = (o, top, extra) => {
    if (d.hold) return;                                              // (hanging on a liana)
    const over = p.x < o.x + o.w && p.x + p.w > o.x;
    if (over && p.vy >= 0 && p.prevY + p.h <= top + 10 + extra && p.y + p.h >= top - 1) {
      if (wasRiding !== o) playVacuumLand();
      p.y = top - p.h; p.vy = 0; p.onGround = true; p.riding = o;
    }
  };
  for (const c of d.capys) if (c.state.off <= 14) stand(c, c.y, Math.max(0, -(c.dy || 0)));
  for (const e of d.eels) stand(e, e.top, 0);
  for (const l of d.lilies) if (l.sink < 1 && !(l.under > 0) && !(l.skip > 0)) stand(l, l.y, 2);   // (skip: it's just stepped off onto the bank)
  // a leaping piranha or a flying fruit = "Ouch!"
  const hits = (x, y, rx, ry) => p.x < x + rx && p.x + p.w > x - rx && p.y < y + ry && p.y + p.h > y - ry;
  for (const f of d.piranhas) if (f.state.state === 'leap' && f.state.y < f.surface + 6 && hits(f.state.x, f.state.y, 11 * AMZ.PIRANHA_SIZE, 8 * AMZ.PIRANHA_SIZE)) return 'bite';
  for (const fr of d.fruits) if (hits(fr.x, fr.y, 6, 6)) return 'splat';
  // ZAP: on the eel, or just above its back (not jumping high enough)
  for (const e of d.eels) {
    if (e.state.state !== 'zap') continue;
    const over = p.x < e.x + e.w + 6 && p.x + p.w > e.x - 6;
    if (over && p.y + p.h >= e.top - AMZ.EEL_REACH && p.y < e.top + 30) return 'zap';
  }
  return false;
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
function amzTile(lv, t, tx, ty, x, y) {
  if (lv.amz && lv.amz.obst && lv.amz.obst[ty] && lv.amz.obst[ty][tx]) return;   // (logs, rocks, stumps, ruins: drawn whole in amzDrawBack)
  if (lv.amz && isPit(lv, tx, ty) && t === '.') {                     // the river: muddy brown-green water
    ctx.fillStyle = AMZ.RIVER; ctx.fillRect(x, y + (ty === lv.h - 2 ? 10 : 0), TILE, TILE);
    if (ty === lv.h - 2) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x + wrapX(game.time * 14 + tx * 9, 26), y + 13, 6, 2); }
    return;
  }
  if (t === '^' && lv.amz) { drawBramble(lv, tx, ty, x, y); return; }   // thorny brambles (drawBramble below)
  THEMES.jungle.baseTile(lv, t, tx, ty, x, y);
  // the ground under a log, rock or stump is grassy too (not bare soil)
  if (t === '#' && lv.amz && lv.amz.obst && lv.amz.obst[ty - 1] && lv.amz.obst[ty - 1][tx]) {
    ctx.fillStyle = '#3f9a3a'; ctx.fillRect(x, y, TILE, 9);
    for (let i = 0; i < 4; i++) poly([[x + i * 8, y + 2], [x + i * 8 + 4, y - 5 - (tx + i) % 3 * 2], [x + i * 8 + 8, y + 2]], '#5cbf4a');
  }
}
// thorny brambles ('^'): a bushy clump of leaves with long purple canes arching
// up and drooping over, covered in sharp pale thorns – plus blackberries and the
// odd pink flower. Neighbouring '^' tiles grow together into one thicket.
function drawBramble(lv, tx, ty, x, y) {
  const time = game.time, B = y + TILE - 3, h1 = amzHash(tx * 3.1 + ty), h2 = amzHash(tx * 7.7 + 1), h3 = amzHash(tx * 1.3 + 5);
  const left = tileAt(lv, tx - 1, ty) === '^', right = tileAt(lv, tx + 1, ty) === '^';
  const thorn = (px, py, ang, len) => {                              // one thorn: a sharp pale spike with a dark red base
    const ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len, nx = -Math.sin(ang) * 2, ny = Math.cos(ang) * 2;
    poly([[px + nx * 1.3, py + ny * 1.3], [ex, ey], [px - nx * 1.3, py - ny * 1.3]], '#7a2236');
    poly([[px + nx * 0.8, py + ny * 0.8], [ex - Math.cos(ang) * 0.8, ey - Math.sin(ang) * 0.8], [px - nx * 0.8, py - ny * 0.8]], '#fbf1d4');
  };
  const cane = (sx, hgt, dir, sw) => {                               // a long cane arching up and drooping over at the tip
    const p0 = [sx, B], p1 = [sx + dir * 2, B - hgt - 8], p2 = [sx + dir * 14 + sw, B - hgt - 6], p3 = [sx + dir * 19 + sw, B - hgt + 9];
    const at = k => { const u = 1 - k; return [u * u * u * p0[0] + 3 * u * u * k * p1[0] + 3 * u * k * k * p2[0] + k * k * k * p3[0], u * u * u * p0[1] + 3 * u * u * k * p1[1] + 3 * u * k * k * p2[1] + k * k * k * p3[1]]; };
    ctx.strokeStyle = '#5a1f33'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(...p0); ctx.bezierCurveTo(...p1, ...p2, ...p3); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,130,160,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p0[0] - 1, p0[1]); ctx.bezierCurveTo(p1[0] - 1, p1[1], p2[0], p2[1] - 1, p3[0], p3[1] - 1); ctx.stroke();
    ctx.lineCap = 'butt';
    for (let k = 0.2, n = 0; k < 0.98; k += 0.13, n++) {             // thorns along it, on alternate sides
      const [px, py] = at(k), [qx, qy] = at(k + 0.01), a = Math.atan2(qy - py, qx - px);
      thorn(px, py, a + (n % 2 ? 1 : -1) * 1.25 * dir, 6.5);
    }
    const [tx2, ty2] = at(1), [ux, uy] = at(0.97);
    thorn(tx2, ty2, Math.atan2(ty2 - uy, tx2 - ux), 6);              // the sharp tip
    return at(0.55);
  };
  // the leafy clump (rounded off at the ends of the thicket)
  const l0 = left ? x - 3 : x + 2, r0 = right ? x + TILE + 3 : x + TILE - 2, mid = (l0 + r0) / 2;
  oval(mid, B, (r0 - l0) / 2 + 3, 10, '#1e4a22');
  // the canes behind the leaves
  const sway = Math.sin(time * 1.3 + tx * 0.9) * 1.5;
  const dirA = h1 < 0.5 ? 1 : -1;
  const knot = cane(x + 9 + h2 * 4, 15 + h1 * 7, dirA, sway);
  cane(x + 22 - h3 * 4, 11 + h3 * 6, -dirA, -sway);
  // bramble leaves: three pointy leaflets each, in two greens
  const leaf = (cx, cy, s, a, c) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    for (const la of [-0.75, 0, 0.75]) {
      ctx.save(); ctx.rotate(la); ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4 * s, -4 * s, 0, -10 * s); ctx.quadraticCurveTo(-4 * s, -4 * s, 0, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(20,50,20,0.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, -8.5 * s); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };
  leaf(l0 + (r0 - l0) * 0.25, B - 2, 1.0, -0.5 + h3 * 0.3, '#3d8a37');
  leaf(l0 + (r0 - l0) * 0.75, B - 2, 1.05, 0.5 - h2 * 0.3, '#4a9c40');
  leaf(mid + (h1 - 0.5) * 6, B - 4, 1.15, (h2 - 0.5) * 0.6, '#57ad48');
  // short thorny stubs sticking out of the clump
  thorn(l0 + 4, B - 4, -Math.PI / 2 - 0.6, 6); thorn(r0 - 4, B - 4, -Math.PI / 2 + 0.6, 6);
  // berries hanging from a cane: ripe blackberries and an unripe red one – or a pink flower
  const [bx, by] = knot;
  if (h3 < 0.72) {
    for (const [dx, dy] of [[0, 0], [2.4, 0.6], [1.2, -2], [-1.2, -1.6], [1, 1.8], [-0.8, 1]]) circle(bx + dx, by + 3 + dy, 1.7, '#2b1240');
    circle(bx + 0.6, by + 1.8, 0.6, 'rgba(255,255,255,0.7)');
    circle(bx + 7, by + 6, 2, '#d0402f'); circle(bx + 6.4, by + 5.3, 0.6, 'rgba(255,255,255,0.7)');
  } else {
    for (let i = 0; i < 5; i++) { const a = i * 1.257; oval(bx + Math.cos(a) * 2.8, by + 2 + Math.sin(a) * 2.8, 2.6, 1.7, '#f4a9c6', a); }
    circle(bx, by + 2, 1.4, '#f1c40f');
  }
}
// in front of the tiles: the eels and capybaras (and the water lapping over them), sparks
function amzDrawFront(lv) {
  const d = lv.amz;
  if (!d) return;
  for (const v of d.vines) drawVine(v, d.hold === v);
  for (const l of d.lilies) drawLily(l);
  for (const e of d.eels) drawEel(e);
  for (const c of d.capys) drawCapybara(c);
  for (const f of d.piranhas) drawPiranha(f);
  for (const m of d.monkeys) drawMonkey(m);
  const fruitCols = ['#f39c12', '#f1c40f', '#8e44ad'];
  for (const s of d.splats) {                                        // squashed fruit, fading
    ctx.globalAlpha = Math.max(0, 1 - s.t / 1.2); ctx.fillStyle = fruitCols[s.kind];
    for (let i = 0; i < 6; i++) { const a = i * 1.1; circle(s.x + Math.cos(a) * (4 + s.t * 10), s.y - Math.abs(Math.sin(a)) * 3, 2.5, ctx.fillStyle); }
    oval(s.x, s.y, 7, 3, fruitCols[s.kind]);
    ctx.globalAlpha = 1;
  }
  for (const fr of d.fruits) drawFruit(fr.x, fr.y, fr.kind, fr.spin);
  for (const s of d.sparks) {
    ctx.strokeStyle = 'rgba(255,250,140,' + (1 - s.t / 0.35) + ')'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); ctx.stroke();
  }
}
// an electric eel lying along the top of the water, head to the right
function drawEel(e) {
  const st = e.state, time = game.time, x0 = e.x - 6, x1 = e.x + e.w + 10, mid = e.top + 7, R = 7;    // (R = half its thickness)
  const glow = st.state === 'warn' ? 0.35 + 0.35 * Math.abs(Math.sin(time * (8 + st.k * 20))) : st.state === 'zap' ? 1 : 0;
  if (glow > 0) {                                                    // the electric glow round it
    const g = ctx.createRadialGradient((x0 + x1) / 2, mid, 6, (x0 + x1) / 2, mid, (x1 - x0) * 0.45);   // (just a soft glow close round it)
    g.addColorStop(0, 'rgba(160,230,255,' + 0.18 * glow + ')'); g.addColorStop(1, 'rgba(160,230,255,0)');
    ctx.save(); ctx.translate((x0 + x1) / 2, mid); ctx.scale(1, 0.35); ctx.translate(-(x0 + x1) / 2, -mid);
    ctx.fillStyle = g; ctx.fillRect(x0 - 20, mid - (x1 - x0) * 0.45, x1 - x0 + 40, (x1 - x0) * 0.9);
    ctx.restore();
  }
  // the long body, gently wavy, dark olive with a yellow-orange belly
  const wave = x => Math.sin(x * 0.06 + time * 2) * 2.5;
  ctx.beginPath(); ctx.moveTo(x0, mid + wave(x0));
  for (let x = x0; x <= x1 - 16; x += 6) ctx.lineTo(x, mid - R + wave(x));
  ctx.quadraticCurveTo(x1 + 4, mid - R + wave(x1), x1 + 6, mid + 1 + wave(x1));   // the blunt head
  for (let x = x1 - 16; x >= x0; x -= 6) ctx.lineTo(x, mid + R + wave(x));
  ctx.closePath();
  ctx.fillStyle = glow > 0.6 ? '#9fe8ff' : '#3b4a2a'; ctx.fill();
  ctx.fillStyle = glow > 0.6 ? '#fffbd0' : '#c98a3a';               // belly stripe
  ctx.beginPath(); for (let x = x0 + 4; x <= x1 - 10; x += 6) ctx.lineTo(x, mid + 2 + wave(x)); for (let x = x1 - 10; x >= x0 + 4; x -= 6) ctx.lineTo(x, mid + 6 + wave(x)); ctx.fill();
  ctx.fillStyle = glow > 0.6 ? 'rgba(255,255,255,0.5)' : 'rgba(150,170,90,0.45)';   // spots along its back
  for (let x = x0 + 10; x < x1 - 20; x += 14) { ctx.beginPath(); ctx.ellipse(x, mid - 3 + wave(x), 2.5, 1.5, 0, 0, Math.PI * 2); ctx.fill(); }
  poly([[x0 + 2, mid + wave(x0)], [x0 - 13, mid - 6 + Math.sin(time * 4) * 2], [x0 - 12, mid + 6 + Math.sin(time * 4) * 2]], glow > 0.6 ? '#9fe8ff' : '#3b4a2a');   // tail fin
  circle(x1 - 5, mid - 2.5 + wave(x1), 2.3, '#fff'); circle(x1 - 4.4, mid - 2.5 + wave(x1), 1.2, st.state === 'calm' ? '#111' : '#2a7fd0');   // eye
  ctx.strokeStyle = '#1e2614'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1 + 3, mid + 2 + wave(x1)); ctx.lineTo(x1 - 5, mid + 3 + wave(x1)); ctx.stroke();   // mouth
  // the water lapping over its lower half
  ctx.fillStyle = 'rgba(122,106,58,0.75)'; ctx.fillRect(e.x - 20, e.surface, e.w + 40, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(e.x - 18 + Math.sin(time * 3) * 3, e.surface - 1, 10, 2); ctx.fillRect(e.x + e.w + 6 - Math.sin(time * 3) * 3, e.surface - 1, 10, 2);
  if (st.state === 'zap') {                                          // lightning crackling all over it
    ctx.strokeStyle = 'rgba(255,255,170,0.95)'; ctx.lineWidth = 2;
    for (let b = 0; b < 5; b++) {
      let bx = e.x + Math.random() * e.w, by = e.top + 2;
      ctx.beginPath(); ctx.moveTo(bx, by);
      for (let s = 0; s < 4; s++) { bx += (Math.random() - 0.5) * 18; by -= 6 + Math.random() * 6; ctx.lineTo(bx, by); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,200,' + 0.05 * (1 - st.k) + ')'; ctx.fillRect(e.x - 30, e.top - 40, e.w + 60, 60);   // a faint flash
  } else if (st.state === 'warn') {                                  // little crackles
    ctx.strokeStyle = 'rgba(200,240,255,0.8)'; ctx.lineWidth = 1.2;
    for (let b = 0; b < 2; b++) {
      const bx = e.x + ((time * 97 + b * 53) % 1) * e.w;
      ctx.beginPath(); ctx.moveTo(bx, e.top); ctx.lineTo(bx + 4, e.top - 5); ctx.lineTo(bx - 2, e.top - 8); ctx.lineTo(bx + 3, e.top - 13); ctx.stroke();
    }
  }
}
// a capybara swimming, facing right: a big brown barrel of a body, its back the platform you stand on
function drawCapybara(c) {
  const st = c.state, x = c.cx, top = c.y, time = game.time, W = c.w / 2;
  if (st.state === 'down' || st.off > 26) {                          // under: just its eyes, ears and nose sticking out
    const hx = x + W - 12, sy = c.surface;
    oval(hx, sy - 1, 14, 4, '#7a5030');
    oval(hx - 8, sy - 4, 3, 3, '#5a3a22'); circle(hx - 2, sy - 3, 1.8, '#111'); circle(hx + 9, sy - 1, 1.6, '#3a2414');
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(hx - 18 + Math.sin(time * 3) * 2, sy, 8, 2); ctx.fillRect(hx + 12 - Math.sin(time * 3) * 2, sy, 8, 2);
    return;
  }
  const paddle = Math.sin(time * 3 + c.ph);
  ctx.save(); ctx.translate(x, top);
  ctx.fillStyle = '#6b4426';                                          // legs paddling under water
  for (const lx of [-W + 16, W - 22]) { ctx.save(); ctx.translate(lx, 26); ctx.rotate(paddle * 0.4); ctx.fillRect(-4, 0, 8, 14); ctx.restore(); }
  ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.ellipse(0, 16, W, 18, 0, 0, Math.PI * 2); ctx.fill();   // the body (its flat back = what you stand on)
  ctx.fillStyle = '#a8703a'; ctx.beginPath(); ctx.ellipse(-4, 4, W - 8, 5, 0, Math.PI, 0); ctx.fill();   // lighter fur along the top
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(-6, 6, W * 0.7, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,20,0.35)'; ctx.lineWidth = 1;        // shaggy fur
  for (let i = -W + 10; i < W - 10; i += 9) { ctx.beginPath(); ctx.moveTo(i, 4); ctx.lineTo(i + 3, 9); ctx.stroke(); }
  // the big blunt head
  ctx.fillStyle = '#8b5a2b'; fillRound(W - 24, -6, 36, 26, 10);
  ctx.fillStyle = '#6b4426'; fillRound(W + 2, 2, 10, 14, 5);         // its big square nose
  circle(W + 8, 6, 1.4, '#2a1a0e');
  oval(W - 18, -6, 4, 4, '#6b4426');                                 // little round ears
  const blink = Math.sin(time * 0.9 + c.ph * 3) > 0.97;
  if (blink) { ctx.fillStyle = '#2a1a0e'; ctx.fillRect(W - 6, 2, 6, 1.5); } else circle(W - 3, 2, 2.2, '#1a1008');
  if (c.look > 0) { ctx.fillStyle = '#2e7d32'; ctx.fillRect(W - 15, -15, 2, 5); circle(W - 14, -15, 3, '#f1c40f'); }   // (every other one has a little flower behind its ear)
  ctx.restore();
  // the water over its lower half (murky, but you can see it paddling)
  ctx.fillStyle = 'rgba(122,106,58,0.5)'; ctx.fillRect(x - W - 8, c.surface, c.w + 30, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x - W - 6 + Math.sin(time * 3) * 3, c.surface - 1, 10, 2); ctx.fillRect(x + W + 8 - Math.sin(time * 3) * 3, c.surface - 1, 10, 2);
}

// a liana tied to a branch, with leaves along it (bending a little as it swings)
function drawVine(v, held) {
  const ex = v.ax + Math.sin(v.ang) * v.len, ey = v.ay + Math.cos(v.ang) * v.len;
  const bend = -v.w * 10, mx = (v.ax + ex) / 2 + Math.cos(v.ang) * bend, my = (v.ay + ey) / 2 - Math.sin(v.ang) * bend;
  ctx.fillStyle = '#5a3d24'; fillRound(v.ax - 46, v.ay - 10, 92, 10, 5);   // the branch it hangs from
  ctx.fillStyle = '#4fa046'; ctx.fillRect(v.ax - 44, v.ay - 10, 88, 3); oval(v.ax - 34, v.ay - 12, 7, 3, '#5cbf4a', -0.3); oval(v.ax + 30, v.ay - 12, 7, 3, '#5cbf4a', 0.3);
  ctx.strokeStyle = '#3f7a2c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(v.ax, v.ay - 4); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke(); ctx.lineCap = 'butt';
  for (let k = 0.15; k < 0.95; k += 0.14) {                          // leaves
    const t = k, x = (1 - t) * (1 - t) * v.ax + 2 * t * (1 - t) * mx + t * t * ex, y = (1 - t) * (1 - t) * v.ay + 2 * t * (1 - t) * my + t * t * ey;
    oval(x + (Math.round(k * 7) % 2 ? 5 : -5), y, 6, 3, '#5cbf4a', Math.round(k * 7) % 2 ? 0.5 : -0.5);
  }
  if (!held) { circle(ex, ey, 4, '#3f7a2c'); oval(ex, ey + 4, 4, 6, '#4fa046'); }   // a loop at the end to grab
}
// a giant water lily leaf (with its upturned rim), sinking as the guinea pig stands on it
function drawLily(l) {
  const x = l.cx, y = l.y + 3, R = l.w / 2, time = game.time, wob = l.sink > 0 ? Math.sin(time * 18) * l.sink * 1.2 : 0;
  ctx.save(); ctx.translate(x, y + wob);
  ctx.fillStyle = '#2f7a34'; ctx.beginPath(); ctx.ellipse(0, 0, R, 9, 0, 0, Math.PI * 2); ctx.fill();   // the leaf
  ctx.fillStyle = '#4fae46'; ctx.beginPath(); ctx.ellipse(0, -1, R - 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,90,30,0.5)'; ctx.lineWidth = 1;          // veins
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(i * R * 0.28, i % 2 ? -6 : 6); ctx.stroke(); }
  poly([[0, 0], [R * 0.25, -9], [R * 0.05, -9]], '#7a6a3a');          // the notch
  ctx.strokeStyle = '#a8443a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -1, R - 1, 8, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();   // the reddish upturned rim
  if (l.flower) { for (let i = 0; i < 6; i++) { ctx.save(); ctx.translate(-R * 0.45, -8); ctx.rotate(i * 1.05); oval(5, 0, 6, 3, i % 2 ? '#f8d7e8' : '#ffffff'); ctx.restore(); } circle(-R * 0.45, -8, 3, '#f1c40f'); }
  ctx.restore();
  if (l.sink > 0) {                                                  // the pond water creeping over it as it sinks
    ctx.fillStyle = 'rgba(122,106,58,' + (0.25 + 0.6 * l.sink) + ')';
    ctx.fillRect(x - R - 4, l.surface + 2 - l.sink * 6, l.w + 8, 12 + l.sink * 6);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - R + Math.sin(time * 9) * 4, l.surface - l.sink * 6, 10, 2); ctx.fillRect(x + R - 12 - Math.sin(time * 9) * 4, l.surface - l.sink * 6, 10, 2);
  }
}
// a piranha: a dark shadow and bubbles while it's about to leap, then out of the water snapping its jaws
function drawPiranha(f) {
  const st = f.state, time = game.time, S = AMZ.PIRANHA_SIZE;
  if (!st) return;
  if (st.state === 'lurk' || st.state === 'warn') {
    const w = st.state === 'warn' ? st.k : 0;                        // its shadow under the water, rising as it gets ready
    ctx.fillStyle = 'rgba(30,25,10,' + (0.18 + 0.3 * w) + ')';
    ctx.beginPath(); ctx.ellipse(f.cx + Math.sin(time * 1.5 + f.cx) * (6 - 6 * w), f.surface + 16 - 8 * w, 13 * S, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
    if (st.state === 'warn') {
      for (let i = 0; i < 5; i++) { const k = (time * 2.5 + i / 5) % 1; circle(f.cx - 10 + i * 5, f.surface - k * 12, 1.5 + k * 1.8, 'rgba(255,255,255,' + 0.85 * (1 - k) + ')'); }
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - (time * 2) % 1)) + ')'; ctx.lineWidth = 1.5;   // ripples
      ctx.beginPath(); ctx.ellipse(f.cx, f.surface + 1, 8 + ((time * 2) % 1) * 18, 2 + ((time * 2) % 1) * 3, 0, 0, Math.PI * 2); ctx.stroke();
    }
    return;
  }
  if (st.state !== 'leap') return;
  const up = st.k < 0.5, open = 0.5 + 0.5 * Math.sin(time * 28);    // (nose up on the way up, down on the way down; jaws snapping)
  ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(up ? -Math.PI / 2 + 0.3 * f.dir : Math.PI / 2 - 0.3 * f.dir); ctx.scale(S, f.dir * S);
  // tail: forked, with a black band at its base
  poly([[-10, 0], [-22, -10], [-18, 0], [-22, 10]], '#7f8f8a');
  poly([[-12, -4], [-15, -6], [-15, 6], [-12, 4]], '#1f2526');
  // fins: back, belly
  poly([[-4, -10], [2, -15], [5, -9]], '#6f7f78');
  poly([[-6, 9], [-1, 13], [2, 8]], '#c8452a');
  // the tall, flat body: silvery-green back, fiery orange-red belly and throat
  const g = ctx.createLinearGradient(0, -11, 0, 11);
  g.addColorStop(0, '#6d7f74'); g.addColorStop(0.45, '#b9c4bb'); g.addColorStop(0.62, '#e8774a'); g.addColorStop(1, '#c43a22');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(40,50,45,0.45)';                             // dark speckles
  for (const [sx, sy] of [[-6, -6], [-2, -8], [2, -5], [-7, -2], [-3, -3], [5, -8]]) { ctx.beginPath(); ctx.arc(sx, sy, 0.9, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-2, -5, 6, 1.6, -0.2, 0, Math.PI * 2); ctx.fill();   // shine
  ctx.strokeStyle = 'rgba(60,40,30,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(3, 0, 7, -1.1, 1.1); ctx.stroke();   // gill
  // the head: big angry underbite with sharp teeth
  const jaw = 1 + open * 4;
  ctx.fillStyle = '#2a1414'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(15, -2); ctx.lineTo(16, 1 + jaw); ctx.lineTo(9, 5); ctx.closePath(); ctx.fill();   // mouth
  ctx.fillStyle = '#c43a22'; ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(17, 1 + jaw); ctx.lineTo(16, 4 + jaw); ctx.lineTo(7, 8); ctx.closePath(); ctx.fill();   // lower jaw, sticking out
  for (let i = 0; i < 4; i++) {
    poly([[9.5 + i * 1.8, -0.6 - i * 0.4], [10.4 + i * 1.8, 1.8], [11.3 + i * 1.8, -0.8 - i * 0.4]], '#fff');                       // top teeth
    poly([[9.5 + i * 2, 4.3 + i * jaw / 6], [10.4 + i * 2, 1.8 + i * jaw / 6], [11.3 + i * 2, 4 + i * jaw / 6]], '#fff');           // bottom teeth
  }
  circle(6, -4, 2.8, '#d62b1f'); circle(6.5, -4, 1.3, '#111'); circle(5.6, -4.8, 0.6, '#fff');   // red eye
  ctx.strokeStyle = '#2a1414'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(3, -7.5); ctx.lineTo(8.5, -5.5); ctx.stroke();   // angry brow
  ctx.restore();
  if (st.k < 0.15 || st.k > 0.85) for (let i = 0; i < 7; i++) {      // splash
    const a = -Math.PI / 2 + (i - 3) * 0.4, r = 6 + Math.abs(Math.sin(i * 2 + time * 10)) * 8;
    circle(f.cx + Math.cos(a) * r * 1.6, f.surface - 2 + Math.sin(a) * r, 2, 'rgba(255,255,255,0.75)');
  }
}
// a cheeky cartoon monkey sitting on a branch: big round head, heart-shaped face,
// round belly, long curly tail hanging down – and a fruit ready to throw!
// (drawn facing right, then mirrored when it looks left)
function drawMonkey(m) {
  const time = game.time, f = m.face, S = AMZ.MONKEY_SIZE;
  const throwing = m.throwT < 0.35, ready = m.cool < 1.2 && !throwing;
  const fur = '#6e4325', furDark = '#4e2d17', furLight = '#8a5833', face = '#f3cfa0', faceDark = '#dcae7c';
  const bob = Math.sin(time * 2.4 + m.x) * 0.7, blink = (time * 0.7 + m.x * 0.01) % 3.2 < 0.12;
  ctx.save(); ctx.translate(m.x, m.feet); ctx.scale(f * S, S);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the long tail hanging below the branch, curled at the end
  const sw = Math.sin(time * 1.5 + m.x) * 3;
  ctx.strokeStyle = fur; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(-8, -6); ctx.bezierCurveTo(-16, 4, -12 + sw, 18, -6 + sw, 26);
  ctx.bezierCurveTo(-1 + sw, 33, -8 + sw, 39, -12 + sw, 34); ctx.bezierCurveTo(-15 + sw, 30, -10 + sw, 28, -8 + sw, 31); ctx.stroke();
  // the far arm, hanging down behind the body
  ctx.strokeStyle = furDark; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-6, -25 + bob); ctx.quadraticCurveTo(-12, -16, -9, -8); ctx.stroke();
  circle(-9, -7, 2.8, faceDark);
  // the far leg
  oval(-3, -6, 8, 5.5, furDark);
  // the round body with a light belly
  const g = ctx.createLinearGradient(0, -32, 0, -3);
  g.addColorStop(0, furLight); g.addColorStop(1, furDark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -17 + bob * 0.5, 12, 14, 0.08, 0, Math.PI * 2); ctx.fill();
  oval(3.5, -15 + bob * 0.5, 7.5, 9.5, face, 0.08);
  // the near leg and the foot gripping the branch
  oval(5, -6, 8.5, 5.5, fur);
  oval(10, -1.5, 5.5, 2.6, faceDark);
  for (let i = 0; i < 3; i++) circle(13.5 + i * 0.4, -2.5 + i * 1.3, 1.1, faceDark);
  // the head
  const hx = 2, hy = -38 + bob;
  for (const [ex, er] of [[-11, 5.5], [15, 5]]) { circle(hx + ex, hy + 1, er, fur); circle(hx + ex, hy + 1, er * 0.58, faceDark); }   // ears
  ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(hx, hy, 12.5, 0, Math.PI * 2); ctx.fill();
  poly([[hx - 4, hy - 11], [hx - 1, hy - 17], [hx + 1, hy - 11.5], [hx + 4, hy - 16], [hx + 5, hy - 11]], fur);   // a tuft of hair
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(hx - 4, hy - 7, 6, 3, -0.4, 0, Math.PI * 2); ctx.fill();
  // the heart-shaped face
  ctx.fillStyle = face; ctx.beginPath();
  ctx.arc(hx - 1.5, hy - 1.5, 6.2, 0, Math.PI * 2); ctx.moveTo(hx + 11.7, hy - 1.5); ctx.arc(hx + 5.5, hy - 1.5, 6.2, 0, Math.PI * 2);
  ctx.moveTo(hx + 12, hy + 5); ctx.ellipse(hx + 2.5, hy + 5, 9.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  circle(hx - 4, hy + 4, 2.2, 'rgba(235,120,100,0.35)'); circle(hx + 9.5, hy + 4, 2.2, 'rgba(235,120,100,0.35)');   // rosy cheeks
  // big eyes looking at the guinea pig (and blinking now and then)
  for (const ex of [-1.5, 5.5]) {
    if (blink) { ctx.strokeStyle = '#2a160a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx + ex - 2.5, hy - 1); ctx.lineTo(hx + ex + 2.5, hy - 1); ctx.stroke(); continue; }
    oval(hx + ex, hy - 1.5, 3.1, 3.8, '#fff');
    circle(hx + ex + 0.9, hy - 1, 2, '#2a160a');
    circle(hx + ex + 0.2, hy - 2, 0.75, '#fff');
  }
  if (ready || throwing) {                                           // cheeky brows when it's about to throw
    ctx.strokeStyle = furDark; ctx.lineWidth = 1.4; ctx.beginPath();
    ctx.moveTo(hx - 4.5, hy - 7.5); ctx.lineTo(hx + 0.5, hy - 5.8); ctx.moveTo(hx + 3.5, hy - 5.8); ctx.lineTo(hx + 8.5, hy - 7.5); ctx.stroke();
  }
  circle(hx + 1.6, hy + 3.2, 0.8, '#5a3016'); circle(hx + 3.6, hy + 3.2, 0.8, '#5a3016');   // nostrils
  ctx.strokeStyle = '#5a2a14'; ctx.lineWidth = 1.3;
  if (throwing) { oval(hx + 2.6, hy + 7.3, 2.3, 2.6, '#7a2a1c'); }   // "oo-oo-aa!"
  else { ctx.beginPath(); ctx.arc(hx + 2.6, hy + 5.4, 3.6, 0.35, Math.PI - 0.35); ctx.stroke();   // a big cheeky grin
         if (ready) { ctx.fillStyle = '#fff'; ctx.fillRect(hx + 1.4, hy + 8.3, 2.4, 1.2); } }
  // the near arm: resting on the knee, wound up behind its head, or flinging the fruit forward
  let a, r = 14;                                                     // (angle of the hand around the shoulder, arm length)
  if (throwing) { const k = m.throwT / 0.35; a = -2.85 + k * 3.3; r = 18 - k * 3; }
  else if (ready) { a = -2.85 + Math.sin(time * 8) * 0.06; r = 18; }   // wound up out beside its head
  else a = 1.15;
  const sx = 6, sy = -25 + bob, hxA = sx + Math.cos(a) * r, hyA = sy + Math.sin(a) * r;
  const mx = (sx + hxA) / 2 + Math.cos(a + Math.PI / 2) * -4, my = (sy + hyA) / 2 + Math.sin(a + Math.PI / 2) * -4;
  ctx.strokeStyle = fur; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, hxA, hyA); ctx.stroke();
  circle(hxA, hyA, 3, faceDark);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  ctx.restore();
  if (ready) drawFruit(m.x + hxA * f * S, m.feet + (hyA - 5) * S, 0, 0, true);
}
// fruit: 0 = mango, 1 = banana, 2 = passion fruit
function drawFruit(x, y, kind, spin, held) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin || 0);
  if (kind === 1) { ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -4, 8, 0.3, Math.PI - 0.3); ctx.stroke(); ctx.lineCap = 'butt'; }
  else if (kind === 2) { circle(0, 0, 6, '#6c3483'); circle(-2, -2, 1.5, 'rgba(255,255,255,0.4)'); }
  else { ctx.fillStyle = '#f39c12'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 5.5, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.ellipse(-2, -1.5, 4, 3, 0.4, 0, Math.PI * 2); ctx.fill(); oval(4, -5, 3, 1.5, '#2e7d32', 0.5); }
  ctx.restore();
}

// ---------------------------------------------------------------------
//  The background: warm evening light over the Amazon. Far off the hazy
//  Andes, then layer after layer of rainforest canopy, each one darker and
//  nearer, with mist between them – giant kapok trees above the canopy,
//  macaws flying home, a few huge trunks, sunbeams, ferns along the floor
//  and big leaves hanging in front at the top.
// ---------------------------------------------------------------------
function amzHash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
// one layer of forest: a lumpy line of treetops, solid below
function amzCanopy(par, base, bump, amp, col, seed, ground, lit) {
  const o = cam.x * par, i0 = Math.floor(o / bump) - 2, i1 = Math.floor((o + VIEW_W) / bump) + 2;
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = i0; i <= i1; i++) {
    const x = i * bump - o, r = bump * (0.55 + 0.35 * amzHash(i + seed)), y = base - amp * amzHash(i * 1.7 + seed);
    ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillRect(0, base, VIEW_W, ground + 40 - base);
  if (lit) {                                                         // the sun catching the tops of the crowns
    ctx.fillStyle = lit; ctx.beginPath();
    for (let i = i0; i <= i1; i++) {
      const x = i * bump - o, r = bump * (0.55 + 0.35 * amzHash(i + seed)), y = base - amp * amzHash(i * 1.7 + seed);
      ctx.moveTo(x + r * 0.7, y - r * 0.3); ctx.ellipse(x + r * 0.15, y - r * 0.3, r * 0.55, r * 0.3, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}
function amzMist(y, h, a) {                                          // a band of mist lying over a layer of forest
  const g = ctx.createLinearGradient(0, y - h, 0, y + h);
  g.addColorStop(0, 'rgba(245,222,170,0)'); g.addColorStop(0.5, 'rgba(245,222,170,' + a + ')'); g.addColorStop(1, 'rgba(245,222,170,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y - h, VIEW_W, h * 2);
}
function amzBackground(lv) {
  const t = game.time, ground = floorScreenY(lv), hz = ground - 230;
  // the sky: deep teal above, glowing gold at the horizon
  const sky = ctx.createLinearGradient(0, 0, 0, hz + 60);
  sky.addColorStop(0, '#1f4b5e'); sky.addColorStop(0.5, '#5d8f8c'); sky.addColorStop(0.85, '#eab872'); sky.addColorStop(1, '#f8dea2');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // a big low hazy sun
  const sx = 700 - wrapX(cam.x * 0.02, 40), sy = hz - 20;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 300);
  glow.addColorStop(0, 'rgba(255,238,175,0.95)'); glow.addColorStop(0.25, 'rgba(255,205,125,0.45)'); glow.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, VIEW_W, hz + 120);
  circle(sx, sy, 32, '#fff3cc');
  // a few long thin clouds, lit from below
  for (let i = 0; i < 4; i++) {
    const cx = wrapX(i * 330 - cam.x * 0.03 + t * 4, VIEW_W + 360) - 180, cy = 60 + i * 30;
    oval(cx, cy, 130 + i * 15, 6, 'rgba(255,210,160,0.5)'); oval(cx + 30, cy + 3, 90, 3, 'rgba(255,240,210,0.45)');
  }
  // the Andes far away, pale and blue in the haze
  const o0 = cam.x * 0.03;
  ctx.fillStyle = '#9aa6b8'; ctx.beginPath(); ctx.moveTo(0, hz + 20);
  for (let x = 0; x <= VIEW_W + 40; x += 30) { const wx = x + o0; ctx.lineTo(x, hz - 30 - Math.abs(Math.sin(wx * 0.009)) * 75 - Math.sin(wx * 0.027) * 16); }
  ctx.lineTo(VIEW_W, hz + 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';                           // snow on the highest peaks
  for (let x = 0; x <= VIEW_W; x += 30) { const wx = x + o0, h = Math.abs(Math.sin(wx * 0.009)) * 75 + Math.sin(wx * 0.027) * 16; if (h > 72) poly([[x - 9, hz - 30 - h + 11], [x, hz - 30 - h], [x + 9, hz - 30 - h + 11]], 'rgba(255,255,255,0.7)'); }
  amzMist(hz, 40, 0.55);
  // canopy far away, then the great river glinting between the trees
  amzCanopy(0.06, hz + 22, 36, 14, '#8fa584', 1, ground, null);
  const o1 = cam.x * 0.09;
  ctx.fillStyle = '#e9c789'; ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 12) { const wx = x + o1, y = hz + 40 + Math.sin(wx * 0.005) * 8; if (x === 0) ctx.moveTo(x, y - 3); else ctx.lineTo(x, y - 3 - Math.abs(Math.sin(wx * 0.004)) * 3); }
  for (let x = VIEW_W; x >= 0; x -= 12) { const wx = x + o1; ctx.lineTo(x, hz + 40 + Math.sin(wx * 0.005) * 8 + 4 + Math.abs(Math.sin(wx * 0.004)) * 3); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,215,0.85)';
  for (let i = 0; i < 8; i++) { const gx = sx - 50 + i * 13 + Math.sin(t * 2 + i) * 4; ctx.fillRect(gx, hz + 40 + Math.sin((gx + o1) * 0.005) * 8, 8, 1.5); }
  amzCanopy(0.11, hz + 58, 46, 18, '#77936f', 7, ground, 'rgba(255,214,150,0.18)');
  // macaws flying home, small and far
  for (let i = 0; i < 4; i++) {
    const bx = wrapX(i * 52 + t * 42 - cam.x * 0.1, VIEW_W + 400) - 200, by = hz - 70 + [0, 18, 8, 28][i] + Math.sin(t * 1.3 + i) * 6;
    drawMacaw(bx, by, [0.75, 0.65, 0.85, 0.6][i], i % 2, t * 7 + i * 1.7);
  }
  amzMist(hz + 70, 34, 0.4);
  // giant kapok trees towering over the middle canopy: tall trunks, wide flat crowns
  const o3 = cam.x * 0.17;
  for (let i = -1; i < 5; i++) {
    const n = i + Math.floor(o3 / 330), x = i * 330 - wrapX(o3, 330) + 160 + amzHash(n) * 80, top = hz - 10 - amzHash(n + 9) * 40;
    ctx.fillStyle = '#5b6a52'; ctx.fillRect(x - 4, top, 8, ground - top);
    ctx.strokeStyle = '#5b6a52'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, top + 8); ctx.lineTo(x - 28, top - 4); ctx.moveTo(x, top + 12); ctx.lineTo(x + 30, top - 2); ctx.stroke();
    for (const [dx, dy, rx, ry] of [[-30, -6, 32, 11], [30, -4, 34, 10], [0, -14, 42, 13]]) oval(x + dx, top + dy, rx, ry, '#62805d');
    oval(x + 12, top - 20, 30, 5, 'rgba(255,214,150,0.35)');
  }
  amzCanopy(0.2, hz + 100, 60, 24, '#58784f', 13, ground, 'rgba(255,214,150,0.16)');
  amzMist(hz + 110, 30, 0.3);
  amzCanopy(0.32, hz + 150, 78, 28, '#3f6140', 21, ground, 'rgba(255,210,140,0.13)');
  // sunbeams slanting down through the gaps
  for (let i = 0; i < 4; i++) {
    const rx = 140 + i * 260 - wrapX(cam.x * 0.12, 260);
    const g = ctx.createLinearGradient(0, 0, 0, ground);
    g.addColorStop(0, 'rgba(255,225,160,0.16)'); g.addColorStop(1, 'rgba(255,225,160,0)');
    poly([[rx, 0], [rx + 34 + (i % 2) * 20, 0], [rx - 70, ground], [rx - 150, ground]], g);
  }
  // a few huge trunks nearby, with buttress roots and moss, lianas hanging straight down
  const o5 = cam.x * 0.5;
  for (let i = -1; i < 5; i++) {
    const n = i + Math.floor(o5 / 380), x = i * 380 - wrapX(o5, 380) + 90 + amzHash(n + 3) * 120, w = 22 + amzHash(n + 5) * 12;
    ctx.fillStyle = '#3d3a2c'; ctx.fillRect(x - w / 2, 0, w, ground + 10);
    poly([[x - w / 2, ground - 70], [x - w / 2 - 40, ground + 10], [x - w / 2, ground + 10]], '#363325');
    poly([[x + w / 2, ground - 55], [x + w / 2 + 36, ground + 10], [x + w / 2, ground + 10]], '#363325');
    ctx.fillStyle = 'rgba(255,220,160,0.14)'; ctx.fillRect(x + w / 2 - 6, 0, 6, ground);   // the sunny side
    ctx.fillStyle = 'rgba(110,160,80,0.35)'; ctx.fillRect(x - w / 2, 30, 5, ground - 50);   // moss
    ctx.strokeStyle = '#33502b'; ctx.lineWidth = 2; const sw = Math.sin(t * 0.8 + n) * 4, len = 160 + amzHash(n + 7) * 120;
    ctx.beginPath(); ctx.moveTo(x + w / 2 + 14, 0); ctx.quadraticCurveTo(x + w / 2 + 16 + sw, len / 2, x + w / 2 + 14 + sw * 1.6, len); ctx.stroke();
    for (let l = 24; l < len; l += 28) oval(x + w / 2 + 14 + sw * 1.6 * (l / len) + 4, l, 5, 2.2, '#4f8a3a', 0.7);
  }
  // mist on the forest floor
  const mist = ctx.createLinearGradient(0, ground - 90, 0, ground + 20);
  mist.addColorStop(0, 'rgba(250,230,190,0)'); mist.addColorStop(1, 'rgba(250,230,190,0.38)');
  ctx.fillStyle = mist; ctx.fillRect(0, ground - 90, VIEW_W, 110);
  // undergrowth: dark ferns and big leaves along the floor (behind the guinea pig)
  const o6 = cam.x * 0.75;
  for (let i = -1; i < 12; i++) {
    const n = i + Math.floor(o6 / 110), x = i * 110 - wrapX(o6, 110) + amzHash(n + 11) * 60, s = 0.8 + amzHash(n + 13) * 0.6;
    ctx.save(); ctx.translate(x, ground + 6);
    for (let k = -3; k <= 3; k++) {
      ctx.save(); ctx.rotate(k * 0.32 + Math.sin(t * 0.8 + n + k) * 0.03); oval(0, -34 * s, 8 * s, 34 * s, k % 2 ? '#24422a' : '#2b4d2f'); ctx.restore();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#2a1e14'; ctx.fillRect(0, ground + 20, VIEW_W, VIEW_H);   // (dark earth below the level, never sky)
  // big leaves hanging in front at the top, framing the view
  const o7 = cam.x * 0.9;
  for (let i = -1; i < 9; i++) {
    const n = i + Math.floor(o7 / 130), x = i * 130 - wrapX(o7, 130) + amzHash(n + 17) * 50, len = 26 + amzHash(n + 19) * 34;
    for (let k = -1; k <= 1; k++) {
      ctx.save(); ctx.translate(x + k * 14, -4); ctx.rotate(k * 0.5 + Math.sin(t * 0.9 + n + k) * 0.05);
      oval(0, len * 0.6, 9, len * 0.6, '#1d3a22'); ctx.strokeStyle = 'rgba(80,130,70,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, len * 1.1); ctx.stroke();
      ctx.restore();
    }
  }
  // one blue morpho butterfly drifting through
  const bx = wrapX(160 + t * 22 - cam.x * 0.55, VIEW_W + 200) - 100, by = ground - 170 + Math.sin(t * 0.9) * 30 + Math.sin(t * 2.3) * 8;
  drawMorpho(bx, by, 0.8, t * 6, Math.sin(t * 0.7) * 0.25);
  // fireflies and pollen floating in the warm air
  for (let i = 0; i < 9; i++) {
    const fx = wrapX(i * 113 + Math.sin(t * 0.7 + i) * 30 - cam.x * 0.5, VIEW_W), fy = ground - 30 - (i * 41) % 140 + Math.sin(t + i * 2) * 10;
    circle(fx, fy, 1.6, 'rgba(255,250,170,' + (0.35 + 0.5 * Math.abs(Math.sin(t * 2 + i))) + ')');
  }
}

// a macaw flying to the right: kind 0 = scarlet (red, with yellow and blue in its wings), 1 = blue-and-yellow
function drawMacaw(x, y, size, kind, ph) {
  const flap = Math.sin(ph), body = kind ? '#2b7bd6' : '#d8322a', belly = kind ? '#f4c430' : '#d8322a';
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size); ctx.rotate(-0.08 + Math.cos(ph) * 0.04);
  // the long tail, two-coloured
  poly([[-8, 0], [-40, 6], [-42, 9], [-8, 4]], kind ? '#2b7bd6' : '#d8322a');
  poly([[-8, 2], [-34, 10], [-35, 12], [-8, 5]], kind ? '#1f5fa8' : '#2b7bd6');
  // the far wing (behind the body)
  ctx.save(); ctx.translate(2, -2); ctx.scale(1, flap);
  poly([[0, 0], [-6, -20], [-16, -24], [-10, -4]], kind ? '#1f5fa8' : '#a82a22');
  ctx.restore();
  // the body and belly
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(1, 2.5, 8, 2.8, 0, 0, Math.PI * 2); ctx.fill();
  // the head: white face, a big hooked beak, an eye
  circle(11, -2, 5, body);
  oval(12.5, -1.5, 3, 2.6, '#f4efe6');
  ctx.fillStyle = kind ? '#1e1e1e' : '#efe6d2'; ctx.beginPath(); ctx.moveTo(15, -4); ctx.quadraticCurveTo(21, -4, 20, 1); ctx.lineTo(16, 0.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1e1e1e'; ctx.beginPath(); ctx.moveTo(15.5, 0.5); ctx.lineTo(18.5, 1.5); ctx.lineTo(15.5, 2.5); ctx.closePath(); ctx.fill();
  circle(12.5, -2.5, 1, '#111');
  // the near wing, flapping: coloured bands of feathers
  ctx.save(); ctx.translate(1, -1); ctx.scale(1, flap);
  const bands = kind ? ['#2b7bd6', '#3d93e8', '#1f5fa8'] : ['#d8322a', '#f4c430', '#2b7bd6'];
  poly([[2, 0], [-2, -14], [-6, -24], [-10, -4]], bands[0]);
  poly([[-2, -14], [-6, -24], [-16, -28], [-12, -12]], bands[1]);
  poly([[-12, -12], [-16, -28], [-26, -26], [-16, -6]], bands[2]);
  ctx.restore();
  ctx.restore();
}
// a blue morpho butterfly – kept simple: two blue wings on each side with a dark edge
function drawMorpho(x, y, size, ph, tilt) {
  const open = 0.2 + 0.8 * Math.abs(Math.cos(ph));                  // wings opening and closing
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(size, size);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side * open, 1);
    oval(10, -6, 11, 8, '#10325e', -0.5); oval(8, 6, 8, 6, '#10325e', 0.5);   // dark edge
    oval(9, -6, 9, 6.5, '#2f8cff', -0.5); oval(7.5, 5.5, 6.5, 4.8, '#2f8cff', 0.5);
    ctx.restore();
  }
  ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 9); ctx.stroke(); ctx.lineCap = 'butt';   // body
  ctx.restore();
}

// ---------------------------------------------------------------------
//  Obstacles: the '#' blocks standing on the ground aren't plain soil
//  here – each group of them becomes something from the jungle:
//    one tile .................. a tree stump with mushrooms / a mossy rock
//    one tile wide, taller ..... a broken old tree trunk with bracket fungi
//    a rectangle ............... a big fallen log / a huge mossy boulder
//    any other shape ........... ancient stone ruins overgrown with moss
//  (Only the look changes – they're just as solid as before.)
// ---------------------------------------------------------------------
function amzFindObstacles(level) {
  const d = amzData(level), H = level.h - 2;                         // (the bottom two rows are the ground itself)
  d.obst = []; d.blocks = [];
  for (let y = 0; y < level.h; y++) d.obst.push([]);
  const seen = {};
  let rects = 0, singles = 0;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < level.w; tx++) {
    if (level.grid[ty][tx] !== '#' || seen[tx + ',' + ty]) continue;
    const cells = [], stack = [[tx, ty]]; seen[tx + ',' + ty] = true;
    while (stack.length) {
      const [cx, cy] = stack.pop(); cells.push([cx, cy]);
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (ny < 0 || ny >= H || nx < 0 || nx >= level.w || seen[nx + ',' + ny] || level.grid[ny][nx] !== '#') continue;
        seen[nx + ',' + ny] = true; stack.push([nx, ny]);
      }
    }
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const b = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), cells, seed: d.blocks.length };
    const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, full = cells.length === w * h;
    if (w === 1 && h === 1) b.kind = singles++ % 2 ? 'rock' : 'stump';
    else if (w === 1 && full) b.kind = 'snag';
    else if (full && h <= 2) b.kind = rects++ % 2 ? 'boulder' : 'log';
    else if (full) b.kind = 'boulder';
    else b.kind = 'ruin';
    for (const [cx, cy] of cells) d.obst[cy][cx] = true;
    d.blocks.push(b);
  }
}
function amzDrawBack(lv) {
  const d = lv.amz;
  if (!d || !d.blocks) return;
  for (const b of d.blocks) {
    const X = b.x0 * TILE, Y = b.y0 * TILE, W = (b.x1 - b.x0 + 1) * TILE, H = (b.y1 - b.y0 + 1) * TILE;
    if (X > cam.x + VIEW_W + 40 || X + W < cam.x - 40) continue;
    if (b.kind === 'log') drawLog(X, Y, W, H, b.seed);
    else if (b.kind === 'boulder') drawBoulder(X, Y, W, H, b.seed);
    else if (b.kind === 'rock') drawBoulder(X, Y, W, H, b.seed);
    else if (b.kind === 'stump') drawStump(X, Y, W, H, b.seed);
    else if (b.kind === 'snag') drawSnag(X, Y, W, H, b.seed);
    else drawRuin(lv, b);
  }
}
function mossTop(x, y, w, seed) {                                    // a ragged cushion of moss along a top edge, with a few drips
  ctx.fillStyle = '#4c8f3a'; ctx.beginPath(); ctx.moveTo(x, y + 6);
  for (let i = 0; i <= w; i += 6) ctx.lineTo(x + i, y + 4 + Math.abs(Math.sin(i * 0.7 + seed)) * 5);
  ctx.lineTo(x + w, y - 1); ctx.lineTo(x, y - 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6cb64e'; ctx.fillRect(x + 2, y - 1, w - 4, 3);
  for (let i = 8; i < w - 4; i += 14 + (seed * 5) % 9) { ctx.fillStyle = '#4c8f3a'; fillRound(x + i, y + 4, 3, 6 + (i * seed) % 7, 1.5); }
}
function drawMushrooms(x, y, seed, s) {                              // a little cluster of orange mushrooms
  for (let i = 0; i < 3; i++) {
    const mx = x + i * 6 * s, my = y - (i === 1 ? 3 : 0) * s, r = (i === 1 ? 4.5 : 3.5) * s;
    ctx.fillStyle = '#efe1c4'; ctx.fillRect(mx - 1 * s, my - 1, 2 * s, 6 * s);
    ctx.fillStyle = '#e0702c'; ctx.beginPath(); ctx.ellipse(mx, my, r, r * 0.6, 0, Math.PI, 0); ctx.fill();
    circle(mx - r * 0.3, my - r * 0.3, 0.9 * s, '#fff3d6');
  }
}
function drawFern(x, y, s, flip) {                                   // a small fern growing out of a crack
  ctx.strokeStyle = '#3f8a34'; ctx.lineWidth = 1.6;
  for (let k = -2; k <= 2; k++) {
    const a = -Math.PI / 2 + k * 0.42 * (flip || 1), L = (16 - Math.abs(k) * 3) * s;
    const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * L * 0.6 + k * 2, y + Math.sin(a) * L * 0.5, ex, ey); ctx.stroke();
    for (let j = 0.35; j < 1; j += 0.2) oval(x + (ex - x) * j, y + (ey - y) * j, 3 * s * (1.1 - j), 1.3 * s, '#5cae46', a + 1.2);
  }
}
// a big fallen log lying on its side, its cut end showing tree rings
function drawLog(X, Y, W, H, seed) {
  const r = H / 2, endX = X + W - 11;
  ctx.fillStyle = '#5b3b22'; fillRound(X, Y, W, H, Math.min(12, r));
  const g = ctx.createLinearGradient(0, Y, 0, Y + H);                // round shading: light on top, dark underneath
  g.addColorStop(0, 'rgba(255,215,160,0.25)'); g.addColorStop(0.4, 'rgba(255,215,160,0)'); g.addColorStop(1, 'rgba(20,10,0,0.45)');
  ctx.fillStyle = g; fillRound(X, Y, W, H, Math.min(12, r));
  ctx.strokeStyle = 'rgba(35,20,8,0.55)'; ctx.lineWidth = 2;        // bark grooves along it
  for (let k = 1; k < 5; k++) {
    const gy = Y + H * k / 5; ctx.beginPath(); ctx.moveTo(X + 6, gy);
    for (let x = X + 6; x < endX - 8; x += 8) ctx.lineTo(x, gy + Math.sin(x * 0.15 + k * 2 + seed) * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(35,20,8,0.4)'; ctx.beginPath(); ctx.moveTo(X + W * 0.4, Y + 6); ctx.lineTo(X + W * 0.43, Y + H - 6); ctx.stroke();   // a crack
  // the cut end
  ctx.fillStyle = '#d3a265'; ctx.beginPath(); ctx.ellipse(endX, Y + r, 10, r - 1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a8743f'; ctx.lineWidth = 1.2;
  for (let k = 0.25; k < 1; k += 0.25) { ctx.beginPath(); ctx.ellipse(endX, Y + r, 10 * k, (r - 1) * k, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(endX, Y + r, 10, r - 1, 0, 0, Math.PI * 2); ctx.stroke();
  // a knot hole on the side, moss on top, mushrooms and a fern
  oval(X + W * 0.25, Y + r + 2, 6, 4, '#3a2312'); oval(X + W * 0.25, Y + r + 1, 3.5, 2.2, '#1a0e06');
  mossTop(X + 4, Y, W - 20, seed);
  drawMushrooms(X + W * 0.55, Y + H - 4, seed, 1);
  drawFern(X + 8, Y + 2, 0.8, -1);
}
// a huge rounded boulder, with moss on top and cracks
function drawBoulder(X, Y, W, H, seed) {
  const R = Math.min(W, H) * 0.42;
  ctx.fillStyle = '#6e7468'; fillRound(X, Y, W, H, R);
  const g = ctx.createLinearGradient(X, Y, X + W, Y + H);
  g.addColorStop(0, 'rgba(255,240,210,0.28)'); g.addColorStop(0.5, 'rgba(255,240,210,0)'); g.addColorStop(1, 'rgba(10,10,0,0.4)');
  ctx.fillStyle = g; fillRound(X, Y, W, H, R);
  ctx.strokeStyle = 'rgba(40,40,30,0.55)'; ctx.lineWidth = 1.5;      // cracks
  ctx.beginPath(); ctx.moveTo(X + W * 0.3, Y + H * 0.35); ctx.lineTo(X + W * 0.42, Y + H * 0.55); ctx.lineTo(X + W * 0.36, Y + H * 0.8);
  if (W > TILE) { ctx.moveTo(X + W * 0.7, Y + H * 0.25); ctx.lineTo(X + W * 0.62, Y + H * 0.5); }
  ctx.stroke();
  for (let i = 0; i < 3; i++) circle(X + W * (0.2 + i * 0.27), Y + H * (0.55 + (i % 2) * 0.2), 2 + i % 2, 'rgba(160,170,120,0.45)');   // lichen spots
  mossTop(X + R * 0.4, Y, W - R * 0.8, seed);
  if (W > TILE) drawFern(X + W - 10, Y + 4, 0.8, 1);
}
// a tree stump: flared roots at the bottom, rings on top, mushrooms on the side
function drawStump(X, Y, W, H, seed) {
  ctx.fillStyle = '#5b3b22';
  ctx.beginPath(); ctx.moveTo(X + 4, Y + 3); ctx.lineTo(X + W - 4, Y + 3);
  ctx.quadraticCurveTo(X + W - 3, Y + H - 8, X + W + 2, Y + H); ctx.lineTo(X - 2, Y + H); ctx.quadraticCurveTo(X + 3, Y + H - 8, X + 4, Y + 3); ctx.fill();
  ctx.strokeStyle = 'rgba(30,16,6,0.5)'; ctx.lineWidth = 1.5;
  for (const gx of [X + 10, X + 17, X + 24]) { ctx.beginPath(); ctx.moveTo(gx, Y + 6); ctx.lineTo(gx + Math.sin(gx) * 2, Y + H - 2); ctx.stroke(); }
  ctx.fillStyle = '#d3a265'; ctx.beginPath(); ctx.ellipse(X + W / 2, Y + 3, W / 2 - 4, 4, 0, 0, Math.PI * 2); ctx.fill();   // the cut top
  ctx.strokeStyle = '#a8743f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(X + W / 2, Y + 3, W / 4, 2, 0, 0, Math.PI * 2); ctx.stroke();
  drawMushrooms(X + W - 6, Y + H - 9, seed, 0.75);
}
// a broken old tree trunk standing up, splintered at the top, with bracket fungi
function drawSnag(X, Y, W, H, seed) {
  ctx.fillStyle = '#4e3420'; ctx.fillRect(X + 3, Y + 2, W - 6, H - 2);
  ctx.beginPath(); ctx.moveTo(X + 3, Y + H - 12); ctx.quadraticCurveTo(X + 2, Y + H - 2, X - 4, Y + H); ctx.lineTo(X + W + 4, Y + H); ctx.quadraticCurveTo(X + W - 2, Y + H - 2, X + W - 3, Y + H - 12); ctx.fill();   // roots
  poly([[X + 3, Y + 2], [X + 6, Y - 5], [X + 10, Y + 1], [X + 15, Y - 3], [X + 20, Y + 1], [X + 25, Y - 6], [X + W - 3, Y + 2]], '#4e3420');   // splinters
  ctx.fillStyle = 'rgba(255,215,160,0.18)'; ctx.fillRect(X + 4, Y + 2, 6, H - 4);   // light down one side
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(X + W - 10, Y + 2, 7, H - 4);
  ctx.strokeStyle = 'rgba(25,14,5,0.55)'; ctx.lineWidth = 1.5;
  for (const gx of [X + 11, X + 18, X + 24]) { ctx.beginPath(); ctx.moveTo(gx, Y + 4); for (let y = Y + 4; y < Y + H; y += 10) ctx.lineTo(gx + Math.sin(y * 0.2 + gx) * 1.5, y); ctx.stroke(); }
  for (let k = 0; k < Math.floor(H / TILE); k++) {                   // bracket fungi sticking out
    const fy = Y + 18 + k * TILE, side = (k + seed) % 2 ? 1 : -1, fx = side > 0 ? X + W - 3 : X + 3;
    ctx.fillStyle = '#d9b77a'; ctx.beginPath(); ctx.ellipse(fx + side * 5, fy, 7, 3.5, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.fill();
    ctx.fillStyle = '#b38a50'; ctx.fillRect(fx + side * 2 - 1, fy + 1, side * 9, 1.5);
  }
  ctx.strokeStyle = '#3f7a2c'; ctx.lineWidth = 2.5;                  // a vine winding round it
  ctx.beginPath(); ctx.moveTo(X + 2, Y + 8); for (let y = Y + 8; y < Y + H; y += 4) ctx.lineTo(X + W / 2 + Math.sin(y * 0.12) * (W / 2 - 1), y); ctx.stroke();
  for (let y = Y + 14; y < Y + H; y += 13) oval(X + W / 2 + Math.sin(y * 0.12) * (W / 2 - 1) + 4, y, 4, 2, '#5cae46', 0.6);
  oval(X + W / 2, Y + 1, W / 2 - 3, 3, '#4c8f3a');                    // moss on the top
}
// ancient stone blocks of a forgotten temple, overgrown – works for any shape
function drawRuin(lv, b) {
  const has = (tx, ty) => lv.amz.obst[ty] && lv.amz.obst[ty][tx];
  for (const [tx, ty] of b.cells) {
    const x = tx * TILE, y = ty * TILE, j = (tx * 7 + ty * 13 + b.seed) % 5;
    ctx.fillStyle = ['#7d8070', '#757868', '#838674', '#7a7c6a', '#80806e'][j]; ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = 'rgba(255,245,215,0.22)'; ctx.fillRect(x + 1, y + 1, TILE - 2, 2); ctx.fillRect(x + 1, y + 1, 2, TILE - 2);   // bevel
    ctx.fillStyle = 'rgba(20,20,10,0.35)'; ctx.fillRect(x + 1, y + TILE - 3, TILE - 2, 2); ctx.fillRect(x + TILE - 3, y + 1, 2, TILE - 2);
    if (j === 1 || j === 3) {                                         // a carved spiral / a little carved face
      ctx.strokeStyle = 'rgba(40,40,30,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath();
      if (j === 1) { for (let a = 0; a < 10; a += 0.4) { const r = a * 0.9; ctx.lineTo(x + 16 + Math.cos(a) * r, y + 16 + Math.sin(a) * r); } }
      else { ctx.rect(x + 8, y + 8, 16, 16); ctx.moveTo(x + 11, y + 13); ctx.lineTo(x + 14, y + 13); ctx.moveTo(x + 18, y + 13); ctx.lineTo(x + 21, y + 13); ctx.moveTo(x + 12, y + 19); ctx.lineTo(x + 20, y + 19); }
      ctx.stroke();
    }
    if (!has(tx, ty - 1)) mossTop(x, y, TILE, tx + ty);
    if (!has(tx + 1, ty) && j % 2 === 0) { ctx.strokeStyle = '#3f7a2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + TILE - 2, y + 2); ctx.quadraticCurveTo(x + TILE + 3, y + 14, x + TILE - 1, y + 26); ctx.stroke(); oval(x + TILE + 1, y + 16, 3.5, 2, '#5cae46', 0.8); }
  }
  const top = b.cells.reduce((a, c) => (c[1] < a[1] ? c : a));
  drawFern(top[0] * TILE + 22, top[1] * TILE + 2, 0.9, 1);
}

// ---------------------------------------------------------------------
//  Hooking all of this into the game (the jungle look gets these extras)
// ---------------------------------------------------------------------
THEMES.jungle.baseTile = THEMES.jungle.tile;                       // (the plain soil, branches, brambles and river)
THEMES.jungle.baseEnemy = THEMES.jungle.enemy;                     // (the walking armadillo)
// an armadillo – curling up into a banded ball (and a little tail and snout tucked in) when the guinea pig is near
function drawArmadillo(e) {
  const c = e.curl || 0;
  if (c <= 0) return THEMES.jungle.baseEnemy(e);
  if (c < 0.5) {                                                     // halfway: squashing down
    ctx.save(); ctx.translate(e.x + e.w / 2, e.y + e.h); ctx.scale(1 - c * 0.4, 1 - c * 0.3); ctx.translate(-(e.x + e.w / 2), -(e.y + e.h));
    THEMES.jungle.baseEnemy(e); ctx.restore(); return;
  }
  withEnemy(e, () => {
    const k = (c - 0.5) * 2, r = (e.h / (e.w / 30)) / 2 * (0.85 + 0.15 * k), wob = Math.sin(game.time * 3 + e.x) * 0.05;   // (as tall as it is: you can stand on the ball)
    ctx.save(); ctx.translate(0, -r); ctx.rotate(wob);
    ctx.fillStyle = '#a0846a'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();   // the shell ball
    ctx.strokeStyle = '#7a5e48'; ctx.lineWidth = 1.5;                   // its bands
    for (let b = -2; b <= 2; b++) { ctx.beginPath(); ctx.ellipse(b * r * 0.32, 0, r * 0.18, r * 0.96, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.35, r * 0.18, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b89a7e'; ctx.beginPath(); ctx.ellipse(r * 0.55, r * 0.55, 3, 2, 0.7, 0, Math.PI * 2); ctx.fill();   // the snout tucked in
    circle(r * 0.35, r * 0.4, 0.9, '#111');                                                   // an eye peeking out
    poly([[-r * 0.6, r * 0.6], [-r * 0.2, r * 0.95], [-r * 0.75, r * 0.85]], '#9a7a5e');       // the tail tucked round
    ctx.restore();
  });
}
Object.assign(THEMES.jungle, {
  letters: 'IJLNOV',
  enemySize: 1.4,                                                    // big armadillos (level.js grows them from the feet up)
  enemy: drawArmadillo,
  background: amzBackground,
  mark: amzMark,
  setup: amzSetup,
  before: amzBefore,
  after: amzAfter,
  tile: amzTile,
  drawFront: amzDrawFront,
  drawBack: amzDrawBack,                                             // (logs, rocks, stumps and ruins instead of plain soil)
});
