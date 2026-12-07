'use strict';
// =====================================================================
//  player.js – the player and their physics
//  Feel free to tweak the values in PLAYER and see how the game feel changes.
// =====================================================================

const PLAYER = {
  RUN: 260,              // max running speed (px/s)
  ACCEL_GROUND: 2400,    // acceleration on the ground
  ACCEL_AIR: 1500,       // acceleration in the air
  FRICTION_GROUND: 2200, // braking on the ground
  FRICTION_AIR: 500,     // braking in the air
  JUMP: 640,             // jump strength
  GRAVITY: 1900,         // gravity
  LOW_JUMP_MULT: 2.6,    // release jump early and the player jumps lower
  MAX_FALL: 900,         // max falling speed
  COYOTE: 0.1,           // how long after walking off an edge you can still jump (s)
  JUMP_BUFFER: 0.12,     // how long a jump press is remembered before landing (s)
};

// Guinea pig animation (purely visual, doesn't affect physics)
const PLAYER_ANIM = {
  LAND_TIME: 0.15,       // how long the body stays squashed after landing (s)
  POPCORN_TIME: 0.45,    // length of one happy "popcorn" hop (s)
  POPCORN_DELAY: 1.5,    // how long to stand still before popcorning can start (s)
  POPCORN_CHANCE: 0.6,   // roughly how many popcorn hops per second while idle
};

function createPlayer(start) {
  const w = 42, h = 30;   // guinea pig is wider than tall (drawing scales with this)
  return {
    x: start.tx * TILE + (TILE - w) / 2,
    y: start.ty * TILE + TILE - h,
    w: w, h: h,
    vx: 0, vy: 0,
    onGround: false,
    coyote: 0,
    jumpBuffer: 0,
    facing: 1,
    prevY: 0,
    // standing too far over an edge
    teeter: 0,          // how long it has been wobbling on the edge (s)
    teeterSide: 1,      // which side it would fall to (-1 left, 1 right)
    slipping: false,    // slipped off – can't be controlled until it lands
    slipTime: 0,
    slipAirborne: false,
    // animation
    animTime: 0,
    runPhase: 0,
    landSquash: 0,
    idleTime: 0,
    popcorn: 0,
  };
}

function updatePlayer(p, level, dt, input) {
  // --- horizontal movement ---
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const grip = p.onGround && p.grip !== undefined ? p.grip : 1;   // (on ice a place sets p.grip < 1: it slides)
  if (dir !== 0) {
    const accel = (p.onGround ? PLAYER.ACCEL_GROUND : PLAYER.ACCEL_AIR) * grip;
    const turning = Math.sign(p.vx) === -dir;   // brakes faster when turning around
    p.vx += dir * accel * (turning ? 2 : 1) * dt;
    p.facing = dir;
  } else {
    const f = (p.onGround ? PLAYER.FRICTION_GROUND : PLAYER.FRICTION_AIR) * grip * dt;
    p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
  }
  p.vx = clamp(p.vx, -PLAYER.RUN, PLAYER.RUN);

  // --- jump (with coyote time and jump buffer) ---
  if (input.jumpPressed) p.jumpBuffer = PLAYER.JUMP_BUFFER;
  else p.jumpBuffer -= dt;
  p.coyote = p.onGround ? PLAYER.COYOTE : p.coyote - dt;

  if (p.jumpBuffer > 0 && p.coyote > 0) {
    p.vy = -PLAYER.JUMP;
    p.jumpBuffer = 0;
    if (typeof playJump === 'function') playJump();               // (js/sfx.js)
    p.coyote = 0;
  }

  // --- gravity ---
  // (bounced up by a dolphin – p.springy – it goes up all the way even without holding jump)
  const g = (p.vy < 0 && !input.jumpHeld && !p.springy) ? PLAYER.GRAVITY * PLAYER.LOW_JUMP_MULT : PLAYER.GRAVITY;
  p.vy = Math.min(p.vy + g * dt, PLAYER.MAX_FALL);

  p.prevY = p.y;
  const wasOnGround = p.onGround;
  moveAndCollide(p, level, dt, input.down);
  updatePlayerAnim(p, dt, wasOnGround, level);
}

// ---------------------------------------------------------------------
//  Slipping off edges: if more than half of the guinea pig hangs over the
//  edge of whatever it stands on, it wobbles for a moment and then slips off.
// ---------------------------------------------------------------------
const EDGE = {
  TEETER_TIME: 1.0,    // how long it can stand on the edge before slipping (s)
  MIN_SUPPORT: 0.5,    // at least this much of its width must be on something
};

// how many pixels of the guinea pig's width are standing on something solid
function supportedWidth(p, level) {
  if (p.riding) {                    // (riding something at ground level – e.g. walking out of a container onto the quay – the ground counts too)
    const e = p.riding;
    return Math.max(Math.min(p.x + p.w, e.x + e.w) - Math.max(p.x, e.x), tileSupport(p, level));
  }
  return tileSupport(p, level);
}
function tileSupport(p, level) {
  const ty = Math.floor((p.y + p.h + 1) / TILE);
  let s = 0;
  for (let tx = Math.floor(p.x / TILE); tx <= Math.floor((p.x + p.w - 0.01) / TILE); tx++) {
    const t = tileAt(level, tx, ty);
    if (t === '#' || t === '-') s += Math.min(p.x + p.w, (tx + 1) * TILE) - Math.max(p.x, tx * TILE);
  }
  return s;
}

