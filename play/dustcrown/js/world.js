// Dustcrown — the Ember Belt: dunes, glass, the fixed red sun, the aurora, and the four fortresses.
import * as THREE from 'three';
import { FORTRESSES, TRIBES } from './lore.js';

export const SIZE = 640, HALF = SIZE / 2;
export const FORT_HALF = 34, WALL_H = 9, WALL_T = 3, GATE_W = 10;
export const CAMP = new THREE.Vector3(0, 0, 14);
export const SUN_DIR = new THREE.Vector3(0.82, 0.13, 0.55).normalize();

// ---------------------------------------------------------------- noise
function hash(x, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }

const FLATS = []; // [x, z, radius, height]
for (const f of FORTRESSES) FLATS.push([f.pos[0], f.pos[1], FORT_HALF + 14, 0]);
FLATS.push([CAMP.x, CAMP.z, 22, 0]);

function rawHeight(x, z) {
  // dunes walk west under a steady cold-to-hot wind: long ridges across z, broken by noise
  const n = fbm(x * 0.012, z * 0.012);
  const ridge = Math.sin(x * 0.045 + z * 0.018 + n * 5) * 0.5 + 0.5;
  let h = Math.pow(ridge, 2.2) * 5.5 * (0.4 + n) + fbm(x * 0.04 + 9, z * 0.04) * 2.5;
  // the Spine: mountains at the edge of the playable Belt
  const e = Math.max(Math.abs(x), Math.abs(z));
  if (e > HALF - 70) h += Math.pow((e - (HALF - 70)) / 70, 2) * 60 * (0.7 + fbm(x * 0.03, z * 0.03) * 0.6);
  return h;
}
export function heightAt(x, z) {
  let h = rawHeight(x, z);
  for (const [fx, fz, r, fh] of FLATS) {
    const d = Math.hypot(x - fx, z - fz);
    if (d < r + 26) { const t = THREE.MathUtils.smoothstep(d, r, r + 26); h = fh + (h - fh) * t; }
  }
  return h;
}

// ---------------------------------------------------------------- colliders: axis-aligned boxes and circles in the xz plane
export class Colliders {
  constructor() { this.boxes = []; this.circles = []; }
  box(minX, minZ, maxX, maxZ, tag) { const b = { minX, minZ, maxX, maxZ, tag, on: true }; this.boxes.push(b); return b; }
  circle(x, z, r) { this.circles.push({ x, z, r }); }
  // push a circle of radius r at p out of everything; returns true if it hit something
  resolve(p, r) {
    let hit = false;
    for (const b of this.boxes) {
      if (!b.on) continue;
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX)), cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        hit = true;
        if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { // centre inside the box: leave by the nearest face
          const o = [p.x - b.minX, b.maxX - p.x, p.z - b.minZ, b.maxZ - p.z]; const m = Math.min(...o);
          if (m === o[0]) p.x = b.minX - r; else if (m === o[1]) p.x = b.maxX + r; else if (m === o[2]) p.z = b.minZ - r; else p.z = b.maxZ + r;
        }
      }
    }
    for (const c of this.circles) {
      const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), k = (rr - d) / d; p.x += dx * k; p.z += dz * k; hit = true; }
    }
    const lim = HALF - 12; p.x = Math.max(-lim, Math.min(lim, p.x)); p.z = Math.max(-lim, Math.min(lim, p.z));
    return hit;
  }
  // is the straight line from a to b blocked by a wall? (used by AI and the sling)
  blocked(a, b) {
    for (const bx of this.boxes) {
      if (!bx.on) continue;
      let t0 = 0, t1 = 1; const dx = b.x - a.x, dz = b.z - a.z;
      const clip = (p, q) => { if (Math.abs(p) < 1e-9) return q >= 0; const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; };
      if (clip(-dx, a.x - bx.minX) && clip(dx, bx.maxX - a.x) && clip(-dz, a.z - bx.minZ) && clip(dz, bx.maxZ - a.z) && t0 <= t1) return true;
    }
    return false;
  }
}

