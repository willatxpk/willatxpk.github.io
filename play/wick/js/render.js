// Drawing: tile textures, backgrounds, light, and every creature.
"use strict";

const VH = 270;            // view height in world pixels; width follows the window's shape
let VW = 480;
let cv, cx, scale = 2;

const PAL = {
  candleworks: { bg: "#1a1210", bg2: "#120c0a", fog: "rgba(70,40,25,", amb: 0 },
  galleries: { bg: "#17141a", bg2: "#0e0c10", fog: "rgba(110,100,120,", amb: 0 },
  nursery: { bg: "#16171b", bg2: "#0d0e12", fog: "rgba(150,160,170,", amb: 0 },
  rootdark: { bg: "#0d0b0a", bg2: "#060505", fog: "rgba(40,50,30,", amb: 0 },
  wellspring: { bg: "#1c130c", bg2: "#100a06", fog: "rgba(255,170,90,", amb: 0 },
};

// ---------------------------------------------------------------- tile textures
const ATLAS = { c: null, cols: 4 };
const BGTILE = {};
function buildAtlas() {
  const ids = Object.values(T), c = canvas(TS * 4, TS * (Math.max(...ids) + 1)), g = c.getContext("2d");
  const r = mulberry32(5);
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); let R = n >> 16, G = n >> 8 & 255, B = n & 255; R = clamp(R * f, 0, 255) | 0; G = clamp(G * f, 0, 255) | 0; B = clamp(B * f, 0, 255) | 0; return `rgb(${R},${G},${B})`; };
  const speckle = (ox, oy, base, amt, n = 1) => { g.fillStyle = base; g.fillRect(ox, oy, TS, TS); for (let i = 0; i < 40 * n; i++) px(ox + (r() * TS | 0), oy + (r() * TS | 0), shade(base, 1 + (r() - .5) * amt)); };
  const nug = (ox, oy, cols, k, sz = 2) => { for (let i = 0; i < k; i++) { const x = ox + 2 + (r() * (TS - 5) | 0), y = oy + 2 + (r() * (TS - 5) | 0); g.fillStyle = cols[i % cols.length]; g.fillRect(x, y, sz, sz); px(x, y, "rgba(255,255,255,.35)"); } };
  for (const id of ids) for (let v = 0; v < 4; v++) {
    const ox = v * TS, oy = id * TS;
    switch (id) {
      case T.DIRT: speckle(ox, oy, "#3b2d25", .5, 2); break;
      case T.SALT: speckle(ox, oy, "#7b706e", .35, 2); for (let i = 0; i < 3; i++) { g.strokeStyle = "rgba(220,210,210,.18)"; g.beginPath(); const x = ox + r() * TS, y = oy + r() * TS; g.moveTo(x, y); g.lineTo(x + 4 - r() * 8, y + 3); g.stroke(); } break;
      case T.HARDSALT: speckle(ox, oy, "#a9a7ad", .2, 1.5); g.strokeStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(ox + 2, oy + 12); g.lineTo(ox + 8, oy + 3); g.lineTo(ox + 14, oy + 10); g.stroke(); g.strokeStyle = "rgba(90,110,140,.5)"; g.beginPath(); g.moveTo(ox + 4, oy + 14); g.lineTo(ox + 11, oy + 7); g.stroke(); break;
      case T.BONEWAX: speckle(ox, oy, "#b8a77e", .2); g.fillStyle = "rgba(90,70,40,.35)"; for (let i = 0; i < 3; i++) g.fillRect(ox + 1, oy + 3 + i * 5 + (r() * 2 | 0), TS - 2, 1); g.fillStyle = "#e3d6b0"; g.beginPath(); g.arc(ox + 4 + r() * 8, oy + 4 + r() * 8, 2, 0, 7); g.fill(); break;
      case T.BEDROCK: speckle(ox, oy, "#16131a", .6); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(ox + (r() * 10 | 0), oy + (r() * 10 | 0), 5, 3); break;
      case T.COPPER: speckle(ox, oy, "#3b2d25", .5); nug(ox, oy, ["#b8733a", "#4f9a7c", "#d38b4b"], 5); break;
      case T.GLIMMER: speckle(ox, oy, "#1d1b26", .4); nug(ox, oy, ["#7fe8ff", "#b5f4ff", "#56b8e0"], 6, 2); break;
      case T.TALLOW: speckle(ox, oy, "#8f7a45", .3); for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(240,220,150,.4)"; g.beginPath(); g.arc(ox + r() * TS, oy + r() * TS, 1.5 + r() * 2, 0, 7); g.fill(); } break;
      case T.ROOT: speckle(ox, oy, "#2b1e16", .4); g.strokeStyle = "#4a3324"; g.lineWidth = 2; g.beginPath(); g.moveTo(ox, oy + 4 + r() * 8); g.bezierCurveTo(ox + 5, oy + r() * TS, ox + 11, oy + r() * TS, ox + TS, oy + 4 + r() * 8); g.stroke(); g.lineWidth = 1; break;
      case T.BRICK: g.fillStyle = "#2a1c18"; g.fillRect(ox, oy, TS, TS); for (let row = 0; row < 4; row++) for (let b = -1; b < 2; b++) { const bx = ox + b * 8 + (row % 2) * 4 + (v % 2) * 2, by = oy + row * 4; g.fillStyle = shade("#4a2f27", .8 + r() * .4); g.fillRect(Math.max(ox, bx), by, Math.min(7, ox + TS - Math.max(ox, bx)), 3); } break;
      case T.PLANK: g.clearRect(ox, oy, TS, TS); g.fillStyle = "#4b3523"; g.fillRect(ox, oy, TS, 5); g.fillStyle = "#6b4c30"; g.fillRect(ox, oy, TS, 1); g.fillStyle = "#2a1d12"; g.fillRect(ox + (v * 5) % TS, oy, 1, 5); break;
      case T.WAXSTONE: speckle(ox, oy, "#5e574e", .25); g.fillStyle = "rgba(220,210,190,.12)"; g.fillRect(ox + (r() * 12 | 0), oy, 2, 4 + (r() * 8 | 0)); break;
      case T.DOOR: g.fillStyle = "#1c1b22"; g.fillRect(ox, oy, TS, TS); g.fillStyle = "#3c3a46"; for (let i = 0; i < 4; i++) g.fillRect(ox + 1 + i * 4, oy, 2, TS); g.fillStyle = "#6a6578"; g.fillRect(ox + 2, oy + 7, 2, 2); break;
      case T.SPIKES: g.clearRect(ox, oy, TS, TS); g.fillStyle = "#cfc6c2"; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(ox + i * 4, oy + TS); g.lineTo(ox + i * 4 + 2, oy + 5 + r() * 4); g.lineTo(ox + i * 4 + 4, oy + TS); g.fill(); } break;
      case T.CAP: g.clearRect(ox, oy, TS, TS); g.fillStyle = "#d6cfc0"; g.fillRect(ox + 7, oy + 10, 2, 6); g.fillStyle = "#e9e0f0"; g.beginPath(); g.ellipse(ox + 8, oy + 10, 5, 3, 0, Math.PI, 0); g.fill(); g.fillStyle = "#a6d8ff"; g.fillRect(ox + 5, oy + 9, 1, 1); g.fillRect(ox + 10, oy + 8, 1, 1); break;
      case T.GLAZE: speckle(ox, oy, "#16131a", .5); for (let i = 0; i < 3; i++) { const x = ox + 1 + (r() * 12 | 0), h = 5 + (r() * 10 | 0); g.fillStyle = "rgba(214,196,150,.32)"; g.fillRect(x, oy, 3, h); g.fillStyle = "rgba(255,245,215,.45)"; g.fillRect(x, oy, 1, h - 1); g.beginPath(); g.arc(x + 1.5, oy + h, 1.6, 0, 7); g.fillStyle = "rgba(214,196,150,.4)"; g.fill(); } break;
      case T.PACKED: g.fillStyle = "#2e231c"; g.fillRect(ox, oy, TS, TS); for (let row = 0; row < 2; row++) for (let b = -1; b < 2; b++) { g.fillStyle = shade("#5a4433", .85 + r() * .3); g.fillRect(Math.max(ox, ox + b * 8 + row * 4 + 1), oy + row * 8 + 1, 6, 6); } break;
      default: g.clearRect(ox, oy, TS, TS);
    }
  }
  ATLAS.c = c;
  // background walls behind open space, one per region
  const bgs = { candleworks: "#24181399", galleries: "#1c1820", nursery: "#1b1c21", rootdark: "#110e0c", wellspring: "#24170e" };
  for (const [k, col] of Object.entries(bgs)) {
    const b = canvas(64, 64), q = b.getContext("2d");
    q.fillStyle = PAL[k].bg; q.fillRect(0, 0, 64, 64);
    if (k === "candleworks") { for (let row = 0; row < 16; row++) for (let i = -1; i < 9; i++) { q.fillStyle = shade("#2c1e19", .7 + r() * .5); q.fillRect(i * 8 + (row % 2) * 4, row * 4, 7, 3); } }
    else if (k === "nursery") { for (let i = 0; i < 4; i++) { q.fillStyle = "rgba(200,200,210,.04)"; q.fillRect(i * 16, 0, 1, 64); } for (let i = 0; i < 60; i++) { q.fillStyle = `rgba(160,170,180,${r() * .05})`; q.fillRect(r() * 64, r() * 64, 2, 2); } }
    else for (let i = 0; i < 160; i++) { q.fillStyle = shade(PAL[k].bg.slice(0, 7), .6 + r() * .9); q.fillRect(r() * 64 | 0, r() * 64 | 0, 2, 2); }
    BGTILE[k] = b;
  }
}

