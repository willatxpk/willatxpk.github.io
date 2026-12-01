// The game loop, input, the interface, saving and the story's beats.
"use strict";

const $ = id => document.getElementById(id);
const SAVE_KEY = "wick-save-v1";
const TOUCH = /[?&]touch\b/.test(location.search) || (matchMedia("(pointer: coarse)").matches && !matchMedia("(pointer: fine)").matches);

const G = {
  running: false, paused: false, modal: null, time: 0, playTime: 0,
  hp: 4, maxHp: 4, embers: 0, motes: 0, fuel: 240, fuelMax: 240,
  inv: {}, tier: 1, abilities: {}, memories: {}, flags: {}, visited: {},
  shrine: "dorm", enemies: [], parts: [], shocks: [], drips: [], lightSources: [],
  boss: null, shade: null, hitstop: 0, shake: 0, dying: 0, ending: false, region: null,
  cam: { x: 0, y: 0 }, showGoal: storeGet("wick-goal") !== "0", bright: parseFloat(storeGet("wick-bright") ?? "0.6"), explored: new Uint8Array(WW * WH), lineQueue: [], lineT: 0, lineCb: null,
};
G.lines = (arr, cb, whisper) => { G.lineQueue = arr.slice(); G.lineCb = cb || null; G.lineWhisper = !!whisper; G.lineT = 0; nextLine(); };

// ---------------------------------------------------------------- input
const I = { down: {}, pressed: {}, aim: null, mouseHeld: false, mouse: null };
const KEYS = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  Space: "jump", KeyZ: "jump", KeyK: "jump", KeyJ: "attack", KeyX: "attack", ShiftLeft: "dash", ShiftRight: "dash", KeyC: "dash", KeyL: "dash",
  KeyE: "interact", Enter: "confirm", KeyF: "candle", KeyQ: "heal", KeyR: "salve", KeyT: "torch", KeyB: "build", KeyG: "guard", KeyV: "guard", KeyM: "map", Tab: "map", Escape: "pause", KeyP: "pause",
};
addEventListener("keydown", e => {
  const a = KEYS[e.code];
  SND.init();
  const consumed = !e.repeat && uiKey(a, e);
  if (a) { e.preventDefault(); if (!e.repeat && !consumed) I.pressed[a] = true; I.down[a] = true; }
});
addEventListener("keyup", e => { const a = KEYS[e.code]; if (a) I.down[a] = false; });
addEventListener("blur", () => { I.down = {}; I.mouseHeld = false; if (typeof releaseAll === "function") releaseAll(); if (G.running && !G.modal && !G.ending) openPause(); });

function toWorld(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * VW + G.cam.x, y: (e.clientY - r.top) / r.height * VH + G.cam.y };
}

// ---------------------------------------------------------------- setup
const buf = canvas(480, 270);
function resize() {
  cv = $("game");
  const w = innerWidth, h = innerHeight;
  VW = clamp(Math.round(VH * w / h), 300, 720);
  buf.width = VW; buf.height = VH;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.min(2400, Math.round(w * dpr)); cv.height = Math.min(1400, Math.round(h * dpr));
  cx = buf.getContext("2d"); cx.imageSmoothingEnabled = false;
}
addEventListener("resize", resize);

function boot() {
  resize();
  buildAtlas(); buildParallax(); buildWorld();
  mapInit();
  newState();
  if (TOUCH) { document.body.classList.add("touch"); buildTouch(); }
  // iOS ignores user-scalable=no, so block its pinch and double-tap gestures directly
  for (const ev of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
  document.addEventListener("dblclick", e => e.preventDefault(), { passive: false });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { I.down = {}; I.mouseHeld = false; if (TOUCH) releaseAll(); if (G.running && !G.modal && !G.ending) openPause(); } });
  const c = $("game");
  if (!TOUCH) c.addEventListener("mousedown", e => { if (!G.running || G.modal) return; SND.init(); if (e.button === 0) { I.aim = toWorld(e); I.mouseHeld = true; I.down.attack = true; I.pressed.attack = true; } else if (e.button === 2) { I.buildAt = toWorld(e); placeBlock(I.buildAt); I.buildAt = null; } });
  addEventListener("mousemove", e => { if (I.mouseHeld) I.aim = toWorld(e); });
  addEventListener("mouseup", e => { if (e.button === 0) { I.mouseHeld = false; I.down.attack = false; I.aim = null; } });
  c.addEventListener("contextmenu", e => e.preventDefault());
  $("btnNew").onclick = () => { SND.init(); if (storeGet(SAVE_KEY) && !confirm("Start again from the beginning? Your saved game will be lost.")) return; storeDel(SAVE_KEY); startNew(); };
  $("btnContinue").onclick = () => { SND.init(); continueGame(); };
  $("btnControls").onclick = () => { $("titleExtra").innerHTML = controlsHtml(); };
  $("btnContinue").hidden = !storeGet(SAVE_KEY);
  $("resume").onclick = closePause;
  $("openJournal").onclick = () => { $("pauseExtra").innerHTML = journalHtml(); bindJournal(); };
  $("openControls").onclick = () => { $("pauseExtra").innerHTML = controlsHtml(); };
  $("quit").onclick = () => location.reload();
  $("vol").value = SND.volume; $("vol").oninput = e => SND.setVolume(parseFloat(e.target.value));
  $("bright").value = G.bright; $("bright").oninput = e => { G.bright = parseFloat(e.target.value); storeSet("wick-bright", String(G.bright)); };
  $("showGoal").checked = G.showGoal; $("showGoal").onchange = e => { G.showGoal = e.target.checked; storeSet("wick-goal", G.showGoal ? "1" : "0"); G.goalT = 0; };
  $("mapClose").onclick = e => { e.stopPropagation(); closeMap(); };
  $("map").onclick = () => closeMap();
  if (TOUCH) $("mapHow").textContent = "Tap anywhere to close";
  $("shrineLeave").onclick = closeShrine;
  $("panel").onclick = closePanel;
  $("crawl").onclick = () => crawlNext();
  const ends = JSON.parse(storeGet("wick-endings") || "[]");
  if (ends.length) $("titleExtra").innerHTML = `<p style="color:#8a7d68;margin-top:18px">Endings found: ${ends.length} of 3</p>`;
  requestAnimationFrame(frame);
}

function newState() {
  Object.assign(G, { hp: 4, maxHp: 4, embers: 0, motes: 0, fuel: 240, fuelMax: 240, inv: { salt: 0, copper: 0, glimmer: 0, tallow: 0, rootwood: 0, saltcap: 0, torch: 2, salve: 0, block: 0 }, tier: 1, abilities: {}, memories: {}, flags: {}, visited: {}, shrine: "dorm", shade: null, boss: null, playTime: 0, ending: false });
  G.explored.fill(0);
  const s = shrineObj("dorm");
  G.p = makePlayer(s.x * TS - 30, s.y * TS + 2);
  G.p.face = -1;
  spawnEnemies();
  snapCam();
}
function shrineObj(id) { return World.objs.find(o => o.type === "shrine" && o.id === id); }

function controlsHtml() {
  const rows = TOUCH ? [["◀ ▶ ▲ ▼", "move, look, aim the pick"], ["Jump", "jump; jump again against a wall to kick off it"], ["Pick", "swing: fights and digs"], ["Dash", "once you have Rue's scarf"], ["Guard", "block with the Snuffer, once you find it"], ["Block", "place a building block (▼ under you, ▲ above)"], ["E", "hide, rest, interact"], ["F", "light or snuff your candle"], ["Q", "hold to mend with embers"], ["T / R", "place a torch / drink a salve"]]
    : [["A D / ← →", "move"], ["Space, Z or K", "jump (hold for higher); jump against a wall to kick off it"], ["J, X or left-click", "swing the pick at things and at the walls; hold ↑/↓ to swing up or down. Click to dig where you point"], ["Shift, C or L", "dash (once you have Rue's scarf)"], ["E", "hide, rest at shrines, interact"], ["F", "light or snuff your candle"], ["Q (hold)", "mend a heart with three embers"], ["R", "drink a salve"], ["B or right-click", "place a building block (hold ↓ to place under yourself, ↑ above; click places where you point)"], ["G or V (hold)", "guard with the Snuffer, once you find it; guard just as a blow lands to parry"], ["T", "place a torch"], ["M or Tab", "map"], ["Esc or P", "pause, journal"], ["↓ + jump", "drop through planks"]];
  return `<div class="card" style="margin-top:20px;max-width:560px"><div class="controls">${rows.map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join("")}</div></div>`;
}
function journalHtml() {
  const got = MEMORY_ORDER.filter(k => G.memories[k]);
  return `<p style="color:var(--dim);margin-top:12px">Memories found: ${got.length} of ${MEMORY_ORDER.length}</p><div class="journal">${got.map(k => `<button data-k="${k}">${MEMORIES[k].title}</button>`).join("") || "<span style='color:var(--dim)'>Nothing yet.</span>"}</div>`;
}
function bindJournal() { for (const b of document.querySelectorAll(".journal button")) b.onclick = () => { closePause(); showMemory(b.dataset.k); }; }

