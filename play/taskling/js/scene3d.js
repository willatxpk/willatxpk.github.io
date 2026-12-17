'use strict';
/* ============ Real 3D furniture (three.js) ============
   The walls and floor stay as the perspective-warped HTML planes from room3d.js (so every wallpaper
   and floor pattern works). On top sits a transparent WebGL canvas that uses exactly the same camera,
   and draws every item as a 3D model with lighting and soft shadows. Pictures and rugs are thin
   textured panels; the pet is its drawing standing in the scene (so furniture can hide it).
   If three.js didn't load, room3d.js keeps drawing the flat version. */

const GL_OK = (() => { try { return !new URLSearchParams(location.search).has('flat') && !!window.THREE && !!document.createElement('canvas').getContext('webgl'); } catch { return false; } })();
const T3 = { renderer: null, scene: null, camera: null, items: null, sig: '', petSprite: null, petSig: '', petShadow: null, ghost: null,
  raf: 0, last: 0, sel: null, roomId: null, interactive: false, petCur: null, petManual: false, boingAt: 0, lights: [], ray: null };

/* ---------- materials, shapes ---------- */
const MATS = new Map();
const HIT_MAT = window.THREE ? new THREE.MeshBasicMaterial({ visible: false }) : null;
function mat3(col, o = {}) {
  const k = [col, o.em || '', o.op || '', o.metal || '', o.rough || '', o.flat ? 1 : 0, o.emi || ''].join('|');
  if (MATS.has(k)) return MATS.get(k);
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: o.rough ?? .78, metalness: o.metal ?? 0, flatShading: !!o.flat });
  if (o.em) { m.emissive = new THREE.Color(o.em); m.emissiveIntensity = o.emi ?? .9; }
  if (o.op) { m.transparent = true; m.opacity = o.op; m.depthWrite = false; }
  MATS.set(k, m); return m;
}
function rboxGeo(w, h, d, r) {
  r = Math.max(.2, Math.min(r, w / 2 - .3, h / 2 - .3, d / 2 - .3));
  const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
  s.moveTo(x, y); s.lineTo(x + ww, y); s.lineTo(x + ww, y + hh); s.lineTo(x, y + hh); s.lineTo(x, y);
  const dd = Math.max(.1, d - 2 * r);
  const g = new THREE.ExtrudeGeometry(s, { depth: dd, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, steps: 1 });
  g.translate(0, 0, -dd / 2); return g;
}

