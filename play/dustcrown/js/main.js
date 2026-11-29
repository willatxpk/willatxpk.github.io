// Dustcrown — the game: input, camera, combat, the field, sieges, and every screen.
import * as THREE from 'three';
import { World, heightAt, CAMP, SUN_DIR, HALF, FORT_HALF } from './world.js';
import { Actor } from './actors.js';
import { Nemesis, fortName, xpFor, pick, ri, rnd } from './nemesis.js';
import { TRIBES, TRAITS, FORTRESSES, DEFENCES, IMRE, TAUNTS, CODEX, ECHO_LINES, ENDINGS, PLACES } from './lore.js';
import { Sound } from './audio.js';

// phones and tablets get on-screen controls and a lighter renderer (?touch forces it, ?desktop turns it off)
const TOUCH = !/[?&]desktop/.test(location.search) && (/[?&]touch/.test(location.search) || (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches));
const LOW = TOUCH || /[?&]low/.test(location.search);
if (TOUCH) document.body.classList.add('touch');
const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------------------------------------------------------- settings (per device)
const SET = { sens: 1, vol: 0.6, invert: false };
try { Object.assign(SET, JSON.parse(localStorage.getItem('dustcrown.settings') || '{}')); } catch (e) { }
const saveSet = () => { try { localStorage.setItem('dustcrown.settings', JSON.stringify(SET)); } catch (e) { } };

// ---------------------------------------------------------------- renderer, scene, lights
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.25 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !LOW; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x4a2230, 50, LOW ? 240 : 340);
const camera = new THREE.PerspectiveCamera(TOUCH ? 62 : 58, innerWidth / innerHeight, 0.1, 1200);
scene.add(new THREE.HemisphereLight(0x8a6aa8, 0x6a3a22, 0.95));
const sun = new THREE.DirectionalLight(0xffa070, 2.6);
sun.castShadow = !LOW; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0x6a7ad0, 0.35); fill.position.set(-SUN_DIR.x, 0.6, -SUN_DIR.z); scene.add(fill);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

const world = new World(scene, { low: LOW });
const N = new Nemesis();
const snd = new Sound();
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { snd.init(); snd.setVol(SET.vol); }, true);

// ---------------------------------------------------------------- the game object the fighters talk to
const G = {
  scene, world, time: 0, siege: null, actors: [], player: null,
  say, lines: k => pick(TAUNTS[k]), pickTarget, attackToken, releaseToken, onWindup, throwBolt, meleeHit, damage, captainFled, allyIdle,
};
let mode = 'title';           // title | play | menu | dead
let timeScale = 1, slowT = 0, shakeT = 0;
let camYaw = Math.PI * 0.75, camPitch = 0.32, camDist = TOUCH ? 7.2 : 6.6;
let lockT = null;
const P = { busy: 0, atk: null, invuln: 0, block: 0, counterLock: 0, might: 0, combo: 0, comboT: 0, sling: 4, slingT: 0, flareCd: 0, pulseCd: 0, bind: null, heavyHold: -1, lunge: null, dodgeDir: new THREE.Vector3(), side: 1, sprint: false, regenT: 0 };
const tokens = new Map();
const projectiles = [], particles = [], echoMeshes = [], mines = [];
let stationState = [];
let ambushT = 90, spawnTick = 0, worldT = 240;

// ---------------------------------------------------------------- player stats
const ps = () => N.s.player;
const maxHp = () => 170 + (ps().level - 1) * 18 + ps().up.hp * 35;
const lightDmg = () => 13 + (ps().level - 1) * 2.2 + ps().up.dmg * 5;
const tierOf = fid => Math.max(0, FORTRESSES.findIndex(f => f.id === fid));

// ================================================================ input
const keys = new Set();
const joy = { x: 0, y: 0, run: false };
let mouseHeld = false;
addEventListener('keydown', e => {
  if (e.repeat) { if (mode === 'play') e.preventDefault(); return; }
  const k = e.key.toLowerCase();
  if (mode === 'play') {
    keys.add(k);
    if (k === 'tab') { e.preventDefault(); openLineup(); return; }
    if (k === ' ') { e.preventDefault(); act.dodge(); }
    if (k === 'q') act.lock();
    if (k === 'r') act.sling();
    if (k === '1') act.flare();
    if (k === '2') act.pulse();
    if (k === 'f') act.execute();
    if (k === 'e') act.interactDown();
    if (k === 'm') openMap();
    if (k === 'c') openCodex();
    if (k === 'escape') openPause();
  } else if (mode === 'menu') {
    if (k === 'escape' || (k === 'tab' && curScreen === 'scrLineup') || (k === 'm' && curScreen === 'scrMap') || (k === 'c' && curScreen === 'scrCodex')) { e.preventDefault(); closeScreens(); }
  }
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys.delete(k); if (k === 'e') act.interactUp(); });
canvas.addEventListener('mousedown', e => {
  if (mode !== 'play' || TOUCH) return;
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) act.attackDown();
  if (e.button === 2) act.counter();
  if (e.button === 1) { e.preventDefault(); act.lock(); }
});
addEventListener('mouseup', e => { if (e.button === 0) act.attackUp(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas && mode === 'play') lookBy(e.movementX, e.movementY, 0.0024 * SET.sens); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !TOUCH) openPause(); });
function lookBy(dx, dy, k) {
  camYaw -= dx * k;
  camPitch = clamp(camPitch + dy * k * (SET.invert ? -1 : 1), -0.15, 1.1);
}

// every action, whatever device it came from
const act = {
  attackDown() { P.heavyHold = 0; },
  attackUp() { if (P.heavyHold >= 0 && P.heavyHold < 0.28) strike('light'); P.heavyHold = -1; },
  counter, dodge, sling: fireSling, flare: throwFlare, pulse, execute,
  lock: cycleLock,
  interactDown() { if (!bindStart()) interact(); },
  interactUp() { P.bind = null; },
};

// ================================================================ the player
function spawnPlayer() {
  if (G.player) G.player.remove();
  const p = new Actor(G, { team: 'player', kind: 'player', pos: CAMP.clone().add(new THREE.Vector3(0, 0, 6)), hp: maxHp(), tribe: 'saltborn' });
  p.radius = 0.5; p.yaw = Math.PI;
  G.player = p;
  P.might = Math.min(P.might, 3); P.combo = 0; P.busy = 0; P.atk = null; P.invuln = 0; P.sling = 4; P.flareCd = 0; P.pulseCd = 0;
}

function choosePlayerTarget(range = 6.5) {
  const p = G.player;
  if (lockT && !lockT.dead && p.dist(lockT) < range + 2) return lockT;
  const inp = inputDir();
  const fwd = inp.lengthSq() > 0.01 ? inp : new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
  let best = null, bs = 1e9;
  for (const a of G.actors) {
    if (a.team !== 'enemy' || a.dead || a.removed) continue;
    const d = p.dist(a); if (d > range) continue;
    const dx = (a.pos.x - p.pos.x) / d, dz = (a.pos.z - p.pos.z) / d;
    const ang = Math.acos(clamp(dx * fwd.x + dz * fwd.z, -1, 1));
    const s = d + ang * 2.6 - (a.broken ? 1 : 0);
    if (s < bs) { bs = s; best = a; }
  }
  return best;
}

function strike(type, forced) {
  const p = G.player;
  if (p.dead || P.busy > 0.08 || p.anim.dodge > 0) return;
  const t = forced || choosePlayerTarget(type === 'heavy' ? 7 : 6.5);
  const dur = type === 'heavy' ? 0.62 : 0.34;
  P.busy = dur; P.side = -P.side;
  p.anim.atk = { t: 0, dur, type: type === 'heavy' ? 'heavy' : 'light', wind: 0.42, side: P.side };
  P.atk = { type, target: t, hit: false, at: dur * 0.42 };
  if (t) { P.lunge = { target: t, t: 0.18 }; p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); }
  snd.swing();
}

function resolveStrike() {
  const p = G.player, A = P.atk; A.hit = true;
  const heavy = A.type === 'heavy';
  const hits = [];
  if (A.target && !A.target.dead && p.dist(A.target) < 3.0 + A.target.radius) hits.push(A.target);
  if (heavy) for (const a of G.actors) { // heavy blows cleave everything in front
    if (a.team !== 'enemy' || a.dead || hits.includes(a) || p.dist(a) > 3) continue;
    const dx = a.pos.x - p.pos.x, dz = a.pos.z - p.pos.z, f = Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz;
    if (f > 0.3 * Math.hypot(dx, dz)) hits.push(a);
  }
  for (const t of hits) playerHit(t, A.type);
  if (G.siege && G.siege.phase === 'gate') {
    const F = world.forts[G.siege.fid];
    if (Math.hypot(F.gatePos.x - p.pos.x, F.gatePos.z - p.pos.z) < 6) { gateDamage(heavy ? 18 : 7); spark(F.gatePos.clone().setY(3), 0xffc080, 8); snd.gate(); }
  }
}

function playerHit(t, type, counterHit) {
  if (t.broken) { snd.hit(true); captainDies(t, 'kill'); return; }
  const heavy = type === 'heavy';
  let dmg = lightDmg() * (heavy ? 2.2 : 1) * (counterHit ? 1.35 : 1);
  if (t.has('ironhide') && !heavy) dmg *= 0.5;
  // captains raise their guard against light blows
  if (t.isCaptain && !heavy && !counterHit && t.stun <= 0 && !t.anim.atk && Math.random() < 0.22) {
    snd.clang(); spark(t.pos.clone().setY(t.pos.y + 1.6), 0xffffff, 6); t.anim.block = 0.3; setTimeout(() => { t.anim.block = 0; }, 300);
    floatText(t, 'GUARD', '#ddd'); return;
  }
  if (heavy) {
    const st = t.has('heavyweak') ? 1.3 : t.isCaptain ? 0.25 : 0.7;
    t.stun = Math.max(t.stun, st); if (t.anim.atk) { t.anim.atk = null; releaseToken(t); }
    if (t.has('heavyweak')) floatText(t, 'GUARD BROKEN', '#7ad08a');
  } else if (!t.isCaptain) {
    t.stun = Math.max(t.stun, 0.22); if (t.anim.atk) { t.anim.atk = null; releaseToken(t); }
  }
  addCombo(counterHit ? 2 : 1);
  damage(t, dmg, { src: G.player, melee: true, heavy });
  snd.hit(heavy); shake(heavy ? 0.25 : 0.1);
}

function addCombo(n) {
  P.combo += n; P.comboT = 2.6;
  P.might = Math.min(3, P.might + 0.09 * n * (1 + ps().up.might * 0.25));
}

function counter() {
  const p = G.player;
  if (p.dead || P.counterLock > 0) return;
  const now = [];
  let unblock = false;
  for (const a of G.actors) {
    if (a.team !== 'enemy' || a.dead || !a.anim.atk || a.target !== p) continue;
    const A = a.anim.atk; if (A.hit || A.type === 'throw') continue;
    if (p.dist(a) > 4.5) continue;
    if (A.t < A.dur * A.wind * 0.25) continue; // too early to read it
    if (A.unblock) { unblock = true; continue; }
    now.push(a);
  }
  if (!now.length) {
    P.block = 0.4; P.counterLock = unblock ? 0.2 : 0.45; p.anim.block = 0.4;
    if (unblock) floatText(p, 'DODGE THAT', '#ff6a4a');
    return;
  }
  for (const a of now) {
    a.anim.atk = null; releaseToken(a);
    a.stun = Math.max(a.stun, a.isCaptain ? 0.5 : 0.9);
    playerHit(a, 'light', true);
  }
  const t = now[0];
  p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
  p.anim.atk = { t: 0, dur: 0.3, type: 'light', wind: 0.3, side: (P.side = -P.side) };
  P.busy = 0.3; P.block = 0;
  snd.counter(); spark(t.pos.clone().setY(t.pos.y + 1.6), 0x9ff0ff, 12);
  if (now.length > 1) floatText(p, `COUNTER ×${now.length}`, '#9ff0e8');
  slow(0.4, 0.15);
}

function dodge() {
  const p = G.player;
  if (p.dead || p.anim.dodge > 0 || P.busy > 0.15) return;
  const d = inputDir();
  if (d.lengthSq() < 0.01) d.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
  P.dodgeDir.copy(d.normalize());
  p.anim.dodge = 1; P.invuln = 0.38; P.busy = 0.42; p.anim.atk = null; P.atk = null;
  p.yaw = Math.atan2(d.x, d.z);
  snd.dodge();
}

function fireSling() {
  const p = G.player;
  if (p.dead || P.sling < 1 || P.busy > 0.1) { if (P.sling < 1) floatText(p, 'NO SHOT', '#aaa'); return; }
  P.sling--; P.busy = 0.25;
  const t = (lockT && !lockT.dead && p.dist(lockT) < 40) ? lockT : bestRanged();
  const from = p.pos.clone().setY(p.pos.y + 1.6);
  let dir;
  if (t) { p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); dir = t.pos.clone().setY(t.pos.y + 1.4).sub(from).normalize(); }
  else { dir = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw)); p.yaw = Math.atan2(dir.x, dir.z); }
  p.anim.atk = { t: 0, dur: 0.3, type: 'throw', wind: 0.4 };
  projectiles.push(makeProj('sling', from, dir.multiplyScalar(48), p, t, 0));
  snd.sling();
}
function bestRanged() {
  const p = G.player, f = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  let best = null, bs = 1e9;
  for (const a of G.actors) {
    if (a.team !== 'enemy' || a.dead) continue;
    const d = p.dist(a); if (d > 40) continue;
    const dx = (a.pos.x - p.pos.x) / d, dz = (a.pos.z - p.pos.z) / d, dot = dx * f.x + dz * f.z;
    if (dot < 0.8) continue;
    const s = d * (2 - dot); if (s < bs) { bs = s; best = a; }
  }
  return best;
}

