'use strict';
/* ============ Assistant planner: daily + weekly plans ============ */

function taskScore(t, day) {
  let s = PRIO[t.priority].weight;
  if (t.due) {
    const diff = Math.round((parseYmd(t.due) - sod(day)) / 86400000);
    s += diff < 0 ? 90 : diff === 0 ? 70 : diff === 1 ? 45 : diff <= 3 ? 25 : diff <= 7 ? 10 : 0;
  }
  s += Math.min(10, (Date.now() - t.createdAt) / 86400000); // older tasks float up slowly
  return s;
}

function busyOn(day, from) {
  const d0 = sod(day), d1 = addDays(d0, 1), s = state.settings, busy = [];
  for (const e of state.external.events) {
    if (e.allDay || e.free) continue;
    if (e.end > d0 && e.start < d1) busy.push({ start: e.start, end: e.end });
  }
  for (const b of state.blocks) {
    if (b.end <= d0 || b.start >= d1) continue;
    if (b.source === 'plan' && b.start >= from) continue; // will be re-planned
    const t = getTask(b.taskId);
    if (t && t.done && b.start >= Date.now()) continue;
    busy.push({ start: b.start, end: b.end });
  }
  if (s.lunchMin > 0) {
    const ls = atMin(d0, hm(s.lunchStart));
    busy.push({ start: ls, end: ls + s.lunchMin * 60000 });
  }
  return busy.sort((a, b) => a.start - b.start);
}

function freeIntervals(from, to, busy) {
  const free = []; let cur = from;
  for (const b of busy) {
    if (b.end <= cur) continue;
    if (b.start >= to) break;
    if (b.start > cur) free.push({ start: cur, end: Math.min(b.start, to) });
    cur = Math.max(cur, b.end);
  }
  if (cur < to) free.push({ start: cur, end: to });
  return free.filter(f => f.end - f.start >= 15 * 60000);
}

function planCandidates(exclude) {
  const now = Date.now();
  const manual = new Set(state.blocks.filter(b => b.source === 'manual' && b.end > now).map(b => b.taskId));
  const rem = new Map();
  for (const t of state.tasks) {
    if (t.done || exclude.has(t.id) || manual.has(t.id)) continue;
    const left = Math.max(15, Math.round(((t.estimate ?? 60) - (t.logged || 0)) / 5) * 5);
    rem.set(t.id, left);
  }
  return rem;
}

/* Plans one day. `rem` (taskId -> minutes left) is shared and mutated so weekly plans don't double-book. */
function planDay(day, rem, limit = Infinity) {
  const s = state.settings, now = Date.now();
  const d0 = sod(day);
  const ws = atMin(d0, hm(s.workStart)), we = atMin(d0, hm(s.workEnd));
  const isToday = d0 === sod(now);
  const from = isToday ? Math.max(ws, Math.ceil(now / 900000) * 900000) : ws;
  const out = { day: d0, items: [], breaks: [], capacity: 0, planned: 0 };
  if (from >= we) return out;
  const free = freeIntervals(from, we, busyOn(d0, from));
  out.capacity = free.reduce((a, f) => a + (f.end - f.start) / 60000, 0);

  const order = [...rem.keys()].map(getTask).filter(Boolean)
    .sort((a, b) => taskScore(b, d0) - taskScore(a, d0));
  const maxChunk = Math.max(30, s.breakEvery);
  let contiguous = 0, lastEnd = 0;

  for (const f of free) {
    let cur = f.start;
    if (cur - lastEnd >= 10 * 60000) contiguous = 0;
    while (f.end - cur >= 15 * 60000) {
      const space = (f.end - cur) / 60000;
      if (contiguous >= s.breakEvery - 15 && contiguous > 0) {
        const bEnd = Math.min(f.end, cur + s.breakMin * 60000);
        out.breaks.push({ start: cur, end: bEnd });
        cur = bEnd; contiguous = 0; continue;
      }
      const room = Math.min(space, s.breakEvery - contiguous, maxChunk);
      let placed = false;
      for (const t of order) {
        const r = rem.get(t.id);
        if (!r) continue;
        const urgent = t.due && parseYmd(t.due) <= addDays(d0, 1);
        if (out.planned >= limit && !urgent) continue;
        let chunk = Math.min(r, room);
        if (chunk < r) { // partial: only if both pieces are worthwhile
          if (chunk < 25 || r - chunk < 15) continue;
        }
        chunk = Math.floor(chunk / 5) * 5;
        if (chunk < 15) continue;
        out.items.push({ taskId: t.id, start: cur, end: cur + chunk * 60000, partial: chunk < r });
        rem.set(t.id, r - chunk);
        if (r - chunk <= 0) rem.delete(t.id);
        cur += chunk * 60000; contiguous += chunk; out.planned += chunk;
        placed = true; break;
      }
      if (!placed) break;
    }
    lastEnd = cur;
  }
  // merge adjacent chunks of the same task
  out.items = out.items.reduce((acc, it) => {
    const last = acc[acc.length - 1];
    if (last && last.taskId === it.taskId && last.end === it.start) { last.end = it.end; last.partial = it.partial; }
    else acc.push({ ...it });
    return acc;
  }, []);
  return out;
}