// ---------------------------------------------------------------- parallax silhouettes
const PARA = {};
function buildParallax() {
  const r = mulberry32(31);
  const mk = (draw) => { const c = canvas(960, 540), g = c.getContext("2d"); draw(g); return c; };
  PARA.candleworks = mk(g => {
    g.fillStyle = "rgba(0,0,0,.35)";
    for (let i = 0; i < 6; i++) { const x = i * 170 + 30; g.fillRect(x, 120, 14, 420); g.beginPath(); g.ellipse(x + 7, 360, 60, 90, 0, 0, 7); g.fill(); }
    g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 3;
    for (let i = 0; i < 14; i++) { const x = r() * 960; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - .5) * 30, 100 + r() * 200); g.stroke(); }
  });
  PARA.galleries = mk(g => {
    g.fillStyle = "rgba(0,0,0,.3)";
    for (let i = 0; i < 9; i++) { const x = i * 110 + r() * 40, w = 30 + r() * 40; g.beginPath(); g.moveTo(x, 540); g.lineTo(x + w * .3, 0); g.lineTo(x + w * .7, 0); g.lineTo(x + w, 540); g.fill(); }
    g.fillStyle = "rgba(255,255,255,.02)";
    for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(r() * 960, r() * 540); g.lineTo(r() * 960, r() * 540); g.lineTo(r() * 960, r() * 540); g.fill(); }
  });
  PARA.nursery = mk(g => {
    g.fillStyle = "rgba(0,0,0,.35)";
    for (let i = 0; i < 5; i++) { const x = i * 200; g.fillRect(x, 0, 30, 540); g.beginPath(); g.moveTo(x + 30, 80); g.quadraticCurveTo(x + 115, -40, x + 200, 80); g.lineTo(x + 200, 0); g.lineTo(x + 30, 0); g.fill(); }
    for (let i = 0; i < 8; i++) { const x = i * 125 + 40, y = 380 + r() * 40; g.fillRect(x, y, 60, 6); g.fillRect(x, y, 4, 70); g.fillRect(x + 56, y, 4, 70); for (let k = 0; k < 6; k++) g.fillRect(x + 6 + k * 9, y - 30, 2, 30); g.fillRect(x, y - 32, 60, 3); }
  });
  PARA.rootdark = mk(g => {
    g.strokeStyle = "rgba(0,0,0,.5)";
    for (let i = 0; i < 26; i++) { g.lineWidth = 2 + r() * 8; g.beginPath(); let x = r() * 960; g.moveTo(x, 0); for (let y = 0; y < 540; y += 60) { x += (r() - .5) * 60; g.lineTo(x, y); } g.stroke(); }
  });
  PARA.wellspring = mk(g => {
    const grd = g.createRadialGradient(480, 200, 10, 480, 200, 420); grd.addColorStop(0, "rgba(255,170,80,.10)"); grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 960, 540);
    g.strokeStyle = "rgba(255,150,60,.07)"; g.lineWidth = 3;
    for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(480, 200); g.quadraticCurveTo(r() * 960, r() * 540, r() * 960, 540); g.stroke(); }
  });
}