function throwFlare() {
  const p = G.player;
  if (p.dead || P.flareCd > 0 || P.busy > 0.1) return;
  P.flareCd = 11; P.busy = 0.3;
  const t = (lockT && !lockT.dead && p.dist(lockT) < 30) ? lockT : bestRanged();
  const land = t ? t.pos.clone() : p.pos.clone().add(new THREE.Vector3(-Math.sin(camYaw) * 11, 0, -Math.cos(camYaw) * 11));
  land.y = heightAt(land.x, land.z);
  const from = p.pos.clone().setY(p.pos.y + 1.8);
  const T = 0.75, v = land.clone().sub(from).divideScalar(T); v.y += 0.5 * 22 * T;
  p.yaw = Math.atan2(land.x - p.pos.x, land.z - p.pos.z);
  p.anim.atk = { t: 0, dur: 0.35, type: 'throw', wind: 0.4 };
  projectiles.push(makeProj('flare', from, v, p, null, T));
  snd.swing();
}

function pulse() {
  const p = G.player;
  if (p.dead || P.pulseCd > 0) return;
  P.pulseCd = 15; p.anim.cast = 0.5; setTimeout(() => { if (G.player) G.player.anim.cast = 0; }, 450);
  ringFx(p.pos, 0x9ff0e8, 8);
  snd.pulse(); shake(0.2);
  for (const a of G.actors) {
    if (a.team !== 'enemy' || a.dead || p.dist(a) > 8) continue;
    if (a.has('pulseward')) { floatText(a, 'WARDED', '#c89cff'); continue; }
    let st = a.isCaptain ? 1.6 : 3.2;
    if (a.has('pulseweak')) { st *= 3; floatText(a, 'GLASS-SICK', '#7ad08a'); }
    a.stun = Math.max(a.stun, st); if (a.anim.atk) { a.anim.atk = null; releaseToken(a); }
  }
  for (const pr of projectiles) if (pr.owner?.team === 'enemy' && pr.pos.distanceTo(p.pos) < 9) pr.life = 0;
}

function execute() {
  const p = G.player;
  if (p.dead || P.busy > 0.1) return;
  if (P.might < 1) { floatText(p, 'NEED MIGHT', '#9ff0e8'); return; }
  let t = null;
  const near = G.actors.filter(a => a.team === 'enemy' && !a.dead && p.dist(a) < 3.6).sort((a, b) => (b.broken - a.broken) || (p.dist(a) - p.dist(b)));
  if (lockT && !lockT.dead && p.dist(lockT) < 3.8) t = lockT; else t = near[0];
  if (!t) { floatText(p, 'TOO FAR', '#aaa'); return; }
  if (t.has('executeproof')) { floatText(t, 'IMMUNE TO EXECUTION', '#ff8a6a'); revealIfUnknown(t, 'executeproof'); return; }
  P.might -= 1; P.busy = 0.7;
  p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
  p.anim.atk = { t: 0, dur: 0.7, type: 'heavy', wind: 0.55 };
  slow(0.6, 0.25); shake(0.4); snd.execute();
  setTimeout(() => {
    if (t.dead || t.removed) return;
    spark(t.pos.clone().setY(t.pos.y + 1.4), 0xff6a3a, 24);
    if (!t.isCaptain) { t.hp = 0; die(t, 'execute'); return; }
    if (t.broken || t.has('executeweak')) { if (t.has('executeweak')) revealIfUnknown(t, 'executeweak'); captainDies(t, 'execute'); return; }
    damage(t, t.maxHp * 0.38, { src: p, execute: true });
    t.stun = Math.max(t.stun, 1.3);
  }, 380);
}

function revealIfUnknown(a, k) {
  if (a.cap && !a.cap.known.includes(k) && a.cap.traits.includes(k)) { a.cap.known.push(k); N.save(); feed(`Learned: ${a.cap.name} — ${TRAITS[k].name}.`, 'intel'); }
}

// binding: seize a broken soldier by the collar and sing over the Viceroy's note
function bindCandidate() {
  const p = G.player; let best = null, bd = 3.4;
  for (const a of G.actors) {
    if (a.team !== 'enemy' || a.dead) continue;
    const d = p.dist(a); if (d > bd) continue;
    const ok = a.isCaptain ? a.broken : (a.stun > 0 || a.hp < a.maxHp * 0.4);
    if (ok) { best = a; bd = d; }
  }
  return best;
}
function bindStart() {
  const t = bindCandidate(); if (!t) return false;
  if (t.has('unbreakable')) { floatText(t, 'CANNOT BE BOUND', '#ff8a6a'); revealIfUnknown(t, 'unbreakable'); return true; }
  P.bind = { target: t, t: 0, need: t.isCaptain ? 1.1 : 0.55 };
  t.stun = Math.max(t.stun, P.bind.need + 0.3);
  return true;
}
function completeBind(t) {
  const p = G.player;
  snd.bind(); ringFx(t.pos, 0x5aa8e8, 3); spark(t.pos.clone().setY(t.pos.y + 1.8), 0x7fd8ff, 20);
  p.anim.cast = 0.4; setTimeout(() => { if (G.player) G.player.anim.cast = 0; }, 400);
  if (t.isCaptain) {
    t.broken = false; t.anim.kneel = 0; t.hp = t.maxHp * 0.6;
    const ev = N.captainDefeated(t.cap, 'bind', placeName(t.pos));
    t.setAlly(); t.flags.noFlee = true;
    say(t, pick(TAUNTS.bound), 'ally');
    ev.forEach(e => feed(e, 'good'));
    gainXP(40 + t.cap.level * 6); gainShards(4 + Math.floor(t.cap.level / 2));
    if (!N.s.flags.firstBind) { N.s.flags.firstBind = true; N.save(); setTimeout(() => imre(IMRE.bindFirst, 8), 1500); feed('Codex: Binding', 'intel'); }
    else if (Math.random() < 0.35) setTimeout(() => imre(pick(IMRE.bindAgain)), 1200);
    if (lockT === t) lockT = null;
    if (G.siege && t.kind === 'overlord') siegeWon(t);
  } else {
    t.setAlly(); t.hp = t.maxHp; t.stun = 0;
    gainXP(6);
    if (t.flags.informant) {
      const c = N.intelTarget();
      if (c) { N.revealAll(c); feed(`Informant: everything about ${N.full(c)} (${fortName(c.fort)}).`, 'intel'); floatText(t, 'INTEL', '#ffd75a'); }
      t.flags.informant = false;
    } else floatText(t, 'BOUND', '#7fd8ff');
  }
}

function interact() {
  const it = currentInteract(); if (!it) return;
  it.go();
}
function currentInteract() {
  const p = G.player; if (!p || p.dead) return null;
  // echo shards
  for (let i = 0; i < world.echoSpots.length; i++) {
    if (N.s.echoesTaken.includes(i)) continue;
    const e = world.echoSpots[i];
    if (Math.hypot(e.x - p.pos.x, e.z - p.pos.z) < 3) return { label: 'Read the echo', go: () => takeEcho(i) };
  }
  // the war table at camp
  if (Math.hypot(CAMP.x - p.pos.x, CAMP.z - 4 - p.pos.z) < 5) return { label: 'War Table', go: openWarTable };
  // the gates of an enemy fortress
  if (!G.siege) for (const f of FORTRESSES) {
    const F = world.forts[f.id], st = N.fort(f.id);
    if (st.owner !== 'enemy') continue;
    if (Math.hypot(F.gatePos.x - p.pos.x, F.gatePos.z - p.pos.z) < 16) {
      if (st.locked) return { label: `${f.name} is sealed. Take the other three fortresses first.`, go: () => { } };
      return { label: `Begin the siege of ${f.name}`, go: () => confirmSiege(f.id) };
    }
  }
  return null;
}

// ================================================================ fighters and damage
function spawnActor(opts) { const a = new Actor(G, opts); G.actors.push(a); return a; }
function captainActor(c, pos, extra = {}) {
  const kind = c.rank === 'overlord' ? 'overlord' : 'captain';
  const a = spawnActor({ team: c.side === 'ally' ? 'ally' : 'enemy', kind, cap: c, pos, hp: N.hp(c), dmg: N.dmg(c), speed: 5.6, weapon: c.tribe === 'ironvow' && c.look.helm === 1 ? 'pike' : 'blade', ...extra });
  a.introduced = c.side === 'ally';
  return a;
}
function gruntActor(tribe, tier, pos, extra = {}) {
  const archer = extra.archer;
  return spawnActor({ team: 'enemy', kind: archer ? 'archer' : 'grunt', tribe, pos, hp: Math.round((archer ? 30 : 40) + tier * 14 + ps().level * 2.5), dmg: 6 + tier * 2.6 + ps().level * 0.6, ...extra });
}

function pickTarget(a) {
  const p = G.player;
  let best = null, bs = 1e9;
  if (a.team === 'enemy') {
    const R = a.aggro ? 32 : 15;
    const cands = [p, ...G.actors.filter(x => x.team === 'ally')];
    for (const h of cands) {
      if (!h || h.dead || h.removed) continue;
      const d = a.dist(h); if (d > R) continue;
      const s = d * (h === p ? 0.7 : 1);
      if (s < bs) { bs = s; best = h; }
    }
    if (best && !a.aggro) alertGroup(a);
  } else {
    for (const e of G.actors) {
      if (e.team !== 'enemy' || e.dead || e.removed) continue;
      const d = a.dist(e), dp = p.dist(e); if (d > 30 || dp > 34) continue;
      const s = d + dp * 0.5 + (e.broken ? 50 : 0);
      if (s < bs) { bs = s; best = e; }
    }
  }
  return best;
}
function alertGroup(a) {
  a.aggro = true;
  if (a.station) for (const b of a.station.actors) b.aggro = true;
}
function attackToken(a, t) {
  if (t !== G.player) return true;
  for (const [id, v] of tokens) if (v.exp < G.time) tokens.delete(id);
  if (tokens.has(a.id)) return true;
  if (tokens.size < 2) { tokens.set(a.id, { exp: G.time + 3.5 }); return true; }
  return false;
}
function releaseToken(a) { tokens.delete(a.id); }
let lastWarn = 0;
function onWindup(a) {
  if (a.target === G.player && G.time - lastWarn > 0.25 && a.dist(G.player) < 12) { snd.warn(); lastWarn = G.time; }
}
function allyIdle(a, dt) {
  const S = G.siege;
  if (!S || S.phase !== 'gate') return false;
  const F = world.forts[S.fid];
  const d = Math.hypot(F.gatePos.x - a.pos.x, F.gatePos.z - a.pos.z);
  if (d > 4) { a.moveToward(F.gatePos.x, F.gatePos.z, a.speed, dt); a.yaw = Math.atan2(a.vel.x, a.vel.z); }
  else {
    a.yaw = Math.atan2(F.gatePos.x - a.pos.x, F.gatePos.z - a.pos.z);
    a.attackCd -= dt;
    if (a.attackCd <= 0) { a.anim.atk = { t: 0, dur: 0.8, type: 'overhead', wind: 0.55, hit: true }; a.attackCd = 1.4; gateDamage(a.isCaptain ? 4 : 2); }
  }
  return true;
}

function meleeHit(a, A) {
  const t = a.target; if (!t || t.dead) return;
  const reach = (a.weapon === 'pike' ? 3.3 : 2.7) + t.radius;
  const d = a.dist(t); if (d > reach) return;
  let dmg = a.dmg * (A.type === 'overhead' ? 1.6 : 1);
  if (a.has('berserk') && a.hp < a.maxHp * 0.5) dmg *= 1.35;
  if (t === G.player) {
    if (P.invuln > 0) { if (a.dist(t) < 3) floatText(t, 'EVADED', '#9ff0e8'); return; }
    if (P.block > 0 && !A.unblock) { snd.clang(); spark(t.pos.clone().setY(t.pos.y + 1.5), 0xffffff, 6); hurtPlayer(dmg * 0.15, a, true); return; }
    hurtPlayer(dmg, a);
  } else {
    damage(t, dmg * (t.team === 'ally' ? 0.55 : 1), { src: a, melee: true });
    snd.hit(false);
  }
}

function hurtPlayer(dmg, src, chip) {
  const p = G.player; if (p.dead) return;
  p.hp -= dmg; P.regenT = 5;
  if (!chip) {
    p.anim.hurt = 0.3; P.combo = 0; P.comboT = 0; snd.hurt(); shake(0.3);
    $('damageFlash').style.opacity = 1; setTimeout(() => $('damageFlash').style.opacity = 0, 140);
    if (P.atk && !P.atk.hit) { P.atk = null; p.anim.atk = null; P.busy = 0.25; }
    P.bind = null;
  }
  if (p.hp <= 0) { p.hp = 0; playerDeath(src); }
}

function damage(t, amount, o = {}) {
  if (t.dead || t.removed) return;
  if (t === G.player) { hurtPlayer(amount, o.src); return; }
  t.hp -= amount; t.lastHurt = G.time;
  if (!o.quiet) { t.anim.hurt = 0.25; spark(t.pos.clone().setY(t.pos.y + 1.4), t.team === 'enemy' ? 0xff6a3a : 0x7fd8ff, 6); }
  if (o.src && o.src.team !== t.team && !t.target) t.target = o.src;
  if (t.team === 'enemy') alertGroup(t);
  if (t.has('ambusher') && !t.flags.ambushed && t.hp < t.maxHp * 0.6 && t.team === 'enemy') {
    t.flags.ambushed = true; revealIfUnknown(t, 'ambusher');
    for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; const g = gruntActor(t.tribe, tierOf(t.cap.fort), t.pos.clone().add(new THREE.Vector3(Math.cos(a) * 14, 0, Math.sin(a) * 14)), { aggro: true, home: t.pos }); g.target = G.player; }
    feed(`${t.cap.name}'s retinue joins the fight!`, 'bad');
  }
  if (t.hp > 0) return;
  t.hp = 0;
  if (t.isCaptain && t.team === 'enemy') {
    if (o.execute) return captainDies(t, 'execute');
    if (o.fire) return captainDies(t, 'fire');
    if (!t.broken) breakCaptain(t);
    return;
  }
  if (t.isCaptain && t.team === 'ally') { // your captains withdraw rather than die
    t.dead = true; feed(`${t.cap.name} is badly hurt and withdraws from the fight.`, 'bad');
    setTimeout(() => t.remove(), 1500);
    return;
  }
  die(t, o.fire ? 'fire' : 'kill');
}