function unplacedImportant(rem, refDay) {
  return [...rem.keys()].map(getTask).filter(t => t && (t.priority <= 2 || (t.due && parseYmd(t.due) <= addDays(sod(refDay), 1))))
    .sort((a, b) => taskScore(b, refDay) - taskScore(a, refDay));
}

function buildDayPlan(day, exclude = new Set()) {
  const rem = planCandidates(exclude);
  const total = rem.size;
  const p = planDay(day, rem);
  return { mode: 'day', start: sod(day), days: [p], unplaced: unplacedImportant(rem, day), leftover: rem.size, total };
}

function weekDays(fromDay) {
  const days = []; const s = state.settings;
  for (let i = 0; i < 7; i++) {
    const d = addDays(sod(fromDay), i);
    if (s.workDays.includes(new Date(d).getDay())) days.push(d);
  }
  return days;
}

function buildWeekPlan(fromDay, exclude = new Set()) {
  const rem = planCandidates(exclude);
  const total = rem.size;
  const now = Date.now(), s = state.settings;
  const days = weekDays(fromDay).filter(d => d >= sod(now) && atMin(d, hm(s.workEnd)) - now > 30 * 60000);
  // spread the load: aim for an even share per day (+25%), never more than 80% of a day's free time.
  // Tasks due by the next day ignore the target so deadlines still win.
  const out = [];
  days.forEach((d, i) => {
    const left = [...rem.values()].reduce((a, b) => a + b, 0);
    const share = Math.max(90, left / (days.length - i) * 1.25);
    const cap = planDay(d, new Map(), 0).capacity;
    out.push(planDay(d, rem, Math.min(share, cap * 0.8)));
  });
  return { mode: 'week', start: sod(fromDay), days: out, unplaced: unplacedImportant(rem, fromDay), leftover: rem.size, total };
}

function acceptPlan(plan) {
  const now = Date.now();
  const required = new Set();
  for (const d of plan.days) {
    const d1 = addDays(d.day, 1);
    const from = d.day === sod(now) ? now : d.day;
    state.blocks = state.blocks.filter(b => !(b.source === 'plan' && b.start >= from && b.start < d1));
    for (const it of d.items) state.blocks.push({ id: uid(), taskId: it.taskId, start: it.start, end: it.end, source: 'plan' });
    const key = ymd(d.day);
    const ids = [...new Set(d.items.filter(i => !i.partial).map(i => i.taskId))];
    const prev = state.plans[key];
    state.plans[key] = { accepted: true, required: ids, bonus: prev?.bonus || false, at: now };
    ids.forEach(i => required.add(i));
  }
  save();
  return required.size;
}

function blocksOn(day) {
  const d0 = sod(day), d1 = addDays(d0, 1);
  return state.blocks.filter(b => b.end > d0 && b.start < d1).sort((a, b) => a.start - b.start);
}
function eventsOn(day) {
  const d0 = sod(day), d1 = addDays(d0, 1);
  return state.external.events.filter(e => e.end > d0 && e.start < d1).sort((a, b) => a.start - b.start);
}

/* ============ Focus-list planning (flexible days) ============
   No time slots: picks what to work on each day, sized by how much of the day
   is free of meetings. Tasks with no estimate count as one "chunk" of focus work. */

function dayOpenTime(day) {
  const s = state.settings, d0 = sod(day), now = Date.now();
  let from = atMin(d0, hm(s.workStart)), to = atMin(d0, hm(s.workEnd));
  if (d0 === sod(now)) from = Math.max(from, now);
  const meetings = eventsOn(d0).filter(e => !e.allDay && !e.free);
  if (to <= from) return { open: 0, deep: 0, windows: [], meetings };
  const busy = meetings.map(e => ({ start: e.start, end: e.end })).concat(
    state.blocks.filter(b => b.source === 'manual' && b.end > from && b.start < to).map(b => ({ start: b.start, end: b.end })));
  busy.sort((a, b) => a.start - b.start);
  const windows = freeIntervals(from, to, busy).filter(w => w.end - w.start >= 30 * 60000);
  const mins = w => (w.end - w.start) / 60000;
  return { open: windows.reduce((a, w) => a + mins(w), 0), deep: windows.filter(w => mins(w) >= 60).reduce((a, w) => a + mins(w), 0), windows, meetings };
}
const isQuick = t => t.estimate != null && t.estimate <= 30;
function focusScore(t, day) {
  let sc = taskScore(t, day); const d = ymd(day);
  if (t.doDate === d) sc += 120; else if (t.doDate && t.doDate < d) sc += 60;
  return sc;
}

