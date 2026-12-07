'use strict';
// =====================================================================
//  birds.js – pigeons flying over the street (letter F in a map).
//  Each pigeon flies back and forth above its spot and, when the guinea
//  pig comes near, drops pigeon poo. A shadow on the ground shows where
//  it will land – get hit and it's "Ouch!". On the ground it leaves a
//  white splat for a while (harmless).
// =====================================================================

const BIRDS = {
  RANGE: 5,          // how many tiles to each side of its spot the pigeon flies
  SPEED: 95,         // flying speed (pixels/s)
  AIM_AHEAD: 420,    // a running guinea pig: aims up to this far in front of it (picked at random each time)
  AIM_WINDOW: 24,    // how exactly it has to be in position before it lets go (pixels)
  NEAR: 240,         // ...but it drops anyway now and then when the guinea pig is this close (pixels)
  DROP_EVERY: 1.1,   // seconds between drops (plus a random bit up to DROP_RANDOM)
  DROP_RANDOM: 0.6,  // (smaller numbers = more poo = harder)
  GRAVITY: 280,      // how fast the poo speeds up as it falls (smaller = falls slower)
  MAX_FALL: 320,     // fastest it can fall (pixels/s)
  BIRD_SIZE: 2.25,   // how big the pigeons are drawn (same size as the ones walking on the pavement)
  POO_SIZE: 1.7,     // how big the poo is (the part that hits grows with it)
  SPLAT_TIME: 4,     // how long a splat stays on the ground (s)
};

function createBird(tx, ty) {
  const x = tx * TILE + TILE / 2;
  return {
    x: x, y: ty * TILE + TILE / 2,
    x0: x - BIRDS.RANGE * TILE, x1: x + BIRDS.RANGE * TILE,
    dir: (tx % 2) ? 1 : -1,
    timer: 0.6 + Math.random() * BIRDS.DROP_RANDOM,
    lead: Math.random() * BIRDS.AIM_AHEAD,
    flap: Math.random() * 6,
  };
}

// what's the first solid thing below (x, y)? returns its top in pixels (or null)
function groundBelow(lv, x, y) {
  const tx = Math.floor(x / TILE);
  for (let ty = Math.max(0, Math.floor(y / TILE)); ty < lv.h; ty++) {
    const t = tileAt(lv, tx, ty);
    if (t === '#' || t === '-') return ty * TILE;
  }
  return null;
}

// Moves the pigeons and their droppings. Returns true if the guinea pig got hit.
function updateBirds(lv, p, dt) {
  if (!lv.birds.length && !lv.drops.length && !lv.splats.length) return false;
  const px = p.x + p.w / 2;
  for (const b of lv.birds) {
    b.flap += dt;
    b.x += b.dir * BIRDS.SPEED * dt;
    if (b.x < b.x0) { b.x = b.x0; b.dir = 1; }
    if (b.x > b.x1) { b.x = b.x1; b.dir = -1; }
    b.timer -= dt;
    // standing still: it aims right at the guinea pig; running: at a random spot in front of it
    // (and if it can't get into position soon, it lets go anyway when the guinea pig is near)
    const moving = Math.abs(p.vx) > 40, aim = moving ? px + Math.sign(p.vx) * b.lead : px;
    const aimed = Math.abs(b.x - aim) < BIRDS.AIM_WINDOW, impatient = b.timer < -0.4 && Math.abs(b.x - px) < BIRDS.NEAR;
    if (b.timer <= 0 && (aimed || impatient)) {
      lv.drops.push({ x: b.x, y: b.y + 8, vx: 0, vy: 0 });
      b.timer = BIRDS.DROP_EVERY + Math.random() * BIRDS.DROP_RANDOM;
      b.lead = Math.random() * BIRDS.AIM_AHEAD;
      if (typeof playPlop === 'function') playPlop();
    }
  }
  let hit = false;
  for (const d of lv.drops) {
    d.vy = Math.min(d.vy + BIRDS.GRAVITY * dt, BIRDS.MAX_FALL);
    d.x += d.vx * dt; d.y += d.vy * dt;
    const s = BIRDS.POO_SIZE;
    if (overlaps(p, { x: d.x - 5 * s, y: d.y - 6 * s, w: 10 * s, h: 12 * s })) { hit = true; d.gone = true; continue; }
    const gy = groundBelow(lv, d.x, d.y - 8 * s);
    if (gy !== null && d.y + 4 * s >= gy) { d.gone = true; lv.splats.push({ x: d.x, y: gy, t: 0 }); if (typeof playSplat === 'function') playSplat(); }
    if (d.y > lv.h * TILE + 50) d.gone = true;
  }
  lv.drops = lv.drops.filter(d => !d.gone);
  for (const s of lv.splats) s.t += dt;
  lv.splats = lv.splats.filter(s => s.t < BIRDS.SPLAT_TIME);
  return hit;
}

