'use strict';
/* ============ Pet (species, looks, accessories) + habitat rooms + shop ============ */

const SPECIES = {
  blob:   { name: 'Mochi blob', color: '#7dd3a7', accent: '#4c9a76', size: 1 },
  cat:    { name: 'Cat',        color: '#f4a261', accent: '#c46a2b', size: 0.95 },
  dog:    { name: 'Dog',        color: '#c99a6b', accent: '#7a4f2e', size: 1.05 },
  bunny:  { name: 'Bunny',      color: '#f3f0ec', accent: '#f7a8c0', size: 0.9 },
  fox:    { name: 'Fox',        color: '#f97316', accent: '#3b2416', size: 1 },
  bear:   { name: 'Bear',       color: '#8b5a2b', accent: '#5c3a1a', size: 1.15 },
  panda:  { name: 'Panda',      color: '#f8f8f8', accent: '#26262b', size: 1.1 },
  lion:   { name: 'Lion',       color: '#f2b33d', accent: '#a0521d', size: 1.15 },
  dragon: { name: 'Dragon',     color: '#6ee7b7', accent: '#7c3aed', size: 1.25 },
  frog:   { name: 'Frog',       color: '#84cc16', accent: '#4d7c0f', size: 0.85 },
};

const ACCESSORIES = {
  party:   { name: 'Party hat',     slot: 'hat',  cost: 40 },
  beanie:  { name: 'Beanie',        slot: 'hat',  cost: 50 },
  bow:     { name: 'Big bow',       slot: 'hat',  cost: 45 },
  flowers: { name: 'Flower crown',  slot: 'hat',  cost: 80 },
  tophat:  { name: 'Top hat',       slot: 'hat',  cost: 120 },
  chef:    { name: 'Chef hat',      slot: 'hat',  cost: 90 },
  gradcap: { name: 'Grad cap',      slot: 'hat',  cost: 150 },
  wizard:  { name: 'Wizard hat',    slot: 'hat',  cost: 160 },
  crown:   { name: 'Crown',         slot: 'hat',  cost: 300 },
  glasses: { name: 'Round glasses', slot: 'face', cost: 35 },
  shades:  { name: 'Sunglasses',    slot: 'face', cost: 60 },
  hearts:  { name: 'Heart glasses', slot: 'face', cost: 70 },
  goggles: { name: 'Lab goggles',   slot: 'face', cost: 55 },
  bowtie:  { name: 'Bow tie',       slot: 'neck', cost: 30 },
  scarf:   { name: 'Scarf',         slot: 'neck', cost: 45 },
  bandana: { name: 'Bandana',       slot: 'neck', cost: 40 },
  bell:    { name: 'Bell collar',   slot: 'neck', cost: 35 },
  labcoat: { name: 'Lab coat',      slot: 'neck', cost: 140 },
};
const PET_PALETTE = ['#7dd3a7', '#f4a261', '#c99a6b', '#f3f0ec', '#f97316', '#8b5a2b', '#f8f8f8', '#f2b33d', '#6ee7b7', '#84cc16', '#93c5fd', '#c4b5fd', '#f9a8d4', '#fcd34d', '#94a3b8', '#3f3f46'];

/* ---------- pet drawing ---------- */
function petLook() {
  const p = state.pet, sp = SPECIES[p.species] ? p.species : 'blob';
  return { species: sp, color: p.color || SPECIES[sp].color, accent: p.accent || SPECIES[sp].accent, acc: p.acc || {} };
}
// petSVG() lives in petart.js