/* ---------- 3D models: x centred, z centred on the footprint, y from the floor up (cm) ---------- */
const PALETTE_BOOKS = ['#e76f51', '#2a9d8f', '#e9c46a', '#264653', '#8b5cf6', '#ef476f', '#118ab2', '#f4a261'];
const MODELS = {
  sofa: { d: 90, build({ box, rbox, cyl }, c) {
    rbox(200, 34, 86, 6, 0, 8, 0, c); rbox(200, 50, 22, 7, 0, 35, -32, c);
    for (const s of [-1, 1]) { rbox(22, 34, 86, 7, s * 89, 30, 0, c); rbox(84, 13, 62, 5, s * 43, 42, 8, lt(c)); rbox(70, 34, 12, 5, s * 40, 50, -18, lt(c), { rx: -.12 }); }
    for (const x of [-92, 92]) for (const z of [-36, 36]) cyl(3, 2.4, 8, x, 0, z, WOODD);
  } },
  armchair: { d: 88, build({ rbox, cyl }, c) {
    rbox(90, 32, 84, 6, 0, 8, 0, c); rbox(90, 52, 20, 7, 0, 36, -32, c);
    for (const s of [-1, 1]) rbox(18, 32, 84, 7, s * 36, 30, 0, c);
    rbox(56, 13, 62, 5, 0, 40, 8, lt(c)); rbox(54, 30, 10, 5, 0, 50, -18, lt(c), { rx: -.12 });
    for (const x of [-38, 38]) for (const z of [-34, 34]) cyl(2.6, 2, 8, x, 0, z, WOODD);
  } },
  beanbag: { d: 90, build({ sph }, c) { sph(45, 0, 30, 0, c, { s: [1, .68, 1] }); sph(30, -4, 46, 8, lt(c), { s: [1, .45, 1] }); } },
  bed: { d: 150, build({ box, rbox, cyl }, c) {
    box(206, 26, 146, 0, 8, 0, WOOD); rbox(198, 20, 140, 5, 0, 34, 0, '#f8fafc');
    rbox(140, 9, 144, 4, 28, 48, 0, c); rbox(8, 4, 144, 2, -40, 52, 0, lt(c));
    for (const z of [-34, 34]) rbox(40, 12, 56, 5, -76, 52, z, '#ffffff', { rz: .12 });
    box(8, 100, 150, -103, 0, 0, WOODD); box(8, 52, 150, 103, 0, 0, WOODD);
    for (const x of [-96, 96]) for (const z of [-68, 68]) cyl(3, 3, 8, x, 0, z, WOODD);
  } },
  desk: { d: 70, build({ box }, c) {
    box(140, 4, 70, 0, 72, 0, c); for (const x of [-66, 66]) for (const z of [-31, 31]) if (x < 0) box(4, 72, 4, x, 0, z, WOODD);
    box(44, 72, 66, 46, 0, 0, dk(c)); for (const y of [12, 36, 58]) { box(40, 18, 1, 46, y, 33.2, c); box(12, 1.6, 1.2, 46, y + 12, 34, METAL); }
  } },
  chair: { d: 56, build({ rbox, cyl, box, sph }, c) {
    rbox(46, 8, 46, 3, 0, 44, 0, c); rbox(46, 46, 7, 3, 0, 54, -20, c, { rx: -.08 });
    cyl(2.4, 2.4, 38, 0, 6, 0, METAL); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; box(26, 3, 4, Math.cos(a) * 12, 3, Math.sin(a) * 12, METAL, { ry: -a }); sph(3, Math.cos(a) * 24, 3, Math.sin(a) * 24, BLACK); }
  } },
  stool: { d: 40, build({ cyl, tor }, c) {
    cyl(19, 18, 5, 0, 55, 0, c); for (const x of [-13, 13]) for (const z of [-13, 13]) cyl(1.6, 1.8, 55, x, 0, z, WOODD);
    tor(15, 1, 0, 22, 0, WOODD, { rx: Math.PI / 2 });
  } },
  bookshelf: { d: 34, build({ box }, c) {
    for (const s of [-1, 1]) box(4, 190, 34, s * 43, 0, 0, c);
    box(90, 4, 34, 0, 0, 0, c); box(90, 4, 34, 0, 186, 0, c); box(86, 190, 2, 0, 0, -16, dk(c));
    const rows = [4, 49, 94, 139];
    rows.forEach((y0, r) => { if (r) box(82, 3, 32, 0, y0 - 3, 0, c); let x = -39, i = r * 3;
      while (x < 30) { const bw = 4 + (i * 7 % 4), bh = 26 + (i * 5 % 12); box(bw, bh, 24, x + bw / 2, y0, 2, PALETTE_BOOKS[i % PALETTE_BOOKS.length]); x += bw + .6; i++; if (i % 6 === 5) x += 6; } });
  } },
  dresser: { d: 50, build({ box, sph }, c) {
    box(100, 82, 50, 0, 6, 0, c); box(104, 4, 54, 0, 86, 0, dk(c));
    for (const y of [10, 36, 61]) { box(92, 22, 1, 0, y, 25.2, lt(c)); for (const x of [-24, 24]) sph(2, x, y + 11, 26.5, METAL, { metal: .6 }); }
    for (const x of [-46, 46]) for (const z of [-21, 21]) box(5, 6, 5, x, 0, z, WOODD);
  } },
  wardrobe: { d: 60, build({ box }, c) {
    box(110, 192, 60, 0, 4, 0, c); box(114, 6, 64, 0, 194, 0, dk(c)); box(1, 180, 1, 0, 10, 30.3, dk(c));
    for (const x of [-6, 6]) box(2, 26, 3, x, 92, 31, METAL); for (const x of [-50, 50]) box(6, 4, 54, x, 0, 0, WOODD);
  } },
  coffeetable: { d: 60, build({ rbox, cyl, box }, c) {
    rbox(110, 5, 60, 2, 0, 40, 0, c); box(96, 3, 48, 0, 12, 0, dk(c));
    for (const x of [-49, 49]) for (const z of [-24, 24]) cyl(2.4, 2.4, 40, x, 0, z, WOODD);
  } },
  sidetable: { d: 45, build({ box, sph }, c) {
    box(50, 4, 45, 0, 51, 0, c); box(44, 22, 40, 0, 29, 0, c); box(40, 16, 1, 0, 32, 20.2, lt(c)); sph(1.8, 0, 40, 21.5, METAL);
    for (const x of [-21, 21]) for (const z of [-18, 18]) box(3, 51, 3, x, 0, z, WOODD);
  } },
  diningtable: { d: 90, build({ box }, c) { box(160, 5, 90, 0, 71, 0, c); for (const x of [-74, 74]) for (const z of [-39, 39]) box(6, 71, 6, x, 0, z, dk(c)); } },
  petbed: { d: 64, build({ rbox }, c) {
    rbox(80, 9, 62, 6, 0, 0, 0, dk(c)); rbox(80, 15, 13, 6, 0, 6, 25, c); rbox(80, 26, 14, 7, 0, 6, -24, c);
    for (const s of [-1, 1]) rbox(13, 21, 62, 6, s * 34, 6, 0, c); rbox(54, 6, 38, 3, 0, 8, 0, lt(c));
  } },
  fireplace: { d: 45, build({ box, cone, cyl }, c) {
    box(150, 112, 45, 0, 0, -2, c); box(162, 8, 52, 0, 110, 0, dk(c)); box(84, 64, 6, 0, 8, 19, '#1f1a1a');
    for (const x of [-20, 20]) cyl(4, 4, 46, x, 14, 12, WOODD, { rz: Math.PI / 2, c: true });
    cone(11, 26, -8, 16, 12, '#f97316', { em: '#f97316', emi: 1.2 }); cone(8, 20, 9, 16, 13, '#facc15', { em: '#fde047', emi: 1.2 });
  } },
  piano: { d: 60, build({ box, cyl }, c) {
    box(150, 108, 46, 0, 20, -7, c); box(150, 6, 30, 0, 70, 15, c); box(140, 2.5, 20, 0, 76, 20, '#f8fafc');
    for (let i = 0; i < 20; i++) { if ([2, 6, 9, 13, 16].includes(i % 7 === 0 ? 99 : i)) continue; box(1.8, 1.6, 11, -66 + i * 7, 78, 15, BLACK); }
    box(56, 22, 2, 0, 92, -4, dk(c), { rx: -.12 }); for (const x of [-68, 68]) { cyl(3, 3, 20, x, 0, 26, c); box(6, 20, 6, x, 0, -24, c); }
  } },
  labbench: { d: 75, build({ box, cyl }, c) {
    box(176, 80, 70, 0, 6, -2, '#e2e8f0'); box(182, 5, 75, 0, 86, 0, c);
    for (const x of [-60, 0, 60]) { box(56, 70, 1, x, 12, 33.3, '#f1f5f9'); box(14, 2, 1.5, x, 70, 34, METAL); }
    box(40, 1, 30, 50, 91.2, 0, '#94a3b8', { metal: .5 }); cyl(1.4, 1.4, 26, 50, 91, -14, METAL, { metal: .7 }); cyl(1.2, 1.2, 12, 50, 117, -8, METAL, { metal: .7, rx: Math.PI / 2, c: true });
  } },
  counter: { d: 65, build({ box, cyl }, c) {
    box(180, 82, 62, 0, 6, -1, c); box(184, 6, 66, 0, 86, 0, '#e5e7eb'); box(176, 6, 56, 0, 0, 0, dk(c));
    for (const x of [-60, 0, 60]) { box(1, 70, 1, x + 29, 12, 30.3, dk(c)); box(2, 14, 2, x + 22, 62, 31, METAL); }
    box(46, 1, 36, -40, 92.2, 2, '#94a3b8', { metal: .5 }); cyl(1.5, 1.5, 24, -40, 92, -20, METAL, { metal: .8 });
  } },
  stove: { d: 65, build({ box, tor, sph }, c) {
    box(75, 90, 65, 0, 0, 0, c); box(75, 2, 65, 0, 90, 0, BLACK);
    for (const x of [-18, 18]) for (const z of [-15, 15]) tor(8, 1.3, x, 92.5, z, '#111', { rx: Math.PI / 2 });
    box(56, 32, 1, 0, 26, 32.6, '#111827', { em: '#7c2d12', emi: .25 }); box(56, 2, 3, 0, 62, 33, METAL);
    for (const x of [-27, -9, 9, 27]) sph(2.4, x, 80, 33, BLACK);
  } },
  fridge: { d: 70, build({ rbox, box }, c) {
    rbox(75, 180, 70, 4, 0, 0, 0, c); box(74, 1, 1, 0, 118, 35.2, dk(c));
    box(3, 40, 4, 30, 128, 37, METAL, { metal: .6 }); box(3, 60, 4, 30, 40, 37, METAL, { metal: .6 });
  } },
  bathtub: { d: 75, build({ rbox, box, sph }, c) {
    rbox(170, 52, 75, 14, 0, 12, 0, c); box(150, 2, 56, 0, 58, 0, '#93c5fd', { op: .85 });
    for (const x of [-72, 72]) for (const z of [-28, 28]) sph(5, x, 6, z, '#d4a017', { metal: .7, rough: .3 });
  } },
  tvstand: { d: 45, build({ box }, c) {
    box(150, 40, 45, 0, 8, 0, c); for (const x of [-37, 37]) box(72, 34, 1, x, 11, 22.7, lt(c));
    for (const x of [-70, 70]) box(5, 8, 40, x, 0, 0, WOODD);
  } },
  aquarium: { d: 45, build({ box, sph, cone }, c) {
    box(100, 68, 45, 0, 0, 0, c); box(100, 58, 45, 0, 68, 0, '#bae6fd', { op: .28 }); box(96, 48, 41, 0, 70, 0, '#38bdf8', { op: .38 });
    box(96, 4, 41, 0, 69, 0, '#e9d5a0'); cone(4, 26, -30, 72, -8, '#22c55e'); cone(3, 18, -22, 72, 6, '#16a34a');
    sph(4, 10, 100, 4, '#fb923c', { s: [1.6, 1, .6] }); sph(3, 28, 88, -6, '#facc15', { s: [1.6, 1, .6] }); box(102, 3, 47, 0, 126, 0, BLACK);
  } },
  tv: { d: 22, build({ box }, c) { box(120, 70, 4, 0, 8, -2, c); box(114, 64, .6, 0, 11, .3, '#1e3a5f', { em: '#38bdf8', emi: .35 }); box(30, 2, 20, 0, 0, 0, METAL); box(6, 8, 4, 0, 1, -4, METAL); } },
  monitor: { d: 20, build({ box }, c) { box(60, 36, 3, 0, 12, -2, c); box(56, 32, .6, 0, 14, -.2, '#0f172a', { em: '#7dd3fc', emi: .4 }); box(4, 13, 4, 0, 0, -5, METAL); box(24, 1.5, 16, 0, 0, 0, METAL); } },
  laptop: { d: 25, build({ box }, c) { box(36, 2, 24, 0, 0, 0, c, { metal: .4 }); box(36, 24, 1.2, 0, 13, -12, c, { metal: .4, rx: -.22, c: true }); box(32, 20, .3, 0, 13, -11.1, '#0f172a', { em: '#a5f3fc', emi: .45, rx: -.22, c: true }); } },
  console: { d: 28, build({ rbox, box, sph }, c) { rbox(36, 8, 28, 2, 0, 0, 0, c); box(20, .6, .6, 0, 4, 14.2, '#22d3ee', { em: '#22d3ee' }); sph(4, 26, 3, 6, BLACK, { s: [1.6, .6, 1] }); } },
  speaker: { d: 30, build({ box, cyl }, c) { box(30, 90, 30, 0, 0, 0, c); for (const [y, r] of [[66, 10], [30, 12]]) cyl(r, r, 1, 0, y, 15.3, '#475569', { rx: Math.PI / 2, c: true }); } },
  floorlamp: { d: 44, build({ cyl, sph }, c) {
    cyl(17, 19, 3, 0, 0, 0, METAL, { metal: .5 }); cyl(1.4, 1.4, 146, 0, 3, 0, METAL, { metal: .6 });
    cyl(13, 21, 26, 0, 142, 0, c, { em: c, emi: .25, noShadow: true }); sph(5, 0, 150, 0, '#fff7cc', { em: '#fde68a', emi: 1.2, noShadow: true });
  }, light: [0, 145, 0] },
  desklamp: { d: 25, build({ cyl, cone, sph }, c) {
    cyl(9, 10, 3, 0, 0, 0, c); cyl(1.1, 1.1, 26, -2, 2, 0, METAL, { rz: .25 }); cyl(1.1, 1.1, 16, 4, 26, 0, METAL, { rz: -.9 });
    cone(7, 11, 10, 30, 0, c, { rz: 2.3, c: true }); sph(2.5, 12, 28, 0, '#fff7cc', { em: '#fde68a', emi: 1.2, noShadow: true });
  }, light: [12, 26, 0] },
  arcade: { d: 72, build({ box, cyl, sph }, c) {
    box(70, 180, 70, 0, 0, -1, c); box(58, 42, 2, 0, 114, 34, '#0f172a', { em: '#a78bfa', emi: .5, rx: -.18 });
    box(66, 6, 26, 0, 90, 38, dk(c), { rx: .35 }); cyl(1, 1, 7, -12, 95, 42, BLACK); sph(2.6, -12, 103, 42, '#ef4444');
    for (const x of [4, 12, 20]) sph(2, x, 96, 44, ['#22d3ee', '#facc15', '#f472b6'][(x - 4) / 8]);
    box(66, 16, 2, 0, 160, 35, '#fef3c7', { em: '#fbbf24', emi: .5 });
  } },
  recordplayer: { d: 36, build({ box, cyl }, c) { box(46, 10, 36, 0, 0, 0, c); cyl(15, 15, 1.4, -4, 10, 0, BLACK); cyl(14, 14, .5, -4, 11.4, 0, '#111'); cyl(4, 4, .6, -4, 11.6, 0, '#ef4444'); box(2, 2, 20, 16, 11, 2, METAL, { ry: .3 }); } },
  vacuum: { d: 36, build({ cyl, box }, c) { cyl(18, 18, 7, 0, 0, 0, c); cyl(16, 16, 1, 0, 7, 0, dk(c)); box(6, .5, 1, 0, 8, 10, '#22d3ee', { em: '#22d3ee' }); } },
  microscope: { d: 25, build({ box, cyl }, c) {
    box(24, 4, 20, 0, 0, 0, c); box(5, 30, 6, 0, 4, -7, c, { rx: .15 }); box(16, 2, 14, 0, 16, 2, BLACK);
    cyl(2.6, 2.6, 22, 0, 24, 0, BLACK, { rx: .35 }); cyl(1.6, 1.6, 6, 0, 40, -4, BLACK, { rx: .35 });
  } },
  beakers: { d: 20, build({ cyl, sph }, c) {
    cyl(5, 5, 22, -12, 0, 0, '#e0f2fe', { op: .45 }); cyl(4.4, 4.4, 12, -12, .5, 0, c, { op: .8 });
    cyl(4, 4, 15, 2, 0, 3, '#e0f2fe', { op: .45 }); cyl(3.5, 3.5, 7, 2, .5, 3, '#f472b6', { op: .8 });
    sph(7, 13, 7, -2, '#e0f2fe', { op: .45 }); sph(5.5, 13, 6, -2, '#a3e635', { op: .7 }); cyl(2, 2, 9, 13, 13, -2, '#e0f2fe', { op: .45 });
  } },
  coffeemaker: { d: 25, build({ box, cyl }, c) {
    box(30, 4, 25, 0, 0, 0, BLACK); box(12, 32, 25, -9, 4, 0, c); box(30, 8, 25, 0, 32, 0, c);
    cyl(7, 6, 14, 6, 4, 2, '#e0f2fe', { op: .4 }); cyl(6, 5.4, 8, 6, 4.5, 2, '#3b2416');
  } },
  plant: { d: 30, build({ cyl, sph }, c) { cyl(10, 8, 18, 0, 0, 0, c); cyl(9.4, 9.4, 1, 0, 17, 0, '#3b2416'); for (const [x, y, z, r] of [[0, 32, 0, 9], [-6, 27, 4, 7], [6, 28, -3, 7], [2, 38, 3, 6]]) sph(r, x, y, z, '#4caf50', { flat: true, seg: 8 }); } },
  monstera: { d: 75, build({ cyl, sph }, c) {
    cyl(20, 16, 34, 0, 0, 0, c); cyl(19, 19, 1, 0, 33, 0, '#3b2416');
    const L = [[0, 95, 0, 0, .2], [-24, 80, 8, .7, .5], [24, 84, -6, -.7, .4], [-14, 108, -10, .4, -.3], [16, 104, 10, -.4, -.2], [0, 70, 16, 0, .9], [-30, 62, -4, 1, .3]];
    for (const [x, y, z, rz, rx] of L) { cyl(.8, .8, y - 34, x * .3, 34, z * .3, '#2f6b3f', { rz: -x / 140, rx: z / 140 }); sph(16, x, y, z, '#2f7d4f', { s: [1, .12, 1.35], rz, rx }); }
  } },
  cactus: { d: 25, build({ cyl, sph }, c) { cyl(9, 7, 14, 0, 0, 0, c); cyl(6, 6, 20, 0, 14, 0, '#4d9e5b'); sph(6, 0, 34, 0, '#4d9e5b'); cyl(2.4, 2.4, 8, 8, 22, 0, '#4d9e5b'); sph(2.4, 8, 30, 0, '#4d9e5b'); sph(2, 0, 41, 0, '#f472b6'); } },
  figtree: { d: 75, build({ cyl, sph }, c) {
    cyl(22, 17, 40, 0, 0, 0, c); cyl(21, 21, 1, 0, 39, 0, '#3b2416'); cyl(3, 4, 92, 0, 40, 0, WOODD);
    for (const [x, y, z, r] of [[0, 160, 0, 22], [-20, 140, 8, 19], [20, 142, -6, 19], [-8, 125, -14, 17], [12, 122, 14, 16], [0, 175, 6, 13]]) sph(r, x, y, z, ['#3f8f46', '#4caf50', '#2f7d3f'][Math.abs(x) % 3], { flat: true, seg: 9 });
  } },
  flowers: { d: 25, build({ cyl, sph }, c) {
    cyl(7, 9, 22, 0, 0, 0, c, { op: .85 }); for (const [x, z, h, col] of [[0, 0, 42, '#f472b6'], [-5, 3, 38, '#fde047'], [5, -2, 40, '#a78bfa'], [2, 5, 36, '#fb7185']]) { cyl(.5, .5, h - 22, x * .6, 22, z * .6, '#2f7d3f'); sph(4.5, x, h, z, col, { flat: true, seg: 7 }); }
  } },
  hangingplant: { d: 40, build({ cyl, sph }, c) {
    cyl(14, 10, 14, 0, 28, 0, c); for (const a of [0, 2.1, 4.2]) cyl(.4, .4, 30, Math.cos(a) * 9, 40, Math.sin(a) * 9, '#a8a29e', { rz: -Math.cos(a) * .25, rx: Math.sin(a) * .25 });
    for (const [x, y, z, r] of [[0, 44, 0, 10], [-12, 30, 4, 7], [12, 24, -2, 7], [-8, 14, -4, 6], [9, 10, 6, 5], [0, 20, 10, 6]]) sph(r, x, y, z, '#3f8f46', { flat: true, seg: 7 });
  } },
  bonsai: { d: 26, build({ box, cyl, sph }, c) {
    box(36, 8, 22, 0, 0, 0, c); cyl(2.2, 3, 14, -2, 8, 0, WOODD, { rz: .3 }); cyl(1.6, 2, 10, 3, 18, 0, WOODD, { rz: -.6 });
    for (const [x, y, z, r] of [[-6, 24, 0, 8], [8, 26, 2, 7], [1, 30, -3, 6]]) sph(r, x, y, z, '#3f7d3a', { s: [1.3, .6, 1], flat: true, seg: 8 });
  } },
  xmastree: { d: 110, build({ cyl, cone, sph }, c) {
    cyl(22, 18, 22, 0, 0, 0, '#b91c1c'); cyl(5, 5, 14, 0, 20, 0, WOODD);
    const tiers = [[52, 66, 30], [43, 58, 76], [32, 48, 116], [18, 36, 150]];
    tiers.forEach(([r, h, y]) => cone(r, h, 0, y, 0, c, { flat: true, seg: 10 }));
    const cols = ['#ef4444', '#facc15', '#3b82f6', '#f472b6', '#ffffff'];
    tiers.forEach(([r, h, y], t) => { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + t; sph(3, Math.cos(a) * r * .75, y + h * .22, Math.sin(a) * r * .75, cols[(i + t) % 5], { metal: .3, rough: .3 }); } });
    sph(5, 0, 190, 0, '#facc15', { em: '#facc15', emi: 1, flat: true, seg: 5 });
  } },
  globe: { d: 30, build({ cyl, sph, tor }, c) { cyl(10, 11, 3, 0, 0, 0, WOOD); cyl(1.2, 1.2, 10, 0, 3, 0, WOOD); sph(14, 0, 24, 0, c); for (const [x, y, z] of [[-8, 28, 8], [6, 20, 10], [10, 30, -4]]) sph(5, x, y, z, '#4ade80', { s: [1, .7, .5] }); tor(16, .8, 0, 24, 0, '#a16207', { ry: Math.PI / 2, rz: .4 }); } },
  trophy: { d: 20, build({ box, cyl, tor }, c) { box(18, 8, 14, 0, 0, 0, WOODD); cyl(2, 2, 10, 0, 8, 0, c, { metal: .7, rough: .3 }); cyl(10, 4, 18, 0, 18, 0, c, { metal: .7, rough: .3 }); for (const s of [-1, 1]) tor(4, 1, s * 10, 30, 0, c, { metal: .7, rough: .3 }); } },
  books: { d: 26, build({ box }) { [[36, 5, '#e76f51', .05], [32, 6, '#2a9d8f', -.08], [34, 5, '#e9c46a', .1], [30, 6, '#264653', -.03]].reduce((y, [w, h, col, ry]) => { box(w, h, 24, 0, y, 0, col, { ry }); return y + h; }, 0); } },
  lavalamp: { d: 20, build({ cyl, sph }, c) { cyl(5, 9, 12, 0, 0, 0, METAL, { metal: .6 }); cyl(6, 4, 24, 0, 12, 0, c, { op: .7, em: c, emi: .5 }); for (const [y, r] of [[18, 3], [27, 2.4], [32, 1.8]]) sph(r, 0, y, 0, lt(c), { em: lt(c), emi: .6, noShadow: true }); cyl(4, 3, 10, 0, 36, 0, METAL, { metal: .6 }); }, light: [0, 24, 0] },
  teddy: { d: 30, build({ sph }, c) {
    sph(14, 0, 15, 0, c, { s: [1, 1.1, .9] }); sph(11, 0, 34, 0, c); for (const s of [-1, 1]) { sph(4, s * 8, 43, -1, c); sph(5, s * 13, 18, 5, c); sph(6, s * 8, 5, 8, c); sph(1.3, s * 3.6, 36, 9.6, BLACK); }
    sph(4.5, 0, 31, 9, lt(c)); sph(1.4, 0, 32.5, 13, BLACK);
  } },
  guitar: { d: 20, build({ cyl, box }, c) {
    const lean = { rx: -.22 };
    cyl(18, 18, 9, 0, 26, -2, c, { rx: Math.PI / 2 - .22, c: true }); cyl(14, 14, 9, 0, 52, -8, c, { rx: Math.PI / 2 - .22, c: true });
    cyl(5, 5, .6, 0, 40, -.5, BLACK, { rx: Math.PI / 2 - .22, c: true }); box(5, 44, 3, 0, 60, -14, WOODD, lean); box(8, 12, 3, 0, 100, -23, WOODD, lean);
  } },
  discoball: { d: 40, build({ sph, cyl }) { sph(18, 0, 18, 0, '#e5e7eb', { metal: .9, rough: .15, flat: true, seg: 12 }); cyl(.6, .6, 34, 0, 36, 0, '#9ca3af'); } },
  telescope: { d: 80, build({ cyl }, c) {
    for (const a of [0, 2.1, 4.2]) cyl(1.6, 1.6, 104, Math.cos(a) * 16, 0, Math.sin(a) * 16, WOODD, { rz: Math.cos(a) * .2, rx: -Math.sin(a) * .2 });
    cyl(8, 6, 90, 0, 112, 0, c, { rz: 1.1, c: true }); cyl(3, 3, 10, -38, 92, 0, BLACK, { rz: 1.1, c: true });
  } },
  candle: { d: 14, build({ cyl, cone }, c) { cyl(7, 7, 2, 0, 0, 0, METAL, { metal: .6 }); cyl(5.5, 5.5, 17, 0, 2, 0, c); cone(2, 6, 0, 19.5, 0, '#fbbf24', { em: '#fbbf24', emi: 1.4, noShadow: true }); }, light: [0, 22, 0] },
  trash: { d: 32, build({ cyl, tor }, c) { cyl(16, 13, 42, 0, 0, 0, c); tor(16, 1, 0, 42, 0, dk(c), { rx: Math.PI / 2 }); } },
  bowl: { d: 30, build({ cyl, sph }, c) { cyl(15, 11, 9, 0, 0, 0, c); sph(12, 0, 7, 0, '#a16207', { s: [1, .25, 1] }); } },
};

