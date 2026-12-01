// Wick, the creatures, and the three things waiting at the bottom.
"use strict";

// Move an axis-aligned box through the tile world. Returns flags for what it hit.
function moveBox(b, dx, dy, platforms = true, drop = false) {
  const res = { hx: false, hy: false, ground: false, ceil: false };
  // horizontal
  if (dx) {
    b.x += dx;
    const y0 = Math.floor(b.y / TS), y1 = Math.floor((b.y + b.h - .01) / TS);
    if (dx > 0) { const tx = Math.floor((b.x + b.w) / TS); for (let ty = y0; ty <= y1; ty++) if (World.solid(tx, ty)) { b.x = tx * TS - b.w - .001; res.hx = true; break; } }
    else { const tx = Math.floor(b.x / TS); for (let ty = y0; ty <= y1; ty++) if (World.solid(tx, ty)) { b.x = (tx + 1) * TS + .001; res.hx = true; break; } }
  }
  if (dy) {
    const oldBottom = b.y + b.h;
    b.y += dy;
    const x0 = Math.floor(b.x / TS), x1 = Math.floor((b.x + b.w - .01) / TS);
    if (dy > 0) {
      const ty = Math.floor((b.y + b.h) / TS);
      for (let tx = x0; tx <= x1; tx++) {
        const t = World.get(tx, ty);
        if (TILE[t].solid || (platforms && !drop && TILE[t].platform && oldBottom <= ty * TS + .5)) { b.y = ty * TS - b.h; res.hy = true; res.ground = true; break; }
      }
    } else {
      const ty = Math.floor(b.y / TS);
      for (let tx = x0; tx <= x1; tx++) if (World.solid(tx, ty)) { b.y = (ty + 1) * TS + .001; res.hy = true; res.ceil = true; break; }
    }
  }
  return res;
}
function boxTiles(b, fn) {
  const x0 = Math.floor(b.x / TS), x1 = Math.floor((b.x + b.w - .01) / TS), y0 = Math.floor(b.y / TS), y1 = Math.floor((b.y + b.h - .01) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (fn(World.get(tx, ty), tx, ty)) return true;
  return false;
}
function lineClear(ax, ay, bx, by) {
  const n = Math.ceil(dist(ax, ay, bx, by) / 6);
  for (let i = 1; i < n; i++) { const t = i / n; if (World.solidPx(lerp(ax, bx, t), lerp(ay, by, t))) return false; }
  return true;
}

// ---------------------------------------------------------------- Wick
const PHYS = { run: 100, accG: 1100, accA: 750, grav: 900, jump: 310, djump: 280, maxFall: 400, dash: 300, dashT: .2, slide: 55, wjx: 125, wjy: 305 };

function makePlayer(x, y) {
  return {
    x, y, w: 8, h: 14, vx: 0, vy: 0, face: 1, ground: false, coyote: 0, jbuf: 0, anim: 0,
    swing: 0, swingDur: .24, swingCd: 0, swingDir: "side", swingHit: false, aimTile: null,
    dashT: 0, dashCd: 0, canDash: true, canDJ: true, wall: 0, wallLock: 0, inWater: false,
    inv: 0, hidden: null, healT: 0, safe: { x, y }, safeT: 0, landT: 0, stepT: 0,
    candleOn: true, abilities: G.abilities, tier: G.tier,
  };
}

function updatePlayer(p, dt, I) {
  p.abilities = G.abilities; p.tier = G.tier;
  p.inv = Math.max(0, p.inv - dt); p.swingCd -= dt; p.dashCd -= dt; p.wallLock -= dt; p.anim += dt;
  if (p.swing > 0) p.swing -= dt;
  if (p.hidden) {
    p.vx = p.vy = 0;
    if (I.pressed.interact || I.pressed.jump || I.pressed.left || I.pressed.right || I.pressed.up) unhide(p);
    return;
  }
  // healing: stand still and focus
  if (I.down.heal && G.embers >= 3 && G.hp < G.maxHp && p.ground) {
    p.healT += dt; p.vx = approach(p.vx, 0, PHYS.accG * dt);
    if (Math.random() < .4) spark(p.x + p.w / 2 + rnd(-6, 6), p.y + rnd(0, 14), "rgba(255,220,150,A)", 1.5, -20);
    if (p.healT >= .9) { p.healT = 0; G.embers -= 3; G.hp++; SND.play("heal"); floatText(p, "+1", "#ffd98a"); }
  } else p.healT = 0;
  const healing = p.healT > 0;
  // guarding with the snuffer
  const guard = I.down.guard && G.abilities.blade && !healing && p.swing <= 0 && p.dashT <= 0;
  if (guard) { if (!p.guarding) p.guardT = 0; p.guardT += dt; }
  p.guarding = guard;

  const wet = boxTiles({ x: p.x, y: p.y + 6, w: p.w, h: p.h - 6 }, t => t === T.WATER);
  const headWet = boxTiles({ x: p.x, y: p.y, w: p.w, h: 4 }, t => t === T.WATER);
  if (wet && !p.inWater) { SND.play("splash"); for (let i = 0; i < 8; i++) spark(p.x + p.w / 2, p.y + p.h, "rgba(170,210,220,A)", 2, -80); }
  p.inWater = wet;
  if (headWet && p.candleOn) { setCandle(false); say("Your candle hisses out in the water.", 2.5); }

  // horizontal
  let mx = (I.down.right ? 1 : 0) - (I.down.left ? 1 : 0);
  if (healing) mx = 0;
  if (p.dashT > 0) {
    p.dashT -= dt; p.vy = 0;
    if (Math.random() < .8) spark(p.x + p.w / 2, p.y + rnd(2, 12), "rgba(200,60,50,A)", 1.5, 0);
  } else {
    const top = PHYS.run * (wet ? .6 : 1) * (p.guarding ? .35 : 1);
    if (p.wallLock <= 0) p.vx = approach(p.vx, mx * top, (p.ground ? PHYS.accG : PHYS.accA) * dt);
    if (mx && !p.guarding) p.face = mx;
    p.vy += PHYS.grav * (wet ? .35 : 1) * dt;
    p.vy = Math.min(p.vy, wet ? 70 : PHYS.maxFall);
  }
  // walls: anyone can kick off a wall; the hooked mittens add sliding and grip on wax-glazed rock
  p.wall = 0;
  if (!p.ground && p.dashT <= 0 && !wet) {
    const cling = G.abilities.cling;
    const grip = (x, y) => World.solidPx(x, y) && (cling || !TILE[World.get(Math.floor(x / TS), Math.floor(y / TS))].slick);
    const probe = d => { const x = d > 0 ? p.x + p.w + 2 : p.x - 2; return grip(x, p.y + 2) && grip(x, p.y + p.h - 2); };
    const tr = probe(1), tl = probe(-1);
    if (tr || tl) { p.wallSide = tr ? 1 : -1; p.wallCoy = .12; }
    if (cling) { if (mx > 0 && tr) p.wall = 1; else if (mx < 0 && tl) p.wall = -1; }
    if (p.wall && p.vy > PHYS.slide) p.vy = PHYS.slide;
    if (p.wall) { p.canDash = true; p.canDJ = true; if (Math.random() < .2) spark(p.wall > 0 ? p.x + p.w : p.x, p.y + p.h, "rgba(200,190,180,A)", 1, 10); }
  }
  p.wallCoy = (p.wallCoy || 0) - dt;
  if (p.ground) p.wallCoy = 0;
  // jumping
  if (I.pressed.jump) p.jbuf = .13; else p.jbuf -= dt;
  p.coyote = p.ground ? .1 : p.coyote - dt;
  if (p.jbuf > 0 && !healing) {
    if (I.down.down && p.ground && standingOnPlatform(p)) { p.y += 3; p.ground = false; p.jbuf = 0; p.dropT = .2; }
    else if (p.coyote > 0) { p.vy = -PHYS.jump; p.coyote = 0; p.jbuf = 0; SND.play("jump"); }
    else if (wet) { p.vy = -170; p.jbuf = 0; SND.play("splash"); }
    else if (p.wallCoy > 0) { p.vy = -PHYS.wjy; p.vx = -p.wallSide * PHYS.wjx; p.face = -p.wallSide; p.wallLock = .12; p.jbuf = 0; p.wallCoy = 0; SND.play("jump"); }
    else if (G.abilities.wings && p.canDJ) { p.vy = -PHYS.djump; p.canDJ = false; p.jbuf = 0; SND.play("jump"); for (let i = 0; i < 10; i++) spark(p.x + p.w / 2 + rnd(-6, 6), p.y + p.h, "rgba(220,215,200,A)", 1.5, 40); }
  }
  if (!I.down.jump && p.vy < -120 && p.dashT <= 0 && !wet) p.vy *= .5;
  // dash
  if (I.pressed.dash && G.abilities.dash && p.canDash && p.dashCd <= 0 && !healing) {
    const d = mx || p.face; p.face = d; p.vx = d * PHYS.dash; p.dashT = PHYS.dashT; p.dashCd = .45; SND.play("dash");
    if (!p.ground) p.canDash = false;
  }
  if (p.dashT <= 0 && Math.abs(p.vx) > PHYS.run * 1.05 && p.wallLock <= 0) p.vx = approach(p.vx, sign(p.vx) * PHYS.run, 1400 * dt);
  // move
  p.dropT = (p.dropT || 0) - dt;
  const wasGround = p.ground;
  const r = moveBox(p, p.vx * dt, p.vy * dt, true, I.down.down && I.down.jump || p.dropT > 0);
  if (r.hx) { if (p.dashT > 0) p.dashT = 0; p.vx = 0; }
  if (r.hy) p.vy = 0;
  p.ground = r.ground;
  if (p.ground) { p.canDash = true; p.canDJ = true; if (!wasGround && p.landT <= 0) { SND.play("land"); p.landT = .2; } }
  p.landT -= dt;
  if (p.ground && Math.abs(p.vx) > 30) { p.stepT -= dt; if (p.stepT <= 0) { p.stepT = .28; SND.play("step"); } }
  // safe ground for spike respawns
  if (p.ground && !boxTiles({ x: p.x - 20, y: p.y, w: p.w + 40, h: p.h + 4 }, t => t === T.SPIKES)) { p.safeT += dt; if (p.safeT > .15) p.safe = { x: p.x, y: p.y }; } else p.safeT = 0;
  // hazards
  if (boxTiles({ x: p.x + 1, y: p.y + 4, w: p.w - 2, h: p.h - 4 }, t => t === T.SPIKES)) {
    hurt(1, 0, true);
    if (G.hp > 0) { p.x = p.safe.x; p.y = p.safe.y; p.vx = p.vy = 0; fadeFlash(); }
  }
  // swinging the pick
  if ((I.pressed.attack || (I.down.attack && (I.mouseHeld || TOUCH))) && p.swingCd <= 0 && !healing && !p.guarding) startSwing(p, I);
  if (I.pressed.build) placeBlock(I.buildAt || null);
  if (p.swing > 0 && !p.swingHit && p.swing < p.swingDur - .04) { p.swingHit = true; resolveSwing(p); }
}
function standingOnPlatform(p) {
  const ty = Math.floor((p.y + p.h + 1) / TS);
  const a = World.get(Math.floor(p.x / TS), ty), b = World.get(Math.floor((p.x + p.w) / TS), ty);
  return (TILE[a].platform || !TILE[a].solid) && (TILE[b].platform || !TILE[b].solid) && (TILE[a].platform || TILE[b].platform);
}
function startSwing(p, I) {
  p.swing = p.swingDur; p.swingCd = G.abilities.blade ? .26 : .3; p.swingHit = false;
  if (I.aim) {
    const ax = I.aim.x - (p.x + p.w / 2), ay = I.aim.y - (p.y + 6);
    p.face = ax < 0 ? -1 : 1;
    p.swingDir = ay < -Math.abs(ax) * 1.2 ? "up" : (ay > Math.abs(ax) * 1.2 ? "down" : "side");
    p.aimPt = { x: I.aim.x, y: I.aim.y };
  } else {
    p.swingDir = I.down.up ? "up" : (I.down.down && !p.ground ? "down" : (I.down.down ? "downmine" : "side"));
    p.aimPt = null;
  }
  SND.play("swing");
}
function swingBox(p) {
  const cxp = p.x + p.w / 2, cyp = p.y + p.h / 2;
  if (p.swingDir === "up") return { x: cxp - 10, y: p.y - 18, w: 20, h: 20 };
  if (p.swingDir === "down") return { x: cxp - 9, y: p.y + p.h - 2, w: 18, h: 20 };
  const reach = G.abilities.blade ? 30 : 22;
  return { x: p.face > 0 ? cxp : cxp - reach, y: cyp - 10, w: reach, h: 18 };
}
function resolveSwing(p) {
  const box = swingBox(p), dmg = [0, 1, 2, 3][G.tier];
  let hitSomething = false, gainEmber = false;
  for (const e of G.enemies) {
    if (e.dead || !e.hittable) continue;
    const eb = enemyBox(e);
    if (overlap(box, eb)) {
      if (e.type === "wick" && !e.lit) continue;
      hitSomething = true;
      if (damageEnemy(e, dmg + (G.abilities.blade ? 1 : 0), p.face, p.swingDir)) gainEmber = true;
    }
  }
  if (hitSomething) {
    if (gainEmber) G.embers = Math.min(6, G.embers + 1);
    if (p.swingDir === "down") { p.vy = -260; p.canDash = true; p.canDJ = true; }
    else p.vx -= p.face * 60;
    G.hitstop = .05;
    return;
  }
  // otherwise dig
  let tx, ty;
  const cxp = p.x + p.w / 2, cyp = p.y + p.h / 2;
  if (p.aimPt) {
    const ax = p.aimPt.x, ay = p.aimPt.y, d = dist(ax, ay, cxp, cyp), reach = 2.5 * TS;
    const k = d > reach ? reach / d : 1;
    let found = null;
    const n = 24;
    for (let i = 1; i <= n; i++) {
      const t = i / n * k, x = cxp + (ax - cxp) * t, y = cyp + (ay - cyp) * t, gx = Math.floor(x / TS), gy = Math.floor(y / TS), tt = World.get(gx, gy);
      if (tt !== T.AIR && tt !== T.WATER && !TILE[tt].platform) { found = [gx, gy]; break; }
    }
    if (!found) return;
    [tx, ty] = found;
  } else {
    // the pick reaches two tiles: the nearest one, and if that is open, the one beyond it
    const dirs = { side: [p.face, 0], up: [0, -1], down: [0, 1], downmine: [0, 1] }[p.swingDir];
    const open = t => t === T.AIR || t === T.WATER || TILE[t].platform;
    let found = null;
    for (let k = 0; k < 2 && !found; k++) {
      const ox = cxp + dirs[0] * (p.w / 2 + 4 + k * TS), oy = (p.swingDir === "side" ? cyp : dirs[1] < 0 ? p.y - 4 - k * TS : p.y + p.h + 4 + k * TS);
      // sideways: middle, then head height, then knee height
      const cand = p.swingDir === "side" ? [cyp, p.y + 2, p.y + p.h - 2].map(y => [Math.floor(ox / TS), Math.floor(y / TS)]) : [[Math.floor(ox / TS), Math.floor(oy / TS)]];
      for (const [ax, ay] of cand) if (!open(World.get(ax, ay))) { found = [ax, ay]; break; }
    }
    if (!found) return;
    [tx, ty] = found;
  }
  mineTile(tx, ty, dmg);
}
let lastTooHard = 0;
function mineTile(tx, ty, dmg) {
  const t = World.get(tx, ty), d = TILE[t];
  if (t === T.AIR || t === T.WATER || d.platform) return;
  const px = tx * TS + 8, py = ty * TS + 8;
  if (!d.hp) { SND.play("clink"); for (let i = 0; i < 4; i++) spark(px, py, "rgba(255,240,200,A)", 1.5, -30); return; }
  if (d.tier > G.tier) {
    SND.play("clink"); for (let i = 0; i < 5; i++) spark(px, py, "rgba(255,240,200,A)", 1.5, -30);
    if (G.time - lastTooHard > 3) { lastTooHard = G.time; say(`The ${d.name} is too hard for this pick.`, 2.5); }
    return;
  }
  const i = ty * WW + tx, done = (World.dmg.get(i) || 0) + dmg;
  SND.play("mine", t === T.HARDSALT || t === T.GLIMMER || t === T.BONEWAX);
  const col = { [T.DIRT]: "rgba(90,70,55,A)", [T.SALT]: "rgba(200,190,190,A)", [T.HARDSALT]: "rgba(230,230,240,A)", [T.GLIMMER]: "rgba(140,230,255,A)", [T.COPPER]: "rgba(190,120,60,A)", [T.TALLOW]: "rgba(220,200,130,A)", [T.ROOT]: "rgba(80,55,35,A)", [T.WAXSTONE]: "rgba(170,160,150,A)", [T.BONEWAX]: "rgba(220,210,180,A)" }[t] || "rgba(200,200,200,A)";
  for (let k = 0; k < 4; k++) spark(px, py, col, 2, -40);
  if (done >= d.hp) {
    World.set(tx, ty, T.AIR);
    for (let k = 0; k < 6; k++) spark(px, py, col, 2.5, -60);
    if (d.drop) { G.inv[d.drop] = (G.inv[d.drop] || 0) + 1; floatTextAt(px, py, "+1 " + ({ salt: "salt", copper: "copper", glimmer: "glimmer", tallow: "tallow", rootwood: "rootwood", saltcap: "saltcap", torch: "torch", block: "block" }[d.drop]), "#e8dcc4"); if (d.drop === "block" && G.inv.block >= 3 && !G.flags.buildHint) { G.flags.buildHint = true; hint(TOUCH ? "Clay and waxstone you dig are building blocks. Tap Block to place one: jump and place one under yourself to climb, or build steps and bridges. Hold ▲ or ▼ to place above or below." : SIGNS.build, 7); } updateHud(); }
  } else World.dmg.set(i, done);
}

// ---------------------------------------------------------------- building
function placeBlock(at) {
  const p = G.p;
  if ((G.inv.block || 0) <= 0) { say("You have no blocks. Dig clay or waxstone to get some.", 2.5); return; }
  let tx, ty;
  const cxp = p.x + p.w / 2;
  if (at) {
    if (dist(at.x, at.y, cxp, p.y + 7) > 5 * TS) return;
    tx = Math.floor(at.x / TS); ty = Math.floor(at.y / TS);
  } else if (I.down.down || (!p.ground && !I.down.left && !I.down.right && !I.down.up)) {
    // under yourself: the first free tile below your feet that something can hold up (so jumping and placing builds a pillar)
    tx = Math.floor(cxp / TS); ty = Math.floor((p.y + p.h + 1) / TS);
    for (let k = 0; k < 5 && !canPlace(tx, ty); k++) ty++;
  }
  else if (I.down.up) { tx = Math.floor(cxp / TS); ty = Math.floor((p.y - 2) / TS); }
  else {
    tx = Math.floor((cxp + p.face * (p.w / 2 + 6)) / TS); ty = Math.floor((p.y + p.h - 2) / TS);
    if (!canPlace(tx, ty)) ty = Math.floor((p.y + p.h + 2) / TS); // a bridge tile ahead, at floor level
  }
  if (!canPlace(tx, ty)) {
    if (World.noBuild[ty * WW + tx] && World.get(tx, ty) === T.AIR) say("Nothing you build will hold here.", 2);
    return;
  }
  World.set(tx, ty, T.PACKED); G.inv.block--; SND.play("mine", false); updateHud();
  for (let k = 0; k < 4; k++) spark(tx * TS + 8, ty * TS + 8, "rgba(120,95,70,A)", 2, -20);
}
function canPlace(tx, ty) {
  const t = World.get(tx, ty);
  if (t !== T.AIR && t !== T.WATER) return false;
  if (World.noBuild[ty * WW + tx]) return false;
  const p = G.p, box = { x: tx * TS, y: ty * TS, w: TS, h: TS };
  if (overlap(box, p)) return false;
  for (const e of G.enemies) if (!e.dead && e.type !== "chandler" && !e.stalker && overlap(box, enemyBox(e))) return false;
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = World.get(tx + dx, ty + dy); return TILE[n].solid || TILE[n].platform; });
  return near;
}