// ---------------------------------------------------------------- starting and continuing
let crawlI = 0, crawlTimer = null;
function startNew() {
  $("title").hidden = true;
  newState();
  $("crawl").hidden = false; crawlI = -1; crawlNext();
  SND.setRegion("silent");
}
function crawlNext() {
  clearTimeout(crawlTimer);
  crawlI++;
  const p = $("crawlText");
  if (crawlI >= PROLOGUE.length) { $("crawl").hidden = true; beginPlay(); return; }
  p.style.opacity = 0;
  setTimeout(() => { p.textContent = PROLOGUE[crawlI]; p.style.opacity = 1; }, crawlI ? 500 : 50);
  crawlTimer = setTimeout(crawlNext, 4200 + PROLOGUE[crawlI].length * 25);
}
function beginPlay() {
  G.running = true; G.modal = null;
  $("hud").hidden = false; $("touch").hidden = !TOUCH;
  if (TOUCH) requestAnimationFrame(measureTouch);
  updateHud();
  G.region = null;
}
function continueGame() {
  if (!loadGame()) { alert("That save could not be read."); return; }
  $("title").hidden = true;
  beginPlay();
}

// ---------------------------------------------------------------- saving
function saveGame() {
  const p = G.p;
  const data = {
    v: 1, tiles: rleEncode(World.tiles), explored: rleEncode(G.explored), shrine: G.shrine,
    hp: G.hp, maxHp: G.maxHp, embers: G.embers, motes: G.motes, fuelMax: G.fuelMax, inv: G.inv, tier: G.tier,
    abilities: G.abilities, memories: G.memories, flags: G.flags, visited: G.visited, shade: G.shade, playTime: G.playTime,
  };
  if (!storeSet(SAVE_KEY, JSON.stringify(data))) say("The shrine could not remember you (your browser blocked saving).", 3);
}
function loadGame() {
  try {
    const d = JSON.parse(storeGet(SAVE_KEY));
    if (!d || d.v !== 1) return false;
    buildWorld();
    rleDecode(d.tiles, World.tiles); rleDecode(d.explored, G.explored); glazeChimney();
    Object.assign(G, { shrine: d.shrine, hp: d.maxHp, maxHp: d.maxHp, embers: d.embers, motes: d.motes, fuelMax: d.fuelMax, fuel: d.fuelMax, inv: d.inv, tier: d.tier, abilities: d.abilities, memories: d.memories, flags: d.flags, visited: d.visited || {}, shade: d.shade, playTime: d.playTime || 0, boss: null, ending: false });
    mapRebuild();
    const s = shrineObj(G.shrine);
    G.p = makePlayer(s.x * TS - 4, s.y * TS + 2);
    spawnEnemies(); snapCam();
    return true;
  } catch (e) { console.error(e); return false; }
}

// ---------------------------------------------------------------- enemies
function spawnEnemies() {
  G.enemies = [];
  for (const s of World.spawns) {
    const e = makeEnemy(s.type, s.x * TS + 8, s.type === "fly" || s.type === "moth" ? s.y * TS + 8 : (s.y + 1) * TS, { x0: s.x0, x1: s.x1 });
    e.ox = e.x; e.oy = e.y;
    if (s.type === "chandler") { e.state = "patrol"; e.face = 1; e.y = s.y * TS; }
    G.enemies.push(e);
  }
  if (!G.flags.lampDead) {
    const P = World.lampPatrol;
    G.enemies.push(makeEnemy("lamplighter", (P.x0 + 10) * TS, P.y * TS, { state: "patrol", face: 1, hittable: false, stalker: true }));
  }
  G.boss = null; G.shocks = []; G.drips = [];
}

// ---------------------------------------------------------------- the main loop
let last = 0, acc = 0;
const STEP = 1 / 60;
function frame(ts) {
  const dt = Math.min(.1, (ts - last) / 1000 || 0); last = ts;
  if (G.running && !G.paused && !G.modal) {
    acc += dt;
    while (acc >= STEP) { update(STEP); acc -= STEP; I.pressed = {}; }
  } else { acc = 0; if (G.modal || !G.running) I.pressed = {}; }
  render(dt);
  requestAnimationFrame(frame);
}

function update(dt) {
  G.time += dt; G.playTime += dt;
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  const p = G.p;
  if (I.pressed.pause) { openPause(); return; }
  if (I.pressed.map) { openMap(); return; }
  if (G.dying > 0) { G.dying -= dt; if (G.dying <= 0) respawn(); updateParts(dt); return; }

  updatePlayer(p, dt, I);
  // candle
  if (I.pressed.candle) {
    if (p.hidden) { } else if (p.candleOn) setCandle(false);
    else if (G.fuel > 0 || G.inv.tallow > 0) { if (boxTiles({ x: p.x, y: p.y, w: p.w, h: 4 }, t => t === T.WATER)) say("Not underwater.", 1.5); else setCandle(true); }
    else say("Your candle is spent. Find tallow, or rest at a shrine.", 2.5);
  }
  if (p.candleOn) {
    G.fuel -= dt;
    if (G.fuel <= 0) {
      if (G.inv.tallow > 0) { G.inv.tallow--; G.fuel = 60; say("You melt a lump of tallow into your candle.", 2.5); }
      else { G.fuel = 0; setCandle(false); say("Your candle gutters out. Find tallow, or rest at a shrine.", 3); }
    }
  }
  if (I.pressed.salve && G.inv.salve > 0 && G.hp < G.maxHp) { G.inv.salve--; G.hp = Math.min(G.maxHp, G.hp + 2); SND.play("heal"); floatText(p, "+2", "#ffd98a"); updateHud(); }
  if (I.pressed.torch) placeTorch(null);
  interactions(dt);

  // enemies
  const px = p.x, py = p.y;
  let threat = 0;
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.type === "lamplighter" && e.stalker && (G.region !== "rootdark" || G.flags.lampDead)) continue;
    if (!e.boss && e.type !== "chandler" && !e.stalker && (Math.abs(e.x - px) > 36 * TS || Math.abs(e.y - py) > 24 * TS)) continue;
    if (e.type === "chandler" && G.region !== "candleworks") continue;
    updateEnemy(e, dt);
    if (e.threat) threat = Math.max(threat, e.threat);
    if (G.dying) break;
  }
  G.enemies = G.enemies.filter(e => !e.dead);
  G.threat = lerp(G.threat || 0, threat, dt * 3);
  SND.heartbeat(dt, G.threat);
  // shockwaves and drips
  for (const s of G.shocks) { s.x += s.vx * dt; s.life -= dt; if (!p.hidden && Math.abs(s.x - (p.x + p.w / 2)) < 8 && p.y + p.h > s.y - 12) hurt(1, s.x); if (World.solidPx(s.x, s.y - 4)) s.life = 0; }
  G.shocks = G.shocks.filter(s => s.life > 0);
  for (const d of G.drips) {
    if (d.wait > 0) { d.wait -= dt; continue; }
    d.vy += 700 * dt; d.y += d.vy * dt;
    if (!p.hidden && Math.abs(d.x - (p.x + p.w / 2)) < 7 && Math.abs(d.y - (p.y + 6)) < 9) { hurt(1, d.x, false, true); d.dead = true; }
    if (World.solidPx(d.x, d.y)) { d.dead = true; for (let i = 0; i < 4; i++) spark(d.x, d.y - 2, "rgba(255,210,150,A)", 1.5, -50); }
  }
  G.drips = G.drips.filter(d => !d.dead);
  // shade (motes left where you fell)
  if (G.shade && dist(p.x, p.y, G.shade.x, G.shade.y) < 14) { G.motes += G.shade.motes; floatText(p, `+${G.shade.motes} ◆`, "#ffe4a0"); G.shade = null; SND.play("pickup"); updateHud(); }
  updateParts(dt);
  // boss triggers
  bossTriggers();
  // region
  const reg = regionAt(Math.floor((p.x + 4) / TS), Math.floor((p.y + 7) / TS));
  if (reg !== G.region) {
    G.region = reg; showRegion(reg); G.flags["seen_" + reg] = true; G.goalT = 0;
    if (!(G.boss && G.boss.which === "heart")) SND.setRegion(reg);
  }
  // explored map
  G.mapT = (G.mapT || 0) - dt;
  if (G.mapT <= 0 && LM) { G.mapT = .25; markExplored(); }
  // lines of dialogue
  if (G.lineCur) { G.lineT -= dt; if (G.lineT <= 0) nextLine(); }
  if (G.shake > 0) G.shake -= dt;
  if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) $("hint").style.opacity = 0; }
  if (G.boss) $("bossHp").style.width = (bossFrac() * 100) + "%";
  G.goalT = (G.goalT || 0) - dt;
  if (G.goalT <= 0) { G.goalT = .5; G.goal = objective(); const el = $("goal"); el.hidden = !G.showGoal || !G.goal; if (G.goal) el.textContent = G.goal.text; }
  updateHudLive();
}
function bossFrac() {
  const B = G.boss, e = B.e;
  if (B.which === "heart") return clamp(((3 - B.phase) * 15 + Math.max(0, e.phaseHp)) / 45, 0, 1);
  return clamp(e.hp / e.maxHp, 0, 1);
}

