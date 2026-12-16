'use strict';
/* ============ Taskling — data, saving, economy, pet logic ============ */

const STORE_KEY = 'taskling.v1';

const PRIO = {
  1: { label: 'Urgent', short: 'P1', color: '#ef4444', pts: 30, weight: 100 },
  2: { label: 'High',   short: 'P2', color: '#f59e0b', pts: 20, weight: 60 },
  3: { label: 'Normal', short: 'P3', color: '#3b82f6', pts: 12, weight: 30 },
  4: { label: 'Low',    short: 'P4', color: '#94a3b8', pts: 8,  weight: 10 },
};

const STAGES = [
  { name: 'Egg', xp: 0 }, { name: 'Baby', xp: 50 }, { name: 'Kid', xp: 250 },
  { name: 'Teen', xp: 700 }, { name: 'Adult', xp: 1500 }, { name: 'Legend', xp: 4000 },
];

const FOODS = {
  apple:   { e: '🍎', name: 'Apple',      cost: 5,  hunger: 15, happy: 2 },
  onigiri: { e: '🍙', name: 'Rice ball',  cost: 8,  hunger: 25, happy: 4 },
  boba:    { e: '🧋', name: 'Boba tea',   cost: 12, hunger: 8,  happy: 15 },
  ramen:   { e: '🍜', name: 'Ramen',      cost: 14, hunger: 40, happy: 6 },
  pizza:   { e: '🍕', name: 'Pizza',      cost: 18, hunger: 45, happy: 10 },
  cake:    { e: '🍰', name: 'Cake',       cost: 25, hunger: 20, happy: 25 },
  sushi:   { e: '🍣', name: 'Sushi set',  cost: 30, hunger: 55, happy: 18 },
};

const PET_COLORS = ['#7dd3a7', '#f9a8d4', '#93c5fd', '#fcd34d', '#c4b5fd', '#fdba74'];
const LIST_COLORS = ['#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#64748b', '#84cc16'];
const DEFAULT_LISTS = [['Experiments', '🧪'], ['Writing', '✍️'], ['Reviews', '📝'], ['Admin', '🗂️']];

