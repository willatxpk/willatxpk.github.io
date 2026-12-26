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
      v: 1, workouts: [], plan: [], ticks: [], routines: [], exercises: {},
      settings: { unit: 'lb', weekStart: 1, carryCap: 50, sessionSets: 18, rest: 120, bodyweight: null, reference: 'both', repLow: 6, repHigh: 10, defaultSets: 10 },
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
        name: str(e.name).trim(), notes: str(e.notes, 5000),
        sets: list(e.sets).map(x => cleanSet({ w: pos(x.w), r: pos(x.r), rpe: pos(x.rpe), tag: 'WDF'.includes(x.tag || '-') ? x.tag : '', sec: pos(x.sec), dist: pos(x.dist) })),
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
    const o = raw.settings || {}, t = s.settings;
    if (o.unit === 'kg') t.unit = 'kg';
    if (o.weekStart === 0) t.weekStart = 0;
    if (['men', 'women'].includes(o.reference)) t.reference = o.reference;
    for (const [k, a, b] of [['carryCap', 0, 100], ['sessionSets', 3, 60], ['rest', 0, 900], ['repLow', 1, 30], ['repHigh', 1, 30], ['defaultSets', 1, 40]]) if (num(o[k]) != null) t[k] = clamp(num(o[k]), a, b);
    if (pos(o.bodyweight)) t.bodyweight = pos(o.bodyweight);
    return s;
  }
  function cleanSet(x) { const o = {}; for (const k in x) if (x[k] != null && x[k] !== '') o[k] = x[k]; return o; }

  const workoutKey = w => w.start.slice(0, 16);
  // Adds workouts that aren't already there. A session you already have in that minute is the same session, but one
  // file can hold two back-dated sessions with the same time and different names, so keep both of those.
  function mergeWorkouts(have, add) {
    const old = new Set(have.map(workoutKey)), seen = new Set(); let added = 0, skipped = 0; const out = [...have];
    for (const w of add) { const k = workoutKey(w) + '|' + w.name; if (old.has(workoutKey(w)) || seen.has(k)) skipped++; else { seen.add(k); out.push(w); added++; } }
    out.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    return { workouts: out, added, skipped };
  }
  function mergeState(cur, inc) {
    const m = mergeWorkouts(cur.workouts, inc.workouts), out = { ...cur, workouts: m.workouts, plan: [...cur.plan], ticks: [...cur.ticks], routines: [...cur.routines], exercises: { ...inc.exercises, ...cur.exercises } };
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
      weight: col('weight', 'weight (kg)', 'weight (lb)', 'weight (lbs)'), wu: col('weight unit'), dist: col('distance', 'distance (meters)', 'distance (km)', 'distance (miles)'), du: col('distance unit'),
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
      const s = cleanSet({ w: weight ? toKg(weight, u) : null, r: num(g(c.reps)) || null, rpe: num(g(c.rpe)) || null, sec: num(g(c.sec)) || null, dist: dist ? dist * (metres[distUnit] || 1) : null, tag: /^[WDF]$/i.test(order) ? order.toUpperCase() : '' });
      if (!s.r && !s.sec && !s.dist) continue;
      e.sets.push(s); sets++;
    }
    const workouts = [...map.values()].map(w => ({ ...w, ex: w.ex.filter(e => e.sets.length) })).filter(w => w.ex.length);
    return { workouts, sets, bad, needsUnit };
  }

  function writeCSV(state) {
    const u = state.settings.unit, q = v => { v = v == null ? '' : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const rows = [['Date', 'Workout Name', 'Duration', 'Exercise Name', 'Set Order', 'Weight', 'Weight Unit', 'Reps', 'RPE', 'Distance', 'Distance Unit', 'Seconds', 'Notes', 'Workout Notes']];
    for (const w of state.workouts) for (const e of w.ex) {
      let n = 0;
      e.sets.forEach((s, i) => rows.push([w.start.replace('T', ' '), w.name, w.min ? w.min + 'm' : '', e.name, s.tag || ++n, s.w ? +(+fromKg(s.w, u)).toFixed(2) : 0, u === 'lb' ? 'lbs' : 'kg', s.r || 0, s.rpe || '', s.dist ? +s.dist.toFixed(1) : 0, 'm', s.sec || 0, i ? '' : e.notes, w.notes]));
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
  function musclesOf(name, custom) {
    if (custom && custom[name] && custom[name].p) return custom[name];
    const l = name.toLowerCase();
    for (const [re, p, s] of EX.RULES) if (re.test(l)) return { p, s, cardio: !p.length };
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
  // Sets that count towards volume: reps, or time held for planks and carries.
  const hardSets = (name, sets, custom) => musclesOf(name, custom).cardio ? 0 : sets.filter(s => isWork(s) || (s.tag !== 'W' && s.sec > 0)).length;
  const volumeOf = sets => sum(sets.filter(isWork).map(s => (s.w || 0) * s.r));
  const bodyLift = name => /pull ?-?up|chin ?-?up|\bdips?\b/i.test(name) && !/machine|cable/i.test(name);
  // Load that was actually lifted. Pull-ups and dips add bodyweight; assisted ones subtract the help.
  function loadOf(name, s, bw) {
    if (/\(band\)/i.test(name)) return null;
    if (bodyLift(name)) { if (!bw) return null; return /assist/i.test(name) ? Math.max(0, bw - (s.w || 0)) : bw + (s.w || 0); }
    return /assist/i.test(name) ? null : s.w || null;
  }
  // Epley, sets of 1 to 10 reps only. One rep is its own maximum.
  const epley = (w, r) => !w || !r || r > 10 ? null : r === 1 ? w : w * (1 + r / 30);
  function bestSet(name, sets, bw) { let b = null; for (const s of sets) if (isWork(s)) { const e = epley(loadOf(name, s, bw), s.r); if (e && (!b || e > b.e)) b = { e, s }; } return b; }

  // One entry per session that trained the exercise.
  function historyOf(state, name) {
    const out = [];
    for (const w of state.workouts) for (const e of w.ex) if (e.name === name) {
      const b = bestSet(name, e.sets, state.settings.bodyweight), work = e.sets.filter(isWork);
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
        const cardio = musclesOf(e.name, state.exercises).cardio, c = cardio ? e.sets.filter(s => s.sec || s.dist || s.r).length : hardSets(e.name, e.sets, state.exercises); if (!c) continue;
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

  // ---------- where you're strong and where you're behind
  function reference(which) {
    return EX.REFERENCE.map(r => ({ ...r, ref: which === 'men' ? r.med[0] : which === 'women' ? r.med[1] : Math.sqrt(r.med[0] * r.med[1]) }));
  }
  // Each lift divided by its reference gives a scale factor. A lift is strong or weak relative to your own median factor.
  function balance(state, today) {
    const best = days => reference(state.settings.reference).map(r => {
      let b = null; for (const w of state.workouts) { const d = w.start.slice(0, 10); if (d > today || daysBetween(d, today) >= days) continue;
        for (const e of w.ex) if (r.test.test(e.name.toLowerCase().trim())) { const x = bestSet(e.name, e.sets, null); if (x && (!b || x.e > b.e1)) b = { e1: x.e, name: e.name, date: d }; } }
      return b && { ...r, ...b };
    }).filter(Boolean);
    let window = 90, lifts = best(90); if (lifts.length < 3) { const l = best(365); if (l.length >= 3) { lifts = l; window = 365; } }
    if (lifts.length < 3) return { lifts: [], have: lifts.length, window };
    const mid = median(lifts.map(l => l.e1 / l.ref));
    return { window, have: lifts.length, lifts: lifts.map(l => ({ id: l.id, label: l.label, name: l.name, date: l.date, e1: l.e1, expected: l.ref * mid, dev: l.e1 / (l.ref * mid) - 1 })).sort((a, b) => b.dev - a.dev) };
  }

  // These get steady indirect work from heavy pulling, so their default target is halved.
  const MINOR = ['forearms', 'traps', 'lower back'];
  function muscleReport(state, today) {
    const bal = balance(state, today), plan = planWeek(state, today), names = Object.keys(useCounts(state)), got = {}, seen = {};
    const past = state.workouts.filter(w => w.start.slice(0, 10) <= today);
    const span = past.length ? clamp((daysBetween(past[0].start, today) + 1) / 7, 1, 4) : 4;
    for (const w of past) { const ago = daysBetween(w.start, today); for (const e of w.ex) { const m = {}; addSets(m, e.name, e.sets, state.exercises);
      for (const k in m) { if (ago < 28) got[k] = (got[k] || 0) + m[k]; if (ago < 2) seen[k] = (seen[k] || 0) + m[k]; } } }
    const trends = {}; for (const n of names) { const t = trendOf(recent(historyOf(state, n), today, 56)); if (t) trends[n] = t; }
    return EX.MUSCLES.map(m => {
      const own = plan.filter(p => p.item.kind === 'muscle' && p.item.unit === 'sets' && p.item.muscles.length === 1 && p.item.muscles[0] === m);
      const target = own.length ? sum(own.map(p => p.target)) : state.settings.defaultSets * (MINOR.includes(m) ? 0.5 : 1), sets = (got[m] || 0) / span;
      const devs = bal.lifts.filter(l => musclesOf(l.name, state.exercises).p.includes(m)).map(l => l.dev), dev = mean(devs);
      const ts = Object.keys(trends).filter(n => musclesOf(n, state.exercises).p.includes(m)).map(n => trends[n]);
      const slope = mean(ts.map(t => t.slope)), ups = ts.filter(t => t.dir === 'up').length, downs = ts.filter(t => t.dir === 'down').length;
      const dir = !ts.length ? null : ups > downs ? 'up' : downs > ups ? 'down' : 'flat';
      const parts = [[0.5, clamp(1 - sets / target, 0, 1)]];
      if (dev != null) parts.push([0.3, clamp(-dev / 0.2, 0, 1)]);
      if (dir) parts.push([0.2, dir === 'down' ? 1 : dir === 'flat' ? 0.4 : 0]);
      const score = sum(parts.map(p => p[0] * p[1])) / sum(parts.map(p => p[0]));
      const status = dev != null && dev >= 0.1 ? 'strong' : score >= 0.35 || (dev != null && dev <= -0.1) ? 'behind' : 'ok';
      return { muscle: m, sets, target, dev, slope, dir, score, status, fresh: (seen[m] || 0) < 4 };
    }).sort((a, b) => b.score - a.score);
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
      const b = bestSet(e.name, e.sets, state.settings.bodyweight); if (!b) continue;
      const old = best[e.name];
      if (old && b.e > old * 1.0005) out.push({ name: e.name, date: w.start.slice(0, 10), id: w.id, e1: b.e, old, set: b.s });
      if (!old || b.e > old) best[e.name] = b.e;
    }
    return out;
  }

  // ---------- today's suggestion
  function nextLoad(state, name, reps, today) {
    const h = historyOf(state, name), last = h[h.length - 1], u = state.settings.unit, m = /^(\d+)(?:-(\d+))?$/.exec(reps || '');
    let lo = m ? +m[1] : state.settings.repLow, hi = m ? +(m[2] || m[1]) : state.settings.repHigh; if (hi < lo) hi = lo;
    const work = last ? last.sets.filter(isWork) : []; if (!work.length) return { lo, hi, w: null, why: `first time, so pick a weight you can lift ${lo} to ${hi} times` };
    const top = Math.max(...work.map(s => s.w || 0)), at = work.filter(s => (s.w || 0) === top), low = Math.min(...at.map(s => s.r));
    if (!top) return { lo, hi, w: null, why: `beat ${last.reps} reps` };
    const gap = today ? daysBetween(last.date, today) : 0;
    const assisted = /assist/i.test(name), step = u === 'lb' ? 5 : 2.5, shown = fromKg(top, u);
    if (gap > 28 && !assisted) return { lo, hi, w: toKg(Math.max(step, Math.floor(shown * 0.9 / step) * step), u), why: `about 10% lighter after ${Math.round(gap / 7)} weeks away` };
    if (low >= hi) { const v = assisted ? Math.max(0, shown - step) : Math.max(shown + step, Math.round(shown * 1.025 / step) * step); return { lo, hi, w: toKg(v, u), why: `all sets reached ${hi} reps last time` }; }
    return { lo, hi, w: top, why: `add a rep, last time ${at.map(s => s.r).join(', ')}` };
  }
  function suggest(state, today) {
    const rep = muscleReport(state, today), by = Object.fromEntries(rep.map(r => [r.muscle, r])), used = useCounts(state), plan = planWeek(state, today);
    const latest = {}; for (const w of state.workouts) if (daysBetween(w.start, today) < 120) for (const e of w.ex) latest[e.name] = (latest[e.name] || 0) + 1;
    const pick = (muscles, taken) => {
      const ok = n => !taken.has(n) && musclesOf(n, state.exercises).p.some(x => muscles.includes(x));
      return Object.keys(latest).filter(ok).sort((a, b) => latest[b] - latest[a])[0] || Object.keys(used).filter(ok).sort((a, b) => used[b] - used[a])[0] || EX.NAMES.find(n => ok(n) && musclesOf(n, state.exercises).p.length === 1) || EX.NAMES.find(ok);
    };
    let want = plan.filter(p => p.left > 0 && p.item.kind !== 'tick').map(p => {
      const ms = p.item.kind === 'muscle' ? p.item.muscles : musclesOf(p.item.name, state.exercises).p;
      return { muscles: ms, name: p.item.kind === 'exercise' ? p.item.name : null, left: p.item.unit === 'days' ? 3 : p.left, frac: p.left / p.due, carry: p.carry, reps: p.item.reps };
    });
    if (!plan.length) want = rep.filter(r => r.status !== 'strong' && r.sets < r.target).map(r => ({ muscles: [r.muscle], name: null, left: Math.min(4, Math.ceil(r.target - r.sets)), frac: 1 - r.sets / r.target, carry: 0, reps: '' }));
    for (const w of want) {
      const rs = w.muscles.map(m => by[m]).filter(Boolean); w.need = rs.length ? Math.max(...rs.map(r => r.score)) : 0; w.fresh = rs.every(r => r.fresh);
      w.score = (0.6 * w.frac + 0.4 * w.need + (w.carry ? 0.1 : 0)) * (w.fresh ? 1 : 0.5);
    }
    want.sort((a, b) => b.score - a.score);
    let room = state.settings.sessionSets; const out = [], taken = new Set(want.filter(w => w.name).map(w => w.name));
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
      const b = bestSet(e.name, e.sets, state.settings.bodyweight), n = hardSets(e.name, e.sets, state.exercises);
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

  // Things in the log that would distort the statistics.
  function checkData(state) {
    const used = useCounts(state), names = Object.keys(used).filter(n => used[n]), out = [];
    for (const n of names) { const m = musclesOf(n, state.exercises), set = state.exercises[n] && state.exercises[n].p; if (!m.p.length && !m.cardio && !set) out.push({ type: 'muscles', name: n, sessions: used[n] }); }
    // "Bench Press" next to "Bench Press (Barbell)": probably one exercise logged under two names.
    const bare = n => norm(n.replace(/\(.*?\)/g, ''));
    names.forEach((n, i) => {
      const twin = names.slice(i + 1).find(x => norm(x) === norm(n)); if (twin) { const [a, b] = used[n] < used[twin] ? [n, twin] : [twin, n]; return out.push({ type: 'twin', name: a, into: b }); }
      if (n.includes('(')) return; const sibs = names.filter(x => x !== n && x.includes('(') && bare(x) === norm(n)); if (sibs.length === 1) out.push({ type: 'twin', name: n, into: sibs[0] });
    });
    // One session far above its neighbours is usually a typo or a kg/lb mix-up, and it becomes a false record.
    for (const n of names) {
      const h = historyOf(state, n).filter(p => p.e1); if (h.length < 5) continue;
      for (const p of h) { const near = h.filter(q => q !== p && Math.abs(daysBetween(p.date, q.date)) <= 90).map(q => q.e1), m = median(near); if (near.length >= 4 && p.e1 > 1.4 * m) out.push({ type: 'high', name: n, id: p.id, date: p.date, set: p.best, e1: p.e1, usual: m }); }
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

  const api = { isTimed, hardSets, volumeOf, renameExercise, checkData, repeats, mainMuscles, statsDay, GENERIC, LB, pad, clamp, sum, mean, median, uid, num, toKg, fromKg, stamp, dayKey, parseDay, addDays, weekOf, nextWeek, daysBetween, blankState, cleanState, cleanSet, mergeWorkouts, mergeState, readStrong, writeCSV, norm, matchExercise, musclesOf, useCounts, readList, writeList, isWork, loadOf, epley, bestSet, historyOf, trendOf, recent, weeklySets, weekKeys, targetAt, doneIn, planWeek, balance, muscleReport, plateaus, records, nextLoad, suggest, review };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
