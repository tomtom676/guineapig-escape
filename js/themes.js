'use strict';
// =====================================================================
//  themes.js – how the places on the way to Peru look.
//  Each theme draws its own background, tiles (# ground, - ledge,
//  ^ hazard), enemy (E) and goal (G). The rules are the same everywhere:
//  enemies walk back and forth, touching their side is deadly, you can
//  ride on top of them.
//  ("house" lives in game.js, "outdoor" is the plain default.)
// =====================================================================

// small helpers
function poly(points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
}
function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function oval(x, y, rx, ry, color, rot) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fill(); }
function wrapX(x, period) { return ((x % period) + period) % period; }
function floorScreenY(lv) { return (lv.h - 2) * TILE - cam.y; }        // top of the bottom ground, on screen
// is there more ground right above this tile? (things standing on it, like a taxi or a bin, don't count –
// the pavement or grass goes on under them)
function groundAbove(lv, tx, ty) {
  return tileAt(lv, tx, ty - 1) === '#' && !(lv.deco[ty - 1] && lv.deco[ty - 1][tx]);
}
function isPit(lv, tx, ty) {                                            // empty space in the bottom two rows = a hole
  return ty >= lv.h - 2 && tileAt(lv, tx, lv.h - 1) !== '#';
}

// Wooden signpost used as the goal (G) in most places
function drawSignpost(g, label, color) {
  const x = g.x + g.w / 2, ground = g.y + g.h;
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 3, ground - 62, 6, 62);
  const w = Math.max(70, label.length * 8 + 26), y = ground - 60;
  const sway = Math.sin(game.time * 2) * 1.5;
  poly([[x - 6, y + sway], [x + w - 14, y + sway], [x + w, y + 12 + sway], [x + w - 14, y + 24 + sway], [x - 6, y + 24 + sway]], color || '#a87443');
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff8e6'; ctx.fillText(label, x + (w - 14) / 2, y + 12 + sway);
}

// enemy drawn in a 30-wide box (origin bottom centre, facing right), scaled to the enemy size
function withEnemy(e, fn) {
  ctx.save();
  ctx.translate(e.x + e.w / 2, e.y + e.h);
  const s = e.w / 30;
  ctx.scale((e.dir > 0 ? 1 : -1) * s, s);
  fn(game.time * 10 + e.x);
  ctx.restore();
}

const THEMES = {};

// ---------------------------------------------------------------------
//  Open sewer in the London streets: brick walls, an iron ladder, murky
//  water flowing at the bottom and a little steam. The round lid lies on
//  the pavement on the left and a warning cone stands on the right.
// ---------------------------------------------------------------------
function drawSewer(lv, tx, ty, x, y) {
  const top = ty === lv.h - 2;
  const leftEdge = !isPit(lv, tx - 1, ty), rightEdge = !isPit(lv, tx + 1, ty);
  const dark = ctx.createLinearGradient(0, y, 0, y + TILE);
  dark.addColorStop(0, top ? '#2a2620' : '#15140f'); dark.addColorStop(1, top ? '#15140f' : '#0d0c09');
  ctx.fillStyle = dark; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(120,70,50,0.35)';                                       // brick wall inside
  for (let r = 0; r < 4; r++) for (let b = 0; b < 2; b++) ctx.fillRect(x + b * 16 + (r % 2) * 8, y + r * 8 + 1, 14, 6);
  if (leftEdge) { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x, y, 5, TILE); }
  if (rightEdge) { ctx.fillStyle = '#3a3028'; ctx.fillRect(x + TILE - 5, y, 5, TILE); }
  if (leftEdge) {                                                                // iron ladder down the wall
    ctx.fillStyle = '#7d8389';
    ctx.fillRect(x + 7, y, 2, TILE); ctx.fillRect(x + 19, y, 2, TILE);
    for (let r = 4; r < TILE; r += 8) ctx.fillRect(x + 7, y + r, 14, 2);
  }
  if (!top) {                                                                    // murky water flowing at the bottom
    ctx.fillStyle = '#3e4a2c'; ctx.fillRect(x, y + 14, TILE, TILE - 14);
    ctx.fillStyle = 'rgba(190,210,150,0.35)';
    ctx.fillRect(x + wrapX(game.time * 25 + tx * 11, TILE - 6), y + 17, 6, 1.5);
    ctx.fillRect(x + wrapX(game.time * 18 + tx * 7 + 14, TILE - 6), y + 23, 5, 1.5);
    return;
  }
  // rim around the hole
  ctx.fillStyle = '#8d939a'; ctx.fillRect(x, y, TILE, 4);
  ctx.fillStyle = '#5f656b'; ctx.fillRect(x, y + 4, TILE, 2);
  // a wisp of steam rising out of the sewer
  const ph = (game.time * 0.6 + tx * 0.37) % 1;
  ctx.fillStyle = 'rgba(235,240,245,' + (0.35 * (1 - ph)) + ')';
  ctx.beginPath(); ctx.ellipse(x + 16 + Math.sin(game.time * 2 + tx) * 4, y - ph * 40, 6 + ph * 8, 4 + ph * 4, 0, 0, Math.PI * 2); ctx.fill();
  if (leftEdge) {                                                                // the heavy round lid, lying on the pavement
    const lx = x - 18, ly = y - 3;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(lx + 1, ly + 3, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4d5359'; ctx.beginPath(); ctx.ellipse(lx, ly, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6f767d'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(lx, ly, 11, 3, 0, 0, Math.PI * 2); ctx.moveTo(lx - 9, ly); ctx.lineTo(lx + 9, ly); ctx.moveTo(lx, ly - 2.6); ctx.lineTo(lx, ly + 2.6); ctx.stroke();
  }
  if (rightEdge) {                                                               // orange-and-white warning cone
    const cx = x + TILE + 14, cb = y;
    ctx.fillStyle = '#2b2b2b'; ctx.fillRect(cx - 9, cb - 3, 18, 3);
    poly([[cx - 7, cb - 3], [cx - 1.5, cb - 26], [cx + 1.5, cb - 26], [cx + 7, cb - 3]], '#f07f1d');
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(cx - 4.6, cb - 13, 9.2, 4); ctx.fillRect(cx - 2.6, cb - 21, 5.2, 3);
  }
}

// ---------------------------------------------------------------------
//  LONDON STREETS
// ---------------------------------------------------------------------
THEMES.city = {
  surface: 'stone',
  enemySize: 1.47,   // the pigeons on the pavement are as big as the ones flying above (BIRD_SIZE in js/birds.js)
  background(lv) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#8fa8bc'); sky.addColorStop(1, '#dbe4ea');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const ground = floorScreenY(lv);

    // far skyline with a clock tower and a big wheel
    const o1 = cam.x * 0.15;
    ctx.fillStyle = '#aab9c6';
    const hs = [70, 110, 85, 140, 60, 95, 120, 75, 150, 90];
    for (let i = -1; i < 22; i++) {
      const bx = i * 55 - wrapX(o1, 55), h = hs[(i + Math.floor(o1 / 55) + 100) % hs.length];
      ctx.fillRect(bx, ground - 120 - h, 50, h + 130);
    }
    const tx = 260 - wrapX(o1, 1400) + 400;
    ctx.fillStyle = '#93a3b2';
    ctx.fillRect(tx, ground - 330, 26, 330);
    poly([[tx - 2, ground - 330], [tx + 13, ground - 380], [tx + 28, ground - 330]], '#93a3b2');
    circle(tx + 13, ground - 300, 8, '#f6efd8');
    const wx = tx + 420, wy = ground - 220;
    ctx.strokeStyle = '#93a3b2'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx, wy, 80, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = game.time * 0.08 + i * Math.PI / 8; ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 80, wy + Math.sin(a) * 80); }
    ctx.stroke();

    // row of terraced houses – they move together with the ground and are laid out
    // so that each side street with cars (js/traffic.js) runs exactly between two houses
    const camX = Math.round(cam.x);
    for (const hs of terraceHouses(lv)) {
      const hx = hs.x - camX, w = hs.w, k = hs.k;
      if (hx > VIEW_W || hx + w < 0) continue;
      const top = ground - hs.h;
      ctx.fillStyle = HOUSE_COLS[k]; ctx.fillRect(hx, top, w, ground - top);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(hx, top, w, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(hx + w - 2, top, 2, ground - top);              // line between neighbours
      ctx.fillStyle = '#5a3a30';                                                                        // chimneys
      if (w >= 80) { ctx.fillRect(hx + 18, top - 22, 14, 22); ctx.fillRect(hx + w - 36, top - 16, 12, 16); }
      else ctx.fillRect(hx + w / 2 - 7, top - 20, 14, 20);
      const wcols = w >= 100 ? [hx + 16, hx + w - 52] : w >= 44 ? [hx + w / 2 - 18] : [];
      for (const wy of [top + 30, top + 100]) for (const wxx of wcols) {
        ctx.fillStyle = '#f4f1ea'; ctx.fillRect(wxx, wy, 36, 46);
        ctx.fillStyle = '#7e95a8'; ctx.fillRect(wxx + 4, wy + 4, 28, 38);
        ctx.fillStyle = '#f4f1ea'; ctx.fillRect(wxx + 16, wy + 4, 3, 38); ctx.fillRect(wxx + 4, wy + 21, 28, 3);
      }
      if (w >= 40) {                                                                                    // front door
        const dx = hx + w / 2 - 13;
        ctx.fillStyle = ['#1f3c6e', '#2e6b3f', '#7b1e2b', '#222'][k % 4]; ctx.fillRect(dx, ground - 64, 26, 64);
        circle(dx + 20, ground - 32, 2, '#d4a017');
      }
    }
    // lamp posts (standing on the pavement, so they move with it too)
    const o3 = cam.x;
    for (let i = -1; i < 5; i++) {
      const lx = i * 260 - wrapX(o3, 260) + 60;
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(lx, ground - 120, 5, 120);
      poly([[lx - 8, ground - 120], [lx + 13, ground - 120], [lx + 9, ground - 136], [lx - 4, ground - 136]], '#2b2b2b');
      const glow = ctx.createRadialGradient(lx + 2, ground - 126, 2, lx + 2, ground - 126, 40);
      glow.addColorStop(0, 'rgba(255,230,160,0.6)'); glow.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx + 2, ground - 126, 40, 0, Math.PI * 2); ctx.fill();
    }
    // drizzle – it's London after all
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const rx = wrapX(i * 97 + game.time * 60 - cam.x * 0.3, VIEW_W + 40) - 20;
      const ry = wrapX(i * 53 + game.time * 420, VIEW_H);
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12);
    }
    ctx.stroke();
  },
  tile(lv, t, tx, ty, x, y) {
    if (t === '#') {
      ctx.fillStyle = '#9b4a37'; ctx.fillRect(x, y, TILE, TILE);                 // bricks
      ctx.fillStyle = '#c9b8a6';
      for (let r = 0; r < 4; r++) {
        ctx.fillRect(x, y + r * 8, TILE, 1);
        const off = (r + ty) % 2 ? 0 : 8;
        ctx.fillRect(x + off, y + r * 8, 1, 8); ctx.fillRect(x + off + 16, y + r * 8, 1, 8);
      }
      if (!groundAbove(lv, tx, ty) && onRoad(lv, x + TILE / 2)) {
        drawRoadTile(x, y);                                                      // the road where the cars drive (js/traffic.js)
      } else if (!groundAbove(lv, tx, ty)) {                                     // paving stones on top (also under a taxi, bin, ...)
        ctx.fillStyle = '#9aa0a6'; ctx.fillRect(x, y, TILE, 8);
        ctx.fillStyle = '#b8bdc2'; ctx.fillRect(x, y, TILE, 2);
        ctx.fillStyle = '#7d8389'; ctx.fillRect(x + (tx % 2 ? 15 : 31), y, 1, 8);
      }
    } else if (t === '-') {                                                      // striped shop awning
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#f4f1ea' : '#c0392b'; ctx.fillRect(x + i * 8, y, 8, 8); }
      ctx.fillStyle = '#c0392b';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + i * 8 + 4, y + 8, 4, 0, Math.PI); ctx.fill(); }
    } else if (t === '^') {                                                      // iron railings with spear tips
      ctx.fillStyle = '#1e1e1e'; ctx.fillRect(x, y + TILE - 6, TILE, 3);
      for (let i = 0; i < 3; i++) {
        const sx = x + 5 + i * 11;
        ctx.fillStyle = '#1e1e1e'; ctx.fillRect(sx - 1, y + TILE / 2, 2, TILE / 2);
        poly([[sx - 3, y + TILE / 2 + 1], [sx, y + TILE / 2 - 7], [sx + 3, y + TILE / 2 + 1]], '#d4a017');
      }
    } else if (isPit(lv, tx, ty)) {                                              // open sewer (manhole without its lid)
      drawSewer(lv, tx, ty, x, y);
    }
  },
  enemy(e) {                                                                     // pigeon, head bobbing as it walks
    withEnemy(e, a => {
      const bob = Math.sin(a * 1.2) * 1.5;
      ctx.fillStyle = '#e07a8a';
      ctx.fillRect(-4 + Math.sin(a) * 2, -4, 2, 4); ctx.fillRect(2 - Math.sin(a) * 2, -4, 2, 4);   // legs
      poly([[-10, -12], [-18, -10], [-17, -6], [-8, -8]], '#6f7a86');            // tail
      oval(-1, -11, 11, 7, '#9aa5b1');                                           // body
      oval(-3, -11, 7, 4, '#b4bec8');                                            // wing
      ctx.fillStyle = '#5b2b6b'; ctx.fillRect(-4, -12, 1, 1);
      oval(7 + bob, -16, 5, 4.5, '#6b8f7f');                                     // shiny green/purple neck
      oval(9 + bob, -19, 4, 3.6, '#8a96a3');                                     // head
      circle(10.5 + bob, -20, 1.2, '#f39c12'); circle(10.7 + bob, -20, 0.5, '#111');
      poly([[12.5 + bob, -19], [15.5 + bob, -18], [12.5 + bob, -17.5]], '#e0b0a0');
    });
  },
  goal(g) { drawSignpost(g, 'TO THE DOCKS', '#2e5e4e'); },
};