// ---------------------------------------------------------------- the world
export class World {
  constructor(scene, { low }) {
    this.scene = scene; this.low = low;
    this.col = new Colliders();
    this.forts = {}; this.stations = []; this.echoSpots = [];
    this.anim = [];
    this.buildSky();
    this.buildTerrain();
    this.buildCamp();
    for (const f of FORTRESSES) this.buildFort(f);
    this.buildScatter();
  }

  buildSky() {
    const geo = new THREE.SphereGeometry(900, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: SUN_DIR }, t: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `
        uniform vec3 sun; uniform float t; varying vec3 vD;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec3 d = normalize(vD);
          float s = max(dot(d, sun), 0.);
          float up = clamp(d.y, -0.2, 1.);
          vec3 zen = vec3(0.07,0.05,0.14);
          vec3 hor = mix(vec3(0.33,0.17,0.22), vec3(0.95,0.42,0.2), pow(s, 3.));
          vec3 col = mix(hor, zen, pow(max(up,0.), 0.55));
          col += vec3(1.,0.45,0.2) * pow(s, 40.) * 0.9;
          col += vec3(1.,0.6,0.35) * pow(s, 600.) * 3.;
          // the Stormcap: auroral curtains, strongest away from the sun
          float band = sin(d.x*6. + t*0.07 + sin(d.z*9. + t*0.05)*1.6) * sin(d.z*4. - t*0.04);
          float a = smoothstep(0.35, 1., band) * smoothstep(0.08, 0.45, up) * (1. - smoothstep(0.75, 1., up));
          a *= 0.55 + 0.45*sin(d.x*40. + d.z*31. + t*0.6);
          col += mix(vec3(0.1,0.9,0.55), vec3(0.6,0.25,0.95), smoothstep(0.2,0.6,up)) * a * 0.42 * (1. - s);
          // stars on the dark side
          vec2 g = floor(d.xz / max(d.y,0.05) * 160.);
          col += step(0.9975, h(g)) * smoothstep(0.2, 0.7, up) * (1. - s) * 0.8;
          gl_FragColor = vec4(col, 1.);
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat); this.scene.add(this.sky);
    this.anim.push(t => { mat.uniforms.t.value = t; });
    // the sun disc, huge and red, sitting on the horizon forever
    const sunTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,220,170,1)'); gr.addColorStop(0.42, 'rgba(255,120,60,1)'); gr.addColorStop(0.5, 'rgba(255,90,40,.6)'); gr.addColorStop(1, 'rgba(255,60,30,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
    })();
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, depthWrite: false, fog: false, transparent: true }));
    sun.scale.set(260, 260, 1); sun.position.copy(SUN_DIR).multiplyScalar(850);
    this.sunSprite = sun; this.scene.add(sun);
  }

  buildTerrain() {
    const seg = this.low ? 128 : 200;
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const sand = new THREE.Color(0xc98c55), sand2 = new THREE.Color(0xa86a3e), glass = new THREE.Color(0x3c5a5c), rock = new THREE.Color(0x5a3c2e), shade = new THREE.Color(0x6a3e3a);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = heightAt(x, z); pos.setY(i, h);
      const n = fbm(x * 0.05, z * 0.05, 3);
      c.copy(sand).lerp(sand2, n);
      const g = fbm(x * 0.008 + 40, z * 0.008 - 13, 3);
      if (g > 0.58 && h < 4) c.lerp(glass, Math.min(1, (g - 0.58) * 6));
      if (h > 14) c.lerp(rock, Math.min(1, (h - 14) / 20));
      // slopes facing away from the sun sit in long shadow
      const dx = heightAt(x + 1, z) - heightAt(x - 1, z), dz = heightAt(x, z + 1) - heightAt(x, z - 1);
      const lit = THREE.MathUtils.clamp(0.6 - (dx * SUN_DIR.x + dz * SUN_DIR.z) * 0.6, 0, 1);
      c.lerp(shade, (1 - lit) * 0.35);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0.0 });
    this.terrain = new THREE.Mesh(geo, mat); this.terrain.receiveShadow = !this.low;
    this.scene.add(this.terrain);
  }

  // ---------------------------------------------------------------- helpers to place static pieces
  mesh(geo, mat, x, y, z, ry = 0, shadow = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry;
    if (!this.low && shadow) { m.castShadow = true; m.receiveShadow = true; }
    this.scene.add(m); return m;
  }

  buildCamp() {
    const tent = new THREE.MeshStandardMaterial({ color: 0x8a7a64, roughness: 0.95 });
    const cloth = new THREE.MeshStandardMaterial({ color: 0x2e4c6a, roughness: 0.9 });
    const coneG = new THREE.ConeGeometry(3.2, 4, 6);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 0.3, x = CAMP.x + Math.cos(a) * 11, z = CAMP.z + Math.sin(a) * 11;
      this.mesh(coneG, i % 2 ? tent : cloth, x, heightAt(x, z) + 2, z, a);
      this.col.circle(x, z, 2.6);
    }
    // the glass table: where Vel's war is planned
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x5ad0c8, emissive: 0x1a6a66, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.85 });
    const t = this.mesh(new THREE.CylinderGeometry(2.4, 2.6, 1.0, 8), tableMat, CAMP.x, 0.5, CAMP.z - 4);
    this.col.circle(CAMP.x, CAMP.z - 4, 2.6);
    this.campTable = t;
    // the banner of Vel: a blue field with a white crescent of glass
    const pole = this.mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a1e }), CAMP.x + 5, 4.5, CAMP.z - 6);
    const flag = this.mesh(new THREE.PlaneGeometry(3, 4.2, 6, 1), new THREE.MeshStandardMaterial({ color: 0x24507a, side: THREE.DoubleSide, emissive: 0x0a1a2a }), CAMP.x + 6.5, 6.6, CAMP.z - 6, 0, false);
    const fpos = flag.geometry.attributes.position, base = Float32Array.from(fpos.array);
    this.anim.push(tm => { for (let i = 0; i < fpos.count; i++) { const x = base[i * 3]; fpos.setZ(i, Math.sin(tm * 3 + x * 2) * 0.25 * (x + 1.5) / 3); } fpos.needsUpdate = true; });
    this.fire(CAMP.x, CAMP.z + 3, 0xffa040);
  }

  fire(x, z, color) {
    const y = heightAt(x, z);
    this.mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 8), new THREE.MeshStandardMaterial({ color: 0x2a2220 }), x, y + 0.3, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.6, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
    flame.position.set(x, y + 1.3, z); this.scene.add(flame);
    this.anim.push(t => { flame.scale.set(1 + Math.sin(t * 13 + x) * 0.15, 1 + Math.sin(t * 9 + z) * 0.25, 1); });
    if (!this.low) { const l = new THREE.PointLight(color, 25, 16, 1.6); l.position.set(x, y + 2, z); this.scene.add(l); }
  }

  buildFort(f) {
    const [fx, fz] = f.pos, tribe = TRIBES[f.tribe];
    const wallMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x8b6a52).lerp(new THREE.Color(tribe.color), 0.25), roughness: 0.9 });
    const trimMat = new THREE.MeshStandardMaterial({ color: tribe.trim, roughness: 0.8 });
    const glowMat = new THREE.MeshStandardMaterial({ color: tribe.glow, emissive: tribe.glow, emissiveIntensity: 1.2 });
    // the gate faces the middle of the Belt
    const gx = Math.abs(fx) > Math.abs(fz) ? -Math.sign(fx) : 0, gz = gx ? 0 : -Math.sign(fz);
    const F = { def: f, center: new THREE.Vector3(fx, 0, fz), gateDir: new THREE.Vector3(gx, 0, gz), group: new THREE.Group(), points: [], gateHp: 1 };
    this.scene.add(F.group);
    const S = FORT_HALF, T = WALL_T, H = WALL_H;
    const wall = (x0, z0, x1, z1) => {
      const w = Math.max(x1 - x0, T), d = Math.max(z1 - z0, T);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wallMat);
      m.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2);
      if (!this.low) { m.castShadow = m.receiveShadow = true; }
      F.group.add(m);
      // crenellations
      const n = Math.floor(Math.max(w, d) / 3);
      for (let i = 0; i < n; i++) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(w > d ? 1.4 : T + 0.2, 1.2, w > d ? T + 0.2 : 1.4), trimMat);
        c.position.set(w > d ? x0 + 1.5 + i * 3 : (x0 + x1) / 2, H + 0.6, w > d ? (z0 + z1) / 2 : z0 + 1.5 + i * 3);
        F.group.add(c);
      }
      this.col.box(Math.min(x0, x1) - (w === T ? T / 2 : 0), Math.min(z0, z1) - (d === T ? T / 2 : 0), Math.max(x0, x1) + (w === T ? T / 2 : 0), Math.max(z0, z1) + (d === T ? T / 2 : 0));
    };
    const G = GATE_W / 2;
    // four sides, one with a gap for the gate
    const sides = [
      { dir: [0, -1], seg: [[fx - S, fz - S, fx + S, fz - S]] },
      { dir: [0, 1], seg: [[fx - S, fz + S, fx + S, fz + S]] },
      { dir: [-1, 0], seg: [[fx - S, fz - S, fx - S, fz + S]] },
      { dir: [1, 0], seg: [[fx + S, fz - S, fx + S, fz + S]] },
    ];
    for (const s of sides) {
      const [x0, z0, x1, z1] = s.seg[0];
      if (s.dir[0] === gx && s.dir[1] === gz) {
        if (gx === 0) { wall(x0, z0, fx - G, z1); wall(fx + G, z0, x1, z1); }
        else { wall(x0, z0, x1, fz - G); wall(x0, fz + G, x1, z1); }
      } else wall(x0, z0, x1, z1);
    }
    // corner towers
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = fx + cx * S, z = fz + cz * S;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, H + 6, 8), wallMat); tw.position.set(x, (H + 6) / 2, z);
      if (!this.low) tw.castShadow = true;
      F.group.add(tw);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4, 8), trimMat); cap.position.set(x, H + 8, z); F.group.add(cap);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), glowMat); gl.position.set(x, H + 10.5, z); F.group.add(gl);
      this.col.circle(x, z, 4.2);
      F.towerTops = F.towerTops || []; F.towerTops.push(new THREE.Vector3(x, H + 7, z));
    }
    // the gate
    const gp = new THREE.Vector3(fx + gx * S, 0, fz + gz * S);
    const gateMesh = new THREE.Mesh(new THREE.BoxGeometry(gx ? T * 0.8 : GATE_W, H - 1, gx ? GATE_W : T * 0.8), new THREE.MeshStandardMaterial({ color: 0x3e2c20, roughness: 0.7, metalness: 0.4 }));
    gateMesh.position.set(gp.x, (H - 1) / 2, gp.z); F.group.add(gateMesh);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(gx ? T + 1 : GATE_W + 3, 2.5, gx ? GATE_W + 3 : T + 1), trimMat); arch.position.set(gp.x, H + 0.5, gp.z); F.group.add(arch);
    F.gateMesh = gateMesh; F.gatePos = gp;
    F.gateBox = this.col.box(gp.x - (gx ? T / 2 : G), gp.z - (gx ? G : T / 2), gp.x + (gx ? T / 2 : G), gp.z + (gx ? G : T / 2), 'gate');
    // banners over the gate
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5), new THREE.MeshStandardMaterial({ color: tribe.color, side: THREE.DoubleSide, emissive: tribe.trim }));
    ban.position.set(gp.x + gx * 1.8 + (gx ? 0 : 7), H - 2.5, gp.z + gz * 1.8 + (gz ? 0 : 7)); ban.rotation.y = gx ? Math.PI / 2 : 0; F.group.add(ban);
    F.banners = [ban];
    const ban2 = ban.clone(); ban2.position.set(gp.x + gx * 1.8 - (gx ? 0 : 7), H - 2.5, gp.z + gz * 1.8 - (gz ? 0 : 7)); F.group.add(ban2); F.banners.push(ban2);
    // the keep, where the Overlord holds a shard of the Hollow Throne
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(6, 7.5, 16, 8), wallMat); keep.position.set(fx, 8, fz);
    if (!this.low) keep.castShadow = true;
    F.group.add(keep);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2, 12, 5), new THREE.MeshStandardMaterial({ color: 0x60d8d0, emissive: 0x1c7a74, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.85 }));
    spire.position.set(fx, 22, fz); F.group.add(spire); F.spire = spire;
    this.col.circle(fx, fz, 7.5);
    // the throne ring in front of the keep: where the overlord makes their stand
    F.throne = new THREE.Vector3(fx + gx * 14, 0, fz + gz * 14);
    // three capture points
    const side = new THREE.Vector3(gz, 0, -gx);
    const pts = [
      F.center.clone().addScaledVector(F.gateDir, 18).addScaledVector(side, 20),
      F.center.clone().addScaledVector(F.gateDir, 18).addScaledVector(side, -20),
      F.center.clone().addScaledVector(F.gateDir, -20),
    ];
    for (const p of pts) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.08, p.z); F.group.add(ring);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 7, 6), trimMat); post.position.set(p.x, 3.5, p.z); F.group.add(post);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshStandardMaterial({ color: tribe.color, side: THREE.DoubleSide })); flag.position.set(p.x + 1.2, 6, p.z); F.group.add(flag);
      F.points.push({ pos: p, ring, flag, owner: 'enemy', progress: 0 });
    }
    // braziers in the courtyard
    if (!this.low) { this.fire(fx + side.x * 10 + gx * 6, fz + side.z * 10 + gz * 6, tribe.glow); }
    // stations: captains camp out in the dunes around their fortress
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + hash(i, fx) * 0.6;
      const r = 66 + hash(fz, i) * 34;
      let x = fx + Math.cos(a) * r, z = fz + Math.sin(a) * r;
      const lim = HALF - 80; x = Math.max(-lim, Math.min(lim, x)); z = Math.max(-lim, Math.min(lim, z));
      if (Math.hypot(x - CAMP.x, z - CAMP.z) < 60) continue;
      const st = { fort: f.id, pos: new THREE.Vector3(x, heightAt(x, z), z), captain: null };
      this.buildStation(st, tribe);
      this.stations.push(st);
    }
    this.forts[f.id] = F;
  }

  buildStation(st, tribe) {
    const { x, z } = st.pos, y = st.pos.y;
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.4, 4), new THREE.MeshStandardMaterial({ color: tribe.color, roughness: 0.95 }));
    tent.position.set(x + 4, y + 1.7, z - 3); tent.rotation.y = 0.7; this.scene.add(tent);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 5), new THREE.MeshStandardMaterial({ color: 0x2a1e16 })); pole.position.set(x - 3, y + 3, z + 2); this.scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshStandardMaterial({ color: tribe.color, side: THREE.DoubleSide, emissive: tribe.trim })); flag.position.set(x - 2.2, y + 4.6, z + 2); this.scene.add(flag);
    this.col.circle(x + 4, z - 3, 2);
  }

  buildScatter() {
    // rock stacks and glass spires (fulgurites, fused by the Hand)
    const rockG = new THREE.DodecahedronGeometry(1, 0), rockM = new THREE.MeshStandardMaterial({ color: 0x6a4434, roughness: 1, flatShading: true });
    const glassG = new THREE.ConeGeometry(0.6, 1, 5), glassM = new THREE.MeshStandardMaterial({ color: 0x6fe0d6, emissive: 0x1d6a66, emissiveIntensity: 0.8, roughness: 0.1, metalness: 0.2, flatShading: true });
    const nR = this.low ? 70 : 120, nG = this.low ? 60 : 110;
    const rocks = new THREE.InstancedMesh(rockG, rockM, nR), spires = new THREE.InstancedMesh(glassG, glassM, nG);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    const clear = (x, z, r) => {
      if (Math.hypot(x - CAMP.x, z - CAMP.z) < 30 + r) return false;
      for (const f of FORTRESSES) if (Math.max(Math.abs(x - f.pos[0]), Math.abs(z - f.pos[1])) < FORT_HALF + 16 + r) return false;
      for (const st of this.stations) if (Math.hypot(x - st.pos.x, z - st.pos.z) < 12 + r) return false;
      return true;
    };
    let i = 0, k = 0;
    while (i < nR && k++ < 4000) {
      const x = (hash(k, 7) - 0.5) * (SIZE - 60), z = (hash(k, 13) - 0.5) * (SIZE - 60), sc = 1.5 + hash(k, 3) * 4.5;
      if (!clear(x, z, sc)) continue;
      p.set(x, heightAt(x, z) + sc * 0.3, z); e.set(hash(k, 1) * 3, hash(k, 2) * 6, 0); q.setFromEuler(e); s.set(sc, sc * (0.7 + hash(k, 5)), sc * (0.8 + hash(k, 9) * 0.5));
      rocks.setMatrixAt(i++, m.compose(p, q, s));
      if (sc > 2.4) this.col.circle(x, z, sc * 0.85);
    }
    rocks.count = i; k = 0; i = 0;
    while (i < nG && k++ < 4000) {
      const x = (hash(k, 77) - 0.5) * (SIZE - 60), z = (hash(k, 113) - 0.5) * (SIZE - 60), sc = 0.8 + hash(k, 31) * 2.2;
      if (!clear(x, z, 1)) continue;
      p.set(x, heightAt(x, z) + sc * 1.6, z); e.set((hash(k, 4) - 0.5) * 0.6, hash(k, 6) * 6, (hash(k, 8) - 0.5) * 0.6); q.setFromEuler(e); s.set(sc, sc * (3 + hash(k, 12) * 4), sc);
      spires.setMatrixAt(i++, m.compose(p, q, s));
    }
    spires.count = i;
    if (!this.low) { rocks.castShadow = true; rocks.receiveShadow = true; }
    this.scene.add(rocks, spires);
    // echo shards: places to pick up intel
    for (let n = 0, kk = 0; n < 16 && kk < 3000; kk++) {
      const x = (hash(kk, 501) - 0.5) * (SIZE - 120), z = (hash(kk, 907) - 0.5) * (SIZE - 120);
      if (!clear(x, z, 4)) continue;
      if (this.echoSpots.some(o => Math.hypot(o.x - x, o.z - z) < 50)) continue;
      this.echoSpots.push(new THREE.Vector3(x, heightAt(x, z), z)); n++;
    }
  }

  setFortOwner(id, owner) {
    const F = this.forts[id];
    const col = owner === 'player' ? 0x24507a : TRIBES[F.def.tribe].color;
    for (const b of F.banners) b.material.color.setHex(col);
    for (const p of F.points) p.flag.material.color.setHex(col);
    if (owner === 'player') { this.openGate(id); F.spire.material.emissive.setHex(0x2a7ad0); }
  }
  openGate(id) { const F = this.forts[id]; F.gateBox.on = false; F.gateMesh.visible = false; }
  closeGate(id) { const F = this.forts[id]; F.gateBox.on = true; F.gateMesh.visible = true; F.gateMesh.position.y = (WALL_H - 1) / 2; }

  update(t) { for (const f of this.anim) f(t); }
}
