'use strict';
// =====================================================================
//  pause.js – the pause menu in a level, and quitting the game
//    In a level: ESC or P (or the ❚❚ button at the top) pauses the game:
//      Resume · Restart level · Map of the journey · Start screen · Quit game
//    The EXIT button next to it leaves the level straight away: back to the
//      map of the journey (or the start screen before you have the map).
//    On the start screen: ESC (or the QUIT button in the top right corner)
//      asks "Quit the game?"
//    ↑ ↓ choose, ENTER or SPACE = OK, ESC = back. The mouse works too.
//  Quit game: your progress is already saved (grains, guinea pigs,
//  accessories, levels). The browser closes the tab if it allows it,
//  otherwise a goodbye screen says you can close it now – any key or a
//  click there starts the game again.
// =====================================================================

const pause = { open: false, sel: 0, hover: -1 };

// what the menu offers right now: [text, what it does]
function pauseItems() {
  if (game.state !== 'play') return [['Quit', quitGame], ['Cancel', null]];
  return levelMenuItems();
}
function levelMenuItems() {
  const items = [['Resume', null], ['Restart level', () => restartLevel()]];
  if (!game.testLevel && hasWorldMap()) items.push(['Map of the journey', () => openWorldMap()]);
  items.push(['Start screen', () => { game.testLevel = null; game.state = 'title'; }]);
  items.push(['Quit game', quitGame]);
  return items;
}
function openPause() {
  if (pause.open || (typeof help !== 'undefined' && help.open)) return;
  pause.open = true; pause.sel = 0;
  if (typeof playShopTick === 'function') playShopTick();
}
function pauseChoose(i) {
  const item = pauseItems()[i];
  pause.open = false;
  if (typeof playShopTick === 'function') playShopTick();
  if (item && item[1]) item[1]();
}

// leave the level you're playing: to the map (or the start screen)
function leaveLevel() {
  pause.open = false;
  const wasTest = game.testLevel; game.testLevel = null;
  if (!wasTest && hasWorldMap()) {
    openWorldMap();
    if (!worldMap.travel && game.levelIndex < reachedLevels()) worldMap.selected = game.levelIndex;   // the level you just left is chosen on the map
  } else game.state = 'title';
  if (typeof playShopTick === 'function') playShopTick();
}

// ---------------------------------------------------------------------
//  Quitting
// ---------------------------------------------------------------------
const bye = { t: 0 };
function quitGame() {
  writeSave();                                                       // (it's saved already – just to be sure)
  game.testLevel = null;
  game.state = 'bye'; bye.t = 0;
  try { window.close(); } catch (e) { /* the browser said no – the goodbye screen stays */ }
}

