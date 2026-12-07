'use strict';
// =====================================================================
//  mapdetail.js – the details on the kids' map of the journey:
//  rivers, lakes, deserts, mountains, forests, more buildings and
//  animals, and a few more sea creatures that move.
//  Everything is placed by [longitude, latitude], like the stops.
//  Used by getTitleMap() and drawMapCritters() in js/game.js.
// =====================================================================

// ---- terrain --------------------------------------------------------

const MAP_RIVERS = [
  [[-95, 47.5], [-93.5, 44], [-91, 40], [-89.5, 36], [-91, 32], [-90, 29.5]],          // Mississippi
  [[-111, 47], [-104, 47.5], [-98, 44], [-95.5, 40], [-91, 38.8]],                      // Missouri
  [[-79, 43.6], [-75.5, 45], [-71.5, 46.8], [-67, 49.2]],                               // St. Lawrence
  [[-106.5, 35], [-104.5, 30], [-101, 29.5], [-97.2, 25.9]],                            // Rio Grande
  [[-67.5, 3.5], [-66, 6.5], [-63, 8], [-61, 8.6]],                                     // Orinoco
  [[-52, -16], [-53.5, -20], [-56, -25], [-58.5, -30], [-58.4, -33]],                   // Paraná
  [[-46, -19], [-44, -15], [-41, -10], [-37.5, -10.6]],                                 // São Francisco
  [[-10, 11], [-6, 14.5], [-3, 16.5], [1, 16], [4.5, 12], [6, 7.5], [6.2, 4.5]],        // Niger
  [[29, 0], [25, 1.5], [21, 2.5], [17.5, 1], [15.5, -3], [13, -5.8]],                   // Congo
  [[9, 48.2], [13, 48.5], [17, 48], [19, 46.5], [22, 44.3], [26, 43.8], [30, 45]],      // Danube
];

const MAP_LAKES = [   // [lon, lat, width, height, tilt] in pixels
  [-88, 47.6, 13, 4, 0.05], [-87, 43.6, 3.5, 9, 0.1], [-82.3, 44.8, 6, 5.5, 0.4],       // Great Lakes
  [-81, 42.2, 9, 2.6, -0.35], [-77.8, 43.6, 7, 2.6, -0.1],
  [-85.5, 11.6, 4, 2.5, -0.5],                                                          // Lake Nicaragua
  [14, 13, 5, 4, 0],                                                                    // Lake Chad
];

const MAP_DESERTS = [
  [[-13, 27], [-8, 29.5], [0, 30.5], [10, 31], [28, 29], [31, 22], [31, 17], [15, 15.5], [0, 15.5], [-12, 17.5], [-16, 21]],   // Sahara
  [[-114, 34], [-108, 35], [-104, 32], [-103, 28], [-107, 26], [-112, 28]],              // Sonoran desert
  [[-71.2, -18], [-69.3, -18], [-69.6, -27], [-71, -27]],                               // Atacama
  [[15, -18], [21, -18], [25, -24], [23, -31], [16, -29]],                              // Kalahari
];

// mountain chains: [list of [lon, lat]], size, snow on top?
const MAP_MOUNTAINS = [
  [[[-111, 62], [-110, 58], [-109, 54], [-108, 50], [-107, 46], [-106, 42], [-106, 38], [-107, 34]], 9, true],   // Rockies
  [[[-85, 34], [-83, 35.5], [-81, 37], [-79, 38.5], [-77.5, 40]], 6, false],            // Appalachians
  [[[-107, 28], [-105, 25], [-103, 22], [-100.5, 19.2]], 6, false],                     // Sierra Madre
  [[[8, 46], [10.3, 46.6], [12.6, 46.9], [15, 47]], 7, true],                           // Alps
  [[[-1.5, 42.8], [1.5, 42.6]], 5, true],                                               // Pyrenees
  [[[-8, 31], [-5, 32.3], [-2, 33.4], [2, 34.6]], 6, false],                            // Atlas
  [[[7, 61], [10, 62.6], [13, 64.6], [16, 66.6]], 6, true],                             // Scandinavian mountains
  [[[-62, 5], [-58.5, 4]], 4, false],                                                   // Guiana highlands
  [[[-45.5, -18.5], [-42.5, -16]], 4, false],                                           // Brazilian highlands
];

