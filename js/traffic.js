'use strict';
// =====================================================================
//  traffic.js – side streets between the houses (level 2).
//  Each M in a map is a side street going back between the houses in
//  the background, with a zebra crossing on the pavement. Cars come out
//  of the misty street far away (just two little headlights at first),
//  get bigger as they come closer, drive across the crossing – that's
//  when they're dangerous – and on towards you, out of the picture.
//  Wait for a gap, then run across!
// =====================================================================

const TRAFFIC = {
  WIDTH: 3,             // how many tiles wide the crossing is
  DEPTH_SPEED_MIN: 0.42, // how fast cars come out of the street (bigger = faster; 1 = from far away to the crossing in 1 s)
  DEPTH_SPEED_MAX: 0.62,
  EVERY_MIN: 1.9,       // a new car every this many seconds...
  EVERY_MAX: 3.6,       // ...up to this many
  DANGER: 0.09,         // how long the car is "in" the crossing, as part of its trip (dangerous then)
  CAR_H: 64,            // car height (pixels) when it's at the crossing
  BUS_CHANCE: 0.2,      // how often the next one is a red double-decker bus instead of a car (0..1)
  BUS_H: 165,           // bus height at the crossing – much higher than the guinea pig can jump (about 108 px)
  BUS_SPEED_MIN: 0.3,   // buses are slower...
  BUS_SPEED_MAX: 0.36,
  BUS_DANGER: 0.16,     // ...and longer, so they block the crossing for longer
  BUS_GAP: 1.6,         // extra seconds before the next one after a bus
  HOUSE_H: 215,        // how tall the corner houses of the side street are (pixels)
  EYE: 100,             // eye level above the pavement: the street disappears towards this height
  FAR: 0.82,            // how far down the street you can see (0 = nothing, 1 = all the way to the eye-level point)
};
const CAR_COLOURS = ['#d7263d', '#2e6fb0', '#f2c200', '#f4f6f8', '#2e8b57', '#8e44ad', '#e67e22'];

// ---- the terraced houses behind the pavement (drawn in js/themes.js) ----------
// They're laid out along the level so every side street runs exactly between two
// houses: between two streets the houses are stretched a little to fill the space.
const HOUSE_COLS = ['#b5523b', '#d6c4a2', '#8f4a3a', '#c7b08a', '#a0604a'];
const HOUSE_W = 130;                                       // usual width of one house
function streetGap(cr) { return cr.w / 2 + 22; }           // half the gap between the corner houses
function terraceHouses(lv) {
  if (lv._houses) return lv._houses;
  const gaps = (lv.crossings || []).map(c => [c.cx - streetGap(c), c.cx + streetGap(c)]).sort((a, b) => a[0] - b[0]);
  const segs = [];
  let x = -VIEW_W;
  for (const g of gaps) { if (g[0] > x) segs.push([x, g[0]]); x = Math.max(x, g[1]); }
  segs.push([x, lv.w * TILE + VIEW_W]);
  const houses = [];
  let k = 0;
  for (const [a, b] of segs) {
    const n = Math.max(1, Math.round((b - a) / HOUSE_W)), hw = (b - a) / n;
    for (let i = 0; i < n; i++) {
      houses.push({ x: a + i * hw, w: hw, k, h: 210 + (k % 2) * 20 });
      k = (k + 1) % HOUSE_COLS.length;
    }
  }
  return (lv._houses = houses);
}
// a colour a bit darker (f < 1), for the side walls of the corner houses
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = s => Math.round(((n >> s) & 255) * f);
  return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')';
}

// called by parseLevel with the M markers it found
function setupRoad(level, marks) {
  level.crossings = marks.map((m, i) => ({
    cx: (m.tx + 0.5) * TILE, w: TRAFFIC.WIDTH * TILE, floor: (m.ty + 1) * TILE,
    cars: [], timer: 0.6 + i * 1.1 + Math.random() * 0.8,
  }));
}

// is x on one of the crossings? (the ground there is drawn as a road with a zebra)
function onRoad(lv, x) { return !!(lv.crossings && lv.crossings.some(c => Math.abs(x - c.cx) < c.w / 2)); }