function interactions(dt) {
  const p = G.p, ptx = (p.x + p.w / 2) / TS, pty = (p.y + p.h - 1) / TS;
  G.prompt = null;
  let nearSign = null;
  for (const o of World.objs) {
    const dx = Math.abs(o.x + .5 - ptx), dy = Math.abs(o.y + .5 - pty);
    if (dx > 6 || dy > 6) continue;
    switch (o.type) {
      case "shrine":
        if (dx < 1.6 && dy < 1.5) { G.prompt = { o, text: "E  rest" }; if (I.pressed.interact && p.ground) openShrine(o); }
        break;
      case "memory":
        if (!G.memories[o.key] && dx < 1 && dy < 1.5) { G.memories[o.key] = true; SND.play("memory"); showMemory(o.key); }
        break;
      case "heart":
        if (!G.flags["heart_" + o.id] && dx < 1 && dy < 1.5) { G.flags["heart_" + o.id] = true; G.maxHp++; G.hp = G.maxHp; SND.play("pickup"); updateHud(); showPanel("A Wax Heart", "", ["Someone's heart, poured in wax and left to cool down here. It beats when you hold it.", "Your hearts: one more."]); }
        break;
      case "ability":
        if (!G.abilities[o.key] && dx < 1 && dy < 1.5) grantAbility(o.key);
        break;
      case "sign":
        if (dx < 2.5 && dy < 2) nearSign = o.key;
        break;
      case "hide":
        if (dx < 1 && dy < 1.2 && !p.hidden) { G.prompt = { o, text: "E  hide" }; if ((I.pressed.interact || (I.pressed.down && p.ground && !standingOnPlatform(p))) && p.ground) hideIn(o); }
        break;
      case "whisper": {
        const heard = G.flags["w_" + o.key];
        if (heard || G.lineCur) break;
        if (dx < 3.5 && dy < 3) {
          if (!p.candleOn) {
            G.flags["w_" + o.key] = true; SND.play("whisper");
            G.lines(WHISPERS[o.key], o.gives ? () => grantAbility(o.gives) : null, true);
          } else if (!G.flags["wh_" + o.key]) { G.flags["wh_" + o.key] = true; hint("Something in the dark goes quiet when your candle is near. (F snuffs it)", 4); }
        }
        break;
      }
    }
  }
  if (nearSign) { if (G.curSign !== nearSign) { G.curSign = nearSign; hint(SIGNS[nearSign], 6); } }
  else G.curSign = null;
}

function hideIn(o) {
  const p = G.p;
  p.hidden = o; p.x = o.x * TS + 8 - p.w / 2; p.vx = 0;
  if (p.candleOn) { p.relight = true; setCandle(false, true); }
  SND.play("land");
}

function bossTriggers() {
  const p = G.p, tx = (p.x + p.w / 2) / TS, ty = (p.y + p.h / 2) / TS;
  if (G.boss || G.dying) return;
  const A = World.boss1, B2 = World.boss2, B3 = World.boss3;
  if (!G.flags.matronDead && tx > A.x0 && tx < A.x1 && ty > A.y0 + 3 && ty < A.y1 + 1) startBoss("matron");
  else if (!G.flags.lampDead && tx > B2.x0 + 3 && tx < B2.x1 && ty > B2.y0 && ty < B2.y1 + 1) startBoss("lamp");
  else if (!G.flags.heartDead && tx > B3.x0 && tx < B3.x1 && ty > B3.y0 + 1 && ty < B3.y1 + 1) startBoss("heart");
}

// ---------------------------------------------------------------- candle, torches, abilities
function setCandle(on, quiet) {
  G.p.candleOn = on;
  if (!quiet) SND.play(on ? "candleOn" : "candleOff");
  if (on && G.fuel <= 0 && G.inv.tallow > 0) { G.inv.tallow--; G.fuel = 60; }
  updateHud();
}
function placeTorch(at) {
  const p = G.p;
  if (G.inv.torch <= 0) { say("You have no torches. Make them at a shrine from tallow.", 2.5); return; }
  let tx, ty;
  if (at) { tx = Math.floor(at.x / TS); ty = Math.floor(at.y / TS); if (dist(at.x, at.y, p.x + 4, p.y + 7) > 5 * TS) return; }
  else { tx = Math.floor((p.x + p.w / 2) / TS); ty = Math.floor((p.y + p.h - 2) / TS); }
  if (World.get(tx, ty) !== T.AIR) return;
  World.set(tx, ty, T.TORCH); G.inv.torch--; SND.play("candleOn"); updateHud();
  if (!G.flags.torchHint) { G.flags.torchHint = true; hint("Torches burn forever, and things that hunt by light will see you standing in one. Dig a torch to take it back.", 5); }
}
function grantAbility(key) {
  if (G.abilities[key]) return;
  G.abilities[key] = true; SND.play("pickup");
  const a = ABILITY_TEXT[key];
  showPanel(a.name, "", [a.how]);
}

// ---------------------------------------------------------------- death and rest
function die(msg) {
  if (G.dying > 0) return;
  G.dying = 2.8; SND.play("die");
  const p = G.p;
  if (G.motes > 0) { G.shade = { x: p.safe.x, y: p.safe.y, motes: G.motes }; G.motes = 0; }
  $("fade").innerHTML = `<div>${msg}</div>`; $("fade").classList.add("on");
}
function respawn() {
  // a boss that was not beaten lets you try again
  if (G.boss) {
    const w = G.boss.which;
    if (w === "matron") setDoor(World.boss1.doorTop, false);
    if (w === "lamp") setDoor(World.boss2.doorIn, false);
    if (w === "heart") setDoor(World.boss3.doorIn, false);
    hideBossBar();
  }
  const s = shrineObj(G.shrine);
  G.p = makePlayer(s.x * TS - 4, s.y * TS + 2);
  G.hp = G.maxHp; G.fuel = G.fuelMax; G.embers = 0;
  spawnEnemies(); snapCam();
  $("fade").classList.remove("on");
  G.lineQueue = []; G.lineCur = null; $("sub").style.opacity = 0;
  updateHud();
}
function restAt(o) {
  G.shrine = o.id; G.visited[o.id] = true;
  G.hp = G.maxHp; G.fuel = G.fuelMax;
  spawnEnemies();
  saveGame();
  updateHud();
}

