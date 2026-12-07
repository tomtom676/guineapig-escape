'use strict';
// =====================================================================
//  andes.js – level 9, the last one: the Andes in Peru, home at last!
//  It's dawn high in the mountains, above a sea of clouds, with snowy
//  peaks glowing pink and the ruins of Machu Picchu on a ridge.
//  Extra letters in maps/level9.js:
//    A  an alpaca lying in the grass (put it on the ground): it's soft and
//       fluffy – land on it and it bounces you up high ("mmmm!" it hums).
//    Q  a row of Q's = a grass-rope bridge over a gorge (put the Q's in the
//       row just above the ground, across a hole): it sags under the guinea
//       pig and wobbles when you land on it.
//    R  a stone doorway in an old Inca temple (put it in front of a wall,
//       on the ground or a step): every few seconds it rumbles and a big
//       round boulder rolls out to the LEFT – jump over it!
//    F  a geyser (a hot spring, on the ground): it bubbles... then shoots
//       up a tall column of water that carries the guinea pig high up.
//       Steer left / right to hop off at the top. Don't put a ledge (-)
//       right above it – the water would push you against it.
//    Z  two Z's = a zip line: from the first Z (higher, left) down to the
//       next Z (lower, right). Jump at the cable to grab it and whizz
//       down; jump to let go. More zip lines: more pairs of Z's.
//    W  a row of W's = the route of a giant Andean condor: it glides from
//       one end to the other and back, and waits a moment at each end.
//       Stand on its back and it carries you across a chasm. Put the W's
//       in the row just above the ground for easy boarding.
//    E  a llama in a colourful blanket (ride on its back!)
//    ^  woolly Andean cacti (prickly!)
//    #  on the ground: green terraces; higher up: Inca stone walls
//    -  a wooden platform on stilts with a colourful woven blanket
//  At the end (G) the guinea pig family is waiting at home – and there
//  are fireworks!
// =====================================================================

const AND = {
  ALPACA_BOUNCE: 830,    // how hard an alpaca bounces you (a normal jump is 640)
  BRIDGE_SAG: 26,        // how far a rope bridge sags under the guinea pig (px)
  BRIDGE_IDLE: 7,        // ...and how much it hangs down with nobody on it
  BOULDER_EVERY: 3.4,    // a temple door lets a boulder out about this often (s)...
  BOULDER_WARN: 0.8,     // ...it rumbles this long first
  BOULDER_R: 21,         // boulder radius (px)
  BOULDER_SPEED: 175,    // how fast it rolls (px/s – the guinea pig runs 260)
  BOULDER_RANGE: 1150,   // doors only let boulders out when the guinea pig is this close (px)
  GEYSER_CALM: 2.2,      // a geyser is quiet this long (s)...
  GEYSER_WARN: 1.0,      // ...bubbles and steams this long...
  GEYSER_BLOW: 2.6,      // ...and shoots up this long
  GEYSER_NEXT: 1.2,      // the next geyser along blows this much later
  GEYSER_HEIGHT: 330,    // how high the water goes (px; about 10 tiles)
  GEYSER_LIFT: 520,      // how fast the water carries the guinea pig up (px/s)
  ZIP_START: 140,        // the speed you grab a zip line with (px/s)...
  ZIP_ACCEL: 900,        // ...it speeds up on the way down...
  ZIP_MAX: 560,          // ...up to this speed
  ZIP_REGRAB: 0.4,       // after letting go it can't grab again for this long (s)
  CONDOR_WAIT: 1.4,      // a condor waits this long at each end of its route (s)...
  CONDOR_SPEED: 180,     // ...and glides this fast (px/s)
  CONDOR_ARC: 46,        // ...rising this much higher in the middle of the route (px)
  CONDOR_BACK: 96,       // how wide its back is – the part you can stand on (px)
  // the ending: run home, the family pops out, hugs and hearts – and fireworks!
  HOME: { WALK_END: 1.0, HUG: 1.4, BANNER: 2.4, FIRE: 2.0, TOTAL: 8.0 },
};

// ---------------------------------------------------------------------
//  Reading the map
// ---------------------------------------------------------------------
function andData(level) {
  return level.and || (level.and = { alpacas: [], bridges: [], doors: [], boulders: [], geysers: [], zipPts: [], zips: [], condors: [],
    zip: null, zipS: 0, zipV: 0, regrab: 0, t: 0, dust: [], drops: [] });
}
function andMark(level, ch, tx, ty) {
  const d = andData(level), cx = (tx + 0.5) * TILE, ground = (ty + 1) * TILE;
  const row = (list) => {                                            // touching letters in a row make one thing
    const prev = list.find(o => o.ty === ty && o.r === tx - 1);
    if (prev) prev.r = tx; else list.push({ ty, l: tx, r: tx });
  };
  if (ch === 'A') d.alpacas.push({ cx, ground, squish: 0, look: d.alpacas.length % 3, ph: d.alpacas.length * 1.7 });
  if (ch === 'Q') row(d.bridges);
  if (ch === 'W') row(d.condors);
  if (ch === 'R') d.doors.push({ cx, ground, cool: 1.2 + d.doors.length * 0.7, warn: 0 });
  if (ch === 'F') d.geysers.push({ cx, ground, ph: -d.geysers.length * AND.GEYSER_NEXT });
  if (ch === 'Z') d.zipPts.push({ x: cx, y: ty * TILE + TILE / 2 });
  return '.';
}
function andSetup(level) {
  const d = andData(level);
  for (const b of d.bridges) {
    b.x = b.l * TILE; b.w = (b.r - b.l + 1) * TILE; b.deck = (b.ty + 1) * TILE;
    b.load = 0; b.s = 0.5; b.wob = 0; b.h = 8; b.y = b.deck;
  }
  d.condors.forEach((c, i) => {
    c.ax = (c.l + 0.5) * TILE; c.bx = (c.r + 0.5) * TILE; c.base = (c.ty + 1) * TILE - 4;
    c.w = AND.CONDOR_BACK; c.h = 10; c.ph = i * 2.3; c.surface = 'soft'; c.fly = (c.bx - c.ax) / AND.CONDOR_SPEED;
    andPlaceCondor(c, 0);
  });
  d.zipPts.sort((a, b) => a.x - b.x);
  for (let i = 0; i + 1 < d.zipPts.length; i += 2) {
    const a = d.zipPts[i], b = d.zipPts[i + 1];
    d.zips.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, len: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x) });
  }
  for (const g of d.geysers) g.state = andGeyserNow(g, 0);
  d.decks = [];                                                      // ledges (-): wooden platforms on stilts (drawn whole in drawAndDeck)
  for (let ty = 0; ty < level.h; ty++) for (let tx = 0; tx < level.w; tx++) {
    if (level.grid[ty][tx] !== '-' || (tx > 0 && level.grid[ty][tx - 1] === '-')) continue;
    let r = tx; while (r + 1 < level.w && level.grid[ty][r + 1] === '-') r++;
    const foot = c => { for (let y = ty + 1; y < level.h; y++) if (level.grid[y][c] === '#') return y * TILE; return level.h * TILE; };
    d.decks.push({ l: tx, r, ty, footL: foot(tx), footR: foot(r), seed: d.decks.length });
  }
  level.enemiesAvoidSpikes = true;                                   // llamas turn round at the cacti
}
// where a condor is: waits at the left end, glides right (rising in the middle), waits, glides back
function andPlaceCondor(c, time) {
  const W = AND.CONDOR_WAIT, F = c.fly, cyc = 2 * (W + F), u = wrapX(time + c.ph, cyc);
  let k, dir;
  if (u < W) { k = 0; dir = 1; }
  else if (u < W + F) { k = (u - W) / F; dir = 1; }
  else if (u < 2 * W + F) { k = 1; dir = -1; }
  else { k = 1 - (u - 2 * W - F) / F; dir = -1; }
  const e = k * k * (3 - 2 * k), flying = k > 0 && k < 1;
  c.k = e; c.dir = dir; c.flying = flying;
  const cx = c.ax + (c.bx - c.ax) * e;
  c.x = cx - c.w / 2;
  c.y = c.base - Math.sin(Math.PI * e) * AND.CONDOR_ARC + Math.sin(time * 2.2 + c.ph) * 2;
}
// how a geyser is doing: calm / warn / blow, k = 0..1 through it, and how high the water is (px)
function andGeyserNow(g, time) {
  const A = AND, cyc = A.GEYSER_CALM + A.GEYSER_WARN + A.GEYSER_BLOW, u = wrapX(time + g.ph, cyc);
  if (u < A.GEYSER_CALM) return { state: 'calm', k: u / A.GEYSER_CALM, h: 0 };
  if (u < A.GEYSER_CALM + A.GEYSER_WARN) { const k = (u - A.GEYSER_CALM) / A.GEYSER_WARN; return { state: 'warn', k, h: 6 + k * 14 }; }
  const k = (u - A.GEYSER_CALM - A.GEYSER_WARN) / A.GEYSER_BLOW;
  const h = A.GEYSER_HEIGHT * Math.min(1, k / 0.12) * (k > 0.85 ? 1 - (k - 0.85) / 0.15 * 0.85 : 1);   // shoots up fast, sinks at the end
  return { state: 'blow', k, h };
}
// the deck of a rope bridge: how low it hangs at x (sags most under the guinea pig)
function andBridgeY(b, x) {
  const u = clamp((x - b.x) / b.w, 0, 1), s = clamp(b.s, 0.05, 0.95);
  const tri = u < s ? u / s : (1 - u) / (1 - s);
  const wob = Math.sin(game.time * 13) * b.wob * 4 * Math.sin(Math.PI * u);
  return b.deck + AND.BRIDGE_IDLE * Math.sin(Math.PI * u) + b.load * AND.BRIDGE_SAG * Math.sin(Math.PI * s) * tri + wob;
}

