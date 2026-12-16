'use strict';
/* ============ App shell, views, interactions ============ */

let view = 'today';
let listAnchor = sod(Date.now());
let listFilter = 'all';      // 'all' | 'none' | list id
let showDone = false;
let planState = null;        // { style, mode, day, exclude:Set, plan }

/* ---------- toasts & modal ---------- */
function toast(html, kind = '', ms = 3800) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.innerHTML = html;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}
function openModal(html, cls = '') {
  closePop();
  const prev = document.querySelector('#modalRoot .modal'), scroll = prev ? prev.scrollTop : 0;
  document.getElementById('modalRoot').innerHTML = `<div class="modal-bg ${prev ? 'nofade' : ''}" data-act="modal-close"><div class="modal ${cls}"><button class="modal-x" data-act="modal-close">×</button>${html}</div></div>`;
  if (prev) document.querySelector('#modalRoot .modal').scrollTop = scroll; // updating an open dialog: no flash, same scroll
  document.querySelector('.modal [autofocus]')?.focus();
}
function closeModal() { document.getElementById('modalRoot').innerHTML = ''; planState = null; }

/* ---------- quick add (natural language + shortcut buttons) ---------- */
function quickAddHTML(placeholder = 'Add a task… e.g. “read this paper by next wednesday, urgent”', defaults = {}) {
  return `<form class="quick-wrap" data-form="quick" data-defaults='${esc(JSON.stringify(defaults))}'>
    <div class="quick"><input name="q" autocomplete="off" placeholder="${esc(placeholder)}"><button class="btn primary">Add</button></div>
    <div class="qa-bar">
      <button type="button" class="qa" data-qa="do" title="Day you’ll work on it">📌 Day</button>
      <button type="button" class="qa" data-qa="due" title="Deadline">⏳ Due</button>
      <button type="button" class="qa" data-qa="time" title="Put it on the calendar at a time">⏰ Time</button>
      <button type="button" class="qa" data-qa="prio">❗ Priority</button>
      <button type="button" class="qa" data-qa="list">📁 List</button>
      <button type="button" class="qa" data-qa="est" title="Optional">⏱ Estimate</button>
      <button type="button" class="qa" data-qa="rep">🔁 Repeat</button>
      <span class="qa-preview"></span>
    </div></form>`;
}
function updateQuickPreview(form) {
  const input = form.querySelector('input[name=q]');
  const out = form.querySelector('.qa-preview');
  const v = input.value.trim();
  if (!v) { out.innerHTML = ''; return; }
  let defaults = {}; try { defaults = JSON.parse(form.dataset.defaults || '{}'); } catch (_) { }
  const r = parseQuick(v, defaults);
  const chips = parsePreview(r);
  out.innerHTML = (r.title ? `<b>${esc(r.title)}</b>` : '') + chips.map(c => `<span class="pchip">${c}</span>`).join('');
}
const QA_MENUS = {
  do: () => [['Today', 'today'], ['Tomorrow', 'tomorrow'], ...nextDays().map(([l, w]) => [l, 'on ' + w]), ['Next week', 'on next week'], ['__date', 'on']],
  due: () => [['Today', 'by today'], ['Tomorrow', 'by tomorrow'], ['End of week', 'by end of week'], ...nextDays().map(([l, w]) => [l, 'by ' + w]), ['End of month', 'by end of month'], ['__date', 'by']],
  time: () => ['8am', '9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm'].map(x => [x, 'at ' + x]),
  prio: () => [['🔴 Urgent', 'urgent'], ['🟠 High', 'high priority'], ['🔵 Normal', ''], ['⚪ Low', 'low priority']],
  list: () => [...state.lists.map(l => [`${l.emoji} ${l.name}`, '#' + l.name.replace(/\s+/g, '-')]), ['+ New list…', '__newlist']],
  rep: () => [['Every day', 'daily'], ['Every weekday', 'every weekday'], ['Every week', 'weekly'], ['Every 2 weeks', 'every 2 weeks'], ['Every month', 'monthly'], ['Every year', 'yearly'], ['Custom… (type e.g. “every 3 days”)', 'every'], ['…counting from when it’s done', 'after done']],
  est: () => [['15m', '15m'], ['30m', '30m'], ['1h', '1h'], ['2h', '2h'], ['Half day', '4h'], ['Full day', '8h']],
};
function nextDays() {
  const out = [];
  for (let i = 2; i < 7; i++) { const d = addDays(Date.now(), i); out.push([new Date(d).toLocaleDateString([], { weekday: 'long' }), new Date(d).toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase()]); }
  return out;
}
function closePop() { document.getElementById('qaPop')?.remove(); }
function openQaMenu(btn) {
  closePop();
  const form = btn.closest('form'), kind = btn.dataset.qa;
  const pop = document.createElement('div');
  pop.id = 'qaPop'; pop.className = 'qa-pop';
  pop.innerHTML = QA_MENUS[kind]().map(([label, ins]) => label === '__date'
    ? `<label class="qa-date">Pick a date <input type="date" data-qdate="${ins}"></label>`
    : `<button type="button" data-qins="${esc(ins)}">${esc(label)}</button>`).join('');
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect();
  pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 8) + 'px';
  pop.style.top = (r.bottom + 4 + scrollY) + 'px';
  pop._form = form;
}
function insertToken(form, token) {
  const input = form.querySelector('input[name=q]');
  if (token) input.value = (input.value.replace(/\s+$/, '') + ' ' + token + ' ').replace(/^\s+/, '');
  input.focus();
  updateQuickPreview(form);
}

/* ---------- task row ---------- */
function listChip(t) {
  const l = getList(t.list);
  return l ? `<span class="lchip" style="--c:${l.color}">${l.emoji} ${esc(l.name)}</span>` : '';
}
function taskRow(t, opts = {}) {
  const now = Date.now();
  const nextBlock = state.blocks.filter(b => b.taskId === t.id && b.end > now).sort((a, b) => a.start - b.start)[0];
  const overdue = !t.done && t.due && t.due < todayStr();
  const running = state.timer?.taskId === t.id;
  const meta = [
    opts.hideList ? '' : listChip(t),
    t.estimate ? `<span>⏱ ${fmtDur(t.estimate)}</span>` : '',
    t.logged ? `<span>${fmtDur(t.logged)} logged</span>` : '',
    t.doDate && !opts.hideDo ? `<span>📌 ${dayLabel(t.doDate)}</span>` : '',
    t.due ? `<span class="${overdue ? 'over' : ''}">⏳ due ${dayLabel(t.due)}</span>` : '',
    t.repeat ? `<span title="Repeats">🔁 ${repeatLabel(t.repeat)}</span>` : '',
    nextBlock && !t.done ? `<span>⏰ ${dayLabel(ymd(nextBlock.start))} ${fmtT(nextBlock.start)}</span>` : '',
  ].join('');
  return `<div class="task ${t.done ? 'done' : ''} ${running ? 'running' : ''}" draggable="${opts.drag && !t.done ? 'true' : 'false'}" data-task="${t.id}">
    <button class="check" data-act="${t.done ? 'undone' : 'done'}" data-id="${t.id}" style="--c:${PRIO[t.priority].color}" title="${t.done ? 'Mark not done' : `Complete (+${taskPoints(t)} 🪙)`}">${t.done ? '✓' : ''}</button>
    <div class="task-main" data-edit="${t.id}"><div class="task-title">${esc(t.title)}</div><div class="task-meta">${meta}</div></div>
    ${!t.done ? `${t.priority !== 3 ? `<span class="prio-tag" style="--c:${PRIO[t.priority].color}">${PRIO[t.priority].label}</span>` : ''}
      <button class="icon-btn ghost push-btn" data-act="to-tomorrow" data-id="${t.id}" title="Move to ${dayLabel(pushTarget(t)).toLowerCase()}">→</button>${opts.today ? `<button class="icon-btn ghost" data-act="not-today" data-id="${t.id}" title="Not today (back to list)">×</button>` : ''}
      <button class="icon-btn" data-act="${running ? 'timer-stop' : 'timer-start'}" data-id="${t.id}" title="${running ? 'Stop timer' : 'Start timer'}">${running ? '■' : '▶'}</button>` : ''}
  </div>`;
}

