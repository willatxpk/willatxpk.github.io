// Dustcrown — bodies and minds: the humanoid model, its animation, and how fighters behave.
import * as THREE from 'three';
import { TRIBES } from './lore.js';
import { heightAt } from './world.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const GEO = {
  torso: box(0.72, 0.78, 0.42), belly: box(0.6, 0.32, 0.36), head: new THREE.SphereGeometry(0.22, 10, 8),
  upper: box(0.2, 0.52, 0.2), lower: box(0.17, 0.5, 0.17), thigh: box(0.24, 0.55, 0.26), shin: box(0.2, 0.55, 0.22), foot: box(0.2, 0.12, 0.34),
  blade: box(0.07, 1.25, 0.16), guard: box(0.38, 0.06, 0.12), pike: box(0.07, 2.6, 0.07), pikeHead: new THREE.ConeGeometry(0.09, 0.4, 4),
  pauld: box(0.36, 0.18, 0.46), crest: box(0.06, 0.32, 0.5), horn: new THREE.ConeGeometry(0.06, 0.38, 4), mask: box(0.36, 0.3, 0.06),
  hood: new THREE.ConeGeometry(0.3, 0.5, 6), cloak: new THREE.PlaneGeometry(0.8, 1.35, 1, 3), sling: box(0.1, 0.1, 0.5),
  ring: new THREE.RingGeometry(0.6, 0.75, 24),
};
const matCache = new Map();
function mat(hex, opts = {}) {
  const k = hex + JSON.stringify(opts);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75, metalness: opts.metal || 0.1, emissive: opts.emissive || 0, emissiveIntensity: opts.ei || 1, side: opts.side || THREE.FrontSide, transparent: !!opts.tr, opacity: opts.op ?? 1 }));
  return matCache.get(k);
}
const SKIN = [0x8d5a3c, 0x6b4128, 0xb07a52, 0x4e2e1c, 0xc49270];

