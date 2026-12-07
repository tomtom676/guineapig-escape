'use strict';
// =====================================================================
//  deaths.js – how it looks (and sounds) when the guinea pig comes to
//  grief. die(kind) in js/game.js says what happened:
//    drown   fell into the water: a big splash, it flails, sinks and
//            only bubbles are left
//    fall    into a deep hole / gorge: tumbles away into the dark, "eeee…"
//    spike   thorns, cacti, tacks, urchins: "OUCH!" – it jumps up, turns
//            over and drops off the screen (the classic way)
//    hit     an animal, robot or barrel bumps into it: knocked flying,
//            spinning, with stars
//    squash  run over (car, vacuum, boulder) or crushed (container):
//            flat as a pancake, then it peels itself up
//    splat   a pigeon dropping or a fruit: covered in it, dizzy, keels over
//    bonk    a coconut on the head: a big bump, dizzy stars, keels over
//    zap     an electric eel: flashes like an X-ray, then sooty and frizzy,
//            smoking
//    bite    a piranha, shark or pelican: it shakes, flashes red and
//            drops away
//    sink    quicksand: a paw waves above the sand… and it's gone
//  How long each one lasts before the level restarts: DEATH_TIME.
// =====================================================================

const DEATH_TIME = { drown: 1.9, fall: 1.4, spike: 1.5, hit: 1.4, squash: 1.6, splat: 1.7, bonk: 1.7, zap: 1.8, bite: 1.5, sink: 1.5 };
const DEATH_WATER = { city: '#3e4a2c', gibraltar: '#2f7fb8', africa: '#2f8fb8', harbour: '#2a9fd0', jungle: '#7a6a3a' };

// where the water surface is (the guinea pig drowns there)
function deathWaterSurface(lv, p) {
  if (lv.theme === 'gibraltar') return (lv.h - 3) * TILE + 8;        // the sea row
  if (lv.theme === 'city') return (lv.h - 1) * TILE + 14;            // the murky water at the bottom of the sewer
  return (lv.h - 2) * TILE + 10;
}
// fell into a hole: water → drown (as soon as it's in), a deep hole → fall (at the bottom of the screen)
function deathInHole(lv, p) {
  if (lv.theme === 'sahara') return null;                            // (quicksand: js/sahara.js)
  const tx = Math.floor((p.x + p.w / 2) / TILE);
  if (!isPit(lv, tx, lv.h - 1)) return null;
  const feet = p.y + p.h;
  if (DEATH_WATER[lv.theme]) return feet > deathWaterSurface(lv, p) + 12 ? 'drown' : null;
  return feet > (lv.h - 1) * TILE + 4 ? 'fall' : null;
}