// ---------------------------------------------------------------------
//  SHIP'S HOLD – among the suitcases
// ---------------------------------------------------------------------
THEMES.ship = {
  surface: 'wood',
  dark: true,
  background(lv) {
    ctx.fillStyle = '#4a3322'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const o = cam.x * 0.5;
    ctx.fillStyle = '#3d2a1b';                                                   // hull planks
    for (let py = 0; py < VIEW_H; py += 26) {
      ctx.fillRect(0, py, VIEW_W, 2);
      for (let jx = -wrapX(o + py * 3, 180); jx < VIEW_W; jx += 180) ctx.fillRect(jx, py, 2, 26);
    }
    for (let i = -1; i < 6; i++) {                                               // ribs, portholes, lanterns
      const rx = i * 240 - wrapX(o, 240);
      ctx.fillStyle = '#2e1f14'; ctx.fillRect(rx, 0, 26, VIEW_H);
      ctx.fillStyle = '#5a412c'; ctx.fillRect(rx + 3, 0, 4, VIEW_H);
      for (let by = 40; by < VIEW_H; by += 90) circle(rx + 13, by, 3, '#8a7a5a');
      const px = rx + 130, py = 150, rock = Math.sin(game.time * 0.9) * 0.12;
      circle(px, py, 30, '#c9a227'); circle(px, py, 24, '#1d4f73');
      ctx.save(); ctx.beginPath(); ctx.arc(px, py, 24, 0, Math.PI * 2); ctx.clip();
      ctx.translate(px, py); ctx.rotate(rock);
      ctx.fillStyle = '#8fc6e8'; ctx.fillRect(-30, -30, 60, 26);                 // sky
      ctx.fillStyle = '#2b7bb0'; ctx.fillRect(-30, -4, 60, 34);                  // sea
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); for (let wv = -30; wv < 30; wv += 10) { const wy = 4 + Math.sin(game.time * 3 + wv) * 2; ctx.moveTo(wv, wy); ctx.lineTo(wv + 5, wy - 2); } ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#e8c547'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 27, 0, Math.PI * 2); ctx.stroke();
      const lx = rx + 200, sw = Math.sin(game.time * 0.9 + i) * 0.25;           // swinging lantern
      ctx.save(); ctx.translate(lx, 0); ctx.rotate(sw);
      ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 60); ctx.stroke();
      const glow = ctx.createRadialGradient(0, 74, 3, 0, 74, 110);
      glow.addColorStop(0, 'rgba(255,200,110,0.5)'); glow.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 74, 110, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(-9, 60, 18, 4); ctx.fillRect(-9, 86, 18, 4);
      ctx.fillStyle = '#ffd27a'; ctx.fillRect(-7, 64, 14, 22);
      ctx.restore();
    }
  },
  tile(lv, t, tx, ty, x, y) {
    if (t === '#') {
      if (ty >= lv.h - 2 || ty === 0) {                                          // deck planks / ceiling beams
        ctx.fillStyle = '#7a5434'; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#5e3f25'; ctx.fillRect(x, y + 15, TILE, 2); ctx.fillRect(x + (tx * 13) % 28, y, 2, 15);
        if (tileAt(lv, tx, ty - 1) !== '#') { ctx.fillStyle = '#9a6c44'; ctx.fillRect(x, y, TILE, 3); }
      } else {                                                                   // wooden cargo crate
        ctx.fillStyle = '#b5824c'; ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = '#7a5434'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
        ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + TILE - 3, y + TILE - 3); ctx.stroke();
      }
    } else if (t === '-') {                                                      // plank shelf hung on ropes
      ctx.fillStyle = '#8a6040'; ctx.fillRect(x, y, TILE, 8);
      ctx.fillStyle = '#6a4630'; ctx.fillRect(x, y + 6, TILE, 2);
      if (tileAt(lv, tx - 1, ty) !== '-' || tileAt(lv, tx + 1, ty) !== '-') {
        ctx.strokeStyle = '#c9a874'; ctx.lineWidth = 1.5;
        const rx = tileAt(lv, tx - 1, ty) !== '-' ? x + 4 : x + TILE - 4;
        ctx.beginPath(); ctx.moveTo(rx, y); ctx.lineTo(rx, y - 3 * TILE); ctx.stroke();
      }
    } else if (t === '^') {                                                      // spilled nails, points up
      for (let i = 0; i < 3; i++) {
        const nx = x + 6 + i * 10 + ((tx * 5) % 4);
        ctx.fillStyle = '#c4c9cf'; poly([[nx - 1.5, y + TILE - 2], [nx + 1.5, y + TILE - 2], [nx, y + TILE / 2 - 2]], '#c4c9cf');
        ctx.fillStyle = '#8a9096'; ctx.fillRect(nx - 3, y + TILE - 3, 6, 2);
      }
    }
  },
  enemy(e) {                                                                     // rat with a long pink tail
    withEnemy(e, a => {
      ctx.strokeStyle = '#d98c9a'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-12, -6); ctx.quadraticCurveTo(-22, -4 + Math.sin(a) * 3, -27, -10); ctx.stroke();
      ctx.fillStyle = '#6e6460';
      ctx.fillRect(-8 + Math.sin(a) * 2, -4, 3, 4); ctx.fillRect(6 - Math.sin(a) * 2, -4, 3, 4);
      oval(-1, -8, 13, 6.5, '#7b716c');
      poly([[8, -12], [17, -7], [8, -3]], '#7b716c');                            // snout
      circle(17, -7, 1.3, '#e88a9a');
      oval(5, -13, 3, 3.5, '#e8a5b0'); oval(5, -13, 2, 2.5, '#c9808c');           // ear
      circle(11, -9.5, 1.2, '#111');
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(15, -7); ctx.lineTo(21, -9); ctx.moveTo(15, -6.5); ctx.lineTo(21, -5); ctx.stroke();
    });
  },
  goal(g) {                                                                      // ladder up to the deck hatch
    const x = g.x + g.w / 2, ground = g.y + g.h;
    const glow = ctx.createLinearGradient(0, ground - 140, 0, ground);
    glow.addColorStop(0, 'rgba(255,240,180,0.55)'); glow.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 26, ground - 140, 52, 140);           // daylight from above
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 14, ground - 130, 4, 130); ctx.fillRect(x + 10, ground - 130, 4, 130);
    for (let ry = ground - 10; ry > ground - 130; ry -= 14) ctx.fillRect(x - 12, ry, 24, 3);
    drawSignpost({ x: g.x - 30, y: g.y, w: g.w, h: g.h }, 'UP TO THE DECK', '#7a5434');
  },
};

// ---------------------------------------------------------------------
//  STRAIT OF GIBRALTAR – from Spain over the sea to Morocco.
//  The sea is a row of ^ (waves – deadly) lying on the bottom rows; an E
//  in that row is a little boat the guinea pig can ride across, an E on
//  land is a Barbary macaque. Left half of the level = Spain, right = Morocco.
// ---------------------------------------------------------------------
function gibSea(lv, tx) { const t = tileAt(lv, tx, lv.h - 3); return t === '^' || t === '.'; }   // is this column open sea?
function gibInSea(lv, e) { return Math.floor((e.y + e.h - 1) / TILE) >= lv.h - 3; }               // is this enemy a boat?