function accessorySVG(key, a) {
  const { top, eyeY, ex, mY, cy, rx, ry } = a;
  const ht = a.sp === 'frog' ? top - 8 : a.sp === 'bunny' ? top - 2 : top + 3;
  switch (key) {
    case 'party': return `<path d="M40 ${ht + 2} L50 ${ht - 24} L60 ${ht + 2}Z" fill="#f472b6" stroke="#be185d" stroke-width="1.5"/><path d="M44 ${ht - 6} l12 -4 M42 ${ht - 1} l16 -5" stroke="#fde047" stroke-width="2"/><circle cx="50" cy="${ht - 25}" r="3.5" fill="#fde047"/>`;
    case 'beanie': return `<path d="M30 ${ht + 6} Q30 ${ht - 20} 50 ${ht - 20} Q70 ${ht - 20} 70 ${ht + 6}Z" fill="#ef4444" stroke="#991b1b" stroke-width="1.5"/><rect x="28" y="${ht + 1}" width="44" height="8" rx="3" fill="#dc2626" stroke="#991b1b" stroke-width="1.5"/><circle cx="50" cy="${ht - 21}" r="5" fill="#fff"/>`;
    case 'bow': return `<path d="M50 ${ht - 2} L36 ${ht - 12} L36 ${ht + 6}Z M50 ${ht - 2} L64 ${ht - 12} L64 ${ht + 6}Z" fill="#ec4899" stroke="#9d174d" stroke-width="1.5"/><circle cx="50" cy="${ht - 2}" r="4" fill="#f472b6" stroke="#9d174d" stroke-width="1.5"/>`;
    case 'flowers': return [32, 41, 50, 59, 68].map((x, i) => `<circle cx="${x}" cy="${ht + 2 - (i === 2 ? 3 : i % 2 ? 2 : 0)}" r="4.5" fill="${['#f472b6', '#fde047', '#a78bfa', '#fb7185', '#60a5fa'][i]}"/><circle cx="${x}" cy="${ht + 2 - (i === 2 ? 3 : i % 2 ? 2 : 0)}" r="1.5" fill="#fff7ed"/>`).join('');
    case 'tophat': return `<rect x="38" y="${ht - 26}" width="24" height="24" rx="2" fill="#1f2937" stroke="#000" stroke-width="1.5"/><rect x="38" y="${ht - 9}" width="24" height="4" fill="#dc2626"/><rect x="30" y="${ht - 3}" width="40" height="5" rx="2" fill="#1f2937" stroke="#000" stroke-width="1.5"/>`;
    case 'chef': return `<rect x="38" y="${ht - 6}" width="24" height="9" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/><circle cx="42" cy="${ht - 12}" r="8" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/><circle cx="58" cy="${ht - 12}" r="8" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/><circle cx="50" cy="${ht - 18}" r="9" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/>`;
    case 'gradcap': return `<path d="M50 ${ht - 14} L74 ${ht - 6} L50 ${ht + 2} L26 ${ht - 6}Z" fill="#111827" stroke="#000" stroke-width="1"/><rect x="40" y="${ht - 4}" width="20" height="8" fill="#111827"/><path d="M50 ${ht - 6} L68 ${ht - 4} L68 ${ht + 10}" stroke="#facc15" stroke-width="1.6" fill="none"/><circle cx="68" cy="${ht + 11}" r="2.2" fill="#facc15"/>`;
    case 'wizard': return `<path d="M32 ${ht + 2} Q46 ${ht - 12} 54 ${ht - 34} Q58 ${ht - 14} 68 ${ht + 2}Z" fill="#4338ca" stroke="#1e1b4b" stroke-width="1.5"/><ellipse cx="50" cy="${ht + 2}" rx="22" ry="4" fill="#4338ca" stroke="#1e1b4b" stroke-width="1.5"/><path d="M48 ${ht - 12} l1.5 3 l3.3 .3 l-2.5 2.2 l.8 3.2 l-3.1 -1.7 l-3.1 1.7 l.8 -3.2 l-2.5 -2.2 l3.3 -.3z" fill="#fde047"/>`;
    case 'crown': return `<path d="M38 ${ht + 2} l2 -14 l5 7 l5 -11 l5 11 l5 -7 l2 14Z" fill="#fcd34d" stroke="#b7791f" stroke-width="1.5"/><circle cx="50" cy="${ht - 3}" r="2" fill="#ef4444"/>`;
    case 'glasses': return `<circle cx="${50 - ex}" cy="${eyeY}" r="7" fill="#fff3" stroke="#1f2937" stroke-width="2"/><circle cx="${50 + ex}" cy="${eyeY}" r="7" fill="#fff3" stroke="#1f2937" stroke-width="2"/><path d="M${50 - ex + 7} ${eyeY} h${2 * ex - 14}" stroke="#1f2937" stroke-width="2"/>`;
    case 'shades': return `<rect x="${50 - ex - 8}" y="${eyeY - 5}" width="16" height="10" rx="4" fill="#111"/><rect x="${50 + ex - 8}" y="${eyeY - 5}" width="16" height="10" rx="4" fill="#111"/><path d="M${50 - ex + 8} ${eyeY - 2} h${2 * ex - 16}" stroke="#111" stroke-width="2.5"/><path d="M${50 - ex - 4} ${eyeY - 3} l4 0" stroke="#fff" stroke-width="1.5" opacity=".6"/>`;
    case 'hearts': return [50 - ex, 50 + ex].map(x => `<path d="M${x} ${eyeY + 6} l-8 -8 a4.5 4.5 0 0 1 8 -5 a4.5 4.5 0 0 1 8 5z" fill="#f43f5e" stroke="#9f1239" stroke-width="1.2"/>`).join('') + `<path d="M${50 - ex + 8} ${eyeY - 2} h${2 * ex - 16}" stroke="#9f1239" stroke-width="2"/>`;
    case 'goggles': return `<rect x="${50 - ex - 10}" y="${eyeY - 7}" width="${2 * ex + 20}" height="14" rx="7" fill="#a5f3fc88" stroke="#0e7490" stroke-width="2"/><path d="M${50 - rx} ${eyeY} h${rx - ex - 10} M${50 + ex + 10} ${eyeY} h${rx - ex - 10}" stroke="#0e7490" stroke-width="3"/>`;
    case 'bowtie': return `<path d="M50 ${mY + 9} L40 ${mY + 4} L40 ${mY + 14}Z M50 ${mY + 9} L60 ${mY + 4} L60 ${mY + 14}Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.2"/><circle cx="50" cy="${mY + 9}" r="2.6" fill="#ef4444" stroke="#7f1d1d" stroke-width="1"/>`;
    case 'scarf': return `<path d="M${50 - rx * .8} ${mY + 6} Q50 ${mY + 16} ${50 + rx * .8} ${mY + 6} L${50 + rx * .8} ${mY + 12} Q50 ${mY + 22} ${50 - rx * .8} ${mY + 12}Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.2"/><path d="M${50 + rx * .4} ${mY + 14} l4 16 l6 -2 l-3 -15z" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.2"/><path d="M${50 + rx * .44} ${mY + 24} l7 -1" stroke="#fde047" stroke-width="1.5"/>`;
    case 'bandana': return `<path d="M${50 - rx * .7} ${mY + 6} Q50 ${mY + 12} ${50 + rx * .7} ${mY + 6} L50 ${mY + 22}Z" fill="#ef4444" stroke="#991b1b" stroke-width="1.2"/><circle cx="46" cy="${mY + 11}" r="1" fill="#fff"/><circle cx="53" cy="${mY + 14}" r="1" fill="#fff"/><circle cx="50" cy="${mY + 17}" r="1" fill="#fff"/>`;
    case 'bell': return `<path d="M${50 - rx * .72} ${mY + 7} Q50 ${mY + 13} ${50 + rx * .72} ${mY + 7}" stroke="#dc2626" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="50" cy="${mY + 14}" r="4" fill="#fcd34d" stroke="#b7791f" stroke-width="1.2"/><path d="M48 ${mY + 15} h4" stroke="#b7791f"/>`;
    case 'labcoat': return `<path d="M${50 - rx + 4} ${cy + 2} Q${50 - rx + 2} ${cy + ry} ${50 - 14} ${cy + ry - 1} L44 ${mY + 7} Q36 ${mY + 4} ${50 - rx + 4} ${cy + 2}Z M${50 + rx - 4} ${cy + 2} Q${50 + rx - 2} ${cy + ry} ${50 + 14} ${cy + ry - 1} L56 ${mY + 7} Q64 ${mY + 4} ${50 + rx - 4} ${cy + 2}Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/><rect x="${50 - rx + 9}" y="${cy + 6}" width="7" height="5" rx="1" fill="#e2e8f0" stroke="#94a3b8"/><path d="M${50 - rx + 11} ${cy + 4} v4" stroke="#2563eb" stroke-width="1.5"/>`;
  }
  return '';
}