/* ---------- SVG → texture (pictures, rugs, the pet) ---------- */
const TEX = new Map();
function svgTexture(svg, key, w, h) {
  if (TEX.has(key)) return TEX.get(key);
  const tex = new THREE.Texture(); const img = new Image();
  img.onload = () => { tex.image = img; tex.needsUpdate = true; T3.dirty = true; };
  const sized = svg.replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`);
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized);
  tex.anisotropy = 4;
  if (TEX.size > 120) TEX.clear();
  TEX.set(key, tex); return tex;
}
function flatSVG(key, color, noSun = false) {
  const def = ITEMS[key], tod = timeOfDay();
  const sky = { day: ['#8fd3ff', '#ffe066'], dusk: ['#fb923c', '#fde68a'], night: ['#1e1b4b', '#f1f5f9'] }[tod];
  const vb = def.place === 'rug' ? `0 0 ${def.w} ${def.h}` : `-3 -3 ${def.w + 6} ${def.h + 6}`;
  return `<svg viewBox="${vb}" preserveAspectRatio="none"><style>.sky{fill:${sky[0]}}.sun{fill:${sky[1]}}${noSun ? '.sun{display:none}' : ''}</style>${def.draw(color || def.c)}</svg>`;
}
const SOLID_WALL = { painting: 1, poster: 1, periodic: 1, diploma: 1, whiteboard: 1, mirror: 1, window: 1, clock: 1 };

function buildItem(it, opts = {}) {
  const def = ITEMS[it.key], c = it.color || def.c, g = new THREE.Group();
  g.userData.pick = { id: it.id };
  if (def.place === 'wall') {
    const w = def.w + 6, h = def.h + 6, tex = svgTexture(flatSVG(it.key, it.color, opts.noSun), `w|${it.key}|${c}|${timeOfDay()}|${opts.noSun ? 'ns' : ''}`, Math.min(1024, w * 4), Math.min(1024, h * 4));
    if (SOLID_WALL[it.key]) { const back = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, 2.2), mat3(shade(c, -.3))); back.position.set(0, def.h / 2 + 3, 1.1); back.castShadow = true; g.add(back); }
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .08, roughness: .7 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(0, h / 2, SOLID_WALL[it.key] ? 2.3 : 1.2);
    p.castShadow = true; p.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .08 });
    g.add(p);
    g.userData.wall = it.wall || 'back';
    placeGroup(g, it, it.x, it.wy || 0, 0);
    return g;
  }
  if (def.place === 'rug') {
    const dep = depthOf(it), tex = svgTexture(flatSVG(it.key, it.color), `r|${it.key}|${c}`, 1024, Math.round(1024 * dep / def.w));
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .05, roughness: .95 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(def.w, dep), m); p.rotation.x = -Math.PI / 2; p.position.y = .6; p.receiveShadow = true;
    g.add(p); g.position.set(it.x, 0, it.z); g.rotation.y = (it.rot || 0) * Math.PI / 2;
    return g;
  }
  const add = (geo, x, y, z, col, o = {}) => {
    const m = new THREE.Mesh(geo, mat3(col, o));
    m.position.set(x, y, z); if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    if (o.s) m.scale.set(...o.s);
    m.castShadow = !o.noShadow && !o.op; m.receiveShadow = true; g.add(m); return m;
  };
  const prim = {
    box: (w, h, d, x = 0, y = 0, z = 0, col = c, o = {}) => add(new THREE.BoxGeometry(w, h, d), x, o.c ? y : y + h / 2, z, col, o),
    rbox: (w, h, d, r, x = 0, y = 0, z = 0, col = c, o = {}) => add(rboxGeo(w, h, d, r), x, y + h / 2, z, col, o),
    cyl: (rt, rb, h, x = 0, y = 0, z = 0, col = c, o = {}) => add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 22), x, o.c ? y : y + h / 2, z, col, o),
    sph: (r, x = 0, y = 0, z = 0, col = c, o = {}) => add(new THREE.SphereGeometry(r, o.seg || 18, o.seg ? Math.max(4, Math.round(o.seg * .7)) : 12), x, y, z, col, o),
    cone: (r, h, x = 0, y = 0, z = 0, col = c, o = {}) => add(new THREE.ConeGeometry(r, h, o.seg || 22), x, o.c ? y : y + h / 2, z, col, o),
    tor: (R, t, x = 0, y = 0, z = 0, col = c, o = {}) => add(new THREE.TorusGeometry(R, t, 8, 28), x, y, z, col, o),
  };
  const model = MODELS[it.key];
  if (model) model.build(prim, c, def.w, def.h, model.d);
  else { // anything without a model: its drawing on a standing card
    const w = def.w + 6, h = def.h + 6, tex = svgTexture(flatSVG(it.key, it.color), `f|${it.key}|${c}`, Math.min(1024, w * 4), Math.min(1024, h * 4));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .1, side: THREE.DoubleSide }));
    p.position.y = h / 2 - 3; p.castShadow = true; p.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .1 }); g.add(p);
  }
  // a lamp or candle that's switched off: no glow (a candle's flame goes out)
  if (it.off && model?.light) g.traverse(m => {
    if (!m.isMesh || !m.material.emissive || !m.material.emissive.getHex() || !(m.material.emissiveIntensity > 0)) return;
    if (it.key === 'candle' && m.material.emissiveIntensity >= 1) { m.visible = false; return; }
    const col = '#' + m.material.color.getHexString();
    m.material = mat3(m.material.emissiveIntensity >= 1 ? shade(col, -.25) : col, m.material.transparent ? { op: m.material.opacity } : {});
  });
  // an invisible box around the whole thing so thin parts (lamp arms, plant leaves) are easy to grab
  const bb = new THREE.Box3().setFromObject(g);
  if (!bb.isEmpty()) {
    const size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, 10), Math.max(size.y, 8), Math.max(size.z, 10)), HIT_MAT);
    hit.position.copy(mid); g.add(hit);
  }
  if (it.flip) g.scale.x = -1;
  g.rotation.y = (it.rot || 0) * Math.PI / 2;
  if (it.tip && def.place === 'surface') { // knocked over: lying on its side, resting on the floor
    g.rotation.z = it.tip > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.updateMatrixWorld(true);
    g.userData.tipLift = -new THREE.Box3().setFromObject(g).min.y;
  }
  placeGroup(g, it, it.x, def.place === 'ceiling' ? 0 : it.lift || 0, it.z);
  return g;
}
// floor things: (x, z) is the front edge centre; the model is built around its footprint centre
function placeGroup(g, it, x, y, z) {
  const def = ITEMS[it.key];
  if (def.place === 'wall') { const side = it.wall || 'back', [X, Z] = WALL_DEF[side].at(x); g.position.set(X, y - 3, Z); g.rotation.y = WALL_ROT[side]; g.userData.wall = side; return; }
  if (def.place === 'rug') { g.position.set(x, 0, z); return; }
  const fp = footprint({ ...it, x, z });
  const yy = def.place === 'ceiling' ? H3 + 30 - (it.hang || 0) - def.h : y;
  g.position.set(x, yy + (g.userData.tipLift || 0), fp.cz);
}


/* ---------- walls and floor in 3D: each wallpaper / floor style painted on a canvas ---------- */
const SURF = new Map();
function seeded(n) { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function paintSurface(kind, key) {
  const id = kind + '|' + key;
  if (SURF.has(id)) return SURF.get(id);
  const cv = document.createElement('canvas'), x = cv.getContext('2d');
  let tile = null; // [w, h] in cm when the pattern repeats; null = one picture for the whole wall
  const vgrad = (stops, w = 8, h = 256) => { cv.width = w; cv.height = h; const g = x.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  const tiled = (tw, th = tw, px = 256) => { cv.width = px; cv.height = Math.round(px * th / tw); tile = [tw, th]; return px / tw; };
  const rect = (c, X, Y, w, h) => { x.fillStyle = c; x.fillRect(X, Y, w, h); };
  const dot = (c, X, Y, r) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); x.fill(); };
  const stars = (n, cols) => { const R = seeded(7); for (let i = 0; i < n; i++) dot(cols[i % cols.length], R() * cv.width, R() * cv.height, R() < .15 ? 1.6 : .9); };
  const W = {
    cream: () => vgrad([[0, '#f6efe2'], [1, '#efe5d3']]), sky: () => vgrad([[0, '#cfe8ff'], [1, '#b9dcfb']]),
    mint: () => vgrad([[0, '#d8f3e4'], [1, '#c4ead6']]), blush: () => vgrad([[0, '#fde2e4'], [1, '#f9cfd4']]),
    lavender: () => vgrad([[0, '#e9defa'], [1, '#ddd0f6']]), charcoal: () => vgrad([[0, '#3a3f4b'], [1, '#2f3440']]),
    stripes: () => { const k = tiled(56); rect('#fff4e6', 0, 0, cv.width, cv.height); rect('#ffe3c2', 28 * k, 0, 28 * k, cv.height); },
    polka: () => { const k = tiled(34); rect('#fdf2f8', 0, 0, cv.width, cv.height); dot('#f9a8d4', 10 * k, 10 * k, 5 * k); },
    brick: () => { const k = tiled(60, 52); const R = seeded(3); rect('#8f3b2a', 0, 0, cv.width, cv.height);
      for (const [row, off] of [[0, 0], [1, 30]]) for (const bx of [-60, 0, 60]) rect(['#b8553f', '#b04f3a', '#c05d45'][Math.floor(R() * 3)], (bx + off + 1.2) * k, (row * 26 + 1) * k, 57.6 * k, 24 * k); },
    panel: () => { const k = tiled(48); rect('#a9774f', 0, 0, cv.width, cv.height); rect('#9b6a44', 46 * k, 0, 2 * k, cv.height); },
    tiles: () => { const k = tiled(40); rect('#cbd5e1', 0, 0, cv.width, cv.height); for (const [row, off] of [[0, 0], [1, 20]]) for (const bx of [-40, 0, 40]) rect('#f8fafc', (bx + off + 1) * k, (row * 20 + 1) * k, 38 * k, 18 * k); },
    botanical: () => { const k = tiled(48); rect('#eef7ef', 0, 0, cv.width, cv.height); x.fillStyle = '#52b788'; x.beginPath(); x.ellipse(20 * k, 20 * k, 8 * k, 16 * k, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#74c69d'; x.beginPath(); x.ellipse(44 * k, 40 * k, 16 * k, 8 * k, 0, 0, Math.PI * 2); x.fill(); },
    night: () => { vgrad([[0, '#1e1b4b'], [1, '#3b1f6b']], 512, 256); stars(160, ['#ffffff', '#fef9c3']); },
    space: () => { vgrad([[0, '#020617'], [1, '#1e1b4b']], 512, 256); const g = x.createRadialGradient(410, 77, 0, 410, 77, 160); g.addColorStop(0, '#7c3aed66'); g.addColorStop(1, '#7c3aed00'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); stars(200, ['#ffffff', '#c4b5fd']); },
    ocean: () => vgrad([[0, '#7dd3fc'], [.55, '#7dd3fc'], [.55, '#38bdf8'], [.62, '#38bdf8'], [.62, '#0ea5e9'], [1, '#0ea5e9']]),
  };
  const F = {
    oak: () => { const k = tiled(92, 184); const R = seeded(5); rect('#c8955f', 0, 0, cv.width, cv.height); rect('#b9874f', 90 * k, 0, 2 * k, cv.height); rect('#b9874f', 0, (60 + R() * 60) * k, 90 * k, 1.2 * k); for (let i = 0; i < 14; i++) rect('rgba(120,70,30,.08)', R() * 90 * k, 0, 1, cv.height); },
    walnut: () => { const k = tiled(82, 164); const R = seeded(9); rect('#6f4a31', 0, 0, cv.width, cv.height); rect('#5e3d27', 80 * k, 0, 2 * k, cv.height); rect('#5e3d27', 0, (50 + R() * 60) * k, 80 * k, 1.2 * k); for (let i = 0; i < 12; i++) rect('rgba(0,0,0,.08)', R() * 80 * k, 0, 1, cv.height); },
    carpet: () => { const k = tiled(24, 24, 128); rect('#5d7bb8', 0, 0, cv.width, cv.height); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) dot('#7591c7', (i * 6 + 1) * k, (j * 6 + 1) * k, 1.2 * k); },
    pinkcarp: () => { const k = tiled(24, 24, 128); rect('#ec9ab8', 0, 0, cv.width, cv.height); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) dot('#f5b0c8', (i * 6 + 1) * k, (j * 6 + 1) * k, 1.2 * k); },
    checker: () => { const k = tiled(48); rect('#f1f5f9', 0, 0, cv.width, cv.height); rect('#1f2937', 0, 0, 24 * k, 24 * k); rect('#1f2937', 24 * k, 24 * k, 24 * k, 24 * k); },
    whitetile: () => { const k = tiled(50); rect('#cbd5e1', 0, 0, cv.width, cv.height); rect('#f8fafc', 0, 0, 47 * k, 47 * k); },
    concrete: () => { const k = tiled(36, 36, 128); rect('#9ca3af', 0, 0, cv.width, cv.height); const R = seeded(11); for (let i = 0; i < 60; i++) dot('rgba(0,0,0,.1)', R() * cv.width, R() * cv.height, 1); },
    marble: () => { const k = tiled(160); rect('#f4f4f5', 0, 0, cv.width, cv.height); x.strokeStyle = '#d4d4d8'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 40); x.bezierCurveTo(80, 90, 150, 60, 256, 180); x.moveTo(40, 256); x.bezierCurveTo(90, 170, 180, 220, 256, 120); x.stroke(); },
    grass: () => { const k = tiled(12, 12, 64); rect('#6cc25c', 0, 0, cv.width, cv.height); rect('#62b552', 6 * k, 0, 6 * k, cv.height); },
    sand: () => { const k = tiled(28, 28, 128); rect('#f2d28b', 0, 0, cv.width, cv.height); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) dot('#d6b46a', (i * 7 + 2) * k, (j * 7 + 2) * k, 1.1 * k); },
  };
  ((kind === 'wall' ? W : F)[key] || (kind === 'wall' ? W.cream : F.oak))();
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
  const out = { tex, tile }; SURF.set(id, out); return out;
}
// a material showing a surface across a face of w × h cm; u0/v0 say where on the whole wall (U long) this piece starts
function surfaceMat(kind, key, w, h, tint = 0, u0 = 0, U = w, v0 = 0) {
  const { tex, tile } = paintSurface(kind, key);
  const t = tex.clone(); t.needsUpdate = true;
  if (tile) { t.repeat.set(w / tile[0], h / tile[1]); t.offset.set(u0 / tile[0], v0 / tile[1]); }
  else if (kind === 'wall') { t.repeat.set(w / U, h / H3); t.offset.set(u0 / U, v0 / H3); }
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: kind === 'floor' ? .85 : .95 });
  if (tint) m.color.setScalar(1 - tint);
  return m;
}
const WALL_ROT = { back: 0, front: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 };
const STUB = 14, DOOR_W = 100, DOOR_H = 205;
const OPP_SIDE = { right: 'left', left: 'right', front: 'back', back: 'front' };
const WALL_SHADE = { back: 0, front: .06, left: .1, right: .14 };

/* ---------- the house: every room's floor and walls. Rooms sit side by side (one wall thickness apart);
   a wall between two rooms is half from each, with a doorway, and the room on the left/back side owns the door. */
function buildShell(room, neigh, isCur) {
  const g = new THREE.Group(), T = WALL_T, S = SLAB;
  const own = m => { m.userData.own = true; return m; };
  const edge = new THREE.MeshStandardMaterial({ color: 0xefe7da, roughness: .9 }), top = new THREE.MeshStandardMaterial({ color: 0xf3ede4, roughness: .9 });
  const slabSide = new THREE.MeshStandardMaterial({ color: 0x7a6650, roughness: .9 });
  // floor slab: patterned top, darker sides (box faces: +x, -x, +y, -y, +z, -z); it reaches halfway under shared walls
  const ext = s => neigh[s] ? T / 2 : T;
  const sx0 = -ext('left'), sx1 = W3 + ext('right'), sz0 = -ext('back'), sz1 = D3 + ext('front');
  const floorTop = surfaceMat('floor', room.floor, sx1 - sx0, sz1 - sz0);
  const slab = own(new THREE.Mesh(new THREE.BoxGeometry(sx1 - sx0, S, sz1 - sz0), [slabSide, slabSide, floorTop, slabSide, slabSide, slabSide]));
  slab.position.set((sx0 + sx1) / 2, -S / 2, (sz0 + sz1) / 2); slab.receiveShadow = true; g.add(slab);
  const sides = {};
  for (const side of ['back', 'front', 'left', 'right']) {
    const along = side === 'back' || side === 'front', n = neigh[side], thick = n ? T / 2 : T;
    const a0 = along ? (neigh.left ? -T / 2 : -T) : 0, a1 = along ? W3 + (neigh.right ? T / 2 : T) : D3;
    const U = along ? W3 + 2 * T : D3, inner = { back: 4, front: 5, left: 0, right: 1 }[side];
    const at = (a, across) => ({ back: [a, -across], front: [a, D3 + across], left: [-across, a], right: [W3 + across, a] }[side]);
    const w = sides[side] = { low: [], high: [] };
    const piece = (p0, p1, y0, y1) => {
      const len = p1 - p0, h = y1 - y0;
      const geo = along ? new THREE.BoxGeometry(len, h, thick) : new THREE.BoxGeometry(thick, h, len); geo.translate(0, h / 2, 0);
      const mats = [edge, edge, top, edge, edge, edge];
      mats[inner] = surfaceMat('wall', room.wall, len, h, WALL_SHADE[side], p0 - (along ? -T : 0), U, y0);
      const m = own(new THREE.Mesh(geo, mats)), [x, z] = at((p0 + p1) / 2, thick / 2);
      m.position.set(x, y0, z); m.receiveShadow = true; m.castShadow = true; g.add(m); return m;
    };
    if (!n) { w.low.push(piece(a0, a1, 0, H3)); continue; }
    // shared wall: two pieces either side of the doorway and one above it
    const c = along ? W3 / 2 : D3 / 2;
    w.low.push(piece(a0, c - DOOR_W / 2, 0, H3), piece(c + DOOR_W / 2, a1, 0, H3));
    w.high.push(piece(c - DOOR_W / 2, c + DOOR_W / 2, DOOR_H, H3));
    // the current room's doorways can be clicked to walk through
    if (isCur) {
      const hit = new THREE.Mesh(along ? new THREE.BoxGeometry(DOOR_W, DOOR_H, T + 24) : new THREE.BoxGeometry(T + 24, DOOR_H, DOOR_W), HIT_MAT);
      const [x, z] = at(c, T / 2); hit.position.set(x, DOOR_H / 2, z); hit.userData.pick = { room: n.id }; g.add(hit); w.high.push(hit);
    }
    if (side !== 'right' && side !== 'front') continue;
    // door frame (spans the whole wall) and an open door swung into this room
    const trim = mat3('#efe6d8'), across = T / 2;
    const box = (sa, sy, sx, a, y, ac, m) => { const geo = along ? new THREE.BoxGeometry(sa, sy, sx) : new THREE.BoxGeometry(sx, sy, sa); const mesh = new THREE.Mesh(geo, m); const [x, z] = at(a, ac); mesh.position.set(x, y + sy / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); w.high.push(mesh); return mesh; };
    box(6, DOOR_H, T + 4, c - DOOR_W / 2 + 3, 0, across, trim); box(6, DOOR_H, T + 4, c + DOOR_W / 2 - 3, 0, across, trim);
    box(DOOR_W + 6, 7, T + 4, c, DOOR_H - 7, across, trim);
    const leaf = new THREE.Group(), lw = DOOR_W - 12, lh = DOOR_H - 9;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 4), mat3(WOOD)); panel.position.set(lw / 2, lh / 2, 0); panel.castShadow = true; leaf.add(panel);
    for (const y of [lh * .28, lh * .72]) { const inset = new THREE.Mesh(new THREE.BoxGeometry(lw - 22, lh * .36, 5), mat3(shade(WOOD, -.08))); inset.position.set(lw / 2, y, 0); leaf.add(inset); }
    for (const s of [-1, 1]) { const knob = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8), mat3('#d4a017', { metal: .7, rough: .3 })); knob.position.set(lw - 8, lh * .47, s * 4); leaf.add(knob); }
    const open = 80 * Math.PI / 180;
    if (side === 'right') { leaf.position.set(W3 - 2, 1, c + DOOR_W / 2 - 6); leaf.rotation.y = Math.atan2(Math.cos(open), -Math.sin(open)); }
    else { leaf.position.set(c - DOOR_W / 2 + 6, 1, D3 - 2); leaf.rotation.y = open; }
    g.add(leaf); w.high.push(leaf);
  }
  return { group: g, sides };
}
function t3BuildHouse(cur) {
  if (T3.house) { T3.world.remove(T3.house); T3.house.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.userData.own) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); }
  const house = new THREE.Group(); T3.shells = [];
  for (const r of state.home.rooms) {
    const isCur = r.id === cur.id, dx = r.gx - cur.gx, dz = r.gz - cur.gz, ox = dx * (W3 + WALL_T), oz = dz * (D3 + WALL_T);
    const neigh = neighborsOf(r), sh = buildShell(r, neigh, isCur), g = sh.group;
    g.position.set(ox, 0, oz);
    g.userData.pick = isCur ? { blocker: true } : { room: r.id }; // clicking another room walks you there
    let itemsGroup = null;
    if (!isCur) {
      migrate3D(r);
      itemsGroup = new THREE.Group();
      for (const it of r.items) { if (!ITEMS[it.key]) continue; const ig = buildItem(it); ig.userData.pick = { room: r.id }; itemsGroup.add(ig); }
      g.add(itemsGroup);
    }
    house.add(g);
    T3.shells.push({ room: r, ox, oz, dx, dz, isCur, neigh, sides: sh.sides, itemsGroup });
  }
  T3.house = house; T3.houseCur = cur.id; T3.world.add(house); T3.cutKey = '';
}
function houseFrame(cur) {
  const f = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const r of state.home.rooms) {
    const ox = (r.gx - cur.gx) * (W3 + WALL_T), oz = (r.gz - cur.gz) * (D3 + WALL_T);
    f.x0 = Math.min(f.x0, ox - WALL_T); f.x1 = Math.max(f.x1, ox + W3 + WALL_T); f.z0 = Math.min(f.z0, oz - WALL_T); f.z1 = Math.max(f.z1, oz + D3 + WALL_T);
  }
  return f;
}
// lower walls that would block the view, and hide what hangs on them.
// This room: walls on the camera's side. Other rooms: the same idea from where they stand; rooms between you and
// the camera show only their floor. Zoomed out to the whole house, every inside wall is low so you see all rooms.
function t3UpdateCut() {
  if (!T3.shells) return;
  const cutCur = cutWalls(), C = CAM.C, house = T3.houseMode;
  const dec = T3.shells.map(sh => {
    const x = C[0] - sh.ox, z = C[2] - sh.oz, lc = { back: z < 0, front: z > D3, left: x < 0, right: x > W3 };
    const camSide = !house && !sh.isCur && ((sh.dx > 0 && cutCur.right) || (sh.dx < 0 && cutCur.left) || (sh.dz > 0 && cutCur.front) || (sh.dz < 0 && cutCur.back));
    const cut = {};
    for (const s of ['back', 'front', 'left', 'right']) {
      const n = sh.neigh[s];
      cut[s] = house ? (n ? true : lc[s]) : camSide ? true : sh.isCur ? cutCur[s] : n && n.id === T3.houseCur ? cutCur[OPP_SIDE[s]] : lc[s];
    }
    return { cut, camSide };
  });
  const key = JSON.stringify(dec);
  if (key === T3.cutKey) return; T3.cutKey = key;
  T3.shells.forEach((sh, i) => {
    const { cut, camSide } = dec[i];
    for (const [s, w] of Object.entries(sh.sides)) {
      for (const m of w.low) { m.scale.y = cut[s] ? STUB / H3 : 1; m.castShadow = !cut[s]; }
      for (const m of w.high) m.visible = !cut[s];
    }
    if (sh.itemsGroup) { sh.itemsGroup.visible = !camSide; for (const g of sh.itemsGroup.children) if (g.userData.wall) g.visible = !cut[g.userData.wall]; }
    if (sh.isCur) for (const g of T3.items.children) if (g.userData.wall) g.visible = !cut[g.userData.wall];
  });
}
function t3ApplyCam() {
  const cam = T3.camera, { F, ox, oy, SW, SH } = CAM, n = 10, f = 5000;
  cam.position.set(...CAM.C); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(...CAM.T)); cam.updateMatrixWorld(true);
  cam.projectionMatrix.set(2 * F / SW, 0, 1 - 2 * ox / SW, 0, 0, 2 * F / SH, 2 * oy / SH - 1, 0, 0, 0, -(f + n) / (f - n), -2 * f * n / (f - n), 0, 0, -1, 0);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

/* ---------- scene ---------- */
function t3Init() {
  if (T3.renderer || !GL_OK) return !!T3.renderer;
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setClearColor(0x000000, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.className = 'dio-gl';
    const cam = new THREE.PerspectiveCamera(30, CAM.SW / CAM.SH, 10, 5000);

    const scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0x8d7b68, .75); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, .7); sun.position.set(W3 * .05, 460, D3 + 300); sun.target.position.set(W3 / 2, 0, D3 / 2);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -380, right: 380, top: 380, bottom: -380, near: 50, far: 1500 }); sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -.0006; sun.shadow.radius = 4;
    scene.add(sun, sun.target);
    // a soft light from the other side so walls facing away from the sun aren't murky when you turn the room
    const fill = new THREE.DirectionalLight(0xfff4e6, .32); fill.position.set(W3 * .8, 380, -320); scene.add(fill);
    // everything in the house sits in one group, so walking to another room can slide the whole house past
    T3.world = new THREE.Group(); scene.add(T3.world);
    T3.items = new THREE.Group(); T3.world.add(T3.items);
    const pet = makePetSprite();
    T3.petSprite = pet.sprite; T3.petShadow = pet.shadow;
    T3.petSprite.userData.pick = { isPet: true }; T3.world.add(pet.sprite, pet.shadow);
    T3.friends = new Map();
    Object.assign(T3, { renderer: r, scene, camera: cam, hemi, sun, ray: new THREE.Raycaster() });
    t3ApplyCam();
    return true;
  } catch (e) { console.warn('3D unavailable', e); return false; }
}
// a pet's drawing on a sprite, with a soft shadow disc under it
function makePetSprite() {
  const petMat = new THREE.SpriteMaterial({ transparent: true, alphaTest: .35 });
  // The pet is a flat picture. Seen from above, its top would lean back into whatever stands behind it
  // and get cut off, so the whole picture takes the depth of its feet (nudged a little toward the camera).
  petMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;',
      `gl_Position = projectionMatrix * mvPosition;
      vec4 footMv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); footMv.z += 30.0;
      vec4 footClip = projectionMatrix * footMv;
      gl_Position.z = footClip.z / footClip.w * gl_Position.w;`);
  };
  const sprite = new THREE.Sprite(petMat);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .2, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .7;
  return { sprite, shadow };
}
// the pet's friends: one sprite each, redrawn when their look, the pet's stage or the mood changes
function t3SyncFriends() {
  const fr = state.home.friends || [];
  for (const [id, o] of T3.friends) if (!fr.some(f => f.id === id)) { T3.world.remove(o.sprite, o.shadow); T3.friends.delete(id); }
  let m = petMood(); if (m === 'egg') m = 'happy';
  for (const f of fr) {
    let o = T3.friends.get(f.id);
    if (!o) { o = makePetSprite(); o.sprite.userData.pick = { friend: f.id }; T3.world.add(o.sprite, o.shadow); T3.friends.set(f.id, o); }
    const sig = JSON.stringify([f.species, f.color, f.accent, stageIndex(), m]);
    if (sig !== o.sig) { o.sig = sig; o.sprite.material.map = svgTexture(friendSVG(f, m), 'fr|' + sig, 480, 448); o.sprite.material.needsUpdate = true; }
  }
}
function t3FriendBoing(id) { const o = T3.friends?.get(id); if (o) o.boingAt = performance.now(); }
// a soft outline around whatever you'd pick up if you pressed now
function t3Hover(id) {
  if (!T3.scene || (T3.hoverId || null) === (id || null)) return;
  if (T3.hoverBox) { T3.scene.remove(T3.hoverBox); T3.hoverBox = null; }
  T3.hoverId = id || null;
  const g = id && T3.items.children.find(o => o.userData.pick.id === id);
  if (g) { T3.hoverBox = new THREE.BoxHelper(g, 0xc4b5fd); T3.scene.add(T3.hoverBox); }
  T3.dirty = true;
}
// while you carry furniture: a patch on the floor (or table top) showing where it will land.
// Green when it fits, orange when it overlaps something. Pass null to hide it.
function t3DropMark(it, x, y, z, ok) {
  if (!T3.scene) return;
  if (!T3.dropMark) {
    T3.dropMark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .35, depthWrite: false }));
    T3.dropMark.rotation.x = -Math.PI / 2; T3.dropMark.renderOrder = 2; T3.world.add(T3.dropMark);
  }
  const m = T3.dropMark;
  if (!it) { m.visible = false; return; }
  const def = ITEMS[it.key];
  if (def.place === 'rug') { const d = depthOf(it); m.scale.set(it.rot % 2 ? d : def.w, it.rot % 2 ? def.w : d, 1); m.position.set(x, 1, z); }
  else { const f = footprint({ ...it, x, z }); m.scale.set(f.hx * 2, f.hz * 2, 1); m.position.set(x, y + 1, f.cz); }
  m.material.color.set(ok ? 0x22c55e : 0xf59e0b); m.visible = true;
}
// the book the pet carries around or reads: closed in its mouth, or open on the floor in front of it
function t3Book() {
  if (T3.book) return T3.book;
  // like the pet's picture, the book is drawn a little nearer the camera than it really is, so the pet never hides it
  const nudge = m => { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 nearMv = mvPosition; nearMv.z += 40.0; vec4 nearClip = projectionMatrix * nearMv; gl_Position.z = nearClip.z / nearClip.w * gl_Position.w;`); }; return m; };
  const b = new THREE.Group(), cover = nudge(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: .7 })), page = nudge(new THREE.MeshStandardMaterial({ color: '#fdfaf0', roughness: .9 }));
  const closed = new THREE.Group();
  closed.add(new THREE.Mesh(new THREE.BoxGeometry(12, 3, 16), cover));
  const pg = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 15.4), page); pg.position.x = .7; closed.add(pg);
  const open = new THREE.Group();
  for (const s of [-1, 1]) {
    const half = new THREE.Group(); half.rotation.z = s * .16; // pages tilt up away from the spine
    const c = new THREE.Mesh(new THREE.BoxGeometry(12, .8, 16), cover); c.position.x = s * 6; half.add(c);
    const p = new THREE.Mesh(new THREE.BoxGeometry(11, 1, 15), page); p.position.set(s * 6, .8, 0); half.add(p);
    open.add(half);
  }
  b.add(closed, open); b.userData = { closed, open }; b.visible = false;
  T3.world.add(b); T3.book = b; return b;
}
function t3Lighting() {
  const tod = timeOfDay();
  T3.hemi.intensity = tod === 'night' ? .38 : tod === 'dusk' ? .6 : .75;
  T3.sun.intensity = tod === 'night' ? .2 : tod === 'dusk' ? .5 : .7;
  T3.sun.color.set(tod === 'dusk' ? 0xffc28a : tod === 'night' ? 0x8fa0ff : 0xffffff);
}
function t3Rebuild(room) {
  for (const g of [...T3.items.children]) { T3.items.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  for (const l of T3.lights) l.parent?.remove(l); T3.lights = [];
  const night = timeOfDay() !== 'day';
  const firstWindow = room.items.find(i => i.key === 'window')?.id; // only one window gets the sun
  for (const it of room.items) {
    if (!ITEMS[it.key]) continue;
    const g = buildItem(it, { noSun: it.key === 'window' && it.id !== firstWindow }); T3.items.add(g);
    const L = MODELS[it.key]?.light;
    if (L && !it.off && T3.lights.length < 4) { const pl = new THREE.PointLight(0xffd28a, night ? .8 : .35, 260, 2); const v = new THREE.Vector3(...L); g.updateMatrix(); v.applyMatrix4(g.matrix); pl.position.copy(v); T3.world.add(pl); T3.lights.push(pl); }
  }
  T3.selBox && T3.scene.remove(T3.selBox); T3.selBox = null; t3Hover(null);
  const sg = T3.items.children.find(g => g.userData.pick.id === selItem);
  if (sg && T3.interactive) { T3.selBox = new THREE.BoxHelper(sg, 0x8b5cf6); T3.scene.add(T3.selBox); }
  t3Lighting();
}
function t3PetLook() {
  const sig = JSON.stringify([petLook(), stageIndex(), petMood(), T3.petPose || '']);
  if (sig === T3.petSig) return;
  T3.petSig = sig;
  const svg = petSVG(T3.petPose === 'curl' ? { mood: 'sleepy' } : {}), tex = svgTexture(svg, 'pet|' + sig, 480, 448);
  T3.petSprite.material.map = tex; T3.petSprite.material.needsUpdate = true;
}

// attach the shared canvas to whichever 3D room is on screen and keep it drawn
function t3Sync() {
  const roomEl = document.querySelector('.dio-room[data-gl]');
  if (!roomEl || !t3Init()) return;
  const dio = roomEl.querySelector('.dio'), cv = T3.renderer.domElement;
  if (cv.parentElement !== dio) dio.insertBefore(cv, dio.querySelector('.dz-front'));
  const s = parseFloat(dio.style.getPropertyValue('--s')) || .6;
  const pr = Math.min(2.5, Math.max(.6, s * (window.devicePixelRatio || 1)));
  if (T3.renderer.getPixelRatio() !== pr) T3.renderer.setPixelRatio(pr);
  T3.renderer.setSize(CAM.SW, CAM.SH, false);
  cv.style.width = CAM.SW + 'px'; cv.style.height = CAM.SH + 'px';
  const room = state.home.rooms.find(r => r.id === roomEl.dataset.room) || curRoom();
  T3.interactive = roomEl.classList.contains('interactive');
  T3.ghost = roomEl.querySelector('.r-pet');
  // zoomed out to the whole house, or framing just this room
  T3.houseMode = T3.interactive && !!state.home.houseView && state.home.rooms.length > 1;
  const frame = T3.houseMode ? houseFrame(room) : null;
  if (JSON.stringify(frame) !== JSON.stringify(CAM_FRAME)) { CAM_FRAME = frame; if (T3.view) { setCamView(T3.view.yaw, T3.view.tilt); t3ApplyCam(); } T3.cutKey = ''; }
  const houseSig = JSON.stringify([room.id, state.home.rooms.map(r => [r.id, r.gx, r.gz, r.wall, r.floor, r.id === room.id ? 0 : r.items]), timeOfDay()]);
  if (houseSig !== T3.houseSig) { T3.houseSig = houseSig; t3BuildHouse(room); }
  const sig = JSON.stringify([room.id, room.items, timeOfDay(), T3.interactive && selItem]);
  if (sig !== T3.sig) { T3.sig = sig; t3Rebuild(room); T3.cutKey = ''; }
  if (!T3.view) { const v = state.home.view || VIEW0; T3.view = { ...v }; setCamView(v.yaw, v.tilt); t3ApplyCam(); }
  t3UpdateCut();
  if (T3.roomId !== room.id) { T3.roomId = room.id; T3.petCur = null; T3.petPath = null; for (const o of T3.friends.values()) o.cur = null; }
  // furniture moved or sold from under the pet? it hops back down to the floor
  const pp = state.home.petPos[room.id];
  if (pp && pp.y > 0 && !(T3.petPath && T3.petPath.length)) { const top = perchAt(room, pp.x, pp.z); if (!top || top.y !== pp.y) { pp.y = 0; pp.on = null; } }
  t3PetLook();
  t3SyncFriends();
  T3.dirty = true;
  if (!T3.raf) T3.raf = requestAnimationFrame(t3Loop);
}
function t3Loop(now) {
  const cv = T3.renderer.domElement;
  if (!cv.isConnected || document.hidden) { T3.raf = 0; return; }
  T3.raf = requestAnimationFrame(t3Loop);
  if (now - T3.last < 30) return; // ~30 fps is plenty
  const dt = Math.min(.1, (now - T3.last) / 1000); T3.last = now;
  // pet: walk smoothly toward where it wants to be (unless you are holding or throwing it)
  const room = state.home.rooms.find(r => r.id === T3.roomId); if (!room) return;
  const tv = state.home.view || VIEW0, vw = T3.view;
  if (vw.yaw !== tv.yaw || vw.tilt !== tv.tilt) {
    const k = T3.snap ? 1 : Math.min(1, dt * 7); T3.snap = false;
    vw.yaw += (tv.yaw - vw.yaw) * k; vw.tilt += (tv.tilt - vw.tilt) * k;
    if (Math.abs(tv.yaw - vw.yaw) < 1e-3 && Math.abs(tv.tilt - vw.tilt) < 1e-3) { vw.yaw = tv.yaw; vw.tilt = tv.tilt; }
    setCamView(vw.yaw, vw.tilt); t3ApplyCam(); t3UpdateCut();
  }
  const pp = state.home.petPos[room.id] || { x: W3 / 2, z: D3 * .7 };
  if (!T3.petCur) { T3.petCur = { x: pp.x, y: pp.y || 0, z: pp.z }; T3.petPath = null; }
  if (!T3.petManual) {
    if (T3.petPath && T3.petPath.length) { const f = stepWalker(T3.petCur, T3.petPath, dt, now); if (f != null) pp.flip = f; }
    else { const k = Math.min(1, dt * .9); T3.petCur.x += (pp.x - T3.petCur.x) * k; T3.petCur.z += (pp.z - T3.petCur.z) * k; T3.petCur.y += ((pp.y || 0) - T3.petCur.y) * Math.min(1, dt * 8); }
  }
  const pb = petBox(), p = T3.petCur, sp = T3.petSprite;
  const bt = (now - T3.boingAt) / 500, boing = bt < 1 ? Math.sin(bt * Math.PI * 2) * .12 * (1 - bt) : 0;
  const bob = 1 + Math.sin(now / 380) * .012;
  sp.center.set(.5, 1 - pb.base); sp.position.set(p.x, p.y, p.z);
  const curl = T3.petPose === 'curl' && !T3.petManual; // curled up asleep: low and round
  sp.scale.set(pb.w * (pp.flip ? -1 : 1) * (1 + boing) * (curl ? 1.12 : 1), pb.h * (curl ? .7 + Math.sin(now / 900) * .015 : bob) * (1 - boing), 1);
  // the book: in its mouth while it carries it, open on the floor (facing you) while it reads
  if (T3.petProp || T3.book) {
    const bk = t3Book(), prop = T3.petManual ? null : T3.petProp;
    bk.visible = !!prop;
    if (prop) {
      const [cx, , cz] = CAM.C, wx = T3.world.position.x, wz = T3.world.position.z;
      let dx = cx - wx - p.x, dz = cz - wz - p.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const open = prop === 'open';
      bk.userData.open.visible = open; bk.userData.closed.visible = !open;
      bk.rotation.set(open ? 0 : .3, Math.atan2(dx, dz) + (open ? 0 : Math.PI / 2), 0);
      // the pet's picture is drawn ~30 cm in front of its feet, so the book is nudged nearer too (see t3Book); sized to the pet
      const k = clamp(pb.h / 75, .8, 2.4); bk.scale.setScalar(k);
      bk.position.set(p.x + dx * 22 + (open ? 0 : (pp.flip ? -1 : 1) * pb.w * .12), p.y + (open ? 1.5 : pb.h * .22), p.z + dz * 22);
    }
  }
  sp.material.rotation = T3.petSpin || 0;
  const floorY = Math.min(p.y, pp.y || 0), air = p.y - floorY, shs = pb.w * .3 * Math.max(.35, 1 - air / 300);
  T3.petShadow.position.set(p.x, floorY + .7, p.z); T3.petShadow.scale.set(shs, shs * .55, 1); T3.petShadow.material.opacity = .22 * Math.max(.3, 1 - air / 300);
  if (T3.ghost) T3.ghost.style.cssText = standCSS(p.x, p.y, p.z, pb.w, pb.h, pb.base) + ';z-index:9600;pointer-events:none;transition:none';
  // friends stroll toward wherever they want to be
  (state.home.friends || []).forEach((f, i) => {
    const o = T3.friends.get(f.id); if (!o) return;
    const tp = friendPos(f, i), b = friendBox(f);
    if (!o.cur) { o.cur = { x: tp.x, y: 0, z: tp.z }; o.path = null; tp.y = 0; tp.on = null; }
    if (o.path && o.path.length) { const fl = stepWalker(o.cur, o.path, dt, now); if (fl != null) tp.flip = fl; }
    else { const k = Math.min(1, dt * .8); o.cur.x += (tp.x - o.cur.x) * k; o.cur.z += (tp.z - o.cur.z) * k; o.cur.y += ((tp.y || 0) - o.cur.y) * Math.min(1, dt * 8); }
    const ft = (now - (o.boingAt || 0)) / 500, fb = ft < 1 ? Math.sin(ft * Math.PI * 2) * .12 * (1 - ft) : 0;
    o.sprite.center.set(.5, 1 - b.base); o.sprite.position.set(o.cur.x, o.cur.y, o.cur.z);
    o.sprite.scale.set(b.w * (tp.flip ? -1 : 1) * (1 + fb), b.h * (1 + Math.sin(now / 410 + i * 1.7) * .012) * (1 - fb), 1);
    const fs = b.w * .3; o.shadow.position.set(o.cur.x, o.cur.y + .7, o.cur.z); o.shadow.scale.set(fs, fs * .55, 1);
  });
  // walking through a doorway: the house slides over to the new room
  if (T3.slide) {
    const k = Math.min(1, (now - T3.slide.t0) / 450), e = 1 - Math.pow(1 - k, 3);
    T3.world.position.set(T3.slide.x * (1 - e), 0, T3.slide.z * (1 - e));
    if (k >= 1) T3.slide = null;
  }
  if (T3.selBox) T3.selBox.update();
  T3.renderer.render(T3.scene, T3.camera);
}
// move a pet one frame along its trip: walk legs at a steady pace, hop legs in an arc.
// Returns which way it faces (true = left), or null when that doesn't change.
function stepWalker(w, path, dt, now) {
  const leg = path[0]; if (!leg) return null;
  if (leg.mode === 'act') { path.shift(); try { leg.fn && leg.fn(); } catch (e) { console.warn(e); } return null; }
  if (leg.mode === 'wait') { if (!leg.until) leg.until = now + leg.ms; if (now >= leg.until) path.shift(); return null; }
  if (leg.mode === 'hop') {
    if (!leg.t0) { leg.t0 = now; leg.from = { ...w }; }
    const k = Math.min(1, (now - leg.t0) / 560), a = leg.from, peak = Math.max(a.y, leg.y) + 32;
    const ctrl = 2 * peak - (a.y + leg.y) / 2; // a curve whose top is about `peak`
    w.x = a.x + (leg.x - a.x) * k; w.z = a.z + (leg.z - a.z) * k;
    w.y = (1 - k) * (1 - k) * a.y + 2 * (1 - k) * k * ctrl + k * k * leg.y;
    if (k >= 1) { w.y = leg.y; path.shift(); }
    return Math.abs(leg.x - a.x) > 4 ? leg.x < a.x : null;
  }
  const dx = leg.x - w.x, dz = leg.z - w.z, d = Math.hypot(dx, dz), step = 90 * dt;
  if (d <= step) { w.x = leg.x; w.z = leg.z; path.shift(); } else { w.x += dx / d * step; w.z += dz / d * step; }
  return Math.abs(dx) > 3 ? dx < 0 : null;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && T3.renderer && !T3.raf && T3.renderer.domElement.isConnected) T3.raf = requestAnimationFrame(t3Loop); });