// palettes by side: the player is Vel blue, allies keep their tribe colours with a Vel sash
export function buildBody({ tribe = 'saltborn', kind = 'grunt', ally = false, player = false, look = {}, weapon = 'blade' }) {
  const T = TRIBES[tribe] || TRIBES.saltborn;
  const main = player ? 0x2a4a6e : T.color, trim = player ? 0x141c26 : T.trim, glow = player ? 0x7fd8ff : T.glow;
  const skin = SKIN[(look.skin ?? Math.floor(Math.random() * SKIN.length)) % SKIN.length];
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (parent, g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const hips = new THREE.Group(); hips.position.y = 1.0; body.add(hips);
  const chest = new THREE.Group(); chest.position.y = 0.12; hips.add(chest);
  add(chest, GEO.belly, mat(trim), 0, 0.08, 0);
  add(chest, GEO.torso, mat(main), 0, 0.5, 0);
  const torc = add(chest, new THREE.TorusGeometry(0.14, 0.035, 6, 12), mat(glow, { emissive: glow, ei: 1.4 }), 0, 0.92, 0); torc.rotation.x = Math.PI / 2;
  const head = new THREE.Group(); head.position.y = 1.08; chest.add(head);
  add(head, GEO.head, mat(skin), 0, 0, 0);
  const helm = look.helm ?? 0;
  if (player) {
    add(head, GEO.hood, mat(0x1d2c3e), 0, 0.12, -0.04);
    add(head, box(0.34, 0.12, 0.05), mat(0x88e6ff, { emissive: 0x3aa8d8, ei: 0.9 }), 0, -0.02, 0.2);
  } else if (kind !== 'grunt' || helm) {
    if (helm === 0 || tribe === 'cinderkin') add(head, GEO.mask, mat(glow, { emissive: glow, ei: 0.5, metal: 0.4 }), 0, 0, 0.2);
    if (helm === 1 || tribe === 'ironvow') { add(head, box(0.48, 0.28, 0.48), mat(trim, { metal: 0.6 }), 0, 0.08, 0); add(head, GEO.crest, mat(main), 0, 0.32, 0); }
    if (helm === 2 || tribe === 'hushmarked') add(head, GEO.hood, mat(trim), 0, 0.12, -0.04);
    if (helm === 3 || tribe === 'saltborn') { const h1 = add(head, GEO.horn, mat(0xe6d6b0), 0.16, 0.2, 0); h1.rotation.z = -0.5; const h2 = add(head, GEO.horn, mat(0xe6d6b0), -0.16, 0.2, 0); h2.rotation.z = 0.5; }
  } else {
    add(head, box(0.46, 0.14, 0.46), mat(trim), 0, 0.12, 0);
  }
  const limb = (side, upperG, lowerG, mm, y, isArm) => {
    const sh = new THREE.Group(); sh.position.set(side * (isArm ? 0.46 : 0.17), y, 0); (isArm ? chest : hips).add(sh);
    add(sh, upperG, mm, 0, -0.27, 0);
    const el = new THREE.Group(); el.position.y = -0.54; sh.add(el);
    add(el, lowerG, isArm ? mat(skin) : mm, 0, -0.26, 0);
    if (!isArm) add(el, GEO.foot, mat(trim), 0, -0.55, 0.07);
    return { sh, el };
  };
  const armR = limb(-1, GEO.upper, GEO.lower, mat(main), 0.82, true);
  const armL = limb(1, GEO.upper, GEO.lower, mat(main), 0.82, true);
  const legR = limb(-1, GEO.thigh, GEO.shin, mat(trim), 0, false);
  const legL = limb(1, GEO.thigh, GEO.shin, mat(trim), 0, false);
  if (kind !== 'grunt' || player) {
    for (const s of [-1, 1]) { const p = add(chest, GEO.pauld, mat(player ? 0x3a5a80 : trim, { metal: 0.5 }), s * 0.48, 0.86, 0); p.rotation.z = s * -0.25; }
  }
  // weapon in the right hand
  const hand = new THREE.Group(); hand.position.y = -0.52; armR.el.add(hand);
  let weaponMesh;
  if (weapon === 'pike') {
    weaponMesh = new THREE.Group();
    add(weaponMesh, GEO.pike, mat(0x3a2a1c), 0, 0.3, 0);
    add(weaponMesh, GEO.pikeHead, mat(0xc8d0d8, { metal: 0.8 }), 0, 1.75, 0);
    weaponMesh.rotation.x = Math.PI / 2; hand.add(weaponMesh);
  } else {
    weaponMesh = new THREE.Group();
    const bladeCol = player ? 0x9fe8ff : 0xb8b0a4;
    add(weaponMesh, GEO.blade, mat(bladeCol, { metal: 0.8, emissive: player ? 0x2a7aa0 : 0, ei: 0.6 }), 0, 0.68, 0);
    add(weaponMesh, GEO.guard, mat(trim, { metal: 0.5 }), 0, 0.06, 0);
    weaponMesh.rotation.x = Math.PI / 2; hand.add(weaponMesh);
  }
  if (weapon === 'sling') { const s = add(armL.el, GEO.sling, mat(0x5a3a22), 0, -0.5, 0.15); s.rotation.x = 0.3; }
  // cloak
  let cloak = null;
  if (player || look.cloak) {
    cloak = new THREE.Mesh(GEO.cloak, mat(player ? 0x1b3550 : trim, { side: THREE.DoubleSide }));
    cloak.position.set(0, 0.25, -0.24); chest.add(cloak);
  }
  // a sash marks a fighter who serves Vel
  const sash = add(chest, box(0.74, 0.12, 0.44), mat(0x3a8ad0, { emissive: 0x1a4a7a, ei: 0.8 }), 0, 0.3, 0);
  sash.rotation.z = 0.5; sash.visible = ally && !player;
  const sc = kind === 'captain' ? (look.size || 1.12) : kind === 'overlord' ? 1.3 : 1;
  root.scale.setScalar(sc);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { root, body, hips, chest, head, armR, armL, legR, legL, weapon: weaponMesh, cloak, torc, sash, scale: sc };
}

// ---------------------------------------------------------------- animation
// anim: { walk, speed, atk: {t,dur,type}, block, hurt, dead, dodge, kneel, cast }
export function poseBody(B, a, dt) {
  const L = THREE.MathUtils.lerp, k = Math.min(1, dt * 14);
  const sw = Math.sin(a.walk) * Math.min(1, a.speed / 6);
  let armR = { x: -0.2 - sw * 0.5, z: 0.1, ex: -0.3 }, armL = { x: sw * 0.5, z: -0.1, ex: -0.3 };
  let legR = { x: sw * 0.75, kx: Math.max(0, -sw) * 0.9 }, legL = { x: -sw * 0.75, kx: Math.max(0, sw) * 0.9 };
  let chestX = Math.min(0.25, a.speed * 0.02), chestY = 0, hipsY = 1.0 + Math.abs(Math.cos(a.walk)) * 0.06 * Math.min(1, a.speed / 6), bodyRX = 0, bodyRZ = 0, bodyY = 0;
  if (a.atk) {
    const p = a.atk.t / a.atk.dur;
    const wind = a.atk.wind ?? 0.45;
    if (a.atk.type === 'heavy' || a.atk.type === 'overhead') {
      if (p < wind) { const q = p / wind; armR = { x: -2.6 * q, z: 0.2, ex: -0.6 * q }; armL = { x: -2.2 * q, z: -0.2, ex: -0.5 }; chestX = -0.25 * q; }
      else { const q = Math.min(1, (p - wind) / 0.25); armR = { x: -2.6 + 3.6 * q, z: 0.2, ex: -0.6 + 0.4 * q }; armL = { x: -2.2 + 3 * q, z: -0.2, ex: -0.3 }; chestX = -0.25 + 0.6 * q; }
    } else if (a.atk.type === 'thrust') {
      const q = p < wind ? p / wind : 1 - (p - wind) / (1 - wind);
      armR = { x: -1.4, z: 0.15, ex: -1.2 + (p < wind ? -0.4 * q : 1.2 * (1 - q)) }; chestY = p < wind ? 0.4 * q : -0.4 * (1 - q);
    } else if (a.atk.type === 'throw') {
      const q = p < wind ? p / wind : 1; armL = { x: -2.6 * (p < wind ? q : 1 - (p - wind) / (1 - wind)), z: -0.3, ex: -0.4 };
    } else { // light slash, alternating sides
      const side = a.atk.side || 1;
      if (p < wind) { const q = p / wind; armR = { x: -1.5, z: 0.2 + side * 1.2 * q, ex: -0.8 }; chestY = side * 0.5 * q; }
      else { const q = Math.min(1, (p - wind) / 0.3); armR = { x: -1.5 + 0.4 * q, z: 0.2 + side * 1.2 - side * 2.2 * q, ex: -0.8 + 0.6 * q }; chestY = side * (0.5 - 1.0 * q); }
    }
  }
  if (a.block > 0) { armR = { x: -1.3, z: 0.9, ex: -1.4 }; armL = { x: -1.2, z: -0.4, ex: -1.6 }; chestX = 0.05; }
  if (a.cast > 0) { armL = { x: -1.6, z: -0.2, ex: -0.1 }; armR = { x: -1.2, z: 0.4, ex: -0.4 }; }
  if (a.hurt > 0) { chestX = -0.35 * a.hurt * 3; armR.x += 0.4; armL.x += 0.4; }
  if (a.kneel > 0) { hipsY = 0.62; legR = { x: -1.5, kx: 2.2 }; legL = { x: 0.2, kx: 1.4 }; chestX = 0.45; armR = { x: 0.3, z: 0.2, ex: -0.2 }; armL = { x: 0.2, z: -0.2, ex: -0.4 }; }
  if (a.stun > 0) { chestX = 0.3; armR = { x: 0.2, z: 0.3, ex: -0.2 }; armL = { x: 0.2, z: -0.3, ex: -0.2 }; bodyRZ = Math.sin(a.walk * 0.5 + a.stun * 8) * 0.08; }
  if (a.dodge > 0) { bodyRX = (1 - a.dodge) * Math.PI * 2; hipsY = 0.6; legR = { x: -1.6, kx: 2.2 }; legL = { x: -1.6, kx: 2.2 }; armR = { x: -1.6, z: 0.2, ex: -1.4 }; armL = { x: -1.6, z: -0.2, ex: -1.4 }; bodyY = -0.1; }
  if (a.dead > 0) { const q = Math.min(1, a.dead * 2.2); bodyRX = -Math.PI / 2 * q; bodyY = 0.25 * q; armR = { x: -2.8, z: 0.6, ex: 0 }; armL = { x: -2.8, z: -0.6, ex: 0 }; }
  B.armR.sh.rotation.x = L(B.armR.sh.rotation.x, armR.x, k); B.armR.sh.rotation.z = L(B.armR.sh.rotation.z, armR.z, k); B.armR.el.rotation.x = L(B.armR.el.rotation.x, armR.ex, k);
  B.armL.sh.rotation.x = L(B.armL.sh.rotation.x, armL.x, k); B.armL.sh.rotation.z = L(B.armL.sh.rotation.z, armL.z, k); B.armL.el.rotation.x = L(B.armL.el.rotation.x, armL.ex, k);
  B.legR.sh.rotation.x = L(B.legR.sh.rotation.x, legR.x, k); B.legR.el.rotation.x = L(B.legR.el.rotation.x, legR.kx, k);
  B.legL.sh.rotation.x = L(B.legL.sh.rotation.x, legL.x, k); B.legL.el.rotation.x = L(B.legL.el.rotation.x, legL.kx, k);
  B.chest.rotation.x = L(B.chest.rotation.x, chestX, k); B.chest.rotation.y = L(B.chest.rotation.y, chestY, k);
  B.hips.position.y = L(B.hips.position.y, hipsY, k);
  B.body.rotation.x = a.dodge > 0 ? bodyRX : L(B.body.rotation.x, bodyRX, k);
  B.body.rotation.z = L(B.body.rotation.z, bodyRZ, k);
  B.body.position.y = L(B.body.position.y, bodyY, k);
  if (B.cloak) B.cloak.rotation.x = L(B.cloak.rotation.x, 0.15 + a.speed * 0.06, k * 0.5);
}

// ---------------------------------------------------------------- fighters
let NEXT = 1;
export class Actor {
  constructor(G, opts) {
    this.G = G; this.id = NEXT++;
    this.team = opts.team;                     // 'player' | 'enemy' | 'ally'
    this.kind = opts.kind || 'grunt';          // 'player' | 'grunt' | 'archer' | 'captain' | 'overlord'
    this.cap = opts.cap || null;               // captain record from the nemesis system
    this.tribe = opts.tribe || (this.cap && this.cap.tribe) || 'saltborn';
    this.pos = opts.pos.clone(); this.pos.y = heightAt(this.pos.x, this.pos.z);
    this.vel = new THREE.Vector3(); this.yaw = opts.yaw || 0;
    this.maxHp = opts.hp || 60; this.hp = this.maxHp;
    this.dmg = opts.dmg || 8;
    this.speed = opts.speed || (this.kind === 'archer' ? 4.6 : 5.2);
    this.radius = this.cap ? 0.6 : 0.5;
    this.state = 'idle'; this.st = 0;        // state timer
    this.target = null; this.home = opts.home ? opts.home.clone() : this.pos.clone(); this.leash = opts.leash || 40;
    this.aggro = !!opts.aggro; this.alert = 0;
    this.anim = { walk: Math.random() * 6, speed: 0, atk: null, block: 0, hurt: 0, dead: 0, dodge: 0, kneel: 0, stun: 0, cast: 0 };
    this.stun = 0; this.burn = 0; this.burnSrc = null; this.lastHurt = 0; this.dead = false; this.broken = false; this.brokenT = 0;
    this.attackCd = 1 + Math.random() * 1.5; this.circleDir = Math.random() < 0.5 ? -1 : 1;
    this.flags = opts.flags || {};
    this.station = opts.station || null; this.point = opts.point ?? null;
    this.weapon = opts.weapon || (this.kind === 'archer' ? 'sling' : Math.random() < 0.3 && this.kind === 'grunt' ? 'pike' : 'blade');
    this.B = buildBody({ tribe: this.tribe, kind: this.kind, ally: this.team === 'ally', player: this.team === 'player', look: this.cap ? this.cap.look : opts.look || {}, weapon: this.weapon });
    this.B.root.position.copy(this.pos); G.scene.add(this.B.root);
    // a coloured ring at the feet marks rank and side
    if (this.kind !== 'grunt' && this.kind !== 'archer' && this.team !== 'player') {
      this.ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: this.team === 'ally' ? 0x60b0ff : TRIBES[this.tribe].glow, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.05; this.B.root.add(this.ring);
    }
  }
  get isCaptain() { return !!this.cap; }
  has(t) { return this.cap && this.cap.traits.includes(t); }
  setAlly() {
    this.team = 'ally'; this.B.sash.visible = true; this.target = null; this.state = 'idle'; this.stun = 0; this.anim.stun = 0;
    if (this.ring) this.ring.material.color.setHex(0x60b0ff);
  }
  remove() { this.G.scene.remove(this.B.root); this.removed = true; }
  dist(o) { return Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z); }
  face(o, dt, rate = 10) {
    const want = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
    let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
  }
  moveToward(x, z, sp, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    const v = Math.min(sp, d / dt);
    this.vel.x = dx / d * v; this.vel.z = dz / d * v;
    return d;
  }

  // the AI. The player's actor is driven from main.js instead.
  think(dt) {
    const G = this.G;
    this.vel.set(0, 0, 0);
    if (this.dead) return;
    if (this.broken) { this.brokenT -= dt; this.anim.kneel = 1; if (this.brokenT <= 0) this.recover(); return; }
    if (this.stun > 0) { this.stun -= dt; this.anim.stun = this.stun; this.anim.atk = null; return; }
    this.anim.stun = 0;
    if (this.anim.atk) { this.tickAttack(dt); return; }
    this.attackCd -= dt;
    // regenerate between blows
    if (this.has('regen') && G.time - this.lastHurt > 3) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.03 * dt);
    // cowards break and run
    if (this.has('coward') && this.hp < this.maxHp * 0.28 && this.team === 'enemy' && !this.flags.noFlee) {
      if (this.state !== 'flee') { this.state = 'flee'; G.say(this, G.lines('flee')); }
    }
    if (this.state === 'flee') {
      const p = G.player; const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      this.vel.set(dx / d * this.speed * 1.25, 0, dz / d * this.speed * 1.25); this.yaw = Math.atan2(dx, dz);
      if (d > 45) G.captainFled(this);
      return;
    }
    // choose who to fight
    if (!this.target || this.target.dead || this.target.removed || (this.target.team === this.team) || this.st <= 0) {
      this.target = G.pickTarget(this); this.st = 1.2 + Math.random();
    }
    this.st -= dt;
    const t = this.target;
    if (!t) { // nothing to fight: guard post, follow the player or wander home
      if (this.team === 'ally') {
        if (G.allyIdle(this, dt)) return;
        const p = G.player, d = this.dist(p);
        if (d > 5) { this.moveToward(p.pos.x, p.pos.z, d > 14 ? this.speed * 1.6 : this.speed, dt); this.yaw = Math.atan2(this.vel.x, this.vel.z); }
      } else {
        const d = Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z);
        if (d > 3) { this.moveToward(this.home.x, this.home.z, this.speed * 0.6, dt); this.yaw = Math.atan2(this.vel.x, this.vel.z); }
      }
      return;
    }
    const d = this.dist(t);
    this.face(t, dt);
    // leash: enemies give up the chase when lured too far from home (not during a siege)
    if (this.team === 'enemy' && !G.siege && Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z) > this.leash + 30 && d > 12) { this.target = null; this.st = 4; return; }
    const reach = this.weapon === 'pike' ? 3.1 : 2.4;
    if (this.kind === 'archer') {
      if (d < 7) { this.moveToward(this.pos.x - (t.pos.x - this.pos.x), this.pos.z - (t.pos.z - this.pos.z), this.speed, dt); }
      else if (d > 20) this.moveToward(t.pos.x, t.pos.z, this.speed, dt);
      if (this.attackCd <= 0 && d < 26 && !G.world.col.blocked(this.pos, t.pos)) this.startAttack('throw');
      return;
    }
    const mayAttack = this.team !== 'enemy' || this.isCaptain || G.attackToken(this, t);
    if (d > reach + 0.2) {
      if (!mayAttack && d < 7) {
        // circle at a distance, waiting for an opening
        const ang = Math.atan2(this.pos.x - t.pos.x, this.pos.z - t.pos.z) + this.circleDir * 0.6;
        const rr = 5.5;
        this.moveToward(t.pos.x + Math.sin(ang) * rr, t.pos.z + Math.cos(ang) * rr, this.speed * 0.45, dt);
        if (Math.random() < dt * 0.3) this.circleDir *= -1;
      } else this.moveToward(t.pos.x, t.pos.z, d > 10 ? this.speed * 1.35 : this.speed, dt);
    } else if (this.attackCd <= 0 && mayAttack) {
      const r = Math.random();
      this.startAttack(this.isCaptain && r < 0.3 ? 'heavy' : this.weapon === 'pike' ? 'thrust' : 'light');
    } else if (d < 1.4) this.moveToward(this.pos.x - (t.pos.x - this.pos.x), this.pos.z - (t.pos.z - this.pos.z), this.speed * 0.4, dt);
  }
  startAttack(type) {
    const rage = this.has('berserk') && this.hp < this.maxHp * 0.5;
    const base = type === 'heavy' ? 1.15 : type === 'throw' ? 1.1 : 0.95;
    const dur = base * (rage ? 0.7 : 1) * (this.isCaptain ? 0.9 : 1);
    // unblockable: heavy blows from captains, and anything from a captain who cannot be read
    const unblock = type === 'heavy' || this.has('counterproof');
    this.anim.atk = { t: 0, dur, type: type === 'heavy' ? 'overhead' : type, wind: type === 'throw' ? 0.55 : 0.58, hit: false, unblock, side: Math.random() < 0.5 ? 1 : -1 };
    this.attackCd = (this.isCaptain ? 1.2 : 2.2) + Math.random() * (this.isCaptain ? 1 : 1.8);
    if (rage) this.attackCd *= 0.6;
    this.G.onWindup(this);
  }
  tickAttack(dt) {
    const A = this.anim.atk; A.t += dt;
    if (this.target && !this.target.dead && A.t < A.dur * A.wind) this.face(this.target, dt, 6);
    if (!A.hit && A.t >= A.dur * A.wind) {
      A.hit = true;
      if (A.type === 'throw') this.G.throwBolt(this, this.target);
      else this.G.meleeHit(this, A);
    }
    if (A.t >= A.dur) { this.anim.atk = null; this.G.releaseToken(this); }
  }
  recover() { // a broken captain who was left alone gets back up
    this.broken = false; this.anim.kneel = 0; this.hp = this.maxHp * 0.35; this.state = 'idle';
    this.G.say(this, 'Not yet, Vel. Not yet.');
  }
  update(dt) {
    if (this.removed) return;
    const G = this.G;
    if (this.burn > 0) {
      this.burn -= dt;
      if (!this.dead) G.damage(this, this.burnDps * dt, { src: this.burnSrc, fire: true, quiet: true });
      if (!this.flame) { this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.7, depthWrite: false })); this.flame.position.y = 1.4; this.B.root.add(this.flame); }
      this.flame.scale.set(1, 1 + Math.sin(G.time * 20) * 0.3, 1);
    } else if (this.flame) { this.B.root.remove(this.flame); this.flame = null; }
    if (this.dead) { this.anim.dead += dt; this.deadT = (this.deadT || 0) + dt; }
    // move, keep out of walls and out of each other
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    G.world.col.resolve(this.pos, this.radius);
    this.pos.y = heightAt(this.pos.x, this.pos.z);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.anim.speed = THREE.MathUtils.lerp(this.anim.speed, sp, Math.min(1, dt * 8));
    this.anim.walk += dt * (2 + sp * 1.35);
    this.anim.hurt = Math.max(0, this.anim.hurt - dt);
    if (this.anim.dodge > 0) this.anim.dodge = Math.max(0, this.anim.dodge - dt / 0.45);
    if (!this.broken) this.anim.kneel = 0;
    poseBody(this.B, this.anim, dt);
    this.B.root.position.copy(this.pos);
    this.B.root.rotation.y = this.yaw;
    if (this.ring) this.ring.material.opacity = this.dead ? 0 : 0.5 + Math.sin(G.time * 3) * 0.25;
  }
}