THEMES.gibraltar = {
  surface: 'stone',
  background(lv) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#3d9be0'); sky.addColorStop(1, '#cfeeff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    circle(820, 80, 30, '#fff6c8');
    for (let i = 0; i < 4; i++) { const cx = wrapX(i * 290 - cam.x * 0.06 + game.time * 5, VIEW_W + 200) - 100; oval(cx, 70 + (i % 2) * 34, 56, 13, 'rgba(255,255,255,0.85)'); }

    const ground = floorScreenY(lv), horizon = ground - 120;
    const far = cam.x * 0.15;                                                     // the far coasts move slowly
    // the Rock of Gibraltar on the Spanish side (left)
    const rx = 220 - far;
    poly([[rx - 200, horizon + 4], [rx - 120, horizon - 60], [rx - 40, horizon - 170], [rx + 30, horizon - 205], [rx + 70, horizon - 150], [rx + 160, horizon - 40], [rx + 230, horizon + 4]], '#b9b3a0');
    poly([[rx - 40, horizon - 170], [rx + 30, horizon - 205], [rx + 70, horizon - 150], [rx + 20, horizon - 120]], '#d6d0bd');
    oval(rx - 40, horizon - 4, 160, 26, '#7aa55a');
    for (let h = 0; h < 7; h++) {                                                 // white Spanish houses
      const hx = rx - 160 + h * 34;
      ctx.fillStyle = '#fbf8f0'; ctx.fillRect(hx, horizon - 22, 26, 22);
      ctx.fillStyle = '#c4572f'; ctx.fillRect(hx - 2, horizon - 26, 30, 5);
    }
    // the lighthouse at Europa Point, the southern tip of Gibraltar, with its beam sweeping round
    const lx = rx + 250;
    poly([[lx - 50, horizon + 4], [lx - 34, horizon - 10], [lx - 10, horizon - 8], [lx + 16, horizon - 12], [lx + 44, horizon + 4]], '#a9a28d');   // rocky point it stands on
    oval(lx - 6, horizon - 9, 26, 4, '#7aa55a');
    poly([[lx - 9, horizon - 4], [lx - 6, horizon - 70], [lx + 6, horizon - 70], [lx + 9, horizon - 4]], '#fbf8f0');
    ctx.fillStyle = '#c8102e'; ctx.fillRect(lx - 8.5, horizon - 40, 17, 12);
    ctx.fillStyle = '#2b2f36'; ctx.fillRect(lx - 8, horizon - 84, 16, 14);
    circle(lx, horizon - 77, 4, '#fff3b0'); poly([[lx - 9, horizon - 84], [lx, horizon - 92], [lx + 9, horizon - 84]], '#c8102e');
    const beam = Math.sin(game.time * 1.4);
    ctx.fillStyle = 'rgba(255,243,176,' + (0.25 + 0.2 * Math.abs(beam)) + ')';
    ctx.beginPath(); ctx.moveTo(lx, horizon - 77); ctx.lineTo(lx + beam * 150, horizon - 92); ctx.lineTo(lx + beam * 150, horizon - 64); ctx.closePath(); ctx.fill();

    // the Moroccan coast on the other side (right) – it comes closer and bigger as you cross the strait
    const prog = clamp(cam.x / Math.max(1, lv.w * TILE - VIEW_W), 0, 1), ms = 0.6 + 0.55 * prog;
    const mx = 1150 - far;                                                        // (in full view at the Moroccan end)
    ctx.save(); ctx.translate(mx, horizon + 4); ctx.scale(ms, ms); ctx.translate(-mx, -horizon - 4);
    poly([[mx - 260, horizon + 4], [mx - 150, horizon - 110], [mx - 60, horizon - 70], [mx + 30, horizon - 150], [mx + 140, horizon - 80], [mx + 260, horizon + 4]], '#b98a62');
    poly([[mx - 150, horizon - 110], [mx - 110, horizon - 70], [mx - 60, horizon - 70]], '#a37650');
    for (let h = 0; h < 7; h++) {                                                 // white and sandy town (Tangier) with little windows
      const hx = mx - 200 + h * 38, hh = 18 + (h % 3) * 7;
      ctx.fillStyle = ['#f3e2c8', '#e9c9a0', '#f7efe2'][h % 3]; ctx.fillRect(hx, horizon - hh, 32, hh + 4);
      ctx.fillStyle = 'rgba(80,60,40,0.4)'; ctx.fillRect(hx + 6, horizon - hh + 6, 5, 6); ctx.fillRect(hx + 20, horizon - hh + 6, 5, 6);
    }
    // the minaret: a square tower with green tiles, a little lantern on top and a golden finial
    const tx0 = mx + 70;
    ctx.fillStyle = '#e9c9a0'; ctx.fillRect(tx0, horizon - 74, 18, 78);
    ctx.fillStyle = '#d8b58a'; for (let r = 0; r < 3; r++) { ctx.fillRect(tx0 + 5, horizon - 64 + r * 20, 8, 10); }
    ctx.fillStyle = '#3f9a6a'; ctx.fillRect(tx0 - 2, horizon - 80, 22, 6); ctx.fillRect(tx0 + 2, horizon - 54, 14, 3);
    ctx.fillStyle = '#e9c9a0'; ctx.fillRect(tx0 + 4, horizon - 92, 10, 12);
    ctx.fillStyle = '#3f9a6a'; poly([[tx0 + 3, horizon - 92], [tx0 + 9, horizon - 99], [tx0 + 15, horizon - 92]], '#3f9a6a');
    ctx.fillStyle = '#d4a017'; ctx.fillRect(tx0 + 8.2, horizon - 108, 1.6, 9); circle(tx0 + 9, horizon - 104, 1.8, '#d4a017');
    ctx.restore();

    // the strait itself
    const sea = ctx.createLinearGradient(0, horizon, 0, VIEW_H);
    sea.addColorStop(0, '#1f78b4'); sea.addColorStop(1, '#2b9bd0');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const wx = wrapX(i * 89 - cam.x * 0.3 + Math.sin(game.time + i) * 6, VIEW_W), wy = horizon + 10 + (i * 31) % (VIEW_H - horizon);
      ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 6, wy - 3, wx + 12, wy);
    }
    ctx.stroke();
    // a big white ferry crossing far away
    const fx = wrapX(game.time * 14 - cam.x * 0.25, VIEW_W + 400) - 200, fy = horizon + 26;
    poly([[fx - 60, fy], [fx + 60, fy], [fx + 50, fy + 14], [fx - 52, fy + 14]], '#f4f6f8');
    ctx.fillStyle = '#1f4e8a'; ctx.fillRect(fx - 56, fy + 8, 108, 3);
    ctx.fillStyle = '#f4f6f8'; ctx.fillRect(fx - 30, fy - 14, 60, 14);
    ctx.fillStyle = '#5a7a9a'; for (let w = 0; w < 6; w++) ctx.fillRect(fx - 26 + w * 10, fy - 10, 6, 4);
    ctx.fillStyle = '#d7263d'; ctx.fillRect(fx + 8, fy - 26, 10, 12);
    ctx.fillStyle = '#5b3a1e'; ctx.fillRect(fx - 58, fy - 22, 1.5, 22);          // flag waving at the back
    const fw = Math.sin(game.time * 6) * 2;
    poly([[fx - 56.5, fy - 22], [fx - 44, fy - 20 + fw], [fx - 56.5, fy - 15]], '#c8102e');
    // dolphins jumping in the strait
    for (let i = 0; i < 2; i++) {
      const k = (game.time * 0.4 + i * 0.5) % 1.8;
      if (k > 1) continue;
      const dx = wrapX(500 + i * 380 - cam.x * 0.35, VIEW_W + 200) - 100 + k * 50, dy = horizon + 60 - Math.sin(k * Math.PI) * 30;
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(Math.cos(k * Math.PI) * -0.9);
      oval(0, 0, 14, 5, '#6f93ad'); poly([[-2, -4], [-6, -10], [3, -4]], '#6f93ad'); poly([[-12, 0], [-19, -5], [-19, 5]], '#6f93ad');
      ctx.restore();
    }
    ctx.strokeStyle = '#fdfbf6'; ctx.lineWidth = 2;                               // seagulls
    for (let i = 0; i < 3; i++) {
      const gx = wrapX(i * 330 + game.time * 26, VIEW_W + 100) - 50, gy = 120 + i * 30 + Math.sin(game.time * 2 + i) * 8, f = Math.sin(game.time * 8 + i) * 4;
      ctx.beginPath(); ctx.moveTo(gx - 10, gy - f); ctx.quadraticCurveTo(gx - 5, gy - 6, gx, gy); ctx.quadraticCurveTo(gx + 5, gy - 6, gx + 10, gy - f); ctx.stroke();
    }
  },
  tile(lv, t, tx, ty, x, y) {
    const spain = tx < lv.w / 2;
    if (t === '#' && ty >= lv.h - 4 && buoyRun(lv, tx)) {                        // a little island in the sea = a big buoy
      if (ty === lv.h - 3) { this.tile(lv, '^', tx, ty, x, y); return; }           // waves in front of its bottom
      if (ty === lv.h - 4) { const [l, r] = buoyRun(lv, tx); if (tx === Math.max(l, Math.floor(cam.x / TILE))) drawBuoy(lv, l, r); return; }   // (drawn once, by its first tile on screen)
      // the bottom two rows: deep water, as under the rest of the sea (below)
    }
    if (t === '#') {
      if (ty >= lv.h - 2 && (gibSea(lv, tx) || buoyRun(lv, tx))) {               // deep water under the waves
        const d = ctx.createLinearGradient(0, y, 0, y + TILE);
        d.addColorStop(0, ty === lv.h - 2 ? '#1f78b4' : '#17639a'); d.addColorStop(1, ty === lv.h - 2 ? '#17639a' : '#11507e');
        ctx.fillStyle = d; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + wrapX(tx * 13 + game.time * 10, 28), y + 10, 5, 2);
        return;
      }
      const top = tileAt(lv, tx, ty - 1) !== '#';
      if (spain) {                                                                // pale limestone of Gibraltar
        ctx.fillStyle = '#cfc6ad'; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#b5ab90'; ctx.fillRect(x + (tx * 11) % 22, y + 10, 8, 3); ctx.fillRect(x + (tx * 5 + 7) % 24, y + 22, 6, 2);
        if (top) { ctx.fillStyle = '#7aa55a'; ctx.fillRect(x, y, TILE, 6); ctx.fillStyle = '#93bf6f'; ctx.fillRect(x + (tx * 7) % 24, y - 2, 4, 3); }
      } else {                                                                    // warm red earth of Morocco
        ctx.fillStyle = '#c9794a'; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#b0653a'; ctx.fillRect(x + (tx * 11) % 22, y + 12, 7, 3); ctx.fillRect(x + (tx * 5 + 9) % 24, y + 24, 5, 2);
        if (top) { ctx.fillStyle = '#e0a36a'; ctx.fillRect(x, y, TILE, 5); }
      }
      if (gibSea(lv, tx - 1) || gibSea(lv, tx + 1)) {                             // rocks in the sea get a wet foamy edge
        if (ty === lv.h - 3) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x, y + TILE - 6, TILE, 3); }
      }
    } else if (t === '-') {
      if (spain) {                                                                // terracotta roof tiles
        ctx.fillStyle = '#c4572f'; ctx.fillRect(x, y, TILE, 8);
        ctx.fillStyle = '#a3441f';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + i * 8 + 4, y + 8, 4, 0, Math.PI); ctx.fill(); }
      } else if (marketBelow(lv, tx, ty)) {                                       // the souk: a market stall under a striped awning
        drawMarketStall(lv, tx, ty, x, y, marketBelow(lv, tx, ty));
      } else {                                                                    // colourful Moroccan rug hung out to air
        const cols = ['#b5261e', '#f1c40f', '#1f4e8a', '#2e8b57'];
        for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[(i + tx) % 4]; ctx.fillRect(x + i * 8, y, 8, 8); }
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x, y + 3, TILE, 1);
      }
    } else if (t === '^') {
      if (ty >= lv.h - 3) {                                                       // the open sea: deadly waves
        const ph = game.time * 3 + tx * 0.8;
        const top = y + 8 + Math.sin(ph) * 3;
        ctx.fillStyle = '#2489c4'; ctx.fillRect(x, top, TILE, y + TILE - top);
        ctx.fillStyle = '#5fb8e6';
        ctx.beginPath(); ctx.moveTo(x, top + 4);
        ctx.quadraticCurveTo(x + 8, top - 4, x + 16, top + 2); ctx.quadraticCurveTo(x + 24, top + 7, x + TILE, top + 2);
        ctx.lineTo(x + TILE, top + 8); ctx.lineTo(x, top + 8); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';                                 // foam crests
        ctx.beginPath(); ctx.arc(x + 14, top + 1, 3, Math.PI, 0); ctx.arc(x + 20, top + 2, 2.5, Math.PI, 0); ctx.fill();
      } else {                                                                    // prickly pear cactus on land
        const cx = x + TILE / 2;
        oval(cx, y + TILE - 9, 7, 9, '#4f8f3f');
        oval(cx - 7, y + TILE - 20, 5, 6, '#5aa046', -0.4); oval(cx + 7, y + TILE - 19, 5, 6, '#5aa046', 0.4);
        ctx.fillStyle = '#f4ecd8';
        for (const [sx, sy] of [[-3, -12], [3, -7], [-8, -21], [8, -20], [0, -4]]) ctx.fillRect(cx + sx, y + TILE + sy, 1.2, 1.2);
        circle(cx - 7, y + TILE - 26, 2.4, '#e84a5f'); circle(cx + 8, y + TILE - 25, 2.4, '#f1c40f');   // fruit
      }
    }
  },
  enemy(e) {
    const lv = game.level;
    if (lv && gibInSea(lv, e)) {                                                   // little fishing boat – ride it across!
      withEnemy(e, a => {
        const bob = Math.sin(game.time * 3 + e.x * 0.05) * 0.8;
        ctx.translate(0, bob);
        poly([[-17, -15], [17, -15], [13, -4], [-13, -4]], '#2e6fb0');           // hull
        ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-16, -15, 32, 3);                  // deck edge
        ctx.fillStyle = '#d7263d'; ctx.fillRect(-14, -10, 28, 2);                  // stripe
        poly([[17, -15], [21, -19], [15, -15]], '#2e6fb0');                        // bow
        ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-15, -26, 1.5, 11);               // little flag at the back
        poly([[-13.5, -26], [-8, -24], [-13.5, -22]], '#f1c40f');
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;            // foam at the sides
        ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(-22, -2); ctx.moveTo(18, -4); ctx.lineTo(22, -2); ctx.stroke();
      });
      return;
    }
    withEnemy(e, a => drawMacaque(a));                                     // Barbary macaque with a curly tail (js/gibraltar.js)
  },
  goal(g) { drawCaravan(g); },                                                     // camels waiting to take the guinea pig to the Sahara
};

