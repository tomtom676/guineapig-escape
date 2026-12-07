'use strict';
// =====================================================================
//  street.js – things standing in the London street (level 2) instead of
//  plain brick blocks. They're solid: bump into them, jump on top.
//    Z  black taxi        X  red telephone box     W  red double-decker bus
//    Y  wheelie bin       Q  red post box
//  Draw each one with its letter in the shape you want, e.g. a taxi
//  3 wide and 2 tall = two rows of ZZZ (see README.txt).
//  f = { x, y, w, h } in pixels; the top (f.y) is where you stand.
// =====================================================================

const STREET_THINGS = {
  // London black cab, side view, facing right: a tall rounded cabin in the middle,
  // the boot at the back and the long bonnet at the front a bit lower.
  // Best drawn 7 wide and 3 tall, with the top row only over the middle 5 tiles:
  //     .ZZZZZ.
  //     ZZZZZZZ
  //     ZZZZZZZ      (so you can hop onto the bonnet first, then onto the roof)
  taxi(f) {
    const { x, y, w, h } = f;
    const sh = y + h / 3;                                   // shoulder line: top of the boot and the bonnet
    const cL = x + w / 7, cR = x + w * 6 / 7;               // where the cabin starts and ends
    const bot = y + h - 10, wr = h * 0.17;                  // bottom of the body, wheel size
    const wheels = [x + w * 0.2, x + w * 0.8];
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h, w / 2, 5, 0, 0, Math.PI * 2); ctx.fill();
    // body outline
    ctx.fillStyle = '#1c1e22';
    ctx.beginPath();
    ctx.moveTo(x + 2, bot);
    ctx.lineTo(x, sh + 14); ctx.quadraticCurveTo(x, sh, x + 14, sh);                 // round back of the boot
    ctx.lineTo(cL, sh); ctx.quadraticCurveTo(cL + 2, y + 6, cL + 16, y);              // rear of the cabin, curving up
    ctx.lineTo(cR - 30, y); ctx.quadraticCurveTo(cR - 12, y, cR - 6, y + 10);         // round roof
    ctx.lineTo(cR, sh);                                                               // sloping windscreen
    ctx.quadraticCurveTo(x + w - 6, sh + 1, x + w, sh + 16);                          // long bonnet curving down
    ctx.lineTo(x + w, bot);
    for (let i = wheels.length - 1; i >= 0; i--) {                                    // wheel arches along the bottom
      ctx.lineTo(wheels[i] + wr + 6, bot); ctx.arc(wheels[i], bot + 2, wr + 6, 0, Math.PI, true);
    }
    ctx.closePath(); ctx.fill();
    // shine along the roof and the shoulders
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cL + 18, y + 4); ctx.lineTo(cR - 30, y + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 14, sh + 5); ctx.lineTo(x + w - 14, sh + 5); ctx.stroke();
    // windows: the windscreen and three side windows
    ctx.fillStyle = '#9fb8cc';
    const wy = y + 9, wb = sh - 4;
    ctx.beginPath(); ctx.moveTo(cR - 12, wy + 4); ctx.lineTo(cR - 5, wb); ctx.lineTo(cR - 18, wb); ctx.lineTo(cR - 24, wy); ctx.closePath(); ctx.fill();
    const s0 = cL + 10, s1 = cR - 30, sw = (s1 - s0 - 12) / 3;
    for (let i = 0; i < 3; i++) fillRound(s0 + i * (sw + 6), wy, sw, wb - wy, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 3; i++) ctx.fillRect(s0 + i * (sw + 6) + 4, wy + 3, 4, wb - wy - 6);
    // the orange TAXI light (flush with the roof, so you can stand on it)
    ctx.fillStyle = '#e8a33c'; fillRound((cL + cR) / 2 - 18, y + 1, 36, 7, 3);
    ctx.fillStyle = '#1c1e22'; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TAXI', (cL + cR) / 2, y + 4.8);
    // doors, handles, a chrome strip
    ctx.fillStyle = '#4a4f57';
    const d1 = s0 + sw + 3, d2 = s0 + 2 * sw + 9;
    ctx.fillRect(d1, wy, 2, bot - wy - 8); ctx.fillRect(d2, wy, 2, bot - wy - 8);
    ctx.fillStyle = '#c9ced4'; ctx.fillRect(d1 - 12, sh + 10, 8, 3); ctx.fillRect(d2 - 12, sh + 10, 8, 3);
    ctx.fillStyle = '#8a9096'; ctx.fillRect(x + 6, bot - 12, w - 12, 3);
    // front: round headlight, chrome grille, bumper; back: red light, bumper
    circle(x + w - 9, sh + 24, 6, '#fff3b0'); circle(x + w - 9, sh + 24, 3, '#fffbe6');
    ctx.fillStyle = '#c9ced4'; fillRound(x + w - 6, sh + 32, 6, bot - sh - 40, 2);
    ctx.fillStyle = '#9aa0a6'; fillRound(x + w - 16, bot - 4, 16, 6, 2); fillRound(x, bot - 4, 14, 6, 2);
    ctx.fillStyle = '#d7263d'; fillRound(x + 1, sh + 18, 5, 10, 2);
    // the cabbie inside, with a flat cap
    const dx = cR - 34, dy = wb - 2;
    circle(dx, dy - 10, 6, '#e0b090'); ctx.fillStyle = '#3a3f46'; fillRound(dx - 7, dy - 18, 14, 5, 2);
    ctx.fillStyle = '#2b3a5a'; ctx.fillRect(dx - 7, dy - 4, 14, 4);
    // wheels
    for (const wx of wheels) {
      circle(wx, bot + 2, wr, '#111'); circle(wx, bot + 2, wr * 0.55, '#9aa0a6'); circle(wx, bot + 2, wr * 0.2, '#5a5f66');
    }
  },

  // red telephone box: domed roof with a crown, TELEPHONE sign, lots of little window panes
  phonebox(f) {
    const { x, y, w, h } = f;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 2, y + h - 3, w, 4);
    ctx.fillStyle = '#c8102e'; fillRound(x, y + 6, w, h - 6, 3);                     // box
    ctx.beginPath(); ctx.moveTo(x - 2, y + 8); ctx.quadraticCurveTo(x + w / 2, y - 6, x + w + 2, y + 8); ctx.closePath(); ctx.fill();   // domed roof
    ctx.fillStyle = '#a00c24'; ctx.fillRect(x - 2, y + 7, w + 4, 4);
    ctx.fillStyle = '#f2c200'; ctx.beginPath(); ctx.arc(x + w / 2, y + 1, 2.5, 0, Math.PI * 2); ctx.fill();   // little crown
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x + 5, y + 13, w - 10, 7);              // TELEPHONE sign
    ctx.fillStyle = '#1c1e22'; ctx.font = 'bold ' + Math.max(5, Math.floor(w / 9)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TELEPHONE', x + w / 2, y + 16.8);
    const gx = x + 7, gy = y + 25, gw = w - 14, gh = h - 40;                          // window with small panes
    ctx.fillStyle = '#b8d4e6'; ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = '#c8102e';
    for (let i = 1; i < 3; i++) ctx.fillRect(gx + gw * i / 3 - 1, gy, 2, gh);
    for (let j = 1; j < 6; j++) ctx.fillRect(gx, gy + gh * j / 6 - 1, gw, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(gx + 2, gy + 2, 3, gh - 4);
    ctx.fillStyle = '#a00c24'; ctx.fillRect(x, y + h - 10, w, 10);                  // base
    ctx.fillStyle = '#d4a017'; ctx.fillRect(x + w - 6, y + h * 0.55, 2, 10);        // door handle
  },

  // red double-decker bus: two rows of windows, the destination on the front, big wheels
  bus(f) {
    const { x, y, w, h } = f, wr = Math.min(13, h * 0.14);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h, w / 2, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d7263d'; fillRound(x, y, w, h - 4, 10);
    ctx.fillStyle = '#b81d30'; ctx.fillRect(x, y + h * 0.47, w, 5);                 // band between the decks
    ctx.fillStyle = '#f2c200'; ctx.fillRect(x, y + h - 22, w, 3);                    // stripe at the bottom
    const rowH = h * 0.22;
    for (const ry of [y + 8, y + h * 0.53]) {                                         // upper and lower deck windows
      ctx.fillStyle = '#9fc4e0';
      for (let wx = x + 8; wx < x + w - 24; wx += 26) fillRound(wx, ry, 20, rowH, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      for (let wx = x + 8; wx < x + w - 24; wx += 26) ctx.fillRect(wx + 2, ry + 2, 3, rowH - 4);
    }
    ctx.fillStyle = '#1c1e22'; fillRound(x + w - 22, y + 8, 18, 12, 2);            // destination sign
    ctx.fillStyle = '#f2c200'; ctx.font = 'bold 6px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('No 7', x + w - 13, y + 14);
    ctx.fillStyle = '#9fc4e0'; fillRound(x + w - 22, y + h * 0.53, 18, rowH + 6, 3);   // driver's window
    ctx.fillStyle = '#fff3b0'; fillRound(x + w - 6, y + h - 30, 5, 6, 2);           // headlight
    for (const wx of [x + w * 0.2, x + w * 0.8]) {                                   // wheels
      circle(wx, y + h - wr, wr, '#111'); circle(wx, y + h - wr, wr * 0.45, '#9aa0a6');
    }
  },

  // green wheelie bin with its lid and a wheel
  bin(f) {
    const { x, y, w, h } = f;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x + 3, y + h - 2, w - 4, 3);
    ctx.fillStyle = '#2f6b45';
    ctx.beginPath(); ctx.moveTo(x + 3, y + 5); ctx.lineTo(x + w - 3, y + 5); ctx.lineTo(x + w - 5, y + h - 3); ctx.lineTo(x + 5, y + h - 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#245536'; fillRound(x + 1, y, w - 2, 6, 2);                      // lid
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x + 7, y + 9, 3, h - 16);
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x + w / 2 - 4, y + h * 0.45, 8, 2);     // little label
    circle(x + w - 7, y + h - 4, 3.5, '#111');
  },

  // red pillar box: round top, a slot for the letters, a black foot
  postbox(f) {
    const { x, y, w, h } = f, cx = x + w / 2, bw = w * 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(cx - bw / 2 + 2, y + h - 2, bw, 3);
    ctx.fillStyle = '#c8102e'; fillRound(cx - bw / 2, y + 5, bw, h - 10, 4);
    ctx.beginPath(); ctx.ellipse(cx, y + 6, bw / 2 + 1.5, 6, 0, Math.PI, 0); ctx.fill();   // rounded top
    ctx.fillStyle = '#a00c24'; ctx.fillRect(cx - bw / 2 - 1.5, y + 6, bw + 3, 3);
    ctx.fillStyle = '#1c1e22'; ctx.fillRect(cx - bw / 2 + 3, y + 13, bw - 6, 2.5);   // letter slot
    ctx.fillStyle = '#d4a017'; ctx.beginPath(); ctx.arc(cx, y + h * 0.58, 2.6, 0, Math.PI * 2); ctx.fill();   // royal badge
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(cx - bw / 2 + 2, y + 10, 2, h - 20);
    ctx.fillStyle = '#1c1e22'; ctx.fillRect(cx - bw / 2 - 1, y + h - 5, bw + 2, 5);  // black foot
  },
};
