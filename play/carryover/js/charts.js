// Small SVG charts. Every mark carries data-tip; app.js shows it on hover, tap or focus.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tip = t => ` data-tip="${esc(t)}"`;
  const compact = v => Math.abs(v) >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : Math.abs(v) >= 1e4 ? +(v / 1e3).toFixed(1) + 'K' : (+v.toFixed(1)).toLocaleString();
  function ticks(lo, hi, n) {
    const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw);
    const out = []; for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(+v.toFixed(6)); return out;
  }
  const svg = (w, h, label, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const grid = (ts, y, w, l) => ts.map(t => `<line class="grid" x1="${l}" x2="${w}" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="${l - 6}" y="${y(t) + 4}" text-anchor="end">${compact(t)}</text>`).join('');
  function xLabels(items, x, w, y) {
    const every = Math.max(1, Math.ceil(items.length / Math.max(2, Math.floor(w / (Math.max(...items.map(d => d.length)) * 7 + 16)))));
    return items.map((d, i) => (items.length - 1 - i) % every ? '' : `<text class="ax" x="${Math.min(w - 20, x(i))}" y="${y}" text-anchor="middle">${esc(d)}</text>`).join('');
  }

  // [{label, value, tip}]
  function columns(data, w, label) {
    const h = 170, l = 40, b = 22, ts = ticks(0, Math.max(1, ...data.map(d => d.value)), 3), top = ts[ts.length - 1], y = v => 8 + (h - b - 8) * (1 - v / top);
    const band = (w - l) / data.length, bw = Math.max(1, Math.min(24, band - 2)), x = i => l + band * (i + 0.5);
    return svg(w, h, label, grid(ts, y, w, l) + data.map((d, i) => {
      const t = y(d.value), r = Math.min(4, bw / 2, y(0) - t), a = x(i) - bw / 2;
      return (d.value > 0 ? `<path class="s1" d="M${a},${y(0)}V${t + r}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}V${y(0)}Z"/>` : '') + `<rect class="hit" x="${x(i) - band / 2}" y="0" width="${band}" height="${h - b}"${tip(d.tip)}/>`;
    }).join('') + xLabels(data.map(d => d.label), x, w, h - 5));
  }

  // points: [{t (day number), y, tip, label}], fit: [y at first, y at last] over [t0, t1]
  function line(points, w, label, fit) {
    const h = 210, l = 44, b = 22, r = 12, ys = points.map(p => p.y).concat(fit ? [fit.y0, fit.y1] : []), lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * 0.1 || hi * 0.05 || 1;
    const ts = ticks(Math.max(0, lo - pad), hi + pad, 4), a = ts[0], z = ts[ts.length - 1], y = v => 8 + (h - b - 8) * (1 - (v - a) / (z - a));
    const t0 = points[0].t, t1 = points[points.length - 1].t, x = t => t1 === t0 ? (w + l) / 2 : l + 6 + (w - l - r - 6) * (t - t0) / (t1 - t0);
    const last = points[points.length - 1], ends = points.map(p => x(p.t));
    const hits = points.map((p, i) => { const s = i ? (ends[i - 1] + ends[i]) / 2 : l, e = i < points.length - 1 ? (ends[i] + ends[i + 1]) / 2 : w; return `<g class="pt"><rect class="hit" x="${s}" y="0" width="${Math.max(1, e - s)}" height="${h - b}"${tip(p.tip)}/><line class="cross" x1="${ends[i]}" x2="${ends[i]}" y1="8" y2="${h - b}"/><circle class="dot" cx="${ends[i]}" cy="${y(p.y)}" r="4.5"/></g>`; }).join('');
    return svg(w, h, label, grid(ts, y, w, l) + `<path class="line" d="M${points.map(p => x(p.t).toFixed(1) + ',' + y(p.y).toFixed(1)).join('L')}"/>` +
      (fit ? `<line class="ref" x1="${x(fit.t0)}" y1="${y(fit.y0)}" x2="${x(fit.t1)}" y2="${y(fit.y1)}"/>` : '') +
      `<circle class="dot on" cx="${x(last.t)}" cy="${y(last.y)}" r="4.5"/>` + hits +
      `<text class="ax" x="${l}" y="${h - 5}">${esc(points[0].label)}</text>` + (t1 > t0 ? `<text class="ax" x="${w - 2}" y="${h - 5}" text-anchor="end">${esc(last.label)}</text>` : ''));
  }

  // Signed bars around zero: [{label, value (fraction), tip}]
  function diverging(data, w, label) {
    const row = 34, l = Math.min(150, w * 0.42), h = data.length * row + 20, m = Math.max(0.2, ...data.map(d => Math.abs(d.value))), mid = l + (w - l) / 2, k = ((w - l) / 2 - 44) / m;
    return svg(w, h, label, `<line class="base" x1="${mid}" x2="${mid}" y1="0" y2="${h - 18}"/>` + data.map((d, i) => {
      const y = i * row + 7, v = d.value * k, L = Math.abs(v), r = Math.min(4, L), s = v < 0 ? -1 : 1, pct = Math.round(d.value * 100);
      return `<text class="lab" x="0" y="${y + 14}">${esc(d.label)}</text>` + (L > 0.5 ? `<path class="${s > 0 ? 'pos' : 'neg'}" d="M${mid},${y}h${s * (L - r)}q${s * r},0 ${s * r},${r}v${20 - 2 * r}q0,${r} ${-s * r},${r}H${mid}Z"/>` : '') +
        `<text class="val" x="${mid + (L + 6) * s}" y="${y + 14}" text-anchor="${s > 0 ? 'start' : 'end'}">${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)}%</text><rect class="hit" x="0" y="${y - 7}" width="${w}" height="${row}"${tip(d.tip)}/>`;
    }).join('') + `<text class="ax" x="${mid - 8}" y="${h - 4}" text-anchor="end">weaker than expected</text><text class="ax" x="${mid + 8}" y="${h - 4}">stronger</text>`);
  }

  // rows: [{label, cells: [{level 0..5, tip}]}]
  function heat(rows, cols, w, label, l = 84) {
    const cw = (w - l) / cols.length, ch = Math.min(24, Math.max(12, cw)), h = rows.length * (ch + 2) + 20;
    return svg(w, h, label, rows.map((r, i) => `<text class="lab" x="0" y="${i * (ch + 2) + ch / 2 + 5}">${esc(r.label)}</text>` + r.cells.map((c, j) => c ? `<rect class="q${c.level}" x="${l + j * cw}" y="${i * (ch + 2)}" width="${Math.max(1, cw - 2)}" height="${ch}" rx="2"${tip(c.tip)}/>` : '').join('')).join('') + xLabels(cols, j => l + (j + 0.5) * cw, w, h - 4));
  }
  // A normal curve in standard deviations, shaded up to z. marks: [{z, label}]
  function bell(z, marks, w, label, tipText) {
    const h = 200, b = 40, lim = 3, x = v => 8 + (w - 16) * (v + lim) / (2 * lim), y = v => 34 + (h - b - 34) * (1 - Math.exp(-v * v / 2)), at = Math.max(-lim, Math.min(lim, z)), base = h - b;
    const path = (a, c) => { const n = 60, p = []; for (let i = 0; i <= n; i++) { const v = a + (c - a) * i / n; p.push(`${x(v).toFixed(1)},${y(v).toFixed(1)}`); } return p.join('L'); };
    const tx = Math.max(24, Math.min(w - 24, x(at)));
    return svg(w, h, label, `<path class="q0" d="M${x(-lim)},${base}L${path(-lim, lim)}V${base}Z"/>` + (at > -lim ? `<path class="q2" d="M${x(-lim)},${base}L${path(-lim, at)}V${base}Z"/>` : '') + `<path class="line" d="M${path(-lim, lim)}"/><line class="base" x1="8" x2="${w - 8}" y1="${base}" y2="${base}"/>` +
      marks.map(m => `<line class="grid" x1="${x(m.z)}" x2="${x(m.z)}" y1="${base}" y2="${base + 5}"/><text class="ax" x="${x(m.z)}" y="${base + 19}" text-anchor="middle">${esc(m.label)}</text><text class="ax" x="${x(m.z)}" y="${base + 35}" text-anchor="middle">${esc(m.sub)}</text>`).join('') +
      `<line class="you" x1="${x(at)}" x2="${x(at)}" y1="20" y2="${base}"/><text class="val" x="${tx}" y="14" text-anchor="middle">You</text><rect class="hit" x="0" y="0" width="${w}" height="${base}"${tip(tipText)}/>`);
  }

  // Shares of a whole: [{value, cls, tip, act}]. The legend beside it carries the names and numbers.
  function pie(data, size, label) {
    const total = data.reduce((a, d) => a + d.value, 0), r = size / 2 - 1; let a = -Math.PI / 2; const pt = t => `${(size / 2 + r * Math.cos(t)).toFixed(2)},${(size / 2 + r * Math.sin(t)).toFixed(2)}`;
    return svg(size, size, label, data.filter(d => d.value > 0).map(d => {
      const f = d.value / total, z = a + f * 2 * Math.PI, at = `class="slice ${d.cls}"${tip(d.tip)}${d.act || ''}`, s = f > 0.9999 ? `<circle ${at} cx="${size / 2}" cy="${size / 2}" r="${r}"/>` : `<path ${at} d="M${size / 2},${size / 2}L${pt(a)}A${r},${r} 0 ${f > 0.5 ? 1 : 0} 1 ${pt(z)}Z"/>`; a = z; return s;
    }).join(''));
  }

  // Bars from zero with a dashed line at each reference: data [{label, value or null, tip, note}], refs [{value, label}]
  function bars(data, w, label, refs) {
    const row = 36, top = 22, l = 88, h = top + data.length * row, max = Math.max(...data.map(d => d.value || 0), ...refs.map(r => r.value)) * 1.02, k = (w - l - 42) / max;
    return svg(w, h, label, data.map((d, i) => {
      const y = top + i * row + 7, L = (d.value || 0) * k;
      return `<text class="lab" x="0" y="${y + 15}">${esc(d.label)}</text>` + (d.value ? `<path class="s1" d="M${l},${y}h${L - 4}q4,0 4,4v14q0,4 -4,4H${l}Z"/><text class="val" x="${w}" y="${y + 16}" text-anchor="end">${Math.round(d.value)}</text>` : `<text class="ax" x="${l + 4}" y="${y + 15}">${esc(d.note)}</text>`) + `<rect class="hit" x="0" y="${y - 7}" width="${w}" height="${row}"${tip(d.tip)}/>`;
    }).join('') + refs.map(r => `<line class="ref" x1="${l + r.value * k}" x2="${l + r.value * k}" y1="${top - 4}" y2="${h}"/><text class="ax" x="${l + r.value * k}" y="13" text-anchor="${r.end ? 'end' : 'start'}">${esc(r.label)}</text>`).join(''));
  }
  window.Charts = { esc, bell, pie, bars, columns, line, diverging, heat, compact };
})();