function breakCaptain(t) {
  t.broken = true; t.brokenT = 8; t.hp = 1; t.stun = 0; t.anim.atk = null; releaseToken(t); t.burn = 0;
  say(t, pick(TAUNTS.fear));
  floatText(t, 'BROKEN', '#ffd75a');
  if (!N.s.flags.tipBroken) { N.s.flags.tipBroken = true; imre(TOUCH ? 'They are broken. Hold BIND to make them yours, or strike to finish them.' : 'They are broken. Hold [E] to Bind them to Vel, or strike to finish them.', 7); }
}

function die(t, how) {
  t.dead = true; t.anim.atk = null; releaseToken(t); t.vel.set(0, 0, 0);
  if (lockT === t) lockT = null;
  if (t.team === 'enemy') { gainXP(8); if (Math.random() < 0.35) gainShards(1); }
}

function captainDies(t, how) {
  const c = t.cap;
  t.dead = true; t.broken = false; t.anim.kneel = 0; t.anim.atk = null; releaseToken(t);
  if (lockT === t) lockT = null;
  const ev = N.captainDefeated(c, how, placeName(t.pos));
  const xp = (40 + c.level * 7) * (c.rank === 'warlord' ? 1.5 : c.rank === 'overlord' ? 3 : 1);
  gainXP(Math.round(xp)); gainShards(5 + Math.floor(c.level / 2));
  if (how === 'execute') feed(`${N.full(c)} executed.`, 'good');
  ev.forEach(e => feed(e, e.includes('is dead') ? 'good' : ''));
  if (G.siege && t.kind === 'overlord') siegeWon(null);
}

function captainFled(a) {
  N.captainDefeated(a.cap, 'fled', placeName(a.pos));
  feed(`${N.full(a.cap)} fled. They will remember this.`, 'bad');
  revealIfUnknown(a, 'coward');
  if (lockT === a) lockT = null;
  a.remove();
}

function playerDeath(src) {
  const p = G.player; p.dead = true; p.anim.dead = 0.01; P.atk = null;
  let killer = null;
  if (src && src.cap && src.team === 'enemy') killer = src.cap;
  else if (src && src.team === 'enemy') killer = { grunt: true, tribe: src.tribe, fort: src.station ? src.station.fort : (G.siege ? G.siege.fid : null) };
  const place = placeName(p.pos);
  const siegeLost = G.siege ? G.siege.fid : null;
  slow(1.6, 0.25);
  setTimeout(() => {
    const ev = N.playerDied(killer, place);
    if (siegeLost) endSiege(false);
    showDeath(killer, ev, siegeLost);
  }, 1500);
}

function gainXP(n) {
  const up = N.gainXP(n);
  if (up) { snd.level(); feed(`Level ${ps().level}. You are harder to kill.`, 'good'); G.player.maxHp = maxHp(); G.player.hp = G.player.maxHp; }
}
function gainShards(n) { ps().shards += n; }

// ================================================================ projectiles and effects
const projGeo = { sling: new THREE.SphereGeometry(0.14, 8, 6), bolt: new THREE.SphereGeometry(0.2, 8, 6), flare: new THREE.SphereGeometry(0.25, 8, 6) };
const projMat = { sling: new THREE.MeshBasicMaterial({ color: 0x9ff0ff }), bolt: new THREE.MeshBasicMaterial({ color: 0xffd060 }), flare: new THREE.MeshBasicMaterial({ color: 0xff7a2a }) };
function makeProj(kind, from, vel, owner, target, T) {
  const m = new THREE.Mesh(projGeo[kind], projMat[kind]); m.position.copy(from); scene.add(m);
  return { kind, mesh: m, pos: from.clone(), vel, owner, target, life: kind === 'flare' ? T : 2.2, dmg: owner && owner.dmg ? owner.dmg : 12 };
}
function throwBolt(a, t) {
  if (!t) return;
  const from = (a.pos ? a.pos.clone() : a.clone()).setY((a.pos ? a.pos.y : a.y) + 1.6);
  const aim = t.pos.clone().setY(t.pos.y + 1.2).add(t.vel.clone().multiplyScalar(0.4));
  const v = aim.sub(from).normalize().multiplyScalar(24);
  const pr = makeProj('bolt', from, v, a, t, 0); pr.dmg = a.dmg || 14; pr.life = 2.4; pr.noWall = !a.team;
  projectiles.push(pr);
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    if (pr.kind === 'flare') pr.vel.y -= 22 * dt;
    if (pr.kind === 'sling' && pr.target && !pr.target.dead) { // a little homing
      const want = pr.target.pos.clone().setY(pr.target.pos.y + 1.3).sub(pr.pos).normalize().multiplyScalar(48);
      pr.vel.lerp(want, Math.min(1, dt * 6));
    }
    pr.pos.addScaledVector(pr.vel, dt); pr.mesh.position.copy(pr.pos); pr.life -= dt;
    let done = pr.life <= 0 || pr.pos.y < heightAt(pr.pos.x, pr.pos.z) - 0.2;
    if (pr.kind === 'flare' && done) { flareBurst(pr.pos); }
    else if (pr.kind === 'sling') {
      for (const a of G.actors) {
        if (a.team !== 'enemy' || a.dead) continue;
        if (Math.hypot(a.pos.x - pr.pos.x, a.pos.z - pr.pos.z) < a.radius + 0.5 && Math.abs(a.pos.y + 1.2 - pr.pos.y) < 1.4) { slingHit(a, pr); done = true; break; }
      }
      if (!done && world.col.blocked(pr.pos.clone().addScaledVector(pr.vel, -dt), pr.pos)) done = true;
    } else if (pr.kind === 'bolt') {
      const hostile = [G.player, ...G.actors.filter(x => x.team === 'ally')];
      for (const h of hostile) {
        if (!h || h.dead) continue;
        if (Math.hypot(h.pos.x - pr.pos.x, h.pos.z - pr.pos.z) < h.radius + 0.45 && Math.abs(h.pos.y + 1.2 - pr.pos.y) < 1.3) {
          if (h === G.player) { if (P.invuln > 0) continue; if (P.block > 0) { snd.clang(); done = true; break; } hurtPlayer(pr.dmg, pr.owner); }
          else damage(h, pr.dmg * 0.6, { src: pr.owner });
          done = true; break;
        }
      }
      if (!done && !pr.noWall && world.col.blocked(pr.pos.clone().addScaledVector(pr.vel, -dt), pr.pos)) done = true;
    }
    if (done) { scene.remove(pr.mesh); projectiles.splice(i, 1); }
  }
}
function slingHit(a, pr) {
  // a veil turns aside shots from the front
  if (a.has('veil')) {
    const dx = pr.pos.x - a.pos.x, dz = pr.pos.z - a.pos.z, f = (Math.sin(a.yaw) * dx + Math.cos(a.yaw) * dz) / (Math.hypot(dx, dz) || 1);
    if (f > 0.35) { floatText(a, 'VEILED', '#9fd0ff'); revealIfUnknown(a, 'veil'); spark(pr.pos, 0x9fd0ff, 8); snd.clang(); return; }
  }
  let dmg = 16 + ps().level * 2.2 + ps().up.dmg * 3;
  if (a.has('slingweak')) { dmg *= 3; floatText(a, 'EXPOSED', '#7ad08a'); revealIfUnknown(a, 'slingweak'); }
  if (!a.isCaptain) { a.stun = Math.max(a.stun, 1.4); if (a.anim.atk) { a.anim.atk = null; releaseToken(a); } }
  damage(a, dmg, { src: G.player });
  addCombo(1); snd.hit(false);
}
function flareBurst(pos) {
  snd.boom(); shake(0.35);
  const fx = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.8, depthWrite: false }));
  fx.position.copy(pos); scene.add(fx);
  particles.push({ mesh: fx, life: 0.5, max: 0.5, grow: 9 });
  spark(pos.clone().setY(pos.y + 0.5), 0xffa040, 26);
  for (const a of G.actors) {
    if (a.team !== 'enemy' || a.dead) continue;
    if (Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z) > 5) continue;
    if (a.has('fireproof')) { floatText(a, 'FIREPROOF', '#ff8a6a'); revealIfUnknown(a, 'fireproof'); continue; }
    const weak = a.has('fireweak');
    if (weak) { a.stun = Math.max(a.stun, 2); floatText(a, 'TERRIFIED', '#7ad08a'); revealIfUnknown(a, 'fireweak'); }
    a.burn = 4.5; a.burnDps = (8 + ps().level * 1.4) * (weak ? 2 : 1); a.burnSrc = G.player;
    damage(a, 18 * (weak ? 2 : 1), { src: G.player, fire: true });
  }
}
const sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
function spark(pos, color, n) {
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < (LOW ? Math.ceil(n / 2) : n); i++) {
    if (particles.length > 160) break;
    const m = new THREE.Mesh(sparkGeo, mat); m.position.copy(pos); scene.add(m);
    particles.push({ mesh: m, vel: new THREE.Vector3(rnd(-4, 4), rnd(1, 6), rnd(-4, 4)), life: rnd(0.25, 0.55), max: 0.5, g: 14 });
  }
}
function ringFx(pos, color, r) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.copy(pos).setY(pos.y + 0.3); scene.add(m);
  particles.push({ mesh: m, life: 0.6, max: 0.6, grow: r * 1.6 });
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i]; q.life -= dt;
    if (q.vel) { q.vel.y -= q.g * dt; q.mesh.position.addScaledVector(q.vel, dt); }
    if (q.grow) { const s = 1 + (1 - q.life / q.max) * q.grow; q.mesh.scale.setScalar(s); q.mesh.material.opacity = Math.max(0, q.life / q.max) * 0.8; }
    if (q.life <= 0) { scene.remove(q.mesh); if (q.grow) { q.mesh.geometry.dispose(); q.mesh.material.dispose(); } particles.splice(i, 1); }
  }
}
function shake(a) { shakeT = Math.max(shakeT, a); }
function slow(dur, scale) { slowT = dur; timeScale = scale; }

// ================================================================ the field: stations, ambushes, echoes
function initStations() {
  stationState = world.stations.map(st => Object.assign(st, { active: false, actors: [], captainId: null, clearedUntil: 0 }));
  assignStations();
}
function assignStations() {
  for (const f of FORTRESSES) {
    const sts = stationState.filter(s => s.fort === f.id && !s.active).sort((a, b) => Math.hypot(a.pos.x - CAMP.x, a.pos.z - CAMP.z) - Math.hypot(b.pos.x - CAMP.x, b.pos.z - CAMP.z));
    const F = N.fort(f.id);
    sts.forEach(s => s.captainId = null);
    if (F.owner !== 'enemy' || F.locked) continue;
    const caps = N.fieldCaptains().filter(c => c.fort === f.id);
    // the hunted and your nemeses always take the field; otherwise the weakest camp closest to Vel's camp
    caps.sort((a, b) => (b.id === N.s.targetId) - (a.id === N.s.targetId) || (b.mem.killedPlayer - a.mem.killedPlayer) || (a.level - b.level));
    const busy = new Set(G.actors.filter(a => a.cap && !a.removed).map(a => a.cap.id));
    let i = 0;
    for (const c of caps) { if (busy.has(c.id)) continue; if (i >= sts.length) break; sts[i++].captainId = c.id; }
  }
}
function updateStations() {
  const p = G.player;
  for (const st of stationState) {
    const d = Math.hypot(st.pos.x - p.pos.x, st.pos.z - p.pos.z);
    const F = N.fort(st.fort);
    if (!st.active) {
      if (d < 95 && G.time > st.clearedUntil && F.owner === 'enemy' && !F.locked && !(G.siege && G.siege.fid === st.fort)) spawnStation(st);
    } else {
      const live = st.actors.filter(a => !a.dead && !a.removed && a.team === 'enemy');
      if (!live.length) { st.active = false; st.clearedUntil = G.time + 150; st.actors = []; assignStations(); continue; }
      if (d > 150 && !live.some(a => a.target === p)) { live.forEach(a => a.remove()); st.active = false; st.actors = []; }
    }
  }
}
function spawnStation(st) {
  st.active = true; st.actors = [];
  const tier = tierOf(st.fort), tribe = FORTRESSES[tier].tribe;
  const c = st.captainId && N.get(st.captainId);
  const around = (r) => { const a = Math.random() * Math.PI * 2; return st.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); };
  if (c && c.alive && c.side === 'enemy' && c.fort === st.fort && !G.actors.some(a => a.cap === c && !a.removed)) {
    st.actors.push(captainActor(c, st.pos.clone(), { home: st.pos, leash: 45, station: st }));
  }
  const n = 3 + Math.min(2, tier) + (Math.random() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) st.actors.push(gruntActor(i % 3 === 2 && Math.random() < 0.6 ? pick(Object.keys(TRIBES)) : tribe, tier, around(rnd(3, 8)), { home: st.pos, leash: 45, station: st, archer: i === n - 1 && Math.random() < 0.7 }));
  if (Math.random() < 0.4) { const g = st.actors.find(a => a.kind === 'grunt'); if (g) g.flags.informant = true; }
}
function updateAmbush(dt) {
  if (G.siege) return;
  ambushT -= dt; if (ambushT > 0) return;
  ambushT = rnd(80, 150);
  const p = G.player;
  if (Math.hypot(p.pos.x - CAMP.x, p.pos.z - CAMP.z) < 45) return;
  if (G.actors.some(a => a.team === 'enemy' && !a.dead && a.target === p)) return;
  const spawned = new Set(G.actors.filter(a => a.cap && !a.removed).map(a => a.cap.id));
  const cands = N.fieldCaptains().filter(c => !spawned.has(c.id) && (c.traits.includes('hunter') || c.mem.killedPlayer || c.mem.fled || c.surviveHidden));
  if (!cands.length || Math.random() < 0.35) return;
  const c = pick(cands);
  const back = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw)).multiplyScalar(24).add(p.pos);
  world.col.resolve(back, 1);
  const a = captainActor(c, back, { aggro: true, home: back, leash: 80 }); a.target = p;
  for (let i = 0; i < 3; i++) { const g = gruntActor(c.tribe, tierOf(c.fort), back.clone().add(new THREE.Vector3(rnd(-5, 5), 0, rnd(-5, 5))), { aggro: true, home: back, leash: 80 }); g.target = p; }
  feed(`AMBUSH — ${N.full(c)} has found you.`, 'bad'); snd.horn();
  if (c.traits.includes('hunter')) revealIfUnknown(a, 'hunter');
}