// ---------------------------------------------------------------- light
// One light value per tile, spread with two sweeps (cheap flood fill). Values are "tiles of reach".
let LM = null, LMc = null, LMg = null, LMimg = null;
const LIGHT_PAD = 12;
function computeLight(tx0, ty0, tw, th, sources, ambient) {
  const W = tw + LIGHT_PAD * 2, H = th + LIGHT_PAD * 2, ox = tx0 - LIGHT_PAD, oy = ty0 - LIGHT_PAD;
  if (!LM || LM.w !== W || LM.h !== H) { LM = { w: W, h: H, v: new Float32Array(W * H), cost: new Float32Array(W * H) }; }
  const v = LM.v, cost = LM.cost;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = World.get(ox + x, oy + y), i = y * W + x;
    const d = TILE[t];
    cost[i] = d.solid ? (t === T.PLANK ? 1 : 3.2) : t === T.WATER ? 1.5 : 1;
    v[i] = d.light || ambient;
    if (!d.solid && oy + y < 38 && ox + x < 113) v[i] = Math.max(v[i], ambient); // candleworks interior
  }
  for (const s of sources) {
    const x = Math.floor(s.x / TS) - ox, y = Math.floor(s.y / TS) - oy;
    if (x >= 0 && y >= 0 && x < W && y < H) v[y * W + x] = Math.max(v[y * W + x], s.r);
  }
  const D = 1.414;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, c = cost[i];
      let m = v[i];
      m = Math.max(m, v[i - 1] - c, v[i - W] - c, v[i - W - 1] - c * D, v[i - W + 1] - c * D);
      v[i] = m;
    }
    for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x > 0; x--) {
      const i = y * W + x, c = cost[i];
      let m = v[i];
      m = Math.max(m, v[i + 1] - c, v[i + W] - c, v[i + W + 1] - c * D, v[i + W - 1] - c * D);
      v[i] = m;
    }
  }
  LM.ox = ox; LM.oy = oy;
  return LM;
}
function lightAt(px, py) {
  if (!LM) return 0;
  const x = Math.floor(px / TS) - LM.ox, y = Math.floor(py / TS) - LM.oy;
  if (x < 0 || y < 0 || x >= LM.w || y >= LM.h) return 0;
  return LM.v[y * LM.w + x];
}
function drawDarkness(cam, maxA = 1) {
  const W = LM.w, H = LM.h;
  if (!LMc || LMc.width !== W || LMc.height !== H) { LMc = canvas(W, H); LMg = LMc.getContext("2d"); LMimg = LMg.createImageData(W, H); }
  const d = LMimg.data, v = LM.v;
  for (let i = 0; i < W * H; i++) {
    const l = clamp(v[i] / 5, 0, 1), a = Math.min(maxA, 1 - l * l * (3 - 2 * l));
    d[i * 4] = 2; d[i * 4 + 1] = 1; d[i * 4 + 2] = 4; d[i * 4 + 3] = a * 255;
  }
  LMg.putImageData(LMimg, 0, 0);
  cx.imageSmoothingEnabled = true;
  cx.drawImage(LMc, LM.ox * TS - cam.x, LM.oy * TS - cam.y, W * TS, H * TS);
  cx.imageSmoothingEnabled = false;
}

// ---------------------------------------------------------------- the world
function drawWorld(cam, region, time) {
  const P = PAL[region];
  cx.fillStyle = P.bg2; cx.fillRect(0, 0, VW, VH);
  // background wall pattern
  const pat = cx.createPattern(BGTILE[region], "repeat");
  cx.save(); cx.translate(-Math.round(cam.x * .9) % 64, -Math.round(cam.y * .9) % 64); cx.fillStyle = pat; cx.globalAlpha = .9; cx.fillRect(0, 0, VW + 64, VH + 64); cx.restore();
  // parallax
  const pc = PARA[region];
  if (pc) {
    const k = .35, ox = -((cam.x * k) % 960 + 960) % 960, oy = -((cam.y * k) % 540 + 540) % 540;
    for (let x = ox; x < VW; x += 960) for (let y = oy; y < VH; y += 540) cx.drawImage(pc, x, y);
  }
  const tx0 = Math.floor(cam.x / TS), ty0 = Math.floor(cam.y / TS), tx1 = Math.ceil((cam.x + VW) / TS), ty1 = Math.ceil((cam.y + VH) / TS);
  // windows of the Candleworks show the night outside
  for (const o of World.objs) if (o.type === "window" && o.x >= tx0 - 3 && o.x <= tx1 + 3 && o.y >= ty0 - 6 && o.y <= ty1) {
    const x = o.x * TS - cam.x, y = o.y * TS - cam.y;
    cx.fillStyle = "#0d1426"; cx.fillRect(x - 14, y - 18, 28, 44);
    cx.fillStyle = "rgba(170,190,230,.25)"; cx.beginPath(); cx.arc(x + 6, y - 6, 5, 0, 7); cx.fill();
    cx.fillStyle = "#1a1210"; cx.fillRect(x - 1, y - 18, 2, 44); cx.fillRect(x - 14, y + 2, 28, 2);
    cx.strokeStyle = "#3a2a22"; cx.lineWidth = 3; cx.strokeRect(x - 14, y - 18, 28, 44); cx.lineWidth = 1;
  }
}