// where a car is on the screen: z = 0 far back in the street, 1 = on the crossing, > 1 coming towards you
function carPlace(cr, z) {
  if (z <= 1) {
    const k = z * z * (3 - 2 * z) * 0.35 + z * 0.65;                         // speeds up a little as it comes
    const a = TRAFFIC.FAR * (1 - k);                                          // same perspective as the street (drawSideStreets)
    return { x: cr.cx, y: cr.floor - TRAFFIC.EYE * a, s: 1 - a };
  }
  return { x: cr.cx, y: cr.floor + (z - 1) * 220, s: 1 + (z - 1) * 2.4 };
}

function moveTraffic(lv, p, dt) {
  if (!lv.crossings) return;
  for (const cr of lv.crossings) {
    cr.timer -= dt;
    if (cr.timer <= 0) {
      const bus = Math.random() < TRAFFIC.BUS_CHANCE;
      const [s0, s1] = bus ? [TRAFFIC.BUS_SPEED_MIN, TRAFFIC.BUS_SPEED_MAX] : [TRAFFIC.DEPTH_SPEED_MIN, TRAFFIC.DEPTH_SPEED_MAX];
      cr.cars.push({
        z: 0, speed: s0 + Math.random() * (s1 - s0), bus,
        colour: CAR_COLOURS[Math.floor(Math.random() * CAR_COLOURS.length)], honked: false,
      });
      cr.timer = TRAFFIC.EVERY_MIN + Math.random() * (TRAFFIC.EVERY_MAX - TRAFFIC.EVERY_MIN) + (bus ? TRAFFIC.BUS_GAP : 0);
    }
    for (const c of cr.cars) {
      c.z += c.speed * dt;
      // honk if the guinea pig is standing on the crossing while the car is getting close
      if (!c.honked && c.z > 0.6 && c.z < 0.95 && Math.abs(p.x + p.w / 2 - cr.cx) < cr.w / 2 + 6) {
        c.honked = true; if (typeof playCarHorn === 'function') playCarHorn();
      }
    }
    cr.cars = cr.cars.filter(c => c.z < 1.8);
  }
}

// true if a car driving across the crossing hits the guinea pig
function hitByTraffic(lv, p) {
  if (!lv.crossings) return false;
  for (const cr of lv.crossings) {
    for (const c of cr.cars) {
      if (Math.abs(c.z - 1) > (c.bus ? TRAFFIC.BUS_DANGER : TRAFFIC.DANGER) / 2) continue;
      const h = c.bus ? TRAFFIC.BUS_H : TRAFFIC.CAR_H;                          // you can jump over a car, but not over a bus
      const car = { x: cr.cx - cr.w / 2 + 6, y: cr.floor - h, w: cr.w - 12, h };
      if (overlaps(p, car)) return true;
    }
  }
  return false;
}

// ---- drawing -----------------------------------------------------------------

// the road surface on the crossing: dark asphalt with white zebra stripes
function drawRoadTile(x, y) {
  ctx.fillStyle = '#3b3f45'; ctx.fillRect(x, y, TILE, 12);
  ctx.fillStyle = '#2f3237'; ctx.fillRect(x, y + 12, TILE, 2);
  ctx.fillStyle = '#f4f1ea';
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 2 + i * 8, y + 2, 5, 8);            // zebra stripes
}

