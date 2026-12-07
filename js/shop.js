'use strict';
// =====================================================================
//  shop.js – choose which guinea pig you play as.
//  Grains from finished levels go into a wallet that is saved in the
//  browser, so you can save up over several games. The prettiest one
//  is the most expensive.
// =====================================================================

const SKINS = [
  { id: 'classic', name: 'Biscuit', price: 0,
    body: '#c47a3a', band: '#f7f1e8', patch: '#6b3d1c', muzzle: '#f7f1e8', ear: '#6b3d1c' },
  { id: 'ginger', name: 'Ginger', price: 10,
    body: '#e8913a', band: '#f9c27a', patch: '#c96a1e', muzzle: '#fbe3c0', ear: '#b85d1a' },
  // one-colour guinea pigs (band and patch the same colour as the body)
  { id: 'choco', name: 'Chocolate', price: 15,
    body: '#6b3f22', band: '#6b3f22', patch: '#6b3f22', muzzle: '#7d4c2c', ear: '#4e2c16' },
  { id: 'snowy', name: 'Snowball', price: 20,
    body: '#f6f3ee', band: '#ffffff', patch: '#e6ddd0', muzzle: '#ffffff', ear: '#f0b9c0', eye: '#c0283c' },
  { id: 'midnight', name: 'Midnight', price: 25,
    body: '#2e2e34', band: '#2e2e34', patch: '#2e2e34', muzzle: '#3c3c44', ear: '#1e1e22', eyePatch: '#2e2e34' },
  { id: 'panda', name: 'Panda', price: 30,
    body: '#f4f1ec', band: '#2b2b2b', patch: '#2b2b2b', muzzle: '#ffffff', ear: '#2b2b2b', eyePatch: '#2b2b2b' },
  { id: 'smoky', name: 'Smoky', price: 35,
    body: '#9b9aa8', band: '#9b9aa8', patch: '#9b9aa8', muzzle: '#aeadb9', ear: '#7b7a88' },
  { id: 'swirly', name: 'Swirly', price: 45,
    body: '#b5835a', band: '#f3e9da', patch: '#3b2a20', muzzle: '#f3e9da', ear: '#3b2a20', rosettes: true },
  // vanilla-coloured, with a white blaze down its face, and a bit bigger than the others
  { id: 'vanilla', name: 'Vanilla', price: 60,
    body: '#efd8a0', band: '#efd8a0', patch: '#efd8a0', muzzle: '#f6e8c4', ear: '#d9b878', blaze: '#ffffff', size: 1.15 },
  { id: 'royal', name: 'Golden Royal', price: 75,
    body: '#f2c14e', band: '#fff1b8', patch: '#d99a1e', muzzle: '#fff6d6', ear: '#c9860f',
    crown: true, sparkle: true, shine: true },
];

// ---------------------------------------------------------------------
//  Saved progress (wallet, which guinea pigs you own, which one you use)
// ---------------------------------------------------------------------
const SAVE_KEY = 'guineapig-escape-save';
// unlocked = levels reached on the map, completed = numbers (from 0) of the levels already finished
// version = which list of levels the save belongs to (bump it when levels are inserted in the middle)
// accessory = id of the accessory your guinea pig wears (js/accessories.js), or null
// banked = for each level (by name) the grains already brought home – each grain counts only once
// gotAcc = ids of the accessories found in the levels (js/accessories.js)
// lang = 'cs' or 'en' (js/lang.js)
// routeSeen = how many stops of the journey you've already seen on the map (the next part of the route is shown bit by bit)
const save = { grains: 0, owned: ['classic'], selected: 'classic', unlocked: 1, completed: [], version: 4, accessory: null, banked: {}, gotAcc: [], routeSeen: 1, lang: null };