function drawTiles(cam, time) {
  const tx0 = Math.floor(cam.x / TS), ty0 = Math.floor(cam.y / TS), tx1 = Math.ceil((cam.x + VW) / TS), ty1 = Math.ceil((cam.y + VH) / TS);
  const A = ATLAS.c;
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const t = World.get(tx, ty);
    if (t === T.AIR || t === T.WATER) continue;
    const sx = Math.round(tx * TS - cam.x), sy = Math.round(ty * TS - cam.y);
    if (t === T.TORCH) { drawTorch(sx + 8, sy + 16, time); continue; }
    const v = ((tx * 7 + ty * 13) ^ (tx * ty)) & 3;
    cx.drawImage(A, v * TS, t * TS, TS, TS, sx, sy, TS, TS);
    if (TILE[t].solid) {
      // crust where open air meets the tile
      const up = World.get(tx, ty - 1), open = u => !TILE[u].solid;
      if (open(up)) { cx.fillStyle = t === T.SALT || t === T.HARDSALT ? "rgba(235,230,235,.55)" : t === T.WAXSTONE || t === T.BONEWAX || t === T.TALLOW ? "rgba(240,230,200,.35)" : "rgba(160,130,100,.3)"; cx.fillRect(sx, sy, TS, 2); }
      cx.fillStyle = "rgba(0,0,0,.35)";
      if (open(World.get(tx - 1, ty))) cx.fillRect(sx, sy, 1, TS);
      if (open(World.get(tx + 1, ty))) cx.fillRect(sx + TS - 1, sy, 1, TS);
      if (open(World.get(tx, ty + 1))) cx.fillRect(sx, sy + TS - 2, TS, 2);
      const dmg = World.dmg.get(ty * WW + tx);
      if (dmg) { const f = dmg / TILE[t].hp; cx.strokeStyle = "rgba(0,0,0,.7)"; cx.beginPath(); cx.moveTo(sx + 3, sy + 3); cx.lineTo(sx + 8, sy + 8); cx.lineTo(sx + 6, sy + 13); if (f > .4) { cx.moveTo(sx + 8, sy + 8); cx.lineTo(sx + 13, sy + 5); } if (f > .7) { cx.moveTo(sx + 8, sy + 8); cx.lineTo(sx + 12, sy + 14); } cx.stroke(); }
    }
    if (t === T.GLIMMER && (tx + ty + Math.floor(time * 2)) % 7 === 0) { cx.fillStyle = "rgba(200,250,255,.5)"; cx.fillRect(sx + 6, sy + 6, 2, 2); }
  }
}
function drawWater(cam, time) {
  const tx0 = Math.floor(cam.x / TS), ty0 = Math.floor(cam.y / TS), tx1 = Math.ceil((cam.x + VW) / TS), ty1 = Math.ceil((cam.y + VH) / TS);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (World.get(tx, ty) !== T.WATER) continue;
    const sx = Math.round(tx * TS - cam.x), sy = Math.round(ty * TS - cam.y);
    cx.fillStyle = "rgba(40,70,80,.55)"; cx.fillRect(sx, sy, TS, TS);
    if (World.get(tx, ty - 1) !== T.WATER) { const w = Math.sin(time * 2 + tx * .7) * 1.2; cx.fillStyle = "rgba(170,210,220,.35)"; cx.fillRect(sx, sy + 1 + w, TS, 1); }
  }
}
function drawTorch(x, y, time) {
  cx.fillStyle = "#4a3523"; cx.fillRect(x - 1, y - 9, 2, 9);
  flame(x, y - 10, 1, time);
}
function flame(x, y, s, time, col = "#ffb347") {
  const f = Math.sin(time * 17 + x) * .5 + Math.sin(time * 23 + y) * .5;
  cx.fillStyle = col; cx.beginPath(); cx.ellipse(x, y - 1 * s, 2 * s, (3.5 + f * .6) * s, 0, 0, 7); cx.fill();
  cx.fillStyle = "#fff3c4"; cx.beginPath(); cx.ellipse(x, y, 1 * s, 1.8 * s, 0, 0, 7); cx.fill();
}
function glow(x, y, r, col, a) {
  const g = cx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col.replace("A", a)); g.addColorStop(1, col.replace("A", 0));
  cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---------------------------------------------------------------- objects
