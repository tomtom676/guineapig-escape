'use strict';
// =====================================================================
//  game.js – game loop, game states, controls and rendering
// =====================================================================

const VIEW_W = 960, VIEW_H = 540;
const STEP = 1 / 120;   // fixed physics step (120× per second)

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Sharp picture on any screen: the game is always drawn in VIEW_W × VIEW_H coordinates,
// but the canvas gets as many real pixels as it covers on screen (big monitors, 4K,
// zoomed-in browsers), so nothing is blurry from being stretched.
// RES = real pixels per game pixel. (Capped at 4 so a huge screen doesn't get slow.)
let RES = 1;
function fitCanvas() {
  const r = canvas.getBoundingClientRect();
  const want = Math.min(4, Math.max(1, (r.width || VIEW_W) * (window.devicePixelRatio || 1) / VIEW_W));
  if (Math.abs(want - RES) < 0.01 && canvas.width === Math.round(VIEW_W * RES)) return;
  RES = want;
  canvas.width = Math.round(VIEW_W * RES);
  canvas.height = Math.round(VIEW_H * RES);
}
fitCanvas();
addEventListener('resize', fitCanvas);

// ---------------------------------------------------------------------
//  Controls
// ---------------------------------------------------------------------
const keys = {};
const queued = { jump: false, space: false, restart: false, escape: false, left: false, right: false, enter: false, up: false, down: false };
const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];

addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) {
    if (JUMP_KEYS.includes(e.code)) queued.jump = true;
    if (e.code === 'Space') queued.space = true;    // Space starts the game
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') queued.left = true;     // shop: browse
    if (e.code === 'ArrowRight' || e.code === 'KeyD') queued.right = true;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') queued.enter = true; // shop: buy / select
    if (e.code === 'ArrowUp' || e.code === 'KeyW') queued.up = true;         // shop: guinea pigs / accessories
    if (e.code === 'ArrowDown' || e.code === 'KeyS') queued.down = true;
    if (e.code === 'KeyR') queued.restart = true;
    if (e.code === 'Escape') queued.escape = true;
  }
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

function readInput() {
  return {
    left: keys.ArrowLeft || keys.KeyA,
    right: keys.ArrowRight || keys.KeyD,
    down: keys.ArrowDown || keys.KeyS,
    jumpHeld: JUMP_KEYS.some(k => keys[k]),
    jumpPressed: queued.jump,
  };
}

// ---------------------------------------------------------------------
//  Game state
// ---------------------------------------------------------------------
const game = {
  state: 'title',      // title | play | dead | levelDone | win
  levelIndex: 0,
  level: null,
  player: null,
  coins: 0,            // coins from completed levels
  levelCoins: 0,       // coins in the current attempt
  deaths: 0,
  timer: 0,
  time: 0,
  testLevel: null,     // map dragged into the window (test mode)
  hintTime: 0,         // how long to keep showing "the door is locked"
};
const cam = { x: 0, y: 0 };

function currentDef() {
  return game.testLevel || LEVELS[game.levelIndex];
}

function loadLevel(def) {
  game.cutscene = null;
  game.levelStart = game.time;      // (the house door's cat flap is still swinging just after you arrive)
  game.level = parseLevel(def);
  const ai = game.level.accItem, acc = ACCESSORIES[game.levelIndex];   // the hidden accessory (already found = see-through)
  if (ai) { if (game.testLevel || !acc) game.level.accItem = null; else { ai.acc = acc; ai.owned = accessoryUnlocked(game.levelIndex); } }
  game.foundTime = 0;
  const banked = (!game.testLevel && save.banked && save.banked[game.level.name]) || [];   // grains already brought home
  game.level.coins.forEach((c, i) => { c.id = i; c.banked = banked.includes(i); });
  game.player = createPlayer(game.level.start);
  game.levelCoins = 0;
  game.hintTime = 0;
  game.state = 'play';
  updateCamera(0, true);
}

function startGame() {
  if (LEVELS.length === 0) return;
  game.coins = 0;
  game.deaths = 0;
  game.testLevel = null;
  game.levelIndex = 0;
  if (hasWorldMap()) openWorldMap();                             // already on the way: choose on the map
  else loadLevel(LEVELS[0]);                                    // first time: straight into the house
}

function restartLevel() { loadLevel(currentDef()); }

// How the guinea pig came to grief decides how it looks (js/deaths.js):
//   'drown' fell in the water, 'fall' into a deep hole, 'spike' thorns / tacks / cacti,
//   'hit' bumped by an animal or robot, 'squash' run over / crushed, 'splat' hit by a
//   dropping or fruit, 'bonk' a coconut on the head, 'zap' an electric eel, 'bite' a
//   piranha or shark, 'sink' quicksand. dir = which way it gets knocked (-1 / 1).
function die(kind, dir) {
  const p = game.player, lv = game.level;
  game.deaths++;
  game.state = 'dead';
  kind = kind || 'hit';
  game.death = { kind, t: 0, x: p.x + p.w / 2, y: p.y + p.h, dir: dir || -(p.facing || 1), facing: p.facing || 1,
    surface: kind === 'drown' ? deathWaterSurface(lv, p) : 0 };
  game.timer = typeof DEATH_TIME !== 'undefined' ? (DEATH_TIME[kind] || 1.4) : 1.0;
  playDeath();
  if (typeof playDeathKind === 'function') playDeathKind(kind);
}

// The ending scene of a level with a front door: the camera zooms in and the
// guinea pig squeezes through the cat flap (times in seconds from the start)
const CUTSCENE = {
  ZOOM: 2.6,          // how much the camera zooms in
  ZOOM_IN: 0.7,       // zooming in takes this long
  WALK_END: 1.5,      // the guinea pig has walked up to the flap
  THROUGH_END: 2.4,   // ...and squeezed through it
  TOTAL: 3.6,         // then the flap swings shut and the level ends
};

// No bonus grains for finishing a level: the grains lying in the levels are all there is –
// together exactly enough to buy every guinea pig (315). Each grain counts only once: grains
// you've already brought home are see-through when you play a level again (save.banked).
const LEVEL_BONUS = 0;

function completeLevel() {
  game.coins += game.levelCoins;
  game.newAccessory = null; game.newAccessoryTime = 0;
  if (!game.testLevel) {
    save.grains += game.levelCoins;                                        // into the shop wallet
    const banked = save.banked[game.level.name] || (save.banked[game.level.name] = []);   // ...and each of them only once
    for (const c of game.level.coins) if (c.taken && !c.banked) banked.push(c.id);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, game.levelIndex + 2));   // next stop on the map
    game.bonus = 0;
    if (!save.completed.includes(game.levelIndex)) {                                          // first time finished:
      save.completed.push(game.levelIndex);                                                   // tick on the map
      game.bonus = LEVEL_BONUS; save.grains += LEVEL_BONUS; game.coins += LEVEL_BONUS;        // bonus grains
    }
    const ai = game.level.accItem;                                                            // found the hidden accessory: it's yours!
    if (ai && ai.taken && !ai.owned) {
      ownedAccessories().push(ai.acc.id);
      game.newAccessory = ai.acc; game.newAccessoryTime = 8; game.showcasePending = ai.acc;   // (shown at home afterwards)
    }
    writeSave();
  }
  game.levelCoins = 0;
  game.state = 'levelDone';
  game.timer = 1.5;
  if (typeof playLevelDone === 'function') { playLevelDone(); if (game.newAccessory && game.newAccessoryTime === 8) playAccessory(); }   // (js/sfx.js)
  game.cutscene = null;
  if (game.level.goal && game.level.goal.door) {
    game.cutscene = { t: 0, startX: game.player.x, opened: false, swung: 0 };
    game.timer = CUTSCENE.TOTAL;
  } else if (game.level.goal && game.level.goal.train) {           // hop on the train and off it goes
    game.cutscene = { kind: 'train', t: 0, startX: game.player.x, shut: false, horn: false };
    game.timer = TRAIN.TOTAL;
  } else if (THEMES[game.level.theme] && THEMES[game.level.theme].goalScene) {   // a place's own ending (camel, minibus…)
    game.cutscene = { kind: 'theme', t: 0, startX: game.player.x };
    game.timer = THEMES[game.level.theme].goalScene.TOTAL;
  }
}

function updateCutscene(dt) {
  const cs = game.cutscene;
  if (!cs) return;
  cs.t += dt;
  if (cs.kind === 'theme') { const gs = THEMES[game.level.theme].goalScene; if (gs.update) gs.update(cs); return; }
  if (cs.kind === 'train') {
    if (!cs.shut && cs.t >= TRAIN.IN_END) { cs.shut = true; playTrainDoor(); }
    if (!cs.horn && cs.t >= TRAIN.LEAVE) { cs.horn = true; playTrainHorn(); }
    return;
  }
  if (!cs.opened && cs.t >= CUTSCENE.WALK_END - 0.1) { cs.opened = true; playFlap(1); }      // pushes the flap open
  const swings = [0, 0.2, 0.42];                                                             // flap clacks shut a few times
  if (cs.swung < swings.length && cs.t >= CUTSCENE.THROUGH_END + swings[cs.swung]) { playFlap(0.6 - cs.swung * 0.18); cs.swung++; }
}

function nextLevel() {
  if (game.testLevel) { restartLevel(); return; }
  if (game.showcasePending && game.levelIndex + 1 < LEVELS.length) { showNewOutfitAtHome(); return; }   // a new accessory: off home to see it
  if (game.levelIndex + 1 < LEVELS.length) {
    openWorldMap(game.levelIndex);   // the map: travel on to the next stop
  } else {
    game.state = 'win';
    if (typeof playWinFanfare === 'function') playWinFanfare();
  }
}

// ---------------------------------------------------------------------
//  Update
// ---------------------------------------------------------------------
function update(dt) {
  game.time += dt;
  if (typeof updateAmbience === 'function') updateAmbience(dt);   // background sounds of each place (js/sfx.js)
  if (typeof updateMusic === 'function') updateMusic();           // background music (js/music.js)
  const input = readInput();

  if (updateHelp()) {                      // the HELP card is open: everything waits (js/help.js)
    for (const k in queued) queued[k] = false;
    return;
  }
  if (typeof updatePause === 'function' && updatePause(dt)) {   // the pause menu / "quit?" / goodbye screen (js/pause.js)
    for (const k in queued) queued[k] = false;
    return;
  }

  switch (game.state) {
    case 'title':
      updateShop(dt);
      if (game.showcase) { updateShowcase(dt); break; }               // the new accessory being shown off
      if (queued.down) shopRow('acc');
      if (queued.up) shopRow('pig');
      if (queued.left) shopMove(-1);
      if (queued.right) shopMove(1);
      if (queued.enter) shopAction();
      if (queued.space) {
        // if you're pointing at a guinea pig you own, play as that one
        const s = SKINS[shop.cursor];
        if (shop.row === 'pig' && save.owned.includes(s.id) && save.selected !== s.id) { save.selected = s.id; writeSave(); }
        startGame();
      }
      break;
    case 'play':
      updatePlay(dt, input);
      break;
    case 'map':
      updateWorldMap(dt);
      break;
    case 'dead':
      game.timer -= dt;
      if (game.death) game.death.t += dt;
      if (game.timer <= 0) { restartLevel(); if (typeof playRespawn === 'function') playRespawn(); }
      break;
    case 'levelDone':
      updateCutscene(dt);
      game.timer -= dt;
      if (game.timer <= 0) nextLevel();
      break;
    case 'win':
      if (queued.space) { if (game.showcasePending) showNewOutfitAtHome(); else openWorldMap(); }   // home to see the new accessory, or back to the map
      break;
  }

  queued.jump = queued.space = queued.restart = queued.escape = false;
  queued.left = queued.right = queued.enter = queued.up = queued.down = false;
}

function updatePlay(dt, input) {
  const lv = game.level, p = game.player;

  if (queued.restart) { restartLevel(); return; }
  if (queued.escape) { openPause(); return; }   // Esc: the pause menu (resume, restart, map, start screen, quit – js/pause.js)

  // robot vacuums drive first and carry a guinea pig that's riding on top
  for (const e of lv.enemies) {
    const oldX = e.x;
    updateEnemy(e, lv, dt);
    if (p.riding === e) { moveX(p, lv, e.x - oldX); p.y = e.y - p.h; }
  }
  lv.enemies = lv.enemies.filter(e => e.alive || e.squash > 0);
  const th = THEMES[lv.theme];
  if (th && th.before) th.before(lv, p, dt);   // a place's own things: cable cars, dolphins, rideable camels, sandstorms…

  moveTraffic(lv, p, dt);                // cars on the road (they carry a guinea pig riding on a roof)
  input = updateEdge(p, lv, dt, input);   // standing too far over an edge? -> wobble, then slip off
  updatePlayer(p, lv, dt, input);

  // robot vacuums can't be stopped: landing on top = ride along, touching them otherwise = death
  // (some places' enemies can't be ridden at all – e.g. the crabs in the Caribbean: any touch = death)
  const wasRiding = p.riding, rideable = !(th && th.enemiesDeadly);
  p.riding = null;
  for (const e of lv.enemies) {
    if (!e.alive) continue;
    const above = p.x < e.x + e.w && p.x + p.w > e.x && p.prevY + p.h <= e.y + 10;
    if (rideable && above && p.vy >= 0 && p.y + p.h >= e.y) {
      if (wasRiding !== e) playVacuumLand();
      p.y = e.y - p.h; p.vy = 0; p.onGround = true; p.riding = e;
    } else if (overlaps(p, e) && !e.harmless) {                    // (e.harmless: e.g. an armadillo curled up into a ball – js/amazon.js)
      die(lv.theme === 'house' ? 'squash' : 'hit', Math.sign(p.x + p.w / 2 - (e.x + e.w / 2)) || 1);   // (a vacuum runs you over)
      return;
    }
  }

  // a place's own things after moving: standing on a cable car or a camel, bouncing off a dolphin…
  const hurt = th && th.after && th.after(lv, p, wasRiding);       // (it can say how: 'bite', 'zap', 'squash'…)
  if (hurt) { die(typeof hurt === 'string' ? hurt : 'hit'); return; }

  // cars driving out of the side streets across the zebra crossing: hit = "Ouch!"
  if (hitByTraffic(lv, p)) { die('squash'); return; }

  // pigeons flying overhead: getting hit by their droppings = "Ouch!"
  if (updateBirds(lv, p, dt)) { die('splat'); return; }

  // the cat: wakes up when touched, then catching the guinea pig = death
  if (lv.cat) {
    updateCat(lv.cat, lv, dt, p);
    if (lv.cat.state === 'chase' && overlaps(p, lv.cat)) { die('hit', Math.sign(p.x - lv.cat.x) || 1); return; }
  }

  for (const c of lv.coins) {
    if (!c.taken && !c.banked && overlaps(p, c)) { c.taken = true; game.levelCoins++; playCoin(); }
  }
  const ai = lv.accItem;                                             // the hidden accessory: grab it!
  if (ai && !ai.taken && !ai.owned && overlaps(p, ai)) { ai.taken = true; game.foundTime = 2.5; if (typeof playAccessory === 'function') playAccessory(); playCoin(); }
  game.foundTime = Math.max(0, (game.foundTime || 0) - dt);

  if (lv.key && !lv.key.taken && overlaps(p, lv.key)) { lv.key.taken = true; playKey(); }

  const spike = touchesSpikes(p, lv);
  if (spike) { die(lv.theme === 'gibraltar' && spike.ty >= lv.h - 3 ? 'drown' : 'spike'); return; }   // (in Gibraltar the row of ^ at the bottom is the sea, higher up they're cacti)
  if (typeof deathInHole === 'function') { const how = deathInHole(lv, p); if (how) { die(how); return; } }   // fell into water / a deep hole
  if (p.y > lv.h * TILE + 64) { die('fall'); return; }

  // goal: opens only if the level has no key, or the key has been picked up
  game.hintTime = Math.max(0, game.hintTime - dt);
  if (lv.goal && overlaps(p, lv.goal)) {
    if (!lv.key || lv.key.taken) {
      if (lv.goal.door) playUnlock();
      completeLevel();
      return;
    }
    if (game.hintTime <= 0 && typeof playLocked === 'function') playLocked();   // rattle: it's locked (js/sfx.js)
    game.hintTime = 2;
  }

  updateCamera(dt, false);
}

function updateCamera(dt, snap) {
  const lv = game.level, p = game.player;
  const lw = lv.w * TILE, lh = lv.h * TILE;
  let tx = p.x + p.w / 2 - VIEW_W / 2;
  let ty = p.y + p.h / 2 - VIEW_H / 2;
  // a small map gets centered (horizontally) / stuck to the bottom (vertically)
  tx = lw <= VIEW_W ? (lw - VIEW_W) / 2 : clamp(tx, 0, lw - VIEW_W);
  ty = lh <= VIEW_H ? lh - VIEW_H : clamp(ty, 0, lh - VIEW_H);
  if (snap) { cam.x = tx; cam.y = ty; return; }
  const k = Math.min(1, dt * 8);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}

// ---------------------------------------------------------------------
//  Rendering
// ---------------------------------------------------------------------
// While the ending scene plays, the camera zooms in on the cat flap.
function cutsceneZoom() {
  const cs = game.cutscene;
  if (!cs || cs.kind || game.state !== 'levelDone') return null;   // (only the cat flap scene zooms in; the train and camel don't)
  const g = game.level.goal;
  const px = g.x + g.w / 2 - cam.x, py = g.y + g.h - 18 - cam.y;          // the flap, on screen
  const k0 = Math.min(1, cs.t / CUTSCENE.ZOOM_IN), k = k0 * k0 * (3 - 2 * k0);   // smooth start and stop
  const z = 1 + (CUTSCENE.ZOOM - 1) * k;
  let cx = px + (VIEW_W / 2 - px) * k, cy = py + (VIEW_H * 0.62 - py) * k;
  // don't zoom past the edges of the screen (the door is close to the end of the level)
  cx = Math.min(px * z, Math.max(VIEW_W - (VIEW_W - px) * z, cx));
  cy = Math.min(py * z, Math.max(VIEW_H - (VIEW_H - py) * z, cy));
  return { px, py, z, cx, cy };
}