// the side street going back between the houses (drawn behind everything in the level)
function drawSideStreets(lv) {
  if (!lv.crossings) return;
  const poly = pts => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]); ctx.closePath(); ctx.fill(); };
  const houses = terraceHouses(lv);
  for (const cr of lv.crossings) {
    const w = cr.w, fl = cr.floor, cx = cr.cx;
    const nx = streetGap(cr);                                                         // half the gap between the corner houses
    // the corner houses on both sides (from the row of houses in the background)
    const corner = {
      [-1]: houses.find(h => Math.abs(h.x + h.w - (cx - nx)) < 1),
      [1]: houses.find(h => Math.abs(h.x - (cx + nx)) < 1),
    };
    const roofOf = side => fl - (corner[side] ? corner[side].h : TRAFFIC.HOUSE_H);
    const top = Math.max(roofOf(-1), roofOf(1));                                      // the lower of the two roofs, for the far end
    const vy = fl - TRAFFIC.EYE;                                                      // vanishing point (eye level), in the middle of the street
    const A = TRAFFIC.FAR;                                                            // how far down the street we can see (0..1 towards the vanishing point)
    // everything in the street shrinks towards (cx, vy): a = 0 near, 1 at the vanishing point
    const P = (x, y, a) => [x + (cx - x) * a, y + (vy - y) * a];
    const far = P(cx, fl, A)[1], farRoof = P(cx, top, A)[1];
    // the gap between the houses shows the sky and the skyline behind; just a bit of haze down the street
    const haze = ctx.createLinearGradient(0, top, 0, far);
    haze.addColorStop(0, 'rgba(221,228,234,0)'); haze.addColorStop(1, 'rgba(221,228,234,0.85)');
    ctx.fillStyle = haze; ctx.fillRect(cx - nx, top, nx * 2, fl - top);
    // the houses across the far end of the street, small and pale
    const fw = nx * (1 - A);
    ctx.fillStyle = '#b9c6d1'; ctx.fillRect(cx - fw, farRoof, fw * 2, far - farRoof);
    ctx.fillStyle = '#c9d3dc';
    for (let i = 0; i < 4; i++) ctx.fillRect(cx - fw + 2 + i * (fw * 2 - 4) / 4, farRoof + (far - farRoof) * 0.3, (fw * 2 - 4) / 4 - 2, (far - farRoof) * 0.18);
    // pavements on both sides and the road in the middle, narrowing into the distance
    ctx.fillStyle = '#8a9096';
    poly([P(cx - nx, fl, 0), P(cx - nx, fl, A), P(cx + nx, fl, A), P(cx + nx, fl, 0)]);
    const road = ctx.createLinearGradient(0, far, 0, fl);
    road.addColorStop(0, '#8d949b'); road.addColorStop(1, '#3b3f45');
    ctx.fillStyle = road;
    poly([P(cx - w / 2, fl, 0), P(cx - w / 2, fl, A), P(cx + w / 2, fl, A), P(cx + w / 2, fl, 0)]);
    ctx.fillStyle = 'rgba(244,241,234,0.75)';                                         // dashed white line down the middle
    for (let k = 0; k < 6; k++) {
      const a0 = A * (k / 6), a1 = A * ((k + 0.5) / 6), y0 = P(cx, fl, a0)[1], y1 = P(cx, fl, a1)[1];
      const h0 = 1.6 * (1 - a0), h1 = 1.6 * (1 - a1);
      poly([[cx - h0, y0], [cx + h0, y0], [cx + h1, y1], [cx - h1, y1]]);
    }
    // the side walls of the corner houses, seen at an angle
    for (const side of [-1, 1]) {
      const x0 = cx + side * nx, roof = roofOf(side), h = corner[side];
      const wallPt = (a, b) => P(x0, fl + (roof - fl) * b, a * A);                   // a = 0 near .. 1 far end; b = 0 ground .. 1 roof
      ctx.fillStyle = h ? shade(HOUSE_COLS[h.k], side < 0 ? 0.78 : 0.86) : (side < 0 ? '#8f4433' : '#a5503a');   // side wall: the house's colour, in shade
      poly([wallPt(0, 0), wallPt(1, 0), wallPt(1, 1), wallPt(0, 1)]);
      ctx.fillStyle = '#5a3a30';                                                      // dark roof edge
      poly([wallPt(0, 1), wallPt(1, 1), wallPt(1, 0.96), wallPt(0, 0.96)]);
      // two rows of windows, getting smaller into the distance
      for (const [b0, b1] of [[0.3, 0.5], [0.62, 0.82]]) {
        for (let i = 0; i < 3; i++) {
          const a0 = 0.08 + i * 0.3, a1 = a0 + 0.16;
          ctx.fillStyle = '#e8e2d6'; poly([wallPt(a0, b0), wallPt(a1, b0), wallPt(a1, b1), wallPt(a0, b1)]);
          ctx.fillStyle = '#7e95a8';
          const m0 = a0 + 0.02, m1 = a1 - 0.02, c0 = b0 + 0.03, c1 = b1 - 0.03;
          poly([wallPt(m0, c0), wallPt(m1, c0), wallPt(m1, c1), wallPt(m0, c1)]);
        }
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(side < 0 ? x0 : x0 - 4, roof, 4, fl - roof);   // corner of the house
    }
    // mist far down the street – the cars come out of it
    const mr = w * 0.3;
    const mist = ctx.createRadialGradient(cx, far - 4, 2, cx, far - 4, mr);
    mist.addColorStop(0, 'rgba(232,236,240,0.9)'); mist.addColorStop(1, 'rgba(232,236,240,0)');
    ctx.fillStyle = mist; ctx.beginPath(); ctx.arc(cx, far - 4, mr, 0, Math.PI * 2); ctx.fill();
  }
}