/* ---------- speech ---------- */
let speechTimer = null;
function petSay(msg, ms = 6000) {
  document.querySelectorAll('.pet-speech').forEach(el => { el.innerHTML = esc(msg); el.classList.add('show'); });
  clearTimeout(speechTimer);
  speechTimer = setTimeout(() => document.querySelectorAll('.pet-speech:not(.static)').forEach(el => el.classList.remove('show')), ms);
}
function petIdleLine() {
  const m = petMood();
  if (m === 'egg') return `Something is wiggling inside… (${Math.max(0, STAGES[1].xp - state.wallet.xp)} XP to hatch)`;
  if (m === 'hungry') return `I’m sooo hungry… could we get a snack? 🍎`;
  if (m === 'sad') return `I’m a little down. Maybe some new furniture or a treat?`;
  if (m === 'sleepy') return `Zzz… it’s late. Rest is productive too.`;
  if (m === 'working') return `Shh, we’re focusing.`;
  const left = state.tasks.filter(t => !t.done).length;
  const todays = state.tasks.filter(t => !t.done && t.doDate === todayStr()).length;
  return pick([
    todays ? `${todays} thing${todays > 1 ? 's' : ''} left on today’s list.` : left ? `Want me to plan your day?` : `All clear! Add something to do?`,
    `Happy pet = more coins (×${petMultiplier()}).`,
    `I love our ${curRoom()?.name.toLowerCase() || 'home'}!`,
  ]);
}
function meter(label, pct, txt, color) {
  return `<div class="meter"><div class="row between small"><span>${label}</span><span class="muted">${txt}</span></div>
  <div class="bar"><i style="width:${clamp(pct, 0, 100)}%;background:${color}"></i></div></div>`;
}

/* ---------- home state ---------- */
const ROOM_W = 480, ROOM_H = 320, FLOOR_Y = 232; // cm: 4.8 m wide room, 2.3 m walls
const OLD_DECOR_MAP = { candle: 'candle', plant: 'plant', teddy: 'teddy', lantern: 'floorlamp', painting: 'painting', books: 'books', couch: 'sofa', guitar: 'guitar', bed: 'bed', fish: 'aquarium', disco: 'discoball', rainbow: 'neon', trophy: 'trophy', castle: 'arcade' };
function ensureHome() {
  const p = state.pet;
  if (!p.species) p.species = 'blob';
  if (!p.acc) p.acc = {};
  if (!p.ownedAcc) p.ownedAcc = [];
  if (p.wander === undefined) p.wander = true;
  if (state.home) { ensureLayout(state.home); return; }
  const living = { id: uid(), type: 'living', name: 'Living room', wall: 'cream', floor: 'oak', items: [] };
  const home = { rooms: [living], cur: living.id, walls: ['cream'], floors: ['oak'], inv: [], petPos: {} };
  // carry over what was bought in the old habitat
  for (const d of state.room?.decor || []) {
    const key = OLD_DECOR_MAP[d.item]; if (!ITEMS[key]) continue;
    const spot = defaultSpot(key);
    living.items.push({ id: uid(), key, x: spot.x, y: spot.y, color: null, flip: false, zb: 0 });
  }
  const themeMap = { cozy: ['panel', 'walnut'], beach: ['ocean', 'sand'], night: ['night', 'carpet'], space: ['space', 'concrete'] };
  for (const t of state.room?.themes || []) if (themeMap[t]) { home.walls.push(themeMap[t][0]); home.floors.push(themeMap[t][1]); }
  const cur = themeMap[state.room?.theme];
  if (cur) { living.wall = cur[0]; living.floor = cur[1]; }
  if (!living.items.length) { // a starter room so it doesn't feel empty
    living.items.push({ id: uid(), key: 'rug', x: 240, y: 298, color: null, flip: false, zb: 0 }, { id: uid(), key: 'window', x: 240, y: 170, color: null, flip: false, zb: 0 }, { id: uid(), key: 'floorlamp', x: 60, y: 270, color: null, flip: false, zb: 0 });
  }
  state.home = home;
  ensureLayout(home);
  if (state.room) { delete state.room.decor; delete state.room.themes; delete state.room.theme; }
  save();
}
const curRoom = () => state.home?.rooms.find(r => r.id === state.home.cur) || state.home?.rooms[0];

/* ---------- the house: rooms sit on a grid, share walls, and neighbours get a doorway ----------
   gx grows to the right, gz grows toward the front (the side you look in from). */
const SIDES = { right: [1, 0], left: [-1, 0], front: [0, 1], back: [0, -1] };
const roomAt = (gx, gz) => state.home.rooms.find(r => r.gx === gx && r.gz === gz);
const roomPrice = type => ROOMS[type]?.cost || 300;
function neighborsOf(room) {
  const o = {};
  for (const [s, [dx, dz]] of Object.entries(SIDES)) o[s] = roomAt(room.gx + dx, room.gz + dz) || null;
  return o;
}
function freeSpots() {
  const seen = new Set(), out = [];
  for (const r of state.home.rooms) for (const [dx, dz] of Object.values(SIDES)) {
    const gx = r.gx + dx, gz = r.gz + dz, k = gx + ',' + gz;
    if (seen.has(k) || roomAt(gx, gz)) continue;
    seen.add(k); out.push({ gx, gz });
  }
  return out;
}
function ensureLayout(h) {
  if (!h.friends) h.friends = [];
  let freeLiving = false, changed = false;
  for (const r of h.rooms) if (r.paid === undefined) {
    r.paid = r.type === 'living' && !freeLiving ? 0 : roomPrice(r.type);
    if (r.type === 'living') freeLiving = true;
    changed = true;
  }
  // rooms from before the house existed: line them up, each joined to the one before
  const placed = h.rooms.filter(r => Number.isInteger(r.gx));
  const taken = (gx, gz) => placed.some(r => r.gx === gx && r.gz === gz);
  for (const r of h.rooms) {
    if (Number.isInteger(r.gx)) continue;
    let spot = { gx: 0, gz: 0 };
    if (placed.length) {
      const prev = placed[placed.length - 1];
      const order = [[1, 0], [0, -1], [-1, 0], [0, 1]];
      const s = order.map(([dx, dz]) => ({ gx: prev.gx + dx, gz: prev.gz + dz })).find(c => !taken(c.gx, c.gz));
      spot = s || { gx: Math.max(...placed.map(p => p.gx)) + 1, gz: prev.gz };
    }
    r.gx = spot.gx; r.gz = spot.gz; placed.push(r); changed = true;
  }
  if (changed) save();
}
// would the house still be one connected piece without this room?
function stillConnectedWithout(room) {
  const rest = state.home.rooms.filter(r => r !== room);
  if (!rest.length) return false;
  const seen = new Set([rest[0]]), todo = [rest[0]];
  while (todo.length) {
    const r = todo.pop();
    for (const [dx, dz] of Object.values(SIDES)) {
      const n = rest.find(x => x.gx === r.gx + dx && x.gz === r.gz + dz);
      if (n && !seen.has(n)) { seen.add(n); todo.push(n); }
    }
  }
  return seen.size === rest.length;
}
// a small floor plan: click a room to go there; the + spots build a new room joined to the house
function housePlan(opts = {}) {
  const h = state.home, spots = opts.build ? freeSpots() : [];
  const all = [...h.rooms, ...spots];
  const x0 = Math.min(...all.map(r => r.gx)), x1 = Math.max(...all.map(r => r.gx));
  const z0 = Math.min(...all.map(r => r.gz)), z1 = Math.max(...all.map(r => r.gz));
  const cell = (gx, gz) => `grid-column:${gx - x0 + 1};grid-row:${gz - z0 + 1}`;
  const rooms = h.rooms.map(r => {
    const n = neighborsOf(r);
    const doors = ['right', 'front'].filter(s => n[s]).map(s => `<i class="hp-door ${s}"></i>`).join('');
    return `<button class="hp-room ${r.id === h.cur ? 'on' : ''}" style="${cell(r.gx, r.gz)};--floor:${(FLOORS[r.floor] || FLOORS.oak).css}" ${opts.build ? 'disabled' : `data-act="room-go" data-id="${r.id}"`} title="${esc(r.name)}"><span>${esc(r.name)}</span>${doors}</button>`;
  }).join('');
  const plus = spots.map(s => `<button class="hp-spot" style="${cell(s.gx, s.gz)}" data-act="room-build" data-id="${opts.build}|${s.gx}|${s.gz}" title="Build here">＋</button>`).join('');
  return `<div class="house-plan" style="grid-template-columns:repeat(${x1 - x0 + 1},minmax(0,74px));grid-template-rows:repeat(${z1 - z0 + 1},50px)">${rooms}${plus}</div>`;
}
function chooseRoomSpot(type) {
  const def = ROOMS[type], cost = type === 'living' && !state.home.rooms.some(r => r.type === 'living') ? 0 : roomPrice(type);
  openModal(`<h2>Where should the ${esc(def.name.toLowerCase())} go?</h2>
    <p class="muted small">Pick a ＋ next to your house. The new room shares a wall with its neighbours, with a doorway between them. ${cost ? `Costs ${cost} 🪙.` : 'Free.'}</p>
    ${housePlan({ build: type })}
    <p class="muted tiny">The bottom of the plan is the side you look into the house from.</p>
    <div class="row end"><button class="btn" data-act="modal-close">Cancel</button></div>`);
}