function draw() {
  ctx.setTransform(RES, 0, 0, RES, 0, 0);          // game coordinates → real canvas pixels (see fitCanvas)
  if (game.state === 'bye') { drawBye(); return; }                 // quit: the goodbye screen (js/pause.js)
  if (game.state === 'map') { drawWorldMap(); drawHelp(); return; }
  const inLevel = game.level && game.state !== 'title';
  const zoom = inLevel ? cutsceneZoom() : null;
  if (zoom) {                                      // zoom the whole scene around the cat flap
    ctx.fillStyle = '#1b1f2a'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(zoom.cx, zoom.cy); ctx.scale(zoom.z, zoom.z); ctx.translate(-zoom.px, -zoom.py);
  }
  drawBackground(inLevel ? game.level.theme : 'outdoor');

  if (inLevel) {
    ctx.save();
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    drawSideStreets(game.level);                                     // side streets going back between the houses (js/traffic.js)
    if (game.level.houseDoor) drawHouseDoor(game.level.houseDoor);   // level 2 starts at the house's front door
    if (game.level.goal && game.level.goal.train) drawTrain(game.level.goal);   // ...and ends at the train (behind everything)
    const th = THEMES[game.level.theme];
    if (th && th.drawBack) th.drawBack(game.level);                 // a place's own things behind the tiles (cable car, palms…)
    drawTiles(game.level);
    drawRoadFront(game.level);                                      // the side streets carry on towards you (js/traffic.js)
    for (const f of game.level.furniture) drawFurniture(f);
    if (game.level.cage) drawCageBack(game.level.cage);
    drawGoal(game.level);
    for (const c of game.level.coins) {
      if (c.taken) continue;
      if (c.banked) { ctx.globalAlpha = 0.25; drawCoin(c); ctx.globalAlpha = 1; }   // already brought home earlier: see-through
      else drawCoin(c);
    }
    if (game.level.accItem && !game.level.accItem.taken) drawAccItem(game.level.accItem);
    if (game.level.key && !game.level.key.taken) drawKey(game.level.key);
    // soft shadows on the ground under everything that moves
    for (const e of game.level.enemies) drawShadow(game.level, e);
    if (game.level.cat) drawShadow(game.level, game.level.cat);
    if (!(game.state === 'levelDone' && game.cutscene) && game.state !== 'dead') drawShadow(game.level, game.player);   // (in an ending scene the scene draws it)
    for (const e of game.level.enemies) drawEnemy(e);
    if (th && th.drawFront) th.drawFront(game.level);               // ...and in front (dolphins, camels, beetles…)
    drawTraffic(game.level);                              // cars coming down the side streets (js/traffic.js)
    if (game.level.cat) drawCat(game.level.cat);
    drawBirdGround(game.level);                            // splats and shadows of falling pigeon poo
    drawPlayer(game.player);
    if (th && th.drawOver) th.drawOver(game.level);                 // things in front of the guinea pig (quicksand around it…)
    if (game.level.cage) drawCageFront(game.level.cage);   // front bars go over the guinea pig
    drawBirds(game.level);                                 // pigeons flying overhead (js/birds.js)
    drawFog(game.level);                                   // cars that have crossed, coming out towards you
    ctx.restore();
    if (zoom) ctx.restore();
    if (game.level.theme === 'house' || (THEMES[game.level.theme] && THEMES[game.level.theme].dark)) drawVignette();
    if (!zoom) drawHud();
  }

  switch (game.state) {
    case 'title': drawTitle(); break;
    case 'dead': drawBanner('Ouch!', 'Try again…'); break;
    case 'levelDone':
      // in the ending scene the banner only shows once the guinea pig is through the flap
      // (and on the train: once the train has started to leave)
      const train = game.cutscene && game.cutscene.kind === 'train';
      const gs = game.cutscene && game.cutscene.kind === 'theme' ? THEMES[game.level.theme].goalScene : null;
      if (!game.cutscene || game.cutscene.t > (train ? TRAIN.LEAVE + 0.6 : gs ? gs.BANNER_AT : CUTSCENE.THROUGH_END + 0.3)) {
        const unlocked = game.newAccessory && game.newAccessoryTime > 0;
        const bonus = game.bonus ? '   ·   ' + tr('+{0} bonus grains', game.bonus) : '';
        drawBanner('Level complete!', game.testLevel ? 'Test map – restarting'
          : unlocked ? '🎁 ' + tr(game.newAccessory.name) + '!' + bonus
          : train ? 'All aboard the Euro Express!'
          : gs ? gs.MSG
          : (game.cutscene ? 'You escaped through the cat flap!' : bonus.replace('   ·   ', '')));
        if (unlocked) {                                                 // show it on your guinea pig
          ctx.save(); ctx.translate(VIEW_W / 2 + 190, VIEW_H / 2 + 20); ctx.scale(2.2, 2.2);
          drawGuineaPig(null, false, selectedSkin(), game.newAccessory.id);
          ctx.restore();
        }
      }
      break;
    case 'win':
      drawBanner('You win!', tr('Grains: {0}   Deaths: {1}', game.coins, game.deaths));
      if (game.newAccessory && game.newAccessoryTime > 0) {
        text(tr('🎁 New accessory: {0}!', tr(game.newAccessory.name)) + (game.bonus ? '   ' + tr('+{0} bonus grains', game.bonus) : ''), VIEW_W / 2, VIEW_H / 2 + 92, 20, 'center', '#a8e6b8');
      }
      break;
  }
  drawHelp();   // the HELP button / card (js/help.js)
  drawPause();  // the ❚❚ / QUIT button and the pause menu (js/pause.js)
  if (typeof drawLangButton === 'function') drawLangButton();   // CZ | EN on the start screen (js/lang.js)
}

// Soft oval shadow on whatever is below an object; fades and shrinks the higher it is.
function drawShadow(lv, o) {
  if (o.alive === false || o.hidden) return;                // (hidden inside something, e.g. a crane container)
  const cx = o.x + o.w / 2, bottom = o.y + o.h;
  let groundY = null;
  if (o.riding) groundY = o.riding.y;                       // riding a vacuum: shadow on its top
  else {
    const tx = Math.floor(cx / TILE);
    for (let ty = Math.floor((bottom - 1) / TILE); ty < lv.h; ty++) {
      const t = tileAt(lv, tx, ty);
      if (t === '#' || t === '-') { groundY = ty * TILE; if (groundY >= bottom - 1) break; groundY = null; }
    }
  }
  if (groundY === null) return;
  const dist = Math.max(0, groundY - bottom);
  const k = Math.max(0, 1 - dist / 220);
  if (k <= 0) return;
  ctx.fillStyle = 'rgba(40,25,10,' + (0.28 * k) + ')';
  ctx.beginPath(); ctx.ellipse(cx, groundY, (o.w / 2) * (0.6 + 0.4 * k), 4 * k + 1, 0, 0, Math.PI * 2); ctx.fill();
}

// Warm darkening at the edges of the screen (cosy indoor look)
function drawVignette() {
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.68);
  g.addColorStop(0, 'rgba(60,30,10,0)');
  g.addColorStop(1, 'rgba(60,30,10,0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawBackground(theme) {
  if (theme === 'house') { drawHouseBackground(game.level); return; }
  if (THEMES[theme]) { THEMES[theme].background(game.level); return; }   // places on the way to Peru (js/themes.js)
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#6ec6ff');
  sky.addColorStop(1, '#d6f0ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // clouds and hills with parallax (they move slower than the map)
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const cloudOff = ((cam.x * 0.1) % 400 + 400) % 400;
  for (let i = -1; i < 4; i++) {
    const x = i * 400 - cloudOff + 120, y = 70 + (i % 2) * 40;
    ctx.beginPath();
    ctx.ellipse(x, y, 60, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40, y - 12, 40, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#9fd8a4';
  const hillOff = ((cam.x * 0.3) % 300 + 300) % 300;
  for (let i = -1; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 300 - hillOff, VIEW_H, 220, 150, 0, Math.PI, 0);
    ctx.fill();
  }
}

function drawTiles(lv) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const x1 = Math.min(lv.w - 1, Math.floor((cam.x + VIEW_W) / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const y1 = Math.min(lv.h - 1, Math.floor((cam.y + VIEW_H) / TILE));

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (lv.deco[ty][tx]) continue;   // furniture is drawn separately as a whole piece
      const t = lv.grid[ty][tx];
      const x = tx * TILE, y = ty * TILE;
      if (lv.theme === 'house') { drawHouseTile(lv, t, tx, ty, x, y); continue; }
      if (THEMES[lv.theme]) { THEMES[lv.theme].tile(lv, t, tx, ty, x, y); continue; }
      if (t === '#') {
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#7a4e25';
        ctx.fillRect(x + 4, y + 18, 6, 4);
        ctx.fillRect(x + 20, y + 8, 5, 4);
        if (tileAt(lv, tx, ty - 1) !== '#') {   // grass on top
          ctx.fillStyle = '#4caf50';
          ctx.fillRect(x, y, TILE, 8);
          ctx.fillStyle = '#3d9142';
          ctx.fillRect(x, y + 8, TILE, 2);
        }
      } else if (t === '-') {
        ctx.fillStyle = '#c8915a';
        ctx.fillRect(x, y, TILE, 10);
        ctx.fillStyle = '#9c6b3c';
        ctx.fillRect(x, y + 8, TILE, 2);
        ctx.fillRect(x + TILE - 2, y, 2, 10);
      } else if (t === '^') {
        ctx.fillStyle = '#9aa3ad';
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.moveTo(x + i * 16, y + TILE);
          ctx.lineTo(x + i * 16 + 8, y + TILE / 2);
          ctx.lineTo(x + i * 16 + 16, y + TILE);
          ctx.fill();
        }
      }
    }
  }
}

// ---------------------------------------------------------------------
//  House theme
// ---------------------------------------------------------------------
// The back wall of the room. Everything here moves at half speed (parallax),
// so it feels further away than the furniture.
const WALL_PARALLAX = 0.5;
let wallpaperPattern = null, wallpaperRes = 0;

// small flower wallpaper, drawn once into a tile and then repeated
// (the tile has RES× more pixels, so it stays sharp on big screens)
function getWallpaper() {
  if (wallpaperPattern && wallpaperRes === RES) return wallpaperPattern;
  wallpaperRes = RES;
  const c = document.createElement('canvas');
  c.width = Math.round(48 * RES); c.height = Math.round(56 * RES);
  const g = c.getContext('2d');
  g.scale(c.width / 48, c.height / 56);
  g.fillStyle = '#f3e4c6'; g.fillRect(0, 0, 48, 56);
  g.fillStyle = 'rgba(205,175,125,0.22)'; g.fillRect(23, 0, 2, 56);          // pinstripe
  const flower = (cx, cy) => {
    g.fillStyle = 'rgba(120,150,90,0.35)';                                     // leaves
    g.beginPath(); g.ellipse(cx - 5, cy + 5, 3, 1.5, -0.6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 5, cy + 5, 3, 1.5, 0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(205,120,100,0.4)';                                     // petals
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      g.beginPath(); g.arc(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, 2.2, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(230,180,80,0.7)';
    g.beginPath(); g.arc(cx, cy, 1.5, 0, Math.PI * 2); g.fill();
  };
  flower(12, 14); flower(36, 42);
  wallpaperPattern = ctx.createPattern(c, 'repeat');
  return wallpaperPattern;
}

// where things hang on the wall, in "wall coordinates" (scrolled at half speed)
const HOUSE_DECOR = [
  { kind: 'window', x: 140, view: 1 },   // clock tower + big wheel
  { kind: 'lamp', x: 420 },
  { kind: 'clock', x: 540 },
  { kind: 'gallery', x: 640 },
  { kind: 'window', x: 900, view: 2 },   // cathedral dome + bridge with a red bus
  { kind: 'hoop', x: 1160 },
  { kind: 'lamp', x: 1260 },
  { kind: 'catPainting', x: 1330 },
  { kind: 'plant', x: 1520 },
  { kind: 'lamp', x: 1640 },
  { kind: 'window', x: 1730, view: 1 },  // one more window in the longer part of the room
  { kind: 'clock', x: 1950 },
  { kind: 'coats', x: 2120 },            // coat hooks next to the front door
];

function drawHouseBackground(lv) {
  // (whole pixels, so the lamps, frames and panels don't shimmer and shake as the camera glides)
  const off = Math.round(cam.x * WALL_PARALLAX);
  const ceil = Math.round((lv ? TILE : 0) - cam.y);           // bottom of the ceiling, on screen
  const floor = Math.round((lv ? (lv.h - 2) * TILE : VIEW_H) - cam.y);   // top of the floor, on screen

  // wallpaper
  const pat = getWallpaper();
  pat.setTransform(new DOMMatrix([48 / Math.round(48 * RES), 0, 0, 56 / Math.round(56 * RES), -off, 0]));
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // wainscoting: sage green wooden panels on the lower part of the wall
  const wainTop = floor - 120;
  ctx.fillStyle = '#9db5a4'; ctx.fillRect(0, wainTop, VIEW_W, floor - wainTop);
  const pOff = ((off % 120) + 120) % 120;
  for (let x = -pOff; x < VIEW_W; x += 120) {
    ctx.fillStyle = '#8aa392'; ctx.fillRect(x + 12, wainTop + 22, 96, floor - wainTop - 40);
    ctx.fillStyle = '#b3c9b9'; ctx.fillRect(x + 12, wainTop + 22, 96, 3);   // light edge
  }
  ctx.fillStyle = '#b98b5a'; ctx.fillRect(0, wainTop - 4, VIEW_W, 9);      // chair rail
  ctx.fillStyle = '#d6aa76'; ctx.fillRect(0, wainTop - 4, VIEW_W, 3);
  ctx.fillStyle = '#f5f0e6'; ctx.fillRect(0, floor - 12, VIEW_W, 12);     // skirting board
  ctx.fillStyle = '#d9d2c3'; ctx.fillRect(0, floor - 12, VIEW_W, 2);

  // shadow under the ceiling
  const sh = ctx.createLinearGradient(0, ceil, 0, ceil + 40);
  sh.addColorStop(0, 'rgba(90,60,30,0.25)'); sh.addColorStop(1, 'rgba(90,60,30,0)');
  ctx.fillStyle = sh; ctx.fillRect(0, ceil, VIEW_W, 40);

  // things on the wall
  for (const d of HOUSE_DECOR) {
    const x = d.x - off;
    if (x < -300 || x > VIEW_W + 300) continue;
    if (d.kind === 'window') drawWindow(x, ceil + 40, floor, d.view);
    else if (d.kind === 'clock') drawClock(x, ceil + 90);
    else if (d.kind === 'gallery') drawGallery(x, ceil + 60);
    else if (d.kind === 'hoop') drawHoop(x, ceil + 110);
    else if (d.kind === 'catPainting') drawCatPainting(x, ceil + 50);
    else if (d.kind === 'plant') drawPlant(x, floor);
    else if (d.kind === 'coats') drawCoats(x, ceil + 90, floor);
  }
  for (const d of HOUSE_DECOR) {                // lamps last: their glow goes over the wall
    const x = d.x - off;
    if (d.kind === 'lamp' && x > -200 && x < VIEW_W + 200) drawLamp(x, ceil);
  }
}

// Window with curtains, a sunbeam falling into the room and dust floating in it.
// The view of London through a window (view 1 or 2 – each window shows something else).
function drawLondonView(x, y, w, h, view) {
  const sky = ctx.createLinearGradient(0, y, 0, y + h);                       // slightly hazy London sky
  sky.addColorStop(0, '#8fc0e2'); sky.addColorStop(1, '#e6eef3');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);

  const cloudX = x + ((game.time * 6 + view * 70) % (w + 60)) - 30;           // drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(cloudX, y + 30, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cloudX + 16, y + 23, 14, 8, 0, 0, Math.PI * 2); ctx.fill();

  const ground = y + h - 26;                                                  // where the city stands
  // far skyline
  ctx.fillStyle = '#a9b8c6';
  [[0, 34], [14, 52], [26, 40], [40, 60], [58, 30], [70, 48], [88, 36], [100, 56], [118, 42], [134, 50]]
    .forEach(([bx, bh], i) => ctx.fillRect(x + bx, ground - bh, 16 + (i % 3) * 3, bh));

  const dark = '#5d7083';
  if (view === 1) {
    // clock tower with a glowing clock face
    const tx = x + 30;
    ctx.fillStyle = dark;
    ctx.fillRect(tx, ground - 118, 16, 118);
    ctx.fillRect(tx - 2, ground - 98, 20, 6);
    ctx.beginPath(); ctx.moveTo(tx - 1, ground - 118); ctx.lineTo(tx + 8, ground - 146); ctx.lineTo(tx + 17, ground - 118); ctx.fill();
    ctx.fillRect(tx + 7, ground - 154, 2, 10);
    ctx.fillStyle = '#fbf3d5';
    ctx.beginPath(); ctx.arc(tx + 8, ground - 108, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx + 8, ground - 108); ctx.lineTo(tx + 8, ground - 112);
    ctx.moveTo(tx + 8, ground - 108); ctx.lineTo(tx + 11, ground - 108); ctx.stroke();
    ctx.fillStyle = dark; ctx.fillRect(tx - 22, ground - 40, 22, 40);       // parliament building next to it
    for (let i = 0; i < 4; i++) ctx.fillRect(tx - 22 + i * 6, ground - 46, 3, 6);

    // big observation wheel, slowly turning
    const wx = x + 112, wy = ground - 50, r = 36, turn = game.time * 0.15;
    ctx.strokeStyle = dark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = turn + i * Math.PI / 6; ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * r, wy + Math.sin(a) * r); }
    ctx.stroke();
    ctx.fillStyle = '#dfe9f1';
    for (let i = 0; i < 12; i++) { const a = turn + i * Math.PI / 6; ctx.beginPath(); ctx.ellipse(wx + Math.cos(a) * r, wy + Math.sin(a) * r, 3, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(wx - 14, ground); ctx.lineTo(wx, wy); ctx.lineTo(wx + 14, ground); ctx.stroke();
  } else {
    // dome of a big cathedral
    const dx = x + 26;
    ctx.fillStyle = dark;
    ctx.fillRect(dx - 18, ground - 30, 36, 30);
    ctx.fillRect(dx - 12, ground - 44, 24, 14);
    ctx.beginPath(); ctx.arc(dx, ground - 44, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(dx - 1.5, ground - 66, 3, 10);
    ctx.beginPath(); ctx.arc(dx, ground - 67, 2.5, 0, Math.PI * 2); ctx.fill();

    // bridge with two towers over the river
    const b1 = x + 72, b2 = x + 124, road = ground - 6;
    ctx.fillStyle = dark;
    for (const bx of [b1, b2]) {
      ctx.fillRect(bx - 7, ground - 74, 14, 74);
      ctx.beginPath(); ctx.moveTo(bx - 8, ground - 74); ctx.lineTo(bx, ground - 92); ctx.lineTo(bx + 8, ground - 74); ctx.fill();
      ctx.fillStyle = '#e6eef3'; ctx.fillRect(bx - 3, ground - 62, 6, 9); ctx.fillStyle = dark;   // window in the tower
    }
    ctx.fillRect(b1, ground - 66, b2 - b1, 4);                               // high walkway
    ctx.fillRect(x, road, w, 4);                                              // road deck
    ctx.strokeStyle = dark; ctx.lineWidth = 1.5;                              // chains
    ctx.beginPath(); ctx.moveTo(x, ground - 30); ctx.quadraticCurveTo(x + 40, road + 2, b1 - 7, ground - 60);
    ctx.moveTo(b2 + 7, ground - 60); ctx.quadraticCurveTo(x + w - 5, road - 6, x + w, ground - 26); ctx.stroke();

    // red double-decker bus driving over the bridge
    const busX = x - 30 + ((game.time * 14) % (w + 60));
    ctx.fillStyle = '#d7263d'; fillRound(busX, road - 13, 24, 13, 2);
    ctx.fillStyle = '#f3f6f8';
    for (let i = 0; i < 4; i++) { ctx.fillRect(busX + 2 + i * 5.5, road - 11, 4, 3); ctx.fillRect(busX + 2 + i * 5.5, road - 6, 4, 3); }
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(busX + 5, road + 1, 2, 0, Math.PI * 2); ctx.arc(busX + 19, road + 1, 2, 0, Math.PI * 2); ctx.fill();
  }

  // the river at the bottom, with glittering light
  ctx.fillStyle = '#6f93ad'; ctx.fillRect(x, ground, w, h - (ground - y));
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 6; i++) {
    const rx = x + ((i * 31 + game.time * 8) % w), ry = ground + 6 + (i % 3) * 6;
    ctx.fillRect(rx, ry, 8, 1.5);
  }
}

function drawWindow(x, y, floor, view) {
  const w = 150, h = 180;
  // sunbeam (drawn first, under the window frame)
  const beam = ctx.createLinearGradient(0, y, 0, floor);
  beam.addColorStop(0, 'rgba(255,244,200,0.35)'); beam.addColorStop(1, 'rgba(255,244,200,0.05)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 10); ctx.lineTo(x + w - 6, y + 10);
  ctx.lineTo(x + w + 190, floor); ctx.lineTo(x + 70, floor);
  ctx.fill();
  for (let i = 0; i < 14; i++) {                                               // dust motes
    const t = (i * 0.37 + game.time * 0.04) % 1;
    const px = x + 20 + (i * 53) % (w - 40) + t * 170;
    const py = y + 20 + t * (floor - y - 40) + Math.sin(game.time * 0.8 + i) * 6;
    ctx.fillStyle = 'rgba(255,250,225,' + (0.7 * Math.sin(Math.PI * t)) + ')';
    ctx.beginPath(); ctx.arc(px, py, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fdfbf6'; ctx.fillRect(x - 8, y - 8, w + 16, h + 16);        // frame
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();                           // the view outside stays inside the glass
  drawLondonView(x, y, w, h, view || 1);                                       // London outside!
  ctx.fillStyle = 'rgba(255,255,255,0.25)';                                    // glass reflection
  ctx.beginPath(); ctx.moveTo(x + 10, y + h); ctx.lineTo(x + 40, y); ctx.lineTo(x + 58, y); ctx.lineTo(x + 28, y + h); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fdfbf6';                                                   // window bars
  ctx.fillRect(x + w / 2 - 3, y, 6, h);
  ctx.fillRect(x, y + h / 2 - 3, w, 6);
  ctx.fillStyle = '#b2433a';                                                   // curtains
  ctx.fillRect(x - 26, y - 16, 30, h + 40);
  ctx.fillRect(x + w - 4, y - 16, 30, h + 40);
  ctx.fillStyle = '#93362f';
  for (const cx of [x - 18, x - 6, x + w + 4, x + w + 16]) ctx.fillRect(cx, y - 16, 3, h + 40);
  ctx.fillStyle = '#8a8a8a'; ctx.fillRect(x - 34, y - 20, w + 68, 5);          // curtain rod
  ctx.fillStyle = '#f0ebe0'; ctx.fillRect(x - 14, y + h + 6, w + 28, 8);       // window sill
  ctx.fillStyle = '#c9744a';                                                   // little cactus pot on the sill
  ctx.beginPath(); ctx.moveTo(x + w - 40, y + h + 6); ctx.lineTo(x + w - 22, y + h + 6); ctx.lineTo(x + w - 25, y + h - 8); ctx.lineTo(x + w - 37, y + h - 8); ctx.fill();
  ctx.fillStyle = '#5a9a5a';
  fillRound(x + w - 35, y + h - 26, 8, 20, 4);
  fillRound(x + w - 40, y + h - 20, 5, 9, 2.5);
}

// Wall clock with ticking hands.
function drawClock(x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.arc(x + 3, y + 4, 36, 0, Math.PI * 2); ctx.fill();      // shadow on the wall
  ctx.fillStyle = '#7a4a22'; ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf8ee'; ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a4030';
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, r1 = i % 3 ? 25 : 22;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-1, -28, 2, 28 - r1); ctx.restore();
  }
  const sec = Math.floor(game.time) % 60, min = (game.time / 60) % 60;
  const hand = (angle, len, width, color) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = color; ctx.fillRect(-width / 2, -len, width, len + 4); ctx.restore();
  };
  hand((min / 12 + 3.3) * Math.PI / 6 * 1, 15, 3, '#3a2a1a');                 // hour
  hand(min * Math.PI / 30, 22, 2, '#3a2a1a');                                 // minute
  hand(sec * Math.PI / 30, 25, 1, '#c0392b');                                 // second (ticks)
  ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
}

// A few framed photos: the guinea pig itself, a heart and a carrot.
function drawGallery(x, y) {
  const frame = (fx, fy, fw, fh, color) => {
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(fx + 3, fy + 4, fw, fh);
    ctx.fillStyle = color; ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = '#fbf6ea'; ctx.fillRect(fx + 5, fy + 5, fw - 10, fh - 10);
  };
  frame(x, y, 62, 74, '#3d3d3d');                                           // portrait of the hero
  ctx.fillStyle = '#cfe8f5'; ctx.fillRect(x + 9, y + 9, 44, 56);
  ctx.save(); ctx.translate(x + 31, y + 52); ctx.scale(1.1, 1.1); drawGuineaPig(null, false); ctx.restore();
  frame(x + 76, y + 6, 40, 40, '#b0473c');                                   // heart
  ctx.fillStyle = '#e45b7a';
  ctx.beginPath(); ctx.moveTo(x + 96, y + 37);
  ctx.bezierCurveTo(x + 80, y + 26, x + 86, y + 14, x + 96, y + 22);
  ctx.bezierCurveTo(x + 106, y + 14, x + 112, y + 26, x + 96, y + 37); ctx.fill();
  ctx.save(); ctx.translate(x + 70, y + 58); ctx.scale(0.55, 0.55); drawPicture(6, 6); ctx.restore();   // carrot
}

// Embroidery hoop saying HOME
function drawHoop(x, y) {
  ctx.strokeStyle = '#b98b5a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 52); ctx.lineTo(x, y - 34); ctx.stroke();   // string
  ctx.fillStyle = '#c99a63'; ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbf3e2'; ctx.beginPath(); ctx.arc(x, y, 29, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c99a63'; ctx.fillRect(x - 3, y - 38, 6, 7);
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b0473c'; ctx.fillText('HOME', x, y - 4);
  ctx.fillStyle = '#e45b7a';
  ctx.beginPath(); ctx.moveTo(x, y + 18);
  ctx.bezierCurveTo(x - 9, y + 11, x - 6, y + 4, x, y + 9);
  ctx.bezierCurveTo(x + 6, y + 4, x + 9, y + 11, x, y + 18); ctx.fill();
  ctx.strokeStyle = 'rgba(120,150,90,0.8)'; ctx.lineWidth = 1.5;               // little stitched vines
  ctx.beginPath(); ctx.arc(x, y, 23, 0.55 * Math.PI, 0.95 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 23, 0.05 * Math.PI, 0.45 * Math.PI); ctx.stroke();
}

// Painting of a very proud cat wearing a crown (hint: the cat rules this house)
function drawCatPainting(x, y) {
  const w = 110, h = 130;
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(x + 4, y + 5, w, h);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(x, y, w, h);                          // gold frame
  ctx.fillStyle = '#e8c547'; ctx.fillRect(x + 4, y + 4, w - 8, 4);
  ctx.fillStyle = '#5b1f2a'; ctx.fillRect(x + 12, y + 12, w - 24, h - 24);       // dark red background
  const cx = x + w / 2, cy = y + 76;
  ctx.fillStyle = '#e08a3c';
  ctx.beginPath(); ctx.ellipse(cx, cy + 34, 34, 20, 0, Math.PI, 0); ctx.fill();   // shoulders
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();               // head
  ctx.beginPath(); ctx.moveTo(cx - 22, cy - 6); ctx.lineTo(cx - 18, cy - 32); ctx.lineTo(cx - 4, cy - 20); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 22, cy - 6); ctx.lineTo(cx + 18, cy - 32); ctx.lineTo(cx + 4, cy - 20); ctx.fill();
  ctx.fillStyle = '#d6f25a';
  ctx.beginPath(); ctx.ellipse(cx - 9, cy - 2, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 9, cy - 2, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(cx - 10, cy - 6, 2, 8); ctx.fillRect(cx + 8, cy - 6, 2, 8);
  ctx.fillStyle = '#f29aa8'; ctx.beginPath(); ctx.arc(cx, cy + 7, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5c518';                                                       // the crown
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 24); ctx.lineTo(cx - 14, cy - 38); ctx.lineTo(cx - 7, cy - 30);
  ctx.lineTo(cx, cy - 42); ctx.lineTo(cx + 7, cy - 30); ctx.lineTo(cx + 14, cy - 38); ctx.lineTo(cx + 14, cy - 24);
  ctx.fill();
  ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(cx, cy - 30, 2, 0, Math.PI * 2); ctx.fill();
}

// Big potted plant standing on the floor by the wall
function drawPlant(x, floor) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.ellipse(x, floor - 2, 34, 5, 0, 0, Math.PI * 2); ctx.fill();
  const leaf = (lx, ly, len, ang, color) => {
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(ang);
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ctx.stroke();
    ctx.restore();
  };
  const sway = Math.sin(game.time * 0.8) * 0.03, base = floor - 54;
  [[-0.9, 70, '#3f7d4a'], [-0.45, 92, '#4f9a5a'], [0.05, 104, '#3f7d4a'], [0.5, 90, '#5aa864'], [0.95, 68, '#4f9a5a']]
    .forEach(([a, len, col]) => leaf(x, base, len, a + sway, col));
  ctx.fillStyle = '#c9744a';                                                     // terracotta pot
  ctx.beginPath(); ctx.moveTo(x - 28, base); ctx.lineTo(x + 28, base); ctx.lineTo(x + 21, floor); ctx.lineTo(x - 21, floor); ctx.fill();
  ctx.fillStyle = '#b5633d'; ctx.fillRect(x - 30, base - 6, 60, 10);
}