// ---------------------------------------------------------------------
//  THE SAHARA – across the desert from Morocco down to Senegal.
//  # = sand dunes (sandstone rock where something hangs over empty space),
//  - = striped nomad tent roof, ^ = scorpion, holes = quicksand,
//  E = fennec fox (the little desert fox with huge ears).
// ---------------------------------------------------------------------
THEMES.sahara = {
  surface: 'sand',
  enemySize: 1.35,   // the fennec fox is bigger here
  background(lv) {
    // the sky turns into a sunset as you cross the desert (k = 0 at the start .. 1 at the end)
    const k = typeof sunsetProgress === 'function' ? sunsetProgress(lv) : 0, ks = k * k;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, mixColor('#7ec3ea', '#2f3a78', ks)); sky.addColorStop(0.55, mixColor('#f6e3b4', '#f0906a', k)); sky.addColorStop(1, mixColor('#f7c98a', '#f26b4f', k));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (k > 0.6) {                                                               // the first stars come out
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = 'rgba(255,255,240,' + ((k - 0.6) / 0.4 * (0.5 + 0.5 * Math.sin(game.time * 2 + i * 7))) + ')';
        ctx.fillRect((i * 173) % VIEW_W, (i * 59) % 200, 2, 2);
      }
    }
    const sunY = 100 + (floorScreenY(lv) - 260) * k;                          // the sun sinks and turns orange
    const sunGlow = ctx.createRadialGradient(700, sunY, 10, 700, sunY, 170 + 60 * k);
    sunGlow.addColorStop(0, k < 0.5 ? 'rgba(255,250,210,1)' : 'rgba(255,190,120,1)'); sunGlow.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = sunGlow; ctx.beginPath(); ctx.arc(700, sunY, 170 + 60 * k, 0, Math.PI * 2); ctx.fill();
    circle(700, sunY, 40 + 14 * k, mixColor('#fffbe0', '#ff8a4a', k));

    const ground = floorScreenY(lv);
    // far dunes, then nearer dunes (each layer moves at its own speed)
    const layers = [[0.08, '#efc98c', 150, 260], [0.2, '#e8b673', 100, 200], [0.4, '#dda25e', 50, 160]];
    for (const [par, col, lift, span] of layers) {
      const o = cam.x * par;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, VIEW_H);
      for (let sx = 0; sx <= VIEW_W; sx += 10) {
        const wx = sx + o;
        ctx.lineTo(sx, ground - lift - Math.sin(wx / span) * 28 - Math.sin(wx / (span * 0.37) + 1) * 12);
      }
      ctx.lineTo(VIEW_W, VIEW_H); ctx.fill();
      if (par === 0.08) {                                                        // camel caravan walking along the far dunes
        for (let c = 0; c < 4; c++) {
          const cx = wrapX(160 + c * 34 + game.time * 6 - o, VIEW_W + 300) - 150;
          const cy = ground - lift - Math.sin((cx + o) / span) * 28 - Math.sin((cx + o) / (span * 0.37) + 1) * 12;
          ctx.fillStyle = 'rgba(110,70,40,0.7)';
          oval(cx, cy - 10, 9, 4, 'rgba(110,70,40,0.7)'); oval(cx - 1, cy - 14, 4, 3, 'rgba(110,70,40,0.7)');
          ctx.fillRect(cx + 6, cy - 18, 2, 8); ctx.fillRect(cx + 6, cy - 19, 5, 2);
          const st = Math.sin(game.time * 4 + c) * 1.5;
          ctx.fillRect(cx - 6 + st, cy - 7, 1.5, 7); ctx.fillRect(cx + 4 - st, cy - 7, 1.5, 7);
        }
      }
      if (par === 0.2) {                                                         // an oasis (or is it a mirage?) with palms
        const ox = 700 - wrapX(o, 1600) + 600, oy = ground - lift + 6;
        oval(ox, oy, 70, 9, 'rgba(90,170,210,0.75)');
        for (const [dx, h] of [[-40, 60], [-10, 75], [30, 55]]) {
          ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(ox + dx, oy); ctx.quadraticCurveTo(ox + dx + 8, oy - h / 2, ox + dx + 3, oy - h); ctx.stroke();
          for (let f = 0; f < 5; f++) { ctx.save(); ctx.translate(ox + dx + 3, oy - h); ctx.rotate(f * 1.25 + Math.sin(game.time + f) * 0.05); oval(15, 0, 16, 4, '#4f9a4f', 0.2); ctx.restore(); }
        }
      }
    }
    if (k > 0) { ctx.fillStyle = 'rgba(90,40,70,' + (0.28 * ks) + ')'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }   // evening light on the dunes
    // heat shimmer just above the sand
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const hx = wrapX(i * 83 - cam.x * 0.5, VIEW_W), hy = ground - 30 - (i % 3) * 14;
      ctx.moveTo(hx, hy);
      for (let s = 1; s <= 6; s++) ctx.lineTo(hx + s * 6, hy + Math.sin(game.time * 6 + i + s) * 2);
    }
    ctx.stroke();
    // vultures circling high up
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) {
      const a = game.time * 0.5 + i * Math.PI, vx = 300 + i * 260 + Math.cos(a) * 60, vy = 120 + Math.sin(a) * 18, f = Math.sin(game.time * 3 + i) * 3;
      ctx.beginPath(); ctx.moveTo(vx - 16, vy - 3 - f); ctx.quadraticCurveTo(vx - 7, vy - 8, vx, vy); ctx.quadraticCurveTo(vx + 7, vy - 8, vx + 16, vy - 3 - f); ctx.stroke();
    }
  },
  tile(lv, t, tx, ty, x, y) {
    if (typeof sahTile === 'function' && sahTile(lv, t, tx, ty, x, y)) return;  // oasis water, mud-brick houses, crumbling rock… (js/sahara.js)
    if (t === '#') {
      const top = tileAt(lv, tx, ty - 1) !== '#';
      const overhang = ty < lv.h - 2 && tileAt(lv, tx, ty + 1) !== '#';
      if (overhang) {                                                            // sandstone rock, in layers
        ctx.fillStyle = '#c47a48'; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#a9643a'; ctx.fillRect(x, y + 10, TILE, 3); ctx.fillRect(x, y + 22, TILE, 3);
        if (top) { ctx.fillStyle = '#e8b673'; ctx.fillRect(x, y, TILE, 5); }
        return;
      }
      ctx.fillStyle = '#e9b96c'; ctx.fillRect(x, y, TILE, TILE);                 // sand
      ctx.strokeStyle = 'rgba(170,110,50,0.35)'; ctx.lineWidth = 1.5;            // ripples blown by the wind
      ctx.beginPath();
      for (const ry of [9, 20]) { ctx.moveTo(x, y + ry + (tx % 2) * 2); ctx.quadraticCurveTo(x + 16, y + ry - 4 + (tx % 2) * 2, x + TILE, y + ry + ((tx + 1) % 2) * 2); }
      ctx.stroke();
      if (top) {
        ctx.fillStyle = '#f6d593'; ctx.fillRect(x, y, TILE, 6);
        if ((tx * 7 + ty) % 9 === 0) { ctx.fillStyle = '#9a8a70'; oval(x + 20, y + 3, 4, 2.5, '#b0a085'); }   // a pebble
      }
    } else if (t === '-') {                                                      // striped nomad tent roof on poles
      ctx.fillStyle = '#6b4a2b';
      if (tileAt(lv, tx - 1, ty) !== '-') ctx.fillRect(x + 3, y + 6, 3, VIEW_H);
      if (tileAt(lv, tx + 1, ty) !== '-') ctx.fillRect(x + TILE - 6, y + 6, 3, VIEW_H);
      const cols = ['#b5261e', '#2b2b2b', '#e8c98a'];
      for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[(i + tx) % 3]; ctx.fillRect(x + i * 8, y, 8, 9); }
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x, y + 8, TILE, 2);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = '#b5261e'; ctx.beginPath(); ctx.moveTo(x + i * 8, y + 9); ctx.lineTo(x + i * 8 + 4, y + 13); ctx.lineTo(x + i * 8 + 8, y + 9); ctx.fill(); }   // fringe
    } else if (t === '^') {                                                      // scorpion, tail up and wiggling
      const cx = x + TILE / 2, by = y + TILE - 4, w = Math.sin(game.time * 5 + tx) * 2;
      ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let l = -1; l <= 1; l++) { ctx.moveTo(cx + l * 3, by - 2); ctx.lineTo(cx + l * 3 - 4, by + 3); ctx.moveTo(cx + l * 3, by - 2); ctx.lineTo(cx + l * 3 + 4, by + 3); }
      ctx.stroke();
      oval(cx, by - 3, 8, 3.5, '#5a3820');                                        // body
      ctx.strokeStyle = '#5a3820'; ctx.lineWidth = 3; ctx.lineCap = 'round';      // curled tail with the sting
      ctx.beginPath(); ctx.moveTo(cx - 6, by - 4); ctx.quadraticCurveTo(cx - 14, by - 16 + w, cx - 4, by - 18 + w); ctx.stroke();
      poly([[cx - 4, by - 21 + w], [cx + 1, by - 17 + w], [cx - 4, by - 15 + w]], '#c0392b');
      ctx.lineWidth = 2;                                                          // pincers
      ctx.beginPath(); ctx.moveTo(cx + 6, by - 4); ctx.lineTo(cx + 11, by - 7); ctx.stroke();
      oval(cx + 12, by - 8, 2.6, 1.8, '#5a3820');
    } else if (isPit(lv, tx, ty)) {                                              // quicksand, slowly swirling
      ctx.fillStyle = '#b8894a'; ctx.fillRect(x, y + (ty === lv.h - 2 ? 8 : 0), TILE, TILE);
      if (ty === lv.h - 2) {
        ctx.strokeStyle = 'rgba(90,60,30,0.45)'; ctx.lineWidth = 1.5;
        const a = game.time * 1.5 + tx;
        ctx.beginPath(); ctx.ellipse(x + TILE / 2, y + 18, 9, 3, 0, a, a + Math.PI * 1.3); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x + TILE / 2, y + 18, 4, 1.5, 0, -a, -a + Math.PI * 1.3); ctx.stroke();
      }
    }
  },
  enemy(e) {                                                                     // fennec fox with enormous ears
    withEnemy(e, a => {
      const step = Math.sin(a) * 2;
      ctx.fillStyle = '#d9a66a';
      ctx.fillRect(-8 + step, -7, 2.5, 7); ctx.fillRect(-4 - step, -7, 2.5, 7); ctx.fillRect(5 + step, -7, 2.5, 7); ctx.fillRect(8 - step, -7, 2.5, 7);
      ctx.strokeStyle = '#e8bd85'; ctx.lineWidth = 5; ctx.lineCap = 'round';     // big bushy tail with a black tip
      ctx.beginPath(); ctx.moveTo(-10, -9); ctx.quadraticCurveTo(-18, -8, -21, -14 + Math.sin(a * 0.7) * 2); ctx.stroke();
      circle(-21.5, -15 + Math.sin(a * 0.7) * 2, 2.6, '#3a2a1a');
      oval(0, -10, 11, 5.5, '#e8bd85');                                          // body
      oval(1, -8, 7, 2.5, '#f7e6c8');                                            // pale belly
      oval(12, -13, 5, 4.5, '#e8bd85');                                          // head
      poly([[9, -15], [6, -27], [12, -16]], '#e8bd85'); poly([[8.6, -16], [7, -24], [11, -16.5]], '#f4b8a8');   // huge ears
      poly([[13, -16], [15, -28], [16, -15]], '#e8bd85'); poly([[13.6, -16.5], [15, -25], [15.4, -16]], '#f4b8a8');
      poly([[15, -14], [20, -11.5], [15, -10]], '#f7e6c8');                       // snout
      circle(20, -11.6, 1, '#111'); circle(14, -14, 1.1, '#111');
    });
  },
  goal(g) { drawMinibus(g); },                                                     // a colourful minibus to Dakar (js/sahara.js)
};