// forests: [lon from, lon to, lat from, lat to, how many trees, kind]
const MAP_FORESTS = [
  [-110, -60, 49, 62, 46, 'pine'],          // Canada
  [-95, -72, 33, 46, 24, 'tree'],           // eastern USA
  [-92, -78, 8, 18, 8, 'jungle'],           // Central America
  [-71, -46, -14, 6, 60, 'jungle'],         // Amazon rainforest (stops before the Andes)
  [-55, -45, -28, -20, 6, 'tree'],          // southern Brazil
  [9, 30, -7, 4, 24, 'jungle'],             // Congo rainforest
  [-14, 30, 7, 14, 11, 'acacia'],           // savanna north of the jungle
  [14, 30, -22, -9, 9, 'acacia'],           // savanna in the south
  [-4, 30, 44, 62, 30, 'mixed'],            // European forests
];

// where the pictures are, so trees don't grow over them
const MAP_PICTURE_SPOTS = [
  [-74, 40.7], [-85, 52], [-99, 40], [-80.6, 28.5], [-89, 19], [-79, 21.5], [-55, -3], [-45, -8],
  [-3, 23], [2, 25.5], [-2, 11], [14, 2], [-97, 62], [-86, 66], [-105, 47], [-69, 44], [-89, 31],
  [-108, 31], [-104, 28], [-73, 23], [12.5, 41.9], [-7.5, 43], [-43, -23], [18, -6], [24, -14],
  [-52, -17], [-63, -24],
];

function mapPathOf(poly) {
  const p = new Path2D();
  poly.forEach(([lon, lat], i) => { const [x, y] = mapXY(lon, lat); if (i) p.lineTo(x, y); else p.moveTo(x, y); });
  p.closePath();
  return p;
}

// smooth line through the points
function mapStrokeSmooth(g, pts) {
  const xy = pts.map(([lon, lat]) => mapXY(lon, lat));
  g.beginPath(); g.moveTo(xy[0][0], xy[0][1]);
  for (let i = 1; i < xy.length - 1; i++) {
    const mx = (xy[i][0] + xy[i + 1][0]) / 2, my = (xy[i][1] + xy[i + 1][1]) / 2;
    g.quadraticCurveTo(xy[i][0], xy[i][1], mx, my);
  }
  const last = xy[xy.length - 1]; g.lineTo(last[0], last[1]);
  g.stroke();
}

function mapMountain(g, x, y, s, snow) {
  g.fillStyle = '#c4a56a';                                                      // sunny side
  g.beginPath(); g.moveTo(x - s, y + s * 0.6); g.lineTo(x, y - s); g.lineTo(x + s, y + s * 0.6); g.fill();
  g.fillStyle = '#9c814e';                                                      // shady side
  g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y + s * 0.6); g.lineTo(x + s * 0.15, y + s * 0.6); g.fill();
  if (snow) {
    g.fillStyle = '#fbfaf6';
    g.beginPath(); g.moveTo(x - s * 0.38, y - s * 0.24); g.lineTo(x, y - s); g.lineTo(x + s * 0.38, y - s * 0.24);
    g.lineTo(x + s * 0.12, y - s * 0.36); g.lineTo(x - s * 0.1, y - s * 0.2); g.fill();
  }
}