function pickForDay(day, pool, target = Infinity) {
  const d = ymd(day), info = dayOpenTime(day);
  // focus capacity comes from uninterrupted stretches of 1h+, not from 30-min gaps between meetings
  const bigSlots = Math.min(target, info.deep >= 300 ? 3 : info.deep >= 150 ? 2 : 1);
  const quickSlots = info.open >= 90 ? 4 : 2;
  const cands = [...pool].map(getTask).filter(t => t && !(t.doDate && t.doDate > d));
  const must = cands.filter(t => t.doDate && t.doDate <= d || t.due && t.due <= d);
  const rest = cands.filter(t => !must.includes(t)).sort((a, b) => focusScore(b, day) - focusScore(a, day));
  const big = rest.filter(t => !isQuick(t)).slice(0, Math.max(0, bigSlots - must.filter(t => !isQuick(t)).length));
  const quick = rest.filter(isQuick).slice(0, Math.max(0, quickSlots - must.filter(isQuick).length));
  const picks = [...must, ...big, ...quick].sort((a, b) => isQuick(a) - isQuick(b) || focusScore(b, day) - focusScore(a, day));
  picks.forEach(t => pool.delete(t.id));
  return { day: sod(day), ...info, picks: picks.map(t => t.id), must: new Set(must.map(t => t.id)) };
}

function focusPool(exclude) {
  return new Set(state.tasks.filter(t => !t.done && !exclude.has(t.id)).map(t => t.id));
}
function buildFocusDay(day, exclude = new Set()) {
  const pool = focusPool(exclude);
  const total = pool.size;
  return { style: 'focus', mode: 'day', start: sod(day), days: [pickForDay(day, pool)], leftover: pool.size, total };
}
function buildFocusWeek(fromDay, exclude = new Set()) {
  const pool = focusPool(exclude), total = pool.size, now = Date.now(), s = state.settings;
  const days = weekDays(fromDay).filter(d => d >= sod(now) && atMin(d, hm(s.workEnd)) - now > 30 * 60000);
  // spread the bigger tasks evenly over the remaining days (deadlines still land on time via "must")
  const out = days.map((d, i) => {
    const bigLeft = [...pool].map(getTask).filter(t => t && !isQuick(t)).length;
    return pickForDay(d, pool, Math.max(1, Math.ceil(bigLeft / (days.length - i))));
  });
  return { style: 'focus', mode: 'week', start: sod(fromDay), days: out, leftover: pool.size, total };
}
function acceptFocusPlan(plan) {
  for (const d of plan.days) {
    const key = ymd(d.day);
    for (const id of d.picks) { const t = getTask(id); if (t) t.doDate = key; }
    if (plan.mode === 'day') // things you removed from today go back to the list
      state.tasks.forEach(t => { if (!t.done && t.doDate === key && !d.picks.includes(t.id)) t.doDate = null; });
    const prev = state.plans[key];
    state.plans[key] = { style: 'focus', accepted: true, picks: d.picks, required: d.picks, bonus: prev?.bonus || false, wrapped: prev?.wrapped || false, at: Date.now() };
  }
  save();
}

/* ============ Agenda helpers: why each task, and a good time for it ============ */
function reasonFor(t, day) {
  const d = ymd(day), why = [];
  if (t.due) {
    const diff = Math.round((parseYmd(t.due) - sod(day)) / 86400000);
    why.push(diff < 0 ? `overdue (was due ${dayLabel(t.due)})` : diff === 0 ? 'due today' : diff === 1 ? 'due tomorrow' : diff <= 6 ? `due ${new Date(parseYmd(t.due)).toLocaleDateString([], { weekday: 'long' })}` : `due ${dayLabel(t.due)}`);
  }
  if (t.doDate === d) why.push('you planned it for today');
  else if (t.doDate && t.doDate < d) why.push(`carried over from ${dayLabel(t.doDate)}`);
  if (t.priority === 1) why.push('urgent'); else if (t.priority === 2) why.push('high priority');
  if (t.repeat) why.push(`repeats ${repeatLabel(t.repeat)}`);
  const age = Math.floor((Date.now() - t.createdAt) / 86400000);
  if (!why.length && age >= 5) why.push(`waiting ${age} days`);
  return why.join(' · ');
}
// big tasks get the longest open stretches (longest first), quick wins fill the short gaps
function slotSuggestions(dayPlan) {
  const out = {};
  const wins = [...dayPlan.windows].sort((a, b) => (b.end - b.start) - (a.end - a.start));
  const tasks = dayPlan.picks.map(getTask).filter(Boolean);
  let i = 0;
  for (const t of tasks.filter(t => !isQuick(t))) { if (wins[i]) out[t.id] = wins[i++]; }
  const shortGaps = dayPlan.windows.filter(w => !Object.values(out).includes(w)).sort((a, b) => a.start - b.start);
  let j = 0;
  for (const t of tasks.filter(isQuick)) { if (shortGaps.length) out[t.id] = shortGaps[j++ % shortGaps.length]; }
  return out;
}
const slotText = w => `${fmtT(w.start)}–${fmtT(w.end)} (${fmtDur((w.end - w.start) / 60000)} free)`;
function extrasFor(dayPlan, exclude, n = 3) {
  const d = ymd(dayPlan.day);
  return state.tasks.filter(t => !t.done && !dayPlan.picks.includes(t.id) && !exclude.has(t.id) && !(t.doDate && t.doDate > d))
    .sort((a, b) => focusScore(b, dayPlan.day) - focusScore(a, dayPlan.day)).slice(0, n);
}