// ---------------------------------------------------------------------
//  AFRICAN HARBOUR – the port of Dakar, Senegal
// ---------------------------------------------------------------------
function drawPirogue(x, y, len, cols, bob) {                                   // long painted fishing boat
  ctx.save(); ctx.translate(x, y + bob);
  poly([[-len / 2 - 8, -12], [len / 2 + 8, -12], [len / 2 - 4, 0], [-len / 2 + 4, 0]], cols[0]);
  ctx.fillStyle = cols[1]; ctx.fillRect(-len / 2 + 2, -9, len - 4, 3);
  ctx.fillStyle = cols[2]; ctx.fillRect(-len / 2 + 5, -5, len - 10, 2);
  poly([[len / 2 + 8, -12], [len / 2 + 13, -18], [len / 2 + 4, -12]], cols[0]);   // pointed bow
  poly([[-len / 2 - 8, -12], [-len / 2 - 13, -18], [-len / 2 - 4, -12]], cols[0]);
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-4, -15, 8, 3);                        // little flag stick
  ctx.restore();
}

// Walls above the quay in Dakar are drawn as a few BIG shipping containers: each one is
// 3 tiles tall (counting up from the quay) and about 4+ tiles long. This draws one tile
// of one, working out where that container's edges are.
function bigContainerAt(lv, tx, ty) {
  const quay = lv.h - 3, band = Math.floor((quay - ty) / 3);
  const bTop = quay - band * 3 - 2, bBot = quay - band * 3;
  let l = tx, r = tx;
  while (tileAt(lv, l - 1, ty) === '#') l--;
  while (tileAt(lv, r + 1, ty) === '#') r++;
  const len = r - l + 1, n = Math.max(1, Math.floor(len / 4)), piece = Math.floor((tx - l) * n / len);
  const pl = l + Math.ceil(piece * len / n), pr = l + Math.ceil((piece + 1) * len / n) - 1;
  return { band, bTop, bBot, pl, pr, id: band * 7 + piece * 3 + l };
}
function drawBigContainerTile(lv, tx, ty, x, y) {
  const b = bigContainerAt(lv, tx, ty);
  const cols = ['#c0392b', '#2980b9', '#27ae60', '#e67e22', '#8e44ad'];
  const isTop = ty === b.bTop || tileAt(lv, tx, ty - 1) !== '#', isBot = ty === b.bBot;
  const isL = tx === b.pl, isR = tx === b.pr;
  ctx.fillStyle = cols[b.id % cols.length]; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';                                          // ribbed sides
  const y0 = isTop ? y + 6 : y, y1 = isBot ? y + TILE - 6 : y + TILE;
  for (let r = (isL ? 9 : 3); r < TILE - (isR ? 6 : 0); r += 7) ctx.fillRect(x + r, y0, 2.5, y1 - y0);
  if (isTop) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y, TILE, 3); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x, y + 3, TILE, 2); }
  if (isBot) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y + TILE - 3, TILE, 3); }
  ctx.fillStyle = 'rgba(0,0,0,0.28)';                                          // corner posts at its ends
  if (isL) ctx.fillRect(x, y, 5, TILE);
  if (isR) ctx.fillRect(x + TILE - 5, y, 5, TILE);
  ctx.fillStyle = '#3a3f46';                                                   // corner castings
  if (isL && isTop) ctx.fillRect(x, y, 6, 5);
  if (isR && isTop) ctx.fillRect(x + TILE - 6, y, 6, 5);
  if (isL && isBot) ctx.fillRect(x, y + TILE - 5, 6, 5);
  if (isR && isBot) ctx.fillRect(x + TILE - 6, y + TILE - 5, 6, 5);
}
THEMES.africa = {
  surface: 'stone',
  background(lv) {
    // it slowly turns to evening as you go along the harbour (k = 0 .. 1, js/dakar.js)
    const k = typeof dakarSky === 'function' ? dakarSky(lv) : 0, ks = k * k;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, mixColor('#6fb8e6', '#2a2f63', ks)); sky.addColorStop(0.65, mixColor('#ffe0a3', '#f08a5a', k)); sky.addColorStop(1, mixColor('#ffc98a', '#e0604a', k));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (k > 0.65) for (let i = 0; i < 36; i++) {                                   // the first stars
      ctx.fillStyle = 'rgba(255,255,240,' + ((k - 0.65) / 0.35 * (0.5 + 0.5 * Math.sin(game.time * 2 + i * 7))) + ')';
      ctx.fillRect((i * 173) % VIEW_W, (i * 59) % 180, 2, 2);
    }
    const sunY = 150 + 120 * k;                                                   // the sun sinks towards the sea
    const sunGlow = ctx.createRadialGradient(720, sunY, 10, 720, sunY, 190);       // big warm afternoon sun
    sunGlow.addColorStop(0, 'rgba(255,' + Math.round(230 - 60 * k) + ',150,0.95)'); sunGlow.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = sunGlow; ctx.beginPath(); ctx.arc(720, sunY, 190, 0, Math.PI * 2); ctx.fill();
    circle(720, sunY, 46 + 10 * k, mixColor('#ffd36b', '#ff7a3a', k));

    const ground = floorScreenY(lv), horizon = ground - 150;
    // far coast: the city on the hills with a lighthouse
    const o1 = cam.x * 0.1;
    for (let i = -1; i < 6; i++) {
      const hx = i * 300 - wrapX(o1, 300);
      oval(hx + 150, horizon + 10, 190, 60, '#c9a46a');
      const cols = ['#f4efe2', '#e8c07a', '#f2b8a0', '#d9e4ea', '#fff4d0'];
      for (let b = 0; b < 6; b++) {
        const bx = hx + 40 + b * 34, bh = 22 + ((b * 7 + i * 3 + 100) % 5) * 7;
        ctx.fillStyle = cols[(b + i + 50) % cols.length]; ctx.fillRect(bx, horizon - bh + 4, 28, bh);
        ctx.fillStyle = 'rgba(80,60,40,0.35)'; ctx.fillRect(bx + 6, horizon - bh + 10, 5, 6); ctx.fillRect(bx + 17, horizon - bh + 10, 5, 6);
      }
    }
    const lhx = 520 - wrapX(o1, 1500) + 400;                                     // lighthouse on the hill
    oval(lhx, horizon + 6, 70, 40, '#b8925a');
    poly([[lhx - 9, horizon - 30], [lhx - 6, horizon - 96], [lhx + 6, horizon - 96], [lhx + 9, horizon - 30]], '#f4f1ea');
    ctx.fillStyle = '#d7263d'; ctx.fillRect(lhx - 8, horizon - 70, 16, 8);
    circle(lhx, horizon - 102, 7, '#ffe066');
    poly([[lhx - 8, horizon - 106], [lhx, horizon - 116], [lhx + 8, horizon - 106]], '#d7263d');
    if (k > 0.35) {                                                               // in the evening the lighthouse beam sweeps round
      const beam = Math.sin(game.time * 1.3), a = Math.min(1, (k - 0.35) / 0.3);
      ctx.fillStyle = 'rgba(255,240,170,' + (0.35 * a * (0.5 + 0.5 * Math.abs(beam))) + ')';
      ctx.beginPath(); ctx.moveTo(lhx, horizon - 102); ctx.lineTo(lhx + beam * 260, horizon - 124); ctx.lineTo(lhx + beam * 260, horizon - 80); ctx.closePath(); ctx.fill();
    }

    // the sea with glittering light
    const sea = ctx.createLinearGradient(0, horizon, 0, ground);
    sea.addColorStop(0, '#2f8fb8'); sea.addColorStop(1, '#5fc0d4');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
    ctx.fillStyle = 'rgba(255,240,180,0.55)';
    for (let i = 0; i < 26; i++) {
      const gx = wrapX(i * 71 - cam.x * 0.2 + Math.sin(game.time * 1.5 + i) * 5, VIEW_W), gy = horizon + 8 + (i * 29) % (ground - horizon - 10);
      ctx.fillRect(gx, gy, 10 + (i % 3) * 4, 2);
    }

    // colourful pirogues out at sea
    const o2 = cam.x * 0.3;
    const boatCols = [['#2e86c1', '#f1c40f', '#c0392b'], ['#27ae60', '#f39c12', '#f4f1ea'], ['#c0392b', '#f1c40f', '#27ae60'], ['#f1c40f', '#2e86c1', '#c0392b']];
    for (let i = -1; i < 6; i++) {
      const bx = i * 240 - wrapX(o2, 240) + 90, k = (i + Math.floor(o2 / 240) + 100) % boatCols.length;
      drawPirogue(bx, horizon + 40 + (k % 2) * 30, 70, boatCols[k], Math.sin(game.time * 1.6 + i) * 2);
    }

    // the far quay across the harbour basin: the cranes, containers and baobabs stand on it (not in the water)
    const o3 = cam.x * 0.45, qTop = ground - 46;
    ctx.fillStyle = '#a9a294'; ctx.fillRect(0, qTop, VIEW_W, VIEW_H - qTop);
    ctx.fillStyle = '#c8c1b2'; ctx.fillRect(0, qTop, VIEW_W, 4);
    ctx.fillStyle = '#d9b84a'; ctx.fillRect(0, qTop + 4, VIEW_W, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, qTop + 6, VIEW_W, 3);
    for (let i = -1; i < 16; i++) {                                              // little bollards along its edge
      const bx = i * 70 - wrapX(o3, 70);
      ctx.fillStyle = '#4a4f57'; ctx.fillRect(bx, qTop - 5, 6, 6);
    }
    // the port: yellow cranes and stacked containers
    for (let i = -1; i < 4; i++) {
      const cx = i * 420 - wrapX(o3, 420) + 120, cbase = qTop + 14;
      const ccols = ['#c0392b', '#2980b9', '#27ae60', '#e67e22', '#8e44ad', '#16a085'];
      for (let s = 0; s < 3; s++) for (let c = 0; c < 4 - s; c++) {             // big stacked containers
        const bx = cx + 100 + c * 66 + s * 33, by = cbase - (s + 1) * 33;
        ctx.fillStyle = ccols[(s * 3 + c + i + 60) % ccols.length]; ctx.fillRect(bx, by, 64, 31);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        for (let r = 5; r < 62; r += 7) ctx.fillRect(bx + r, by + 3, 2, 25);
      }
      ctx.fillStyle = '#e8b923';                                                 // crane legs and arm
      ctx.fillRect(cx, cbase - 200, 10, 200); ctx.fillRect(cx + 70, cbase - 200, 10, 200);
      ctx.fillRect(cx - 40, cbase - 210, 200, 12);
      ctx.strokeStyle = '#c99a12'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) { ctx.moveTo(cx + 5, cbase - 30 - s * 30); ctx.lineTo(cx + 75, cbase - 60 - s * 30); }
      ctx.stroke();
      if (k > 0.3) circle(cx - 36, cbase - 214, 3.5, Math.floor(game.time * 1.5 + i) % 2 ? '#ff4d4d' : '#6a1f1f');   // red light on the crane at dusk
      const hookX = cx + 120 + Math.sin(game.time * 0.5 + i) * 20;               // hook swinging on its cable
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hookX, cbase - 198); ctx.lineTo(hookX, cbase - 120); ctx.stroke();
      ctx.fillStyle = '#333'; ctx.fillRect(hookX - 5, cbase - 122, 10, 6);
    }

    // big baobab trees
    const o4 = cam.x * 0.65;
    for (let i = -1; i < 4; i++) {
      const tx = i * 380 - wrapX(o4, 380) + 260;
      oval(tx, ground - 2, 34, 5, 'rgba(60,40,20,0.25)');                       // (standing on the far quay)
      poly([[tx - 26, ground], [tx - 18, ground - 120], [tx + 18, ground - 120], [tx + 26, ground]], '#8a6a52');
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(tx + 4, ground - 118, 6, 118);
      ctx.strokeStyle = '#8a6a52'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      for (const [ax, ay] of [[-46, -160], [-20, -170], [8, -172], [36, -162], [54, -140]]) { ctx.moveTo(tx, ground - 118); ctx.lineTo(tx + ax, ground + ay); }
      ctx.stroke();
      for (const [ax, ay] of [[-46, -164], [-20, -176], [8, -178], [36, -168], [54, -146], [-30, -150], [24, -152]]) oval(tx + ax, ground + ay, 18, 9, '#6f9a3c');
    }

    if (k > 0) { ctx.fillStyle = 'rgba(70,30,70,' + (0.3 * ks) + ')'; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }   // evening light
    ctx.strokeStyle = '#fdfbf6'; ctx.lineWidth = 2;                               // seagulls
    for (let i = 0; i < 3; i++) {
      const gx = wrapX(i * 330 + game.time * 28, VIEW_W + 100) - 50, gy = 90 + i * 34 + Math.sin(game.time * 2 + i) * 8, f = Math.sin(game.time * 8 + i) * 4;
      ctx.beginPath(); ctx.moveTo(gx - 10, gy - f); ctx.quadraticCurveTo(gx - 5, gy - 6, gx, gy); ctx.quadraticCurveTo(gx + 5, gy - 6, gx + 10, gy - f); ctx.stroke();
    }
  },
  tile(lv, t, tx, ty, x, y) {
    if (typeof dkrTile === 'function' && dkrTile(lv, t, tx, ty)) return;      // fish stall awnings and mooring ropes are drawn whole (js/dakar.js)
    if (t === '#') {
      const top = tileAt(lv, tx, ty - 1) !== '#';
      if (ty >= lv.h - 2) {                                                      // concrete quay
        ctx.fillStyle = '#b9b2a4'; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#a39b8c'; ctx.fillRect(x + (tx * 11) % 26, y + 12, 4, 2); ctx.fillRect(x, y + TILE - 1, TILE, 1);
        if (top) {
          ctx.fillStyle = '#d8d1c2'; ctx.fillRect(x, y, TILE, 5);
          ctx.fillStyle = '#e8c24a'; ctx.fillRect(x, y + 5, TILE, 3);            // painted edge line
        }
      } else drawBigContainerTile(lv, tx, ty, x, y);                            // a few big stacked shipping containers
    } else if (t === '-') {                                                      // painted wooden plank on posts
      ctx.fillStyle = '#7a5434'; ctx.fillRect(x + 2, y + 6, 4, VIEW_H); ctx.fillRect(x + TILE - 6, y + 6, 4, VIEW_H);
      const stripes = ['#2e86c1', '#f1c40f', '#c0392b', '#27ae60'];
      ctx.fillStyle = stripes[tx % 4]; ctx.fillRect(x, y, TILE, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x, y, TILE, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + 7, TILE, 1);
    } else if (t === '^') {                                                      // dry acacia branches with long thorns
      ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y + TILE - 4); ctx.quadraticCurveTo(x + 16, y + TILE - 14, x + TILE, y + TILE - 6); ctx.stroke();
      ctx.strokeStyle = '#f4ecd8'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const sx = x + 3 + i * 6.5, sy = y + TILE - 6 - Math.sin(i / 4 * Math.PI) * 7;
        ctx.moveTo(sx, sy); ctx.lineTo(sx + (i % 2 ? 4 : -4), sy - 9);
      }
      ctx.stroke();
    } else if (isPit(lv, tx, ty)) {                                              // harbour water in the gaps
      ctx.fillStyle = '#2f8fb8'; ctx.fillRect(x, y + (ty === lv.h - 2 ? 10 : 0), TILE, TILE);
      if (ty === lv.h - 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(x + wrapX(game.time * 18 + tx * 9, 26), y + 12, 6, 2);
      }
    }
  },
  enemy(e) {                                                                     // goat wandering round the port, bleating
    withEnemy(e, a => {
      ctx.fillStyle = '#6b5a4a';
      for (const [lx, ph] of [[-9, 0], [-5, Math.PI], [5, Math.PI], [9, 0]]) ctx.fillRect(lx + Math.sin(a + ph) * 1.5, -9, 2.5, 9);
      oval(0, -13, 12, 6, '#f1ebe0');                                            // body
      oval(-3, -14, 6, 4, '#a07850');                                            // brown patch
      poly([[-11, -15], [-15, -19], [-12, -13]], '#f1ebe0');                     // little tail
      oval(12, -19, 5, 4, '#f1ebe0');                                            // head
      poly([[14, -18], [19, -16], [15, -15]], '#f1ebe0');                        // snout
      ctx.strokeStyle = '#8a7a6a'; ctx.lineWidth = 1.8;                          // horns
      ctx.beginPath(); ctx.moveTo(10, -22); ctx.quadraticCurveTo(7, -28, 3, -27); ctx.stroke();
      oval(9, -18, 3, 1.5, '#d8cfc0', 0.6);                                      // ear
      circle(14, -20, 1, '#111');
      ctx.strokeStyle = '#f1ebe0'; ctx.lineWidth = 1.5;                          // beard
      ctx.beginPath(); ctx.moveTo(16, -15); ctx.lineTo(15.5, -11); ctx.stroke();
    });
  },
  goal(g) { drawSignpost(g, 'TO THE SHIP', '#c0392b'); },
};