// ---------------------------------------------------------------------
//  Sounds for each kind (on top of the guinea pig's squeak, playDeath)
// ---------------------------------------------------------------------
function playDeathKind(kind) {
  if (typeof sfxTone !== 'function') return;
  if (kind === 'drown') { if (typeof gibSplash === 'function') gibSplash(); sfxNoise(0.6, 'lowpass', 1500, 300, 0.2); for (let i = 0; i < 6; i++) sfxTone(rnd(300, 600), rnd(700, 1100), 0.08, 'sine', 0.08, 0.4 + i * 0.18); }
  else if (kind === 'fall') { sfxTone(1500, 300, 1.2, 'sine', 0.09, 0, null, [7, 30]); }                             // "eeeeee…"
  else if (kind === 'spike') { sfxTone(900, 1300, 0.12, 'square', 0.05); sfxTone(700, 200, 0.9, 'triangle', 0.08, 0.3); }   // "OUCH!" and down
  else if (kind === 'hit') { sfxNoise(0.15, 'lowpass', 1200, 200, 0.15); sfxTone(600, 150, 0.6, 'triangle', 0.07, 0.05); }
  else if (kind === 'squash') { sfxTone(300, 60, 0.25, 'square', 0.08); sfxNoise(0.2, 'lowpass', 900, 150, 0.15); sfxTone(200, 700, 0.3, 'sine', 0.06, 1.1); }   // squish… and "pop" back up
  else if (kind === 'splat') { sfxNoise(0.25, 'bandpass', 800, 300, 0.15, 0, 1.5); for (let i = 0; i < 3; i++) sfxTone(1800, 1500, 0.12, 'sine', 0.04, 0.3 + i * 0.25); }   // splat + tweety birds
  else if (kind === 'bonk') { sfxTone(500, 480, 0.08, 'square', 0.08); sfxTone(180, 90, 0.15, 'sine', 0.15); for (let i = 0; i < 3; i++) sfxTone(1800, 1500, 0.12, 'sine', 0.04, 0.3 + i * 0.25); }
  else if (kind === 'zap') { for (let i = 0; i < 8; i++) sfxNoise(0.05, 'highpass', 3000, 5000, 0.08, i * 0.06, 0.7); sfxTone(120, 60, 0.6, 'sawtooth', 0.08); sfxNoise(0.8, 'highpass', 4000, 6000, 0.03, 0.7); }   // crackle, then fizzle
  else if (kind === 'bite') { for (let i = 0; i < 3; i++) { sfxTone(220, 120, 0.06, 'square', 0.08, i * 0.12); sfxNoise(0.05, 'bandpass', 2500, 1500, 0.08, i * 0.12, 2); } }   // chomp-chomp-chomp
  else if (kind === 'sink') { for (let i = 0; i < 4; i++) sfxTone(rnd(180, 260), rnd(90, 130), 0.15, 'sine', 0.1, i * 0.25); }   // gloop… gloop…
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
// the guinea pig at x (centre), feetY, turned rot, stretched sx/sy (1 = normal), see-through alpha
function deathPig(x, feetY, rot, sx, sy, alpha, facing, inAir) {
  const s = game.player.w / 30;
  ctx.save(); ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.translate(x, feetY); ctx.rotate(rot || 0); ctx.scale((facing || 1) * s * (sx || 1), s * (sy || 1));
  drawGuineaPig(null, inAir !== false);
  ctx.restore();
}
function deathStars(x, y, t, n) {                                     // little stars (and birds) circling round its head
  for (let i = 0; i < (n || 4); i++) {
    const a = t * 6 + i * Math.PI * 2 / (n || 4), sx = x + Math.cos(a) * 20, sy = y + Math.sin(a) * 7;
    const r = 4;
    poly([[sx, sy - r], [sx + r * 0.35, sy - r * 0.35], [sx + r, sy], [sx + r * 0.35, sy + r * 0.35], [sx, sy + r], [sx - r * 0.35, sy + r * 0.35], [sx - r, sy], [sx - r * 0.35, sy - r * 0.35]], i % 2 ? '#ffe066' : '#fff6c8');
  }
}
function deathBubbles(x, surface, t, n) {
  for (let i = 0; i < n; i++) {
    const k = (t * 1.6 + i / n) % 1, bx = x + Math.sin(i * 2.3 + t * 3) * 10;
    if (k < 0.85) circle(bx, surface - k * 14, 1.5 + k * 2.5, 'rgba(255,255,255,' + (0.9 - k) + ')');
  }
}
function deathText(str, x, y, t, col) {                              // "OUCH!" popping out
  const k = Math.min(1, t / 0.15), a = t > 0.9 ? Math.max(0, 1 - (t - 0.9) / 0.4) : 1;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y - t * 20); ctx.scale(k, k);
  text(str, 0, 0, 18, 'center', col || '#ffffff');
  ctx.restore();
}