/* ---------- pet friends: extra animals who live in the house and hang out with your pet ---------- */
const FRIEND_COST = 350;
const FRIEND_NAMES = ['Bean', 'Pip', 'Nori', 'Biscuit', 'Mango', 'Tofu', 'Pickle', 'Waffles', 'Juniper', 'Pebble', 'Clover', 'Sprout', 'Maple', 'Dumpling'];
const FRIEND_POS = new Map(); // id → { x, z, flip }: where each friend is wandering (just for show, not saved)
function friendSVG(f, mood) {
  let m = mood || petMood(); if (m === 'egg') m = 'happy';
  return petSVG({ species: f.species, color: f.color, accent: f.accent, acc: {}, stage: Math.max(1, stageIndex()), mood: m });
}
function friendBox(f) {
  const ph = [48, 62, 72, 82, 92, 104][Math.max(1, stageIndex())] * (SPECIES[f.species]?.size || 1) * 1.25 * 1.5;
  return { w: ph, h: ph * 112 / 120, base: (92 + 12) / 112 };
}
function friendPos(f, i) {
  if (!FRIEND_POS.has(f.id)) {
    const pp = state.home.petPos[curRoom().id] || { x: W3 / 2, z: D3 * .7 };
    FRIEND_POS.set(f.id, { x: clamp(pp.x + (i % 2 ? 1 : -1) * (70 + 40 * i), 50, W3 - 50), z: clamp(pp.z - 30 + 25 * i, 50, D3 - 25), flip: i % 2 === 0 });
  }
  return FRIEND_POS.get(f.id);
}
function friendSay(f) {
  petSay(`${f.name}: ${pick(['Hi hi! 👋', `${state.pet.name} is my best friend!`, 'I love this house!', '*happy hop*', 'Can we have a snack?', 'Hehe!'])}`, 2600);
}

function homeComfort() {
  if (!state.home) return 0;
  const seen = new Set(); let c = 0;
  for (const r of state.home.rooms) for (const it of r.items) {
    const def = ITEMS[it.key]; if (!def) continue;
    c += seen.has(it.key) ? 1 : def.comfort; seen.add(it.key);
  }
  return c + 3 * (state.home.rooms.length - 1) + (state.home.walls.length - 1) + (state.home.floors.length - 1) + 5 * (state.home.friends?.length || 0);
}
function comfortScore() { return homeComfort(); }
function comfortFloor() { return Math.min(70, Math.round(homeComfort() * 1.2)); }