// what 3D thing is under the pointer?
function t3Pick(cx, cy) {
  if (!T3.renderer || !T3.renderer.domElement.isConnected) return null;
  const r = T3.renderer.domElement.getBoundingClientRect();
  T3.ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height * 2 - 1)), T3.camera);
  const friendSprites = [...T3.friends.values()].map(o => o.sprite);
  const hits = T3.ray.intersectObjects([...T3.items.children, T3.petSprite, ...friendSprites, ...(T3.house ? [T3.house] : [])], true);
  const pb = petBox(), wx = T3.world.position.x;
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  for (const h of hits) {
    if (!shown(h.object)) continue;
    let o = h.object; while (o && !o.userData.pick) o = o.parent;
    if (!o) continue;
    const pk = o.userData.pick;
    if (pk.blocker) return null; // this room's own walls and floor: nothing to pick up there
    if (pk.isPet) { const p = T3.petCur || {}; if (Math.abs(h.point.x - wx - p.x) > pb.w * .3 || h.point.y - (p.y || 0) > pb.h * .8) continue; }
    if (pk.friend) { const fo = T3.friends.get(pk.friend), f = state.home.friends.find(x => x.id === pk.friend); if (!fo?.cur || !f || Math.abs(h.point.x - wx - fo.cur.x) > friendBox(f).w * .3) continue; }
    return pk;
  }
  return null;
}
// a handle that moves a 3D thing while you drag or throw it
function t3Handle(pick) {
  if (pick.isPet) return {
    draw(x, y, z) { T3.petManual = true; T3.petCur = { x, y, z }; T3.petPath = null; if (T3.petPose || T3.petProp) { T3.petPose = T3.petProp = null; t3PetLook(); } },
    spin(deg) { T3.petSpin = deg * Math.PI / 180; },
    boing() { T3.boingAt = performance.now(); },
    end() { T3.petManual = false; T3.petSpin = 0; },
  };
  const g = T3.items.children.find(o => o.userData.pick.id === pick.id), it = curRoom().items.find(i => i.id === pick.id);
  return {
    // while held, floor and table things float a little above where they'll land
    draw(x, y, z, held, side) { if (g) placeGroup(g, side ? { ...it, wall: side } : it, x, y + (held && ITEMS[it.key].place !== 'wall' ? 4 : 0), z); if (T3.selBox) T3.selBox.update(); if (T3.hoverBox) T3.hoverBox.update(); },
    turn() { if (g) g.rotation.y = (it.rot || 0) * Math.PI / 2; },
    spin(deg) { if (g) { g.rotation.z = -deg * Math.PI / 180; g.rotation.x = deg * Math.PI / 360; } },
    boing() {},
    end() { if (g) { g.rotation.z = 0; g.rotation.x = 0; } },
  };
}