function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s) {
      save.grains = Number(s.grains) || 0;
      save.owned = Array.isArray(s.owned) ? s.owned : ['classic'];
      save.selected = s.selected || 'classic';
      save.accessory = typeof s.accessory === 'string' ? s.accessory : null;
      save.banked = s.banked && typeof s.banked === 'object' ? s.banked : {};
      save.gotAcc = Array.isArray(s.gotAcc) ? s.gotAcc : null;   // (null: an older save – worked out from the finished levels, js/accessories.js)
      save.unlocked = Math.max(1, Number(s.unlocked) || 1);
      // older saves don't have the list: every level before the one reached was finished
      save.completed = Array.isArray(s.completed) ? s.completed
        : Array.from({ length: save.unlocked - 1 }, (_, i) => i);
      // levels inserted in the middle: later levels moved one place on
      // (version 2 added the African harbour as level 3, version 3 the Strait of Gibraltar as level 3,
      //  version 4 the Sahara as level 4)
      const INSERTED_AT = { 1: 2, 2: 2, 3: 3 };              // save version → where the next level went in (from 0)
      for (let v = s.version || 1; v < 4; v++) {
        const at = INSERTED_AT[v];
        save.completed = save.completed.map(i => (i >= at ? i + 1 : i));
        if (save.unlocked >= at + 1) save.unlocked++;
      }
      save.routeSeen = Number(s.routeSeen) || save.unlocked;
      save.lang = s.lang === 'cs' || s.lang === 'en' ? s.lang : null;   // (older saves: everything reached so far has been seen)
    }
  } catch (e) { /* no saving possible – the shop still works for this session */ }
  if (!save.owned.includes('classic')) save.owned.push('classic');
  if (!save.owned.includes(save.selected)) save.selected = 'classic';
}

function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
}

function selectedSkin() {
  return SKINS.find(s => s.id === save.selected) || SKINS[0];
}

loadSave();

// ---------------------------------------------------------------------
//  Shop on the title screen
// ---------------------------------------------------------------------
const shop = {
  cursor: Math.max(0, SKINS.findIndex(s => s.id === save.selected)),
  msg: '', msgTime: 0, msgGood: true,
  shake: 0,
  row: 'pig',          // which row is chosen with ↑ ↓: 'pig' = guinea pigs, 'acc' = accessories
  accCursor: 0,        // which accessory slot (0 = none)
  scroll: 0,           // the cards slide along: index of the first card on screen (smoothly animated)
};
const SHOP_VISIBLE = 3;                                       // how many guinea pig cards show at once (← → slide them)
function shopScrollTarget() {                                 // the chosen card stays in the middle (except at the ends)
  return Math.max(0, Math.min(SKINS.length - SHOP_VISIBLE, shop.cursor - Math.floor(SHOP_VISIBLE / 2)));
}
shop.scroll = shopScrollTarget();

function shopMessage(text, good) { shop.msg = text; shop.msgTime = 2; shop.msgGood = good; }

function shopMove(dir) {
  if (shop.row === 'acc') {
    const n = ACCESSORIES.length + 1, next = shop.accCursor + dir;
    if (next < 0 || next >= n) { shop.shake = 0.25; return; }
    shop.accCursor = next;
    playShopTick();
    return;
  }
  const next = shop.cursor + dir;
  if (next < 0 || next >= SKINS.length) { shop.shake = 0.25; return; }   // end of the row: stop (no jumping to the other end)
  shop.cursor = next;
  playCoin(SKINS[shop.cursor]);   // let it say hello – every guinea pig has its own squeak
}

// ↑ ↓ switch between the guinea pigs and the accessories
function shopRow(row) {
  if (shop.row === row) return;
  shop.row = row;
  if (row === 'acc') {                                      // start on the one you're wearing
    const i = ACCESSORIES.findIndex(a => a.id === wornAccessory());
    shop.accCursor = i + 1;
  }
  playShopTick();
}