/* ---------- room rendering ---------- */
function petHeightCm() { return [48, 62, 72, 82, 92, 104][stageIndex()] * (SPECIES[petLook().species]?.size || 1); }
function timeOfDay() { const h = new Date().getHours(); return h >= 7 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night'; }
/* ---------- habitat view ---------- */
let selItem = null, petDraggedAt = 0;
function renderHabitat() {
  ensureHome();
  const p = state.pet, st = stageIndex(), next = STAGES[st + 1], room = curRoom(), h = state.home;
  const prog = next ? (state.wallet.xp - STAGES[st].xp) / (next.xp - STAGES[st].xp) : 1;
  const pantry = Object.entries(state.room.pantry || {}).filter(([, n]) => n > 0);
  const sel = selItem && room.items.find(i => i.id === selItem);
  const selDef = sel && ITEMS[sel.key];
  return `
  <div class="view-head"><h1>${esc(p.name)}’s home</h1>
    <div class="row gap wrap"><button class="btn" data-act="pet-custom">🐾 Customize ${esc(p.name)}</button><button class="btn primary" data-view="shop">🛍️ Shop</button></div></div>
  <div class="room-tabs">${h.rooms.map(r => `<button class="rtab ${r.id === room.id ? 'on' : ''}" data-act="room-go" data-id="${r.id}">${esc(r.name)}</button>`).join('')}<button class="rtab add" data-act="shop-tab" data-id="rooms">+ Add a room</button></div>
  <div class="habitat-grid">
    <div class="col gap">
      <div class="card room-card">
        <div class="room-bar">
          ${sel ? `<b>${esc(selDef.name)}</b><span class="muted small">${selDef.w}×${selDef.h} cm</span>
            ${typeof GL_OK !== 'undefined' && GL_OK && !['wall'].includes(selDef.place) ? '<button class="icon-btn" data-act="it-rot" title="Turn 90°">⟳</button>' : ''}
            ${typeof MODELS !== 'undefined' && MODELS[sel.key]?.light ? `<button class="icon-btn" data-act="it-light" title="${sel.off ? 'Switch on' : 'Switch off'}">${sel.off ? '🌑' : '💡'}</button>` : ''}
            <button class="icon-btn" data-act="it-flip" title="Flip">↔</button>
            <button class="icon-btn" data-act="it-fwd" title="Bring forward">⬆</button>
            <button class="icon-btn" data-act="it-back" title="Send back">⬇</button>
            <span class="swatches">${ITEM_COLORS.map(c => `<button class="sw" style="background:${c}" data-act="it-color" data-id="${c}" title="Recolor"></button>`).join('')}<button class="sw reset" data-act="it-color" data-id="" title="Original color">↺</button></span>
            <button class="btn sm" data-act="it-store">📦 Put away</button><button class="btn sm" data-act="it-sell" title="Sell it back for the full price">💰 Sell +${selDef.cost}</button><button class="icon-btn" data-act="it-desel" title="Done">✓</button>`
          : `<span class="muted small">Drag furniture and ${esc(p.name)} anywhere; the green patch shows where it lands (orange = overlapping). While carrying, press R, scroll or right-click to turn it. Things on a table move with the table. Flick hard to throw. Click an item for more (or use keys: R turn, F flip, arrows nudge, Delete put away). Drag empty floor to turn the room; click a doorway to walk through.</span>`}
        </div>
        ${roomHTML(room, { interactive: true, sel: selItem })}
        <div class="room-custom">
          <div class="row gap wrap between"><label class="small">Room name <input data-change="room-name" value="${esc(room.name)}" maxlength="24"></label>
            ${h.rooms.length > 1 ? `<button class="btn sm" data-act="room-sell" title="Sell this room back for what it cost. Its furniture goes to storage.">💰 Sell room${room.paid ? ` +${room.paid}` : ''}</button>` : ''}</div>
          <div><span class="small muted">Walls</span><div class="surf-row">${Object.entries(WALLS).map(([k, w]) => `<button class="surf ${room.wall === k ? 'on' : ''} ${h.walls.includes(k) ? '' : 'locked'}" style="background:${w.css}" data-act="set-wall" data-id="${k}" title="${w.name}${h.walls.includes(k) ? '' : ` — ${w.cost} 🪙`}">${h.walls.includes(k) ? '' : '🔒'}</button>`).join('')}</div></div>
          <div><span class="small muted">Floor</span><div class="surf-row">${Object.entries(FLOORS).map(([k, f]) => `<button class="surf ${room.floor === k ? 'on' : ''} ${h.floors.includes(k) ? '' : 'locked'}" style="background:${f.css}" data-act="set-floor" data-id="${k}" title="${f.name}${h.floors.includes(k) ? '' : ` — ${f.cost} 🪙`}">${h.floors.includes(k) ? '' : '🔒'}</button>`).join('')}</div></div>
        </div>
        ${h.inv.length ? `<div class="storage"><span class="muted small">📦 Storage — click to place in this room:</span> ${h.inv.map(it => `<span class="inv-wrap"><button class="chip inv" data-act="inv-place" data-id="${it.id}" title="${ITEMS[it.key]?.name}">${itemSVG(it.key, it.color, 'mini')}<span>${ITEMS[it.key]?.name}</span></button><button class="inv-sell" data-act="inv-sell" data-id="${it.id}" title="Sell for ${ITEMS[it.key]?.cost} 🪙">💰${ITEMS[it.key]?.cost}</button></span>`).join('')}</div>` : ''}
      </div>
    </div>
    <div class="col gap">
      <div class="card">
        <div class="row between"><strong>${esc(p.name)} the ${SPECIES[petLook().species].name.toLowerCase()}</strong><span class="pill">${STAGES[st].name}</span></div>
        ${st === 0 ? `<p class="muted small">Earn ${STAGES[1].xp} XP to hatch. Every coin you earn is also XP.</p>` : ''}
        ${meter('XP', prog * 100, next ? `${state.wallet.xp} / ${next.xp}` : `${state.wallet.xp} (max)`, '#a78bfa')}
        ${st > 0 ? meter('Fullness', p.hunger, Math.round(p.hunger) + '%', '#f59e0b') + meter('Happiness', p.happy, Math.round(p.happy) + '%', '#ec4899') : ''}
        <div class="stat-line"><span>Home comfort</span><b>${homeComfort()}</b></div>
        <div class="stat-line"><span>Happiness never drops below</span><b>${comfortFloor()}%</b></div>
        <div class="stat-line"><span>Coin bonus right now</span><b>×${petMultiplier()}</b></div>
        <label class="small row gap"><input type="checkbox" data-change="wander" ${p.wander ? 'checked' : ''}> Let ${esc(p.name)} wander, climb and nap</label>
        <label class="small row gap"><input type="checkbox" data-change="mischief" ${p.mischief !== false ? 'checked' : ''}> Let ${esc(p.name)} knock things off tables 😼</label>
        <p class="muted tiny">Happiness ≥40 → ×1.05, ≥60 → ×1.15, ≥80 → ×1.25 on all coins (pet must be fed). Every new kind of furniture adds comfort, which keeps happiness up for good.</p>
      </div>
      <div class="card">
        <div class="row between"><strong>🏠 House</strong><button class="btn sm" data-act="shop-tab" data-id="rooms">+ Add a room</button></div>
        ${housePlan()}
        <p class="muted tiny">Click a room to go there, or walk through a doorway in the 3D view. 🏠 in the 3D view zooms out to the whole house.</p>
      </div>
      <div class="card">
        <div class="row between"><strong>🐾 ${esc(p.name)}’s friends</strong><button class="btn sm" data-act="shop-tab" data-id="friends">+ Adopt</button></div>
        ${h.friends.length ? `<div class="friend-list">${h.friends.map(f => `<div class="friend"><div class="friend-pic">${friendSVG(f)}</div><span>${esc(f.name)}<br><span class="muted tiny">${SPECIES[f.species]?.name}</span></span></div>`).join('')}</div>`
          : `<p class="muted small">${esc(p.name)} lives alone. Adopt a friend in the shop. They follow you from room to room and each adds +5 comfort.</p>`}
      </div>
      <div class="card">
        <strong>Pantry</strong>
        ${pantry.length ? `<div class="pantry">${pantry.map(([k, n]) => `<button class="food" data-act="feed" data-food="${k}" title="Feed ${FOODS[k].name} (+${FOODS[k].hunger} full, +${FOODS[k].happy} happy)">${FOODS[k].e}<span>${n}</span></button>`).join('')}</div>`
          : `<p class="muted small">Empty — buy food in the shop.</p>`}
      </div>
    </div>
  </div>`;
}

function petPoke(el) {
  el.classList.remove('boing'); void el.offsetWidth; el.classList.add('boing');
  const heart = document.createElement('div'); heart.className = 'heart-pop'; heart.textContent = '💖';
  el.appendChild(heart); setTimeout(() => heart.remove(), 1000);
  petSay(pick(['Hehe, that tickles!', 'Hi! 👋', `Let’s get stuff done today!`, 'I like it here.', '*happy wiggle*']), 2500);
}
/* ---------- pet customizer ---------- */
function petCustomizer() {
  ensureHome();
  const p = state.pet, look = petLook();
  const owned = p.ownedAcc;
  const slotRow = (slot, label) => {
    const list = Object.entries(ACCESSORIES).filter(([, a]) => a.slot === slot);
    return `<div class="sub">${label}</div><div class="acc-row">
      <button class="acc ${!look.acc[slot] ? 'on' : ''}" data-act="acc-wear" data-id="${slot}:"><span class="muted small">None</span></button>
      ${list.map(([k, a]) => `<button class="acc ${look.acc[slot] === k ? 'on' : ''} ${owned.includes(k) ? '' : 'locked'}" data-act="acc-wear" data-id="${slot}:${k}" title="${a.name}${owned.includes(k) ? '' : ` — ${a.cost} 🪙`}">${petSVG({ stage: Math.max(1, stageIndex()), mood: 'happy', acc: { [slot]: k } })}<span>${a.name}${owned.includes(k) ? '' : `<br><b>${a.cost} 🪙</b>`}</span></button>`).join('')}
    </div>`;
  };
  openModal(`<h2>Customize ${esc(p.name)}</h2>
    <div class="cust-top"><div class="cust-prev">${petSVG({ stage: Math.max(1, stageIndex()), mood: 'happy' })}</div>
      <div class="col gap grow">
        <label class="small">Name <input data-change="pet-name" value="${esc(p.name)}" maxlength="20"></label>
        <div><span class="small muted">Main color</span><div class="row gap wrap">${PET_PALETTE.map(c => `<button class="sw big ${look.color === c ? 'on' : ''}" style="background:${c}" data-act="pet-color" data-id="${c}"></button>`).join('')}<label class="sw big custom" title="Any color"><input type="color" data-change="pet-color" value="${look.color}"></label></div></div>
        <div><span class="small muted">Accent color <span class="tiny">(ears, wings, mane, patches…)</span></span><div class="row gap wrap">${PET_PALETTE.map(c => `<button class="sw ${look.accent === c ? 'on' : ''}" style="background:${c}" data-act="pet-accent" data-id="${c}"></button>`).join('')}<label class="sw custom" title="Any color"><input type="color" data-change="pet-accent" value="${look.accent}"></label></div></div>
      </div></div>
    <div class="sub">Animal <span class="muted">(free to switch any time)</span></div>
    <div class="species-row">${Object.entries(SPECIES).map(([k, s]) => `<button class="spc ${look.species === k ? 'on' : ''}" data-act="pet-species" data-id="${k}">${petSVG({ stage: Math.max(1, stageIndex()), mood: 'happy', species: k, color: s.color, accent: s.accent, acc: {} })}<span>${s.name}</span></button>`).join('')}</div>
    ${slotRow('hat', 'Hats')}${slotRow('face', 'Glasses')}${slotRow('neck', 'Neckwear & outfits')}
    <div class="row end"><button class="btn primary" data-act="modal-close">Done</button></div>`, 'wide');
}

/* ---------- shop ---------- */
let shopTab = 'furniture';
function renderShop() {
  ensureHome();
  const pts = state.wallet.points, h = state.home;
  const ownedCount = k => h.rooms.reduce((a, r) => a + r.items.filter(i => i.key === k).length, 0) + h.inv.filter(i => i.key === k).length;
  const tabs = `<div class="shop-tabs">${SHOP_CATS.map(([k, l]) => `<button class="rtab ${shopTab === k ? 'on' : ''}" data-act="shop-tab" data-id="${k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (['furniture', 'tech', 'plants', 'wall', 'fun'].includes(shopTab)) {
    body = `<div class="shop-grid">${Object.entries(ITEMS).filter(([, it]) => it.cat === shopTab).map(([k, it]) => `
      <div class="shop-item ${it.cost > pts ? 'cant' : ''}">
        <div class="shop-prev">${itemSVG(k)}</div>
        <div class="shop-name">${it.name}</div>
        <div class="muted tiny">${it.w} × ${it.h} cm · ${{ floor: 'floor', wall: 'wall', surface: 'tabletop or floor', rug: 'rug', ceiling: 'hangs from ceiling' }[it.place]}</div>
        <div class="muted small">+${ownedCount(k) ? 1 : it.comfort} comfort${ownedCount(k) ? ` · own ${ownedCount(k)}` : ''}</div>
        <button class="btn primary sm" data-act="buy-item" data-id="${k}">${it.cost} 🪙</button>
      </div>`).join('')}</div>`;
  } else if (shopTab === 'rooms') {
    body = `<p class="muted small">New rooms join onto your house: you choose where, and a doorway connects them to the rooms next door. ${esc(state.pet.name)} follows you between rooms. Every extra room adds +3 comfort, and you can sell a room back for what it cost.</p>
      <div class="shop-grid">${Object.entries(ROOMS).map(([k, r]) => {
        const have = h.rooms.filter(x => x.type === k).length;
        return `<div class="shop-item"><div class="shop-prev roomprev" style="--wall:${WALLS[r.wall].css};--floor:${FLOORS[r.floor].css}"><div class="r-wall"></div><div class="r-floor"></div></div>
          <div class="shop-name">${r.name}</div><div class="muted small">${have ? `You have ${have}` : 'New room'}</div>
          <button class="btn primary sm" data-act="buy-room" data-id="${k}">${r.cost && (have || k !== 'living') ? r.cost + ' 🪙' : 'Free'}</button></div>`;
      }).join('')}</div>`;
  } else if (shopTab === 'surfaces') {
    const card = (kind, k, s, owned) => `<div class="shop-item"><div class="shop-prev swatchprev" style="background:${s.css}"></div><div class="shop-name">${s.name}</div>
      ${owned ? `<button class="btn sm" data-act="${kind === 'wall' ? 'set-wall' : 'set-floor'}" data-id="${k}">Use in ${esc(curRoom().name)}</button>` : `<button class="btn primary sm" data-act="${kind === 'wall' ? 'set-wall' : 'set-floor'}" data-id="${k}">${s.cost} 🪙</button>`}</div>`;
    body = `<h3>Wallpaper & paint</h3><div class="shop-grid">${Object.entries(WALLS).map(([k, s]) => card('wall', k, s, h.walls.includes(k))).join('')}</div>
      <h3>Floors</h3><div class="shop-grid">${Object.entries(FLOORS).map(([k, s]) => card('floor', k, s, h.floors.includes(k))).join('')}</div>
      <p class="muted small">Once bought, a wall or floor can be used in every room. Each one adds +1 comfort.</p>`;
  } else if (shopTab === 'pet') {
    body = `<p class="muted small">Animals and colors are free to change. Accessories are bought once and can be swapped any time.</p>
      <button class="btn primary" data-act="pet-custom">🐾 Open the customizer</button>
      <div class="shop-grid" style="margin-top:14px">${Object.entries(ACCESSORIES).map(([k, a]) => {
        const own = state.pet.ownedAcc.includes(k);
        return `<div class="shop-item"><div class="shop-prev">${petSVG({ stage: Math.max(1, stageIndex()), mood: 'happy', acc: { [a.slot]: k } })}</div><div class="shop-name">${a.name}</div>
          ${own ? `<button class="btn sm" data-act="acc-wear" data-id="${a.slot}:${k}">${petLook().acc[a.slot] === k ? 'Wearing ✓' : 'Wear'}</button>` : `<button class="btn primary sm" data-act="acc-wear" data-id="${a.slot}:${k}">${a.cost} 🪙</button>`}</div>`;
      }).join('')}</div>`;
  } else if (shopTab === 'friends') {
    body = `<p class="muted small">Adopt friends for ${esc(state.pet.name)}. They live in the house, follow you from room to room, wander around with ${esc(state.pet.name)}, and each adds +5 comfort. They grow up along with ${esc(state.pet.name)}. Rehoming gives back the full ${FRIEND_COST} 🪙.</p>
      <div class="shop-grid">${Object.entries(SPECIES).map(([k, s]) => `<div class="shop-item ${FRIEND_COST > pts ? 'cant' : ''}"><div class="shop-prev">${friendSVG({ species: k, color: s.color, accent: s.accent }, 'happy')}</div>
        <div class="shop-name">${s.name}</div><button class="btn primary sm" data-act="friend-adopt" data-id="${k}">${FRIEND_COST} 🪙</button></div>`).join('')}</div>
      ${h.friends.length ? `<h3>Your pets</h3><div class="friend-admin">${h.friends.map(f => `<div class="friend-row"><div class="friend-pic">${friendSVG(f, 'happy')}</div>
        <label class="small grow">Name <input data-change="friend-name" data-id="${f.id}" value="${esc(f.name)}" maxlength="20"></label>
        <label class="sw custom" title="Color"><input type="color" data-change="friend-color" data-id="${f.id}" value="${f.color}"></label>
        <button class="btn sm" data-act="friend-sell" data-id="${f.id}">Rehome +${f.paid ?? FRIEND_COST} 🪙</button></div>`).join('')}</div>` : ''}`;
  } else if (shopTab === 'food') {
    body = `<p class="muted small">Goes to the pantry. Fullness drops ~3.5%/hour; a hungry pet loses happiness faster and gives no coin bonus.</p>
      <div class="shop-grid">${Object.entries(FOODS).map(([k, f]) => `<div class="shop-item ${f.cost > pts ? 'cant' : ''}"><div class="shop-e">${f.e}</div><div class="shop-name">${f.name}</div>
        <div class="muted small">+${f.hunger} full · +${f.happy} happy</div>${state.room.pantry[k] ? `<div class="small">In pantry: ${state.room.pantry[k]}</div>` : ''}
        <button class="btn primary sm" data-act="buy-food" data-key="${k}">${f.cost} 🪙</button></div>`).join('')}</div>`;
  }
  return `<div class="view-head"><h1>Shop</h1><div class="row gap"><span class="pill big">🪙 ${pts}</span><button class="btn" data-view="habitat">🏡 Back home</button></div></div>${tabs}${body}`;
}