/* ---------- Today ---------- */
function todayFocusTasks() {
  const key = todayStr(), plan = state.plans[key], order = plan?.picks || [];
  const ts = state.tasks.filter(t => t.doDate === key && (!t.done || sod(t.doneAt) === sod(Date.now())));
  return ts.sort((a, b) => (a.done - b.done) || ((order.indexOf(a.id) + 1 || 999) - (order.indexOf(b.id) + 1 || 999)) || a.priority - b.priority);
}
function renderToday() {
  const now = Date.now(), today = sod(now), p = state.pet, key = todayStr();
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const focus = todayFocusTasks();
  const big = focus.filter(t => !isQuick(t)), quick = focus.filter(isQuick);
  const plan = state.plans[key];
  const doneToday = state.tasks.filter(t => t.done && sod(t.doneAt) === today);
  const coinsToday = state.ledger.filter(l => l.amount > 0 && !l.refund && sod(l.t) === today).reduce((a, l) => a + l.amount, 0);
  const mins = focusMinutes(today, addDays(today, 1));
  const overdue = state.tasks.filter(t => !t.done && t.due && t.due < key && t.doDate !== key);
  const dueSoon = state.tasks.filter(t => !t.done && t.due && t.due >= key && t.due <= ymd(addDays(today, 3)) && t.doDate !== key).sort((a, b) => a.due.localeCompare(b.due) || a.priority - b.priority);
  const req = plan?.required || [];
  const reqDone = req.filter(id => getTask(id)?.done).length;

  // schedule: meetings, your time blocks, and open windows between them
  const info = dayOpenTime(today);
  const items = [
    ...eventsOn(today).filter(e => !e.allDay).map(e => ({ start: e.start, end: e.end, kind: 'ev', color: e.color, html: `<div class="tl-title">${esc(e.title)}</div><div class="muted small">${e.free ? 'free / optional' : 'meeting'}</div>` })),
    ...blocksOn(today).map(b => {
      const t = getTask(b.taskId); if (!t) return null;
      return { start: b.start, end: b.end, kind: 'bl', color: PRIO[t.priority].color, done: t.done, html: `<div class="tl-title" data-block="${b.id}">${t.done ? '✓ ' : ''}${esc(t.title)}</div><div class="muted small">time block</div>` };
    }).filter(Boolean),
    ...info.windows.map(w => ({ start: w.start, end: w.end, kind: 'open', html: `<div class="tl-title">Open · ${fmtDur((w.end - w.start) / 60000)}</div><div class="muted small">your choice</div>` })),
  ].sort((a, b) => a.start - b.start);
  const allDay = eventsOn(today).filter(e => e.allDay);

  const focusCard = focus.length ? `
    ${big.length ? `<div class="sub">Focus</div>${big.map(t => taskRow(t, { today: true, hideDo: true })).join('')}` : ''}
    ${quick.length ? `<div class="sub">Quick wins</div>${quick.map(t => taskRow(t, { today: true, hideDo: true })).join('')}` : ''}`
    : `<div class="empty"><p>Nothing picked for today yet.</p><p class="muted small">The assistant can pick a few focus tasks and quick wins based on priority, deadlines and how many meetings you have.</p>
       <button class="btn primary" data-act="plan-open" data-mode="day">✨ Pick my focus for today</button></div>`;

  return `
  <div class="view-head"><div><h1>${greet}!</h1><div class="muted">${new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</div></div>
    <div class="row gap wrap">
      <button class="btn primary" data-act="plan-open" data-mode="day">✨ ${focus.length ? 'Re-plan today' : 'Plan my day'}</button>
      <button class="btn" data-act="plan-open" data-mode="week">🗓️ Plan my week</button>
      <button class="btn" data-act="wrapup">🌙 Wrap up day</button></div></div>
  <div class="stats-row">
    <div class="stat"><b>${fmtDur(mins)}</b><span>focused today</span></div>
    <div class="stat"><b>${doneToday.length}</b><span>tasks done</span></div>
    <div class="stat"><b>+${coinsToday}</b><span>coins today</span></div>
    <div class="stat"><b>🔥 ${state.streak.last === key || state.streak.last === ymd(addDays(now, -1)) ? state.streak.count : 0}</b><span>day streak</span></div>
  </div>
  <div class="today-grid">
    <div class="col gap">
      <div class="card">
        <div class="row between wrap gap"><h2>Today’s focus</h2>
          <div class="row gap">${req.length ? `<span class="pill">${reqDone}/${req.length} ${plan.bonus ? '· bonus earned ✓' : '· +25 🪙 when all done'}</span>` : ''}
          <button class="btn sm" data-act="add-today">+ Add from list</button></div></div>
        ${focusCard}
        <div class="today-add">${quickAddHTML('Add something for today…', { doDate: key })}</div>
      </div>
      <div class="card">
        <div class="row between"><h2>Meetings & open time</h2><span class="muted small">${info.meetings.length} meeting${info.meetings.length === 1 ? '' : 's'} · ${fmtDur(info.open)} open</span></div>
        ${allDay.length ? `<div class="row gap wrap">${allDay.map(e => `<span class="chip" style="--c:${e.color}">${esc(e.title)}</span>`).join('')}</div>` : ''}
        ${items.length ? `<div class="timeline">${items.map(i => {
          const st = i.done || i.end < now ? 'past' : i.start <= now ? 'now' : '';
          return `<div class="tl ${i.kind} ${st}" style="--c:${i.color || 'var(--good)'}"><div class="tl-time">${fmtT(i.start)}<br><span class="muted">${fmtT(i.end)}</span></div><div class="tl-body">${i.html}</div></div>`;
        }).join('')}</div>` : `<p class="muted small">${state.external.events.length ? 'No meetings left today — the rest is yours.' : 'Connect Google Calendar or import an .ics file in Settings to see your meetings here.'}</p>`}
      </div>
    </div>
    <div class="col gap">
      <div class="card home-card">
        <div class="row between"><strong>${esc(p.name)} · ${esc(curRoom().name)}</strong><button class="btn sm" data-view="habitat">🏡 Decorate</button></div>
        <div class="pet-speech static show">${esc(petIdleLine())}</div>
        <div class="mini-room" data-view="habitat" title="Open ${esc(p.name)}’s home">${roomHTML(curRoom(), { mini: true })}</div>
        <div class="row between small"><span class="muted">${STAGES[stageIndex()].name} ${SPECIES[petLook().species].name.toLowerCase()}</span><span class="muted">×${petMultiplier()} coins</span></div>
        ${stageIndex() > 0 ? meter('Fullness', p.hunger, Math.round(p.hunger) + '%', '#f59e0b') + meter('Happiness', p.happy, Math.round(p.happy) + '%', '#ec4899') : meter('Hatching', state.wallet.xp / STAGES[1].xp * 100, `${state.wallet.xp}/${STAGES[1].xp} XP`, '#a78bfa')}
      </div>
      ${overdue.length ? `<div class="card warn-card"><h3>Overdue</h3>${overdue.map(t => taskRow(t)).join('')}</div>` : ''}
      <div class="card"><h3>Due soon</h3>${dueSoon.length ? dueSoon.map(t => taskRow(t)).join('') : '<p class="muted small">Nothing else due in the next 3 days.</p>'}</div>
    </div>
  </div>`;
}

/* ---------- To-do (lists + master list) ---------- */
function filteredTasks() {
  return state.tasks.filter(t => listFilter === 'all' || (listFilter === 'none' ? !t.list || !getList(t.list) : t.list === listFilter));
}
function tasksForDay(day, pool) {
  const d = ymd(day), d0 = sod(day), d1 = addDays(d0, 1);
  return pool.filter(t => {
    if (t.done) return showDone && sod(t.doneAt) === d0;
    if (t.doDate === d || t.due === d) return true;
    return state.blocks.some(b => b.taskId === t.id && b.start < d1 && b.end > d0);
  });
}
const prioSort = (a, b) => (a.done - b.done) || a.priority - b.priority || (a.due || '9999').localeCompare(b.due || '9999') || a.createdAt - b.createdAt;
const unplanned = t => !t.done && !t.doDate && !t.due && !state.blocks.some(b => b.taskId === t.id && b.end > Date.now());

function renderListsPanel() {
  const open = state.tasks.filter(t => !t.done);
  const count = f => open.filter(f).length;
  const row = (id, icon, name, n, color, editable) => `<div class="lrow ${listFilter === id ? 'on' : ''}" data-act="list-filter" data-id="${id}" style="--c:${color || 'var(--accent)'}">
      <span class="lic">${icon}</span><span class="grow">${esc(name)}</span><span class="muted small">${n}</span>
      ${editable ? `<button class="icon-btn ghost tiny-btn" data-act="list-edit" data-id="${id}" title="Edit list">✎</button>` : ''}</div>`;
  return `<aside class="lists-panel card">
    ${row('all', '📚', 'All tasks', open.length, '', false)}
    <div class="sub">Lists</div>
    ${state.lists.map(l => row(l.id, l.emoji, l.name, count(t => t.list === l.id), l.color, true)).join('')}
    ${row('none', '📥', 'No list', count(t => !t.list || !getList(t.list)), '#94a3b8', false)}
    <button class="btn sm full" data-act="list-new">+ New list</button>
  </aside>`;
}