// ---------------------------------------------------------------------
//  Keys and the mouse
// ---------------------------------------------------------------------
addEventListener('keydown', e => {
  if (e.code === 'KeyP' && !e.repeat && game.state === 'play') openPause();
});
function pauseMouse(e) {
  const r = e.target.getBoundingClientRect();
  return [(e.clientX - r.left) * VIEW_W / r.width, (e.clientY - r.top) * VIEW_H / r.height];
}
const inRect = (mx, my, b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
// runs before the other click handlers (capture), so a click on the menu doesn't also do something underneath
addEventListener('click', e => {
  if (e.target.id !== 'game') return;
  if (game.state === 'bye') { if (bye.t > 0.5) { game.state = 'title'; if (typeof playShopTick === 'function') playShopTick(); } e.stopPropagation(); return; }
  if (typeof help !== 'undefined' && help.open) return;
  const [mx, my] = pauseMouse(e);
  if (pause.open) {
    const i = pauseItemRects().findIndex(b => inRect(mx, my, b));
    if (i >= 0) pauseChoose(i);
    e.stopPropagation(); return;
  }
  const b = pauseButton(), x = exitButton();
  if (b && inRect(mx, my, b)) { openPause(); e.stopPropagation(); }
  else if (x && inRect(mx, my, x)) { leaveLevel(); e.stopPropagation(); }
}, true);
addEventListener('mousemove', e => {
  if (e.target.id !== 'game' || !pause.open) return;
  const [mx, my] = pauseMouse(e);
  const i = pauseItemRects().findIndex(b => inRect(mx, my, b));
  if (i >= 0 && i !== pause.sel) pause.sel = i;
});

// called from update() in js/game.js: true = the game waits (menu open, or the goodbye screen)
function updatePause(dt) {
  if (game.state === 'bye') {
    bye.t += dt;
    const any = queued.space || queued.enter || queued.escape || queued.jump || queued.left || queued.right || queued.up || queued.down || queued.restart;
    if (any && bye.t > 0.5) { game.state = 'title'; if (typeof playShopTick === 'function') playShopTick(); }
    return true;
  }
  if (!pause.open) {
    if (queued.escape && game.state === 'title' && !game.showcase && !(typeof help !== 'undefined' && help.open)) { openPause(); return true; }
    return false;
  }
  if (game.state !== 'play' && game.state !== 'title') { pause.open = false; return false; }
  const n = pauseItems().length;
  if (queued.escape) { pause.open = false; if (typeof playShopTick === 'function') playShopTick(); return true; }   // back = Resume / Cancel
  if (queued.up) { pause.sel = (pause.sel + n - 1) % n; if (typeof playShopTick === 'function') playShopTick(); }
  if (queued.down) { pause.sel = (pause.sel + 1) % n; if (typeof playShopTick === 'function') playShopTick(); }
  if (queued.enter || queued.space) pauseChoose(pause.sel);
  return true;
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
// the small button that opens the menu: ❚❚ next to HELP in a level, QUIT on the start screen
function pauseButton() {
  if (game.state === 'play') { const h = helpButton(); return { x: h.x - 48, y: h.y, w: 40, h: h.h }; }
  if (game.state === 'title' && !game.showcase) return { x: VIEW_W - 124, y: 22, w: 100, h: 32 };
  return null;
}
// EXIT: leave the level (left of the ❚❚ button)
function exitButton() {
  if (game.state !== 'play') return null;
  const b = pauseButton(); ctx.font = 'bold 16px system-ui, Segoe UI, sans-serif';
  const w = Math.max(84, Math.ceil(ctx.measureText(tr('EXIT')).width) + 44);   // (wider for the Czech ODEJÍT)
  return { x: b.x - w - 8, y: b.y, w, h: b.h };
}
function pauseItemRects() {
  const n = pauseItems().length, w = 300, h = 44, gap = 10, top = VIEW_H / 2 - (n * (h + gap) - gap) / 2 + 30;
  return Array.from({ length: n }, (_, i) => ({ x: VIEW_W / 2 - w / 2, y: top + i * (h + gap), w, h }));
}

function drawPause() {
  if (typeof help !== 'undefined' && help.open) return;
  if (!pause.open) {
    const b = pauseButton(), x = exitButton();
    if (!b) return;
    if (x) {                                                         // EXIT: a door with an arrow coming out
      hudPill(x.x, x.y, x.w, x.h);
      const dx = x.x + 12, dy = x.y + x.h / 2;
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; ctx.strokeRect(dx, dy - 8, 10, 16);
      ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(dx + 5, dy); ctx.lineTo(dx + 17, dy); ctx.moveTo(dx + 13, dy - 4); ctx.lineTo(dx + 17, dy); ctx.lineTo(dx + 13, dy + 4); ctx.stroke(); ctx.lineCap = 'butt';
      text('EXIT', dx + 24, dy + 1, 16, 'left', '#fdf8ee');
    }
    hudPill(b.x, b.y, b.w, b.h);
    const cx = b.x + 20, cy = b.y + b.h / 2;
    if (game.state === 'play') {                                     // ❚❚
      ctx.fillStyle = '#ffe066'; fillRound(b.x + 13, cy - 8, 5, 16, 1.5); fillRound(b.x + 22, cy - 8, 5, 16, 1.5);
    } else {                                                         // ✕ QUIT
      ctx.strokeStyle = '#ff9b8f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 6, cy - 6); ctx.lineTo(cx + 6, cy + 6); ctx.moveTo(cx + 6, cy - 6); ctx.lineTo(cx - 6, cy + 6); ctx.stroke(); ctx.lineCap = 'butt';
      text('QUIT', cx + 16, cy + 1, 17, 'left', '#fdf8ee');
    }
    return;
  }
  // the menu
  ctx.fillStyle = 'rgba(8,12,24,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const rects = pauseItemRects(), items = pauseItems(), first = rects[0], last = rects[rects.length - 1];
  const px = first.x - 30, py = first.y - 78, pw = first.w + 60, ph = last.y + last.h + 26 - py;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; fillRound(px + 4, py + 6, pw, ph, 20);
  ctx.fillStyle = 'rgba(30,25,40,0.94)'; fillRound(px, py, pw, ph, 20);
  ctx.strokeStyle = 'rgba(255,224,102,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 20); ctx.stroke();
  const playing = game.state === 'play';
  text(playing ? 'Paused' : 'Quit the game?', VIEW_W / 2, py + 34, 30, 'center', '#ffe066');
  if (!playing) text('Your progress is saved.', VIEW_W / 2, py + 62, 15, 'center', '#cfd3dc');
  rects.forEach((b, i) => {
    const sel = i === pause.sel, quit = /^Quit/.test(items[i][0]);
    ctx.fillStyle = sel ? (quit ? '#e86a5c' : '#ffe066') : 'rgba(255,255,255,0.08)';
    fillRound(b.x, b.y, b.w, b.h, b.h / 2);
    text(items[i][0], VIEW_W / 2, b.y + b.h / 2 + 1, 20, 'center', sel ? (quit ? '#fff' : '#2b2f3f') : quit ? '#ff9b8f' : '#fdf8ee');
  });
  text('↑ ↓ choose   ·   ENTER ok   ·   ESC back', VIEW_W / 2, py + ph + 22, 14, 'center', 'rgba(255,255,255,0.7)');
}

// the goodbye screen (when the browser won't let the game close its tab)
function drawBye() {
  ctx.drawImage(getTitleMap(), 0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(8,12,24,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text('Thanks for playing!', VIEW_W / 2, 150, 46, 'center', '#ffe066');
  ctx.save(); ctx.translate(VIEW_W / 2, 300 - Math.abs(Math.sin(bye.t * 4)) * 8); ctx.scale(3, 3);   // the guinea pig hopping goodbye
  drawGuineaPig(null, false, selectedSkin(), save.accessory);
  ctx.restore();
  text('Your progress is saved – you can close this tab now.', VIEW_W / 2, 370, 20, 'center', '#fdf8ee');
  if (bye.t > 0.5) text('Press any key or click to play again', VIEW_W / 2, 420, 16, 'center', 'rgba(255,255,255,' + (0.5 + 0.3 * Math.sin(bye.t * 3)) + ')');
}