function hurt(n, fromX, hazard, unblockable, src) {
  if (G.dying || G.p.inv > 0 || G.ending) return;
  const p = G.p, pcx = p.x + p.w / 2;
  if (p.guarding && !hazard && !unblockable && !p.hidden && (fromX == null || Math.abs(fromX - pcx) < 4 || sign(fromX - pcx) === p.face)) {
    if (p.guardT < .22) {
      p.inv = .5; G.embers = Math.min(6, G.embers + 2); SND.play("clink"); SND.play("hit"); G.hitstop = .08; fadeFlash();
      floatText(p, "parried", "#f0d48a");
      if (src) { src.stun = .7; src.parried = .8; src.vx = p.face * 160; src.flash = .15; }
    } else { p.inv = .35; SND.play("clink"); floatText(p, "blocked", "#cdbf9f"); }
    p.vx = -p.face * 130;
    for (let i = 0; i < 6; i++) spark(pcx + p.face * 8, p.y + 6, "rgba(255,225,160,A)", 1.5, -40);
    return;
  }
  G.hp -= n; G.p.inv = 1.1; G.shake = .3; SND.play("hurt");
  if (!hazard) { G.p.vx = (G.p.x < fromX ? -1 : 1) * 180; G.p.vy = -180; G.p.dashT = 0; }
  if (G.p.hidden) unhide(G.p);
  updateHud();
  if (G.hp <= 0) die("The wax cools.");
}