// where the guinea pig's feet rest on it: the highest point under its front, middle or back
// (so stepping off the end onto the bank is smooth)
function andBridgeTop(b, p) {
  return Math.min(andBridgeY(b, p.x + 2), andBridgeY(b, p.x + p.w / 2), andBridgeY(b, p.x + p.w - 2)) - 1;
}

// ---------------------------------------------------------------------
//  Sounds
// ---------------------------------------------------------------------
const playAlpacaHum = () => { gibTone(300, 340, 0.32, 'sine', 0.25); gibTone(600, 680, 0.25, 'sine', 0.06); gibTone(760, 980, 0.18, 'sine', 0.2, 0.12); };   // "mmmm!" + boing
const playRumble = () => { gibTone(60, 40, 0.8, 'sawtooth', 0.12); gibTone(90, 50, 0.6, 'square', 0.05, 0.1); };
const playBoulderThud = () => { gibTone(110, 45, 0.22, 'sawtooth', 0.16); };
const playBoulderCrash = () => { for (let i = 0; i < 4; i++) gibTone(160 - i * 25, 50, 0.15, 'sawtooth', 0.1, i * 0.05); };
const playGeyser = () => { gibTone(200, 900, 0.5, 'sawtooth', 0.05); gibSplash(); gibTone(80, 60, 0.9, 'sine', 0.2); };
const playBubble = () => gibTone(500 + Math.random() * 300, 900, 0.05, 'sine', 0.05);
const playZip = () => { gibTone(900, 1500, 0.5, 'sawtooth', 0.025); gibTone(300, 420, 0.1, 'triangle', 0.12); };
const playCondor = () => { gibTone(1200, 900, 0.3, 'triangle', 0.06); gibTone(1000, 800, 0.25, 'triangle', 0.05, 0.3); };
const playRopeCreak = () => gibTone(180, 140, 0.25, 'triangle', 0.08);
const playPop = () => { gibTone(1400, 200, 0.4, 'sawtooth', 0.06); gibTone(90, 40, 0.5, 'sine', 0.22); for (let i = 0; i < 5; i++) gibTone(2000 + Math.random() * 2000, 1500, 0.04, 'square', 0.025, 0.25 + i * 0.07); };
const playWhistle = () => gibTone(500, 1600, 0.6, 'sine', 0.05);

// ---------------------------------------------------------------------
//  Update – before the guinea pig moves
// ---------------------------------------------------------------------
function andBefore(lv, p, dt) {
  const d = lv.and;
  if (!d) return;
  d.t += dt;
  const near = x => Math.abs(x - p.x) < VIEW_W;
  // condors gliding back and forth (carrying a guinea pig on the back)
  for (const c of d.condors) {
    const ox = c.x, oy = c.y, was = c.flying;
    andPlaceCondor(c, d.t);
    c.dx = c.x - ox; c.dy = c.y - oy;
    if (c.flying && !was && near(c.x)) playCondor();
    if (p.riding === c) { moveX(p, lv, c.dx); p.y = c.y - p.h; }
  }
  // rope bridges: sag towards the guinea pig standing on them, settle when it's gone
  for (const b of d.bridges) {
    const on = p.riding === b;
    if (on) b.s = (p.x + p.w / 2 - b.x) / b.w;
    b.load = clamp(b.load + (on ? dt / 0.25 : -dt / 0.5), 0, 1);
    b.wob = Math.max(0, b.wob - dt * 1.6);
    if (on) {
      p.y = andBridgeTop(b, p) - p.h;
      // walking off the end onto the ground: step up the little bit the bridge sags (instead of bumping into the bank)
      const inp = readInput(), dir = ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) || Math.sign(p.vx);
      if (dir) {
        const col = Math.floor((dir > 0 ? p.x + p.w + 2 : p.x - 2) / TILE), row = Math.floor((p.y + p.h - 1) / TILE);
        if (tileAt(lv, col, row) === '#' && p.y + p.h - row * TILE <= AND.BRIDGE_SAG + 4 && tileAt(lv, col, row - 1) !== '#') { p.y = row * TILE - p.h; p.riding = null; }
      }
    }
  }
  // geysers
  for (const g of d.geysers) {
    const was = g.state.state;
    g.state = andGeyserNow(g, d.t);
    if (near(g.cx) && g.state.state === 'blow' && was !== 'blow') playGeyser();
    if (near(g.cx) && g.state.state === 'warn' && Math.random() < dt * 6) playBubble();
    if (g.state.state !== 'calm' && Math.random() < dt * (g.state.state === 'blow' ? 30 : 8)) {   // spray and steam
      const top = g.ground - g.state.h;
      d.drops.push({ x: g.cx + (Math.random() - 0.5) * 16, y: top, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 120, t: 0, steam: g.state.state === 'warn' || Math.random() < 0.3 });
    }
  }
  for (const s of d.drops) { s.t += dt; if (s.steam) { s.vy = -40; s.x += Math.sin(s.t * 3 + s.y) * 10 * dt; } else s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  d.drops = d.drops.filter(s => s.t < (s.steam ? 1.4 : 0.8));
  // temple doors letting boulders out
  for (const door of d.doors) {
    const close = door.cx - p.x < AND.BOULDER_RANGE && door.cx - p.x > -200;
    door.cool -= dt;
    if (door.cool < AND.BOULDER_WARN && door.cool + dt >= AND.BOULDER_WARN && close) playRumble();
    door.warn = door.cool < AND.BOULDER_WARN && close ? 1 - door.cool / AND.BOULDER_WARN : 0;
    if (door.cool <= 0) {
      door.cool = AND.BOULDER_EVERY;
      if (close) {
        const R = AND.BOULDER_R;
        d.boulders.push({ x: door.cx - R, y: door.ground - 2 * R, w: 2 * R, h: 2 * R, vx: -AND.BOULDER_SPEED, vy: 0, rot: 0 });
        for (let i = 0; i < 8; i++) d.dust.push({ x: door.cx + (Math.random() - 0.5) * 30, y: door.ground - Math.random() * 50, vx: -Math.random() * 60, vy: -Math.random() * 40, t: 0, r: 4 + Math.random() * 5 });
      }
    }
  }
  for (const b of d.boulders) {                                      // rolling boulders: down the steps, into the gorge
    const fall = b.vy;
    b.vx = -AND.BOULDER_SPEED; b.vy += PLAYER.GRAVITY * dt;
    const hit = moveAndCollide(b, lv, dt, true);
    b.rot += b.vx * dt / AND.BOULDER_R;
    if (b.onGround && fall > 260) {                                  // a hop down a step: thud!
      b.vy = -fall * 0.32; if (near(b.x)) playBoulderThud();
      for (let i = 0; i < 4; i++) d.dust.push({ x: b.x + b.w / 2 + (Math.random() - 0.5) * 30, y: b.y + b.h, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 50, t: 0, r: 3 + Math.random() * 4 });
    }
    if (b.onGround && Math.random() < dt * 10) d.dust.push({ x: b.x + b.w * 0.7, y: b.y + b.h - 2, vx: 30, vy: -20, t: 0, r: 2 + Math.random() * 3 });
    if (hit) {                                                       // smashed against a wall
      b.dead = true; if (near(b.x)) playBoulderCrash();
      for (let i = 0; i < 10; i++) d.dust.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: (Math.random() - 0.3) * 160, vy: -Math.random() * 160, t: 0, r: 3 + Math.random() * 5, rock: true });
    }
    if (b.y > lv.h * TILE + 100) b.dead = true;
  }
  d.boulders = d.boulders.filter(b => !b.dead);
  for (const s of d.dust) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.rock) s.vy += 800 * dt; }
  d.dust = d.dust.filter(s => s.t < 0.9);
  // alpacas: settling back after a bounce
  for (const a of d.alpacas) a.squish = Math.max(0, a.squish - dt * 3);
  // zip line: whizzing down (jump to let go)
  d.regrab = Math.max(0, d.regrab - dt);
  if (d.zip) {
    const z = d.zip;
    d.zipV = Math.min(AND.ZIP_MAX, d.zipV + AND.ZIP_ACCEL * Math.sin(z.ang) * dt);
    d.zipS += d.zipV * dt;
    const letGo = queued.jump, end = d.zipS >= z.len - 4;
    if (letGo || end) {
      p.vx = clamp(d.zipV * Math.cos(z.ang), -PLAYER.RUN, PLAYER.RUN);
      p.vy = letGo ? -330 : d.zipV * Math.sin(z.ang) * 0.4;
      p.springy = letGo; p.facing = 1;
      d.zip = null; d.regrab = AND.ZIP_REGRAB;
      if (letGo) { queued.jump = false; p.jumpBuffer = 0; playVineLetGo(); }
      else playVacuumLand();
    }
  }
}