function renderTasks() {
  const s = state.settings, mode = s.listMode;
  const cur = listFilter === 'all' ? null : listFilter === 'none' ? { name: 'No list', emoji: '📥' } : getList(listFilter);
  const defaults = cur?.id ? { list: cur.id } : {};
  const pool = filteredTasks();
  const hideList = !!cur;
  const head = `
  <div class="view-head"><h1>${cur ? `${cur.emoji} ${esc(cur.name)}` : 'All tasks'}</h1>
    <div class="row gap wrap">
      <div class="seg">${['day', 'week', 'all'].map(m => `<button class="${mode === m ? 'on' : ''}" data-act="list-mode" data-mode="${m}">${{ day: 'Day', week: 'Week', all: 'Everything' }[m]}</button>`).join('')}</div>
      ${mode !== 'all' ? `<button class="btn" data-act="list-nav" data-d="-1">‹</button><button class="btn" data-act="list-nav" data-d="0">Today</button><button class="btn" data-act="list-nav" data-d="1">›</button>`
        : `<select data-change="group"><option value="priority" ${s.groupBy === 'priority' ? 'selected' : ''}>Group by priority</option><option value="list" ${s.groupBy === 'list' ? 'selected' : ''}>Group by list</option><option value="due" ${s.groupBy === 'due' ? 'selected' : ''}>Group by due date</option></select>`}
      <label class="small"><input type="checkbox" data-change="showdone" ${showDone ? 'checked' : ''}> show done</label>
    </div></div>
  <select class="list-select" data-change="listfilter"><option value="all">📚 All tasks</option>${state.lists.map(l => `<option value="${l.id}" ${listFilter === l.id ? 'selected' : ''}>${l.emoji} ${esc(l.name)}</option>`).join('')}<option value="none" ${listFilter === 'none' ? 'selected' : ''}>📥 No list</option></select>`;

  let body;
  if (mode === 'all') {
    const open = pool.filter(t => !t.done);
    let groups;
    if (s.groupBy === 'list' && !cur) {
      groups = [...state.lists.map(l => ({ title: `${l.emoji} ${esc(l.name)}`, tasks: open.filter(t => t.list === l.id), defaults: { list: l.id } })),
        { title: '📥 No list', tasks: open.filter(t => !t.list || !getList(t.list)), defaults: {} }];
    } else if (s.groupBy === 'due') {
      const wkEnd = ymd(addDays(weekStart(Date.now()), 7));
      groups = [{ title: 'Overdue', tasks: open.filter(t => t.due && t.due < todayStr()) },
        { title: 'This week', tasks: open.filter(t => t.due && t.due >= todayStr() && t.due < wkEnd) },
        { title: 'Later', tasks: open.filter(t => t.due && t.due >= wkEnd) },
        { title: 'No deadline', tasks: open.filter(t => !t.due) }];
    } else {
      groups = [1, 2, 3, 4].map(p => ({ title: `<span class="dot" style="background:${PRIO[p].color}"></span>${PRIO[p].label}`, tasks: open.filter(t => t.priority === p), defaults: { ...defaults, priority: p } }));
    }
    const done = pool.filter(t => t.done).sort((a, b) => b.doneAt - a.doneAt);
    body = `<div class="card">${quickAddHTML(undefined, defaults)}</div>` + groups.map(g => `
      <div class="card group"><h3>${g.title} <span class="muted small">${g.tasks.length}</span></h3>
      ${g.tasks.length ? g.tasks.sort(prioSort).map(t => taskRow(t, { hideList })).join('') : '<p class="muted small">Nothing here.</p>'}</div>`).join('')
      + (showDone && done.length ? `<div class="card group"><h3>Done <span class="muted small">${done.length}</span></h3>${done.slice(0, 60).map(t => taskRow(t, { hideList })).join('')}</div>` : '');
  } else if (mode === 'day') {
    const d = sod(listAnchor), isToday = d === sod(Date.now());
    const tasks = tasksForDay(d, pool).sort(prioSort);
    const overdue = isToday ? pool.filter(t => !t.done && t.due && t.due < todayStr() && !tasks.includes(t)) : [];
    const backlog = pool.filter(unplanned).sort(prioSort);
    body = `
      <div class="card day-drop" data-dropday="${ymd(d)}">
        <div class="row between"><h2>${new Date(d).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</h2><span class="muted small">${tasks.filter(t => !t.done).length} open</span></div>
        ${quickAddHTML(`Add something for ${dayLabel(ymd(d)).toLowerCase()}…`, { ...defaults, doDate: ymd(d) })}
        ${overdue.length ? `<div class="sub over">Overdue</div>${overdue.sort(prioSort).map(t => taskRow(t, { hideList, drag: true })).join('')}` : ''}
        ${tasks.length ? tasks.map(t => taskRow(t, { hideList, drag: true })).join('') : '<p class="muted small">Nothing planned or due. Drag from below, or add one.</p>'}
      </div>
      <div class="card" data-dropday=""><h3>Not planned yet <span class="muted small">no day, no deadline · drag onto the day above</span></h3>${backlog.length ? backlog.map(t => taskRow(t, { hideList, drag: true })).join('') : '<p class="muted small">Empty.</p>'}</div>`;
  } else {
    const ws = weekStart(listAnchor);
    const days = [...Array(7)].map((_, i) => addDays(ws, i));
    const backlog = pool.filter(unplanned).sort(prioSort);
    body = `
    <div class="cal-title">Week of ${new Date(ws).toLocaleDateString([], { month: 'long', day: 'numeric' })}</div>
    <div class="week-list">
      ${days.map(d => {
        const tasks = tasksForDay(d, pool).sort(prioSort);
        const isToday = d === sod(Date.now());
        return `<div class="card week-day ${isToday ? 'today' : ''} ${d < sod(Date.now()) ? 'past' : ''}" data-dropday="${ymd(d)}">
          <div class="row between"><h3>${new Date(d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</h3><span class="muted small">${tasks.filter(t => !t.done).length || ''}</span></div>
          ${tasks.map(t => taskRow(t, { hideList, drag: true, hideDo: true })).join('') || '<p class="muted tiny">—</p>'}
          <form class="quick mini" data-form="quick" data-defaults='${esc(JSON.stringify({ ...defaults, doDate: ymd(d) }))}'><input name="q" placeholder="+ add"></form>
        </div>`;
      }).join('')}
      <div class="card week-day backlog" data-dropday="">
        <h3>Not planned</h3>${backlog.map(t => taskRow(t, { hideList, drag: true })).join('') || '<p class="muted tiny">—</p>'}
        <form class="quick mini" data-form="quick" data-defaults='${esc(JSON.stringify(defaults))}'><input name="q" placeholder="+ add"></form>
      </div>
    </div>
    <p class="muted small">Drag tasks between days to choose when you’ll work on them (📌). Deadlines (⏳) don’t move.</p>`;
  }
  return `<div class="tasks-layout">${renderListsPanel()}<div class="tasks-body">${head}${body}</div></div>`;
}

function bindTaskDrag() {
  document.querySelectorAll('.task[draggable="true"]').forEach(el => {
    el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/task', el.dataset.task); el.classList.add('dragging'); });
    el.addEventListener('dragend', () => el.classList.remove('dragging'));
  });
  document.querySelectorAll('[data-dropday]').forEach(zone => {
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drop'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drop'));
    zone.addEventListener('drop', e => {
      e.preventDefault(); e.stopPropagation(); zone.classList.remove('drop');
      const t = getTask(e.dataTransfer.getData('text/task')); if (!t) return;
      t.doDate = zone.dataset.dropday || null;
      save(); render();
    });
  });
}

/* ---------- planner modal ---------- */
function openPlan(mode, style) {
  const now = Date.now(), s = state.settings;
  let day = sod(now);
  if (mode === 'day' && (now > atMin(day, hm(s.workEnd)) - 30 * 60000 || !s.workDays.includes(new Date(day).getDay()))) {
    let d = addDays(day, 1);
    for (let i = 0; i < 7 && !s.workDays.includes(new Date(d).getDay()); i++) d = addDays(d, 1);
    day = d;
  }
  planState = { style: style || (s.scheduleStyle === 'fixed' ? 'blocks' : 'focus'), mode, day, exclude: new Set() };
  renderPlanModal();
}
function planToggles(ps) {
  const isToday = ps.day === sod(Date.now());
  return `<div class="row gap wrap">
    <div class="seg"><button class="${ps.style === 'focus' ? 'on' : ''}" data-act="plan-style" data-v="focus" title="Pick what to work on; you choose when">Focus list</button><button class="${ps.style === 'blocks' ? 'on' : ''}" data-act="plan-style" data-v="blocks" title="Exact time slots on the calendar">Time blocks</button></div>
    <div class="seg"><button class="${ps.mode === 'day' ? 'on' : ''}" data-act="plan-mode" data-mode="day">Daily</button><button class="${ps.mode === 'week' ? 'on' : ''}" data-act="plan-mode" data-mode="week">Weekly</button></div>
    ${ps.mode === 'day' ? `<div class="seg"><button class="${isToday ? 'on' : ''}" data-act="plan-day" data-d="0">Today</button><button class="${ps.day === addDays(sod(Date.now()), 1) ? 'on' : ''}" data-act="plan-day" data-d="1">Tomorrow</button></div>` : ''}
  </div>`;
}
function renderPlanModal() {
  const ps = planState;
  if (ps.style === 'focus') return renderFocusPlanModal();
  const plan = ps.mode === 'day' ? buildDayPlan(ps.day, ps.exclude) : buildWeekPlan(ps.day, ps.exclude);
  ps.plan = plan;
  const cap = plan.days.reduce((a, d) => a + d.capacity, 0), used = plan.days.reduce((a, d) => a + d.planned, 0);
  const dayHtml = d => {
    const rows = [...d.items.map(i => ({ ...i, k: 'task' })), ...d.breaks.map(b => ({ ...b, k: 'break' })),
      ...eventsOn(d.day).filter(e => !e.allDay && !e.free && e.end > Math.max(Date.now(), d.day)).map(e => ({ start: e.start, end: e.end, k: 'ev', e }))]
      .sort((a, b) => a.start - b.start);
    return `<div class="plan-day"><div class="row between"><h3>${new Date(d.day).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
      <span class="muted small">${fmtDur(d.planned)} planned / ${fmtDur(d.capacity)} free</span></div>
      ${rows.length ? rows.map(r => {
        if (r.k === 'break') return `<div class="pr break"><span class="pt">${fmtT(r.start)}</span><span>☕ Break</span></div>`;
        if (r.k === 'ev') return `<div class="pr ev"><span class="pt">${fmtT(r.start)}</span><span>📅 ${esc(r.e.title)} <span class="muted">(${fmtDur((r.end - r.start) / 60000)})</span></span></div>`;
        const t = getTask(r.taskId);
        return `<div class="pr"><span class="pt">${fmtT(r.start)}</span><span class="dot" style="background:${PRIO[t.priority].color}"></span>
          <span class="grow">${esc(t.title)} <span class="muted small">${fmtDur((r.end - r.start) / 60000)}${t.estimate == null ? ' (guess)' : ''}${r.partial ? ' · part' : ''}${t.due ? ' · due ' + dayLabel(t.due) : ''}</span></span>
          <button class="icon-btn" data-act="plan-skip" data-id="${t.id}" title="Leave this out">×</button></div>`;
      }).join('') : '<p class="muted small">No free time left in your hours.</p>'}</div>`;
  };
  openModal(`
    <h2>✨ Time-block plan</h2>${planToggles(ps)}
    <p class="muted small">Exact slots between ${state.settings.workStart} and ${state.settings.workEnd}, around meetings${state.settings.lunchMin ? ' and lunch' : ''}, with breaks. Tasks without an estimate get a 1-hour guess. Things you placed on the calendar yourself are left alone.</p>
    ${meter('Workload', cap ? used / cap * 100 : 0, `${fmtDur(used)} of ${fmtDur(cap)} free time`, used / Math.max(1, cap) > .9 ? '#ef4444' : '#22c55e')}
    <div class="plan-days">${plan.days.map(dayHtml).join('') || '<p class="muted">No work days left in range.</p>'}</div>
    ${plan.unplaced.length ? `<div class="warn-box"><b>Didn’t fit:</b> ${plan.unplaced.map(t => `<span class="chip" style="--c:${PRIO[t.priority].color}">${esc(t.title)}${t.due ? ' · due ' + dayLabel(t.due) : ''}</span>`).join(' ')}</div>` : ''}
    ${skippedHtml(ps)}
    <div class="row gap end"><button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="plan-accept" ${used ? '' : 'disabled'}>Add to my calendar</button></div>`, 'wide');
}
function skippedHtml(ps) {
  return ps.exclude.size ? `<p class="small muted">Left out: ${[...ps.exclude].map(getTask).filter(Boolean).map(t => `<button class="chip" data-act="plan-unskip" data-id="${t.id}">↺ ${esc(t.title)}</button>`).join(' ')}</p>` : '';
}
function renderFocusPlanModal() {
  const ps = planState;
  ps.include = ps.include || new Set();
  const plan = ps.mode === 'day' ? buildFocusDay(ps.day, ps.exclude) : buildFocusWeek(ps.day, ps.exclude);
  if (ps.mode === 'day') for (const id of ps.include) if (!plan.days[0].picks.includes(id) && !ps.exclude.has(id)) plan.days[0].picks.push(id);
  ps.plan = plan;
  const n = plan.days.reduce((a, d) => a + d.picks.length, 0);
  const dateTitle = d => new Date(d).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  const eventsList = d => {
    const evs = eventsOn(d.day);
    const allDay = evs.filter(e => e.allDay), timed = evs.filter(e => !e.allDay && e.end > Math.max(Date.now(), d.day));
    if (!evs.length) return '<li class="muted">No meetings or events — a wide-open day.</li>';
    return allDay.map(e => `<li><span class="ag-time">All day</span><span class="ag-dot" style="background:${e.color || '#64748b'}"></span>${esc(e.title)}</li>`).join('') +
      timed.map(e => `<li title="${esc(e.location || '')}"><span class="ag-time">${fmtT(e.start)} – ${fmtT(e.end)}</span><span class="ag-dot" style="background:${e.color || '#64748b'}"></span>${esc(e.title)}${e.free ? ' <span class="muted">(free)</span>' : ''}</li>`).join('') +
      (!timed.length && allDay.length ? '<li class="muted">No meetings — just the above.</li>' : '');
  };
  const taskItem = (t, d, slot, showSlot) => `<li class="ag-task"><span class="ag-check" style="border-color:${PRIO[t.priority].color}"></span>
      <div class="grow"><b>${esc(t.title)}</b>${getList(t.list) ? ` <span class="lchip" style="--c:${getList(t.list).color}">${getList(t.list).emoji} ${esc(getList(t.list).name)}</span>` : ''}
        <div class="muted small">${esc(reasonFor(t, d.day)) || 'good next step'}${t.estimate ? ` · ~${fmtDur(t.estimate)}` : ''}</div>
        ${showSlot && slot ? `<div class="ag-slot">🕐 Good time: ${slotText(slot)}</div>` : ''}</div>
      <button class="icon-btn" data-act="plan-skip" data-id="${t.id}" title="Not today">×</button></li>`;

  const dayAgenda = (d, full) => {
    const picks = d.picks.map(getTask).filter(Boolean);
    const bigs = picks.filter(t => !isQuick(t)), qs = picks.filter(isQuick);
    const slots = slotSuggestions(d);
    const meetMin = d.meetings.reduce((a, m) => a + Math.max(0, (Math.min(m.end, addDays(d.day, 1)) - Math.max(m.start, d.day)) / 60000), 0);
    const longest = [...d.windows].sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
    const summary = `${d.meetings.length ? `${d.meetings.length} meeting${d.meetings.length > 1 ? 's' : ''} (${fmtDur(meetMin)})` : 'No meetings'} and about ${fmtDur(d.open)} of open time${longest ? ` — your longest stretch is ${fmtT(longest.start)}–${fmtT(longest.end)}` : ''}.`;
    const extras = full ? extrasFor(d, ps.exclude) : [];
    return `<div class="agenda">
      ${full ? '' : `<h3 class="ag-day">${dateTitle(d.day)}</h3>`}
      <p class="ag-summary">${summary}</p>
      <h4>📅 On your calendar</h4><ul class="ag-list">${eventsList(d)}</ul>
      <h4>✅ What I’d get done${full ? ' today' : ''}</h4>
      <ul class="ag-list">${bigs.length ? bigs.map(t => taskItem(t, d, slots[t.id], true)).join('') : '<li class="muted">No big tasks needed — nice.</li>'}</ul>
      ${qs.length ? `<h4>⚡ Quick wins <span class="muted small">(fit them between meetings)</span></h4><ul class="ag-list">${qs.map(t => taskItem(t, d, slots[t.id], full)).join('')}</ul>` : ''}
      ${extras.length ? `<h4>💭 If you have extra time</h4><ul class="ag-list">${extras.map(t => `<li class="ag-task extra"><button class="icon-btn" data-act="plan-include" data-id="${t.id}" title="Add to today">+</button><div class="grow">${esc(t.title)} <span class="muted small">${esc(reasonFor(t, d.day))}</span></div></li>`).join('')}</ul>` : ''}
    </div>`;
  };

  openModal(`
    <h2>✨ ${ps.mode === 'day' ? `Your plan for ${dayLabel(ymd(ps.day)) === 'Today' ? 'today' : dateTitle(ps.day)}` : 'Your plan for the week'}</h2>${planToggles(ps)}
    <div class="plan-days">${plan.days.map(d => dayAgenda(d, ps.mode === 'day')).join('') || '<p class="muted">No work days left this week.</p>'}</div>
    ${ps.mode === 'week' && plan.leftover ? `<p class="small muted">${plan.leftover} lower-priority task${plan.leftover === 1 ? '' : 's'} stay on your lists for later.</p>` : ''}
    ${skippedHtml(ps)}
    <p class="muted tiny">Suggested times are just ideas — you decide when. Busier meeting days get fewer big tasks; deadlines and things you pinned to a day always make the list.</p>
    <div class="row gap end"><button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="plan-accept" ${n ? '' : 'disabled'}>${ps.mode === 'day' ? 'Use this plan' : 'Use this week’s plan'}</button></div>`, 'wide');
}