// Coat hooks by the front door: a coat, a striped scarf and a dog lead nobody uses
function drawCoats(x, y, floor) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + 3, y + 3, 130, 14);
  ctx.fillStyle = '#8a5a32'; fillRound(x, y, 130, 14, 3);                        // board
  ctx.fillStyle = '#d4a017';
  for (const hx of [22, 65, 108]) fillRound(x + hx - 3, y + 8, 6, 14, 3);        // hooks
  ctx.fillStyle = '#2f5d8a';                                                      // coat
  ctx.beginPath(); ctx.moveTo(x + 14, y + 18); ctx.lineTo(x + 30, y + 18); ctx.lineTo(x + 44, y + 130); ctx.lineTo(x + 0, y + 130); ctx.fill();
  ctx.fillStyle = '#244a6e'; ctx.fillRect(x + 21, y + 22, 2, 106);
  ctx.fillStyle = '#d4a017'; for (const by of [50, 75, 100]) { ctx.beginPath(); ctx.arc(x + 26, y + by, 2, 0, Math.PI * 2); ctx.fill(); }
  for (let i = 0; i < 7; i++) {                                                   // scarf
    ctx.fillStyle = i % 2 ? '#f3ede0' : '#c0392b';
    ctx.fillRect(x + 60, y + 20 + i * 12, 10, 12);
  }
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 3;                                 // umbrella hanging by its handle
  ctx.beginPath(); ctx.arc(x + 104, y + 26, 5, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#f1c40f';
  ctx.beginPath(); ctx.moveTo(x + 109, y + 26); ctx.lineTo(x + 120, y + 110); ctx.lineTo(x + 98, y + 110); ctx.fill();
  ctx.fillStyle = '#d4ac0d'; ctx.fillRect(x + 108, y + 30, 2, 80);
}

