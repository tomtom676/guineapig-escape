'use strict';
// =====================================================================
//  level.js – map loading, tiles and collisions
// =====================================================================

const TILE = 32;          // size of one tile in pixels
const LEVELS = [];        // maps from the maps/ folder register themselves here
const PLATFORM_THICKNESS = 10;   // how thick a platform (-) is, matches how it's drawn

// Called from the files in maps/: LEVEL("Name", `...map...`, "theme");
// theme is optional: "outdoor" (default) or "house"
function LEVEL(name, text, theme) {
  LEVELS.push({ name: name, text: text, theme: theme });
}

// Pulls the map out of a file's contents. Works for a .js file from maps/
// (the text between backticks) as well as a plain .txt file.
function definitionFromFile(fileName, fileText) {
  const map = fileText.match(/`([\s\S]*?)`/);
  const name = fileText.match(/LEVEL\(\s*["']([^"']*)["']/);
  const theme = fileText.match(/`\s*,\s*["'](\w+)["']\s*\)/);
  return {
    name: name ? name[1] : fileName,
    text: map ? map[1] : fileText,
    theme: theme ? theme[1] : undefined,
  };
}

// Furniture letters. Sofa, chair and bookcase are solid like '#',
// table tops and cat tree platforms work like a platform '-'.
// Touching letters of the same kind form one piece, drawn as a whole.
const FURNITURE = { S: 'sofa', H: 'chair', B: 'bookcase', T: 'table', C: 'cattree', U: 'suitcase',
  // things in the London street (all solid – you can stand on them)
  Z: 'taxi', X: 'phonebox', W: 'bus', Y: 'bin', Q: 'postbox' };

// Turns a text map into a level object.
function parseLevel(def) {
  let lines = def.text.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, ''));
  while (lines.length && lines[0] === '') lines.shift();
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  if (lines.length === 0) lines = ['P'];

  const h = lines.length;
  const w = Math.max(...lines.map(l => l.length));
  const level = {
    name: def.name, w: w, h: h,
    theme: def.theme || 'outdoor',
    grid: [], coins: [], enemies: [],
    start: null, goal: null,
    key: null,   // if the level has a key, the goal stays locked until it's picked up
    deco: [],        // true = this tile is part of furniture (don't draw it as a plain tile)
    furniture: [],   // pieces of furniture: { kind, x, y, w, h, floorY }
    cage: null,      // starting cage (house levels)
    cat: null,       // sleeping cat on the highest cat tree (wakes up when touched)
    birds: [], drops: [], splats: [],   // pigeons flying overhead (F) and their droppings (js/birds.js)
  };

  const roadMarks = [];
  for (let ty = 0; ty < h; ty++) {
    const row = [], decoRow = [];
    for (let tx = 0; tx < w; tx++) {
      const ch = lines[ty][tx] || '.';
      let tile = '.';
      // some places have their own extra letters (js/gibraltar.js, js/sahara.js): the theme's mark()
      // reads them and says which tile goes there – it can also change rows above that are already read
      const theme = typeof THEMES !== 'undefined' && THEMES[def.theme];
      if (theme && theme.letters && theme.letters.includes(ch)) {
        decoRow.push(false);
        row.push(theme.mark(level, ch, tx, ty, lines) || '.');
        continue;
      }
      decoRow.push(!!FURNITURE[ch]);
      switch (ch) {
        case '#': tile = '#'; break;
        case '-': tile = '-'; break;
        case '^': tile = '^'; break;
        case 'S': case 'H': case 'B': case 'U': tile = '#'; break;   // solid furniture (U = suitcases)
        case 'Z': case 'X': case 'W': case 'Y': case 'Q': tile = '#'; break;   // taxi, phone box, bus, bin, post box
        case 'T': case 'C': tile = '-'; break;             // table top / cat tree = platform
        case 'o':
          level.coins.push({ x: tx * TILE + 8, y: ty * TILE + 8, w: 16, h: 16, taken: false });
          break;
        case 'E': {
          const e = createEnemy(tx, ty);
          // some places have bigger enemies (e.g. the pigeons in London): grow from the feet up
          const k = (typeof THEMES !== 'undefined' && THEMES[def.theme] && THEMES[def.theme].enemySize) || 1;
          if (k !== 1) { const cx = e.x + e.w / 2, by = e.y + e.h; e.w *= k; e.h *= k; e.x = cx - e.w / 2; e.y = by - e.h; }
          level.enemies.push(e);
        }
          // a vacuum placed in a row of thumbtacks keeps the thumbtacks under it
          if (lines[ty][tx - 1] === '^' && lines[ty][tx + 1] === '^') tile = '^';
          break;
        case '*':
          // the accessory hidden in this level (which one: js/accessories.js, by the level's number)
          level.accItem = { x: tx * TILE - 6, y: ty * TILE - 8, w: TILE + 12, h: TILE + 16, taken: false };   // (a bit bigger than a tile: the bubble is big)
          break;
        case 'P':
          level.start = { tx: tx, ty: ty };
          break;
        case 'G':
          // the flag is 2 tiles tall and stands on the bottom of the G tile
          level.goal = { x: tx * TILE + 4, y: ty * TILE - TILE, w: TILE - 8, h: TILE * 2 };
          break;
        case 'D':
          // front door standing on this tile; the goal is the cat flap at its bottom
          level.goal = { x: tx * TILE + TILE / 2 - 22, y: (ty + 1) * TILE - 40, w: 44, h: 40, door: true };
          break;
        case 'K':
          level.key = { x: tx * TILE + 2, y: ty * TILE + 4, w: TILE - 4, h: TILE - 8, taken: false };
          break;
        case 'M':
          // a side street between the houses with a zebra crossing; cars come out of it (js/traffic.js)
          roadMarks.push({ tx, ty });
          break;
        case 'F':
          // a pigeon flying back and forth up here, dropping poo when the guinea pig comes near
          level.birds.push(createBird(tx, ty));
          break;
        case 'A':
          // the front door of the house the guinea pig has just escaped from (only for looks)
          level.houseDoor = { x: tx * TILE + TILE / 2, floor: (ty + 1) * TILE };
          break;
        case 'R':
          // the door of the Euro Express train standing at the platform = the goal
          level.goal = { x: tx * TILE - 6, y: (ty + 1) * TILE - 64, w: 44, h: 64, train: true };
          break;
        // other characters (., space, unknown) = empty
      }
      row.push(tile);
    }
    level.grid.push(row);
    level.deco.push(decoRow);
  }

  if (roadMarks.length && typeof setupRoad === 'function') setupRoad(level, roadMarks);   // side streets with cars (js/traffic.js)
  const theme = typeof THEMES !== 'undefined' && THEMES[level.theme];
  if (theme && theme.setup) theme.setup(level);                                            // e.g. cable cars (js/gibraltar.js)

  // group touching furniture letters of the same kind into whole pieces
  const seen = new Set();
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const ch = lines[ty][tx];
      if (!FURNITURE[ch] || seen.has(tx + ',' + ty)) continue;
      if (theme && theme.letters && theme.letters.includes(ch)) continue;   // (this place uses the letter for its own thing – e.g. Z = zip line in the Andes)
      let x0 = tx, x1 = tx, y0 = ty, y1 = ty;
      const stack = [[tx, ty]];
      seen.add(tx + ',' + ty);
      while (stack.length) {
        const [cx, cy] = stack.pop();
        x0 = Math.min(x0, cx); x1 = Math.max(x1, cx);
        y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (lines[ny] && lines[ny][nx] === ch && !seen.has(nx + ',' + ny)) {
            seen.add(nx + ',' + ny);
            stack.push([nx, ny]);
          }
        }
      }
      // where the floor is below the middle of this piece (for table legs, cat tree posts)
      const mid = Math.floor((x0 + x1) / 2);
      let fy = y1 + 1;
      while (fy < h && level.grid[fy][mid] !== '#') fy++;
      level.furniture.push({
        kind: FURNITURE[ch],
        x: x0 * TILE, y: y0 * TILE, w: (x1 - x0 + 1) * TILE, h: (y1 - y0 + 1) * TILE,
        floorY: fy * TILE,
      });
    }
  }

  // the highest cat tree platform gets a sleeping cat
  const trees = level.furniture.filter(f => f.kind === 'cattree');
  if (trees.length) {
    const top = trees.reduce((a, b) => (b.y < a.y ? b : a));
    top.top = true;
    level.cat = createCat(top);
  }

  if (!level.start) {
    console.warn('Map "' + def.name + '" has no player start (P). Using the top-left corner.');
    level.start = { tx: 1, ty: 0 };
  }

  // in the house, the guinea pig starts in its cage (just decoration, the door is open)
  if (level.theme === 'house') {
    const bottom = (level.start.ty + 1) * TILE;
    level.cage = { x: Math.max(4, (level.start.tx - 2) * TILE + 8), y: bottom - 84, w: 144, h: 84 };
  }
  return level;
}

// Tile at a coordinate. Outside the map: walls on the sides, empty above and below.
function tileAt(level, tx, ty) {
  if (tx < 0 || tx >= level.w) return '#';
  if (ty < 0 || ty >= level.h) return '.';
  return level.grid[ty][tx];
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Moves an object (player, enemy) by its velocity and resolves collisions with the map.
// The X and Y axes are handled separately – this keeps objects from snagging on edges.
// Returns true if the object hit a wall.
// passUpThrough = true lets it jump up through platforms from below (the cat can, the guinea pig can't).
function moveAndCollide(e, level, dt, dropThrough, passUpThrough) {
  // --- X axis ---
  const hitWall = moveX(e, level, e.vx * dt);

  // --- Y axis ---
  const prevBottom = e.y + e.h;
  const prevTop = e.y;
  e.y += e.vy * dt;
  e.onGround = false;
  {
    const left = Math.floor(e.x / TILE);
    const right = Math.floor((e.x + e.w - 0.001) / TILE);
    if (e.vy > 0) {
      const ty = Math.floor((e.y + e.h - 0.001) / TILE);
      for (let tx = left; tx <= right; tx++) {
        const t = tileAt(level, tx, ty);
        const landsOnPlatform = t === '-' && !dropThrough && prevBottom <= ty * TILE + 0.5;
        if (t === '#' || landsOnPlatform) {
          e.y = ty * TILE - e.h; e.vy = 0; e.onGround = true; break;
        }
      }
    } else if (e.vy < 0) {
      const ty = Math.floor(e.y / TILE);
      for (let tx = left; tx <= right; tx++) {
        const t = tileAt(level, tx, ty);
        if (t === '#') { e.y = (ty + 1) * TILE; e.vy = 0; break; }
        // platforms are solid from below too: bump your head on their underside
        const platformBottom = ty * TILE + PLATFORM_THICKNESS;
        // (a place can mark some platforms as soft from below – e.g. a hammock: you jump up through it)
        const soft = level.passUp && level.passUp.has(tx + ',' + ty);
        if (t === '-' && !passUpThrough && !soft && prevTop >= platformBottom - 0.5 && e.y < platformBottom) {
          e.y = platformBottom; e.vy = 0; break;
        }
      }
    }
  }
  return hitWall;
}

// Moves an object sideways by dx pixels and stops it at walls.
// Also used to carry the guinea pig riding on a robot vacuum.
// Returns true if it hit a wall.
function moveX(e, level, dx) {
  e.x += dx;
  const top = Math.floor(e.y / TILE);
  const bottom = Math.floor((e.y + e.h - 0.001) / TILE);
  if (dx > 0) {
    const tx = Math.floor((e.x + e.w - 0.001) / TILE);
    for (let ty = top; ty <= bottom; ty++) {
      if (tileAt(level, tx, ty) === '#') { e.x = tx * TILE - e.w; e.vx = 0; return true; }
    }
  } else if (dx < 0) {
    const tx = Math.floor(e.x / TILE);
    for (let ty = top; ty <= bottom; ty++) {
      if (tileAt(level, tx, ty) === '#') { e.x = (tx + 1) * TILE; e.vx = 0; return true; }
    }
  }
  return false;
}