/* ---------- wrap up ---------- */
function openWrapup() {
  const today = sod(Date.now()), key = todayStr();
  const done = state.tasks.filter(t => t.done && sod(t.doneAt) === today);
  const left = state.tasks.filter(t => !t.done && t.doDate && t.doDate <= key);
  const mins = focusMinutes(today, addDays(today, 1));
  const coins = state.ledger.filter(l => l.amount > 0 && !l.refund && sod(l.t) === today).reduce((a, l) => a + l.amount, 0);
  const wrapped = state.plans[key]?.wrapped;
  openModal(`
    <div class="onb"><div class="pet-mini">${petSVG({ mood: stageIndex() ? 'happy' : undefined })}</div>
    <h2>Wrapping up ${new Date().toLocaleDateString([], { weekday: 'long' })}</h2></div>
    <div class="stats-row three"><div class="stat"><b>${fmtDur(mins)}</b><span>focused</span></div><div class="stat"><b>${done.length}</b><span>done</span></div><div class="stat"><b>+${coins}</b><span>coins</span></div></div>
    ${done.length ? `<div class="sub">Finished</div><div class="small">${done.map(t => `✓ ${esc(t.title)}`).join('<br>')}</div>` : ''}
    ${left.length ? `<div class="sub">Still open — where should these go?</div>
      ${left.map(t => `<div class="pr"><span class="dot" style="background:${PRIO[t.priority].color}"></span><span class="grow">${esc(t.title)}${t.due ? ` <span class="muted small">due ${dayLabel(t.due)}</span>` : ''}</span>
        <div class="seg sm"><button data-act="wrap-move" data-id="${t.id}" data-to="tomorrow">Tomorrow</button><button data-act="wrap-move" data-id="${t.id}" data-to="later">Later</button></div></div>`).join('')}
      <div class="row end gap"><button class="btn sm" data-act="wrap-all">Move all to tomorrow</button></div>` : '<p class="muted small">Nothing left over. 🎉</p>'}
    <div class="row end gap"><button class="btn primary" data-act="wrap-finish">${wrapped ? 'Close' : 'Done for today (+5 🪙)'}</button></div>`);
}
// "move to tomorrow": the next work day, or one work day later if it's already planned for a future day
function pushTarget(t) { return nextWorkDay(t.doDate && t.doDate > todayStr() ? parseYmd(t.doDate) : Date.now()); }
function nextWorkDay(from = Date.now()) {
  let d = addDays(sod(from), 1);
  for (let i = 0; i < 7 && !state.settings.workDays.includes(new Date(d).getDay()); i++) d = addDays(d, 1);
  return ymd(d);
}

/* ---------- stats ---------- */
function renderStats() {
  const today = sod(Date.now());
  const days = [...Array(14)].map((_, i) => addDays(today, i - 13));
  const data = days.map(d => ({ d, focus: focusMinutes(d, addDays(d, 1)), done: state.tasks.filter(t => t.done && sod(t.doneAt) === d).length, coins: state.ledger.filter(l => l.amount > 0 && !l.refund && sod(l.t) === d).reduce((a, l) => a + l.amount, 0) }));
  const maxF = Math.max(60, ...data.map(x => x.focus)), maxD = Math.max(1, ...data.map(x => x.done));
  const week = data.slice(-7);
  const byList = {};
  for (const s of state.sessions) {
    if (s.start < addDays(today, -6)) continue;
    const t = getTask(s.taskId), l = t && getList(t.list);
    const k = l ? `${l.emoji} ${l.name}` : t ? '📥 No list' : '🎯 Free focus';
    byList[k] = (byList[k] || 0) + (s.end - s.start) / 60000;
  }
  const doneByList = {};
  for (const t of state.tasks) if (t.done && t.doneAt >= addDays(today, -6)) { const l = getList(t.list); const k = l ? `${l.emoji} ${l.name}` : '📥 No list'; doneByList[k] = (doneByList[k] || 0) + 1; }
  return `
  <div class="view-head"><h1>Stats</h1></div>
  <div class="stats-row">
    <div class="stat"><b>${fmtDur(week.reduce((a, x) => a + x.focus, 0))}</b><span>focus, last 7 days</span></div>
    <div class="stat"><b>${week.reduce((a, x) => a + x.done, 0)}</b><span>tasks done, 7 days</span></div>
    <div class="stat"><b>${state.wallet.xp}</b><span>lifetime XP</span></div>
    <div class="stat"><b>🔥 ${state.streak.count}</b><span>streak</span></div>
  </div>
  <div class="card"><h3>Tasks done — last 14 days</h3>
    <div class="bars">${data.map(x => `<div class="bar-col" title="${x.done} done · ${fmtDur(x.focus)} focused · +${x.coins} coins"><div class="bar-v"><i style="height:${x.done / maxD * 100}%"></i></div><span>${new Date(x.d).toLocaleDateString([], { weekday: 'narrow' })}<br>${new Date(x.d).getDate()}</span><em>${x.done || ''}</em></div>`).join('')}</div></div>
  <div class="today-grid">
    <div class="card"><h3>By list (7 days)</h3>
      ${Object.keys(byList).length || Object.keys(doneByList).length ? [...new Set([...Object.keys(byList), ...Object.keys(doneByList)])].map(k => `<div class="stat-line"><span>${esc(k)}</span><b>${byList[k] ? fmtDur(byList[k]) : '—'} <span class="muted small">· ${doneByList[k] || 0} done</span></b></div>`).join('') : '<p class="muted small">Start a timer on a task to see where your time goes.</p>'}
      <hr><button class="btn sm" data-act="log-manual">+ Log time manually</button></div>
    <div class="card"><h3>Coin history</h3><div class="ledger">${state.ledger.slice(0, 40).map(l => `<div class="stat-line"><span>${esc(l.reason)} <span class="muted tiny">${dayLabel(ymd(l.t))} ${fmtT(l.t)}</span></span><b class="${l.amount < 0 ? 'neg' : 'pos'}">${l.amount > 0 ? '+' : ''}${l.amount}</b></div>`).join('') || '<p class="muted small">Nothing yet.</p>'}</div></div>
  </div>`;
}