// ---------------------------------------------------------------------
//  TROPICAL HARBOUR (Caribbean stop)
// ---------------------------------------------------------------------
THEMES.harbour = {
  surface: 'sand',
  background(lv) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#47b6ee'); sky.addColorStop(1, '#c9f1ff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const sunGlow = ctx.createRadialGradient(780, 90, 10, 780, 90, 140);
    sunGlow.addColorStop(0, 'rgba(255,250,200,0.9)'); sunGlow.addColorStop(1, 'rgba(255,250,200,0)');
    ctx.fillStyle = sunGlow; ctx.beginPath(); ctx.arc(780, 90, 140, 0, Math.PI * 2); ctx.fill();
    circle(780, 90, 34, '#fff3b0');
    ctx.fillStyle = 'rgba(255,255,255,0.85)';                                    // clouds
    for (let i = 0; i < 4; i++) { const cx = wrapX(i * 300 - cam.x * 0.08 + game.time * 5, VIEW_W + 200) - 100; oval(cx, 70 + i * 22, 50, 14, 'rgba(255,255,255,0.85)'); }
    const ground = floorScreenY(lv), horizon = ground - 140;
    const o = cam.x * 0.2;
    poly([[620 - wrapX(o, 1400), horizon], [700 - wrapX(o, 1400), horizon - 50], [780 - wrapX(o, 1400), horizon - 30], [860 - wrapX(o, 1400), horizon]], '#4f9a5a');   // island
    const sea = ctx.createLinearGradient(0, horizon, 0, VIEW_H);
    sea.addColorStop(0, '#1f8fc2'); sea.addColorStop(1, '#45c1d9');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 30; i++) {
      const wx = wrapX(i * 83 - cam.x * 0.3 + Math.sin(game.time + i) * 6, VIEW_W), wy = horizon + 10 + (i * 37) % (VIEW_H - horizon);
      ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 6, wy - 3, wx + 12, wy);
    }
    ctx.stroke();
    const bx = wrapX(300 - cam.x * 0.25 + game.time * 8, VIEW_W + 200) - 100;    // sailing boat far away
    poly([[bx - 20, horizon + 8], [bx + 20, horizon + 8], [bx + 14, horizon + 16], [bx - 14, horizon + 16]], '#7a4a22');
    poly([[bx, horizon + 6], [bx, horizon - 30], [bx + 18, horizon + 4]], '#fdfbf6');
    const o2 = cam.x * 0.6;                                                      // palm trees
    for (let i = -1; i < 5; i++) {
      const px = i * 280 - wrapX(o2, 280) + 120, sway = Math.sin(game.time * 1.2 + i) * 0.06;
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, ground); ctx.quadraticCurveTo(px + 20, ground - 90, px + 6, ground - 170); ctx.stroke();
      for (let f = 0; f < 6; f++) {
        ctx.save(); ctx.translate(px + 6, ground - 170); ctx.rotate(f * 1.05 + sway);
        oval(32, 0, 34, 8, f % 2 ? '#3f9a4a' : '#2f8a3a', 0.25);
        ctx.restore();
      }
      circle(px + 2, ground - 160, 6, '#6b4a2b'); circle(px + 12, ground - 162, 6, '#6b4a2b');
    }
    ctx.strokeStyle = '#fdfbf6'; ctx.lineWidth = 2;                               // seagulls
    for (let i = 0; i < 3; i++) {
      const gx = wrapX(i * 340 + game.time * 30, VIEW_W + 100) - 50, gy = 120 + i * 30 + Math.sin(game.time * 2 + i) * 8, f = Math.sin(game.time * 8 + i) * 4;
      ctx.beginPath(); ctx.moveTo(gx - 10, gy - f); ctx.quadraticCurveTo(gx - 5, gy - 6, gx, gy); ctx.quadraticCurveTo(gx + 5, gy - 6, gx + 10, gy - f); ctx.stroke();
    }
  },
  tile(lv, t, tx, ty, x, y) {
    if (t === '#') {
      const top = tileAt(lv, tx, ty - 1) !== '#';
      ctx.fillStyle = ty >= lv.h - 2 ? '#e8cf8a' : '#9a8a78'; ctx.fillRect(x, y, TILE, TILE);   // sand / rock
      ctx.fillStyle = ty >= lv.h - 2 ? '#d9bc72' : '#857565';
      ctx.fillRect(x + (tx * 11) % 24, y + 10, 5, 3); ctx.fillRect(x + (tx * 7 + 9) % 24, y + 22, 4, 3);
      if (top) {
        ctx.fillStyle = '#f3df9e'; ctx.fillRect(x, y, TILE, 6);
        if ((tx * 7) % 5 === 0) { ctx.fillStyle = '#f7c6c0'; ctx.beginPath(); ctx.arc(x + 16, y + 4, 3, Math.PI, 0); ctx.fill(); }   // a shell
      }
    } else if (t === '-') {                                                      // wooden pier on posts
      ctx.fillStyle = '#8a6040'; ctx.fillRect(x, y + 2, 4, VIEW_H); ctx.fillRect(x + TILE - 4, y + 2, 4, VIEW_H);
      ctx.fillStyle = '#b07a4a'; ctx.fillRect(x, y, TILE, 8);
      ctx.fillStyle = '#8a6040'; ctx.fillRect(x + 15, y, 1, 8); ctx.fillRect(x, y + 7, TILE, 1);
    } else if (t === '^') {                                                      // purple sea urchins
      for (let i = 0; i < 2; i++) {
        const ux = x + 9 + i * 14, uy = y + TILE - 6;
        ctx.strokeStyle = '#4a2a6a'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let s = 0; s < 10; s++) { const an = Math.PI + s * Math.PI / 9; ctx.moveTo(ux, uy); ctx.lineTo(ux + Math.cos(an) * 10, uy + Math.sin(an) * 10); }
        ctx.stroke();
        circle(ux, uy, 5, '#6b3a8f');
      }
    } else if (isPit(lv, tx, ty)) {                                              // sea water in the gaps
      ctx.fillStyle = '#2a9fd0'; ctx.fillRect(x, y + (ty === lv.h - 2 ? 10 : 0), TILE, TILE);
      if (ty === lv.h - 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(x + wrapX(game.time * 20 + tx * 9, 26), y + 12, 6, 2);
      }
    }
  },
  enemy(e) {                                                                     // crab, snapping its claws
    withEnemy(e, a => {
      const snap = Math.abs(Math.sin(a * 0.8)) * 2;
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const side of [-1, 1]) for (let l = 0; l < 3; l++) {
        const lx = side * (5 + l * 3), k = Math.sin(a + l) * 1.5;
        ctx.moveTo(lx, -6); ctx.lineTo(lx + side * 4, -3 + k); ctx.lineTo(lx + side * 5, 0);
      }
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -7, 13, 7, 0, Math.PI, 0); ctx.fillStyle = '#e74c3c'; ctx.fill();
      ctx.fillRect(-13, -7, 26, 2);
      oval(-4, -11, 4, 2, 'rgba(255,255,255,0.25)');
      for (const side of [-1, 1]) {                                              // claws
        ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(side * 10, -9); ctx.lineTo(side * 15, -15); ctx.stroke();
        oval(side * 16, -17, 4, 3, '#e74c3c');
        ctx.fillStyle = '#a93226'; ctx.beginPath(); ctx.moveTo(side * 16, -17); ctx.lineTo(side * 21, -19 - snap); ctx.lineTo(side * 20, -16); ctx.fill();
      }
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3, -13); ctx.lineTo(-3, -18); ctx.moveTo(3, -13); ctx.lineTo(3, -18); ctx.stroke();
      circle(-3, -19, 2, '#fff'); circle(3, -19, 2, '#fff'); circle(-2.6, -19, 1, '#111'); circle(3.4, -19, 1, '#111');
    });
  },
  goal(g) { drawSignpost(g, 'TO THE JUNGLE', '#2f8a3a'); },
};