function drawObjects(cam, time, state) {
  for (const o of World.objs) {
    const x = o.x * TS + 8 - cam.x, y = (o.y + 1) * TS - cam.y;
    if (x < -80 || x > VW + 80 || y < -80 || y > VH + 120) continue;
    switch (o.type) {
      case "shrine": {
        cx.fillStyle = "#2b2420"; cx.fillRect(x - 9, y - 6, 18, 6); cx.fillRect(x - 6, y - 20, 12, 14);
        cx.fillStyle = "#3d342d"; cx.beginPath(); cx.moveTo(x - 8, y - 20); cx.lineTo(x, y - 28); cx.lineTo(x + 8, y - 20); cx.fill();
        cx.fillStyle = "#e9dcc0"; for (const dx of [-4, 0, 4]) cx.fillRect(x + dx - 1, y - 16 + Math.abs(dx) / 2, 2, 6);
        for (const dx of [-4, 0, 4]) flame(x + dx, y - 17 + Math.abs(dx) / 2, .7, time);
        break;
      }
      case "memory": if (!state.memories[o.key]) {
        const b = Math.sin(time * 2 + o.x) * 2;
        cx.fillStyle = "rgba(255,236,180,.9)"; cx.beginPath(); cx.moveTo(x, y - 14 + b); cx.lineTo(x + 4, y - 9 + b); cx.lineTo(x, y - 4 + b); cx.lineTo(x - 4, y - 9 + b); cx.fill();
        cx.fillStyle = "#fff"; cx.fillRect(x - 1, y - 10 + b, 2, 2);
      } break;
      case "heart": if (!state.flags["heart_" + o.id]) {
        const b = Math.sin(time * 3) * 1.5;
        cx.fillStyle = "#e8d7b0"; cx.beginPath(); cx.moveTo(x, y - 3 + b); cx.bezierCurveTo(x - 9, y - 10 + b, x - 4, y - 18 + b, x, y - 12 + b); cx.bezierCurveTo(x + 4, y - 18 + b, x + 9, y - 10 + b, x, y - 3 + b); cx.fill();
        cx.fillStyle = "#b03a2e"; cx.fillRect(x - 1, y - 12 + b, 2, 5);
      } break;
      case "ability": if (!state.abilities[o.key] && o.key === "blade") {
        const b = Math.sin(time * 2) * 2;
        cx.fillStyle = "#3a2c20"; cx.fillRect(x - 6, y - 3, 12, 3);
        cx.strokeStyle = "#d8b45e"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x - 8, y - 8 + b); cx.lineTo(x + 8, y - 14 + b); cx.stroke(); cx.lineWidth = 1;
        cx.fillStyle = "#f0d48a"; cx.beginPath(); cx.arc(x + 9, y - 14.5 + b, 2.5, 0, 7); cx.fill();
        cx.fillStyle = "#5a3e28"; cx.fillRect(x - 10, y - 8 + b, 4, 2);
      } else if (!state.abilities[o.key]) {
        const b = Math.sin(time * 2) * 2;
        cx.strokeStyle = "#c0392b"; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(x - 7, y - 6 + b); cx.quadraticCurveTo(x, y - 14 + b, x + 7, y - 6 + b); cx.quadraticCurveTo(x + 9, y - 2 + b, x + 5, y + b); cx.stroke(); cx.lineWidth = 1;
      } break;
      case "whisper": {
        if (state.flags["w_" + o.key] && !o.gives) break;
        if (o.gives && state.abilities[o.gives]) break;
        const vis = !state.candleOn ? .7 : .08, e = Math.sin(time * 1.3 + o.x) > .85 ? 0 : 1;
        cx.fillStyle = `rgba(230,240,255,${vis * e})`; cx.fillRect(x - 4, y - 12, 2, 1); cx.fillRect(x + 2, y - 12, 2, 1);
      } break;
      case "sign": {
        cx.fillStyle = "#3a2c20"; cx.fillRect(x - 1, y - 12, 2, 12); cx.fillStyle = "#5a4430"; cx.fillRect(x - 7, y - 16, 14, 7);
        cx.fillStyle = "rgba(230,210,170,.5)"; cx.fillRect(x - 5, y - 14, 10, 1); cx.fillRect(x - 5, y - 12, 7, 1);
      } break;
      case "bunk": cx.fillStyle = "#2a1d16"; cx.fillRect(x - 20, y - 10, 40, 3); cx.fillRect(x - 20, y - 24, 40, 3); cx.fillRect(x - 20, y - 26, 2, 26); cx.fillRect(x + 18, y - 26, 2, 26); cx.fillStyle = "#5c5047"; cx.fillRect(x - 17, y - 13, 34, 3); cx.fillRect(x - 17, y - 27, 34, 3); break;
      case "hide":
        if (o.kind === "crate") { cx.fillStyle = "#3b2a1c"; cx.fillRect(x - 10, y - 18, 20, 18); cx.strokeStyle = "#5c4230"; cx.strokeRect(x - 9.5, y - 17.5, 19, 17); cx.beginPath(); cx.moveTo(x - 9, y - 17); cx.lineTo(x + 9, y - 1); cx.stroke(); cx.fillStyle = "#120c08"; cx.fillRect(x - 6, y - 3, 12, 3); }
        else { cx.fillStyle = "#2c2a2e"; cx.fillRect(x - 12, y - 12, 24, 3); cx.fillRect(x - 12, y - 12, 2, 12); cx.fillRect(x + 10, y - 12, 2, 12); for (let k = 0; k < 5; k++) cx.fillRect(x - 9 + k * 4, y - 22, 1, 10); cx.fillRect(x - 12, y - 23, 24, 2); cx.fillStyle = "#cfc8bd"; cx.fillRect(x - 10, y - 14, 20, 2); }
        break;
      case "lamp": {
        cx.fillStyle = "#1b1310"; cx.fillRect(x - 1, y - 30, 2, 30); cx.fillRect(x - 5, y - 2, 10, 2);
        cx.fillStyle = "#3a2a1d"; cx.fillRect(x - 4, y - 38, 8, 9);
        cx.fillStyle = "rgba(255,200,110,.85)"; cx.fillRect(x - 3, y - 37, 6, 7);
        break;
      }
      case "vat": {
        cx.fillStyle = "#3a2618"; cx.beginPath(); cx.moveTo(x - 22, y); cx.lineTo(x - 26, y - 34); cx.lineTo(x + 26, y - 34); cx.lineTo(x + 22, y); cx.fill();
        cx.fillStyle = "#7a5a32"; cx.fillRect(x - 27, y - 36, 54, 4); cx.fillStyle = "#d9c79a"; cx.fillRect(x - 24, y - 38, 48, 2);
        cx.fillStyle = "#2a1a10"; cx.fillRect(x - 22, y - 24, 44, 2); cx.fillRect(x - 21, y - 12, 42, 2);
        break;
      }
    }
  }
}

