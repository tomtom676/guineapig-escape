'use strict';
// =====================================================================
//  accessories.js – things your guinea pig can wear.
//  Every level has one hidden in it (a * in the map, floating in a bubble):
//  pick it up and finish the level and it's yours. On the start screen, press ↓ to get to
//  the row of accessories, ← → to choose and ENTER (or a click) to put
//  it on or take it off. Any guinea pig can wear any accessory.
//  The order in ACCESSORIES = the order of the levels.
// =====================================================================

const ACCESSORIES = [
  { id: 'bow',      name: 'Red Bow' },          // 1 Escape the House
  { id: 'bowler',   name: 'Bowler Hat', hat: true },        // 2 London Streets
  { id: 'fez',      name: 'Moroccan Fez', hat: true },      // 3 Strait of Gibraltar
  { id: 'turban',   name: 'Desert Turban', hat: true },     // 4 The Sahara
  { id: 'scarf',    name: 'Kente Scarf' },      // 5 African Harbour
  { id: 'pirate',   name: 'Pirate Hat', hat: true },        // 6 Ship's Hold
  { id: 'lei',      name: 'Hawaiian Lei' },     // 7 Tropical Harbour (a garland of flowers)
  { id: 'explorer', name: 'Explorer Helmet', hat: true },   // 8 Amazon Jungle
  { id: 'chullo',   name: 'Peruvian Chullo', hat: true },   // 9 The Andes
];

// the accessories you've found (older saves: the ones of the levels already finished)
function ownedAccessories() {
  if (!Array.isArray(save.gotAcc)) save.gotAcc = save.completed.map(i => ACCESSORIES[i] && ACCESSORIES[i].id).filter(Boolean);
  return save.gotAcc;
}
function accessoryUnlocked(i) { return !!ACCESSORIES[i] && ownedAccessories().includes(ACCESSORIES[i].id); }

// the accessory the player has put on (only if it's really unlocked)
function wornAccessory() {
  const i = ACCESSORIES.findIndex(a => a.id === save.accessory);
  return i >= 0 && accessoryUnlocked(i) ? save.accessory : null;
}