/* ---------- settings ---------- */
function renderSettings() {
  const s = state.settings, p = state.pet, g = state.external;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `
  <div class="view-head"><h1>Settings</h1></div>
  <form class="card form" data-form="settings">
    <h3>How your days work</h3>
    <div class="choice-row">
      <label class="choice"><input type="radio" name="scheduleStyle" value="flex" ${s.scheduleStyle !== 'fixed' ? 'checked' : ''}><span><b>Flexible</b><br><span class="muted small">Only meetings are fixed. The assistant picks what to focus on; you choose when.</span></span></label>
      <label class="choice"><input type="radio" name="scheduleStyle" value="fixed" ${s.scheduleStyle === 'fixed' ? 'checked' : ''}><span><b>Time blocks</b><br><span class="muted small">The assistant puts tasks into exact slots on your calendar.</span></span></label>
    </div>
    <p class="muted small">Typical hours are only a rough guide for how much open time a day has — nothing holds you to them. You can switch between both styles in the planner any time.</p>
    <div class="grid2">
      <label>Typically start around<input type="time" name="workStart" value="${s.workStart}"></label>
      <label>Typically leave around<input type="time" name="workEnd" value="${s.workEnd}"></label>
      <label>Lunch at <span class="muted">(time blocks only)</span><input type="time" name="lunchStart" value="${s.lunchStart}"></label>
      <label>Lunch length, min <span class="muted">(0 = none)</span><input type="number" min="0" max="180" step="5" name="lunchMin" value="${s.lunchMin}"></label>
      <label>Break every (min) <span class="muted">(time blocks)</span><input type="number" min="30" max="240" step="5" name="breakEvery" value="${s.breakEvery}"></label>
      <label>Break length (min)<input type="number" min="0" max="60" step="5" name="breakMin" value="${s.breakMin}"></label>
      <label>Calendar shows from (hour)<input type="number" min="0" max="23" name="calStart" value="${s.calStart}"></label>
      <label>…until (hour)<input type="number" min="1" max="24" name="calEnd" value="${s.calEnd}"></label>
    </div>
    <div class="row gap wrap"><span class="small">Days the assistant plans:</span>${wd.map((n, i) => `<label class="small"><input type="checkbox" name="wd${i}" ${s.workDays.includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <label class="small"><input type="checkbox" name="pomodoro" ${s.pomodoro ? 'checked' : ''}> Pomodoro nudge: chime after 25 minutes of focus</label>
    <h3>Pet</h3>
    <div class="grid2"><label>Name<input name="petName" value="${esc(p.name)}" maxlength="20"></label>
      <div><span class="small">Animal, colors & outfits</span><div><button type="button" class="btn" data-act="pet-custom">🐾 Customize ${esc(p.name)}</button></div></div></div>
    <div class="row end"><button class="btn primary">Save settings</button></div>
  </form>

  <div class="card form">
    <h3>Google Calendar</h3>
    <p class="small">Read-only: your events show on the calendar and the assistant plans around them. Nothing is written to Google.</p>
    <details ${s.gClientId ? '' : 'open'}><summary class="small"><b>One-time setup (≈5 min)</b></summary>
      <ol class="small setup">
        <li>Go to <a href="https://console.cloud.google.com/" target="_blank" rel="noopener">console.cloud.google.com</a> → create a project.</li>
        <li>Search <b>Google Calendar API</b> → Enable.</li>
        <li><i>Google Auth Platform</i> (or <i>OAuth consent screen</i>) → Get started → External → then <i>Audience → Test users</i> → add your Google address.</li>
        <li><i>Clients</i> (or <i>Credentials</i>) → Create client → <b>Web application</b> → Authorized JavaScript origins: <code>${esc(location.origin)}</code>.</li>
        <li>Paste the Client ID below.</li>
      </ol></details>
    <form class="row gap" data-form="gclient"><input name="gClientId" placeholder="xxxx.apps.googleusercontent.com" value="${esc(s.gClientId)}" class="grow"><button class="btn">Save</button></form>
    <div class="row gap wrap"><button class="btn primary" data-act="gsync">${g.googleSyncedAt ? '↻ Sync now' : '🔗 Connect & sync'}</button>
      ${g.googleSyncedAt ? `<span class="muted small">Last synced ${dayLabel(ymd(g.googleSyncedAt)).toLowerCase()} ${fmtT(g.googleSyncedAt)} · ${g.events.filter(e => e.src === 'google').length} events</span><button class="btn sm" data-act="gclear">Disconnect</button>` : ''}</div>
    <hr>
    <h3>…or import an .ics file</h3>
    <div class="row gap wrap"><label class="btn">📂 Choose .ics<input type="file" accept=".ics,text/calendar" data-change="ics" hidden></label>
      ${g.icsName ? `<span class="muted small">${esc(g.icsName)} · ${g.events.filter(e => e.src === 'ics').length} events</span><button class="btn sm" data-act="icsclear">Remove</button>` : ''}</div>
  </div>

  <div class="card form">
    <h3>Your data</h3>
    ${serverMode ? `<p class="small">✓ Every change is saved to <code>taskling/data/taskling.json</code> on this computer within a second, with a daily backup kept in <code>data/backups/</code> (last 30 days).</p>`
      : HOSTED ? `<p class="small">Everything is saved in this browser on this device, and nothing is sent anywhere. Export a backup now and then (clearing your browser data would erase it), or download Taskling to keep your data in a file on your own computer.</p>`
      : `<p class="small over">This page isn’t connected to the Taskling server, so changes are only kept in this browser. Start it with <b>Start Taskling.bat</b> and open <code>http://localhost:8814</code>.</p>`}
    <div class="row gap wrap"><button class="btn" data-act="export">⬇ Export backup</button>
      <label class="btn">⬆ Import backup<input type="file" accept=".json" data-change="import" hidden></label>
      <button class="btn danger" data-act="reset">Reset everything</button></div>
  </div>`;
}

/* ---------- modals: task, list, manual log, add-to-today ---------- */
function listOptions(sel) {
  return `<option value="">📥 No list</option>${state.lists.map(l => `<option value="${l.id}" ${sel === l.id ? 'selected' : ''}>${l.emoji} ${esc(l.name)}</option>`).join('')}`;
}
function editTask(id) {
  const t = id ? getTask(id) : null;
  const v = t || { title: '', notes: '', priority: 3, estimate: null, due: '', doDate: '', list: listFilter.length > 5 ? listFilter : null };
  const blocks = t ? state.blocks.filter(b => b.taskId === t.id && b.end > Date.now()) : [];
  openModal(`
    <h2>${t ? 'Edit task' : 'New task'}</h2>
    <form class="form" data-form="task" data-id="${t ? t.id : ''}">
      <label>Title<input name="title" value="${esc(v.title)}" required autofocus></label>
      <div class="grid2">
        <label>List<select name="list">${listOptions(v.list)}</select></label>
        <label>Priority<select name="priority">${[1, 2, 3, 4].map(p => `<option value="${p}" ${v.priority === p ? 'selected' : ''}>${PRIO[p].label} (${PRIO[p].pts} 🪙)</option>`).join('')}</select></label>
        <label>📌 Work on (day)<input type="date" name="doDate" value="${v.doDate || ''}"></label>
        <label>⏳ Deadline<input type="date" name="due" value="${v.due || ''}"></label>
        <label>⏱ Estimate, minutes <span class="muted">(optional)</span><input type="number" name="estimate" min="5" step="5" value="${v.estimate ?? ''}" placeholder="no idea — that’s fine"></label>
      </div>
      ${repeatEditor(v.repeat)}
      <label>Notes<textarea name="notes" rows="3">${esc(v.notes)}</textarea></label>
      ${t ? `<p class="small muted">Logged ${fmtDur(t.logged || 0)} · worth ${taskPoints(t)} 🪙 on completion${blocks.length ? ` · on calendar: ${blocks.map(b => `${dayLabel(ymd(b.start))} ${fmtT(b.start)}`).join(', ')}` : ''}</p>` : ''}
      <div class="row gap between wrap">
        <div class="row gap">${t ? `<button type="button" class="btn danger" data-act="delete" data-id="${t.id}">Delete</button><button type="button" class="btn" data-act="log-manual" data-id="${t.id}">+ Log time</button>${!t.done ? `<button type="button" class="btn" data-act="to-tomorrow" data-id="${t.id}">→ Move to ${dayLabel(pushTarget(t)).toLowerCase()}</button>` : ''}${t.repeat && !t.done ? `<button type="button" class="btn" data-act="skip-occ" data-id="${t.id}" title="Skip this one and create the next">⏭ Skip this time</button>` : ''}` : ''}</div>
        <div class="row gap"><button type="button" class="btn" data-act="modal-close">Cancel</button><button class="btn primary">Save</button></div>
      </div>
    </form>`);
}
function repeatEditor(r) {
  const preset = !r ? 'none' : r.unit === 'day' && r.every === 1 ? 'daily'
    : r.unit === 'week' && r.every === 1 && r.days?.join() === '1,2,3,4,5' ? 'weekdays'
    : r.unit === 'week' && r.every === 1 && !r.days?.length ? 'weekly'
    : r.unit === 'month' && r.every === 1 ? 'monthly' : r.unit === 'year' && r.every === 1 ? 'yearly' : 'custom';
  const c = r || { every: 1, unit: 'week', days: [], from: 'schedule' };
  return `<div class="repeat-box">
    <label>🔁 Repeat<select name="repPreset" data-change="reppreset">
      ${[['none', 'Doesn’t repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday (Mon–Fri)'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year'], ['custom', 'Custom…']].map(([v, l]) => `<option value="${v}" ${preset === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select></label>
    <div class="rep-custom ${preset === 'custom' ? '' : 'hidden'}">
      <div class="row gap wrap"><span class="small">Every</span><input type="number" name="repEvery" min="1" max="365" value="${c.every || 1}" class="num">
        <select name="repUnit" data-change="repunit">${['day', 'week', 'month', 'year'].map(u => `<option value="${u}" ${c.unit === u ? 'selected' : ''}>${u}(s)</option>`).join('')}</select></div>
      <div class="rep-days ${c.unit === 'week' ? '' : 'hidden'}"><span class="small muted">on</span>${[1, 2, 3, 4, 5, 6, 0].map(i => `<label class="daypill"><input type="checkbox" name="repDay${i}" ${c.days?.includes(i) ? 'checked' : ''}><span>${WD_SHORT[i].slice(0, 2)}</span></label>`).join('')}</div>
    </div>
    <div class="rep-from ${preset === 'none' ? 'hidden' : ''}"><label class="small"><input type="checkbox" name="repFromDone" ${c.from === 'done' ? 'checked' : ''}> Count from when I finish it, not the scheduled date</label></div>
  </div>`;
}
function readRepeat(fd) {
  const p = fd.get('repPreset');
  if (!p || p === 'none') return null;
  const from = fd.get('repFromDone') ? 'done' : 'schedule';
  if (p === 'daily') return { every: 1, unit: 'day', from };
  if (p === 'weekdays') return { every: 1, unit: 'week', days: [1, 2, 3, 4, 5], from };
  if (p === 'weekly') return { every: 1, unit: 'week', from };
  if (p === 'monthly') return { every: 1, unit: 'month', from };
  if (p === 'yearly') return { every: 1, unit: 'year', from };
  const unit = fd.get('repUnit') || 'week';
  const days = unit === 'week' ? [0, 1, 2, 3, 4, 5, 6].filter(i => fd.get('repDay' + i)) : [];
  return { every: Math.max(1, +fd.get('repEvery') || 1), unit, ...(days.length ? { days } : {}), from };
}

const EMOJIS = ['📁', '🧪', '🔬', '🧬', '⚗️', '📊', '💻', '✍️', '📝', '📄', '📚', '🗂️', '📧', '🎓', '👥', '🏠', '💡', '⭐'];
function editList(id) {
  const l = id ? getList(id) : { name: '', emoji: '📁', color: LIST_COLORS[state.lists.length % LIST_COLORS.length] };
  const n = id ? state.tasks.filter(t => t.list === id && !t.done).length : 0;
  openModal(`<h2>${id ? 'Edit list' : 'New list'}</h2>
    <form class="form" data-form="list" data-id="${id || ''}">
      <label>Name<input name="name" value="${esc(l.name)}" required autofocus maxlength="30"></label>
      <div><span class="small">Icon</span><div class="emoji-pick">${EMOJIS.map(e => `<label><input type="radio" name="emoji" value="${e}" ${l.emoji === e ? 'checked' : ''}><span>${e}</span></label>`).join('')}</div></div>
      <div><span class="small">Color</span><div class="row gap wrap">${LIST_COLORS.map(c => `<label class="swatch"><input type="radio" name="color" value="${c}" ${l.color === c ? 'checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div></div>
      <div class="row between gap wrap">${id ? `<button type="button" class="btn danger" data-act="list-delete" data-id="${id}">Delete list${n ? ` (${n} tasks → No list)` : ''}</button>` : '<span></span>'}
        <div class="row gap"><button type="button" class="btn" data-act="modal-close">Cancel</button><button class="btn primary">Save</button></div></div>
    </form>`);
}
function logManual(taskId) {
  const open = state.tasks.filter(t => !t.done || t.id === taskId);
  openModal(`<h2>Log time manually</h2>
    <form class="form" data-form="manual">
      <label>Task<select name="task"><option value="">(no task — general focus)</option>${open.map(t => `<option value="${t.id}" ${t.id === taskId ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></label>
      <div class="grid2"><label>Date<input type="date" name="date" value="${todayStr()}"></label><label>Started at<input type="time" name="time" value="${pad(Math.max(0, new Date().getHours() - 1))}:00"></label></div>
      <label>Minutes<input type="number" name="min" min="1" max="600" value="30"></label>
      <div class="row end gap"><button type="button" class="btn" data-act="modal-close">Cancel</button><button class="btn primary">Log it</button></div>
    </form>`);
}
function addTodayPicker() {
  const key = todayStr();
  const open = state.tasks.filter(t => !t.done && t.doDate !== key).sort(prioSort);
  const groups = [...state.lists.map(l => ({ l, ts: open.filter(t => t.list === l.id) })), { l: { emoji: '📥', name: 'No list' }, ts: open.filter(t => !t.list || !getList(t.list)) }].filter(g => g.ts.length);
  openModal(`<h2>Add to today</h2><p class="muted small">Pick anything you feel like tackling today.</p>
    <div class="pick-list">${groups.map(g => `<div class="sub">${g.l.emoji} ${esc(g.l.name)}</div>${g.ts.map(t => `<button class="pick" data-act="pick-today" data-id="${t.id}"><span class="dot" style="background:${PRIO[t.priority].color}"></span>${esc(t.title)}<span class="muted small">${t.due ? 'due ' + dayLabel(t.due) : t.doDate ? '📌 ' + dayLabel(t.doDate) : ''}</span></button>`).join('')}`).join('') || '<p class="muted">No other open tasks.</p>'}</div>`);
}

/* ---------- onboarding & evolve ---------- */
function onboarding() {
  openModal(`
    <div class="onb"><div class="pet-mini">${petSVG({ stage: 0 })}</div>
    <h2>Welcome to Taskling!</h2>
    <p>You’ve been given a little egg. Finish tasks and log focus time to earn coins — they hatch, feed and pamper your pet. A happy pet earns you bonus coins.</p>
    <form class="form" data-form="onboard">
      <label>Name your pet<input name="petName" value="Mochi" maxlength="20" required></label>
      <div><span class="small">Pick your animal <span class="muted">(you can change it, its colors and outfits later)</span></span>
        <div class="species-row small-row">${Object.entries(SPECIES).map(([k, sp], i) => `<label class="spc"><input type="radio" name="species" value="${k}" ${i === 0 ? 'checked' : ''}>${petSVG({ stage: 1, mood: 'happy', species: k, color: sp.color, accent: sp.accent, acc: {} })}<span>${sp.name}</span></label>`).join('')}</div></div>
      <label>Your lists <span class="muted">(comma-separated — you can change these later)</span><input name="lists" value="${DEFAULT_LISTS.map(l => l[0]).join(', ')}"></label>
      <div class="choice-row">
        <label class="choice"><input type="radio" name="scheduleStyle" value="flex" checked><span><b>Flexible days</b><br><span class="muted small">Meetings are fixed, the rest is up to me</span></span></label>
        <label class="choice"><input type="radio" name="scheduleStyle" value="fixed"><span><b>Time blocks</b><br><span class="muted small">Schedule tasks into exact slots</span></span></label>
      </div>
      <label class="small"><input type="checkbox" name="sample" checked> Add a few example tasks so I can try things out</label>
      <div class="row end"><button class="btn primary">Let’s go</button></div>
    </form></div>`);
}
function showEvolve(i) {
  openModal(`<div class="onb"><div class="pet-mini big">${petSVG({ stage: i, mood: 'happy' })}</div>
    <h2>${i === 1 ? `${esc(state.pet.name)} hatched! 🐣` : `${esc(state.pet.name)} grew into a ${STAGES[i].name}!`}</h2>
    <p>${i === 1 ? 'Keep them fed and happy — a happy pet multiplies the coins you earn.' : 'All that hard work is paying off.'}</p>
    <button class="btn primary" data-act="modal-close">Yay!</button></div>`);
}
function addSamples() {
  const L = n => findListByName(n)?.id || null;
  const d = n => ymd(addDays(Date.now(), n));
  [
    { title: 'Run calibration for next experiment', priority: 2, list: L('Experiments') },
    { title: 'Analyze last week’s data', priority: 2, due: d(4), list: L('Experiments') },
    { title: 'Draft methods section', priority: 1, due: d(6), list: L('Writing') },
    { title: 'Review manuscript for journal', priority: 2, due: d(8), list: L('Reviews') },
    { title: 'Submit travel reimbursement', priority: 3, estimate: 15, list: L('Admin') },
    { title: 'Reply to collaborator email', priority: 2, estimate: 15, doDate: d(0), list: L('Admin') },
    { title: 'Read new paper on the method', priority: 4, list: L('Reviews') },
  ].forEach(addTask);
}

/* ---------- shell ---------- */
const VIEWS = { today: renderToday, tasks: renderTasks, calendar: renderCalendar, habitat: renderHabitat, shop: renderShop, stats: renderStats, settings: renderSettings };
function setView(v) { view = v; render(); window.scrollTo(0, 0); }

function renderTopbar() {
  const tm = state.timer;
  const t = tm?.taskId && getTask(tm.taskId);
  document.getElementById('timerBar').innerHTML = tm
    ? `<div class="timer on"><span class="pulse"></span><span class="timer-task">${t ? esc(t.title) : 'Free focus'}</span><b id="clock">${fmtClock(Date.now() - tm.start)}</b>
        <button class="btn sm" data-act="timer-stop">■ Stop & log</button>${t ? `<button class="btn sm primary" data-act="done" data-id="${t.id}">✓ Done</button>` : ''}</div>`
    : `<div class="timer"><button class="btn sm" data-act="timer-pick">▶ Start focus timer</button></div>`;
  document.getElementById('wallet').innerHTML = `<span id="saveStatus" class="save-status"></span><span class="pill big" title="Coins (also XP)">🪙 ${state.wallet.points}</span>
    <button class="mini-pet" data-view="habitat" title="${esc(state.pet.name)}">${petSVG()}</button>`;
  setSaveStatus(saveStatus);
  document.querySelectorAll('#side nav [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view || (view === 'shop' && b.dataset.view === 'habitat')));
}

// the app stays open for days: when the date rolls over, views still showing "today" move to the new today
let lastToday = sod(Date.now());
function rollDay() {
  const td = sod(Date.now()); if (td === lastToday) return false;
  if (calAnchor === lastToday || weekStart(calAnchor) === weekStart(lastToday) && state.settings.calMode !== 'day') calAnchor = td;
  if (listAnchor === lastToday) listAnchor = td;
  lastToday = td; return true;
}
function render() {
  rollDay();
  ensureHome();
  tickPet();
  closePop();
  document.getElementById('main').innerHTML = VIEWS[view]();
  renderTopbar();
  if (view === 'calendar') afterCalendarRender();
  if (view === 'habitat') bindHabitat();
  fitRooms(); // size the 3D rooms (habitat and the Today card) to their boxes
  if (view === 'today') startWander();
  if (view === 'tasks') bindTaskDrag();
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const pop = document.getElementById('qaPop');
  if (pop) {
    const ins = e.target.closest('[data-qins]');
    if (ins) {
      const form = pop._form; closePop();
      if (ins.dataset.qins === '__newlist') { const n = prompt('Name of the new list:'); if (n && n.trim()) insertToken(form, '#' + n.trim().replace(/\s+/g, '-')); }
      else insertToken(form, ins.dataset.qins);
      return;
    }
    if (!e.target.closest('#qaPop')) closePop(); else return;
  }
  const qa = e.target.closest('[data-qa]');
  if (qa) { openQaMenu(qa); return; }
  // calendar events and tasks inside clickable month cells come first
  const ck = e.target.closest('[data-ck]');
  if (ck) { const t = getTask(ck.dataset.ck); if (t) { t.done ? uncompleteTask(t.id) : completeTask(t.id); render(); } return; }
  const evck = e.target.closest('[data-evck]');
  if (evck) { toggleEventDone(evck.dataset.evck); if (evck.closest('.modal')) closeModal(); render(); return; }
  const evEl = e.target.closest('[data-ev]');
  if (evEl) { eventPopover(evEl.dataset.ev); return; }
  const inCell = !e.target.closest('[data-act="to-tomorrow"]') && e.target.closest('.mc [data-edit], .cg-allday [data-edit], .cg-tasks [data-edit]');
  if (inCell) { editTask(inCell.dataset.edit); return; }
  let a = e.target.closest('[data-act]');
  if (a && a.classList.contains('modal-bg') && e.target !== a) a = null;
  if (a) { handleAct(a.dataset.act, a.dataset.id, a, e); return; }
  if (e.target.closest('.rz')) return;
  const blk = e.target.closest('[data-block]');
  if (blk) { blockPopover(blk.dataset.block); return; }
  const ed = e.target.closest('[data-edit]');
  if (ed) { editTask(ed.dataset.edit); return; }
  const v = e.target.closest('[data-view]');
  if (v) { closeModal(); setView(v.dataset.view); }
});

function handleAct(act, id, el, e) {
  const keep = ['plan-include', 'plan-skip', 'plan-unskip', 'plan-mode', 'plan-day', 'plan-style', 'wrap-move', 'wrap-all'];
  switch (act) {
    case 'modal-close': closeModal(); return;
    case 'done': completeTask(id); closeModal(); break;
    case 'undone': uncompleteTask(id); break;
    case 'edit': editTask(id); return;
    case 'delete': if (confirm('Delete this task?')) { deleteTask(id); closeModal(); } break;
    case 'timer-start': startTimer(id || null); closeModal(); break;
    case 'timer-stop': stopTimer(); break;
    case 'timer-pick': {
      const key = todayStr();
      const open = state.tasks.filter(t => !t.done).sort((a, b) => (b.doDate === key) - (a.doDate === key) || prioSort(a, b));
      openModal(`<h2>Start focus timer</h2><p class="muted small">Every 3 minutes of focus = 1 🪙, and the time is added to the task.</p>
        <div class="pick-list"><button class="pick" data-act="timer-start" data-id="">🎯 Free focus (no task)</button>
        ${open.map(t => `<button class="pick" data-act="timer-start" data-id="${t.id}"><span class="dot" style="background:${PRIO[t.priority].color}"></span>${esc(t.title)}<span class="muted small">${t.doDate === key ? 'today' : getList(t.list)?.name || ''}</span></button>`).join('')}</div>`);
      return;
    }
    case 'unblock': state.blocks = state.blocks.filter(b => b.id !== id); save(); closeModal(); break;
    case 'to-tomorrow': { const t = getTask(id); if (!t) return; const p = state.plans[t.doDate]; if (p?.picks) p.picks = p.picks.filter(x => x !== id); t.doDate = pushTarget(t); save(); closeModal(); toast(`Moved to ${dayLabel(t.doDate).toLowerCase()}`); break; }
    case 'not-today': { const t = getTask(id); t.doDate = null; save(); break; }
    case 'add-today': addTodayPicker(); return;
    case 'skip-occ': { const nx = skipOccurrence(id); closeModal(); if (nx) toast(`⏭ Skipped — next one ${dayLabel(nx.doDate || nx.due)}`); break; }
    case 'pick-today': { const t = getTask(id); t.doDate = todayStr(); const p = state.plans[todayStr()]; if (p && !p.picks.includes(id)) p.picks.push(id); save(); el.remove(); render(); toast(`Added “${esc(t.title)}” to today`); return; }
    case 'list-mode': state.settings.listMode = el.dataset.mode; save(); break;
    case 'list-nav': listAnchor = +el.dataset.d === 0 ? sod(Date.now()) : addDays(listAnchor, +el.dataset.d * (state.settings.listMode === 'week' ? 7 : 1)); break;
    case 'list-filter': if (e.target.closest('[data-act="list-edit"]')) return; listFilter = id; break;
    case 'list-edit': editList(id); return;
    case 'list-new': editList(null); return;
    case 'list-delete': {
      const l = getList(id);
      if (!confirm(`Delete the list “${l.name}”? Its tasks stay, under “No list”.`)) return;
      state.lists = state.lists.filter(x => x.id !== id);
      state.tasks.forEach(t => { if (t.list === id) t.list = null; });
      if (listFilter === id) listFilter = 'all';
      save(); closeModal(); break;
    }
    case 'cal-mode': {
      // keep looking at the same stretch of time: land on today if it's on screen, else the first day showing
      const m = state.settings.calMode, today = sod(Date.now());
      const a = new Date(calAnchor);
      const shown = m === 'month' ? [...Array(new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate())].map((_, i) => new Date(a.getFullYear(), a.getMonth(), i + 1).getTime()) : calDays();
      calAnchor = shown.includes(today) ? today : shown.includes(sod(calAnchor)) ? sod(calAnchor) : shown[0];
      state.settings.calMode = el.dataset.mode; save(); break;
    }
    case 'cal-nav': {
      const d = +el.dataset.d, m = state.settings.calMode;
      if (!d) calAnchor = sod(Date.now());
      else if (m === 'month') { const a = new Date(calAnchor); calAnchor = new Date(a.getFullYear(), a.getMonth() + d, 1).getTime(); }
      else calAnchor = addDays(calAnchor, d * ({ week: 7, '3day': 3 }[m] || 1));
      break;
    }
    case 'cal-side': calSideOpen = !calSideOpen; break;
    case 'ev-prep': {
      const ev = state.external.events.find(x => x.id === id); if (!ev) return;
      const evDay = ymd(ev.start), today = todayStr();
      const t = addTask({ title: `Prep: ${ev.title}`, due: evDay >= today ? evDay : null, doDate: evDay > today ? ymd(addDays(parseYmd(evDay), -1)) < today ? today : ymd(addDays(parseYmd(evDay), -1)) : today, priority: 2 });
      closeModal(); toast(`Added “${esc(t.title)}” for ${dayLabel(t.doDate).toLowerCase()}`);
      break;
    }
    case 'cal-goday': calAnchor = +el.dataset.day; state.settings.calMode = 'day'; save(); break;
    case 'plan-open': openPlan(el.dataset.mode, el.dataset.style); return;
    case 'plan-style': planState.style = el.dataset.v; renderPlanModal(); return;
    case 'plan-mode': planState.mode = el.dataset.mode; { const st = planState.style, ex = planState.exclude; openPlan(el.dataset.mode, st); planState.exclude = ex; renderPlanModal(); } return;
    case 'plan-day': planState.day = addDays(sod(Date.now()), +el.dataset.d); renderPlanModal(); return;
    case 'plan-skip': planState.exclude.add(id); renderPlanModal(); return;
    case 'plan-unskip': planState.exclude.delete(id); renderPlanModal(); return;
    case 'plan-include': planState.include = planState.include || new Set(); planState.include.add(id); planState.exclude.delete(id); renderPlanModal(); return;
    case 'plan-accept': {
      const ps = planState;
      if (ps.style === 'focus') acceptFocusPlan(ps.plan); else acceptPlan(ps.plan);
      closeModal();
      toast(ps.style === 'focus' ? (ps.mode === 'day' ? 'Focus list set ✨' : 'Week planned — each day has its focus list ✨') : 'Plan added to your calendar ✨', 'earn');
      petSay(ps.mode === 'day' ? `Finish everything on the list for a +25 🪙 bonus!` : `Your week is planned! Each day’s list has a +25 🪙 bonus.`);
      if (ps.mode === 'day' && ps.style === 'focus' && view !== 'today') setView('today');
      break;
    }
    case 'wrapup': openWrapup(); return;
    case 'wrap-move': { const t = getTask(id); t.doDate = el.dataset.to === 'tomorrow' ? nextWorkDay() : null; save(); openWrapup(); return; }
    case 'wrap-all': state.tasks.forEach(t => { if (!t.done && t.doDate && t.doDate <= todayStr()) t.doDate = nextWorkDay(); }); save(); openWrapup(); return;
    case 'wrap-finish': {
      const key = todayStr();
      state.plans[key] = state.plans[key] || { picks: [], required: [] };
      const first = !state.plans[key].wrapped;
      state.plans[key].wrapped = true; save(); closeModal();
      if (first) earn(5, 'Wrapped up the day', false);
      petSay(pick(['Good work today. Rest well! 🌙', 'See you tomorrow! 💤', 'Proud of you. Go recharge!']));
      break;
    }
    case 'gsync': syncGoogle(); return;
    case 'gclear': state.external.events = state.external.events.filter(e => e.src !== 'google'); state.external.googleSyncedAt = 0; gToken = null; save(); break;
    case 'icsclear': state.external.events = state.external.events.filter(e => e.src !== 'ics'); state.external.icsName = ''; save(); break;
    case 'export': {
      const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
      const aEl = document.createElement('a'); aEl.href = URL.createObjectURL(blob); aEl.download = `taskling-backup-${todayStr()}.json`; aEl.click();
      return;
    }
    case 'reset': if (confirm('Erase ALL tasks, history, coins and your pet? This cannot be undone.')) { applyState(null); save(); localStorage.removeItem(STORE_KEY); setTimeout(() => location.reload(), 800); } return;
    case 'log-manual': logManual(id); return;
    case 'feed': {
      const k = el.dataset.food;
      if (feedPet(k)) { render(); petSay(pick([`Mmm, ${FOODS[k].name.toLowerCase()}! Thank you!`, 'Yum! 😋', 'Nom nom nom…'])); document.getElementById('roomPet')?.classList.add('eat'); }
      return;
    }
    default: { const r = handleHomeAct(act, id, el); if (!r || r === 'modal') return; break; }
  }
  if (!keep.includes(act)) render();
}

document.addEventListener('input', e => {
  const f = e.target.closest('form[data-form="quick"]');
  if (f && e.target.name === 'q' && f.querySelector('.qa-preview')) updateQuickPreview(f);
});

document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const fd = new FormData(f), kind = f.dataset.form;
  if (kind === 'quick') {
    const q = (fd.get('q') || '').trim(); if (!q) return;
    let defaults = {}; try { defaults = JSON.parse(f.dataset.defaults || '{}'); } catch (_) { }
    const r = parseQuick(q, defaults);
    if (!r.title) return;
    const chips = parsePreview(r);
    const t = createFromParse(r);
    if (t.doDate === todayStr()) { const p = state.plans[todayStr()]; if (p && !p.picks.includes(t.id)) p.picks.push(t.id); save(); }
    toast(`Added “${esc(t.title)}” ${chips.length ? `<span class="muted">${chips.join(' · ')}</span>` : ''}`);
    const sig = f.dataset.defaults;
    render();
    const forms = [...document.querySelectorAll('form[data-form="quick"]')];
    (forms.find(x => x.dataset.defaults === sig) || forms[0])?.querySelector('input')?.focus();
  } else if (kind === 'task') {
    const est = fd.get('estimate');
    const data = { title: fd.get('title').trim(), priority: +fd.get('priority'), estimate: est ? +est : null, due: fd.get('due') || null, doDate: fd.get('doDate') || null, list: fd.get('list') || null, notes: fd.get('notes'), repeat: readRepeat(fd) };
    if (data.repeat && !data.doDate && !data.due) data.doDate = firstOccurrence(data.repeat);
    const id = f.dataset.id;
    if (id) Object.assign(getTask(id), data); else addTask(data);
    save(); closeModal(); render();
  } else if (kind === 'list') {
    const data = { name: fd.get('name').trim(), emoji: fd.get('emoji') || '📁', color: fd.get('color') || LIST_COLORS[0] };
    if (!data.name) return;
    const id = f.dataset.id;
    if (id) Object.assign(getList(id), data); else { const l = makeList(data.name, data.emoji, data.color); state.lists.push(l); listFilter = l.id; }
    save(); closeModal(); render();
  } else if (kind === 'manual') {
    const min = +fd.get('min'); if (!min) return;
    const start = new Date(`${fd.get('date')}T${fd.get('time') || '09:00'}`).getTime();
    logWork(fd.get('task') || null, start, start + min * 60000);
    closeModal(); render();
  } else if (kind === 'settings') {
    const s = state.settings;
    s.scheduleStyle = fd.get('scheduleStyle') || 'flex';
    for (const k of ['workStart', 'workEnd', 'lunchStart']) s[k] = fd.get(k) || s[k];
    for (const k of ['lunchMin', 'breakEvery', 'breakMin', 'calStart', 'calEnd']) s[k] = +fd.get(k);
    if (s.calEnd <= s.calStart) s.calEnd = Math.min(24, s.calStart + 1);
    s.workDays = [0, 1, 2, 3, 4, 5, 6].filter(i => fd.get('wd' + i));
    s.pomodoro = !!fd.get('pomodoro');
    state.pet.name = (fd.get('petName') || 'Mochi').trim();
    save(); toast('Settings saved'); render();
  } else if (kind === 'gclient') {
    state.settings.gClientId = (fd.get('gClientId') || '').trim(); gToken = null; save(); toast('Client ID saved'); render();
  } else if (kind === 'onboard') {
    state.pet.name = (fd.get('petName') || 'Mochi').trim();
    const sp = fd.get('species') || 'blob'; state.pet.species = sp; state.pet.color = SPECIES[sp].color; state.pet.accent = SPECIES[sp].accent;
    state.settings.scheduleStyle = fd.get('scheduleStyle') || 'flex';
    const names = String(fd.get('lists') || '').split(',').map(x => x.trim()).filter(Boolean);
    state.lists = [];
    for (const n of names) { const def = DEFAULT_LISTS.find(d => d[0].toLowerCase() === n.toLowerCase()); state.lists.push(makeList(n, def ? def[1] : '📁')); }
    state.onboarded = true; state.pet.lastTick = Date.now();
    if (fd.get('sample')) addSamples();
    save(); closeModal(); render();
    setTimeout(() => petSay('*wiggle wiggle* (finish tasks to help me hatch!)'), 500);
  }
});

document.addEventListener('change', e => {
  if (e.target.dataset?.qdate !== undefined && e.target.value) {
    const pop = document.getElementById('qaPop'), form = pop?._form;
    const [y, m, d] = e.target.value.split('-');
    closePop();
    if (form) insertToken(form, `${e.target.dataset.qdate} ${+m}/${+d}/${y}`);
    return;
  }
  const c = e.target.dataset?.change; if (!c) return;
  if (handleHomeChange(c, e.target)) return;
  if (c === 'reppreset' || c === 'repunit') {
    const box = e.target.closest('.repeat-box'), p = box.querySelector('[name=repPreset]').value;
    box.querySelector('.rep-custom').classList.toggle('hidden', p !== 'custom');
    box.querySelector('.rep-from').classList.toggle('hidden', p === 'none');
    box.querySelector('.rep-days').classList.toggle('hidden', box.querySelector('[name=repUnit]').value !== 'week');
    return;
  }
  if (c === 'group') { state.settings.groupBy = e.target.value; save(); render(); }
  else if (c === 'listfilter') { listFilter = e.target.value; render(); }
  else if (c === 'showdone') { showDone = e.target.checked; render(); }
  else if (c === 'ics') { const f = e.target.files[0]; if (f) importIcsFile(f); }
  else if (c === 'import') {
    const f = e.target.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try { const d = JSON.parse(fr.result); if (!d.version || !Array.isArray(d.tasks)) throw 0; if (!confirm('Replace current data with this backup?')) return; applyState(d); save(); render(); toast('Backup restored'); }
      catch (_) { toast('That file is not a Taskling backup', 'warn'); }
    };
    fr.readAsText(f);
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (document.getElementById('qaPop')) closePop(); else closeModal(); }
  if (e.key === 'n' && !e.target.closest('input,textarea,select') && !document.querySelector('.modal')) { e.preventDefault(); document.querySelector('form[data-form="quick"] input')?.focus(); }
});

/* ---------- ticking ---------- */
function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880, 990].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.15, ctx.currentTime + i * .18); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + i * .18 + .5); o.start(ctx.currentTime + i * .18); o.stop(ctx.currentTime + i * .18 + .5); });
  } catch (_) { }
}
setInterval(() => {
  const tm = state.timer;
  const clock = document.getElementById('clock');
  if (tm && clock) clock.textContent = fmtClock(Date.now() - tm.start);
  if (tm && state.settings.pomodoro && !tm.pomoDone && Date.now() - tm.start >= 25 * 60000) {
    tm.pomoDone = true; save(); chime();
    toast('🍅 25 minutes! Great time for a 5-minute break.', 'earn', 8000);
    petSay('Pomodoro done! Stretch, sip some water. 💧');
    if ('Notification' in window && Notification.permission === 'granted') new Notification('Taskling', { body: '25 minutes of focus — take a short break!' });
  }
}, 1000);
const idle = () => !document.querySelector('.modal') && !document.querySelector('.dragging') && !document.getElementById('qaPop') && !document.activeElement?.closest('input,textarea,select');
setInterval(() => { tickPet(); if (idle()) render(); }, 60000);
window.addEventListener('focus', async () => { const rolled = rollDay(); if ((await refreshFromServer() || rolled) && idle()) render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && rollDay() && idle()) render(); });
window.addEventListener('pagehide', flushOnClose);

/* ---------- boot ---------- */
(async function boot() {
  await loadInitial();
  ensureHome();
  tickPet();
  if (new URLSearchParams(location.search).has('demo') && !state.onboarded) {
    state.onboarded = true; state.lists = DEFAULT_LISTS.map(([n, e]) => makeList(n, e)); addSamples(); save();
  }
  render();
  if (!state.onboarded) onboarding();
  else setTimeout(() => petSay(petIdleLine()), 800);
  if (state.settings.pomodoro && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
})();