// Enter / click: select it if you own it, otherwise try to buy it
function shopAction() {
  if (shop.row === 'acc') { accessoryAction(shop.accCursor); return; }
  const s = SKINS[shop.cursor];
  if (save.owned.includes(s.id)) {
    save.selected = s.id;
    writeSave();
    playShopTick();
    shopMessage(tr('{0} selected!', tr(s.name)), true);
  } else if (save.grains >= s.price) {
    save.grains -= s.price;
    save.owned.push(s.id);
    save.selected = s.id;
    writeSave();
    playBuy();
    shopMessage(tr('You bought {0}!', tr(s.name)), true);
  } else {
    shop.shake = 0.4;
    playDenied();
    shopMessage(tr('Not enough grains – you need {0} more.', s.price - save.grains), false);
  }
}

function updateShop(dt) {
  shop.msgTime = Math.max(0, shop.msgTime - dt);
  shop.shake = Math.max(0, shop.shake - dt);
  shop.scroll += (shopScrollTarget() - shop.scroll) * Math.min(1, dt * 12);   // slide smoothly
}

// card positions (also used for mouse clicks)
const CARD_W = 136, CARD_H = 150, CARD_GAP = 10, CARD_Y = 256;
function shopLeft() { return (VIEW_W - (SHOP_VISIBLE * CARD_W + (SHOP_VISIBLE - 1) * CARD_GAP)) / 2; }
function shopRight() { return VIEW_W - shopLeft(); }
function cardX(i) { return shopLeft() + (i - shop.scroll) * (CARD_W + CARD_GAP); }
function cardOnScreen(i) { const x = cardX(i); return x > shopLeft() - CARD_W / 2 && x + CARD_W < shopRight() + CARD_W / 2; }
// the little ‹ › arrows at the sides (shown when there are more cards that way)
const SHOP_ARROW = { w: 26, h: 60 };
function shopArrowX(dir) { return dir < 0 ? shopLeft() - SHOP_ARROW.w - 8 : shopRight() + 8; }
function shopArrowShown(dir) { return dir < 0 ? shop.cursor > 0 : shop.cursor < SKINS.length - 1; }