// Draws the accessory on a guinea pig (same coordinates as drawGuineaPig:
// facing right, origin at the bottom centre, head around (9, -12)).
function drawAccessory(id) {
  const c = ctx;
  if (id === 'bow') {                                         // big red bow behind the ear
    c.fillStyle = '#e63946';
    c.beginPath(); c.moveTo(4, -19); c.lineTo(-1, -23); c.lineTo(-1, -15.5); c.fill();
    c.beginPath(); c.moveTo(4, -19); c.lineTo(9, -23.5); c.lineTo(9, -15); c.fill();
    c.fillStyle = '#b81d2b'; c.beginPath(); c.arc(4, -19, 1.8, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, -21.5, 2, 1); c.fillRect(6, -22, 2, 1);
  } else if (id === 'bowler') {                               // black bowler hat with a band
    c.fillStyle = '#1f1f24';
    c.beginPath(); c.ellipse(9, -19.5, 5.6, 5, 0, Math.PI, 0); c.fill();
    c.beginPath(); c.ellipse(9, -19.2, 8.5, 1.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5a4a3a'; c.fillRect(3.6, -21.5, 10.8, 1.5);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(7, -23, 1.6, 1, -0.4, 0, Math.PI * 2); c.fill();
  } else if (id === 'fez') {                                  // red Moroccan fez with a black tassel
    c.fillStyle = '#c0262d';
    c.beginPath(); c.moveTo(4.5, -17.5); c.lineTo(13.5, -17.5); c.lineTo(12.5, -25); c.lineTo(5.5, -25); c.closePath(); c.fill();
    c.fillStyle = '#9e1c22'; c.fillRect(4.5, -19, 9, 1.5);
    c.fillStyle = '#e04a4f'; c.fillRect(6, -24.5, 1.2, 6);                      // shine
    c.strokeStyle = '#1f1f24'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(9, -25); c.quadraticCurveTo(4, -25.5, 3.5, -20.5); c.stroke();   // tassel string
    c.fillStyle = '#1f1f24'; c.fillRect(2.6, -21, 1.8, 3.5);
  } else if (id === 'turban') {                               // indigo desert turban, the loose end blowing back
    c.fillStyle = '#2c3e8f';
    c.beginPath(); c.ellipse(8.5, -18, 7.4, 5.6, 0, Math.PI * 1.02, -0.02); c.fill();
    c.fillRect(1.2, -18.5, 14.6, 2.6);
    c.strokeStyle = '#4a5fb8'; c.lineWidth = 1;                                 // folds of the cloth
    c.beginPath(); c.moveTo(2.5, -19.5); c.quadraticCurveTo(8, -23.5, 14.5, -20); c.moveTo(3, -21.5); c.quadraticCurveTo(8.5, -25, 13, -22.2); c.stroke();
    c.fillStyle = '#2c3e8f';                                                    // tail fluttering in the wind
    c.beginPath(); c.moveTo(2, -18); c.quadraticCurveTo(-4, -17 + Math.sin(game.time * 6), -8, -13 + Math.sin(game.time * 6 + 1) * 1.5);
    c.lineTo(-6, -11.5); c.quadraticCurveTo(-2, -14, 2.5, -15.5); c.fill();
  } else if (id === 'scarf') {                                // colourful striped scarf round the neck
    c.save(); c.translate(3.5, -11); c.rotate(0.18);
    const cols = ['#f1c40f', '#27ae60', '#e63946', '#1f1f24'];
    for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(-3, -9 + i * 2.2, 6, 2.3); }
    c.restore();
    c.save(); c.translate(0.5, -6); c.rotate(0.9);              // loose end fluttering back
    for (let i = 0; i < 2; i++) { c.fillStyle = cols[(i + 1) % 4]; c.fillRect(-2, i * 2.2, 4, 2.3); }
    c.fillStyle = '#f1c40f'; for (let i = 0; i < 3; i++) c.fillRect(-1.8 + i * 1.4, 4.4, 0.8, 1.6);   // fringe
    c.restore();
  } else if (id === 'pirate') {                               // black pirate hat with a skull
    c.fillStyle = '#1f1f24';
    c.beginPath(); c.moveTo(0, -18); c.lineTo(18, -18); c.lineTo(15, -22); c.quadraticCurveTo(9, -29, 3, -22); c.closePath(); c.fill();
    c.strokeStyle = '#d4a017'; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(0.5, -18.3); c.lineTo(17.5, -18.3); c.stroke();
    c.fillStyle = '#f4f1ea'; c.beginPath(); c.arc(9, -22.3, 1.6, 0, Math.PI * 2); c.fill();
    c.fillRect(8.2, -21.2, 1.6, 1);
    c.strokeStyle = '#f4f1ea'; c.lineWidth = 0.6;
    c.beginPath(); c.moveTo(6.5, -19.6); c.lineTo(11.5, -21.8); c.moveTo(6.5, -21.8); c.lineTo(11.5, -19.6); c.stroke();
  } else if (id === 'shades') {                               // cool sunglasses
    c.strokeStyle = '#1f1f24'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(8.5, -14.6); c.lineTo(4, -15.5); c.stroke();      // arm to the ear
    c.fillStyle = '#1f1f24'; c.beginPath(); c.roundRect(8, -16.4, 6.2, 4, 1.6); c.fill();
    c.fillStyle = 'rgba(120,200,255,0.55)'; c.beginPath(); c.moveTo(9.2, -15.6); c.lineTo(11, -15.6); c.lineTo(9.6, -13.2); c.lineTo(8.8, -13.2); c.fill();
  } else if (id === 'lei') {                                  // Hawaiian lei: a garland of flowers round the neck
    const cols = ['#ff6fa5', '#ffd23f', '#ff4d4d', '#ffffff', '#c86bfa'];
    for (let k = 0; k < 11; k++) {
      const a = -Math.PI / 2 + k / 10 * Math.PI, fx = 5.5 + Math.cos(a) * 3.2 + Math.sin(k * 1.3) * 0.4, fy = -10.5 + Math.sin(a) * 7.8;
      c.fillStyle = cols[k % cols.length];
      for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(fx + Math.cos(q * 1.257) * 1.1, fy + Math.sin(q * 1.257) * 1.1, 0.95, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#f39c12'; c.beginPath(); c.arc(fx, fy, 0.55, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#3fae49'; c.beginPath(); c.ellipse(9.5, -4.5, 1.6, 0.8, 0.6, 0, Math.PI * 2); c.fill();   // a leaf
  } else if (id === 'explorer') {                             // khaki explorer helmet
    c.fillStyle = '#d8c08a';
    c.beginPath(); c.ellipse(9, -19, 6.4, 5.6, 0, Math.PI, 0); c.fill();
    c.beginPath(); c.ellipse(9, -18.8, 9.5, 1.9, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8a6a3a'; c.fillRect(2.8, -20.6, 12.4, 1.6);
    c.fillStyle = '#c4aa72'; c.beginPath(); c.arc(9, -24.4, 1, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.ellipse(6.5, -22.5, 1.8, 1, -0.5, 0, Math.PI * 2); c.fill();
  } else if (id === 'chullo') {                               // knitted Peruvian hat with ear flaps and a pompom
    c.fillStyle = '#d7263d';
    c.beginPath(); c.ellipse(8.5, -18, 6.6, 6, 0, Math.PI, 0); c.fill();
    c.beginPath(); c.moveTo(3, -18.5); c.lineTo(6.5, -18.5); c.lineTo(5, -11); c.lineTo(3.4, -11); c.fill();   // ear flap
    c.strokeStyle = '#f1c40f'; c.lineWidth = 1.1;                               // zigzag pattern
    c.beginPath(); c.moveTo(2.6, -20); for (let i = 0; i < 6; i++) c.lineTo(4.2 + i * 2.2, i % 2 ? -20 : -21.8); c.stroke();
    c.strokeStyle = '#2e86c1'; c.beginPath(); c.moveTo(4, -22.6); c.lineTo(13, -22.6); c.stroke();
    c.fillStyle = '#f1c40f'; c.fillRect(2.6, -19, 11.8, 1.2);
    c.strokeStyle = '#f1c40f'; c.lineWidth = 0.7;                               // tassel strings
    c.beginPath(); c.moveTo(4.2, -11); c.lineTo(3.4, -7.5); c.moveTo(4.6, -11); c.lineTo(5.2, -7.5); c.stroke();
    c.fillStyle = '#2e86c1'; c.beginPath(); c.arc(8.5, -24.6, 2.1, 0, Math.PI * 2); c.fill();
  }
}

// ---------------------------------------------------------------------
//  The row of accessories on the start screen (under the guinea pigs)
// ---------------------------------------------------------------------
const ACC_SLOT = 52, ACC_GAP = 10, ACC_Y = 438;            // slot size, gap, top of the row
function accSlotX(i) {                                     // slot 0 = "nothing", then the accessories
  const n = ACCESSORIES.length + 1, total = n * ACC_SLOT + (n - 1) * ACC_GAP;
  return (VIEW_W - total) / 2 + i * (ACC_SLOT + ACC_GAP);
}

// ENTER / click on a slot: put it on, take it off, or say how to unlock it
function accessoryAction(slot) {
  if (slot === 0) {
    save.accessory = null; writeSave(); playShopTick();
    shopMessage('No accessory', true);
    return;
  }
  const i = slot - 1, a = ACCESSORIES[i];
  if (!accessoryUnlocked(i)) {
    shop.shake = 0.4; playDenied();
    shopMessage(LEVELS[i] ? tr('Find it in level {0} ({1})!', i + 1, tr(LEVELS[i].name)) : tr('Find it in level {0}!', i + 1), false);
    return;
  }
  if (save.accessory === a.id) { save.accessory = null; shopMessage(tr('{0} off', tr(a.name)), true); }
  else { save.accessory = a.id; shopMessage(tr('{0} on!', tr(a.name)), true); }
  writeSave(); playBuy();
}

function drawAccessoryRow() {
  const active = shop.row === 'acc';
  text('ACCESSORIES', VIEW_W / 2, ACC_Y - 12, 13, 'center', active ? '#ffe066' : '#cbd5e1');
  for (let s = 0; s <= ACCESSORIES.length; s++) {
    const a = ACCESSORIES[s - 1], open = s === 0 || accessoryUnlocked(s - 1);
    const worn = s === 0 ? !wornAccessory() : wornAccessory() === a.id;
    const here = active && shop.accCursor === s;
    let x = accSlotX(s);
    const y = ACC_Y - (here ? 4 : 0);
    if (here && shop.shake > 0) x += Math.sin(shop.shake * 60) * 4;
    ctx.fillStyle = 'rgba(22,28,45,0.88)'; fillRound(x, y, ACC_SLOT, ACC_SLOT, 12);
    ctx.strokeStyle = here ? '#ffe066' : worn ? '#5ad27a' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = here || worn ? 3 : 2;
    ctx.beginPath(); ctx.roundRect(x + 1, y + 1, ACC_SLOT - 2, ACC_SLOT - 2, 11); ctx.stroke();
    if (s === 0) {                                          // "nothing": a crossed-out circle
      ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x + ACC_SLOT / 2, y + ACC_SLOT / 2, 11, 0, Math.PI * 2);
      ctx.moveTo(x + ACC_SLOT / 2 - 8, y + ACC_SLOT / 2 + 8); ctx.lineTo(x + ACC_SLOT / 2 + 8, y + ACC_SLOT / 2 - 8); ctx.stroke();
      continue;
    }
    ctx.save();                                             // the guinea pig wearing it
    ctx.translate(x + ACC_SLOT / 2 - 3, y + ACC_SLOT - 9); ctx.scale(1.25, 1.25);
    if (!open) ctx.globalAlpha = 0.3;
    drawGuineaPig(null, false, selectedSkin(), a.id);
    ctx.restore();
    if (!open) {                                            // padlock + which level unlocks it
      const px = x + ACC_SLOT / 2, py = y + ACC_SLOT / 2 - 2;
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px, py - 4, 5, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#f5c518'; fillRound(px - 7, py - 4, 14, 11, 2);
      text('Lv ' + s, px, y + ACC_SLOT - 7, 11, 'center', '#e5e7eb');
    }
  }
}