// ---------------------------------------------------------------- creatures
function drawWick(p, time) {
  const x = Math.round(p.x + p.w / 2), y = Math.round(p.y + p.h), f = p.face;
  if (p.hidden) return;
  if (p.inv > 0 && Math.floor(time * 20) % 2) return;
  const run = Math.abs(p.vx) > 10 && p.ground, ph = run ? Math.sin(p.anim * 14) : 0;
  // scarf
  if (p.abilities.dash) {
    cx.strokeStyle = "#a8322a"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, y - 9);
    const sw = Math.sin(time * 9) * 2, tail = -f * (6 + Math.min(8, Math.abs(p.vx) / 20));
    cx.quadraticCurveTo(x + tail * .5, y - 9 + sw, x + tail, y - 7 - sw); cx.stroke(); cx.lineWidth = 1;
  }
  // wings
  if (p.abilities.wings) { cx.fillStyle = "rgba(210,205,190,.35)"; const fl = p.ground ? 0 : Math.sin(time * 30) * 2; cx.beginPath(); cx.ellipse(x - f * 4, y - 9, 3, 5 + fl, -f * .6, 0, 7); cx.fill(); }
  // legs
  cx.fillStyle = "#15131a";
  cx.fillRect(x - 3 + ph * 1.5, y - 3, 2, 3); cx.fillRect(x + 1 - ph * 1.5, y - 3, 2, 3);
  // coat
  cx.fillStyle = "#2a2733"; cx.beginPath(); cx.moveTo(x - 5, y - 2); cx.lineTo(x - 3, y - 10); cx.lineTo(x + 3, y - 10); cx.lineTo(x + 5, y - 2); cx.fill();
  cx.fillStyle = "#3a3646"; cx.fillRect(x - 3, y - 10, 6, 1);
  // mittens
  if (p.abilities.cling) { cx.fillStyle = "#b03a2e"; cx.fillRect(x + f * 4 - 1, y - 6, 2, 2); }
  // head
  cx.fillStyle = "#e6ddd0"; cx.beginPath(); cx.arc(x + f * .5, y - 12.5, 3.6, 0, 7); cx.fill();
  cx.fillStyle = "#0b0a0d"; cx.fillRect(x + f * 1.5 - (f < 0 ? 1 : 0), y - 13, 1, 2); cx.fillRect(x + f * 1.5 + f * 2 - (f < 0 ? 1 : 0), y - 13, 1, 2);
  // helmet and candle
  cx.fillStyle = "#6b5634"; cx.beginPath(); cx.ellipse(x + f * .5, y - 15, 4.2, 2.2, 0, Math.PI, 0); cx.fill(); cx.fillRect(x - 4 + f * .5, y - 15, 8.4, 1);
  cx.fillStyle = "#e9dcc0"; cx.fillRect(x - 1 + f * .5, y - 20, 2, 4);
  if (p.candleOn) flame(x + f * .5, y - 21, .75, time);
  else { cx.fillStyle = "rgba(170,170,170,.4)"; cx.fillRect(x + f * .5 + Math.sin(time * 3) * 1, y - 24 - (time * 6 % 5), 1, 1); }
  // guarding with the snuffer
  if (p.guarding) {
    cx.strokeStyle = "#c9a45a"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x + f * 6, y - 2); cx.lineTo(x + f * 7, y - 17); cx.stroke();
    cx.fillStyle = "#e0bd6a"; cx.beginPath(); cx.arc(x + f * 7, y - 17, 2.2, 0, 7); cx.fill(); cx.lineWidth = 1;
    cx.strokeStyle = `rgba(240,210,140,${p.guardT < .22 ? .8 : .3})`; cx.beginPath(); cx.arc(x, y - 8, 11, f > 0 ? -1 : Math.PI - 1, f > 0 ? 1 : Math.PI + 1); cx.stroke();
    return;
  }
  // pick
  const sw = p.swing > 0 ? 1 - p.swing / p.swingDur : -1;
  cx.save(); cx.translate(x + f * 3, y - 7);
  let ang;
  if (sw < 0) ang = f > 0 ? .7 : Math.PI - .7;
  else {
    const a0 = p.swingDir === "up" ? -.3 : p.swingDir === "down" ? 2.6 : -1.6, a1 = p.swingDir === "up" ? -2.8 : p.swingDir === "down" ? .5 : .9;
    ang = lerp(a0, a1, sw); if (f < 0) ang = Math.PI - ang;
  }
  cx.rotate(ang);
  cx.fillStyle = "#4b3424"; cx.fillRect(0, -1, 9, 2);
  cx.fillStyle = p.tier >= 3 ? "#9ee9ff" : p.tier === 2 ? "#c4783a" : "#8a8a92";
  cx.beginPath(); cx.moveTo(8, -5); cx.quadraticCurveTo(11, 0, 8, 5); cx.lineTo(9.5, 0); cx.fill();
  cx.restore();
  if (sw >= 0 && sw < .6) {
    cx.strokeStyle = p.abilities.blade ? `rgba(240,205,130,${.65 * (1 - sw)})` : `rgba(230,225,210,${.5 * (1 - sw)})`; cx.lineWidth = 2; cx.beginPath();
    const cxp = x + (p.swingDir === "side" ? f * 10 : 0), cyp = y - 8 + (p.swingDir === "up" ? -10 : p.swingDir === "down" ? 10 : 0);
    const base = p.swingDir === "up" ? -Math.PI / 2 : p.swingDir === "down" ? Math.PI / 2 : f > 0 ? 0 : Math.PI;
    cx.arc(cxp, cyp, p.abilities.blade ? 13 : 9, base - 1.1, base + 1.1); cx.stroke(); cx.lineWidth = 1;
  }
}

function drawChandler(e, time) {
  const x = e.x, y = e.y, f = e.face, step = Math.sin(e.anim * 3) * 3;
  cx.save(); cx.translate(x, y);
  // legs
  cx.fillStyle = "#16100d"; cx.fillRect(-12 + step, -26, 9, 26); cx.fillRect(3 - step, -26, 9, 26);
  // apron body
  cx.fillStyle = "#2a1e18"; cx.beginPath(); cx.moveTo(-22, -24); cx.lineTo(-18, -78); cx.quadraticCurveTo(0, -92, 18, -78); cx.lineTo(22, -24); cx.fill();
  cx.fillStyle = "#6f6455"; cx.beginPath(); cx.moveTo(-14, -26); cx.lineTo(-12, -70); cx.lineTo(12, -70); cx.lineTo(14, -26); cx.fill();
  cx.fillStyle = "rgba(230,220,190,.25)"; for (let i = 0; i < 4; i++) cx.fillRect(-10 + i * 6, -60 + (i % 2) * 6, 2, 14 + i * 3);
  // hunched head, smooth wax face
  cx.fillStyle = "#d9cdb3"; cx.beginPath(); cx.ellipse(f * 10, -86, 11, 13, f * .3, 0, 7); cx.fill();
  cx.fillStyle = "#c2b597"; cx.fillRect(f * 10 - 6, -76, 3, 8); cx.fillRect(f * 10 + 2, -76, 2, 11);
  cx.fillStyle = "rgba(0,0,0,.6)"; cx.fillRect(f * 14 - 2, -88, 4, 1); cx.fillRect(f * 8 - 2, -88, 3, 1);
  // long arms
  const reach = e.state === "chase" ? 12 : 0, sway = Math.sin(e.anim * 1.5) * 4;
  cx.strokeStyle = "#d9cdb3"; cx.lineWidth = 5; cx.lineCap = "round";
  cx.beginPath(); cx.moveTo(f * 14, -72); cx.quadraticCurveTo(f * (26 + reach), -50 + sway, f * (22 + reach * 2), -22 + sway); cx.stroke();
  cx.beginPath(); cx.moveTo(-f * 10, -70); cx.quadraticCurveTo(-f * 18, -46, -f * 14, -26 - sway); cx.stroke();
  cx.lineWidth = 1; cx.lineCap = "butt";
  cx.restore();
  if (e.state === "alert" || e.state === "chase") { cx.fillStyle = "#ffdf9a"; cx.font = "bold 14px Georgia"; cx.textAlign = "center"; cx.fillText(e.state === "chase" ? "!" : "?", x, y - 104); }
}