// ---------------------------------------------------------------------
//  Update – after the guinea pig has moved. Returns true if it got hurt.
// ---------------------------------------------------------------------
function andAfter(lv, p, wasRiding) {
  const d = lv.and;
  if (!d) return false;
  if (p.vy >= 0) p.springy = false;
  // grabbing a zip line: jump into the cable
  if (!d.zip && d.regrab <= 0 && !p.onGround) {
    const hx = p.x + p.w / 2, hy = p.y + 2;
    for (const z of d.zips) {
      const t = ((hx - z.x1) * Math.cos(z.ang) + (hy - z.y1) * Math.sin(z.ang)) / z.len;
      if (t < 0 || t > 0.95) continue;
      const lx = z.x1 + Math.cos(z.ang) * t * z.len, ly = z.y1 + Math.sin(z.ang) * t * z.len;
      if (Math.hypot(hx - lx, hy - ly) < 14) { d.zip = z; d.zipS = t * z.len; d.zipV = Math.max(AND.ZIP_START, p.vx * Math.cos(z.ang)); playZip(); break; }
    }
  }
  if (d.zip) {                                                       // hanging under the little trolley
    const z = d.zip, lx = z.x1 + Math.cos(z.ang) * d.zipS, ly = z.y1 + Math.sin(z.ang) * d.zipS;
    p.x = lx - p.w / 2; p.y = ly + 10; p.vx = d.zipV * Math.cos(z.ang); p.vy = 0; p.onGround = false; p.riding = null; p.facing = 1;
    return false;
  }
  // standing on a condor's back or on a rope bridge
  const stand = (o, top, extra) => {
    const over = p.x + p.w / 2 > o.x && p.x + p.w / 2 < o.x + o.w;
    if (over && p.vy >= 0 && p.prevY + p.h <= top + 10 + extra && p.y + p.h >= top - 1) {
      if (wasRiding !== o) { playVacuumLand(); if (o.deck) { o.wob = 1; playRopeCreak(); } }
      p.y = top - p.h; p.vy = 0; p.onGround = true; p.riding = o;
    }
  };
  for (const c of d.condors) stand(c, c.y, Math.max(0, -(c.dy || 0)) + 4);
  for (const b of d.bridges) stand(b, andBridgeTop(b, p), 6);
  // alpacas: soft and springy – boing!
  for (const a of d.alpacas) {
    const top = a.ground - 26, over = p.x + p.w > a.cx - 28 && p.x < a.cx + 32;
    if (over && p.vy >= 0 && p.prevY + p.h <= top + 12 && p.y + p.h >= top - 1) {
      p.y = top - p.h; p.vy = -AND.ALPACA_BOUNCE; p.onGround = false; p.springy = true; p.riding = null;
      a.squish = 1; playAlpacaHum();
    }
  }
  // geysers: the water column carries the guinea pig up, and it floats at the top
  for (const g of d.geysers) {
    const st = g.state;
    if (st.state !== 'blow' || st.h < 40) continue;
    const top = g.ground - st.h, cx = p.x + p.w / 2;
    if (Math.abs(cx - g.cx) < 20 && p.y + p.h > top && p.y < g.ground) {
      const depth = p.y + p.h - top;                                 // how deep in the water column its feet are
      p.vy = depth > 50 ? -AND.GEYSER_LIFT : Math.min(p.vy, -AND.GEYSER_LIFT * depth / 50 + 60);
      p.onGround = false; p.springy = true; p.riding = null;
    }
  }
  // a rolling boulder = "Ouch!"
  for (const b of d.boulders) {
    const R = AND.BOULDER_R - 3, bx = b.x + b.w / 2, by = b.y + b.h / 2;
    const nx = clamp(bx, p.x, p.x + p.w), ny = clamp(by, p.y, p.y + p.h);
    if (Math.hypot(bx - nx, by - ny) < R) return 'squash';
  }
  return false;
}