function buildEchoes() {
  const geo = new THREE.OctahedronGeometry(0.45, 0), mat = new THREE.MeshStandardMaterial({ color: 0x9ff0e8, emissive: 0x3ad0c0, emissiveIntensity: 1.6, roughness: 0.1 });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x6fe0d6, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending });
  const beamGeo = new THREE.CylinderGeometry(0.1, 0.3, 26, 8, 1, true);
  world.echoSpots.forEach((p, i) => {
    const g = new THREE.Group(); g.position.copy(p);
    const m = new THREE.Mesh(geo, mat); m.position.y = 1.1; g.add(m);
    const b = new THREE.Mesh(beamGeo, beamMat); b.position.y = 13; g.add(b);
    scene.add(g); echoMeshes[i] = g;
  });
}
function refreshEchoes() { echoMeshes.forEach((g, i) => g.visible = !N.s.echoesTaken.includes(i)); }
function takeEcho(i) {
  N.s.echoesTaken.push(i);
  N.s.flags.echoes = (N.s.flags.echoes || 0) + 1;
  N.s.flags.firstEcho = true; if (N.s.flags.echoes >= 3) N.s.flags.echo3 = true;
  if (N.s.echoesTaken.length >= world.echoSpots.length) N.s.echoesTaken = [];
  refreshEchoes(); snd.echo();
  ringFx(world.echoSpots[i], 0x6fe0d6, 3);
  const c = N.intelTarget();
  if (c) {
    const k = N.revealTrait(c);
    if (k) feed(`Intel: ${N.full(c)} — ${TRAITS[k].kind === 'weak' ? 'WEAKNESS' : 'STRENGTH'}: ${TRAITS[k].name}.`, 'intel');
  } else feed('The echo holds nothing you do not already know.', 'intel');
  gainXP(10);
  imre(ECHO_LINES[N.s.flags.echoes % ECHO_LINES.length], 7, 'An echo');
  N.save();
}

// ================================================================ sieges
function confirmSiege(fid) {
  const f = FORTRESSES.find(x => x.id === fid);
  const defs = N.activeDefences(fid), force = N.siegeForce(), spies = N.spiesIn(fid), ol = N.get(N.fort(fid).overlord);
  dialog(`<h2 class="cz">Siege of ${esc(f.name)}</h2>
    <p>${esc(f.blurb)}</p>
    <p><b>Overlord:</b> ${ol ? esc(N.full(ol)) + ` (level ${ol.level})` : 'none'}${ol && ol.role === 'spy' ? ' — <span style="color:var(--vel)">your spy</span>' : ''}</p>
    <p><b>Defences:</b> ${defs.length ? defs.map(d => `${esc(DEFENCES[d.key].name)} <span style="color:var(--dim)">(${esc(d.warlord.name)})</span>`).join(', ') : 'none — the warlords who held them are gone'}</p>
    <p><b>Your captains:</b> ${force.length ? force.map(c => esc(c.name) + ' ' + c.level).join(', ') : 'none. Bind captains in the field to bring an army.'} ${spies.length ? `<br><b>Spies inside:</b> ${spies.map(c => esc(c.name)).join(', ')}` : ''}</p>
    <p style="color:var(--dim)">Break the gate, take the three capture points, then defeat the Overlord. Dying or leaving ends the siege.</p>
    <div class="btns"><button class="pri" id="dGo">Sound the horn</button><button id="dNo">Not yet</button></div>`);
  $('dGo').onclick = () => { closeScreens(); startSiege(fid); };
  $('dNo').onclick = closeScreens;
}

function startSiege(fid) {
  const F = world.forts[fid], st = N.fort(fid), tier = tierOf(fid), tribe = FORTRESSES[tier].tribe;
  // clear the field nearby
  for (const s of stationState) if (s.fort === fid && s.active) { s.actors.forEach(a => a.remove()); s.active = false; s.actors = []; }
  const defs = N.activeDefences(fid).map(d => d.key);
  const S = G.siege = { fid, phase: 'gate', gateMax: defs.includes('gate') ? 200 : 100, defs, t: 0, gunT: 4, points: F.points, overlord: null };
  S.gateHp = S.gateMax;
  for (const p of F.points) { p.owner = 'enemy'; p.progress = 0; p.flag.material.color.setHex(TRIBES[tribe].color); }
  world.closeGate(fid);
  const p = G.player;
  const outside = F.gatePos.clone().addScaledVector(F.gateDir, 16);
  // your army
  const present = new Set(G.actors.filter(a => a.cap && !a.removed && !a.dead).map(a => a.cap.id));
  N.siegeForce().forEach((c, i) => { if (present.has(c.id)) return; const a = captainActor(c, p.pos.clone().add(new THREE.Vector3(rnd(-5, 5), 0, rnd(-5, 5)))); a.siege = true; for (let k = 0; k < 2; k++) militia(p.pos); });
  for (let i = 0; i < 5; i++) militia(p.pos);
  // gate guards
  const guards = [];
  for (let i = 0; i < 5 + tier; i++) guards.push(gruntActor(tribe, tier, outside.clone().add(new THREE.Vector3(rnd(-7, 7), 0, rnd(-7, 7))), { aggro: true, home: outside, leash: 60 }));
  for (let i = 0; i < 2; i++) guards.push(gruntActor(tribe, tier, outside.clone().add(new THREE.Vector3(rnd(-8, 8), 0, rnd(-8, 8))), { aggro: true, home: outside, leash: 60, archer: true }));
  const caps = st.captains.map(id => N.get(id)).filter(c => c && c.alive);
  caps.slice(0, 2).forEach(c => { if (c.role === 'spy') return; captainActor(c, outside.clone().add(new THREE.Vector3(rnd(-4, 4), 0, rnd(-4, 4))), { aggro: true, home: outside, leash: 60 }); });
  // the capture points, each held by a warlord
  F.points.forEach((pt, i) => {
    const wid = st.warlords[i], w = wid && N.get(wid);
    if (w && w.alive) {
      const a = captainActor(w, pt.pos.clone(), { home: pt.pos, leash: 30, point: i });
      if (w.role === 'spy') { a.setAlly(); a.introduced = true; }
    }
    const n = 3 + (defs.includes('guard') ? 2 : 0);
    for (let k = 0; k < n; k++) gruntActor(tribe, tier, pt.pos.clone().add(new THREE.Vector3(rnd(-5, 5), 0, rnd(-5, 5))), { home: pt.pos, leash: 30, point: i, archer: k === 0 });
    if (defs.includes('mines')) for (let k = 0; k < 4; k++) {
      const a = Math.random() * 6.28, r = rnd(6.5, 11), mp = pt.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.15, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a24, emissive: 0xff3a1a, emissiveIntensity: 0.6 }));
      m.position.copy(mp).setY(0.08); scene.add(m); mines.push(m);
    }
  });
  // spies who are plain captains come out swinging for you
  for (const c of caps) if (c.role === 'spy') { const a = captainActor(c, outside.clone()); a.setAlly(); a.introduced = true; feed(`${c.name} drops the Viceroy's colours and fights for Vel!`, 'good'); }
  snd.horn(); feed(`The siege of ${fortName(fid)} begins.`, 'bad');
  imre('Break the gate. Your soldiers will help if you keep them alive.', 5);
  if (defs.includes('guns')) feed('Stormguns on the towers. Keep moving.', 'bad');
}
function militia(at) {
  const a = spawnActor({ team: 'ally', kind: 'grunt', tribe: pick(['saltborn', 'saltborn', 'cinderkin']), pos: at.clone().add(new THREE.Vector3(rnd(-6, 6), 0, rnd(-6, 6))), hp: 60 + ps().level * 6, dmg: 7 + ps().level });
  a.setAlly(); a.siege = true; return a;
}
function gateDamage(n) {
  const S = G.siege; if (!S || S.phase !== 'gate') return;
  S.gateHp -= n;
  const F = world.forts[S.fid];
  F.gateMesh.position.y = (9 - 1) / 2 - (1 - S.gateHp / S.gateMax) * 1.2;
  if (S.gateHp <= 0) {
    world.openGate(S.fid); S.phase = 'points'; snd.boom(); shake(0.6);
    spark(F.gatePos.clone().setY(3), 0xffa040, 40);
    feed('The gate is down! Take the capture points.', 'good');
    for (const a of G.actors) if (a.team === 'enemy') a.aggro = true;
  }
}
function updateSiege(dt) {
  const S = G.siege; if (!S) return;
  const F = world.forts[S.fid], p = G.player;
  S.t += dt;
  const dFort = Math.hypot(F.center.x - p.pos.x, F.center.z - p.pos.z);
  if (dFort > 130) { feed('You left the field. The siege is abandoned.', 'bad'); endSiege(false); N.worldTurn(1).forEach(e => feed(e)); return; }
  // stormguns fire from the towers
  if (S.defs.includes('guns') && dFort < 90 && S.phase !== 'done') {
    S.gunT -= dt;
    if (S.gunT <= 0) { S.gunT = 2.8; const top = pick(F.towerTops); throwBolt({ pos: top.clone().setY(top.y - 1.6), dmg: 9 + tierOf(S.fid) * 3 }, p); }
  }
  // glassmines
  for (let i = mines.length - 1; i >= 0; i--) {
    const m = mines[i];
    if (Math.hypot(m.position.x - p.pos.x, m.position.z - p.pos.z) < 1.8 && P.invuln <= 0) {
      scene.remove(m); mines.splice(i, 1); flareFx(m.position); hurtPlayer(26 + tierOf(S.fid) * 6, null); feed('Glassmine!', 'bad');
    }
  }
  if (S.phase === 'points') {
    let owned = 0;
    for (const pt of S.points) {
      if (pt.owner === 'player') { owned++; continue; }
      const dp = Math.hypot(pt.pos.x - p.pos.x, pt.pos.z - p.pos.z);
      const contested = G.actors.some(a => a.team === 'enemy' && !a.dead && !a.broken && Math.hypot(a.pos.x - pt.pos.x, a.pos.z - pt.pos.z) < 10);
      pt.ring.material.opacity = dp < 6 ? 0.8 : 0.35;
      pt.ring.material.color.setHex(contested ? 0xff6a3a : 0x9ff0e8);
      if (dp < 6 && !contested) {
        const allies = G.actors.filter(a => a.team === 'ally' && !a.dead && Math.hypot(a.pos.x - pt.pos.x, a.pos.z - pt.pos.z) < 8).length;
        pt.progress += dt / 5 * (1 + Math.min(3, allies) * 0.2);
        if (pt.progress >= 1) { pt.owner = 'player'; pt.flag.material.color.setHex(0x24507a); pt.ring.material.opacity = 0; snd.horn(); feed('Capture point taken.', 'good'); }
      }
    }
    if (owned === 3) beginOverlord();
  }
}
function beginOverlord() {
  const S = G.siege, F = world.forts[S.fid], st = N.fort(S.fid), tier = tierOf(S.fid), tribe = FORTRESSES[tier].tribe;
  S.phase = 'overlord';
  const ol = st.overlord && N.get(st.overlord);
  if (!ol || !ol.alive) { siegeWon(null); return; }
  if (ol.role === 'spy') {
    feed(`${N.full(ol)} kneels and opens the keep. Your spy has done their work.`, 'good');
    siegeWon(null); return;
  }
  const a = captainActor(ol, F.throne.clone(), { aggro: true, home: F.throne, leash: 60 });
  a.flags.noFlee = true; a.target = G.player;
  S.overlord = a;
  for (let i = 0; i < 4; i++) gruntActor(tribe, tier + 1, F.throne.clone().add(new THREE.Vector3(rnd(-6, 6), 0, rnd(-6, 6))), { aggro: true, home: F.throne, leash: 50 });
  snd.sting();
  feed(`The Overlord comes down from the keep.`, 'bad');
}
function siegeWon(boundOverlord) {
  const S = G.siege; if (!S || S.phase === 'done') return;
  S.phase = 'done';
  const fid = S.fid;
  setTimeout(() => {
    // surviving defenders throw down their arms
    for (const a of G.actors) if (a.team === 'enemy' && !a.dead) { a.remove(); }
    N.captureFort(fid, null);
    world.setFortOwner(fid, 'player');
    gainXP(400 + tierOf(fid) * 150); gainShards(30);
    snd.level(); imre(IMRE.siegeWin, 6);
    endSiege(true);
    if (fid === 'citadel') { showEnding(); return; }
    chooseOverlord(fid, boundOverlord);
    if (N.s.flags.citadelOpen && !N.s.flags.citadelTold) { N.s.flags.citadelTold = true; N.save(); setTimeout(() => { feed('The Sunward Citadel is open to you.', 'good'); imre('Three shards. The fourth is calling. The Citadel has opened its eyes, Sorin.', 8); }, 4000); }
  }, 1600);
}
function endSiege(won) {
  const S = G.siege; if (!S) return;
  G.siege = null;
  for (const m of mines) scene.remove(m); mines.length = 0;
  const F = world.forts[S.fid];
  for (const pt of F.points) pt.ring.material.opacity = 0;
  if (!won) {
    world.closeGate(S.fid);
    for (const pt of F.points) { pt.owner = 'enemy'; pt.progress = 0; pt.flag.material.color.setHex(TRIBES[F.def.tribe].color); }
    for (const a of G.actors) if ((a.team === 'enemy' && !a.station) || a.siege) a.remove();
  } else {
    for (const a of G.actors) if (a.siege) a.remove();
  }
  assignStations();
}
function chooseOverlord(fid, preferred) {
  const army = N.army().filter(c => c.role !== 'overlord');
  dialog(`<h2 class="cz">${esc(fortName(fid))} is yours</h2>
    <p>A shard of the Hollow Throne lies under the keep. The fortress needs someone to hold it.</p>
    <div class="btns" style="flex-direction:column">${army.map(c => `<button data-c="${c.id}" class="${preferred && preferred.cap === c ? 'vel' : ''}">${esc(N.full(c))} · level ${c.level}</button>`).join('')}
    <button data-c="">Leave it to the militia</button></div>`);
  $('dlgBox').querySelectorAll('button[data-c]').forEach(b => b.onclick = () => {
    const c = b.dataset.c && N.get(b.dataset.c);
    if (c) { c.role = 'overlord'; c.fort = fid; N.fort(fid).overlord = c.id; N.hist(c, `Named Overlord of ${fortName(fid)} for House Vel.`); N.save(); G.actors.filter(a => a.cap === c).forEach(a => a.remove()); feed(`${N.full(c)} now holds ${fortName(fid)}.`, 'good'); }
    closeScreens();
  });
}
function flareFx(pos) {
  snd.boom(); shake(0.4); spark(pos.clone().setY(pos.y + 0.4), 0xff5a2a, 20);
  const fx = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.8, depthWrite: false }));
  fx.position.copy(pos); scene.add(fx); particles.push({ mesh: fx, life: 0.4, max: 0.4, grow: 5 });
}