// ---------------------------------------------------------------------
//  AMAZON JUNGLE
// ---------------------------------------------------------------------
THEMES.jungle = {
  surface: 'grass',
  background(lv) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#2f6b3a'); sky.addColorStop(0.6, '#6fae5f'); sky.addColorStop(1, '#bfe0a0');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const ground = floorScreenY(lv);
    const layers = [[0.15, '#3f7d4a', 160], [0.35, '#2f6b3a', 110], [0.55, '#245a2f', 60]];
    for (const [par, col, hgt] of layers) {                                      // layers of trees
      const o = cam.x * par;
      for (let i = -1; i < 12; i++) {
        const tx = i * 110 - wrapX(o, 110), k = (i + Math.floor(o / 110) + 50) % 3;
        ctx.fillStyle = '#3b2a1a'; ctx.fillRect(tx + 50, ground - hgt - 40, 10, hgt + 60);
        oval(tx + 55, ground - hgt - 60 - k * 20, 70, 50, col);
        oval(tx + 20, ground - hgt - 30, 40, 30, col);
      }
    }
    ctx.fillStyle = 'rgba(255,255,220,0.12)';                                    // sun rays through the leaves
    for (let i = 0; i < 4; i++) { const rx = 150 + i * 230 - wrapX(cam.x * 0.1, 230); poly([[rx, 0], [rx + 40, 0], [rx + 160, VIEW_H], [rx + 90, VIEW_H]], 'rgba(255,255,220,0.12)'); }
    const ov = cam.x * 0.75;                                                     // hanging vines
    ctx.strokeStyle = '#3f8a3a'; ctx.lineWidth = 3;
    for (let i = -1; i < 9; i++) {
      const vx = i * 130 - wrapX(ov, 130) + 40, len = 90 + (i * 47 + 500) % 120, sw = Math.sin(game.time * 1.3 + i) * 8;
      ctx.beginPath(); ctx.moveTo(vx, 0); ctx.quadraticCurveTo(vx + sw, len / 2, vx + sw * 1.5, len); ctx.stroke();
      for (let l = 20; l < len; l += 22) oval(vx + sw * (l / len) * 1.5 + 5, l, 6, 3, '#4fa046', 0.6);
    }
    for (let i = 0; i < 4; i++) {                                                // butterflies
      const bx = wrapX(i * 260 + game.time * 25, VIEW_W), by = 140 + i * 50 + Math.sin(game.time * 2 + i * 2) * 25, f = Math.abs(Math.sin(game.time * 12 + i)) * 6 + 1;
      const col = ['#3fa9f5', '#f5a623', '#e94e77', '#f8e71c'][i];
      oval(bx - 3, by, f, 5, col); oval(bx + 3, by, f, 5, col);
    }
    const mist = ctx.createLinearGradient(0, ground - 60, 0, ground + 20);
    mist.addColorStop(0, 'rgba(230,255,230,0)'); mist.addColorStop(1, 'rgba(230,255,230,0.35)');
    ctx.fillStyle = mist; ctx.fillRect(0, ground - 60, VIEW_W, 80);
  },
  tile(lv, t, tx, ty, x, y) {
    if (t === '#') {
      ctx.fillStyle = '#5a3d24'; ctx.fillRect(x, y, TILE, TILE);                 // dark soil
      ctx.strokeStyle = '#7a5434'; ctx.lineWidth = 1.5;                          // roots
      ctx.beginPath(); ctx.moveTo(x + (tx * 9) % 30, y + 8); ctx.quadraticCurveTo(x + 14, y + 20, x + (tx * 5) % 30, y + 30); ctx.stroke();
      if (tileAt(lv, tx, ty - 1) !== '#') {                                      // mossy grass with leaves
        ctx.fillStyle = '#3f9a3a'; ctx.fillRect(x, y, TILE, 9);
        ctx.fillStyle = '#5cbf4a';
        for (let i = 0; i < 4; i++) poly([[x + i * 8, y + 2], [x + i * 8 + 4, y - 5 - (tx + i) % 3 * 2], [x + i * 8 + 8, y + 2]], '#5cbf4a');
      }
    } else if (t === '-') {                                                      // mossy branch / log bridge
      ctx.fillStyle = '#6b4a2b'; fillRound(x, y, TILE, 9, 4);
      ctx.fillStyle = '#4fa046'; ctx.fillRect(x, y, TILE, 3);
      if ((tx * 3) % 4 === 0) oval(x + 12, y - 2, 6, 3, '#5cbf4a', -0.4);
    } else if (t === '^') {                                                      // thorny bramble
      ctx.strokeStyle = '#4a3a20'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y + TILE - 6); ctx.quadraticCurveTo(x + 16, y + TILE / 2 - 4, x + TILE, y + TILE - 8); ctx.stroke();
      ctx.fillStyle = '#c7b48a';
      for (let i = 0; i < 4; i++) { const sx = x + 4 + i * 8, sy = y + TILE - 8 - Math.sin(i) * 4; poly([[sx - 2, sy], [sx, sy - 7], [sx + 2, sy]], '#c7b48a'); }
      circle(x + 10, y + TILE - 9, 2.5, '#c0392b'); circle(x + 24, y + TILE - 11, 2.5, '#c0392b');   // berries
    } else if (isPit(lv, tx, ty)) {                                              // muddy river
      ctx.fillStyle = '#6b7a3a'; ctx.fillRect(x, y + (ty === lv.h - 2 ? 10 : 0), TILE, TILE);
      if (ty === lv.h - 2) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + wrapX(game.time * 14 + tx * 9, 26), y + 13, 6, 2); }
    }
  },
  enemy(e) {                                                                     // armadillo with a banded shell
    withEnemy(e, a => {
      ctx.fillStyle = '#8a6a50';
      ctx.fillRect(-9 + Math.sin(a) * 2, -4, 3, 4); ctx.fillRect(6 - Math.sin(a) * 2, -4, 3, 4);
      poly([[-12, -6], [-20, -3], [-12, -3]], '#9a7a5e');                        // tail
      ctx.beginPath(); ctx.ellipse(0, -5, 13, 11, 0, Math.PI, 0); ctx.fillStyle = '#a0846a'; ctx.fill();
      ctx.strokeStyle = '#7a5e48'; ctx.lineWidth = 1.5;
      for (let b = -8; b <= 8; b += 4) { ctx.beginPath(); ctx.moveTo(b, -5); ctx.quadraticCurveTo(b * 1.1, -14, b * 0.6, -15.5); ctx.stroke(); }
      poly([[11, -9], [19, -5], [11, -3]], '#b89a7e');                           // pointy face
      oval(11, -11, 2, 3.5, '#9a7a5e');                                          // ear
      circle(14, -7, 1, '#111');
    });
  },
  goal(g) { drawSignpost(g, 'TO THE MOUNTAINS', '#6b4a2b'); },
};

