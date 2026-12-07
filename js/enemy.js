'use strict';
// =====================================================================
//  enemy.js – enemies (robot vacuum cleaners): drive back and forth,
//  turn around at walls and edges
// =====================================================================

const ENEMY_SPEED = 70;

function createEnemy(tx, ty) {
  const w = 45, h = 24;   // flat and wide, like a robot vacuum (drawing scales with this)
  return {
    x: tx * TILE + (TILE - w) / 2,
    y: ty * TILE + TILE - h,
    w: w, h: h,
    vx: 0, vy: 0,
    dir: -1,
    onGround: false,
    alive: true,
    squash: 0,   // (unused now – robot vacuums can't be stopped)
  };
}

function updateEnemy(e, level, dt) {
  if (!e.alive) { e.squash -= dt; return; }

  e.vx = e.dir * ENEMY_SPEED * (e.speedK === undefined ? 1 : e.speedK);   // (speedK: slowed down, e.g. by a sandstorm)
  e.vy = Math.min(e.vy + PLAYER.GRAVITY * dt, PLAYER.MAX_FALL);
  const hitWall = moveAndCollide(e, level, dt, false);
  // some places' enemies wade through the sea: they walk along the bottom at ground level
  // (level.wadeRow = the top row of the ground, e.g. the crabs in the Caribbean – js/caribbean.js)
  const wade = level.wadeRow !== undefined;
  if (wade && e.y + e.h > level.wadeRow * TILE) { e.y = level.wadeRow * TILE - e.h; e.vy = 0; e.onGround = true; }

  if (hitWall) {
    e.dir *= -1;
  } else if (e.onGround) {
    // is there a gap ahead? -> turn around (not into the sea for the waders)
    const aheadX = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
    const ty = Math.floor((e.y + e.h + 1) / TILE);
    const t = tileAt(level, Math.floor(aheadX / TILE), ty);
    if (t !== '#' && t !== '-' && !(wade && ty === level.wadeRow)) e.dir *= -1;
    // some places' enemies won't walk into thorns either (the armadillos in the Amazon – js/amazon.js)
    else if (level.enemiesAvoidSpikes && tileAt(level, Math.floor(aheadX / TILE), Math.floor((e.y + e.h - 2) / TILE)) === '^') e.dir *= -1;
  }

  // fell off the map
  if (e.y > level.h * TILE + 200) { e.alive = false; e.squash = 0; }
}

// =====================================================================
//  The cat: sleeps on the highest cat tree platform. Touch it and it wakes
//  up and chases the guinea pig all the way to the door. Catching = death.
// =====================================================================

const CAT = {
  SPEED: 150,       // running speed (the guinea pig runs 260, so you can outrun it)
  ACCEL: 1400,      // how quickly it speeds up / turns around
  JUMP: 820,        // cats jump high – it can get over the bookcase
  WAKE_TIME: 2.0,   // how long it takes to wake up before the chase starts (s)
  // Tested: with these values you can escape even if you waste ~1.5 s on the way.
  // Higher SPEED or lower WAKE_TIME = harder.
};

// What would you land on at this x when stepping forward from height feetY?
// Looks down from the feet row to the first non-empty tile ('#', '-', '^').
function groundAhead(level, x, feetY) {
  const tx = Math.floor(x / TILE);
  for (let ty = Math.floor((feetY - 1) / TILE); ty < level.h; ty++) {
    const t = tileAt(level, tx, ty);
    if (t !== '.') return t;
  }
  return '.';
}

function createCat(platform) {
  // A real cat is about twice as long as a guinea pig (guinea pig here = 42×30 px).
  // The drawing scales with w (it's made for 44 px width).
  const w = 80, h = 44;
  return {
    x: platform.x + 4, y: platform.y - h, w: w, h: h,
    vx: 0, vy: 0, dir: -1, onGround: true,
    state: 'sleep',   // sleep | waking | chase
    timer: 0, anim: 0,
  };
}

function updateCat(c, level, dt, p) {
  c.anim += dt;
  const dx = (p.x + p.w / 2) - (c.x + c.w / 2);
  const dy = (p.y + p.h) - (c.y + c.h);          // > 0 = the guinea pig is lower

  if (c.state === 'sleep') {
    if (overlaps(p, c)) { c.state = 'waking'; c.timer = CAT.WAKE_TIME; c.dir = Math.sign(dx) || 1; playCatAngry(); }
    return;
  }
  if (c.state === 'waking') {
    c.dir = Math.sign(dx) || c.dir;
    c.timer -= dt;
    if (c.timer <= 0) c.state = 'chase';
    return;
  }

  // chase: run towards the guinea pig
  let want = Math.abs(dx) < 6 ? 0 : Math.sign(dx);
  if (want) c.dir = want;
  // cats won't step on thumbtacks: it stops at the edge and waits (hissing)
  // (checked in the air too, so it doesn't fly over them after jumping off something)
  if (want && groundAhead(level, want > 0 ? c.x + c.w + 2 : c.x - 2, c.y + c.h) === '^') {
    want = 0;
    c.vx = 0;
  }
  if (want) c.vx = clamp(c.vx + want * CAT.ACCEL * dt, -CAT.SPEED, CAT.SPEED);
  else c.vx *= 0.85;
  c.vy = Math.min(c.vy + PLAYER.GRAVITY * dt, PLAYER.MAX_FALL);
  // drops down through platforms if the guinea pig is below; jumps up through them like a real cat
  const hitWall = moveAndCollide(c, level, dt, dy > 40, true);

  // jump over obstacles, or up to where the guinea pig is
  if (c.onGround && (hitWall || (dy < -40 && Math.abs(dx) < 160))) c.vy = -CAT.JUMP;
}