// ================================================================ main loop
const clock = new THREE.Clock();
const tmpV = new THREE.Vector3();
function inputDir() {
  let x = 0, z = 0;
  if (keys.has('w')) z += 1; if (keys.has('s')) z -= 1; if (keys.has('a')) x -= 1; if (keys.has('d')) x += 1;
  x += joy.x; z += joy.y;
  const len = Math.hypot(x, z); if (len > 1) { x /= len; z /= len; }
  const f = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw)), r = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
  return f.multiplyScalar(z).add(r.multiplyScalar(x));
}

function updatePlayer(dt) {
  const p = G.player;
  if (p.dead) { p.vel.set(0, 0, 0); p.update(dt); return; }
  P.busy = Math.max(0, P.busy - dt); P.invuln = Math.max(0, P.invuln - dt); P.block = Math.max(0, P.block - dt); P.counterLock = Math.max(0, P.counterLock - dt);
  if (P.block <= 0) p.anim.block = 0;
  P.flareCd = Math.max(0, P.flareCd - dt); P.pulseCd = Math.max(0, P.pulseCd - dt);
  if (P.sling < 4) { P.slingT += dt; if (P.slingT > 3.5) { P.slingT = 0; P.sling++; } }
  P.comboT -= dt; if (P.comboT <= 0) P.combo = 0;
  if (P.heavyHold >= 0) { P.heavyHold += dt; if (P.heavyHold >= 0.28) { P.heavyHold = -1; strike('heavy'); } }
  // health returns slowly out of combat
  P.regenT -= dt; if (P.regenT <= 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.04 * dt);
  // bind in progress
  if (P.bind) {
    const t = P.bind.target;
    if (t.dead || t.team !== 'enemy' || p.dist(t) > 4) P.bind = null;
    else { P.bind.t += dt; p.vel.set(0, 0, 0); p.face(t, dt); p.anim.cast = 1; if (P.bind.t >= P.bind.need) { P.bind = null; p.anim.cast = 0; completeBind(t); } }
  }
  if (P.atk) { p.anim.atk && (p.anim.atk.t += dt); if (!P.atk.hit && p.anim.atk && p.anim.atk.t >= P.atk.at) resolveStrike(); }
  if (p.anim.atk) { if (!P.atk) p.anim.atk.t += dt; if (p.anim.atk.t >= p.anim.atk.dur) { p.anim.atk = null; P.atk = null; } }
  // movement
  const d = inputDir();
  const sprint = (keys.has('shift') || joy.run) && !lockT;
  let speed = sprint ? 11.5 : 7.2;
  p.vel.set(0, 0, 0);
  if (p.anim.dodge > 0) { p.vel.copy(P.dodgeDir).multiplyScalar(13 * p.anim.dodge + 3); }
  else if (P.lunge && P.lunge.t > 0) {
    P.lunge.t -= dt; const t = P.lunge.target;
    const dd = p.dist(t);
    if (dd > 1.8 + t.radius) { const v = Math.min(22, (dd - 1.6) / Math.max(dt, P.lunge.t + dt)); p.vel.set((t.pos.x - p.pos.x) / dd * v, 0, (t.pos.z - p.pos.z) / dd * v); }
    p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
  } else if (!P.bind && P.busy <= 0 && d.lengthSq() > 0.0025) {
    p.vel.copy(d).multiplyScalar(speed);
    if (lockT && !lockT.dead) p.face(lockT, dt, 12);
    else { const want = Math.atan2(d.x, d.z); let dy = want - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 12); }
  } else if (P.busy > 0 && d.lengthSq() > 0.0025) p.vel.copy(d).multiplyScalar(1.5);
  P.sprint = sprint && p.vel.lengthSq() > 4;
  p.update(dt);
}

function updateCamera(dt) {
  const p = G.player;
  if (lockT && (lockT.dead || lockT.removed || lockT.team !== 'enemy' || p.dist(lockT) > 38)) lockT = null;
  const pivot = tmpV.copy(p.pos).setY(p.pos.y + 1.7);
  if (lockT) {
    const want = Math.atan2(p.pos.x - lockT.pos.x, p.pos.z - lockT.pos.z);
    let dy = want - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    camYaw += dy * Math.min(1, dt * 4);
  }
  const dist = camDist + (P.sprint ? 1.2 : 0) + (lockT ? 1.2 : 0);
  const cx = pivot.x + Math.sin(camYaw) * Math.cos(camPitch) * dist, cz = pivot.z + Math.cos(camYaw) * Math.cos(camPitch) * dist;
  let cy = pivot.y + Math.sin(camPitch) * dist;
  cy = Math.max(cy, heightAt(cx, cz) + 0.6);
  camera.position.set(cx, cy, cz);
  if (shakeT > 0) { camera.position.x += rnd(-1, 1) * shakeT * 0.4; camera.position.y += rnd(-1, 1) * shakeT * 0.4; shakeT = Math.max(0, shakeT - dt * 1.8); }
  const look = pivot.clone();
  if (lockT) look.lerp(lockT.pos.clone().setY(lockT.pos.y + 1.4), 0.3);
  camera.lookAt(look);
  // keep the shadow camera on the player
  sun.position.copy(p.pos).addScaledVector(SUN_DIR, 120); sun.target.position.copy(p.pos);
}

function cycleLock() {
  const p = G.player; if (!p) return;
  const cands = G.actors.filter(a => a.team === 'enemy' && !a.dead && !a.removed && p.dist(a) < 32);
  if (!cands.length) { lockT = null; return; }
  const f = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const score = a => { const d = p.dist(a); const dot = ((a.pos.x - p.pos.x) * f.x + (a.pos.z - p.pos.z) * f.z) / d; return (1 - dot) * 20 + d * 0.3 - (a.isCaptain ? 6 : 0); };
  cands.sort((a, b) => score(a) - score(b));
  if (!lockT) lockT = cands[0];
  else { const i = cands.indexOf(lockT); lockT = i < 0 ? cands[0] : (i + 1 < cands.length ? cands[i + 1] : null); }
}

function cleanupActors(dt) {
  for (let i = G.actors.length - 1; i >= 0; i--) {
    const a = G.actors[i];
    if (a.dead && a.deadT > 8) a.remove();
    if (a.removed) { releaseToken(a); G.actors.splice(i, 1); }
    // allies who wander too far from the player go home
    else if (a.team === 'ally' && !G.siege && a.dist(G.player) > 120) a.remove();
  }
}

function captainIntros() {
  const p = G.player;
  for (const a of G.actors) {
    if (!a.isCaptain || a.introduced || a.team !== 'enemy' || a.dead) continue;
    if (p.dist(a) < 20 && (a.aggro || p.dist(a) < 12)) {
      a.introduced = true; a.aggro = true; alertGroup(a);
      showIntro(a);
    }
  }
}

let last = performance.now(), frame = 0;
function loop() {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, clock.getDelta());
  frame++;
  if (mode === 'play') {
    if (slowT > 0) { slowT -= dt; if (slowT <= 0) timeScale = 1; }
    dt *= timeScale;
    G.time += dt;
    world.update(G.time);
    updatePlayer(dt);
    for (const a of G.actors) { a.think(dt); a.update(dt); a.anim.block = Math.max(0, (a.anim.block || 0) - dt); }
    updateProjectiles(dt); updateParticles(dt);
    spawnTick -= dt; if (spawnTick <= 0) { spawnTick = 0.5; updateStations(); }
    if (!G.siege) { worldT -= dt; if (worldT <= 0) { worldT = 240; const ev = N.worldTurn(1); if (ev.length) { feed('News from the Belt:', 'intel'); ev.slice(0, 3).forEach(e => feed(e)); } assignStations(); } }
    updateAmbush(dt); updateSiege(dt); captainIntros(); cleanupActors(dt);
    echoMeshes.forEach((g, i) => { if (g.visible) g.children[0].rotation.y = G.time * 1.5 + i; });
    updateCamera(dt);
    updateHUD(dt);
  } else if (mode === 'title') {
    G.time += dt; world.update(G.time);
    camYaw += dt * 0.04;
    camera.position.set(Math.sin(camYaw) * 60, 26, Math.cos(camYaw) * 60 + 14); camera.lookAt(SUN_DIR.x * 100, 10, SUN_DIR.z * 100);
  } else if (mode === 'dead') { updatePlayer(dt * 0.5); updateCamera(dt); }
  renderer.render(scene, camera);
}

// ================================================================ HUD
const overlay = $('overlay');
const plates = new Map();
const proj = new THREE.Vector3();
function toScreen(v) { proj.copy(v).project(camera); return { x: (proj.x * 0.5 + 0.5) * innerWidth, y: (-proj.y * 0.5 + 0.5) * innerHeight, on: proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1 }; }
function plateFor(key, cls) { let e = plates.get(key); if (!e) { e = document.createElement('div'); e.className = cls; overlay.appendChild(e); plates.set(key, e); } e.used = true; return e; }

