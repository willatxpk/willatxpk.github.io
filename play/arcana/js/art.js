// Card faces and the card back, drawn as SVG. Every card is 200 x 340 units.
// Emblems are simplified renderings of the traditional symbols on each card, not copies of any deck's artwork.
(function () {
  const PAL = {
    major:     { a: "#1b1636", b: "#2f2558", ink: "#e9c977", hi: "#fff1c8", soft: "rgba(233,201,119,.16)" },
    wands:     { a: "#35150c", b: "#6b2c14", ink: "#ffb06a", hi: "#ffe2c0", soft: "rgba(255,176,106,.16)" },
    cups:      { a: "#0c1d33", b: "#1c4166", ink: "#9fd2ff", hi: "#e4f3ff", soft: "rgba(159,210,255,.16)" },
    swords:    { a: "#191c29", b: "#3a4159", ink: "#d6e0f2", hi: "#ffffff", soft: "rgba(214,224,242,.14)" },
    pentacles: { a: "#11251a", b: "#2b4a2b", ink: "#e5c66a", hi: "#fbf0c8", soft: "rgba(229,198,106,.16)" },
  };
  const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
  const RANK = ["", "Ace", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "Page", "Knight", "Queen", "King"];

  const f = n => +n.toFixed(2);
  function starPath(cx, cy, R, r, n, rot = -90) {
    let d = "";
    for (let i = 0; i < 2 * n; i++) {
      const a = (rot + i * 180 / n) * Math.PI / 180, rr = i % 2 ? r : R;
      d += (i ? "L" : "M") + f(cx + rr * Math.cos(a)) + "," + f(cy + rr * Math.sin(a));
    }
    return d + "Z";
  }
  function rays(cx, cy, r1, r2, n, c, w = 1.4, off = 0) {
    let s = "";
    for (let i = 0; i < n; i++) {
      const a = (off + i * 360 / n) * Math.PI / 180;
      s += `<line x1="${f(cx + r1 * Math.cos(a))}" y1="${f(cy + r1 * Math.sin(a))}" x2="${f(cx + r2 * Math.cos(a))}" y2="${f(cy + r2 * Math.sin(a))}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    }
    return s;
  }
  const lemn = (cx, cy, w, c, sw = 2.2) => `<path d="M${cx},${cy} C${cx + w * .35},${cy - w * .4} ${cx + w},${cy - w * .4} ${cx + w},${cy} S${cx + w * .35},${cy + w * .4} ${cx},${cy} S${cx - w},${cy + w * .4} ${cx - w},${cy} S${cx - w * .35},${cy - w * .4} ${cx},${cy}Z" fill="none" stroke="${c}" stroke-width="${sw}"/>`;

  // ---- suit symbols, centred on (0,0), about s tall
  function wand(s, p) {
    const w = s * .1;
    return `<rect x="${f(-w / 2)}" y="${f(-s / 2)}" width="${f(w)}" height="${f(s)}" rx="${f(w / 2)}" fill="${p.ink}"/>` +
      [[-.3, -1], [-.05, 1], [.22, -1]].map(([y, d]) => `<ellipse cx="${f(d * w * 1.25)}" cy="${f(y * s)}" rx="${f(w * .9)}" ry="${f(w * .45)}" transform="rotate(${d * -35} ${f(d * w * 1.25)} ${f(y * s)})" fill="${p.hi}" opacity=".85"/>`).join("");
  }
  function cup(s, p) {
    const u = s / 2;
    return `<path d="M${f(-u * .62)},${f(-u * .85)} H${f(u * .62)} Q${f(u * .62)},${f(u * .05)} 0,${f(u * .12)} Q${f(-u * .62)},${f(u * .05)} ${f(-u * .62)},${f(-u * .85)}Z" fill="${p.soft}" stroke="${p.ink}" stroke-width="${f(Math.max(1.2, s * .045))}"/>` +
      `<rect x="${f(-u * .07)}" y="${f(u * .1)}" width="${f(u * .14)}" height="${f(u * .55)}" fill="${p.ink}"/>` +
      `<path d="M${f(-u * .42)},${f(u * .85)} Q0,${f(u * .5)} ${f(u * .42)},${f(u * .85)}Z" fill="${p.ink}"/>` +
      `<line x1="${f(-u * .5)}" y1="${f(-u * .6)}" x2="${f(u * .5)}" y2="${f(-u * .6)}" stroke="${p.hi}" stroke-width="${f(Math.max(.8, s * .02))}" opacity=".6"/>`;
  }
  function sword(s, p) {
    const u = s / 2;
    return `<path d="M0,${f(-u)} L${f(u * .1)},${f(-u * .82)} L${f(u * .1)},${f(u * .45)} L${f(-u * .1)},${f(u * .45)} L${f(-u * .1)},${f(-u * .82)}Z" fill="${p.hi}" stroke="${p.ink}" stroke-width="${f(Math.max(.8, s * .02))}"/>` +
      `<line x1="0" y1="${f(-u * .8)}" x2="0" y2="${f(u * .4)}" stroke="${p.ink}" stroke-width="${f(Math.max(.6, s * .015))}" opacity=".6"/>` +
      `<rect x="${f(-u * .38)}" y="${f(u * .45)}" width="${f(u * .76)}" height="${f(u * .1)}" rx="${f(u * .05)}" fill="${p.ink}"/>` +
      `<rect x="${f(-u * .06)}" y="${f(u * .55)}" width="${f(u * .12)}" height="${f(u * .32)}" fill="${p.ink}"/>` +
      `<circle cx="0" cy="${f(u * .93)}" r="${f(u * .08)}" fill="${p.ink}"/>`;
  }
  function pentacle(s, p) {
    const r = s * .46;
    return `<circle r="${f(r)}" fill="${p.soft}" stroke="${p.ink}" stroke-width="${f(Math.max(1.2, s * .05))}"/>` +
      `<circle r="${f(r * .84)}" fill="none" stroke="${p.ink}" stroke-width="${f(Math.max(.5, s * .015))}" opacity=".7"/>` +
      `<path d="${starPath(0, 0, r * .78, r * .3, 5)}" fill="none" stroke="${p.hi}" stroke-width="${f(Math.max(.9, s * .03))}" stroke-linejoin="round"/>`;
  }
  const SYM = { wands: wand, cups: cup, swords: sword, pentacles: pentacle };
  const place = (x, y, inner, rot = 0) => `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${rot})` : ""}">${inner}</g>`;

  // ---- pip layouts (normalised to the emblem box)
  const PIPS = {
    2: [[0, -.6], [0, .6]],
    3: [[0, -.72], [0, 0], [0, .72]],
    4: [[-.5, -.55], [.5, -.55], [-.5, .55], [.5, .55]],
    5: [[-.5, -.6], [.5, -.6], [0, 0], [-.5, .6], [.5, .6]],
    6: [[-.5, -.7], [.5, -.7], [-.5, 0], [.5, 0], [-.5, .7], [.5, .7]],
    7: [[-.5, -.72], [.5, -.72], [0, -.36], [-.5, 0], [.5, 0], [-.5, .72], [.5, .72]],
    8: [[-.5, -.78], [.5, -.78], [-.5, -.26], [.5, -.26], [-.5, .26], [.5, .26], [-.5, .78], [.5, .78]],
    9: [[-.5, -.78], [.5, -.78], [-.5, -.26], [.5, -.26], [0, 0], [-.5, .26], [.5, .26], [-.5, .78], [.5, .78]],
    10: [[-.5, -.8], [.5, -.8], [0, -.53], [-.5, -.27], [.5, -.27], [-.5, .27], [.5, .27], [0, .53], [-.5, .8], [.5, .8]],
  };
  const CX = 100, CY = 160, HW = 56, HH = 98;

  function pips(card, p) {
    const n = card.rank, sym = SYM[card.suit];
    const s = n <= 3 ? 58 : n <= 6 ? 46 : 38;
    const tilt = card.suit === "wands" ? 14 : card.suit === "swords" ? 0 : 0;
    return PIPS[n].map(([x, y], i) => place(CX + x * HW, CY + y * HH, sym(s, p), tilt ? (i % 2 ? tilt : -tilt) : 0)).join("");
  }
  function ace(card, p) {
    return `<circle cx="${CX}" cy="${CY}" r="78" fill="${p.soft}"/>` + rays(CX, CY, 60, 88, 24, p.ink, 1, 7.5) +
      `<circle cx="${CX}" cy="${CY}" r="58" fill="none" stroke="${p.ink}" stroke-width="1" opacity=".6"/>` +
      place(CX, CY, SYM[card.suit](card.suit === "pentacles" ? 104 : 118, p));
  }
  function court(card, p) {
    const sym = SYM[card.suit], r = card.rank;
    let hat = "";
    const hx = CX, hy = 96;
    if (r === 11) hat = `<path d="M${hx - 17},${hy - 6} Q${hx},${hy - 26} ${hx + 17},${hy - 6}Z" fill="${p.ink}"/><path d="M${hx + 6},${hy - 18} Q${hx + 26},${hy - 44} ${hx + 32},${hy - 30}" stroke="${p.hi}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    if (r === 12) hat = `<path d="M${hx - 18},${hy + 4} V${hy - 10} Q${hx},${hy - 34} ${hx + 18},${hy - 10} V${hy + 4}Z" fill="${p.ink}"/><rect x="${hx - 14}" y="${hy - 6}" width="28" height="4" fill="${p.a}"/><path d="M${hx},${hy - 22} Q${hx - 6},${hy - 46} ${hx - 26},${hy - 44} Q${hx - 10},${hy - 34} ${hx},${hy - 22}" fill="${p.hi}"/>`;
    if (r === 13) hat = `<path d="M${hx - 18},${hy - 6} L${hx - 18},${hy - 24} L${hx - 9},${hy - 14} L${hx},${hy - 30} L${hx + 9},${hy - 14} L${hx + 18},${hy - 24} L${hx + 18},${hy - 6}Z" fill="${p.ink}"/><path d="M${hx - 20},${hy - 6} Q${hx - 34},${hy + 30} ${hx - 30},${hy + 52} M${hx + 20},${hy - 6} Q${hx + 34},${hy + 30} ${hx + 30},${hy + 52}" stroke="${p.ink}" stroke-width="1.4" fill="none" opacity=".6"/>`;
    if (r === 14) hat = `<path d="M${hx - 20},${hy - 6} L${hx - 22},${hy - 26} L${hx - 10},${hy - 16} L${hx},${hy - 32} L${hx + 10},${hy - 16} L${hx + 22},${hy - 26} L${hx + 20},${hy - 6}Z" fill="${p.ink}"/><path d="M${hx},${hy - 32} V${hy - 46} M${hx - 6},${hy - 40} H${hx + 6}" stroke="${p.ink}" stroke-width="2.4"/>`;
    const body = `<circle cx="${hx}" cy="${hy + 6}" r="15" fill="${p.soft}" stroke="${p.ink}" stroke-width="1.6"/>` +
      `<path d="M${hx - 46},${hy + 120} Q${hx - 44},${hy + 34} ${hx},${hy + 28} Q${hx + 44},${hy + 34} ${hx + 46},${hy + 120}Z" fill="${p.soft}" stroke="${p.ink}" stroke-width="1.6"/>`;
    const steed = r === 12 ? `<path d="M${CX + 38},${CY + 70} L${CX + 50},${CY + 28} Q${CX + 64},${CY + 14} ${CX + 74},${CY + 26} L${CX + 66},${CY + 34} L${CX + 62},${CY + 70}Z" fill="${p.soft}" stroke="${p.ink}" stroke-width="1.4"/>` : "";
    const throne = r >= 13 ? `<path d="M${CX - 62},${CY + 92} V${CY - 70} Q${CX},${CY - 104} ${CX + 62},${CY - 70} V${CY + 92}" fill="none" stroke="${p.ink}" stroke-width="1.4" opacity=".5"/>` : "";
    return throne + steed + body + hat + place(CX, CY + 48, sym(card.suit === "pentacles" ? 62 : 74, p), card.suit === "wands" ? -12 : 0);
  }

  // ---- Major Arcana emblems
  function major(n, p) {
    const I = p.ink, H = p.hi, S = p.soft, x = CX, y = CY;
    const st = `stroke="${I}" stroke-width="2" fill="none"`;
    switch (n) {
      case 0: return `<circle cx="${x + 40}" cy="${y - 60}" r="24" fill="${S}" stroke="${I}" stroke-width="2"/>` + rays(x + 40, y - 60, 30, 40, 12, I, 1.4) +
        `<path d="M${x - 70},${y + 90} L${x + 10},${y + 90} L${x + 30},${y + 50} L${x + 74},${y + 44}" ${st}/>` +
        `<line x1="${x - 30}" y1="${y - 10}" x2="${x + 6}" y2="${y + 60}" stroke="${I}" stroke-width="3" stroke-linecap="round"/>` +
        `<circle cx="${x - 34}" cy="${y - 16}" r="12" fill="${I}"/>` +
        `<g transform="translate(${x + 4} ${y + 6})">${rose(14, p)}</g>`;
      case 1: return lemn(x, y - 76, 22, I) + `<line x1="${x}" y1="${y - 50}" x2="${x}" y2="${y + 20}" stroke="${H}" stroke-width="5" stroke-linecap="round"/>` +
        `<rect x="${x - 72}" y="${y + 40}" width="144" height="8" fill="${I}"/>` +
        place(x - 54, y + 22, wand(32, p)) + place(x - 18, y + 22, cup(30, p)) + place(x + 18, y + 22, sword(34, p)) + place(x + 54, y + 24, pentacle(28, p)) +
        rays(x, y - 50, 8, 18, 8, I, 1);
      case 2: return pillar(x - 58, y - 90, 180, "B", p, true) + pillar(x + 44, y - 90, 180, "J", p, false) +
        `<path d="M${x - 28},${y - 84} A30,30 0 1 0 ${x + 28},${y - 84} A24,24 0 1 1 ${x - 28},${y - 84}Z" fill="${H}" transform="rotate(180 ${x} ${y - 74})" opacity=".9"/>` +
        `<rect x="${x - 18}" y="${y - 20}" width="36" height="50" rx="5" fill="${S}" stroke="${I}" stroke-width="2"/><text x="${x}" y="${y + 10}" text-anchor="middle" font-family="Cinzel,serif" font-size="12" fill="${I}">TORA</text>` +
        `<path d="M${x - 40},${y + 84} A40,16 0 0 0 ${x + 40},${y + 84} A40,10 0 0 1 ${x - 40},${y + 84}Z" fill="${H}"/>`;
      case 3: return ring12(x, y - 74, 34, p) +
        `<path d="M${x},${y + 30} C${x - 50},${y - 10} ${x - 40},${y - 54} ${x},${y - 30} C${x + 40},${y - 54} ${x + 50},${y - 10} ${x},${y + 30}Z" fill="${S}" stroke="${I}" stroke-width="2"/>` +
        `<circle cx="${x}" cy="${y - 16}" r="10" fill="none" stroke="${H}" stroke-width="2.4"/><path d="M${x},${y - 6} V${y + 12} M${x - 7},${y + 4} H${x + 7}" stroke="${H}" stroke-width="2.4"/>` +
        [-48, -24, 0, 24, 48].map(dx => wheat(x + dx, y + 90, p)).join("");
      case 4: return `<rect x="${x - 50}" y="${y - 50}" width="100" height="130" fill="${S}" stroke="${I}" stroke-width="2"/>` +
        ram(x - 50, y - 50, -1, p) + ram(x + 50, y - 50, 1, p) + ram(x, y - 58, 0, p) +
        `<circle cx="${x}" cy="${y + 4}" r="11" fill="none" stroke="${H}" stroke-width="3"/><path d="M${x},${y + 15} V${y + 60} M${x - 12},${y + 26} H${x + 12}" stroke="${H}" stroke-width="3"/>` +
        `<path d="M${x - 70},${y + 90} L${x - 40},${y + 60} L${x - 20},${y + 80} L${x + 10},${y + 50} L${x + 40},${y + 84} L${x + 70},${y + 66}" ${st}/>`;
      case 5: return `<path d="M${x - 26},${y - 30} Q${x - 30},${y - 96} ${x},${y - 106} Q${x + 30},${y - 96} ${x + 26},${y - 30}Z" fill="${S}" stroke="${I}" stroke-width="2"/>` +
        [-48, -70, -90].map(dy => `<line x1="${x - 24}" y1="${y + dy}" x2="${x + 24}" y2="${y + dy}" stroke="${H}" stroke-width="2.4"/>`).join("") +
        `<circle cx="${x}" cy="${y - 110}" r="4" fill="${I}"/>` + key(x, y + 40, 30, p) + key(x, y + 40, -30, p);
      case 6: return `<circle cx="${x}" cy="${y - 74}" r="22" fill="${S}" stroke="${I}" stroke-width="2"/>` + rays(x, y - 74, 28, 44, 16, I, 1.2) +
        `<path d="M${x - 40},${y - 66} Q${x - 70},${y - 90} ${x - 82},${y - 56} M${x + 40},${y - 66} Q${x + 70},${y - 90} ${x + 82},${y - 56}" ${st}/>` +
        figure(x - 40, y + 20, p) + figure(x + 40, y + 20, p) +
        `<path d="M${x - 64},${y + 24} V${y - 6} M${x + 64},${y + 24} V${y - 6}" stroke="${I}" stroke-width="2"/><circle cx="${x + 64}" cy="${y - 10}" r="5" fill="${H}"/>` +
        `<path d="M${x - 66},${y - 12} q-3,-8 -6,0 q3,-8 6,-14" stroke="${H}" stroke-width="2" fill="none"/>` +
        `<path d="M${x - 14},${y + 96} L${x},${y + 66} L${x + 14},${y + 96}Z" fill="${I}"/>`;
      case 7: return `<path d="M${x - 60},${y - 40} Q${x},${y - 70} ${x + 60},${y - 40}" ${st}/>` +
        [-40, -14, 14, 40].map((dx, i) => `<path d="${starPath(x + dx, y - 50 - (i % 3 ? 4 : 0), 5, 2, 6)}" fill="${H}"/>`).join("") +
        `<line x1="${x - 56}" y1="${y - 40}" x2="${x - 56}" y2="${y + 30}" stroke="${I}" stroke-width="2"/><line x1="${x + 56}" y1="${y - 40}" x2="${x + 56}" y2="${y + 30}" stroke="${I}" stroke-width="2"/>` +
        `<rect x="${x - 60}" y="${y + 6}" width="120" height="44" fill="${S}" stroke="${I}" stroke-width="2"/>` +
        `<path d="M${x - 14},${y + 22} q14,-14 28,0 q-14,14 -28,0Z" fill="${I}"/>` +
        sphinx(x - 36, y + 90, "#0c0b14", I) + sphinx(x + 36, y + 90, "#f4efe2", I);
      case 8: return lemn(x, y - 82, 20, I) +
        `<circle cx="${x}" cy="${y + 10}" r="56" fill="${S}"/>` + rays(x, y + 10, 34, 58, 30, I, 2.4) +
        `<circle cx="${x}" cy="${y + 10}" r="34" fill="${p.b}" stroke="${I}" stroke-width="2"/>` +
        `<circle cx="${x - 12}" cy="${y + 2}" r="3.5" fill="${H}"/><circle cx="${x + 12}" cy="${y + 2}" r="3.5" fill="${H}"/>` +
        `<path d="M${x - 8},${y + 16} L${x},${y + 24} L${x + 8},${y + 16}Z M${x - 10},${y + 30} Q${x},${y + 36} ${x + 10},${y + 30}" fill="${I}" stroke="${I}" stroke-width="1.5"/>` +
        `<path d="M${x - 40},${y + 86} C${x - 20},${y + 74} ${x + 20},${y + 98} ${x + 40},${y + 86}" stroke="${H}" stroke-width="2" fill="none"/>`;
      case 9: return `<line x1="${x + 40}" y1="${y - 96}" x2="${x + 40}" y2="${y + 96}" stroke="${I}" stroke-width="4" stroke-linecap="round"/>` +
        `<circle cx="${x - 16}" cy="${y - 4}" r="62" fill="${S}" opacity=".7"/>` +
        `<line x1="${x - 16}" y1="${y - 58}" x2="${x - 16}" y2="${y - 42}" stroke="${I}" stroke-width="2"/>` +
        `<path d="M${x - 40},${y - 42} H${x + 8} L${x + 2},${y + 34} H${x - 34}Z" fill="${p.b}" stroke="${I}" stroke-width="2.4"/>` +
        `<path d="${starPath(x - 16, y - 4, 20, 20, 3)}" fill="none" stroke="${H}" stroke-width="2"/><path d="${starPath(x - 16, y - 4, 20, 20, 3, 90)}" fill="none" stroke="${H}" stroke-width="2"/>` +
        `<path d="M${x - 48},${y + 34} H${x + 16}" stroke="${I}" stroke-width="3"/>` +
        `<path d="M${x - 80},${y + 96} L${x - 50},${y + 70} L${x - 20},${y + 92}" ${st}/>`;
      case 10: {
        let s = `<circle cx="${x}" cy="${y}" r="70" fill="${S}" stroke="${I}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="50" fill="none" stroke="${I}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="18" fill="none" stroke="${H}" stroke-width="2"/>` + rays(x, y, 18, 50, 8, I, 1.6, 22.5);
        "TARO".split("").forEach((c, i) => { const a = (-90 + i * 90) * Math.PI / 180; s += `<text x="${f(x + 60 * Math.cos(a))}" y="${f(y + 60 * Math.sin(a) + 5)}" text-anchor="middle" font-family="Cinzel,serif" font-size="14" font-weight="700" fill="${H}">${c}</text>`; });
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => s += `<circle cx="${x + a * 72}" cy="${y + b * 92}" r="7" fill="none" stroke="${I}" stroke-width="1.5"/>`);
        return s;
      }
      case 11: return `<line x1="${x}" y1="${y - 100}" x2="${x}" y2="${y + 20}" stroke="${H}" stroke-width="4"/><path d="M${x - 14},${y + 20} H${x + 14}" stroke="${I}" stroke-width="4"/><path d="M${x},${y + 20} V${y + 40}" stroke="${I}" stroke-width="4"/>` +
        `<line x1="${x - 66}" y1="${y - 40}" x2="${x + 66}" y2="${y - 40}" stroke="${I}" stroke-width="3"/>` +
        pan(x - 60, y - 40, p) + pan(x + 60, y - 40, p) +
        `<path d="M${x - 50},${y + 96} H${x + 50} M${x - 40},${y + 84} H${x + 40}" stroke="${I}" stroke-width="2"/>`;
      case 12: return `<path d="M${x - 56},${y - 86} H${x + 56} M${x},${y - 86} V${y + 100}" stroke="${I}" stroke-width="6" stroke-linecap="round"/>` +
        `<line x1="${x}" y1="${y - 86}" x2="${x}" y2="${y - 50}" stroke="${H}" stroke-width="1.5"/>` +
        `<path d="M${x},${y - 50} L${x - 12},${y - 26} L${x},${y - 4} M${x},${y - 50} V${y + 26}" stroke="${H}" stroke-width="5" stroke-linecap="round" fill="none"/>` +
        `<path d="M${x - 18},${y + 22} L${x},${y + 4} L${x + 18},${y + 22}" stroke="${H}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
        `<circle cx="${x}" cy="${y + 40}" r="11" fill="${H}"/><circle cx="${x}" cy="${y + 40}" r="22" fill="none" stroke="${I}" stroke-width="1.5"/>` + rays(x, y + 40, 24, 32, 12, I, 1);
      case 13: return `<circle cx="${x}" cy="${y + 62}" r="22" fill="${S}" stroke="${I}" stroke-width="1.5"/>` + rays(x, y + 62, 26, 36, 9, I, 1, 180) +
        `<rect x="${x - 76}" y="${y + 40}" width="18" height="50" fill="${I}"/><rect x="${x + 58}" y="${y + 40}" width="18" height="50" fill="${I}"/>` +
        `<rect x="${x - 76}" y="${y + 62}" width="152" height="30" fill="${p.a}"/>` +
        `<line x1="${x - 44}" y1="${y - 100}" x2="${x - 44}" y2="${y + 30}" stroke="${I}" stroke-width="3"/>` +
        `<path d="M${x - 44},${y - 96} H${x + 44} V${y - 6} L${x},${y - 24} L${x - 44},${y - 6}Z" fill="#0b0a10" stroke="${I}" stroke-width="2"/>` +
        `<g transform="translate(${x} ${y - 54})">${rose(20, { ...p, ink: "#f4efe2", hi: "#f4efe2", soft: "rgba(244,239,226,.25)" })}</g>`;
      case 14: return `<path d="M${x - 46},${y - 40} L${x + 36},${y + 30}" stroke="${H}" stroke-width="4" stroke-dasharray="2 5" stroke-linecap="round"/>` +
        place(x - 46, y - 50, cup(44, p), 30) + place(x + 40, y + 40, cup(44, p), -20) +
        `<rect x="${x - 14}" y="${y - 104}" width="28" height="28" fill="none" stroke="${I}" stroke-width="2"/><path d="M${x},${y - 100} L${x + 11},${y - 80} H${x - 11}Z" fill="${H}"/>` +
        `<path d="M${x - 80},${y + 96} Q${x},${y + 76} ${x + 80},${y + 96}" ${st}/>` +
        `<path d="M${x - 60},${y + 64} L${x - 30},${y + 64}" stroke="${I}" stroke-width="2"/><path d="M${x + 50},${y + 80} q-6,-16 0,-24 q6,8 0,24" fill="${p.ink}"/>`;
      case 15: return `<path d="${starPath(x, y - 74, 26, 10, 5, 90)}" fill="none" stroke="${H}" stroke-width="2"/>` +
        `<path d="M${x - 44},${y - 70} Q${x - 70},${y - 104} ${x - 38},${y - 110} M${x + 44},${y - 70} Q${x + 70},${y - 104} ${x + 38},${y - 110}" stroke="${I}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
        `<rect x="${x - 40}" y="${y - 20}" width="80" height="36" fill="${S}" stroke="${I}" stroke-width="2"/><circle cx="${x - 26}" cy="${y + 2}" r="3" fill="${I}"/><circle cx="${x + 26}" cy="${y + 2}" r="3" fill="${I}"/>` +
        `<path d="M${x - 26},${y + 5} Q${x - 46},${y + 50} ${x - 46},${y + 80} M${x + 26},${y + 5} Q${x + 46},${y + 50} ${x + 46},${y + 80}" stroke="${I}" stroke-width="2" stroke-dasharray="5 3" fill="none"/>` +
        figure(x - 46, y + 96, p, .8) + figure(x + 46, y + 96, p, .8) +
        `<path d="M${x + 56},${y - 30} V${y - 4}" stroke="${I}" stroke-width="3"/><path d="M${x + 56},${y - 30} q-7,-12 0,-22 q7,10 0,22" fill="#ff8a3a"/>`;
      case 16: return `<path d="M${x - 30},${y + 100} L${x - 22},${y - 46} H${x + 22} L${x + 30},${y + 100}Z" fill="${S}" stroke="${I}" stroke-width="2"/>` +
        `<rect x="${x - 7}" y="${y + 70}" width="14" height="30" fill="${p.a}"/><rect x="${x - 10}" y="${y - 10}" width="8" height="14" fill="#ff9a4a"/><rect x="${x + 4}" y="${y + 24}" width="8" height="14" fill="#ff9a4a"/>` +
        `<path d="M${x + 2},${y - 60} L${x + 34},${y - 84} L${x + 44},${y - 72} L${x + 26},${y - 54}Z" fill="${I}"/>` +
        `<path d="M${x + 60},${y - 110} L${x + 20},${y - 70} L${x + 36},${y - 66} L${x - 4},${y - 30}" stroke="${H}" stroke-width="3.5" fill="none" stroke-linejoin="round"/>` +
        [[-60, -60], [-70, -10], [-56, 40], [56, -20], [66, 30], [50, 76], [-66, 84]].map(([dx, dy]) => `<path d="M${x + dx},${y + dy} q-4,8 0,12 q4,-4 0,-12" fill="#ff9a4a"/>`).join("");
      case 17: return `<path d="${starPath(x, y - 54, 46, 14, 8)}" fill="${H}"/><path d="${starPath(x, y - 54, 30, 10, 8, -67.5)}" fill="${I}" opacity=".7"/>` +
        [[-66, -96], [66, -96], [-76, -40], [76, -40], [-62, 10], [62, 10], [0, -112]].map(([dx, dy]) => `<path d="${starPath(x + dx, y + dy, 9, 3, 8)}" fill="${I}"/>`).join("") +
        `<path d="M${x - 80},${y + 70} Q${x - 20},${y + 54} ${x + 30},${y + 70} Q${x + 60},${y + 80} ${x + 80},${y + 70} V${y + 100} H${x - 80}Z" fill="${S}" stroke="${I}" stroke-width="1.5"/>` +
        `<path d="M${x - 30},${y + 20} Q${x - 26},${y + 50} ${x - 20},${y + 66} M${x + 30},${y + 20} Q${x + 40},${y + 60} ${x + 50},${y + 90}" stroke="${H}" stroke-width="2" fill="none" stroke-dasharray="3 4"/>` +
        place(x - 32, y + 12, cup(26, p), -40) + place(x + 30, y + 12, cup(26, p), 40);
      case 18: return `<circle cx="${x}" cy="${y - 70}" r="34" fill="${S}" stroke="${I}" stroke-width="2"/>` + rays(x, y - 70, 38, 50, 32, I, 1) +
        `<path d="M${x - 10},${y - 100} A30,30 0 1 0 ${x - 10},${y - 40} A24,30 0 1 1 ${x - 10},${y - 100}Z" fill="${H}"/>` +
        [[-30, -20], [-10, -8], [14, -14], [32, -26]].map(([dx, dy]) => `<path d="M${x + dx},${y + dy} q-4,8 0,12 q4,-4 0,-12" fill="${I}" transform="rotate(180 ${x + dx} ${y + dy + 6})"/>`).join("") +
        `<path d="M${x - 78},${y + 50} V${y - 4} L${x - 66},${y - 16} L${x - 54},${y - 4} V${y + 50}Z M${x + 54},${y + 50} V${y - 4} L${x + 66},${y - 16} L${x + 78},${y - 4} V${y + 50}Z" fill="${S}" stroke="${I}" stroke-width="2"/>` +
        `<path d="M${x},${y + 10} Q${x - 18},${y + 46} ${x + 4},${y + 70} Q${x + 20},${y + 86} ${x - 6},${y + 100}" stroke="${I}" stroke-width="2" fill="none" stroke-dasharray="4 3"/>` +
        `<path d="M${x - 80},${y + 84} Q${x - 40},${y + 76} ${x - 14},${y + 86} M${x + 14},${y + 86} Q${x + 40},${y + 76} ${x + 80},${y + 84}" stroke="${I}" stroke-width="1.5" fill="none"/>` +
        `<ellipse cx="${x - 38}" cy="${y + 96}" rx="10" ry="5" fill="${I}"/>`;
      case 19: return `<circle cx="${x}" cy="${y - 34}" r="40" fill="${H}" opacity=".95"/>` + rays(x, y - 34, 46, 74, 24, I, 2.6) + rays(x, y - 34, 46, 62, 24, H, 1.4, 7.5) +
        `<circle cx="${x - 14}" cy="${y - 40}" r="3.5" fill="${p.a}"/><circle cx="${x + 14}" cy="${y - 40}" r="3.5" fill="${p.a}"/><path d="M${x - 14},${y - 22} Q${x},${y - 12} ${x + 14},${y - 22}" stroke="${p.a}" stroke-width="2.4" fill="none"/>` +
        `<path d="M${x - 80},${y + 70} H${x + 80}" stroke="${I}" stroke-width="2"/>` +
        [-56, -20, 20, 56].map(dx => flower(x + dx, y + 64, p)).join("");
      case 20: return `<path d="M${x - 70},${y - 80} Q${x - 50},${y - 110} ${x - 20},${y - 96} Q${x},${y - 120} ${x + 30},${y - 100} Q${x + 70},${y - 108} ${x + 70},${y - 80}Z" fill="${S}" stroke="${I}" stroke-width="2"/>` +
        rays(x, y - 84, 20, 40, 12, I, 1, 20) +
        `<path d="M${x - 10},${y - 80} L${x + 30},${y - 20} L${x + 42},${y - 26} L${x + 6},${y - 84}Z" fill="${I}"/><path d="M${x + 30},${y - 20} q8,10 18,-2 q-12,-6 -6,-12Z" fill="${H}"/>` +
        `<rect x="${x + 6}" y="${y - 70}" width="24" height="18" fill="${H}" transform="rotate(-34 ${x + 6} ${y - 70})"/><path d="M${x + 14},${y - 66} v10 m-5,-5 h10" stroke="#c0302a" stroke-width="2.4" transform="rotate(-34 ${x + 6} ${y - 70})"/>` +
        [-50, 0, 50].map(dx => `<rect x="${x + dx - 20}" y="${y + 60}" width="40" height="20" fill="${S}" stroke="${I}" stroke-width="1.5"/>` + figure(x + dx, y + 62, p, .55)).join("") +
        `<path d="M${x - 80},${y + 96} Q${x},${y + 84} ${x + 80},${y + 96}" ${st}/>`;
      case 21: return `<ellipse cx="${x}" cy="${y}" rx="48" ry="76" fill="none" stroke="${I}" stroke-width="6" stroke-dasharray="7 3"/>` +
        `<ellipse cx="${x}" cy="${y}" rx="40" ry="68" fill="${S}"/>` +
        `<path d="M${x - 10},${y - 78} l-8,-8 m8,8 l8,-8 M${x - 10},${y + 78} l-8,8 m28,-8 l8,8" stroke="${H}" stroke-width="2.4"/>` +
        figure(x, y + 30, p, 1.05) + `<path d="M${x - 20},${y - 20} Q${x - 32},${y + 10} ${x - 10},${y + 40}" stroke="${H}" stroke-width="2" fill="none"/>` +
        [[-74, -96, "♒"], [74, -96, "♏"], [-74, 96, "♉"], [74, 96, "♌"]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="11" fill="${S}" stroke="${I}" stroke-width="1.6"/>`).join("");
    }
    return "";
  }
  function rose(r, p) {
    let s = "";
    for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180; s += `<circle cx="${f(r * .55 * Math.cos(a))}" cy="${f(r * .55 * Math.sin(a))}" r="${f(r * .5)}" fill="${p.soft}" stroke="${p.ink}" stroke-width="1.4"/>`; }
    return s + `<circle r="${f(r * .32)}" fill="${p.hi}"/>`;
  }
  function pillar(x, y, h, letter, p, dark) {
    return `<rect x="${x}" y="${y}" width="14" height="${h}" fill="${dark ? "#0a0910" : "#efe8d8"}" stroke="${p.ink}" stroke-width="1.6"/>` +
      `<rect x="${x - 3}" y="${y - 6}" width="20" height="8" fill="${p.ink}"/>` +
      `<text x="${x + 7}" y="${y + 30}" text-anchor="middle" font-family="Cinzel,serif" font-size="12" font-weight="700" fill="${dark ? "#efe8d8" : "#0a0910"}">${letter}</text>`;
  }
  function ring12(cx, cy, r, p) {
    let s = "";
    for (let i = 0; i < 12; i++) { const a = (i * 30 - 90) * Math.PI / 180; s += `<path d="${starPath(cx + r * Math.cos(a), cy + r * .45 * Math.sin(a), 5, 2, 6)}" fill="${p.hi}"/>`; }
    return s;
  }
  function wheat(x, y, p) {
    let s = `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 40}" stroke="${p.ink}" stroke-width="1.5"/>`;
    for (let i = 0; i < 4; i++) s += `<ellipse cx="${x - 3}" cy="${y - 22 - i * 6}" rx="2.4" ry="4" fill="${p.ink}" transform="rotate(-25 ${x - 3} ${y - 22 - i * 6})"/><ellipse cx="${x + 3}" cy="${y - 24 - i * 6}" rx="2.4" ry="4" fill="${p.ink}" transform="rotate(25 ${x + 3} ${y - 24 - i * 6})"/>`;
    return s;
  }
  function ram(x, y, side, p) {
    const d = side || 1;
    return `<circle cx="${x}" cy="${y}" r="9" fill="${p.a}" stroke="${p.ink}" stroke-width="1.6"/>` +
      `<path d="M${x},${y - 4} q${d * 14},-10 ${d * 14},4 q0,10 ${-d * 8},8 q${-d * 6},-2 ${-d * 2},-6" stroke="${p.hi}" stroke-width="2" fill="none"/>` +
      (side === 0 ? `<path d="M${x},${y - 4} q-14,-10 -14,4 q0,10 8,8 q6,-2 2,-6" stroke="${p.hi}" stroke-width="2" fill="none"/>` : "");
  }
  function key(x, y, rot, p) {
    return `<g transform="rotate(${rot} ${x} ${y})"><circle cx="${x}" cy="${y - 44}" r="10" fill="none" stroke="${p.ink}" stroke-width="3"/><line x1="${x}" y1="${y - 34}" x2="${x}" y2="${y + 40}" stroke="${p.ink}" stroke-width="3"/><path d="M${x},${y + 30} h10 v10 h-10 M${x},${y + 18} h7" stroke="${p.ink}" stroke-width="3" fill="none"/></g>`;
  }
  function figure(x, y, p, k = 1) {
    return `<g transform="translate(${x} ${y}) scale(${k})"><circle cx="0" cy="-48" r="10" fill="${p.hi}"/><path d="M-12,-34 Q0,-40 12,-34 L16,6 H6 L4,30 H-4 L-6,6 H-16Z" fill="${p.hi}" opacity=".85"/></g>`;
  }
  function sphinx(x, y, fill, ink) {
    return `<path d="M${x - 22},${y} V${y - 10} Q${x - 22},${y - 22} ${x - 8},${y - 22} L${x - 4},${y - 36} Q${x + 4},${y - 44} ${x + 10},${y - 34} L${x + 14},${y - 22} Q${x + 22},${y - 16} ${x + 22},${y}Z" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>`;
  }
  function pan(x, y, p) {
    return `<line x1="${x}" y1="${y}" x2="${x - 14}" y2="${y + 34}" stroke="${p.ink}" stroke-width="1"/><line x1="${x}" y1="${y}" x2="${x + 14}" y2="${y + 34}" stroke="${p.ink}" stroke-width="1"/><path d="M${x - 18},${y + 34} Q${x},${y + 48} ${x + 18},${y + 34}Z" fill="${p.ink}"/>`;
  }
  function flower(x, y, p) {
    return `<line x1="${x}" y1="${y + 6}" x2="${x}" y2="${y + 36}" stroke="${p.ink}" stroke-width="2"/>` + rays(x, y, 4, 11, 10, p.hi, 3) + `<circle cx="${x}" cy="${y}" r="4.5" fill="${p.a}" stroke="${p.ink}"/>`;
  }

  function frame(p, top, name, body, small) {
    const nameSize = name.length > 17 ? 12 : name.length > 13 ? 13.5 : 15;
    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" class="face">` +
      `<rect width="200" height="340" rx="12" fill="url(#g${p.a.slice(1)})"/>` +
      `<rect x="7" y="7" width="186" height="326" rx="8" fill="none" stroke="${p.ink}" stroke-width="1.6"/>` +
      `<rect x="11" y="11" width="178" height="318" rx="6" fill="none" stroke="${p.ink}" stroke-width=".6" opacity=".6"/>` +
      `<text x="100" y="36" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-size="17" font-weight="700" letter-spacing="2" fill="${p.ink}">${top}</text>` +
      `<g>${body}</g>` +
      `<path d="M22,290 H178 L170,302 L178,314 H22 L30,302Z" fill="${p.a}" stroke="${p.ink}" stroke-width="1.2"/>` +
      `<text x="100" y="${306 + (nameSize < 15 ? -1 : 0)}" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-size="${nameSize}" font-weight="700" letter-spacing=".5" fill="${p.hi}"${name.length > 14 ? ' textLength="138" lengthAdjust="spacingAndGlyphs"' : ""}>${name.toUpperCase()}</text>` +
      `</svg>`;
  }

  function face(card) {
    const key = card.arcana === "major" ? "major" : card.suit;
    const p = PAL[key];
    let top, body;
    if (card.arcana === "major") { top = ROMAN[card.rank]; body = major(card.rank, p); }
    else {
      top = RANK[card.rank];
      body = card.rank === 1 ? ace(card, p) : card.rank <= 10 ? pips(card, p) : court(card, p);
    }
    return frame(p, top, card.name, body);
  }

  const BACK = (() => {
    const c = "#d9b866", cx = 100, cy = 170;
    let lat = "";
    for (let i = -10; i <= 20; i++) lat += `<line x1="${i * 20}" y1="0" x2="${i * 20 + 340}" y2="340" stroke="${c}" stroke-width=".5" opacity=".18"/><line x1="${i * 20}" y1="340" x2="${i * 20 + 340}" y2="0" stroke="${c}" stroke-width=".5" opacity=".18"/>`;
    return `<svg viewBox="0 0 200 340" xmlns="http://www.w3.org/2000/svg" class="back">` +
      `<rect width="200" height="340" rx="12" fill="url(#bgrad)"/><g clip-path="url(#bclip)">${lat}</g>` +
      `<rect x="7" y="7" width="186" height="326" rx="8" fill="none" stroke="${c}" stroke-width="1.6"/><rect x="12" y="12" width="176" height="316" rx="6" fill="none" stroke="${c}" stroke-width=".7"/>` +
      `<circle cx="${cx}" cy="${cy}" r="62" fill="#161030" stroke="${c}" stroke-width="1.4"/><circle cx="${cx}" cy="${cy}" r="54" fill="none" stroke="${c}" stroke-width=".6"/>` +
      rays(cx, cy, 64, 82, 36, c, .8) +
      `<path d="${starPath(cx, cy, 48, 18, 8)}" fill="none" stroke="${c}" stroke-width="1.4"/><path d="${starPath(cx, cy, 30, 12, 8, -67.5)}" fill="${c}" opacity=".85"/>` +
      `<path d="M${cx + 4},${cy - 8} A10,10 0 1 0 ${cx + 4},${cy + 8} A8,8 0 1 1 ${cx + 4},${cy - 8}Z" fill="#161030"/>` +
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<path d="${starPath(cx + a * 66, cy + b * 128, 7, 2.5, 4)}" fill="${c}"/>`).join("") +
      `</svg>`;
  })();

  // Gradients and clip paths live once in a shared, always-rendered <svg> so that cards in hidden views never break them.
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>` +
    Object.values(PAL).map(p => `<linearGradient id="g${p.a.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.b}"/><stop offset="1" stop-color="${p.a}"/></linearGradient>`).join("") +
    `<clipPath id="bclip"><rect x="12" y="12" width="176" height="316" rx="6"/></clipPath><radialGradient id="bgrad" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#3a2c6a"/><stop offset="1" stop-color="#140f2a"/></radialGradient></defs></svg>`;
  document.body.insertAdjacentHTML("afterbegin", DEFS);

  window.ART = { face, BACK, ROMAN, RANK, PAL };
})();