// ---------------------------------------------------------------------
//  THE ANDES – home in Peru
// ---------------------------------------------------------------------
THEMES.andes = {
  surface: 'stone',
  background(lv) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#3a7fd0'); sky.addColorStop(1, '#d4ecff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const o1 = cam.x * 0.08;                                                     // snowy peaks
    for (let i = -1; i < 7; i++) {
      const px = i * 220 - wrapX(o1, 220), h = 230 + ((i + Math.floor(o1 / 220) + 50) % 3) * 50;
      poly([[px - 150, 420], [px, 420 - h], [px + 150, 420]], '#8a9bb5');
      poly([[px - 42, 420 - h + 60], [px, 420 - h], [px + 42, 420 - h + 60], [px + 20, 420 - h + 50], [px, 420 - h + 64], [px - 18, 420 - h + 48]], '#fdfdff');
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';                                     // clouds
    for (let i = 0; i < 4; i++) { const cx = wrapX(i * 280 + game.time * 6 - cam.x * 0.1, VIEW_W + 200) - 100; oval(cx, 150 + (i % 2) * 40, 70, 16, 'rgba(255,255,255,0.8)'); }
    const ground = floorScreenY(lv), o2 = cam.x * 0.3;                           // green terraced hills
    for (let i = -1; i < 6; i++) {
      const hx = i * 300 - wrapX(o2, 300);
      ctx.fillStyle = '#5f9a4a';
      ctx.beginPath(); ctx.ellipse(hx + 150, ground + 40, 220, 170, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(60,100,40,0.5)'; ctx.lineWidth = 2;
      for (let r = 1; r < 5; r++) { ctx.beginPath(); ctx.ellipse(hx + 150, ground + 40, 220 - r * 30, 170 - r * 32, 0, Math.PI * 1.05, -0.05); ctx.stroke(); }
    }
    const o3 = cam.x * 0.45;                                                     // old stone ruins on a ridge
    for (let i = -1; i < 4; i++) {
      const rx = i * 420 - wrapX(o3, 420) + 160, ry = ground - 110;
      ctx.fillStyle = '#9a9488';
      for (let s = 0; s < 4; s++) ctx.fillRect(rx + s * 12, ry - s * 14, 120 - s * 24, 14);
      ctx.fillStyle = '#7d776c'; ctx.fillRect(rx + 50, ry - 70, 16, 18);
    }
    const cx = wrapX(game.time * 18, VIEW_W + 200) - 100, cy = 110 + Math.sin(game.time * 0.7) * 20;   // condor gliding
    ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 26, cy - 4); ctx.quadraticCurveTo(cx - 12, cy - 10, cx, cy); ctx.quadraticCurveTo(cx + 12, cy - 10, cx + 26, cy - 4); ctx.stroke();
  },
  tile(lv, t, tx, ty, x, y) {
    if (t === '#') {                                                             // fitted stone blocks
      ctx.fillStyle = '#a39d90'; ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = '#7d776c'; ctx.lineWidth = 1.5;
      const j = (tx * 7 + ty * 3) % 10;
      ctx.beginPath(); ctx.moveTo(x, y + 12 + j / 2); ctx.lineTo(x + 14 + j, y + 14); ctx.lineTo(x + TILE, y + 10 + j / 3);
      ctx.moveTo(x + 14 + j, y + 14); ctx.lineTo(x + 12 + j, y + TILE); ctx.stroke();
      if (tileAt(lv, tx, ty - 1) !== '#') {
        ctx.fillStyle = '#6fa84f'; ctx.fillRect(x, y, TILE, 6);
        ctx.fillStyle = '#8bc46a'; ctx.fillRect(x + (tx * 5) % 20, y - 3, 3, 4); ctx.fillRect(x + (tx * 9) % 24 + 4, y - 2, 3, 3);
      }
    } else if (t === '-') {                                                      // stone ledge
      ctx.fillStyle = '#b5afa2'; ctx.fillRect(x, y, TILE, 9);
      ctx.fillStyle = '#8a8478'; ctx.fillRect(x, y + 7, TILE, 2); ctx.fillRect(x + 15, y, 1, 9);
    } else if (t === '^') {                                                      // spiky cactus
      const cx = x + TILE / 2;
      ctx.fillStyle = '#3f8a4a'; fillRound(cx - 5, y + 6, 10, TILE - 6, 5);
      fillRound(cx - 13, y + 12, 6, 10, 3); fillRound(cx + 7, y + 10, 6, 10, 3);
      ctx.strokeStyle = '#e8f0c0'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let s = y + 9; s < y + TILE - 2; s += 5) { ctx.moveTo(cx - 5, s); ctx.lineTo(cx - 8, s - 1); ctx.moveTo(cx + 5, s); ctx.lineTo(cx + 8, s - 1); } ctx.stroke();
      circle(cx, y + 6, 2.5, '#f06292');                                         // flower
    }
  },
  enemy(e) {                                                                     // llama with a colourful blanket (ride it!)
    withEnemy(e, a => {
      ctx.fillStyle = '#e9dcc4';
      for (const [lx, ph] of [[-9, 0], [-5, Math.PI], [6, Math.PI], [10, 0]]) ctx.fillRect(lx + Math.sin(a + ph) * 1.5, -9, 3, 9);
      oval(0, -12, 13, 5.5, '#f3e9d6');                                          // woolly body
      for (let i = -10; i <= 10; i += 5) circle(i, -16, 3, '#f3e9d6');
      ctx.fillStyle = '#c0392b'; ctx.fillRect(-7, -18, 12, 6);                   // Peruvian blanket
      ctx.fillStyle = '#f1c40f'; ctx.fillRect(-7, -16, 12, 1.5);
      ctx.fillStyle = '#2980b9'; ctx.fillRect(-7, -13.5, 12, 1.5);
      ctx.fillStyle = '#f3e9d6'; fillRound(9, -32, 5, 20, 2.5);                  // long neck
      oval(13, -32, 5, 3.5, '#f3e9d6');                                          // head
      poly([[9, -35], [10, -41], [12, -35]], '#e9dcc4'); poly([[12, -35], [13.5, -41], [15, -35]], '#e9dcc4');
      circle(14, -33, 1, '#111');
      circle(17.5, -31.5, 0.8, '#5a4030');
    });
  },
  goal(g) {                                                                      // HOME: a burrow with the guinea pig family
    const x = g.x + g.w / 2, ground = g.y + g.h;
    oval(x + 10, ground, 56, 34, '#6b8f4a');                                     // little grassy mound
    ctx.fillStyle = '#5a7a3a'; ctx.beginPath(); ctx.ellipse(x + 10, ground, 56, 34, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.ellipse(x + 10, ground, 16, 14, 0, Math.PI, 0); ctx.fill();
    const family = ['ginger', 'snowy', 'swirly'];
    family.forEach((id, i) => {
      const hop = Math.max(0, Math.sin(game.time * 4 + i * 2)) * 6;
      ctx.save(); ctx.translate(x - 30 + i * 30, ground - 30 - hop); ctx.scale(-0.9, 0.9);
      drawGuineaPig(null, hop > 1, SKINS.find(s => s.id === id));
      ctx.restore();
    });
    drawSignpost({ x: g.x + 50, y: g.y - 20, w: g.w, h: g.h }, 'HOME', '#c0392b');
  },
};

// Suitcases (furniture letter U): each row of the stack is one suitcase
function drawSuitcases(f) {
  const cols = ['#c0392b', '#2980b9', '#8e44ad', '#16a085', '#d35400', '#7f8c8d', '#2c3e50'];
  const rows = Math.round(f.h / TILE);
  for (let r = 0; r < rows; r++) {
    const y = f.y + r * TILE, k = Math.floor(f.x / TILE) * 3 + r;
    const inset = (k % 3) * 2, w = f.w - inset * 2, x = f.x + inset;
    ctx.fillStyle = cols[k % cols.length]; fillRound(x, y + 2, w, TILE - 3, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; fillRound(x + 3, y + 4, w - 6, 4, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 4, y + TILE / 2, w - 8, 2);   // seam
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(x + w * 0.25, y + 2, 4, TILE - 3); ctx.fillRect(x + w * 0.7, y + 2, 4, TILE - 3);   // straps
    ctx.fillStyle = '#d4a017'; ctx.fillRect(x + w * 0.25 - 1, y + TILE / 2 - 2, 6, 4); ctx.fillRect(x + w * 0.7 - 1, y + TILE / 2 - 2, 6, 4);
    if (k % 2 === 0) {                                                           // travel sticker
      circle(x + w * 0.48, y + 13, 6, ['#f1c40f', '#ecf0f1', '#e67e22'][k % 3]);
      ctx.fillStyle = '#333'; ctx.font = 'bold 5px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(['PERU', 'LIMA', 'UK'][k % 3], x + w * 0.48, y + 13);
    }
    if (r === 0) { ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + w / 2, y + 2, 6, Math.PI, 0); ctx.stroke(); }   // handle
  }
}