// ---------------------------------------------------------------------
//  Tiles: green terraces on the ground, Inca stone walls higher up,
//  slate ledges, woolly cacti – and deep misty gorges
// ---------------------------------------------------------------------
function andHash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function andTile(lv, t, tx, ty, x, y) {
  const H = lv.h - 2, top = tileAt(lv, tx, ty - 1) !== '#';
  if (t === '#' && ty >= H) {                                        // the ground: a green terrace with a stone retaining wall
    ctx.fillStyle = '#6a5440'; ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = 'rgba(40,28,18,0.45)'; ctx.lineWidth = 1.5;
    const o = (ty % 2) * 16;
    ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x + TILE, y + 16);
    ctx.moveTo(x + o + 4, y + (top ? 10 : 0)); ctx.lineTo(x + o + 4, y + 16); ctx.moveTo(x + ((o + 20) % 32), y + 16); ctx.lineTo(x + ((o + 20) % 32), y + TILE); ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,190,0.08)'; ctx.fillRect(x, y + 17, TILE, 2);
    if (top) {
      ctx.fillStyle = '#5f9a3e'; ctx.fillRect(x, y, TILE, 10);
      ctx.fillStyle = '#7bbd4f'; ctx.fillRect(x, y, TILE, 4);
      for (let i = 0; i < 5; i++) poly([[x + i * 7, y + 3], [x + i * 7 + 3, y - 4 - (tx + i) % 3 * 2], [x + i * 7 + 6, y + 3]], (i + tx) % 2 ? '#8bc95a' : '#6fae47');
      const h = andHash(tx);
      if (h < 0.18) { circle(x + 10, y - 2, 2.2, '#f4d03f'); circle(x + 10, y - 2, 0.9, '#e67e22'); }          // little flowers
      else if (h < 0.3) { circle(x + 22, y - 2, 2, '#e84393'); circle(x + 25, y - 3, 1.8, '#f8f8ff'); }
    }
    return;
  }
  if (t === '#') {                                                   // higher up: an Inca wall of big fitted stones
    ctx.fillStyle = '#8f8676'; ctx.fillRect(x, y, TILE, TILE);
    const s = tx * 3 + ty * 7, a = 9 + andHash(s) * 12, b = 9 + andHash(s + 1) * 12, c = 10 + andHash(s + 2) * 10;
    const stones = [[[0, 0], [a, 0], [a - 2, c], [0, c + 2]], [[a, 0], [TILE, 0], [TILE, b], [a - 2, c]], [[0, c + 2], [a - 2, c], [TILE, b], [TILE, TILE], [0, TILE]]];
    stones.forEach((st, i) => {
      ctx.fillStyle = ['#9d9483', '#958c7b', '#a39a88'][(i + s) % 3];
      ctx.beginPath(); st.forEach(([px, py], j) => { const sx = x + px + (px === 0 ? 1 : px === TILE ? -1 : 0), sy = y + py + (py === 0 ? 1 : py === TILE ? -1 : 0); j ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.closePath(); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(50,44,36,0.6)'; ctx.lineWidth = 1.4;    // the tight joints
    ctx.beginPath(); ctx.moveTo(x + a, y); ctx.lineTo(x + a - 2, y + c); ctx.lineTo(x, y + c + 2); ctx.moveTo(x + a - 2, y + c); ctx.lineTo(x + TILE, y + b); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,215,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 1, y + c + 3.5); ctx.lineTo(x + a - 2, y + c + 1.5); ctx.stroke();
    if (tileAt(lv, tx, ty + 1) !== '#') { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + TILE - 3, TILE, 3); }
    if (top) {                                                       // grass and moss on top
      ctx.fillStyle = '#6fae47'; ctx.fillRect(x, y, TILE, 4);
      for (let i = 0; i < 4; i++) poly([[x + i * 8 + 1, y + 3], [x + i * 8 + 4, y - 3 - (tx + i) % 2 * 2], [x + i * 8 + 7, y + 3]], '#8bc95a');
    }
    return;
  }
  if (t === '-') return;                                            // (ledges: wooden platforms on stilts, drawn whole in drawAndDeck)
  if (t === '^') { drawAndCactus(lv, tx, ty, x, y); return; }
  if (isPit(lv, tx, ty)) {                                           // a deep gorge, with cloud drifting in it
    const g = ctx.createLinearGradient(0, y, 0, y + TILE);
    g.addColorStop(0, ty === lv.h - 2 ? 'rgba(70,80,105,0.55)' : 'rgba(45,50,70,0.85)'); g.addColorStop(1, ty === lv.h - 2 ? 'rgba(45,50,70,0.85)' : 'rgba(30,32,45,0.95)');
    ctx.fillStyle = g; ctx.fillRect(x, y, TILE, TILE);
    if (ty === lv.h - 2) { const w = Math.sin(game.time * 0.6 + tx * 0.8) * 6; oval(x + 16 + w, y + 6, 22, 6, 'rgba(255,240,240,0.35)'); }
  }
}
// "old man of the Andes": a column cactus wrapped in white wool, with yellow spines and red flowers
function drawAndCactus(lv, tx, ty, x, y) {
  const h = andHash(tx * 1.7 + ty), B = y + TILE, cx = x + TILE / 2 + (h - 0.5) * 6;
  const col = (px, w, top) => {
    ctx.fillStyle = '#4f7f45'; fillRound(px - w / 2, top, w, B - top, w / 2);
    ctx.fillStyle = 'rgba(250,250,245,0.85)';                        // woolly white hair
    for (let yy = top + 3; yy < B - 2; yy += 4) for (let xx = -w / 2 + 2; xx < w / 2 - 1; xx += 4) circle(px + xx + ((yy / 4) % 2) * 2, yy, 1.8, 'rgba(250,250,245,0.8)');
    ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 1.2; ctx.beginPath();   // spines
    for (let yy = top + 4; yy < B - 2; yy += 5) { ctx.moveTo(px - w / 2, yy); ctx.lineTo(px - w / 2 - 4, yy - 2); ctx.moveTo(px + w / 2, yy); ctx.lineTo(px + w / 2 + 4, yy - 2); }
    ctx.moveTo(px, top); ctx.lineTo(px, top - 4); ctx.moveTo(px - 3, top + 1); ctx.lineTo(px - 6, top - 2); ctx.moveTo(px + 3, top + 1); ctx.lineTo(px + 6, top - 2); ctx.stroke();
  };
  col(cx, 12, y + 4 + h * 6);
  if (h > 0.35) col(cx + (h > 0.7 ? 10 : -10), 8, y + 14 + h * 4);
  circle(cx + 3, y + 7 + h * 6, 3, '#d63b4c'); circle(cx + 3, y + 7 + h * 6, 1.2, '#f7b733');   // a red flower
}

// ---------------------------------------------------------------------
//  Things drawn behind the tiles: a village near home, temple doors,
//  geyser pools, zip line cables and posts
// ---------------------------------------------------------------------
function andDrawBack(lv) {
  const d = lv.and;
  if (!d) return;
  if (lv.goal) drawAndVillage(lv);
  for (const k of d.decks) drawAndDeck(k);                           // (before the temple doors, so a stilt goes behind a door)
  for (const z of d.zips) drawZipLine(lv, z);
  for (const door of d.doors) drawTempleDoor(door);
  for (const g of d.geysers) drawGeyserPool(g);
  for (const b of d.bridges) drawBridgePosts(b);
}
// a little Andean village: whitewashed adobe houses with red tiled roofs, blue doors, a church
// tower – and colourful bunting strung between them, as if for a party
function drawAndVillage(lv) {
  const g = lv.goal, ground = g.y + g.h, gx = g.x;
  if (gx + 400 < cam.x || gx - 900 > cam.x + VIEW_W) return;
  const houses = [[-700, 70, 46], [-560, 56, 40], [-420, 82, 50], [-250, 60, 42], [140, 76, 48], [260, 60, 40]];
  for (const [ox, w, h] of houses) {
    const x = gx + ox;
    ctx.fillStyle = '#efe6d6'; ctx.fillRect(x, ground - h, w, h);
    ctx.fillStyle = 'rgba(160,120,80,0.25)'; ctx.fillRect(x, ground - 10, w, 10);   // a muddy skirting
    poly([[x - 6, ground - h + 2], [x + w / 2, ground - h - 20], [x + w + 6, ground - h + 2]], '#b5462f');   // tiled roof
    ctx.strokeStyle = 'rgba(80,20,10,0.4)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 6 + i * 3, ground - h + 2 - i * 5); ctx.lineTo(x + w + 6 - i * 3, ground - h + 2 - i * 5); ctx.stroke(); }
    ctx.fillStyle = '#2f6db5'; fillRound(x + w / 2 - 7, ground - 26, 14, 26, 3);     // blue door
    ctx.fillStyle = '#2f6db5'; ctx.fillRect(x + 6, ground - h + 10, 10, 10);         // window
    ctx.fillStyle = '#f39c12'; ctx.fillRect(x + 6, ground - h + 20, 10, 3);          // flower box
    circle(x + 8, ground - h + 19, 2, '#e74c3c'); circle(x + 13, ground - h + 19, 2, '#f1c40f');
  }
  const tx = gx - 120;                                               // the church tower
  ctx.fillStyle = '#f4ecdc'; ctx.fillRect(tx, ground - 120, 34, 120);
  poly([[tx - 4, ground - 120], [tx + 17, ground - 150], [tx + 38, ground - 120]], '#b5462f');
  ctx.fillStyle = '#3a2a1e'; fillRound(tx + 10, ground - 108, 14, 20, 7);
  circle(tx + 17, ground - 94, 4, '#d4a017');                        // the bell
  ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx + 17, ground - 150); ctx.lineTo(tx + 17, ground - 164); ctx.moveTo(tx + 11, ground - 158); ctx.lineTo(tx + 23, ground - 158); ctx.stroke();
  // bunting: little coloured flags on strings
  const cols = ['#e74c3c', '#f1c40f', '#27ae60', '#2980b9', '#e84393', '#e67e22'];
  for (const [a, b] of [[-560, -420], [-250, -120], [-120, 60]]) {
    const x1 = gx + a + 30, x2 = gx + b + 10, y1 = ground - 64, sag = 18;
    ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, y1 + sag * 2, x2, y1); ctx.stroke();
    for (let i = 1; i < 12; i++) {
      const k = i / 12, fx = x1 + (x2 - x1) * k, fy = y1 + sag * 4 * k * (1 - k), sw = Math.sin(game.time * 3 + i) * 1.5;
      poly([[fx - 4, fy], [fx + 4, fy], [fx + sw, fy + 9]], cols[i % cols.length]);
    }
  }
}
function drawZipLine(lv, z) {
  for (const [px, py] of [[z.x1, z.y1], [z.x2, z.y2]]) {             // a wooden post at each end, down to the ground (the cable runs to its top)
    let ground = lv.h * TILE;
    for (let ty = Math.floor(py / TILE) + 1; ty < lv.h; ty++) if (tileAt(lv, Math.floor(px / TILE), ty) === '#') { ground = ty * TILE; break; }
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(px - 4, py - 8, 8, ground - py + 8);
    ctx.fillStyle = '#4e3420'; ctx.fillRect(px - 4, py - 8, 3, ground - py + 8);
    ctx.fillStyle = '#8a6a44'; fillRound(px - 7, py - 10, 14, 6, 2);
    poly([[px - 4, py - 2], [px - 16, py + 26], [px - 12, py + 26], [px - 1, py + 2]], '#5a3d24');   // a brace
  }
  ctx.strokeStyle = '#2d2a26'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(z.x1, z.y1); ctx.lineTo(z.x2, z.y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(z.x1, z.y1 - 1); ctx.lineTo(z.x2, z.y2 - 1); ctx.stroke();
  for (let i = 0; i < 3; i++) {                                      // little coloured ribbons tied on so you can see it
    const k = (i + 1) / 4, x = z.x1 + (z.x2 - z.x1) * k, y = z.y1 + (z.y2 - z.y1) * k, sw = Math.sin(game.time * 4 + i * 2) * 3;
    poly([[x, y], [x + 3 + sw, y + 10], [x - 2 + sw, y + 9]], ['#e74c3c', '#f1c40f', '#2980b9'][i]);
  }
}
// a ledge (-): a little wooden platform of lashed logs on stilts, with a colourful woven
// Andean blanket (a manta) draped over it, tassels and all – and sometimes a pot of flowers
function drawAndDeck(k) {
  if ((k.r + 1) * TILE < cam.x - 40 || k.l * TILE > cam.x + VIEW_W + 40) return;
  const x0 = k.l * TILE - 2, x1 = (k.r + 1) * TILE + 2, w = x1 - x0, y = k.ty * TILE, t = game.time;
  // stilts down to the ground (with a cross brace)
  const posts = [[x0 + 7, k.footL], [x1 - 7, k.footR]];
  for (const [px, foot] of posts) {
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(px - 3, y + 6, 6, foot - y - 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px + 1, y + 6, 2, foot - y - 6);
  }
  const bh = Math.min(posts[0][1], posts[1][1]) - y;
  if (bh > 40) { ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 + 7, y + 12); ctx.lineTo(x1 - 7, y + Math.min(bh - 6, 70)); ctx.moveTo(x1 - 7, y + 12); ctx.lineTo(x0 + 7, y + Math.min(bh - 6, 70)); ctx.stroke(); }
  // the deck: logs lying side by side, tied with red and yellow rope
  ctx.fillStyle = '#9a6b3c'; fillRound(x0, y, w, 10, 4);
  ctx.fillStyle = '#b8864f'; ctx.fillRect(x0 + 2, y + 1, w - 4, 3);
  ctx.fillStyle = 'rgba(60,35,15,0.5)'; ctx.fillRect(x0 + 2, y + 6, w - 4, 1);
  circle(x0 + 3, y + 5, 4.5, '#c79a62'); circle(x0 + 3, y + 5, 2, '#a87443');   // log ends
  circle(x1 - 3, y + 5, 4.5, '#c79a62'); circle(x1 - 3, y + 5, 2, '#a87443');
  for (let x = x0 + 12, i = 0; x < x1 - 8; x += 14, i++) { ctx.fillStyle = i % 2 ? '#f1c40f' : '#c0392b'; ctx.fillRect(x, y, 3, 10); }
  // the woven blanket draped over the middle: stripes and a zigzag, with a fringe of tassels
  const bx0 = x0 + w * 0.22, bx1 = x1 - w * 0.22, sway = Math.sin(t * 1.5 + k.seed) * 1.5;
  const stripes = ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2980b9', '#8e44ad', '#e84393'];
  ctx.save(); ctx.beginPath(); ctx.moveTo(bx0, y + 2); ctx.lineTo(bx1, y + 2); ctx.lineTo(bx1 + sway, y + 20); ctx.lineTo(bx0 + sway, y + 20); ctx.closePath(); ctx.clip();
  for (let i = 0; i < 6; i++) { ctx.fillStyle = stripes[(i + k.seed) % stripes.length]; ctx.fillRect(bx0 - 4, y + 2 + i * 3, bx1 - bx0 + 8, 3); }
  ctx.strokeStyle = '#fff6dc'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = bx0, i = 0; x <= bx1; x += 4, i++) ctx.lineTo(x + sway * 0.5, y + 10 + (i % 2 ? 2 : -2));
  ctx.stroke(); ctx.restore();
  for (let x = bx0 + 2; x < bx1; x += 5) { ctx.fillStyle = stripes[Math.floor(x / 5) % stripes.length]; ctx.fillRect(x + sway, y + 20, 1.6, 4 + Math.sin(x) * 1); }
  // a clay pot of red and yellow flowers on wider platforms
  if (k.r - k.l >= 2 && k.seed % 2 === 0) {
    const px = x1 - 14;
    ctx.fillStyle = '#b5562f'; ctx.beginPath(); ctx.moveTo(px - 6, y); ctx.lineTo(px + 6, y); ctx.lineTo(px + 4, y - 9); ctx.lineTo(px - 4, y - 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8f3f1f'; ctx.fillRect(px - 6, y - 10, 12, 2);
    ctx.fillStyle = '#3f7a2c'; ctx.fillRect(px - 3, y - 15, 1, 6); ctx.fillRect(px + 2, y - 14, 1, 5);
    circle(px - 3, y - 16, 2.6, '#e74c3c'); circle(px + 2, y - 15, 2.4, '#f1c40f'); circle(px, y - 19, 2.2, '#e84393');
  }
}
// an Inca doorway: a trapezoid opening in the wall with a big stone lintel – boulders roll out of it
function drawTempleDoor(door) {
  const x = door.cx, g = door.ground, sh = door.warn > 0 ? (Math.random() - 0.5) * 3 * door.warn : 0;
  ctx.fillStyle = '#7d7466'; poly([[x - 30, g], [x - 24, g - 64], [x + 30, g - 64], [x + 30, g]], '#7d7466');
  ctx.fillStyle = '#16120e'; poly([[x - 22 + sh, g], [x - 17 + sh, g - 52], [x + 18 + sh, g - 52], [x + 22 + sh, g]], '#16120e');
  ctx.fillStyle = '#a39a88'; fillRound(x - 30 + sh, g - 66, 62, 14, 2);   // the lintel
  ctx.strokeStyle = 'rgba(50,44,36,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 10, g - 66); ctx.lineTo(x - 12, g - 52); ctx.moveTo(x + 12, g - 66); ctx.lineTo(x + 14, g - 52); ctx.stroke();
  // a carved sun (Inti) above it
  circle(x + sh, g - 78, 8, '#d4a017'); circle(x + sh, g - 78, 5, '#f1c40f');
  ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(x + sh + Math.cos(a) * 9, g - 78 + Math.sin(a) * 9); ctx.lineTo(x + sh + Math.cos(a) * 13, g - 78 + Math.sin(a) * 13); }
  ctx.stroke();
  if (door.warn > 0) {                                               // rumbling: the eyes of a boulder glint in the dark... and dust falls
    ctx.fillStyle = 'rgba(200,180,150,' + 0.6 * door.warn + ')';
    for (let i = 0; i < 4; i++) circle(x - 14 + i * 9, g - 50 + ((game.time * 80 + i * 13) % 40), 1.5, ctx.fillStyle);
    circle(x - 4, g - 22, 9 * door.warn, 'rgba(120,110,95,' + door.warn + ')');
  }
}
// the hot spring around a geyser: a rocky rim and a turquoise pool with orange mineral edges
function drawGeyserPool(g) {
  const x = g.cx, y = g.ground;
  oval(x, y - 2, 34, 8, '#c86f2c'); oval(x, y - 3, 30, 6, '#e8a24a');
  oval(x, y - 3, 24, 4.5, '#3fb7c8'); oval(x - 5, y - 4, 9, 1.5, 'rgba(255,255,255,0.5)');
  for (const [dx, r] of [[-30, 7], [30, 6], [-22, 5], [24, 5]]) oval(x + dx, y - r + 1, r + 2, r, '#857b6d');
  oval(x, y - 6, 8, 3, '#5b544b');                                   // the vent
  const st = g.state;
  if (st && st.state === 'warn') {                                   // bubbling
    for (let i = 0; i < 4; i++) { const k = (game.time * 3 + i / 4) % 1; circle(x - 9 + i * 6, y - 4 - k * 8, 1.5 + k * 2, 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')'); }
  }
}
function drawBridgePosts(b) {
  for (const px of [b.x - 4, b.x + b.w + 4]) {
    ctx.fillStyle = '#5a3d24'; ctx.fillRect(px - 4, b.deck - 46, 8, 50);
    circle(px, b.deck - 46, 5, '#6b4a2b');
    ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 2;                  // rope knots wrapped round
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(px - 4, b.deck - 30 + k * 4); ctx.lineTo(px + 4, b.deck - 28 + k * 4); ctx.stroke(); }
  }
}