/* ---------- actions (called from app.js) ---------- */
function handleHomeAct(act, id, el) {
  ensureHome();
  const h = state.home, room = curRoom();
  const sel = () => room.items.find(i => i.id === selItem);
  switch (act) {
    case 'room-go': if (typeof goToRoom === 'function') { goToRoom(id); return 'modal'; } h.cur = id; selItem = null; save(); return true;
    case 'shop-tab': shopTab = id; if (view !== 'shop') setView('shop'); return true;
    case 'it-light': { const s = sel(); if (s) { if (s.off) delete s.off; else s.off = true; save(); } return true; }
    case 'it-flip': { const s = sel(); if (s) { s.flip = !s.flip; save(); } return true; }
    case 'it-rot': { const s = sel(); if (s) { s.rot = ((s.rot || 0) + 1) % 4; save(); } return true; }
    case 'it-fwd': { const s = sel(); if (s) { s.zb = Math.min(3, (s.zb || 0) + 1); save(); } return true; }
    case 'it-back': { const s = sel(); if (s) { s.zb = Math.max(-3, (s.zb || 0) - 1); save(); } return true; }
    case 'it-color': { const s = sel(); if (s) { s.color = id || null; save(); } return true; }
    case 'it-store': { const s = sel(); if (s) { room.items = room.items.filter(i => i !== s); h.inv.push({ id: s.id, key: s.key, color: s.color }); selItem = null; save(); } return true; }
    case 'it-desel': selItem = null; return true;
    case 'view-rot': turnRoom('rot', +id); return true;
    case 'view-tilt': turnRoom('tilt'); return true;
    case 'view-reset': turnRoom('reset'); return true;
    case 'inv-place': {
      const it = h.inv.find(i => i.id === id); if (!it) return true;
      h.inv = h.inv.filter(i => i !== it);
      room.items.push({ ...it, ...defaultSpot(it.key), flip: false, zb: 0 }); selItem = it.id; save(); return true;
    }
    case 'set-wall': case 'set-floor': {
      const isWall = act === 'set-wall', lib = isWall ? WALLS : FLOORS, owned = isWall ? h.walls : h.floors;
      if (!owned.includes(id)) { if (!spend(lib[id].cost, `${isWall ? 'Wallpaper' : 'Floor'}: ${lib[id].name}`)) return true; owned.push(id); toast(`${lib[id].name} unlocked`); }
      room[isWall ? 'wall' : 'floor'] = id; save(); return true;
    }
    case 'buy-item': {
      const def = ITEMS[id];
      if (!spend(def.cost, `Bought ${def.name}`)) return true;
      const it = { id: uid(), key: id, ...defaultSpot(id), color: null, flip: false, zb: 0 };
      room.items.push(it); selItem = it.id; save();
      toast(`${def.name} placed in your ${esc(room.name.toLowerCase())} — drag it where you like`, 'earn');
      return true;
    }
    case 'buy-room': {
      const cost = id === 'living' && !h.rooms.some(r => r.type === 'living') ? 0 : roomPrice(id);
      if (state.wallet.points < cost) { toast(`Need ${cost - state.wallet.points} more 🪙`, 'warn'); return true; }
      chooseRoomSpot(id); return 'modal';
    }
    case 'room-build': {
      const [type, gxs, gzs] = id.split('|'), gx = +gxs, gz = +gzs, def = ROOMS[type];
      if (!def || roomAt(gx, gz) || !Object.values(SIDES).some(([dx, dz]) => roomAt(gx + dx, gz + dz))) return true;
      const cost = type === 'living' && !h.rooms.some(r => r.type === 'living') ? 0 : roomPrice(type);
      if (cost && !spend(cost, `New room: ${def.name}`)) return true;
      const n = h.rooms.filter(r => r.type === type).length;
      const r = { id: uid(), type, name: def.name + (n ? ` ${n + 1}` : ''), wall: def.wall, floor: def.floor, items: [], gx, gz, paid: cost };
      if (!h.walls.includes(def.wall)) h.walls.push(def.wall);
      if (!h.floors.includes(def.floor)) h.floors.push(def.floor);
      h.rooms.push(r); h.cur = r.id; selItem = null; save();
      closeModal(); toast(`New room: ${def.name}! 🏠 Walk through the doorway any time.`, 'earn'); setView('habitat');
      return true;
    }
    case 'room-sell': {
      if (h.rooms.length < 2) return true;
      if (!stillConnectedWithout(room)) { toast('Selling this room would split the house in two. Sell a room on the edge first.', 'warn'); return true; }
      const n = room.items.length;
      if (!confirm(`Sell “${room.name}” for ${room.paid || 0} 🪙?${n ? ` Its ${n} item${n > 1 ? 's' : ''} will go to storage.` : ''}`)) return true;
      for (const it of room.items) h.inv.push({ id: it.id, key: it.key, color: it.color });
      h.rooms = h.rooms.filter(r => r !== room); delete h.petPos[room.id];
      const next = Object.values(neighborsOf(room)).find(Boolean) || h.rooms[0];
      h.cur = next.id; selItem = null; save();
      if (room.paid) refund(room.paid, `Sold room: ${room.name}`); else toast(`${room.name} removed`);
      return true;
    }
    case 'it-sell': {
      const s = sel(); if (!s) return true;
      room.items = room.items.filter(i => i !== s); selItem = null; save();
      refund(ITEMS[s.key].cost, `Sold ${ITEMS[s.key].name}`);
      return true;
    }
    case 'inv-sell': {
      const it = h.inv.find(i => i.id === id); if (!it) return true;
      h.inv = h.inv.filter(i => i !== it); save();
      refund(ITEMS[it.key]?.cost || 0, `Sold ${ITEMS[it.key]?.name || 'item'}`);
      return true;
    }
    case 'friend-adopt': {
      const s = SPECIES[id]; if (!s) return true;
      if (!spend(FRIEND_COST, `Adopted a ${s.name.toLowerCase()}`)) return true;
      const used = new Set([state.pet.name, ...h.friends.map(f => f.name)]);
      const name = FRIEND_NAMES.find(n => !used.has(n)) || `Buddy ${h.friends.length + 1}`;
      h.friends.push({ id: uid(), name, species: id, color: s.color, accent: s.accent, paid: FRIEND_COST }); save();
      toast(`Welcome home, ${name}! 🐾`, 'earn');
      return true;
    }
    case 'friend-sell': {
      const f = h.friends.find(x => x.id === id); if (!f) return true;
      if (!confirm(`Rehome ${f.name}? You get back ${f.paid ?? FRIEND_COST} 🪙.`)) return true;
      h.friends = h.friends.filter(x => x !== f); FRIEND_POS.delete(f.id); save();
      refund(f.paid ?? FRIEND_COST, `Rehomed ${f.name}`);
      return true;
    }
    case 'view-house': state.home.houseView = !state.home.houseView; save(); return true;
    case 'pet-custom': petCustomizer(); return 'modal';
    case 'pet-species': {
      const s = SPECIES[id]; state.pet.species = id; state.pet.color = s.color; state.pet.accent = s.accent; save();
      petCustomizer(); return 'modal';
    }
    case 'pet-color': state.pet.color = id; save(); petCustomizer(); return 'modal';
    case 'pet-accent': state.pet.accent = id; save(); petCustomizer(); return 'modal';
    case 'acc-wear': {
      const [slot, key] = id.split(':');
      if (key && !state.pet.ownedAcc.includes(key)) {
        const a = ACCESSORIES[key]; if (!spend(a.cost, `Bought ${a.name}`)) return document.querySelector('.modal') ? 'modal' : true;
        state.pet.ownedAcc.push(key); toast(`${a.name} unlocked!`, 'earn');
      }
      state.pet.acc = { ...state.pet.acc, [slot]: key || null }; save();
      if (document.querySelector('.modal')) { petCustomizer(); return 'modal'; }
      return true;
    }
    case 'buy-food': {
      const f = FOODS[el.dataset.key];
      if (spend(f.cost, `Bought ${f.name}`)) { state.room.pantry[el.dataset.key] = (state.room.pantry[el.dataset.key] || 0) + 1; save(); toast(`${f.e} ${f.name} added to the pantry`); }
      return true;
    }
  }
  return false;
}
function handleHomeChange(kind, el) {
  ensureHome();
  if (kind === 'room-name') { curRoom().name = el.value.trim() || 'Room'; save(); render(); return true; }
  if (kind === 'friend-name' || kind === 'friend-color') {
    const f = state.home.friends.find(x => x.id === el.dataset.id); if (!f) return true;
    if (kind === 'friend-name') f.name = el.value.trim() || f.name; else f.color = el.value;
    save(); render(); return true;
  }
  if (kind === 'wander') { state.pet.wander = el.checked; save(); return true; }
  if (kind === 'mischief') { state.pet.mischief = el.checked; save(); return true; }
  if (kind === 'pet-name') { state.pet.name = el.value.trim() || 'Mochi'; save(); renderTopbar(); return true; }
  if (kind === 'pet-color') { state.pet.color = el.value; save(); petCustomizer(); return true; }
  if (kind === 'pet-accent') { state.pet.accent = el.value; save(); petCustomizer(); return true; }
  return false;
}
