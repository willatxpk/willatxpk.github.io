'use strict';
/* ============ Furniture & decor catalog ============
   Sizes are real-world centimetres (w × h, seen from the front). A room is 600 cm wide,
   so a 200 cm sofa takes a third of the wall — everything is to scale with the pet.
   place: floor | wall | surface (sits on desks/tables) | rug | ceiling
   draw(c) returns SVG inside a viewBox of 0 0 w h; c is the item's (recolorable) main colour. */

function shade(hex, amt) {
  const n = parseInt(String(hex).slice(1), 16);
  const f = c => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
const SK = 'stroke="rgba(0,0,0,.28)" stroke-width="1.5"';
const R = (x, y, w, h, f, rx = 0, o = SK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${o}/>`;
const C = (cx, cy, r, f, o = SK) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${o}/>`;
const E = (cx, cy, rx, ry, f, o = SK) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
const PA = (d, f, o = SK) => `<path d="${d}" fill="${f}" ${o}/>`;
const LN = (x1, y1, x2, y2, s, w = 2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
const dk = c => shade(c, -0.25), lt = c => shade(c, 0.35);
const WOOD = '#b98353', WOODD = '#8a5a36', METAL = '#9aa3ad', BLACK = '#2b2b33';

const leaves = (cx, cy, s, c = '#4caf50') => [[-1, -.4], [1, -.5], [0, -1], [-.7, -1], [.7, -1.1], [0, -.3]].map(([dx, dy]) => E(cx + dx * s, cy + dy * s, s * .55, s * .3, dx < 0 ? shade(c, -.1) : c, '')).join('');

const ITEMS = {
  /* ---------- furniture ---------- */
  sofa: { name: 'Sofa', cat: 'furniture', cost: 120, comfort: 8, w: 200, h: 85, place: 'floor', c: '#6b8afd',
    draw: c => R(8, 8, 184, 44, c, 14) + R(16, 40, 168, 24, lt(c), 8) + R(0, 28, 30, 46, dk(c), 12) + R(170, 28, 30, 46, dk(c), 12) + R(10, 62, 180, 14, dk(c), 5) + R(20, 76, 8, 9, WOODD, 2) + R(172, 76, 8, 9, WOODD, 2) },
  armchair: { name: 'Armchair', cat: 'furniture', cost: 70, comfort: 5, w: 90, h: 90, place: 'floor', c: '#e07a5f',
    draw: c => R(10, 4, 70, 50, c, 14) + R(14, 46, 62, 22, lt(c), 8) + R(0, 34, 18, 44, dk(c), 9) + R(72, 34, 18, 44, dk(c), 9) + R(8, 68, 74, 12, dk(c), 4) + R(14, 80, 6, 10, WOODD) + R(70, 80, 6, 10, WOODD) },
  beanbag: { name: 'Bean bag', cat: 'furniture', cost: 45, comfort: 4, w: 90, h: 70, place: 'floor', c: '#f4a261',
    draw: c => PA('M10 68 C0 40 15 8 45 6 C75 4 92 38 82 68 Z', c) + E(45, 40, 22, 9, lt(c), '') },
  bed: { name: 'Bed', cat: 'furniture', cost: 180, comfort: 9, w: 210, h: 100, place: 'floor', c: '#7c9cbf',
    draw: c => R(0, 6, 20, 94, WOOD, 6) + R(16, 48, 188, 26, '#f4f1ea', 8) + R(80, 42, 128, 32, c, 10) + E(48, 44, 26, 11, '#ffffff') + R(16, 72, 190, 14, WOODD, 3) + R(22, 86, 8, 14, WOODD) + R(194, 86, 8, 14, WOODD) + R(198, 38, 12, 62, WOOD, 5) },
  desk: { name: 'Desk', cat: 'furniture', cost: 90, comfort: 3, w: 140, h: 76, place: 'floor', c: WOOD,
    draw: c => R(0, 0, 140, 7, c, 2) + R(4, 7, 6, 69, dk(c)) + R(92, 7, 44, 62, dk(c), 2) + R(96, 12, 36, 24, c, 2) + R(96, 40, 36, 24, c, 2) + C(114, 24, 2, '#eee', '') + C(114, 52, 2, '#eee', '') + R(92, 69, 6, 7, dk(c)) + R(130, 69, 6, 7, dk(c)) },
  chair: { name: 'Desk chair', cat: 'furniture', cost: 50, comfort: 2, w: 60, h: 100, place: 'floor', c: '#374151',
    draw: c => R(12, 0, 36, 46, c, 10) + R(4, 48, 52, 12, c, 6) + R(27, 60, 6, 24, '#555') + R(4, 84, 52, 5, '#444', 2) + C(8, 93, 5, '#222') + C(52, 93, 5, '#222') + C(30, 94, 5, '#222') },
  stool: { name: 'Stool', cat: 'furniture', cost: 20, comfort: 1, w: 40, h: 60, place: 'floor', c: '#d4a373',
    draw: c => R(0, 0, 40, 7, c, 3) + PA('M6 7 L2 60 L7 60 L11 7Z M34 7 L38 60 L33 60 L29 7Z', dk(c)) + R(6, 36, 28, 3, dk(c)) },
  bookshelf: { name: 'Bookshelf', cat: 'furniture', cost: 110, comfort: 6, w: 90, h: 190, place: 'floor', c: WOOD,
    draw: c => {
      let s = R(0, 0, 90, 190, c, 3) + R(6, 6, 78, 178, dk(c));
      const cols = ['#e63946', '#457b9d', '#2a9d8f', '#e9c46a', '#8e44ad', '#f4a261', '#1d3557', '#06d6a0'];
      [6, 50, 94, 138].forEach((y, row) => {
        s += R(6, y + 39, 78, 5, c);
        let x = 9;
        for (let i = 0; i < 9 && x < 78; i++) { const w = 6 + ((i * 7 + row * 3) % 5), h = 26 + ((i * 5 + row) % 11); if ((i + row) % 5 === 4) { x += 8; continue; } s += R(x, y + 39 - h, w, h, cols[(i + row * 3) % cols.length], 1); x += w + 1; }
      });
      return s;
    } },
  dresser: { name: 'Dresser', cat: 'furniture', cost: 80, comfort: 4, w: 100, h: 90, place: 'floor', c: '#c9a227',
    draw: c => R(0, 0, 100, 82, c, 3) + [6, 31, 56].map(y => R(6, y, 88, 21, lt(c), 2) + C(38, y + 10, 2.5, '#5b4636', '') + C(62, y + 10, 2.5, '#5b4636', '')).join('') + R(6, 82, 8, 8, dk(c)) + R(86, 82, 8, 8, dk(c)) },
  wardrobe: { name: 'Wardrobe', cat: 'furniture', cost: 140, comfort: 5, w: 110, h: 200, place: 'floor', c: '#a47148',
    draw: c => R(0, 0, 110, 192, c, 3) + R(5, 6, 48, 180, lt(c), 2) + R(57, 6, 48, 180, lt(c), 2) + R(47, 86, 3, 20, '#5b4636', 1) + R(60, 86, 3, 20, '#5b4636', 1) + R(4, 192, 8, 8, dk(c)) + R(98, 192, 8, 8, dk(c)) },
  coffeetable: { name: 'Coffee table', cat: 'furniture', cost: 45, comfort: 2, w: 110, h: 45, place: 'floor', c: WOOD,
    draw: c => R(0, 0, 110, 8, c, 3) + R(8, 8, 7, 37, dk(c)) + R(95, 8, 7, 37, dk(c)) + R(8, 30, 94, 4, dk(c)) },
  sidetable: { name: 'Side table', cat: 'furniture', cost: 30, comfort: 1, w: 50, h: 55, place: 'floor', c: '#e9edc9',
    draw: c => R(0, 0, 50, 6, c, 2) + R(4, 6, 42, 22, dk(c), 2) + C(25, 17, 2, '#555', '') + R(6, 28, 5, 27, dk(c)) + R(39, 28, 5, 27, dk(c)) },
  diningtable: { name: 'Dining table', cat: 'furniture', cost: 90, comfort: 3, w: 160, h: 76, place: 'floor', c: WOOD,
    draw: c => R(0, 0, 160, 8, c, 3) + R(4, 8, 152, 8, dk(c)) + R(10, 16, 8, 60, dk(c)) + R(142, 16, 8, 60, dk(c)) },
  petbed: { name: 'Pet bed', cat: 'furniture', cost: 35, comfort: 4, w: 80, h: 28, place: 'floor', c: '#ef476f',
    draw: c => E(40, 18, 40, 10, dk(c)) + E(40, 14, 38, 12, c) + E(40, 14, 28, 7, lt(lt(c)), '') },
  fireplace: { name: 'Fireplace', cat: 'furniture', cost: 300, comfort: 12, w: 150, h: 120, place: 'floor', c: '#b5651d',
    draw: c => R(0, 0, 150, 12, '#ddd', 2) + R(8, 12, 134, 108, c) + Array.from({ length: 8 }, (_, i) => LN(8, 24 + i * 13, 142, 24 + i * 13, dk(c), 1)).join('') + PA('M40 120 L40 62 Q75 36 110 62 L110 120Z', '#1c1917') + `<g class="flame">${PA('M75 118 C58 108 62 88 72 80 C70 92 80 92 78 82 C90 92 94 108 75 118Z', '#f97316', '')}${PA('M75 118 C66 112 68 100 74 96 C74 104 80 104 79 98 C84 104 84 114 75 118Z', '#fde047', '')}</g>` + R(52, 114, 46, 6, '#5b3a29', 2) },
  piano: { name: 'Piano', cat: 'furniture', cost: 400, comfort: 12, w: 150, h: 125, place: 'floor', c: '#1f1f24',
    draw: c => R(0, 0, 150, 72, c, 4) + R(6, 60, 138, 18, '#f8f8f8', 1) + Array.from({ length: 10 }, (_, i) => R(14 + i * 13, 60, 6, 10, '#111', 0, '')).join('') + R(0, 78, 150, 12, c, 2) + R(8, 90, 10, 35, c) + R(132, 90, 10, 35, c) + R(60, 20, 30, 22, '#f5f0e6', 1) },
  labbench: { name: 'Lab bench', cat: 'furniture', cost: 200, comfort: 6, w: 180, h: 92, place: 'floor', c: '#cbd5e1',
    draw: c => R(0, 0, 180, 9, '#334155', 2) + R(4, 9, 172, 83, c, 2) + R(10, 16, 50, 70, lt(c), 2) + R(66, 16, 50, 70, lt(c), 2) + R(122, 16, 50, 70, lt(c), 2) + R(32, 46, 6, 3, '#64748b', 1) + R(88, 46, 6, 3, '#64748b', 1) + R(144, 46, 6, 3, '#64748b', 1) },
  counter: { name: 'Kitchen counter', cat: 'furniture', cost: 160, comfort: 5, w: 180, h: 92, place: 'floor', c: '#8ecae6',
    draw: c => R(0, 0, 180, 8, '#e5e7eb', 2) + R(4, 8, 172, 80, c, 2) + R(10, 14, 50, 68, lt(c), 2) + R(66, 14, 50, 68, lt(c), 2) + R(122, 14, 50, 68, lt(c), 2) + R(50, 44, 4, 10, '#64748b', 1) + R(72, 44, 4, 10, '#64748b', 1) + R(162, 44, 4, 10, '#64748b', 1) + R(90, -14, 4, 14, METAL, 1) + R(90, -14, 16, 4, METAL, 1) + R(4, 88, 172, 4, '#333') },
  stove: { name: 'Stove', cat: 'furniture', cost: 120, comfort: 3, w: 75, h: 92, place: 'floor', c: '#f1f5f9',
    draw: c => R(0, 0, 75, 92, c, 3) + R(0, 0, 75, 16, '#cbd5e1', 3) + [12, 28, 47, 63].map(x => C(x, 8, 3.5, '#334155', '')).join('') + R(8, 26, 59, 52, '#1f2937', 4) + R(14, 32, 47, 30, '#f59e0b', 3, 'opacity=".25"') + R(12, 22, 51, 4, METAL, 2) },
  fridge: { name: 'Fridge', cat: 'furniture', cost: 150, comfort: 4, w: 75, h: 180, place: 'floor', c: '#e2e8f0',
    draw: c => R(0, 0, 75, 176, c, 6) + LN(2, 64, 73, 64, 'rgba(0,0,0,.3)', 1.5) + R(62, 20, 4, 30, '#94a3b8', 2) + R(62, 76, 4, 40, '#94a3b8', 2) + R(10, 80, 22, 16, '#fde68a', 1) + R(6, 176, 8, 4, '#333') + R(61, 176, 8, 4, '#333') },
  bathtub: { name: 'Bathtub', cat: 'furniture', cost: 200, comfort: 8, w: 170, h: 70, place: 'floor', c: '#ffffff',
    draw: c => PA('M0 14 L170 14 L162 52 Q158 60 146 60 L24 60 Q12 60 8 52Z', c) + E(85, 16, 82, 5, '#bde0fe', '') + [20, 40, 62, 90, 120].map((x, i) => C(x, 10 - (i % 2) * 4, 5 + (i % 3), '#ffffff', 'stroke="#cde" stroke-width="1"')).join('') + R(20, 60, 10, 10, METAL, 2) + R(140, 60, 10, 10, METAL, 2) + R(150, 0, 5, 14, METAL) + R(140, 0, 15, 4, METAL, 2) },
  tvstand: { name: 'TV stand', cat: 'furniture', cost: 60, comfort: 2, w: 150, h: 50, place: 'floor', c: '#3d405b',
    draw: c => R(0, 0, 150, 44, c, 3) + R(6, 6, 66, 32, lt(c), 2) + R(78, 6, 66, 32, lt(c), 2) + R(10, 44, 8, 6, '#222') + R(132, 44, 8, 6, '#222') },
  aquarium: { name: 'Aquarium', cat: 'furniture', cost: 220, comfort: 10, w: 100, h: 130, place: 'floor', c: WOODD,
    draw: c => R(0, 66, 100, 64, c, 3) + R(4, 0, 92, 66, '#7dd3fc', 3, 'stroke="#94a3b8" stroke-width="3" opacity=".9"') + R(4, 52, 92, 14, '#d6c08d', 0, '') + PA('M20 60 q-4 -20 4 -36 q-2 18 2 36z', '#16a34a', '') + PA('M80 60 q6 -16 0 -30 q-6 14 0 30z', '#22c55e', '') + `<g class="fish">${PA('M40 28 q10 -8 20 0 q-10 8 -20 0z M60 28 l7 -5 l0 10z', '#fb923c', '')}${PA('M58 44 q-7 -5 -14 0 q7 5 14 0z M44 44 l-5 -4 l0 8z', '#facc15', '')}</g>` + C(30, 18, 2, '#fff', 'opacity=".7"') + C(34, 10, 1.5, '#fff', 'opacity=".7"') },
  /* ---------- tech ---------- */
  tv: { name: 'Flat-screen TV', cat: 'tech', cost: 150, comfort: 6, w: 120, h: 76, place: 'surface', c: '#111827',
    draw: c => R(0, 0, 120, 68, c, 3) + `<rect x="5" y="5" width="110" height="58" rx="1" fill="url(#tvg)"/>` + `<defs><linearGradient id="tvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs>` + R(52, 68, 16, 4, '#333') + R(38, 72, 44, 4, '#333', 2) },
  monitor: { name: 'Computer', cat: 'tech', cost: 100, comfort: 4, w: 60, h: 48, place: 'surface', c: '#1f2937',
    draw: c => R(0, 0, 60, 36, c, 3) + R(3, 3, 54, 30, '#0ea5e9', 1, '') + R(8, 8, 26, 3, '#fff', 1, 'opacity=".8"') + R(8, 14, 38, 2, '#fff', 1, 'opacity=".5"') + R(8, 19, 30, 2, '#fff', 1, 'opacity=".5"') + R(26, 36, 8, 8, '#555') + R(16, 44, 28, 4, '#555', 2) },
  laptop: { name: 'Laptop', cat: 'tech', cost: 80, comfort: 3, w: 36, h: 26, place: 'surface', c: '#94a3b8',
    draw: c => R(3, 0, 30, 21, c, 2) + R(5, 2, 26, 17, '#1e293b', 1, '') + PA('M0 22 L36 22 L33 26 L3 26Z', dk(c)) },
  console: { name: 'Game console', cat: 'tech', cost: 60, comfort: 3, w: 36, h: 14, place: 'surface', c: '#f8fafc',
    draw: c => R(0, 2, 36, 12, c, 3) + R(4, 6, 10, 2, '#22d3ee', 1, '') + C(28, 8, 2, '#ef4444', '') },
  speaker: { name: 'Speaker', cat: 'tech', cost: 70, comfort: 3, w: 30, h: 90, place: 'floor', c: '#27272a',
    draw: c => R(0, 0, 30, 90, c, 4) + C(15, 22, 8, '#52525b') + C(15, 22, 3, '#18181b', '') + C(15, 60, 12, '#52525b') + C(15, 60, 5, '#18181b', '') },
  floorlamp: { name: 'Floor lamp', cat: 'tech', cost: 40, comfort: 3, w: 44, h: 170, place: 'floor', c: '#fcd34d',
    draw: c => `<ellipse cx="22" cy="30" rx="34" ry="26" fill="${c}" opacity=".18"/>` + PA('M8 34 L36 34 L30 4 L14 4Z', c) + R(20, 34, 4, 128, '#4b5563') + E(22, 166, 16, 4, '#374151') },
  desklamp: { name: 'Desk lamp', cat: 'tech', cost: 25, comfort: 2, w: 30, h: 45, place: 'surface', c: '#10b981',
    draw: c => E(10, 43, 9, 2.5, dk(c)) + LN(10, 42, 14, 22, '#555', 2.5) + LN(14, 22, 22, 12, '#555', 2.5) + PA('M16 8 L30 4 L30 20 Z', c) + `<circle cx="27" cy="18" r="8" fill="#fde68a" opacity=".35"/>` },
  arcade: { name: 'Arcade machine', cat: 'tech', cost: 350, comfort: 12, w: 70, h: 180, place: 'floor', c: '#7c3aed',
    draw: c => PA('M4 180 L4 20 L14 0 L66 0 L66 180Z', c) + R(10, 6, 52, 16, '#fbbf24', 2) + R(12, 30, 48, 44, '#0f172a', 3) + R(18, 40, 6, 6, '#22c55e', 0, '') + R(34, 52, 10, 6, '#ef4444', 0, '') + PA('M8 84 L66 84 L66 102 L8 102Z', dk(c)) + C(24, 92, 4, '#ef4444') + C(40, 92, 3, '#3b82f6') + C(50, 92, 3, '#facc15') + R(22, 120, 30, 30, dk(c), 2) },
  recordplayer: { name: 'Record player', cat: 'tech', cost: 90, comfort: 4, w: 46, h: 18, place: 'surface', c: '#a16207',
    draw: c => R(0, 8, 46, 10, c, 2) + E(20, 8, 16, 3.5, '#111', '') + E(20, 8, 4, 1, '#ef4444', '') + LN(38, 4, 30, 8, '#ccc', 1.5) },
  vacuum: { name: 'Robot vacuum', cat: 'tech', cost: 70, comfort: 2, w: 36, h: 9, place: 'floor', c: '#334155',
    draw: c => R(0, 1, 36, 8, c, 4) + R(14, 3, 8, 2, '#22c55e', 1, '') },
  microscope: { name: 'Microscope', cat: 'tech', cost: 90, comfort: 4, w: 30, h: 45, place: 'surface', c: '#e5e7eb',
    draw: c => R(2, 40, 26, 5, '#374151', 2) + PA('M20 40 L20 26 Q20 14 10 12 L8 16 Q15 18 15 26 L15 40Z', c) + R(4, 22, 14, 4, '#374151') + R(6, 2, 7, 16, '#374151', 2, 'transform="rotate(-20 9 10)"') + C(17, 30, 3, '#94a3b8') },
  beakers: { name: 'Beaker set', cat: 'tech', cost: 35, comfort: 2, w: 40, h: 26, place: 'surface', c: '#22d3ee',
    draw: c => PA('M2 6 L14 6 L13 26 L3 26Z', '#e0f2fe') + R(3, 14, 10, 12, c, 0, 'opacity=".7"') + PA('M20 2 L24 2 L24 10 L32 26 L12 26 L20 10Z', '#e0f2fe') + PA('M16 18 L28 18 L32 26 L12 26Z', '#a3e635', 'opacity=".8"') + R(33, 10, 5, 16, '#e0f2fe', 2) + R(33, 16, 5, 10, '#f472b6', 2, 'opacity=".8"') },
  coffeemaker: { name: 'Coffee machine', cat: 'tech', cost: 45, comfort: 3, w: 30, h: 40, place: 'surface', c: '#b91c1c',
    draw: c => R(0, 0, 30, 10, c, 3) + R(0, 10, 10, 30, c) + R(0, 36, 30, 4, dk(c), 1) + R(14, 20, 12, 14, '#fff', 2) + R(14, 24, 12, 4, '#6b3e26', 0, '') },
  /* ---------- plants ---------- */
  plant: { name: 'Small plant', cat: 'plants', cost: 15, comfort: 2, w: 30, h: 45, place: 'surface', c: '#d9825b',
    draw: c => leaves(15, 22, 13) + PA('M5 26 L25 26 L22 45 L8 45Z', c) },
  monstera: { name: 'Monstera', cat: 'plants', cost: 40, comfort: 4, w: 75, h: 125, place: 'floor', c: '#e9d8a6',
    draw: c => leaves(37, 55, 34, '#2d6a4f') + leaves(37, 30, 22, '#40916c') + PA('M20 88 L55 88 L50 125 L25 125Z', c) },
  cactus: { name: 'Cactus', cat: 'plants', cost: 12, comfort: 1, w: 25, h: 42, place: 'surface', c: '#f4a261',
    draw: c => R(9, 2, 8, 28, '#52b788', 4) + R(3, 10, 5, 12, '#52b788', 3) + R(18, 6, 5, 12, '#52b788', 3) + C(13, 2, 2, '#ef476f', '') + PA('M3 30 L22 30 L19 42 L6 42Z', c) },
  figtree: { name: 'Fig tree', cat: 'plants', cost: 60, comfort: 5, w: 75, h: 180, place: 'floor', c: '#ffffff',
    draw: c => R(35, 70, 5, 80, '#7c5c3b', 0, '') + leaves(37, 50, 30, '#386641') + leaves(30, 90, 20, '#6a994e') + leaves(46, 22, 18, '#6a994e') + PA('M20 145 L55 145 L51 180 L24 180Z', c) },
  flowers: { name: 'Flower vase', cat: 'plants', cost: 18, comfort: 2, w: 25, h: 45, place: 'surface', c: '#a5b4fc',
    draw: c => LN(12, 22, 8, 6, '#2d6a4f', 1.5) + LN(13, 22, 18, 4, '#2d6a4f', 1.5) + LN(12, 22, 12, 8, '#2d6a4f', 1.5) + C(8, 6, 4, '#ef476f') + C(18, 4, 4, '#ffd166') + C(12, 8, 3.5, '#f72585') + PA('M6 22 Q2 34 8 45 L17 45 Q23 34 19 22Z', c) },
  hangingplant: { name: 'Hanging plant', cat: 'plants', cost: 25, comfort: 2, w: 40, h: 70, place: 'ceiling', c: '#e76f51',
    draw: c => LN(20, 0, 8, 30, '#a3a3a3', 1) + LN(20, 0, 32, 30, '#a3a3a3', 1) + E(20, 34, 14, 7, c) + PA('M10 36 q-4 14 -2 30 M16 38 q-2 12 2 24 M26 38 q6 12 2 26 M30 36 q6 10 4 18', 'none', 'stroke="#40916c" stroke-width="3" stroke-linecap="round"') + leaves(20, 30, 8, '#52b788') },
  bonsai: { name: 'Bonsai', cat: 'plants', cost: 55, comfort: 4, w: 40, h: 34, place: 'surface', c: '#264653',
    draw: c => PA('M18 26 Q16 16 10 12 M20 26 Q24 14 30 10', 'none', 'stroke="#6b4f3a" stroke-width="3" fill="none"') + E(10, 10, 9, 5, '#40916c', '') + E(30, 8, 10, 6, '#52b788', '') + E(20, 5, 7, 4, '#2d6a4f', '') + R(4, 26, 32, 8, c, 2) },
  xmastree: { name: 'Holiday tree', cat: 'plants', cost: 90, comfort: 8, w: 110, h: 200, place: 'floor', c: '#2d6a4f',
    draw: c => R(48, 172, 14, 18, '#7c5c3b') + PA('M55 12 L95 80 L75 80 L102 130 L80 130 L108 176 L2 176 L30 130 L8 130 L35 80 L15 80Z', c) + PA('M55 0 l4 9 l10 1 l-8 6 l3 10 l-9 -6 l-9 6 l3 -10 l-8 -6 l10 -1z', '#fcd34d') + [[40, 70, '#ef4444'], [68, 96, '#3b82f6'], [36, 120, '#facc15'], [74, 140, '#ef4444'], [52, 156, '#a855f7'], [30, 160, '#22d3ee'], [84, 166, '#facc15'], [58, 52, '#f472b6']].map(([x, y, col]) => C(x, y, 4.5, col)).join('') + R(70, 180, 24, 18, '#ef4444', 2) + R(80, 180, 4, 18, '#fde047', 0, '') },
  /* ---------- wall ---------- */
  window: { name: 'Window', cat: 'wall', cost: 60, comfort: 5, w: 120, h: 110, place: 'wall', c: '#ffffff',
    draw: c => R(0, 0, 120, 100, c, 3) + `<rect x="7" y="7" width="106" height="86" class="sky"/>` + `<circle class="sun" cx="90" cy="28" r="10"/>` + R(57, 7, 6, 86, c, 0, '') + R(7, 47, 106, 6, c, 0, '') + R(-4, 98, 128, 10, shade(c, -.1), 2) },
  painting: { name: 'Painting', cat: 'wall', cost: 40, comfort: 3, w: 90, h: 62, place: 'wall', c: '#c9a227',
    draw: c => R(0, 0, 90, 62, c, 2) + R(7, 7, 76, 48, '#bde0fe', 0, '') + PA('M7 55 L32 26 L50 44 L62 32 L83 55Z', '#52796f', '') + C(68, 18, 6, '#ffd166', '') },
  poster: { name: 'Poster', cat: 'wall', cost: 15, comfort: 1, w: 50, h: 70, place: 'wall', c: '#f72585',
    draw: c => R(0, 0, 50, 70, c, 1) + C(25, 28, 14, '#fff', 'opacity=".9"') + C(25, 28, 7, dk(c), '') + R(8, 52, 34, 4, '#fff', 1, '') + R(12, 59, 26, 3, '#fff', 1, 'opacity=".7"') },
  periodic: { name: 'Periodic table', cat: 'wall', cost: 30, comfort: 2, w: 84, h: 54, place: 'wall', c: '#f8fafc',
    draw: c => R(0, 0, 84, 54, c, 2) + (() => { let s = ''; const cols = ['#fca5a5', '#fdba74', '#fde047', '#86efac', '#93c5fd', '#c4b5fd']; for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) { if (r < 2 && k > 1 && k < 12) continue; s += R(4 + k * 5.6, 5 + r * 7, 5, 6, cols[(k + r) % 6], 0.5, ''); } s += R(16, 41, 56, 4, '#cbd5e1', 0, '') + R(16, 46, 56, 4, '#e2e8f0', 0, ''); return s; })() },
  clock: { name: 'Wall clock', cat: 'wall', cost: 20, comfort: 1, w: 36, h: 36, place: 'wall', c: '#334155',
    draw: c => { const d = new Date(), h = (d.getHours() % 12 + d.getMinutes() / 60) * 30, m = d.getMinutes() * 6; return C(18, 18, 17, c) + C(18, 18, 14, '#fff', '') + `<line x1="18" y1="18" x2="18" y2="10" stroke="#111" stroke-width="2.4" stroke-linecap="round" transform="rotate(${h} 18 18)"/><line x1="18" y1="18" x2="18" y2="6" stroke="#111" stroke-width="1.5" stroke-linecap="round" transform="rotate(${m} 18 18)"/>` + C(18, 18, 1.5, '#ef4444', ''); } },
  shelf: { name: 'Wall shelf', cat: 'wall', cost: 30, comfort: 2, w: 100, h: 32, place: 'wall', c: WOOD,
    draw: c => R(0, 24, 100, 6, c, 1) + R(10, 30, 4, 2, dk(c)) + R(86, 30, 4, 2, dk(c)) + R(8, 6, 6, 18, '#e63946', 1) + R(15, 9, 5, 15, '#457b9d', 1) + R(21, 4, 6, 20, '#2a9d8f', 1) + C(50, 16, 8, '#fde68a') + PA('M70 24 L76 8 L82 24Z', '#a78bfa') },
  mirror: { name: 'Mirror', cat: 'wall', cost: 45, comfort: 2, w: 60, h: 110, place: 'wall', c: '#d4a373',
    draw: c => E(30, 55, 30, 55, c) + E(30, 55, 24, 48, '#dbeafe', '') + PA('M14 40 L30 20 M18 60 L40 30', 'none', 'stroke="#fff" stroke-width="3" opacity=".7"') },
  diploma: { name: 'Diploma', cat: 'wall', cost: 25, comfort: 2, w: 42, h: 32, place: 'wall', c: '#1f2937',
    draw: c => R(0, 0, 42, 32, c, 1) + R(4, 4, 34, 24, '#fefce8', 0, '') + R(9, 9, 24, 2, '#a16207', 0, '') + R(11, 14, 20, 1.5, '#78716c', 0, '') + R(11, 18, 20, 1.5, '#78716c', 0, '') + C(31, 23, 3, '#dc2626', '') },
  whiteboard: { name: 'Whiteboard', cat: 'wall', cost: 80, comfort: 3, w: 180, h: 110, place: 'wall', c: '#94a3b8',
    draw: c => R(0, 0, 180, 100, c, 3) + R(5, 5, 170, 90, '#ffffff', 1, '') + PA('M20 30 q15 -14 30 0 t30 0 M20 50 h60 M20 64 h40 M110 24 l40 40 M110 64 l40 -40', 'none', 'stroke="#2563eb" stroke-width="2"') + PA('M100 80 q10 -10 20 0 q10 10 20 0', 'none', 'stroke="#dc2626" stroke-width="2"') + R(30, 100, 120, 6, c, 2) },
  neon: { name: 'Neon sign', cat: 'wall', cost: 120, comfort: 6, w: 90, h: 40, place: 'wall', c: '#f472b6',
    draw: c => `<text x="45" y="28" text-anchor="middle" font-family="Brush Script MT, cursive" font-size="26" fill="none" stroke="${c}" stroke-width="2.5" style="filter:drop-shadow(0 0 4px ${c})">focus</text>` },
  lights: { name: 'String lights', cat: 'wall', cost: 35, comfort: 3, w: 200, h: 30, place: 'wall', c: '#fde047',
    draw: c => PA('M0 4 Q50 26 100 6 Q150 26 200 4', 'none', 'stroke="#555" stroke-width="1.5"') + [12, 30, 48, 66, 84, 116, 134, 152, 170, 188].map((x, i) => { const y = x < 100 ? 4 + 20 * Math.sin(Math.PI * x / 100) * .9 : 6 + 20 * Math.sin(Math.PI * (x - 100) / 100) * .9; return `<circle class="bulb" cx="${x}" cy="${y + 4}" r="3.5" fill="${[c, '#f472b6', '#60a5fa', '#4ade80'][i % 4]}"/>`; }).join('') },
  /* ---------- fun & decor ---------- */
  rug: { name: 'Round rug', cat: 'fun', cost: 50, comfort: 4, w: 220, h: 34, place: 'rug', c: '#e76f51',
    draw: c => E(110, 17, 110, 16, c) + E(110, 17, 80, 11, lt(c), '') + E(110, 17, 46, 6, c, '') },
  runner: { name: 'Striped rug', cat: 'fun', cost: 40, comfort: 3, w: 180, h: 30, place: 'rug', c: '#2a9d8f',
    draw: c => PA('M20 0 L160 0 L180 30 L0 30Z', c) + PA('M14 10 L166 10 L170 16 L10 16Z', lt(c), '') + PA('M6 22 L174 22 L176 26 L4 26Z', '#fff', 'opacity=".6"') },
  globe: { name: 'Globe', cat: 'fun', cost: 40, comfort: 2, w: 32, h: 46, place: 'surface', c: '#38bdf8',
    draw: c => C(16, 18, 14, c) + PA('M8 12 q6 -4 10 2 q-2 6 -8 4z M18 22 q6 -2 8 4 q-4 4 -8 0z', '#4ade80', '') + PA('M2 18 A14 14 0 0 0 30 18', 'none', 'stroke="#a16207" stroke-width="2"') + R(14, 32, 4, 8, '#a16207') + R(6, 40, 20, 6, '#a16207', 2) },
  trophy: { name: 'Trophy', cat: 'fun', cost: 150, comfort: 8, w: 30, h: 45, place: 'surface', c: '#fbbf24',
    draw: c => PA('M6 2 L24 2 L22 18 Q15 26 8 18Z', c) + PA('M6 6 Q-2 6 2 14 Q4 18 8 16 M24 6 Q32 6 28 14 Q26 18 22 16', 'none', `stroke="${c}" stroke-width="2.5"`) + R(13, 22, 4, 10, c) + R(7, 32, 16, 5, dk(c), 1) + R(5, 37, 20, 8, '#44403c', 1) },
  books: { name: 'Stack of books', cat: 'fun', cost: 10, comfort: 1, w: 36, h: 24, place: 'surface', c: '#e63946',
    draw: c => R(2, 16, 32, 8, c, 1) + R(4, 8, 28, 8, '#457b9d', 1) + R(1, 0, 30, 8, '#2a9d8f', 1) },
  lavalamp: { name: 'Lava lamp', cat: 'fun', cost: 35, comfort: 3, w: 20, h: 46, place: 'surface', c: '#f97316',
    draw: c => PA('M6 4 L14 4 L18 36 L2 36Z', '#fde68a') + `<g class="lava">${E(10, 26, 4, 5, c, '')}${E(9, 14, 3, 3, c, '')}</g>` + R(5, 0, 10, 4, '#6b7280', 1) + PA('M2 36 L18 36 L16 46 L4 46Z', '#6b7280') },
  teddy: { name: 'Teddy bear', cat: 'fun', cost: 30, comfort: 3, w: 40, h: 45, place: 'surface', c: '#c08552',
    draw: c => C(9, 8, 5, c) + C(31, 8, 5, c) + C(20, 15, 11, c) + E(20, 34, 13, 11, c) + E(20, 18, 5, 3.5, lt(c), '') + C(16, 13, 1.5, '#222', '') + C(24, 13, 1.5, '#222', '') + E(8, 40, 6, 4, c) + E(32, 40, 6, 4, c) },
  guitar: { name: 'Guitar', cat: 'fun', cost: 90, comfort: 5, w: 40, h: 105, place: 'floor', c: '#d97706',
    draw: c => R(17, 0, 6, 50, '#6b4f3a', 1) + R(14, 0, 12, 10, '#3f3f46', 2) + PA('M20 46 C6 46 6 62 12 66 C2 72 2 102 20 102 C38 102 38 72 28 66 C34 62 34 46 20 46Z', c) + C(20, 76, 6, '#3f2a14', '') + R(14, 90, 12, 3, '#3f2a14', 1, '') },
  discoball: { name: 'Disco ball', cat: 'fun', cost: 120, comfort: 6, w: 40, h: 70, place: 'ceiling', c: '#cbd5e1',
    draw: c => LN(20, 0, 20, 30, '#888', 1) + C(20, 50, 18, c) + Array.from({ length: 5 }, (_, i) => LN(4 + i * 0, 38 + i * 6, 36, 38 + i * 6, 'rgba(0,0,0,.18)', 1)).join('') + `<circle cx="14" cy="44" r="3" fill="#fff" class="sparkle"/>` },
  telescope: { name: 'Telescope', cat: 'fun', cost: 180, comfort: 7, w: 80, h: 150, place: 'floor', c: '#1e3a8a',
    draw: c => LN(40, 80, 14, 150, '#555', 3) + LN(40, 80, 66, 150, '#555', 3) + LN(40, 80, 40, 150, '#555', 3) + `<g transform="rotate(-35 40 70)">${R(0, 60, 80, 16, c, 4)}${R(70, 56, 12, 24, dk(c), 3)}${R(-6, 64, 8, 8, '#555', 1)}</g>` },
  candle: { name: 'Candle', cat: 'fun', cost: 10, comfort: 1, w: 14, h: 26, place: 'surface', c: '#fef3c7',
    draw: c => R(2, 10, 10, 16, c, 2) + `<path class="flicker" d="M7 1 Q11 6 7 10 Q3 6 7 1Z" fill="#f59e0b"/>` },
  trash: { name: 'Trash can', cat: 'fun', cost: 5, comfort: 0, w: 32, h: 42, place: 'floor', c: '#64748b',
    draw: c => PA('M2 6 L30 6 L27 42 L5 42Z', c) + R(0, 2, 32, 5, dk(c), 2) + LN(11, 12, 12, 38, dk(c), 1.5) + LN(21, 12, 20, 38, dk(c), 1.5) },
  bowl: { name: 'Food bowl', cat: 'fun', cost: 10, comfort: 2, w: 30, h: 12, place: 'floor', c: '#ef4444',
    draw: c => PA('M0 2 L30 2 L26 12 L4 12Z', c) + E(15, 2, 13, 2, '#a16207', '') },
};

/* ---------- walls, floors, rooms ---------- */
const WALLS = {
  cream:    { name: 'Cream paint',   cost: 0,   css: 'linear-gradient(#f6efe2,#efe5d3)' },
  sky:      { name: 'Sky blue',      cost: 20,  css: 'linear-gradient(#cfe8ff,#b9dcfb)' },
  mint:     { name: 'Mint',          cost: 20,  css: 'linear-gradient(#d8f3e4,#c4ead6)' },
  blush:    { name: 'Blush',         cost: 20,  css: 'linear-gradient(#fde2e4,#f9cfd4)' },
  lavender: { name: 'Lavender',      cost: 20,  css: 'linear-gradient(#e9defa,#ddd0f6)' },
  charcoal: { name: 'Charcoal',      cost: 30,  css: 'linear-gradient(#3a3f4b,#2f3440)' },
  stripes:  { name: 'Candy stripes', cost: 60,  css: 'repeating-linear-gradient(90deg,#fff4e6 0 28px,#ffe3c2 28px 56px)' },
  polka:    { name: 'Polka dots',    cost: 60,  css: 'radial-gradient(circle at 10px 10px,#f9a8d4 0 5px,transparent 6px) 0 0/34px 34px,#fdf2f8' },
  brick:    { name: 'Brick',         cost: 90,  css: 'linear-gradient(#0000 92%,#8f3b2a 92%) 0 0/60px 26px,linear-gradient(90deg,#0000 96%,#8f3b2a 96%) 0 0/60px 52px,linear-gradient(90deg,#0000 96%,#8f3b2a 96%) 30px 26px/60px 52px,#b8553f' },
  panel:    { name: 'Wood panels',   cost: 90,  css: 'repeating-linear-gradient(90deg,#a9774f 0 46px,#9b6a44 46px 48px)' },
  tiles:    { name: 'Subway tile',   cost: 80,  css: 'linear-gradient(#0000 90%,#cbd5e1 90%) 0 0/40px 20px,linear-gradient(90deg,#0000 94%,#cbd5e1 94%) 0 0/40px 40px,linear-gradient(90deg,#0000 94%,#cbd5e1 94%) 20px 20px/40px 40px,#f8fafc' },
  botanical:{ name: 'Botanical',     cost: 120, css: 'radial-gradient(ellipse 8px 16px at 20px 20px,#52b788 98%,transparent) 0 0/48px 48px,radial-gradient(ellipse 16px 8px at 44px 40px,#74c69d 98%,transparent) 0 0/48px 48px,#eef7ef' },
  night:    { name: 'Starry night',  cost: 200, css: 'radial-gradient(1.5px 1.5px at 20px 30px,#fff 98%,transparent) 0 0/90px 70px,radial-gradient(2px 2px at 60px 10px,#fef9c3 98%,transparent) 0 0/120px 80px,linear-gradient(#1e1b4b,#3b1f6b)' },
  space:    { name: 'Outer space',   cost: 300, css: 'radial-gradient(2px 2px at 30px 40px,#fff 98%,transparent) 0 0/110px 90px,radial-gradient(1.5px 1.5px at 80px 20px,#c4b5fd 98%,transparent) 0 0/70px 60px,radial-gradient(circle at 80% 30%,#7c3aed55,transparent 40%),linear-gradient(#020617,#1e1b4b)' },
  ocean:    { name: 'Ocean view',    cost: 250, css: 'linear-gradient(#7dd3fc 0 55%,#38bdf8 55% 62%,#0ea5e9 62%)' },
};
const FLOORS = {
  oak:      { name: 'Oak boards',   cost: 0,   css: 'repeating-linear-gradient(90deg,#c8955f 0 90px,#b9874f 90px 92px)' },
  walnut:   { name: 'Walnut',       cost: 40,  css: 'repeating-linear-gradient(90deg,#6f4a31 0 80px,#5e3d27 80px 82px)' },
  carpet:   { name: 'Blue carpet',  cost: 40,  css: 'radial-gradient(#7591c7 1px,transparent 1.5px) 0 0/6px 6px,#5d7bb8' },
  pinkcarp: { name: 'Pink carpet',  cost: 40,  css: 'radial-gradient(#f5b0c8 1px,transparent 1.5px) 0 0/6px 6px,#ec9ab8' },
  checker:  { name: 'Checkerboard', cost: 70,  css: 'conic-gradient(#f1f5f9 25%,#1f2937 0 50%,#f1f5f9 0 75%,#1f2937 0) 0 0/48px 48px' },
  whitetile:{ name: 'White tile',   cost: 60,  css: 'linear-gradient(#0000 94%,#cbd5e1 94%) 0 0/50px 50px,linear-gradient(90deg,#0000 94%,#cbd5e1 94%) 0 0/50px 50px,#f8fafc' },
  concrete: { name: 'Concrete',     cost: 50,  css: 'radial-gradient(#0000001a 1px,transparent 1.5px) 0 0/9px 9px,#9ca3af' },
  marble:   { name: 'Marble',       cost: 150, css: 'linear-gradient(115deg,#0000 40%,#d4d4d855 41%,#0000 43%) 0 0/160px 100%,#f4f4f5' },
  grass:    { name: 'Grass',        cost: 80,  css: 'repeating-linear-gradient(90deg,#6cc25c 0 6px,#62b552 6px 12px)' },
  sand:     { name: 'Sand',         cost: 80,  css: 'radial-gradient(#d6b46a 1px,transparent 1.5px) 0 0/7px 7px,#f2d28b' },
};
const ROOMS = {
  living:  { name: 'Living room', cost: 0,   wall: 'cream',    floor: 'oak' },
  bedroom: { name: 'Bedroom',     cost: 300, wall: 'lavender', floor: 'carpet' },
  office:  { name: 'Office',      cost: 400, wall: 'sky',      floor: 'walnut' },
  lab:     { name: 'Lab',         cost: 500, wall: 'tiles',    floor: 'whitetile' },
  kitchen: { name: 'Kitchen',     cost: 450, wall: 'mint',     floor: 'checker' },
  garden:  { name: 'Garden',      cost: 700, wall: 'ocean',    floor: 'grass' },
};
const ITEM_COLORS = ['#6b8afd', '#e07a5f', '#f4a261', '#e9c46a', '#2a9d8f', '#52b788', '#ef476f', '#8b5cf6', '#ec4899', '#64748b', '#1f2937', '#f8fafc', '#b98353', '#7c3aed'];
const SHOP_CATS = [['furniture', '🛋️ Furniture'], ['tech', '💻 Tech & lab'], ['plants', '🪴 Plants'], ['wall', '🖼️ Wall'], ['fun', '🎲 Fun & decor'], ['rooms', '🏠 Rooms'], ['surfaces', '🎨 Walls & floors'], ['pet', '🐾 Pet looks'], ['friends', '🐶 More pets'], ['food', '🍎 Food']];

function itemSVG(key, color, cls = '') {
  const it = ITEMS[key]; if (!it) return '';
  return `<svg viewBox="-2 -16 ${it.w + 4} ${it.h + 18}" class="item-svg ${cls}" preserveAspectRatio="xMidYMax meet">${it.draw(color || it.c)}</svg>`;
}
