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
  // show a grab hand over things you can pick up, and outline the piece you'd grab
  if (gl) {
    roomEl.addEventListener('pointermove', e => {
      if (e.buttons) return;
      const p = t3Pick(e.clientX, e.clientY);
      roomEl.style.cursor = !p ? '' : p.room || p.friend ? 'pointer' : 'grab';
      t3Hover(p && p.id && p.id !== selItem ? p.id : null);
    });
    roomEl.addEventListener('pointerleave', () => t3Hover(null));
  }
  roomEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    let pick = gl ? t3Pick(e.clientX, e.clientY) : null, el = null;
    // a doorway or another room: walk over there. A friend: say hi.
    if (pick && pick.room) { e.preventDefault(); return goToRoom(pick.room); }
    if (pick && pick.friend) { e.preventDefault(); const f = state.home.friends.find(x => x.id === pick.friend); if (f) { t3FriendBoing(f.id); friendSay(f); } return; }
    if (!pick && !gl) { el = e.target.closest('.it, .r-pet'); if (el) pick = el.hasAttribute('data-pet') ? { isPet: true } : { id: el.dataset.item }; }
    if (!pick) { if (gl) return orbitDrag(e); if (selItem) { selItem = null; render(); } return; }
    e.preventDefault();
    if (gl) t3Hover(null);
    const isPet = !!pick.isPet, rm = curRoom();
    const it = isPet ? null : rm.items.find(i => i.id === pick.id); if (!isPet && !it) return;
    const def = it && ITEMS[it.key], place = isPet ? 'pet' : def.place;
    const pp = state.home.petPos[rm.id] || (state.home.petPos[rm.id] = { x: W3 / 2, z: D3 * .7 });
    const key = isPet ? 'pet' : it.id, fs = flyState.get(key) || {}; flyState.set(key, fs);
    const caught = fs.flying && fs.at; fs.flying = false;
    const h = gl ? t3Handle(pick) : domHandle(el, it);
    const pos = caught ? { ...fs.at } : isPet ? { x: (gl && T3.petCur ? T3.petCur.x : pp.x), y: (gl && T3.petCur ? T3.petCur.y : pp.y || 0), z: (gl && T3.petCur ? T3.petCur.z : pp.z) } : { x: it.x, y: def.place === 'wall' ? it.wy || 0 : it.lift || 0, z: it.z };
    const pb = isPet ? petBox() : null;
    // how far from the walls it has to stay (z is the front edge for furniture); worked out again when you turn it
    let fp, hw, zMin, zMax;
    const limits = () => {
      fp = isPet ? null : footprint(it);
      hw = isPet ? pb.w * .28 : place === 'wall' ? def.w / 2 : fp.hx - 2;
      zMin = isPet ? 18 : place === 'floor' ? fp.hz * 2 + 2 : 8;
      zMax = isPet ? D3 - 18 : place === 'floor' ? D3 - 2 : D3 - 8;
    };
    limits();
    let wallSide = it && it.wall || 'back';
    // small things sitting on a table ride along when you move the table
    const riders = gl && place === 'floor' && TOPS[it.key] ? rm.items.filter(s => s !== it && ITEMS[s.key]?.place === 'surface' && s.lift > 0 && tableUnder(rm, s) === it).map(s => ({ s, dx: s.x - it.x, dz: s.z - it.z, h: t3Handle({ id: s.id }) })) : [];
    // a quick flick throws it; furniture needs a hard flick, so an ordinary drag never sends the sofa flying
    const throwable = isPet || (['floor', 'rug', 'surface'].includes(def.place) && !riders.length);
    const throwSpeed = isPet ? 150 : place === 'surface' ? 320 : 900;
    const wp = place === 'wall' ? WALL_DEF[(gl && it.wall) || 'back'].at(pos.x) : null;
    const s0 = toStage(e.clientX, e.clientY), b0 = wp ? proj(wp[0], pos.y, wp[1]) : proj(pos.x, pos.y, pos.z);
    const off = [s0[0] - b0.u, s0[1] - b0.v];
    let moved = false, turned = false, cur = { ...pos };
    const samples = [];
    // would it overlap other furniture if it landed here?
    const fits = p => {
      if (place !== 'floor') return true;
      const a = footprint({ ...it, x: p.x, z: p.z });
      return !rm.items.some(s => {
        if (s === it || ITEMS[s.key]?.place !== 'floor') return false;
        const b = footprint(s);
        return Math.abs(p.x - s.x) < a.hx + b.hx - 3 && Math.abs(a.cz - b.cz) < a.hz + b.hz - 3;
      });
    };
    const show = (p, held) => {
      h.draw(p.x, p.y, p.z, held, wallSide);
      for (const r of riders) r.h.draw(p.x + r.dx, r.s.lift + p.y, p.z + r.dz, held);
      if (gl && !isPet && held && place !== 'wall' && place !== 'ceiling') t3DropMark(it, p.x, place === 'surface' && p.y > 2 ? supportAt(rm, p.x, p.z, it) : 0, p.z, fits(p));
    };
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
      cur = p; show(p, true);
      samples.push({ t: performance.now(), ...p });
      while (samples.length > 2 && samples[0].t < samples[samples.length - 1].t - 90) samples.shift();
    };
    // turn it a quarter while you carry it: R (Shift+R the other way), the mouse wheel, or a right-click
    const canTurn = gl && !isPet && place !== 'wall';
    const turnHeld = dir => {
      it.rot = (((it.rot || 0) + dir) % 4 + 4) % 4; turned = true; h.turn && h.turn();
      limits(); cur = { ...cur, x: clamp(cur.x, hw, W3 - hw), z: place === 'ceiling' ? cur.z : clamp(cur.z, zMin, zMax) };
      riders.forEach(r => { [r.dx, r.dz] = dir > 0 ? [r.dz, -r.dx] : [-r.dz, r.dx]; });
      show(cur, true);
    };
    const onKey = ev => { if (ev.key === 'r' || ev.key === 'R') { ev.preventDefault(); turnHeld(ev.shiftKey ? -1 : 1); } };
    const onWheel = ev => { ev.preventDefault(); turnHeld(ev.deltaY > 0 ? 1 : -1); };
    const onMenu = ev => { ev.preventDefault(); turnHeld(1); };
    const up = () => {
      roomEl.removeEventListener('pointermove', move); roomEl.removeEventListener('pointerup', up); roomEl.removeEventListener('pointercancel', up);
      document.removeEventListener('keydown', onKey); roomEl.removeEventListener('wheel', onWheel); roomEl.removeEventListener('contextmenu', onMenu);
      roomEl.classList.remove('dragging'); if (el) el.classList.remove('dragging-it');
      if (gl) t3DropMark(null);
      let v = [0, 0, 0];
      if (samples.length > 1 && performance.now() - samples[samples.length - 1].t < 70) {
        const a = samples[0], b = samples[samples.length - 1], dt = Math.max(16, b.t - a.t) / 1000;
        v = [(b.x - a.x) / dt, (b.y - a.y) / dt, (b.z - a.z) / dt];
        const sp = Math.hypot(...v); if (sp > 2400) v = v.map(c => c * 2400 / sp);
      }
      const speed = Math.hypot(...v);
      const base = place === 'surface' ? supportAt(rm, cur.x, cur.z, it) : 0;
      const inAir = cur.y > base + 2;
      if (moved && throwable && (speed > throwSpeed || inAir)) {
        if (cur.y < 2 && speed > throwSpeed) v[1] = Math.min(650, speed * .38); // flicked along the floor → toss it in an arc
        return fling3D({ h, fs, it, rm, isPet, x: cur.x, y: cur.y, z: cur.z, v, hw, zMin, zMax, height: isPet ? pb.h * pb.base : def.h, pp });
      }
      h.end();
      if (isPet) {
        if (moved) {
          // dropped over the bed, the sofa, a table…? then it stays up there
          const top = perchAt(rm, cur.x, cur.z);
          pp.x = Math.round(cur.x); pp.z = Math.round(cur.z); pp.y = top ? top.y : 0; pp.on = top ? top.on : null;
          petDraggedAt = Date.now(); save();
        }
        else petPoke(gl ? T3.ghost : el);
        return;
      }
      delete it.tip; // picking up something that was knocked over stands it back up
      if (moved) {
        it.x = Math.round(cur.x);
        if (place === 'wall') { it.wy = Math.round(cur.y); it.wall = wallSide; }
        else { it.z = Math.round(cur.z); if (place === 'surface') it.lift = base; }
        for (const r of riders) { r.s.x = Math.round(it.x + r.dx); r.s.z = Math.round(it.z + r.dz); }
        save(); selItem = it.id; render();
      } else if (turned) { save(); selItem = it.id; render(); }
      else { selItem = selItem === it.id ? null : it.id; render(); }
    };
    roomEl.addEventListener('pointermove', move); roomEl.addEventListener('pointerup', up); roomEl.addEventListener('pointercancel', up);
    if (canTurn) { document.addEventListener('keydown', onKey); roomEl.addEventListener('wheel', onWheel, { passive: false }); roomEl.addEventListener('contextmenu', onMenu); }
  });
}
// with something picked: R turns it, F flips it, arrow keys nudge it (Shift = bigger steps), Delete puts it away, Esc lets go
document.addEventListener('keydown', e => {
  if (!selItem || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select') || document.querySelector('.modal') || !document.querySelector('.room.interactive') || document.querySelector('.room.dragging')) return;
  const rm = curRoom(), it = rm.items.find(i => i.id === selItem); if (!it) return;
  const def = ITEMS[it.key], k = e.key;
  if (k === 'r' || k === 'R') { if (def.place !== 'wall') { it.rot = (((it.rot || 0) + (e.shiftKey ? 3 : 1)) % 4); save(); render(); } }
  else if (k === 'f' || k === 'F') handleAct('it-flip');
  else if (k === 'Delete' || k === 'Backspace') handleAct('it-store');
  else if (k === 'Escape') { selItem = null; render(); }
  else if (k.startsWith('Arrow')) {
    // arrows move it the way you're looking: up = away from you, left = to your left
    const n = e.shiftKey ? 20 : 5, yaw = (state.home.view || VIEW0).yaw || 0;
    const fwd = [Math.sin(yaw), Math.cos(yaw)], right = [Math.cos(yaw), -Math.sin(yaw)];
    const [a, b] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k] || [0, 0];
    let dx = a * right[0] + b * fwd[0], dz = a * right[1] + b * fwd[1];
    if (Math.abs(dx) > Math.abs(dz)) { dx = Math.sign(dx); dz = 0; } else { dz = Math.sign(dz); dx = 0; }
    if (def.place === 'wall') { it.x += a * n; it.wy = clamp((it.wy || 0) - b * n, 0, H3 - def.h - 8); it.x = clamp(it.x, def.w / 2, WALL_DEF[it.wall || 'back'].len - def.w / 2); }
    else {
      const f = footprint(it);
      it.x = clamp(it.x + dx * n, f.hx - 2, W3 - f.hx + 2);
      it.z = clamp(it.z + dz * n, def.place === 'floor' ? f.hz * 2 + 2 : 8, def.place === 'floor' ? D3 - 2 : D3 - 8);
      if (def.place === 'surface') { it.lift = supportAt(rm, it.x, it.z, it); delete it.tip; }
    }
    save(); render();
  } else return;
  e.preventDefault();
});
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
    if (isPet) { const t = perchAt(rm, px, pz); return t && py >= t.y - 4 ? t.y : 0; } // a thrown pet can land on the bed
    if (ITEMS[it.key].place !== 'surface') return 0;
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
        const top = gy > 0 ? perchAt(rm, x, z) : null;
        pp.x = Math.round(x); pp.z = Math.round(z); pp.y = gy; pp.on = top ? top.on : null; petDraggedAt = Date.now(); save();
        petSay(maxHit > 900 ? pick(['Oof! 😵', 'Ow, my tail!', 'Again? …maybe gentler.', '*dizzy*']) : bounces > 1 ? pick(['Boing boing!', 'Wheee! 🎢', 'Again! Again!']) : pick(['Wheee!', 'I can fly! 🕊️', 'Whoa!', 'Ha! Nice throw.']), 2500);
      } else {
        it.x = Math.round(x); it.z = Math.round(z); it.lift = gy;
        if (o.tip && gy === 0 && maxHit > 300) it.tip = o.tip; else delete it.tip; // knocked off a table: it lands on its side
        if (o.tip) { // don't leave it buried in the sofa: slide it out in front of whatever it landed in
          const d = depthOf(it);
          for (const s of rm.items) {
            if (s === it || ITEMS[s.key]?.place !== 'floor') continue;
            const f = footprint(s);
            if (Math.abs(it.x - s.x) < f.hx + 8 && Math.abs(it.z - d / 2 - f.cz) < f.hz + d / 2) it.z = Math.round(Math.min(D3 - 8, f.cz + f.hz + d + 4));
          }
        }
        save(); render();
      }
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
  setPose(null);
  // the pet comes along and walks in through the doorway you used
  const dx = to.gx - from.gx, dz = to.gz - from.gz;
  if (Math.abs(dx) + Math.abs(dz) === 1) state.home.petPos[id] = { x: dx ? (dx > 0 ? 60 : W3 - 60) : W3 / 2, z: dz ? (dz > 0 ? 60 : D3 - 40) : D3 / 2, flip: dx < 0 };
  FRIEND_POS.clear();
  if (typeof T3 !== 'undefined') T3.slide = { x: dx * (W3 + WALL_T), z: dz * (D3 + WALL_T), t0: performance.now() };
  render();
}
/* ---------- pets climbing, napping, visiting and causing mischief ----------
   A trip is a list of legs: walk (along the floor or along a top), hop (an arc up or down), wait, or act (run something). */
