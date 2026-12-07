'use strict';
// =====================================================================
//  worldmap.js – the map of the journey home, shown after escaping the
//  house and between levels. Each level is a stop on the way to Peru.
//    ← →    choose a level you've already reached (play it again for grains)
//    SPACE  play it (ENTER or a mouse click works too)
//  Finished levels get a green tick and can be played again any time.
//  The route isn't shown all at once: you only see the part the guinea
//  pig has already travelled – after each level the next bit is drawn as
//  it walks (or sails) on to the next stop.
//    ESC    back to the start screen
// =====================================================================

// one stop per level, in the same order as the levels in index.html
// [lon, lat, label shift x, label shift y]
const WORLD_STOPS = [
  [-2.6, 53.1, -62, 14],  // 1 house in London – drawn a little north-west of it in England, so it doesn't sit on top of stop 2 (label below-left)
  [1.5, 51, 0, 26],       // 2 London streets (label below, the HOME / HELP buttons are to the right)
  [-5.6, 36, 0, 26],      // 3 Strait of Gibraltar – from Spain to Morocco
  [-11, 21, -8, -26],     // 4 the Sahara (label above, so it doesn't cover Dakar)
  [-17.4, 14.7, 0, 26],   // 5 African harbour – Dakar, Senegal
  [-40, 18, 0, 26],       // 6 ship's hold, in the middle of the Atlantic
  [-59.5, 13, 0, 26],     // 7 Caribbean harbour
  [-63, -3.5, 0, 26],     // 8 Amazon jungle
  [-72, -13.5, -10, 28],  // 9 the Andes – home
];
// how you travel between stops (the number = the stop you set off from, counting from 0):
// by ship: Dakar → the Atlantic, the Atlantic → the Caribbean
// by train: none at the moment (put a stop's number here to ride the little train, e.g. [1] = London → Gibraltar)
const SEA_TRIPS = [4, 5];
const TRAIN_TRIPS = [];