// Hanging ceiling lamp with a warm glow
function drawLamp(x, ceil) {
  const sway = 0, ly = ceil + 80;                                                 // (the lamps hang still)
  ctx.strokeStyle = '#4a4a4a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, ceil); ctx.lineTo(x + sway, ly); ctx.stroke();
  const glow = ctx.createRadialGradient(x + sway, ly + 22, 4, x + sway, ly + 22, 150);
  glow.addColorStop(0, 'rgba(255,225,150,0.55)'); glow.addColorStop(1, 'rgba(255,225,150,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + sway, ly + 22, 150, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8a33c';                                                      // shade
  ctx.beginPath(); ctx.moveTo(x + sway - 10, ly); ctx.lineTo(x + sway + 10, ly); ctx.lineTo(x + sway + 26, ly + 24); ctx.lineTo(x + sway - 26, ly + 24); ctx.fill();
  ctx.fillStyle = '#f6c56b'; ctx.fillRect(x + sway - 26, ly + 21, 52, 3);
  ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(x + sway, ly + 26, 6, 0, Math.PI); ctx.fill();   // bulb
}

function drawPicture(x, y) {
  ctx.fillStyle = '#7a4a22'; ctx.fillRect(x - 6, y - 6, 102, 82);             // frame
  ctx.fillStyle = '#fff4d6'; ctx.fillRect(x, y, 90, 70);
  ctx.fillStyle = '#e8902e';                                                   // a carrot, of course
  ctx.beginPath(); ctx.moveTo(x + 30, y + 22); ctx.lineTo(x + 62, y + 30); ctx.lineTo(x + 34, y + 38); ctx.fill();
  ctx.fillStyle = '#4caf50';
  ctx.beginPath(); ctx.ellipse(x + 26, y + 26, 7, 3, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 26, y + 33, 7, 3, 0.6, 0, Math.PI * 2); ctx.fill();
}

function drawHouseTile(lv, t, tx, ty, x, y) {
  if (t === '#') {                                   // wooden floor / furniture
    ctx.fillStyle = '#a8703c'; ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#8d5c30';
    ctx.fillRect(x, y + 15, TILE, 2);                // plank seams
    ctx.fillRect(x, y + 31, TILE, 1);
    ctx.fillRect(x + (tx * 13 + ty * 7) % 24 + 4, y, 2, 15);      // board joints
    ctx.fillRect(x + (tx * 7 + ty * 11) % 24 + 4, y + 17, 2, 14);
    if (tileAt(lv, tx, ty - 1) !== '#') {            // polished top edge
      ctx.fillStyle = '#c98a4e'; ctx.fillRect(x, y, TILE, 4);
    }
  } else if (t === '-') {                            // wall shelf with brackets
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x, y, TILE, 8);
    ctx.fillStyle = '#cfc8b8'; ctx.fillRect(x, y + 8, TILE, 2);
    ctx.fillStyle = '#9a9a9a';
    const bracket = bx => {
      ctx.beginPath(); ctx.moveTo(bx, y + 10); ctx.lineTo(bx + 7, y + 10); ctx.lineTo(bx, y + 20); ctx.fill();
    };
    if (tileAt(lv, tx - 1, ty) !== '-') bracket(x + 4);
    if (tileAt(lv, tx + 1, ty) !== '-') bracket(x + TILE - 11);
  } else if (t === '^') {                            // thumbtack, point up
    // Only one thumbtack is drawn per tile (less cluttered), but the whole
    // tile is still dangerous exactly as before – see touchesSpikes() in player.js.
    const colors = ['#e53935', '#1e88e5', '#43a047', '#fdd835'];
    const cx = x + TILE / 2 + ((tx * 7) % 9) - 4;    // slightly scattered, not in a perfect row
    ctx.fillStyle = '#6b737d';                       // pin (dark, so it's easy to see)
    ctx.beginPath(); ctx.moveTo(cx - 2.5, y + TILE - 5); ctx.lineTo(cx + 2.5, y + TILE - 5); ctx.lineTo(cx, y + TILE / 2 - 2); ctx.fill();
    ctx.fillStyle = colors[tx % 4];                  // head
    ctx.beginPath(); ctx.ellipse(cx, y + TILE - 4, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(cx - 2, y + TILE - 5, 2.5, 1, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------------
//  Furniture (S sofa, H chair, B bookcase, T table)
// ---------------------------------------------------------------------
function fillRound(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }

function drawFurniture(f) {
  if (f.kind === 'sofa') drawSofa(f);
  else if (f.kind === 'chair') drawChair(f);
  else if (f.kind === 'bookcase') drawBookcase(f);
  else if (f.kind === 'table') drawTable(f);
  else if (f.kind === 'cattree') drawCatTree(f);
  else if (f.kind === 'suitcase') drawSuitcases(f);
  else if (STREET_THINGS[f.kind]) STREET_THINGS[f.kind](f);     // taxi, phone box, bus, ... (js/street.js)
}

// Cat tree platform: plush top on a sisal-rope post down to the floor.
// Lower platforms have a dangling toy, the highest one has a sleeping cat.
function drawCatTree(f) {
  const { x, y, w, floorY } = f;
  const px = x + w / 2 - 7;
  ctx.fillStyle = '#d9c08f'; ctx.fillRect(px, y + 8, 14, floorY - y - 8);      // sisal post
  ctx.strokeStyle = '#b89a62'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let ry = y + 12; ry < floorY; ry += 5) { ctx.moveTo(px, ry); ctx.lineTo(px + 14, ry - 3); }
  ctx.stroke();
  ctx.fillStyle = '#8e86a3'; fillRound(px - 20, floorY - 8, 54, 8, 3);          // plush base

  ctx.fillStyle = '#a9a1bd'; fillRound(x, y, w, 11, 5);                          // plush platform
  ctx.fillStyle = '#8e86a3'; ctx.fillRect(x + 3, y + 8, w - 6, 3);
  ctx.fillStyle = '#bdb6cf';                                                     // fluffy edge
  for (let bx = x + 5; bx < x + w - 2; bx += 7) { ctx.beginPath(); ctx.arc(bx, y + 1, 3, Math.PI, 0); ctx.fill(); }

  if (f.top) return;   // the cat sleeps here (drawn separately, it can wake up)

  const tx = x + w - 10, sway = Math.sin(game.time * 2 + x) * 4;                // dangling toy
  ctx.strokeStyle = '#7a6f8f'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(tx, y + 10); ctx.lineTo(tx + sway, y + 34); ctx.stroke();
  ctx.fillStyle = '#e84a8a';
  ctx.beginPath(); ctx.arc(tx + sway, y + 38, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff9cc4';
  ctx.beginPath(); ctx.arc(tx + sway - 1.5, y + 36.5, 2, 0, Math.PI * 2); ctx.fill();
}

// The cat: asleep, waking up ("!"), or running after the guinea pig.
function drawCat(c) {
  const size = c.w / 44;                                     // the drawing is made for 44 px width
  if (c.state === 'sleep') {
    ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h); ctx.scale(size, size);
    drawSleepingCat(0, 0);
    ctx.restore();
    return;
  }
  const ORANGE = '#e08a3c', DARK = '#b8682a', LEG = '#c97632';
  const running = c.state === 'chase' && c.onGround && Math.abs(c.vx) > 20;
  const angry = c.state === 'waking';                        // arched back, puffed-up tail
  const ph = c.anim * 16;

  ctx.save();
  ctx.translate(c.x + c.w / 2, c.y + c.h);
  ctx.scale(c.dir * size, size);                             // faces the guinea pig
  if (angry) ctx.translate(Math.sin(c.anim * 40) * 0.4, 0);  // trembling with rage

  ctx.strokeStyle = ORANGE; ctx.lineWidth = angry ? 9 : 5; ctx.lineCap = 'round';   // tail
  ctx.beginPath(); ctx.moveTo(-17, -14);
  if (angry) ctx.quadraticCurveTo(-24, -24, -21, -36);       // straight up and bushy
  else ctx.quadraticCurveTo(-30, -18, -27 + Math.sin(c.anim * 8) * 4, -34);
  ctx.stroke();

  ctx.fillStyle = LEG;                                       // legs
  [-13, -7, 8, 14].forEach((lx, i) => {
    let off = 0, lift = 0;
    if (!c.onGround) off = lx < 0 ? -4 : 4;                  // stretched out mid-jump
    else if (running) { const s = Math.sin(ph + (i % 2) * Math.PI + (lx < 0 ? 0 : Math.PI / 2)); off = s * 4; lift = Math.max(0, s) * 3; }
    ctx.fillRect(lx + off - 2, -9 - lift, 4, 9);
  });

  ctx.fillStyle = ORANGE;                                    // body (arched up when angry)
  ctx.beginPath();
  if (angry) ctx.ellipse(0, -16, 18, 10, 0, Math.PI, 0); else ctx.ellipse(0, -14, 19, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (angry) ctx.fillRect(-18, -16, 36, 8);
  ctx.strokeStyle = DARK; ctx.lineWidth = 2;                 // stripes
  ctx.beginPath();
  for (const sx of [-8, -1, 6]) { ctx.moveTo(sx, -21); ctx.lineTo(sx + 2, -15); }
  ctx.stroke();

  const hx = 17, hy = -21;                                   // head
  ctx.fillStyle = ORANGE;
  ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 7, hy - 3); ctx.lineTo(hx - 6, hy - 13); ctx.lineTo(hx - 1, hy - 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 1, hy - 7); ctx.lineTo(hx + 5, hy - 13); ctx.lineTo(hx + 7, hy - 3); ctx.fill();
  ctx.fillStyle = '#d6f25a';                                 // eyes (wide open!)
  ctx.beginPath(); ctx.ellipse(hx + 3, hy - 2, 2.6, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.fillRect(hx + 2.4, hy - 4.5, 1.4, 5);                  // slit pupil
  if (angry) {                                               // angry brow + open hissing mouth
    ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(hx, hy - 6); ctx.lineTo(hx + 6, hy - 4); ctx.stroke();
    ctx.fillStyle = '#7a1f2b';
    ctx.beginPath(); ctx.moveTo(hx + 3, hy + 3); ctx.lineTo(hx + 8, hy + 3); ctx.lineTo(hx + 5, hy + 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(hx + 4, hy + 3, 1, 1.5); ctx.fillRect(hx + 6.5, hy + 3, 1, 1.5);   // fangs
  }
  ctx.fillStyle = '#f29aa8';
  ctx.beginPath(); ctx.arc(hx + 7.5, hy + 2, 1.4, 0, Math.PI * 2); ctx.fill();   // nose
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.8;                // whiskers
  ctx.beginPath();
  ctx.moveTo(hx + 6, hy + 3); ctx.lineTo(hx + 14, hy + 1);
  ctx.moveTo(hx + 6, hy + 4); ctx.lineTo(hx + 14, hy + 5);
  ctx.stroke();
  ctx.restore();

  if (c.state === 'waking') {                                // startled "!"
    text('!', c.x + c.w / 2, c.y - 22 + Math.sin(c.anim * 20) * 2, 26, 'center', '#ff5252');
  }
}

// Ginger cat curled up asleep (touch it and it wakes up!)
function drawSleepingCat(cx, floor) {
  const breathe = Math.sin(game.time * 2) * 0.8;
  ctx.fillStyle = '#e08a3c';
  ctx.beginPath(); ctx.ellipse(cx, floor - 10 - breathe / 2, 22, 11 + breathe / 2, 0, Math.PI, 0); ctx.fill();   // body
  ctx.fillRect(cx - 22, floor - 10, 44, 10);
  ctx.strokeStyle = '#e08a3c'; ctx.lineWidth = 6; ctx.lineCap = 'round';                                    // tail around
  ctx.beginPath(); ctx.moveTo(cx + 20, floor - 3); ctx.quadraticCurveTo(cx + 2, floor + 1, cx - 12, floor - 3); ctx.stroke();
  ctx.strokeStyle = '#b8682a'; ctx.lineWidth = 2;                                                            // stripes
  ctx.beginPath();
  for (const sx of [-6, 2, 10]) { ctx.moveTo(cx + sx, floor - 20 - breathe); ctx.lineTo(cx + sx + 3, floor - 11); }
  ctx.stroke();
  const hx = cx - 18, hy = floor - 10;                                                                       // head
  ctx.fillStyle = '#e08a3c';
  ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 8, hy - 4); ctx.lineTo(hx - 7, hy - 14); ctx.lineTo(hx - 1, hy - 8); ctx.fill();   // ears
  ctx.beginPath(); ctx.moveTo(hx + 1, hy - 8); ctx.lineTo(hx + 6, hy - 14); ctx.lineTo(hx + 8, hy - 4); ctx.fill();
  ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 1.2; ctx.lineCap = 'butt';                                     // closed eyes
  ctx.beginPath();
  ctx.arc(hx - 4, hy - 1, 2.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.moveTo(hx + 5.9, hy - 0.4);
  ctx.arc(hx + 4, hy - 1, 2.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#f29aa8'; ctx.beginPath(); ctx.arc(hx, hy + 3, 1.3, 0, Math.PI * 2); ctx.fill();           // nose
  const z = (game.time * 0.6) % 1;                                                                           // "z z z"
  ctx.globalAlpha = 1 - z;
  text('z', hx + 6 + z * 10, hy - 18 - z * 22, 12 + z * 6, 'center', '#6a6f86');
  ctx.globalAlpha = 1;
}

function drawSofa(f) {
  const { x, y, w, h } = f;
  ctx.fillStyle = '#2f6672'; fillRound(x + 12, y - 30, w - 24, 44, 12);     // backrest (behind the seat)
  ctx.fillStyle = '#3f7f8c'; fillRound(x, y + 6, w, h - 14, 8);              // base
  const n = Math.max(1, Math.round((w - 40) / 56)), cw = (w - 40) / n;       // seat cushions
  ctx.fillStyle = '#56a0ae';
  for (let i = 0; i < n; i++) fillRound(x + 20 + i * cw + 1, y, cw - 2, 18, 6);
  ctx.fillStyle = '#356f7b';                                                  // armrests
  fillRound(x, y, 22, h - 10, 9);
  fillRound(x + w - 22, y, 22, h - 10, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';                                   // cushion shine
  for (let i = 0; i < n; i++) fillRound(x + 26 + i * cw, y + 3, cw - 14, 4, 2);
  ctx.fillStyle = '#5b3a1e';                                                  // little legs
  ctx.fillRect(x + 8, y + h - 8, 6, 8);
  ctx.fillRect(x + w - 14, y + h - 8, 6, 8);
}

// Wooden dining chair seen from the side: the back leg continues up into the
// backrest (leaning back a little), spindles in the back, a checked seat cushion.
function drawChair(f) {
  const { x, y, w, h } = f;
  const WOOD = '#9a6234', DARK = '#6e4423', LIGHT = '#c08850';
  const floor = y + h;

  // backrest: back post + front post of the back, top rail, spindles
  const bx = x + 4;                                      // back of the chair
  ctx.fillStyle = DARK;                                  // back post, leaning back
  ctx.beginPath();
  ctx.moveTo(bx + 1, floor); ctx.lineTo(bx + 7, floor);
  ctx.lineTo(bx + 8, y + 4); ctx.lineTo(bx + 4, y - 44);
  ctx.lineTo(bx - 2, y - 44); ctx.lineTo(bx + 2, y + 4);
  ctx.fill();
  ctx.fillStyle = WOOD;
  fillRound(bx - 4, y - 50, 30, 9, 4);                   // curved top rail
  ctx.fillStyle = LIGHT; ctx.fillRect(bx - 1, y - 49, 24, 2);
  ctx.fillStyle = WOOD;
  for (const sx of [6, 12, 18]) {                        // spindles
    ctx.beginPath();
    ctx.moveTo(bx + sx - 1.5 - (sx / 18) * 2, y - 41); ctx.lineTo(bx + sx + 1.5 - (sx / 18) * 2, y - 41);
    ctx.lineTo(bx + sx + 2, y); ctx.lineTo(bx + sx - 1, y);
    ctx.fill();
  }
  ctx.fillStyle = WOOD; fillRound(bx - 2, y - 14, 26, 4, 2);    // lower back rail

  // legs, slightly splayed, with a stretcher bar between them
  ctx.fillStyle = WOOD;
  ctx.beginPath();                                       // front leg
  ctx.moveTo(x + w - 12, y + 10); ctx.lineTo(x + w - 6, y + 10);
  ctx.lineTo(x + w - 4, floor); ctx.lineTo(x + w - 9, floor);
  ctx.fill();
  ctx.fillStyle = DARK; ctx.fillRect(x + 8, floor - 11, w - 18, 3);   // stretcher
  ctx.fillStyle = LIGHT;                                               // highlight along the front leg
  ctx.beginPath();
  ctx.moveTo(x + w - 11, y + 12); ctx.lineTo(x + w - 9.5, y + 12);
  ctx.lineTo(x + w - 6.5, floor - 1); ctx.lineTo(x + w - 8, floor - 1);
  ctx.fill();

  // seat board with a rounded front edge
  ctx.fillStyle = WOOD; fillRound(x, y + 5, w, 7, 3);
  ctx.fillStyle = DARK; ctx.fillRect(x + 2, y + 10, w - 4, 2);

  // checked seat cushion
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 2, y, w - 4, 7, 3); ctx.clip();
  ctx.fillStyle = '#f3ede0'; ctx.fillRect(x, y, w, 7);
  ctx.fillStyle = '#c0392b';
  for (let cx = x + 2; cx < x + w; cx += 8) ctx.fillRect(cx, y, 4, 7);
  ctx.fillStyle = 'rgba(192,57,43,0.45)'; ctx.fillRect(x, y + 2, w, 3);
  ctx.restore();
}

function drawBookcase(f) {
  const { x, y, w, h } = f;
  ctx.fillStyle = '#6e4423'; ctx.fillRect(x, y, w, h);              // frame
  ctx.fillStyle = '#3f2613'; ctx.fillRect(x + 5, y + 5, w - 10, h - 10);   // dark inside
  const colors = ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#d35400', '#ecf0f1'];
  const shelves = Math.max(1, Math.round(h / TILE)), sh = (h - 10) / shelves;
  for (let s = 0; s < shelves; s++) {
    const floor = y + 5 + (s + 1) * sh - 4;
    let bx = x + 7, i = 0;
    while (true) {                                                  // books of varying size
      const r = ((s * 7 + i * 13 + x) * 2654435761 % 1000) / 1000;
      const bw = 5 + Math.floor(r * 5), bh = sh * (0.55 + r * 0.3);
      if (bx + bw > x + w - 7) break;
      ctx.fillStyle = colors[(s * 3 + i) % colors.length];
      ctx.fillRect(bx, floor - bh, bw, bh);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(bx, floor - bh + 3, bw, 2);   // spine stripe
      bx += bw + 1 + (r > 0.85 ? 6 : 0);
      i++;
    }
    ctx.fillStyle = '#6e4423'; ctx.fillRect(x + 5, floor, w - 10, 4);   // shelf board
  }
  ctx.fillStyle = '#8a5a32'; ctx.fillRect(x - 3, y, w + 6, 6);           // top trim
}

function drawTable(f) {
  const { x, y, w, floorY } = f;
  ctx.fillStyle = '#7a4a26';                                       // legs down to the floor
  ctx.fillRect(x + 6, y + 8, 7, floorY - y - 8);
  ctx.fillRect(x + w - 13, y + 8, 7, floorY - y - 8);
  ctx.fillStyle = '#f3f0e8'; ctx.fillRect(x - 4, y, w + 8, 8);     // tablecloth
  ctx.fillStyle = '#d9534f';
  for (let cx = x - 4; cx < x + w + 4; cx += 12) ctx.fillRect(cx, y, 6, 8);
  ctx.beginPath();                                                  // hanging cloth edge
  for (let cx = x - 4; cx < x + w + 4; cx += 12) { ctx.moveTo(cx, y + 8); ctx.lineTo(cx + 6, y + 14); ctx.lineTo(cx + 12, y + 8); }
  ctx.fillStyle = '#f3f0e8'; ctx.fill();
}

// ---------------------------------------------------------------------
//  Starting cage (back part behind the guinea pig, front bars over it)
// ---------------------------------------------------------------------
// Back part: everything inside the cage, behind the guinea pig.
function drawCageBack(c) {
  const { x, y, w, h } = c, bottom = y + h, trayTop = bottom - 14;

  ctx.fillStyle = 'rgba(40,25,10,0.25)';                                    // shadow on the floor
  ctx.beginPath(); ctx.ellipse(x + w / 2 + 6, bottom, w / 2 + 14, 5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#2a7584'; fillRound(x, bottom - 26, w, 26, 6);           // back wall of the plastic tray
  ctx.fillStyle = '#e8f6f9';                                                // soft pale back so the inside looks cosy
  ctx.globalAlpha = 0.18; fillRound(x + 3, y + 6, w - 6, h - 32, 6); ctx.globalAlpha = 1;

  // back wire mesh (thin and dim, it's further away)
  ctx.strokeStyle = 'rgba(150,160,172,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let bx = x + 5; bx < x + w - 2; bx += 8) { ctx.moveTo(bx, y + 6); ctx.lineTo(bx, bottom - 24); }
  for (const wy of [y + 22, y + 44]) { ctx.moveTo(x + 2, wy); ctx.lineTo(x + w - 2, wy); }
  ctx.stroke();

  // hay rack on the back wall, stuffed with hay
  const rx = x + 58, ry = y + 14;
  ctx.fillStyle = '#e3c75f';
  ctx.beginPath(); ctx.ellipse(rx + 16, ry + 2, 18, 7, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#c9a94a'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) { const hx = rx + i * 4; ctx.moveTo(hx, ry + 2); ctx.lineTo(hx + (i % 2 ? 4 : -3), ry - 7 - (i % 3) * 2); }
  ctx.stroke();
  ctx.strokeStyle = '#8f99a4'; ctx.lineWidth = 1.5;                         // the V-shaped wire rack
  ctx.beginPath(); ctx.moveTo(rx - 2, ry); ctx.lineTo(rx + 16, ry + 16); ctx.lineTo(rx + 34, ry); ctx.stroke();
  ctx.beginPath();
  for (let i = 1; i < 6; i++) { ctx.moveTo(rx - 2 + i * 6, ry); ctx.lineTo(rx + 16, ry + 16); }
  ctx.stroke();

  // water bottle in a holder, with a metal spout and a little bubble
  const bx = x + w - 36, by = y + 8;
  ctx.fillStyle = '#9aa3ad'; ctx.fillRect(bx - 2, by + 14, 18, 3);          // holder clip
  const water = ctx.createLinearGradient(bx, 0, bx + 14, 0);
  water.addColorStop(0, 'rgba(150,205,245,0.9)'); water.addColorStop(1, 'rgba(90,160,220,0.9)');
  ctx.fillStyle = 'rgba(230,245,255,0.6)'; fillRound(bx, by, 14, 34, 5);    // bottle
  ctx.fillStyle = water; fillRound(bx + 1, by + 10, 12, 23, 4);             // water inside
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  const bub = (game.time * 10) % 20;
  ctx.beginPath(); ctx.arc(bx + 7, by + 30 - bub, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(bx + 3, by + 3, 2, 26);   // shine
  ctx.fillStyle = '#e74c3c'; fillRound(bx + 2, by + 33, 10, 5, 2);          // cap
  ctx.strokeStyle = '#b8c0c8'; ctx.lineWidth = 2.5;                         // spout
  ctx.beginPath(); ctx.moveTo(bx + 7, by + 38); ctx.lineTo(bx + 3, by + 50); ctx.stroke();

  // bedding: fluffy wood shavings peeking over the tray edge
  ctx.fillStyle = '#e9d3a3';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(x + 8 + i * 16, trayTop + 1, 11, 5, 0, Math.PI, 0); ctx.fill(); }
  ctx.fillStyle = '#c9a874';
  for (let i = 0; i < 22; i++) ctx.fillRect(x + 6 + (i * 37) % (w - 12), trayTop - 3 + (i % 3), 3, 1.5);

  // wooden hideout with a round doorway
  const hx = x + 6, hb = trayTop + 2, hw = 40, hh = 26;
  ctx.fillStyle = '#c08a55'; ctx.fillRect(hx, hb - hh, hw, hh);
  ctx.fillStyle = '#a8743f';
  for (let i = 1; i < 4; i++) ctx.fillRect(hx, hb - hh + i * 7, hw, 1);     // planks
  ctx.fillStyle = '#3d2614';
  ctx.beginPath(); ctx.moveTo(hx + 12, hb); ctx.lineTo(hx + 12, hb - 11); ctx.arc(hx + 20, hb - 11, 8, Math.PI, 0); ctx.lineTo(hx + 28, hb); ctx.fill();
  ctx.fillStyle = '#7a4a26';                                                // roof
  ctx.beginPath(); ctx.moveTo(hx - 5, hb - hh + 1); ctx.lineTo(hx + hw / 2, hb - hh - 14); ctx.lineTo(hx + hw + 5, hb - hh + 1); ctx.fill();
  ctx.fillStyle = '#93603a'; ctx.fillRect(hx - 5, hb - hh - 1, hw + 10, 3);

  // ceramic food bowl full of veggies
  const fx = x + w - 54, fb = trayTop + 1;
  ctx.fillStyle = '#6abf69';                                                // lettuce
  ctx.beginPath(); ctx.ellipse(fx + 8, fb - 12, 7, 4, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8902e';                                                // carrot
  ctx.beginPath(); ctx.moveTo(fx + 12, fb - 11); ctx.lineTo(fx + 28, fb - 17); ctx.lineTo(fx + 14, fb - 7); ctx.fill();
  ctx.fillStyle = '#9ccc65';                                                // cucumber slice
  ctx.beginPath(); ctx.arc(fx + 21, fb - 10, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e6f5d0'; ctx.beginPath(); ctx.arc(fx + 21, fb - 10, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9534f';                                                // the bowl
  ctx.beginPath(); ctx.moveTo(fx, fb - 10); ctx.lineTo(fx + 30, fb - 10); ctx.lineTo(fx + 25, fb); ctx.lineTo(fx + 5, fb); ctx.fill();
  ctx.fillStyle = '#f08a86'; ctx.fillRect(fx, fb - 10, 30, 2.5);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 6px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('♥', fx + 15, fb - 4.5);
}

// Front part: wire bars and the plastic tray, drawn over the guinea pig.
function drawCageFront(c) {
  const { x, y, w, h } = c, bottom = y + h, trayTop = bottom - 14, doorTop = trayTop - 50;

  // front wire bars with a slight metal shine
  ctx.lineWidth = 1.4;
  for (let bx = x + 9; bx < x + w - 3; bx += 11) {
    ctx.strokeStyle = 'rgba(215,222,230,0.85)';
    ctx.beginPath(); ctx.moveTo(bx, y + 5); ctx.lineTo(bx, trayTop); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(bx - 0.6, y + 8); ctx.lineTo(bx - 0.6, y + 18); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(205,212,220,0.9)'; ctx.lineWidth = 1.6;          // cross wires
  ctx.beginPath();
  for (const wy of [y + 24, y + 48]) { ctx.moveTo(x + 2, wy); ctx.lineTo(x + w - 2, wy); }
  ctx.stroke();

  // sturdy frame with rounded corners; the right side is open (that's the door)
  ctx.strokeStyle = '#8f99a4'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, trayTop); ctx.lineTo(x, y + 10); ctx.quadraticCurveTo(x, y, x + 10, y);
  ctx.lineTo(x + w - 10, y); ctx.quadraticCurveTo(x + w, y, x + w, y + 10); ctx.lineTo(x + w, doorTop);
  ctx.stroke();
  ctx.strokeStyle = '#c4ccd4'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + 10, y + 1); ctx.lineTo(x + w - 10, y + 1); ctx.stroke();
  ctx.strokeStyle = '#8f99a4'; ctx.lineWidth = 3;                          // carry handle on top
  ctx.beginPath(); ctx.arc(x + w / 2, y, 14, Math.PI, 0); ctx.stroke();

  // the open door, folded down into a little wire ramp
  const r0x = x + w, r0y = trayTop, r1x = x + w + 46, r1y = bottom;
  ctx.strokeStyle = '#8f99a4'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(r0x, r0y - 6); ctx.lineTo(r1x, r1y - 6); ctx.moveTo(r0x, r0y); ctx.lineTo(r1x, r1y); ctx.stroke();
  ctx.strokeStyle = '#c4ccd4'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 1; i < 7; i++) {
    const t = i / 7, rx = r0x + (r1x - r0x) * t, ry = r0y + (r1y - r0y) * t;
    ctx.moveTo(rx, ry - 6); ctx.lineTo(rx, ry);
  }
  ctx.stroke();

  // front of the plastic tray: glossy teal with a rim and a heart sticker
  const tray = ctx.createLinearGradient(0, trayTop, 0, bottom);
  tray.addColorStop(0, '#46b3c4'); tray.addColorStop(1, '#2e8a99');
  ctx.fillStyle = tray; fillRound(x - 2, trayTop, w + 4, 14, 5);
  ctx.fillStyle = '#86d5e0'; fillRound(x - 2, trayTop, w + 4, 3, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; fillRound(x + 6, trayTop + 5, 30, 2, 1);
  const sx = x + w / 2, sy = trayTop + 8;
  ctx.fillStyle = '#ff7aa2';
  ctx.beginPath(); ctx.moveTo(sx, sy + 4);
  ctx.bezierCurveTo(sx - 6, sy, sx - 4, sy - 4, sx, sy - 1.5);
  ctx.bezierCurveTo(sx + 4, sy - 4, sx + 6, sy, sx, sy + 4); ctx.fill();
}

// ---------------------------------------------------------------------
//  Key and door
// ---------------------------------------------------------------------
function drawKeyShape(x, y, size, gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineCap = 'round';
  const shape = () => {
    ctx.beginPath(); ctx.arc(-6, 0, 5, 0, Math.PI * 2);       // ring
    ctx.moveTo(-1, 0); ctx.lineTo(12, 0);                     // shaft
    ctx.moveTo(8, 0); ctx.lineTo(8, 5);                       // teeth
    ctx.moveTo(11, 0); ctx.lineTo(11, 4);
    ctx.stroke();
  };
  if (gold) {
    ctx.strokeStyle = '#9c7410'; ctx.lineWidth = 5; shape();
    ctx.strokeStyle = '#f5c518'; ctx.lineWidth = 3; shape();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3; shape();
  }
  ctx.restore();
}

function drawKey(k) {
  const cx = k.x + k.w / 2, cy = k.y + k.h / 2 + Math.sin(game.time * 3) * 3;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);   // soft glow so it's easy to spot
  glow.addColorStop(0, 'rgba(255,230,120,0.6)');
  glow.addColorStop(1, 'rgba(255,230,120,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
  drawKeyShape(cx, cy, 1.2, true);
}

// Big front door (human-sized, so about 9× taller than the guinea pig).
// How far the cat flap is swung open during the ending scene (0 = shut, 1 = fully open)
function cutsceneFlap(t) {
  const open0 = CUTSCENE.WALK_END - 0.1, open1 = CUTSCENE.WALK_END + 0.15;
  if (t < open0) return 0;
  if (t < open1) return (t - open0) / (open1 - open0);                       // pushed open by the guinea pig
  if (t < CUTSCENE.THROUGH_END) return 1;
  const tt = t - CUTSCENE.THROUGH_END;                                      // swings back and forth, then stops
  return Math.abs(Math.cos(tt * 8)) * Math.exp(-tt * 3.5);
}

// Ending scene, part 2: the guinea pig squeezes through the flap and trots off
// onto the London pavement (seen through the opening, getting smaller as it goes away)
function drawPigThroughFlap(g, cs) {
  if (cs.t < CUTSCENE.WALK_END || cs.t > CUTSCENE.THROUGH_END) return;
  const k = (cs.t - CUTSCENE.WALK_END) / (CUTSCENE.THROUGH_END - CUTSCENE.WALK_END);
  const size = (game.player.w / 30) * (0.95 - 0.6 * k);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(g.x, g.y, g.w, g.h - 4, 4); ctx.clip();   // only visible inside the opening
  ctx.globalAlpha = 1 - 0.35 * k;
  ctx.translate(g.x + g.w / 2 + k * 4, g.y + g.h - 4 - k * 9);
  ctx.scale(size, size);
  drawGuineaPig(cs.t * 22, false);
  ctx.restore();
}

// Ending scene, part 1: the guinea pig walks up to the cat flap (drawn in front of the door)
function drawPigToFlap(p, cs) {
  if (cs.t >= CUTSCENE.WALK_END) return;
  const g = game.level.goal, floor = g.y + g.h;
  const from = cs.startX + p.w / 2, to = g.x + g.w / 2;
  const k0 = Math.max(0, Math.min(1, (cs.t - 0.25) / (CUTSCENE.WALK_END - 0.35)));
  const x = from + (to - from) * (k0 * k0 * (3 - 2 * k0));
  const walking = k0 > 0 && k0 < 1;
  ctx.fillStyle = 'rgba(40,25,10,0.28)';
  ctx.beginPath(); ctx.ellipse(x, floor, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  const size = p.w / 30, bob = walking ? Math.abs(Math.sin(cs.t * 11)) * 2 : 0;
  ctx.save();
  ctx.translate(x, floor - bob);
  ctx.scale(size, size);
  drawGuineaPig(walking ? cs.t * 22 : null, false);
  ctx.restore();
}

// The London street seen through the open cat flap, from guinea pig height:
// sky with the clock tower, the houses across the road, a red bus driving
// past now and then, and the pavement right outside the door.
function drawFlapView(x, y, w, h) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.clip();

  const sky = ctx.createLinearGradient(0, y, 0, y + h * 0.6);                // hazy London sky
  sky.addColorStop(0, '#8fc0e2'); sky.addColorStop(1, '#e6eef3');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  const cloudX = x + ((game.time * 4) % (w + 30)) - 15;                       // a cloud drifting by
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(cloudX, y + 5, 9, 3, 0, 0, Math.PI * 2); ctx.fill();

  const houses = y + h * 0.3, road = y + h * 0.66, kerb = y + h * 0.8;
  ctx.fillStyle = '#5d7083';                                                  // clock tower far away
  ctx.fillRect(x + 31, houses - 7, 5, 10);
  ctx.beginPath(); ctx.moveTo(x + 30.5, houses - 7); ctx.lineTo(x + 33.5, houses - 13); ctx.lineTo(x + 36.5, houses - 7); ctx.fill();
  ctx.fillStyle = '#fbf3d5'; ctx.beginPath(); ctx.arc(x + 33.5, houses - 4, 1.5, 0, Math.PI * 2); ctx.fill();

  // the terraced houses across the road: brick and cream, with chimneys and windows
  [['#a0523d', 0], ['#e9dcc0', 15], ['#8f4a37', 30]].forEach(([c, hx]) => {
    ctx.fillStyle = c; ctx.fillRect(x + hx, houses, 15, road - houses);
    ctx.fillRect(x + hx + 10, houses - 3, 3, 3);                              // chimney
    ctx.fillStyle = '#f6e7a8';                                                // warm lit windows
    ctx.fillRect(x + hx + 3, houses + 3, 3, 4); ctx.fillRect(x + hx + 9, houses + 3, 3, 4);
    ctx.fillStyle = '#2b2b33'; ctx.fillRect(x + hx + 6, road - 6, 3, 6);      // front door
  });
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(x, road, w, kerb - road);          // the road

  const busX = x + w + 10 - ((game.time * 30) % (w + 160));                   // red double-decker, now and then
  ctx.fillStyle = '#d7263d'; fillRound(busX, road - 10, 28, 13, 2);
  ctx.fillStyle = '#f3f6f8';
  for (let i = 0; i < 4; i++) { ctx.fillRect(busX + 3 + i * 6, road - 8, 4, 3); ctx.fillRect(busX + 3 + i * 6, road - 3, 4, 2.5); }
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(busX + 6, road + 3, 2, 0, Math.PI * 2); ctx.arc(busX + 22, road + 3, 2, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#c4beb2'; ctx.fillRect(x, kerb, w, y + h - kerb);        // pavement right outside
  ctx.fillStyle = '#a39d91'; ctx.fillRect(x, kerb, w, 1.5);
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 6 + i * 12, kerb + 2, 1, h);  // paving stone joints
  ctx.fillStyle = '#c8102e'; fillRound(x + w - 9, kerb - 9, 6, 13, 2);       // red post box
  ctx.fillStyle = '#1b1b1b'; ctx.fillRect(x + w - 8, kerb - 6, 4, 1);
  ctx.restore();
}

// ---------------------------------------------------------------------
//  The Euro Express train at the end of level 2. Its open door is the goal:
//  the guinea pig hops in, the door slides shut and the train leaves.
// ---------------------------------------------------------------------
const TRAIN = {
  WALK_END: 0.8,     // the guinea pig has walked to the door
  IN_END: 1.15,      // ...and hopped inside
  CLOSE_END: 1.6,    // the door has slid shut
  LEAVE: 1.9,        // the train starts moving
  ACCEL: 260,        // how fast it speeds up (pixels/s²)
  TOTAL: 4.6,        // then the level ends
};

function trainScene() { const cs = game.state === 'levelDone' ? game.cutscene : null; return cs && cs.kind === 'train' ? cs : null; }

function drawTrain(g) {
  const cs = trainScene(), t = cs ? cs.t : 0;
  const dx = t > TRAIN.LEAVE ? 0.5 * TRAIN.ACCEL * (t - TRAIN.LEAVE) ** 2 : 0;   // drives off to the right
  const doorX = g.x + g.w / 2 + dx, floor = g.y + g.h;
  const bodyL = doorX - 520, bodyR = doorX + 420, top = floor - 210, bottom = floor + 6;
  // the platform edge in front of the track
  ctx.fillStyle = '#e8c547'; ctx.fillRect(g.x - 700, floor - 2, 1500, 3);

  ctx.save(); ctx.translate(dx > 0 ? Math.sin(t * 40) * Math.min(1, dx / 50) * 0.6 : 0, 0);   // a little rattle when moving
  // body of the carriage + the long pointed nose at the front
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; fillRound(bodyL + 6, top + 8, bodyR - bodyL + 160, bottom - top, 26);
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.moveTo(bodyL, top + 30); ctx.quadraticCurveTo(bodyL, top, bodyL + 30, top);
  ctx.lineTo(bodyR, top); ctx.quadraticCurveTo(bodyR + 150, top + 30, bodyR + 170, bottom);
  ctx.lineTo(bodyL, bottom); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d2b5a'; ctx.fillRect(bodyL, top + 46, bodyR - bodyL + 40, 46);        // dark blue window band
  ctx.fillStyle = '#f2c200'; ctx.fillRect(bodyL, bottom - 30, bodyR - bodyL + 120, 12);    // yellow stripe
  ctx.beginPath(); ctx.moveTo(bodyR + 40, top + 46); ctx.lineTo(bodyR + 110, top + 46);   // yellow nose
  ctx.quadraticCurveTo(bodyR + 160, top + 80, bodyR + 170, bottom); ctx.lineTo(bodyR + 120, bottom); ctx.lineTo(bodyR + 40, top + 92); ctx.fill();
  ctx.fillStyle = '#9fc4e0';                                                               // windows
  for (let wx = bodyL + 20; wx < bodyR - 20; wx += 70) {
    if (Math.abs(wx + 25 - doorX) < 60) continue;                                          // not over the door
    fillRound(wx, top + 52, 50, 34, 8);
  }
  ctx.fillStyle = '#9fc4e0'; ctx.beginPath(); ctx.moveTo(bodyR + 50, top + 52); ctx.lineTo(bodyR + 100, top + 52); ctx.lineTo(bodyR + 128, top + 86); ctx.lineTo(bodyR + 50, top + 86); ctx.fill();   // driver's window
  ctx.fillStyle = '#1d2b5a'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('EURO EXPRESS', bodyL + 40, top + 24);
  ctx.fillStyle = '#c0392b'; ctx.fillText('LONDON – PARIS', bodyR - 200, top + 24);

  // the door: it slides shut behind the guinea pig
  const dw = 54, dh = 150, dLeft = doorX - dw / 2, dTop = floor - dh;
  const shut = !cs ? 0 : Math.max(0, Math.min(1, (t - TRAIN.IN_END) / (TRAIN.CLOSE_END - TRAIN.IN_END)));
  ctx.fillStyle = '#2b3244'; ctx.fillRect(dLeft, dTop, dw, dh);                            // inside of the train
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(dLeft + 4, dTop + 4, dw - 8, 24);                // warm light inside
  if (cs && t > TRAIN.WALK_END && t < TRAIN.IN_END + 0.05) drawPigIntoTrain(doorX, floor, (t - TRAIN.WALK_END) / (TRAIN.IN_END - TRAIN.WALK_END));
  const half = dw / 2 * shut;
  ctx.fillStyle = '#dfe4ea';
  ctx.fillRect(dLeft, dTop, half, dh); ctx.fillRect(dLeft + dw - half, dTop, half, dh);   // two sliding halves
  ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 2; ctx.strokeRect(dLeft - 1, dTop - 1, dw + 2, dh + 1);
  if (!cs || shut < 1) {                                                                    // green "open" light above the door
    circle(doorX, dTop - 10, 5, Math.floor(game.time * 3) % 2 ? '#2ecc71' : '#7dffb0');
  } else circle(doorX, dTop - 10, 5, '#e74c3c');
  ctx.restore();
}

// the guinea pig hopping up into the train (k = 0..1)
function drawPigIntoTrain(doorX, floor, k) {
  const size = game.player.w / 30;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - k * 0.9);
  ctx.translate(doorX - 4 + k * 6, floor - Math.sin(k * Math.PI) * 18 - k * 4);
  ctx.scale(size * (1 - k * 0.3), size * (1 - k * 0.3));
  drawGuineaPig(game.time * 22, k > 0.2 && k < 0.8);
  ctx.restore();
}

// ending scene, part 1: running along the platform to the train door
function drawPigToTrain(p, cs) {
  if (cs.t >= TRAIN.WALK_END) return;
  const g = game.level.goal, floor = g.y + g.h;
  const from = cs.startX + p.w / 2, to = g.x + g.w / 2;
  const k0 = Math.min(1, cs.t / TRAIN.WALK_END), x = from + (to - from) * (k0 * (2 - k0));
  const size = p.w / 30, bob = Math.abs(Math.sin(cs.t * 14)) * 2;
  ctx.fillStyle = 'rgba(40,25,10,0.28)';
  ctx.beginPath(); ctx.ellipse(x, floor, p.w / 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, floor - bob); ctx.scale((to >= from ? 1 : -1) * size, size);
  drawGuineaPig(cs.t * 22, false);
  ctx.restore();
}

// The roof of the house at the start of level 2: a white cornice with a gutter,
// a sloping slate roof with a little dormer window and a chimney stack with
// orange chimney pots, smoke curling out of them. top = top of the brick front.
function drawHouseRoof(fx, fw, top) {
  const rh = 52, y1 = top - 12 - rh;                              // roof from the cornice up to the ridge
  // chimney stack (behind the roof slope) – low enough to stay under the level name at the top
  const cx = fx + fw - 92, cTop = y1 - 22;
  ctx.fillStyle = '#9b4a37'; ctx.fillRect(cx, cTop, 48, top - cTop - 20);
  ctx.fillStyle = '#c9b8a6'; for (let r = cTop + 8; r < top - 20; r += 10) ctx.fillRect(cx, r, 48, 1);
  ctx.fillStyle = '#e8e2d6'; ctx.fillRect(cx - 4, cTop - 6, 56, 7);           // stone cap
  for (let i = 0; i < 3; i++) {                                                // chimney pots
    const px = cx + 6 + i * 14;
    ctx.fillStyle = '#c8642d'; ctx.fillRect(px, cTop - 20, 9, 14);
    ctx.fillStyle = '#a84f22'; ctx.fillRect(px - 1, cTop - 22, 11, 3);
  }
  for (let i = 0; i < 4; i++) {                                                // smoke curling up and drifting away
    const k = (game.time * 0.35 + i / 4) % 1;
    ctx.fillStyle = 'rgba(230,232,236,' + (0.5 * (1 - k)) + ')';
    ctx.beginPath(); ctx.arc(cx + 20 + k * 40 + Math.sin(game.time * 2 + i) * 4, cTop - 26 - k * 70, 6 + k * 14, 0, Math.PI * 2); ctx.fill();
  }
  // the slate roof
  ctx.fillStyle = '#56606b';
  ctx.beginPath(); ctx.moveTo(fx - 14, top - 12); ctx.lineTo(fx + fw + 14, top - 12); ctx.lineTo(fx + fw - 26, y1); ctx.lineTo(fx + 26, y1); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#48515b';                                                   // rows of slates
  for (let r = 0; r < rh; r += 9) {
    ctx.fillRect(fx - 20, y1 + r, fw + 40, 1.5);
    for (let s = (r / 9) % 2 ? 0 : 11; s < fw + 40; s += 22) ctx.fillRect(fx - 20 + s, y1 + r, 1.5, 9);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(fx - 20, y1, fw + 40, rh / 2);   // light catching the upper slates
  ctx.restore();
  ctx.fillStyle = '#3a424b'; ctx.fillRect(fx + 22, y1 - 4, fw - 44, 6);       // ridge
  // dormer window in the middle of the roof
  const dx = fx + fw / 2 - 30, dy = y1 + 8;
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(dx, dy, 60, 36);
  ctx.fillStyle = '#7e95a8'; ctx.fillRect(dx + 6, dy + 5, 48, 27);
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(dx + 28, dy + 5, 4, 27); ctx.fillRect(dx + 6, dy + 17, 48, 3);
  ctx.fillStyle = '#3a424b';
  ctx.beginPath(); ctx.moveTo(dx - 8, dy + 2); ctx.lineTo(dx + 30, dy - 16); ctx.lineTo(dx + 68, dy + 2); ctx.closePath(); ctx.fill();
  // white cornice and the black gutter along the front
  ctx.fillStyle = '#efe8da'; ctx.fillRect(fx - 10, top - 14, fw + 20, 14);
  ctx.fillStyle = '#d9d0bf'; ctx.fillRect(fx - 10, top - 3, fw + 20, 3);
  for (let i = 0; i < fw + 10; i += 16) { ctx.fillStyle = '#d9d0bf'; ctx.fillRect(fx - 4 + i, top - 1, 8, 4); }   // little brackets
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(fx - 14, top - 18, fw + 28, 5);     // gutter
  ctx.fillRect(fx + fw - 4, top - 14, 4, 292);                                // drainpipe down the corner
}

// The same front door seen from the street (start of level 2), set in the front of
// the brick house: the cat flap is still swinging after the guinea pig came through.
function drawHouseDoor(hd) {
  const x = hd.x, floor = hd.floor;
  const fw = 300, fh = 300, fx = x - fw / 2;                     // the house front around the door
  ctx.fillStyle = '#a5503a'; ctx.fillRect(fx, floor - fh, fw, fh);
  ctx.save(); ctx.beginPath(); ctx.rect(fx, floor - fh, fw, fh); ctx.clip();   // bricks stay inside the house front
  ctx.fillStyle = '#8f4433';
  for (let r = 0; r < fh / 12; r++) for (let b = -1; b < fw / 26 + 1; b++) {
    if ((r + b + 3) % 3 === 0) ctx.fillRect(fx + b * 26 + (r % 2) * 13, floor - fh + r * 12, 24, 10);
  }
  ctx.fillStyle = '#c9b8a6';                                     // mortar lines
  for (let r = 0; r < fh; r += 12) ctx.fillRect(fx, floor - fh + r, fw, 1);
  ctx.restore();
  ctx.fillStyle = '#7d3a2a'; ctx.fillRect(fx + fw - 6, floor - fh, 6, fh);   // edge of the house
  drawHouseRoof(fx, fw, floor - fh);                             // roof, chimney, cornice and gutter on top
  for (const wx of [fx + 14, fx + fw - 64]) {                    // white sash windows on both sides
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(wx, floor - 292, 50, 94);
    ctx.fillStyle = '#7e95a8'; ctx.fillRect(wx + 5, floor - 287, 40, 84);
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(wx + 23, floor - 287, 4, 84); ctx.fillRect(wx + 5, floor - 247, 40, 4);
    ctx.fillStyle = '#e8e2d6'; ctx.fillRect(wx - 4, floor - 200, 58, 6);
    ctx.fillStyle = '#c0392b';                                    // red flowers in a window box
    for (let i = 0; i < 5; i++) circle(wx + 6 + i * 10, floor - 204, 4, i % 2 ? '#e74c3c' : '#f39c12');
  }
  ctx.fillStyle = '#d9d2c3'; ctx.fillRect(x - 80, floor - 8, 160, 8);   // front step
  // the door itself – same as the one inside the house, its cat flap still swinging
  drawDoor({ x: x - 22, y: floor - 48, w: 44, h: 40 }, false, true);
}

// The guinea pig can't open it – it escapes through the cat flap at the bottom.
// `open` = the key has been found, so the cat flap is unlocked.
// `street` = seen from the outside (level 2): no padlock, the flap swings after the escape.
function drawDoor(g, open, street) {
  const cx = g.x + g.w / 2, floor = g.y + g.h;
  const w = 120, h = 280, x = cx - w / 2, y = floor - h;

  ctx.fillStyle = '#8a6d3b';                                   // doormat
  fillRound(x - 14, floor - 4, w + 28, 4, 2);
  ctx.fillStyle = '#e8e2d6';                                   // white door frame
  ctx.fillRect(x - 12, y - 12, w + 24, h + 12);
  ctx.fillStyle = '#cfc7b5';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 3);

  ctx.fillStyle = '#2e5e4e'; ctx.fillRect(x, y, w, h);        // the door itself (dark green)

  // glass window at the top (4 panes)
  const gx = x + 18, gy = y + 18, gw = w - 36, gh = 70;
  ctx.fillStyle = '#244b3e'; ctx.fillRect(gx - 4, gy - 4, gw + 8, gh + 8);
  const glass = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
  glass.addColorStop(0, '#d6eef8'); glass.addColorStop(1, '#9fcfe6');
  ctx.fillStyle = glass; ctx.fillRect(gx, gy, gw, gh);
  ctx.fillStyle = '#2e5e4e';
  ctx.fillRect(gx + gw / 2 - 2, gy, 4, gh);
  ctx.fillRect(gx, gy + gh / 2 - 2, gw, 4);

  // raised panels
  ctx.strokeStyle = '#244b3e'; ctx.lineWidth = 4;
  ctx.strokeRect(x + 16, y + 112, w / 2 - 22, 60);
  ctx.strokeRect(x + w / 2 + 6, y + 112, w / 2 - 22, 60);
  ctx.strokeRect(x + 16, y + 186, w - 32, 34);

  // letterbox, handle, keyhole, house number
  ctx.fillStyle = '#d4a017';
  fillRound(x + w / 2 - 20, y + 96, 40, 8, 2);
  ctx.fillStyle = '#7a5a0a'; ctx.fillRect(x + w / 2 - 15, y + 99, 30, 2);
  ctx.fillStyle = '#d4a017';
  fillRound(x + w - 30, y + 140, 8, 22, 3);                    // handle plate
  fillRound(x + w - 42, y + 144, 20, 6, 3);                    // lever
  ctx.fillStyle = '#3a2a05';
  ctx.beginPath(); ctx.arc(x + w - 26, y + 156, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x + w - 27, y + 156, 2, 4);
  text('7', x + w / 2, y + 8 + 4, 12, 'center', '#d4a017');

  // cat flap at the bottom
  const fx = g.x, fy = g.y, fw = g.w, fh = g.h - 4;
  ctx.fillStyle = '#d9d9d9'; fillRound(fx - 4, fy - 4, fw + 8, fh + 6, 6);   // frame
  const cs = game.state === 'levelDone' ? game.cutscene : null;
  if (open) {
    drawFlapView(fx, fy, fw, fh);                                              // London outside!
    if (cs) drawPigThroughFlap(g, cs);                                         // ending scene: squeezing through
    const flap = cs ? cutsceneFlap(cs.t) : 1;                                  // 0 = hanging shut, 1 = swung up
    if (flap >= 0.98) {
      const swing = Math.sin(game.time * 6) * 2;                               // flap swung up
      ctx.fillStyle = 'rgba(150,140,120,0.85)';
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + fw, fy); ctx.lineTo(fx + fw - 4, fy - 9 + swing); ctx.lineTo(fx + 4, fy - 9 + swing); ctx.fill();
    } else {                                                                   // swinging: hangs down part of the way
      const ph = Math.max(3, fh * (1 - flap));
      ctx.fillStyle = 'rgba(150,140,120,0.88)'; fillRound(fx, fy, fw, ph, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(fx + 4, fy + 2, fw - 8, Math.min(3, ph - 1));
    }
    if (cs && cs.t > CUTSCENE.THROUGH_END) {                                   // little hearts floating up
      for (let i = 0; i < 3; i++) {
        const ht = cs.t - CUTSCENE.THROUGH_END - i * 0.25;
        if (ht <= 0) continue;
        const hx = fx + fw / 2 + Math.sin(ht * 5 + i * 2) * 8 + (i - 1) * 10, hy = fy - 6 - ht * 30, s = 0.7 + i * 0.15;
        ctx.globalAlpha = Math.max(0, 1 - ht / 1.2);
        ctx.fillStyle = '#ff6f91';
        ctx.beginPath(); ctx.moveTo(hx, hy + 4 * s);
        ctx.bezierCurveTo(hx - 6 * s, hy, hx - 4 * s, hy - 5 * s, hx, hy - 2 * s);
        ctx.bezierCurveTo(hx + 4 * s, hy - 5 * s, hx + 6 * s, hy, hx, hy + 4 * s); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  } else if (street) {                                                         // from outside: swinging after the escape
    const tt = Math.max(0, game.time - (game.levelStart || 0));
    const flap = Math.abs(Math.cos(tt * 7)) * Math.exp(-tt * 1.6);          // 1 = swung right open, 0 = shut
    ctx.fillStyle = '#5a3f28'; fillRound(fx, fy, fw, fh, 4);                 // the dark hallway inside
    ctx.fillStyle = '#e8c48a'; ctx.fillRect(fx + 6, fy + fh - 8, fw - 12, 4);   // a bit of the warm hall floor
    const ph = Math.max(3, fh * (1 - flap));
    ctx.fillStyle = 'rgba(150,140,120,0.95)'; fillRound(fx, fy, fw, ph, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(fx + 4, fy + 2, fw - 8, Math.min(3, ph - 1));
  } else {
    ctx.fillStyle = 'rgba(150,140,120,0.95)'; fillRound(fx, fy, fw, fh, 4);   // closed flap
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(fx + 4, fy + 3, fw - 8, 3);
    const px = fx + fw / 2, py = fy + fh / 2 + 2;                              // small padlock
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py - 3, 4, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#f5c518'; ctx.fillRect(px - 6, py - 3, 12, 9);
    ctx.fillStyle = '#5b3a1e'; ctx.fillRect(px - 1, py, 2, 4);
  }
}

// Collectibles are drawn as grains of wheat (in the code they're still called "coins").
function drawCoin(c) {
  const sway = Math.sin(game.time * 3 + c.x * 0.05) * 0.35;   // gentle swaying
  const bob = Math.sin(game.time * 2 + c.x * 0.03) * 1.5;      // and floating
  drawGrain(c.x + 8, c.y + 8 + bob, 0.4 + sway, 1);
}

function drawGrain(x, y, angle, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  // almond-shaped kernel with pointed ends
  const kernel = (r) => {
    ctx.beginPath();
    ctx.moveTo(0, -9 * r);
    ctx.bezierCurveTo(7 * r, -6 * r, 7 * r, 6 * r, 0, 9 * r);
    ctx.bezierCurveTo(-7 * r, 6 * r, -7 * r, -6 * r, 0, -9 * r);
    ctx.fill();
  };
  ctx.fillStyle = '#b07a22'; kernel(1);                        // outline
  ctx.fillStyle = '#e8b64c'; kernel(0.86);                     // kernel
  ctx.fillStyle = '#f8dc8c';                                   // shine
  ctx.beginPath(); ctx.ellipse(-2, -1.5, 1.3, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a8772a';                                 // crease down the middle
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(1, -6); ctx.quadraticCurveTo(2.2, 0, 1, 6); ctx.stroke();
  ctx.strokeStyle = '#d9b46a';                                 // tiny tuft of hairs on the tip
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(-1.5, -12);
  ctx.moveTo(0, -9); ctx.lineTo(0, -12.5);
  ctx.moveTo(0, -9); ctx.lineTo(1.5, -12);
  ctx.stroke();
  ctx.restore();
}

// Enemy = robot vacuum cleaner, seen from the side, origin at the bottom center.
function drawEnemy(e) {
  const theme = game.level && THEMES[game.level.theme];
  if (theme && theme.enemy) { theme.enemy(e); return; }   // pigeon, rat, crab, armadillo, llama…
  const fillRound = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

  ctx.save();
  ctx.translate(e.x + e.w / 2, e.y + e.h);
  const size = e.w / 30;                        // the drawing is made for 30 px width
  ctx.scale((e.dir > 0 ? 1 : -1) * size, size); // front faces the driving direction

  ctx.translate(0, Math.sin(game.time * 40 + e.x) * 0.4);   // motor vibration

  ctx.fillStyle = '#111';                                    // wheels
  dot(-9, -2.5, 2.5); dot(9, -2.5, 2.5);
  ctx.fillStyle = '#3b4250'; fillRound(-15, -15, 30, 12, 5);  // body
  ctx.fillStyle = '#5a6475'; fillRound(-14, -15, 28, 4, 3);   // shiny top
  ctx.fillStyle = '#22262e'; fillRound(11, -13, 5, 9, 2);     // front bumper

  ctx.fillStyle = '#14171c'; fillRound(-2, -12, 12, 4, 2);    // sensor window...
  ctx.fillStyle = '#ff3b30';                                 // ...with a scanning red eye
  dot(4 + Math.sin(game.time * 4 + e.x) * 4, -10, 1.6);

  ctx.fillStyle = Math.floor(game.time * 3 + e.x) % 2 ? '#4cff7a' : '#1f6b35';   // blinking LED
  dot(-8, -15.5, 1.3);

  ctx.strokeStyle = '#c9ccd2';                               // spinning side brush
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k < 3; k++) {
    const a = game.time * 20 + k * Math.PI * 2 / 3;
    ctx.moveTo(13, -2);
    ctx.lineTo(13 + Math.cos(a) * 5, -2 + Math.sin(a) * 2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(p) {
  if (game.state === 'dead' && game.death && typeof drawDeath === 'function') { drawDeath(p, game.death); return; }   // (js/deaths.js)
  if (game.state === 'dead' && Math.floor(game.timer * 10) % 2 === 0) return;  // blinking
  if (game.state === 'levelDone' && game.cutscene) {                   // ending scene
    if (game.cutscene.kind === 'train') drawPigToTrain(p, game.cutscene);
    else if (game.cutscene.kind === 'theme') THEMES[game.level.theme].goalScene.drawPig(p, game.cutscene);
    else drawPigToFlap(p, game.cutscene);
    return;
  }

  // body stretch/squash depending on what the guinea pig is doing
  let sx = 1, sy = 1, lift = 0, tilt = 0;
  const running = p.onGround && Math.abs(p.vx) > 10;
  if (!p.onGround) {                         // in the air: stretched
    if (p.vy < 0) { sx = 0.86; sy = 1.16; }
    else { sx = 0.93; sy = 1.08; }
  } else if (running) {                      // running: rhythmic stretching + bobbing
    const s = Math.sin(p.runPhase * 2);
    sx = 1 + s * 0.08;
    sy = 1 - s * 0.08;
    lift = Math.abs(Math.sin(p.runPhase)) * 2;
  } else {                                   // standing: gentle breathing
    const b = Math.sin(p.animTime * 3) * 0.03;
    sx = 1 - b * 0.5;
    sy = 1 + b;
  }
  if (p.landSquash > 0) {                    // just landed: flattened
    const k = p.landSquash / PLAYER_ANIM.LAND_TIME;
    sx += 0.25 * k;
    sy -= 0.25 * k;
  }
  if (p.popcorn > 0) {                       // happy popcorn hop (visual only)
    const t = 1 - p.popcorn / PLAYER_ANIM.POPCORN_TIME;
    lift = Math.sin(Math.PI * t) * 14;
    tilt = Math.sin(Math.PI * 2 * t) * 0.3;
  }

  // wobbling on an edge / slipping off it
  let lean = 0, legs = running ? p.runPhase : null, inAir = !p.onGround && !p.riding;
  if (p.slipping) {                                 // tipping over more and more as it falls
    lean = p.teeterSide * Math.min(1.4, 0.35 + p.slipTime * 4);
    legs = game.time * 40; inAir = false;           // paws scrambling in the air
  } else if (p.teeter > 0) {                        // leaning over the edge and rocking, paws scrabbling
    const k = Math.min(1, p.teeter / EDGE.TEETER_TIME);
    lean = p.teeterSide * (0.08 + 0.22 * k + Math.sin(game.time * 20) * 0.07 * (0.5 + k));
    legs = game.time * 30;
  }

  let face = p.facing;
  const m = p.riding;
  if (m && m.treadmill && Math.abs(p.vx) < 10 && !p.slipping && !p.teeter) {   // on a rolling ball: running on the spot to stay on top
    face = -m.dir;                                  // (against the roll, like on a treadmill)
    legs = Math.abs(m.roll) * 1.6;
    const s = Math.sin(legs * 2);
    sx = 1 + s * 0.08; sy = 1 - s * 0.08;
    lift = Math.abs(Math.sin(legs)) * 2.5;
    lean = -face * 0.06;                            // leaning into it a little
  }
  if (p.shakeOff > 0) {                             // shaking itself off (e.g. after getting out of quicksand)
    const k = p.shakeOff / 0.8;
    lean += Math.sin(game.time * 55) * 0.22 * k;
    sx *= 1 + Math.sin(game.time * 55 + 1) * 0.06 * k;
    legs = null; inAir = false;
  }
  const size = p.w / 30;                            // the drawing is made for 30 px width
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h - lift * size);   // origin = bottom center
  ctx.rotate(-tilt * face + lean);
  ctx.scale(face * sx * size, sy * size);           // mirror when facing left
  drawGuineaPig(legs, inAir);
  ctx.restore();

  if (p.teeter > 0 && !p.slipping) {                // nervous sweat drop above its head
    const k = Math.min(1, p.teeter / EDGE.TEETER_TIME);
    const dx = p.x + p.w / 2 - p.teeterSide * 10, dy = p.y - 8 - Math.sin(game.time * 8) * 2;
    ctx.globalAlpha = 0.5 + 0.5 * k;
    ctx.fillStyle = '#7cc8ff';
    ctx.beginPath(); ctx.moveTo(dx, dy - 7); ctx.quadraticCurveTo(dx + 5, dy, dx, dy + 3); ctx.quadraticCurveTo(dx - 5, dy, dx, dy - 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(dx - 1.2, dy - 0.5, 1, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// Guinea pig facing right, origin at the bottom center, about 30×22 px.
// skin = which guinea pig from the shop (defaults to the one you picked).
// acc = accessory id to wear (js/accessories.js); without a skin given it's
// the player's own guinea pig, so it wears the accessory you picked.
function drawGuineaPig(runPhase, inAir, skin, acc) {
  if (acc === undefined) acc = skin ? null : wornAccessory();
  skin = skin || selectedSkin();
  const accInfo = acc ? ACCESSORIES.find(a => a.id === acc) : null;
  ctx.save();
  if (skin.size) ctx.scale(skin.size, skin.size);    // some guinea pigs are a bit bigger (grows upwards from the feet)
  const BROWN = skin.body, DARK = skin.patch, WHITE = skin.band;

  // legs (behind the body)
  ctx.fillStyle = '#e8a0a0';
  const legs = [[-9, 0], [-4, 1], [5, 1], [9, 0]];   // [x, which pair]
  for (const [x, pair] of legs) {
    let dx = 0, up = 0;
    if (inAir) {
      dx = pair === 0 ? (x < 0 ? -2 : 2) : 0;         // legs splayed in the air
      up = 1;
    } else if (runPhase !== null) {
      const s = Math.sin(runPhase + (x < 0 ? 0 : Math.PI) + pair * Math.PI);
      dx = s * 2;
      up = Math.max(0, s) * 2;                         // little steps
    }
    ctx.fillRect(x + dx - 1.5, -4 - up, 3, 4);
  }

  // body + head silhouette
  ctx.beginPath();
  ctx.ellipse(-1, -11, 14, 9.5, 0, 0, Math.PI * 2);
  ctx.ellipse(9, -11.5, 7, 6.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = BROWN;
  ctx.fill();

  // brown-and-white patches (clipped to the body)
  ctx.save();
  ctx.clip();
  ctx.fillStyle = WHITE;
  ctx.beginPath(); ctx.ellipse(0, -9, 4.5, 12, 0.2, 0, Math.PI * 2); ctx.fill();   // middle band
  ctx.fillStyle = skin.muzzle;
  ctx.beginPath(); ctx.ellipse(14, -9, 3.5, 3, 0, 0, Math.PI * 2); ctx.fill();     // muzzle
  ctx.fillStyle = DARK;
  ctx.beginPath(); ctx.ellipse(-11, -14, 6, 6, 0, 0, Math.PI * 2); ctx.fill();     // rear spot
  if (skin.rosettes) {                                                             // swirly fur (Abyssinian)
    ctx.strokeStyle = DARK; ctx.lineWidth = 1.2;
    for (const [rx, ry] of [[-5, -15], [3, -17], [-2, -7], [6, -8]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 2.6, 0.2, Math.PI * 1.7); ctx.stroke();
    }
  }
  if (skin.blaze) {                                                                // white blaze from the forehead down to the nose
    ctx.fillStyle = skin.blaze;                                                    // wide on the forehead, thin at the nose
    ctx.beginPath();
    ctx.moveTo(8.6, -18.6); ctx.quadraticCurveTo(14.6, -18.4, 17, -11.6);
    ctx.lineTo(15.4, -11.4); ctx.quadraticCurveTo(13.6, -15.2, 9.4, -15.8);
    ctx.closePath(); ctx.fill();
  }
  if (skin.shine) {                                                                // golden shimmer
    const sx = -14 + ((game.time * 18) % 40);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.moveTo(sx, -22); ctx.lineTo(sx + 4, -22); ctx.lineTo(sx - 2, 0); ctx.lineTo(sx - 6, 0); ctx.fill();
  }
  ctx.restore();

  // ear
  ctx.fillStyle = skin.ear;
  ctx.beginPath(); ctx.ellipse(5, -18, 3.2, 2.4, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8909a';
  ctx.beginPath(); ctx.ellipse(5.3, -17.8, 1.6, 1.1, -0.4, 0, Math.PI * 2); ctx.fill();

  // eye (a dark patch around it for the panda, a white ring so it still shows)
  if (skin.eyePatch) {
    ctx.fillStyle = skin.eyePatch;
    ctx.beginPath(); ctx.ellipse(10.8, -13.6, 3.8, 3.2, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(11, -14, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = skin.eye || '#111';
  ctx.beginPath(); ctx.arc(11, -14, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(11.6, -14.6, 0.6, 0, Math.PI * 2); ctx.fill();

  // pink nose
  ctx.fillStyle = '#f29aa8';
  ctx.beginPath(); ctx.arc(16, -11, 1.5, 0, Math.PI * 2); ctx.fill();

  // whiskers
  ctx.strokeStyle = 'rgba(60,40,25,0.7)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(15, -10); ctx.lineTo(20, -11.5);
  ctx.moveTo(15, -9.5); ctx.lineTo(20, -8.5);
  ctx.stroke();

  if (skin.crown && !(accInfo && accInfo.hat)) {       // tiny golden crown (not under a hat)
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(4, -17); ctx.lineTo(4, -24); ctx.lineTo(6.5, -20.5); ctx.lineTo(9, -26);
    ctx.lineTo(11.5, -20.5); ctx.lineTo(14, -24); ctx.lineTo(14, -17);
    ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(9, -19.5, 1.2, 0, Math.PI * 2); ctx.fill();
  }
  if (skin.sparkle) {                                  // twinkling sparkles around it
    for (let i = 0; i < 3; i++) {
      const tw = (Math.sin(game.time * 4 + i * 2.1) + 1) / 2;
      if (tw < 0.25) continue;
      const [sx, sy] = [[-16, -22], [20, -20], [-4, -27]][i], r = 1.5 + tw * 2;
      ctx.fillStyle = 'rgba(255,245,180,' + tw + ')';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 1.6); ctx.lineTo(sx + r * 0.4, sy - r * 0.4); ctx.lineTo(sx + r * 1.6, sy);
      ctx.lineTo(sx + r * 0.4, sy + r * 0.4); ctx.lineTo(sx, sy + r * 1.6); ctx.lineTo(sx - r * 0.4, sy + r * 0.4);
      ctx.lineTo(sx - r * 1.6, sy); ctx.lineTo(sx - r * 0.4, sy - r * 0.4);
      ctx.fill();
    }
  }
  if (acc) drawAccessory(acc);                         // bow, hat, scarf, ... (js/accessories.js)
  ctx.restore();
}

function drawGoal(lv) {
  if (!lv.goal) return;
  const g = lv.goal;
  if (g.door) { drawDoor(g, !lv.key || lv.key.taken); return; }
  if (g.train) return;                                  // the train is drawn earlier, behind the tiles
  if (THEMES[lv.theme] && THEMES[lv.theme].goal) { THEMES[lv.theme].goal(g); return; }
  const poleX = g.x + 4;
  ctx.fillStyle = '#eee';
  ctx.fillRect(poleX, g.y, 4, g.h);
  ctx.fillStyle = '#f5c518';
  ctx.beginPath(); ctx.arc(poleX + 2, g.y, 4, 0, Math.PI * 2); ctx.fill();
  const wave = Math.sin(game.time * 5) * 3;
  ctx.fillStyle = '#e53935';
  ctx.beginPath();
  ctx.moveTo(poleX + 4, g.y + 4);
  ctx.lineTo(poleX + 28, g.y + 12 + wave);
  ctx.lineTo(poleX + 4, g.y + 22);
  ctx.fill();
}

function text(str, x, y, size, align, color) {
  if (typeof tr === 'function') str = tr(String(str));             // in Czech if Czech is on (js/lang.js)
  ctx.font = 'bold ' + size + 'px system-ui, Segoe UI, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color || '#fff';
  ctx.fillText(str, x, y);
}

// dark rounded "pill" behind HUD text so it's readable on any background
function hudPill(x, y, w, h) {
  ctx.fillStyle = 'rgba(25,20,30,0.5)';
  fillRound(x, y, w, h, h / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, h / 2); ctx.stroke();
}

const ACC_CENTRE = { bow: [4, -19], bowler: [9, -21], fez: [9, -21], turban: [3.5, -17], scarf: [3, -10], pirate: [9, -22], lei: [5.5, -10.5], explorer: [9, -20], chullo: [8.5, -18] };
// the hidden accessory: floating in a shining bubble, bobbing up and down
function drawAccItem(ai) {
  const t = game.time, cx = ai.x + ai.w / 2, cy = ai.y + ai.h / 2 + Math.sin(t * 2.5) * 4;
  const S = 2.5, R = 25;                                            // how big the accessory and its bubble are here in the level
  ctx.save(); if (ai.owned) ctx.globalAlpha = 0.3;                 // (already found earlier)
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, R * 1.8);
  g.addColorStop(0, 'rgba(255,240,170,0.75)'); g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();   // the bubble
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(cx - R * 0.42, cy - R * 0.48, 6, 3, -0.6, 0, Math.PI * 2); ctx.fill();
  const [ax, ay] = ACC_CENTRE[ai.acc.id] || [9, -18];                // (accessories are drawn round a guinea pig's head: centre it in the bubble)
  ctx.save(); ctx.translate(cx - ax * S, cy - ay * S); ctx.scale(S, S); drawAccessory(ai.acc.id); ctx.restore();
  for (let i = 0; i < 3; i++) {                                    // twinkles
    const a = t * 1.5 + i * 2.1, sx = cx + Math.cos(a) * (R + 7), sy = cy + Math.sin(a) * (R + 7), s = 2.5 + Math.abs(Math.sin(t * 4 + i)) * 2;
    poly([[sx, sy - s * 1.8], [sx + s * 0.5, sy], [sx, sy + s * 1.8], [sx - s * 0.5, sy]], '#fff6c8');
    poly([[sx - s * 1.8, sy], [sx, sy + s * 0.5], [sx + s * 1.8, sy], [sx, sy - s * 0.5]], '#fff6c8');
  }
  ctx.restore();
}

function drawHud() {
  const label = game.testLevel
    ? tr('TEST: {0}', tr(game.level.name))
    : tr('Level {0}/{1}: {2}', game.levelIndex + 1, LEVELS.length, tr(game.level.name));
  ctx.font = 'bold 18px system-ui, Segoe UI, sans-serif';
  hudPill(8, 6, ctx.measureText(label).width + 26, 32);
  text(label, 21, 22, 18);

  const right = game.level.key ? 246 : 200;                       // counters on the right
  hudPill(VIEW_W - right - 8, 6, right, 32);
  if (game.level.key) drawKeyShape(VIEW_W - 228, 22, 1, game.level.key.taken);   // grey = not found yet
  // grains in this level: how many you have (now or on an earlier go) out of how many there are
  const coins = game.level.coins, have = coins.filter(c => c.taken || c.banked).length, all = have === coins.length && coins.length > 0;
  drawGrain(VIEW_W - 176, 22, 0.4, 1);
  text(have + '/' + coins.length, VIEW_W - 162, 22, 18, 'left', all ? '#7dff9b' : '#ffe066');   // (green: all of them!)
  text('✖ ' + game.deaths, VIEW_W - 64, 22, 18, 'left', '#ffb3b3');

  if (game.hintTime > 0) {
    const msg = tr(game.level.goal.door ? 'The cat flap is locked – find the key!' : 'Locked – find the key!');
    ctx.font = 'bold 22px system-ui, Segoe UI, sans-serif';
    const w = ctx.measureText(msg).width + 36;
    hudPill(VIEW_W / 2 - w / 2, 48, w, 36);
    text(msg, VIEW_W / 2, 66, 22, 'center', '#ffe066');
  }
  if (game.foundTime > 0 && game.level.accItem) {                 // just found the hidden accessory
    ctx.globalAlpha = Math.min(1, game.foundTime);
    text(tr('🎁 {0}! Finish the level to keep it', tr(game.level.accItem.acc.name)), VIEW_W / 2, 64, 20, 'center', '#ffe066');
    ctx.globalAlpha = 1;
  }
}

// message card in the middle of the screen ("Ouch!", "Level complete!", ...)
function drawBanner(title, sub) {
  const w = 460, h = sub ? 124 : 96, x = VIEW_W / 2 - w / 2, y = VIEW_H / 2 - h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; fillRound(x + 4, y + 6, w, h, 18);
  ctx.fillStyle = 'rgba(30,25,40,0.82)'; fillRound(x, y, w, h, 18);
  ctx.strokeStyle = 'rgba(255,224,102,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 17); ctx.stroke();
  text(title, VIEW_W / 2, y + (sub ? 46 : h / 2), 42, 'center', '#ffe066');
  if (sub) text(sub, VIEW_W / 2, y + 92, 18, 'center', '#f3ede0');
}

// ---------------------------------------------------------------------
//  Title screen map: the way home from London to Peru
//  (guinea pigs originally come from the Andes in South America)
// ---------------------------------------------------------------------
// longitude/latitude -> screen; the map shows lon -100..20, lat 64..-21
// longitude/latitude -> screen; the map shows lon -112..28 and lat 72..-28,
// so the whole route from London to Peru sits comfortably inside the screen
function mapXY(lon, lat) { return [(lon + 112) / 140 * VIEW_W, (72 - lat) / 100 * VIEW_H]; }
const MAP_LONDON = mapXY(-0.1, 51.5), MAP_PERU = mapXY(-77, -12);

// The route on the start screen is the real journey of the game – the same
// stops as the levels on the map of the journey (WORLD_STOPS in js/worldmap.js).
// Only the part you've already travelled is shown; the rest appears level by level.
// Names written next to the stops on the start screen: [name, shift x, shift y]
// (London and Peru get their own pins and big labels)
const TITLE_STOP_NAMES = [
  null, null, ['Gibraltar', -46, 4], ['Sahara', 48, -6], ['Dakar', -40, 6],
  ['Atlantic', 0, -20], ['Caribbean', -46, -14], ['Amazon', 52, -2], null,
];
const TITLE_TRIP = 26;   // how long the guinea pig would take for the whole journey on the start screen (s)

const MAP_LAND = [
  // North and Central America
  [[-120, 76], [-66, 76], [-62, 60], [-56, 51], [-66, 44], [-70, 41.5], [-74, 40], [-76, 35], [-80, 31], [-80, 25.5], [-82, 29],
   [-85, 30], [-90, 29.5], [-97, 26], [-97, 21], [-91, 18.5], [-87, 21], [-88, 16], [-84, 11], [-80, 8.5], [-77.5, 8],
   [-80, 7.5], [-85, 10], [-92, 14.5], [-100, 17], [-105, 20], [-106, 23], [-110, 24], [-112, 29], [-117, 32], [-120, 34]],
  // South America
  [[-77.5, 8], [-72, 12], [-62, 10.5], [-55, 6], [-50, 1], [-44, -2.5], [-35, -6], [-38, -13], [-40, -20], [-44, -23],
   [-48, -26], [-50, -30], [-52, -33], [-71.5, -33], [-71, -18], [-76, -14], [-81, -6], [-80, -1], [-78, 1]],
  // Europe
  [[-9.5, 43], [-9, 37], [-6, 36.2], [-2, 36.8], [0.5, 39], [3, 42], [3.2, 43.5], [6, 43], [8, 44], [12, 44], [16, 41],
   [15.5, 38], [18.5, 40], [20, 40], [32, 40], [32, 74], [24, 71], [16, 69], [12, 66], [5, 61.5], [5, 59], [7, 58], [10.5, 59], [12, 56], [10.5, 57.5], [8.5, 57], [8, 54], [4.5, 52.5], [2, 51],
   [-1.5, 49.5], [-4.5, 48.5], [-2, 47], [-1.3, 44.5], [-1.8, 43.4]],
  // Africa
  [[-17, 21], [-17.5, 14.5], [-13, 8], [-8, 4.5], [-2, 5], [5, 4.5], [9, 3.5], [9.5, -1], [12, -5], [13.5, -12], [12, -17],
   [14.5, -25], [16, -30], [32, -30], [32, 31], [20, 31], [11, 37], [3, 36.8], [-1, 35.5], [-6, 35.8], [-10, 30], [-13.5, 27]],
  // Great Britain
  [[-5.5, 50], [1.4, 51.2], [1.7, 52.7], [0, 53.5], [-1.5, 55], [-2, 56], [-3, 58.6], [-5, 58.6], [-6, 56.5], [-5, 55],
   [-3, 54.5], [-4.5, 53.3], [-4.5, 52], [-5.2, 51.7]],
  // Ireland
  [[-6, 52.2], [-6, 54.5], [-8, 55.2], [-10, 54], [-10, 51.6], [-8, 51.6]],
  // Cuba
  [[-85, 22], [-80, 23.2], [-74.2, 20.2], [-77.5, 19.9], [-80, 21.8]],
  // Hispaniola, Jamaica, Puerto Rico
  [[-74.5, 19.8], [-72, 20], [-68.3, 18.6], [-70, 18.2], [-72, 18], [-74.4, 18.4]],
  [[-78.4, 18.5], [-76.2, 18.2], [-76.6, 17.8], [-78.2, 18.1]],
  [[-67.3, 18.5], [-65.6, 18.4], [-65.7, 17.9], [-67.2, 18]],
  // Newfoundland
  [[-59.3, 47.6], [-56, 47.3], [-53, 46.6], [-52.6, 48.2], [-55.5, 51.6], [-57.6, 50.6]],
  // Corsica + Sardinia, Sicily
  [[9.4, 43], [9.6, 41.4], [9.8, 39], [8.4, 38.9], [8.2, 41], [8.6, 42.5]],
  [[12.4, 38.1], [15.6, 38.3], [15.1, 36.7], [12.6, 37.6]],
  // Canary Islands and Cape Verde (little dots)
  [[-18, 28.7], [-15.4, 28.1], [-13.4, 29.1], [-15.6, 27.8]],
  [[-25, 17.2], [-22.7, 16.6], [-23.5, 14.9], [-24.6, 15.6]],
  // Iceland
  [[-24, 64.3], [-21, 63.4], [-16, 63.7], [-13.5, 65], [-14, 66.5], [-18, 66.2], [-23, 66.5], [-22, 65.3]],
  // Greenland (the southern tip, the rest is off the top of the map)
  [[-44, 60], [-41, 62], [-38, 65.5], [-32, 68], [-24, 70.5], [-20, 76], [-60, 76], [-56, 72], [-53, 68], [-51, 64], [-48, 61]],
];

let titleMapCanvas = null, titleMapRes = 0;

// the parts of the map that never move, drawn once and reused
// (with RES× more pixels, so it stays sharp on big screens – draw it with drawTitleMap())
function getTitleMap() {
  if (titleMapCanvas && titleMapRes === RES) return titleMapCanvas;
  titleMapRes = RES;
  const c = document.createElement('canvas');
  c.width = Math.round(VIEW_W * RES); c.height = Math.round(VIEW_H * RES);
  const g = c.getContext('2d');
  g.scale(c.width / VIEW_W, c.height / VIEW_H);

  const sea = g.createLinearGradient(0, 0, VIEW_W, VIEW_H);                     // ocean
  sea.addColorStop(0, '#2b5576'); sea.addColorStop(1, '#1f3f5c');
  g.fillStyle = sea; g.fillRect(0, 0, VIEW_W, VIEW_H);

  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;                    // latitude / longitude grid
  for (let lon = -110; lon <= 30; lon += 20) { const [x] = mapXY(lon, 0); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, VIEW_H); g.stroke(); }
  for (let lat = -20; lat <= 60; lat += 20) { const [, y] = mapXY(0, lat); g.beginPath(); g.moveTo(0, y); g.lineTo(VIEW_W, y); g.stroke(); }
  g.strokeStyle = 'rgba(255,230,150,0.25)'; g.setLineDash([6, 6]);              // equator
  const [, eq] = mapXY(0, 0); g.beginPath(); g.moveTo(0, eq); g.lineTo(VIEW_W, eq); g.stroke();
  g.setLineDash([]);

  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5;                  // little waves
  for (let i = 0; i < 40; i++) {
    const wx = (i * 197) % VIEW_W, wy = (i * 131) % VIEW_H;
    g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + 5, wy - 4, wx + 10, wy); g.quadraticCurveTo(wx + 15, wy + 4, wx + 20, wy); g.stroke();
  }

  for (const poly of MAP_LAND) {                                                 // land, like old parchment
    g.beginPath();
    poly.forEach(([lon, lat], i) => { const [x, y] = mapXY(lon, lat); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.closePath();
    g.fillStyle = '#e8d6a4'; g.fill();
    g.strokeStyle = 'rgba(255,240,200,0.35)'; g.lineWidth = 6; g.stroke();       // shallow water glow
    g.strokeStyle = '#a88a52'; g.lineWidth = 1.5; g.stroke();                     // coastline
  }

  drawMapTerrain(g);                                                             // rivers, deserts, forests, mountains (js/mapdetail.js)

  // the Andes running down South America
  g.fillStyle = '#b89b62';
  for (let lat = 8; lat > -26; lat -= 3.2) {
    const lon = lat > -5 ? -73.5 + (lat - 8) * 0.12 : -75 + (lat + 5) * -0.2 + (lat < -15 ? 2.5 : 0);
    const [x, y] = mapXY(lon, lat);
    g.beginPath(); g.moveTo(x - 7, y + 5); g.lineTo(x, y - 7); g.lineTo(x + 7, y + 5); g.fill();
  }

  drawMapLandmarks(g);                                                           // famous things, like on a kids' map
  drawMapExtras(g);                                                              // more buildings and animals (js/mapdetail.js)

  g.textAlign = 'center'; g.textBaseline = 'middle';                             // labels
  g.font = 'italic 16px Georgia, serif'; g.fillStyle = 'rgba(255,240,200,0.55)';
  g.fillText(tr('A T L A N T I C   O C E A N'), ...mapXY(-46, 40));      // (tr: in Czech if Czech is on, js/lang.js)
  g.fillText(tr('P A C I F I C'), ...mapXY(-93, 2));
  g.font = 'bold 13px Georgia, serif'; g.fillStyle = 'rgba(90,70,40,0.6)';
  g.fillText(tr('SOUTH AMERICA'), ...mapXY(-58, -12));
  g.fillText(tr('AFRICA'), ...mapXY(10, 12));
  g.fillText(tr('EUROPE'), ...mapXY(19, 57));
  g.fillText(tr('NORTH AMERICA'), ...mapXY(-88, 46));

  // compass rose
  const [cx, cy] = [70, VIEW_H - 70];
  g.strokeStyle = 'rgba(255,240,200,0.5)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(cx, cy, 28, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    g.fillStyle = i % 2 ? 'rgba(255,240,200,0.4)' : 'rgba(255,240,200,0.75)';
    g.beginPath();
    g.moveTo(cx + Math.cos(a - Math.PI / 2) * 40, cy + Math.sin(a - Math.PI / 2) * 40);
    g.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7);
    g.lineTo(cx - Math.cos(a) * 7, cy - Math.sin(a) * 7);
    g.fill();
  }
  g.font = 'bold 12px Georgia, serif'; g.fillStyle = 'rgba(255,240,200,0.85)';
  g.fillText(tr('compass N') === 'compass N' ? 'N' : tr('compass N'), cx, cy - 50);

  // map border
  g.strokeStyle = 'rgba(232,214,164,0.5)'; g.lineWidth = 3; g.strokeRect(10, 10, VIEW_W - 20, VIEW_H - 20);
  g.lineWidth = 1; g.strokeRect(16, 16, VIEW_W - 32, VIEW_H - 32);

  titleMapCanvas = c;
  return c;
}

// ---------------------------------------------------------------------
//  Kids' map pictures: famous buildings and animals of each place.
//  The ones that stand still are drawn once into the map picture
//  (drawMapLandmarks), the ones that move are drawn every frame
//  (drawMapCritters). Positions are [longitude, latitude] like the stops.
// ---------------------------------------------------------------------
function mapPalm(g, x, y, s) {                       // palm tree, (x, y) = foot of the trunk
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 2.5 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4 * s, y - 9 * s, x + 2 * s, y - 18 * s); g.stroke();
  g.fillStyle = '#3f9b4f';
  for (const a of [-2.6, -2.0, -1.2, -0.5, 0.1]) {
    g.beginPath(); g.ellipse(x + 2 * s + Math.cos(a) * 6 * s, y - 18 * s + Math.sin(a) * 4 * s + 2 * s, 7 * s, 2.2 * s, a, 0, Math.PI * 2); g.fill();
  }
}

const MAP_PICTURE_SIZE = 1.5;    // how big the pictures on the map are (1 = small, 2 = big)

function drawMapLandmarks(g) {
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';

  // the Amazon river winding through the jungle
  g.strokeStyle = '#5a9bc4'; g.lineWidth = 2.5;
  g.beginPath();
  [[-73, -4.5], [-68, -3], [-63, -3.8], [-58, -2.5], [-54, -2], [-50, -0.5]].forEach(([lo, la], i) => {
    const [x, y] = mapXY(lo, la); if (i) g.lineTo(x, y + (i % 2 ? 3 : -2)); else g.moveTo(x, y);
  });
  g.stroke();

  // each picture is drawn around (0, 0) = its place on the map, scaled up
  const at = (lon, lat) => {
    g.restore(); g.save();
    const [px, py] = mapXY(lon, lat);
    g.translate(px, py); g.scale(MAP_PICTURE_SIZE, MAP_PICTURE_SIZE);
    g.lineCap = 'round'; g.lineJoin = 'round';
    return [0, 0];
  };

  // Statue of Liberty – New York
  let [x, y] = at(-74, 40.7);
  g.fillStyle = '#9c8a6a'; g.fillRect(x - 6, y - 7, 12, 7);
  g.fillStyle = '#5fa38a';
  g.beginPath(); g.moveTo(x - 5, y - 7); g.lineTo(x - 3, y - 23); g.lineTo(x + 3, y - 23); g.lineTo(x + 5, y - 7); g.fill();
  g.beginPath(); g.arc(x, y - 26, 3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#5fa38a'; g.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 1.2, y - 28); g.lineTo(x + i * 2.6, y - 32); g.stroke(); }   // crown
  g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 2, y - 21); g.lineTo(x + 6, y - 33); g.stroke();                       // raised arm
  g.fillStyle = '#f5b942'; g.beginPath(); g.ellipse(x + 6, y - 36, 2, 3.2, 0, 0, Math.PI * 2); g.fill();                 // torch
  g.fillStyle = '#4e8c76'; g.fillRect(x - 6, y - 19, 3, 5);                                                              // tablet

  // moose – Canada
  [x, y] = at(-85, 52);
  g.fillStyle = '#7a5230';
  g.beginPath(); g.ellipse(x, y - 9, 10, 5.5, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(x - 8, y - 6, 2.5, 7); g.fillRect(x - 3, y - 6, 2.5, 7); g.fillRect(x + 3, y - 6, 2.5, 7); g.fillRect(x + 7, y - 6, 2.5, 7);
  g.beginPath(); g.moveTo(x + 7, y - 12); g.lineTo(x + 13, y - 17); g.lineTo(x + 19, y - 12); g.lineTo(x + 16, y - 9); g.lineTo(x + 10, y - 9); g.fill();
  g.strokeStyle = '#c9a46a'; g.lineWidth = 2;                                                                            // antlers
  g.beginPath(); g.moveTo(x + 12, y - 17); g.lineTo(x + 8, y - 22); g.moveTo(x + 10, y - 19); g.lineTo(x + 5, y - 20);
  g.moveTo(x + 14, y - 17); g.lineTo(x + 18, y - 22); g.moveTo(x + 16, y - 19); g.lineTo(x + 21, y - 19); g.stroke();

  // bison – the prairie
  [x, y] = at(-99, 40);
  g.fillStyle = '#5a3a22';
  g.beginPath(); g.ellipse(x, y - 8, 10, 6, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x - 6, y - 11, 6, 6.5, 0, 0, Math.PI * 2); g.fill();                                          // big hump
  g.beginPath(); g.ellipse(x - 11, y - 7, 4, 4, 0, 0, Math.PI * 2); g.fill();                                            // head
  g.fillRect(x - 7, y - 4, 2.5, 5); g.fillRect(x + 5, y - 4, 2.5, 5);
  g.strokeStyle = '#f0e6d0'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - 13, y - 10); g.lineTo(x - 15, y - 13); g.stroke();

  // rocket on its launch pad – Florida
  [x, y] = at(-80.6, 28.5);
  x -= 10;
  g.fillStyle = '#9ca3af'; g.fillRect(x - 7, y - 2, 14, 2);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath(); g.arc(x - 5, y - 2, 3, 0, Math.PI * 2); g.arc(x + 5, y - 2, 3, 0, Math.PI * 2); g.fill();                // smoke
  g.fillStyle = '#d7263d';
  g.beginPath(); g.moveTo(x - 6, y - 3); g.lineTo(x - 3, y - 11); g.lineTo(x - 3, y - 3); g.fill();
  g.beginPath(); g.moveTo(x + 6, y - 3); g.lineTo(x + 3, y - 11); g.lineTo(x + 3, y - 3); g.fill();
  g.fillStyle = '#fdfbf6'; g.fillRect(x - 3, y - 22, 6, 19);
  g.fillStyle = '#d7263d'; g.beginPath(); g.moveTo(x - 3, y - 22); g.lineTo(x, y - 29); g.lineTo(x + 3, y - 22); g.fill();
  g.fillStyle = '#5a9bc4'; g.beginPath(); g.arc(x, y - 16, 1.6, 0, Math.PI * 2); g.fill();

  // Mayan pyramid – Mexico
  [x, y] = at(-89, 19);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#b8915a' : '#c9a46a';
    g.fillRect(x - 13 + i * 3, y - 4 - i * 4, 26 - i * 6, 4);
  }
  g.fillStyle = '#a07c48'; g.fillRect(x - 4, y - 22, 8, 6);                                                              // temple on top
  g.fillStyle = '#3a2a1a'; g.fillRect(x - 1.5, y - 20, 3, 4);
  g.fillStyle = '#8a6a3a'; g.fillRect(x - 2, y - 16, 4, 16);                                                             // stairs

  // palm trees – Cuba and the Caribbean
  [x, y] = at(-79, 21.5); mapPalm(g, x, y, 1);
  [x, y] = at(-77.5, 20.5); mapPalm(g, x + 6, y, 0.75);

  // toucan – Amazon jungle
  [x, y] = at(-55, -3);
  g.strokeStyle = '#6b4a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + 10, y - 2); g.stroke();   // branch
  g.fillStyle = '#1f1f24'; g.beginPath(); g.ellipse(x, y - 8, 4.5, 7, 0.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(x - 2, y - 2); g.lineTo(x - 6, y + 4); g.lineTo(x + 1, y - 1); g.fill();                        // tail
  g.fillStyle = '#fff3c4'; g.beginPath(); g.ellipse(x + 2, y - 12, 2.8, 3.2, 0, 0, Math.PI * 2); g.fill();                // chest
  g.fillStyle = '#ff8c1a'; g.beginPath(); g.moveTo(x + 3, y - 16); g.quadraticCurveTo(x + 13, y - 16, x + 13, y - 12); g.lineTo(x + 3, y - 12); g.fill();   // big beak
  g.fillStyle = '#1f1f24'; g.beginPath(); g.arc(x + 1, y - 14.5, 1, 0, Math.PI * 2); g.fill();

  // monkey – the rainforest
  [x, y] = at(-45, -8);
  mapPalm(g, x - 8, y + 2, 0.9);
  g.fillStyle = '#8a5a2b';
  g.beginPath(); g.ellipse(x + 3, y - 4, 4, 5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x + 3, y - 11, 3.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e8c49a'; g.beginPath(); g.arc(x + 3.6, y - 10.4, 2.2, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(x + 6, y - 1); g.bezierCurveTo(x + 13, y, x + 13, y - 9, x + 9, y - 8); g.stroke();             // curly tail

  // camel and an oasis – the Sahara
  [x, y] = at(-3, 23);
  g.fillStyle = '#c99a5b';
  g.beginPath(); g.ellipse(x, y - 9, 9, 4.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x - 1, y - 13, 4.5, 4, 0, 0, Math.PI * 2); g.fill();                                          // hump
  g.fillRect(x - 6, y - 6, 2, 7); g.fillRect(x - 2, y - 6, 2, 7); g.fillRect(x + 3, y - 6, 2, 7); g.fillRect(x + 6, y - 6, 2, 7);
  g.strokeStyle = '#c99a5b'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x + 7, y - 10); g.quadraticCurveTo(x + 11, y - 12, x + 12, y - 17); g.stroke();                  // neck
  g.beginPath(); g.ellipse(x + 13.5, y - 17.5, 3, 1.8, 0, 0, Math.PI * 2); g.fillStyle = '#c99a5b'; g.fill();
  [x, y] = at(2, 25.5);
  g.fillStyle = '#5a9bc4'; g.beginPath(); g.ellipse(x + 4, y + 1, 8, 2.5, 0, 0, Math.PI * 2); g.fill();                  // pond
  mapPalm(g, x, y, 0.85); mapPalm(g, x + 9, y, 0.65);

  // elephant – West Africa
  [x, y] = at(-2, 11);
  g.fillStyle = '#8c939b';
  g.beginPath(); g.ellipse(x, y - 9, 10, 7, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(x - 7, y - 5, 4, 6); g.fillRect(x + 3, y - 5, 4, 6);
  g.beginPath(); g.arc(x + 10, y - 12, 5, 0, Math.PI * 2); g.fill();                                                    // head
  g.strokeStyle = '#8c939b'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x + 14, y - 10); g.quadraticCurveTo(x + 17, y - 4, x + 15, y); g.stroke();                     // trunk
  g.fillStyle = '#a5acb4'; g.beginPath(); g.ellipse(x + 8, y - 12, 3.5, 5, 0, 0, Math.PI * 2); g.fill();                 // ear
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 13, y - 8); g.lineTo(x + 16, y - 7); g.lineTo(x + 13, y - 7); g.fill();   // tusk

  // giraffe – Central Africa
  [x, y] = at(14, 2);
  g.fillStyle = '#e8b04a';
  g.beginPath(); g.ellipse(x, y - 11, 7, 4.5, -0.15, 0, Math.PI * 2); g.fill();
  g.fillRect(x - 5, y - 8, 2, 8); g.fillRect(x + 3.5, y - 9, 2, 9);
  g.beginPath(); g.moveTo(x + 3, y - 13); g.lineTo(x + 8, y - 30); g.lineTo(x + 11, y - 30); g.lineTo(x + 7, y - 12); g.fill();   // long neck
  g.beginPath(); g.ellipse(x + 11, y - 31, 4, 2.3, 0.3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#9a6324';
  for (const [sx, sy] of [[-3, -12], [1, -10], [4, -13], [7, -18], [8, -24], [-1, -14]]) { g.beginPath(); g.arc(x + sx, y + sy, 1.3, 0, Math.PI * 2); g.fill(); }
  g.fillRect(x + 8, y - 36, 1.2, 3); g.fillRect(x + 10, y - 36, 1.2, 3);                                                 // little horns

  // iceberg – the cold North Atlantic
  [x, y] = at(-48, 50);
  g.fillStyle = '#eef7fb';
  g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x - 8, y - 10); g.lineTo(x - 3, y - 7); g.lineTo(x + 2, y - 17); g.lineTo(x + 9, y - 6); g.lineTo(x + 14, y); g.fill();
  g.fillStyle = '#bfe0ef';
  g.beginPath(); g.moveTo(x + 2, y - 17); g.lineTo(x + 9, y - 6); g.lineTo(x + 14, y); g.lineTo(x + 3, y); g.fill();
  g.fillStyle = 'rgba(190,225,240,0.35)';
  g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x, y + 9); g.lineTo(x + 12, y); g.fill();                                 // the big part under water

  g.restore();
}

// Sea animals that move: a whale that blows water, jumping dolphins,
// a shark fin going round in circles and a paddling sea turtle.
function drawMapCritters() {
  const t = game.time;
  ctx.save();
  const at = (lon, lat) => {                         // like in drawMapLandmarks: draw around (0, 0), scaled up
    ctx.restore(); ctx.save();
    const [px, py] = mapXY(lon, lat);
    ctx.translate(px, py); ctx.scale(MAP_PICTURE_SIZE, MAP_PICTURE_SIZE);
    ctx.lineCap = 'round';
    return [0, 0];
  };

  // whale
  let [x, y] = at(-38, 0);
  y += Math.sin(t * 1.2) * 1.5;
  ctx.fillStyle = '#4c6f8f';
  ctx.beginPath(); ctx.ellipse(x, y, 17, 7, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x - 24, y - 9); ctx.lineTo(x - 20, y - 2); ctx.lineTo(x - 27, y - 1); ctx.fill();   // tail
  ctx.fillStyle = '#1b2733'; ctx.beginPath(); ctx.arc(x + 9, y - 3, 1.2, 0, Math.PI * 2); ctx.fill();
  const spout = (t % 4) < 1.4 ? Math.sin((t % 4) / 1.4 * Math.PI) : 0;                         // blows water every few seconds
  if (spout > 0) {
    ctx.strokeStyle = 'rgba(220,240,255,' + (0.9 * spout) + ')'; ctx.lineWidth = 1.6;
    const h = 12 * spout;
    ctx.beginPath(); ctx.moveTo(x + 4, y - 7); ctx.lineTo(x + 4, y - 7 - h);
    ctx.moveTo(x + 4, y - 7 - h); ctx.quadraticCurveTo(x - 1, y - 9 - h, x - 3, y - 4 - h);
    ctx.moveTo(x + 4, y - 7 - h); ctx.quadraticCurveTo(x + 9, y - 9 - h, x + 11, y - 4 - h); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;                             // water line
  ctx.beginPath(); ctx.moveTo(x - 22, y + 1); ctx.lineTo(x + 20, y + 1); ctx.stroke();

  // two dolphins jumping one after the other
  [x, y] = at(-27, 25);
  for (let i = 0; i < 2; i++) {
    const k = ((t * 0.5 + i * 0.35) % 1.6);                                                     // 0..1 = in the air, then a pause
    if (k > 1) continue;
    const dx = x - 14 + k * 28 + i * 8, dy = y - Math.sin(k * Math.PI) * 14, a = Math.cos(k * Math.PI) * -0.9;
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(a);
    ctx.fillStyle = '#7fa6c4';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1, -2.5); ctx.lineTo(-4, -6); ctx.lineTo(2, -2.5); ctx.fill();   // fin
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-11, -3); ctx.lineTo(-11, 3); ctx.fill();      // tail
    ctx.fillStyle = '#e8f1f7'; ctx.beginPath(); ctx.ellipse(1, 1.3, 5, 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x + 26, y); ctx.stroke();

  // shark fin going round in circles
  [x, y] = at(-25, 45);
  const sa = t * 0.9, fx = x + Math.cos(sa) * 12, fy = y + Math.sin(sa) * 4, dir = -Math.sin(sa) >= 0 ? 1 : -1;
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(x, y + 1, 13, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#5c6670';
  ctx.beginPath(); ctx.moveTo(fx - 5 * dir, fy); ctx.quadraticCurveTo(fx - 1 * dir, fy - 6, fx + 3 * dir, fy - 10); ctx.lineTo(fx + 4 * dir, fy); ctx.fill();

  // sea turtle paddling along
  [x, y] = at(-50, 28);
  const p =Math.sin(t * 3) * 0.4;
  ctx.fillStyle = '#6aa66a';
  for (const [sx, sy, r] of [[5, -4, -0.6 - p], [5, 4, 0.6 + p], [-5, -4, -2.4 + p], [-5, 4, 2.4 - p]]) {
    ctx.beginPath(); ctx.ellipse(x + sx, y + sy, 4, 1.6, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(x + 9, y, 2.4, 0, Math.PI * 2); ctx.fill();                           // head
  ctx.fillStyle = '#4f7d3c'; ctx.beginPath(); ctx.ellipse(x, y, 7, 5, 0, 0, Math.PI * 2); ctx.fill();   // shell
  ctx.strokeStyle = '#a6c97a'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x - 3, y - 4); ctx.lineTo(x - 3, y + 4); ctx.moveTo(x + 3, y - 4); ctx.lineTo(x + 3, y + 4); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.stroke();

  ctx.restore();
  drawMapSeaLife();   // boat, sea serpent, octopus, fish (js/mapdetail.js)
}

// a red treasure-map cross marking a stop on the voyage
function drawStopCross(x, y) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(60,20,10,0.5)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke();
  ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke();
}

// small sailing ship (faces left or right, bobs on the waves)
function drawShip(x, y, facing) {
  const bob = Math.sin(game.time * 3) * 1.5, roll = Math.sin(game.time * 2.2) * 0.06;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(roll);
  ctx.scale(facing, 1);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;               // wake behind the ship
  ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(-30, 2); ctx.moveTo(-14, 6); ctx.lineTo(-28, 9); ctx.stroke();
  ctx.fillStyle = '#7a4a22';                                                      // hull
  ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(16, -2); ctx.lineTo(10, 7); ctx.lineTo(-11, 7); ctx.fill();
  ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-13, 1, 26, 2);
  ctx.fillStyle = '#4a3020'; ctx.fillRect(-1, -28, 2, 26);                        // mast
  ctx.fillStyle = '#fdf8ee';                                                      // sails
  ctx.beginPath(); ctx.moveTo(1, -26); ctx.lineTo(1, -5); ctx.lineTo(14, -5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-1, -22); ctx.lineTo(-1, -5); ctx.lineTo(-12, -5); ctx.fill();
  ctx.fillStyle = '#e74c3c';                                                      // flag
  ctx.beginPath(); ctx.moveTo(1, -28); ctx.lineTo(9 + Math.sin(game.time * 8) * 1.5, -25.5); ctx.lineTo(1, -23); ctx.fill();
  ctx.restore();
}

function drawTitleMap() {
  ctx.drawImage(getTitleMap(), 0, 0, VIEW_W, VIEW_H);
  drawMapCritters();
  const w = getWorldPath(), total = w.dist[w.dist.length - 1], shown = w.stopAt[routeSeen() - 1];

  // the route travelled so far, the dashes slowly crawl towards Peru
  ctx.save();
  ctx.strokeStyle = 'rgba(255,110,90,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.setLineDash([2, 9]); ctx.lineDashOffset = -game.time * 18;
  strokeRouteUpTo(w, shown);
  ctx.restore();

  // the stops reached so far (one for each level) and their names
  w.stops.forEach(([x, y], i) => {
    if (i === 0 || i === w.stops.length - 1 || w.stopAt[i] > shown + 0.5) return;   // London and Peru have pins; the rest of the way is still hidden
    circle(x + 1, y + 1.5, 6, 'rgba(0,0,0,0.35)');
    circle(x, y, 6, '#e8a33c');
    ctx.strokeStyle = '#fdf8ee'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.stroke();
    const n = TITLE_STOP_NAMES[i];
    if (!n) return;
    ctx.font = 'italic bold 13px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(tr(n[0]), x + n[1] + 1, y + n[2] + 1);
    ctx.fillStyle = '#ffe9b8'; ctx.fillText(tr(n[0]), x + n[1], y + n[2]);
  });

  // a little guinea pig travels the way so far (by ship across the Atlantic),
  // has a rest at the last stop, then sets off again from the start
  const trip = Math.max(3, TITLE_TRIP * shown / total), t = game.time % (trip + 3), k = shown > 0 ? Math.min(1, t / trip) : 1, d = k * shown;
  const [px, py, dx] = worldPathAt(d), facing = dx < 0 ? -1 : 1;
  let leg = 0;
  while (leg < w.stopAt.length - 2 && d > w.stopAt[leg + 1]) leg++;
  const atSea = k < 1 && SEA_TRIPS.includes(leg);
  if (atSea) drawShip(px, py, facing);
  const hop = k < 1 ? Math.abs(Math.sin(game.time * 9)) * 4 : Math.abs(Math.sin(game.time * 4)) * 2;
  ctx.save();
  ctx.translate(px, py - (atSea ? 26 : 16) - hop);
  ctx.scale(facing * 0.9, 0.9);
  drawGuineaPig(k < 1 ? game.time * 20 : null, false);
  ctx.restore();

  // London: pin + clock tower
  const [lx, ly] = MAP_LONDON;
  ctx.fillStyle = '#8a6a3a'; ctx.fillRect(lx + 10, ly - 26, 8, 24);
  ctx.beginPath(); ctx.moveTo(lx + 9, ly - 26); ctx.lineTo(lx + 14, ly - 36); ctx.lineTo(lx + 19, ly - 26); ctx.fill();
  ctx.fillStyle = '#fdf8ee'; ctx.beginPath(); ctx.arc(lx + 14, ly - 20, 2.5, 0, Math.PI * 2); ctx.fill();
  drawMapPin(lx, ly, '#e74c3c');
  text('LONDON', lx + 44, ly - 30, 15, 'center', '#fdf8ee');

  // Peru: pin + snowy Andes peaks
  const [qx, qy] = MAP_PERU;
  ctx.fillStyle = '#8c7a5b';
  ctx.beginPath(); ctx.moveTo(qx + 8, qy + 4); ctx.lineTo(qx + 22, qy - 20); ctx.lineTo(qx + 36, qy + 4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(qx + 24, qy + 4); ctx.lineTo(qx + 34, qy - 12); ctx.lineTo(qx + 44, qy + 4); ctx.fill();
  ctx.fillStyle = '#fdfbf6';
  ctx.beginPath(); ctx.moveTo(qx + 17, qy - 12); ctx.lineTo(qx + 22, qy - 20); ctx.lineTo(qx + 27, qy - 12); ctx.fill();
  drawMapPin(qx, qy, '#2ecc71');
  text('PERU', qx - 34, qy + 4, 16, 'center', '#fdf8ee');
  text('home!', qx - 34, qy + 22, 12, 'center', '#ffe066');
}

function drawMapPin(x, y, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y - 14, 7, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(x, y); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - 14, 2.5, 0, Math.PI * 2); ctx.fill();
}

function drawTitle() {
  drawTitleMap();
  // darker band in the middle so the title is easy to read over the map
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(10,20,35,0.1)'); g.addColorStop(0.45, 'rgba(10,20,35,0.45)'); g.addColorStop(1, 'rgba(10,20,35,0.1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text('GUINEAPIG ESCAPE', VIEW_W / 2, 88, 58, 'center', '#ffe066');

  if (LEVELS.length === 0) {
    text('No maps found – check the maps/ folder and index.html', VIEW_W / 2, 220, 22, 'center', '#ffb3b3');
    return;
  }
  // (the controls are on the HELP card – js/help.js)

  drawShop();   // choose your guinea pig (js/shop.js)
  if (game.showcase) drawShowcase();
}

// ---------------------------------------------------------------------
//  After finishing a level for the first time: straight home (the start
//  screen), where the new accessory is shown off big – and put on. Any key
//  (or a click) closes it; the accessory row is then chosen on it, so
//  ENTER takes it off again. SPACE goes on to the map as usual.
// ---------------------------------------------------------------------
const SHOWCASE = { MIN: 0.8, MAX: 6 };   // can be closed after MIN seconds, closes itself after MAX
function showNewOutfitAtHome() {
  const acc = game.showcasePending, i = ACCESSORIES.findIndex(a => a.id === acc.id);
  game.showcasePending = null;
  save.accessory = acc.id; writeSave();                                   // put it on
  shop.row = 'acc'; shop.accCursor = i + 1;
  game.newAccessoryTime = 0;
  game.state = 'title';
  game.showcase = { acc, t: 0 };
  if (typeof playAccessory === 'function') playAccessory();
  playCoin();
}
function updateShowcase(dt) {
  const sc = game.showcase;
  sc.t += dt;
  const key = queued.space || queued.enter || queued.escape || queued.jump || queued.left || queued.right || queued.up || queued.down;
  if ((key && sc.t > SHOWCASE.MIN) || sc.t > SHOWCASE.MAX) { game.showcase = null; playShopTick(); }
}
function drawShowcase() {
  const sc = game.showcase, t = sc.t, k = Math.min(1, t / 0.35), pop = 1 + 0.15 * Math.sin(Math.min(1, t / 0.5) * Math.PI);
  ctx.fillStyle = 'rgba(8,12,24,' + 0.82 * k + ')'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2, cy = VIEW_H / 2 + 30;
  ctx.save(); ctx.translate(cx, cy - 40); ctx.rotate(t * 0.4);            // rays turning behind it
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); poly([[0, 0], [-22, -230], [22, -230]], 'rgba(255,224,102,' + 0.1 * k + ')'); }
  ctx.restore();
  const glow = ctx.createRadialGradient(cx, cy - 40, 10, cx, cy - 40, 150);
  glow.addColorStop(0, 'rgba(255,230,140,' + 0.45 * k + ')'); glow.addColorStop(1, 'rgba(255,230,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = k;
  text('NEW OUTFIT!', cx, 70, 46, 'center', '#ffe066');
  // the guinea pig wearing it, big, hopping for joy
  const hop = Math.max(0, Math.sin(t * 5)) * 14;
  ctx.save(); ctx.translate(cx, cy + 40 - hop); ctx.scale(5 * pop * k, 5 * pop * k);
  drawGuineaPig(null, hop > 2, selectedSkin(), sc.acc.id);
  ctx.restore();
  for (let i = 0; i < 10; i++) {                                         // sparkles
    const a = i * 0.63 + t * 0.8, r = 140 + Math.sin(t * 3 + i) * 20, sx = cx + Math.cos(a) * r, sy = cy - 40 + Math.sin(a) * r * 0.6;
    const s = 3 + 2 * Math.abs(Math.sin(t * 4 + i));
    poly([[sx, sy - s * 2], [sx + s * 0.6, sy], [sx, sy + s * 2], [sx - s * 0.6, sy]], '#fff6c8');
    poly([[sx - s * 2, sy], [sx, sy + s * 0.6], [sx + s * 2, sy], [sx, sy - s * 0.6]], '#fff6c8');
  }
  text(sc.acc.name, cx, cy + 100, 30, 'center', '#ffffff');
  text('It\'s on! (take it off in the accessory row: ENTER)', cx, cy + 136, 16, 'center', '#cbd5e1');
  if (t > SHOWCASE.MIN) { ctx.globalAlpha = k * (0.6 + 0.4 * Math.sin(t * 4)); text('press any key', cx, VIEW_H - 24, 15, 'center', '#ffe066'); }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------
//  Dragging a map into the window = test mode
// ---------------------------------------------------------------------
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  const file = e.dataTransfer.files[0];
  if (!file) return;
  file.text().then(t => {
    game.testLevel = definitionFromFile(file.name, t);
    loadLevel(game.testLevel);
  });
});

// ---------------------------------------------------------------------
//  Fixed-step game loop
// ---------------------------------------------------------------------
let last = performance.now();
let acc = 0;

// Every frame moves the game on by exactly the time that has passed (split into small
// steps of at most STEP), so the picture glides smoothly on any screen (60 Hz, 144 Hz…)
// instead of now and then standing still for a frame or jumping two – that made things judder.
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const n = Math.max(1, Math.ceil(dt / STEP - 1e-6));
  if (dt > 0) for (let i = 0; i < n; i++) update(dt / n);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
