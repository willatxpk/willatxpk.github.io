// Everything that isn't the screen: dates, file formats, the pasted-list reader, carry-over and statistics.
// No DOM access, so _tools/tests/carryover can run it in Node.
(function (root) {
  const EX = typeof module !== 'undefined' ? require('./exercises.js') : root.EX;
  const LB = 0.45359237;
  const DAY = 864e5;

  // ---------- small helpers
  const pad = n => String(n).padStart(2, '0');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sum = a => a.reduce((s, x) => s + x, 0);
  const mean = a => a.length ? sum(a) / a.length : null;
  const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const num = v => { if (v == null || v === '') return null; const x = Number(String(v).trim().replace(',', '.')); return Number.isFinite(x) ? x : null; };
  const toKg = (v, unit) => unit === 'lb' ? v * LB : v;
  // Weights are stored in kg. Snap away the rounding error left by converting plate weights.
  function fromKg(kg, unit) {
    const v = unit === 'lb' ? kg / LB : kg, q = Math.round(v * 4) / 4;
    return Math.abs(v - q) < 0.06 ? q : Math.round(v * 10) / 10;
  }

  // ---------- dates. Times are local wall-clock strings, "2026-12-26T18:05:00", as Strong exports them.
  const stamp = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const dayKey = d => stamp(d).slice(0, 10);
  const parseDay = k => { const [y, m, d] = k.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  function weekOf(d, startsOn) { if (typeof d === 'string') d = parseDay(d); return dayKey(addDays(d, -((d.getDay() - startsOn + 7) % 7))); }
  const nextWeek = k => dayKey(addDays(parseDay(k), 7));
  const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / DAY);

  // ---------- state
  function blankState() {
    return {
      v: 1, workouts: [], plan: [], ticks: [], routines: [], exercises: {}, body: [],
      settings: { unit: 'lb', weekStart: 1, carryCap: 50, sessionSets: 18, rest: 120, bodyweight: null, age: null, reference: 'both', repLow: 6, repHigh: 10, defaultSets: 10 },
    };
  }

  // Backups are files, so check every field instead of trusting the shape.
  function cleanState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.workouts)) throw new Error('This is not a Carryover backup.');
    const s = blankState(), str = (v, n = 300) => typeof v === 'string' ? v.slice(0, n) : '';
    const pos = v => { v = num(v); return v != null && v >= 0 ? v : null; };
    const date = v => /^\d{4}-\d\d-\d\d/.test(v || '') && !isNaN(parseDay(v)) ? v : null;
    const id = v => /^[\w-]{1,40}$/.test(v || '') ? v : uid();
    const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
    s.workouts = list(raw.workouts).filter(w => date(w.start)).map(w => ({
      id: id(w.id), start: (w.start + 'T12:00:00').slice(0, 19), name: str(w.name) || 'Workout', min: pos(w.min), notes: str(w.notes, 5000),
      ex: list(w.ex).filter(e => str(e.name).trim()).map(e => ({
        name: str(e.name).trim(), notes: str(e.notes, 5000), ...(pos(e.goal) > 0 ? { goal: Math.min(20, Math.round(pos(e.goal))) } : {}),
        sets: list(e.sets).map(x => cleanSet({ w: pos(x.w), r: pos(x.r), rpe: pos(x.rpe), tag: 'WDF'.includes(x.tag || '-') ? x.tag : '', sec: pos(x.sec), dist: pos(x.dist), inc: pos(x.inc), lvl: pos(x.lvl), ok: x.ok === true ? true : null })),
      })),
    }));
    s.plan = list(raw.plan).filter(p => str(p.name).trim()).map(p => {
      const targets = list(p.targets).filter(t => date(t.from) && pos(t.n) > 0).map(t => ({ from: t.from.slice(0, 10), n: pos(t.n) }));
      const muscles = Array.isArray(p.muscles) ? p.muscles.filter(m => EX.MUSCLES.includes(m)) : [];
      const kind = ['exercise', 'muscle', 'tick'].includes(p.kind) && !(p.kind === 'muscle' && !muscles.length) ? p.kind : 'tick';
      return { id: id(p.id), name: str(p.name).trim(), kind, muscles, unit: kind === 'tick' || p.unit === 'days' ? 'days' : 'sets', reps: str(p.reps, 20), targets, end: date(p.end) };
    }).filter(p => p.targets.length);
    const ids = new Set(s.plan.map(p => p.id));
    s.ticks = list(raw.ticks).filter(t => ids.has(t.item) && date(t.date)).map(t => ({ item: t.item, date: t.date.slice(0, 10) }));
    s.routines = list(raw.routines).filter(r => str(r.name).trim()).map(r => ({
      id: id(r.id), name: str(r.name).trim(),
      ex: list(r.ex).filter(e => str(e.name).trim()).map(e => ({ name: str(e.name).trim(), sets: clamp(Math.round(num(e.sets) || 3), 1, 20), reps: str(e.reps, 20) })),
    }));
    for (const [k, v] of Object.entries(raw.exercises && typeof raw.exercises === 'object' ? raw.exercises : {})) {
      if (!v || typeof v !== 'object' || k === '__proto__') continue;
      const ms = a => Array.isArray(a) ? a.filter(m => EX.MUSCLES.includes(m)) : null;
      s.exercises[k.slice(0, 300)] = ms(v.p) ? { p: ms(v.p), s: ms(v.s) || [] } : {};
    }
    s.body = sortBody(list(raw.body).filter(b => date(b.t) && pos(b.kg) >= 20 && pos(b.kg) <= 400).map(b => cleanSet({ t: (b.t + 'T12:00:00').slice(0, 19), kg: pos(b.kg), fat: pos(b.fat), mus: pos(b.mus) })));
    const o = raw.settings || {}, t = s.settings;
    if (o.unit === 'kg') t.unit = 'kg';
    if (o.weekStart === 0) t.weekStart = 0;
    if (['men', 'women'].includes(o.reference)) t.reference = o.reference;
    for (const [k, a, b] of [['carryCap', 0, 100], ['sessionSets', 3, 60], ['rest', 0, 900], ['repLow', 1, 30], ['repHigh', 1, 30], ['defaultSets', 1, 40]]) if (num(o[k]) != null) t[k] = clamp(num(o[k]), a, b);
    if (pos(o.bodyweight)) t.bodyweight = pos(o.bodyweight);
    if (pos(o.age)) t.age = clamp(Math.round(pos(o.age)), 14, 100);
    return s;
  }
  function cleanSet(x) { const o = {}; for (const k in x) if (x[k] != null && x[k] !== '') o[k] = x[k]; return o; }

  const workoutKey = w => w.start.slice(0, 16);
  // Strong can write the same history with its times shifted, for example after a time zone change. So a session is also
  // the same one when it is within 26 hours and either the shift is a whole number of quarter hours and most sets agree,
  // or every set and the duration agree. Weights are ignored, because they may have been corrected here.
  const at = w => Date.parse(w.start + 'Z'), HOURS = 36e5;
  const moveBy = (w, ms) => ({ ...w, start: new Date(at(w) + ms).toISOString().slice(0, 19) });
  function sketch(w) { const m = {}; let n = 0; for (const e of w.ex) for (const s of e.sets) if (!s.ok) { const k = norm(e.name) + '|' + (s.r || 0) + '|' + Math.round(s.sec || 0); m[k] = (m[k] || 0) + 1; n++; } return { t: at(w), m, n, min: w.min }; }
  function sameSession(a, b, common) {
    const d = Math.abs(a.t - b.t); if (!d || d > 26 * HOURS || !a.n || !b.n) return false;
    let both = 0; for (const k in a.m) both += Math.min(a.m[k], b.m[k] || 0); const like = both / (a.n + b.n - both), min = a.min == null || b.min == null || Math.abs(a.min - b.min) <= 1, off = d % 9e5;
    if (common && common.has(Math.round((b.t - a.t) / 6e4))) return like >= 0.6;
    if (off < 6e4 || off > 84e4) return like >= 0.6 && (min || like >= 0.9 && a.n >= 3);
    return like === 1 && min && a.min != null && a.n >= 3;
  }
  // Pairs each session in `b` with at most one in `a`, taking the most common time shifts first.
  function pairUp(a, b, ok) {
    const A = a.map(sketch), B = b.map(sketch); let found = [], often = {};
    const ia = A.map((_, i) => i).sort((x, y) => A[x].t - A[y].t), ib = B.map((_, i) => i).sort((x, y) => B[x].t - B[y].t);
    const scan = common => { let lo = 0; found = []; often = {}; for (const j of ib) { while (lo < ia.length && A[ia[lo]].t < B[j].t - 26 * HOURS) lo++; for (let k = lo; k < ia.length && A[ia[k]].t <= B[j].t + 26 * HOURS; k++) { const i = ia[k]; if ((!ok || ok(i, j)) && sameSession(A[i], B[j], common)) { const s = Math.round((B[j].t - A[i].t) / 6e4); often[s] = (often[s] || 0) + 1; found.push({ i, j, s }); } } } };
    // A shift seen 20 times is a property of the file, so sessions too short to judge alone can use it too.
    scan(); const common = new Set(Object.keys(often).filter(s => often[s] >= 20).map(Number)); if (common.size) scan(common);
    const ua = new Set(), ub = new Set(); return found.sort((x, y) => often[y.s] - often[x.s]).filter(p => !ua.has(p.i) && !ub.has(p.j) && ua.add(p.i) && ub.add(p.j));
  }
  const nearest = (list, t) => list.reduce((m, x) => !m || Math.abs(x.t - t) < Math.abs(m.t - t) ? x : m, null);

  // Adds workouts that aren't already there. A session you already have in that minute is the same session, but one
  // file can hold two back-dated sessions with the same time and different names, so keep both of those.
  function mergeWorkouts(have, add) {
    const old = new Set(have.map(workoutKey)), seen = new Set(); let added = 0, skipped = 0; const out = [...have];
    const fresh = add.filter(w => !old.has(workoutKey(w))), pairs = pairUp(have, fresh), known = new Set(pairs.map(p => fresh[p.j])), shifts = pairs.map(p => ({ t: at(fresh[p.j]), s: p.s }));
    // When most of the file is shifted, its new workouts are too, so move them back by what their neighbours needed.
    const moved = shifts.length >= 5 && shifts.length > (add.length - fresh.length);
    for (let w of add) { if (known.has(w)) { skipped++; continue; } if (moved && !old.has(workoutKey(w))) w = moveBy(w, -6e4 * nearest(shifts, at(w)).s);
      const k = workoutKey(w) + '|' + w.name; if (old.has(workoutKey(w)) || seen.has(k)) skipped++; else { seen.add(k); out.push(w); added++; } }
    out.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    return { workouts: out, added, skipped };
  }
  // Copies already in the log. The id says when each was imported; the older one is kept, since it has any corrections.
  const born = w => parseInt(String(w.id).slice(0, 8), 36) || 0;
  const NAMED = [[/morning/i, 4, 11], [/midday|noon|lunch/i, 9, 14], [/afternoon/i, 12, 18], [/evening/i, 16, 23], [/night/i, 20, 28]];
  const fits = w => { const h = +w.start.slice(11, 13), r = NAMED.find(x => x[0].test(w.name)); return r && ((h >= r[1] && h <= r[2]) || (h + 24 <= r[2])) ? 1 : 0; };
  function findCopies(state) {
    const ws = state.workouts;
    return pairUp(ws, ws, (i, j) => i < j).map(({ i, j }) => { const a = ws[i], b = ws[j], d = born(a) - born(b), first = Math.abs(d) > 2000 ? d < 0 : fits(a) >= fits(b); return first ? { keep: a, drop: b } : { keep: b, drop: a }; }).filter((p, _, all) => !all.some(q => q.drop === p.keep));
  }
  function removeCopies(state) {
    const pairs = findCopies(state), gone = new Set(pairs.map(p => p.drop)), lateBatch = pairs.map(p => born(p.drop)), split = pairs.length >= 5 && Math.min(...lateBatch) > Math.max(...pairs.map(p => born(p.keep))) + 2000;
    for (const { keep, drop } of pairs) for (const e of drop.ex) { const ok = e.sets.filter(s => s.ok), mine = keep.ex.find(x => x.name === e.name); if (ok.length && !mine) keep.ex.push({ ...e, sets: ok }); }
    const shifts = pairs.map(p => ({ t: at(p.drop), s: at(p.keep) - at(p.drop) })), lo = Math.min(...lateBatch) - 2000, hi = Math.max(...lateBatch) + 2000;
    // Workouts that only the second file had carry the same shift.
    state.workouts = state.workouts.filter(w => !gone.has(w)).map(w => split && born(w) >= lo && born(w) <= hi ? moveBy(w, nearest(shifts, at(w)).s) : w).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    return pairs.length;
  }
  // ---------- weigh-ins: { t, kg, fat (%), mus (kg of skeletal muscle) }
  const sortBody = a => [...a].sort((x, y) => x.t < y.t ? -1 : x.t > y.t ? 1 : 0);
  // The same reading can come back with its clock shifted, so equal numbers a whole number of quarter hours apart match.
  const sameReading = (a, b) => { const d = Math.abs(at({ start: a.t }) - at({ start: b.t })); return Math.abs(a.kg - b.kg) < 0.02 && (a.fat ?? 0) === (b.fat ?? 0) && d <= 26 * HOURS && d % 9e5 === 0; };
  function mergeBody(have, add) { const out = [...have]; let added = 0; for (const b of add) if (!out.some(x => x.t === b.t || sameReading(x, b))) { out.push(b); added++; } return { body: sortBody(out), added, skipped: add.length - added }; }
  function readRenpho(text) {
    text = text.replace(/^\uFEFF/, ''); const first = text.split(/\r?\n/, 1)[0], delim = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = parseCSV(text, delim), head = (rows.shift() || []).map(h => h.trim().toLowerCase()), find = re => head.findIndex(h => re.test(h));
    const d = find(/^(date|time of measurement)/), tm = head.indexOf('time'), w = find(/^weight ?\(/), f = find(/^body ?fat( percentage)? ?\(%\)/), m = find(/^skeletal muscle mass ?\(/);
    if (d < 0 || w < 0) throw new Error("This file doesn't have RENPHO's columns (Date and Weight). Set RENPHO Health to English and export again without editing the file.");
    const mass = i => { const h = head[i] || '', k = /\(kg\)/.test(h) ? 1 : /\(lbs?\)/.test(h) ? LB : null; return r => { const v = num(r[i]); return k && v > 0 ? Math.round(v * k * 1e4) / 1e4 : null; }; }, kg = mass(w), mus = mass(m);
    if (!/\((kg|lbs?)\)/.test(head[w])) throw new Error('Set RENPHO Health to pounds or kilograms and export again.');
    const body = []; let bad = 0;
    for (const r of rows) {
      const x = /^\s*(\d{4})[.\/-](\d\d?)[.\/-](\d\d?)(?:[ T,]+(\d\d?:\d\d(?::\d\d)?))?/.exec(r[d] || ''), c = /^\s*(\d\d?):(\d\d)(?::(\d\d))?/.exec((x && x[4]) || (tm >= 0 && r[tm]) || '12:00'), v = kg(r);
      if (!x || !c || !(v >= 20 && v <= 400)) { if (r.some(q => q.trim())) bad++; continue; }
      body.push(cleanSet({ t: `${x[1]}-${pad(+x[2])}-${pad(+x[3])}T${pad(+c[1])}:${c[2]}:${c[3] || '00'}`, kg: v, fat: f >= 0 && num(r[f]) > 0 ? num(r[f]) : null, mus: m >= 0 ? mus(r) : null }));
    }
    return { body: mergeBody([], body).body, bad };
  }
  // One reading a day. When a day has several, keep the one closest to its neighbours, which drops misreadings.
  function dailyBody(state) {
    const days = {}; for (const b of state.body || []) (days[b.t.slice(0, 10)] = days[b.t.slice(0, 10)] || []).push(b);
    const keys = Object.keys(days).sort(), mid = keys.map(k => median(days[k].map(b => b.kg)));
    return keys.map((k, i) => { const near = [mid[i - 1], mid[i + 1]].filter(v => v != null), aim = near.length ? mean(near) : mid[i]; return { date: k, ...[...days[k]].sort((a, b) => Math.abs(a.kg - aim) - Math.abs(b.kg - aim))[0] }; });
  }
  // Bodyweight on a day: between weigh-ins in proportion to the date, beyond them the nearest one.
  let memo = {};
  function weightOn(state, day) {
    const b = state.body; if (!b || !b.length) return state.settings.bodyweight; if (memo.b !== b || memo.n !== b.length) memo = { b, n: b.length, d: dailyBody(state) };
    const d = memo.d; if (day <= d[0].date) return d[0].kg; const z = d[d.length - 1]; if (day >= z.date) return z.kg;
    let i = 1; while (d[i].date < day) i++; const p = d[i - 1], q = d[i]; return p.kg + (q.kg - p.kg) * daysBetween(p.date, day) / daysBetween(p.date, q.date);
  }
  const latestWeight = state => { const d = dailyBody(state); return d.length ? d[d.length - 1].kg : state.settings.bodyweight; };
  function mergeState(cur, inc) {
    const m = mergeWorkouts(cur.workouts, inc.workouts), out = { ...cur, workouts: m.workouts, plan: [...cur.plan], ticks: [...cur.ticks], routines: [...cur.routines], body: mergeBody(cur.body || [], inc.body || []).body, exercises: { ...inc.exercises, ...cur.exercises } };
    const idMap = {};
    for (const p of inc.plan) {
      const same = cur.plan.find(q => q.id === p.id) || cur.plan.find(q => !q.end && !p.end && norm(q.name) === norm(p.name));
      idMap[p.id] = same ? same.id : p.id; if (!same) out.plan.push(p);
    }
    // Ticks are only taken when that item has none that day, so merging the same file twice changes nothing.
    const had = new Set(cur.ticks.map(t => t.item + t.date));
    for (const t of inc.ticks) { const item = idMap[t.item]; if (!had.has(item + t.date)) out.ticks.push({ item, date: t.date }); }
    for (const r of inc.routines) if (!cur.routines.some(q => q.id === r.id || norm(q.name) === norm(r.name))) out.routines.push(r);
    return { state: out, added: m.added, skipped: m.skipped };
  }

  // ---------- CSV
  function parseCSV(text, delim) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"' && f === '') q = true;
      else if (c === delim) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function parseDuration(v) {
    if (!v) return null;
    if (/^\d+(\.\d+)?$/.test(v)) return Math.round(+v / 60);
    const g = r => +(v.match(r) || [0, 0])[1];
    const m = g(/(\d+)\s*h/i) * 60 + g(/(\d+)\s*m/i) + g(/(\d+)\s*s/i) / 60;
    return m ? Math.round(m) : null;
  }
  function parseDate(v) {
    let m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d?):(\d\d)(?::(\d\d))?)?/.exec(v || '');
    if (m) return `${m[1]}-${m[2]}-${m[3]}T${pad(m[4] || 12)}:${m[5] || '00'}:${m[6] || '00'}`;
    const d = new Date(v); return v && !isNaN(d) ? stamp(d) : null;
  }

  // Strong has shipped three layouts: "Weight (kg)" columns, a "Weight Unit" column, and no unit at all.
  function readStrong(text, assumeUnit) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/, 1)[0];
    const delim = [',', ';', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = parseCSV(text, delim), head = (rows.shift() || []).map(h => h.trim().toLowerCase());
    const col = (...n) => { for (const x of n) { const i = head.indexOf(x); if (i >= 0) return i; } return -1; };
    const c = {
      date: col('date'), name: col('workout name'), ex: col('exercise name'), order: col('set order'), reps: col('reps'), rpe: col('rpe'),
      weight: col('weight', 'weight (kg)', 'weight (lb)', 'weight (lbs)'), wu: col('weight unit'), dist: col('distance', 'distance (meters)', 'distance (km)', 'distance (miles)'), du: col('distance unit'), inc: col('incline %'), lvl: col('level'),
      sec: col('seconds'), dur: col('duration', 'duration (sec)', 'workout duration'), notes: col('notes'), wnotes: col('workout notes'),
    };
    if (c.date < 0 || c.ex < 0 || c.order < 0) throw new Error("This file doesn't have Strong's columns (Date, Exercise Name, Set Order). Set Strong to English and export again without editing the file.");
    const wh = head[c.weight] || '', headUnit = wh.includes('(kg)') ? 'kg' : wh.includes('(lb') ? 'lb' : null;
    const needsUnit = !headUnit && c.wu < 0, dh = head[c.dist] || '';
    const metres = { m: 1, meters: 1, metres: 1, km: 1000, mi: 1609.344, miles: 1609.344, yd: 0.9144, ft: 0.3048 };
    const map = new Map(); let sets = 0, bad = 0;
    for (const r of rows) {
      const g = i => i >= 0 ? (r[i] || '').trim() : '';
      const start = parseDate(g(c.date)), exName = g(c.ex), order = g(c.order);
      if (/^rest timer$/i.test(order)) continue;
      if (!start || !exName) { bad++; continue; }
      const key = start + '|' + g(c.name);
      let w = map.get(key);
      if (!w) map.set(key, w = { id: uid(), start, name: g(c.name) || 'Workout', min: parseDuration(g(c.dur)), notes: g(c.wnotes), ex: [] });
      w.notes = w.notes || g(c.wnotes);
      let e = w.ex[w.ex.length - 1];
      if (!e || e.name !== exName) { e = w.ex.find(x => x.name === exName); if (!e) w.ex.push(e = { name: exName, notes: '', sets: [] }); }
      const note = g(c.notes); if (note && !e.notes.includes(note)) e.notes += (e.notes ? '\n' : '') + note;
      if (/^note$/i.test(order)) continue;
      const u = headUnit || (c.wu >= 0 ? (/^lb/i.test(g(c.wu)) ? 'lb' : /^kg/i.test(g(c.wu)) ? 'kg' : assumeUnit) : assumeUnit);
      const weight = num(g(c.weight)), dist = num(g(c.dist));
      const distUnit = c.du >= 0 ? g(c.du).toLowerCase() : dh.includes('km') ? 'km' : dh.includes('miles') ? 'mi' : dh.includes('meters') ? 'm' : assumeUnit === 'lb' ? 'mi' : 'km';
      const s = cleanSet({ w: weight ? toKg(weight, u) : null, r: num(g(c.reps)) || null, rpe: num(g(c.rpe)) || null, sec: num(g(c.sec)) || null, dist: dist ? dist * (metres[distUnit] || 1) : null, inc: num(g(c.inc)) || null, lvl: num(g(c.lvl)) || null, tag: /^[WDF]$/i.test(order) ? order.toUpperCase() : '' });
      if (/^C$/i.test(order) && !s.r && !s.sec && !s.dist) s.ok = true;
      if (!s.r && !s.sec && !s.dist && !s.ok) continue;
      e.sets.push(s); sets++;
    }
    const workouts = [...map.values()].map(w => ({ ...w, ex: w.ex.filter(e => e.sets.length) })).filter(w => w.ex.length);
    return { workouts, sets, bad, needsUnit };
  }

  function writeCSV(state) {
    const u = state.settings.unit, q = v => { v = v == null ? '' : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const rows = [['Date', 'Workout Name', 'Duration', 'Exercise Name', 'Set Order', 'Weight', 'Weight Unit', 'Reps', 'RPE', 'Distance', 'Distance Unit', 'Seconds', 'Notes', 'Workout Notes', 'Incline %', 'Level']];
    for (const w of state.workouts) for (const e of w.ex) {
      let n = 0;
      e.sets.forEach((s, i) => rows.push([w.start.replace('T', ' '), w.name, w.min ? w.min + 'm' : '', e.name, s.ok ? 'C' : s.tag || ++n, s.w ? +(+fromKg(s.w, u)).toFixed(2) : 0, u === 'lb' ? 'lbs' : 'kg', s.r || 0, s.rpe || '', s.dist ? +s.dist.toFixed(1) : 0, 'm', s.sec || 0, i ? '' : e.notes, w.notes, s.inc || '', s.lvl || '']));
    }
    return rows.map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
  }

  // ---------- exercise names
  const singular = t => t.length > 3 && /s$/.test(t) && !/(ss|ps|bs)$/.test(t) ? t.slice(0, -1) : t;
  const SHORT = { db: 'dumbbell', dbs: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell', dips: 'dip', ups: 'up', pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', chinups: 'chin up', pushup: 'push up', pushups: 'push up', situp: 'sit up', situps: 'sit up', tricep: 'triceps', biceps: 'bicep', presses: 'press', crunches: 'crunch', crushers: 'crusher', planks: 'plank', flyes: 'fly', flys: 'fly', flies: 'fly', calves: 'calf' };
  const norm = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(t => SHORT[t] || singular(t)).join(' ');
  const ALIAS = {}; for (const k in EX.ALIASES) ALIAS[norm(k)] = EX.ALIASES[k];

  // Finds the exercise a typed name means. Names you've already logged win over the built-in list.
  function matchExercise(text, used) {
    const n = norm(text); if (!n) return null;
    const names = Object.keys(used).sort((a, b) => used[b] - used[a]);
    const pool = [...new Set([...names, ...EX.NAMES])];
    const exact = pool.find(x => norm(x) === n); if (exact) return exact;
    const bare = x => norm(x.replace(/\(.*?\)/g, ''));
    const mine = names.find(x => bare(x) === n); if (mine) return mine;
    if (ALIAS[n]) return ALIAS[n];
    const any = pool.find(x => bare(x) === n); if (any) return any;
    const want = n.split(' '); if (want.length < 2) return null;
    const hits = pool.filter(x => { const t = norm(x).split(' '); return want.every(w => t.includes(w)); });
    return hits.sort((a, b) => (used[b] || 0) - (used[a] || 0) || a.length - b.length)[0] || null;
  }
  // "Leg tracker" and the like: a tick that the day was done, not a set.
  const isMarker = name => /\btracker\b/i.test(name);
  const familyOf = name => { const l = name.toLowerCase(), f = EX.FAMILIES.find(x => x[0].test(l)); return f ? f[1] : name; };
  function musclesOf(name, custom) {
    if (custom && custom[name] && custom[name].p) return custom[name];
    if (isMarker(name)) return { p: EX.GROUPS[norm(name).split(' ')[0]] || [], s: [], marker: true };
    const l = name.toLowerCase();
    for (const [re, p, s, small] of EX.RULES) if (re.test(l)) return small ? { p, s, small } : { p, s, cardio: !p.length };
    return { p: [], s: [] };
  }
  function useCounts(state) { const u = {}; for (const w of state.workouts) for (const e of w.ex) u[e.name] = (u[e.name] || 0) + 1; for (const k in state.exercises) u[k] = u[k] || 0; return u; }

  // ---------- pasted lists
  const DAYS = /^(mon|tues?|wed(nes)?|thu(rs?)?|fri|sat(ur)?|sun)(day)?s?$|^((push|pull|legs?|upper|lower|full)( body)?|rest|workout|week)( day)?( [a-d0-9])?$|^day \w+$/i;
  const REPS = '(\\d+(?:\\s*(?:-|–|to)\\s*\\d+)?|amrap|failure|max)';
  function readScheme(text) {
    let sets = null, reps = '', days = null, m, t = ' ' + text.replace(/×/g, 'x').replace(/\t+/g, ' | ') + ' ';
    const cut = () => { t = t.replace(m[0], ' '); };
    if ((m = /\b(\d+)\s*(?:x|times|days?)\s*(?:\/|per|a|each)\s*(?:week|wk)\b/i.exec(t)) || (m = /\b(\d+)\s*(?:times|days)\b/i.exec(t))) { days = +m[1]; cut(); }
    else if ((m = /\b(once|twice)(?:\s*(?:\/|per|a|each)\s*(?:week|wk))?\b/i.exec(t))) { days = m[1].toLowerCase() === 'once' ? 1 : 2; cut(); }
    if ((m = new RegExp('\\b(\\d+)(?:\\s*-\\s*\\d+)?\\s*sets?\\s*(?:(?:of|x|,)\\s*' + REPS + '(?:\\s*reps?)?)?', 'i').exec(t))) { sets = +m[1]; reps = m[2] || ''; cut(); }
    else if ((m = new RegExp('\\b(\\d+)\\s*x\\s*' + REPS + '\\s*(?:reps?|s|sec|seconds?|min)?\\b', 'i').exec(t))) { sets = +m[1]; reps = m[2]; cut(); }
    else if ((m = /\|\s*(\d+)\s*(?:\|\s*([\d–-]+)\s*)?/.exec(t))) { sets = +m[1]; reps = m[2] || ''; cut(); }
    else if ((m = /\b(\d+)\s*x(?=\s)/i.exec(t))) { days = +m[1]; cut(); }
    else if ((m = /[:\-–—]\s*(\d+)\s*$/.exec(t))) { sets = +m[1]; cut(); }
    t = t.replace(/\/\s*(week|wk)\b|\b(per|a|each)\s+(week|wk)\b|\bweekly\b/ig, ' ').replace(/@?\s*\b\d+(\.\d+)?\s*(lbs?|kgs?)\b/ig, ' ').replace(/@\s*(rpe)?\s*[\d.]+/ig, ' ').replace(new RegExp('\\b' + REPS + '\\s*reps?\\b', 'i'), x => { reps = reps || x.replace(/\s*reps?/i, '').trim(); return ' '; });
    t = t.replace(/\(\s*\)/g, ' ').replace(/\|/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:,\-–—]+|[\s:,\-–—]+$/g, '');
    return { name: t, sets, reps: reps.replace(/\s*(–|to|-)\s*/, '-'), days };
  }
  function readList(text, state) {
    const used = useCounts(state), items = [], skipped = [];
    for (let line of text.split(/\r?\n/)) {
      line = line.trim(); if (!line) continue;
      if (/^#{1,6}\s/.test(line) || /:$/.test(line)) { skipped.push(line); continue; }
      line = line.replace(/^(?:[-*•·▪◦‣–—]\s*)?(?:\[[ xX]?\]\s*|[☐☑✅✓]\s*)?/, '').replace(/^\d+[.)]\s+/, '').replace(/\*\*|__/g, '').trim();
      // Commas separate exercises, unless what follows is only a set count ("Bench press, 4x8") or sits in brackets.
      const parts = [];
      for (const p of line.split(/[,;](?![^(]*\))/)) {
        const s = readScheme(p);
        if (parts.length && !s.name) parts[parts.length - 1] += ' ' + p; else if (p.trim()) parts.push(p);
      }
      for (const p of parts) {
        const s = readScheme(p); if (!s.name) continue;
        if (s.sets == null && s.days == null && DAYS.test(s.name) && !EX.GROUPS[s.name.toLowerCase()]) { skipped.push(p.trim()); continue; }
        items.push(toItem(s, used, state));
      }
    }
    // The same exercise on two days becomes one weekly item with the sets added up.
    const out = [];
    for (const it of items) {
      const same = out.find(o => o.name === it.name && o.unit === it.unit);
      if (same) { same.n += it.n; same.reps = same.reps || it.reps; same.guessed = same.guessed && it.guessed; } else out.push(it);
    }
    return { items: out, skipped };
  }
  function toItem(s, used, state) {
    const g = EX.GROUPS[s.name.toLowerCase()];
    const unit = s.days != null && s.sets == null ? 'days' : 'sets', sets = s.sets != null ? s.sets * (s.days || 1) : null;
    const base = { reps: s.reps, typed: s.name, guessed: s.sets == null && s.days == null };
    const n = Math.max(1, unit === 'days' ? s.days : sets || (g ? state.settings.defaultSets : 3));
    if (g) return { ...base, name: s.name[0].toUpperCase() + s.name.slice(1).toLowerCase(), kind: 'muscle', muscles: g, unit, n };
    const hit = matchExercise(s.name, used), name = hit || s.name[0].toUpperCase() + s.name.slice(1), m = musclesOf(name, state.exercises);
    if (hit || m.p.length || s.sets != null) return { ...base, name, kind: 'exercise', muscles: [], unit: m.cardio ? 'days' : unit, n: m.cardio ? Math.max(1, s.days || 1) : n, isNew: !hit };
    return { ...base, name, kind: 'tick', muscles: [], unit: 'days', n: s.days || 1 };
  }
  const writeList = plan => plan.map(p => `${p.name}: ${p.n} ${p.unit === 'sets' ? (p.n === 1 ? 'set' : 'sets') + (p.reps ? ' of ' + p.reps : '') : p.n === 1 ? 'once a week' : 'times a week'}`.replace(/: 1 once/, ': once')).join('\n');

  // ---------- sets and strength
  const isWork = s => s.tag !== 'W' && s.r > 0;
  const isTimed = name => EX.TIMED.test(name);
  // Sets that count towards volume: reps, time held for planks and carries, or a set checked off without numbers.
  const hardSets = (name, sets, custom) => isMarker(name) || musclesOf(name, custom).cardio ? 0 : sets.filter(s => isWork(s) || (s.tag !== 'W' && (s.sec > 0 || s.ok))).length;
  const volumeOf = sets => sum(sets.filter(isWork).map(s => (s.w || 0) * s.r));
  const bodyLift = name => /pull ?-?up|chin ?-?up|\bdips?\b/i.test(name) && !/machine|cable|seated/i.test(name);
  // Load that was actually lifted. Pull-ups and dips add bodyweight; assisted ones subtract the help.
  function loadOf(name, s, bw) {
    if (/\(band\)/i.test(name)) return null;
    if (bodyLift(name)) { if (!bw) return null; if (s.w > 0.6 * bw && !/assist/i.test(name)) return s.w; /* that much added weight means a dip machine */ return /assist/i.test(name) ? Math.max(0, bw - (s.w || 0)) : bw + (s.w || 0); }
    return /assist/i.test(name) ? null : s.w || null;
  }
  // Epley, sets of 1 to 10 reps only. One rep is its own maximum.
  const epley = (w, r) => !w || !r || r > 10 ? null : r === 1 ? w : w * (1 + r / 30);
  function bestSet(name, sets, bw) { let b = null; for (const s of sets) if (isWork(s)) { const e = epley(loadOf(name, s, bw), s.r); if (e && (!b || e > b.e)) b = { e, s }; } return b; }

  // One entry per session that trained the exercise.
  function historyOf(state, name) {
    const out = [];
    for (const w of state.workouts) for (const e of w.ex) if (e.name === name) {
      const b = bestSet(name, e.sets, weightOn(state, w.start.slice(0, 10))), work = e.sets.filter(isWork);
      out.push({ id: w.id, date: w.start.slice(0, 10), start: w.start, sets: e.sets, e1: b && b.e, best: b && b.s, reps: Math.max(0, ...work.map(s => s.r)), vol: volumeOf(e.sets), sec: Math.max(0, ...e.sets.filter(s => s.tag !== 'W').map(s => s.sec || 0)) });
    }
    return out;
  }

  // Least-squares slope with its standard error, as % of the mean per 30 days.
  function trendOf(points) {
    const n = points.length; if (n < 4) return null;
    const t0 = points[0].date, x = points.map(p => daysBetween(t0, p.date)), y = points.map(p => p.e1), mx = mean(x), my = mean(y);
    const sxx = sum(x.map(v => (v - mx) ** 2)); if (!sxx || x[n - 1] < 14) return null;
    const b = sum(x.map((v, i) => (v - mx) * (y[i] - my))) / sxx, a = my - b * mx;
    const se = Math.sqrt(sum(x.map((v, i) => (y[i] - a - b * v) ** 2)) / (n - 2) / sxx), k = 3000 / my;
    const dir = Math.abs(b) <= 1e-9 || Math.abs(b) < 2 * se ? 'flat' : b > 0 ? 'up' : 'down';
    return { slope: b * k, se: se * k, n, dir, line: d => a + b * daysBetween(t0, d) };
  }
  const recent = (h, today, days) => h.filter(p => p.e1 && daysBetween(p.date, today) < days && p.date <= today);

  // ---------- volume
  // 1 set for each primary muscle, half a set for each secondary one.
  function addSets(into, name, sets, custom) {
    const n = hardSets(name, sets, custom); if (!n) return;
    const m = musclesOf(name, custom);
    for (const k of m.p) into[k] = (into[k] || 0) + n;
    for (const k of m.s) into[k] = (into[k] || 0) + n / 2;
  }
  function weeklySets(state, weeks) {
    const out = {}; for (const k of weeks) out[k] = { muscles: {}, sets: 0, vol: 0, days: 0 };
    for (const w of state.workouts) {
      const o = out[weekOf(w.start, state.settings.weekStart)]; if (!o) continue;
      o.days++;
      for (const e of w.ex) { addSets(o.muscles, e.name, e.sets, state.exercises); o.sets += hardSets(e.name, e.sets, state.exercises); o.vol += volumeOf(e.sets); }
    }
    return out;
  }
  function weekKeys(state, from, today) { const out = [], end = weekOf(today, state.settings.weekStart); for (let k = weekOf(from, state.settings.weekStart); k <= end; k = nextWeek(k)) out.push(k); return out; }

  // ---------- weekly plan with carry-over
  const targetAt = (item, week) => { const end = dayKey(addDays(parseDay(week), 6)); let n = 0; for (const t of [...item.targets].sort((a, b) => a.from < b.from ? -1 : 1)) if (t.from <= end) n = t.n; return n; };
  function doneIn(state, item, week) {
    const end = nextWeek(week); let n = state.ticks.filter(t => t.item === item.id && t.date >= week && t.date < end).length;
    if (item.kind === 'tick') return n;
    const days = new Set();
    for (const w of state.workouts) {
      const d = w.start.slice(0, 10); if (d < week || d >= end) continue;
      for (const e of w.ex) {
        const cardio = musclesOf(e.name, state.exercises).cardio, c = cardio ? e.sets.filter(s => s.sec || s.dist || s.r || s.ok).length : isMarker(e.name) ? (item.unit === 'days' ? 1 : 0) : hardSets(e.name, e.sets, state.exercises); if (!c) continue;
        let k = 0;
        if (item.kind === 'exercise') k = norm(e.name) === norm(item.name) ? 1 : 0;
        else { const m = musclesOf(e.name, state.exercises); k = item.muscles.some(x => m.p.includes(x)) ? 1 : item.muscles.some(x => m.s.includes(x)) ? 0.5 : 0; }
        if (item.unit === 'days') { if (k === 1) days.add(d); } else n += k * c;
      }
    }
    return n + days.size;
  }
  // Walks forward from the item's first week. Unfinished work rolls on, but never more than cap% of the target.
  function planWeek(state, today, week) {
    week = week || weekOf(today, state.settings.weekStart); const out = [], nextStart = nextWeek(week);
    for (const item of state.plan) {
      const first = [...item.targets].map(t => t.from).sort()[0]; if (first >= nextStart || (item.end && item.end <= week)) continue;
      let carry = 0;
      for (let k = weekOf(first, state.settings.weekStart); ; k = nextWeek(k)) {
        const target = targetAt(item, k), done = doneIn(state, item, k), due = target + carry;
        if (k >= week) { out.push({ item, target, carry, due, done, left: Math.max(0, due - done) }); break; }
        // An item added partway through a week only owes the days that were left.
        const late = k <= first ? daysBetween(k, first) : 0, owed = late > 0 && late < 7 ? Math.floor(target * (7 - late) / 7) : due;
        carry = Math.min(Math.ceil(target * state.settings.carryCap / 100), Math.ceil(Math.max(0, owed - done)));
      }
    }
    return out;
  }

  // ---------- how strong each lift, muscle and the whole of you is
  // The reference data uses Brzycki with reps left in reserve added and reps capped at 10, so do the same here.
  const brzycki = s => { const r = Math.min(10, s.r + (s.rpe >= 5 && s.rpe < 10 ? 10 - s.rpe : 0)); return s.w * 36 / (37 - r); };
  const CORE5 = ['bench', 'squat', 'deadlift', 'row', 'ohp'], geo = a => Math.exp(mean(a.map(Math.log)));
  // The five percentile weights (kg) for a measured lift at a bodyweight, interpolated between rows.
  function levelsAt(ref, sex, bwKg, age) {
    const f = ageFactor(age), t = ref[sex], x = clamp((bwKg / LB - (sex === 'men' ? 120 : 100)) / 10, 0, t.length - 1), i = Math.min(t.length - 2, Math.floor(x));
    return t[i].map((v, j) => (v + (t[i + 1][j] - v) * (x - i)) * LB / f);
  }
  // A lift is multiplied by this to compare it with a lifter in their prime, so what's expected at that age is divided by it.
  const ageFactor = age => age ? EX.AGE[clamp(Math.round(age), 14, 80) - 14] : 1;
  function medianFor(ref, sex, bw, age) {
    if (sex === 'both') return Math.sqrt(medianFor(ref, 'men', null) * medianFor(ref, 'women', null));
    const k = sex === 'men' ? 0 : 1;
    if (ref.ratio) return ref.ratio[k] * geo(CORE5.map(id => medianFor(EX.REFERENCE.find(r => r.id === id), sex, bw, age)));
    return bw ? levelsAt(ref, sex, bw, age)[2] : ref.med[k] * LB / ageFactor(age);
  }
  function percentileOf(ref, sex, bw, w, age) {
    if (!ref.med || sex === 'both' || !bw) return null;
    return pctOf(zIn(levelsAt(ref, sex, bw, age), w));
  }
  const LEVEL_Z = [-1.645, -0.842, 0, 0.842, 1.645], pctOf = z => clamp(Math.round(100 * normCdf(z)), 1, 99);
  function zIn(levels, w) { const L = levels.map(Math.log), x = Math.log(w); let i = 0; while (i < 3 && x > L[i + 1]) i++; return LEVEL_Z[i] + (LEVEL_Z[i + 1] - LEVEL_Z[i]) * (x - L[i]) / (L[i + 1] - L[i]); }
  // Where a measured lift sits on its reference bell curve, with the weights at the 5th, 20th, 50th, 80th and 95th percentiles.
  function liftCurve(state, lift) {
    const ref = EX.REFERENCE.find(r => r.id === lift.id), { reference: sex, bodyweight: bw, age } = state.settings; if (!ref || !ref.med || sex === 'both' || !bw) return null;
    const L = levelsAt(ref, sex, bw, age), z = zIn(L, lift.e1); return { z, pct: pctOf(z), marks: L.map((v, i) => ({ z: LEVEL_Z[i], v })) };
  }
  function scoreCurve(state, score) { const f = spread(state), z = scoreZ(score, f); return { z, pct: pctOf(z), marks: LEVEL_Z.map(z => ({ z, v: zScore(z, f) })) }; }
  function normCdf(v) {
    const q = 1 / (1 + 0.2316419 * Math.abs(v)), d = Math.exp(-v * v / 2) / Math.sqrt(2 * Math.PI), up = d * q * (0.31938153 + q * (-0.356563782 + q * (1.781477937 + q * (-1.821255978 + q * 1.330274429))));
    return v > 0 ? 1 - up : up;
  }
  // How widely lifters differ: the typical log-spread of the eight measured lifts between their 20th and 80th
  // percentiles, taken separately below and above the median. A score has no measured spread of its own, so it borrows this.
  function spread(state) {
    const sex = state.settings.reference === 'women' ? 'women' : 'men', bw = state.settings.bodyweight || (sex === 'men' ? 180 : 140) * LB;
    const L = EX.REFERENCE.filter(r => r.med).map(r => levelsAt(r, sex, bw).map(Math.log));
    return { down: mean(L.map(l => l[2] - l[1])) / 0.842, up: mean(L.map(l => l[3] - l[2])) / 0.842 };
  }
  const scoreZ = (score, f) => { const x = Math.log(score / 100); return x / (x < 0 ? f.down : f.up); };
  const zScore = (z, f) => 100 * Math.exp(z * (z < 0 ? f.down : f.up));
  // Every session's best for each reference lift.
  function refHistory(state) {
    const out = {};
    for (const w of state.workouts) for (const e of w.ex) {
      const ref = EX.REFERENCE.find(r => r.test.test(e.name.toLowerCase().trim())); if (!ref) continue;
      let b = 0; for (const s of e.sets) if (isWork(s) && s.w) b = Math.max(b, brzycki(s));
      if (b) (out[ref.id] = out[ref.id] || []).push({ date: w.start.slice(0, 10), e1: b, name: e.name });
    }
    return out;
  }
  const YEAR = 365, PATTERNS = { push: 'Horizontal press', overhead: 'Overhead press', pull: 'Pull', squat: 'Squat', hinge: 'Hinge' };
  function scored(ref, b, peak, { reference: sex, bodyweight: bw, age }) {
    const m = medianFor(ref, sex, bw, age); if (!m) return null; // no standard for this sex
    return { id: ref.id, label: ref.label, pattern: ref.pattern, modelled: !!ref.ratio, machine: !!ref.machine, weight: ref.machine ? 0.25 : ref.ratio ? 0.5 : 1, ...b, peak, median: m, score: 100 * b.e1 / m, pct: percentileOf(ref, sex, bw, b.e1, age) };
  }
  // Lifts last done one to three years ago, from the best of their final year. They only rate a muscle with nothing newer.
  function oldLifts(state, today, hist) {
    const out = [];
    for (const ref of EX.REFERENCE) {
      const h = (hist[ref.id] || []).filter(p => p.date <= today), last = h[h.length - 1]; if (!last) continue;
      const ago = daysBetween(last.date, today); if (ago < YEAR || ago >= 3 * YEAR) continue;
      let b = null; for (const p of h) if (daysBetween(p.date, last.date) < YEAR && (!b || p.e1 >= b.e1)) b = p;
      const l = scored(ref, b, Math.max(...h.map(p => p.e1)), state.settings); if (l) out.push({ ...l, old: true, weight: l.weight / 2 });
    }
    return out;
  }
  // The lifts that rate a muscle, and whether they are only rough evidence.
  function liftsFor(state, bal, m) {
    const on = a => a.filter(l => musclesOf(l.name, state.exercises).p.includes(m)), now = on(bal.lifts), lifts = now.length ? now : on(bal.old || []);
    return { lifts, trust: Math.min(1, sum(lifts.map(l => l.weight))), old: !now.length && lifts.length > 0 };
  }
  // Best of the last 12 months for each lift, scored so that 100 is the median lifter.
  function liftScores(state, today, hist) {
    hist = hist || refHistory(state); const out = [];
    for (const ref of EX.REFERENCE) {
      let b = null, peak = 0; for (const p of hist[ref.id] || []) if (p.date <= today) peak = Math.max(peak, p.e1);
      for (const p of hist[ref.id] || []) if (p.date <= today && daysBetween(p.date, today) < YEAR && (!b || p.e1 >= b.e1)) b = p;
      const l = b && scored(ref, b, peak, state.settings); if (l) out.push(l);
    }
    return out;
  }
  const wgeo = a => Math.exp(sum(a.map(l => l.weight * Math.log(l.score))) / sum(a.map(l => l.weight)));
  // One number for the whole body: each movement pattern counts equally, however many lifts you do for it.
  function totalStrength(state, today, hist) {
    const lifts = liftScores(state, today, hist), patterns = [];
    for (const k in PATTERNS) { const a = lifts.filter(l => l.pattern === k); if (a.length) patterns.push({ id: k, label: PATTERNS[k], score: wgeo(a), lifts: a }); }
    const big = ['bench', 'squat', 'deadlift'].map(id => lifts.find(l => l.id === id));
    return { lifts, patterns, score: patterns.length >= 3 ? geo(patterns.map(p => p.score)) : null, missing: Object.keys(PATTERNS).filter(k => !patterns.some(p => p.id === k)).map(k => PATTERNS[k]), big3: big.every(Boolean) ? sum(big.map(l => l.e1)) : null, big };
  }
  // Month by month, worked backwards from today's score. Each step uses only the lifts present at both ends, so starting
  // or dropping an exercise doesn't look like gaining or losing strength.
  function strengthHistory(state, today) {
    const hist = refHistory(state), now = totalStrength(state, today, hist); if (!now.score) return [];
    const first = state.workouts[0].start.slice(0, 10), out = [{ date: today, score: now.score }]; let cur = now, score = now.score, d = parseDay(today);
    for (;;) {
      d = new Date(d.getFullYear(), d.getMonth(), 0); const k = dayKey(d); if (daysBetween(first, k) < 60) break;
      const prev = totalStrength(state, k, hist), steps = [];
      for (const p of prev.patterns) { const q = cur.patterns.find(x => x.id === p.id); if (!q) continue; const c = p.lifts.map(a => [a, q.lifts.find(l => l.id === a.id)]).filter(x => x[1]); if (c.length) steps.push(sum(c.map(([a, b]) => a.weight * Math.log(a.e1 / b.e1))) / sum(c.map(([a]) => a.weight))); }
      if (steps.length < 2) break;
      score *= Math.exp(mean(steps)); out.unshift({ date: k, score }); cur = prev;
    }
    return out;
  }
  // Each lift against your own overall level.
  function balance(state, today) {
    const hist = refHistory(state), t = totalStrength(state, today, hist); if (!t.score) return { lifts: [], have: t.patterns.length, total: t };
    const against = l => ({ ...l, expected: l.median * t.score / 100, dev: l.score / t.score - 1 });
    return { have: t.patterns.length, total: t, lifts: t.lifts.map(against).sort((a, b) => b.dev - a.dev), old: oldLifts(state, today, hist).map(against) };
  }

  // These get steady indirect work from heavy pulling, so their default target is halved.
  const MINOR = ['forearms', 'traps', 'lower back'];
  // Ranked by strength. Sets are reported beside it but only break ties, and a muscle with no reference lift is left
  // unrated rather than called weak.
  // The finished sets of a workout in progress. A checked-off set that was given numbers after all is a normal set.
  const doneSets = active => active.ex.map(e => ({ name: e.name, notes: e.notes || '', ...(e.sets.some(s => !s.done && s.tag !== 'W') ? { goal: e.sets.filter(s => s.tag !== 'W').length } : {}), sets: e.sets.filter(s => s.done).map(({ done, aimW, aimR, ok, ...s }) => cleanSet({ ...s, ok: ok && !s.r && !s.sec && !s.dist ? true : null })) })).filter(e => e.sets.length);

  // ---------- checking off without numbers. `host` is a workout; `active` means it is still in progress.
  const entry = (host, name) => { let e = host.ex.find(x => x.name === name); if (!e) host.ex.push(e = { name, notes: '', sets: [] }); return e; };
  function checkOff(host, name, n, active) {
    const e = entry(host, name);
    if (active) for (const s of e.sets) if (!s.done && s.tag !== 'W' && n > 0) { s.done = true; if (!s.r && !s.sec && !s.dist) s.ok = true; n--; }
    for (; n > 0; n--) e.sets.push(active ? { tag: '', ok: true, done: true } : { ok: true });
  }
  // Each exercise done on a day, with how many sets were planned. `goal` is only kept while it's more than what's done.
  function dayList(state, day) {
    const out = []; for (const w of state.workouts) if (w.start.slice(0, 10) === day) for (const e of w.ex) { const sets = e.sets.filter(s => s.tag !== 'W'); if (!sets.length) continue; let o = out.find(x => x.name === e.name); if (!o) out.push(o = { name: e.name, sets: [], goal: 0 }); o.sets.push(...sets); o.goal += Math.max(e.goal || 0, sets.length); }
    return out;
  }
  // Exercises for a muscle that is behind or ahead. If you regularly do your own version of one, that is the one suggested.
  function ideas(state, muscle, status, today) {
    const list = (status === 'behind' ? EX.STRENGTHEN : status === 'strong' ? EX.SUPPORT : {})[muscle] || [], used = useCounts(state), out = [];
    for (const [std, sets, reps, works] of list) {
      const p = musclesOf(std, state.exercises).p.join(), fam = familyOf(std);
      const own = used[std] || !p ? std : Object.keys(used).filter(n => used[n] >= 5 && familyOf(n) === fam && fam !== n && musclesOf(n, state.exercises).p.join() === p && !/single|one arm/i.test(n)).sort((a, b) => used[b] - used[a])[0], name = own || std;
      if (out.some(o => o.name === name)) continue;
      let e1 = 0; if (!bodyLift(name) && !/assist/i.test(name)) for (const h of historyOf(state, name)) if (daysBetween(h.date, today) < 365 && h.date <= today) for (const s of h.sets) if (isWork(s) && s.w) e1 = Math.max(e1, brzycki(s));
      // A weight that should leave a rep or two in hand at the top of the range.
      const hi = +(/^\d+-(\d+)$/.exec(reps) || [])[1] || 0, step = state.settings.unit === 'lb' ? 5 : 2.5, w = e1 && hi ? Math.floor(fromKg(e1 * (37 - Math.min(hi, 10)) / 36 * 0.95, state.settings.unit) / step) * step : 0;
      out.push({ name, sets, reps, works: works || '', times: used[name] || 0, w: w > 0 ? toKg(w, state.settings.unit) : null });
    }
    return out;
  }
  function uncheck(host, name) {
    const e = host.ex.find(x => x.name === name); if (!e) return false;
    let i = e.sets.length - 1; while (i >= 0 && !(e.sets[i].ok && !e.sets[i].r)) i--; if (i < 0) return false;
    e.sets.splice(i, 1); if (!e.sets.length) host.ex.splice(host.ex.indexOf(e), 1); return true;
  }
  // Sets with numbers take the place of checked-off ones, so logging a record afterwards doesn't count it twice.
  function logSets(host, name, set, n, active) {
    const e = entry(host, name);
    for (let k = 0; k < n; k++) { const x = active ? { tag: '', ...set, done: true } : { ...set }, i = e.sets.findIndex(s => s.ok && !s.r); if (i >= 0) e.sets.splice(i, 1, x); else e.sets.push(x); }
  }
  // Cardio is set by its slope on foot and by a machine's level otherwise.
  const usesIncline = name => /treadmill|\b(run|running|jog|jogging|walk|walking|hike|hiking)\b/i.test(name);
  // "25" is minutes, "25:30" minutes and seconds, "1:05:00" hours too.
  function toSec(t) { const a = String(t).trim().split(':'); if (a.length > 3 || !a[0] || a.some(x => x && !/^\d*\.?\d*$/.test(x))) return null; const n = a.map(x => +x || 0), v = n.length === 1 ? n[0] * 60 : n.reduce((s, x) => s * 60 + x, 0); return v > 0 ? Math.round(v) : null; }
  // Farthest, longest and fastest (metres a second) sets.
  function cardioBests(state, name, except) { const o = {}, up = (k, v, date) => { if (v > 0 && (!o[k] || v > o[k].v)) o[k] = { v, date }; }; for (const w of state.workouts) if (w.id !== except) for (const e of w.ex) if (e.name === name) for (const x of e.sets) { const d = w.start.slice(0, 10); up('dist', x.dist, d); up('sec', x.sec, d); if (x.dist && x.sec) up('speed', x.dist / x.sec, d); } return o; }
  // How many sets you did the last time, or 3 for something new.
  function usualSets(state, name) { for (let i = state.workouts.length - 1; i >= 0; i--) { const e = state.workouts[i].ex.find(x => x.name === name); if (e) { const n = e.sets.filter(s => s.tag !== 'W').length; if (n) return Math.min(10, n); } } return musclesOf(name, state.exercises).cardio ? 1 : 3; }
  // Heaviest set, most volume in one session, best 1RM estimate and most reps, optionally leaving one workout out.
  function bests(state, name, except) {
    const o = {}, up = (k, v, date, s) => { if (v > 0 && (!o[k] || v > o[k].v)) o[k] = { v, date, s }; };
    for (const p of historyOf(state, name)) { if (p.id === except) continue; for (const s of p.sets) if (isWork(s)) { up('w', s.w || 0, p.date, s); up('reps', s.r, p.date, s); } up('vol', p.vol, p.date); up('total', sum(p.sets.filter(isWork).map(s => s.r)), p.date); if (p.e1) up('e1', p.e1, p.date, p.best); }
    return o;
  }

  // The log plus the sets already marked done in the workout in progress. Unsaved edits to an old workout don't count.
  function withActive(state, active) {
    if (!active || active.edit) return state;
    const ex = doneSets(active);
    if (!ex.length) return state;
    const w = { id: active.id, start: active.start, name: active.name, min: null, notes: '', ex };
    return { ...state, workouts: state.workouts.filter(x => x.id !== w.id).concat(w).sort((a, b) => a.start < b.start ? -1 : 1) };
  }
  // `today` is the day strengths are judged on; `now` is the real day, for sets done today and this week.
  function muscleReport(state, today, now = today) {
    const week = weekOf(now, state.settings.weekStart), thisWeek = {}, thisDay = {};
    for (const w of state.workouts) { const d = w.start.slice(0, 10); if (d < week || d > now) continue; for (const e of w.ex) { addSets(thisWeek, e.name, e.sets, state.exercises); if (d === now) addSets(thisDay, e.name, e.sets, state.exercises); } }
    const bal = balance(state, today), plan = planWeek(state, today), names = Object.keys(useCounts(state)).filter(n => !isMarker(n)), got = {}, seen = {}, marks = {};
    const past = state.workouts.filter(w => w.start.slice(0, 10) <= today);
    const span = past.length ? clamp((daysBetween(past[0].start, today) + 1) / 7, 1, 4) : 4;
    for (const w of past) { const ago = daysBetween(w.start, today); if (ago >= 28) continue; for (const e of w.ex) {
      if (isMarker(e.name)) { for (const k of musclesOf(e.name, state.exercises).p) { marks[k] = (marks[k] || 0) + 1; if (ago < 2) seen[k] = 9; } continue; }
      const m = {}; addSets(m, e.name, e.sets, state.exercises); for (const k in m) { got[k] = (got[k] || 0) + m[k]; if (ago < 2) seen[k] = (seen[k] || 0) + m[k]; } } }
    const trends = {}; for (const n of names) { const t = trendOf(recent(historyOf(state, n), today, 56)); if (t) trends[n] = t; }
    return EX.MUSCLES.map(m => {
      const own = plan.filter(p => p.item.kind === 'muscle' && p.item.unit === 'sets' && p.item.muscles.length === 1 && p.item.muscles[0] === m);
      const target = own.length ? sum(own.map(p => p.target)) : state.settings.defaultSets * (MINOR.includes(m) ? 0.5 : 1), sets = (got[m] || 0) / span;
      const { lifts, trust, old } = liftsFor(state, bal, m), rough = trust < 0.5, gap = rough ? 0.2 : 0.1, dev = lifts.length ? wgeo(lifts) / bal.total.score - 1 : null;
      const ts = Object.keys(trends).filter(n => musclesOf(n, state.exercises).p.includes(m)).map(n => trends[n]);
      const slope = mean(ts.map(t => t.slope)), ups = ts.filter(t => t.dir === 'up').length, downs = ts.filter(t => t.dir === 'down').length;
      const dir = !ts.length ? null : ups > downs ? 'up' : downs > ups ? 'down' : 'flat';
      const few = marks[m] ? 0 : clamp(1 - sets / target, 0, 1), score = 0.75 * (dev == null || old ? 0 : clamp(-dev / 0.2, 0, 1)) + 0.25 * few;
      const status = dev == null ? 'unrated' : old ? 'old' : dev <= -gap ? 'behind' : dev >= gap ? 'strong' : 'ok';
      return { muscle: m, sets, week: thisWeek[m] || 0, today: thisDay[m] || 0, target, dev, lifts, rough: lifts.length > 0 && rough, old, slope, dir, score, few, marks: marks[m] || 0, status, fresh: (seen[m] || 0) < 4 };
    }).sort((a, b) => (a.dev == null) - (b.dev == null) || (a.dev == null ? b.few - a.few : a.dev - b.dev));
  }

  // ---------- the body as a whole: groups, shares and improvement
  const BODY = { chest: { label: 'Chest', muscles: ['chest'] }, back: { label: 'Back', muscles: ['back', 'traps', 'lower back'] }, shoulders: { label: 'Shoulders', muscles: ['shoulders'] }, arms: { label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] }, legs: { label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] }, core: { label: 'Core', muscles: ['abs'] } };
  // Averages trends (in % a month), weighting each by its number of sessions.
  function poolTrends(a) {
    if (!a.length) return null; const n = sum(a.map(t => t.n)), slope = sum(a.map(t => t.n * t.slope)) / n, se = Math.sqrt(sum(a.map(t => (t.n * t.se) ** 2))) / n;
    return { slope, se, n, lifts: a.length, dir: Math.abs(slope) < 1e-6 || Math.abs(slope) < 2 * se ? 'flat' : slope > 0 ? 'up' : 'down' };
  }
  // Strength (100 = median lifter) and improvement for every muscle and muscle group. `days` is how far back trends look.
  function bodyStrength(state, today, days) {
    const bal = balance(state, today), total = bal.total.score, trends = [], muscles = {};
    for (const n of Object.keys(useCounts(state))) {
      const pts = recent(historyOf(state, n), today, days), t = pts.length > 3 && daysBetween(pts[0].date, pts[pts.length - 1].date) >= 42 ? trendOf(pts) : null;
      if (t) trends.push({ name: n, p: musclesOf(n, state.exercises).p, ...t });
    }
    for (const m of EX.MUSCLES) {
      const { lifts, trust, old } = liftsFor(state, bal, m), score = lifts.length ? wgeo(lifts) : null, mine = trends.filter(t => t.p.includes(m));
      muscles[m] = { muscle: m, lifts, trust, old, rough: lifts.length > 0 && trust < 0.5, score, dev: score ? score / total - 1 : null, trend: poolTrends(mine), from: mine };
    }
    const groups = Object.keys(BODY).map(id => {
      const g = BODY[id], rated = g.muscles.filter(m => muscles[m].score), score = rated.length ? wgeo(rated.map(m => ({ weight: muscles[m].trust, score: muscles[m].score }))) : null;
      // An exercise that trains two muscles of a group still counts once here.
      return { id, label: g.label, muscles: g.muscles, score, dev: score ? score / total - 1 : null, rated, missing: g.muscles.filter(m => !muscles[m].score), trend: poolTrends(trends.filter(t => t.p.some(m => g.muscles.includes(m)))) };
    });
    return { total, muscles, groups };
  }
  // Sets for each body part between two days, as a share of all sets, and the days each was trained.
  function bodyShare(state, from, to) {
    const got = {}, days = {};
    for (const w of state.workouts) { const d = w.start.slice(0, 10); if (d < from || d > to) continue; for (const e of w.ex) { const m = {}; addSets(m, e.name, e.sets, state.exercises); for (const k in m) { got[k] = (got[k] || 0) + m[k]; (days[k] = days[k] || new Set()).add(d); } } }
    const total = sum(Object.values(got)), part = v => total ? v / total : 0;
    return { total, groups: Object.keys(BODY).map(id => { const g = BODY[id], sets = sum(g.muscles.map(m => got[m] || 0)); return { id, label: g.label, sets, share: part(sets), days: new Set(g.muscles.flatMap(m => [...(days[m] || [])])).size, muscles: g.muscles.map(m => ({ muscle: m, sets: got[m] || 0, share: sets ? (got[m] || 0) / sets : 0, days: days[m] ? days[m].size : 0 })) }; }) };
  }

  // ---------- how often records come
  // One event per exercise, session and kind: best 1RM estimate, heaviest set or most volume. An exercise's first three
  // sessions only set its baseline, since almost any early session beats the ones before it.
  function prEvents(state) {
    const best = {}, seen = {}, out = [];
    for (const w of state.workouts) for (const e of w.ex) {
      const work = e.sets.filter(isWork); if (!work.length || musclesOf(e.name, state.exercises).cardio || isMarker(e.name)) continue;
      const b = bestSet(e.name, e.sets, weightOn(state, w.start.slice(0, 10))), now = { e1: b ? b.e : 0, w: /assist/i.test(e.name) ? 0 : Math.max(...work.map(s => s.w || 0)), vol: volumeOf(e.sets) }, old = best[e.name] = best[e.name] || {}, n = seen[e.name] = (seen[e.name] || 0) + 1;
      for (const k in now) { if (n > 3 && old[k] && now[k] > old[k] * 1.0005) out.push({ kind: k, name: e.name, date: w.start.slice(0, 10), id: w.id, old: old[k], v: now[k] }); old[k] = Math.max(old[k] || 0, now[k]); }
    }
    return out;
  }
  const countIn = (events, from, to) => events.filter(e => e.date >= from && e.date <= to).length;
  // Records per 30 days over the `win` days ending on each date. It starts once the log is a full window long.
  function prRate(events, first, from, to, win) {
    const full = dayKey(addDays(parseDay(first), win - 1)), start = from > full ? from : full, out = []; if (start > to) return out;
    const step = Math.max(1, Math.ceil(daysBetween(start, to) / 90));
    for (let i = Math.floor(daysBetween(start, to) / step); i >= 0; i--) { const d = dayKey(addDays(parseDay(to), -i * step)), n = countIn(events, dayKey(addDays(parseDay(d), 1 - win)), d); out.push({ date: d, n, rate: n * 30 / win }); }
    return out;
  }

  // Trained regularly for six weeks without beating the earlier best.
  function plateaus(state, today) {
    const out = [];
    for (const name of Object.keys(useCounts(state))) {
      const h = historyOf(state, name).filter(p => p.e1 && p.date <= today), now = recent(h, today, 42), before = h.slice(0, h.length - now.length);
      if (now.length < 4 || !before.length) continue;
      const a = Math.max(...now.map(p => p.e1)), b = Math.max(...before.map(p => p.e1));
      if (a <= b) out.push({ name, now: a, best: b, sessions: now.length, since: before.find(p => p.e1 === b).date });
    }
    return out.sort((x, y) => x.now / x.best - y.now / y.best);
  }

  // Every time an estimated 1RM beat all earlier sessions. The first session sets the baseline and isn't a record.
  function records(state) {
    const best = {}, out = [];
    for (const w of state.workouts) for (const e of w.ex) {
      const b = bestSet(e.name, e.sets, weightOn(state, w.start.slice(0, 10))); if (!b) continue;
      const old = best[e.name];
      if (old && b.e > old * 1.0005) out.push({ name: e.name, date: w.start.slice(0, 10), id: w.id, e1: b.e, old, set: b.s });
      if (!old || b.e > old) best[e.name] = b.e;
    }
    return out;
  }

  // ---------- today's suggestion
  function nextLoad(state, name, reps, today) {
    const all = historyOf(state, name), h = all.filter(p => p.sets.some(isWork)), last = h[h.length - 1], u = state.settings.unit, m = /^(\d+)(?:-(\d+))?$/.exec(reps || '');
    let lo = m ? +m[1] : state.settings.repLow, hi = m ? +(m[2] || m[1]) : state.settings.repHigh; if (hi < lo) hi = lo;
    const work = last ? last.sets.filter(isWork) : []; if (!work.length) return { lo, hi, w: null, why: `first time, so pick a weight you can lift ${lo} to ${hi} times` };
    const top = Math.max(...work.map(s => s.w || 0)), at = work.filter(s => (s.w || 0) === top), low = Math.min(...at.map(s => s.r));
    if (!top) return { lo, hi, w: null, why: `beat ${last.reps} reps` };
    const gap = today ? daysBetween(all[all.length - 1].date, today) : 0;
    const assisted = /assist/i.test(name), step = u === 'lb' ? 5 : 2.5, shown = fromKg(top, u);
    if (gap > 28 && !assisted) return { lo, hi, w: toKg(Math.max(step, Math.floor(shown * 0.9 / step) * step), u), why: `about 10% lighter after ${Math.round(gap / 7)} weeks away` };
    if (low >= hi) { const v = assisted ? Math.max(0, shown - step) : Math.max(shown + step, Math.round(shown * 1.025 / step) * step); return { lo, hi, w: toKg(v, u), why: `all sets reached ${hi} reps last time` }; }
    return { lo, hi, w: top, why: `add a rep, last time ${at.map(s => s.r).join(', ')}` };
  }
  function suggest(state, today) {
    const rep = muscleReport(state, today), by = Object.fromEntries(rep.map(r => [r.muscle, r])), used = useCounts(state), plan = planWeek(state, today);
    // Anything trained today is finished for today, even when the week still owes sets of it.
    const didToday = new Set(state.workouts.filter(w => w.start.slice(0, 10) === today).flatMap(w => w.ex.map(e => e.name))), didNorm = new Set([...didToday].map(norm));
    const latest = {}, last = {}; for (const w of state.workouts) for (const e of w.ex) last[e.name] = w.start;
    for (const w of state.workouts) if (daysBetween(w.start, today) < 120) for (const e of w.ex) latest[e.name] = (latest[e.name] || 0) + 1;
    const pick = (muscles, taken) => {
      const ok = n => !taken.has(n) && !isMarker(n) && musclesOf(n, state.exercises).p.some(x => muscles.includes(x));
      return Object.keys(latest).filter(ok).sort((a, b) => latest[b] - latest[a])[0] || Object.keys(last).filter(ok).sort((a, b) => last[a] < last[b] ? 1 : -1)[0] || EX.NAMES.find(n => ok(n) && musclesOf(n, state.exercises).p.length === 1) || EX.NAMES.find(ok);
    };
    let want = plan.filter(p => p.left > 0 && p.item.kind !== 'tick' && !(p.item.kind === 'exercise' && didNorm.has(norm(p.item.name)))).map(p => {
      const ms = p.item.kind === 'muscle' ? p.item.muscles : musclesOf(p.item.name, state.exercises).p;
      return { muscles: ms, name: p.item.kind === 'exercise' ? p.item.name : null, left: p.item.unit === 'days' ? 3 : p.left, frac: p.left / p.due, carry: p.carry, reps: p.item.reps };
    });
    if (!plan.length) want = [...rep].sort((a, b) => b.score - a.score).filter(r => r.status !== 'strong' && r.week < r.target).map(r => ({ muscles: [r.muscle], name: null, left: Math.min(4, Math.ceil(r.target - r.week)), frac: 1 - r.week / r.target, carry: 0, reps: '' }));
    for (const w of want) {
      const rs = w.muscles.map(m => by[m]).filter(Boolean); w.need = rs.length ? Math.max(...rs.map(r => r.score)) : 0; w.fresh = rs.every(r => r.fresh);
      w.score = (0.6 * w.frac + 0.4 * w.need + (w.carry ? 0.1 : 0)) * (w.fresh ? 1 : 0.5);
    }
    want.sort((a, b) => b.score - a.score);
    let room = state.settings.sessionSets; const out = [], taken = new Set([...didToday, ...want.filter(w => w.name).map(w => w.name)]);
    for (const w of want) {
      if (room < 1) break;
      const name = w.name || pick(w.muscles, taken); if (!name || out.some(o => o.name === name)) continue; taken.add(name);
      const sets = Math.min(4, Math.ceil(w.left), room); room -= sets;
      out.push({ name, sets, muscles: w.muscles, carry: w.carry, need: w.need, fresh: w.fresh, load: nextLoad(state, name, w.reps, today), reps: w.reps });
    }
    return out;
  }

  // How each exercise in one workout compared with the best of the eight weeks before it.
  function review(state, workout) {
    const d = workout.start.slice(0, 10), bal = balance(state, d), rec = new Set(records(state).filter(r => r.id === workout.id).map(r => r.name));
    return workout.ex.map(e => {
      const b = bestSet(e.name, e.sets, weightOn(state, d)), n = hardSets(e.name, e.sets, state.exercises);
      const prev = historyOf(state, e.name).filter(p => p.start < workout.start && p.e1 && daysBetween(p.date, d) <= 56).map(p => p.e1);
      const change = b && prev.length ? b.e / Math.max(...prev) - 1 : null, l = bal.lifts.find(x => x.name === e.name);
      const rpe = mean(e.sets.filter(s => isWork(s) && s.rpe).map(s => s.rpe));
      return { name: e.name, sets: n, e1: b && b.e, change, pr: rec.has(e.name), dev: l ? l.dev : null, rpe, status: change == null ? 'new' : change > 0.0005 ? 'ahead' : change >= -0.025 ? 'level' : 'below' };
    });
  }

  // Renames an exercise everywhere. If the new name already exists the two histories become one.
  function renameExercise(state, from, to) {
    for (const w of state.workouts) {
      const out = []; for (const e of w.ex) { const n = e.name === from ? to : e.name, same = out.find(x => x.name === n); if (same && (e.name === from || from === n || same.was)) { same.sets.push(...e.sets); if (e.notes) same.notes = [same.notes, e.notes].filter(Boolean).join('\n'); } else out.push({ ...e, name: n, sets: [...e.sets], was: e.name === from }); }
      w.ex = out.map(({ was, ...e }) => e);
    }
    for (const r of state.routines) for (const e of r.ex) if (e.name === from) e.name = to;
    for (const p of state.plan) if (p.kind === 'exercise' && norm(p.name) === norm(from)) p.name = to;
    if (state.exercises[from]) { if (!state.exercises[to] || !state.exercises[to].p) state.exercises[to] = state.exercises[from]; delete state.exercises[from]; }
  }

  const isSwapped = s => s.r >= 40 && s.w > 0 && s.w / LB <= 20 && s.r > 3 * s.w / LB;
  function fixSwapped(state, name) { for (const w of state.workouts) for (const e of w.ex) if (e.name === name) for (const s of e.sets) if (isSwapped(s)) { const u = state.settings.unit, reps = Math.round(fromKg(s.w, u)); s.w = toKg(s.r, u); s.r = reps; } }
  function halve(state, name, date, before) { for (const w of state.workouts) if (before ? w.start.slice(0, 10) < date : w.start.slice(0, 10) >= date) for (const e of w.ex) if (e.name === name) for (const s of e.sets) if (s.w) s.w /= 2; }

  // Things in the log that would distort the statistics.
  function checkData(state) {
    const used = useCounts(state), names = Object.keys(used).filter(n => used[n]), out = [];
    // Two copies of the history confuse every other check, so deal with those first.
    const copies = findCopies(state).length; if (copies) return [{ type: 'copies', n: copies }];
    for (const n of names) { const m = musclesOf(n, state.exercises), set = state.exercises[n] && state.exercises[n].p; if (!m.p.length && !m.cardio && !m.small && !m.marker && !set) out.push({ type: 'muscles', name: n, sessions: used[n] }); }
    // "Bench Press" next to "Bench Press (Barbell)": probably one exercise logged under two names.
    const bare = n => norm(n.replace(/\(.*?\)/g, ''));
    names.forEach((n, i) => {
      const twin = names.slice(i + 1).find(x => norm(x) === norm(n)); if (twin) { const [a, b] = used[n] < used[twin] ? [n, twin] : [twin, n]; return out.push({ type: 'twin', name: a, into: b }); }
      if (n.includes('(')) return; const sibs = names.filter(x => x !== n && x.includes('(') && bare(x) === norm(n)); if (sibs.length !== 1) return;
      // Same name but very different loads means different equipment, so leave those apart.
      const mid = x => median(historyOf(state, x).filter(p => p.e1).map(p => p.e1)), a = mid(n), b = mid(sibs[0]); if (!a || !b || Math.max(a / b, b / a) < 1.3) out.push({ type: 'twin', name: n, into: sibs[0] });
    });
    // Dumbbells logged as a pair for a while and per hand after that (or the other way round): the weight jumps by about 2.
    const doubled = new Set();
    for (const n of names) {
      if (!/dumb+ell/i.test(n)) continue;
      const h = state.workouts.flatMap(w => w.ex.filter(e => e.name === n).map(e => ({ date: w.start.slice(0, 10), w: Math.max(0, ...e.sets.filter(isWork).map(s => s.w || 0)) }))).filter(x => x.w > 0); let best = null;
      for (let i = 3; i <= h.length - 3; i++) { const sse = a => { const l = a.map(x => Math.log(x.w)), m = mean(l); return sum(l.map(v => (v - m) ** 2)); }, e = sse(h.slice(0, i)) + sse(h.slice(i)); if (!best || e < best.e) best = { e, i }; }
      if (!best) continue; const a = median(h.slice(0, best.i).map(x => x.w)), b = median(h.slice(best.i).map(x => x.w)), k = Math.max(a / b, b / a); if (k < 1.5 || k > 2.6) continue;
      doubled.add(n); out.push({ type: 'double', name: n, before: a > b, date: h[best.i].date, sessions: a > b ? best.i : h.length - best.i, high: Math.max(a, b), low: Math.min(a, b) });
    }
    // Weight and reps typed into each other's box.
    for (const n of names) { let c = 0, eg; for (const w of state.workouts) for (const e of w.ex) if (e.name === n) for (const s of e.sets) if (isSwapped(s)) { c++; eg = s; } if (c) out.push({ type: 'swap', name: n, sets: c, set: eg }); }
    // One session far above its neighbours is usually a typo or a kg/lb mix-up, and it becomes a false record.
    for (const n of names) {
      if (doubled.has(n)) continue; const h = historyOf(state, n).filter(p => p.e1); if (h.length < 5) continue;
      for (const p of h) { const near = h.filter(q => q !== p && Math.abs(daysBetween(p.date, q.date)) <= 90).map(q => q.e1), m = median(near); if (near.length < 4 || p.e1 <= 1.5 * m) continue;
        // Several heavy sessions close together are more likely another machine than repeated typos.
        if (near.filter(v => v > 1.3 * m).length >= 2) continue; out.push({ type: 'high', name: n, id: p.id, date: p.date, set: p.best, e1: p.e1, usual: m }); }
    }
    return out;
  }

  // Past workouts worth repeating: the latest of each name you use, or the latest few if your names are just times of day.
  const GENERIC = /^((early |late )?(morning|midday|noon|lunch|afternoon|evening|night|midnight)( workout)?|workout|new workout|quick workout)$/i;
  function repeats(state) {
    const seen = {}, last = state.workouts[state.workouts.length - 1]; if (!last) return [];
    for (const w of state.workouts) if (!GENERIC.test(w.name.trim()) && daysBetween(w.start, last.start) < 270) { const o = seen[norm(w.name) || w.name] = seen[norm(w.name) || w.name] || { n: 0 }; o.n++; o.w = w; }
    const named = Object.values(seen).filter(o => o.n > 1).sort((a, b) => a.w.start < b.w.start ? 1 : -1).slice(0, 8);
    return named.length ? named : state.workouts.slice(-4).reverse().map(w => ({ n: 1, w }));
  }
  function mainMuscles(state, w, k = 3) { const m = {}; for (const e of w.ex) { const t = {}; addSets(t, e.name, e.sets, state.exercises); for (const x of musclesOf(e.name, state.exercises).p) m[x] = (m[x] || 0) + (t[x] || 0); } return Object.keys(m).filter(x => m[x]).sort((a, b) => m[b] - m[a]).slice(0, k); }

  // Statistics look back from today. If the log stops earlier, as an old export does, look back from its last workout instead.
  function statsDay(state, today) { const past = state.workouts.filter(w => w.start.slice(0, 10) <= today), l = past[past.length - 1]; return l && daysBetween(l.start, today) >= 21 ? l.start.slice(0, 10) : today; }

  const api = { dayList, ideas, usesIncline, toSec, cardioBests, mergeBody, readRenpho, dailyBody, weightOn, latestWeight, ageFactor, findCopies, removeCopies, BODY, liftCurve, scoreCurve, normCdf, spread, scoreZ, zScore, bodyStrength, bodyShare, prEvents, prRate, countIn, doneSets, checkOff, uncheck, logSets, usualSets, bests, withActive, isMarker, familyOf, brzycki, medianFor, percentileOf, liftScores, totalStrength, strengthHistory, fixSwapped, halve, isTimed, hardSets, volumeOf, renameExercise, checkData, repeats, mainMuscles, statsDay, GENERIC, LB, pad, clamp, sum, mean, median, uid, num, toKg, fromKg, stamp, dayKey, parseDay, addDays, weekOf, nextWeek, daysBetween, blankState, cleanState, cleanSet, mergeWorkouts, mergeState, readStrong, writeCSV, norm, matchExercise, musclesOf, useCounts, readList, writeList, isWork, loadOf, epley, bestSet, historyOf, trendOf, recent, weeklySets, weekKeys, targetAt, doneIn, planWeek, balance, muscleReport, plateaus, records, nextLoad, suggest, review };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