// the highest thing you could stand on at (x, z): { y, on: item id } or null
function perchAt(room, x, z) {
  let best = null;
  for (const s of room.items) {
    if (!TOPS[s.key] || ITEMS[s.key]?.place !== 'floor') continue;
    const f = footprint(s);
    if (Math.abs(x - s.x) <= f.hx - 4 && Math.abs(z - f.cz) <= f.hz - 2 && (!best || TOPS[s.key] > best.y)) best = { y: TOPS[s.key], on: s.id };
  }
  return best;
}
// a spot on top of a piece of furniture (seats: toward the front, where you sit)
function spotOn(s, nearX, nearZ) {
  const f = footprint(s), seat = ['sofa', 'armchair'].includes(s.key);
  const x = clamp(nearX ?? s.x + (Math.random() - .5) * f.hx, s.x - f.hx + 18, s.x + f.hx - 18);
  const z = clamp(nearZ ?? f.cz + f.hz * (seat ? .35 : (Math.random() - .5) * .5), f.cz - f.hz + 10, f.cz + f.hz - 8);
  return { x: Math.round(x), z: Math.round(z), y: TOPS[s.key], on: s.id };
}
// where to stand on the floor to jump up onto (or land after jumping off) a piece of furniture
function frontOf(s, x) {
  const f = footprint(s), zf = f.cz + f.hz + 24;
  if (zf < D3 - 16) return { x: clamp(x, s.x - f.hx + 10, s.x + f.hx - 10), z: zf };
  return { x: clamp(s.x + (x < s.x ? -1 : 1) * (f.hx + 26), 30, W3 - 30), z: clamp(f.cz, 30, D3 - 18) };
}
function planTrip(room, cur, dest) {
  const path = [], here = cur.y > 2 ? perchAt(room, cur.x, cur.z) : null;
  if (here && dest.on === here.on) return [{ mode: 'walk', x: dest.x, z: dest.z }]; // stroll along the same top
  if (cur.y > 2) {
    const s = here && room.items.find(i => i.id === here.on), down = s ? frontOf(s, cur.x) : { x: cur.x, z: Math.min(D3 - 18, cur.z + 30) };
    path.push({ mode: 'hop', x: down.x, z: down.z, y: 0 });
  }
  const top = dest.on && room.items.find(i => i.id === dest.on);
  if (top && dest.y > 2) { const ap = frontOf(top, dest.x); path.push({ mode: 'walk', x: ap.x, z: ap.z }, { mode: 'hop', x: dest.x, z: dest.z, y: dest.y }); }
  else path.push({ mode: 'walk', x: dest.x, z: dest.z });
  return path;
}
// the table a small thing is standing on
function tableUnder(room, s) {
  const cz = s.z - depthOf(s) / 2;
  return room.items.find(t => t !== s && TOPS[t.key] === s.lift && ITEMS[t.key]?.place === 'floor' && (() => { const f = footprint(t); return Math.abs(s.x - t.x) <= f.hx + 2 && Math.abs(cz - f.cz) <= f.hz + 4; })());
}
const PERCH_SAY = { bed: ['So comfy… 😌', 'Your bed is the best bed.', '*kneads the blanket*'], petbed: ['My bed! 💤', '*curls up*', 'Nap o’clock.'], sofa: ['Couch time. 🛋️', 'Save me a seat!'], armchair: ['This chair is mine now.'], desk: ['Helping! ⌨️', 'Is this where you work?'], diningtable: ['Is it dinner yet?'], coffeetable: ['I’m not supposed to be up here, am I?'], piano: ['🎵 plink… plonk…'], dresser: ['Great view from up here!'], bathtub: ['No water, please!'], counter: ['Anything tasty up here?'], labbench: ['Science! 🧪'], aquarium: ['…hello, fishies.'] };
const VISIT_SAY = { aquarium: ['Fishies! 🐟 Can I have one?', '*stares at the fish*'], fireplace: ['Ahh, toasty. 🔥'], tv: ['What are we watching?'], arcade: ['High score time! 👾'], bookshelf: ['So many books. I read the pictures.'], fridge: ['Is there cheese in there?'], xmastree: ['Ooh, shiny! ✨'], globe: ['Where should we go?'], telescope: ['I see a star! ⭐'], recordplayer: ['Play my song! 🎶'], discoball: ['*dance dance* 🪩'], monstera: ['Mmm, leaves.'], figtree: ['Can I climb this?'], speaker: ['Turn it up!'], vacuum: ['The monster sleeps…'] };
const climbMax = () => ['cat', 'fox', 'dragon'].includes(petLook().species) ? 130 : 95;
let petBusyUntil = 0;
// knock a small thing off its table: it flies off the edge, falls and ends up on its side
function knockOff(s) {
  const rm = curRoom(); if (!rm.items.includes(s) || typeof T3 === 'undefined') return;
  const fs = flyState.get(s.id) || {}; flyState.set(s.id, fs);
  const dir = T3.petCur && T3.petCur.x < s.x ? 1 : -1, fp = footprint(s);
  T3.boingAt = performance.now();
  fling3D({ h: t3Handle({ id: s.id }), fs, it: s, rm, isPet: false, x: s.x, y: s.lift || 0, z: s.z, v: [dir * 90, 150, 170], hw: fp.hx - 2, zMin: 8, zMax: D3 - 8, height: ITEMS[s.key].h, tip: dir });
  // said once it has landed (the room redraws then)
  setTimeout(() => petSay(pick(['Oops! 😼', 'It was like that when I got here.', '*innocent face*', 'Gravity still works!', 'Hehehe.']), 3200), 1700);
}
// how the pet is sitting ('curl' = curled up asleep, 'read' = reading) and what it holds ('carry' = a book in
// its mouth, 'open' = a book open in front of it)
function setPose(pose, prop) {
  if (typeof T3 === 'undefined') return;
  T3.petPose = pose || null; T3.petProp = prop || null;
  if (T3.renderer) t3PetLook();
}
// switch a lamp or candle on or off; the room redraws its light
function toggleLight(s, on) {
  const rm = curRoom(); if (!rm.items.includes(s)) return;
  if (on) delete s.off; else s.off = true;
  save(); if (typeof t3Sync === 'function') t3Sync();
}
const COMFY = ['petbed', 'bed', 'sofa', 'armchair', 'beanbag'];
const READ_SAY = ['📖 *reading*', 'Shh, it’s the good part.', 'This one has a dog in it! 🐕', '*turns a page with a paw*', 'Hmm… I don’t know this word.'];
// choose what the pet does next (3D view only)
function petActivity(room, pp) {
  if ((T3.petPath && T3.petPath.length) || Date.now() < petBusyUntil || !T3.petCur) return;
  const cur = { ...T3.petCur }, mood = petMood(), max = climbMax();
  const say = lines => lines && { mode: 'act', fn: () => petSay(pick(lines), 3000) };
  const act = fn => ({ mode: 'act', fn }), wait = ms => ({ mode: 'wait', ms });
  let dest = null, after = [], busy = 0, trip = null;
  // where to stand to reach something: beside it on the floor, or on the table it sits on
  const reach = s => {
    if (ITEMS[s.key].place === 'floor') { const f = frontOf(s, s.x + (cur.x < s.x ? -20 : 20)); return { x: Math.round(f.x), z: Math.round(f.z), y: 0 }; }
    const t = tableUnder(room, s); if (!t || TOPS[t.key] > max) return null;
    return spotOn(t, s.x + (s.x > t.x ? -26 : 26), s.z - depthOf(s) / 2);
  };
  if (mood === 'sleepy') { // bedtime: off to its own bed (or yours), where it curls up
    const bed = room.items.find(i => i.key === 'petbed') || room.items.find(i => i.key === 'bed');
    if (!bed) return;
    if (pp.on === bed.id) { if (T3.petPose !== 'curl' && !(T3.petPath && T3.petPath.length)) setPose('curl'); return; }
    dest = spotOn(bed, bed.x, footprint(bed).cz); after = [act(() => setPose('curl')), say(['Bedtime… 💤', 'Goodnight! 🌙'])]; busy = 10 * 60000;
  } else {
    const r = Math.random(), night = timeOfDay() !== 'day';
    const tops = room.items.filter(s => TOPS[s.key] && ITEMS[s.key]?.place === 'floor' && TOPS[s.key] <= max && footprint(s).hx > 20);
    const comfy = tops.filter(s => COMFY.includes(s.key));
    const knockables = state.pet.mischief === false ? [] : room.items.filter(s => ITEMS[s.key]?.place === 'surface' && ITEMS[s.key].w <= 60 && (s.lift || 0) > 0 && s.lift <= max && !s.tip && tableUnder(room, s));
    const sights = room.items.filter(s => VISIT_SAY[s.key]);
    // lamps it can reach; at night it would rather switch one on, in the day it likes clicking them off
    const lamps = room.items.filter(s => MODELS[s.key]?.light && !s.tip && reach(s)).sort((a, b) => (night ? !!b.off - !!a.off : !!a.off - !!b.off));
    const shelf = room.items.find(s => s.key === 'bookshelf'), fire = room.items.find(s => s.key === 'fireplace');
    if (r < .12 && knockables.length) {
      const s = pick(knockables), t = tableUnder(room, s), side = s.x > t.x ? -1 : 1;
      dest = spotOn(t, s.x + side * 30, s.z - depthOf(s) / 2);
      after = [wait(900), act(() => knockOff(s)), wait(1800)]; busy = 12000;
    } else if (r < .24 && lamps.length) {
      const s = Math.random() < .7 ? lamps[0] : pick(lamps), on = !!s.off;
      dest = reach(s);
      after = [wait(700), act(() => { T3.boingAt = performance.now(); toggleLight(s, on); }),
        say(on ? (s.key === 'candle' ? ['Ooh, a little fire. 🕯️'] : ['Let there be light! 💡', '*click* Much better.', 'Now I can see!']) : (s.key === 'candle' ? ['*blows it out* 🌬️', 'Pfff! Out it goes.'] : ['*click* Lights out! 🌙', 'Saving power. ⚡', 'Hehe. *click*'])), wait(1500)];
      busy = 9000;
    } else if (r < .36 && shelf) {
      // pull a book off the shelf, take it somewhere comfy, read it, then put it back
      const at = reach(shelf), seat = comfy.length ? pick(comfy) : null;
      const spot = seat ? spotOn(seat) : (() => { const f = floorSpot(room, at, petBox()); return f ? { ...f, y: 0 } : { ...at }; })();
      const back = { ...at };
      trip = [...planTrip(room, cur, at),
        wait(500), act(() => { T3.boingAt = performance.now(); setPose(null, 'carry'); petSay(pick(['Ooh, this one. 📕', 'Story time!', '*pulls a book out*']), 2500); }), wait(600),
        ...planTrip(room, at, spot),
        act(() => { setPose('read', 'open'); petSay(pick(READ_SAY), 3500); }), wait(9000),
        act(() => petSay(pick(READ_SAY), 3500)), wait(9000),
        act(() => setPose(null, 'carry')), ...planTrip(room, spot, back),
        wait(400), act(() => { setPose(null); T3.boingAt = performance.now(); petSay(pick(['All done. Great book! 📚', 'Back on the shelf.', 'I give it four paws. 🐾']), 2800); })];
      dest = back; busy = 40000;
    } else if (r < .5 && (fire || comfy.length)) {
      // curl up for a nap: by the fire, in its bed, or on the bed or sofa
      if (fire && (night || Math.random() < .5 || !comfy.length)) {
        const f = footprint(fire);
        dest = { x: Math.round(clamp(fire.x + (Math.random() - .5) * f.hx, 30, W3 - 30)), z: Math.round(clamp(f.cz + f.hz + 20, 30, D3 - 18)), y: 0 };
        after = [act(() => { setPose('curl'); petSay(pick(['Warm and toasty… 🔥', '*curls up by the fire*', 'Perfect napping spot.']), 3000); })];
      } else {
        const s = comfy.find(c => c.key === 'petbed') && Math.random() < .6 ? comfy.find(c => c.key === 'petbed') : pick(comfy);
        dest = s.key === 'petbed' ? spotOn(s, s.x, footprint(s).cz) : spotOn(s);
        after = [act(() => { setPose('curl'); petSay(pick(['*curls up* 💤', 'Just a little nap…', '*purrs*', 'Comfy… 😌']), 3000); })];
      }
      busy = 40000;
    } else if (r < .66 && tops.length) {
      const s = pick(tops); dest = spotOn(s);
      after = [say(PERCH_SAY[s.key])]; busy = s.key === 'petbed' ? 45000 : s.key === 'bed' ? 25000 : 12000;
    } else if (r < .8 && sights.length) {
      const s = pick(sights), f = ITEMS[s.key].place === 'floor' ? frontOf(s, s.x) : { x: s.x, z: Math.min(D3 - 20, s.z + 30) };
      dest = { x: Math.round(clamp(f.x, 30, W3 - 30)), z: Math.round(clamp(f.z, 30, D3 - 18)), y: 0 }; after = [say(VISIT_SAY[s.key])]; busy = 9000;
    } else {
      const sp = floorSpot(room, pp, petBox()); if (!sp) return;
      dest = { ...sp, y: 0 };
    }
  }
  if (!dest) return;
  setPose(null); // gets up from whatever it was doing
  pp.x = dest.x; pp.z = dest.z; pp.y = dest.y || 0; pp.on = dest.on || null; pp.flip = dest.x < cur.x;
  T3.petPath = trip || [...planTrip(room, cur, dest), ...after.filter(Boolean)];
  if (busy) petBusyUntil = Date.now() + busy;
}
// a random free spot on the floor near where the pet is
function floorSpot(room, from, pb) {
  const inside = (x, z) => room.items.some(it => { const d = ITEMS[it.key]; if (!d || d.place !== 'floor' || ['petbed'].includes(it.key)) return false; const f = footprint(it); return Math.abs(x - it.x) < f.hx + 12 && Math.abs(z - f.cz) < f.hz + 14; });
  for (let i = 0; i < 25; i++) {
    const x = clamp(from.x + (Math.random() - .5) * 220, pb.w * .3, W3 - pb.w * .3), z = clamp(from.z + (Math.random() - .5) * 140, 40, D3 - 18);
    if (!inside(x, z)) return { x: Math.round(x), z: Math.round(z) };
  }
  return null;
}
// friends: same idea, but they only hop onto low, comfy things
function friendActivity(room, f, i) {
  const o = T3.friends?.get(f.id); if (!o || !o.cur || (o.path && o.path.length) || Date.now() < (o.busyUntil || 0)) return;
  const fp = friendPos(f, i), tops = room.items.filter(s => TOPS[s.key] && ITEMS[s.key]?.place === 'floor' && TOPS[s.key] <= 60 && footprint(s).hx > 20);
  const pp = state.home.petPos[room.id] || { x: W3 / 2, z: D3 * .7 };
  let dest;
  if (Math.random() < .3 && tops.length) { dest = spotOn(pick(tops)); o.busyUntil = Date.now() + 15000; }
  else { const sp = floorSpot(room, Math.random() < .5 ? pp : fp, friendBox(f)); if (!sp) return; dest = { ...sp, y: 0 }; }
  fp.flip = dest.x < o.cur.x; fp.x = dest.x; fp.z = dest.z; fp.y = dest.y || 0; fp.on = dest.on || null;
  o.path = planTrip(room, o.cur, dest);
}
function startWander() {
  clearInterval(wanderTimer);
  const step = () => {
    const els = document.querySelectorAll('.room .r-pet');
    if (!els.length) return clearInterval(wanderTimer);
    const room = curRoom(), pp = state.home.petPos[room.id] || (state.home.petPos[room.id] = { x: W3 / 2, z: D3 * .7 });
    const gl = !!document.querySelector('.dio-room[data-gl]') && typeof T3 !== 'undefined' && T3.renderer;
    // friends wander, hop onto comfy things and stay near the pet (they only show in 3D)
    if (gl && state.pet.wander && state.home.friends?.length && !document.querySelector('.room.dragging'))
      state.home.friends.forEach((f, i) => { if (Math.random() < .5) friendActivity(room, f, i); });
    if (!state.pet.wander || stageIndex() === 0 || petMood() === 'working' || Date.now() - petDraggedAt < 90000 || document.querySelector('.room.dragging') || [...flyState.values()].some(f => f.flying)) return;
    if (gl) return petActivity(room, pp); // 3D: climbing, napping, visiting, mischief
    if (petMood() === 'sleepy') return;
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
    pp.x = Math.round(x); pp.z = Math.round(z); pp.flip = flip; pp.y = 0; pp.on = null;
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