function mapTree(g, x, y, kind, r) {
  if (kind === 'mixed') kind = r < 0.5 ? 'pine' : 'tree';
  if (kind === 'pine') {
    g.fillStyle = '#6b4a2a'; g.fillRect(x - 0.8, y - 2, 1.6, 2);
    g.fillStyle = '#2f6b45';
    g.beginPath(); g.moveTo(x - 4.5, y - 2); g.lineTo(x, y - 10); g.lineTo(x + 4.5, y - 2); g.fill();
    g.beginPath(); g.moveTo(x - 3.5, y - 6); g.lineTo(x, y - 13); g.lineTo(x + 3.5, y - 6); g.fill();
  } else if (kind === 'tree') {
    g.fillStyle = '#6b4a2a'; g.fillRect(x - 0.9, y - 3, 1.8, 3);
    g.fillStyle = '#5a9a46'; g.beginPath(); g.arc(x, y - 6, 4.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(x - 1.4, y - 7.4, 1.6, 0, Math.PI * 2); g.fill();
  } else if (kind === 'jungle') {
    g.fillStyle = '#2e7a3a';
    g.beginPath(); g.arc(x - 2.5, y - 4, 3.6, 0, Math.PI * 2); g.arc(x + 2.5, y - 4, 3.6, 0, Math.PI * 2); g.arc(x, y - 7, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#43a04f'; g.beginPath(); g.arc(x - 1, y - 8, 1.8, 0, Math.PI * 2); g.fill();
  } else if (kind === 'acacia') {
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 6); g.moveTo(x, y - 4); g.lineTo(x + 3, y - 7); g.stroke();
    g.fillStyle = '#7d9b3c'; g.beginPath(); g.ellipse(x + 0.5, y - 8, 7, 2.4, 0, 0, Math.PI * 2); g.fill();
  }
}

// rivers, lakes, deserts, mountains and forests – drawn once into the map picture
function drawMapTerrain(g) {
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  const land = MAP_LAND.map(mapPathOf);
  const onLand = (x, y) => land.some(p => g.isPointInPath(p, x, y));
  const deserts = MAP_DESERTS.map(mapPathOf);
  const inDesert = (x, y) => deserts.some(p => g.isPointInPath(p, x, y));

  // Greenland is covered in ice
  const greenland = MAP_LAND.findIndex(poly => poly[0][0] === -44 && poly[0][1] === 60);
  if (greenland >= 0) {
    g.fillStyle = '#f4f8fb'; g.fill(land[greenland]);
    g.strokeStyle = '#a88a52'; g.lineWidth = 1.5; g.stroke(land[greenland]);
  }

  // deserts: sandy patches with little dunes
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  deserts.forEach((p, i) => {
    g.save(); g.clip(land.reduce((all, lp) => { all.addPath(lp); return all; }, new Path2D()));
    g.fillStyle = 'rgba(244,214,140,0.85)'; g.fill(p);
    g.restore();
    const [x0, y0] = mapXY(Math.min(...MAP_DESERTS[i].map(q => q[0])), Math.max(...MAP_DESERTS[i].map(q => q[1])));
    const [x1, y1] = mapXY(Math.max(...MAP_DESERTS[i].map(q => q[0])), Math.min(...MAP_DESERTS[i].map(q => q[1])));
    g.strokeStyle = '#d4ad5f'; g.lineWidth = 1.4;
    for (let n = 0; n < (x1 - x0) * (y1 - y0) / 260; n++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0);
      if (!g.isPointInPath(p, x, y) || !onLand(x, y)) continue;
      g.beginPath(); g.moveTo(x - 6, y); g.quadraticCurveTo(x - 1, y - 4, x + 5, y); g.stroke();
    }
  });

  // rivers and lakes
  g.strokeStyle = '#5a9bc4'; g.lineWidth = 2;
  for (const r of MAP_RIVERS) mapStrokeSmooth(g, r);
  for (const [lon, lat, w, h, a] of MAP_LAKES) {
    const [x, y] = mapXY(lon, lat);
    g.fillStyle = '#5a9bc4'; g.beginPath(); g.ellipse(x, y, w, h, a, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.stroke();
  }

  // forests (trees further down are drawn later, so they stand in front)
  const spots = MAP_PICTURE_SPOTS.map(([lon, lat]) => mapXY(lon, lat));
  const labels = [[-88, 46], [-58, -12], [10, 12], [19, 57]].map(([lon, lat]) => mapXY(lon, lat));   // continent names
  const trees = [];
  seed = 12345;
  for (const [lo0, lo1, la0, la1, count, kind] of MAP_FORESTS) {
    let placed = 0;
    for (let tries = 0; tries < count * 12 && placed < count; tries++) {
      const [x, y] = mapXY(lo0 + rnd() * (lo1 - lo0), la0 + rnd() * (la1 - la0));
      if (!onLand(x, y) || inDesert(x, y)) continue;
      if (spots.some(([sx, sy]) => Math.abs(sx - x) < 26 && y > sy - 40 && y < sy + 14)) continue;   // keep pictures free
      if (labels.some(([lx, ly]) => Math.abs(lx - x) < 62 && y > ly - 6 && y < ly + 22)) continue;     // keep names readable
      if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 10)) continue;
      trees.push({ x, y, kind, r: rnd() }); placed++;
    }
  }
  trees.sort((a, b) => a.y - b.y).forEach(t => mapTree(g, t.x, t.y, t.kind, t.r));

  // mountains
  for (const [chain, size, snow] of MAP_MOUNTAINS) {
    chain.forEach(([lon, lat], i) => {
      const [x, y] = mapXY(lon, lat);
      mapMountain(g, x, y, size * (i % 2 ? 0.85 : 1), snow);
    });
  }
  g.restore();
}