function drawShop() {
  // wallet in the top left corner
  ctx.font = 'bold 20px system-ui, Segoe UI, sans-serif';
  const wtxt = '' + save.grains, ww = ctx.measureText(wtxt).width + 58;
  hudPill(24, 24, ww, 36);
  drawGrain(44, 42, 0.4, 1.1);
  text(wtxt, 60, 42, 20, 'left', '#ffe066');

  ctx.save();                                                // only the cards inside the shop window show
  ctx.beginPath(); ctx.rect(shopLeft() - 6, CARD_Y - 20, shopRight() - shopLeft() + 12, CARD_H + 32); ctx.clip();
  SKINS.forEach((s, i) => {
    if (cardX(i) < shopLeft() - CARD_W - 10 || cardX(i) > shopRight() + 10) return;
    const owned = save.owned.includes(s.id), selected = save.selected === s.id, here = shop.cursor === i && shop.row === 'pig';
    let x = cardX(i);
    const y = CARD_Y - (here ? 6 : 0);
    if (here && shop.shake > 0) x += Math.sin(shop.shake * 60) * 4;

    // card
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; fillRound(x + 3, y + 5, CARD_W, CARD_H, 14);
    if (s.sparkle) {                                         // the royal one gets a golden card
      const g = ctx.createLinearGradient(x, y, x, y + CARD_H);
      g.addColorStop(0, 'rgba(120,90,20,0.92)'); g.addColorStop(1, 'rgba(60,40,15,0.92)');
      ctx.fillStyle = g;
    } else ctx.fillStyle = 'rgba(22,28,45,0.88)';
    fillRound(x, y, CARD_W, CARD_H, 14);
    ctx.strokeStyle = here ? '#ffe066' : selected ? '#5ad27a' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = here ? 3 : 2;
    ctx.beginPath(); ctx.roundRect(x + 1, y + 1, CARD_W - 2, CARD_H - 2, 13); ctx.stroke();

    // the guinea pig (the highlighted one hops)
    const hop = here ? Math.abs(Math.sin(game.time * 5)) * 6 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x + CARD_W / 2, y + 82, 30, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x + CARD_W / 2, y + 82 - hop);
    ctx.scale(1.9, 1.9);
    if (!owned) ctx.globalAlpha = 0.85;
    drawGuineaPig(null, hop > 2, s, selected ? wornAccessory() : null);   // the one you play wears your accessory
    ctx.restore();

    // name and price / status
    text(s.name, x + CARD_W / 2, y + 104, 15, 'center', '#fdf8ee');
    if (selected) {
      ctx.fillStyle = '#2e8b57'; fillRound(x + CARD_W / 2 - 40, y + 118, 80, 22, 11);
      text('PLAYING', x + CARD_W / 2, y + 129, 13, 'center', '#fff');
    } else if (owned) {
      text('owned', x + CARD_W / 2, y + 129, 14, 'center', '#a8e6b8');
    } else {
      const afford = save.grains >= s.price;
      drawGrain(x + CARD_W / 2 - 14, y + 129, 0.4, 0.9);
      text('' + s.price, x + CARD_W / 2 - 2, y + 129, 17, 'left', afford ? '#ffe066' : '#ff8a80');
    }
  });
  ctx.restore();

  for (const dir of [-1, 1]) {                                // ‹ › arrows when more guinea pigs are hiding
    if (!shopArrowShown(dir)) continue;
    const ax = shopArrowX(dir), ay = CARD_Y + CARD_H / 2 - SHOP_ARROW.h / 2;
    ctx.fillStyle = 'rgba(22,28,45,0.85)'; fillRound(ax, ay, SHOP_ARROW.w, SHOP_ARROW.h, 10);
    text(dir < 0 ? '‹' : '›', ax + SHOP_ARROW.w / 2, ay + SHOP_ARROW.h / 2 - 2, 30, 'center', '#ffe066');
  }

  drawAccessoryRow();   // js/accessories.js

  if (shop.msgTime > 0) {
    ctx.globalAlpha = Math.min(1, shop.msgTime * 2);
    ctx.font = 'bold 18px system-ui, Segoe UI, sans-serif';
    const w = ctx.measureText(shop.msg).width + 32;
    hudPill(VIEW_W / 2 - w / 2, CARD_Y - 44, w, 30);
    text(shop.msg, VIEW_W / 2, CARD_Y - 29, 18, 'center', shop.msgGood ? '#a8e6b8' : '#ff8a80');
    ctx.globalAlpha = 1;
  }
}

// clicking a card with the mouse = choose it (and buy/select it)
addEventListener('click', e => {
  if (e.target.id !== 'game' || game.state !== 'title') return;
  if (game.showcase) { if (game.showcase.t > SHOWCASE.MIN) { game.showcase = null; playShopTick(); } return; }   // a click closes the new-outfit show
  const r = e.target.getBoundingClientRect();
  const mx = (e.clientX - r.left) * VIEW_W / r.width, my = (e.clientY - r.top) * VIEW_H / r.height;
  for (const dir of [-1, 1]) {                                // ‹ › arrows: slide one card that way
    const ax = shopArrowX(dir), ay = CARD_Y + CARD_H / 2 - SHOP_ARROW.h / 2;
    if (shopArrowShown(dir) && mx >= ax && mx <= ax + SHOP_ARROW.w && my >= ay && my <= ay + SHOP_ARROW.h) {
      shop.row = 'pig';
      shopMove(dir);                                        // same as pressing ← / →
      return;
    }
  }
  SKINS.forEach((s, i) => {
    const x = cardX(i);
    if (!cardOnScreen(i)) return;
    if (mx >= x && mx <= x + CARD_W && my >= CARD_Y - 6 && my <= CARD_Y + CARD_H) { shop.row = 'pig'; shop.cursor = i; shopAction(); }
  });
  for (let s = 0; s <= ACCESSORIES.length; s++) {           // accessory slots
    const x = accSlotX(s);
    if (mx >= x && mx <= x + ACC_SLOT && my >= ACC_Y - 4 && my <= ACC_Y + ACC_SLOT) { shop.row = 'acc'; shop.accCursor = s; accessoryAction(s); }
  }
});