// the street carrying on past the crossing towards you, down to the bottom of the
// screen and getting wider (drawn over the ground, under the guinea pig)
function drawRoadFront(lv) {
  if (!lv.crossings) return;
  for (const cr of lv.crossings) {
    const w = cr.w, y0 = cr.floor + 12, y1 = cr.floor + 110, w1 = w * 1.7;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#3b3f45'); g.addColorStop(1, '#2a2d32');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cr.cx - w / 2, y0); ctx.lineTo(cr.cx + w / 2, y0); ctx.lineTo(cr.cx + w1 / 2, y1); ctx.lineTo(cr.cx - w1 / 2, y1); ctx.closePath(); ctx.fill();
    for (const side of [-1, 1]) {                                                    // grey kerbs along both sides
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.moveTo(cr.cx + side * w / 2, y0); ctx.lineTo(cr.cx + side * (w / 2 + 6), y0);
      ctx.lineTo(cr.cx + side * (w1 / 2 + 10), y1); ctx.lineTo(cr.cx + side * w1 / 2, y1); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#f4f1ea';                                                       // dashed white line in the middle, getting bigger
    for (let k = 0; k < 3; k++) {
      const a = 0.12 + k * 0.33, b = a + 0.18, ya = y0 + (y1 - y0) * a, yb = y0 + (y1 - y0) * b, wa = 2 + 3 * a, wb = 2 + 3 * b;
      ctx.beginPath(); ctx.moveTo(cr.cx - wa / 2, ya); ctx.lineTo(cr.cx + wa / 2, ya); ctx.lineTo(cr.cx + wb / 2, yb); ctx.lineTo(cr.cx - wb / 2, yb); ctx.closePath(); ctx.fill();
    }
  }
}

// a car seen from the front: s = how big (1 = at the crossing)
function drawCarFront(x, yBottom, s, colour, alpha) {
  const w = TRAFFIC.WIDTH * TILE * 0.82 * s, h = TRAFFIC.CAR_H * s;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, yBottom);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.55, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  for (const wx of [-w * 0.38, w * 0.38]) { ctx.fillStyle = '#1c1e22'; fillRound(wx - w * 0.08, -h * 0.22, w * 0.16, h * 0.22, 3 * s); }   // tyres
  ctx.fillStyle = colour;
  ctx.beginPath();                                                                    // body: wide bottom, narrower cabin on top
  ctx.moveTo(-w / 2, -h * 0.12); ctx.lineTo(-w / 2, -h * 0.5); ctx.quadraticCurveTo(-w / 2, -h * 0.56, -w * 0.4, -h * 0.58);
  ctx.lineTo(-w * 0.33, -h * 0.92); ctx.quadraticCurveTo(-w * 0.3, -h, -w * 0.2, -h); ctx.lineTo(w * 0.2, -h);
  ctx.quadraticCurveTo(w * 0.3, -h, w * 0.33, -h * 0.92); ctx.lineTo(w * 0.4, -h * 0.58);
  ctx.quadraticCurveTo(w / 2, -h * 0.56, w / 2, -h * 0.5); ctx.lineTo(w / 2, -h * 0.12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bcd6e9';                                                          // windscreen
  ctx.beginPath(); ctx.moveTo(-w * 0.36, -h * 0.6); ctx.lineTo(-w * 0.29, -h * 0.9); ctx.lineTo(w * 0.29, -h * 0.9); ctx.lineTo(w * 0.36, -h * 0.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-w * 0.2, -h * 0.86, w * 0.06, h * 0.22);
  ctx.fillStyle = '#2b2f36'; fillRound(-w * 0.2, -h * 0.42, w * 0.4, h * 0.14, 2 * s); // grille
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-w * 0.11, -h * 0.24, w * 0.22, h * 0.08); // number plate
  for (const side of [-1, 1]) {                                                       // headlights, glowing
    const lx = side * w * 0.36, ly = -h * 0.38;
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, w * 0.3);
    glow.addColorStop(0, 'rgba(255,250,210,0.9)'); glow.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, w * 0.3, 0, Math.PI * 2); ctx.fill();
    circle(lx, ly, w * 0.07, '#fffbe6');
  }
  ctx.restore();
}