// ---- more buildings and animals (drawn once, like drawMapLandmarks) ----

function mapPlace(g, lon, lat, draw) {
  const [x, y] = mapXY(lon, lat);
  g.save(); g.translate(x, y); g.scale(MAP_PICTURE_SIZE, MAP_PICTURE_SIZE);
  g.lineCap = 'round'; g.lineJoin = 'round';
  draw(g);
  g.restore();
}

function drawMapExtras(g) {
  // polar bear on an ice floe – the far north of Canada
  mapPlace(g, -97, 62, g => {
    g.fillStyle = '#e4f1f7'; g.beginPath(); g.ellipse(0, 0, 14, 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fbfaf5';
    g.beginPath(); g.ellipse(0, -6, 9, 5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(8, -8, 4, 3.4, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(-7, -3, 3, 3); g.fillRect(-1, -3, 3, 3); g.fillRect(4, -3, 3, 3);
    g.beginPath(); g.arc(6.5, -11, 1.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1f1f24'; g.beginPath(); g.arc(11.6, -8, 1, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(9, -9, 0.6, 0, Math.PI * 2); g.fill();
  });

  // igloo
  mapPlace(g, -86, 66, g => {
    g.fillStyle = '#f4f8fb'; g.beginPath(); g.arc(0, 0, 9, Math.PI, 0); g.fill();
    g.strokeStyle = '#b9d2e0'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(-8.5, -3); g.lineTo(8.5, -3); g.moveTo(-6.5, -6); g.lineTo(6.5, -6);
    g.moveTo(-3, 0); g.lineTo(-3, -3); g.moveTo(4, -3); g.lineTo(4, -6); g.moveTo(0, -6); g.lineTo(0, -9); g.stroke();
    g.fillStyle = '#3a4a5a'; g.beginPath(); g.arc(5, 0, 3, Math.PI, 0); g.fill();
  });

  // brown bear – the Rocky Mountains
  mapPlace(g, -105, 47, g => {
    g.fillStyle = '#6b4226';
    g.beginPath(); g.ellipse(0, -7, 9, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(-3, -11, 4, 0, Math.PI * 2); g.fill();                  // shoulder hump
    g.beginPath(); g.arc(8, -9, 4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(6.5, -12.5, 1.5, 0, Math.PI * 2); g.fill();
    g.fillRect(-7, -3, 3, 3); g.fillRect(-1, -3, 3, 3); g.fillRect(4, -3, 3, 3);
    g.fillStyle = '#c9a07a'; g.beginPath(); g.ellipse(11, -8.5, 2, 1.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1f1f24'; g.beginPath(); g.arc(12.6, -9, 0.8, 0, Math.PI * 2); g.fill();
  });

  // lighthouse – the coast of Maine
  mapPlace(g, -69, 44, g => {
    g.fillStyle = 'rgba(255,240,150,0.35)';                                    // light beam
    g.beginPath(); g.moveTo(0, -22); g.lineTo(16, -28); g.lineTo(16, -17); g.fill();
    g.fillStyle = '#fdfbf6';
    g.beginPath(); g.moveTo(-4, 0); g.lineTo(-2.5, -19); g.lineTo(2.5, -19); g.lineTo(4, 0); g.fill();
    g.fillStyle = '#d7263d'; g.fillRect(-3.6, -6, 7.2, 3); g.fillRect(-3, -13, 6, 3);
    g.fillStyle = '#ffe066'; g.fillRect(-2.2, -23, 4.4, 4);
    g.fillStyle = '#d7263d'; g.beginPath(); g.moveTo(-3.5, -23); g.lineTo(0, -27); g.lineTo(3.5, -23); g.fill();
  });

  // alligator – the swamps of the Mississippi
  mapPlace(g, -89, 31, g => {
    g.fillStyle = '#4f7d3c';
    g.beginPath(); g.ellipse(0, -3, 9, 2.6, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(8, -4.5); g.lineTo(16, -3.5); g.lineTo(16, -2.2); g.lineTo(8, -1.5); g.fill();    // snout
    g.beginPath(); g.moveTo(-8, -4); g.lineTo(-17, -2); g.lineTo(-8, -1.5); g.fill();                       // tail
    g.fillRect(-5, -1.5, 2, 2); g.fillRect(4, -1.5, 2, 2);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(8, -5.4, 1.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1f1f24'; g.beginPath(); g.arc(8.2, -5.4, 0.5, 0, Math.PI * 2); g.fill();
  });

  // cacti – the Sonoran desert
  const cactus = s => g => {
    g.scale(s, s);
    g.strokeStyle = '#4f8f3f'; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -16);
    g.moveTo(0, -7); g.lineTo(-4, -7); g.lineTo(-4, -12);
    g.moveTo(0, -9); g.lineTo(4, -9); g.lineTo(4, -14); g.stroke();
  };
  mapPlace(g, -108, 31, cactus(1));
  mapPlace(g, -104, 28, cactus(0.75));

  // flamingos – the Bahamas
  mapPlace(g, -73, 23, g => {
    for (const [dx, s] of [[-4, 1], [4, 0.85]]) {
      g.save(); g.translate(dx, 0); g.scale(s, s);
      g.strokeStyle = '#e07a9a'; g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -8); g.moveTo(1, 0); g.lineTo(1.5, -5); g.lineTo(0.5, -8); g.stroke();   // legs
      g.fillStyle = '#f48fb1'; g.beginPath(); g.ellipse(0, -10, 4, 2.4, -0.2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f48fb1'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(3, -11); g.bezierCurveTo(6, -13, 2, -16, 4, -19); g.stroke();                             // S neck
      g.fillStyle = '#f48fb1'; g.beginPath(); g.arc(4.5, -19, 1.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2b2b2b'; g.beginPath(); g.moveTo(5.5, -19); g.lineTo(7, -17.5); g.lineTo(5, -18); g.fill();
      g.restore();
    }
  });

  // the Colosseum – Rome
  mapPlace(g, 12.5, 41.9, g => {
    g.fillStyle = '#d9b98a'; g.beginPath(); g.ellipse(0, -7, 12, 8, 0, Math.PI, 0); g.fill(); g.fillRect(-12, -7, 24, 7);
    g.fillStyle = '#c29a62'; g.fillRect(-12, -11, 6, 4);                          // the broken side is lower
    g.fillStyle = '#8a6a3a';
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
      g.beginPath(); g.arc(-9 + i * 3.6, -1 - row * 5, 1.1, Math.PI, 0); g.lineTo(-7.9 + i * 3.6, 0.5 - row * 5); g.lineTo(-10.1 + i * 3.6, 0.5 - row * 5); g.fill();
    }
  });

  // castle – Spain
  mapPlace(g, -7.5, 43, g => {                                    // (north of the Gibraltar stop)
    g.fillStyle = '#a7a39a';
    g.fillRect(-10, -10, 20, 10);
    g.fillRect(-12, -16, 6, 16); g.fillRect(6, -16, 6, 16); g.fillRect(-3, -20, 6, 10);
    for (const tx of [-12, -9, 6, 9, -3, 0]) g.fillRect(tx, tx === -3 || tx === 0 ? -22 : -18, 2.5, 2.5);   // battlements
    g.fillStyle = '#5b3a1e'; g.beginPath(); g.arc(0, -3, 2.6, Math.PI, 0); g.fillRect(-2.6, -3, 5.2, 3); g.fill();
    g.strokeStyle = '#5b3a1e'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -22); g.lineTo(0, -28); g.stroke();
    g.fillStyle = '#d7263d'; g.beginPath(); g.moveTo(0, -28); g.lineTo(5, -26.5); g.lineTo(0, -25); g.fill();
  });

  // Christ the Redeemer on his hill – Rio de Janeiro
  mapPlace(g, -43, -23, g => {
    g.fillStyle = '#4f8f3f'; g.beginPath(); g.ellipse(0, 0, 12, 7, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#e8e4da';
    g.fillRect(-1.6, -19, 3.2, 13);
    g.fillRect(-9, -17, 18, 2.2);                                                 // open arms
    g.beginPath(); g.arc(0, -21, 2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-2.6, -6); g.lineTo(-1.6, -15); g.lineTo(1.6, -15); g.lineTo(2.6, -6); g.fill();
  });

  // lion – the African savanna
  mapPlace(g, 18, -6, g => {
    g.fillStyle = '#d9a650';
    g.beginPath(); g.ellipse(0, -6, 9, 4.5, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(-7, -3, 2.4, 4); g.fillRect(-3, -3, 2.4, 4); g.fillRect(3, -3, 2.4, 4); g.fillRect(6.5, -3, 2.4, 4);
    g.strokeStyle = '#d9a650'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-8, -7); g.quadraticCurveTo(-13, -10, -12, -4); g.stroke();
    g.fillStyle = '#8a5a2b'; g.beginPath(); g.arc(-12, -4, 1.4, 0, Math.PI * 2); g.fill();          // tail tuft
    g.fillStyle = '#9a5a22'; g.beginPath(); g.arc(9, -9, 5.5, 0, Math.PI * 2); g.fill();             // mane
    g.fillStyle = '#e8b660'; g.beginPath(); g.arc(9.6, -8.6, 3.4, 0, Math.PI * 2); g.fill();         // face
    g.fillStyle = '#1f1f24'; g.beginPath(); g.arc(11, -9.5, 0.6, 0, Math.PI * 2); g.arc(12.2, -7.8, 0.7, 0, Math.PI * 2); g.fill();
  });

  // zebra
  mapPlace(g, 24, -14, g => {
    g.fillStyle = '#fbfaf5';
    g.beginPath(); g.ellipse(0, -7, 8, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(-6, -4, 2, 5); g.fillRect(-2, -4, 2, 5); g.fillRect(3, -4, 2, 5); g.fillRect(6, -4, 2, 5);
    g.beginPath(); g.moveTo(5, -9); g.lineTo(9, -15); g.lineTo(12, -14); g.lineTo(8, -7); g.fill();
    g.beginPath(); g.ellipse(11.5, -14, 3, 1.8, 0.4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1f1f24'; g.lineWidth = 1.2;
    for (let i = -5; i <= 5; i += 2.5) { g.beginPath(); g.moveTo(i, -10.5); g.lineTo(i + 1, -4); g.stroke(); }
    g.beginPath(); g.moveTo(7, -11); g.lineTo(9.5, -10); g.moveTo(8.2, -13); g.lineTo(10.5, -12); g.stroke();
    g.beginPath(); g.moveTo(5.5, -9.5); g.lineTo(9, -15.5); g.stroke();       // mane
  });

  // jaguar – the forests of Brazil
  mapPlace(g, -52, -17, g => {
    g.fillStyle = '#e0a83a';
    g.beginPath(); g.ellipse(0, -5, 9, 3.6, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(9, -7, 3.2, 0, Math.PI * 2); g.fill();
    g.fillRect(-7, -3, 2, 4); g.fillRect(-3, -3, 2, 4); g.fillRect(3, -3, 2, 4); g.fillRect(6, -3, 2, 4);
    g.strokeStyle = '#e0a83a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, -6); g.quadraticCurveTo(-14, -7, -14, -12); g.stroke();
    g.fillStyle = '#5a3a1a';
    for (const [sx, sy] of [[-5, -6], [-2, -4], [1, -6.5], [4, -4.5], [-6.5, -3.8], [6, -7]]) { g.beginPath(); g.arc(sx, sy, 0.9, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.arc(10.5, -7.6, 0.6, 0, Math.PI * 2); g.fill();
  });

  // llama – Argentina, just past the Andes
  mapPlace(g, -63, -24, g => {
    g.fillStyle = '#f1e6d0';
    g.beginPath(); g.ellipse(0, -7, 7, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(-5, -4, 2, 5); g.fillRect(-1.5, -4, 2, 5); g.fillRect(2.5, -4, 2, 5); g.fillRect(5, -4, 2, 5);
    g.fillRect(4, -19, 3.6, 12);                                                  // long neck
    g.beginPath(); g.ellipse(7, -19.5, 3.2, 2, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(4.2, -24, 1.3, 4); g.fillRect(6, -24, 1.3, 4);                     // ears
    g.fillStyle = '#1f1f24'; g.beginPath(); g.arc(7, -20, 0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d7263d'; g.fillRect(-6, -9, 12, 2);                           // colourful blanket
    g.fillStyle = '#ffe066'; g.fillRect(-6, -7, 12, 1);
  });
}

// ---- sea creatures that move (drawn every frame) ----------------------

function drawMapSeaLife() {
  const t = game.time, s = MAP_PICTURE_SIZE;
  const place = (lon, lat, draw) => {
    const [x, y] = mapXY(lon, lat);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    draw(); ctx.restore();
  };

  // little sailing boat drifting back and forth
  place(-66, 31, () => {
    ctx.translate(Math.sin(t * 0.3) * 8, Math.sin(t * 2) * 0.8);
    ctx.rotate(Math.sin(t * 1.7) * 0.06);
    ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.lineTo(5, 3.5); ctx.lineTo(-5, 3.5); ctx.fill();
    ctx.fillStyle = '#4a3020'; ctx.fillRect(-0.5, -14, 1, 14);
    ctx.fillStyle = '#fdf8ee'; ctx.beginPath(); ctx.moveTo(0.5, -13); ctx.lineTo(0.5, -1.5); ctx.lineTo(8, -1.5); ctx.fill();
    ctx.fillStyle = '#5a9bc4'; ctx.beginPath(); ctx.moveTo(-0.5, -11); ctx.lineTo(-0.5, -1.5); ctx.lineTo(-6, -1.5); ctx.fill();
  });

  // friendly sea serpent swimming in the South Atlantic
  place(-15, -8, () => {
    const humps = 3;
    ctx.fillStyle = '#3fae8c';
    for (let i = 0; i < humps; i++) {
      const hx = -12 + i * 8, hh = 4 + Math.sin(t * 3 - i) * 1.5;
      ctx.beginPath(); ctx.ellipse(hx, 0, 3.5, hh, 0, Math.PI, 0); ctx.fill();
    }
    const hy = -6 + Math.sin(t * 3 + 1) * 1.2;                                   // head
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(11, hy, 15, hy - 2); ctx.lineTo(19, hy - 1); ctx.lineTo(15, hy + 2); ctx.quadraticCurveTo(13, 0, 13, 0); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(14, hy - 3); ctx.lineTo(15, hy - 6); ctx.lineTo(16.5, hy - 2.6); ctx.fill();   // little horn
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(16, hy - 1, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f1f24'; ctx.beginPath(); ctx.arc(16.3, hy - 1, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-18, 0.5); ctx.lineTo(18, 0.5); ctx.stroke();
  });

  // octopus waving its arms in the Pacific
  place(-88, -12, () => {
    ctx.translate(0, Math.sin(t * 1.5) * 1);
    ctx.strokeStyle = '#c0607a'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const ax = -5 + i * 2, w = Math.sin(t * 3 + i) * 2.5;
      ctx.beginPath(); ctx.moveTo(ax, -2); ctx.quadraticCurveTo(ax + w, 3, ax - w * 0.6 + (i - 2.5), 7); ctx.stroke();
    }
    ctx.fillStyle = '#d9738f'; ctx.beginPath(); ctx.ellipse(0, -6, 6, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-2, -5, 1.4, 0, Math.PI * 2); ctx.arc(2, -5, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f1f24'; ctx.beginPath(); ctx.arc(-2, -4.8, 0.6, 0, Math.PI * 2); ctx.arc(2, -4.8, 0.6, 0, Math.PI * 2); ctx.fill();
  });

  // a school of little fish
  place(-100, 12, () => {
    for (let i = 0; i < 5; i++) {
      const fx = ((t * 6 + i * 7) % 36) - 18, fy = Math.sin(t * 2 + i * 1.3) * 2 + (i % 3) * 4 - 4;
      ctx.fillStyle = i % 2 ? '#f2c14e' : '#f08a4b';
      ctx.beginPath(); ctx.ellipse(fx, fy, 2.6, 1.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(fx - 2, fy); ctx.lineTo(fx - 4, fy - 1.4); ctx.lineTo(fx - 4, fy + 1.4); ctx.fill();
    }
  });
}