// ---------------------------------------------------------------------
//  Things drawn in front of the tiles (before the guinea pig)
// ---------------------------------------------------------------------
function andDrawFront(lv) {
  const d = lv.and;
  if (!d) return;
  for (const b of d.bridges) drawRopeBridge(b);
  for (const a of d.alpacas) drawAlpaca(a);
  for (const c of d.condors) drawCondor(c);
  for (const b of d.boulders) drawBoulderRock(b);
  for (const s of d.dust) {
    if (s.rock) { ctx.fillStyle = '#7d7466'; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); continue; }
    circle(s.x, s.y, s.r * (1 + s.t), 'rgba(190,170,140,' + 0.5 * (1 - s.t / 0.9) + ')');
  }
  if (d.zip) {                                                       // the trolley the guinea pig hangs from
    const z = d.zip, lx = z.x1 + Math.cos(z.ang) * d.zipS, ly = z.y1 + Math.sin(z.ang) * d.zipS;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(z.ang);
    ctx.fillStyle = '#c0392b'; fillRound(-9, -5, 18, 8, 3); circle(-5, -2, 3, '#555'); circle(5, -2, 3, '#555');
    ctx.restore();
    ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, ly + 2); ctx.lineTo(lx, ly + 16); ctx.stroke();
    for (let i = 0; i < 3; i++) circle(lx - 20 - i * 14, ly - Math.sin(z.ang) * (20 + i * 14) + 14 + i * 3, 1.5, 'rgba(255,255,255,' + (0.5 - i * 0.15) + ')');   // whoosh lines
  }
}
function andDrawOver(lv) {
  const d = lv.and;
  if (!d) return;
  for (const g of d.geysers) drawGeyserWater(g);
  for (const s of d.drops) {
    if (s.steam) circle(s.x, s.y, 4 + s.t * 10, 'rgba(255,255,255,' + 0.35 * (1 - s.t / 1.4) + ')');
    else circle(s.x, s.y, 2, 'rgba(210,245,255,' + (0.9 - s.t) + ')');
  }
}
// the rope bridge: planks hanging on two ropes, with rope handrails
function drawRopeBridge(b) {
  const n = Math.ceil(b.w / 12), pts = [];
  for (let i = 0; i <= n; i++) { const x = b.x + b.w * i / n; pts.push([x, andBridgeY(b, x)]); }
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;                    // the ropes under the planks
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 3) : ctx.moveTo(x - 4, y + 3))); ctx.stroke();
  for (let i = 0; i < n; i++) {                                      // planks (a few slightly crooked)
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], tilt = Math.atan2(y1 - y0, x1 - x0) + (andHash(i + b.l) - 0.5) * 0.12;
    ctx.save(); ctx.translate((x0 + x1) / 2, (y0 + y1) / 2); ctx.rotate(tilt);
    ctx.fillStyle = i % 3 ? '#a87a46' : '#94693b'; ctx.fillRect(-5.5, -1, 11, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-5.5, 3, 11, 1);
    ctx.restore();
  }
  // handrails: ropes hanging from post to post, with ropes down to the deck
  const rail = x => andBridgeY(b, x) - 22 + Math.sin(Math.PI * (x - b.x) / b.w) * 6;
  ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(b.x - 4, b.deck - 40);
  for (let i = 0; i <= n; i++) { const x = b.x + b.w * i / n; ctx.lineTo(x, rail(x)); }
  ctx.lineTo(b.x + b.w + 4, b.deck - 40); ctx.stroke();
  ctx.lineWidth = 1;
  for (let i = 1; i < n; i += 2) { const [x, y] = pts[i]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, rail(x)); ctx.stroke(); }
}
// an alpaca lying down with its legs tucked under: a big fluffy cushion with a long neck
function drawAlpaca(a) {
  const sq = a.squish, t = game.time, x = a.cx, y = a.ground;
  const cols = [['#f4ede0', '#e2d6c0'], ['#c99b6d', '#ad7f52'], ['#5a4a42', '#463830']][a.look];
  ctx.save(); ctx.translate(x, y); ctx.scale(1 + sq * 0.18, 1 - sq * 0.3);
  oval(0, -2, 30, 4, 'rgba(40,30,20,0.25)');
  for (let i = 0; i < 9; i++) {                                      // the fluffy body: lots of wool puffs
    const px = -22 + i * 5.5, py = -12 - Math.sin(i / 8 * Math.PI) * 10;
    circle(px, py, 9, cols[1]);
  }
  ctx.fillStyle = cols[0]; ctx.beginPath(); ctx.ellipse(0, -13, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 7; i++) circle(-18 + i * 6, -22 - Math.sin(i / 6 * Math.PI) * 4, 6, cols[0]);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-6, -20, 12, 4, -0.1, 0, Math.PI * 2); ctx.fill();
  // the neck and head (facing right), chewing
  const chew = Math.sin(t * 5 + a.ph) * 0.8, nod = Math.sin(t * 0.8 + a.ph) * 1.5;
  ctx.fillStyle = cols[0]; fillRound(16, -42 + nod, 11, 32, 5);
  for (let i = 0; i < 4; i++) circle(17 + (i % 2) * 8, -38 + i * 7 + nod, 5, cols[0]);
  oval(24, -44 + nod, 9, 7, cols[0]);                                 // the head with a fluffy topknot
  for (const dx of [-3, 2, 6]) circle(20 + dx, -51 + nod, 4, cols[0]);
  poly([[16, -50 + nod], [15, -60 + nod], [20, -51 + nod]], cols[1]); poly([[23, -51 + nod], [25, -61 + nod], [28, -51 + nod]], cols[1]);   // ears
  oval(30, -41 + nod + chew * 0.3, 5, 4, '#e8cdb0');                  // muzzle
  circle(33, -42 + nod, 0.9, '#3a2a20');
  ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(30, -38.5 + nod + chew); ctx.lineTo(34, -39 + nod + chew); ctx.stroke();
  const blink = (t * 0.6 + a.ph) % 3 < 0.12;
  if (blink) { ctx.fillRect(24, -46 + nod, 4, 1); } else { circle(26, -46 + nod, 2, '#1d1410'); circle(26.6, -46.7 + nod, 0.7, '#fff'); }
  // a tassel of coloured yarn on its ear (like in the Andes)
  circle(15, -61 + nod, 2.6, '#e84393'); circle(26, -62 + nod, 2.6, '#f1c40f');
  ctx.restore();
  if (sq > 0.3) for (let i = 0; i < 3; i++) circle(x - 16 + i * 16, y - 34 - (1 - sq) * 30, 2.5, 'rgba(255,255,255,' + sq + ')');   // fluff flying
}
// a giant Andean condor gliding with its wings spread – you ride on its back
function drawCondor(c) {
  const x = c.x + c.w / 2, y = c.y, f = c.dir, t = game.time;
  const flap = c.flying ? Math.sin(t * 2.2 + c.ph) * 0.12 : Math.sin(t * 5) * 0.05;
  ctx.save(); ctx.translate(x, y + 10); ctx.scale(f, 1);
  // the far wing (behind), the near wing (in front) – long black wings with white bands and fingered tips
  const wing = (side, shade) => {
    ctx.save(); ctx.scale(side, 1); ctx.rotate(-flap * side);
    ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(40, -16, 92, -6);
    for (let i = 0; i < 5; i++) { ctx.lineTo(104 - i * 4, -2 + i * 3); ctx.lineTo(96 - i * 5, 1 + i * 3); }
    ctx.quadraticCurveTo(40, 12, -6, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e4dc'; ctx.beginPath(); ctx.moveTo(14, -5); ctx.quadraticCurveTo(46, -10, 80, -3); ctx.quadraticCurveTo(46, 0, 14, 2); ctx.closePath(); ctx.fill();   // white band
    ctx.restore();
  };
  wing(-1, '#1c1a1e');
  // the body
  ctx.fillStyle = '#25222a'; ctx.beginPath(); ctx.ellipse(0, 0, 40, 11, 0, 0, Math.PI * 2); ctx.fill();
  poly([[-36, -3], [-58, -8], [-56, 6], [-36, 5]], '#1c1a1e');      // tail
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.ellipse(-4, -6, 28, 3, 0, 0, Math.PI * 2); ctx.fill();
  // white neck ruff, bare pinkish-grey head and hooked beak
  for (let i = 0; i < 5; i++) circle(34 + (i % 2) * 2, -4 + i * 2, 4.5, '#f4f1ea');
  ctx.strokeStyle = '#8a6f6a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(38, -2); ctx.quadraticCurveTo(46, -8, 50, -6); ctx.stroke(); ctx.lineCap = 'butt';
  oval(52, -6, 7, 5.5, '#8a6f6a'); oval(51, -11, 4, 2.5, '#6e5452');   // head + comb
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(57, -8); ctx.quadraticCurveTo(64, -7, 62, -1); ctx.lineTo(57, -3); ctx.closePath(); ctx.fill();
  circle(54, -7, 1.4, '#c0392b'); circle(54.3, -7.2, 0.6, '#111');
  wing(1, '#25222a');
  ctx.restore();
}
// a big round boulder with cracks, rolling
function drawBoulderRock(b) {
  const R = AND.BOULDER_R, x = b.x + b.w / 2, y = b.y + b.h / 2;
  oval(x, b.y + b.h + 1, R * 0.9, 3, 'rgba(30,20,10,0.25)');
  ctx.save(); ctx.translate(x, y); ctx.rotate(b.rot);
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.35, 3, 0, 0, R);
  g.addColorStop(0, '#b3a894'); g.addColorStop(1, '#6e6555');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,34,26,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath();
  ctx.moveTo(-R * 0.6, -R * 0.2); ctx.lineTo(-R * 0.1, R * 0.1); ctx.lineTo(R * 0.2, R * 0.6);
  ctx.moveTo(R * 0.3, -R * 0.7); ctx.lineTo(R * 0.15, -R * 0.2); ctx.stroke();
  circle(-R * 0.4, R * 0.45, 3, 'rgba(90,140,70,0.6)');               // a patch of moss (shows it rolling)
  ctx.restore();
}
// the water column of a geyser (in front of the guinea pig – it's inside it!)
function drawGeyserWater(g) {
  const st = g.state;
  if (!st || st.state !== 'blow' || st.h < 4) return;
  const x = g.cx, base = g.ground - 4, top = g.ground - st.h, t = game.time;
  const grad = ctx.createLinearGradient(0, top, 0, base);
  grad.addColorStop(0, 'rgba(235,250,255,0.85)'); grad.addColorStop(1, 'rgba(150,215,235,0.55)');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(x - 10, base);
  for (let yy = base; yy > top; yy -= 12) ctx.lineTo(x - 10 - Math.sin(yy * 0.08 + t * 12) * 3 - (base - yy) * 0.03, yy);
  for (let yy = top; yy <= base; yy += 12) ctx.lineTo(x + 10 + Math.sin(yy * 0.08 + t * 12 + 1) * 3 + (base - yy) * 0.03, yy);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 7; i++) {                                      // a frothy crown on top
    const a = i / 6 * Math.PI, r = 12 + Math.sin(t * 9 + i) * 3;
    circle(x - Math.cos(a) * 16, top + 4 - Math.sin(a) * 8, r * 0.7, 'rgba(250,255,255,0.8)');
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 6; i++) { const yy = base - ((t * 260 + i * 50) % Math.max(10, st.h)); ctx.fillRect(x - 3 + Math.sin(i * 3) * 4, yy, 2, 10); }
}

