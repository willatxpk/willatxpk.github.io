// Card faces and the card back, drawn as SVG (every card is 200 x 340 units).
// Each card is a small illustrated scene in a gilded arch. The scenes are original, simplified
// renderings of the traditional symbolism of each card, not copies of any published deck's artwork.
(function () {
  "use strict";
  const f = n => +(+n).toFixed(1);
  const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
  const RANK = ["", "Ace", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "Page", "Knight", "Queen", "King"];
  const PAL = {
    major:     { a: "#140f2c", b: "#2e2160", gem: "opal",     robe: "url(#robe-major)",     ground: "url(#gr-major)",     tint: "#2a2050" },
    wands:     { a: "#2a0e08", b: "#5e2410", gem: "ruby",     robe: "url(#robe-wands)",     ground: "url(#gr-wands)",     tint: "#5a2a14" },
    cups:      { a: "#081a30", b: "#173e66", gem: "sapphire", robe: "url(#robe-cups)",      ground: "url(#gr-cups)",      tint: "#14365a" },
    swords:    { a: "#14161f", b: "#363d54", gem: "amethyst", robe: "url(#robe-swords)",    ground: "url(#gr-swords)",    tint: "#2a2e40" },
    pentacles: { a: "#0c1f12", b: "#274a24", gem: "emerald",  robe: "url(#robe-pentacles)", ground: "url(#gr-pentacles)", tint: "#1e3a1c" },
  };
  const SKIN = "#f1d2b4", SKIN2 = "#d9ad88", GOLD = "url(#gold)", INK = "#1a1020";

  // ---------------------------------------------------------------- tiny SVG helpers
  // Stained glass: every filled shape in a scene gets a dark lead line (CSS in DEFS), except tiny ones.
  const NL = (small, e) => small && !/stroke=/.test(e) ? e + ' stroke="none"' : e;
  const P = (d, fill, x = "") => `<path d="${d}" fill="${fill}" ${x}/>`;
  const C = (x, y, r, fill, e = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${NL(r < 2.2, e)}/>`;
  const E = (x, y, rx, ry, fill, e = "") => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${NL(rx < 2.2 || ry < 1.6, e)}/>`;
  const R = (x, y, w, h, fill, e = "") => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${NL(w < 2.6 || h < 2.6, e)}/>`;
  const LEAD = "#17110c";
  const L = (x1, y1, x2, y2, s, w, e = "") => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" ${e}/>`;
  const G = (t, inner, e = "") => `<g transform="${t}" ${e}>${inner}</g>`;
  const S = (c, w) => `stroke="${c}" stroke-width="${w}"`;
  const TX = (x, y, s, size, fill, e = "") => `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="${size}" fill="${fill}" ${e}>${s}</text>`;

  function rng(str) { // deterministic per card, so every card always looks the same
    let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function starPath(cx, cy, Ro, ri, n, rot = -90) {
    let d = "";
    for (let i = 0; i < 2 * n; i++) { const a = (rot + i * 180 / n) * Math.PI / 180, r = i % 2 ? ri : Ro; d += (i ? "L" : "M") + f(cx + r * Math.cos(a)) + "," + f(cy + r * Math.sin(a)); }
    return d + "Z";
  }
  function rays(cx, cy, r1, r2, n, c, w = 1.2, off = 0, wavy = false) {
    let s = "";
    for (let i = 0; i < n; i++) {
      const a = (off + i * 360 / n) * Math.PI / 180, a2 = a + (wavy ? .12 : 0);
      if (wavy && i % 2) s += `<path d="M${f(cx + r1 * Math.cos(a))},${f(cy + r1 * Math.sin(a))} Q${f(cx + (r1 + r2) / 2 * Math.cos(a2))},${f(cy + (r1 + r2) / 2 * Math.sin(a2))} ${f(cx + r2 * Math.cos(a))},${f(cy + r2 * Math.sin(a))}" fill="none" ${S(c, w)} stroke-linecap="round"/>`;
      else s += L(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), cx + r2 * Math.cos(a), cy + r2 * Math.sin(a), c, w);
    }
    return s;
  }
  function spikes(cx, cy, r1, r2, n, fill, off = 0) { // solid triangular sun rays
    let d = "";
    for (let i = 0; i < n; i++) {
      const a = (off + i * 360 / n) * Math.PI / 180, da = Math.PI / n * .55;
      d += `M${f(cx + r1 * Math.cos(a - da))},${f(cy + r1 * Math.sin(a - da))}L${f(cx + r2 * Math.cos(a))},${f(cy + r2 * Math.sin(a))}L${f(cx + r1 * Math.cos(a + da))},${f(cy + r1 * Math.sin(a + da))}Z`;
    }
    return P(d, fill);
  }
  const lemn = (cx, cy, w, c, sw = 1.8) => `<path d="M${cx},${cy} C${cx + w * .35},${cy - w * .45} ${cx + w},${cy - w * .45} ${cx + w},${cy} S${cx + w * .35},${cy + w * .45} ${cx},${cy} S${cx - w},${cy + w * .45} ${cx - w},${cy} S${cx - w * .35},${cy - w * .45} ${cx},${cy}Z" fill="none" ${S(c, sw)}/>`;

  // ---------------------------------------------------------------- landscape pieces
  let curR = Math.random; // the current card's generator, so its panes are the same every time
  function panes(top = 40, bottom = 290, cols = 5, rows = 8) {
    const r = curR, x0 = 12, x1 = 188, pts = [];
    for (let j = 0; j <= rows; j++) { pts.push([]); for (let i = 0; i <= cols; i++) { const ex = i === 0 || i === cols, ey = j === 0 || j === rows; pts[j].push([x0 + (x1 - x0) * i / cols + (ex ? 0 : (r() - .5) * 22), top + (bottom - top) * j / rows + (ey ? 0 : (r() - .5) * 20)]); } }
    const tint = () => r() < .5 ? `rgba(255,250,235,${f(.05 + r() * .16)})` : `rgba(10,0,30,${f(.05 + r() * .2)})`;
    const poly = (ps) => `<path d="M${ps.map(([a, b]) => f(a) + "," + f(b)).join("L")}Z" fill="${tint()}" stroke="${LEAD}" stroke-width="1" stroke-linejoin="round"/>`;
    let s = "";
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
      if (r() < .45) s += r() < .5 ? poly([a, b, c]) + poly([a, c, d]) : poly([a, b, d]) + poly([b, c, d]);
      else s += poly([a, b, c, d]);
    }
    return s;
  }
  const sky = k => R(0, 0, 200, 300, `url(#sky-${k})`, 'stroke="none"') + panes();
  function glow(x, y, r, k = "w", o = 1) { return C(x, y, r, `url(#glow-${k})`, o < 1 ? `opacity="${o}"` : ""); }
  function stars(r, n, y0 = 52, y1 = 170, c = "#fff6d8") {
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = 22 + r() * 156, y = y0 + r() * (y1 - y0), z = r();
      s += z > .9 ? P(starPath(x, y, 3.2, .8, 4), c, 'stroke="none"') : C(x, y, .4 + z * .9, c, `opacity="${f(.4 + z * .6)}"`);
    }
    return s;
  }
  function mountains(r, base, h, fill, n = 5, snow) {
    let d = `M0,${base}`, x = 0, peaks = [];
    while (x < 200) { const w = 18 + r() * 34, ph = base - h * (.45 + r() * .55); d += ` L${f(x + w / 2)},${f(ph)} L${f(x + w)},${f(base - r() * h * .25)}`; peaks.push([x + w / 2, ph, w]); x += w; }
    d += ` L200,${base + 60} L0,${base + 60}Z`;
    let s = P(d, fill);
    if (snow) peaks.forEach(([px, py, w]) => { if (py < base - h * .6) s += P(`M${f(px)},${f(py)} L${f(px - w * .16)},${f(py + h * .22)} L${f(px - w * .05)},${f(py + h * .16)} L${f(px + 2)},${f(py + h * .25)} L${f(px + w * .15)},${f(py + h * .2)}Z`, snow); });
    return s;
  }
  function hills(r, base, amp, fill, e = "") {
    let d = `M0,${f(base + (r() - .5) * amp)}`;
    for (let x = 0; x < 200; x += 50) d += ` Q${x + 25},${f(base - amp * (.3 + r() * .7))} ${x + 50},${f(base + (r() - .5) * amp * .5)}`;
    return P(d + " L200,320 L0,320Z", fill, e);
  }
  function clouds(r, n, y0, y1, fill = "#fff", o = .85) {
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = 20 + r() * 160, y = y0 + r() * (y1 - y0), w = 14 + r() * 18;
      s += `<g opacity="${o}">` + E(x, y, w, w * .32, fill) + C(x - w * .35, y - w * .14, w * .32, fill) + C(x + w * .1, y - w * .25, w * .42, fill) + C(x + w * .5, y - w * .08, w * .28, fill) + `</g>`;
    }
    return s;
  }
  function cloudBank(x, y, w, fill = "#fff", o = 1) {
    return `<g opacity="${o}">` + E(x, y, w, w * .3, fill) + C(x - w * .55, y - w * .1, w * .32, fill) + C(x - w * .15, y - w * .32, w * .4, fill) + C(x + w * .35, y - w * .2, w * .36, fill) + C(x + w * .75, y, w * .25, fill) + `</g>`;
  }
  function sea(y, fill = "url(#sea)", r = null) {
    let s = R(0, y, 200, 300 - y, fill);
    for (let i = 1; i <= 3; i++) { const yy = y + i * 11; s += `<path d="M0,${yy} Q50,${yy - 4} 100,${yy} T200,${yy}" fill="none" stroke="${LEAD}" stroke-width=".9"/>`; }
    for (let i = 0; i < 6; i++) { const yy = y + 5 + i * 7, o = r ? r() * 20 : i * 13; s += `<path d="M${f(10 + o)},${yy} q6,-3 12,0 t12,0 M${f(90 + o)},${yy + 2} q6,-3 12,0 t12,0" fill="none" ${S("#d8f0ff", .7)} opacity="${f(.5 - i * .05)}"/>`; }
    return s;
  }
  function rain(r, n, c = "#b8c8e8") { let s = ""; for (let i = 0; i < n; i++) { const x = 20 + r() * 170, y = 55 + r() * 210; s += L(x, y, x - 3, y + 9, c, .7, `opacity=".6"`); } return s; }
  function snow(r, n) { let s = ""; for (let i = 0; i < n; i++) s += C(20 + r() * 160, 55 + r() * 215, .6 + r() * 1.2, "#fff", `opacity=".8"`); return s; }
  function tree(x, y, h, leaf = "url(#leaf)", trunk = "#4a2e18") {
    return R(x - h * .05, y - h * .5, h * .1, h * .5, trunk) + C(x, y - h * .62, h * .3, leaf) + C(x - h * .2, y - h * .5, h * .2, leaf) + C(x + h * .2, y - h * .52, h * .22, leaf) + C(x + h * .05, y - h * .82, h * .18, leaf);
  }
  function castle(x, y, s, fill = "#3a3048", lit = "#ffd27a") {
    return G(`translate(${x} ${y}) scale(${s})`,
      P("M-20,0 V-18 H-16 V-22 H-12 V-18 H-8 V-26 H-4 V-30 L0,-38 L4,-30 V-26 H8 V-18 H12 V-22 H16 V-18 H20 V0Z", fill) + R(-1, -24, 2, 4, lit) + R(-12, -13, 2, 3, lit) + R(10, -13, 2, 3, lit));
  }
  function flowers(r, n, y0, y1, colors) {
    let s = "";
    for (let i = 0; i < n; i++) { const x = 24 + r() * 152, y = y0 + r() * (y1 - y0); s += L(x, y, x, y + 6, "#3a6a2a", .8) + C(x, y, 1.6 + r(), colors[i % colors.length]); }
    return s;
  }
  function rose(x, y, r, c = "#d8304a", hi = "#ff7a8a") {
    let s = "";
    for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180; s += C(x + r * .5 * Math.cos(a), y + r * .5 * Math.sin(a), r * .5, c); }
    return s + C(x, y, r * .38, hi) + C(x, y, r * .16, "#ffd080");
  }
  function lily(x, y, s) { return G(`translate(${x} ${y}) scale(${s})`, L(0, 0, 0, 10, "#3a7a2a", 1) + P("M0,0 C-6,-2 -7,-8 -4,-10 C-3,-6 -1,-4 0,-2 C1,-4 3,-6 4,-10 C7,-8 6,-2 0,0Z", "#fff") + P("M0,-1 C-1,-6 0,-10 0,-12 C1,-10 1,-6 0,-1Z", "#f4f0e4")); }

  // ---------------------------------------------------------------- figures
  // A robed figure standing on (x, y); s = height / 100. opts: robe, under, arms ([[dx,dy],[dx,dy]] hand positions relative to shoulders), crown, halo, hood, hair, beard, nude, facing, belt
  function person(x, y, s, o = {}) {
    const robe = o.nude ? SKIN : o.robe || "url(#robe-major)", skin = o.skin || SKIN;
    let g = "";
    if (o.halo) g += glow(0, -86, 18, "g") + C(0, -86, 12, "none", `${S(GOLD, 1.4)}`);
    if (o.cape) g += P("M-12,-76 Q-26,-30 -28,0 H28 Q26,-30 12,-76Z", o.cape);
    const body = o.rider ? "M-11,-76 Q-14,-56 -14,-38 H14 Q14,-56 11,-76Z"
      : o.seated ? "M-11,-76 Q-15,-52 -17,-36 Q-19,-26 -15,-22 L-14,0 H14 L15,-22 Q19,-26 17,-36 Q15,-52 11,-76Z" : "M-11,-76 Q-15,-40 -21,0 H21 Q15,-40 11,-76Z";
    if (o.rider) g += P("M2,-40 L8,-16 L14,-16 L10,-40Z", o.leg || "url(#steel)") + P("M7,-17 H17 V-12 H7Z", "#3a2414");
    g += P(body, robe);
    if (!o.nude) g += P(o.rider ? "M-6,-70 Q-8,-54 -9,-40 M6,-70 Q8,-54 9,-40" : o.seated ? "M-7,-70 Q-10,-52 -11,-36 M7,-70 Q10,-52 11,-36 M-8,-20 L-8,0 M8,-20 L8,0" : "M-6,-70 Q-9,-36 -13,0 M6,-70 Q9,-36 13,0", "none", `stroke="${LEAD}" stroke-width=".9" opacity=".75"`);
    if (o.ermine && !o.nude) g += P("M-11,-76 Q-15,-52 -17,-36 L-12,-36 Q-10,-52 -6,-74Z M11,-76 Q15,-52 17,-36 L12,-36 Q10,-52 6,-74Z", "#fbf8f0") + [[-13, -60], [-14, -46], [13, -60], [14, -46], [-9, -68], [9, -68]].map(([a, b]) => R(a - .6, b, 1.2, 2.4, INK)).join("");
    if (o.under && !o.nude) g += P(o.rider ? "M-4,-74 L4,-74 L5,-38 L-5,-38Z" : o.seated ? "M-4,-74 L4,-74 L6,-36 L-6,-36Z M-5,-22 L5,-22 L5,0 L-5,0Z" : "M-4,-74 L4,-74 L7,0 L-7,0Z", o.under, `opacity=".9"`);
    if (o.belt) g += R(-12, -48, 24, 3, o.belt);
    if (o.trim && !o.nude && !o.seated && !o.rider) g += P("M-11,-76 Q-15,-40 -21,0 M11,-76 Q15,-40 21,0", "none", S(o.trim, 1.3)) + L(-21, 0, 21, 0, o.trim, 1.6);
    if (o.trim && o.seated && !o.nude) g += L(-14, 0, 14, 0, o.trim, 1.6) + P("M-17,-36 Q0,-30 17,-36", "none", S(o.trim, 1));
    const sleeve = o.nude ? skin : (o.sleeve || robe);
    (o.arms || [[-12, 26], [12, 26]]).forEach(([dx, dy], i) => {
      const sx = i ? 10 : -10, sy = -73;
      g += L(sx, sy, sx + dx, sy + dy, LEAD, 7.4) + L(sx, sy, sx + dx, sy + dy, sleeve, 5.4) + C(sx + dx, sy + dy, 2.6, skin);
    });
    g += R(-2.4, -82, 4.8, 6, skin);
    if (o.hood) g += P("M-10,-80 Q-11,-99 0,-100 Q11,-99 10,-80 L8,-74 H-8Z", o.hood);
    g += E(0, -87, 6.8, 7.6, skin);
    if (o.hair) g += P(o.hairLong ? "M-7.4,-88 Q-8,-97 0,-96.5 Q8,-97 7.4,-88 L9,-70 L5,-74 L5.5,-86 Q0,-92 -5.5,-86 L-5,-74 L-9,-70Z" : "M-7.2,-87 Q-8,-97 0,-96.5 Q8,-97 7.2,-87 Q5,-93 0,-93 Q-5,-93 -7.2,-87Z", o.hair);
    if (o.beard) g += P("M-6,-86 Q-7,-74 0,-68 Q7,-74 6,-86 Q4,-79 0,-79 Q-4,-79 -6,-86Z", o.beard);
    g += C(-2.3, -87.5, .75, INK) + C(2.3, -87.5, .75, INK);
    if (o.crown) g += crown(0, -95, o.crown);
    if (o.extra) g += o.extra;
    return G(`translate(${f(x)} ${f(y)}) scale(${s})${o.flip ? " scale(-1 1)" : ""}`, g);
  }
  function crown(x, y, kind) {
    if (kind === "laurel") return P(`M${x - 8},${y + 3} Q${x},${y - 3} ${x + 8},${y + 3}`, "none", S("#6aa04a", 2.4));
    if (kind === "wreath") return C(x, y + 2, 7.5, "none", `${S("#7ab04a", 2.2)} stroke-dasharray="2 1.2"`);
    if (kind === "stars") { let s = ""; for (let i = 0; i < 12; i++) { const a = (-180 + i * 15) * Math.PI / 180; s += P(starPath(x + 11 * Math.cos(a), y + 4 + 9 * Math.sin(a), 2.2, .8, 6), "#fff2b0"); } return s; }
    if (kind === "moon") return C(x, y - 2, 3.6, "#f4f4ff") + P(`M${x - 4},${y - 6} a5,5 0 1 0 0,8 a4,4 0 1 1 0,-8Z`, "#e0e6ff") + P(`M${x + 4},${y - 6} a5,5 0 1 1 0,8 a4,4 0 1 0 0,-8Z`, "#e0e6ff");
    if (kind === "tiara") return P(`M${x - 7},${y + 4} Q${x - 8},${y - 12} ${x},${y - 16} Q${x + 8},${y - 12} ${x + 7},${y + 4}Z`, GOLD) + L(x - 7, y - 2, x + 7, y - 2, "#a8742a", 1) + L(x - 7.5, y - 7, x + 7.5, y - 7, "#a8742a", 1) + C(x, y - 17, 1.4, GOLD);
    if (kind === "helm") return P(`M${x - 8},${y + 8} V${y + 1} Q${x},${y - 10} ${x + 8},${y + 1} V${y + 8}Z`, "url(#steel)") + R(x - 7, y + 3, 14, 1.6, "#2a2a3a");
    if (kind === "cap") return P(`M${x - 8},${y + 5} Q${x - 9},${y - 4} ${x},${y - 4} Q${x + 10},${y - 3} ${x + 9},${y + 5}Z`, "#b83a2a") + P(`M${x + 4},${y - 3} Q${x + 14},${y - 16} ${x + 18},${y - 10} Q${x + 10},${y - 8} ${x + 6},${y - 1}`, "#fff4e0");
    const tall = kind === "king";
    return P(`M${x - 7.5},${y + 5} L${x - 8.5},${y - (tall ? 6 : 4)} L${x - 4},${y} L${x},${y - (tall ? 9 : 7)} L${x + 4},${y} L${x + 8.5},${y - (tall ? 6 : 4)} L${x + 7.5},${y + 5}Z`, GOLD) +
      C(x, y + 2, 1.3, "url(#gem-ruby)") + C(x - 5, y + 2.4, 1, "url(#gem-sapphire)") + C(x + 5, y + 2.4, 1, "url(#gem-emerald)") + (tall ? L(x, y - 9, x, y - 13, GOLD, 1.2) + L(x - 2, y - 11, x + 2, y - 11, GOLD, 1.2) : "");
  }
  // Four-legged animals standing on (x, y), facing right unless flip. kind: horse | lion | dog | wolf | bull
  function beast(x, y, s, kind, color, o = {}) {
    let g = "";
    const dark = o.dark || "rgba(0,0,0,.25)";
    const leg = (lx, a = 0) => G(`rotate(${a} ${lx} -22)`, R(lx - 2.2, -22, 4.4, 22, color) + R(lx - 2.6, -3, 5.2, 3, dark));
    const isHorse = kind === "horse";
    g += P(isHorse ? "M-30,-28 Q-40,-22 -38,-6" : "M-26,-26 Q-38,-30 -40,-16", "none", S(o.tail || color, kind === "lion" ? 2 : 3.4)) + (kind === "lion" ? C(-40, -15, 2.8, "#8a4a18") : "");
    g += leg(-22, o.run ? 22 : 0) + leg(-15, o.run ? -14 : 0) + leg(16, o.run ? -30 : 0) + leg(22, o.run ? 18 : (o.prance ? -50 : 0));
    g += E(0, -30, 30, 12, color) + E(0, -26, 26, 7, dark, `opacity=".35"`);
    if (o.saddle) g += P("M-14,-41 Q0,-36 12,-41 L12,-22 L-14,-22Z", o.saddle) + R(-16, -26, 30, 3, GOLD);
    if (isHorse) {
      g += P("M18,-36 Q26,-52 32,-62 L40,-58 Q34,-44 30,-30Z", color) + G("rotate(30 40 -58)", E(42, -58, 11, 5.4, color)) + C(48, -54, 1, INK) + P("M30,-64 L33,-71 L35,-63Z", color);
      g += P("M20,-38 Q24,-54 31,-64 Q28,-52 26,-40Z", o.mane || "#f4f4f4") + (o.plume ? P("M32,-64 q4,-10 10,-12 q-2,6 -6,12Z", o.plume) : "");
    } else if (kind === "lion") {
      g += C(28, -44, 15, o.mane || "#c8641e") + spikes(28, -44, 12, 19, 18, o.mane || "#c8641e") + E(32, -42, 9, 8.6, color) + E(38, -39, 4.4, 3.4, "#f0c890") + C(30, -46, 1.1, INK) + C(36, -46, 1.1, INK) + P("M36.5,-41 l2,1.4 l-2,1.4Z", INK);
    } else if (kind === "bull") {
      g += E(30, -34, 9, 8, color) + P("M24,-42 q-8,-8 -4,-14 M36,-42 q8,-8 4,-14", "none", S("#f4ecd8", 2.2)) + C(28, -36, 1, INK) + C(34, -36, 1, INK);
    } else {
      g += P("M18,-36 Q26,-44 30,-50 L36,-44 Q30,-38 28,-30Z", color) + E(36, -48, 9, 5.4, color, `transform="rotate(${kind === "wolf" ? -30 : 10} 36 -48)"`) + P(`M30,-52 L31,-60 L35,-53Z`, color) + C(37, -50, 1, INK);
      if (o.howl) g = G("rotate(-6)", g);
    }
    return G(`translate(${f(x)} ${f(y)}) scale(${s})${o.flip ? " scale(-1 1)" : ""}`, g);
  }
  function wing(x, y, s, side, fill = "url(#wing)") {
    const d = side;
    return G(`translate(${x} ${y}) scale(${s})`, P(`M0,0 C${30 * d},-56 ${74 * d},-60 ${92 * d},-40 L${72 * d},-32 L${86 * d},-22 L${62 * d},-16 L${74 * d},-6 L${48 * d},-2 L${56 * d},8 L${30 * d},6 L${32 * d},16 Z`, fill) +
      P(`M${6 * d},-6 C${30 * d},-40 ${60 * d},-46 ${80 * d},-38`, "none", S("rgba(255,255,255,.5)", 1)));
  }
  function handFromCloud(x, y, s, side = -1) { // cloud at the side, hand reaching inward and up
    return G(`translate(${x} ${y}) scale(${s * -side} ${s})`, cloudBank(0, 0, 18, "#f4f6ff") + P("M8,-6 Q18,-6 26,-10 L30,-12 Q33,-11 32,-8 L30,-6 Q34,-6 34,-2 Q32,2 28,2 L10,4Z", SKIN) + P("M22,-12 Q24,-20 28,-22 Q31,-21 29,-17 L27,-12Z", SKIN) + rays(4, -4, 22, 30, 7, "#fff6d0", .8, -100));
  }

  // ---------------------------------------------------------------- suit symbols, centred on (0,0), about s tall
  function wand(s, leaves = true) {
    const u = s / 2, w = s * .07;
    let g = P(`M${f(-w)},${f(u)} L${f(-w * .7)},${f(-u)} Q0,${f(-u - w)} ${f(w * .7)},${f(-u)} L${f(w)},${f(u)} Q0,${f(u + w)} ${f(-w)},${f(u)}Z`, "url(#wood)");
    [-.55, -.1, .35].forEach(k => g += E(w * .2, k * u, w * .9, w * .5, "#4a2a12"));
    if (leaves) [[-.75, -1], [-.3, 1], [.12, -1], [.6, 1]].forEach(([k, d]) => g += P(`M${f(d * w * .8)},${f(k * u)} q${f(d * s * .1)},${f(-s * .09)} ${f(d * s * .2)},${f(-s * .04)} q${f(-d * s * .08)},${f(s * .07)} ${f(-d * s * .2)},${f(s * .04)}Z`, "url(#leaf)"));
    return g;
  }
  function cup(s) {
    const u = s / 2;
    return P(`M${f(-u * .62)},${f(-u * .8)} Q${f(-u * .66)},${f(-u * .05)} ${f(-u * .12)},${f(u * .12)} L${f(-u * .08)},${f(u * .55)} Q${f(-u * .5)},${f(u * .7)} ${f(-u * .5)},${f(u * .9)} H${f(u * .5)} Q${f(u * .5)},${f(u * .7)} ${f(u * .08)},${f(u * .55)} L${f(u * .12)},${f(u * .12)} Q${f(u * .66)},${f(-u * .05)} ${f(u * .62)},${f(-u * .8)}Z`, GOLD) +
      E(0, -u * .8, u * .62, u * .14, "#6a4418") + E(0, -u * .82, u * .5, u * .09, "#9fd2ff", `opacity=".8"`) +
      L(-u * .58, -u * .45, u * .58, -u * .45, "#8a5a1e", Math.max(.5, s * .02)) + C(0, -u * .2, u * .1, "url(#gem-ruby)") + C(0, u * .38, u * .07, "url(#gem-sapphire)") +
      P(`M${f(-u * .5)},${f(-u * .7)} Q${f(-u * .52)},${f(-u * .2)} ${f(-u * .2)},${f(0)}`, "none", S("rgba(255,255,255,.55)", Math.max(.5, s * .025)));
  }
  function sword(s) {
    const u = s / 2;
    return P(`M0,${f(-u)} L${f(u * .1)},${f(-u * .8)} L${f(u * .09)},${f(u * .42)} L${f(-u * .09)},${f(u * .42)} L${f(-u * .1)},${f(-u * .8)}Z`, "url(#steel)") +
      L(0, -u * .78, 0, u * .38, "rgba(60,70,100,.55)", Math.max(.4, s * .015)) +
      P(`M${f(-u * .42)},${f(u * .38)} Q0,${f(u * .5)} ${f(u * .42)},${f(u * .38)} L${f(u * .4)},${f(u * .5)} Q0,${f(u * .62)} ${f(-u * .4)},${f(u * .5)}Z`, GOLD) +
      R(-u * .06, u * .55, u * .12, u * .32, "#5a2a1a") + C(0, u * .93, u * .09, "url(#gem-amethyst)");
  }
  function pentacle(s) {
    const r = s * .46;
    return C(0, 0, r, GOLD) + C(0, 0, r * .98, "none", `${S("#fff2c0", Math.max(.5, s * .03))} stroke-dasharray="0.1 ${f(r * .2)}" stroke-linecap="round"`) +
      C(0, 0, r * .78, "url(#coin)") + P(starPath(0, 0, r * .7, r * .27, 5), "none", `${S("#7a4a14", Math.max(.6, s * .035))} stroke-linejoin="round"`) +
      P(`M${f(-r * .6)},${f(-r * .45)} A${f(r * .78)},${f(r * .78)} 0 0 1 ${f(r * .3)},${f(-r * .72)}`, "none", S("rgba(255,255,255,.6)", Math.max(.5, s * .03)));
  }
  const SYM = { wands: wand, cups: cup, swords: sword, pentacles: pentacle };
  const at = (x, y, inner, rot = 0, sc = 1) => `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${rot})` : ""}${sc !== 1 ? ` scale(${sc})` : ""}">${inner}</g>`;

  // ---------------------------------------------------------------- minor arcana scenes
  // Sky, celestial body and weather per card: a mood that follows the traditional story of each pip.
  const MOOD = {
    wands:     ["dusk", "day", "dusk", "day", "day", "day", "dusk", "day", "dusk", "storm", "day", "day", "dusk", "day"],
    cups:      ["teal", "day", "day", "day", "dusk", "grey", "day", "night", "night", "teal", "day", "teal", "teal", "teal"],
    swords:    ["mist", "night", "storm", "mist", "storm", "mist", "mist", "grey", "night", "void", "mist", "storm", "mist", "mist"],
    pentacles: ["day", "day", "day", "dusk", "night", "day", "day", "day", "day", "day", "day", "day", "day", "day"],
  };
  function landscape(card, r) {
    const p = PAL[card.suit], m = MOOD[card.suit][card.rank - 1];
    let s = sky(m);
    const night = m === "night" || m === "void";
    if (night) s += stars(r, 34);
    if (m === "night" && card.suit !== "swords") s += glow(150, 84, 28, "m") + C(150, 84, 10, "#f4f2e4") + C(155, 80, 9, "#1a1a44", `opacity=".9"`);
    if (m === "day" || m === "dusk" || m === "teal") { const sx = 40 + r() * 120, sy = m === "dusk" ? 160 : 82 + r() * 20; s += glow(sx, sy, 40, m === "dusk" ? "o" : "s", .9) + C(sx, sy, 9, m === "dusk" ? "#ffd8a0" : "#fff8dc"); }
    if (m === "storm" || m === "grey" || m === "mist") s += clouds(r, 5, 62, 130, m === "mist" ? "#eef2fa" : "#6a6a80", .75);
    else if (!night) s += clouds(r, 3, 70, 130, "#fff", .55);
    const base = 214 + r() * 12;
    if (card.suit === "cups") s += mountains(r, base - 18, 34, "#2e4a6a", 5, "#dfe8f6") + sea(base - 6, "url(#sea)", r) + hills(r, base + 30, 10, p.ground);
    else if (card.suit === "swords") s += mountains(r, base - 6, 58, "#4a4e66", 5, "#e8ecf6") + mountains(r, base + 16, 30, "#33364a") + hills(r, base + 28, 10, p.ground);
    else if (card.suit === "wands") s += mountains(r, base - 12, 40, "#7a4a3a", 4) + hills(r, base, 22, "#b8783a") + hills(r, base + 26, 12, p.ground);
    else s += hills(r, base - 14, 18, "#5a8a3a") + castle(40 + r() * 120, base - 10, .7, "#4a5a3a") + hills(r, base + 6, 14, "#3e6a2c") + hills(r, base + 30, 8, p.ground);
    if (card.suit === "pentacles" && !night) for (let i = 0; i < 3; i++) s += tree(30 + r() * 140, base + 14 + r() * 10, 22 + r() * 10);
    if (card.suit === "wands" || card.suit === "pentacles") s += flowers(r, 10, 250, 272, card.suit === "wands" ? ["#ffd36a", "#ff8a4a"] : ["#ffe27a", "#f8f0f0", "#e86a8a"]);
    if (card.suit === "cups") s += lily(40, 264, .9) + lily(158, 268, .8);
    if (m === "storm" && card.suit === "swords") s += rain(r, 40);
    if (card.id === "pentacles-05") s += snow(r, 60);
    return s;
  }

  const PIPS = {
    2: [[0, -.55], [0, .55]],
    3: [[0, -.7], [0, 0], [0, .7]],
    4: [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]],
    5: [[-.5, -.58], [.5, -.58], [0, 0], [-.5, .58], [.5, .58]],
    6: [[-.5, -.66], [.5, -.66], [-.5, 0], [.5, 0], [-.5, .66], [.5, .66]],
    7: [[-.5, -.7], [.5, -.7], [0, -.36], [-.5, 0], [.5, 0], [-.5, .7], [.5, .7]],
    8: [[-.5, -.75], [.5, -.75], [-.5, -.25], [.5, -.25], [-.5, .25], [.5, .25], [-.5, .75], [.5, .75]],
    9: [[-.5, -.76], [.5, -.76], [-.5, -.25], [.5, -.25], [0, 0], [-.5, .25], [.5, .25], [-.5, .76], [.5, .76]],
    10: [[-.5, -.78], [.5, -.78], [0, -.52], [-.5, -.26], [.5, -.26], [-.5, .26], [.5, .26], [0, .52], [-.5, .78], [.5, .78]],
  };
  const CX = 100, CY = 172, HW = 46, HH = 84;      // pip box for aces and courts
  const VX = 100, VY = 138, VW = 48, VH = 62;       // pip box above a story scene

  // ---- props for the story scenes
  const ship = (x, y, s) => G(`translate(${x} ${y}) scale(${s})`, P("M-14,0 L14,0 L10,6 L-10,6Z", "#4a2e18") + L(0, 0, 0, -18, "#4a2e18", 1.2) + P("M1,-17 Q10,-10 1,-2Z", "#f4ecd8") + P("M-1,-15 Q-8,-9 -1,-3Z", "#e8dcc4"));
  const wall = (y, h = 40) => R(20, y, 160, h, "url(#stone)") + Array.from({ length: 9 }, (_, i) => R(20 + i * 18, y - 6, 10, 7, "url(#stone)")).join("") + L(20, y + h / 2, 180, y + h / 2, "rgba(0,0,0,.18)", .6);
  const tent = (x, y, s, c) => G(`translate(${x} ${y}) scale(${s})`, P("M-14,0 L0,-20 L14,0Z", c) + P("M0,-20 L-3,0 H3Z", "rgba(0,0,0,.3)") + L(0, -20, 0, -25, "#4a2e18", 1));
  const archway = (x, y, w, h, fill = "url(#stone)") => P(`M${x - w / 2},${y} V${y - h + w / 2} A${w / 2},${w / 2} 0 0 1 ${x + w / 2},${y - h + w / 2} V${y} H${x + w / 2 - 6} V${y - h + w / 2} A${w / 2 - 6},${w / 2 - 6} 0 0 0 ${x - w / 2 + 6},${y - h + w / 2} V${y}Z`, fill);
  const stained = (x, y) => P(`M${x - 18},${y + 20} V${y} A18,18 0 0 1 ${x + 18},${y} V${y + 20}Z`, "#1a1430", S(GOLD, 1)) + [["#d8303a", -10], ["#3a6ad8", 0], ["#e8c040", 10]].map(([c, dx]) => R(x + dx - 4, y - 6, 8, 24, c, `opacity=".85"`)).join("") + glow(x, y + 6, 26, "g", .6);
  const rainbow = () => ["#e84a4a", "#f0a040", "#f0e060", "#6ac05a", "#4a8ae8", "#8a5ad8"].map((c, i) => `<path d="M${30 + i * 3},214 A${70 - i * 3},${120 - i * 3} 0 0 1 ${170 - i * 3},214" fill="none" stroke="${c}" stroke-width="3" opacity=".75"/>`).join("");
  const bandage = `<path d="M-7,-90 Q0,-94 7,-90" fill="none" stroke="#fff" stroke-width="3"/>`;
  const blind = `<rect x="-7" y="-90" width="14" height="3.4" fill="#fbf8f0"/>`;
  const handsFace = `<ellipse cx="0" cy="-86" rx="7" ry="5" fill="${SKIN2}"/>`;
  const ropes = `<path d="M-14,-70 L14,-60 M-15,-55 L15,-45 M-16,-40 L16,-30 M-18,-24 L18,-14" stroke="#c8a878" stroke-width="1.6"/>`;
  const R1 = "url(#robe-wands)", R2 = "url(#robe-cups)", R3 = "url(#robe-swords)", R4 = "url(#robe-pentacles)", RW = "url(#robe-white)", RG = "url(#robe-grey)", RR = "url(#robe-royal)", RM = "url(#robe-major)";
  const DOWN = [[-4, 26], [4, 26]], UP = [[-12, -24], [12, -24]], OUT = [[-20, 4], [20, 4]];

  // Small scenes along the bottom of the numbered cards, after the traditional story of each card.
  const VIG = {
    wands: {
      2: () => wall(246, 40) + person(84, 250, .62, { robe: R1, under: "#f4ecd8", hair: "#6a3a1a", crown: "cap", arms: [[16, 10], [-4, 26]], extra: C(26, -63, 6, "url(#gem-sapphire)") }),
      3: () => sea(222) + ship(60, 236, .8) + ship(140, 232, .6) + ship(110, 244, .9) + P("M60,290 L84,252 L150,262 L170,290Z", "#6a3a20") + person(122, 262, .66, { robe: R1, cape: RR, hair: "#6a3a1a", arms: DOWN }),
      4: () => castle(100, 236, 1.2, "#8a5a3a") + P("M40,140 Q100,120 160,140", "none", S("#5aa04a", 3)) + rose(70, 132, 4) + rose(100, 126, 4, "#f0c040", "#fff0a0") + rose(130, 132, 4) +
        person(76, 272, .6, { robe: R2, hair: "#e8b050", hairLong: true, arms: UP }) + person(120, 272, .6, { robe: R1, hair: "#6a3a1a", hairLong: true, arms: UP }),
      5: () => [52, 82, 112, 142].map((x, i) => person(x, 272, .55, { robe: [R1, R2, R4, RW][i], hair: ["#6a3a1a", "#e8b050", "#3a2414", "#a86a3a"][i], arms: i % 2 ? [[-16, -16], [6, 20]] : [[16, -18], [-6, 20]] })).join(""),
      6: () => beast(98, 272, .9, "horse", "#f4f2ec", { saddle: R2 }) + person(94, 246, .6, { rider: true, robe: R1, crown: "laurel", hair: "#e8b050", arms: [[-4, 18], [10, -20]] }) +
        [40, 60, 150].map(x => person(x, 280, .5, { robe: RG, hair: "#3a2414", arms: [[-6, -20], [6, -22]] })).join(""),
      7: () => P("M20,290 L40,244 Q100,228 160,244 L180,290Z", "#7a4a2a") + person(100, 248, .66, { robe: R4, hair: "#3a2414", arms: [[12, -18], [-12, 14]] }),
      8: () => P("M20,250 Q60,240 100,254 Q140,268 180,256 V290 H20Z", "url(#sea)") + castle(146, 236, .8, "#6a3a24"),
      9: () => person(114, 272, .72, { robe: R1, under: "#f4ecd8", hair: "#3a2414", arms: [[-10, 4], [-6, 24]], extra: bandage }),
      10: () => castle(40, 248, .8, "#6a3a24") + G("rotate(14 120 272)", person(120, 272, .66, { robe: R1, hair: "#3a2414", arms: [[-18, -10], [-14, -6]] })),
    },
    cups: {
      2: () => person(66, 272, .66, { robe: R1, under: "#f4ecd8", hair: "#3a2414", crown: "wreath", arms: [[22, 0], [4, 24]] }) + person(134, 272, .66, { robe: R2, under: "#f4ecd8", hair: "#e8b050", hairLong: true, crown: "wreath", arms: [[-4, 24], [-22, 0]] }) +
        L(100, 210, 100, 196, GOLD, 1.4) + wing(100, 200, .12, -1, "#e85a3a") + wing(100, 200, .12, 1, "#e85a3a") + C(100, 194, 4, "#e0902e"),
      3: () => [62, 100, 138].map((x, i) => person(x, 274, .6, { robe: [RW, R1, R4][i], hair: ["#e8b050", "#6a3a1a", "#3a2414"][i], hairLong: true, crown: "wreath", arms: i === 1 ? UP : i ? [[-14, -24], [6, 20]] : [[-6, 20], [14, -24]] })).join("") + flowers(rng("c3"), 10, 262, 276, ["#e85a6a", "#f0e060"]),
      4: () => tree(150, 272, 70) + person(118, 274, .62, { seated: true, robe: R4, hair: "#3a2414", arms: [[10, 10], [-10, 10]] }) + G("translate(40 176) scale(.8)", handFromCloud(0, 0, 1, -1)),
      5: () => P("M120,248 L160,236 L180,240 L180,246 L162,244 L124,256Z", "url(#stone)") + castle(170, 236, .7, "#3a3a50") + person(76, 274, .82, { robe: "#141420", hood: "#141420", arms: [[-4, 26], [4, 26]] }),
      6: () => castle(150, 240, 1, "#6a6a7a") + person(80, 274, .55, { robe: R1, hair: "#e8b050", crown: "cap", arms: [[14, -6], [-4, 18]] }) + person(116, 274, .46, { robe: RW, hair: "#e8b050", hairLong: true, arms: [[-10, -6], [6, 18]] }) + flowers(rng("c6"), 6, 228, 240, ["#fff", "#f8f0a0"]),
      7: () => person(100, 300, .9, { robe: "#141420", hair: "#141420", arms: [[-12, -10], [12, -10]] }) + clouds(rng("c7"), 4, 110, 210, "#fff", .5),
      8: () => P("M90,252 L140,214 L180,230 L180,290 H90Z", "#3a3a54") + person(132, 236, .48, { robe: RR, hood: RR, arms: [[-4, 26], [14, 14]], extra: L(24, -64, 30, 0, "#5a3a20", 1.6) }),
      9: () => P("M30,216 Q100,196 170,216 V226 H30Z", "#5a2a4a") + person(100, 276, .74, { seated: true, robe: R1, under: "#f4ecd8", hair: "#3a2414", crown: "cap", arms: [[10, 10], [-10, 10]] }),
      10: () => rainbow() + person(78, 274, .62, { robe: R2, hair: "#6a3a1a", arms: [[-4, 24], [-14, -22]] }) + person(104, 274, .6, { robe: R1, hair: "#e8b050", hairLong: true, arms: [[14, -22], [4, 24]] }) +
        person(136, 274, .38, { robe: RW, hair: "#e8b050", arms: UP }) + person(154, 274, .36, { robe: R4, hair: "#6a3a1a", arms: UP }) + castle(46, 236, .8, "#6a6a8a"),
    },
    swords: {
      2: () => sea(226) + R(84, 258, 32, 16, "url(#stone)") + person(100, 262, .72, { seated: true, robe: RW, hair: "#6a3a1a", hairLong: true, arms: [[16, -6], [-16, -6]], extra: blind }),
      4: () => archway(100, 276, 120, 100, "url(#stone)") + R(46, 248, 108, 24, "url(#stone)") + G("translate(100 246) rotate(-90)", person(0, 40, .62, { robe: "url(#steel)", arms: [[8, -12], [-8, -12]] })),
      5: () => sea(232) + person(70, 274, .72, { robe: R1, under: "#f4ecd8", hair: "#e8b050", arms: [[-14, 14], [14, 14]] }) + person(140, 262, .42, { robe: RG, hair: "#3a2414", arms: DOWN }) + person(160, 266, .44, { robe: R4, hair: "#6a3a1a", arms: [[4, 20], [-14, 4]] }),
      6: () => sea(222) + P("M50,256 Q100,272 150,256 L144,266 Q100,278 56,266Z", "#4a2e18") + person(126, 256, .58, { robe: "#2a2a40", hair: "#3a2414", arms: [[18, -16], [16, -10]], extra: L(30, -96, 42, 20, "#5a3a20", 1.6) }) +
        person(84, 258, .42, { robe: "#5a4a6a", hood: "#5a4a6a", arms: DOWN }) + person(98, 258, .28, { robe: RW, hair: "#e8b050", arms: DOWN }),
      7: () => tent(46, 246, 1.1, "#c8a060") + tent(74, 240, .9, "#d8b878") + tent(160, 244, 1, "#b88a50") + person(112, 272, .68, { robe: R1, under: "#f4ecd8", crown: "cap", hair: "#3a2414", arms: [[16, -6], [-16, -4]] }),
      8: () => castle(150, 226, 1, "#5a5a70") + R(20, 262, 160, 20, "rgba(60,80,110,.6)") + person(100, 272, .78, { robe: RR, hair: "#3a2414", hairLong: true, arms: [[-6, 20], [6, 20]], extra: blind + ropes }),
      9: () => R(40, 236, 120, 20, "#4a3a2a") + R(40, 226, 120, 12, "url(#robe-major)") + R(34, 214, 8, 46, "#4a3a2a") + person(76, 232, .58, { robe: RW, hair: "#3a2414", arms: [[8, -16], [-8, -16]], extra: handsFace }) + R(76, 226, 84, 10, "#2a1a4a"),
      10: () => sea(236, "url(#sea)") + G("translate(146 266) rotate(-88)", person(0, 0, .7, { robe: RR, hair: "#3a2414", arms: [[-10, 20], [10, 20]] })) + glow(100, 236, 46, "o", .8),
    },
    pentacles: {
      2: () => sea(226) + ship(56, 238, .9) + ship(150, 232, .7) + person(100, 276, .7, { robe: R1, under: R4, crown: "cap", hair: "#6a3a1a", arms: [[-16, -18], [16, -18]] }),
      3: () => archway(100, 276, 150, 130, "url(#stone)") + R(110, 232, 6, 44, "url(#wood)") + R(104, 230, 20, 4, "url(#wood)") + person(124, 230, .5, { robe: R4, hair: "#3a2414", arms: [[-14, -14], [-12, -6]] }) +
        person(58, 276, .58, { robe: RG, hood: RG, arms: [[14, 4], [16, 2]] }) + person(80, 276, .58, { robe: R1, cape: RM, hair: "#6a3a1a", arms: [[12, 0], [6, 20]], extra: R(18, -78, 10, 14, "#f4ecd8") }),
      4: () => castle(40, 236, .9, "#4a5a3a") + castle(160, 232, 1, "#4a5a3a") + R(80, 262, 40, 12, "url(#stone)") + person(100, 266, .72, { seated: true, robe: RR, crown: "king", hair: "#3a2414", arms: [[10, -6], [-10, -6]] }),
      5: () => stained(154, 206) + R(20, 236, 160, 54, "#e8ecf4") + person(76, 276, .64, { robe: "#4a4a58", hood: "#4a4a58", arms: [[-4, 24], [6, 20]] }) + person(128, 276, .62, { robe: "#5a4a3a", hair: "#3a2414", arms: [[-12, 10], [4, 24]], extra: L(-16, -60, -18, 0, "#6a4a2a", 1.6) + bandage }),
      6: () => person(100, 274, .74, { robe: RR, under: "#f4ecd8", crown: "cap", hair: "#3a2414", arms: [[-18, -4], [16, -18]], extra: pan(28, -94).replace(/url\(#gold\)/g, GOLD) }) + person(52, 280, .52, { robe: RG, hair: "#3a2414", arms: [[14, -14], [16, -10]] }) + person(150, 280, .52, { robe: "#5a4a3a", hair: "#6a3a1a", arms: [[-14, -14], [-16, -10]] }),
      7: () => P("M24,250 Q60,214 100,240 Q74,262 24,262Z", "url(#leaf)") + person(132, 274, .7, { robe: R1, under: "#6a8aa8", hair: "#3a2414", arms: [[-14, 6], [-12, 10]], extra: L(-26, -40, -24, 0, "#5a3a20", 1.6) + R(-30, -2, 12, 3, "#8a8a96") }),
      8: () => castle(40, 232, .8, "#4a5a3a") + R(104, 252, 50, 6, "url(#wood)") + R(108, 258, 4, 18, "#5a3418") + R(146, 258, 4, 18, "#5a3418") + person(84, 276, .62, { seated: true, robe: R1, hair: "#3a2414", arms: [[18, -8], [16, -4]] }),
      9: () => [40, 60, 140, 160].map((x, i) => tree(x, 262, 48, "url(#leaf)")).join("") + [46, 150].map(x => C(x, 236, 2.4, "#6a2a6a") + C(x + 4, 240, 2.4, "#6a2a6a") + C(x - 3, 241, 2.4, "#6a2a6a")).join("") +
        person(100, 276, .76, { robe: "url(#robe-fool)", crown: "wreath", hair: "#e8b050", hairLong: true, arms: [[14, -14], [-6, 22]], extra: P("M24,-96 q6,-8 10,-2 q-2,6 -10,2Z", "#6a4a2a") }),
      10: () => archway(124, 276, 90, 110, "url(#stone)") + person(52, 276, .64, { seated: true, robe: "url(#robe-fool)", cape: RR, hair: "#f0f0f0", beard: "#f0f0f0", arms: [[10, 8], [-8, 10]] }) +
        beast(62, 284, .36, "dog", "#f0ecdc") + person(118, 276, .58, { robe: R2, hair: "#3a2414", arms: DOWN }) + person(140, 276, .56, { robe: R1, hair: "#e8b050", hairLong: true, arms: DOWN }) + person(130, 278, .3, { robe: RW, hair: "#e8b050", arms: UP }),
    },
  };

  function pipsCard(card, r) {
    const n = card.rank, sym = SYM[card.suit], vig = VIG[card.suit] && VIG[card.suit][n];
    const big = !vig;
    const cx = big ? CX : VX, cy = big ? CY : VY, hw = big ? HW : VW, hh = big ? HH : VH;
    const sz = (n <= 3 ? 50 : n <= 6 ? 40 : 32) * (big ? 1.12 : 1) * (card.suit === "pentacles" || card.suit === "cups" ? .9 : 1);
    let s = landscape(card, r);
    if (card.suit === "swords" && n === 3) s += P(`M${CX},${CY + 34} C${CX - 54},${CY - 4} ${CX - 30},${CY - 48} ${CX},${CY - 22} C${CX + 30},${CY - 48} ${CX + 54},${CY - 4} ${CX},${CY + 34}Z`, "url(#heart)") + P(`M${CX - 22},${CY - 24} Q${CX - 30},${CY - 10} ${CX - 20},${CY}`, "none", S("rgba(255,255,255,.5)", 1.6));
    if (vig) s += vig(r);
    const tilt = card.suit === "wands" ? (n === 8 ? 40 : 12) : 0;
    const pos = card.suit === "pentacles" && n === 2 ? [[-.45, -.3], [.45, .3]] : PIPS[n];
    if (card.suit === "pentacles" && n === 2) s += G(`translate(${cx} ${cy})`, lemn(0, 0, 36, "#3a8a3a", 3.4));
    pos.forEach(([x, y], i) => {
      const px = cx + x * hw, py = cy + y * hh, rot = n === 8 && card.suit === "wands" ? tilt : tilt ? (i % 2 ? tilt : -tilt) : card.suit === "swords" && n === 3 ? (i - 1) * 32 : 0;
      s += glow(px, py, sz * .62, "w", .32) + at(px, py, sym(sz), rot);
    });
    return s;
  }

  function aceCard(card, r) {
    let s = landscape(card, r);
    const sym = SYM[card.suit], k = card.suit;
    s += glow(CX, 150, 74, "g") + spikes(CX, 150, 34, 70, 24, "rgba(255,240,190,.28)", 7.5);
    s += rays(CX, 150, 30, 76, 48, "rgba(255,240,190,.45)", .5);
    if (k === "cups") {
      for (let i = 0; i < 5; i++) s += P(`M${CX - 12 + i * 6},${118} Q${CX - 40 + i * 20},${200} ${CX - 50 + i * 25},${252}`, "none", `${S("#bfe8ff", 1)} opacity=".8"`);
      s += at(CX, 98, P("M0,0 q-10,-4 -16,2 q8,-2 12,4 q-6,4 -2,8 q2,-6 6,-6 q4,0 6,6 q4,-4 -2,-8 q4,-6 12,-4 q-6,-6 -16,-2Z", "#fff") + C(0, -2, 2, "#fff"));
      s += lily(60, 254, 1.2) + lily(140, 256, 1.1);
    }
    if (k === "pentacles") s += P(`M60,282 V236 Q60,212 100,212 Q140,212 140,236 V282 H130 V238 Q130,222 100,222 Q70,222 70,238 V282Z`, "#2e5a24") + flowers(r, 16, 214, 238, ["#ff7a8a", "#ffe27a"]);
    if (k === "swords") s += P(`M${CX - 30},${88} Q${CX - 44},${110} ${CX - 30},${124}`, "none", S("#7ab04a", 2.4)) + P(`M${CX + 30},${88} Q${CX + 44},${110} ${CX + 30},${124}`, "none", S("#4a8a3a", 2.4)) + crown(CX, 82, "king");
    if (k === "wands") s += castle(150, 246, 1, "#5a2e1a");
    for (let i = 0; i < 6; i++) s += P(`M${f(54 + r() * 92)},${f(80 + r() * 140)} q-2.5,5 0,8 q2.5,-3 0,-8Z`, "#ffe9a0", `opacity=".9"`);
    const big = k === "pentacles" ? 84 : k === "cups" ? 82 : 128;
    s += at(CX, 156, sym(big), k === "wands" ? 8 : 0);
    s += handFromCloud(k === "swords" || k === "pentacles" ? 46 : 38, k === "pentacles" ? 182 : 210, 1.25, -1);
    return s;
  }

  function courtCard(card, r) {
    const p = PAL[card.suit], k = card.suit, rank = card.rank, sym = SYM[k];
    let s = landscape(card, r);
    const symS = k === "pentacles" ? 34 : k === "cups" ? 34 : 54;
    const trim = "#e8c86a";
    const motif = { wands: "#e85a2a", cups: "#5aa8e8", swords: "#b8c8e8", pentacles: "#e8c86a" }[k];
    if (rank >= 13) { // throne
      s += P(`M58,262 V124 Q58,104 100,98 Q142,104 142,124 V262Z`, "url(#stone)") + P(`M58,124 Q58,104 100,98 Q142,104 142,124`, "none", S(GOLD, 2.2));
      s += at(100, 116, k === "cups" ? cup(18) : k === "pentacles" ? pentacle(16) : k === "wands" ? P("M-8,4 q4,-14 8,-6 q4,-10 8,6 q-8,-6 -16,0Z", "#ff6a2a") : P("M-10,0 q10,-14 20,0 q-10,-4 -20,0Z", "#d8e0f0"));
      s += R(52, 252, 96, 12, "url(#stone)") + L(52, 252, 148, 252, GOLD, 1);
    }
    if (rank === 12) {
      const horse = { wands: "#b8642a", cups: "#f4f2ec", swords: "#c8ccd8", pentacles: "#2a2420" }[k];
      s += beast(96, 262, 1.55, "horse", horse, { run: k === "swords" || k === "wands", prance: k === "wands", saddle: p.robe, mane: k === "pentacles" ? "#5a4a40" : "#f8f8f8", dark: "rgba(0,0,0,.3)" });
      s += person(90, 236, .9, { rider: true, robe: p.robe, sleeve: "url(#steel)", leg: "url(#steel)", under: "url(#steel)", crown: "helm", arms: [[-6, 18], [18, -10]], extra: k === "cups" ? wing(-6, -95, .12, -1, "#fff") + wing(6, -95, .12, 1, "#fff") : P("M0,-104 q-4,-14 -14,-16 q6,8 6,14Z", motif) });
      s += at(k === "swords" ? 128 : 122, k === "swords" ? 136 : 150, sym(symS * (k === "swords" ? 1.4 : 1)), k === "swords" ? 30 : k === "wands" ? 10 : 0);
      return s;
    }
    if (rank === 11) {
      s += person(96, 262, 1.6, { robe: p.robe, under: "#f4ecd8", crown: "cap", hair: "#6a3a1a", trim, belt: GOLD, arms: [[-8, 22], [16, -16]] });
      s += glow(132, 124, 22, "w", .5) + at(132, 124, sym(symS), k === "wands" ? 6 : 0);
      return s;
    }
    // Queen / King, seated
    const king = rank === 14;
    s += person(100, 258, 1.7, { seated: true, robe: p.robe, cape: king ? "url(#robe-royal)" : null, under: "#f4ecd8", crown: king ? "king" : "queen", hair: king ? "#e8e0d0" : "#6a3a1a", hairLong: !king, beard: king ? "#e8e0d0" : null, trim, ermine: true, arms: [[-10, 18], [16, -6]] });
    s += glow(128, 172, 20, "w", .5) + at(128, 170, sym(symS * .9), k === "wands" ? 6 : 0);
    if (k === "wands" && !king) s += C(80, 222, 4, "#f8d040") + rays(80, 222, 5, 8, 10, "#f8d040", 1.2);
    if (k === "cups" && king) s += sea(240, "url(#sea)", r) + at(42, 246, P("M0,0 q8,-12 16,-4 q6,-10 10,0 q-4,6 -12,4 q-8,6 -14,0Z", "#a8b8d8"));
    if (k === "pentacles") s += flowers(r, 12, 236, 252, ["#ff7a8a", "#ffe27a"]);
    return s;
  }

  // ---------------------------------------------------------------- Major Arcana scenes
  function major(n, r) {
    const W = "#fbf7ee", RED = "url(#robe-wands)", BLUE = "url(#robe-cups)", PUR = "url(#robe-major)";
    switch (n) {
      case 0: return sky("day") + glow(150, 82, 40, "s") + C(150, 82, 12, "#fff8dc") + spikes(150, 82, 14, 24, 16, "#fff1b0") +
        mountains(r, 200, 60, "#8ea0c8", 5, "#fff") + P("M20,212 Q70,204 120,212 L132,222 L128,290 H0 V212Z", "url(#gr-pentacles)") + P("M128,222 L136,232 L132,290", "#3a3a2a") +
        person(98, 222, 1.12, { robe: "url(#robe-fool)", under: W, crown: "laurel", hair: "#e8c060", arms: [[-14, -4], [14, 18]], trim: "#e8c86a", belt: GOLD,
          extra: L(-24, -78, 4, -102, "#5a3a1a", 2) + E(4, -104, 6, 5, "url(#robe-wands)") + rose(-24, -78, 3, "#fff", "#fff") + P("M10,-94 q12,-6 18,4", "none", S("#e83a3a", 2)) }) +
        beast(70, 222, .45, "dog", "#f4f2ec", { flip: true, prance: true });
      case 1: return sky("gold") + glow(100, 120, 80, "g") +
        [40, 60, 80, 120, 140, 160].map((x, i) => rose(x, 62 + (i % 2) * 6, 5)).join("") + [36, 64, 136, 164].map(x => lily(x, 244, 1.1)).join("") +
        person(100, 232, 1.4, { robe: RED, under: W, hair: "#3a2414", belt: "url(#coin)", trim: "#e8c86a", arms: [[10, -30], [-8, 30]], extra: lemn(0, -104, 8, GOLD, 1.6) + L(20, -103, 20, -128, "#fff", 2.6) }) +
        R(30, 226, 140, 8, "url(#wood)") + R(36, 234, 6, 40, "#5a3418") + R(158, 234, 6, 40, "#5a3418") +
        at(52, 214, wand(22, false), 70) + at(82, 214, cup(20)) + at(116, 212, sword(26), 90) + at(146, 216, pentacle(18));
      case 2: return sky("night") + stars(r, 20) + sea(206, "url(#sea)", r) +
        P("M48,74 H152 V250 H48Z", "url(#veil)") + panes(74, 250, 3, 5) + C(70, 104, 5, "#c8203a") + C(130, 104, 5, "#c8203a") + C(100, 136, 5, "#c8203a") + C(70, 168, 5, "#c8203a") + C(130, 168, 5, "#c8203a") +
        pillar(30, 74, 196, "B", true) + pillar(152, 74, 196, "J", false) +
        person(100, 262, 1.55, { robe: BLUE, under: W, crown: "moon", arms: [[-8, 22], [8, 22]], trim: "#bfe0ff", extra: P("M-10,-60 L10,-60 L6,-44 L-6,-44Z", W) + TX(0, -49, "TORA", 4.4, "#1a2a4a") + P("M-6,-70 h12 M0,-76 v12", "none", S("#1a2a4a", 1.4)) }) +
        P("M76,262 a24,9 0 0 0 48,0 a24,6 0 0 1 -48,0Z", "#f4f2ff");
      case 3: return sky("day") + glow(150, 90, 40, "s") + C(150, 90, 9, "#fff8dc") +
        hills(r, 170, 10, "#3e6a2c") + [36, 56, 160].map(x => tree(x, 176, 38, "url(#leaf)")).join("") + P("M140,150 Q146,190 136,222", "none", S("#cfeaff", 4)) +
        P("M20,226 Q100,214 180,226 V290 H20Z", "#c8a040") + Array.from({ length: 22 }, (_, i) => L(24 + i * 7, 236 + (i % 3) * 8, 26 + i * 7, 226 + (i % 3) * 8, "#f0d070", 1.6)).join("") +
        P("M58,226 V150 Q58,134 100,130 Q142,134 142,150 V226Z", "#b8303a") +
        person(100, 230, 1.45, { seated: true, robe: "url(#robe-white)", under: "#e8e0d0", crown: "stars", hair: "#e8b050", hairLong: true, arms: [[-8, 20], [12, -12]], extra: L(22, -86, 22, -60, GOLD, 1.6) + C(22, -88, 2.4, GOLD) + [[-6, -60], [5, -52], [-4, -38], [6, -30]].map(([a, b]) => C(a, b, 2, "#d84a3a")).join("") }) +
        G("translate(130 214)", P("M0,10 C-14,0 -12,-12 0,-6 C12,-12 14,0 0,10Z", GOLD) + C(0, -3, 3, "none", S("#7a4a14", 1)) + L(0, 0, 0, 6, "#7a4a14", 1));
      case 4: return sky("dusk") + mountains(r, 230, 100, "#8a3a2a") + mountains(r, 246, 50, "#5a1e18") + P("M0,240 Q60,246 100,236 Q150,228 200,240 V290 H0Z", "#3a1810") +
        P("M48,262 V110 H152 V262Z", "url(#stone)") + ram(48, 112) + ram(152, 112, -1) + ram(100, 104, 0) + ram(48, 200) + ram(152, 200, -1) +
        person(100, 262, 1.6, { seated: true, robe: RED, sleeve: "url(#steel)", under: "url(#steel)", crown: "king", hair: "#e8e8e8", beard: "#f0f0f0", trim: "#e8c86a", arms: [[-12, 8], [12, -10]],
          extra: C(-22, -66, 4, GOLD) + C(22, -84, 3, "none", S(GOLD, 1.6)) + L(22, -81, 22, -60, GOLD, 1.8) + L(18, -76, 26, -76, GOLD, 1.6) });
      case 5: return sky("grey") + R(20, 50, 160, 240, "url(#stone)") + panes(40, 290, 4, 7) + pillar(28, 74, 186, "", false, "#8a8a96") + pillar(154, 74, 186, "", false, "#8a8a96") +
        P("M44,250 V110 H156 V250Z", "#6a6a78") +
        person(100, 236, 1.5, { seated: true, robe: RED, under: "#f0e8e8", crown: "tiara", trim: "#e8c86a", arms: [[-14, -8], [10, -16]],
          extra: L(-24, -84, -24, -50, GOLD, 1.6) + L(-29, -80, -19, -80, GOLD, 1.3) + L(-28, -75, -20, -75, GOLD, 1.3) + L(-27, -70, -21, -70, GOLD, 1.3) }) +
        key(86, 260, 25) + key(114, 260, -25) +
        person(58, 290, .9, { robe: "url(#robe-roses)", hair: "#6a4a2a", arms: [[4, 14], [4, 14]] }) + person(142, 290, .9, { robe: "url(#robe-lilies)", hair: "#6a4a2a", arms: [[-4, 14], [-4, 14]] });
      case 6: return sky("day") + glow(100, 80, 60, "s") + C(100, 74, 16, "#fff6c8") + spikes(100, 74, 18, 34, 20, "#ffe48a") +
        cloudBank(100, 126, 34, "#b89ad8") + wing(100, 112, .55, -1) + wing(100, 112, .55, 1) + person(100, 128, .62, { robe: "url(#robe-major)", hair: "#c83a2a", hairLong: true, arms: [[-14, -6], [14, -6]] }) +
        P("M78,250 L100,170 L122,250Z", "#7a8ab0") + hills(r, 246, 8, "url(#gr-pentacles)") +
        tree(40, 230, 70, "url(#flame)", "#5a3418") + tree(160, 230, 70, "url(#leaf)", "#5a3418") + [150, 168, 158].map((x, i) => C(x, 196 + i * 8, 2.2, "#d82a2a")).join("") + P("M164,232 q-6,-10 0,-18 q6,-8 0,-16", "none", S("#5aa03a", 2)) +
        person(62, 264, 1.05, { nude: true, hair: "#c8a050", arms: [[-4, 24], [16, 8]] }) + person(138, 264, 1.05, { nude: true, hair: "#e8b050", hairLong: true, arms: [[-14, -6], [4, 24]] });
      case 7: return sky("day") + clouds(r, 2, 70, 100, "#fff", .7) + castle(50, 200, 1.1, "#7a8090", "#ffd27a") + castle(150, 196, 1.2, "#7a8090") + sea(204, "url(#sea)", r) +
        P("M44,96 H156 L150,112 H50Z", "url(#robe-cups)") + stars(r, 8, 98, 110, "#fff") + L(52, 112, 52, 210, GOLD, 2) + L(148, 112, 148, 210, GOLD, 2) +
        person(100, 200, 1.3, { robe: "url(#steel)", under: "url(#robe-wands)", crown: "king", hair: "#c8a060", arms: [[-4, 20], [16, -12]], extra: P(starPath(0, -102, 4, 1.6, 8), "#fff4c0") + L(26, -84, 32, -110, "#fff", 2.2) }) +
        R(46, 190, 108, 42, "url(#stone)") + C(100, 210, 9, "url(#robe-wands)") + wing(100, 210, .14, -1, GOLD) + wing(100, 210, .14, 1, GOLD) +
        sphinx(64, 272, "#151320") + sphinx(136, 272, "#f6f2e6");
      case 8: return sky("gold") + glow(100, 130, 70, "w") + mountains(r, 222, 60, "#6a86b8", 5, "#eef") + hills(r, 238, 10, "url(#gr-pentacles)") + flowers(r, 14, 240, 270, ["#ffe27a", "#fff", "#ff8aa0"]) +
        person(78, 270, 1.6, { robe: "url(#robe-white)", hair: "#e8b050", hairLong: true, crown: "wreath", arms: [[20, 16], [24, 22]], extra: lemn(0, -110, 8, GOLD, 1.6) + P("M-10,-60 q10,8 20,0 q-10,14 -20,0", "none", S("#e85a6a", 1.6)) }) +
        beast(126, 272, 1.25, "lion", "#e0902e", { flip: true, mane: "#b8541a" });
      case 9: return sky("night") + stars(r, 26) + mountains(r, 250, 120, "#2e3454", 4, "#e6ecff") + P("M0,248 Q60,226 110,238 Q160,248 200,232 V290 H0Z", "#dfe6f6") +
        person(104, 262, 1.75, { robe: "url(#robe-grey)", hood: "url(#robe-grey)", beard: "#f0f0f0", arms: [[-26, -2], [16, 18]], extra: L(28, -58, 34, 4, "#7a5a3a", 2.4) }) +
        glow(52, 152, 30, "g") + L(56, 128, 56, 138, "#c8a050", 1) + P("M46,138 H66 L64,166 H48Z", "rgba(255,220,140,.35)", S(GOLD, 1.4)) + P(starPath(56, 152, 7, 7, 3), "#fff4b0") + P(starPath(56, 152, 7, 7, 3, 90), "#fff4b0");
      case 10: {
        let s = sky("day") + clouds(r, 4, 60, 260, "#fff", .7) + glow(100, 160, 72, "g", .8) +
          C(100, 160, 56, "url(#coin)") + C(100, 160, 56, "none", S(GOLD, 4)) + C(100, 160, 40, "none", S("#8a5a1e", 1)) + C(100, 160, 14, "url(#gem-opal)", S(GOLD, 2)) + rays(100, 160, 14, 40, 8, "#8a5a1e", 1.4, 22.5);
        "TARO".split("").forEach((c, i) => { const a = (-90 + i * 90) * Math.PI / 180; s += TX(100 + 48 * Math.cos(a), 160 + 48 * Math.sin(a) + 3.5, c, 10, "#5a3410"); });
        ["☿", "♁", "♄", "♒"].forEach((c, i) => { const a = (-45 + i * 90) * Math.PI / 180; s += TX(100 + 27 * Math.cos(a), 160 + 27 * Math.sin(a) + 3, c, 8, "#5a3410", `font-family="serif"`); });
        s += sphinx(100, 108, "#5a8ad8", .7) + L(112, 92, 112, 70, "url(#steel)", 1.6) + P("M40,140 Q30,180 46,214 Q50,226 44,236", "none", S("#e8b03a", 3.4)) + beast(156, 226, .5, "dog", "#c83a2a", { flip: false });
        [[38, 118, "angel"], [162, 118, "eagle"], [36, 262, "bull"], [164, 262, "lion"]].forEach(([x, y, w]) => s += tetra(x, y, w));
        return s;
      }
      case 11: return sky("grey") + R(20, 50, 160, 240, "#4a3a5a") + panes(40, 290, 4, 7) + P("M44,82 H156 V260 H44Z", "url(#robe-major)") + pillar(30, 76, 190, "", false, "#8a8a96") + pillar(152, 76, 190, "", false, "#8a8a96") +
        R(46, 254, 108, 20, "url(#stone)") +
        person(100, 254, 1.6, { seated: true, robe: RED, under: "#2e7a4a", crown: "king", hair: "#a86a3a", hairLong: true, trim: "#e8c86a", arms: [[-14, -6], [14, -4]], extra: "" }) +
        at(122, 118, sword(64)) + L(62, 150, 90, 150, GOLD, 1.4) + L(76, 144, 76, 150, GOLD, 1.4) + pan(64, 150) + pan(88, 150);
      case 12: return sky("teal") + glow(100, 220, 60, "w", .6) + hills(r, 268, 6, "url(#gr-pentacles)") +
        P("M46,92 H154 M100,92 V266", "none", S("url(#wood)", 9)) + [[54, 86], [80, 84], [130, 84], [148, 88], [96, 140], [104, 190]].map(([x, y]) => P(`M${x},${y} q4,-6 8,-2 q-4,4 -8,2Z`, "url(#leaf)")).join("") +
        G("translate(100 100) rotate(180)", person(0, 0, 1.2, { robe: "url(#robe-cups)", under: RED, hair: "#e8b050", halo: true, arms: [[-12, 14], [12, 14]] })) +
        L(100, 96, 100, 108, "#8a6a40", 1);
      case 13: return sky("dusk") + glow(100, 232, 40, "o") + C(100, 232, 12, "#ffe0b0") + R(52, 196, 12, 40, "#3a2a30") + R(136, 196, 12, 40, "#3a2a30") + P("M50,196 l8,-8 l8,8Z M134,196 l8,-8 l8,8Z", "#3a2a30") +
        sea(236, "url(#sea)", r) + hills(r, 262, 6, "#3a3a2a") +
        beast(110, 254, 1.4, "horse", "#f4f2ec", { saddle: "#151018", plume: "#c83a3a" }) +
        person(104, 210, 1, { robe: "#151018", crown: "helm", skin: "#ece6d6", arms: [[-6, 18], [-14, -26]], extra: C(-2.3, -87.5, 1.6, INK) + C(2.3, -87.5, 1.6, INK) + L(-24, -100, -24, -40, "#5a3a20", 1.6) + P("M-24,-100 H6 V-74 L-9,-80 L-24,-74Z", "#0c0a10", S(GOLD, .6)) + rose(-9, -88, 3.6, "#f4f2ec", "#ffffff") }) +
        person(54, 276, .7, { robe: "url(#robe-white)", crown: "tiara", arms: [[6, -6], [8, -6]] }) + G("translate(150 272) rotate(80)", person(0, 0, .6, { robe: "url(#robe-wands)", crown: "king" }));
      case 14: return sky("dawn") + glow(140, 160, 34, "s") + mountains(r, 186, 40, "#6a7ab0") + C(140, 166, 8, "#fff4c0") + crown(140, 158, "king") +
        P("M0,236 Q50,226 96,236 L96,290 H0Z", "url(#gr-pentacles)") + sea(236, "url(#sea)", r) + P("M96,236 Q140,180 140,166", "none", `${S("#f4ecd0", 1.6)} stroke-dasharray="3 3"`) +
        lily(36, 236, 1.4) + lily(48, 240, 1.2) +
        wing(100, 118, .7, -1, "url(#flame)") + wing(100, 118, .7, 1, "url(#flame)") +
        person(100, 252, 1.6, { robe: "url(#robe-white)", hair: "#e8b050", halo: true, arms: [[-16, -2], [16, 12]], extra: P(starPath(0, -88, 4.5, 4.5, 4, -45), "none", S(GOLD, .8)) + R(-5, -62, 10, 10, "none", S("#e8b050", .8)) + P("M0,-61 L4,-54 H-4Z", GOLD) }) +
        at(66, 166, cup(18), -40) + at(126, 186, cup(18), 30) + P("M70,160 Q100,150 124,182", "none", `${S("#bfe8ff", 2)} stroke-dasharray="2 2"`);
      case 15: return sky("void") + glow(100, 120, 60, "o", .5) +
        wing(100, 128, .85, -1, "url(#batwing)") + wing(100, 128, .85, 1, "url(#batwing)") +
        R(72, 196, 56, 28, "#2a1a14") + R(70, 192, 60, 6, "#3a2418") +
        person(100, 194, 1.2, { robe: "url(#robe-devil)", arms: [[-20, -14], [10, 26]], skin: "#b8743a", extra: P("M-6,-92 q-10,-10 -6,-20 M6,-92 q10,-10 6,-20", "none", S("#e8d8b0", 2.4)) + P(starPath(0, -112, 7, 2.6, 5, 90), "none", S("#fff", 1)) + L(10, -44, 14, -18, "#5a3a20", 2) + P("M14,-18 q-5,-8 0,-14 q5,6 0,14Z", "#ff8a3a") }) +
        P("M84,210 Q70,226 66,236 M116,210 Q130,226 134,236", "none", `${S("#a8a8b0", 1.4)} stroke-dasharray="2 1.4"`) +
        person(66, 276, .95, { nude: true, hair: "#3a2414", extra: P("M-6,-94 q-3,-6 -1,-10 M6,-94 q3,-6 1,-10", "none", S("#e8d8b0", 1.2)) + P("M-14,-20 q-12,6 -8,16", "none", S("#d8402a", 2)) }) +
        person(134, 276, .95, { nude: true, hair: "#c8a050", hairLong: true, extra: P("M-6,-94 q-3,-6 -1,-10 M6,-94 q3,-6 1,-10", "none", S("#e8d8b0", 1.2)) + P("M14,-20 q12,6 8,16", "none", S("#5aa03a", 2)) });
      case 16: {
        let s = sky("night") + stars(r, 10) + clouds(r, 4, 60, 110, "#3a3a52", .9) +
          P("M40,290 L66,234 L84,226 L100,236 L120,222 L140,236 L160,290Z", "#3a3240") +
          P("M80,232 L86,104 H114 L120,232Z", "url(#stone)") + R(84, 96, 32, 10, "#8a8494") + [90, 99, 108].map(x => R(x, 90, 5, 8, "#8a8494")).join("") +
          [[94, 130], [102, 166], [92, 196]].map(([x, y]) => R(x, y, 7, 12, "#ff9a3a") + P(`M${x + 3},${y - 2} q-6,-10 2,-18 q2,8 6,10 q-2,4 -8,8Z`, "#ff6a2a")).join("") +
          G("rotate(-28 128 84)", crown(128, 84, "king")) +
          P("M150,52 L118,96 L132,98 L104,138 L140,92 L126,90 L160,52Z", "#fff6c0") + glow(126, 96, 30, "w", .6);
        for (let i = 0; i < 18; i++) s += P(`M${f(34 + r() * 132)},${f(70 + r() * 170)} q-2.4,5 0,8 q2.4,-3 0,-8Z`, "#ffb34a");
        s += G("translate(58 150) rotate(160)", person(0, 0, .46, { robe: "url(#robe-wands)", crown: "king", arms: [[-16, -12], [16, -12]] })) +
          G("translate(144 178) rotate(-150)", person(0, 0, .46, { robe: "url(#robe-cups)", hair: "#3a2414", arms: [[-16, -12], [16, -12]] }));
        return s;
      }
      case 17: return sky("night") + stars(r, 26) + glow(100, 90, 46, "w") + P(starPath(100, 90, 26, 7, 8), "#fff6c8") + P(starPath(100, 90, 16, 5, 8, -67.5), "#ffe27a") +
        [[48, 70], [152, 70], [36, 118], [164, 118], [54, 160], [146, 160], [100, 140]].map(([x, y]) => P(starPath(x, y, 6, 1.6, 8), "#fff4d0")).join("") +
        mountains(r, 230, 30, "#2e3a66") + P("M0,236 Q40,228 92,236 L92,290 H0Z", "url(#gr-pentacles)") + sea(236, "url(#sea)", r) + tree(36, 232, 44, "#3a6a3a") + E(38, 200, 3, 2, "#e8402a") +
        person(96, 262, 1.2, { nude: true, hair: "#e8b050", hairLong: true, arms: [[-20, 18], [22, 22]] }) +
        at(70, 210, cup(12), -70) + at(132, 216, cup(12), 70) + P("M136,220 Q148,236 150,252", "none", S("#cfeeff", 1.8)) + P("M64,212 Q52,222 44,236 M64,212 Q58,228 54,240 M64,212 Q66,226 64,240", "none", S("#cfeeff", 1.4));
      case 18: return sky("night") + stars(r, 20) + glow(100, 96, 50, "m") + spikes(100, 96, 30, 46, 32, "rgba(255,240,180,.7)") + C(100, 96, 28, "#f8eec8") +
        P("M100,68 a28,28 0 0 0 0,56 a20,28 0 0 1 0,-56Z", "rgba(150,120,60,.35)") + C(104, 92, 1.6, "#8a7a4a") + P("M100,104 q4,3 8,0", "none", S("#8a7a4a", 1)) +
        [[66, 136], [84, 146], [114, 144], [134, 134], [100, 152]].map(([x, y]) => P(`M${x},${y} q-3,6 0,10 q3,-4 0,-10Z`, "#ffe9a0")).join("") +
        R(26, 176, 22, 70, "#6a6a80") + P("M24,176 l13,-12 l13,12Z", "#6a6a80") + R(152, 176, 22, 70, "#6a6a80") + P("M150,176 l13,-12 l13,12Z", "#6a6a80") +
        hills(r, 236, 6, "#2a3a2a") + P("M100,190 Q86,216 102,232 Q118,250 96,290", "none", S("#d8c8a0", 3)) +
        beast(66, 244, .55, "wolf", "#8a8a96", { howl: true }) + beast(136, 244, .55, "dog", "#c8a878", { flip: true, howl: true }) +
        sea(256, "url(#sea)", r) + E(100, 266, 7, 4, "#c84a2a") + L(94, 262, 90, 258, "#c84a2a", 1.4) + L(106, 262, 110, 258, "#c84a2a", 1.4);
      case 19: return sky("gold") + glow(100, 100, 74, "s") + spikes(100, 100, 32, 70, 24, "#ffc23a") + spikes(100, 100, 30, 56, 24, "#ffe48a", 7.5) + C(100, 100, 30, "url(#gem-sun)") +
        C(90, 96, 2, "#a8641a") + C(110, 96, 2, "#a8641a") + P("M88,110 Q100,120 112,110", "none", S("#a8641a", 1.8)) +
        R(20, 196, 160, 30, "url(#stone)") + [36, 56, 76, 124, 144, 164].map(x => L(x, 196, x, 180, "#3a7a2a", 1.4) + C(x, 178, 5, "#ffcc2a") + C(x, 178, 2.2, "#6a3a10")).join("") +
        P("M20,226 H180 V290 H20Z", "url(#gr-pentacles)") +
        beast(100, 272, 1.3, "horse", "#f8f6f0", {}) + person(98, 226, .55, { nude: true, hair: "#f0c060", crown: "wreath", arms: [[-14, -14], [20, -24]], extra: L(30, -98, 30, -50, "#5a3a20", 1.4) + P("M30,-98 q18,4 26,-2 q-6,10 -26,10Z", "#d8302a") });
      case 20: {
        let s = sky("dawn") + mountains(r, 236, 50, "#9aa8c8", 5, "#fff") + sea(236, "url(#sea)", r) + glow(100, 80, 56, "w") + cloudBank(100, 96, 40, "#eef0ff") +
          wing(100, 82, .55, -1, "url(#flame)") + wing(100, 82, .55, 1, "url(#flame)") + person(100, 100, .6, { robe: BLUE, hair: "#e8b050", arms: [[-14, 10], [14, 4]] }) +
          P("M108,70 L152,118 L156,114 L112,66Z", GOLD) + P("M152,118 q10,6 12,-6 q-10,0 -12,6Z", GOLD) + R(130, 92, 14, 12, "#fff", `transform="rotate(42 130 92)"`) + P("M136,94 v8 m-4,-4 h8", "none", `${S("#d8302a", 1.6)} transform="rotate(42 136 98)"`);
        [56, 100, 144].forEach((x, i) => s += R(x - 18, 250, 36, 14, "#6a5a4a") + person(x, 258, .6 + (i === 1 ? .1 : 0), { nude: true, hair: i === 1 ? "#5a3a20" : "#c8a050", arms: [[-12, -18], [12, -18]] }));
        return s;
      }
      case 21: {
        let s = sky("day") + clouds(r, 3, 120, 230, "#fff", .5) + glow(100, 166, 66, "s", .8);
        for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; s += E(100 + 44 * Math.cos(a), 166 + 74 * Math.sin(a), 4, 2.2, "url(#leaf)", `transform="rotate(${f(a * 180 / Math.PI + 90)} ${f(100 + 44 * Math.cos(a))} ${f(166 + 74 * Math.sin(a))})"`); }
        s += lemn(100, 92, 7, "#d82a2a", 2) + lemn(100, 240, 7, "#d82a2a", 2) +
          person(100, 228, 1.1, { nude: true, hair: "#c8a050", hairLong: true, arms: [[-16, -6], [16, 24]], extra: P("M-12,-70 Q14,-50 -6,-30 Q-22,-10 12,0", "none", S("#8a4ac8", 4)) + L(-26, -88, -26, -60, GOLD, 1.4) + L(26, -60, 26, -34, GOLD, 1.4) });
        [[40, 112, "angel"], [160, 112, "eagle"], [38, 258, "bull"], [162, 258, "lion"]].forEach(([x, y, w]) => s += tetra(x, y, w));
        return s;
      }
    }
    return "";
  }
  function pillar(x, y, h, letter, dark, color) {
    const fill = color || (dark ? "#16141e" : "#f2ece0"), ink = dark ? "#f2ece0" : "#16141e";
    return R(x, y, 18, h, fill) + R(x - 3, y - 8, 24, 9, fill, S(GOLD, .8)) + P(`M${x - 2},${y - 8} q11,-12 22,0`, fill) + R(x - 3, y + h - 4, 24, 6, fill) +
      L(x + 5, y + 4, x + 5, y + h - 4, "rgba(255,255,255,.12)", 1.4) + (letter ? TX(x + 9, y + 26, letter, 11, ink) : "");
  }
  function ram(x, y, d = 1) { return C(x, y, 7, "#d8d0c0") + P(`M${x - 6 * d},${y - 3} q${-8 * d},-6 ${-9 * d},2 q0,6 ${5 * d},5`, "none", S("#8a7a5a", 2)) + (d === 0 ? P(`M${x + 6},${y - 3} q8,-6 9,2 q0,6 -5,5 M${x - 6},${y - 3} q-8,-6 -9,2 q0,6 5,5`, "none", S("#8a7a5a", 2)) : ""); }
  function key(x, y, rot) { return G(`rotate(${rot} ${x} ${y})`, C(x, y - 26, 5, "none", S(GOLD, 2.4)) + L(x, y - 21, x, y + 10, GOLD, 2.4) + P(`M${x},${y + 4} h6 v6 h-6`, "none", S(GOLD, 2))); }
  function pan(x, y) { return L(x, y, x - 8, y + 18, GOLD, .6) + L(x, y, x + 8, y + 18, GOLD, .6) + P(`M${x - 10},${y + 18} Q${x},${y + 26} ${x + 10},${y + 18}Z`, GOLD); }
  function sphinx(x, y, fill, s = 1) {
    const ln = S("rgba(128,128,140,.7)", .8);
    return G(`translate(${x} ${y}) scale(${s})`, P("M-26,0 Q-30,-14 -16,-16 L4,-16 L8,-30 Q14,-40 22,-30 L24,-14 Q30,-8 30,0Z", fill, ln) + R(14, -6, 16, 6, fill, ln) +
      P("M8,-30 L4,-16 L10,-18 Z M22,-30 L26,-16 L20,-18Z", fill, ln) + E(15, -29, 5, 6, SKIN) + C(13.4, -30, .7, INK) + C(16.6, -30, .7, INK) + P("M-26,-6 q-8,-2 -6,-10", "none", ln));
  }
  function tetra(x, y, who) {
    const c = cloudBank(x, y + 6, 12, "#f4f6ff");
    if (who === "angel") return c + C(x, y - 4, 5, SKIN) + P(`M${x - 4},${y - 8} q4,-5 8,0`, "#e8b050") + wing(x, y + 2, .12, -1, "#fff") + wing(x, y + 2, .12, 1, "#fff");
    if (who === "eagle") return c + P(`M${x - 6},${y + 2} q6,-16 12,-4 l5,-1 l-4,4 q-4,4 -13,1Z`, "#8a6a3a") + C(x + 4, y - 6, .8, INK);
    if (who === "bull") return c + E(x, y - 3, 6, 5.4, "#8a5a3a") + P(`M${x - 5},${y - 6} q-4,-4 -2,-8 M${x + 5},${y - 6} q4,-4 2,-8`, "none", S("#f4ecd8", 1.4));
    return c + C(x, y - 3, 7.4, "#c8641e") + C(x, y - 3, 4.6, "#e8a040") + C(x - 1.6, y - 4, .7, INK) + C(x + 1.6, y - 4, .7, INK);
  }

  // ---------------------------------------------------------------- frame
  const ARCH = "M20,278 V130 A80,80 0 0 1 180,130 V278 Z";
  const corner = `<path d="M8,30 Q8,8 30,8 M12,30 Q12,12 30,12 M14,20 q6,-8 14,-6 M20,14 q-6,8 -6,14" fill="none" stroke="url(#gold)" stroke-width="1.2"/>` + C(16, 16, 2.2, "url(#gold)");
  function frame(card, scene, top) {
    const p = card.arcana === "major" ? PAL.major : PAL[card.suit];
    const gem = `url(#gem-${p.gem})`;
    const name = card.name.toUpperCase(), nl = name.length;
    const ns = nl > 17 ? 10.5 : nl > 13 ? 12 : 13.5;
    const foot = card.arcana === "major" ? P(starPath(100, 323, 5, 2, 8), GOLD) : at(100, 323, SYM[card.suit](card.suit === "pentacles" ? 11 : 14));
    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" class="face">` +
      R(0, 0, 200, 340, `url(#bg-${card.arcana === "major" ? "major" : card.suit})`, `rx="12"`) +
      R(6, 6, 188, 328, "url(#filig)", `rx="8"`) +
      `<g clip-path="url(#archclip)"><g class="sg">${scene}</g>` + R(0, 0, 200, 300, "url(#glassvig)", 'stroke="none"') + R(0, 0, 200, 300, "url(#glasslight)", 'stroke="none"') + `</g>` +
      // pillars beside the arch and its gilded edge
      R(13, 132, 7, 146, "url(#goldV)") + R(180, 132, 7, 146, "url(#goldV)") + R(11, 126, 11, 6, GOLD) + R(178, 126, 11, 6, GOLD) +
      `<path d="M16,278 V130 A84,84 0 0 1 184,130 V278" fill="none" stroke="url(#gold)" stroke-width="1"/>` +
      `<path d="${ARCH}" fill="none" stroke="url(#gold)" stroke-width="3"/>` +
      `<path d="${ARCH}" fill="none" stroke="#3a2410" stroke-width=".6" opacity=".7"/>` +
      // keystone jewel
      P("M100,40 L110,50 L100,62 L90,50Z", GOLD) + C(100, 51, 5, gem) + C(98.4, 49.2, 1.4, "#fff", `opacity=".8"`) +
      // borders and bead line
      R(4, 4, 192, 332, "none", `rx="10" stroke="url(#gold)" stroke-width="2.4"`) + R(9, 9, 182, 322, "none", `rx="7" stroke="url(#gold)" stroke-width=".8"`) +
      `<rect x="6.6" y="6.6" width="186.8" height="326.8" rx="8.5" fill="none" stroke="#f6e0a0" stroke-width="1.3" stroke-dasharray="0.1 4.2" stroke-linecap="round" opacity=".8"/>` +
      corner + G("translate(200 0) scale(-1 1)", corner) + G("translate(0 340) scale(1 -1)", corner) + G("translate(200 340) scale(-1 -1)", corner) +
      // number cartouche
      P("M62,26 Q70,13 100,12 Q130,13 138,26 Q130,39 100,40 Q70,39 62,26Z", "#120c1e", `stroke="url(#gold)" stroke-width="1.4"`) +
      P("M56,26 q-10,-8 -18,0 q8,8 18,0Z M144,26 q10,-8 18,0 q-8,8 -18,0Z", GOLD) +
      TX(100, 31.5, top, top.length > 4 ? 12 : 15, GOLD, `letter-spacing="1.5"`) +
      // name ribbon
      P("M6,286 L22,282 L22,304 L6,308 L12,295Z M194,286 L178,282 L178,304 L194,308 L188,295Z", "#5a1e1e") +
      P("M16,280 H184 V306 H16Z", "url(#ribbon)", `stroke="url(#gold)" stroke-width="1"`) + L(20, 283.5, 180, 283.5, "#f6e0a0", .4) + L(20, 302.5, 180, 302.5, "#f6e0a0", .4) +
      `<text x="100" y="${297.5}" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="${ns}" letter-spacing=".6" fill="#fff4d0"${nl > 15 ? ' textLength="150" lengthAdjust="spacingAndGlyphs"' : ""}>${name}</text>` +
      L(40, 323, 84, 323, GOLD, .8) + L(116, 323, 160, 323, GOLD, .8) + foot +
      `</svg>`;
  }

  const cache = new Map();
  function face(card) {
    if (cache.has(card.id)) return cache.get(card.id);
    const r = rng(card.id); curR = rng(card.id + "/panes");
    let scene, top;
    if (card.arcana === "major") { top = ROMAN[card.rank]; scene = major(card.rank, r); }
    else {
      top = RANK[card.rank].toUpperCase();
      scene = card.rank === 1 ? aceCard(card, r) : card.rank <= 10 ? pipsCard(card, r) : courtCard(card, r);
    }
    const s = frame(card, scene, top);
    cache.set(card.id, s);
    return s;
  }

  // ---------------------------------------------------------------- the back of every card
  const BACK = (() => {
    // A leaded rose window on a paned night-blue ground.
    const cx = 100, cy = 170, rad = Math.PI / 180;
    const pt = (r, a) => f(cx + r * Math.cos(a * rad)) + "," + f(cy + r * Math.sin(a * rad));
    const sector = (r1, r2, a1, a2) => `M${pt(r1, a1)} L${pt(r2, a1)} A${r2},${r2} 0 0 1 ${pt(r2, a2)} L${pt(r1, a2)} A${r1},${r1} 0 0 0 ${pt(r1, a1)}Z`;
    const lancet = (r1, r2, a, w) => `M${pt(r1, a - w)} Q${pt((r1 + r2) / 2, a - w * 1.1)} ${pt(r2, a)} Q${pt((r1 + r2) / 2, a + w * 1.1)} ${pt(r1, a + w)} A${r1},${r1} 0 0 0 ${pt(r1, a - w)}Z`;
    const JEWEL = ["url(#gem-ruby)", "url(#gem-sapphire)", "url(#gem-emerald)", "url(#gem-sun)", "url(#gem-amethyst)"];
    curR = rng("card-back");
    let g = R(0, 0, 200, 340, "url(#sky-night)", 'stroke="none"') + panes(8, 332, 5, 10);
    // outer ring: deep blue sectors carrying sixteen jewel roundels
    g += C(cx, cy, 84, "#0a0a2a");
    for (let i = 0; i < 16; i++) g += P(sector(58, 82, i * 22.5 - 90, (i + 1) * 22.5 - 90), i % 2 ? "#14286a" : "#1c3a8a");
    for (let i = 0; i < 16; i++) { const a = i * 22.5 - 90 + 11.25; g += C(cx + 70 * Math.cos(a * rad), cy + 70 * Math.sin(a * rad), 8.4, JEWEL[i % 2 ? 0 : 3]); }
    // middle ring: lancet petals
    g += C(cx, cy, 58, "#2a0a3a");
    for (let i = 0; i < 16; i++) g += P(lancet(30, 57, i * 22.5 - 90, 9), i % 2 ? "url(#gem-emerald)" : "url(#gem-sapphire)");
    // inner ring and centre star
    for (let i = 0; i < 8; i++) g += P(sector(16, 30, i * 45 - 112.5, (i + 1) * 45 - 112.5), i % 2 ? "url(#gem-amethyst)" : "url(#gem-ruby)");
    g += C(cx, cy, 16, "url(#gem-opal)") + P(starPath(cx, cy, 14, 5, 8), "url(#gem-sun)");
    // roundels above and below: sun and moon
    const roundel = (y, inner) => C(cx, y, 22, "#0e1a5a") + C(cx, y, 16, "#1c2e80") + inner;
    g += roundel(46, P(starPath(cx, 46, 13, 7, 12), "url(#gem-sun)") + C(cx, 46, 6.5, "#fff2b0"));
    g += roundel(294, C(cx, 294, 11, "#f4f0d8") + C(cx + 5, 291, 9.6, "#1c2e80"));
    // diamond quarries in the corners
    [[34, 46], [166, 46], [34, 294], [166, 294]].forEach(([x, y], i) => g += P(`M${x},${y - 14} L${x + 10},${y} L${x},${y + 14} L${x - 10},${y}Z`, JEWEL[[1, 4, 4, 1][i]]) + C(x, y, 3, "#fff2b0"));
    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" class="back">` +
      R(0, 0, 200, 340, "url(#bg-back)", `rx="12"`) +
      `<g clip-path="url(#backclip)"><g class="sg">${g}</g>` + R(0, 0, 200, 340, "url(#glassvig)", 'stroke="none"') + R(0, 0, 200, 340, "url(#glasslight)", 'stroke="none"') + `</g>` +
      C(cx, cy, 84, "none", `stroke="url(#gold)" stroke-width="3"`) + C(cx, cy, 58, "none", `stroke="url(#gold)" stroke-width="1.4"`) + C(cx, cy, 30, "none", `stroke="url(#gold)" stroke-width="1.2"`) +
      C(cx, 46, 22, "none", `stroke="url(#gold)" stroke-width="2"`) + C(cx, 294, 22, "none", `stroke="url(#gold)" stroke-width="2"`) +
      R(4, 4, 192, 332, "none", `rx="10" stroke="url(#gold)" stroke-width="2.4"`) + R(10, 10, 180, 320, "none", `rx="6" stroke="url(#gold)" stroke-width="1.4"`) +
      `<rect x="7" y="7" width="186" height="326" rx="8.5" fill="none" stroke="#f6e0a0" stroke-width="1.3" stroke-dasharray="0.1 4.2" stroke-linecap="round" opacity=".7"/>` +
      corner + G("translate(200 0) scale(-1 1)", corner) + G("translate(0 340) scale(1 -1)", corner) + G("translate(200 340) scale(-1 -1)", corner) +
      `</svg>`;
  })();

  // ---------------------------------------------------------------- shared gradients (in one always-rendered <svg>)
  const lg = (id, stops, x2 = 0, y2 = 1, extra = "") => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}" ${extra}>${stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ""}/>`).join("")}</linearGradient>`;
  const rg = (id, stops, cx = .5, cy = .5, r = .5, fx, fy) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${fx != null ? ` fx="${fx}" fy="${fy}"` : ""}>${stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ""}/>`).join("")}</radialGradient>`;
  const gem = (id, light, mid, dark) => rg("gem-" + id, [[0, "#fff"], [.25, light], [.7, mid], [1, dark]], .5, .5, .5, .35, .3);
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>` +
    lg("gold", [[0, "#fff6d0"], [.22, "#f0c860"], [.45, "#a8742a"], [.62, "#f8dc8a"], [.82, "#b8822e"], [1, "#fff0c0"]], 1, 1) +
    lg("goldV", [[0, "#a8742a"], [.3, "#f8dc8a"], [.5, "#fff6d0"], [.7, "#c89040"], [1, "#7a5218"]], 1, 0) +
    lg("steel", [[0, "#6a7890"], [.35, "#f4f8ff"], [.5, "#c8d2e4"], [.7, "#ffffff"], [1, "#5a6680"]], 1, 0) +
    lg("wood", [[0, "#5a3416"], [.4, "#b07a40"], [.6, "#8a5a2a"], [1, "#4a2a10"]], 1, 0) +
    lg("leaf", [[0, "#a8e07a"], [1, "#2e6a24"]]) +
    lg("flame", [[0, "#ffe08a"], [.5, "#ff7a2a"], [1, "#b8281a"]]) +
    lg("wing", [[0, "#ffffff"], [.6, "#e8e0ff"], [1, "#b8a8e8"]]) +
    lg("batwing", [[0, "#5a3a30"], [1, "#1a0c0a"]]) +
    rg("coin", [[0, "#fff0b0"], [.7, "#e8b84a"], [1, "#b8822e"]], .4, .35, .7) +
    lg("ribbon", [[0, "#9a2a2a"], [.5, "#6a1616"], [1, "#4a0e0e"]]) +
    lg("stone", [[0, "#a8a4b4"], [.5, "#7a7688"], [1, "#4a4656"]], 1, 1) +
    lg("veil", [[0, "#5a3a7a"], [1, "#2a1a4a"]], 1, 0) +
    lg("sea", [[0, "#4a8ac8"], [1, "#0c2a50"]]) + rg("heart", [[0, "#ff8a9a"], [.6, "#d0183a"], [1, "#6a0018"]], .4, .35, .7) +
    gem("ruby", "#ff8a9a", "#d01a3a", "#5a0010") + gem("sapphire", "#9ad0ff", "#2a5ad8", "#0a1a5a") + gem("emerald", "#a0ffc0", "#18a050", "#04401a") +
    gem("amethyst", "#e0c0ff", "#8a4ad8", "#2a0a5a") + gem("opal", "#fff6e0", "#c8d8ff", "#8a6ac8") + gem("sun", "#fffbe8", "#ffe070", "#f0a020") +
    [["robe-major", "#9a6ad8", "#3a1e70"], ["robe-wands", "#e8603a", "#7a1a0c"], ["robe-cups", "#4a90e0", "#123a7a"], ["robe-swords", "#a8b4cc", "#3a4458"], ["robe-pentacles", "#5aa04a", "#1e4a1a"],
     ["robe-white", "#ffffff", "#c8c4d8"], ["robe-grey", "#9a98a8", "#4a4858"], ["robe-royal", "#c8302a", "#5a0c10"], ["robe-fool", "#f0c040", "#c8402a"], ["robe-roses", "#e85a6a", "#8a1a2a"],
     ["robe-lilies", "#f4f2f8", "#b8b8c8"], ["robe-devil", "#7a4a2a", "#2a120a"]].map(([id, a, b]) => lg(id, [[0, a], [1, b]], .6, 1)).join("") +
    [["gr-major", "#4a3a6a", "#1a1430"], ["gr-wands", "#a8642a", "#4a2410"], ["gr-cups", "#2a6a6a", "#0c2a30"], ["gr-swords", "#5a5a6e", "#22222e"], ["gr-pentacles", "#5a8a32", "#1e3a14"]].map(([id, a, b]) => lg(id, [[0, a], [1, b]])).join("") +
    [["day", "#1240a8", "#3a8ae0", "#bfe4f8"], ["dawn", "#2a1a78", "#c0408a", "#ffb850"], ["dusk", "#120e5a", "#8a2a7a", "#ff7a30"], ["night", "#040634", "#0e1a7a", "#2a2a8a"],
     ["storm", "#1a1a40", "#3a3a6a", "#6a6a9a"], ["gold", "#e89a10", "#ffd850", "#f8b830"], ["void", "#080010", "#3a0620", "#8a0c14"], ["teal", "#04305a", "#0a7aa0", "#7ad0e0"],
     ["mist", "#3a4a8a", "#7a8ac8", "#c4cce8"], ["grey", "#2a2a4a", "#5a5a7a", "#9a9ab4"]].map(([id, a, b, c]) => lg("sky-" + id, [[0, a], [.55, b], [1, c]])).join("") +
    rg("glow-w", [[0, "#ffffff", .9], [.4, "#fff8e0", .35], [1, "#fff8e0", 0]]) + rg("glow-g", [[0, "#fff4c0", .95], [.45, "#f0c860", .4], [1, "#f0c860", 0]]) +
    rg("glow-s", [[0, "#fffbe0", 1], [.3, "#ffe28a", .55], [1, "#ffcf60", 0]]) + rg("glow-o", [[0, "#fff0c0", 1], [.35, "#ff9a4a", .55], [1, "#ff6a2a", 0]]) +
    rg("glow-m", [[0, "#f4f6ff", .9], [.4, "#c8d4ff", .3], [1, "#c8d4ff", 0]]) +
    Object.entries(PAL).map(([k, p]) => rg("bg-" + k, [[0, p.b], [1, p.a]], .5, .35, .8)).join("") +
    rg("bg-back", [[0, "#3a2c78"], [.6, "#1c1440"], [1, "#0c0820"]], .5, .5, .7) +
    `<pattern id="filig" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M6,0 L12,6 L6,12 L0,6Z" fill="none" stroke="#e8c870" stroke-width=".5" opacity=".28"/><circle cx="6" cy="6" r=".8" fill="#e8c870" opacity=".4"/></pattern>` +
    `<pattern id="backstars" width="24" height="24" patternUnits="userSpaceOnUse"><path d="${starPath(6, 6, 2.2, .6, 4)}" fill="#e8c870" opacity=".5"/><circle cx="18" cy="18" r=".7" fill="#fff" opacity=".6"/><path d="M0,12 L12,0 M12,24 L24,12" stroke="#e8c870" stroke-width=".3" opacity=".25"/></pattern>` +
    rg("glassvig", [[0, "#fff8e0", .14], [.55, "#fff8e0", 0], [1, "#000010", .45]], .5, .42, .75) +
    lg("glasslight", [[0, "#ffffff", 0], [.42, "#ffffff", 0], [.5, "#ffffff", .13], [.58, "#ffffff", 0], [1, "#ffffff", 0]], 1, 1) +
    `<style>.sg path:not([stroke]):not([fill^="url(#glow"]),.sg circle:not([stroke]):not([fill^="url(#glow"]),.sg ellipse:not([stroke]),.sg rect:not([stroke]){stroke:${LEAD};stroke-width:1.15;stroke-linejoin:round}</style>` +
    `<clipPath id="backclip"><rect x="10" y="10" width="180" height="320" rx="6"/></clipPath>` +
    `<clipPath id="archclip"><path d="${ARCH}"/></clipPath>` +
    `</defs></svg>`;
  document.body.insertAdjacentHTML("afterbegin", DEFS);

  window.ART = { face, BACK, ROMAN, RANK, PAL };
})();