/* ---------- helpers ---------- */
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const pad = n => String(n).padStart(2, '0');
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const sod = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const atMin = (day, min) => { const d = new Date(day); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, min).getTime(); };
const hm = s => { const [h, m] = (s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtT = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtDur = min => { min = Math.round(min); if (min < 60) return `${min}m`; const h = Math.floor(min / 60), m = min % 60; return m ? `${h}h ${m}m` : `${h}h`; };
const fmtClock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayStr = () => ymd(Date.now());
const pick = a => a[Math.floor(Math.random() * a.length)];
const dayLabel = s => {
  if (!s) return '';
  const t = parseYmd(s), today = sod(Date.now());
  const diff = Math.round((t - today) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return new Date(t).toLocaleDateString([], { weekday: 'short' });
  return new Date(t).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
};

/* ---------- state ---------- */
function defaultState() {
  return {
    version: 2, rev: 0, onboarded: false,
    tasks: [], lists: [], blocks: [], sessions: [], timer: null,
    wallet: { points: 25, xp: 0 }, ledger: [],
    pet: { name: 'Mochi', color: PET_COLORS[0], hunger: 80, happy: 70, lastTick: Date.now(), stageSeen: 0 },
    room: { pantry: { apple: 2 } }, home: null,
    settings: {
      scheduleStyle: 'flex',
      workStart: '09:00', workEnd: '17:00', lunchStart: '12:00', lunchMin: 45,
      breakEvery: 90, breakMin: 10, calStart: 7, calEnd: 21, pomodoro: false,
      workDays: [1, 2, 3, 4, 5], listMode: 'day', calMode: 'week', groupBy: 'priority',
      gClientId: '',
    },
    external: { events: [], googleSyncedAt: 0, icsName: '' },
    streak: { last: '', count: 0 },
    plans: {},
  };
}
function makeList(name, emoji = '📁', color) {
  return { id: uid(), name, emoji, color: color || LIST_COLORS[state.lists.length % LIST_COLORS.length] };
}

let state = defaultState();
function applyState(raw) {
  const d = defaultState();
  if (!raw || !raw.version) { state = d; return; }
  state = Object.assign(d, raw);
  for (const k of ['wallet', 'pet', 'room', 'settings', 'external', 'streak'])
    state[k] = Object.assign(defaultState()[k], raw[k] || {});
  if (!Array.isArray(state.lists)) state.lists = [];
  // v1 → v2: tags become lists, estimates become optional
  if ((raw.version || 1) < 2) {
    for (const t of state.tasks) {
      if (t.tag && !t.list) {
        let l = state.lists.find(x => x.name.toLowerCase() === t.tag.toLowerCase());
        if (!l) { l = makeList(t.tag[0].toUpperCase() + t.tag.slice(1)); state.lists.push(l); }
        t.list = l.id;
      }
    }
    state.version = 2;
  }
  for (const t of state.tasks) { if (t.list === undefined) t.list = null; if (t.doDate === undefined) t.doDate = null; if (t.repeat === undefined) t.repeat = null; }
}

/* ---------- saving: browser cache + file on disk via server.py ---------- */
// opened from the public website (no Taskling server there): saving in the browser is the normal mode
const HOSTED = !/^(localhost|127\.|\[::1\])/.test(location.hostname) && !location.hostname.endsWith('.ts.net') && location.protocol !== 'file:';
let serverMode = false, serverRev = 0, saveTimer = null, inFlight = false, dirty = false, saveStatus = 'local';
function setSaveStatus(s) {
  saveStatus = s;
  const el = document.getElementById('saveStatus');
  if (!el) return;
  const map = {
    saved: ['✓ Saved to disk', 'ok'], saving: ['Saving…', ''], error: ['⚠ Can’t reach server — saved in browser, retrying', 'bad'],
    local: HOSTED ? ['✓ Saved in this browser', 'ok'] : ['⚠ Browser-only (start server.py to save to disk)', 'bad'],
  };
  el.textContent = map[s][0]; el.className = 'save-status ' + map[s][1];
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { console.warn('local save failed', e); }
  if (!serverMode) return;
  dirty = true; setSaveStatus('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(pushServer, 400);
}
async function pushServer() {
  if (inFlight) return; // the finishing request will pick up the newer changes
  inFlight = true; dirty = false;
  try {
    const r = await fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...state, _baseRev: serverRev }) });
    if (r.status === 409) {
      const d = await r.json();
      applyState(d.state); serverRev = d.state.rev || 0; dirty = false;
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      if (typeof render === 'function') render();
      toast('Loaded newer changes from another Taskling tab', 'warn');
    } else if (r.ok) {
      const d = await r.json(); serverRev = state.rev = d.rev;
    } else throw new Error(r.status);
    inFlight = false;
    if (dirty) pushServer(); else setSaveStatus('saved');
  } catch (e) {
    inFlight = false; dirty = true; setSaveStatus('error');
    clearTimeout(saveTimer); saveTimer = setTimeout(pushServer, 4000);
  }
}
function flushOnClose() {
  if (!serverMode || (!dirty && !inFlight)) return;
  try { navigator.sendBeacon('/api/state', new Blob([JSON.stringify({ ...state, _baseRev: serverRev })], { type: 'application/json' })); } catch (_) { }
}
async function loadInitial() {
  let local = null;
  try { local = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (_) { }
  try {
    const r = await fetch('/api/state', { cache: 'no-store' });
    if (!r.ok) throw 0;
    const d = await r.json();
    serverMode = true;
    if (d.state) {
      // tasks typed into this browser before the disk server existed? offer to bring them over
      const localOnly = local && !local.rev && Array.isArray(local.tasks) && local.tasks.length && !localStorage.getItem(STORE_KEY + '.adopted');
      if (localOnly && confirm(`This browser has ${local.tasks.length} task(s) saved from before Taskling saved to disk.

OK = use this browser's data (replaces the disk copy; the old one stays in data/backups)
Cancel = keep the disk copy`)) {
        applyState(local); serverRev = d.state.rev || 0; save();
      } else { applyState(d.state); serverRev = d.state.rev || 0; setSaveStatus('saved'); }
      localStorage.setItem(STORE_KEY + '.adopted', '1');
    }
    else { applyState(local); serverRev = 0; localStorage.setItem(STORE_KEY + '.adopted', '1'); if (local) save(); else setSaveStatus('saved'); }
  } catch (_) {
    serverMode = false; applyState(local); setSaveStatus('local');
  }
}
async function refreshFromServer() {
  if (!serverMode || dirty || inFlight) return false;
  try {
    const d = await (await fetch('/api/state', { cache: 'no-store' })).json();
    if (d.state && (d.state.rev || 0) > serverRev) { applyState(d.state); serverRev = d.state.rev; return true; }
  } catch (_) { }
  return false;
}

/* ---------- lists ---------- */
const getList = id => state.lists.find(l => l.id === id);
function findListByName(name) {
  const n = name.toLowerCase();
  return state.lists.find(l => l.name.toLowerCase() === n) || state.lists.find(l => l.name.toLowerCase().startsWith(n));
}

/* ---------- economy ---------- */
function stageIndex(xp = state.wallet.xp) { let i = 0; STAGES.forEach((s, k) => { if (xp >= s.xp) i = k; }); return i; }
function petMultiplier() {
  const p = state.pet;
  if (stageIndex() === 0 || p.hunger < 15) return 1;
  return p.happy >= 80 ? 1.25 : p.happy >= 60 ? 1.15 : p.happy >= 40 ? 1.05 : 1;
}
function logLedger(amount, reason) {
  state.ledger.unshift({ t: Date.now(), amount, reason });
  if (state.ledger.length > 400) state.ledger.length = 400;
}
function earn(base, reason, useMult = true) {
  const m = useMult ? petMultiplier() : 1;
  const amt = Math.max(0, Math.round(base * m));
  if (!amt) return 0;
  const before = stageIndex();
  state.wallet.points += amt; state.wallet.xp += amt;
  logLedger(amt, reason);
  streakTouch();
  save();
  toast(`+${amt} 🪙 ${esc(reason)}${m > 1 ? ` <span class="muted">(×${m} happy pet)</span>` : ''}`, 'earn');
  checkEvolve(before);
  return amt;
}
function deduct(amt, reason) {
  if (!amt) return;
  state.wallet.points = Math.max(0, state.wallet.points - amt);
  state.wallet.xp = Math.max(0, state.wallet.xp - amt);
  logLedger(-amt, reason); save();
}
function spend(cost, reason) {
  if (state.wallet.points < cost) { toast(`Need ${cost - state.wallet.points} more 🪙`, 'warn'); return false; }
  state.wallet.points -= cost; logLedger(-cost, reason); save();
  return true;
}
// selling something gives back exactly what it cost (coins only, no XP, and it doesn't count as "earned")
function refund(amount, reason) {
  if (!amount) return 0;
  state.wallet.points += amount;
  state.ledger.unshift({ t: Date.now(), amount, reason, refund: true });
  if (state.ledger.length > 400) state.ledger.length = 400;
  save(); toast(`+${amount} 🪙 ${esc(reason)}`, 'earn');
  return amount;
}
function streakTouch() {
  const today = todayStr(), s = state.streak;
  if (s.last === today) return;
  s.count = s.last === ymd(addDays(Date.now(), -1)) ? s.count + 1 : 1;
  s.last = today;
  const bonus = Math.min(s.count, 7) * 2;
  state.wallet.points += bonus; state.wallet.xp += bonus;
  logLedger(bonus, `Day ${s.count} streak`);
  setTimeout(() => toast(`🔥 Day ${s.count} streak! +${bonus} 🪙`, 'earn'), 400);
}
function checkEvolve(before) {
  const after = stageIndex();
  if (after > before && after > state.pet.stageSeen) {
    state.pet.stageSeen = after;
    if (after === 1) { state.pet.happy = Math.max(state.pet.happy, 75); state.pet.hunger = Math.max(state.pet.hunger, 70); }
    save();
    setTimeout(() => showEvolve(after), 600);
  }
}

/* ---------- pet ---------- */
/* comfort comes from the home (see pet.js: homeComfort / comfortFloor) */
function tickPet() {
  const p = state.pet, now = Date.now();
  const h = (now - p.lastTick) / 3600000;
  p.lastTick = now;
  if (h <= 0 || stageIndex() === 0) return;
  p.hunger = clamp(p.hunger - 3.5 * h, 0, 100);
  const decay = p.hunger < 20 ? 4 : 2;
  p.happy = clamp(Math.max(comfortFloor(), p.happy - decay * h), 0, 100);
}
function petMood() {
  const p = state.pet;
  if (stageIndex() === 0) return 'egg';
  if (state.timer) return 'working';
  const hr = new Date().getHours();
  if (hr >= 23 || hr < 6) return 'sleepy';
  if (p.hunger < 20) return 'hungry';
  if (p.happy < 35) return 'sad';
  if (p.happy >= 75) return 'happy';
  return 'ok';
}
function feedPet(key) {
  const f = FOODS[key], pan = state.room.pantry;
  if (!f || !pan[key]) return false;
  if (stageIndex() === 0) { toast('Your egg hasn’t hatched yet — finish a few tasks first!', 'warn'); return false; }
  if (state.pet.hunger >= 98) { toast(`${esc(state.pet.name)} is full!`, 'warn'); return false; }
  pan[key]--; if (!pan[key]) delete pan[key];
  state.pet.hunger = clamp(state.pet.hunger + f.hunger, 0, 100);
  state.pet.happy = clamp(state.pet.happy + f.happy, 0, 100);
  save();
  return true;
}

/* ---------- tasks ---------- */
const getTask = id => state.tasks.find(t => t.id === id);
function addTask(t) {
  const task = Object.assign({
    id: uid(), title: 'Untitled', notes: '', priority: 3, estimate: null, due: null, doDate: null, list: null,
    done: false, doneAt: 0, createdAt: Date.now(), logged: 0, awarded: 0, repeat: null,
  }, t);
  state.tasks.push(task);
  save();
  return task;
}
/* ---------- repeating tasks ----------
   repeat = { every: N, unit: 'day'|'week'|'month'|'year', days: [0-6] (weekly only), from: 'schedule'|'done' } */
const WD_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function repeatLabel(r) {
  if (!r) return '';
  const n = r.every || 1;
  let base;
  if (r.unit === 'week' && r.days?.length) {
    const ds = [...r.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const names = ds.join() === '1,2,3,4,5' ? 'weekday' : ds.map(d => WD_SHORT[d]).join(', ');
    base = n === 1 ? `every ${names}` : `every ${n} weeks on ${names === 'weekday' ? 'weekdays' : names}`;
  } else {
    const word = { day: 'day', week: 'week', month: 'month', year: 'year' }[r.unit];
    base = n === 1 ? { day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly' }[r.unit] : `every ${n} ${word}s`;
  }
  return base + (r.from === 'done' ? ' after done' : '');
}
function nextOccurrence(fromYmd, r) {
  const n = Math.max(1, r.every || 1);
  const d = new Date(parseYmd(fromYmd));
  if (r.unit === 'day') { d.setDate(d.getDate() + n); return ymd(d); }
  if (r.unit === 'week') {
    if (!r.days?.length) { d.setDate(d.getDate() + 7 * n); return ymd(d); }
    const start = d.getTime(), wkStart = weekStartOf(start);
    for (let i = 1; i <= 7 * n + 7; i++) {
      const c = addDays(start, i);
      const weeksApart = Math.round((weekStartOf(c) - wkStart) / (7 * 86400000));
      if (weeksApart % n) continue;
      if (r.days.includes(new Date(c).getDay())) return ymd(c);
    }
    return ymd(addDays(start, 7 * n));
  }
  if (r.unit === 'month' || r.unit === 'year') {
    const day = d.getDate(), months = r.unit === 'month' ? n : 12 * n;
    const t = new Date(d.getFullYear(), d.getMonth() + months, 1);
    t.setDate(Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())); // 31st → end of shorter months
    return ymd(t);
  }
  return ymd(addDays(d.getTime(), 1));
}
function weekStartOf(t) { const d = new Date(sod(t)); return addDays(d.getTime(), -((d.getDay() + 6) % 7)); }
function firstOccurrence(r, from = todayStr()) {
  // for "every monday" etc: the first matching day on or after today
  if (r.unit === 'week' && r.days?.length) {
    for (let i = 0; i < 7; i++) { const c = addDays(parseYmd(from), i); if (r.days.includes(new Date(c).getDay())) return ymd(c); }
  }
  return from;
}
function spawnNext(t) {
  const r = t.repeat; if (!r) return null;
  const days = (x, y) => Math.round((parseYmd(y) - parseYmd(x)) / 86400000);
  const plus = (x, n) => ymd(addDays(parseYmd(x), n));
  // the date the pattern runs from: when you planned it (or its deadline), or today for "after done"
  const anchor = r.from === 'done' ? todayStr() : (t.doDate || t.due || todayStr());
  const next = nextOccurrence(anchor, r);
  let doDate = null, due = null;
  if (r.from === 'done') {
    if (t.doDate || !t.due) doDate = next;
    if (t.due) due = t.doDate ? plus(next, Math.max(0, days(t.doDate, t.due))) : next;
  } else {
    const delta = days(anchor, next);
    doDate = t.doDate ? plus(t.doDate, delta) : (t.due ? null : next);
    due = t.due ? plus(t.due, delta) : null;
  }
  const copy = addTask({ title: t.title, notes: t.notes, priority: t.priority, estimate: t.estimate, list: t.list,
    repeat: { ...r }, doDate, due, repeatOf: t.repeatOf || t.id });
  // keep a fixed time slot (e.g. "journal club every tue at 4pm") on the next one too
  const blk = state.blocks.find(b => b.taskId === t.id && b.source === 'manual');
  if (blk && copy.doDate) {
    const start = atMin(parseYmd(copy.doDate), (blk.start - sod(blk.start)) / 60000);
    state.blocks.push({ id: uid(), taskId: copy.id, start, end: start + (blk.end - blk.start), source: 'manual' });
  }
  return copy;
}
function skipOccurrence(id) {
  const t = getTask(id); if (!t || !t.repeat) return;
  const copy = spawnNext(t);
  state.tasks = state.tasks.filter(x => x.id !== id);
  state.blocks = state.blocks.filter(b => b.taskId !== id);
  save();
  return copy;
}

/* ---------- ticking off calendar events (meetings, talks…) ---------- */
function evPoints(e) {
  if (e.allDay) return 5;
  return 6 + Math.min(15, Math.floor((e.end - e.start) / 1800000) * 3); // 1 h meeting = 12
}
const evDone = id => !!(state.eventsDone && state.eventsDone[id]);
const evCanTick = e => e.start <= Date.now();
function toggleEventDone(id) {
  const e = state.external.events.find(x => x.id === id); if (!e) return;
  state.eventsDone ||= {};
  const rec = state.eventsDone[id];
  if (rec) { deduct(rec.awarded, `Undo: ${e.title}`); delete state.eventsDone[id]; save(); return; }
  if (!evCanTick(e)) { toast(`You can tick “${esc(e.title)}” off once it starts.`); return; }
  const cut = Date.now() - 60 * 86400000; // forget old ticks so the file stays small
  for (const [k, v] of Object.entries(state.eventsDone)) if (v.at < cut) delete state.eventsDone[k];
  state.eventsDone[id] = { at: Date.now(), awarded: 0 };
  state.eventsDone[id].awarded = earn(evPoints(e), `Went to: ${e.title}`);
  save();
  petSay(pick([`How was “${e.title}”?`, 'Meeting survived! 🎉', 'One less thing on the calendar!', 'Nice, that’s done.']));
}

function taskPoints(t) {
  let base = PRIO[t.priority].pts + Math.min(15, Math.floor((t.estimate ?? 60) / 30) * 3);
  if (t.due && todayStr() <= t.due) base += 5;
  return base;
}
function completeTask(id) {
  const t = getTask(id); if (!t || t.done) return;
  if (state.timer && state.timer.taskId === id) stopTimer();
  t.done = true; t.doneAt = Date.now();
  const now = Date.now();
  state.blocks = state.blocks.filter(b => !(b.taskId === id && b.source === 'plan' && b.start > now));
  t.awarded = earn(taskPoints(t), `Done: ${t.title}`);
  if (t.repeat) {
    const nx = spawnNext(t);
    if (nx) { t.nextId = nx.id; setTimeout(() => toast(`🔁 Next one: ${dayLabel(nx.doDate || nx.due)}`), 300); }
  }
  checkPlanBonus();
  save();
  petSay(pick([`Yay, “${t.title}” is done!`, 'Nice one! 🎉', 'Another one bites the dust!', 'You’re on a roll!', 'Crushed it!']));
}
function uncompleteTask(id) {
  const t = getTask(id); if (!t || !t.done) return;
  t.done = false; t.doneAt = 0;
  deduct(t.awarded, `Undo: ${t.title}`); t.awarded = 0;
  const nx = t.nextId && getTask(t.nextId);
  if (nx && !nx.done && !nx.logged) state.tasks = state.tasks.filter(x => x.id !== nx.id);
  t.nextId = null;
  save();
}
function deleteTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  state.blocks = state.blocks.filter(b => b.taskId !== id);
  if (state.timer && state.timer.taskId === id) state.timer.taskId = null;
  save();
}

/* ---------- timer ---------- */
function startTimer(taskId = null) {
  if (state.timer) stopTimer();
  state.timer = { taskId, start: Date.now(), pomoDone: false };
  save();
  const t = taskId && getTask(taskId);
  petSay(t ? `Let’s work on “${t.title}”! I’ll keep you company.` : 'Focus time! I’ll be quiet. 🤫');
}
function stopTimer() {
  const tm = state.timer; if (!tm) return;
  let end = Date.now(), min = (end - tm.start) / 60000;
  if (min > 240 && !confirm(`The timer ran for ${fmtDur(min)}. Log all of it?\n\nOK = log everything · Cancel = log only the first 4 hours`)) {
    min = 240; end = tm.start + 240 * 60000;
  }
  state.timer = null;
  if (min < 1) { toast('Under a minute — not logged', 'warn'); save(); return; }
  logWork(tm.taskId, tm.start, end);
}
function logWork(taskId, start, end) {
  const min = (end - start) / 60000;
  state.sessions.push({ id: uid(), taskId, start, end });
  const t = taskId && getTask(taskId);
  if (t) t.logged = (t.logged || 0) + min;
  save();
  const pts = Math.floor(min / 3);
  if (pts > 0) earn(pts, `Focused ${fmtDur(min)}${t ? ' on ' + t.title : ''}`);
  else toast(`Logged ${fmtDur(min)}`);
}
function focusMinutes(dayStart, dayEnd) {
  let m = 0;
  for (const s of state.sessions) { const a = Math.max(s.start, dayStart), b = Math.min(s.end, dayEnd); if (b > a) m += (b - a) / 60000; }
  if (state.timer) { const a = Math.max(state.timer.start, dayStart), b = Math.min(Date.now(), dayEnd); if (b > a) m += (b - a) / 60000; }
  return m;
}

/* ---------- plan bonus ---------- */
function checkPlanBonus() {
  const p = state.plans[todayStr()];
  if (!p || p.bonus || !p.required?.length) return;
  if (p.required.every(id => { const t = getTask(id); return !t || t.done; })) {
    p.bonus = true;
    earn(25, 'Finished today’s plan!', false);
    setTimeout(() => petSay('You finished the whole plan! I’m so proud of you! 🥹'), 800);
  }
}
