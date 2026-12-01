// The tile world: materials, the hand-laid map, ores and caves, and where everything is placed.
"use strict";

const WW = 300, WH = 240;

const T = { AIR: 0, DIRT: 1, SALT: 2, HARDSALT: 3, BONEWAX: 4, BEDROCK: 5, COPPER: 6, GLIMMER: 7, TALLOW: 8, ROOT: 9, BRICK: 10, PLANK: 11, WATER: 12, SPIKES: 13, WAXSTONE: 14, TORCH: 15, DOOR: 16, CAP: 17, PACKED: 18, GLAZE: 19 };

// hp: hits at damage 1; tier: pick needed; drop: item gained
const TILE = [];
function defTile(id, o) { TILE[id] = Object.assign({ solid: false, hp: 0, tier: 99, drop: null, light: 0, name: "" }, o); }
defTile(T.AIR, {});
defTile(T.DIRT, { solid: true, hp: 2, tier: 1, drop: "block", name: "clay" });
defTile(T.SALT, { solid: true, hp: 3, tier: 1, drop: "salt", name: "salt" });
defTile(T.HARDSALT, { solid: true, hp: 6, tier: 2, drop: "salt", name: "hard salt" });
defTile(T.BONEWAX, { solid: true, hp: 9, tier: 3, name: "bone-wax" });
defTile(T.BEDROCK, { solid: true, name: "bedrock" });
defTile(T.COPPER, { solid: true, hp: 4, tier: 1, drop: "copper", name: "copper" });
defTile(T.GLIMMER, { solid: true, hp: 6, tier: 2, drop: "glimmer", light: 3.2, name: "glimmer" });
defTile(T.TALLOW, { solid: true, hp: 2, tier: 1, drop: "tallow", name: "tallow" });
defTile(T.ROOT, { solid: true, hp: 3, tier: 1, drop: "rootwood", name: "root" });
defTile(T.BRICK, { solid: true, name: "brick" });
defTile(T.PLANK, { platform: true, name: "plank" });
defTile(T.WATER, { liquid: true });
defTile(T.SPIKES, { hazard: true, name: "salt spikes" });
defTile(T.WAXSTONE, { solid: true, hp: 3, tier: 1, drop: "block", name: "waxstone" });
defTile(T.TORCH, { hp: 1, tier: 1, drop: "torch", light: 8.5, name: "torch" });
defTile(T.DOOR, { solid: true, name: "sealed door" });
defTile(T.CAP, { hp: 1, tier: 1, drop: "saltcap", light: 1.8, name: "saltcap" });
defTile(T.PACKED, { solid: true, hp: 1, tier: 1, drop: "block", name: "packed clay" });
defTile(T.GLAZE, { solid: true, slick: true, name: "wax-glazed rock" }); // too slick to wall-jump from without the hooked mittens

const World = {
  tiles: new Uint8Array(WW * WH),
  dmg: new Map(),            // tile index -> damage taken so far
  noBuild: new Uint8Array(WW * WH), // where placed blocks are refused (gates and boss rooms)
  objs: [],                  // shrines, memories, whispers, hiding places, lamps, signs, pickups
  spawns: [],                // enemy spawn points
  get(x, y) { return x < 0 || y < 0 || x >= WW || y >= WH ? T.BEDROCK : this.tiles[y * WW + x]; },
  set(x, y, t) { if (x >= 0 && y >= 0 && x < WW && y < WH) { this.tiles[y * WW + x] = t; this.dmg.delete(y * WW + x); if (typeof onTileChanged === "function") onTileChanged(x, y); } },
  solid(x, y) { return TILE[this.get(x, y)].solid; },
  solidPx(px, py) { return this.solid(Math.floor(px / TS), Math.floor(py / TS)); },
};

function regionAt(tx, ty) {
  if (ty < 38 && tx < 113) return "candleworks";
  if (ty < 38) return "galleries";
  if (ty < 112) return "galleries";
  if (ty < 200) return tx < 143 ? "rootdark" : "nursery";
  return "wellspring";
}
const REGION_NAME = { candleworks: "The Candleworks", galleries: "The Salt Galleries", nursery: "The Drowned Nursery", rootdark: "The Rootdark", wellspring: "The Wellspring" };

