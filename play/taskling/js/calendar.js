'use strict';
/* ============ Calendar: Day / 3-day / Week / Month ============ */

const HOUR_PX = 48;
let calAnchor = sod(Date.now());
let calSideOpen = true;

function weekStart(t) { const d = new Date(sod(t)); const wd = (d.getDay() + 6) % 7; return addDays(d.getTime(), -wd); } // Monday

function layoutLanes(items) {
  const res = []; let cluster = [], clusterEnd = 0;
  const flush = () => {
    const lanes = [];
    for (const it of cluster) {
      let l = lanes.findIndex(end => end <= it.start);
      if (l < 0) { l = lanes.length; lanes.push(0); }
      lanes[l] = it.end; it.lane = l;
    }
    cluster.forEach(it => { it.lanes = lanes.length; res.push(it); });
    cluster = [];
  };
  for (const it of items) {
    if (cluster.length && it.start >= clusterEnd) flush();
    cluster.push(it); clusterEnd = Math.max(clusterEnd, it.end);
  }
  flush();
  return res;
}

function calDays() {
  const m = state.settings.calMode;
  if (m === 'day') return [sod(calAnchor)];
  if (m === '3day') return [0, 1, 2].map(i => addDays(sod(calAnchor), i));
  return [...Array(7)].map((_, i) => addDays(weekStart(calAnchor), i));
}
const hourLabel = h => h === 0 ? '' : new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' });
const textOn = hex => { // white or dark text depending on background brightness
  const n = parseInt((hex || '#64748b').slice(1), 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.62 ? '#1f1a29' : '#fff';
};

function renderCalendar() {
  const s = state.settings, mode = ['day', '3day', 'week', 'month'].includes(s.calMode) ? s.calMode : 'week';
  s.calMode = mode;
  const g = state.external;
  let title;
  if (mode === 'month') title = new Date(calAnchor).toLocaleDateString([], { month: 'long', year: 'numeric' });
  else {
    const days = calDays();
    title = days.length === 1
      ? new Date(days[0]).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
      : `${new Date(days[0]).toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${new Date(days[days.length - 1]).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }
  const head = `
  <div class="cal-toolbar">
    <div class="row gap wrap">
      <button class="btn" data-act="cal-nav" data-d="0">Today</button>
      <div class="row"><button class="icon-btn" data-act="cal-nav" data-d="-1" title="Previous">‹</button><button class="icon-btn" data-act="cal-nav" data-d="1" title="Next">›</button></div>
      <h1 class="cal-h">${title}</h1>
    </div>
    <div class="row gap wrap">
      <div class="seg">${[['day', 'Day'], ['3day', '3 days'], ['week', 'Week'], ['month', 'Month']].map(([m, l]) => `<button class="${mode === m ? 'on' : ''}" data-act="cal-mode" data-mode="${m}">${l}</button>`).join('')}</div>
      <button class="btn" data-act="gsync" title="${g.googleSyncedAt ? `Last synced ${dayLabel(ymd(g.googleSyncedAt)).toLowerCase()} ${fmtT(g.googleSyncedAt)}` : ''}">${g.googleSyncedAt ? '↻ Sync' : '🔗 Connect Google'}</button>
      ${mode !== 'month' ? `<button class="btn ${calSideOpen ? 'on' : ''}" data-act="cal-side" title="Show tasks you can drag onto the calendar">📋 Tasks</button>` : ''}
    </div>
  </div>`;
  if (mode === 'month') return head + renderMonth();
  return head + `<div class="cal-layout ${calSideOpen ? '' : 'noside'}">${renderTimeGrid(calDays())}${calSideOpen ? renderCalSide() : ''}</div>`;
}

/* Which tasks belong to a day on the calendar — the same in Day, 3-day, Week and Month:
   planned for it, due on it, or blocked on it; today also gets anything overdue or carried over
   from an earlier planned day; finished tasks show (ticked) on the day you finished them. */
function calTasksFor(d) {
  const key = ymd(d), d1 = addDays(d, 1), today = sod(Date.now()), tKey = ymd(today);
  const out = [];
  for (const t of state.tasks) {
    const blk = state.blocks.filter(b => b.taskId === t.id && b.start < d1 && b.end > d).sort((a, b) => a.start - b.start)[0];
    let tag = '';
    if (t.done) { if (sod(t.doneAt || 0) !== d) continue; }
    else if (t.doDate === key || t.due === key || blk) { if (t.due === key) tag = 'due'; }
    else if (d === today && t.due && t.due < tKey) tag = 'late';
    else if (d === today && t.doDate && t.doDate < tKey && !(t.due && t.due > tKey && false)) tag = 'carry';
    else continue;
    out.push({ t, blk, tag });
  }
  return out.sort((a, b) => (a.t.done - b.t.done) || (a.tag === 'late' ? -1 : 0) - (b.tag === 'late' ? -1 : 0) || a.t.priority - b.t.priority || (a.blk?.start || 9e15) - (b.blk?.start || 9e15));
}
const shortT = t => fmtT(t).replace(':00', '').replace(' ', '').toLowerCase();
function taskChip(x, cls = 'td') {
  const { t, blk, tag } = x;
  const meta = [blk ? shortT(blk.start) : '', tag === 'due' ? 'due' : tag === 'late' ? `late · was due ${dayLabel(t.due).toLowerCase()}` : tag === 'carry' ? `from ${dayLabel(t.doDate).toLowerCase()}` : ''].filter(Boolean).join(' · ');
  return `<div class="${cls} task ${t.done ? 'done' : ''} ${tag}" data-edit="${t.id}" ${t.done ? '' : `draggable="true" data-drag-task="${t.id}"`} style="--c:${PRIO[t.priority].color}" title="${esc(t.title)}${meta ? ' — ' + esc(meta) : ''}">${ckBox(t)}<span class="td-t">${esc(t.title)}</span>${meta ? `<small>${esc(meta)}</small>` : ''}${t.done ? '' : `<button class="push" data-act="to-tomorrow" data-id="${t.id}" title="Move to ${dayLabel(pushTarget(t)).toLowerCase()}">→</button>`}</div>`;
}

// a task shows on a day while open, and stays (ticked) on the day it was finished so you can undo it
const showOn = (t, d) => !t.done || sod(t.doneAt || 0) === d;
const evBox = e => { const on = evDone(e.id), can = evCanTick(e); return `<button class="ck ev-ck ${on ? 'on' : ''} ${!on && !can ? 'later' : ''}" data-evck="${esc(e.id)}" title="${on ? 'Undo' : can ? `Went to it (+${evPoints(e)} 🪙)` : 'You can tick this off once it starts'}" aria-label="${on ? 'Undo' : 'Mark as attended'}">${on ? '✓' : ''}</button>`; };
const ckBox = t => `<button class="ck ${t.done ? 'on' : ''}" data-ck="${t.id}" title="${t.done ? 'Undo' : `Mark done (+${taskPoints(t)} 🪙)`}" aria-label="${t.done ? 'Undo' : 'Mark done'}">${t.done ? '✓' : ''}</button>`;

function renderTimeGrid(days) {
  const now = Date.now(), s = state.settings;
  const ws = hm(s.workStart) / 60, we = hm(s.workEnd) / 60;
  const cols = days.length;
  // every header cell is pinned to its row/column so nothing can slide into the label column
  const at = (row, col) => `grid-row:${row};grid-column:${col}`;
  const hdr = days.map((d, i) => {
    const isT = sod(now) === d;
    return `<div class="cg-dh ${isT ? 'today' : ''}" style="${at(1, i + 2)}" data-act="cal-goday" data-day="${d}"><span>${new Date(d).toLocaleDateString([], { weekday: 'short' })}</span><b>${new Date(d).getDate()}</b></div>`;
  }).join('');
  const taskRow = days.map((d, i) => {
    const ts = calTasksFor(d), open = ts.filter(x => !x.t.done).length;
    return `<div class="cg-tasks ${days.length === 1 ? 'wide' : ''}" style="${at(2, i + 2)}" data-dropday="${ymd(d)}">${ts.map(x => taskChip(x)).join('') || '<span class="cg-none">—</span>'}${ts.length ? `<div class="cg-count">${open ? `${open} to do` : 'all done ✓'}</div>` : ''}</div>`;
  }).join('');
  const anyAllDay = days.some(d => eventsOn(d).some(e => e.allDay));
  const allDay = days.map((d, i) => {
    const ev = eventsOn(d).filter(e => e.allDay).map(e => `<div class="cgi ev ${evDone(e.id) ? 'done' : ''}" data-ev="${esc(e.id)}" style="--c:${e.color || '#64748b'};--fg:${textOn(e.color)};color:${textOn(e.color)}">${evBox(e)}<span>${esc(e.title)}</span></div>`);
    return `<div class="cg-allday" style="${at(3, i + 2)}">${ev.join('')}</div>`;
  }).join('');
  const hours = [...Array(24).keys()];
  const col = (d, i) => {
    const isWork = s.workDays.includes(new Date(d).getDay());
    const d1 = addDays(d, 1);
    const items = [
      ...eventsOn(d).filter(e => !e.allDay).map(e => ({ kind: 'ev', start: Math.max(e.start, d), end: Math.min(e.end, d1), e })),
      ...blocksOn(d).map(b => ({ kind: 'bl', start: Math.max(b.start, d), end: Math.min(b.end, d1), b })),
    ].filter(i => i.end > i.start).sort((a, b) => a.start - b.start || b.end - a.end);
    const y = t => (t - d) / 3600000 * HOUR_PX;
    const chips = layoutLanes(items).map(it => {
      const top = y(it.start), height = Math.max(20, y(it.end) - top - 1);
      const w = 100 / it.lanes, left = it.lane * w;
      const pos = `top:${top}px;height:${height}px;left:calc(${left}% + 1px);width:calc(${w}% - 3px)`;
      const short = height < 36;
      if (it.kind === 'ev') {
        const e = it.e, c = e.color || '#64748b';
        return `<div class="cg-ev ${e.free ? 'free' : ''} ${short ? 'short' : ''} ${evDone(e.id) ? 'done' : ''}" data-ev="${esc(e.id)}" style="${pos};--c:${c};--fg:${textOn(c)};color:${textOn(c)}" title="${esc(e.title)}"><b>${evBox(e)}${esc(e.title)}</b><span>${fmtT(e.start)} – ${fmtT(e.end)}</span></div>`;
      }
      const t = getTask(it.b.taskId); if (!t) return '';
      return `<div class="cg-bl ${t.done ? 'done' : ''} ${short ? 'short' : ''}" draggable="true" data-block="${it.b.id}" style="${pos};--c:${PRIO[t.priority].color}" title="${esc(t.title)}"><b>${ckBox(t)}${esc(t.title)}</b><span>${fmtT(it.b.start)} – ${fmtT(it.b.end)}</span><i class="rz" data-rz="${it.b.id}"></i></div>`;
    }).join('');
    const nowLine = sod(now) === d ? `<div class="now-line" style="top:${y(now)}px"></div>` : '';
    const work = isWork ? `<div class="work-hours" style="top:${ws * HOUR_PX}px;height:${(we - ws) * HOUR_PX}px"></div>` : '';
    return `<div class="cg-col ${sod(now) === d ? 'today' : ''}" style="grid-row:1;grid-column:${i + 2}" data-day="${d}">${work}${chips}${nowLine}</div>`;
  };
  return `<div class="cg-wrap" style="--cols:${cols}">
    <div class="cg-head"><div class="cg-gut" style="${at(1, 1)}"></div>${hdr}<div class="cg-gut cg-label" style="${at(2, 1)}">tasks</div>${taskRow}${anyAllDay ? `<div class="cg-gut cg-label" style="${at(3, 1)}">all-day</div>${allDay}` : ''}</div>
    <div class="cg-scroll"><div class="cg-body" style="height:${24 * HOUR_PX}px">
      <div class="cg-gut" style="grid-row:1;grid-column:1">${hours.map(h => `<div class="cg-hl" style="top:${h * HOUR_PX}px">${hourLabel(h)}</div>`).join('')}</div>
      <div class="cg-lines">${hours.map(h => `<i style="top:${h * HOUR_PX}px"></i>`).join('')}</div>
      ${days.map(col).join('')}
    </div></div>
  </div>`;
}

function renderCalSide() {
  const now = Date.now();
  const uns = state.tasks.filter(t => !t.done && !state.blocks.some(b => b.taskId === t.id && b.end > now))
    .sort((a, b) => a.priority - b.priority || (a.due || '9').localeCompare(b.due || '9'));
  return `<aside class="cal-side card">
    <strong>Tasks</strong>
    <p class="muted small">Drag onto the calendar to block time. Click an empty slot to add something new.</p>
    <div class="uns-list">${uns.length ? uns.map(t => `<div class="uns" draggable="true" data-drag-task="${t.id}" style="--c:${PRIO[t.priority].color}"><b>${esc(t.title)}</b><span class="muted small">${[getList(t.list)?.name, t.estimate ? fmtDur(t.estimate) : '', t.due ? 'due ' + dayLabel(t.due) : ''].filter(Boolean).join(' · ') || '&nbsp;'}</span></div>`).join('') : '<p class="muted small">Everything is scheduled 🎉</p>'}</div>
  </aside>`;
}

function renderMonth() {
  const a = new Date(calAnchor), first = new Date(a.getFullYear(), a.getMonth(), 1).getTime();
  const start = weekStart(first), today = sod(Date.now()), month = a.getMonth();
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const row = [...Array(7)].map((_, i) => addDays(start, w * 7 + i));
    if (w >= 4 && new Date(row[0]).getMonth() !== month) break;
    weeks.push(row);
  }
  const cell = d => {
    const evs = eventsOn(d).map(e => ({ t: e.allDay ? -1 : e.start, html: `<div class="mc-item ev ${evDone(e.id) ? 'done' : ''}" data-ev="${esc(e.id)}" style="--c:${e.color || '#64748b'}">${evBox(e)}${e.allDay ? '' : `<span class="muted">${fmtT(e.start).replace(':00', '').replace(' ', '').toLowerCase()}</span> `}${esc(e.title)}</div>` }));
    const ts = calTasksFor(d), open = ts.filter(x => !x.t.done).map(x => ({ html: taskChip(x, 'mc-item') }));
    const done = ts.filter(x => x.t.done).map(x => ({ html: taskChip(x, 'mc-item') }));
    const all = open.concat(evs.sort((x, y) => x.t - y.t), done), cap = Math.max(5, open.length);
    const show = all.slice(0, cap);
    return `<div class="mc ${d === today ? 'today' : ''} ${new Date(d).getMonth() !== month ? 'out' : ''}" data-act="cal-goday" data-day="${d}">
      <div class="mc-n">${new Date(d).getDate()}</div>${show.map(x => x.html).join('')}${all.length > cap ? `<div class="mc-more">+${all.length - cap} more</div>` : ''}</div>`;
  };
  return `<div class="month card">
    <div class="month-h">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div>${d}</div>`).join('')}</div>
    <div class="month-g" style="--rows:${weeks.length}">${weeks.flat().map(cell).join('')}</div>
  </div>`;
}

function afterCalendarRender() {
  const sc = document.querySelector('.cg-scroll');
  if (sc) {
    const days = calDays(), now = Date.now();
    const target = days.includes(sod(now)) ? (now - sod(now)) / 3600000 - 1.5 : hm(state.settings.workStart) / 60 - 1;
    sc.scrollTop = Math.max(0, target * HOUR_PX);
  }
  const timeAt = (colEl, clientY, offsetMin = 0) => {
    const r = colEl.getBoundingClientRect();
    const min = ((clientY - r.top) / HOUR_PX) * 60 - offsetMin;
    return atMin(+colEl.dataset.day, clamp(Math.round(min / 15) * 15, 0, 24 * 60 - 15));
  };
  let grabOffset = 0, dragging = false;
  document.querySelectorAll('[data-drag-task],.cg-bl').forEach(el => {
    el.addEventListener('dragstart', e => {
      dragging = true;
      if (el.dataset.block) { const r = el.getBoundingClientRect(); grabOffset = ((e.clientY - r.top) / HOUR_PX) * 60; e.dataTransfer.setData('text/block', el.dataset.block); }
      else { grabOffset = 0; e.dataTransfer.setData('text/task', el.dataset.dragTask); }
      e.dataTransfer.effectAllowed = 'move'; el.classList.add('dragging');
    });
    el.addEventListener('dragend', () => { el.classList.remove('dragging'); setTimeout(() => dragging = false, 50); });
  });
  document.querySelectorAll('.cg-col').forEach(colEl => {
    colEl.addEventListener('dragover', e => { e.preventDefault(); colEl.classList.add('drop'); });
    colEl.addEventListener('dragleave', () => colEl.classList.remove('drop'));
    colEl.addEventListener('drop', e => {
      e.preventDefault(); colEl.classList.remove('drop');
      const bid = e.dataTransfer.getData('text/block'), tid = e.dataTransfer.getData('text/task');
      const start = timeAt(colEl, e.clientY, grabOffset);
      if (bid) { const b = state.blocks.find(x => x.id === bid); if (!b) return; const len = b.end - b.start; b.start = start; b.end = start + len; b.source = 'manual'; }
      else if (tid) {
        const t = getTask(tid); if (!t) return;
        const len = clamp(Math.max(15, (t.estimate ?? 60) - (t.logged || 0)), 15, 240);
        state.blocks.push({ id: uid(), taskId: tid, start, end: start + len * 60000, source: 'manual' });
        if (!t.doDate) t.doDate = ymd(start);
      }
      save(); render();
    });
    // click an empty spot → add a task at that time
    colEl.addEventListener('click', e => {
      if (dragging || (e.target !== colEl && !e.target.classList.contains('work-hours'))) return;
      newTaskAt(timeAt(colEl, e.clientY));
    });
  });
  document.querySelectorAll('.rz').forEach(h => {
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      const blEl = h.closest('.cg-bl'), b = state.blocks.find(x => x.id === h.dataset.rz), colEl = h.closest('.cg-col');
      blEl.draggable = false; h.setPointerCapture(e.pointerId);
      const move = ev => { const end = Math.max(b.start + 15 * 60000, timeAt(colEl, ev.clientY)); blEl.style.height = ((end - b.start) / 3600000) * HOUR_PX + 'px'; b._end = end; };
      const up = () => {
        h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up);
        if (b._end) { b.end = b._end; delete b._end; b.source = 'manual'; save(); }
        render();
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
    });
  });
}