function unhide(p) {
  if (!p.hidden) return;
  p.hidden = null;
  if (p.relight) { setCandle(true); p.relight = false; }
}

// ---------------------------------------------------------------- enemies
const EDEF = {
  crawler: { w: 14, h: 8, hp: 3, dmg: 1, motes: 3 },
  fly: { w: 9, h: 9, hp: 2, dmg: 1, motes: 2 },
  moth: { w: 9, h: 8, hp: 2, dmg: 1, motes: 2 },
  waxchild: { w: 10, h: 24, hp: 6, dmg: 1, motes: 5 },
  chandler: { w: 40, h: 96, hp: 0, dmg: 0, motes: 0 },
  lamplighter: { w: 30, h: 120, hp: 54, dmg: 1, motes: 0 },
  matron: { w: 44, h: 120, hp: 44, dmg: 1, motes: 0 },
  wick: { w: 10, h: 20, hp: 6, dmg: 0, motes: 0 },
  heart: { w: 60, h: 60, hp: 15, dmg: 1, motes: 0 },
};
function makeEnemy(type, x, y, extra = {}) {
  const d = EDEF[type];
  return Object.assign({ type, x, y, vx: 0, vy: 0, w: d.w, h: d.h, hp: d.hp, maxHp: d.hp, face: -1, state: "idle", anim: Math.random() * 10, flash: 0, t: 0, seed: Math.random() * 10, hittable: d.hp > 0, ox: x, oy: y, cool: 0 }, extra);
}
function enemyBox(e) {
  if (e.type === "fly" || e.type === "moth") return { x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h };
  if (e.type === "heart") return { x: e.x - 30, y: e.y - 30, w: 60, h: 60 };
  return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
}
function damageEnemy(e, dmg, dir, how) {
  if (e.type === "heart") {
    if (!e.vulnerable) { SND.play("clink"); return false; }
    e.phaseHp -= dmg; e.flash = .12; SND.play("hit");
    for (let i = 0; i < 6; i++) spark(e.x, e.y, "rgba(255,220,150,A)", 2, -60);
    return true;
  }
  if (e.type === "wick" && !e.lit) return false;
  e.hp -= dmg; e.flash = .12; SND.play("hit");
  for (let i = 0; i < 5; i++) spark(e.x, e.y - (e.h || 10) / 2, e.type === "heart" ? "rgba(255,220,150,A)" : "rgba(230,225,215,A)", 2, -60);
  if (["crawler", "fly", "moth", "waxchild"].includes(e.type)) { e.vx = dir * 140; if (e.type !== "crawler") e.vy = -60; e.stun = .2; }
  if (e.hp <= 0) {
    if (e.type === "wick") { e.lit = false; e.hp = 0; SND.play("candleOff"); for (let i = 0; i < 12; i++) spark(e.x, e.y - 20, "rgba(200,200,200,A)", 2, -40); return true; }
    if (e.boss) { bossDefeated(e); return true; }
    e.dead = true; SND.play("enemyDie");
    for (let i = 0; i < 10; i++) spark(e.x, e.y - 6, "rgba(210,200,185,A)", 2.5, -70);
    dropMotes(e.x, e.y - 8, EDEF[e.type].motes);
  }
  return true;
}
function dropMotes(x, y, n) {
  for (let i = 0; i < n; i++) G.parts.push({ kind: "mote", x, y, vx: rnd(-60, 60), vy: rnd(-120, -40), life: 3, max: 3, home: .4 + i * .05 });
}