// ---------------------------------------------------------------------
//  The llama (E): woolly, with a long neck, banana ears with coloured
//  tassels and a bright woven blanket on its back (which you ride on)
// ---------------------------------------------------------------------
function drawAndLlama(e) {
  withEnemy(e, a => {
    const step = Math.sin(a * 0.9);
    ctx.fillStyle = '#e3d4bb';                                       // legs
    for (const [lx, ph] of [[-10, 0], [-6, Math.PI], [6, Math.PI], [10, 0]]) {
      const sw = Math.sin(a * 0.9 + ph) * 1.6;
      ctx.fillRect(lx + sw - 1.3, -10, 2.6, 10); ctx.fillStyle = '#5a4636'; ctx.fillRect(lx + sw - 1.4, -1.5, 2.8, 1.5); ctx.fillStyle = '#e3d4bb';
    }
    ctx.fillStyle = '#f2e8d6'; ctx.beginPath(); ctx.ellipse(0, -14, 14, 7, 0, 0, Math.PI * 2); ctx.fill();   // woolly body
    for (let i = -12; i <= 12; i += 4) circle(i, -19 + Math.abs(i) * 0.08, 3.2, '#f2e8d6');
    circle(-14, -15, 3, '#f2e8d6');                                  // tail
    // the woven blanket: red with yellow, green and blue stripes and a fringe
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-8, -22, 15, 9);
    ctx.fillStyle = '#f1c40f'; ctx.fillRect(-8, -20, 15, 1.4);
    ctx.fillStyle = '#27ae60'; ctx.fillRect(-8, -17.5, 15, 1.4);
    ctx.fillStyle = '#2980b9'; ctx.fillRect(-8, -15, 15, 1.4);
    ctx.fillStyle = '#f1c40f'; for (let i = -8; i < 7; i += 2) ctx.fillRect(i, -13, 1, 2.5);
    // the long neck and head
    ctx.fillStyle = '#f2e8d6'; fillRound(8, -38 + step * 0.3, 6, 24, 3);
    for (let i = 0; i < 4; i++) circle(9 + (i % 2) * 3, -34 + i * 5 + step * 0.3, 3, '#f2e8d6');
    oval(13, -38 + step * 0.3, 6, 4, '#f2e8d6');
    oval(17.5, -37 + step * 0.3, 3.2, 2.8, '#e3d4bb');               // muzzle
    ctx.fillStyle = '#f2e8d6'; ctx.beginPath(); ctx.ellipse(10, -45 + step * 0.3, 1.6, 4, -0.25, 0, Math.PI * 2); ctx.fill();   // banana ears
    ctx.beginPath(); ctx.ellipse(13.5, -45.5 + step * 0.3, 1.6, 4, 0.15, 0, Math.PI * 2); ctx.fill();
    circle(10, -49 + step * 0.3, 1.8, '#e84393'); circle(13.8, -49.5 + step * 0.3, 1.8, '#27ae60');   // tassels
    circle(14.5, -39 + step * 0.3, 1.1, '#1d1410'); circle(14.8, -39.3 + step * 0.3, 0.4, '#fff');
    circle(19.5, -37.5 + step * 0.3, 0.6, '#5a4030');
  });
}