function updateHUD(dt) {
  const p = G.player;
  $('hpBar').firstElementChild.style.width = (p.hp / p.maxHp * 100) + '%';
  $('xpBar').firstElementChild.style.width = (ps().xp / xpFor(ps().level) * 100) + '%';
  const mb = $('might').children;
  for (let i = 0; i < 3; i++) { const f = clamp(P.might - i, 0, 1); mb[i].firstElementChild.style.transform = `scaleX(${f})`; mb[i].classList.toggle('full', f >= 1); }
  $('lvl').innerHTML = `LEVEL <b>${ps().level}</b> · <b>${ps().shards}</b> SHARDS · ARMY <b>${N.army().length}</b>`;
  const cb = $('combo'); cb.style.opacity = P.combo >= 3 ? 1 : 0; if (P.combo >= 3) cb.innerHTML = `${P.combo}<small>HIT CHAIN</small>`;
  setAb('abSling', P.sling >= 1 ? 0 : 1 - P.slingT / 3.5, P.sling);
  setAb('abFlare', P.flareCd / 11); setAb('abPulse', P.pulseCd / 15); setAb('abExec', P.might >= 1 ? 0 : 1 - P.might, Math.floor(P.might) || '');
  if (TOUCH && window.__touchHud) window.__touchHud({ sling: P.sling, flare: P.flareCd / 11, pulse: P.pulseCd / 15, might: P.might, bind: !!bindCandidate(), lock: !!lockT, interact: currentInteract() });

  // nameplates, attack warnings, informants
  for (const e of plates.values()) e.used = false;
  for (const a of G.actors) {
    if (a.removed) continue;
    const d = p.dist(a); if (d > 55) continue;
    const head = a.pos.clone().setY(a.pos.y + 2.3 * a.B.scale + 0.25);
    const s = toScreen(head); if (!s.on) continue;
    if (a.isCaptain && !a.dead) {
      const e = plateFor('p' + a.id, 'plate');
      const tag = a.team === 'ally' ? 'VEL' : a.cap.rank === 'overlord' ? 'OVERLORD' : a.cap.rank === 'warlord' ? 'WARLORD' : 'CAPTAIN';
      const html = `<div class="tag">${tag}${a.broken ? ' · BROKEN' : ''}${N.s.targetId === a.cap.id ? ' · TARGET' : ''}</div><div class="n ${a.team === 'ally' ? 'ally' : 'enemy'}">${esc(a.cap.name)}</div><div class="hb"><i style="width:${a.hp / a.maxHp * 100}%"></i></div>`;
      if (e._h !== html) { e.innerHTML = html; e._h = html; }
      e.style.left = s.x + 'px'; e.style.top = (s.y - 10) + 'px';
    } else if (!a.dead && a.team === 'enemy' && a.hp < a.maxHp && d < 25) {
      const e = plateFor('p' + a.id, 'plate');
      const html = `<div class="hb" style="width:44px"><i style="width:${a.hp / a.maxHp * 100}%"></i></div>`;
      if (e._h !== html) { e.innerHTML = html; e._h = html; }
      e.style.left = s.x + 'px'; e.style.top = (s.y + 6) + 'px';
    }
    if (a.team === 'enemy' && !a.dead && a.anim.atk && !a.anim.atk.hit && a.target === p && d < 14) {
      const e = plateFor('w' + a.id, 'warn');
      const cls = 'warn ' + (a.anim.atk.type === 'throw' ? 'arrow' : a.anim.atk.unblock ? 'red' : 'ok');
      if (e.className !== cls) e.className = cls;
      const txt = a.anim.atk.type === 'throw' ? '➤' : a.anim.atk.unblock ? '⚠' : '!';
      if (e.textContent !== txt) e.textContent = txt;
      e.style.left = s.x + 'px'; e.style.top = (s.y - (a.isCaptain ? 46 : 12)) + 'px';
    }
    if (a.flags.informant && a.team === 'enemy' && !a.dead && d < 30) {
      const e = plateFor('i' + a.id, 'info'); if (!e.textContent) e.textContent = '◆';
      e.style.left = s.x + 'px'; e.style.top = (s.y - 12) + 'px';
    }
  }
  for (const [k, e] of plates) if (!e.used) { e.remove(); plates.delete(k); }

  // lock reticle
  const lk = $('lock');
  if (lockT) { const s = toScreen(lockT.pos.clone().setY(lockT.pos.y + 1.3 * lockT.B.scale)); lk.style.opacity = s.on ? 1 : 0; lk.style.left = s.x + 'px'; lk.style.top = s.y + 'px'; }
  else lk.style.opacity = 0;

  // target marker: the captain you are hunting
  const mk = $('marker');
  const tp = targetPosition();
  if (tp) {
    const s = toScreen(tp.pos.clone().setY(tp.pos.y + 3.2));
    let x = s.x, y = s.y;
    if (!s.on) { // pin to the edge of the screen in the right direction
      const rel = tp.pos.clone().sub(camera.position); const fw = new THREE.Vector3(); camera.getWorldDirection(fw);
      const right = new THREE.Vector3().crossVectors(fw, camera.up).normalize();
      const ax = rel.dot(right), az = rel.dot(fw);
      const ang = Math.atan2(ax, az);
      x = innerWidth / 2 + Math.sin(ang) * innerWidth * 0.42; y = innerHeight / 2 - Math.cos(ang) * innerHeight * 0.38;
    }
    mk.classList.remove('hidden'); mk.style.left = clamp(x, 30, innerWidth - 30) + 'px'; mk.style.top = clamp(y, 40, innerHeight - 40) + 'px';
    mk.querySelector('.t').textContent = `${tp.label} · ${Math.round(Math.hypot(tp.pos.x - p.pos.x, tp.pos.z - p.pos.z))}m`;
  } else mk.classList.add('hidden');

  // the objective line
  const ob = $('objective'); let oh = '';
  const S = G.siege;
  if (S) {
    if (S.phase === 'gate') oh = `<div class="t">SIEGE OF ${esc(fortName(S.fid).toUpperCase())}</div>Break the gate<div class="pbar"><i style="width:${(1 - S.gateHp / S.gateMax) * 100}%"></i></div>`;
    else if (S.phase === 'points') oh = `<div class="t">SIEGE OF ${esc(fortName(S.fid).toUpperCase())}</div>Take the capture points<div class="pts">${S.points.map((pt, i) => `<span class="${pt.owner === 'player' ? 'own' : ''}">${pt.owner === 'player' ? '✓' : Math.round(pt.progress * 100) || 'ABC'[i]}</span>`).join('')}</div>`;
    else if (S.phase === 'overlord') oh = `<div class="t">SIEGE OF ${esc(fortName(S.fid).toUpperCase())}</div>Defeat the Overlord`;
  }
  if (ob._h !== oh) { ob.innerHTML = oh; ob._h = oh; }

  // context prompt
  const pr = $('prompt');
  let ph = '';
  if (P.bind) ph = `Binding… <span class="hold"><i style="width:${P.bind.t / P.bind.need * 100}%"></i></span>`;
  else if (!p.dead) {
    const bc = bindCandidate();
    if (bc) ph = `<kbd>${TOUCH ? 'BIND' : 'Hold E'}</kbd> ${bc.isCaptain ? (bc.has('unbreakable') && bc.cap.known.includes('unbreakable') ? 'Cannot be bound — strike to kill' : `Bind ${esc(bc.cap.name)} · or strike to kill`) : bc.flags.informant ? 'Bind informant (intel)' : 'Bind soldier'}`;
    else { const it = currentInteract(); if (it) ph = `<kbd>${TOUCH ? 'USE' : 'E'}</kbd> ${esc(it.label)}`; }
  }
  if (pr._h !== ph) { pr.innerHTML = ph; pr._h = ph; pr.classList.toggle('hidden', !ph); }
  if (frame % 3 === 0) drawMini();
}
function setAb(id, cd, n) {
  const e = $(id); if (!e) return;
  e.querySelector('.cd').style.transform = `scaleY(${clamp(cd, 0, 1)})`;
  e.classList.toggle('ready', cd <= 0);
  const nn = e.querySelector('.n'); if (nn && n !== undefined) nn.textContent = n;
}
function targetPosition() {
  const id = N.s.targetId; if (!id) return null;
  const c = N.get(id); if (!c || !c.alive || c.side !== 'enemy') { N.s.targetId = null; return null; }
  const a = G.actors.find(x => x.cap === c && !x.removed && !x.dead);
  if (a) return { pos: a.pos, label: c.name };
  const st = stationState.find(s => s.captainId === c.id);
  if (st) return { pos: st.pos, label: c.name };
  const F = world.forts[c.fort]; if (F) return { pos: F.gatePos, label: `${c.name} (in ${fortName(c.fort)})` };
  return null;
}

const mini = $('mini'), mctx = mini.getContext('2d');
function drawMini() {
  const W = mini.width, R = W / 2, scale = R / 120, p = G.player;
  mctx.clearRect(0, 0, W, W);
  mctx.save(); mctx.beginPath(); mctx.arc(R, R, R - 2, 0, Math.PI * 2); mctx.clip();
  mctx.fillStyle = 'rgba(60,30,24,.55)'; mctx.fillRect(0, 0, W, W);
  const f = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) }, r = { x: Math.cos(camYaw), z: -Math.sin(camYaw) };
  const S = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z; return [R + (dx * r.x + dz * r.z) * scale, R - (dx * f.x + dz * f.z) * scale]; };
  for (const fo of FORTRESSES) {
    const [x, y] = S(fo.pos[0], fo.pos[1]); const st = N.fort(fo.id);
    mctx.fillStyle = st.owner === 'player' ? '#3a7ac0' : st.locked ? '#5a4a5a' : '#' + TRIBES[fo.tribe].color.toString(16).padStart(6, '0');
    mctx.fillRect(x - FORT_HALF * scale, y - FORT_HALF * scale, FORT_HALF * 2 * scale, FORT_HALF * 2 * scale);
  }
  { const [x, y] = S(CAMP.x, CAMP.z); mctx.fillStyle = '#7fd8ff'; mctx.beginPath(); mctx.arc(x, y, 7, 0, 6.3); mctx.fill(); }
  for (const st of stationState) {
    const F = N.fort(st.fort); if (F.owner !== 'enemy' || F.locked) continue;
    const [x, y] = S(st.pos.x, st.pos.z);
    mctx.fillStyle = st.captainId ? (st.captainId === N.s.targetId ? '#ffd75a' : '#ff7a4a') : '#8a5a4a';
    mctx.beginPath(); mctx.moveTo(x, y - 7); mctx.lineTo(x + 6, y + 5); mctx.lineTo(x - 6, y + 5); mctx.fill();
  }
  mctx.fillStyle = '#6fe0d6';
  world.echoSpots.forEach((e, i) => { if (N.s.echoesTaken.includes(i)) return; const [x, y] = S(e.x, e.z); mctx.fillRect(x - 3, y - 3, 6, 6); });
  for (const a of G.actors) {
    if (a.dead || a.removed) continue;
    const [x, y] = S(a.pos.x, a.pos.z);
    mctx.fillStyle = a.team === 'ally' ? '#5aa8e8' : a.isCaptain ? '#ffb05a' : '#e8503a';
    mctx.beginPath(); mctx.arc(x, y, a.isCaptain ? 6 : 3.5, 0, 6.3); mctx.fill();
  }
  const tp = targetPosition();
  if (tp) { let [x, y] = S(tp.pos.x, tp.pos.z); const dx = x - R, dy = y - R, dd = Math.hypot(dx, dy); if (dd > R - 14) { x = R + dx / dd * (R - 14); y = R + dy / dd * (R - 14); } mctx.fillStyle = '#ffd75a'; mctx.font = 'bold 26px sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText('◆', x, y); }
  mctx.restore();
  // the player, always in the middle, pointing where they face
  const rel = p.yaw - Math.atan2(f.x, f.z);
  mctx.save(); mctx.translate(R, R); mctx.rotate(-rel + Math.PI);
  mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.moveTo(0, 12); mctx.lineTo(8, -8); mctx.lineTo(0, -3); mctx.lineTo(-8, -8); mctx.fill(); mctx.restore();
}

// floating words, subtitles, the feed, captain intros
function floatText(a, txt, color) {
  const e = document.createElement('div'); e.className = 'plate'; e.style.color = color; e.style.fontWeight = 700; e.style.fontSize = '15px'; e.style.letterSpacing = '.08em'; e.textContent = txt;
  overlay.appendChild(e);
  const start = performance.now(), base = a.pos.clone().setY(a.pos.y + 2.6);
  const tick = () => { const k = (performance.now() - start) / 900; if (k >= 1) { e.remove(); return; } const s = toScreen(base); e.style.left = s.x + 'px'; e.style.top = (s.y - k * 40) + 'px'; e.style.opacity = 1 - k * k; requestAnimationFrame(tick); };
  tick();
}
function feed(text, cls = '') {
  const f = $('feed'); const d = document.createElement('div'); d.className = cls; d.textContent = text; f.prepend(d);
  while (f.children.length > (TOUCH ? 4 : 6)) f.lastChild.remove();
  setTimeout(() => d.remove(), 7000);
}
let subT = null;
function subtitle(who, text, cls, secs = 4.5) {
  const s = $('subtitle'); s.className = cls || ''; s.innerHTML = `<b>${esc(who)}</b>${esc(text)}`; s.style.opacity = 1;
  clearTimeout(subT); subT = setTimeout(() => s.style.opacity = 0, secs * 1000);
}
function imre(text, secs, who = 'Imre') { subtitle(who, text, '', secs || 5); }
function say(a, text, cls) { if (!a.cap || !G.player || a.dist(G.player) > 35) return; subtitle(a.cap.name, text, cls === 'ally' ? '' : 'enemy', 3.5); }
let introT = null;
function showIntro(a) {
  const c = a.cap, I = $('intro');
  I.querySelector('.rk').textContent = `${TRIBES[c.tribe].name.toUpperCase()} ${c.rank.toUpperCase()} · LEVEL ${c.level}${c.mem.killedPlayer ? ' · NEMESIS' : ''}`;
  I.querySelector('.nm').textContent = c.name;
  I.querySelector('.ep').textContent = c.epithet;
  I.querySelector('.tr').innerHTML = c.traits.map(k => c.known.includes(k) ? `<span class="chip ${TRAITS[k].kind}">${esc(TRAITS[k].name)}</span>` : '<span class="chip unk">?</span>').join('');
  let line = N.tauntFor(c, TAUNTS);
  if (c.surviveHidden) { c.surviveHidden = false; feed(`${c.name} survived your last meeting.`, 'bad'); }
  N.save();
  I.querySelector('.q').textContent = `“${line}”`;
  I.style.opacity = 1; snd.sting(); slow(1.2, 0.3);
  clearTimeout(introT); introT = setTimeout(() => I.style.opacity = 0, 4200);
}
function placeName(pos) {
  let best = null, bd = 1e9;
  for (const f of FORTRESSES) { const d = Math.hypot(f.pos[0] - pos.x, f.pos[1] - pos.z); if (d < bd) { bd = d; best = f; } }
  if (bd < 50) return best.name;
  return PLACES[Math.abs(Math.floor(pos.x / 90) * 7 + Math.floor(pos.z / 90) * 3) % PLACES.length];
}

// ================================================================ screens
let curScreen = null;
function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
  if (id) $(id).classList.remove('hidden');
  curScreen = id;
  if (id && id !== 'title') { if (mode === 'play') mode = 'menu'; if (document.pointerLockElement) document.exitPointerLock(); keys.clear(); joy.x = joy.y = 0; P.heavyHold = -1; }
  $('hud').classList.toggle('hidden', mode === 'title' || id === 'title');
  if (window.__touchShow) window.__touchShow(!id);
}
function closeScreens() {
  showScreen(null);
  if (mode === 'menu') { mode = 'play'; clock.getDelta(); }
}
function dialog(html) { $('dlgBox').innerHTML = html; showScreen('scrDlg'); }

// ---- title
function openTitle() {
  mode = 'title'; showScreen('title');
  $('bContinue').classList.toggle('hidden', !Nemesis.hasSave());
}
$('bContinue').onclick = () => { if (N.load()) startGame(false); else openTitle(); };
$('bNew').onclick = () => {
  if (Nemesis.hasSave()) {
    dialog(`<h2 class="cz">Start again?</h2><p>Your current campaign, its captains and everything they remember will be lost.</p><div class="btns"><button class="pri" id="dY">Start a new campaign</button><button id="dN">Back</button></div>`);
    $('dY').onclick = () => { Nemesis.wipe(); N.newGame(); startGame(true); };
    $('dN').onclick = openTitle;
  } else { N.newGame(); startGame(true); }
};
$('bHow').onclick = () => showHelp(openTitle);
$('bCodexT').onclick = () => { if (!N.s) N.load(); openCodex(openTitle); };