// little Euro Express train for the map (faces left or right)
function drawMapTrain(x, y, facing) {
  const rattle = Math.sin(game.time * 30) * 0.4;
  ctx.save(); ctx.translate(x, y + rattle); ctx.scale(facing, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; fillRound(-30, 2, 64, 4, 2);
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath(); ctx.moveTo(-30, -14); ctx.lineTo(18, -14); ctx.quadraticCurveTo(32, -12, 34, 2); ctx.lineTo(-30, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d2b5a'; ctx.fillRect(-30, -11, 50, 5);
  ctx.fillStyle = '#f2c200'; ctx.fillRect(-30, -3, 58, 2);
  ctx.beginPath(); ctx.moveTo(20, -11); ctx.lineTo(26, -11); ctx.quadraticCurveTo(32, -8, 34, 2); ctx.lineTo(28, 2); ctx.fill();
  ctx.fillStyle = '#2b2b2b'; for (const wx of [-24, -10, 6, 20]) { ctx.beginPath(); ctx.arc(wx, 2, 2.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
const TRAVEL_TIME = 2.2;   // how long the guinea pig travels to the next stop (s)

const worldMap = { selected: 0, travel: null };
let worldPath = null;

// smooth line through all stops, with the distance of each stop along it
function getWorldPath() {
  if (worldPath) return worldPath;
  const stops = WORLD_STOPS.map(([lon, lat]) => mapXY(lon, lat));
  const pts = [], stopAt = [0];
  for (let i = 0; i < stops.length - 1; i++) {
    const p0 = stops[Math.max(0, i - 1)], p1 = stops[i], p2 = stops[i + 1], p3 = stops[Math.min(stops.length - 1, i + 2)];
    for (let s = 0; s < 20; s++) {
      const t = s / 20, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
    stopAt.push(null);
  }
  pts.push(stops[stops.length - 1]);
  const dist = [0];
  for (let i = 1; i < pts.length; i++) dist.push(dist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 1; i < stops.length; i++) stopAt[i] = dist[i * 20];
  worldPath = { pts, dist, stops, stopAt };
  return worldPath;
}

function worldPathAt(d) {
  const w = getWorldPath();
  let i = 1;
  while (i < w.dist.length - 1 && w.dist[i] < d) i++;
  const a = w.pts[i - 1], b = w.pts[i], seg = w.dist[i] - w.dist[i - 1] || 1, k = Math.max(0, Math.min(1, (d - w.dist[i - 1]) / seg));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - a[0]];
}

function reachedLevels() { return Math.max(1, Math.min(save.unlocked, LEVELS.length)); }
// how many stops of the route you've seen so far (the rest of the way is still hidden)
function routeSeen() { return Math.max(1, Math.min(save.routeSeen || 1, reachedLevels())); }
function setRouteSeen(n) { if (n > (save.routeSeen || 1)) { save.routeSeen = n; writeSave(); } }
// draw the route from the start up to distance 'shown' along it
function strokeRouteUpTo(w, shown) {
  if (shown <= 0) return;
  ctx.beginPath();
  for (let i = 0; i < w.pts.length && w.dist[i] <= shown; i++) (i ? ctx.lineTo(w.pts[i][0], w.pts[i][1]) : ctx.moveTo(w.pts[i][0], w.pts[i][1]));
  const [x, y] = worldPathAt(shown); ctx.lineTo(x, y);
  ctx.stroke();
}
function isCompleted(i) { return save.completed.includes(i); }
// the map is there once at least one level has been finished
function hasWorldMap() { return LEVELS.length > 1 && (save.unlocked > 1 || save.completed.length > 0); }

function playFromMap(i) {
  game.levelIndex = i;
  loadLevel(LEVELS[i]);
}

// show the map; if fromLevel is given, the guinea pig first travels to the next stop
function openWorldMap(fromLevel) {
  game.state = 'map';
  if (fromLevel !== undefined && fromLevel + 1 < LEVELS.length) {
    worldMap.travel = { from: fromLevel, to: fromLevel + 1, t: 0, step: 0 };
    if (typeof playTravelStart === 'function') playTravelStart(SEA_TRIPS.includes(fromLevel));
    worldMap.selected = fromLevel + 1;
  } else if (routeSeen() < reachedLevels() && reachedLevels() > 1) {   // a new bit of the route you haven't seen yet: walk it now
    const to = reachedLevels() - 1;
    worldMap.travel = { from: to - 1, to, t: 0, step: 0 };
    if (typeof playTravelStart === 'function') playTravelStart(SEA_TRIPS.includes(to - 1));
    worldMap.selected = to;
  } else {
    worldMap.travel = null;
    worldMap.selected = reachedLevels() - 1;
  }
}

function updateWorldMap(dt) {
  if (game.newAccessoryTime > 0) game.newAccessoryTime -= dt;      // "new accessory" note fades away
  if (queued.escape) { backToMenu(); return; }   // ESC: back to the start screen (even while travelling)
  if (worldMap.travel) {
    const tr = worldMap.travel, sea = SEA_TRIPS.includes(tr.from);
    tr.t += dt; tr.step -= dt;
    if (tr.step <= 0 && typeof playTravelStep === 'function') { tr.step = sea ? 0.7 : 0.16; playTravelStep(sea); }   // pattering paws / waves
    if (tr.t >= TRAVEL_TIME || queued.space) { setRouteSeen(tr.to + 1); worldMap.travel = null; if (typeof playArrive === 'function') playArrive(); }   // SPACE skips the trip
    return;
  }
  if (queued.left && worldMap.selected > 0) { worldMap.selected--; playShopTick(); }
  if (queued.right && worldMap.selected < reachedLevels() - 1) { worldMap.selected++; playShopTick(); }
  if (queued.space || queued.enter) playFromMap(worldMap.selected);
}

// "back to the menu" button in the top right corner of the map
// HOME on top, HELP right under it (js/help.js), both in the top right corner
const MAP_MENU_BTN = { x: 960 - 154, y: 22, w: 130, h: 40 };   // 960 = screen width (VIEW_W in game.js)
const MAP_HELP_BTN = { x: MAP_MENU_BTN.x, y: MAP_MENU_BTN.y + MAP_MENU_BTN.h + 10, w: MAP_MENU_BTN.w, h: MAP_MENU_BTN.h };
function backToMenu() { if (worldMap.travel) setRouteSeen(worldMap.travel.to + 1); worldMap.travel = null; game.state = 'title'; playShopTick(); }

// mouse: the menu button, or click a stop you've reached to play it (first click selects, second plays)
addEventListener('click', e => {
  if (e.target.id !== 'game' || game.state !== 'map') return;
  const r = e.target.getBoundingClientRect();
  const mx = (e.clientX - r.left) * VIEW_W / r.width, my = (e.clientY - r.top) * VIEW_H / r.height;
  const b = MAP_MENU_BTN;
  if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { backToMenu(); return; }
  if (worldMap.travel) return;
  getWorldPath().stops.forEach(([x, y], i) => {
    if (i >= reachedLevels() || Math.hypot(mx - x, my - y) > 22) return;
    if (worldMap.selected === i) playFromMap(i);
    else { worldMap.selected = i; playShopTick(); }
  });
});

function drawWorldMap() {
  ctx.drawImage(getTitleMap(), 0, 0, VIEW_W, VIEW_H);
  drawMapCritters();                    // whale, dolphins, shark and turtle (js/game.js)
  ctx.fillStyle = 'rgba(10,20,35,0.25)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = getWorldPath(), reached = reachedLevels();

  // where the guinea pig is (while travelling: somewhere between two stops)
  let d, facing = 1;
  if (worldMap.travel) {
    const k0 = Math.min(1, worldMap.travel.t / TRAVEL_TIME), k = k0 * k0 * (3 - 2 * k0);
    const a = w.stopAt[worldMap.travel.from], b = w.stopAt[worldMap.travel.to];
    d = a + (b - a) * k;
  } else d = w.stopAt[worldMap.selected];

  // the route: only the part travelled so far (a new bit appears behind the guinea pig as it goes)
  const shown = Math.max(w.stopAt[routeSeen() - 1], worldMap.travel ? d : 0);
  ctx.save();
  ctx.lineCap = 'round'; ctx.setLineDash([2, 9]); ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,110,90,0.95)'; ctx.lineDashOffset = -game.time * 18;
  strokeRouteUpTo(w, shown);
  ctx.restore();

  // the stops
  w.stops.forEach(([x, y], i) => {
    if (i >= reached || w.stopAt[i] > shown + 0.5) return;                      // not there yet: still hidden
    const done = isCompleted(i), open = i < reached, sel = i === worldMap.selected && !worldMap.travel;
    if (sel) {                                                                   // pulsing ring around the chosen one
      ctx.strokeStyle = 'rgba(255,224,102,' + (0.5 + 0.5 * Math.sin(game.time * 5)) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.stroke();
    }
    circle(x + 1.5, y + 2, 14, 'rgba(0,0,0,0.35)');
    circle(x, y, 14, done ? '#2e8b57' : open ? '#e8a33c' : '#6b7280');
    ctx.strokeStyle = '#fdf8ee'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke();
    if (done) {                                                                  // tick
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x - 1, y + 5); ctx.lineTo(x + 7, y - 5); ctx.stroke();
    } else if (open) {
      text('' + (i + 1), x, y + 1, 15, 'center', '#fff');
    } else {                                                                     // padlock
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 2, 4, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x - 5, y - 2, 10, 7);
    }
    const [, , lx, ly] = WORLD_STOPS[i];
    const name = LEVELS[i] ? tr(LEVELS[i].name) : '?';
    ctx.font = 'bold 13px system-ui, sans-serif';
    const tw = ctx.measureText(name).width + 14;
    ctx.fillStyle = 'rgba(20,24,36,0.7)'; fillRound(x + lx - tw / 2, y + ly - 10, tw, 20, 10);
    text(name, x + lx, y + ly, 13, 'center', open ? '#fdf8ee' : '#9ca3af');
  });

  // the guinea pig on the map (sails on a ship over the sea)
  const [px, py, dx] = worldPathAt(d);
  if (dx < 0) facing = -1;
  const atSea = worldMap.travel && SEA_TRIPS.includes(worldMap.travel.from);   // by ship, or on foot across the land
  const onTrain = worldMap.travel && TRAIN_TRIPS.includes(worldMap.travel.from);
  if (atSea) drawShip(px, py, facing);
  if (onTrain) drawMapTrain(px, py, facing);
  const hop = Math.abs(Math.sin(game.time * (worldMap.travel ? 9 : 4))) * (worldMap.travel ? 5 : 3);
  ctx.save();
  ctx.translate(px, py - (atSea ? 26 : onTrain ? 15 : 16) - hop);       // (on the train it rides on the roof)
  ctx.scale(facing * 1.1, 1.1);
  drawGuineaPig(worldMap.travel ? game.time * 20 : null, false);
  ctx.restore();

  // title and info panel
  text('THE WAY HOME TO PERU', VIEW_W / 2, 40, 34, 'center', '#ffe066');
  const sel = worldMap.selected, lv = LEVELS[sel];
  // the panel sits in the bottom right corner, over the open ocean, so it doesn't hide the route
  const panelW = 420, panelX = VIEW_W - panelW - 24, panelY = VIEW_H - 70, pcx = panelX + panelW / 2;
  ctx.fillStyle = 'rgba(20,24,36,0.82)'; fillRound(panelX, panelY, panelW, 46, 14);
  if (worldMap.travel) {
    text(tr('Travelling to {0}…', tr(LEVELS[worldMap.travel.to].name)), pcx, panelY + 23, 20, 'center', '#ffe066');
  } else {
    text(tr('Level {0}:  {1}', sel + 1, lv ? tr(lv.name) : '') + (isCompleted(sel) ? '   ✓' : ''), pcx, panelY + 23, 20, 'center', isCompleted(sel) ? '#a8e6b8' : '#ffe066');
  }

  // just unlocked an accessory: a note above the panel
  if (game.newAccessory && game.newAccessoryTime > 0) {
    ctx.globalAlpha = Math.min(1, game.newAccessoryTime);
    const msg = tr('🎁 New accessory: {0} – put it on at HOME', tr(game.newAccessory.name));
    ctx.font = 'bold 15px system-ui, Segoe UI, sans-serif';
    const mw = ctx.measureText(msg).width + 30;
    ctx.fillStyle = 'rgba(46,139,87,0.92)'; fillRound(VIEW_W - 24 - mw, panelY - 44, mw, 32, 16);
    text(msg, VIEW_W - 24 - mw / 2, panelY - 28, 15, 'center', '#fff');
    ctx.globalAlpha = 1;
  }

  // back to the menu button (top right)
  const mb = MAP_MENU_BTN;
  hudPill(mb.x, mb.y, mb.w, mb.h);
  const hr = mb.h / 2 - 6, hcx = mb.x + 6 + hr, hcy = mb.y + mb.h / 2;   // little house in a yellow circle (like the "?" of HELP)
  circle(hcx, hcy, hr, '#ffe066');
  ctx.fillStyle = '#2b2f3f';
  ctx.fillRect(hcx + 3, hcy - 8, 3, 5);                                  // chimney
  ctx.beginPath(); ctx.moveTo(hcx - 9, hcy - 1); ctx.lineTo(hcx, hcy - 9); ctx.lineTo(hcx + 9, hcy - 1); ctx.fill();   // roof
  ctx.fillRect(hcx - 6, hcy - 1.5, 12, 9);                               // walls
  ctx.fillStyle = '#ffe066'; ctx.fillRect(hcx - 1.8, hcy + 2.5, 3.6, 5); // door
  text('HOME', hcx + hr + 12, hcy + 1, 19, 'left', '#fdf8ee');

  // wallet
  ctx.font = 'bold 18px system-ui, Segoe UI, sans-serif';
  const wt = '' + save.grains, ww = ctx.measureText(wt).width + 52;
  hudPill(24, 22, ww, 32);
  drawGrain(42, 38, 0.4, 1);
  text(wt, 56, 38, 18, 'left', '#ffe066');
}