// ---------------------------------------------------------------------
//  The background: dawn high in the Andes. Snowy peaks glowing pink in
//  the first sun, a sea of clouds filling the valleys, Machu Picchu on
//  its ridge, terraced green hills, condors circling, a faint rainbow,
//  golden ichu grass and little stone cairns along the path.
// ---------------------------------------------------------------------
function andPeaks(wx) {                                               // jagged mountain heights: a few saw-tooth waves added up (0..1)
  const tri = v => 1 - Math.abs(wrapX(v, 2) - 1);
  return tri(wx * 0.9) * 0.55 + tri(wx * 2.1 + 0.4) * 0.3 + tri(wx * 4.7 + 1.1) * 0.15;
}
function andRidge(par, base, amp, freq, col, seed) {                  // one range of mountains (jagged, with peaks)
  const o = cam.x * par;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-20, VIEW_H);
  for (let x = -20; x <= VIEW_W + 20; x += 8) ctx.lineTo(x, base - andPeaks((x + o) * freq + seed) * amp);
  ctx.lineTo(VIEW_W + 20, VIEW_H); ctx.closePath(); ctx.fill();
}
function andCloudSea(y, par, col, puff, t) {                           // a sea of clouds with puffy tops
  const o = cam.x * par + t * 6, i0 = Math.floor(o / puff) - 1;
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = i0; i < i0 + Math.ceil(VIEW_W / puff) + 3; i++) {
    const x = i * puff - o, r = puff * (0.6 + 0.4 * andHash(i * 3.3));
    ctx.moveTo(x + r, y); ctx.ellipse(x, y - r * 0.25, r, r * 0.45, 0, 0, Math.PI * 2);
  }
  ctx.rect(0, y, VIEW_W, VIEW_H - y); ctx.fill();
}
function andBackground(lv) {
  const t = game.time, ground = floorScreenY(lv), hz = ground - 170;
  // the dawn sky: deep blue up high, violet, then peach and gold at the horizon
  const sky = ctx.createLinearGradient(0, 0, 0, hz + 40);
  sky.addColorStop(0, '#2c3f7a'); sky.addColorStop(0.35, '#6f6aa8'); sky.addColorStop(0.7, '#e99a86'); sky.addColorStop(1, '#ffd79a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 18; i++) {                                     // the last stars fading
    const sx = wrapX(i * 173 - cam.x * 0.01, VIEW_W), sy = 12 + (i * 47) % 110;
    circle(sx, sy, 1, 'rgba(255,255,255,' + (0.25 + 0.25 * Math.sin(t * 2 + i)) + ')');
  }
  // the sun just rising behind the peaks, with long rays
  const sx = 760 - cam.x * 0.015, sy = hz - 70;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 380);
  glow.addColorStop(0, 'rgba(255,240,190,0.95)'); glow.addColorStop(0.2, 'rgba(255,200,140,0.5)'); glow.addColorStop(1, 'rgba(255,170,130,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save(); ctx.translate(sx, sy);
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); poly([[0, 0], [-14, -420], [14, -420]], 'rgba(255,230,180,' + (0.05 + 0.03 * Math.sin(t * 0.5 + i)) + ')'); }
  ctx.restore();
  circle(sx, sy, 30, '#fff4d0');
  // a faint rainbow over the valley on the other side
  ctx.lineWidth = 6;
  ['rgba(255,80,80,0.12)', 'rgba(255,180,60,0.12)', 'rgba(255,240,90,0.12)', 'rgba(90,220,120,0.12)', 'rgba(80,150,255,0.12)', 'rgba(150,90,220,0.12)'].forEach((c, i) => {
    ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(180 - cam.x * 0.02, hz + 60, 210 - i * 6, Math.PI * 1.08, Math.PI * 1.62); ctx.stroke();
  });
  // wispy pink clouds
  for (let i = 0; i < 4; i++) {
    const cx = wrapX(i * 300 - cam.x * 0.03 + t * 5, VIEW_W + 400) - 200, cy = 70 + i * 28;
    oval(cx, cy, 120, 7, 'rgba(255,190,190,0.45)'); oval(cx + 40, cy - 4, 70, 5, 'rgba(255,225,215,0.5)');
  }
  // the high snowy range far away: lavender, with snow glowing pink on the sunny side (alpenglow)
  const o0 = cam.x * 0.03, peakY = x => hz - 20 - andPeaks((x + o0) * 0.006 + 1.3) * 170;
  andRidge(0.03, hz - 20, 170, 0.006, '#9893c0', 1.3);
  ctx.save(); ctx.beginPath(); ctx.moveTo(-20, VIEW_H);               // snow: only on the mountains, above the snow line
  for (let x = -20; x <= VIEW_W + 20; x += 8) ctx.lineTo(x, peakY(x));
  ctx.lineTo(VIEW_W + 20, VIEW_H); ctx.closePath(); ctx.clip();
  const snow = ctx.createLinearGradient(0, 0, VIEW_W, 0);
  snow.addColorStop(0, '#f2eef8'); snow.addColorStop(0.6, '#ffd3dc'); snow.addColorStop(1, '#ffe0c0');
  ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(-20, 0);
  for (let x = -20; x <= VIEW_W + 20; x += 8) ctx.lineTo(x, hz - 95 + Math.sin((x + o0) * 0.09) * 8 + Math.sin((x + o0) * 0.23) * 5);   // a ragged snow line
  ctx.lineTo(VIEW_W + 20, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(80,70,130,0.18)';                            // shadowed (left) faces of the peaks
  for (let x = -20; x <= VIEW_W + 20; x += 8) { if (peakY(x + 8) < peakY(x)) ctx.fillRect(x, peakY(x), 8, VIEW_H); }
  ctx.restore();
  // a sea of clouds filling the valleys below the peaks
  andCloudSea(hz + 10, 0.05, 'rgba(255,226,222,0.9)', 70, t);
  // nearer mountains, blue-green, with Machu Picchu on its ridge
  andRidge(0.08, hz + 45, 100, 0.008, '#6d8797', 4.1);
  drawMachuPicchu(1100 - cam.x * 0.12, hz + 18);
  andCloudSea(hz + 62, 0.1, 'rgba(255,240,236,0.75)', 90, t * 1.4);
  // terraced green hills (andenes) closer by, with tiny llamas grazing
  const o3 = cam.x * 0.25;
  for (let i = -1; i < 5; i++) {
    const n = i + Math.floor(o3 / 330), hx = i * 330 - wrapX(o3, 330) + andHash(n) * 80, hh = 120 + andHash(n + 5) * 60;
    ctx.fillStyle = '#5d8a4c'; ctx.beginPath(); ctx.ellipse(hx + 160, ground + 30, 230, hh, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(60,90,40,0.6)'; ctx.lineWidth = 2;
    for (let r = 1; r < 6; r++) { ctx.beginPath(); ctx.ellipse(hx + 160, ground + 30, 230 - r * 26, hh - r * (hh / 6.5), 0, Math.PI * 1.04, -0.04); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(200,230,150,0.35)'; ctx.lineWidth = 1;
    for (let r = 1; r < 6; r++) { ctx.beginPath(); ctx.ellipse(hx + 160, ground + 28, 230 - r * 26, hh - r * (hh / 6.5), 0, Math.PI * 1.1, -0.1); ctx.stroke(); }
    if (andHash(n + 9) < 0.6) for (let k = 0; k < 2; k++) {        // tiny llamas
      const lx = hx + 120 + k * 22, ly = ground + 30 - hh * 0.55 + k * 3;
      ctx.fillStyle = '#f4ecdc'; ctx.fillRect(lx, ly, 8, 3); ctx.fillRect(lx + 6, ly - 5, 2, 5); ctx.fillRect(lx, ly + 3, 1, 3); ctx.fillRect(lx + 6, ly + 3, 1, 3);
    }
  }
  // condors circling high up, small and far
  for (let i = 0; i < 2; i++) {
    const a = t * 0.25 + i * 3, cx = 300 + i * 360 + Math.cos(a) * 120 - cam.x * 0.05 % 200, cy = 110 + Math.sin(a) * 30 + i * 20;
    ctx.strokeStyle = '#2a2530'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    const fl = Math.sin(t * 1.5 + i) * 2;
    ctx.beginPath(); ctx.moveTo(cx - 22, cy - 3 + fl); ctx.quadraticCurveTo(cx - 10, cy - 6, cx, cy); ctx.quadraticCurveTo(cx + 10, cy - 6, cx + 22, cy - 3 + fl); ctx.stroke(); ctx.lineCap = 'butt';
  }
  // mist rising off the valley
  const mist = ctx.createLinearGradient(0, ground - 100, 0, ground + 20);
  mist.addColorStop(0, 'rgba(255,240,230,0)'); mist.addColorStop(1, 'rgba(255,240,230,0.35)');
  ctx.fillStyle = mist; ctx.fillRect(0, ground - 100, VIEW_W, 120);
  // near: golden ichu grass tufts, a few polylepis trees and stone cairns (apachetas) along the path
  const o6 = cam.x * 0.7;
  for (let i = -1; i < 10; i++) {
    const n = i + Math.floor(o6 / 120), x = i * 120 - wrapX(o6, 120) + andHash(n + 11) * 60, kind = andHash(n + 13);
    if (kind < 0.18) {                                               // a cairn of stacked stones
      for (let k = 0; k < 5; k++) oval(x, ground - 4 - k * 7, 12 - k * 2, 4, k % 2 ? '#8a8276' : '#9c9486');
    } else if (kind < 0.32) {                                        // a gnarly polylepis tree with red papery bark
      ctx.strokeStyle = '#a0522d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, ground); ctx.quadraticCurveTo(x - 8, ground - 30, x + 4, ground - 56); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 3, ground - 30); ctx.lineTo(x - 18, ground - 44); ctx.stroke();
      for (const [dx, dy, r] of [[4, -60, 16], [-16, -48, 12], [14, -50, 11]]) oval(x + dx, ground + dy, r, r * 0.6, '#4f7a42');
    }
    ctx.save(); ctx.translate(x + 30, ground + 4);                    // a tuft of ichu grass
    for (let k = -4; k <= 4; k++) {
      ctx.strokeStyle = k % 2 ? '#c9a24a' : '#b08a3a'; ctx.lineWidth = 1.6;
      const sw = Math.sin(t * 1.4 + n + k * 0.3) * 3;
      ctx.beginPath(); ctx.moveTo(k * 2, 0); ctx.quadraticCurveTo(k * 4, -16, k * 6 + sw, -26 - (4 - Math.abs(k)) * 3); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#3a2c20'; ctx.fillRect(0, ground + 20, VIEW_W, VIEW_H);   // (earth below the level)
}
// Machu Picchu: the sugar-loaf peak of Huayna Picchu behind the ruined city on its saddle
function drawMachuPicchu(x, y) {
  if (x < -300 || x > VIEW_W + 300) return;
  poly([[x - 160, y + 40], [x - 60, y - 6], [x + 10, y - 2], [x + 60, y - 120], [x + 82, y - 128], [x + 110, y - 100], [x + 150, y - 10], [x + 220, y + 40]], '#5f7b6a');
  poly([[x + 60, y - 120], [x + 82, y - 128], [x + 96, y - 112], [x + 74, y - 70]], 'rgba(255,220,180,0.25)');   // sunlit side
  ctx.fillStyle = 'rgba(140,170,110,0.9)';                           // the green terraces on the saddle
  for (let i = 0; i < 5; i++) ctx.fillRect(x - 70 + i * 6, y - 4 + i * 6, 120 - i * 12, 3);
  ctx.fillStyle = '#c9c0ae';                                         // the stone buildings
  for (const [bx, bw, bh] of [[-50, 12, 7], [-34, 10, 9], [-20, 14, 6], [-2, 10, 8], [12, 12, 6], [28, 8, 7]]) {
    ctx.fillRect(x + bx, y - 8 - bh, bw, bh); ctx.fillStyle = '#8a7d68'; ctx.fillRect(x + bx, y - 8 - bh, bw, 2); ctx.fillStyle = '#c9c0ae';
  }
}

// ---------------------------------------------------------------------
//  HOME (G): a cosy burrow in a grassy mound with flowers, the guinea pig
//  family waiting outside, and a WELCOME HOME banner
// ---------------------------------------------------------------------
function drawAndHome(g) {
  const x = g.x + g.w / 2, ground = g.y + g.h, t = game.time;
  const cs = game.state === 'levelDone' && game.cutscene && game.cutscene.kind === 'theme' ? game.cutscene : null;
  const party = cs ? clamp((cs.t - AND.HOME.WALK_END + 0.2) / 0.4, 0, 1) : 0;
  // the mound and the burrow
  ctx.fillStyle = '#5f9a3e'; ctx.beginPath(); ctx.ellipse(x + 30, ground, 74, 46, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#7bbd4f'; ctx.beginPath(); ctx.ellipse(x + 24, ground - 4, 62, 38, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.lineTo(x + 24, ground - 4); ctx.fill();
  ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.ellipse(x + 34, ground, 18, 16, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x + 34, ground, 19, 17, 0, Math.PI, 0); ctx.stroke();
  for (const [dx, dy, c] of [[-26, -18, '#f1c40f'], [-10, -34, '#e84393'], [64, -26, '#f8f8ff'], [80, -12, '#e74c3c'], [46, -40, '#f39c12']]) {
    ctx.fillStyle = '#3f7a2c'; ctx.fillRect(x + 30 + dx - 0.5, ground + dy, 1, 6);
    circle(x + 30 + dx, ground + dy, 3, c); circle(x + 30 + dx, ground + dy, 1.2, '#fff3c4');
  }
  // the WELCOME HOME banner on two poles
  const by = ground - 110;
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 40, by, 4, 110); ctx.fillRect(x + 104, by, 4, 110);
  const wave = Math.sin(t * 2) * 2;
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(x - 36, by + 4); ctx.quadraticCurveTo(x + 34, by + 12 + wave, x + 104, by + 4); ctx.lineTo(x + 104, by + 26); ctx.quadraticCurveTo(x + 34, by + 34 + wave, x - 36, by + 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f1c40f'; ctx.fillRect(x - 36, by + 6, 140, 2); ctx.fillRect(x - 36, by + 23, 140, 2);
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff8e6'; ctx.fillText(tr('WELCOME HOME!'), x + 34, by + 16 + wave * 0.8);
  // the family: three guinea pigs, hopping – wildly once ours is home
  const family = ['ginger', 'snowy', 'swirly'];
  family.forEach((id, i) => {
    const hop = Math.max(0, Math.sin(t * (4 + party * 4) + i * 2)) * (6 + party * 10);
    const fx = x - 6 + i * 30 + (cs ? -party * (10 + i * 4) : 0);
    ctx.fillStyle = 'rgba(40,25,10,0.22)'; ctx.beginPath(); ctx.ellipse(fx, ground, 13, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(fx, ground - hop); ctx.scale(-0.9, 0.9);
    const skin = (typeof SKINS !== 'undefined' && SKINS.find(s => s.id === id)) || undefined;
    drawGuineaPig(null, hop > 1, skin, null);
    ctx.restore();
  });
}
// the ending: run home, everyone hops and hugs, hearts float up – and fireworks over the mountains!
const AND_FIREWORKS = [[2.0, -260, 330, '#ff5e7e'], [2.5, 60, 390, '#ffd166'], [2.9, -80, 430, '#6ee7ff'], [3.4, 220, 350, '#b28dff'],
  [3.8, -340, 410, '#7dff9b'], [4.2, 120, 440, '#ff9f43'], [4.6, -180, 370, '#ff5e7e'], [5.0, 300, 420, '#ffd166'], [5.4, -40, 450, '#6ee7ff'],
  [5.8, -300, 350, '#b28dff'], [6.2, 180, 400, '#7dff9b'], [6.6, -120, 430, '#ff9f43']];
function drawPigHome(p, cs) {
  const g = game.level.goal, ground = g.y + g.h, H = AND.HOME;
  const from = cs.startX + p.w / 2, to = g.x + g.w / 2 - 40;
  const k0 = Math.min(1, cs.t / H.WALK_END), x = from + (to - from) * (k0 * (2 - k0));
  const size = p.w / 30, home = cs.t >= H.WALK_END;
  const hop = home ? Math.max(0, Math.sin(cs.t * 8)) * 14 : Math.abs(Math.sin(cs.t * 14)) * 2;
  ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.beginPath(); ctx.ellipse(x, ground, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, ground - hop); ctx.scale((to >= from ? 1 : -1) * size, size);
  drawGuineaPig(home ? null : cs.t * 22, hop > 2);
  ctx.restore();
  // hearts floating up from the happy family
  if (cs.t > H.HUG) for (let i = 0; i < 8; i++) {
    const k = ((cs.t - H.HUG) * 0.6 + i / 8) % 1, hx = x + 30 + Math.sin(i * 2.3 + cs.t * 2) * 40, hy = ground - 40 - k * 120;
    drawHeart(hx, hy, 5 + (i % 3), 'rgba(255,90,120,' + (1 - k) + ')');
  }
  // fireworks bursting in the sky over the mountains (and confetti)
  for (const [t0, dx, h, col] of AND_FIREWORKS) {
    const u = cs.t - t0;
    if (u < -0.6 || u > 1.6) continue;
    const fx = x + dx, fy = ground - h;
    if (u < 0) { const k = 1 + u / 0.6; circle(fx, ground - 20 - (h - 20) * k, 2.5, '#fff6d0'); ctx.fillStyle = 'rgba(255,230,160,0.5)'; ctx.fillRect(fx - 1, ground - 20 - (h - 20) * k, 2, 18); continue; }
    if (!cs['fw' + t0]) { cs['fw' + t0] = true; playPop(); }
    const r = 105 * (1 - Math.pow(1 - Math.min(1, u / 0.9), 3)), a = Math.max(0, 1 - u / 1.6);
    ctx.globalAlpha = a * 0.35;                                       // a soft glow
    circle(fx, fy + u * u * 30, r * 0.9, col);
    ctx.globalAlpha = a;
    for (let i = 0; i < 26; i++) {                                    // sparks flying out, each with a little trail
      const ang = i / 26 * Math.PI * 2, px = fx + Math.cos(ang) * r, py = fy + Math.sin(ang) * r + u * u * 30;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx + Math.cos(ang) * r * 0.75, fy + Math.sin(ang) * r * 0.75 + u * u * 30); ctx.lineTo(px, py); ctx.stroke();
      circle(px, py, 3.4, col); circle(fx + Math.cos(ang + 0.12) * r * 0.55, fy + Math.sin(ang + 0.12) * r * 0.55 + u * u * 30, 2, '#fff');
    }
    if (u < 0.15) circle(fx, fy, 22 * (1 - u / 0.15), 'rgba(255,255,255,0.9)');
    ctx.globalAlpha = 1;
  }
  if (cs.t > H.FIRE) for (let i = 0; i < 30; i++) {                   // confetti drifting down
    const k = ((cs.t - H.FIRE) * 0.25 + i / 30) % 1, cx = x - 300 + (i * 97) % 600 + Math.sin(cs.t * 2 + i) * 10, cy = ground - 480 + k * 480;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(cs.t * 4 + i); ctx.fillStyle = ['#ff5e7e', '#ffd166', '#6ee7ff', '#7dff9b', '#b28dff'][i % 5]; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore();
  }
}
function drawHeart(x, y, s, col) {
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9); ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.4, x, y - s * 0.5);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.4, x + s * 1.6, y - s * 0.2, x, y + s * 0.9); ctx.fill();
}

// ---------------------------------------------------------------------
//  Hooking all of this into the game
// ---------------------------------------------------------------------
Object.assign(THEMES.andes, {
  letters: 'AQRFZW',
  mark: andMark,
  setup: andSetup,
  before: andBefore,
  after: andAfter,
  background: andBackground,
  tile: andTile,
  enemy: drawAndLlama,
  drawBack: andDrawBack,
  drawFront: andDrawFront,
  drawOver: andDrawOver,
  goal: drawAndHome,
  goalScene: {
    TOTAL: AND.HOME.TOTAL, BANNER_AT: AND.HOME.BANNER, MSG: 'Home at last! Welcome back to Peru!',
    update(cs) {
      if (!cs.home && cs.t >= AND.HOME.WALK_END) { cs.home = true; playAlpacaHum(); }
      if (!cs.whistle && cs.t >= AND.HOME.FIRE - 0.6) { cs.whistle = true; playWhistle(); }
    },
    drawPig: drawPigHome,
  },
});