function drawLamplighter(e, time, ghost) {
  const x = e.x, y = e.y, f = e.face;
  cx.save(); cx.translate(x, y); cx.globalAlpha = ghost ? .75 : 1;
  const st = Math.sin(e.anim * 2) * 3;
  cx.fillStyle = "#0b0a0c"; cx.fillRect(-7 + st, -30, 5, 30); cx.fillRect(2 - st, -30, 5, 30);
  cx.fillStyle = "#121015"; cx.beginPath(); cx.moveTo(-16, -22); cx.lineTo(-10, -96); cx.lineTo(10, -96); cx.lineTo(16, -22); cx.fill();
  cx.fillStyle = "#1c1820"; cx.fillRect(-11, -100, 22, 6);
  // neck and lantern head
  cx.fillStyle = "#0b0a0c"; cx.fillRect(-2, -108, 4, 10);
  cx.fillStyle = "#2a2318"; cx.fillRect(-8, -126, 16, 18); cx.fillRect(-10, -128, 20, 3); cx.fillRect(-10, -109, 20, 2);
  const lit = e.lampLit !== false;
  cx.fillStyle = lit ? (e.flare > 0 ? "#fff6d0" : "#ffcf6e") : "#3a3020"; cx.fillRect(-6, -124, 12, 14);
  cx.fillStyle = "#2a2318"; cx.fillRect(-1, -124, 2, 14);
  // hook pole
  const hk = e.hookSwing || 0;
  cx.save(); cx.translate(f * 12, -70); cx.rotate(f * (-.3 + hk * 2.2));
  cx.fillStyle = "#3a2c20"; cx.fillRect(-1, -46, 2, 90);
  cx.strokeStyle = "#7d7a80"; cx.lineWidth = 2; cx.beginPath(); cx.arc(f * 6, -46, 6, Math.PI, f > 0 ? Math.PI * 2 : Math.PI, f < 0); cx.stroke();
  cx.restore();
  cx.strokeStyle = "#121015"; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(f * -8, -88); cx.lineTo(f * 12, -70); cx.stroke(); cx.lineWidth = 1;
  cx.restore();
}

function drawMatron(e, time) {
  const x = e.x, y = e.y, f = e.face;
  cx.save(); cx.translate(x, y);
  if (e.flash > 0) cx.filter = "brightness(2)";
  // skirt
  cx.fillStyle = "#24242b"; cx.beginPath(); cx.moveTo(-34, 0); cx.quadraticCurveTo(-30, -60, -18, -90); cx.lineTo(18, -90); cx.quadraticCurveTo(30, -60, 34, 0); cx.fill();
  cx.fillStyle = "#cfc9bd"; cx.beginPath(); cx.moveTo(-14, -86); cx.lineTo(-20, -10); cx.lineTo(20, -10); cx.lineTo(14, -86); cx.fill();
  // head with bandaged eyes and bonnet
  const hy = -112 + Math.sin(time * 1.5) * 2;
  cx.fillStyle = "#ddd3c2"; cx.beginPath(); cx.ellipse(0, hy, 14, 17, 0, 0, 7); cx.fill();
  cx.fillStyle = "#8f8778"; cx.fillRect(-14, hy - 5, 28, 6);
  cx.fillStyle = "#3b1d1d"; cx.beginPath(); cx.arc(0, hy + 9, 3 + (e.state === "summon" ? 3 : 0), 0, 7); cx.fill();
  cx.fillStyle = "#e9e5dc"; cx.beginPath(); cx.ellipse(0, hy - 10, 20, 12, 0, Math.PI, 0); cx.fill();
  // arms
  const arm = e.arm || 0;
  cx.strokeStyle = "#ddd3c2"; cx.lineWidth = 6; cx.lineCap = "round";
  for (const s of [-1, 1]) {
    const reach = s === f ? arm : 0;
    cx.beginPath(); cx.moveTo(s * 16, -86);
    cx.quadraticCurveTo(s * (40 + reach * 40), -70 + reach * 20, s * (36 + reach * 90), -20 + reach * 10); cx.stroke();
    cx.lineWidth = 2; for (let k = -1; k <= 1; k++) { cx.beginPath(); cx.moveTo(s * (36 + reach * 90), -20 + reach * 10); cx.lineTo(s * (42 + reach * 92), -12 + reach * 10 + k * 4); cx.stroke(); } cx.lineWidth = 6;
  }
  cx.lineWidth = 1; cx.lineCap = "butt"; cx.filter = "none";
  cx.restore();
}

function drawHeart(b, time, cam) {
  const x = b.x - cam.x, y = b.y - cam.y, r = 34 + Math.sin(time * 2) * 2;
  glow(x, y, 220, "rgba(255,170,80,A)", .22 * b.bright);
  glow(x, y, 90, "rgba(255,210,140,A)", .45 * b.bright);
  cx.strokeStyle = `rgba(255,190,110,${.25 * b.bright})`; cx.lineWidth = 3;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + time * .2; cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + Math.cos(a) * 60, y + Math.sin(a + time) * 50, x + Math.cos(a) * 140, y + Math.sin(a) * 90); cx.stroke(); }
  cx.lineWidth = 1;
  cx.fillStyle = b.flash > 0 ? "#fff" : `rgba(255,230,180,${.9 * b.bright})`; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  // a sleeping child's face inside the light
  cx.strokeStyle = "rgba(120,70,40,.6)"; cx.lineWidth = 2;
  cx.beginPath(); cx.arc(x - 10, y - 4, 5, .2, Math.PI - .2); cx.stroke(); cx.beginPath(); cx.arc(x + 10, y - 4, 5, .2, Math.PI - .2); cx.stroke();
  cx.beginPath(); cx.arc(x, y + 12, b.speaking > 0 ? 5 : 3, 0, Math.PI); cx.stroke(); cx.lineWidth = 1;
}

