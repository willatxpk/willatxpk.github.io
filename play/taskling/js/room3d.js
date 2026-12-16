'use strict';
/* ============ 3D diorama room ============
   The room is a real 3D box (cm): X = 0..W across, Z = 0 (back wall) .. D (open front), Y = height.
   A fixed perspective camera looks in from the front, above and a little to the right.
   - floor, back wall and side walls are divs warped onto their 3D quads (matrix3d), so every
     wallpaper/floor pattern still works and is drawn in true perspective;
   - wall decorations are warped flat onto the back wall the same way;
   - furniture and the pet stand upright at their spot and get smaller with distance;
   - rugs lie flat on the floor.
   Items keep x (cm) and gain z (depth), lift (height of what they stand on), wy (wall height) or hang (ceiling). */

const W3 = 480, D3 = 300, H3 = 240, WALL_T = 10, SLAB = 16;
// orbit camera: yaw turns around the room (0 = looking in from the front), tilt = how far above
const VIEW0 = { yaw: .16, tilt: .4 };
const ORBIT_O = [W3 / 2, 70, D3 / 2], ORBIT_L = 850;
// frame = null fits this room; or { x0, x1, z0, z1 } (cm, in this room's coordinates) fits a bigger area, like the whole house
function makeCam(yaw, tilt, fit, frame) {
  const fx0 = frame ? frame.x0 : -WALL_T, fx1 = frame ? frame.x1 : W3 + WALL_T, fz0 = frame ? frame.z0 : -WALL_T, fz1 = frame ? frame.z1 : D3 + WALL_T;
  const O = frame ? [(fx0 + fx1) / 2, 70, (fz0 + fz1) / 2] : ORBIT_O;
  const L = frame ? ORBIT_L * Math.max(1, (fx1 - fx0) / (W3 + 2 * WALL_T), (fz1 - fz0) / (D3 + 2 * WALL_T)) : ORBIT_L;
  const C = [O[0] + L * Math.cos(tilt) * Math.sin(yaw), O[1] + L * Math.sin(tilt), O[2] + L * Math.cos(tilt) * Math.cos(yaw)], T = O;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const nrm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = nrm(sub(T, C)), r = nrm(cross(f, [0, 1, 0])), u = cross(r, f);
  const cam = { C, T, f, r, u, F: 1, ox: 0, oy: 0, yaw, tilt };
  const raw = (x, y, z) => { const d = sub([x, y, z], C); const zc = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; return [(d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / zc, -(d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / zc, zc]; };
  // fit the whole diorama (with its slab and walls) into the stage
  const pts = [];
  for (const x of [fx0, fx1]) for (const y of [-SLAB, H3]) for (const z of [fz0, fz1]) pts.push(raw(x, y, z));
  const minX = Math.min(...pts.map(p => p[0])), maxX = Math.max(...pts.map(p => p[0]));
  const minY = Math.min(...pts.map(p => p[1])), maxY = Math.max(...pts.map(p => p[1]));
  const pad = .03;
  if (!fit) { // first (default) view decides the stage size
    cam.SW = 1000; cam.F = 1000 / ((maxX - minX) * (1 + pad * 2));
    cam.SH = Math.round((maxY - minY) * cam.F + 1000 * pad * 2.2);
  } else { cam.SW = fit.SW; cam.SH = fit.SH; cam.F = Math.min(cam.SW * (1 - 2 * pad) / (maxX - minX), cam.SH * (1 - 2 * pad) / (maxY - minY)); }
  cam.ox = cam.SW / 2 - (minX + maxX) / 2 * cam.F; cam.oy = cam.SH / 2 - (minY + maxY) / 2 * cam.F;
  return cam;
}
const CAM0 = makeCam(VIEW0.yaw, VIEW0.tilt);
let CAM = CAM0;
let CAM_FRAME = null; // set by the 3D layer when you zoom out to the whole house
function setCamView(yaw, tilt) { CAM = makeCam(yaw, tilt, CAM0, CAM_FRAME); }
// walls on the camera's side are cut down to a low stub so you can see in
function cutWalls(cam = CAM) { const [x, , z] = cam.C; return { back: z < 0, front: z > D3, left: x < 0, right: x > W3 }; }
function proj(x, y, z) {
  const { C, f, r, u, F, ox, oy } = CAM;
  const d0 = x - C[0], d1 = y - C[1], d2 = z - C[2];
  const zc = d0 * f[0] + d1 * f[1] + d2 * f[2];
  return { u: ox + F * (d0 * r[0] + d1 * r[1] + d2 * r[2]) / zc, v: oy - F * (d0 * u[0] + d1 * u[1] + d2 * u[2]) / zc, s: F / zc };
}
// screen point (stage px) → the 3D ray from the camera
function rayAt(su, sv) {
  const { C, f, r, u, F, ox, oy } = CAM;
  const a = (su - ox) / F, b = -(sv - oy) / F;
  return { o: C, d: [f[0] + r[0] * a + u[0] * b, f[1] + r[1] * a + u[1] * b, f[2] + r[2] * a + u[2] * b] };
}
const hitY = (ray, y) => { const t = (y - ray.o[1]) / ray.d[1]; return t > 0 ? { x: ray.o[0] + ray.d[0] * t, y, z: ray.o[2] + ray.d[2] * t, t } : null; };
function hitFacing(ray, p) {
  const n = [CAM.f[0], 0, CAM.f[2]], l = Math.hypot(n[0], n[2]) || 1; n[0] /= l; n[2] /= l;
  const den = ray.d[0] * n[0] + ray.d[2] * n[2]; if (Math.abs(den) < 1e-6) return null;
  const t = ((p.x - ray.o[0]) * n[0] + (p.z - ray.o[2]) * n[2]) / den;
  return t > 0 ? { x: ray.o[0] + ray.d[0] * t, y: ray.o[1] + ray.d[1] * t, z: ray.o[2] + ray.d[2] * t, t } : null;
}
// the four walls: plane, which way "along" runs, length
const WALL_DEF = {
  back:  { len: W3, at: a => [a, 0], hit: r => hitZ(r, 0), along: q => q.x },
  front: { len: W3, at: a => [a, D3], hit: r => hitZ(r, D3), along: q => q.x },
  left:  { len: D3, at: a => [0, a], hit: r => hitX(r, 0), along: q => q.z },
  right: { len: D3, at: a => [W3, a], hit: r => hitX(r, W3), along: q => q.z },
};
const hitX = (ray, x) => { const t = (x - ray.o[0]) / ray.d[0]; return t > 0 ? { x, y: ray.o[1] + ray.d[1] * t, z: ray.o[2] + ray.d[2] * t, t } : null; };
const hitZ = (ray, z) => { const t = (z - ray.o[2]) / ray.d[2]; return t > 0 ? { x: ray.o[0] + ray.d[0] * t, y: ray.o[1] + ray.d[1] * t, z, t } : null; };

// matrix3d that warps a w×h box onto a projected quad (tl, tr, br, bl)
function quadMatrix(w, h, q) {
  const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let g = 0, hh = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { const det = dx1 * dy2 - dx2 * dy1; g = (sx * dy2 - dx2 * sy) / det; hh = (dx1 * sy - sx * dy1) / det; }
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map(v => +v.toFixed(8)).join(',')})`;
}
const quad = pts => pts.map(p => { const q = proj(...p); return [q.u, q.v]; });
function plane(cls, w, h, pts, extra = '') {
  return `<div class="${cls}" style="width:${w}px;height:${h}px;transform:${quadMatrix(w, h, quad(pts))};${extra}"></div>`;
}

/* ---------- what things stand on ---------- */
// top height (cm) and footprint depth for furniture you can put things on
const TOPS = { desk: 76, diningtable: 76, coffeetable: 45, sidetable: 55, dresser: 90, labbench: 92, counter: 92, tvstand: 50, piano: 125, bookshelf: 190, fireplace: 120, stove: 92, fridge: 180, aquarium: 130, bed: 55, sofa: 45, armchair: 45, stool: 60, wardrobe: 200, speaker: 90, arcade: 180, bathtub: 60, petbed: 20 };
const depthOf = it => { const d = ITEMS[it.key]; if (typeof MODELS !== 'undefined' && MODELS[it.key]) return MODELS[it.key].d; return d.place === 'rug' ? ({ rug: d.w * .8, runner: 80 }[it.key] || Math.min(d.w * .7, 170)) : { bed: 200, bathtub: 75, sofa: 90, piano: 60, diningtable: 90, desk: 70, labbench: 75, counter: 65, wardrobe: 60, bookshelf: 35, fireplace: 45 }[it.key] || Math.min(d.w, 60); };
// floor items: (x, z) is the middle of the front edge; returns the footprint centre and half sizes (rotation aware)
function footprint(it) {
  const def = ITEMS[it.key], d = depthOf(it), turned = (it.rot || 0) % 2 === 1;
  return { cz: it.z - d / 2, hx: (turned ? d : def.w) / 2, hz: (turned ? def.w : d) / 2 };
}
function supportAt(room, x, z, skip) {
  let best = 0;
  for (const s of room.items) {
    if (s === skip || !TOPS[s.key] || ITEMS[s.key].place !== 'floor') continue;
    const f = footprint(s);
    if (Math.abs(x - s.x) <= f.hx - 2 && Math.abs(z - f.cz) <= f.hz + 3) best = Math.max(best, TOPS[s.key]);
  }
  return best;
}

/* ---------- old flat-room data → 3D ---------- */
function migrate3D(room) {
  const band = ROOM_H - FLOOR_Y;
  const toZ = y => clamp((y - FLOOR_Y) / band, 0, 1) * (D3 - 20) + 15;
  const floorish = room.items.filter(i => ITEMS[i.key] && ITEMS[i.key].place === 'floor');
  for (const it of [...floorish, ...room.items]) {
    const def = ITEMS[it.key]; if (!def || it.z !== undefined) continue;
    if (def.place === 'wall') { it.z = 0; it.wy = clamp(FLOOR_Y - (it.y ?? 150), 0, H3 - def.h - 10); }
    else if (def.place === 'ceiling') { it.z = D3 * .4; it.hang = clamp((it.y ?? def.h) - def.h, 0, 80); }
    else if (def.place === 'surface' && (it.y ?? ROOM_H) < FLOOR_Y) {
      const under = floorish.find(f => f !== it && Math.abs(f.x - it.x) < ITEMS[f.key].w / 2 && TOPS[f.key]);
      if (under) { it.z = under.z !== undefined ? under.z - 4 : toZ(under.y) - 4; it.lift = TOPS[under.key]; }
      else { it.z = D3 * .6; it.lift = 0; }
    } else { it.z = Math.max(toZ(it.y ?? ROOM_H - 20), def.place === 'floor' ? depthOf(it) * .5 : 10); it.lift = 0; }
  }
  const pp = state.home.petPos[room.id];
  if (pp && pp.z === undefined) pp.z = toZ(pp.y ?? ROOM_H - 30);
}

function defaultSpot(key) {
  const def = ITEMS[key];
  const x = Math.round(clamp(W3 * (.2 + Math.random() * .6), def.w / 2, W3 - def.w / 2));
  if (def.place === 'wall') return { x, z: 0, wy: Math.round(clamp(150 - def.h / 2 + Math.random() * 20, 20, H3 - def.h - 10)) };
  if (def.place === 'ceiling') return { x, z: Math.round(D3 * (.3 + Math.random() * .3)), hang: 0 };
  if (def.place === 'surface') {
    const room = curRoom(); const tops = room ? room.items.filter(i => TOPS[i.key] && ITEMS[i.key].place === 'floor' && TOPS[i.key] < 130) : [];
    if (tops.length) { const s = pick(tops); return { x: Math.round(clamp(s.x + (Math.random() - .5) * (ITEMS[s.key].w - def.w) * .6, def.w / 2, W3 - def.w / 2)), z: Math.round(s.z - Math.min(20, depthOf(s) / 3)), lift: TOPS[s.key] }; }
  }
  return { x, z: Math.round(def.place === 'rug' ? D3 * (.45 + Math.random() * .25) : D3 * (.35 + Math.random() * .5)), lift: 0 };
}

/* ---------- placement of one thing ---------- */
function petBox() { const ph = petHeightCm() * 1.25 * 1.5; // a bit larger than life so it reads in the room
  return { w: ph, h: ph * 112 / 120, base: (92 + 12) / 112 }; }
// returns css for an upright thing standing at (x, y, z): width by distance, height by the real projected top
function standCSS(x, y, z, wcm, hcm, baseFrac) {
  const b = proj(x, y, z), tp = proj(x, y + hcm * baseFrac, z);
  const hpx = (b.v - tp.v) / baseFrac, wpx = wcm * b.s;
  return `left:${(b.u - wpx / 2).toFixed(1)}px;top:${(b.v - hpx * baseFrac).toFixed(1)}px;width:${wpx.toFixed(1)}px;height:${hpx.toFixed(1)}px`;
}
function itemCSS(it) {
  const def = ITEMS[it.key], bw = def.w + 4, bh = def.h + 18, baseFrac = (def.h + 16) / bh;
  if (def.place === 'wall') {
    const x0 = it.x - bw / 2, x1 = it.x + bw / 2, y0 = (it.wy || 0) - 2, y1 = (it.wy || 0) + def.h + 16;
    return { css: `width:${bw}px;height:${bh}px;transform:${quadMatrix(bw, bh, quad([[x0, y1, .6], [x1, y1, .6], [x1, y0, .6], [x0, y0, .6]]))}`, z: 200 + (it.zb || 0) };
  }
  if (def.place === 'rug') {
    const dep = depthOf(it) * bh / def.h, z0 = it.z - dep / 2, z1 = it.z + dep / 2;
    return { css: `width:${bw}px;height:${bh}px;transform:${quadMatrix(bw, bh, quad([[it.x - bw / 2, .3, z0], [it.x + bw / 2, .3, z0], [it.x + bw / 2, .3, z1], [it.x - bw / 2, .3, z1]]))}`, z: 400 + Math.round(it.z) + (it.zb || 0) * 20 };
  }
  const y = def.place === 'ceiling' ? H3 + 30 - (it.hang || 0) - def.h : (it.lift || 0);
  return { css: standCSS(it.x, y, it.z, bw, bh, baseFrac), z: 1000 + Math.round((it.z + ((it.lift || 0) > 0 ? 40 : 0)) * 4) + (it.zb || 0) * 30 };
}

/* ---------- the room ---------- */
function roomHTML(room, opts = {}) {
  migrate3D(room);
  const gl = typeof GL_OK !== 'undefined' && GL_OK;
  if (!gl) CAM = CAM0; // the flat fallback can only show the default view
  const wall = (WALLS[room.wall] || WALLS.cream).css, floor = (FLOORS[room.floor] || FLOORS.oak).css;
  const W = W3, D = D3, H = H3, T = WALL_T, S = SLAB;
  const shell = gl ? '' : [
    plane('dz top', W + 2 * T, T, [[-T, H, -T], [W + T, H, -T], [W + T, H, 0], [-T, H, 0]]),
    plane('dz top', T, D + T, [[-T, H, -T], [0, H, -T], [0, H, D], [-T, H, D]]),
    plane('dz top', T, D + T, [[W, H, -T], [W + T, H, -T], [W + T, H, D], [W, H, D]]),
    plane('dz wall back', W, H, [[0, H, 0], [W, H, 0], [W, 0, 0], [0, 0, 0]], `background:${wall}`),
    plane('dz wall left', D, H, [[0, H, D], [0, H, 0], [0, 0, 0], [0, 0, D]], `background:${wall}`),
    plane('dz wall right', D, H, [[W, H, 0], [W, H, D], [W, 0, D], [W, 0, 0]], `background:${wall}`),
    plane('dz floor', W, D, [[0, 0, 0], [W, 0, 0], [W, 0, D], [0, 0, D]], `background:${floor}`),
    plane('dz skirt', W, 8, [[0, 8, .4], [W, 8, .4], [W, 0, .4], [0, 0, .4]]),
  ].join('');
  const front = gl ? '' : [
    plane('dz slab', W + 2 * T, S, [[-T, 0, D], [W + T, 0, D], [W + T, -S, D], [-T, -S, D]], `background:${floor}`),
    plane('dz cut', T, H + S, [[-T, H, D], [0, H, D], [0, -S, D], [-T, -S, D]]),
    plane('dz cut', T, H + S, [[W, H, D], [W + T, H, D], [W + T, -S, D], [W, -S, D]]),
  ].join('');
  const firstWindow = room.items.find(i => i.key === 'window')?.id;
  const items = gl ? '' : room.items.filter(it => ITEMS[it.key]).map(it => {
    const def = ITEMS[it.key], p = itemCSS(it);
    return `<div class="it pl-${def.place} ${it.key === 'window' && it.id !== firstWindow ? 'nosun' : ''} ${opts.sel === it.id ? 'sel' : ''} ${it.flip ? 'flip' : ''}" data-item="${it.id}" style="${p.css};z-index:${p.z}">${itemSVG(it.key, it.color)}</div>`;
  }).join('');
  const pos = state.home.petPos[room.id] || { x: W3 / 2, z: D3 * .7 };
  const pb = petBox();
  const petEl = `<div class="r-pet ${gl ? 'ghost' : ''} ${opts.interactive ? 'grab' : ''} ${pos.flip ? 'flip' : ''}" data-pet style="${standCSS(pos.x, 0, pos.z, pb.w, pb.h, pb.base)};z-index:${gl ? 9600 : 1002 + Math.round(pos.z * 4)}"><div class="pet-speech"></div>${gl ? '' : petSVG()}</div>`;
  return `<div class="room dio-room tod-${timeOfDay()} ${opts.interactive ? 'interactive' : ''} ${opts.mini ? 'mini' : ''}" ${gl ? 'data-gl' : ''} data-room="${room.id}" style="aspect-ratio:${CAM.SW} / ${CAM.SH}">
    <div class="dio" style="width:${CAM.SW}px;height:${CAM.SH}px">${shell}${items}${petEl}<div class="dz-front">${front}</div></div>
    ${gl && opts.interactive ? `<div class="view-ctl"><button data-act="view-rot" data-id="-1" title="Turn the room left">⟲</button><button data-act="view-tilt" title="Look from higher / lower">⤢</button><button data-act="view-rot" data-id="1" title="Turn the room right">⟳</button><button data-act="view-reset" title="Front view">⌂</button>${state.home.rooms.length > 1 ? `<button data-act="view-house" class="${state.home.houseView ? 'on' : ''}" title="${state.home.houseView ? 'Back to this room' : 'Zoom out to the whole house'}">🏠</button>` : ''}</div>` : ''}
  </div>`;
}
function fitRooms() {
  document.querySelectorAll('.dio-room').forEach(r => { const w = r.clientWidth; if (w) r.querySelector('.dio').style.setProperty('--s', (w / CAM.SW).toFixed(5)); });
  if (typeof t3Sync === 'function' && GL_OK) t3Sync();
}
window.addEventListener('resize', fitRooms);
if (window.ResizeObserver) { const ro = new ResizeObserver(fitRooms); new MutationObserver(() => document.querySelectorAll('.dio-room:not([data-ro])').forEach(r => { r.dataset.ro = 1; ro.observe(r); })).observe(document.body, { childList: true, subtree: true }); }

/* ---------- dragging and throwing ----------
   Works the same for the 3D layer and the flat fallback: a "handle" knows how to move the thing on screen. */
let wanderTimer = null;
const flyState = new Map(); // id → { flying, at } so you can catch things mid-air
function domHandle(el, it) {
  return {
    draw(x, y, z, held) { drawThing(el, it, x, y, z, held); },
    spin(deg) { el.style.rotate = deg + 'deg'; },
    boing() { el.classList.remove('boing'); void el.offsetWidth; el.classList.add('boing'); },
    end() { el.style.rotate = ''; el.style.transition = ''; el.classList.remove('flying'); },
  };
}
function bindHabitat() {
  fitRooms();
  const roomEl = document.querySelector('.room.interactive');
  startWander();
  if (!roomEl) return;
  const dio = roomEl.querySelector('.dio');
  const toStage = (cx, cy) => { const r = dio.getBoundingClientRect(); return [(cx - r.left) / r.width * CAM.SW, (cy - r.top) / r.height * CAM.SH]; };
  const gl = roomEl.hasAttribute('data-gl');
  // On a touch screen the page may scroll over the room; but if your finger lands on furniture or the pet,
  // stop the scroll so you can drag it (this has to happen on touchstart for iPhone Safari).
  roomEl.addEventListener('touchstart', e => {
    const t = e.touches[0]; if (!t || e.touches.length > 1) return;
    const hit = gl ? t3Pick(t.clientX, t.clientY) : document.elementFromPoint(t.clientX, t.clientY)?.closest('.it, .r-pet');
    if (hit) e.preventDefault();
  }, { passive: false });
  // show a grab hand over things you can pick up
  if (gl) roomEl.addEventListener('pointermove', e => { if (e.buttons) return; const p = t3Pick(e.clientX, e.clientY); roomEl.style.cursor = !p ? '' : p.room || p.friend ? 'pointer' : 'grab'; });
  roomEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    let pick = gl ? t3Pick(e.clientX, e.clientY) : null, el = null;
    // a doorway or another room: walk over there. A friend: say hi.
    if (pick && pick.room) { e.preventDefault(); return goToRoom(pick.room); }
    if (pick && pick.friend) { e.preventDefault(); const f = state.home.friends.find(x => x.id === pick.friend); if (f) { t3FriendBoing(f.id); friendSay(f); } return; }
    if (!pick && !gl) { el = e.target.closest('.it, .r-pet'); if (el) pick = el.hasAttribute('data-pet') ? { isPet: true } : { id: el.dataset.item }; }
    if (!pick) { if (gl) return orbitDrag(e); if (selItem) { selItem = null; render(); } return; }
    e.preventDefault();
    const isPet = !!pick.isPet, rm = curRoom();
    const it = isPet ? null : rm.items.find(i => i.id === pick.id); if (!isPet && !it) return;
    const def = it && ITEMS[it.key], place = isPet ? 'pet' : def.place;
    const pp = state.home.petPos[rm.id] || (state.home.petPos[rm.id] = { x: W3 / 2, z: D3 * .7 });
    const key = isPet ? 'pet' : it.id, fs = flyState.get(key) || {}; flyState.set(key, fs);
    const caught = fs.flying && fs.at; fs.flying = false;
    const h = gl ? t3Handle(pick) : domHandle(el, it);
    const pos = caught ? { ...fs.at } : isPet ? { x: (gl && T3.petCur ? T3.petCur.x : pp.x), y: 0, z: (gl && T3.petCur ? T3.petCur.z : pp.z) } : { x: it.x, y: def.place === 'wall' ? it.wy || 0 : it.lift || 0, z: it.z };
    const pb = isPet ? petBox() : null;
    const fp = isPet ? null : footprint(it);
    const hw = isPet ? pb.w * .28 : place === 'wall' ? def.w / 2 : fp.hx - 2;
    // keep things inside the four walls (z is the front edge for furniture)
    const zMin = isPet ? 18 : place === 'floor' ? fp.hz * 2 + 2 : 8;
    const zMax = isPet ? D3 - 18 : place === 'floor' ? D3 - 2 : D3 - 8;
    let wallSide = it && it.wall || 'back';
    const throwable = isPet || ['floor', 'rug', 'surface'].includes(def.place);
    const wp = place === 'wall' ? WALL_DEF[(gl && it.wall) || 'back'].at(pos.x) : null;
    const s0 = toStage(e.clientX, e.clientY), b0 = wp ? proj(wp[0], pos.y, wp[1]) : proj(pos.x, pos.y, pos.z);
    const off = [s0[0] - b0.u, s0[1] - b0.v];
    let moved = false, cur = { ...pos };
    const samples = [];
    roomEl.setPointerCapture(e.pointerId);
    roomEl.classList.add('dragging'); if (el) { el.classList.add('dragging-it'); el.style.transition = 'none'; el.style.rotate = ''; }
    const move = ev => {
      const [su, sv] = toStage(ev.clientX, ev.clientY);
      if (!moved && Math.hypot(su - s0[0], sv - s0[1]) < 5) return;
      moved = true;
      const ray = rayAt(su - off[0], sv - off[1]);
      let p;
      if (place === 'wall') {
        // whichever standing wall is under the pointer
        const cut = gl ? cutWalls() : { front: true, left: true, right: true };
        let best = null;
        for (const [side, W] of Object.entries(WALL_DEF)) {
          if (cut[side]) continue;
          const q = W.hit(ray); if (!q) continue;
          const a = W.along(q);
          if (a < -20 || a > W.len + 20 || q.y < -20 || q.y > H3 + 40) continue;
          if (!best || q.t < best.t) best = { ...q, side, a: clamp(a, hw, W.len - hw) };
        }
        if (!best) return;
        wallSide = best.side;
        p = { x: best.a, y: clamp(best.y, 0, H3 - def.h - 8), z: 0 };
      }
      else if (place === 'ceiling') { const q = hitY(ray, H3 + 30 - def.h * .5); if (!q) return; p = { x: clamp(q.x, hw, W3 - hw), y: 0, z: clamp(q.z, 20, D3 - 10) }; }
      else {
        // along the floor (or onto a table top for small things); past the floor's far edge → held up in the air
        let q = hitY(ray, 0), y = 0;
        if (place === 'surface') for (const s of rm.items) {
          if (!TOPS[s.key] || ITEMS[s.key].place !== 'floor' || s === it) continue;
          const t = hitY(ray, TOPS[s.key]);
          if (t && supportAt(rm, t.x, t.z, it) === TOPS[s.key] && (!q || t.t < q.t)) { q = t; y = TOPS[s.key]; }
        }
        const outside = q && (q.x < hw - 30 || q.x > W3 - hw + 30 || q.z < zMin - 30 || q.z > zMax + 30);
        if (!q || outside) { const t = hitFacing(ray, cur); if (!t) return; q = t; y = Math.max(0, t.y); }
        p = { x: clamp(q.x, hw, W3 - hw), y: clamp(y, 0, H3), z: clamp(q.z, zMin, zMax) };
      }
      cur = p; h.draw(p.x, p.y, p.z, true, wallSide);
      samples.push({ t: performance.now(), ...p });
      while (samples.length > 2 && samples[0].t < samples[samples.length - 1].t - 90) samples.shift();
    };
    const up = () => {
      roomEl.removeEventListener('pointermove', move); roomEl.removeEventListener('pointerup', up); roomEl.removeEventListener('pointercancel', up);
      roomEl.classList.remove('dragging'); if (el) el.classList.remove('dragging-it');
      let v = [0, 0, 0];
      if (samples.length > 1 && performance.now() - samples[samples.length - 1].t < 70) {
        const a = samples[0], b = samples[samples.length - 1], dt = Math.max(16, b.t - a.t) / 1000;
        v = [(b.x - a.x) / dt, (b.y - a.y) / dt, (b.z - a.z) / dt];
        const sp = Math.hypot(...v); if (sp > 2400) v = v.map(c => c * 2400 / sp);
      }
      const speed = Math.hypot(...v);
      const base = place === 'surface' ? supportAt(rm, cur.x, cur.z, it) : 0;
      const inAir = cur.y > base + 2;
      if (moved && throwable && (speed > 150 || inAir)) {
        if (cur.y < 2 && speed > 150) v[1] = Math.min(650, speed * .38); // flicked along the floor → toss it in an arc
        return fling3D({ h, fs, it, rm, isPet, x: cur.x, y: cur.y, z: cur.z, v, hw, zMin, zMax, height: isPet ? pb.h * pb.base : def.h, pp });
      }
      h.end();
      if (isPet) {
        if (moved) { pp.x = Math.round(cur.x); pp.z = Math.round(cur.z); petDraggedAt = Date.now(); save(); }
        else petPoke(gl ? T3.ghost : el);
        return;
      }
      if (moved) {
        it.x = Math.round(cur.x);
        if (place === 'wall') { it.wy = Math.round(cur.y); it.wall = wallSide; }
        else { it.z = Math.round(cur.z); if (place === 'surface') it.lift = base; }
        save(); selItem = it.id; render();
      } else { selItem = selItem === it.id ? null : it.id; render(); }
    };
    roomEl.addEventListener('pointermove', move); roomEl.addEventListener('pointerup', up); roomEl.addEventListener('pointercancel', up);
  });
}
// position a flat-mode element for the pet (it = null) or an item at (x, y, z)
function drawThing(el, it, x, y, z, held) {
  if (!it) {
    const pb = petBox();
    el.style.cssText = standCSS(x, y, z, pb.w, pb.h, pb.base) + `;z-index:${held ? 8000 : 1002 + Math.round(z * 4)};transition:none;rotate:${el.style.rotate || '0deg'}`;
    return;
  }
  const p = itemCSS({ ...it, x, z, lift: y, wy: y });
  el.style.cssText = `${p.css};z-index:${held ? 7900 : p.z};transition:none;rotate:${el.style.rotate || '0deg'}`;
}

/* thrown things fly with gravity, bounce off walls/floor, land on tables, and slide to a stop */
function fling3D(o) {
  const { h, fs, it, rm, isPet, hw, zMin, height, pp } = o, zMax = o.zMax ?? D3 - 4;
  let { x, y, z } = o, [vx, vy, vz] = o.v;
  const G = 1400, wallE = .5, floorE = .4, fric = 700;
  let spin = 0, maxHit = 0, bounces = 0;
  fs.flying = true;
  let last = performance.now(); const t0 = last;
  const groundAt = (px, pz, py) => {
    if (isPet || ITEMS[it.key].place !== 'surface') return 0;
    const top = supportAt(rm, px, pz, it);
    return py >= top - 4 ? top : 0; // only land on a table if coming down onto it
  };
  const step = now => {
    if (!fs.flying) { h.end(); return; }
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    vy -= G * dt; x += vx * dt; y += vy * dt; z += vz * dt;
    if (x < hw) { x = hw; maxHit = Math.max(maxHit, Math.abs(vx)); vx = Math.abs(vx) * wallE; }
    if (x > W3 - hw) { x = W3 - hw; maxHit = Math.max(maxHit, Math.abs(vx)); vx = -Math.abs(vx) * wallE; }
    if (z < zMin) { z = zMin; maxHit = Math.max(maxHit, Math.abs(vz)); vz = Math.abs(vz) * wallE; }
    if (z > zMax) { z = zMax; maxHit = Math.max(maxHit, Math.abs(vz)); vz = -Math.abs(vz) * wallE; }
    if (y + height > H3 + 120) { y = H3 + 120 - height; vy = -Math.abs(vy) * .3; }
    const g = groundAt(x, z, y - vy * dt);
    let onGround = false;
    if (y <= g) {
      y = g;
      if (vy < -130) { maxHit = Math.max(maxHit, -vy); vy = -vy * floorE; bounces++; if (isPet) h.boing(); }
      else { vy = 0; onGround = true; }
    }
    if (onGround) {
      const sp = Math.hypot(vx, vz), dec = Math.min(sp, fric * dt);
      if (sp > 0) { vx -= vx / sp * dec; vz -= vz / sp * dec; }
      spin *= .75;
    } else spin += vx * dt * (isPet ? .8 : .45);
    fs.at = { x, y, z };
    h.draw(x, y, z, false);
    h.spin(onGround && Math.abs(spin) < 3 ? 0 : spin);
    if ((onGround && Math.hypot(vx, vz) < 4) || now - t0 > 6000) {
      fs.flying = false;
      const gy = groundAt(x, z, y + 1);
      h.draw(x, gy, z, false); h.end();
      if (isPet) {
        pp.x = Math.round(x); pp.z = Math.round(z); petDraggedAt = Date.now(); save();
        petSay(maxHit > 900 ? pick(['Oof! 😵', 'Ow, my tail!', 'Again? …maybe gentler.', '*dizzy*']) : bounces > 1 ? pick(['Boing boing!', 'Wheee! 🎢', 'Again! Again!']) : pick(['Wheee!', 'I can fly! 🕊️', 'Whoa!', 'Ha! Nice throw.']), 2500);
      } else { it.x = Math.round(x); it.z = Math.round(z); it.lift = gy; save(); render(); }
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function goToRoom(id) {
  const from = curRoom(), to = state.home.rooms.find(r => r.id === id);
  if (!to || to === from) return;
  state.home.cur = id; selItem = null; save();
  // the pet comes along and walks in through the doorway you used
  const dx = to.gx - from.gx, dz = to.gz - from.gz;
  if (Math.abs(dx) + Math.abs(dz) === 1) state.home.petPos[id] = { x: dx ? (dx > 0 ? 60 : W3 - 60) : W3 / 2, z: dz ? (dz > 0 ? 60 : D3 - 40) : D3 / 2, flip: dx < 0 };
  FRIEND_POS.clear();
  if (typeof T3 !== 'undefined') T3.slide = { x: dx * (W3 + WALL_T), z: dz * (D3 + WALL_T), t0: performance.now() };
  render();
}
function startWander() {
  clearInterval(wanderTimer);
  const step = () => {
    const els = document.querySelectorAll('.room .r-pet');
    if (!els.length) return clearInterval(wanderTimer);
    // friends wander on their own, staying near the pet
    if (state.pet.wander && state.home.friends?.length && !document.querySelector('.room.dragging')) {
      const room = curRoom(), pp = state.home.petPos[room.id] || { x: W3 / 2, z: D3 * .7 };
      state.home.friends.forEach((f, i) => {
        if (Math.random() < .4) return;
        const fp = friendPos(f, i), bx = friendBox(f);
        for (let k = 0; k < 20; k++) {
          const x = clamp((Math.random() < .5 ? pp.x : fp.x) + (Math.random() - .5) * 240, bx.w * .3, W3 - bx.w * .3);
          const z = clamp(fp.z + (Math.random() - .5) * 140, 40, D3 - 18);
          const blocked = room.items.some(it => { const d = ITEMS[it.key]; if (!d || d.place !== 'floor' || it.key === 'petbed') return false; const ft = footprint(it); return Math.abs(x - it.x) < ft.hx + 12 && Math.abs(z - ft.cz) < ft.hz + 14; });
          if (!blocked) { fp.flip = x < fp.x; fp.x = Math.round(x); fp.z = Math.round(z); break; }
        }
      });
    }
    if (!state.pet.wander || stageIndex() === 0 || ['sleepy', 'working'].includes(petMood()) || Date.now() - petDraggedAt < 90000 || document.querySelector('.room.dragging') || [...flyState.values()].some(f => f.flying)) return;
    const room = curRoom(), pp = state.home.petPos[room.id] || (state.home.petPos[room.id] = { x: W3 / 2, z: D3 * .7 });
    const pb = petBox();
    // pick a spot that isn't inside a piece of furniture
    const inside = (x, z) => room.items.some(it => { const d = ITEMS[it.key]; if (!d || d.place !== 'floor' || ['petbed'].includes(it.key)) return false; const f = footprint(it); return Math.abs(x - it.x) < f.hx + 12 && Math.abs(z - f.cz) < f.hz + 14; });
    let x, z;
    for (let i = 0; i < 25; i++) {
      x = clamp(pp.x + (Math.random() - .5) * 220, pb.w * .3, W3 - pb.w * .3);
      z = clamp(pp.z + (Math.random() - .5) * 140, 40, D3 - 18);
      if (!inside(x, z)) break;
    }
    if (inside(x, z)) return;
    const flip = x < pp.x;
    pp.x = Math.round(x); pp.z = Math.round(z); pp.flip = flip; // not saved: wandering is just for show
    if (document.querySelector('.dio-room[data-gl]')) return; // the 3D layer walks it there smoothly
    els.forEach(el => { el.classList.toggle('flip', flip); el.style.cssText = standCSS(x, 0, z, pb.w, pb.h, pb.base) + `;z-index:${1002 + Math.round(z * 4)}`; });
  };
  wanderTimer = setInterval(step, 5000);
}

/* ---------- turning the room ---------- */
function orbitDrag(e) {
  const roomEl = e.currentTarget, v = state.home.view || (state.home.view = { ...VIEW0 });
  const x0 = e.clientX, y0 = e.clientY, yaw0 = v.yaw, tilt0 = v.tilt;
  let moved = false;
  roomEl.setPointerCapture(e.pointerId); roomEl.classList.add('orbiting');
  const move = ev => {
    const dx = ev.clientX - x0, dy = ev.clientY - y0;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    v.yaw = yaw0 - dx * .009; v.tilt = clamp(tilt0 + dy * .006, .12, 1.1);
    if (typeof T3 !== 'undefined') T3.snap = true; // follow the finger directly
  };
  const up = () => {
    roomEl.removeEventListener('pointermove', move); roomEl.removeEventListener('pointerup', up); roomEl.removeEventListener('pointercancel', up);
    roomEl.classList.remove('orbiting');
    if (moved) save(); else if (selItem) { selItem = null; render(); }
  };
  roomEl.addEventListener('pointermove', move); roomEl.addEventListener('pointerup', up); roomEl.addEventListener('pointercancel', up);
}
function turnRoom(kind, dir) {
  const v = state.home.view || (state.home.view = { ...VIEW0 });
  if (kind === 'rot') v.yaw = Math.round((v.yaw + dir * Math.PI / 4) / (Math.PI / 4)) * (Math.PI / 4) + (Math.abs(dir) ? 0 : 0);
  if (kind === 'tilt') v.tilt = v.tilt < .55 ? .85 : v.tilt < .95 ? .2 : .4;
  if (kind === 'reset') Object.assign(v, VIEW0);
  save();
}