function drawDeath(p, d) {
  const t = d.t, x = d.x, y = d.y, f = d.facing, top = y - p.h;
  switch (d.kind) {
    case 'drown': {
      const S = d.surface;
      const sinkY = S + 8 + Math.max(0, t - 0.55) * 45, bob = t < 0.5 ? Math.sin(t * 20) * 3 : Math.sin(t * 8) * 2;
      const fl = Math.sin(t * 22) * 0.35 * Math.max(0, 1 - t / 1.2);  // flailing
      if (t < 1.3) {
        ctx.save(); ctx.beginPath(); ctx.rect(x - 80, S - 300, 160, 300); ctx.clip();   // only what's above the water shows
        deathPig(x, sinkY + bob, fl, 1, 1, 1, f);
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x - 26 + Math.sin(t * 6) * 3, S, 12, 2); ctx.fillRect(x + 12 - Math.sin(t * 6) * 3, S, 10, 2);
      }
      if (t < 0.6) for (let i = 0; i < 10; i++) {                    // the big splash
        const a = -Math.PI / 2 + (i - 4.5) * 0.25, v = 140 + (i % 3) * 40, k = t;
        circle(x + Math.cos(a) * v * k, S + Math.sin(a) * v * k + 500 * k * k, 3 - k * 3, 'rgba(255,255,255,0.85)');
      }
      ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.6 - t * 0.3) + ')'; ctx.lineWidth = 2;   // rings spreading out
      for (const r0 of [0, 0.5]) { const r = (t + r0) % 1.4; ctx.beginPath(); ctx.ellipse(x, S + 1, 10 + r * 40, 2 + r * 6, 0, 0, Math.PI * 2); ctx.stroke(); }
      deathBubbles(x, S, t, t > 0.8 ? 6 : 3);
      break;
    }
    case 'fall': {                                                   // tumbling away down into the dark gorge
      const k = Math.min(1, t / 1.2), sc = 1 - k * 0.8;
      deathPig(x + d.dir * k * 14, y + 20 * t + 30 * t * t, t * 5, sc, sc, 1 - k * 0.9, f);
      break;
    }
    case 'spike': {
      const up = t < 0.25 ? 0 : (t - 0.25), yy = top - (300 * up - 900 * up * up);
      if (t < 0.25) deathPig(x + Math.sin(t * 80) * 2, y, 0, 1.1, 0.9, 1, f, false);   // a jolt
      else deathPig(x, yy, Math.PI, 1, 1, 1, f);                       // flipped over, up… and down off the screen
      deathText('OUCH!', x, top - 14, t, '#ff8a80');
      break;
    }
    case 'hit': {
      const k = t, xx = x + d.dir * 170 * k, yy = y - 260 * k + 700 * k * k;
      deathPig(xx, yy, d.dir * k * 9, 1, 1, 1, f);
      deathStars(xx, yy - p.h - 4, t, 4);
      if (t < 0.12) circle(x, y - p.h / 2, 26 * (1 - t / 0.12), 'rgba(255,255,255,0.8)');   // the bump
      break;
    }
    case 'squash': {
      const back = t > 1.05 ? Math.min(1, (t - 1.05) / 0.3) : 0;     // peels itself up at the end
      const sy = t < 0.1 ? 1 - t / 0.1 * 0.8 : 0.2 + back * 0.8 * (1 + Math.sin(back * Math.PI) * 0.3), sx = 1 / Math.max(0.35, Math.sqrt(sy));
      deathPig(x, y, 0, sx, sy, 1, f, false);
      if (t > 0.15 && back === 0) deathStars(x, y - 14, t, 3);
      if (t < 0.4) for (let i = 0; i < 6; i++) circle(x + (i - 2.5) * 12, y - 2 - Math.abs(Math.sin(i)) * 8 * (1 - t / 0.4), 3, 'rgba(200,190,170,' + (0.7 - t) + ')');   // dust
      break;
    }
    case 'splat':
    case 'bonk': {
      const keel = Math.min(1, Math.max(0, (t - 0.9) / 0.35)), sway = (1 - keel) * Math.sin(t * 7) * 0.12;
      deathPig(x, y, sway + keel * f * -1.45, 1, 1, 1, f, false);
      const hx = x + f * 12 * (1 - keel), hy = y - p.h + 4 + keel * 10;
      if (d.kind === 'splat') {                                      // covered in it: white (a dropping) or orange (fruit)
        const goo = game.level.theme === 'jungle' ? '#f39c12' : '#f4f1e6';
        oval(hx - f * 2, hy - 2, 13, 6, goo); for (let i = 0; i < 4; i++) oval(hx - 10 + i * 7, hy + 3 + (i % 2) * 5 + Math.min(6, t * 8), 2.2, 4, goo);
      } else {                                                       // a big bump on the head
        circle(hx - f * 2, hy - 6, 6, '#e8a0a0'); circle(hx - f * 3, hy - 8, 2, 'rgba(255,255,255,0.5)');
      }
      if (t < 0.12) poly([[hx - 14, hy - 14], [hx, hy - 4], [hx + 14, hy - 14], [hx + 6, hy], [hx + 16, hy + 8], [hx, hy + 4], [hx - 16, hy + 8], [hx - 6, hy]], 'rgba(255,255,255,0.7)');
      deathStars(hx, hy - 12, t, 5);
      break;
    }
    case 'zap': {
      if (t < 0.6) {                                                 // flashing: guinea pig / X-ray skeleton
        if (Math.floor(t / 0.07) % 2) {
          ctx.fillStyle = 'rgba(160,230,255,0.9)'; ctx.beginPath(); ctx.ellipse(x, y - 16, 26, 18, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;            // the little skeleton
          ctx.beginPath(); ctx.moveTo(x - 16, y - 14); ctx.lineTo(x + 12, y - 14);
          for (let i = -12; i <= 8; i += 5) { ctx.moveTo(x + i, y - 14); ctx.lineTo(x + i, y - 22); ctx.moveTo(x + i, y - 14); ctx.lineTo(x + i, y - 6); }
          for (const lx of [-10, -4, 6, 10]) { ctx.moveTo(x + lx, y - 6); ctx.lineTo(x + lx, y); }
          ctx.stroke(); circle(x + f * 18, y - 20, 7, '#ffffff'); circle(x + f * 20, y - 21, 2, 'rgba(160,230,255,1)');
        } else deathPig(x + (Math.random() - 0.5) * 4, y, 0, 1, 1, 1, f, false);
      } else {                                                       // sooty and frizzy, smoking
        ctx.save(); ctx.filter = 'brightness(0.3)'; deathPig(x, y, Math.sin(t * 3) * 0.05, 1, 1, 1, f, false); ctx.restore();
        ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 2;               // hair standing on end
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * 5, y - p.h + 4); ctx.lineTo(x + i * 6 + Math.sin(i * 3) * 3, y - p.h - 8 - Math.abs(i) * 1.5); ctx.stroke(); }
        circle(x + f * 14, y - 22, 2.5, '#ffffff');                   // a blinking eye in the soot
        for (let i = 0; i < 4; i++) { const k = ((t - 0.6) * 0.8 + i / 4) % 1; circle(x - 6 + i * 4 + Math.sin(k * 6 + i) * 6, y - p.h - 10 - k * 40, 4 + k * 8, 'rgba(90,90,90,' + 0.5 * (1 - k) + ')'); }
      }
      break;
    }
    case 'bite': {
      const shake = t < 0.6 ? Math.sin(t * 70) * 5 : 0, drop = t > 0.6 ? (t - 0.6) : 0;
      ctx.save();
      if (t < 0.6 && Math.floor(t / 0.08) % 2) ctx.filter = 'sepia(1) saturate(6) hue-rotate(-30deg)';   // flashing red
      deathPig(x + shake, y + 400 * drop * drop, drop * 5 * d.dir, 1, 1, 1, f);
      ctx.restore();
      if (t < 0.6) {                                                 // CHOMP marks
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 12 + i * 8, y - p.h - 6); ctx.lineTo(x - 8 + i * 8, y - p.h + 2); ctx.lineTo(x - 4 + i * 8, y - p.h - 6); ctx.stroke(); }
        deathText('CHOMP!', x, top - 16, t, '#ffd166');
      }
      break;
    }
    case 'sink': {                                                   // quicksand: just a paw waving… then sand bubbles
      const sy = (game.level.h - 2) * TILE + 4;                      // the sand's surface
      if (t < 1.0) {
        const py = sy + t * 12, wave = Math.sin(t * 18) * 6;
        ctx.strokeStyle = '#e8a0a0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x + wave, py - 14 + t * 10); ctx.stroke(); ctx.lineCap = 'butt';
        circle(x + wave, py - 15 + t * 10, 3.5, '#e8a0a0');
      }
      for (let i = 0; i < 4; i++) { const k = (t * 1.3 + i / 4) % 1; oval(x - 12 + i * 8, sy - 2 - k * 4, 3 + k * 3, 1.5 + k, 'rgba(160,120,60,' + (0.8 - k * 0.8) + ')'); }
      break;
    }
    default: deathPig(x, y, 0, 1, 1, Math.floor(t * 10) % 2 ? 1 : 0.3, f, false);
  }
}