// is there something to stand on under this x?
function supportAt(p, level, x) {
  if (p.riding && x >= p.riding.x && x <= p.riding.x + p.riding.w) return true;
  const t = tileAt(level, Math.floor(x / TILE), Math.floor((p.y + p.h + 1) / TILE));
  return t === '#' || t === '-';
}

// Called every frame before the player moves. Returns the input to use
// (while slipping the player has no control – it just slides off).
function updateEdge(p, level, dt, input) {
  const grounded = p.onGround || !!p.riding;
  if (!p.slipping) {
    if (grounded && supportedWidth(p, level) < p.w * EDGE.MIN_SUPPORT) {
      if (p.teeter === 0) {                                  // which side is hanging in the air?
        const leftOk = supportAt(p, level, p.x + 2), rightOk = supportAt(p, level, p.x + p.w - 2);
        p.teeterSide = rightOk && !leftOk ? -1 : leftOk && !rightOk ? 1 : p.facing;
      }
      p.teeter += dt;
      if (p.teeter >= EDGE.TEETER_TIME) {                    // too long – whoops!
        p.slipping = true; p.slipTime = 0; p.slipAirborne = false;
        playSlip();
      }
    } else {
      p.teeter = 0;
    }
  }
  if (!p.slipping) return input;

  p.slipTime += dt;
  if (!grounded) p.slipAirborne = true;
  if ((p.slipAirborne && grounded) || p.slipTime > 2) {     // landed (or safety timeout): back in control
    p.slipping = false; p.teeter = 0;
    return input;
  }
  return { left: p.teeterSide < 0, right: p.teeterSide > 0, down: false, jumpHeld: false, jumpPressed: false };
}

// What is the guinea pig standing on? Decides which footstep sound plays.
// 'wood' | 'soft' (sofa, cat tree) | 'cloth' (tablecloth, awning) | 'plastic' (vacuum, suitcase)
// | 'grass' | 'stone' (pavement, mountain rock) | 'sand' (beach)
function surfaceUnder(p, level) {
  if (p.riding) {                    // what it's riding: a rope bridge is wood, an animal is soft, a robot vacuum plastic…
    const r = p.riding;
    if (r.surface) return r.surface;
    if (r.deck !== undefined || r.kind === 'boat' || r.kind === 'crane') return 'wood';
    if (['camel', 'capybara', 'turtle', 'lily'].includes(r.kind) || (level.enemies.includes(r) && level.theme !== 'house')) return 'soft';
    return 'plastic';
  }
  const cx = p.x + p.w / 2, feet = p.y + p.h;
  const f = level.furniture.find(f => cx >= f.x && cx < f.x + f.w && Math.abs(feet - f.y) < 2);
  if (f) return { sofa: 'soft', cattree: 'soft', table: 'cloth', chair: 'wood', bookcase: 'wood', suitcase: 'plastic' }[f.kind] || 'wood';
  const t = tileAt(level, Math.floor(cx / TILE), Math.floor((feet + 1) / TILE));
  if (level.theme === 'house') return 'wood';                // wooden floor, shelves
  if (t === '-') return { city: 'cloth', andes: 'stone' }[level.theme] || 'wood';   // awning, stone ledge, planks
  const theme = THEMES[level.theme];
  return theme ? theme.surface : 'grass';                    // pavement, deck, sand, jungle floor…
}

function updatePlayerAnim(p, dt, wasOnGround, level) {
  if (!p.onGround) p.airVy = p.vy;                     // (how fast it was falling, for the landing sound)
  p.animTime += dt;

  // landing -> squash for a moment
  if (p.onGround && !wasOnGround) {
    p.landSquash = PLAYER_ANIM.LAND_TIME;
    if (typeof playLand === 'function' && !p.riding) playLand(surfaceUnder(p, level), p.airVy || 0);   // paw tap, a thump after a big fall (js/sfx.js)
  }
  else p.landSquash = Math.max(0, p.landSquash - dt);

  // running -> legs and body move faster the faster it runs
  if (p.onGround || p.riding) {
    const step = Math.floor(p.runPhase / Math.PI);
    p.runPhase += Math.abs(p.vx) * dt * 0.07;
    if (Math.abs(p.vx) > 10 && Math.floor(p.runPhase / Math.PI) !== step) playStep(surfaceUnder(p, level));   // paw tap
  }

  // standing still -> occasional happy popcorn hop
  const idle = p.onGround && p.vx === 0;
  p.idleTime = idle ? p.idleTime + dt : 0;
  if (!idle) p.popcorn = 0;
  else if (p.popcorn > 0) p.popcorn = Math.max(0, p.popcorn - dt);
  else if (p.idleTime > PLAYER_ANIM.POPCORN_DELAY && Math.random() < dt * PLAYER_ANIM.POPCORN_CHANCE) {
    p.popcorn = PLAYER_ANIM.POPCORN_TIME;
    if (typeof playPopcorn === 'function') playPopcorn();
  }
}

// Is the player touching spikes? (a spike has a smaller hitbox than a full tile)
function touchesSpikes(p, level) {
  const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w) / TILE);
  const y0 = Math.floor(p.y / TILE), y1 = Math.floor((p.y + p.h) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tileAt(level, tx, ty) !== '^') continue;
      const spike = { x: tx * TILE + 4, y: ty * TILE + TILE / 2, w: TILE - 8, h: TILE / 2 };
      if (overlaps(p, spike)) return { tx, ty };                    // (which tile it was: in Gibraltar the sea row is ^ too)
    }
  }
  return null;
}