// on the ground (drawn under the guinea pig): splats, and the shadows of falling poo
function drawBirdGround(lv) {
  const s = BIRDS.POO_SIZE;
  for (const sp of lv.splats) {
    ctx.globalAlpha = Math.min(1, (BIRDS.SPLAT_TIME - sp.t) * 1.5);
    ctx.fillStyle = '#f4f2ea';
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y - 1, 8 * s, 2.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    for (const [dx, r] of [[-9, 1.6], [8, 1.4], [3, 1.2]]) { ctx.beginPath(); ctx.arc(sp.x + dx * s, sp.y - 1.5 * s, r * s, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(sp.x + s, sp.y - 2 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const d of lv.drops) {                                    // the shadow grows as the poo gets closer
    const gy = groundBelow(lv, d.x, d.y);
    if (gy === null) continue;
    const k = 1 - Math.min(1, (gy - d.y) / 320);
    ctx.fillStyle = 'rgba(30,20,10,' + (0.15 + 0.3 * k) + ')';
    ctx.beginPath(); ctx.ellipse(d.x, gy - 1, (4 + 8 * k) * s, (1.5 + 2 * k) * s, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// in the air (drawn over everything): the pigeons and the falling poo
function drawBirds(lv) {
  const s = BIRDS.POO_SIZE, bs = BIRDS.BIRD_SIZE;
  for (const d of lv.drops) {
    ctx.fillStyle = '#f4f2ea';
    ctx.beginPath(); ctx.ellipse(d.x, d.y, 4 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(d.x + s, d.y + 1.5 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,125,130,0.6)'; ctx.lineWidth = 1;   // a thin outline so it shows against the sky
    ctx.beginPath(); ctx.ellipse(d.x, d.y, 4 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.stroke();
  }
  for (const b of lv.birds) {
    const f = Math.sin(b.flap * 14);                               // wings flapping
    if (lv.theme === 'gibraltar' && typeof drawGull === 'function') { drawGull(b, f, bs); continue; }   // seagulls by the sea
    ctx.save(); ctx.translate(b.x, b.y + Math.sin(b.flap * 3) * 3); ctx.scale(b.dir * bs, bs);
    poly([[-9, -1], [-16, -3], [-15, 2], [-8, 2]], '#6f7a86');     // tail
    oval(0, 0, 10, 5.5, '#9aa5b1');                                // body
    oval(8, -4, 4.5, 4, '#6b8f7f');                                // shiny neck
    oval(10.5, -6, 3.6, 3.2, '#8a96a3');                           // head
    circle(11.8, -6.8, 1, '#f39c12'); circle(12, -6.8, 0.45, '#111');
    poly([[13.8, -6], [17, -5], [13.8, -4.6]], '#e0b0a0');          // beak
    ctx.fillStyle = '#b4bec8';                                     // the wing going up and down
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(5, -2); ctx.lineTo(-2 + f * 2, -2 - 11 * f); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