// ---------------------------------------------------------------- shrine and crafting
const RECIPES = [
  { id: "torch", name: "Two torches", desc: "They burn forever where you set them down (T).", cost: { tallow: 1 }, give: () => { G.inv.torch += 2; } },
  { id: "salve", name: "Saltcap salve", desc: "Mends two hearts (R).", cost: { saltcap: 2, salt: 2 }, give: () => { G.inv.salve++; } },
  { id: "pick2", name: "Copper pick", desc: "Breaks hard salt and glimmer. Hits twice as hard.", cost: { copper: 8, salt: 6, motes: 20 }, ok: () => G.tier === 1, give: () => { G.tier = 2; } },
  { id: "pick3", name: "Glimmer pick", desc: "Breaks bone-wax. Hits hardest of all.", cost: { glimmer: 6, rootwood: 5, motes: 40 }, ok: () => G.tier === 2, need: () => G.tier < 2 ? "needs the copper pick first" : "", give: () => { G.tier = 3; } },
  { id: "candle1", name: "Thick candle", desc: "Your candle burns half again as long.", cost: { tallow: 5, motes: 15 }, ok: () => !G.flags.candle1, give: () => { G.flags.candle1 = 1; G.fuelMax += 120; G.fuel = G.fuelMax; } },
  { id: "candle2", name: "Beeswax candle", desc: "Burns longer still, and brighter.", cost: { tallow: 8, rootwood: 4, motes: 30 }, ok: () => G.flags.candle1 && !G.flags.candle2, need: () => !G.flags.candle1 ? "needs the thick candle first" : "", give: () => { G.flags.candle2 = 1; G.fuelMax += 160; G.fuel = G.fuelMax; } },
  { id: "heart", name: "Wax heart", desc: "Pour yourself one more heart.", cost: { tallow: 12, glimmer: 3, motes: 60 }, ok: () => !G.flags.craftHeart, give: () => { G.flags.craftHeart = 1; G.maxHp++; G.hp = G.maxHp; } },
];
const ITEM_NAME = { tallow: "tallow", saltcap: "saltcap", salt: "salt", copper: "copper", glimmer: "glimmer", rootwood: "rootwood", motes: "◆" };
let shrineSel = 0, shrineCur = null;
function have(k) { return k === "motes" ? G.motes : (G.inv[k] || 0); }
function canMake(r) { return (!r.ok || r.ok()) && Object.entries(r.cost).every(([k, n]) => have(k) >= n); }
function openShrine(o) {
  shrineCur = o; restAt(o); SND.play("shrine");
  G.modal = "shrine"; $("shrine").hidden = false; $("shrineName").textContent = o.name;
  shrineSel = 0; drawShrine();
}
function drawShrine() {
  $("shrineInv").innerHTML = ["salt", "copper", "tallow", "saltcap", "rootwood", "glimmer"].map(k => `<span>${ITEM_NAME[k]} <b>${have(k)}</b></span>`).join("") + `<span>motes <b>${G.motes}</b></span><span>memories <b>${MEMORY_ORDER.filter(k => G.memories[k]).length}/${MEMORY_ORDER.length}</b></span>`;
  $("recipes").innerHTML = RECIPES.map((r, i) => {
    const done = r.ok && !r.ok() && !(r.need && r.need());
    const cost = Object.entries(r.cost).map(([k, n]) => `<span class="${have(k) >= n ? "" : "no"}">${n} ${ITEM_NAME[k]}</span>`).join(" · ");
    return `<div class="rec${i === shrineSel ? " sel" : ""}${done ? " done" : ""}" data-i="${i}"><span class="nm">${r.name}${done ? " — made" : ""}</span><span class="cost">${done ? "" : cost}</span><span class="ds">${(r.need && r.need()) || r.desc}</span></div>`;
  }).join("");
  for (const el of document.querySelectorAll(".rec")) el.onclick = () => { shrineSel = +el.dataset.i; craft(); };
}
function craft() {
  const r = RECIPES[shrineSel];
  if (!canMake(r)) { SND.play("clink"); drawShrine(); return; }
  for (const [k, n] of Object.entries(r.cost)) { if (k === "motes") G.motes -= n; else G.inv[k] -= n; }
  r.give(); SND.play("craft"); saveGame(); updateHud(); drawShrine();
}
function closeShrine() { $("shrine").hidden = true; G.modal = null; }

// ---------------------------------------------------------------- panels, text, menus
function showPanel(title, where, paras) {
  $("panelTitle").textContent = title; $("panelWhere").textContent = where;
  $("panelBody").innerHTML = paras.map(t => `<p>${t}</p>`).join("");
  $("panel").hidden = false; G.modal = "panel"; G.panelOpened = performance.now();
}
function showMemory(k) { const m = MEMORIES[k]; showPanel(m.title, m.where, m.text); }
function closePanel() { if (performance.now() - G.panelOpened < 350) return; $("panel").hidden = true; G.modal = null; }
function openPause() { if (!G.running || G.ending) return; G.modal = "pause"; $("pause").hidden = false; $("pauseExtra").innerHTML = ""; }
function closePause() { $("pause").hidden = true; G.modal = null; }

function uiKey(a, e) {
  const busy = !!G.modal || !$("crawl").hidden || G.ending;
  uiKey2(a, e);
  return busy;
}
function uiKey2(a, e) {
  if (G.modal === "panel" && (a === "interact" || a === "confirm" || a === "pause" || a === "jump")) closePanel();
  else if (G.modal === "pause" && a === "pause") closePause();
  else if (G.modal === "map" && (a === "map" || a === "pause")) closeMap();
  else if (G.modal === "shrine") {
    if (a === "pause") closeShrine();
    else if (a === "up") { shrineSel = (shrineSel + RECIPES.length - 1) % RECIPES.length; drawShrine(); }
    else if (a === "down") { shrineSel = (shrineSel + 1) % RECIPES.length; drawShrine(); }
    else if (a === "interact" || a === "confirm" || a === "attack") craft();
  }
  else if (!$("crawl").hidden && !G.running) crawlNext();
  else if (G.endingStage === "text" && (a === "interact" || a === "confirm" || a === "jump")) endingNext();
}

function say(text, dur = 3) { if (G.lineCb || G.lineQueue.length) { hint(text, dur); return; } G.lineQueue = []; G.lineCur = text; G.lineT = dur; G.lineWhisper = false; showSub(text, false); }
function nextLine() {
  if (!G.lineQueue.length) {
    G.lineCur = null; $("sub").style.opacity = 0;
    const cb = G.lineCb; G.lineCb = null; if (cb) cb();
    return;
  }
  const t = G.lineQueue.shift();
  G.lineCur = t; G.lineT = 2.2 + t.length / 22;
  showSub(t, G.lineWhisper);
}
function showSub(t, whisper) { const s = $("sub"); s.textContent = t; s.className = whisper ? "whisper" : ""; s.style.opacity = 1; }
function hint(t, dur) { $("hint").textContent = t; $("hint").style.opacity = 1; G.hintT = dur; }
function showRegion(r) {
  const el = $("regionTitle");
  el.innerHTML = `<span class="sc">${REGION_NAME[r]}</span>`;
  el.style.opacity = 1; clearTimeout(showRegion.t); showRegion.t = setTimeout(() => el.style.opacity = 0, 2600);
}
function showBossBar(n) { $("bossbar").hidden = false; $("bossName").textContent = n; }
function hideBossBar() { $("bossbar").hidden = true; }
function fadeFlash() { const f = $("flash"); f.style.transition = "none"; f.style.opacity = .25; requestAnimationFrame(() => { f.style.transition = "opacity .5s"; f.style.opacity = 0; }); }

// ---------------------------------------------------------------- HUD
let hudKey = "";
function updateHud() {
  const k = [G.hp, G.maxHp, G.embers, G.motes, G.inv.torch, G.inv.salve, G.inv.block, G.p && G.p.candleOn, G.abilities.dash, G.abilities.blade].join(",");
  if (k === hudKey) return; hudKey = k;
  $("hearts").innerHTML = Array.from({ length: G.maxHp }, (_, i) => `<div class="hp${i < G.hp ? "" : " empty"}"></div>`).join("");
  $("embers").innerHTML = Array.from({ length: 6 }, (_, i) => `<div class="em${i < G.embers ? " on" : ""}"></div>`).join("");
  $("motes").textContent = G.motes; $("torches").textContent = G.inv.torch; $("salves").textContent = G.inv.salve; $("blocks").textContent = G.inv.block || 0;
  if (TOUCH) for (const b of TB) { if (b.id === "dash") b.el.classList.toggle("dim", !G.abilities.dash); if (b.id === "guard") b.el.classList.toggle("dim", !G.abilities.blade); }
  $("candle").classList.toggle("off", !(G.p && G.p.candleOn));
}
function updateHudLive() { $("fuel").style.width = (G.fuel / G.fuelMax * 100).toFixed(1) + "%"; updateHud(); }

