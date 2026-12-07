'use strict';
// =====================================================================
//  help.js – one HELP button instead of hints all over the screen.
//  Click it (or press H) and a card with all the controls and tips
//  opens. While it's open the game is paused. Click anywhere, or press
//  H / Esc / Space / Enter to close it.
//  The texts are in HELP_SECTIONS below – edit them freely.
// =====================================================================

const HELP_SECTIONS = [
  { title: 'START SCREEN', rows: [
    ['← →', 'choose a guinea pig / accessory'],
    ['↑ ↓', 'guinea pigs  ↔  accessories'],
    ['ENTER / click', 'buy, play as it, put it on'],
    ['SPACE', 'start the game'],
    ['ESC / QUIT', 'quit the game'],
    ['L  /  CZ EN', 'switch language'],
  ] },
  { title: 'MAP OF THE JOURNEY', rows: [
    ['← → / click', 'choose a level'],
    ['SPACE / ENTER', 'play it (again)'],
    ['SPACE', 'skip the trip to the next stop'],
    ['ESC / HOME', 'back to the start screen'],
  ] },
  { title: 'IN A LEVEL', rows: [
    ['← →  or  A D', 'move'],
    ['SPACE / ↑ / W', 'jump – hold it to jump higher'],
    ['↓ / S', 'drop down through a platform'],
    ['R', 'restart the level'],
    ['M', 'sound on / off'],
    ['N', 'music on / off'],
    ['ESC / P / ❚❚', 'pause: resume, restart, map, quit'],
    ['EXIT button', 'leave the level (back to the map)'],
  ] },
  { title: 'TIPS', rows: [
    ['🌾', 'grains buy guinea pigs – 315 in all, each counts once'],
    ['🔑', 'a locked door needs the key first'],
    ['🤖', 'avoid the vacuum\'s sides – ride on top!'],
    ['🐱', 'the cat chases you – thumbtacks stop it'],
    ['✓', 'finished levels can be played again'],
    ['🎁', 'find the outfit hidden in every level'],
  ] },
];

const help = { open: false };

function helpAvailable() { return !game.showcase && !(typeof pause !== 'undefined' && pause.open) && (game.state === 'title' || game.state === 'map' || game.state === 'play'); }

// where the HELP button is on each screen
function helpButton() {
  if (game.state === 'title') return { x: VIEW_W / 2 - 80, y: 160, w: 160, h: 44, big: true };   // big, in the middle
  if (game.state === 'map') return MAP_HELP_BTN;                                                    // under HOME (js/worldmap.js)
  const right = game.level && game.level.key ? 246 : 200;                                          // next to the counters
  return { x: VIEW_W - right - 8 - 108, y: 6, w: 100, h: 32 };
}

function toggleHelp() {
  if (!help.open && !helpAvailable()) return;
  help.open = !help.open;
  if (typeof playShopTick === 'function') playShopTick();
}

addEventListener('keydown', e => {
  if (e.code === 'KeyH' && !e.repeat) toggleHelp();
});

// clicks: on the button = open; anywhere while open = close.
// Runs before the other click handlers (capture) so the click doesn't also buy / pick a level.
addEventListener('click', e => {
  if (e.target.id !== 'game') return;
  if (help.open) { help.open = false; e.stopPropagation(); return; }
  if (!helpAvailable()) return;
  const r = e.target.getBoundingClientRect();
  const mx = (e.clientX - r.left) * VIEW_W / r.width, my = (e.clientY - r.top) * VIEW_H / r.height;
  const b = helpButton();
  if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { toggleHelp(); e.stopPropagation(); }
}, true);

// called from update(): while help is open the game waits; returns true = paused
function updateHelp() {
  if (!help.open) return false;
  if (!helpAvailable() || queued.escape || queued.space || queued.enter) help.open = false;
  return true;
}

function drawHelp() {
  if (!helpAvailable()) { help.open = false; return; }
  if (!help.open) drawHelpButton(helpButton());
  else drawHelpCard();
}

function drawHelpButton(b) {
  const pulse = b.big ? 1 + Math.sin(game.time * 3) * 0.04 : 1;
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(pulse, pulse); ctx.translate(-b.w / 2, -b.h / 2);
  if (b.big) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; fillRound(3, 4, b.w, b.h, b.h / 2);
    ctx.fillStyle = '#ffe066'; fillRound(0, 0, b.w, b.h, b.h / 2);
  } else hudPill(0, 0, b.w, b.h);
  const r = b.h / 2 - 6, cx = 6 + r, cy = b.h / 2;                      // "?" in a circle
  const qSize = b.big ? 24 : b.h >= 40 ? 20 : 17, tSize = b.big ? 24 : b.h >= 40 ? 19 : 16;
  ctx.fillStyle = b.big ? '#2b2f3f' : '#ffe066';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  text('?', cx, cy + 1, qSize, 'center', b.big ? '#ffe066' : '#2b2f3f');
  text('HELP', cx + r + (b.big ? 14 : 12), cy + 1, tSize, 'left', b.big ? '#2b2f3f' : '#fdf8ee');
  ctx.restore();
}

function drawHelpCard() {
  ctx.fillStyle = 'rgba(10,12,20,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 880, h = 474, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; fillRound(x + 4, y + 6, w, h, 20);
  ctx.fillStyle = 'rgba(30,25,40,0.95)'; fillRound(x, y, w, h, 20);
  ctx.strokeStyle = 'rgba(255,224,102,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 19); ctx.stroke();
  text('HOW TO PLAY', VIEW_W / 2, y + 34, 30, 'center', '#ffe066');

  // two columns: start screen + map on the left, level + tips on the right
  const cols = [[HELP_SECTIONS[0], HELP_SECTIONS[1]], [HELP_SECTIONS[2], HELP_SECTIONS[3]]];
  cols.forEach((sections, ci) => {
    const cx = x + 30 + ci * (w / 2);
    let cy = y + 76;
    for (const s of sections) {
      text(s.title, cx, cy, 15, 'left', '#a8e6b8');
      cy += 24;
      // the keys column is as wide as its longest key (tips only have a small picture in front)
      ctx.font = 'bold 14px system-ui, Segoe UI, sans-serif';
      const kw = s.title === 'TIPS' ? 36 : Math.max(120, 20 + Math.max(...s.rows.map(([k]) => ctx.measureText(tr(k)).width)));
      for (const [k, v] of s.rows) {
        text(k, cx + 8, cy, 14, 'left', '#ffe066');
        text(v, cx + kw, cy, 14, 'left', '#f3ede0');
        cy += 19;
      }
      cy += 10;
    }
  });
  text('click anywhere or press H to close', VIEW_W / 2, y + h - 22, 13, 'center', '#9ca3af');
}