// a red London double-decker bus seen from the front: s = how big (1 = at the crossing)
function drawBusFront(x, yBottom, s, alpha) {
  const w = TRAFFIC.WIDTH * TILE * 0.92 * s, h = TRAFFIC.BUS_H * s;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, yBottom);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.6, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  for (const wx of [-w * 0.36, w * 0.36]) { ctx.fillStyle = '#1c1e22'; fillRound(wx - w * 0.09, -h * 0.09, w * 0.18, h * 0.09, 3 * s); }   // tyres
  ctx.fillStyle = '#d7263d'; fillRound(-w / 2, -h, w, h * 0.95, 9 * s);                // body
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-w / 2 + 3 * s, -h + 8 * s, 3 * s, h * 0.8);   // shine on one side
  // destination blind on top: route number and where it's going
  ctx.fillStyle = '#1c1e22'; fillRound(-w * 0.4, -h * 0.95, w * 0.8, h * 0.09, 2 * s);
  if (s > 0.35) {
    ctx.fillStyle = '#f2c200'; ctx.font = 'bold ' + (h * 0.06) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('7  OXFORD ST', 0, -h * 0.905);
  }
  // upper deck windows, with passengers looking out
  ctx.fillStyle = '#9fc4e0';
  fillRound(-w * 0.44, -h * 0.83, w * 0.42, h * 0.24, 3 * s); fillRound(w * 0.02, -h * 0.83, w * 0.42, h * 0.24, 3 * s);
  for (const px of [-w * 0.25, w * 0.24]) { circle(px, -h * 0.66, w * 0.07, '#e0b090'); ctx.fillStyle = '#4a5a7a'; ctx.fillRect(px - w * 0.09, -h * 0.62, w * 0.18, h * 0.03); }
  ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-w * 0.4, -h * 0.81, w * 0.04, h * 0.2); ctx.fillRect(w * 0.06, -h * 0.81, w * 0.04, h * 0.2);
  ctx.fillStyle = '#b81d30'; ctx.fillRect(-w / 2, -h * 0.56, w, h * 0.04);           // band between the decks
  // lower deck: the big windscreen in two halves, the driver behind it
  ctx.fillStyle = '#bcd6e9';
  fillRound(-w * 0.44, -h * 0.49, w * 0.43, h * 0.22, 3 * s); fillRound(w * 0.01, -h * 0.49, w * 0.43, h * 0.22, 3 * s);
  circle(-w * 0.22, -h * 0.35, w * 0.07, '#e0b090'); ctx.fillStyle = '#2b3a5a'; ctx.fillRect(-w * 0.31, -h * 0.31, w * 0.18, h * 0.04);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(w * 0.08, -h * 0.47, w * 0.04, h * 0.18);
  ctx.fillStyle = '#f2c200'; ctx.fillRect(-w / 2, -h * 0.25, w, h * 0.025);          // yellow stripe
  ctx.fillStyle = '#2b2f36'; fillRound(-w * 0.18, -h * 0.2, w * 0.36, h * 0.07, 2 * s);   // grille
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-w * 0.12, -h * 0.11, w * 0.24, h * 0.04);  // number plate
  for (const side of [-1, 1]) {                                                       // headlights, glowing
    const lx = side * w * 0.35, ly = -h * 0.16;
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, w * 0.3);
    glow.addColorStop(0, 'rgba(255,250,210,0.9)'); glow.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, w * 0.3, 0, Math.PI * 2); ctx.fill();
    circle(lx, ly, w * 0.065, '#fffbe6');
  }
  ctx.restore();
}

function drawCarsOf(lv, near) {
  if (!lv.crossings) return;
  for (const cr of lv.crossings) {
    const list = cr.cars.filter(c => (c.z >= 1) === near).sort((a, b) => a.z - b.z);   // further ones first
    for (const c of list) {
      const pl = carPlace(cr, c.z);
      const alpha = c.z > 1.4 ? Math.max(0, 1 - (c.z - 1.4) / 0.4) : Math.min(1, c.z * 6);   // fade in from the mist, out at the front
      if (c.bus) drawBusFront(pl.x, pl.y, pl.s, alpha);
      else drawCarFront(pl.x, pl.y, pl.s, c.colour, alpha);
    }
  }
}
function drawTraffic(lv) { drawCarsOf(lv, false); }   // cars still coming down the side street (behind the guinea pig)
function drawFog(lv) { drawCarsOf(lv, true); }        // cars that have crossed and come towards you (in front of everything)