function newTaskAt(start) {
  openModal(`<h2>New at ${fmtT(start)}</h2>
    <p class="muted small">${new Date(start).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })} · goes on your calendar for an hour (drag the bottom edge to change).</p>
    <form class="quick-wrap" data-form="quick" data-defaults='${esc(JSON.stringify({ doDate: ymd(start), time: Math.round((start - sod(start)) / 60000) }))}'>
      <div class="quick"><input name="q" autocomplete="off" placeholder="What are you doing then?" autofocus><button class="btn primary">Add</button></div>
      <div class="qa-bar"><span class="qa-preview"></span></div>
    </form>`);
  document.querySelector('.modal input[name=q]')?.focus();
}

function eventPopover(id) {
  const e = state.external.events.find(x => x.id === id); if (!e) return;
  const when = e.allDay
    ? `${new Date(e.start).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}${e.end - e.start > 86400000 ? ` – ${new Date(e.end - 1).toLocaleDateString([], { month: 'long', day: 'numeric' })}` : ''} · all day`
    : `${new Date(e.start).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })} · ${fmtT(e.start)} – ${fmtT(e.end)} (${fmtDur((e.end - e.start) / 60000)})`;
  const desc = (e.desc || '').trim();
  openModal(`
    <h2 class="ev-title"><span class="dot big" style="background:${e.color || '#64748b'}"></span>${esc(e.title)}</h2>
    <div class="ev-rows">
      <div>🕒 ${when}</div>
      ${e.location ? `<div>📍 ${esc(e.location)}</div>` : ''}
      ${e.cal ? `<div>🗓️ ${esc(e.cal)}${e.free ? ' · shown as free' : ''}</div>` : e.src === 'ics' ? '<div>🗓️ Imported calendar</div>' : ''}
      ${desc ? `<div class="ev-desc">${esc(desc.slice(0, 700))}${desc.length > 700 ? '…' : ''}</div>` : ''}
    </div>
    <div class="row gap wrap">
      ${evDone(e.id) ? `<button class="btn" data-evck="${esc(e.id)}">↺ Undo “went to it”</button>` : evCanTick(e) ? `<button class="btn primary" data-evck="${esc(e.id)}">✓ Went to it (+${evPoints(e)} 🪙)</button>` : ''}
      <button class="btn" data-act="ev-prep" data-id="${esc(e.id)}">+ Prep task for this</button>
      ${e.link ? `<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">Open in Google Calendar ↗</a>` : ''}
      <button class="btn primary" data-act="modal-close">Close</button>
    </div>
    ${!e.cal && e.src === 'google' ? '<p class="muted tiny">Sync again to see location and notes for Google events.</p>' : ''}`);
}

function blockPopover(bid) {
  const b = state.blocks.find(x => x.id === bid); if (!b) return;
  const t = getTask(b.taskId); if (!t) return;
  openModal(`
    <h2><span class="dot" style="background:${PRIO[t.priority].color}"></span>${esc(t.title)}</h2>
    <p class="muted">${new Date(b.start).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })} · ${fmtT(b.start)} – ${fmtT(b.end)} (${fmtDur((b.end - b.start) / 60000)}) · ${b.source === 'plan' ? 'from assistant plan' : 'scheduled by you'}</p>
    ${t.notes ? `<p>${esc(t.notes)}</p>` : ''}
    <div class="row gap wrap">
      ${!t.done ? `<button class="btn primary" data-act="timer-start" data-id="${t.id}">▶ Start timer</button><button class="btn" data-act="done" data-id="${t.id}">✓ Mark done</button>` : `<span class="pill">Done</span>`}
      <button class="btn" data-act="edit" data-id="${t.id}">✎ Edit task</button>
      <button class="btn danger" data-act="unblock" data-id="${b.id}">Remove from calendar</button>
    </div>`);
}