// ---------------------------------------------------------------- particles
function spark(x, y, col, s, vy) { G.parts.push({ x, y, vx: rnd(-50, 50), vy: vy + rnd(-40, 20), col, s, life: rnd(.3, .7), max: .7, grav: 300 }); }
function floatText(p, text, col) { floatTextAt(p.x + p.w / 2, p.y - 12, text, col); }
function floatTextAt(x, y, text, col) { G.parts.push({ kind: "text", x, y, vx: 0, vy: -18, text, col, life: 1.4, max: 1.4, grav: 0 }); }
function updateParts(dt) {
  const p = G.p;
  for (const q of G.parts) {
    q.life -= dt;
    if (q.kind === "mote") {
      q.home -= dt;
      if (q.home <= 0) { const a = Math.atan2(p.y + 7 - q.y, p.x + 4 - q.x); q.vx = lerp(q.vx, Math.cos(a) * 260, dt * 8); q.vy = lerp(q.vy, Math.sin(a) * 260, dt * 8); q.life = Math.max(q.life, .5); if (dist(q.x, q.y, p.x + 4, p.y + 7) < 8) { q.life = 0; G.motes++; SND.play("mote"); } }
      else q.vy += 300 * dt;
    } else q.vy += (q.grav || 0) * dt;
    q.x += q.vx * dt; q.y += q.vy * dt;
  }
  G.parts = G.parts.filter(q => q.life > 0);
  if (G.parts.length > 600) G.parts.splice(0, G.parts.length - 600);
}