// The chimney into the Rootdark is glazed with old wax: only the hooked mittens grip it.
// Also run after loading, so saves from before this existed get it too.
function glazeChimney() {
  for (let y = 154; y <= 187; y++) for (const x of [142, 147]) if (World.tiles[y * WW + x] === T.BEDROCK) World.tiles[y * WW + x] = T.GLAZE;
}
function buildWorld() {
  const W = World, tl = W.tiles;
  W.objs = []; W.spawns = []; W.dmg.clear();
  const rng = mulberry32(1913);
  const nz = makeNoise(77), nz2 = makeNoise(4242), nz3 = makeNoise(9001);
  const S = (x, y, t) => { if (x >= 0 && y >= 0 && x < WW && y < WH) tl[y * WW + x] = t; };
  const G = (x, y) => (x < 0 || y < 0 || x >= WW || y >= WH) ? T.BEDROCK : tl[y * WW + x];
  const fill = (x0, y0, x1, y1, t) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) S(x, y, t); };
  const fillIf = (x0, y0, x1, y1, t, pred) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (pred(G(x, y), x, y)) S(x, y, t); };
  const lock = new Uint8Array(WW * WH); // cells the cave carver must not touch
  const lockRect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < WW && y < WH) lock[y * WW + x] = 1; };
  const carveCircle = (cx, cy, r, t = T.AIR) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && !lock[y * WW + x] && G(x, y) !== T.BEDROCK) S(x, y, t);
  };
  const carveEllipse = (cx, cy, rx, ry) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const wob = 1 + (nz(x * .3, y * .3) - .5) * .35;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= wob && !lock[y * WW + x] && G(x, y) !== T.BEDROCK) S(x, y, T.AIR);
    }
  };
  const tunnel = (pts, r) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= n; k++) {
        const t = k / n, x = lerp(ax, bx, t), y = lerp(ay, by, t);
        const rr = r + (nz2(x * .15, y * .15) - .5) * 1.6;
        carveCircle(x, y + (nz(x * .08, y * .08) - .5) * 3, Math.max(1.6, rr));
      }
    }
  };
  const obj = (o) => { W.objs.push(o); return o; };
  const floorBelow = (x, y) => { for (let yy = y; yy < WH - 1; yy++) if (!TILE[G(x, yy)].solid && TILE[G(x, yy + 1)].solid) return yy; return y; };
  const spawn = (type, x, y, extra = {}) => W.spawns.push(Object.assign({ type, x, y: type === "fly" || type === "moth" ? y : floorBelow(x, y) }, extra));

  // ---------------------------------------------------------------- base fill
  tl.fill(T.BEDROCK);
  // Salt Galleries: clay above, salt below, with veins
  for (let y = 38; y < 112; y++) for (let x = 2; x < WW - 2; x++) {
    const d = (y - 38) / 74, n = nz(x * .06, y * .06);
    S(x, y, n + d * .5 > .62 ? T.SALT : T.DIRT);
  }
  // Nursery: waxstone
  fill(150, 116, WW - 3, 191, T.WAXSTONE);
  // Rootdark: dark clay with roots
  fill(2, 116, 137, 195, T.DIRT);
  // Wellspring: bone-wax and bedrock
  fill(30, 200, 150, 237, T.BEDROCK);

  // ---------------------------------------------------------------- Candleworks
  fill(0, 0, 112, 37, T.BRICK);
  fill(25, 7, 110, 29, T.AIR);      // factory floor
  fill(2, 22, 24, 29, T.AIR);       // dormitory
  fill(30, 21, 62, 21, T.PLANK);    // loft
  fill(26, 27, 28, 27, T.PLANK); fill(29, 24, 31, 24, T.PLANK);
  fill(78, 23, 88, 23, T.PLANK);    // a high shelf
  lockRect(0, 0, 112, 37);
  // shaft down
  fill(104, 30, 107, 45, T.AIR); lockRect(102, 30, 109, 40); fill(102, 38, 103, 40, T.BEDROCK); fill(108, 38, 109, 40, T.BEDROCK);
  obj({ type: "shrine", id: "dorm", x: 18, y: 29, name: "Dormitory Votive" });
  obj({ type: "memory", key: "rules", x: 5, y: 29 });
  obj({ type: "memory", key: "ledger", x: 46, y: 20 });
  obj({ type: "sign", key: "start", x: 12, y: 29 });
  obj({ type: "sign", key: "pick", x: 98, y: 29 });
  for (const x of [8, 13]) obj({ type: "bunk", x, y: 29 });
  for (const x of [35, 47, 58, 71, 83, 95]) obj({ type: "hide", kind: "crate", x, y: 29 });
  for (const x of [41, 64, 77, 90]) obj({ type: "lamp", x, y: 29 });
  for (const x of [36, 56, 76, 96]) obj({ type: "window", x, y: 9 });
  for (const x of [44, 52, 86]) obj({ type: "vat", x, y: 29 });
  W.spawns.push({ type: "chandler", x: 46, y: 30, x0: 32, x1: 62 });
  W.spawns.push({ type: "chandler", x: 82, y: 30, x0: 67, x1: 99 });

  // ---------------------------------------------------------------- Salt Galleries
  fill(0, 38, 112, 39, T.BEDROCK); fill(104, 38, 107, 39, T.AIR);
  // caves first (cellular automaton), then hand-laid tunnels over them
  caves(2, 41, WW - 3, 109, .46, T.AIR, (x, y) => !lock[y * WW + x]);
  // shrine chamber at the bottom of the shaft
  carveEllipse(106, 48, 9, 4); fill(97, 50, 115, 52, T.SALT); fill(99, 46, 113, 49, T.AIR);
  obj({ type: "shrine", id: "galleries", x: 110, y: 49, name: "Shaft-Foot Shrine" });
  obj({ type: "sign", key: "shrine", x: 101, y: 49 });
  // main way east, down toward the hard salt
  tunnel([[112, 48], [140, 54], [170, 57], [200, 64], [228, 76], [232, 88], [212, 96], [203, 101]], 2.6);
  // Rue's scarf, in a hollow on the way down
  carveEllipse(172, 60, 8, 4); fill(163, 64, 181, 65, T.SALT);
  obj({ type: "ability", key: "dash", x: 168, y: 60 });
  obj({ type: "memory", key: "rue1", x: 175, y: 60 });
  // west, to the surveyors' old camp
  tunnel([[100, 48], [80, 55], [56, 62], [34, 70], [22, 84]], 2.4);
  carveEllipse(18, 90, 11, 5); fill(7, 95, 29, 97, T.SALT);
  obj({ type: "memory", key: "hale1", x: 14, y: 94 });
  for (let k = 0; k < 14; k++) { const x = 9 + ((rng() * 18) | 0), y = 97 + ((rng() * 2) | 0); S(x, y, k % 2 ? T.TALLOW : T.COPPER); }
  // salt cathedral
  tunnel([[80, 55], [92, 72], [110, 86]], 2.2);
  carveEllipse(124, 92, 17, 9); fill(108, 100, 140, 102, T.SALT);
  fill(118, 100, 129, 100, T.SPIKES);
  obj({ type: "memory", key: "hale2", x: 136, y: 99 });
  obj({ type: "sign", key: "heal", x: 112, y: 99 });
  obj({ type: "ability", key: "blade", x: 133, y: 99 });
  // a dark side pocket near the shrine, where the Unlit first speak
  tunnel([[120, 49], [134, 44], [146, 43]], 1.8);
  carveEllipse(147, 43, 4, 2.4); fill(142, 45, 152, 46, T.SALT);
  obj({ type: "whisper", key: "pell1", x: 147, y: 43 });
  obj({ type: "whisper", key: "pell2", x: 214, y: floorBelow(214, 96) });
  // east branch with a hidden heart in hard salt
  tunnel([[232, 84], [262, 72], [284, 84]], 2.3);
  carveEllipse(284, 88, 9, 4);
  fill(276, 98, 292, 104, T.HARDSALT); fill(281, 100, 287, 102, T.AIR);
  obj({ type: "heart", id: "h1", x: 284, y: 102 });
  obj({ type: "sign", key: "torch", x: 160, y: floorBelow(160, 57) });
  // the hard-salt plug into the Nursery
  fill(199, 100, 200, 118, T.BEDROCK); fill(207, 100, 208, 118, T.BEDROCK);
  fill(201, 100, 206, 105, T.AIR); fill(201, 106, 206, 111, T.HARDSALT); fill(201, 112, 206, 116, T.AIR);
  lockRect(199, 100, 208, 118);
  fill(0, 112, WW - 1, 115, T.BEDROCK); fill(201, 112, 206, 116, T.AIR);

  // ---------------------------------------------------------------- Drowned Nursery
  fill(180, 112, 191, 192, T.BEDROCK);                         // the wall only a dash gets past
  fill(193, 116, 290, 125, T.AIR);                              // upper hall
  fill(201, 112, 206, 116, T.AIR);
  obj({ type: "shrine", id: "nursery", x: 212, y: 125, name: "Cradle Shrine" });
  obj({ type: "memory", key: "hale3", x: 287, y: 125 });
  for (const x of [226, 240, 252, 270]) obj({ type: "hide", kind: "cot", x, y: 125 });
  fill(260, 126, 263, 139, T.AIR);                              // down to the ward
  fill(155, 140, 290, 149, T.AIR);                              // the long ward
  fill(183, 150, 188, 157, T.AIR); fill(183, 158, 188, 158, T.SPIKES); fill(183, 159, 188, 160, T.BEDROCK);
  fill(232, 147, 258, 149, T.WATER); fill(155, 148, 177, 149, T.WATER);
  obj({ type: "memory", key: "matron", x: 286, y: 149 });
  obj({ type: "memory", key: "rue2", x: 160, y: 147 });
  for (const x of [198, 210, 222, 264, 276]) obj({ type: "hide", kind: "cot", x, y: 149 });
  obj({ type: "whisper", key: "pell3", x: 172, y: 147 });
  fill(165, 150, 168, 171, T.AIR);                              // down to the Matron
  fill(151, 172, 179, 187, T.AIR);                              // her room
  fill(151, 186, 179, 187, T.WATER);
  fill(158, 182, 163, 182, T.PLANK); fill(168, 179, 172, 179, T.PLANK);
  lockRect(150, 150, 179, 192);
  W.boss1 = { x0: 151, y0: 172, x1: 179, y1: 187, doorTop: [165, 168, 170, 171], doorExit: [150, 150, 183, 187] };
  // the chimney into the Rootdark (bedrock walls, needs the hooked mittens)
  fill(138, 112, 150, 195, T.BEDROCK);
  fill(146, 183, 150, 187, T.AIR);
  fill(143, 154, 146, 187, T.AIR);
  fill(136, 154, 142, 158, T.AIR);
  lockRect(138, 112, 150, 195);

  // ---------------------------------------------------------------- Rootdark
  caves(3, 117, 136, 182, .47, T.AIR, (x, y) => !lock[y * WW + x]);
  fill(118, 150, 137, 159, T.AIR); fill(116, 160, 137, 162, T.DIRT); // shrine chamber
  obj({ type: "shrine", id: "rootdark", x: 126, y: 159, name: "Root Shrine" });
  obj({ type: "whisper", key: "pell5", x: 120, y: 159 });
  // the long root corridor
  for (let x = 14; x < 118; x++) { const top = 149 + Math.round((nz3(x * .1, 1) - .5) * 4), bot = 159 + Math.round((nz3(x * .13, 9) - .5) * 2); fill(x, top, x, bot, T.AIR); fill(x, bot + 1, x, bot + 2, T.DIRT); }
  fill(110, 150, 118, 159, T.AIR);
  W.lampPatrol = { x0: 20, x1: 112, y: 160 };
  obj({ type: "memory", key: "hale4", x: 66, y: floorBelow(66, 152) });
  // up to the Unlit's nook
  tunnel([[28, 150], [27, 138], [24, 129], [14, 127]], 1.7);
  carveEllipse(12, 127, 6, 3); fill(5, 130, 19, 131, T.DIRT);
  obj({ type: "whisper", key: "pell4", x: 10, y: floorBelow(10, 127), gives: "wings" });
  // down through the lower caves to the chasm
  tunnel([[112, 159], [106, 168], [96, 176], [80, 178], [62, 177], [44, 179], [34, 182], [33, 188]], 2.3);
  obj({ type: "memory", key: "drawing", x: 47, y: floorBelow(47, 178) });
  tunnel([[96, 176], [88, 168], [78, 166]], 1.8);
  obj({ type: "memory", key: "rue3", x: 79, y: 167 });
  tunnel([[44, 180], [20, 186], [9, 189]], 1.7);
  carveEllipse(8, 189, 4, 2); fill(3, 191, 13, 192, T.DIRT);
  obj({ type: "heart", id: "h2", x: 7, y: floorBelow(7, 189) });
  // roots and glimmer
  for (let y = 117; y < 196; y++) for (let x = 3; x < 137; x++) {
    const t = G(x, y);
    if (t !== T.DIRT) continue;
    const r = nz2(x * .09, y * .22);
    if (r > .7) S(x, y, T.ROOT);
    else if (y > 162 && nz3(x * .18, y * .18) > .76) S(x, y, T.GLIMMER);
  }
  for (const [gx, gy] of [[72, 182], [110, 172], [25, 172], [58, 186], [86, 170], [120, 186]])
    for (let k = 0; k < 9; k++) { const x = gx + ((rng() * 5) | 0) - 2, y = gy + ((rng() * 4) | 0) - 2; if (G(x, y) !== T.AIR && G(x, y) !== T.BEDROCK) S(x, y, T.GLIMMER); }
  // the chasm and the bone-wax seal
  fill(36, 180, 112, 199, T.BEDROCK);
  fill(40, 182, 52, 191, T.AIR); fill(31, 186, 39, 191, T.AIR);
  fill(53, 182, 62, 191, T.AIR); fill(53, 192, 62, 192, T.SPIKES);
  fill(63, 182, 100, 191, T.AIR);
  fill(70, 192, 73, 199, T.BONEWAX);
  lockRect(36, 180, 112, 199);
  obj({ type: "whisper", key: "pell6", x: 96, y: 191 });
  fill(0, 196, WW - 1, 199, T.BEDROCK); fill(70, 196, 73, 199, T.BONEWAX);

  // ---------------------------------------------------------------- Wellspring
  fill(70, 200, 73, 201, T.AIR);
  fill(62, 201, 80, 209, T.AIR);
  obj({ type: "shrine", id: "wellspring", x: 65, y: 209, name: "Last Shrine" });
  fill(44, 206, 61, 209, T.AIR); fill(34, 202, 44, 209, T.AIR);
  obj({ type: "memory", key: "doll", x: 37, y: 209 });
  fill(80, 205, 82, 209, T.AIR);
  fill(83, 198, 130, 209, T.AIR);
  fill(92, 205, 96, 205, T.PLANK); fill(116, 205, 120, 205, T.PLANK);
  fill(125, 210, 128, 219, T.AIR);
  W.boss2 = { x0: 83, y0: 198, x1: 130, y1: 209, doorIn: [81, 81, 205, 209], doorOut: [125, 128, 210, 211] };
  fill(40, 220, 148, 235, T.AIR);
  for (const px of [58, 78, 108, 128]) fill(px, 232, px + 1, 235, T.BEDROCK);
  fill(40, 236, 148, 237, T.BEDROCK);
  W.boss3 = { x0: 40, y0: 220, x1: 148, y1: 235, doorIn: [125, 128, 218, 219], core: [94, 225], wicks: [48, 68, 118, 140] };

  // ---------------------------------------------------------------- ores, wax veins and saltcaps
  for (let y = 40; y < 196; y++) for (let x = 2; x < WW - 2; x++) {
    const t = G(x, y);
    if (lock[y * WW + x]) continue;
    if (t === T.DIRT || t === T.SALT) {
      if (y < 112 && nz3(x * .2, y * .2) > .78) S(x, y, T.COPPER);
      else if (nz2(x * .22 + 50, y * .22) > .8) S(x, y, T.TALLOW);
    } else if (t === T.WAXSTONE) {
      if (nz2(x * .2, y * .2 + 30) > .74) S(x, y, T.TALLOW);
      else if (nz3(x * .25, y * .25) > .82) S(x, y, T.COPPER);
    }
  }
  // guaranteed copper near the first shrine and along the main tunnel
  for (const [cx, cy] of [[118, 51], [132, 57], [150, 60], [176, 61], [96, 52], [190, 60]])
    for (let k = 0; k < 7; k++) { const x = cx + ((rng() * 4) | 0) - 1, y = cy + ((rng() * 3) | 0) - 1; if (TILE[G(x, y)].solid && G(x, y) !== T.BEDROCK && !lock[y * WW + x]) S(x, y, T.COPPER); }
  // saltcaps on cave floors
  for (let y = 40; y < 196; y++) for (let x = 2; x < WW - 2; x++)
    if (G(x, y) === T.AIR && TILE[G(x, y + 1)].solid && G(x, y + 1) !== T.BEDROCK && !lock[y * WW + x] && rng() < .035) S(x, y, T.CAP);

  // ---------------------------------------------------------------- enemies
  for (const [x, y] of [[130, 52], [158, 57], [186, 60], [214, 70], [224, 92], [60, 62], [40, 70], [26, 92], [118, 95], [256, 74], [280, 88]]) spawn("crawler", x, y);
  for (const [x, y] of [[150, 52], [205, 66], [70, 58], [124, 88], [272, 80]]) spawn("fly", x, y);
  for (const [x, y] of [[230, 125], [258, 125], [278, 125], [246, 149], [268, 149], [200, 149], [215, 149], [160, 149]]) spawn("waxchild", x, y);
  for (const [x, y] of [[245, 142], [205, 120]]) spawn("fly", x, y);
  for (const [x, y] of [[90, 172], [60, 174], [104, 182], [30, 182], [52, 184], [80, 186], [46, 206], [38, 204]]) spawn("moth", x, y);
  for (const [x, y] of [[85, 176], [50, 179], [110, 166], [20, 185]]) spawn("crawler", x, y);

  // boss doors start shut where the way on is through the boss
  fill(150, 183, 150, 187, T.DOOR);
  fill(125, 210, 128, 211, T.DOOR);
  // places where building would skip a gate or cheapen a boss
  const nb = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < WW && y < WH) W.noBuild[y * WW + x] = 1; };
  W.noBuild.fill(0);
  glazeChimney();
  nb(0, 0, 112, 37);          // the Candleworks (a stealth level)
  nb(178, 112, 193, 192);     // the pit only a dash crosses
  nb(136, 112, 151, 195);     // the chimney only hooked mittens climb
  nb(30, 176, 114, 199);      // the chasm only wings cross
  nb(150, 166, 180, 190);     // the Matron's room
  nb(78, 196, 132, 213);      // the Lamplighter's gate
  nb(38, 216, 150, 237);      // the Wellspring
  // settle every placed thing onto the floor beneath it
  for (const o of W.objs) {
    if (o.type === "window") continue;
    let y = o.y;
    while (y > 0 && TILE[G(o.x, y)].solid) y--;
    while (y < WH - 2 && !TILE[G(o.x, y + 1)].solid && !TILE[G(o.x, y + 1)].platform) y++;
    o.y = y;
  }

  function caves(x0, y0, x1, y1, fillP, t, ok) {
    const w = x1 - x0 + 1, h = y1 - y0 + 1; let g = new Uint8Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = rng() < fillP ? 1 : 0;
    for (let it = 0; it < 4; it++) {
      const n = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; c += (xx < 0 || yy < 0 || xx >= w || yy >= h) ? 1 : g[yy * w + xx]; }
        n[y * w + x] = c >= 5 ? 1 : 0;
      }
      g = n;
    }
    // invert: 0 = open; keep only reasonably sized pockets by eroding with a second noise
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (!g[y * w + x] && nz(x * .05 + 9, y * .05) > .42 && ok(x + x0, y + y0) && G(x + x0, y + y0) !== T.BEDROCK) S(x + x0, y + y0, t);
  }
}