function drawEnemy(e, time) {
  const x = e.x, y = e.y, f = e.face;
  cx.save();
  if (e.flash > 0) cx.filter = "brightness(3)";
  switch (e.type) {
    case "crawler": {
      const b = Math.sin(e.anim * 10) * 1;
      cx.fillStyle = "#2c2226"; cx.beginPath(); cx.ellipse(x, y - 5, 8, 5 + b * .3, 0, Math.PI, 0); cx.fill(); cx.fillRect(x - 8, y - 5, 16, 3);
      cx.fillStyle = "#cfc6c2"; for (let i = -2; i <= 2; i++) { cx.beginPath(); cx.moveTo(x + i * 3 - 1, y - 8 + Math.abs(i)); cx.lineTo(x + i * 3, y - 13 + Math.abs(i) * 1.5); cx.lineTo(x + i * 3 + 1, y - 8 + Math.abs(i)); cx.fill(); }
      cx.fillStyle = "#e85b45"; cx.fillRect(x + f * 6 - 1, y - 6, 2, 1);
      cx.fillStyle = "#1a1416"; for (let i = 0; i < 4; i++) cx.fillRect(x - 7 + i * 4 + b, y - 2, 1, 2);
      break;
    }
    case "fly": {
      const w = Math.sin(time * 40) * 4;
      cx.fillStyle = "rgba(220,220,230,.5)"; cx.beginPath(); cx.ellipse(x - 3, y - 3, 4, 2 + w * .3, -.5, 0, 7); cx.ellipse(x + 3, y - 3, 4, 2 - w * .3, .5, 0, 7); cx.fill();
      cx.fillStyle = "#c9c0bc"; cx.beginPath(); cx.ellipse(x, y, 3, 4, 0, 0, 7); cx.fill();
      cx.fillStyle = "#a8322a"; cx.fillRect(x - 2, y - 1, 1, 1); cx.fillRect(x + 1, y - 1, 1, 1);
      break;
    }
    case "moth": {
      const w = Math.abs(Math.sin(time * 18 + e.seed)) * 6;
      cx.fillStyle = "rgba(200,190,170,.85)"; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - 4 - w, y - 4); cx.lineTo(x - 3 - w * .7, y + 3); cx.fill(); cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + 4 + w, y - 4); cx.lineTo(x + 3 + w * .7, y + 3); cx.fill();
      cx.fillStyle = "#5a4c3c"; cx.fillRect(x - 1, y - 3, 2, 6);
      cx.fillStyle = "#ffd27a"; cx.fillRect(x - 3 - w * .5, y - 1, 1, 1); cx.fillRect(x + 2 + w * .5, y - 1, 1, 1);
      break;
    }
    case "waxchild": {
      const sway = Math.sin(e.anim * (e.state === "chase" ? 8 : 1.5)) * (e.state === "chase" ? 2 : 1);
      cx.fillStyle = "#cfc6b4"; cx.beginPath(); cx.moveTo(x - 6, y); cx.lineTo(x - 5 + sway, y - 14); cx.lineTo(x + 5 + sway, y - 14); cx.lineTo(x + 6, y); cx.fill();
      for (let i = 0; i < 3; i++) cx.fillRect(x - 5 + i * 4, y - 2, 2, 2 + i);
      cx.beginPath(); cx.arc(x + sway, y - 19, 6, 0, 7); cx.fill();
      cx.fillStyle = "#e8e0d0"; cx.fillRect(x - 2 + sway, y - 26, 4, 3);
      if (e.state !== "idle") { cx.fillStyle = "#0a0808"; cx.beginPath(); cx.arc(x - 2.5 + sway + f, y - 20, 1.6, 0, 7); cx.arc(x + 2.5 + sway + f, y - 20, 1.6, 0, 7); cx.fill(); cx.fillRect(x - 1 + sway + f, y - 16, 2, 2); }
      else { cx.fillStyle = "#b7ad99"; cx.fillRect(x - 4 + sway, y - 18, 8, 1); }
      break;
    }
    case "wick": {
      cx.fillStyle = e.lit ? "#e9dcc0" : "#5a5248"; cx.fillRect(x - 3, y - 18, 6, 18);
      cx.fillStyle = "#2a2018"; cx.fillRect(x - 5, y - 2, 10, 2);
      if (e.lit) flame(x, y - 20, 1.3, time);
      else { cx.fillStyle = "rgba(160,160,160,.4)"; cx.fillRect(x, y - 24 - (time * 6 % 6), 1, 1); }
      break;
    }
  }
  cx.restore();
}

function drawParticles(parts, cam) {
  for (const p of parts) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.kind === "mote") { cx.fillStyle = `rgba(255,230,160,${a})`; cx.fillRect(p.x - cam.x - 1, p.y - cam.y - 1, 2, 2); }
    else if (p.kind === "text") { cx.globalAlpha = a; cx.fillStyle = p.col || "#eee"; cx.font = "8px Georgia"; cx.textAlign = "center"; cx.fillText(p.text, p.x - cam.x, p.y - cam.y); cx.globalAlpha = 1; }
    else { cx.fillStyle = p.col.replace("A", a.toFixed(2)); cx.fillRect(p.x - cam.x - p.s / 2, p.y - cam.y - p.s / 2, p.s, p.s); }
  }
}

function drawVignette(intensity) {
  const g = cx.createRadialGradient(VW / 2, VH / 2, VH * .35, VW / 2, VH / 2, VW * .75);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${.55 + intensity * .3})`);
  cx.fillStyle = g; cx.fillRect(0, 0, VW, VH);
  if (intensity > 0.05) { cx.fillStyle = `rgba(90,0,0,${intensity * .18})`; cx.fillRect(0, 0, VW, VH); }
}