// ---------------------------------------------------------------- map
let mapImg = null, mapC = null, mapG = null;
const MAPCOL = {};
function mapInit() {
  mapC = canvas(WW, WH); mapG = mapC.getContext("2d"); mapImg = mapG.createImageData(WW, WH);
  const c = { [T.DIRT]: [74, 58, 48], [T.SALT]: [120, 112, 112], [T.HARDSALT]: [170, 170, 180], [T.BONEWAX]: [190, 175, 140], [T.BEDROCK]: [40, 36, 44], [T.COPPER]: [150, 100, 60], [T.GLIMMER]: [110, 210, 240], [T.TALLOW]: [150, 130, 80], [T.ROOT]: [70, 50, 36], [T.BRICK]: [80, 52, 44], [T.PLANK]: [110, 80, 50], [T.WATER]: [40, 80, 100], [T.SPIKES]: [200, 190, 190], [T.WAXSTONE]: [100, 94, 86], [T.TORCH]: [255, 180, 80], [T.DOOR]: [90, 90, 110], [T.CAP]: [18, 15, 14], [T.AIR]: [18, 15, 14], [T.PACKED]: [120, 92, 70], [T.GLAZE]: [96, 86, 66] };
  Object.assign(MAPCOL, c);
}
function mapPix(x, y) {
  const i = (y * WW + x) * 4, c = MAPCOL[World.tiles[y * WW + x]] || [0, 0, 0];
  mapImg.data[i] = c[0]; mapImg.data[i + 1] = c[1]; mapImg.data[i + 2] = c[2]; mapImg.data[i + 3] = 255;
}
function mapRebuild() { mapImg.data.fill(0); for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) if (G.explored[y * WW + x]) mapPix(x, y); }
function onTileChanged(x, y) { if (mapImg && G.explored[y * WW + x]) mapPix(x, y); }
function markExplored() {
  const v = LM.v;
  for (let y = 0; y < LM.h; y++) for (let x = 0; x < LM.w; x++) {
    if (v[y * LM.w + x] < 1.2) continue;
    const tx = LM.ox + x, ty = LM.oy + y;
    if (tx < 0 || ty < 0 || tx >= WW || ty >= WH) continue;
    const i = ty * WW + tx;
    if (!G.explored[i]) { G.explored[i] = 1; mapPix(tx, ty); }
  }
}
function openMap() {
  G.modal = "map"; $("map").hidden = false;
  mapG.putImageData(mapImg, 0, 0);
  // frame the explored part of the world (plus a margin) rather than the whole of it
  let x0 = WW, y0 = WH, x1 = 0, y1 = 0;
  for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) if (G.explored[y * WW + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const pt = [Math.floor((G.p.x + 4) / TS), Math.floor((G.p.y + 7) / TS)];
  x0 = Math.min(x0, pt[0]); x1 = Math.max(x1, pt[0]); y0 = Math.min(y0, pt[1]); y1 = Math.max(y1, pt[1]);
  const goal = G.showGoal && objective();
  if (goal && goal.x != null) { x0 = Math.min(x0, goal.x); x1 = Math.max(x1, goal.x); y0 = Math.min(y0, goal.y); y1 = Math.max(y1, goal.y); }
  const aspect = 2.2;
  let w = Math.max(60, x1 - x0 + 24), h = Math.max(30, y1 - y0 + 16);
  if (w / h < aspect) w = h * aspect; else h = w / aspect;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const ox = clamp(Math.round(mx - w / 2), 0, Math.max(0, WW - w)), oy = clamp(Math.round(my - h / 2), 0, Math.max(0, WH - h));
  const k = Math.max(3, Math.floor(1100 / w));
  const mc = $("mapCanvas"); mc.width = Math.round(w * k); mc.height = Math.round(h * k);
  const g = mc.getContext("2d"); g.imageSmoothingEnabled = false;
  g.fillStyle = "#050404"; g.fillRect(0, 0, mc.width, mc.height);
  g.save(); g.translate(-ox * k, -oy * k);
  g.drawImage(mapC, 0, 0, WW * k, WH * k);
  g.font = "bold 14px Georgia"; g.textAlign = "center";
  for (const o of World.objs) {
    if (!G.explored[o.y * WW + o.x]) continue;
    if (o.type === "shrine") { g.fillStyle = "#f0a050"; g.beginPath(); g.moveTo(o.x * k + 1, o.y * k - 6); g.lineTo(o.x * k + 6, o.y * k + 3); g.lineTo(o.x * k - 4, o.y * k + 3); g.fill(); }
    if (o.type === "memory" && G.memories[o.key]) { g.fillStyle = "#c9c0b0"; g.fillRect(o.x * k - 2, o.y * k - 2, 5, 5); }
  }
  if (goal && goal.x != null) {
    const gx = (goal.x + .5) * k, gy = (goal.y + .5) * k, R = Math.max(8, k * 3);
    g.strokeStyle = "#e0573f"; g.lineWidth = 3; g.beginPath(); g.arc(gx, gy, R, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(gx - R * 1.6, gy); g.lineTo(gx - R * .6, gy); g.moveTo(gx + R * .6, gy); g.lineTo(gx + R * 1.6, gy); g.moveTo(gx, gy - R * 1.6); g.lineTo(gx, gy - R * .6); g.moveTo(gx, gy + R * .6); g.lineTo(gx, gy + R * 1.6); g.stroke();
  }
  const p = G.p; g.fillStyle = "#ffd98a"; g.beginPath(); g.arc((p.x + 4) / TS * k, (p.y + 7) / TS * k, Math.max(5, k * 1.6), 0, 7); g.fill();
  g.strokeStyle = "#000"; g.lineWidth = 2; g.stroke();
  // region names where explored
  g.fillStyle = "rgba(230,215,190,.55)"; g.font = "italic 16px Georgia";
  const labels = [["candleworks", 56, 4], ["galleries", 150, 42], ["nursery", 240, 134], ["rootdark", 70, 120], ["wellspring", 90, 216]];
  for (const [r, x, y] of labels) if (hasExploredRegion(r)) g.fillText(REGION_NAME[r], x * k, (y + 4) * k);
  g.restore();
}
function hasExploredRegion(r) {
  const pts = { candleworks: [20, 28], galleries: [106, 47], nursery: [210, 122], rootdark: [126, 158], wellspring: [66, 208] }[r];
  for (let y = pts[1] - 3; y < pts[1] + 3; y++) for (let x = pts[0] - 6; x < pts[0] + 6; x++) if (G.explored[y * WW + x]) return true;
  return false;
}
function closeMap() { $("map").hidden = true; G.modal = null; }

// ---------------------------------------------------------------- where to go next
// One goal at a time, worked out from what you have done so far. x, y are tiles (or null).
function nearestTile(type, r = 45) {
  const p = G.p, px = Math.floor((p.x + 4) / TS), py = Math.floor((p.y + 7) / TS);
  let best = null, bd = 1e9;
  for (let y = Math.max(0, py - r); y < Math.min(WH, py + r); y++) for (let x = Math.max(0, px - r); x < Math.min(WW, px + r); x++)
    if (World.tiles[y * WW + x] === type) { const d = (x - px) ** 2 + (y - py) ** 2; if (d < bd) { bd = d; best = { x, y }; } }
  return best;
}
function objAt(type, key) { return World.objs.find(o => o.type === type && (o.key === key || o.id === key)); }
function nearestShrine() {
  const p = G.p; let best = null, bd = 1e9;
  for (const o of World.objs) if (o.type === "shrine" && (G.visited[o.id] || o.id === G.shrine)) { const d = dist(o.x * TS, o.y * TS, p.x, p.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
function gatherGoal(intro, needs, ore, craftName) {
  const missing = Object.entries(needs).filter(([k, n]) => have(k) < n);
  const parts = Object.entries(needs).map(([k, n]) => `${k} ${Math.min(have(k), n)}/${n}`).join(", ");
  if (!missing.length) { const s = nearestShrine(); return { text: `You have what you need. Rest at a shrine and make the ${craftName}.`, x: s && s.x, y: s && s.y }; }
  const need = missing[0][0];
  const t = need === "motes" ? null : nearestTile(ore[need]);
  const how = need === "motes" ? "Motes come from creatures you defeat." : "";
  return { text: `${intro} (${parts}) ${how}`.trim(), x: t && t.x, y: t && t.y };
}
function objective() {
  const F = G.flags, A = G.abilities, at = o => ({ x: o.x, y: o.y });
  // older saves predate the seen_ flags: infer them from progress
  if (A.dash || G.tier > 1) F.seen_galleries = true;
  if (F.matronDead) F.seen_nursery = true;
  if (G.tier > 2 || A.wings) F.seen_rootdark = true;
  if (F.lampDead) F.seen_wellspring = true;
  if (!F.seen_galleries) return { text: "Slip past the Chandlers to the mine shaft at the far end of the Candleworks. They see by candlelight: snuff yours in the dark, or hide.", x: 105, y: 33 };
  if (!A.dash) return { text: "Rue came this way. Something of hers lies in a hollow along the tunnels east of the shaft.", ...at(objAt("ability", "dash")) };
  if (G.tier < 2) return gatherGoal("The hard salt below needs a Copper Pick. Dig copper, the green-brown flecks in the rock.", { copper: 8, salt: 6, motes: 20 }, { copper: T.COPPER, salt: T.SALT }, "Copper Pick");
  if (!F.seen_nursery) return { text: "Follow the tunnels down and to the east, and break the hard-salt plug at the bottom.", x: 203, y: 108 };
  if (!F.matronDead) return { text: "Cross the ward (dash over the pit) and go down. Beneath the cots, the Matron keeps Rue's mittens.", x: 166, y: 176 };
  if (!F.seen_rootdark) return { text: "Climb the wax-glazed chimney west of the Matron's room. The mittens' hooks hold where nothing else will: jump from wall to wall.", x: 144, y: 158 };
  if (G.tier < 3) return gatherGoal("Bone-wax needs a Glimmer Pick. Dig glimmer, the blue crystals deep in the Rootdark, and rootwood from the roots.", { glimmer: 6, rootwood: 5, motes: 40 }, { glimmer: T.GLIMMER, rootwood: T.ROOT }, "Glimmer Pick");
  if (!A.wings) return { text: "The Unlit have something for you. Climb to their nook high in the far west of the Rootdark, snuff your candle, and listen.", ...at(objAt("whisper", "pell4")) };
  if (!F.seen_wellspring) return { text: "Cross the chasm at the bottom of the Rootdark (jump, jump again, then dash) and break the bone-wax seal.", x: 71, y: 192 };
  if (!F.lampDead) return { text: "The Lamplighter waits at the gate. Snuff your candle when his lamp swells.", x: 100, y: 207 };
  if (!F.heartDead) return { text: "Go down to the light.", x: 94, y: 230 };
  return null;
}
function drawGoalArrow(c, t) {
  const g = G.goal, gx = (g.x + .5) * TS - c.x, gy = (g.y + .5) * TS - c.y;
  const p = G.p, px = p.x + p.w / 2 - c.x, py = p.y + 4 - c.y;
  if (Math.hypot(gx - px, gy - py) < 2.5 * TS) return;
  cx.save();
  if (gx > 10 && gx < VW - 10 && gy > 10 && gy < VH - 10) {
    // on screen: a small marker bobbing over the spot
    const b = Math.sin(t * 4) * 2;
    cx.fillStyle = "rgba(224,87,63,.9)"; cx.beginPath(); cx.moveTo(gx, gy - 6 + b); cx.lineTo(gx - 4, gy - 13 + b); cx.lineTo(gx + 4, gy - 13 + b); cx.fill();
  } else if (TOUCH) {
    // on a phone the screen edges are under the buttons: circle the arrow around Wick instead
    const a = Math.atan2(gy - py, gx - px), r = 26 + Math.sin(t * 4) * 2;
    cx.translate(px + Math.cos(a) * r, py + Math.sin(a) * r); cx.rotate(a); cx.globalAlpha = .8;
    cx.fillStyle = "#e0573f"; cx.beginPath(); cx.moveTo(6, 0); cx.lineTo(-4, -4); cx.lineTo(-2, 0); cx.lineTo(-4, 4); cx.fill();
  } else {
    // off screen: an arrow at the edge, pointing the way
    const a = Math.atan2(gy - VH / 2, gx - VW / 2), m = 14;
    const k = Math.min((VW / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (VH / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
    const ax = VW / 2 + Math.cos(a) * k, ay = VH / 2 + Math.sin(a) * k;
    cx.translate(ax, ay); cx.rotate(a);
    cx.globalAlpha = .65 + Math.sin(t * 4) * .2;
    cx.fillStyle = "#e0573f"; cx.beginPath(); cx.moveTo(7, 0); cx.lineTo(-5, -5); cx.lineTo(-2, 0); cx.lineTo(-5, 5); cx.fill();
  }
  cx.restore();
}

// ---------------------------------------------------------------- the end
function showEndingChoice() {
  G.ending = true; G.running = true;
  const el = $("ending"); el.hidden = false;
  const lumen = G.memories.doll && G.memories.hale4;
  el.innerHTML = `<h2 class="sc">Rue</h2><p style="opacity:1">${ENDINGS.choicePrompt}</p>
    <div class="choices">
      <button data-e="snuff">Snuff the light</button>
      <button data-e="wick">Take Rue's place in it</button>
      ${lumen ? `<button data-e="lumen">Say her name</button>` : ""}
    </div>${lumen ? "" : `<p style="opacity:1;color:#6f6455;font-size:16px;margin-top:22px">Something is missing. There is a name you do not know.</p>`}`;
  for (const b of el.querySelectorAll("button")) b.onclick = () => playEnding(b.dataset.e);
  $("hud").hidden = true; $("touch").hidden = true; $("bossbar").hidden = true;
}
let endingLines = [], endingI = 0, endingKey = null, endingTimer = null;
function playEnding(k) {
  endingKey = k; const E = ENDINGS[k];
  const el = $("ending");
  el.innerHTML = `<h2 class="sc">${E.title}</h2>` + E.text.map(t => `<p>${t}</p>`).join("") + `<div id="endFoot"></div>`;
  endingLines = [...el.querySelectorAll("p")]; endingI = 0; G.endingStage = "text";
  SND.setRegion(k === "snuff" ? "silent" : k === "wick" ? "wellspring" : "nursery");
  el.onclick = endingNext;
  endingNext();
  const ends = new Set(JSON.parse(storeGet("wick-endings") || "[]")); ends.add(k); storeSet("wick-endings", JSON.stringify([...ends]));
}
function endingNext() {
  clearTimeout(endingTimer);
  if (endingI < endingLines.length) {
    endingLines[endingI].style.opacity = 1; endingLines[endingI].scrollIntoView({ behavior: "smooth", block: "center" });
    endingI++; endingTimer = setTimeout(endingNext, 5200); return;
  }
  if (G.endingStage !== "text") return;
  G.endingStage = "done";
  const ends = JSON.parse(storeGet("wick-endings") || "[]");
  const mins = Math.round(G.playTime / 60);
  $("endFoot").innerHTML = `<p style="opacity:1;font-size:30px;margin-top:30px" class="sc">The End</p>
    <div class="stats">Memories found: ${MEMORY_ORDER.filter(k => G.memories[k]).length} of ${MEMORY_ORDER.length} · Time: ${mins} min · Endings found: ${ends.length} of 3</div>
    <div class="row"><button id="again">Return to the title</button></div>
    <p style="opacity:1;color:#6f6455;font-size:15px;margin-top:16px">Your save is still at the last shrine, so you can go back down and choose differently.</p>`;
  $("again").onclick = () => location.reload();
  $("endFoot").scrollIntoView({ behavior: "smooth", block: "center" });
}

// ---------------------------------------------------------------- touch controls
// Every finger is tracked directly and the held buttons are worked out again on each touch event,
// so a button can never stay held after the finger has gone. The left thumb uses a d-pad zone.
const TB = [];          // { id, el, cx, cy, r, pad }
let padC = null, touchHeld = new Set();
function buildTouch() {
  const t = $("touch");
  const btns = [
    { id: "left", l: "◀", x: 18, y: 92, side: "l", pad: 1 }, { id: "right", l: "▶", x: 132, y: 92, side: "l", pad: 1 }, { id: "up", l: "▲", x: 75, y: 150, side: "l", pad: 1 }, { id: "down", l: "▼", x: 75, y: 34, side: "l", pad: 1 },
    { id: "jump", l: "Jump", x: 18, y: 40, side: "r" }, { id: "attack", l: "Hit", x: 86, y: 62, side: "r" }, { id: "dash", l: "Dash", x: 18, y: 112, side: "r" }, { id: "guard", l: "Guard", x: 92, y: 134, side: "r" },
    { id: "interact", l: "E", x: 158, y: 30, side: "r", sm: 1 }, { id: "candle", l: "F", x: 160, y: 92, side: "r", sm: 1 }, { id: "build", l: "Block", x: 210, y: 52, side: "r", sm: 1 },
    { id: "heal", l: "Q", x: 168, y: 150, side: "r", sm: 1 }, { id: "torch", l: "T", x: 214, y: 112, side: "r", sm: 1 }, { id: "salve", l: "R", x: 40, y: 182, side: "r", sm: 1 },
    { id: "map", l: "Map", top: 14, sm: 1, tap: 1 }, { id: "pause", l: "II", top: 64, sm: 1, tap: 1 },
  ];
  for (const b of btns) {
    const el = document.createElement("div"); el.className = "tb" + (b.sm ? " sm" : ""); el.textContent = b.l;
    if (b.top != null) { el.style.top = "calc(10px + env(safe-area-inset-top))"; el.style.right = `calc(${b.top}px + env(safe-area-inset-right))`; }
    else {
      el.style[b.side === "l" ? "left" : "right"] = `calc(${b.x}px + env(safe-area-inset-${b.side === "l" ? "left" : "right"}))`;
      el.style.bottom = `calc(${b.y}px + env(safe-area-inset-bottom))`;
    }
    t.appendChild(el);
    TB.push({ id: b.id, el, pad: !!b.pad, tap: !!b.tap });
  }
  measureTouch();
  addEventListener("resize", () => setTimeout(measureTouch, 50));
  addEventListener("orientationchange", () => setTimeout(measureTouch, 300));
  const opt = { passive: false };
  document.addEventListener("touchstart", onTouch, opt);
  document.addEventListener("touchmove", onTouch, opt);
  document.addEventListener("touchend", onTouch, opt);
  document.addEventListener("touchcancel", onTouch, opt);
}
function measureTouch() {
  for (const b of TB) { const r = b.el.getBoundingClientRect(); b.cx = r.left + r.width / 2; b.cy = r.top + r.height / 2; b.r = r.width / 2; }
  const L = TB.filter(b => b.pad);
  if (L.length) padC = { x: L.reduce((a, b) => a + b.cx, 0) / L.length, y: L.reduce((a, b) => a + b.cy, 0) / L.length };
}
function playing() { return G.running && !G.modal && !G.ending && $("crawl").hidden; }
function buttonsAt(x, y) {
  // the d-pad: direction from its centre, with diagonals
  if (padC) {
    const dx = x - padC.x, dy = y - padC.y, d = Math.hypot(dx, dy);
    if (d < 130 && x < innerWidth / 2) {
      const out = [];
      if (d < 14) return out;
      const a = Math.atan2(dy, dx);
      if (Math.cos(a) > .38) out.push("right"); if (Math.cos(a) < -.38) out.push("left");
      if (Math.sin(a) < -.6) out.push("up"); if (Math.sin(a) > .6) out.push("down");
      return out;
    }
  }
  // other buttons: the nearest one, if the finger is on or close to it
  let best = null, bd = 1e9;
  for (const b of TB) { if (b.pad) continue; const d = Math.hypot(x - b.cx, y - b.cy); if (d < b.r + 14 && d < bd) { bd = d; best = b; } }
  return best ? [best.id] : [];
}
function onTouch(e) {
  // Map and pause toggle from anywhere, even over an open menu
  if (e.type === "touchstart" && G.running && !G.ending) {
    if (TB.some(b => !b.r)) measureTouch();
    for (const t of e.changedTouches) {
      const id = buttonsAt(t.clientX, t.clientY)[0];
      if (id === "map" && (!G.modal || G.modal === "map")) { e.preventDefault(); if (G.modal === "map") closeMap(); else openMap(); releaseAll(); return; }
      if (id === "pause" && (!G.modal || G.modal === "pause")) { e.preventDefault(); if (G.modal === "pause") closePause(); else openPause(); releaseAll(); return; }
    }
  }
  const inUi = e.target.closest && e.target.closest(".modal, .screen");
  // Menus, panels and the title use ordinary taps; everything else belongs to the game and never zooms or scrolls.
  if (inUi && !playing()) { if (e.touches.length > 1) e.preventDefault(); if (e.type === "touchend" || e.type === "touchcancel") releaseAll(); return; }
  e.preventDefault();
  SND.init();
  if (TB.some(b => !b.r)) measureTouch();
  const now = new Set();
  for (const t of e.touches) for (const id of buttonsAt(t.clientX, t.clientY)) now.add(id);
  // taps that only act on the moment a finger lands
  if (e.type === "touchstart") for (const t of e.changedTouches) {
    const ids = buttonsAt(t.clientX, t.clientY);
    for (const id of ids) {
      if (id === "map" || id === "pause") continue;
      if (!playing()) {
        if (G.modal === "map") closeMap();
        else uiKey(id === "attack" ? "interact" : id);
      }
    }
  }
  if (!playing()) { releaseAll(); return; }
  for (const id of now) if (!touchHeld.has(id)) { I.pressed[id] = true; I.down[id] = true; }
  for (const id of touchHeld) if (!now.has(id)) I.down[id] = false;
  touchHeld = now;
  for (const b of TB) b.el.classList.toggle("on", now.has(b.id));
}
function releaseAll() {
  for (const id of touchHeld) I.down[id] = false;
  touchHeld = new Set();
  for (const b of TB) b.el.classList.remove("on");
}

// ---------------------------------------------------------------- drawing a frame
function snapCam() { const p = G.p; G.cam.x = clamp(p.x - VW / 2, 0, WW * TS - VW); G.cam.y = clamp(p.y - VH / 2 - 10, 0, WH * TS - VH); }
function render(dt) {
  const p = G.p; if (!p) return;
  const cam = G.cam;
  if (G.running && !G.modal) {
    const tx = p.x + p.w / 2 - VW / 2 + p.face * 26, ty = p.y + p.h / 2 - VH / 2 - 14 + (I.down.up && !I.down.attack && p.ground && Math.abs(p.vx) < 5 ? -60 : 0) + (I.down.down && p.ground && Math.abs(p.vx) < 5 ? 60 : 0);
    cam.x = lerp(cam.x, tx, Math.min(1, dt * 5)); cam.y = lerp(cam.y, ty, Math.min(1, dt * 5));
  }
  cam.x = clamp(cam.x, 0, WW * TS - VW); cam.y = clamp(cam.y, 0, WH * TS - VH);
  const shake = G.shake > 0 ? G.shake * 6 : 0;
  const c = { x: Math.round(cam.x + rnd(-shake, shake)), y: Math.round(cam.y + rnd(-shake, shake)) };
  const t = G.time;
  const region = G.region || regionAt(Math.floor(p.x / TS), Math.floor(p.y / TS));

  // light sources
  const L = [];
  const fl = Math.sin(t * 11) * .25 + Math.sin(t * 17) * .15;
  if (p.candleOn && !p.hidden) { const fr = G.fuel > 40 ? 1 : G.fuel / 40; L.push({ x: p.x + p.w / 2, y: p.y - 4, r: 6 + 3.8 * fr + fl + (G.flags.candle2 ? 1 : 0), self: true, col: "rgba(255,170,80,A)" }); }
  const BR = G.bright;
  L.push({ x: p.x + p.w / 2, y: p.y + 6, r: 3.4 + BR * 2.2, self: true });
  for (const o of World.objs) {
    if (Math.abs(o.x * TS - p.x) > 50 * TS || Math.abs(o.y * TS - p.y) > 30 * TS) continue;
    if (o.type === "shrine") L.push({ x: o.x * TS + 8, y: o.y * TS, r: 8 + fl, col: "rgba(255,180,90,A)" });
    else if (o.type === "lamp") L.push({ x: o.x * TS + 8, y: o.y * TS - 16, r: 7.2 + fl * .5, col: "rgba(255,190,100,A)" });
    else if (o.type === "window") L.push({ x: o.x * TS + 8, y: o.y * TS + 8, r: 6.5, col: "rgba(140,170,230,A)" });
    else if (o.type === "memory" && !G.memories[o.key]) L.push({ x: o.x * TS + 8, y: o.y * TS + 6, r: 3, col: "rgba(255,236,180,A)" });
    else if ((o.type === "heart" && !G.flags["heart_" + o.id]) || (o.type === "ability" && !G.abilities[o.key])) L.push({ x: o.x * TS + 8, y: o.y * TS + 6, r: 3.5 });
  }
  for (const e of G.enemies) {
    if (e.dead && e.type !== "wick") continue;
    if (e.type === "lamplighter" && !(e.stalker && (region !== "rootdark" || G.flags.lampDead))) L.push({ x: e.x, y: e.y - 118, r: e.flare > 0 ? 16 : 9.5 + (e.glowUp || 0) * 4 + fl * .5, owner: e, col: "rgba(255,200,110,A)" });
    else if (e.type === "moth") L.push({ x: e.x, y: e.y, r: 1.6, owner: e });
    else if (e.type === "wick" && e.lit) L.push({ x: e.x, y: e.y - 22, r: 6.5 + fl, owner: e, col: "rgba(255,170,80,A)" });
    else if (e.type === "heart") L.push({ x: e.x, y: e.y, r: 18 * e.bright, owner: e, col: "rgba(255,170,80,A)" });
  }
  if (G.shade) L.push({ x: G.shade.x + 4, y: G.shade.y + 8, r: 2.5 });
  G.lightSources = L;
  const amb = (region === "wellspring" ? 1.6 : region === "nursery" ? 1.3 : region === "candleworks" ? .6 : 0) + (G.boss && G.boss.which !== "heart" ? 1.4 : 0) + BR * .9;
  const tx0 = Math.floor(c.x / TS), ty0 = Math.floor(c.y / TS);
  computeLight(tx0, ty0, Math.ceil(VW / TS) + 2, Math.ceil(VH / TS) + 2, L, amb);

  // draw
  drawWorld(c, region, t);
  for (const e of G.enemies) if (e.type === "lamplighter" && e.stalker && !e.dead && region === "rootdark" && !G.flags.lampDead) drawLamplighter({ ...e, x: e.x - c.x, y: e.y - c.y }, t, true);
  for (const e of G.enemies) if (e.type === "heart" && !e.dead) drawHeart(e, t, c);
  drawTiles(c, t);
  drawObjects(c, t, { memories: G.memories, flags: G.flags, abilities: G.abilities, candleOn: p.candleOn });
  if (G.shade) { const sx = G.shade.x + 4 - c.x, sy = G.shade.y + 14 - c.y; cx.fillStyle = "rgba(230,215,180,.8)"; cx.beginPath(); cx.ellipse(sx, sy, 6, 2, 0, 0, 7); cx.fill(); cx.fillStyle = "#ffe4a0"; cx.fillRect(sx - 1, sy - 4 + Math.sin(t * 3) * 1.5, 2, 2); }
  for (const e of G.enemies) {
    if (e.dead && e.type !== "wick") continue;
    const ee = { ...e, x: e.x - c.x, y: e.y - c.y };
    if (e.type === "chandler") { if (region === "candleworks") drawChandler(ee, t); }
    else if (e.type === "lamplighter") { if (!e.stalker) drawLamplighter(ee, t, false); }
    else if (e.type === "matron") drawMatron(ee, t);
    else if (e.type !== "heart") drawEnemy(ee, t);
  }
  for (const s of G.shocks) { cx.fillStyle = "rgba(220,215,200,.7)"; cx.beginPath(); cx.moveTo(s.x - c.x - 8, s.y - c.y); cx.lineTo(s.x - c.x, s.y - c.y - 12); cx.lineTo(s.x - c.x + 8, s.y - c.y); cx.fill(); }
  for (const d of G.drips) { if (d.wait > 0) { cx.fillStyle = "rgba(255,200,140,.5)"; cx.fillRect(d.x - c.x - 1, d.y - c.y, 2, 3); continue; } cx.fillStyle = "#ffcf8a"; cx.beginPath(); cx.ellipse(d.x - c.x, d.y - c.y, 2.5, 4, 0, 0, 7); cx.fill(); }
  cx.save(); cx.translate(-c.x, -c.y); drawWick(p, t); cx.restore();
  drawWater(c, t);
  drawParticles(G.parts, c);
  // the heart's beam
  for (const e of G.enemies) if (e.type === "heart" && e.beam) {
    const b = e.beam; let len = 0; const dx = Math.cos(b.a), dy = Math.sin(b.a);
    while (len < 900 && !World.solidPx(e.x + dx * len, e.y + dy * len)) len += 4;
    cx.strokeStyle = b.on ? "rgba(255,240,200,.9)" : `rgba(255,200,140,${.2 + .2 * Math.sin(t * 30)})`; cx.lineWidth = b.on ? 5 : 1;
    cx.beginPath(); cx.moveTo(e.x - c.x, e.y - c.y); cx.lineTo(e.x - c.x + dx * len, e.y - c.y + dy * len); cx.stroke(); cx.lineWidth = 1;
  }
  drawDarkness(c, .985 - BR * .32);
  // warm glows over the dark
  cx.globalCompositeOperation = "lighter";
  for (const s of L) if (s.col) glow(s.x - c.x, s.y - c.y, s.r * 7, s.col, s.self ? .16 : .13);
  for (let y = ty0; y < ty0 + Math.ceil(VH / TS) + 2; y++) for (let x = tx0; x < tx0 + Math.ceil(VW / TS) + 2; x++) if (World.get(x, y) === T.TORCH) glow(x * TS + 8 - c.x, y * TS + 4 - c.y, 50, "rgba(255,160,70,A)", .14);
  cx.globalCompositeOperation = "source-over";
  // prompts
  if (G.prompt && !p.hidden) { const o = G.prompt.o; cx.fillStyle = "rgba(240,225,195,.85)"; cx.font = "8px Georgia"; cx.textAlign = "center"; cx.fillText(G.prompt.text, o.x * TS + 8 - c.x, o.y * TS - 22 - c.y); }
  if (p.hidden) { cx.fillStyle = "rgba(240,225,195,.7)"; cx.font = "8px Georgia"; cx.textAlign = "center"; cx.fillText("hiding — E to come out", p.x + 4 - c.x, p.y - 18 - c.y); }
  if (p.healT > 0) { cx.strokeStyle = "rgba(255,200,120,.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(p.x + 4 - c.x, p.y + 4 - c.y, 12, -Math.PI / 2, -Math.PI / 2 + p.healT / .9 * Math.PI * 2); cx.stroke(); cx.lineWidth = 1; }
  drawVignette(G.threat || 0);
  if (G.running && G.showGoal && G.goal && G.goal.x != null && !G.boss) drawGoalArrow(c, t);
  // film grain
  cx.fillStyle = "rgba(255,255,255,.025)";
  for (let i = 0; i < 40; i++) cx.fillRect(Math.random() * VW, Math.random() * VH, 1, 1);

  const out = cv.getContext("2d"); out.imageSmoothingEnabled = false;
  out.drawImage(buf, 0, 0, cv.width, cv.height);
}

boot();