function startGame(fresh) {
  for (const a of G.actors) a.remove(); G.actors.length = 0;
  for (const f of FORTRESSES) { const st = N.fort(f.id); if (st.owner === 'player') world.setFortOwner(f.id, 'player'); }
  initStations(); refreshEchoes();
  spawnPlayer(); spawnBodyguards();
  camYaw = Math.PI * 0.9; camPitch = 0.3;
  mode = 'play'; showScreen(null);
  if (fresh) {
    dialog(`<h2 class="cz">Kesh Wells, the hour after</h2>
      <p>The rope is still around your neck. You cut it with a sliver of glass that was not in your hand a moment ago. There is a hard, cold point in the middle of your chest, and it is humming.</p>
      <p>A voice that is not yours says: <i>“${esc(IMRE.intro[0])}”</i></p>
      <p>The Sovereignty holds the Ember Belt through four warbands and four fortresses. Each has an Overlord, Warlords and Captains, and every one of them wears an ashglass torc. The shard in your chest can sing over the note in that torc.</p>
      <p><b>Open the Lineup</b> to see who rules each fortress. <b>Target</b> a captain to hunt them. Read <b>echoes</b> and bind <b>informants</b> to learn their weaknesses. <b>Break</b> captains and <b>Bind</b> them to build an army, then besiege the fortresses.</p>
      <div class="btns"><button class="pri" id="dGo">Rise</button><button id="dHelp">Controls</button></div>`);
    $('dGo').onclick = () => { closeScreens(); setTimeout(() => imre('The Lineup will show you who rules. Pick one and hunt them. Start small.', 7), 800); };
    $('dHelp').onclick = () => showHelp(() => { closeScreens(); });
  } else feed('The Belt has not forgotten you.', 'good');
}
function spawnBodyguards() {
  const p = G.player;
  N.bodyguards().forEach((c, i) => { if (G.actors.some(a => a.cap === c && !a.removed)) return; const a = captainActor(c, p.pos.clone().add(new THREE.Vector3(i * 2 - 1, 0, 3))); a.setAlly(); });
}

function showHelp(back) {
  dialog(`<h2 class="cz">How to Play</h2>
  ${TOUCH ? `<div class="keys">
    <kbd>Left thumb</kbd><span>Move. Push to the edge to sprint.</span>
    <kbd>Right side drag</kbd><span>Look around.</span>
    <kbd>STRIKE</kbd><span>Tap for a quick strike, hold for a heavy blow that breaks guards.</span>
    <kbd>COUNTER</kbd><span>Tap when a white <b>!</b> shows over an attacker. A red <b>⚠</b> can't be countered — DODGE it.</span>
    <kbd>LOCK</kbd><span>Lock on to a target; tap again to cycle, until it clears.</span>
    <kbd>SLING / FLARE / PULSE</kbd><span>Ranged shot, fire bomb, stunning wave.</span>
    <kbd>EXEC</kbd><span>Spend one bar of Might to execute.</span>
    <kbd>BIND / USE</kbd><span>Hold on a broken captain or stunned soldier to make them yours. Also reads echoes and opens doors.</span>
    <kbd>☰ Lineup</kbd><span>The warband hierarchy. Select a captain and press Target to hunt them.</span></div>`
  : `<div class="keys">
    <kbd>WASD · Shift</kbd><span>Move · sprint</span>
    <kbd>Mouse</kbd><span>Look (click the game to capture the mouse)</span>
    <kbd>Left click</kbd><span>Strike. Hold for a heavy blow that breaks guards and cleaves.</span>
    <kbd>Right click</kbd><span>Counter when a white <b>!</b> shows over an attacker. A red <b>⚠</b> cannot be countered — dodge it.</span>
    <kbd>Space</kbd><span>Dodge roll</span>
    <kbd>Q / middle click</kbd><span>Lock on; press again to cycle targets</span>
    <kbd>R · 1 · 2</kbd><span>Arc-sling · Flare (fire) · Pulse (stun)</span>
    <kbd>F</kbd><span>Execute (spends one bar of Might, built by landing hits)</span>
    <kbd>Hold E</kbd><span>Bind a broken captain or a stunned or wounded soldier. Also: read echoes, war table, begin a siege.</span>
    <kbd>Tab</kbd><span>The Lineup — the hierarchy of every fortress. Target captains from here.</span>
    <kbd>M · C · Esc</kbd><span>Map and fast travel · Codex · Pause</span></div>`}
  <p style="font-size:15px;color:var(--dim)">Captains remember. Kill one badly and they may come back scarred. Die to one and they are promoted. A soldier who kills you becomes a captain. Every captain has strengths and weaknesses; learn them from echoes (glowing shards with a beam of light) and informants (soldiers marked ◆).</p>
  <div class="btns"><button class="pri" id="dBack">Back</button></div>`);
  $('dBack').onclick = back;
}

function openPause() {
  if (mode !== 'play') return;
  dialog(`<h2 class="cz">Paused</h2>
    <div class="btns" style="flex-direction:column;align-items:stretch">
      <button class="pri" id="pR">Resume</button><button id="pL">Lineup</button><button id="pM">Map</button><button id="pC">Codex</button><button id="pH">Controls</button>
    </div>
    <p style="margin-top:16px">Look sensitivity <input type="range" id="pS" min="0.3" max="2.5" step="0.1" value="${SET.sens}"></p>
    <p>Volume <input type="range" id="pV" min="0" max="1" step="0.05" value="${SET.vol}"></p>
    <p><label><input type="checkbox" id="pI" ${SET.invert ? 'checked' : ''}> Invert vertical look</label></p>
    <div class="btns"><button id="pQ">Save and quit to title</button></div>`);
  $('pR').onclick = closeScreens; $('pL').onclick = () => openLineup(); $('pM').onclick = openMap; $('pC').onclick = () => openCodex();
  $('pH').onclick = () => showHelp(openPause2);
  $('pS').oninput = e => { SET.sens = +e.target.value; saveSet(); };
  $('pV').oninput = e => { SET.vol = +e.target.value; snd.setVol(SET.vol); saveSet(); };
  $('pI').onchange = e => { SET.invert = e.target.checked; saveSet(); };
  $('pQ').onclick = () => { N.save(); if (G.siege) endSiege(false); openTitle(); };
}
function openPause2() { mode = 'play'; openPause(); }

// ---- the lineup
let lineTab = 'kesh', lineSel = null;
function openLineup(tab) {
  if (tab) lineTab = tab;
  showScreen('scrLineup'); renderLineup();
}
$('bLineClose').onclick = closeScreens;
function renderLineup() {
  const tabs = [...FORTRESSES.map(f => [f.id, f.name + (N.fort(f.id).owner === 'player' ? ' ✓' : N.fort(f.id).locked ? ' 🔒' : '')]), ['army', `Your Army (${N.army().length})`]];
  $('lineTabs').innerHTML = tabs.map(([id, n]) => `<button data-t="${id}" class="${lineTab === id ? 'sel' : ''}">${esc(n)}</button>`).join('');
  $('lineTabs').querySelectorAll('button').forEach(b => b.onclick = () => { lineTab = b.dataset.t; lineSel = null; renderLineup(); });
  const body = $('lineBody');
  if (lineTab === 'army') { renderArmy(body); return; }
  const f = FORTRESSES.find(x => x.id === lineTab), F = N.fort(f.id);
  if (F.owner === 'player') {
    const ol = F.overlord && N.get(F.overlord);
    body.innerHTML = `<div class="fortinfo"><h3 class="cz" style="margin:0">${esc(f.name)} — held by House Vel</h3><p>${ol ? `Overlord: <b>${esc(N.full(ol))}</b>` : 'Held by the Vel militia.'}</p></div>`;
    return;
  }
  const defs = N.activeDefences(f.id);
  const card = id => {
    const c = id && N.get(id);
    if (!c || !c.alive) return `<div class="card empty"><div class="pt" style="border-color:#5a3a2e">—</div><div class="nm">Vacant</div></div>`;
    const T = TRIBES[c.tribe], col = '#' + T.color.toString(16).padStart(6, '0'), glow = '#' + T.glow.toString(16).padStart(6, '0');
    const def = F.defences[c.id] && c.rank === 'warlord' ? DEFENCES[F.defences[c.id]].name : '';
    const rib = N.s.targetId === c.id ? '<span class="rib target">TARGET</span>' : c.role === 'spy' ? '<span class="rib spy">YOUR SPY</span>' : c.mem.killedPlayer ? '<span class="rib nemesis">NEMESIS</span>' : '';
    return `<div class="card ${lineSel === c.id ? 'sel' : ''}" data-c="${c.id}">${rib}
      <div class="pt" style="background:radial-gradient(circle at 40% 35%, ${col}, #1a0e10 80%);border-color:${glow};color:#fff">${esc(c.name.slice(0, 2).toUpperCase())}</div>
      <div class="nm">${esc(c.name)}</div><div class="lv">${esc(T.name)} · Lv ${c.level}</div>
      <div class="tt">${c.traits.map(k => `<i class="${c.known.includes(k) ? (TRAITS[k].kind === 'str' ? 's' : 'w') : 'u'}"></i>`).join('')}</div>
      ${def ? `<div class="def">⛨ ${esc(def)}</div>` : ''}</div>`;
  };
  const caps = F.captains.slice(); while (caps.length < 6) caps.push(null);
  body.innerHTML = `<div class="fortinfo"><b class="cz">${esc(f.name)}</b> · ${esc(TRIBES[f.tribe].name)} · ${F.locked ? '<span style="color:var(--bad)">Sealed until the other three fall</span>' : 'Open to siege'}<br>${esc(f.blurb)}
      <div class="dl">${defs.length ? defs.map(d => `<span>⛨ ${esc(DEFENCES[d.key].name)} — kill or turn ${esc(d.warlord.name)} to remove</span>`).join('') : '<span>No defences</span>'}</div></div>
    <div class="lineup"><div class="tree">
      <div class="tierLabel">OVERLORD</div><div class="tier">${card(F.overlord)}</div>
      <div class="tierLabel">WARLORDS</div><div class="tier">${[0, 1, 2].map(i => card(F.warlords[i])).join('')}</div>
      <div class="tierLabel">CAPTAINS</div><div class="tier">${caps.map(card).join('')}</div>
    </div><div class="detail" id="lineDetail"></div></div>`;
  body.querySelectorAll('.card[data-c]').forEach(e => e.onclick = () => { lineSel = e.dataset.c; renderLineup(); });
  renderDetail($('lineDetail'), lineSel && N.get(lineSel));
}
function renderDetail(el, c) {
  if (!c) { el.innerHTML = `<p style="color:var(--dim)">Select a captain to see what you know about them.</p><p style="color:var(--dim);font-size:14px">Red marks are strengths, green are weaknesses, dark are unknown. Read echoes and bind informants to learn more.</p>`; return; }
  const T = TRIBES[c.tribe];
  const traits = c.traits.map(k => c.known.includes(k) ? `<div class="trait ${TRAITS[k].kind}"><b>${TRAITS[k].kind === 'str' ? 'Strength' : 'Weakness'} — ${esc(TRAITS[k].name)}</b>${esc(TRAITS[k].desc)}</div>` : `<div class="trait unk"><b>Unknown</b>Find echoes or bind an informant.</div>`).join('');
  const isTarget = N.s.targetId === c.id;
  const canTarget = c.side === 'enemy' && c.alive;
  el.innerHTML = `<h3 class="cz">${esc(c.name)}</h3><div class="ep">${esc(c.epithet)}</div>
    <div class="row"><span>Rank</span><b>${esc(c.rank)}${c.role === 'spy' ? ' (your spy)' : ''}</b></div>
    <div class="row"><span>Warband</span><b>${esc(T.name)}</b></div>
    <div class="row"><span>Level</span><b>${c.level}</b></div>
    <div class="row"><span>Has killed you</span><b>${c.mem.killedPlayer}×</b></div>
    <div class="row"><span>Scars</span><b>${c.scars.burn ? 'burned ' : ''}${c.scars.slash ? 'cut ' : ''}${!c.scars.burn && !c.scars.slash ? '—' : ''}</b></div>
    ${traits}
    <div style="margin-top:8px;font-family:Cinzel;font-size:12px;letter-spacing:.2em;color:var(--dim)">HISTORY</div>
    <ul class="hist">${c.history.map(h => `<li>${esc(h.text)}</li>`).join('')}</ul>
    <div class="btns">${canTarget ? `<button class="${isTarget ? '' : 'pri'}" id="bTarget">${isTarget ? 'Stop hunting' : '◆ Target'}</button>` : ''}</div>
    ${canTarget && (c.rank === 'overlord') ? '<p style="font-size:13px;color:var(--dim)">Overlords stay inside their keep. You will face them at the end of a siege.</p>' : ''}`;
  const b = $('bTarget');
  if (b) b.onclick = () => {
    N.s.targetId = isTarget ? null : c.id; N.save();
    if (!isTarget) { assignStations(); imre(IMRE.target, 3); }
    renderLineup();
  };
}
function renderArmy(body) {
  const army = N.army();
  if (!army.length) { body.innerHTML = `<div class="fortinfo">You have no captains yet. Break a captain in the field and hold <b>${TOUCH ? 'BIND' : 'E'}</b> to bind them. Bound captains fight in your sieges, guard you in the field, or go back into an enemy fortress as spies.</div>`; return; }
  const enemyForts = FORTRESSES.filter(f => N.fort(f.id).owner === 'enemy' && !N.fort(f.id).locked);
  body.innerHTML = `<div class="fortinfo">Siege force: the ${3 + ps().up.army} strongest captains in <b>Reserve</b> or <b>Bodyguard</b> join every siege. Up to two bodyguards follow you in the field. Spies join an enemy fortress as captains and turn on it when you attack. They can be promoted — and found out.</div>
    <div class="armyGrid">${army.map(c => `<div class="armyCard"><b class="cz">${esc(c.name)}</b> <span style="color:var(--dim)">${esc(c.epithet)} · ${esc(TRIBES[c.tribe].name)} · Lv ${c.level}</span>
      <div style="margin-top:4px;font-size:14px">${c.role === 'overlord' ? `Overlord of ${esc(fortName(c.fort))}` : c.role === 'spy' ? `Spy in ${esc(fortName(c.fort))} as ${esc(c.rank)}` : c.role === 'bodyguard' ? 'Bodyguard' : 'Reserve'}</div>
      <div class="tt" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">${c.traits.map(k => `<span class="chip ${TRAITS[k].kind}">${esc(TRAITS[k].name)}</span>`).join('')}</div>
      ${c.role === 'spy' || c.role === 'overlord' ? '' : `<div class="roles">
        <button data-c="${c.id}" data-r="reserve" class="${c.role === 'reserve' ? 'sel' : ''}">Reserve</button>
        <button data-c="${c.id}" data-r="bodyguard" class="${c.role === 'bodyguard' ? 'sel' : ''}">Bodyguard</button>
        ${enemyForts.map(f => `<button data-c="${c.id}" data-r="spy" data-f="${f.id}" ${N.fort(f.id).captains.length >= 6 ? 'disabled' : ''}>Spy: ${esc(f.name)}</button>`).join('')}</div>`}</div>`).join('')}</div>`;
  body.querySelectorAll('button[data-r]').forEach(b => b.onclick = () => {
    const c = N.get(b.dataset.c), r = b.dataset.r;
    if (r === 'bodyguard' && N.bodyguards().length >= 2 && c.role !== 'bodyguard') { feed('Only two bodyguards at a time.', 'bad'); return; }
    N.setRole(c, r, b.dataset.f);
    G.actors.filter(a => a.cap === c).forEach(a => a.remove());
    if (r === 'bodyguard') spawnBodyguards();
    if (r === 'spy') { feed(`${c.name} slips back into ${fortName(c.fort)} wearing the Viceroy's colours.`, 'good'); assignStations(); }
    renderLineup();
  });
}