// Can a hunter see Wick? They hunt by light: a burning candle, or standing in torchlight.
function playerLit(excludeEnemy) {
  const p = G.p;
  if (p.hidden) return false;
  if (p.candleOn) return true;
  const px = p.x + p.w / 2, py = p.y + p.h / 2;
  for (const s of G.lightSources) if (!s.self && s.owner !== excludeEnemy && s.r > 4 && dist(px, py, s.x, s.y) < (s.r - 3) * TS) return true;
  // torches
  const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
  for (let y = ty - 5; y <= ty + 5; y++) for (let x = tx - 5; x <= tx + 5; x++) if (World.get(x, y) === T.TORCH && Math.hypot(x - tx, y - ty) < 4.5) return true;
  return false;
}

function updateEnemy(e, dt) {
  const p = G.p, px = p.x + p.w / 2, py = p.y + p.h / 2;
  e.anim += dt; e.flash -= dt; e.t += dt; e.cool -= dt; if (e.stun > 0) e.stun -= dt;
  const dx = px - e.x, dy = py - (e.y - e.h / 2), d = Math.hypot(dx, dy);
  const touch = () => { if (!p.hidden && overlap(enemyBox(e), p)) hurt(EDEF[e.type].dmg, e.x, false, false, e); };
  switch (e.type) {
    case "crawler": {
      const b = { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
      const aggro = d < 6 * TS && Math.abs(dy) < 2 * TS && (playerLit() || d < 2.5 * TS);
      if (e.stun > 0) e.vx = approach(e.vx, 0, 400 * dt);
      else { if (aggro) e.face = sign(dx) || e.face; e.vx = e.face * (aggro ? 55 : 22); }
      e.vy = Math.min(e.vy + PHYS.grav * dt, 400);
      const r = moveBox(b, e.vx * dt, e.vy * dt, true);
      if (r.hy) e.vy = 0;
      // turn at walls and ledges
      const aheadX = e.face > 0 ? b.x + b.w + 2 : b.x - 2;
      if (r.hx || (r.ground && !World.solidPx(aheadX, b.y + b.h + 4) && !TILE[World.get(Math.floor(aheadX / TS), Math.floor((b.y + b.h + 4) / TS))].platform)) { if (!aggro || r.hx) e.face *= -1; else e.vx = 0; }
      if (World.get(Math.floor(e.x / TS), Math.floor((e.y - 2) / TS)) === T.SPIKES) e.face *= -1;
      e.x = b.x + b.w / 2; e.y = b.y + b.h;
      touch(); break;
    }
    case "fly": case "moth": {
      const lit = playerLit();
      const range = e.type === "moth" ? 12 * TS : 8 * TS;
      let tx = e.ox + Math.sin(e.t * .7 + e.seed) * 30, ty = e.oy + Math.sin(e.t * 1.3 + e.seed) * 14;
      let speed = 40;
      if (lit && d < range && !p.hidden) { tx = px; ty = py - (p.candleOn ? 10 : 0); speed = e.type === "moth" ? 85 : 70; e.state = "hunt"; }
      else if (e.type === "moth") {
        // moths circle the nearest torch if there is one
        const tt = nearestTorch(e.x, e.y, 10);
        if (tt) { tx = tt.x + Math.cos(e.t * 3) * 14; ty = tt.y + Math.sin(e.t * 3) * 10 - 8; speed = 70; }
        e.state = "idle";
      } else e.state = "idle";
      if (e.stun > 0) { e.vx = approach(e.vx, 0, 300 * dt); e.vy = approach(e.vy, 0, 300 * dt); }
      else { const a = Math.atan2(ty - e.y, tx - e.x); e.vx = approach(e.vx, Math.cos(a) * speed, 300 * dt); e.vy = approach(e.vy, Math.sin(a) * speed, 300 * dt); }
      const b = { x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h };
      const r = moveBox(b, e.vx * dt, e.vy * dt, false);
      if (r.hx) e.vx *= -.5; if (r.hy) e.vy *= -.5;
      e.x = b.x + b.w / 2; e.y = b.y + b.h / 2; e.face = sign(e.vx) || e.face;
      if (!p.hidden && overlap({ x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h }, p)) hurt(1, e.x, false, false, e);
      break;
    }
    case "waxchild": {
      const b = { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
      const sees = d < 7 * TS && Math.abs(dy) < 3 * TS && (playerLit() || d < 2 * TS) && !p.hidden;
      if (sees && e.state === "idle") { e.state = "chase"; e.cool = .6; if (d < 10 * TS) SND.play("whisper"); }
      if (!sees && e.state === "chase" && d > 9 * TS) e.state = "idle";
      if (e.state === "chase") e.face = sign(dx) || e.face;
      if (e.stun > 0) e.vx = approach(e.vx, 0, 400 * dt);
      else if (e.state === "chase") {
        if (e.lunge > 0) { e.lunge -= dt; }
        else if (d < 2.6 * TS && e.cool <= 0 && e.grounded) { e.vx = e.face * 170; e.vy = -160; e.lunge = .5; e.cool = 1.6; }
        else e.vx = approach(e.vx, e.face * 42, 300 * dt);
      } else e.vx = approach(e.vx, 0, 200 * dt);
      e.vy = Math.min(e.vy + PHYS.grav * dt, 400);
      const r = moveBox(b, e.vx * dt, e.vy * dt, true);
      if (r.hy) e.vy = 0; e.grounded = r.ground;
      e.x = b.x + b.w / 2; e.y = b.y + b.h;
      touch(); break;
    }
    case "chandler": updateChandler(e, dt, px, py, dx, dy, d); break;
    case "lamplighter": if (e.boss) updateLampBoss(e, dt, px, py, dx, dy, d); else updateLampStalker(e, dt, px, py, dx, dy, d); break;
    case "matron": updateMatron(e, dt, px, py, dx, dy, d); break;
    case "heart": updateHeartBoss(e, dt, px, py, dx, dy, d); break;
    case "wick": break;
  }
}
function nearestTorch(x, y, r) {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  let best = null, bd = 1e9;
  for (let yy = ty - r; yy <= ty + r; yy++) for (let xx = tx - r; xx <= tx + r; xx++) if (World.get(xx, yy) === T.TORCH) { const dd = Math.hypot(xx - tx, yy - ty); if (dd < bd) { bd = dd; best = { x: xx * TS + 8, y: yy * TS + 8 }; } }
  return best;
}

// The Chandlers: giants who see by candlelight. They cannot be hurt.
function updateChandler(e, dt, px, py, dx, dy, d) {
  const p = G.p;
  e.stepT = (e.stepT || 0) - dt;
  const facing = sign(dx) === e.face;
  const eye = { x: e.x + e.face * 10, y: e.y - 86 };
  const canSee = !p.hidden && facing && Math.abs(dx) < 10 * TS && Math.abs(py - e.y) < 5 * TS && playerLit() && lineClear(eye.x, eye.y, px, py);
  const close = !p.hidden && Math.abs(dx) < 1.6 * TS && Math.abs(py - (e.y - 8)) < 2 * TS;
  if (e.state === "patrol" || e.state === "idle") {
    e.state = "patrol";
    if (e.pause > 0) { e.pause -= dt; if (e.pause <= 0) e.face *= -1; }
    else {
      e.x += e.face * 26 * dt;
      if (e.x < e.x0 * TS || e.x > e.x1 * TS) { e.x = clamp(e.x, e.x0 * TS, e.x1 * TS); e.pause = rnd(1.2, 2.5); }
      else if (Math.random() < dt * .12) e.pause = rnd(1, 2.2);
    }
    if (canSee || close) { e.state = "alert"; e.t = 0; SND.play("spotted"); }
  } else if (e.state === "alert") {
    if (e.t > .5) e.state = canSee || close ? "chase" : "search";
  } else if (e.state === "chase") {
    if (!p.hidden) { e.face = sign(dx) || e.face; e.lastSeen = px; }
    const tx = clamp(e.lastSeen ?? px, (e.x0 - 4) * TS, (e.x1 + 4) * TS);
    e.x = approach(e.x, tx, 86 * dt);
    if (!p.hidden && Math.abs(dx) < 20 && Math.abs(py - (e.y - 8)) < 26) { grabbed("A cold, soft hand closes around you. It smells of tallow."); return; }
    if (p.hidden || (!canSee && Math.abs(dx) > 3 * TS)) { e.lost = (e.lost || 0) + dt; if (e.lost > 1.2) { e.state = "search"; e.t = 0; e.lost = 0; } } else e.lost = 0;
  } else if (e.state === "search") {
    if (e.t > 3.5) { e.state = "patrol"; }
    if (Math.floor(e.t * 1.2) !== Math.floor((e.t - dt) * 1.2)) e.face *= -1;
    if (canSee) { e.state = "chase"; SND.play("spotted"); }
  }
  e.anim += e.state === "chase" ? dt * 2 : (e.pause > 0 ? 0 : dt);
  if (Math.abs(dx) < 16 * TS && e.stepT <= 0 && (e.pause <= 0 || e.state === "chase")) { e.stepT = e.state === "chase" ? .45 : .9; SND.play("giantStep"); }
  e.threat = e.state === "chase" ? 1 : e.state === "alert" || e.state === "search" ? .6 : clamp(1 - Math.abs(dx) / (12 * TS), 0, .4);
}

// The Lamplighter walks the roots, through the earth itself, looking for something he lost.
function updateLampStalker(e, dt, px, py, dx, dy, d) {
  const p = G.p, P = World.lampPatrol;
  e.lampLit = true;
  const lit = playerLit(e);
  const sees = lit && Math.abs(dx) < 11 * TS && Math.abs(dy) < 8 * TS && (sign(dx) === e.face || d < 3 * TS);
  if (e.state === "idle" || e.state === "patrol") {
    e.state = "patrol";
    if (e.pause > 0) { e.pause -= dt; if (e.pause <= 0 && Math.random() < .6) e.face *= -1; }
    else {
      e.x += e.face * 28 * dt; e.y = approach(e.y, P.y * TS, 40 * dt);
      if (e.x < P.x0 * TS || e.x > P.x1 * TS) { e.x = clamp(e.x, P.x0 * TS, P.x1 * TS); e.face *= -1; e.pause = rnd(1, 2); }
      else if (Math.random() < dt * .08) e.pause = rnd(1.5, 3);
    }
    if (sees) { e.state = "hunt"; e.lost = 0; SND.play("spotted"); say("The lamp turns toward you.", 2); }
  } else if (e.state === "hunt") {
    e.face = sign(dx) || e.face;
    const a = Math.atan2(py - (e.y - 60), px - e.x);
    e.x += Math.cos(a) * 58 * dt; e.y += Math.sin(a) * 58 * dt;
    e.x = clamp(e.x, 14 * TS, 116 * TS);
    if (!p.hidden && Math.abs(px - e.x) < 20 && Math.abs(py - (e.y - 60)) < 60) { grabbed("The hook finds your collar. He lifts you up to the lamp, and looks, and looks."); return; }
    if (!lit) { e.lost += dt; if (e.lost > 2.4) { e.state = "patrol"; say("The lamp turns away.", 2); } } else e.lost = 0;
  }
  e.anim += dt * (e.pause > 0 ? 0 : 1);
  e.threat = e.state === "hunt" ? 1 : clamp(1 - d / (14 * TS), 0, .5);
}

function grabbed(msg) {
  if (G.dying) return;
  SND.play("grab");
  die(msg);
}

// ---------------------------------------------------------------- bosses
function startBoss(which) {
  const B = G.boss = { which, t: 0, phase: 1 };
  if (which === "matron") {
    const A = World.boss1;
    setDoor(A.doorTop, true);
    const m = makeEnemy("matron", (A.x0 + 22) * TS, (A.y1 + 1) * TS, { boss: true, state: "intro", face: -1 });
    G.enemies.push(m); B.e = m; B.name = "The Matron";
    G.lines(BOSS_LINES.matronIntro); SND.play("bossRoar");
  } else if (which === "lamp") {
    const A = World.boss2;
    setDoor(A.doorIn, true);
    const l = makeEnemy("lamplighter", (A.x1 - 8) * TS, (A.y1 + 1) * TS, { boss: true, state: "intro", face: -1, lampLit: true });
    l.hp = l.maxHp = 66;
    G.enemies.push(l); B.e = l; B.name = "The Lamplighter";
    G.lines(BOSS_LINES.lampIntro); SND.play("bossRoar");
  } else if (which === "heart") {
    const A = World.boss3;
    setDoor(A.doorIn, true);
    const h = makeEnemy("heart", A.core[0] * TS + 8, A.core[1] * TS, { boss: true, state: "intro", bright: 1, phaseHp: 15, vulnerable: false, hittable: true });
    h.hp = h.maxHp = 45;
    G.enemies.push(h); B.e = h; B.name = "The Hearthmother"; B.wicks = [];
    for (const wx of A.wicks) { const w = makeEnemy("wick", wx * TS + 8, (A.y1 + 1) * TS, { lit: false, hittable: true }); G.enemies.push(w); B.wicks.push(w); }
    G.lines(BOSS_LINES.heartIntro); SND.play("bossRoar");
    SND.setRegion("wellspring");
  }
  showBossBar(B.name);
}
function setDoor(r, shut) {
  const [x0, x1, y0, y1] = r;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) World.set(x, y, shut ? T.DOOR : T.AIR);
  SND.play("door");
}

function updateMatron(e, dt, px, py, dx, dy, d) {
  const A = World.boss1, floor = (A.y1 + 1) * TS, p = G.p;
  e.hittable = true;
  if (e.state === "intro") { if (e.t > 2.2) { e.state = "walk"; e.t = 0; } return; }
  if (e.parried > 0) { e.parried -= dt; e.arm = 0; if (e.parried <= 0) { e.state = "walk"; e.t = 0; } return; }
  const half = e.hp < e.maxHp / 2;
  if (half && !e.halfDone) { e.halfDone = true; G.lines(BOSS_LINES.matronHalf); SND.play("bossRoar"); }
  const spd = half ? 1.35 : 1;
  switch (e.state) {
    case "walk":
      e.face = sign(dx) || e.face;
      if (Math.abs(dx) > 70) e.x += e.face * 38 * spd * dt;
      if (e.t > (half ? 1.1 : 1.6)) { e.t = 0; const r = Math.random(); e.state = Math.abs(dx) < 140 && r < .5 ? "sweepUp" : r < .8 ? "jump" : (half ? "summon" : "sweepUp"); }
      break;
    case "sweepUp": e.arm = -.25 * Math.min(1, e.t / .5); if (e.t > .7 / spd) { e.state = "sweep"; e.t = 0; SND.play("swing"); } break;
    case "sweep": {
      e.arm = Math.min(1, e.t / .22);
      const reachX = e.x + e.face * (36 + e.arm * 90);
      const hb = { x: Math.min(e.x, reachX) , y: floor - 34, w: Math.abs(reachX - e.x), h: 34 };
      if (overlap(hb, p)) hurt(1, e.x);
      if (e.t > .5) { e.state = "walk"; e.t = 0; e.arm = 0; }
      break;
    }
    case "jump":
      if (e.t < .4) { e.y = floor + Math.sin(e.t / .4 * Math.PI) * 4; break; }
      if (!e.air) { e.air = true; e.vy = -430; e.vx = clamp(dx * 1.1, -260, 260); }
      e.vy += PHYS.grav * dt; e.x += e.vx * dt; e.y += e.vy * dt;
      e.x = clamp(e.x, (A.x0 + 2) * TS, (A.x1 - 1) * TS);
      if (e.y >= floor) {
        e.y = floor; e.air = false; e.state = "walk"; e.t = 0; G.shake = .5; SND.play("slam");
        for (const s of [-1, 1]) G.shocks.push({ x: e.x + s * 30, y: floor, vx: s * 170, life: 2.2 });
      }
      break;
    case "summon":
      if (e.t > .8 && !e.summoned) { e.summoned = true; SND.play("whisper"); for (const s of [-1, 1]) { const c = makeEnemy("waxchild", clamp(px + s * 90, (A.x0 + 1) * TS, (A.x1) * TS), floor, { state: "chase", minion: true }); G.enemies.push(c); } }
      if (e.t > 1.4) { e.state = "walk"; e.t = 0; e.summoned = false; }
      break;
  }
  if (!e.air && e.state !== "jump") e.y = floor;
  if (!p.hidden && overlap({ x: e.x - 18, y: e.y - 100, w: 36, h: 100 }, p)) hurt(1, e.x, false, false, e);
}

function updateLampBoss(e, dt, px, py, dx, dy, d) {
  const A = World.boss2, floor = (A.y1 + 1) * TS, p = G.p;
  e.hittable = true; e.lampLit = true;
  if (e.state === "intro") { if (e.t > 3) { e.state = "walk"; e.t = 0; } return; }
  if (e.parried > 0) { e.parried -= dt; e.hookSwing = 0; e.y = floor; if (e.parried <= 0) { e.state = "walk"; e.t = 0; } return; }
  const half = e.hp < e.maxHp / 2;
  if (half && !e.halfDone) { e.halfDone = true; G.lines(BOSS_LINES.lampHalf); SND.play("bossRoar"); }
  e.flare = Math.max(0, (e.flare || 0) - dt);
  switch (e.state) {
    case "walk":
      e.face = sign(dx) || e.face; e.anim += dt;
      if (Math.abs(dx) > 60) e.x += e.face * 46 * dt;
      e.hookSwing = 0;
      if (e.t > (half ? .9 : 1.3)) {
        e.t = 0; const r = Math.random();
        e.state = Math.abs(dx) < 110 && r < .45 ? "hookUp" : r < .7 ? "flareUp" : "crouch";
        if (half && r > .9) e.state = "moths";
        if (e.state === "flareUp" && !G.flags.flareHint) { G.flags.flareHint = true; say("The lamp swells. It can only burn what is burning. (F)", 3.5); }
      }
      break;
    case "hookUp": e.hookSwing = -.4 * Math.min(1, e.t / .5); if (e.t > .6) { e.state = "hook"; e.t = 0; SND.play("swing"); } break;
    case "hook": {
      e.hookSwing = Math.min(1, e.t / .18);
      const hb = { x: e.face > 0 ? e.x : e.x - 92, y: e.y - 100, w: 92, h: 100 };
      if (overlap(hb, p)) hurt(1, e.x);
      if (e.t > .45) { e.state = "walk"; e.t = 0; }
      break;
    }
    case "flareUp": e.glowUp = Math.min(1, e.t / 1.3); if (e.t > 1.3) { e.state = "flare"; e.t = 0; e.flare = .5; SND.play("beam"); if (p.candleOn && !p.hidden) { hurt(2, e.x, false, true); say("The lamp saw you burning.", 2); } } break;
    case "flare": e.glowUp = 0; if (e.t > .5) { e.state = "walk"; e.t = 0; } break;
    case "crouch": if (e.t > .5) { e.state = "lunge"; e.t = 0; e.face = sign(dx) || e.face; SND.play("dash"); } break;
    case "lunge":
      e.x += e.face * 290 * dt;
      e.x = clamp(e.x, (A.x0 + 1) * TS, (A.x1) * TS);
      if (e.t > .55) { e.state = "walk"; e.t = 0; }
      break;
    case "moths":
      if (!e.summoned) { e.summoned = true; for (let i = 0; i < 3; i++) G.enemies.push(makeEnemy("moth", e.x, e.y - 120, { oy: e.y - 120, ox: e.x, minion: true })); SND.play("whisper"); }
      if (e.t > 1) { e.state = "walk"; e.t = 0; e.summoned = false; }
      break;
  }
  e.y = floor;
  if (!p.hidden && overlap({ x: e.x - 12, y: e.y - 96, w: 24, h: 96 }, p)) hurt(1, e.x, false, false, e);
}

function updateHeartBoss(e, dt, px, py, dx, dy, d) {
  const A = World.boss3, B = G.boss, p = G.p, hi = A.core[1] * TS, lo = (A.y1 - 1) * TS;
  e.speaking = Math.max(0, (e.speaking || 0) - dt);
  if (e.state === "intro") { if (e.t > 4) { startHeartPhase(e, 1); } return; }
  if (e.state === "high") {
    e.y = approach(e.y, hi + Math.sin(G.time) * 6, 60 * dt); e.vulnerable = false; e.bright = approach(e.bright, 1, dt);
    e.atk -= dt;
    if (e.atk <= 0) {
      const r = Math.random();
      if (r < .45) { e.beam = { a: 0, a0: 0, a1: 0, t: 0, dur: 2.4 - B.phase * .25 }; const start = Math.atan2(py - e.y, px - e.x); const sweep = (Math.random() < .5 ? 1 : -1) * 1.6; e.beam.a0 = start - sweep; e.beam.a1 = start + sweep; e.beam.tele = .8; SND.play("beam"); }
      else if (r < .75) { for (let i = 0; i < 5 + B.phase * 2; i++) G.drips.push({ x: rnd((A.x0 + 1) * TS, (A.x1 - 1) * TS), y: A.y0 * TS, vy: 0, wait: rnd(.6, 1.6) }); }
      else if (B.phase >= 2) { for (const s of [-1, 1]) G.enemies.push(makeEnemy("waxchild", clamp(px + s * 120, (A.x0 + 2) * TS, (A.x1 - 2) * TS), (A.y1 + 1) * TS, { state: "chase", minion: true })); SND.play("whisper"); }
      if (B.phase >= 3 && Math.random() < .5) e.pull = 2.5;
      e.atk = rnd(2.4, 3.4) - B.phase * .3;
    }
    if (e.pull > 0) { e.pull -= dt; p.vx += sign(e.x - px) * 160 * dt; if (Math.random() < .3) spark(px + rnd(-80, 80), py + rnd(-40, 40), "rgba(255,200,140,A)", 1.5, 0); }
    if (B.wicks.every(w => !w.lit)) { e.state = "fall"; e.t = 0; e.beam = null; SND.play("bossRoar"); say("The light gutters and sinks.", 2); }
  } else if (e.state === "fall") {
    e.y = approach(e.y, lo, 220 * dt); e.bright = approach(e.bright, .45, dt);
    if (e.y >= lo) { e.state = "low"; e.t = 0; e.vulnerable = true; }
  } else if (e.state === "low") {
    e.vulnerable = true;
    if (e.phaseHp <= 0) { e.vulnerable = false; if (B.phase >= 3) { bossDefeated(e); return; } startHeartPhase(e, B.phase + 1); }
    else if (e.t > 7) { e.vulnerable = false; startHeartPhase(e, B.phase); say("It rises again, relighting its wicks.", 2.5); }
  }
  // the beam
  if (e.beam) {
    const b = e.beam; b.t += dt;
    if (b.t > b.tele) {
      const k = clamp((b.t - b.tele) / b.dur, 0, 1); b.a = lerp(b.a0, b.a1, k); b.on = true;
      const ap = Math.atan2(py - e.y, px - e.x);
      let diff = Math.atan2(Math.sin(ap - b.a), Math.cos(ap - b.a));
      if (Math.abs(diff) < .07 && lineClear(e.x, e.y, px, py) && !p.hidden) hurt(1, e.x, false, true);
      if (k >= 1) e.beam = null;
    } else { b.a = b.a0; b.on = false; }
  }
  if (e.state === "low" && !p.hidden && overlap(enemyBox(e), p) && e.t < .3) hurt(1, e.x);
}
function startHeartPhase(e, n) {
  const B = G.boss;
  if (n !== B.phase || e.state === "intro") { const L = n === 1 ? BOSS_LINES.heart1 : n === 2 ? BOSS_LINES.heart2 : BOSS_LINES.heart3; G.lines(L); e.speaking = 3; }
  B.phase = n; e.state = "high"; e.t = 0; e.atk = 2; e.phaseHp = 15; e.vulnerable = false;
  const count = [2, 3, 4][n - 1], order = B.wicks.slice().sort(() => Math.random() - .5);
  B.wicks.forEach(w => { w.lit = false; });
  for (let i = 0; i < count; i++) { order[i].lit = true; order[i].hp = 6; }
  SND.play("candleOn");
}

function bossDefeated(e) {
  const B = G.boss; if (!B) return;
  e.dead = true; G.boss = null; hideBossBar();
  G.enemies.forEach(x => { if (x.minion || x.type === "wick") x.dead = true; });
  SND.play("enemyDie"); G.shake = .6;
  for (let i = 0; i < 40; i++) spark(e.x, e.y - 40, "rgba(255,230,190,A)", 3, -120);
  if (B.which === "matron") {
    G.flags.matronDead = true;
    setDoor(World.boss1.doorTop, false); setDoor(World.boss1.doorExit, false);
    G.lines(BOSS_LINES.matronDead, () => grantAbility("cling"));
  } else if (B.which === "lamp") {
    G.flags.lampDead = true;
    setDoor(World.boss2.doorIn, false); setDoor(World.boss2.doorOut, false);
    G.lines(BOSS_LINES.lampDead);
  } else if (B.which === "heart") {
    G.flags.heartDead = true;
    G.lines(["The light curls up small. In the middle of it, asleep on the warm stone, is Rue."], () => showEndingChoice());
  }
}