// ---- codex
let codexSel = 'qareth', codexBack = null;
function codexOpen(e) { return e.unlock === 'start' || !!(N.s && N.s.flags[e.unlock]); }
function openCodex(back) { codexBack = back || null; showScreen('scrCodex'); renderCodex(); }
$('bCodexClose').onclick = () => { if (codexBack) codexBack(); else closeScreens(); };
function renderCodex() {
  const cats = [...new Set(CODEX.map(e => e.cat))];
  $('codexList').innerHTML = cats.map(cat => `<div class="cat">${esc(cat.toUpperCase())}</div>` + CODEX.filter(e => e.cat === cat).map(e => codexOpen(e) ? `<div class="e ${codexSel === e.id ? 'sel' : ''}" data-e="${e.id}">${esc(e.title)}</div>` : `<div class="e locked">???</div>`).join('')).join('');
  $('codexList').querySelectorAll('.e[data-e]').forEach(d => d.onclick = () => { codexSel = d.dataset.e; renderCodex(); });
  const e = CODEX.find(x => x.id === codexSel);
  $('codexText').innerHTML = `<h3 class="cz">${esc(e.title)}</h3>` + e.text.map(t => `<p>${esc(t)}</p>`).join('');
}

// ---- map and fast travel
function openMap() { showScreen('scrMap'); drawMap(); }
$('bMapClose').onclick = closeScreens;
const mapC = $('mapCanvas'), mapX = mapC.getContext('2d');
let mapSpots = [];
function drawMap() {
  const W = mapC.width, s = W / 640, X = x => (x + 320) * s, Y = z => (z + 320) * s;
  const g = mapX.createLinearGradient(0, 0, W, W); g.addColorStop(0, '#3a2228'); g.addColorStop(1, '#7a4a2a');
  mapX.fillStyle = g; mapX.fillRect(0, 0, W, W);
  for (let x = 0; x < W; x += 12) for (let y = 0; y < W; y += 12) { const h = heightAt(x / s - 320, y / s - 320); if (h > 12) { mapX.fillStyle = `rgba(30,16,14,${Math.min(0.8, (h - 12) / 30)})`; mapX.fillRect(x, y, 12, 12); } }
  mapX.strokeStyle = 'rgba(255,200,150,.07)';
  for (let i = 0; i <= 8; i++) { mapX.beginPath(); mapX.moveTo(i * W / 8, 0); mapX.lineTo(i * W / 8, W); mapX.stroke(); mapX.beginPath(); mapX.moveTo(0, i * W / 8); mapX.lineTo(W, i * W / 8); mapX.stroke(); }
  mapSpots = [];
  const canTravel = !G.siege && !G.actors.some(a => a.team === 'enemy' && !a.dead && a.target === G.player);
  mapX.textAlign = 'center'; mapX.font = '600 18px Cinzel, serif';
  for (const f of FORTRESSES) {
    const st = N.fort(f.id), x = X(f.pos[0]), y = Y(f.pos[1]), w = FORT_HALF * 2 * s;
    mapX.fillStyle = st.owner === 'player' ? '#2a5a8a' : st.locked ? '#4a3a4a' : '#' + TRIBES[f.tribe].color.toString(16).padStart(6, '0');
    mapX.fillRect(x - w / 2, y - w / 2, w, w); mapX.strokeStyle = '#000'; mapX.strokeRect(x - w / 2, y - w / 2, w, w);
    mapX.fillStyle = '#f1e2c8'; mapX.fillText(f.name + (st.owner === 'player' ? ' ✓' : st.locked ? ' (sealed)' : ''), x, y - w / 2 - 8);
    if (st.owner === 'player' && canTravel) mapSpots.push({ x, y, r: w / 2, pos: world.forts[f.id].center.clone().addScaledVector(world.forts[f.id].gateDir, 20), name: f.name });
  }
  mapX.fillStyle = '#7fd8ff'; mapX.beginPath(); mapX.arc(X(CAMP.x), Y(CAMP.z), 9, 0, 6.3); mapX.fill(); mapX.fillText('Vel Camp', X(CAMP.x), Y(CAMP.z) - 14);
  if (canTravel) mapSpots.push({ x: X(CAMP.x), y: Y(CAMP.z), r: 16, pos: CAMP.clone().add(new THREE.Vector3(0, 0, 6)), name: 'Vel Camp' });
  mapX.font = '600 13px Rajdhani, sans-serif';
  for (const st of stationState) {
    const F = N.fort(st.fort); if (F.owner !== 'enemy' || F.locked) continue;
    const c = st.captainId && N.get(st.captainId), x = X(st.pos.x), y = Y(st.pos.z);
    mapX.fillStyle = c ? (c.id === N.s.targetId ? '#ffd75a' : '#ff7a4a') : '#8a5a4a';
    mapX.beginPath(); mapX.moveTo(x, y - 8); mapX.lineTo(x + 7, y + 6); mapX.lineTo(x - 7, y + 6); mapX.fill();
    if (c) { mapX.fillStyle = '#f1e2c8'; mapX.fillText(c.name + (c.rank === 'warlord' ? ' (W)' : ''), x, y + 20); }
  }
  mapX.fillStyle = '#6fe0d6';
  world.echoSpots.forEach((e, i) => { if (!N.s.echoesTaken.includes(i)) { mapX.fillRect(X(e.x) - 4, Y(e.z) - 4, 8, 8); } });
  const p = G.player.pos; mapX.fillStyle = '#fff'; mapX.beginPath(); mapX.arc(X(p.x), Y(p.z), 7, 0, 6.3); mapX.fill(); mapX.strokeStyle = '#000'; mapX.stroke();
  // the sun, where it always is
  mapX.fillStyle = 'rgba(255,120,60,.85)'; mapX.font = '600 14px Cinzel'; mapX.fillText('→ Dayside (the sun)', W - 110, W - 16);
  $('mapHint').textContent = canTravel ? 'Tap the camp or a fortress you hold to travel there.' : 'You cannot travel during a fight or siege.';
}
mapC.addEventListener('click', e => {
  const r = mapC.getBoundingClientRect(), x = (e.clientX - r.left) * mapC.width / r.width, y = (e.clientY - r.top) * mapC.height / r.height;
  const s = mapSpots.find(m => Math.hypot(m.x - x, m.y - y) < m.r + 10);
  if (!s) return;
  for (const a of G.actors) if (a.team === 'enemy' || (a.team === 'ally' && !a.cap)) a.remove();
  for (const st of stationState) { st.active = false; st.actors = []; }
  G.player.pos.copy(s.pos); G.player.pos.y = heightAt(s.pos.x, s.pos.z);
  for (const a of G.actors) if (a.team === 'ally') a.pos.copy(s.pos).add(new THREE.Vector3(rnd(-3, 3), 0, rnd(-3, 3)));
  feed(`You travel to ${s.name}.`, 'good'); closeScreens();
});

// ---- war table at camp: upgrades and the chronicle
const UPS = [['hp', 'Vitality', 'Thirty-five more health.'], ['dmg', 'Edge', 'Every strike and shot hits harder.'], ['might', 'Resonance', 'Might builds a quarter faster.'], ['army', 'Command', 'One more captain joins each siege.']];
function openWarTable() {
  G.player.hp = G.player.maxHp;
  const u = ps().up;
  dialog(`<h2 class="cz">The War Table</h2><p class="sub" style="color:var(--dim)">Shards of ashglass taken from the fallen. Spend them to strengthen Vel. You have <b style="color:var(--gold)">${ps().shards}</b>.</p>
    <div class="ups">${UPS.map(([k, n, d]) => { const cost = (u[k] + 1) * 12; return `<div class="up"><b>${n}</b><div class="pips">${'◆'.repeat(u[k])}${'◇'.repeat(5 - u[k])}</div><div style="font-size:14px">${d}</div><div class="btns"><button data-u="${k}" ${u[k] >= 5 || ps().shards < cost ? 'disabled' : ''}>${u[k] >= 5 ? 'Mastered' : `Buy · ${cost}`}</button></div></div>`; }).join('')}</div>
    <h3 class="cz" style="margin-top:18px">Chronicle of the Belt</h3>
    ${N.s.chronicle.slice(0, 8).map(e => `<div class="ev">${esc(e.text)}</div>`).join('') || '<p style="color:var(--dim)">Nothing yet.</p>'}
    <div class="btns"><button class="pri" id="wClose">Close</button><button id="wArmy">Your Army</button></div>`);
  $('dlgBox').querySelectorAll('button[data-u]').forEach(b => b.onclick = () => {
    const k = b.dataset.u, cost = (u[k] + 1) * 12; if (ps().shards < cost || u[k] >= 5) return;
    ps().shards -= cost; u[k]++; N.save(); snd.level();
    G.player.maxHp = maxHp(); G.player.hp = G.player.maxHp;
    openWarTable();
  });
  $('wClose').onclick = closeScreens; $('wArmy').onclick = () => openLineup('army');
}

// ---- death
function showDeath(killer, ev, siegeLost) {
  mode = 'dead';
  const who = killer && !killer.grunt ? `${N.full(killer)}` : 'a nameless soldier';
  dialog(`<h2 class="cz" style="color:var(--bad)">Sorin Vel has fallen</h2><p>Killed by ${esc(who)}.${siegeLost ? ` The siege of ${esc(fortName(siegeLost))} is broken.` : ''}</p>
    <p style="color:var(--glass)"><i>“${esc(pick(IMRE.death))}”</i></p>
    <h3 class="cz" style="font-size:16px">While you lay in the glass</h3>
    ${ev.map(e => `<div class="ev">${esc(e)}</div>`).join('') || '<div class="ev">Nothing changed. That is its own kind of warning.</div>'}
    <div class="btns"><button class="pri" id="dRise">Rise</button><button id="dLine">See the Lineup</button></div>`);
  const rise = () => {
    for (const a of G.actors) a.remove(); G.actors.length = 0;
    for (const st of stationState) { st.active = false; st.actors = []; }
    for (const pr of projectiles) scene.remove(pr.mesh); projectiles.length = 0;
    lockT = null; P.might = Math.min(P.might, 1);
    assignStations(); spawnPlayer(); spawnBodyguards();
    mode = 'play'; closeScreens(); mode = 'play';
  };
  $('dRise').onclick = rise;
  $('dLine').onclick = () => { rise(); openLineup(); };
}

// ---- the ending
function showEnding() {
  dialog(`<h2 class="cz">The Hollow Throne</h2>
    <p>The Viceroy is dead. In the vault under the Citadel the four shards of the Hollow Throne stand in a ring, humming, waiting for a crown to be set among them. The shard in your chest is the crown, or what is left of it.</p>
    <p>Imre says: <i>“Every torc on Qareth will hear whatever you sing now. You could keep them. You could break them. I will not choose for you.”</i></p>
    <div class="btns" style="flex-direction:column;align-items:stretch"><button class="vel" id="eC">Wear the Dustcrown — rule every torc in the Belt</button><button class="pri" id="eS">Sing the breaking note — shatter every torc, including your own army's</button></div>`);
  $('eC').onclick = () => endingText('crown'); $('eS').onclick = () => endingText('shatter');
}
function endingText(k) {
  N.s.ended = k; N.save();
  const E = ENDINGS[k];
  dialog(`<h2 class="cz">${esc(E.title)}</h2>${E.text.map(t => `<p>${esc(t)}</p>`).join('')}<p style="color:var(--dim)">Captains bound: ${ps().binds} · Captains killed: ${ps().kills} · Deaths: ${ps().deaths}</p>
    <div class="btns"><button class="pri" id="eB">Return to the Belt</button><button id="eT">Title</button></div>`);
  $('eB').onclick = closeScreens; $('eT').onclick = openTitle;
}

// ================================================================ boot
buildEchoes();
if (TOUCH) {
  import('./touch.js').then(m => m.initTouch({ act, joy, lookBy: (dx, dy) => lookBy(dx, dy, 0.006 * SET.sens), open: { lineup: () => openLineup(), map: openMap, codex: () => openCodex(), pause: openPause }, isPlaying: () => mode === 'play' }));
}
$('loading').remove();
openTitle();
loop();

// expose a little for testing from the console
window.__dc = { G, N, P, act, get mode() { return mode; }, startSiege, openLineup };
