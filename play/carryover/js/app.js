// The screens. State lives in S (the log) and A (the workout in progress); every change is saved straight away.
(async function () {
  const C = Core, { esc } = Charts, $ = s => document.querySelector(s);
  const view = $('#view'), sheet = $('#sheet');
  let S, A = null, tab = 'today', range = 84, picked = null, week = null, shown = 2, sub = 'start', exq = '', checkOpen = false, stat = 'strength', bellOf = 'total', bodyMode = 'strength', bodyDays = 365, muscle = null, prKind = 'e1', prWin = 56, bodyOf = 'kg', pieOf = null, sheetState = null, sheetActs = {}, timerEnd = 0, timerOf = 0, audio = null;

  // ---------- words and numbers
  const today = () => C.dayKey(new Date()), unit = () => S.settings.unit;
  const kg = v => { const x = C.fromKg(v, unit()); return x.toLocaleString(undefined, { maximumFractionDigits: 2 }); };
  const wt = v => `${kg(v)} ${unit()}`;
  const est1 = v => unit() === 'lb' ? v / C.LB : v;
  const est = v => `${Math.round(unit() === 'lb' ? v / C.LB : v).toLocaleString()} ${unit()}`;
  const big = v => Charts.compact(unit() === 'lb' ? v / C.LB : v);
  const n1 = v => String(+v.toFixed(1)), pl = (n, w) => `${n1(n)} ${w}${n === 1 ? '' : 's'}`;
  const date = (k, o = { month: 'short', day: 'numeric' }) => C.parseDay(k).toLocaleDateString(undefined, k.slice(0, 4) === today().slice(0, 4) || o.year ? o : { ...o, year: '2-digit' });
  const pct = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%';
  const DU = () => unit() === 'lb' ? { k: 1609.344, u: 'mi', v: 'mph' } : { k: 1000, u: 'km', v: 'km/h' }, dist2 = m => String(+(m / DU().k).toFixed(2)), far = m => `${dist2(m)} ${DU().u}`, isCardio = n => !!C.musclesOf(n, S.exercises).cardio;
  const setText = s => s.ok && !s.r ? '✓' : s.r ? `${s.w ? kg(s.w) + '×' : ''}${s.w ? s.r : pl(s.r, 'rep')}` : [s.w ? wt(s.w) : '', s.dist ? far(s.dist) : '', s.inc ? n1(s.inc) + '%' : '', s.lvl ? 'level ' + n1(s.lvl) : '', s.sec ? (s.sec < 120 ? Math.round(s.sec) + ' s' : clock(s.sec)) : ''].filter(Boolean).join(', ');
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const clock = s => `${Math.floor(s / 60)}:${C.pad(Math.floor(s % 60))}`;

  // ---------- saving
  let failed = false;
  const keep = (k, v) => Store.set(k, v).then(() => { failed = false; }, () => { if (!failed) toast("Couldn't save. Your device may be out of space, so export a backup now."); failed = true; });
  const live = () => C.withActive(S, A);
  // Any later change drops the offer to undo, so undoing never takes newer work with it.
  let undoTo = null; const save = () => { dropUndo(); return keep('main', S); }, saveA = () => { dropUndo(); return keep('active', A); };
  function dropUndo() { if (undoTo) { undoTo = null; $('#toast').classList.remove('show'); } }
  // Runs a change that returns what to say about it, or false if it didn't happen, and offers to take it back.
  function undoable(f) { const was = structuredClone({ S, A }), said = f(); if (said) toast(said, was); }
  let toastT; function toast(t, was = null) { const e = $('#toast'); undoTo = was; (sheet.open ? sheet : document.body).append(e); e.innerHTML = `<span>${esc(t)}</span>${was ? '<button data-act="undo">Undo</button>' : ''}`; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => { e.classList.remove('show'); undoTo = null; }, was ? 10000 : 3500); }
  // Says what is missing and puts the cursor there.
  function need(el, t) { if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } toast(t); }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

  // ---------- number pad
  // Number fields carry inputmode="none", so the phone's own keyboard stays away. A real keyboard still types into them.
  let padFor = null, padFresh = false, padDirty = false, tabbed = false, justOpened = false; const pad = $('#pad'), isNum = e => !!(e && e.matches && e.matches('input[data-num]'));
  const isTime = e => e.dataset.num === 'time', padStep = e => e.dataset.step ? +e.dataset.step : e.dataset.in === 'rpe' ? 0.5 : e.dataset.in === 'held' ? 5 : e.dataset.in === 'w' || e.id === 'pw' ? (unit() === 'lb' ? 5 : 2.5) : 1;
  // Next walks weight, reps, then the next set. It passes over RPE and sets already done.
  function padFields() { const e = padFor, t = e.closest('.sets'), done = t && e.closest('tr.on'); return [...(t ? view : e.closest('.card, .foot, dialog') || view).querySelectorAll('input[data-num]')].filter(x => x === e || (x.checkVisibility ? x.checkVisibility() : x.offsetParent) && !(t && (!x.closest('.sets') || x.dataset.in === 'rpe' || (!done && x.closest('tr.on'))))); }
  function openPad(e) {
    if (padFor === e && !pad.hidden) return; if (padFor && padFor !== e) { padLeave(); padFor && padFor.classList.remove('fresh'); } if (!e.isConnected) return;
    padFor = e; justOpened = true; padFresh = !!e.value; e.classList.toggle('fresh', padFresh); const st = padStep(e), l = padFields(), last = l.indexOf(e) === l.length - 1, k = (v, t, c = '', a = '') => `<button data-key="${v}" class="${c}"${a ? ` aria-label="${a}"` : ''}>${t}</button>`;
    pad.innerHTML = '<div>' + k(1, 1) + k(2, 2) + k(3, 3) + k('up', '+' + st + (isTime(e) ? ' min' : ''), 'side', 'Add ' + st) + k(4, 4) + k(5, 5) + k(6, 6) + k('down', '−' + st + (isTime(e) ? ' min' : ''), 'side', 'Subtract ' + st) + k(7, 7) + k(8, 8) + k(9, 9) + k('hide', 'Hide', 'side', 'Hide number pad') + (isTime(e) ? k(':', ':', '', 'Colon') : `<button data-key="." aria-label="Decimal point"${e.dataset.num === 'numeric' ? ' disabled' : ''}>.</button>`) + k(0, 0) + k('del', '⌫', '', 'Delete') + k('next', last ? 'Done' : 'Next', 'main') + '</div>';
    (sheet.open ? sheet : document.body).append(pad); pad.hidden = false; document.documentElement.style.setProperty('--pad', Math.ceil(pad.getBoundingClientRect().height) + 1 + 'px'); document.body.classList.add('padded');
    const over = e.getBoundingClientRect().bottom + 16 - (innerHeight - pad.offsetHeight - ($('#timer').hidden || sheet.open ? 0 : $('#timer').offsetHeight)); if (over > 0) (sheet.contains(e) ? sheet : window).scrollBy(0, over);
  }
  // Values set by the pad don't make the browser report a change, so say it here.
  function padLeave() { if (!padDirty || !padFor) return; padDirty = false; padFor.dispatchEvent(new Event('change', { bubbles: true })); }
  function closePad() { if (!padFor) return; const e = padFor; padLeave(); e.classList.remove('fresh'); padFor = null; padDirty = false; pad.hidden = true; document.body.append(pad); document.body.classList.remove('padded'); document.documentElement.style.removeProperty('--pad'); }
  function padKey(k) {
    const e = padFor; if (!e) return;
    if (k === 'hide') { closePad(); return e.blur(); }
    if (k === 'next') { const i = padFields().indexOf(e); padLeave(); if (padFor !== e || !e.isConnected) { const now = [...view.querySelectorAll('input[data-num]')].find(x => idOf(x) === idOf(e)); if (!now) return closePad(); padFor = now; } const n = padFields()[i + 1]; if (!n) { const at = padFor; closePad(); return at.blur(); } n.focus({ preventScroll: true }); return openPad(n); }
    let v = padFresh ? '' : e.value;
    if (isTime(e) && (k === 'up' || k === 'down')) { const t = (C.toSec(e.value || e.placeholder) || 0) + (k === 'up' ? 60 : -60); v = t > 0 ? clock(t) : ''; }
    else if (k === ':') v = v && !v.endsWith(':') && v.split(':').length < 3 ? v + ':' : v;
    else if (k === 'up' || k === 'down') { const st = padStep(e), base = C.num(e.value) ?? (parseFloat(e.placeholder) || 0); v = String(+Math.max(0, base + (k === 'up' ? st : -st)).toFixed(2)); }
    else if (k === 'del') v = v.slice(0, -1); else if (k === '.') v = v.includes('.') ? v : (v || '0') + '.'; else if (v.length < 7) v = v === '0' ? k : v + k;
    e.value = v; padFresh = false; padDirty = true; e.classList.remove('fresh'); e.dispatchEvent(new Event('input', { bubbles: true }));
  }
  for (const t of ['pointerdown', 'mousedown']) pad.addEventListener(t, e => e.preventDefault()); // keep the cursor in the field
  pad.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-key]'); if (b) padKey(b.dataset.key); });
  document.addEventListener('focusin', e => { if (isNum(e.target)) openPad(e.target); else if (tabbed || e.target.matches('input, textarea, select')) closePad(); });
  // Opening can scroll the page under the finger, so the tap that opened the pad must not also close it.
  document.addEventListener('pointerdown', () => { justOpened = tabbed = false; }, true);
  document.addEventListener('keydown', e => { tabbed = e.key === 'Tab'; if (e.key === 'Enter' && isNum(e.target) && padFor === e.target) { e.preventDefault(); padKey('next'); } });
  // Closing waits for the click to finish, so nothing moves under the finger.
  document.addEventListener('click', e => { if (!pad.contains(e.target)) padLeave(); }, true);
  document.addEventListener('click', e => { if (isNum(e.target)) openPad(e.target); else if (padFor && !justOpened && !pad.contains(e.target) && !(document.activeElement === padFor && sheet.open && !e.target.closest('button'))) closePad(); });

  // ---------- sheets (dialogs)
  function open(html, acts = {}, state = null) { closePad(); sheetState = state; sheetActs = acts; document.body.append($('#toast'), $('#tip')); sheet.innerHTML = `<div class="in">${html}</div>`; const h = sheet.querySelector('h2'); sheet.setAttribute('aria-label', h ? h.textContent : 'Options'); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
  const close = () => sheet.open && sheet.close();
  function confirmSheet(title, body, label, yes) { open(`<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="foot"><button data-act="close">Cancel</button><button class="danger" data-act="yes">${esc(label)}</button></div>`, { yes() { close(); yes(); } }); }

  // ---------- pieces
  const segs = (opts, cur, act) => `<div class="seg">${opts.map(([v, t]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
  const STATUS = { behind: 'Needs work', strong: 'Overly strong', ok: 'Balanced', unrated: 'Not rated', old: 'Old data' };
  const dirWord = { up: 'rising', down: 'falling', flat: 'flat' };
  const whole = v => { const x = Math.round(v * 100); return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x) + '%'; };
  const setsWhy = r => r.marks ? `${pl(r.marks, 'day')} ticked off without sets in 4 weeks` : `${r.today ? `${pl(r.today, 'set')} today. ` : ''}${n1(r.week)} of ${n1(r.target)} sets this week${r.week >= r.target ? ', target met' : ''}, averaging ${n1(r.sets)} a week`;
  // Strength first, then the lifts it rests on, then sets.
  const liftText = (l, tail = '') => `${esc(l.label.toLowerCase())} ${est(l.e1)}${tail}${l.old ? `, ${date(l.date)}` : ''}`;
  const roughWhy = r => r.old ? ' Nothing newer has a standard, so this may be out of date.' : r.rough ? ' A rough rating, because machine weights differ between gyms.' : '';
  function muscleWhy(r) {
    if (r.dev == null) return `${setsWhy(r)}. No lift in the last three years can be compared with a standard`;
    const light = r.lifts.filter(l => l.e1 < 0.9 * l.peak);
    return `${whole(r.dev)} against your overall strength, from ${r.lifts.map(l => liftText(l)).join(', ')}.${roughWhy(r)} ${setsWhy(r)}.${light.length ? ` May read low: your best ${light.map(l => `${esc(l.label.toLowerCase())} was ${est(l.peak)}`).join(', ')}` : ''}`;
  }
  // Supporting numbers and explanations stay behind a tap, and stay open across redraws once opened.
  const opened = new Set(), more = (key, html, label = 'Details') => `<details class="more" data-keep="${key}"${opened.has(key) ? ' open' : ''}><summary>${label}</summary>${html}</details>`;
  const fold = (key, head, html) => `<details class="fam" data-keep="${esc(key)}"${opened.has(key) ? ' open' : ''}><summary>${head}</summary><div class="soft small" style="margin:6px 0 0">${html}</div></details>`;
  const tiles = a => a.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
  const note = t => `<p class="soft small">${t}</p>`;
  const table = (heads, rows) => `<div class="scroll"><table class="data"><tr>${heads.map((h, i) => `<th${i ? ' class="n"' : ''}>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="n"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  function plates(p) {
    const n = Math.min(40, Math.ceil(p.due)), k = p.due / n; let h = '';
    for (let i = 0; i < n; i++) h += `<i class="${i * k < p.carry ? 'c' : ''}" style="--p:${Math.round(C.clamp(p.done / k - i, 0, 1) * 100)}%"></i>`;
    return `<div class="bar" aria-hidden="true">${h}</div>`;
  }
  // One box per planned set. Filled boxes are done; tapping one again takes it back.
  const boxes = (act, attrs, total, done, name, carry = 0) => `<div class="boxes" role="group" aria-label="Sets of ${esc(name)}">${Array.from({ length: total }, (_, i) => `<button class="box${i < done ? ' on' : ''}${i < carry ? ' c' : ''}" data-act="${act}" ${attrs} data-s="${i}" aria-pressed="${i < done}" aria-label="Set ${i + 1} of ${total}">${i < done ? '✓' : i + 1}</button>`).join('')}</div>`;
  // Exercises for a weak or overly strong muscle, each one tap from the weekly plan.
  function ideaList(r) {
    const a = C.ideas(S, r.muscle, r.status, today()); if (!a.length) return '';
    const have = new Set(S.plan.filter(p => !p.end).map(p => C.norm(p.name)));
    return `<h4>${r.status === 'behind' ? 'Build strength with' : 'Keep it up, and add these smaller muscles'}</h4>${a.map(i => `<div class="row between idea"><div class="grow"><b>${esc(i.name)}</b><br>${i.sets} × ${esc(i.reps.replace('-', '–'))}${i.w ? `, about ${wt(i.w)}` : ''}${i.works ? `<br>${esc(i.works)}` : ''}</div>${have.has(C.norm(i.name)) ? '<span class="soft">In your week</span>' : `<button data-act="addIdea" data-v="${esc(i.name)}" data-n="${i.sets}" data-id="${esc(i.reps)}" aria-label="Add ${esc(i.name)} to your week">Add</button>`}</div>`).join('')}`;
  }
  const ideaNames = r => { const a = C.ideas(S, r.muscle, r.status, today()).slice(0, 2).map(i => esc(i.name.replace(/ \(.*\)$/, ''))); return a.length ? `<span class="soft small try">Try ${a.join(', ')}</span>` : ''; };
  const amount = p => `${n1(p.done)} of ${n1(p.due)} ${p.item.unit === 'sets' ? 'sets' : p.due === 1 ? 'time' : 'times'}${p.carry ? `, ${n1(p.carry)} carried over` : ''}`;

  const stale = day => `<p class="soft">As of your last workout, ${date(day)}.</p>`;
  // ---------- Today
  function vToday(S = live()) {
    const t = today(), empty = !S.workouts.length;
    let h = `<div class="head"><h1>${new Date().toLocaleDateString(undefined, { weekday: 'long' })}</h1><span class="soft">${date(t)}</span></div>`;
    if (A) h += `<div class="card"><div class="row between"><div><h3>${esc(A.name)} is in progress</h3><span class="soft small">Started ${A.start.slice(11, 16)}</span></div><button class="main" data-act="tab" data-v="log">Continue</button></div></div>`;
    if (empty && !S.plan.length) return h + `<div class="card"><h3>Set up your week</h3><p class="soft">Paste your list of exercises to make a weekly plan. Import your Strong history to fill in the stats and get suggested weights.</p><div class="row wrap"><button class="main" data-act="paste">Paste exercise list</button><button data-act="tab" data-v="data">Import from Strong</button><button data-act="start">Start an empty workout</button></div></div>`;
    const sug = C.suggest(S, t), day = C.statsDay(S, t), rep = C.muscleReport(S, day, t);
    const left = C.planWeek(S, t).filter(p => p.left > 0);
    const did = rep.filter(r => r.today).sort((a, b) => b.today - a.today);
    h += `<div class="row acts"><button class="main grow" data-act="checkMany">Check off exercises</button><button class="grow" data-act="pr">Log PR or cardio</button></div>`;
    const all = C.dayList(S, t), doing = all.filter(o => o.goal > o.sets.length), names = all.filter(o => o.goal <= o.sets.length);
    const doneRow = o => { const n = esc(o.name), ok = o.sets.filter(x => x.ok).length, nums = o.sets.filter(x => !x.ok); return `<div data-swipe="today" data-v="${n}"><div class="row between"><div class="grow"><h3>${n}</h3><span class="soft small">${o.goal > o.sets.length ? `${o.sets.length} of ${pl(o.goal, 'set')}` : pl(o.sets.length, 'set')}${nums.length ? `: ${nums.map(x => esc(setText(x))).join(', ')}` : ''}</span></div>${ok || o.goal > o.sets.length ? `<button class="ico" data-act="less" data-v="${n}" aria-label="One set fewer of ${n}">−</button>` : ''}<button class="ico" data-act="more1" data-v="${n}" aria-label="One more set of ${n}">+</button></div>${o.goal <= 12 ? boxes('box', `data-v="${n}" data-n="${o.goal}"`, o.goal, o.sets.length, o.name) : ''}</div>`; };
    if (names.length) h += `<h2>Done today</h2><div class="list">${names.map(doneRow).join('')}</div>${did.length ? more('did', note(`${did.map(r => `${cap(r.muscle)} ${n1(r.today)}`).join(', ')}. A helping muscle counts half.`), 'Sets by muscle') : ''}`;
    if (doing.length) h += `<h2>In progress</h2><div class="list">${doing.map(doneRow).join('')}</div>`;
    if (sug.length) {
      h += `<h2>Suggested session</h2><div class="list">${sug.map(s => `<div><div class="row between"><div class="grow"><div class="row between"><h3>${esc(s.name)}</h3><span style="white-space:nowrap">${s.sets} × ${s.load.lo === s.load.hi ? s.load.lo : s.load.lo + '–' + s.load.hi}</span></div><div class="soft small">${[s.load.w ? wt(s.load.w) : '', s.carry ? `${n1(s.carry)} carried over` : ''].filter(Boolean).join(', ')}</div></div><button class="ico tickoff" data-act="checkOne" data-v="${esc(s.name)}" data-n="${s.sets}" aria-label="Check off ${pl(s.sets, 'set')} of ${esc(s.name)}">✓</button></div>${boxes('box', `data-v="${esc(s.name)}" data-n="${s.sets}"`, s.sets, 0, s.name)}</div>`).join('')}</div>${more('why', note('Ordered by what is furthest behind.') + sug.map(s => note(`<b>${esc(s.name)}</b>: ${esc(s.load.why)}${s.fresh ? '' : '. Trained hard in the last two days'}`)).join(''), 'Why these')}`;
    } else h += `<div class="card"><h3>${left.length ? 'Done for today' : S.plan.length ? 'This week is done' : 'Nothing is behind'}</h3><p class="soft">${left.length ? 'What the week still owes is under Week.' : S.plan.length ? 'Every planned set is logged. Anything extra is a bonus.' : 'Every muscle has reached its weekly set target.'}</p></div>`;
    const ticks = left.filter(p => p.item.kind === 'tick');
    if (ticks.length) h += `<h2>Also this week</h2><div class="list">${ticks.map(p => `<div class="row between"><div><h3>${esc(p.item.name)}</h3><span class="soft small">${amount(p)}</span></div><button class="ico tickoff" data-act="tick" data-id="${p.item.id}" aria-label="Mark ${esc(p.item.name)} done">✓</button></div>`).join('')}</div>`;
    if (!empty) {
      if (day !== t) h += stale(day);
      const weak = rep.filter(r => r.status === 'behind').sort((a, b) => (a.week >= a.target) - (b.week >= b.target)).slice(0, 5), strong = rep.filter(r => r.status === 'strong').reverse(), few = rep.filter(r => r.status !== 'behind' && r.few >= 0.7 && !r.marks && r.week < r.target).slice(0, 5);
      const li = a => `<div class="list">${a.map(r => fold('m:' + r.muscle, `<span class="row between"><span>${cap(r.muscle)}</span><span><span class="soft small">${n1(r.week)}/${n1(r.target)} sets</span> <span class="tag ${r.status}">${whole(r.dev)}</span></span></span>${ideaNames(r)}`, muscleWhy(r) + ideaList(r))).join('')}</div>`;
      if (weak.length || strong.length) h += '<h2>Suggestions</h2>';
      if (weak.length) h += `<h3 class="sub">Weak: build strength</h3>${li(weak)}`;
      if (strong.length) h += `<h3 class="sub">Overly strong: work smaller muscles</h3>${li(strong)}`;
      if (weak.length || strong.length || few.length) h += more('focus', note('Percentages compare each muscle with your own overall strength. Sets are this week against target. Muscles that are overly strong gain least from extra sets, so those rows suggest smaller muscles that support the same lifts. The exercises are chosen from general anatomy, not from a study of your data.') + (few.length ? note(`Few sets lately: ${few.map(r => r.muscle).join(', ')}.`) : ''));
    }
    return h;
  }

  // ---------- Log
  function vLog() {
    const top = segs([['start', A ? 'In progress' : 'Start'], ['history', 'History'], ['exercises', 'Exercises']], sub, 'sub');
    if (sub === 'history') return `<div class="head"><h1>Workout</h1></div>${top}${vHistory()}`;
    if (sub === 'exercises') return `<div class="head"><h1>Workout</h1></div>${top}${vExercises()}`;
    return A ? top + vActive() : `<div class="head"><h1>Workout</h1></div>${top}${vStart()}`;
  }
  const exLines = (ex, n = 6) => ex.slice(0, n).map(e => `${e.sets} × ${esc(e.name)}`).join('<br>') + (ex.length > n ? `<br>and ${ex.length - n} more` : '');
  function vStart() {
    const rs = C.repeats(S), named = rs.some(r => r.n > 1);
    return `<div class="row acts"><button class="main grow" data-act="checkMany">Check off exercises</button><button class="grow" data-act="pr">Log PR or cardio</button></div><h2>Timed workout</h2><button class="wide" style="background:var(--card)" data-act="start">Start an empty workout</button><button class="wide" style="margin-top:8px;background:var(--card)" data-act="startSug">Start today's suggested session</button>
      <h2>Templates</h2>${S.routines.length ? `<div class="cards">${S.routines.map(r => `<div class="card"><div class="row between"><h3>${esc(r.name)}</h3><button class="ico" data-act="delRoutine" data-id="${r.id}" aria-label="Delete ${esc(r.name)}">×</button></div><p class="soft small">${exLines(r.ex)}</p><button class="wide" data-act="startRoutine" data-id="${r.id}">Start</button></div>`).join('')}</div>` : '<p class="soft">Paste a list to make one, or save one from a past workout.</p>'}<button data-act="paste" data-v="routine">Paste a list as a template</button>
      ${rs.length ? `<h2>Repeat a past workout</h2><div class="cards">${rs.map(({ w, n }) => `<div class="card"><h3>${esc(title(w))}</h3><p class="soft small">${n > 1 ? `${n} times, last ` : ''}${date(w.start)}<br>${exLines(w.ex.map(e => ({ name: e.name, sets: e.sets.filter(x => x.tag !== 'W').length })))}</p><div class="row"><button class="grow" data-act="repeat" data-id="${w.id}">Start</button><button class="grow" data-act="asRoutine" data-id="${w.id}">Save as template</button></div></div>`).join('')}</div>` : ''}`;
  }
  // "Evening Workout" says nothing, so sessions with a time-of-day name are titled by what they trained.
  function title(w) { if (w.ex.every(e => C.isMarker(e.name))) return w.ex.map(e => cap(e.name.replace(/\s*tracker\s*/i, '') || 'Workout')).join(' and ') + ' day, ticked off'; if (!C.GENERIC.test(w.name.trim())) return w.name; const m = C.mainMuscles(S, w, 2); return m.length ? cap(m.join(' and ')) : w.name; }
  function vHistory() {
    if (!S.workouts.length) return '<p class="soft">Finished workouts appear here. Import your Strong history under Data.</p>';
    const months = {}; for (const w of [...S.workouts].reverse()) (months[w.start.slice(0, 7)] = months[w.start.slice(0, 7)] || []).push(w);
    const prs = {}; for (const r of C.records(S)) prs[r.id] = (prs[r.id] || 0) + 1;
    const keys = Object.keys(months), vis = keys.slice(0, shown), bw = S.settings.bodyweight;
    const card = w => { const vol = C.sum(w.ex.map(e => C.volumeOf(e.sets))), t = title(w); return `<button class="card hist" data-swipe="workout" data-act="workout" data-id="${w.id}"><h3>${esc(t)}</h3><span class="soft small">${date(w.start, { weekday: 'short', month: 'short', day: 'numeric' })}${t !== w.name ? ', ' + esc(w.name.toLowerCase()) : ''}</span><span class="small facts">${[w.min && w.min <= 300 ? `${w.min} min` : '', vol ? `${big(vol)} ${unit()}` : '', prs[w.id] ? pl(prs[w.id], 'PR') : ''].filter(Boolean).map(x => `<b>${x}</b>`).join('')}</span>${w.ex.every(e => C.isMarker(e.name)) ? '' : `<span class="best small"><span class="soft">Exercise</span><span class="soft">Best set</span>${w.ex.map(e => { const bs = C.bestSet(e.name, e.sets, bw), x = bs ? bs.s : [...e.sets].filter(q => q.tag !== 'W').sort((a, b) => (b.w || 0) - (a.w || 0) || (b.r || 0) - (a.r || 0) || (b.sec || 0) - (a.sec || 0))[0]; return `<span>${e.sets.filter(q => q.tag !== 'W').length} × ${esc(e.name)}</span><span>${x ? esc(setText(x)) : ''}</span>`; }).join('')}</span>`}</button>`; };
    return vis.map(k => `<h2>${C.parseDay(k + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><p class="soft">${pl(months[k].length, 'workout')}</p>${months[k].map(card).join('')}`).join('') + (keys.length > shown ? `<button class="wide" style="background:var(--card)" data-act="more">Show earlier months</button>` : '');
  }
  function vExercises() {
    if (!S.workouts.length) return '<p class="soft">Exercises you log or import appear here, sorted by muscle.</p>';
    return `${checkCard()}<input type="search" aria-label="Search your exercises" placeholder="Search your exercises" data-in="exq" value="${esc(exq)}" style="background:var(--card)"><div id="exlist">${exList()}</div>`;
  }
  function exList() {
    const info = {}; for (const w of S.workouts) for (const e of w.ex) { const o = info[e.name] = info[e.name] || { n: 0, e1: 0 }; o.n++; o.last = w.start; const b = C.bestSet(e.name, e.sets, C.weightOn(S, w.start.slice(0, 10))); if (b && b.e > o.e1) o.e1 = b.e; }
    const q = C.norm(exq).split(' ').filter(Boolean), groups = {};
    for (const n of Object.keys(info)) { if (!q.every(x => C.norm(n).includes(x))) continue; const m = C.musclesOf(n, S.exercises), g = m.marker ? 'trackers' : m.cardio ? 'cardio' : m.small ? 'smaller muscles' : m.p[0] || 'no muscles set'; (groups[g] = groups[g] || []).push(n); }
    const order = [...EX.MUSCLES, 'smaller muscles', 'cardio', 'trackers', 'no muscles set'].filter(g => groups[g]);
    const row = n => `<button class="link" data-act="exercise" data-v="${esc(n)}"><span class="row between"><span>${esc(n)}</span>${info[n].e1 ? `<span>${est(info[n].e1)}</span>` : ''}</span><span class="soft small row between" style="font-weight:400"><span>${pl(info[n].n, 'session')}, last ${date(info[n].last)}</span>${info[n].e1 ? '<span>best 1RM</span>' : ''}</span></button>`;
    return order.map(g => {
      const fam = {}; for (const n of groups[g].sort((a, b) => info[a].last < info[b].last ? 1 : -1)) (fam[C.familyOf(n)] = fam[C.familyOf(n)] || []).push(n);
      return `<h2>${cap(g)}</h2><div class="list">${Object.keys(fam).map(f => fam[f].length === 1 ? row(fam[f][0]) : `<details class="fam" ${q.length ? 'open' : ''}><summary><span class="row between"><span>${esc(f)}</span><span class="soft small" style="font-weight:400">${fam[f].length} versions</span></span><span class="soft small" style="font-weight:400">${pl(C.sum(fam[f].map(n => info[n].n)), 'session')}, last ${date(info[fam[f][0]].last)}</span></summary>${fam[f].map(row).join('')}</details>`).join('')}</div>`;
    }).join('') || '<p class="soft">No exercise matches that.</p>';
  }
  const copiesCard = n => `<div class="card"><h3>${pl(n, 'workout')} in your log twice</h3><p class="soft">The same sessions were imported again with different start times, so your totals count them double. Removing them leaves ${pl(S.workouts.length - n, 'workout')}.</p><button class="main" data-act="uncopy">Remove the copies</button></div>`;
  // Problems in the log that would skew the stats, each with its fix.
  function checkCard() {
    const c = C.checkData(S); if (c[0] && c[0].type === 'copies') return copiesCard(c[0].n);
    const dbl = c.filter(x => x.type === 'double'); if (!c.length) return '';
    const pairs = dbl.length ? `<div><h3>Dumbbells logged two ways</h3><p class="soft small">These drop to about half partway through, which looks like both dumbbells added together at first and one dumbbell after. The totals make false PRs.</p><p class="small">${dbl.map(x => `${esc(x.name)}: about ${kg(x.high)} ${x.before ? 'before' : 'from'} ${date(x.date)}, ${wt(x.low)} ${x.before ? 'after' : 'before'}`).join('<br>')}</p><button data-act="halve">Halve the higher weights</button></div>` : '';
    const row = x => x.type === 'swap' ? `<div class="row between"><div><h3>${esc(x.name)}</h3><span class="soft small">${esc(setText(x.set))} looks like weight and reps swapped, in ${pl(x.sets, 'set')}</span></div><button data-act="unswap" data-v="${esc(x.name)}">Swap back</button></div>` : x.type === 'muscles' ? `<div class="row between"><div><h3>${esc(x.name)}</h3><span class="soft small">No muscles set, so ${pl(x.sessions, 'session')} ${x.sessions === 1 ? 'is' : 'are'} missing from muscle stats</span></div><button data-act="muscles" data-v="${esc(x.name)}">Set</button></div>`
      : x.type === 'twin' ? `<div class="row between"><div><h3>${esc(x.name)}</h3><span class="soft small">Looks like ${esc(x.into)}. Kept apart, the history is split in two</span></div><button data-act="merge" data-v="${esc(x.name)}" data-into="${esc(x.into)}">Merge</button></div>`
      : `<div class="row between"><div><h3>${esc(x.name)}</h3><span class="soft small">${esc(setText(x.set))} on ${date(x.date)} is ${Math.round((x.e1 / x.usual - 1) * 100)}% above your usual then. A typo?</span></div><button data-act="workout" data-id="${x.id}">Open</button></div>`;
    return `<details class="card" data-keep="check" ${checkOpen || opened.has('check') ? 'open' : ''} id="check"><summary>${pl(c.length - Math.max(0, dbl.length - 1), 'thing')} to check in your data</summary><p class="soft small">These can distort your stats. Nothing changes until you choose.</p><div class="list" style="padding:0">${pairs}${c.filter(x => x.type !== 'double').slice(0, 40).map(row).join('')}</div></details>`;
  }
  function exerciseSheet(name) {
    open(`<h2>${esc(name)}</h2>${oneExercise(name, '0000', Math.max(300, Math.min(640, innerWidth)) - 60)}<div class="row wrap"><button data-act="ren">Rename or merge</button></div><div class="foot"><button class="main" data-act="close">Close</button></div>`, {
      ren() { pickExercise(`Rename ${name} to`, n => { if (n !== name) mergeInto(name, n); }); },
    });
  }
  function mergeInto(from, to) { const both = C.useCounts(S)[to]; confirmSheet(both ? 'Merge these exercises?' : 'Rename this exercise?', `Every “${from}” set becomes “${to}”${both ? ', joining its history' : ''}. You can undo this for 10 seconds afterwards.`, both ? 'Merge' : 'Rename', () => undoable(() => { C.renameExercise(S, from, to); if (A) for (const e of A.ex) if (e.name === from) e.name = to; save(); saveA(); draw(); return both ? 'Merged' : 'Renamed'; })); }
  const prevSets = name => { const h = C.historyOf(S, name).filter(p => p.start < A.start && p.id !== A.id); const k = h.filter(p => p.sets.some(s => !s.ok)); return k.length ? k[k.length - 1].sets : []; };
  // The nth set of the same type last time.
  function prevFor(e, i) { const p = prevSets(e.name), s = e.sets[i], same = x => (x.tag === 'W') === (s.tag === 'W'), k = e.sets.slice(0, i).filter(same).length; return p.filter(same)[k] || null; }
  function vActive() {
    return `<div class="head"><div class="grow"><input aria-label="Workout name" data-in="name" value="${esc(A.name)}" style="font-size:24px;font-weight:700"></div><button class="main" data-act="finish">${A.edit ? 'Save' : 'Finish'}</button></div>
      ${A.edit ? `<div class="card"><div class="two"><label><span>Started</span><input type="datetime-local" data-in="start" value="${A.start.slice(0, 16)}"></label><label><span>Minutes</span><input inputmode="none" data-num="numeric" data-in="min" value="${A.min ?? ''}"></label></div></div>` : `<p class="soft" id="elapsed"></p>`}
      ${A.ex.map(exCard).join('')}
      <button class="wide" data-act="addEx">Add exercises</button><label><span>Workout notes</span><textarea data-in="notes" style="min-height:70px">${esc(A.notes)}</textarea></label>
      <button class="plain danger wide" data-act="discard">${A.edit ? 'Cancel editing' : 'Discard workout'}</button>`;
  }
  // Compact by default: one check for the exercise. The table of sets opens when you want to log numbers.
  const full = e => e.full ?? (isCardio(e.name) || e.sets.some(s => s.w != null || s.r || s.sec || s.dist));
  const prName = (n, i) => `<button class="exname" data-act="prs" data-e="${i}" aria-haspopup="dialog" aria-label="${n}, show PRs">${n}</button>`;
  // Your bests in one exercise before this workout, and whether today's sets have beaten them.
  function prView(name) {
    const old = { ...S, workouts: S.workouts.filter(w => w.id !== A.id) }, h = C.historyOf(old, name), m = C.musclesOf(name, S.exercises), assist = /assist/i.test(name), day = d => date(d, { year: 'numeric', month: 'short', day: 'numeric' });
    const now = { ...S, workouts: [{ id: A.id, start: A.start, ex: C.doneSets(A) }] }, rows = [];
    const add = (label, a, b, show) => { if (a || b) rows.push([label, a ? show(a) : '–', a ? day(a.date) : '', b && b.v > (a ? a.v : 0) + 1e-6 ? show(b) : '']); };
    if (m.cardio) { const a = C.cardioBests(old, name), b = C.cardioBests(now, name); add('Farthest', a.dist, b.dist, x => far(x.v)); add('Longest', a.sec, b.sec, x => clock(x.v)); add('Fastest', a.speed, b.speed, x => `${n1(x.v * 3600 / DU().k)} ${DU().v}`); }
    else {
      const a = C.bests(old, name), b = C.bests(now, name);
      if (!assist) { add('Heaviest set', a.w, b.w, x => esc(setText(x.s))); add('Best estimated 1RM', a.e1, b.e1, x => est(x.v)); if (a.w || b.w) add('Most volume in a session', a.vol, b.vol, x => est(x.v)); }
      if (assist || !(a.w || b.w)) add('Most reps', a.reps, b.reps, x => pl(x.v, 'rep'));
      if (C.isTimed(name)) { const top = H => H.flatMap(p => p.sets.map(s => ({ v: s.sec || 0, date: p.date }))).sort((x, y) => y.v - x.v)[0], z = x => x && x.v ? x : null; add('Longest hold', z(top(h)), z(top(C.historyOf(now, name))), x => setText({ sec: x.v })); }
    }
    const rep = {}; if (!m.cardio && !assist) for (const p of h) for (const s of p.sets) if (C.isWork(s) && s.w && s.r <= 12 && (!rep[s.r] || s.w > rep[s.r].w)) rep[s.r] = { w: s.w, d: p.date };
    const last = [...h].reverse().find(p => p.sets.some(s => s.r || s.sec || s.dist)), i = A.ex.findIndex(e => e.name === name);
    open(`<h2>${esc(name)}</h2><h3 class="sub">Your PRs</h3>${rows.length ? `<div class="list">${rows.map(([l, v, d, n]) => `<div class="row between"><span>${l}${d ? `<br><span class="soft small">${d}</span>` : ''}</span><span class="prv"><b>${v}</b>${n ? `<br><span class="up small">This workout: ${n}</span>` : ''}</span></div>`).join('')}</div>` : `<p class="soft">${h.length ? 'You have only checked this one off so far.' : 'You haven\'t done this one before.'} Log numbers and your PRs will show here.</p>`}
      ${last ? `<p>Last time, ${day(last.date)}: ${last.sets.filter(s => s.r || s.sec || s.dist).map(s => (s.tag ? s.tag + ' ' : '') + esc(setText(s))).join(', ')}</p>` : ''}
      ${Object.keys(rep).length ? `<details><summary>Best weight at each rep count</summary>${table(['Reps', 'Weight', 'Date'], Object.keys(rep).map(r => [r, wt(rep[r].w), day(rep[r].d)]))}</details>` : ''}
      <div class="foot"><button data-act="close">Close</button>${i >= 0 && !full(A.ex[i]) ? `<button class="main" data-act="logw">Log weights</button>` : ''}</div>`, { logw() { close(); A.ex[i].full = true; saveA(); draw(); } });
  }
  function exCard(e, i) {
    if (!full(e)) { const all = e.sets.length > 0 && e.sets.every(s => s.done), n = esc(e.name);
      return `<section class="card" data-swipe="ex" data-e="${i}"><div class="row"><button class="ico tickoff${all ? ' on' : ''}" data-act="checkEx" data-e="${i}" aria-pressed="${all}" aria-label="${n} done">✓</button><div class="grow"><h3>${prName(n, i)}</h3>${e.notes ? `<span class="soft small">${esc(e.notes)}</span>` : ''}</div><button class="ico" data-act="exMenu" data-e="${i}" aria-label="Options for ${n}">⋯</button></div><div class="row between" style="margin-top:8px"><div class="row"><button class="ico" data-act="popSet" data-e="${i}" aria-label="One set fewer of ${n}" ${e.sets.length < 2 ? 'disabled' : ''}>−</button><span>${pl(e.sets.length, 'set')}</span><button class="ico" data-act="addSet" data-e="${i}" aria-label="One more set of ${n}">+</button></div><button class="plain" data-act="full" data-e="${i}">Log weights</button></div>${e.sets.length ? `<div class="boxes" role="group" aria-label="Sets of ${n}">${e.sets.map((s, j) => `<button class="box${s.done ? ' on' : ''}" data-act="tickSet" data-e="${i}" data-s="${j}" aria-pressed="${!!s.done}" aria-label="Set ${j + 1} of ${e.sets.length}">${s.done ? '✓' : j + 1}</button>`).join('')}</div>` : ''}</section>`; }
    const cardio = C.musclesOf(e.name, S.exercises).cardio, timed = !cardio && C.isTimed(e.name), last = cardio ? prevSets(e.name).filter(x => x.dist || x.sec) : []; let n = 0;
    const rows = e.sets.map((s, j) => {
      const p = prevFor(e, j), at = `data-e="${i}" data-s="${j}"`, name = s.tag || ++n, lab = `set ${j + 1}`;
      if (cardio) { const inc = C.usesIncline(e.name) ? 'inc' : 'lvl', f = (key, num, step, l, v, ph) => `<td><input inputmode="none" data-num="${num}" data-step="${step}" aria-label="${l}, ${lab}" data-in="${key}" ${at} value="${v}" placeholder="${ph}"></td>`;
        return `<tr class="${s.done ? 'on' : ''}" data-swipe="set" ${at}><td><button data-act="tag" ${at} aria-label="Set type: ${{ W: 'warm-up', D: 'drop set', F: 'to failure' }[s.tag] || 'normal'}. Tap for options">${name}</button></td>${f('dist', 'decimal', 0.1, 'Distance', s.dist ? dist2(s.dist) : '', p && p.dist ? dist2(p.dist) : '')}${f(inc, 'decimal', inc === 'inc' ? 0.5 : 1, inc === 'inc' ? 'Incline' : 'Level', s[inc] ?? '', p && p[inc] ? p[inc] : '')}${f('sec', 'time', 1, 'Time', s.sec ? clock(s.sec) : '', p && p.sec ? clock(p.sec) : '')}<td><button class="tick" data-act="done" ${at} aria-pressed="${!!s.done}" aria-label="${lab} done">✓</button></td></tr>`; }
      const a = `<input inputmode="none" data-num="decimal" aria-label="Weight, ${lab}" data-in="w" ${at} value="${s.w != null ? C.fromKg(s.w, unit()) : ''}" placeholder="${s.aimW ? C.fromKg(s.aimW, unit()) : p && p.w ? C.fromKg(p.w, unit()) : ''}">`;
      const b = timed ? `<input inputmode="none" data-num="numeric" aria-label="Seconds, ${lab}" data-in="held" ${at} value="${s.sec ?? ''}" placeholder="${p && p.sec ? p.sec : ''}">`  : `<input inputmode="none" data-num="numeric" aria-label="Reps, ${lab}" data-in="r" ${at} value="${s.r ?? ''}" placeholder="${p && p.r ? p.r : s.aimR || ''}">`;
      return `<tr class="${s.done ? 'on' : ''}" data-swipe="set" ${at}><td><button data-act="tag" ${at} aria-label="Set type: ${{ W: 'warm-up', D: 'drop set', F: 'to failure' }[s.tag] || 'normal'}. Tap for options">${name}</button></td><td class="prev">${p ? `<button data-act="copyPrev" ${at} aria-label="Use last time's ${esc(setText(p))}">${esc(setText(p))}</button>` : '–'}</td><td>${a}</td><td>${b}</td><td class="rpe"><input inputmode="none" data-num="decimal" aria-label="RPE, ${lab}" data-in="rpe" ${at} value="${s.rpe ?? ''}"></td><td><button class="tick" data-act="done" ${at} aria-pressed="${!!s.done}" aria-label="${lab} done">✓</button></td></tr>`;
    }).join('');
    return `<section class="card" data-swipe="ex" data-e="${i}"><div class="row"><h3 class="grow">${prName(esc(e.name), i)}</h3><button class="ico" data-act="exMenu" data-e="${i}" aria-label="Options for ${esc(e.name)}">⋯</button></div>${e.notes ? `<p class="soft small">${esc(e.notes)}</p>` : ''}
      ${cardio && last.length ? `<p class="soft small">Last time: ${last.map(x => esc(setText(x))).join('; ')}</p>` : ''}<table class="sets"><tr><th>Set</th>${cardio ? `<th>Distance, ${DU().u}</th><th>${C.usesIncline(e.name) ? 'Incline, %' : 'Level'}</th><th>Time</th>` : `<th class="prev">Last</th><th>${unit()}</th><th>${timed ? 'Sec' : 'Reps'}</th><th class="rpe">RPE</th>`}<th>Done</th></tr>${rows}</table><button class="plain" data-act="addSet" data-e="${i}">Add set</button></section>`;
  }
  const newSets = (n, aim = {}) => Array.from({ length: n }, () => ({ tag: '', ...aim }));
  function begin(name, ex) {
    if (A) { tab = 'log'; sub = 'start'; draw(); return toast('Finish or discard the workout in progress first.'); }
    A = { id: C.uid(), start: C.stamp(new Date()), name, notes: '', ex }; tab = 'log'; sub = 'start'; saveA(); draw(true);
  }
  function defaultName() { const h = new Date().getHours(); return (h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening') + ' workout'; }
  function finish(force) {
    const done = C.doneSets(A);
    if (!done.length) return toast('Check off at least one exercise first.');
    const open = C.sum(A.ex.map(e => e.sets.filter(s => !s.done && (s.w != null || s.r || s.sec || s.dist)).length));
    if (open && !force) return confirmSheet('Some sets aren\'t marked done', `${pl(open, 'set')} with numbers in ${open === 1 ? 'it' : 'them'} will be left out.`, 'Finish without them', () => finish(true));
    for (let i = 0; i < done.length; i++) for (let j = done.length - 1; j > i; j--) if (done[j].name === done[i].name) { done[i].sets.push(...done[j].sets); done.splice(j, 1); }
    const w = { id: A.id, start: A.start, name: A.name.trim() || 'Workout', min: A.edit ? A.min : Math.max(1, Math.round((Date.now() - new Date(A.start)) / 6e4)), notes: A.notes, ex: done };
    S.workouts = S.workouts.filter(x => x.id !== w.id).concat(w).sort((a, b) => a.start < b.start ? -1 : 1);
    A = null; stopTimer(); save(); saveA(); draw(true); showWorkout(w.id, true);
  }
  function showWorkout(id, fresh) {
    const w = S.workouts.find(x => x.id === id); if (!w) return;
    const rv = C.review(S, w), word = { ahead: 'Ahead', level: 'Level', below: 'Below', new: 'No comparison yet' };
    const push = rv.filter(r => r.status === 'below' || (r.dev != null && r.dev <= -0.1)), hold = rv.filter(r => r.dev != null && r.dev >= 0.1), easy = rv.filter(r => r.rpe != null && r.rpe <= 7);
    const li = (t, a, f) => a.length ? `<p><b>${t}</b><br>${a.map(f).join('<br>')}</p>` : '';
    open(`<h2>${esc(w.name)}</h2><p class="soft">${date(w.start, { weekday: 'short', month: 'short', day: 'numeric' })}${w.min ? `, ${w.min} min` : ''}, ${pl(C.sum(rv.map(r => r.sets)), 'working set')}</p>
      ${push.length || hold.length || easy.length ? `<div class="card">${li('Apply more effort', push, r => `${esc(r.name)}: ${r.status === 'below' ? `${pct(r.change * 100)} against your best in the last 8 weeks` : `${pct(r.dev * 100)} against your other lifts`}`)}${li('Overly strong', hold, r => `${esc(r.name)}: ${pct(r.dev * 100)} against your other lifts`)}${li('Had more in the tank', easy, r => `${esc(r.name)}: average RPE ${n1(r.rpe)}`)}</div>` : ''}
      <div class="list">${w.ex.map((e, i) => { const r = rv[i]; return `<div><div class="row between"><h3>${esc(e.name)}</h3><span class="tag">${r.pr ? 'PR' : e.sets.every(s => s.ok) ? 'Checked off' : word[r.status]}</span></div><div class="small">${e.sets.map(s => (s.tag ? s.tag + ' ' : '') + esc(setText(s)) + (s.rpe ? ` @${s.rpe}` : '')).join(', ')}</div><div class="soft small">${r.e1 ? `Estimated 1RM ${est(r.e1)}${r.change != null ? ` (${pct(r.change * 100)})` : ''}` : ''}${e.notes ? `<br>${esc(e.notes)}` : ''}</div></div>`; }).join('')}</div>${w.notes ? `<p>${esc(w.notes)}</p>` : ''}
      ${more('review', note('Percentages compare with your best estimated 1RM in the 8 weeks before. Within 2.5% counts as level.'), 'What this compares')}
      ${fresh ? '' : `<div class="row wrap"><button data-act="again">Do again</button><button data-act="edit">Edit</button><button data-act="toRoutine">Save as template</button><button class="danger" data-act="del">Delete</button></div>`}<div class="foot"><button class="main" data-act="close">Close</button></div>`, {
      again() { close(); again(w); },
      edit() { close(); if (A) return toast('Finish or discard the workout in progress first.'); A = { ...structuredClone(w), notes: w.notes || '', edit: true }; A.ex.forEach(e => e.sets.forEach(s => { s.done = true; s.tag = s.tag || ''; })); tab = 'log'; sub = 'start'; saveA(); draw(true); },
      toRoutine() { toRoutine(w); draw(); close(); toast('Saved as a template'); },
      del() { confirmSheet('Delete this workout?', `${w.name}, ${date(w.start)}. You can undo this for 10 seconds afterwards.`, 'Delete workout', () => undoable(() => { S.workouts = S.workouts.filter(x => x.id !== id); save(); draw(); return 'Workout deleted'; })); },
    });
  }
  function again(w) { begin(C.GENERIC.test(w.name.trim()) ? defaultName() : w.name, w.ex.map(e => { const l = C.nextLoad(S, e.name, '', today()); return { name: e.name, notes: '', sets: e.sets.map(s => s.tag === 'W' ? { tag: 'W' } : { tag: s.tag || '', aimW: l.w, aimR: `${l.lo}-${l.hi}` }) }; })); }
  function toRoutine(w) { S.routines.push({ id: C.uid(), name: title(w), ex: w.ex.map(e => ({ name: e.name, sets: Math.max(1, e.sets.filter(s => s.tag !== 'W').length), reps: '' })) }); save(); }
  function pickExercise(title, cb, many, wrap = f => f()) {
    const verb = typeof many === 'string' ? many : 'Add';
    const chosen = new Set(), used = C.useCounts(S), all = [...new Set([...Object.keys(used).sort((a, b) => used[b] - used[a]), ...EX.NAMES])];
    const items = q => { const ws = C.norm(q).split(' ').filter(Boolean), hit = all.filter(n => ws.every(w => C.norm(n).includes(w))).slice(0, 40); return hit.map(n => `<button class="link" data-act="pick" data-v="${esc(n)}" ${many ? `aria-pressed="${chosen.has(n)}"` : ''}>${chosen.has(n) ? '✓ ' : ''}${esc(n)}</button>`).join('') + (q.trim() && !all.some(n => C.norm(n) === C.norm(q)) ? `<button class="link" data-act="pick" data-v="${esc(q.trim())}">Add “${esc(q.trim())}” as a new exercise</button>` : ''); };
    open(`<h2>${title}</h2><input type="search" aria-label="Search exercises" placeholder="Search or type a new name" data-in="search"><div class="list" id="found">${items('')}</div><div class="foot"><button data-act="close">Cancel</button>${many ? '<button class="main" data-act="add" id="addn" disabled>' + verb + '</button>' : ''}</div>`, {
      pick(b) { const n = b.dataset.v; if (!many) { close(); return cb(n); } chosen.has(n) ? chosen.delete(n) : chosen.add(n); if (!all.includes(n)) all.unshift(n); $('#found').innerHTML = items(sheet.querySelector('[data-in=search]').value); $('#addn').disabled = !chosen.size; $('#addn').textContent = chosen.size ? `${verb} ${pl(chosen.size, 'exercise')}` : verb; },
      add() { if (!chosen.size) return; close(); wrap(() => { for (const n of chosen) cb(n); saveA(); draw(); }, chosen.size); },
      search: q => { $('#found').innerHTML = items(q); },
    });
  }

  // ---------- rest timer, kept as an end time so a locked screen doesn't stop it
  function startTimer(s) { if (!s) return; timerOf = s; timerEnd = Date.now() + s * 1000; tickTimer(); }
  function stopTimer() { timerEnd = 0; $('#timer').hidden = true; }
  function beep() { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); if (!audio) return; for (const d of [0, 0.25]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.15); } }
  function tickTimer() {
    const el = $('#elapsed'); if (el && A) el.textContent = `${clock(Math.max(0, (Date.now() - new Date(A.start)) / 1000))} elapsed`;
    if (!timerEnd) return; const left = Math.ceil((timerEnd - Date.now()) / 1000), t = $('#timer');
    if (left <= 0) { if (left > -5) beep(); stopTimer(); return toast('Rest is over'); }
    if (t.hidden) t.innerHTML = '<div><b></b><button data-act="rest" data-v="-15">−15 s</button><button data-act="rest" data-v="15">+15 s</button><button data-act="rest" data-v="0">Skip</button></div>';
    t.hidden = false; t.querySelector('b').textContent = `Rest ${clock(left)}`;
  }
  setInterval(tickTimer, 500);

  // ---------- checking off, and records
  // Goes into the workout in progress, else today's latest workout, else a new one that needs no finishing.
  function host(name) {
    if (A && A.edit) { toast('Save or cancel the workout you are editing first'); return null; }
    if (A) return A;
    const d = today(), w = S.workouts.filter(w => w.start.slice(0, 10) === d), at = w.find(w => name && w.ex.some(e => e.name === name)) || w[w.length - 1]; if (at) return at;
    const n = { id: C.uid(), start: C.stamp(new Date()), name: defaultName(), min: null, notes: '', ex: [] };
    S.workouts.push(n); S.workouts.sort((a, b) => a.start < b.start ? -1 : 1); return n;
  }
  const keepDay = () => { save(); if (A) saveA(); draw(); };
  function check(name, n, quiet) { n = n || C.usualSets(S, name); const go = () => { const w = host(name); if (!w) return false; C.checkOff(w, name, n, w === A); keepDay(); return `${name}: ${pl(n, 'set')} checked off`; }; quiet ? go() : undoable(go); }
  // One planned set done. The plan for the day is kept with it, so the other boxes stay.
  function oneSet(name, goal) { const w = host(name); if (!w) return; C.checkOff(w, name, 1, w === A); if (w !== A) { const e = w.ex.find(x => x.name === name), n = e.sets.filter(s => s.tag !== 'W').length; if (goal > n) e.goal = Math.max(e.goal || 0, goal); } keepDay(); }
  const dayOf = name => C.dayList(live(), today()).find(o => o.name === name);
  // Takes back the last checked-off set but keeps its box.
  function backOne(name) {
    const o = dayOf(name); if (!o || !o.sets.some(s => s.ok && !s.r)) return toast(o ? 'That set has numbers. Delete it under Workout, History' : 'That set was done on another day. Change it under Workout, History');
    if (A && !A.edit) { const e = A.ex.find(x => x.name === name), s = e && [...e.sets].reverse().find(x => x.done && x.ok); if (s) { s.done = false; delete s.ok; return keepDay(); } }
    for (const w of S.workouts.filter(w => w.start.slice(0, 10) === today()).reverse()) { const e = w.ex.find(x => x.name === name); if (!e) continue; const n = Math.max(e.goal || 0, e.sets.filter(s => s.tag !== 'W').length); if (!C.uncheck(w, name)) continue; if (e.sets.length) e.goal = n; else if (!w.ex.length) S.workouts = S.workouts.filter(x => x !== w); return keepDay(); }
  }
  const planName = p => Object.keys(C.useCounts(live())).find(n => C.norm(n) === C.norm(p.name)) || p.name;
  // What a swipe to the left removes.
  const swipes = {
    set(d) { const e = A.ex[d.e]; e.sets.splice(+d.s, 1); saveA(); draw(); return 'Set deleted'; },
    ex(d) { const [e] = A.ex.splice(+d.e, 1); saveA(); draw(); return `${e.name} removed`; },
    workout(d) { S.workouts = S.workouts.filter(w => w.id !== d.id); save(); draw(); return 'Workout deleted'; },
    today(d) { const t = today(); for (const w of S.workouts) if (w.start.slice(0, 10) === t) w.ex = w.ex.filter(e => e.name !== d.v); S.workouts = S.workouts.filter(w => w.ex.length || w.start.slice(0, 10) !== t); if (A && !A.edit) A.ex = A.ex.filter(e => e.name !== d.v); keepDay(); return `${d.v} removed from today`; },
    plan(d) { const p = S.plan.find(x => x.id === d.id); endItem(p); save(); draw(); return `${p.name} removed from your week. Past weeks keep it`; },
  };
  function fewer(name) {
    if (A && A.edit) return host();
    const o = dayOf(name); if (o && o.goal > o.sets.length) { const a = A && A.ex.find(x => x.name === name), i = a ? a.sets.findLastIndex(s => !s.done) : -1; if (i >= 0) a.sets.splice(i, 1); else for (const w of S.workouts) if (w.start.slice(0, 10) === today()) for (const e of w.ex) if (e.name === name && e.goal) { e.goal--; if (e.goal <= e.sets.length) delete e.goal; } return keepDay(); }
    const d = today(); for (const w of [A, ...S.workouts.filter(w => w.start.slice(0, 10) === d).reverse()]) if (w && C.uncheck(w, name)) { if (w !== A && !w.ex.length) S.workouts = S.workouts.filter(x => x !== w); return keepDay(); }
  }
  function cardioSheet(name) {
    const L = live(), inc = C.usesIncline(name), best = C.cardioBests(L, name), h = C.historyOf(L, name).flatMap(p => p.sets.filter(s => s.dist || s.sec).map(s => ({ s, d: p.date }))), last = h[h.length - 1], l = last ? last.s : {};
    const read = () => { const d = C.num($('#cd').value), i = C.num($('#ci').value); return C.cleanSet({ dist: d > 0 ? d * DU().k : null, [inc ? 'inc' : 'lvl']: i > 0 ? i : null, sec: C.toSec($('#ct').value) }); }, speed = v => `${n1(v * 3600 / DU().k)} ${DU().v}`;
    const upd = () => { const x = read(), row = (t, v, b, f) => `<tr><td>${t}</td><td class="n">${v ? f(v) : '–'}</td><td class="n">${b ? `${f(b.v)}, ${date(b.date)}` : 'None yet'}</td></tr>`; $('#cards').innerHTML = `<table class="data"><tr><th></th><th class="n">This</th><th class="n">Best before</th></tr>${row('Distance', x.dist, best.dist, far)}${row('Time', x.sec, best.sec, clock)}${row('Average speed', x.dist && x.sec && x.dist / x.sec, best.speed, speed)}</table>`; };
    const f = (id, num, step, t, ph) => `<label><span>${t}</span><input id="${id}" inputmode="none" data-num="${num}" data-step="${step}" data-in="p" placeholder="${ph || ''}"></label>`;
    open(`<h2>${esc(name)}</h2>${last ? `<p class="soft">Last time, ${date(last.d)}: ${esc(setText(l))}</p>` : ''}<div class="three">${f('cd', 'decimal', 0.1, `Distance, ${DU().u}`, l.dist && dist2(l.dist))}${f('ci', 'decimal', inc ? 0.5 : 1, inc ? 'Incline, %' : 'Level', inc ? l.inc : l.lvl)}${f('ct', 'time', 1, 'Time, min:sec', l.sec && clock(l.sec))}</div><div id="cards"></div><div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="ok">Save</button></div>`, {
      p: upd, ok() { const x = read(); if (!x.dist && !x.sec) return need($('#cd'), 'Enter a distance or time first'); undoable(() => { const w = host(name); if (!w) return false; C.logSets(w, name, x, 1, w === A); if (w === A) A.ex.find(e => e.name === name).full = true; close(); keepDay(); return `${name}: ${setText(x)} saved`; }); },
    });
    upd();
  }
  function prSheet(name) {
    if (isCardio(name)) return cardioSheet(name);
    if (C.isTimed(name)) return toast('PRs here need weight and reps. Log this one in a timed workout.');
    const L = live(), t = today(), assist = /assist/i.test(name), all = C.bests(L, name), now = (A && !A.edit ? L.workouts.find(w => w.id === A.id) : null) || S.workouts.filter(w => w.start.slice(0, 10) === t && w.ex.some(e => e.name === name)).pop();
    const before = C.bests(L, name, now && now.id), sofar = now ? now.ex.filter(e => e.name === name).flatMap(e => e.sets) : [], vol0 = C.volumeOf(sofar), reps0 = C.sum(sofar.filter(C.isWork).map(s => s.r));
    const read = () => { const v = C.num($('#pw').value), r = Math.round(C.num($('#pr').value) || 0), n = C.clamp(Math.round(C.num($('#pn').value) || 1), 1, 20); return { w: v > 0 ? C.toKg(v, unit()) : null, r, n }; };
    const rows = x => {
      const set = C.cleanSet({ w: x.w, r: x.r || null }), e = x.r ? C.bestSet(name, [set], C.weightOn(S, t)) : null, out = [];
      const add = (label, v, best, f) => out.push({ label, v: v ? f(v) : '–', best: best ? `${f(best.v)}, ${date(best.date)}` : 'None yet', win: v > 0 && !!best && v > best.v * 1.0001 });
      if (!assist && (all.w || x.w)) { add('Heaviest set', x.r ? x.w : 0, all.w, wt); add('Session volume', x.r ? vol0 + (x.w || 0) * x.r * x.n : vol0, before.vol, est); }
      else { add('Reps in a set', x.r, all.reps, String); add('Session reps', x.r ? reps0 + x.r * x.n : reps0, before.total, String); }
      if (e || all.e1) add('Estimated 1RM', e && e.e, all.e1, est);
      return out;
    };
    const show = () => `<table class="data"><tr><th></th><th class="n">This</th><th class="n">Best before</th></tr>${rows(read()).map(o => `<tr><td>${o.label}${o.win ? ' <span class="tag strong">PR</span>' : ''}</td><td class="n">${o.v}</td><td class="n">${o.best}</td></tr>`).join('')}</table>`;
    const upd = () => { $('#prs').innerHTML = show(); };
    const put = again => { const x = read(); if (!x.r) return need($('#pr'), 'Enter the reps first'); undoable(() => { const w = host(name); if (!w) return false; const won = rows(x).filter(o => o.win).map(o => o.label.toLowerCase()); C.logSets(w, name, C.cleanSet({ w: x.w, r: x.r }), x.n, w === A); if (w === A) A.ex.find(e => e.name === name).full = true; close(); keepDay(); if (again) prSheet(name); return won.length ? `New PR: ${won.join(', ')}` : 'Saved. No PR this time'; }); };
    open(`<h2>${esc(name)}</h2><div class="three"><label><span>Weight, ${unit()}</span><input id="pw" inputmode="none" data-num="decimal" data-in="p"></label><label><span>Reps</span><input id="pr" inputmode="none" data-num="numeric" data-in="p"></label><label><span>Sets</span><input id="pn" inputmode="none" data-num="numeric" data-in="p" value="1"></label></div><div id="prs"></div>${more('pr', note(`For a volume PR, log every set of this exercise. Use “Save and add more” when the weight or reps change.${sofar.some(s => s.ok) ? ' These replace the sets you checked off today.' : ''}`), 'Volume PRs')}<div class="foot"><button data-act="again">Save and add more</button><button class="main" data-act="ok">Save</button></div>`, { p: upd, ok: () => put(false), again: () => put(true) });
    upd();
  }

  // ---------- Week
  function vWeek(S = live()) {
    const now = C.weekOf(today(), S.settings.weekStart), k = week || now, ps = C.planWeek(S, today(), k), open = ps.filter(p => p.left > 0), done = ps.filter(p => !p.left);
    let h = `<div class="head"><h1>${k === now ? 'This week' : 'Week of ' + date(k)}</h1><div class="row"><button class="ico" data-act="week" data-v="-1" aria-label="Week before">‹</button><button class="ico" data-act="week" data-v="1" aria-label="Week after" ${k >= now ? 'disabled' : ''}>›</button></div></div>`;
    if (!S.plan.some(p => !p.end || p.end > k)) return h + `<div class="card"><h3>No weekly plan yet</h3><p class="soft">Paste a list such as “Bench press 4x8”, “Calves: 12 sets” or “Stretching 2x/week”. What you don't finish rolls into next week.</p><button class="main" data-act="paste">Paste exercise list</button> <button data-act="addItem">Add one item</button></div>`;
    if (!ps.length) return h + '<p class="soft">Your plan started after this week.</p>';
    const over = C.sum(ps.map(p => p.carry));
    h += `<p class="soft">${done.length} of ${pl(ps.length, 'item')} finished${k === now ? `, ${pl(C.daysBetween(today(), C.nextWeek(k)), 'day')} left` : ''}</p><p class="small"><span class="key"></span>Done &nbsp; ${over ? '<span class="key c"></span>Carried over &nbsp; ' : ''}<span class="key e"></span>To do</p>`;
    const boxed = p => k === now && p.due <= 12 && (p.item.kind === 'tick' || (p.item.kind === 'exercise' && p.item.unit === 'sets'));
    const row = p => `<div class="item ${p.left ? '' : 'done'}"${k === now ? ` data-swipe="plan" data-id="${p.item.id}"` : ''}><div class="row between"><button class="link grow" data-act="item" data-id="${p.item.id}"><h3>${esc(p.item.name)}</h3><span class="soft small" style="font-weight:400">${amount(p)}</span></button>${k === now ? `<button class="ico${p.item.kind === 'muscle' ? '' : ' tickoff'}" data-act="tick" data-id="${p.item.id}" aria-label="${p.item.kind === 'exercise' ? 'Check off' : 'Add one to'} ${esc(p.item.name)}">${p.item.kind === 'muscle' ? '+' : '✓'}</button>` : ''}</div>${boxed(p) ? boxes('weekBox', `data-id="${p.item.id}"`, Math.ceil(p.due), Math.floor(p.done), p.item.name, p.carry) : plates(p)}</div>`;
    if (open.length) h += `<div class="list">${open.map(row).join('')}</div>`;
    if (done.length) h += `<h2>Finished</h2><div class="list">${done.map(row).join('')}</div>`;
    if (k === now) h += `<div class="row wrap"><button data-act="paste">Paste a list</button><button data-act="addItem">Add one item</button><button data-act="copyPlan">Copy plan as text</button></div>${more('week', note(`✓ checks off today's sets of an exercise, and they count toward its muscles too. Use + on a muscle for work you didn't check off. Up to ${S.settings.carryCap}% of a target can carry over; change that under Data.`), 'How this works')}`;
    return h;
  }
  function editItem(id) {
    const p = S.plan.find(x => x.id === id), wk = C.weekOf(today(), S.settings.weekStart), ticks = S.ticks.filter(t => t.item === id && t.date >= wk).length;
    open(`<h2>${esc(p.name)}</h2><div class="two"><label><span>${p.unit === 'sets' ? 'Sets' : 'Times'} per week</span><input id="n" inputmode="none" data-num="numeric" value="${C.targetAt(p, wk)}"></label>${p.kind === 'exercise' ? `<label><span>Reps, for example 8-12</span><input id="reps" value="${esc(p.reps)}"></label>` : ''}</div><p class="soft small">A new number applies from this week on.</p>${ticks ? `<button data-act="untick">Undo one manual mark (${ticks} this week)</button>` : ''}<p><button class="plain danger" data-act="remove">Remove from plan</button></p><div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="ok">Save</button></div>`, {
      ok() { const n = Math.round(C.num($('#n').value)); if (!(n > 0)) return need($('#n'), 'Enter a number above 0'); undoable(() => { setTarget(p, n); if ($('#reps')) p.reps = $('#reps').value.trim(); save(); close(); draw(); return `${p.name} saved`; }); },
      untick() { let i = S.ticks.length - 1; while (i >= 0 && !(S.ticks[i].item === id && S.ticks[i].date >= wk)) i--; if (i >= 0) S.ticks.splice(i, 1); save(); close(); draw(); },
      remove() { undoable(() => { endItem(p); save(); close(); draw(); return `${p.name} removed. Past weeks keep it`; }); },
    });
  }
  function setTarget(p, n) { const wk = C.weekOf(today(), S.settings.weekStart), has = p.targets.some(t => t.from < wk); if (has) p.targets = p.targets.filter(t => t.from < wk).concat({ from: wk, n }); else p.targets = [{ from: p.targets[0].from, n }]; }
  function endItem(p) { const wk = C.weekOf(today(), S.settings.weekStart); if (p.targets.every(t => t.from >= wk)) { S.plan = S.plan.filter(x => x !== p); S.ticks = S.ticks.filter(t => t.item !== p.id); } else p.end = wk; }

  // ---------- pasting a list
  function pasteSheet(dest = 'plan') {
    open(`<h2>Paste your exercises</h2><p class="soft">One per line, or separated by commas. Add sets if you know them.</p><textarea id="text" aria-label="Your exercises, one per line" placeholder="Bench press 4x8-12&#10;Pull ups 3 sets&#10;Calves: 12 sets&#10;Deadlift once a week&#10;Stretching 2x/week"></textarea>${navigator.clipboard && navigator.clipboard.readText ? '<button data-act="clip">Paste from clipboard</button>' : ''}<div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="read">Read list</button></div>`, {
      async clip() { try { $('#text').value = await navigator.clipboard.readText(); } catch (e) { toast('Clipboard access was blocked. Press and hold in the box to paste.'); } },
      read() { const r = C.readList($('#text').value, S); if (!r.items.length) return need($('#text'), 'No exercises found in that text'); previewList(r, dest, $('#text').value); },
    });
  }
  function previewList(r, dest, text) {
    const guessed = r.items.filter(i => i.guessed && i.kind !== 'tick').length;
    const row = (it, i) => `<div><div class="row"><div class="grow"><h3>${esc(it.name)}</h3><span class="soft small">${it.kind === 'muscle' ? 'Muscle group' : it.kind === 'tick' ? 'Checklist item' : it.isNew ? 'New exercise' : 'Exercise'}${C.norm(it.typed) !== C.norm(it.name) ? `, from “${esc(it.typed)}”` : ''}</span></div><button class="ico" data-act="drop" data-i="${i}" aria-label="Leave out ${esc(it.name)}">×</button></div><div class="row" style="margin-top:6px"><input style="width:64px" inputmode="none" data-num="numeric" aria-label="Amount for ${esc(it.name)}" data-in="amt" data-i="${i}" value="${it.n}"><select aria-label="Count ${esc(it.name)} by" data-in="how" data-i="${i}">${it.kind !== 'tick' ? `<option value="sets"${it.unit === 'sets' ? ' selected' : ''}>sets a week</option><option value="days"${it.unit === 'days' ? ' selected' : ''}>days a week</option>` : ''}<option value="tick"${it.kind === 'tick' ? ' selected' : ''}>times, ticked by hand</option></select>${it.kind === 'exercise' ? `<button data-act="change" data-i="${i}">Change</button>` : it.kind === 'tick' ? `<button data-act="change" data-i="${i}">Match</button>` : ''}</div></div>`;
    const paint = () => open(`<h2>${pl(r.items.length, 'item')} found</h2>${guessed ? `<p>${pl(guessed, 'line')} had no set count, so I filled one in. Check the numbers.</p>` : ''}${r.skipped.length ? `<p class="soft small">Read as headings and skipped: ${esc(r.skipped.join(', '))}</p>` : ''}<label><span>Save these as</span><select data-in="dest"><option value="plan"${dest === 'plan' ? ' selected' : ''}>My weekly plan (add or update)</option><option value="replace"${dest === 'replace' ? ' selected' : ''}>My weekly plan (replace it)</option><option value="routine"${dest === 'routine' ? ' selected' : ''}>A template to start workouts from</option><option value="library"${dest === 'library' ? ' selected' : ''}>Exercise names only</option></select></label>${dest === 'routine' ? `<label><span>Template name</span><input id="rname" value="My template"></label>` : ''}<div class="list">${r.items.map(row).join('')}</div><div class="foot"><button data-act="back">Back</button><button class="main" data-act="ok">Save ${pl(r.items.length, 'item')}</button></div>`, {
      back() { pasteSheet(dest); $('#text').value = text; },
      drop(b) { r.items.splice(+b.dataset.i, 1); r.items.length ? keepScroll(paint) : pasteSheet(dest); },
      amt(v, b) { r.items[b.dataset.i].n = Math.max(1, Math.round(C.num(v) || 1)); },
      how(v, b) { const it = r.items[b.dataset.i]; it.unit = v === 'sets' ? 'sets' : 'days'; it.kind = v === 'tick' ? 'tick' : it.muscles.length ? 'muscle' : 'exercise'; keepScroll(paint); },
      dest(v) { dest = v; keepScroll(paint); },
      change(b) { const it = r.items[b.dataset.i]; pickExercise(`Match “${esc(it.typed)}”`, n => { Object.assign(it, { name: n, kind: 'exercise', muscles: [], isNew: false }); setTimeout(paint); }); sheetActs.cancelled = () => setTimeout(paint); },
      ok() { undoable(() => saveList(r.items, dest, $('#rname') && $('#rname').value.trim())); },
    });
    paint();
  }
  function keepScroll(f) { const y = sheet.scrollTop; f(); sheet.scrollTop = y; }
  function saveList(items, dest, rname) {
    for (const it of items) if (it.kind === 'exercise' && !EX.NAMES.includes(it.name) && !S.exercises[it.name]) S.exercises[it.name] = {};
    if (dest === 'routine') { const ex = items.filter(i => i.kind === 'exercise').map(i => ({ name: i.name, sets: i.unit === 'sets' ? Math.min(20, i.n) : 3, reps: i.reps })); if (!ex.length) { toast('A template needs at least one exercise'); return false; } S.routines.push({ id: C.uid(), name: rname || 'My template', ex }); tab = 'log'; sub = 'start'; }
    else if (dest !== 'library') {
      const same = (p, i) => !p.end && C.norm(p.name) === C.norm(i.name) && (p.kind === 'tick') === (i.kind === 'tick');
      if (dest === 'replace') for (const p of [...S.plan]) if (!p.end && !items.some(i => same(p, i))) endItem(p);
      for (const i of items) { const p = S.plan.find(p => same(p, i)); if (p) { setTarget(p, i.n); p.unit = i.unit; p.reps = i.reps || p.reps; } else S.plan.push({ id: C.uid(), name: i.name, kind: i.kind, muscles: i.kind === 'muscle' ? i.muscles : [], unit: i.unit, reps: i.reps, targets: [{ from: today(), n: i.n }], end: null }); }
      tab = 'week'; week = null;
    }
    save(); close(); draw(true); return `Saved ${pl(items.length, 'item')}`;
  }

  // ---------- Stats
  const width = () => Math.max(240, Math.min(720, view.clientWidth || innerWidth) - 32 - 28); // the page can load before it has a size
  function vStats(S = live()) {
    if (!S.workouts.length) return `<h1>Stats</h1><div class="card"><h3>No workouts yet</h3><p class="soft">Import your Strong history to see years of data at once, or log a workout.</p><button class="main" data-act="tab" data-v="data">Import from Strong</button></div>`;
    const now = today(), t = C.statsDay(S, now), first = S.workouts[0].start.slice(0, 10), from = range ? C.dayKey(C.addDays(C.parseDay(t), 1 - range)) : first, w = width();
    const inR = S.workouts.filter(x => x.start.slice(0, 10) >= from && x.start.slice(0, 10) <= t), recs = C.records(S), rr = recs.filter(r => r.date >= from);
    const wks = C.weekKeys(S, from < first ? first : from, t), wd = C.weeklySets(S, wks), tot = { sets: C.sum(inR.map(x => C.sum(x.ex.map(e => C.hardSets(e.name, e.sets, S.exercises))))), vol: C.sum(inR.map(x => C.sum(x.ex.map(e => C.volumeOf(e.sets))))) };
    const mins = inR.filter(x => x.min && x.min <= 300).map(x => x.min);
    const checks = C.checkData(S); let streak = 0; { const has = new Set(S.workouts.map(x => C.weekOf(x.start, S.settings.weekStart))); let k = C.weekOf(now, S.settings.weekStart); if (!has.has(k)) k = C.dayKey(C.addDays(C.parseDay(k), -7)); while (has.has(k)) { streak++; k = C.dayKey(C.addDays(C.parseDay(k), -7)); } }
    let h = `<div class="head"><h1>Stats</h1></div>${t !== now ? stale(t) : ''}${checks[0] && checks[0].type === 'copies' ? copiesCard(checks[0].n) : checks.length ? `<button class="plain" style="margin-bottom:8px" data-act="check">Check your data</button>` : ''}${segs([[28, '4 wk'], [84, '12 wk'], [182, '6 mo'], [365, '1 yr'], [0, 'All']], range, 'range')}
      <div class="card nums four">${tiles([[inR.length, 'workouts'], [n1(inR.length / Math.max(1, (C.daysBetween(from < first ? first : from, t) + 1) / 7)), 'a week'], [rr.length, 'PRs'], [streak, 'wk streak']])}</div>${segs([['strength', 'Strength'], ['progress', 'Progress'], ['training', 'Training']], stat, 'stat')}`;

    if (stat === 'strength') {
    // Total strength
    const bal = C.balance(S, t), T = bal.total, sx = S.settings.reference, bwt = S.settings.bodyweight;
    const who = `the median ${sx === 'men' ? 'man' : 'woman'}${peers()} who logs workouts`;
    h += `<h2>Total strength</h2><div class="card">`;
    if (sx === 'both') h += '<p>Choose whose medians to compare with to get your score. Averaging the two would be misleading.</p>';
    else if (T.score) {
      const hist = C.strengthHistory(S, t), ago = hist.find(p => p.date >= C.dayKey(C.addDays(C.parseDay(t), -366))), pts = range ? hist.slice(-(range > 182 ? 25 : 13)) : hist;
      h += `<p class="total"><b>${Math.round(T.score)}</b><span>${hist.length > 12 && ago ? `${whole(T.score / ago.score - 1)} in a year` : 'median is 100'}</span></p>
        ${hist.length > 1 ? `<div class="chart">${Charts.line(pts.map(p => ({ t: Math.round(C.parseDay(p.date) / 864e5), y: p.score, label: date(p.date), tip: `${date(p.date)}\nTotal strength ${Math.round(p.score)}` })), w, 'Total strength over time')}</div>` : ''}
        ${T.big3 ? `<div class="nums four" style="margin-top:14px">${tiles([[Math.round(est1(T.big[0].e1)), 'bench'], [Math.round(est1(T.big[1].e1)), 'squat'], [Math.round(est1(T.big[2].e1)), 'deadlift'], [Math.round(est1(T.big3)), 'total ' + unit()]])}</div>` : ''}
        ${more('total', note(`100 is ${who}.${T.big3 ? ' Bench, squat and deadlift are estimated 1RMs from the last year.' : ''}`) + `<table class="data"><tr><th>Movement</th><th>Best of the last year</th><th class="n">Score</th></tr>${T.patterns.map(p => `<tr><td>${p.label}</td><td>${p.lifts.map(l => `${esc(l.label)} ${est(l.e1)}${l.modelled ? '\u00a0≈' : ''}${l.pct ? `, beats ${l.pct}%` : ''}`).join('<br>')}</td><td class="n">${Math.round(p.score)}</td></tr>`).join('')}</table>${T.missing.length ? note(`Not counted, because there is no recent lift for: ${T.missing.join(', ').toLowerCase()}.`) : ''}`)}`;
    } else h += `<p class="soft">Needs a compared lift in at least three of these in the last year: ${'horizontal press, overhead press, pull, squat, hinge'}. You have ${bal.have}.</p>`;
    const ask = sx === 'both' || !bwt; h += `${ask ? '' : `<details class="more" data-keep="who"${opened.has('who') ? ' open' : ''}><summary>Weight, age and comparison</summary>`}<div class="two who"><label><span>Compare with</span><select data-set="reference">${[['both', 'Choose'], ['men', "Men's medians"], ['women', "Women's medians"]].map(([v, x]) => `<option value="${v}"${sx === v ? ' selected' : ''}>${x}</option>`).join('')}</select></label><label><span>Bodyweight, ${unit()}</span><input inputmode="none" data-num="decimal" data-set="bodyweight" value="${bwt ? C.fromKg(bwt, unit()) : ''}"></label><label><span>Age</span><input inputmode="none" data-num="numeric" data-set="age" value="${S.settings.age || ''}"></label></div>${!bwt ? note('Add your bodyweight for a score matched to your size.') : ''}${ask ? '' : '</details>'}</div>`;

    if (T.score && sx !== 'both') h += bellCard(S, bal, C.bodyStrength(S, t, bodyDays), w);
    if (T.score) h += bodyCard(S, C.bodyStrength(S, t, bodyDays), w);
    // Strength balance
    if (bal.lifts.length) h += `<h2>Strength balance</h2><div class="card chart">${Charts.diverging(bal.lifts.map(l => ({ label: l.label + (l.modelled ? ' ≈' : ''), value: l.dev, tip: `${l.name}\n${est(l.e1)} on ${date(l.date)}\n${est(l.expected)} would match the rest\nBest ever ${est(l.peak)}` })), w, 'Strength balance by lift')}${more('balance', note("Each lift's best of the last year against your overall strength. ≈ marks a rougher comparison, and machines are the roughest.") + table(['Lift', 'Date', '1RM', 'To match', 'Best ever'], bal.lifts.map(l => [l.label, date(l.date), est(l.e1), est(l.expected), est(l.peak)])))}</div>`;

    // Muscles
    const rep = C.muscleReport(S, t, now), rated = rep.filter(r => r.dev != null).sort((a, b) => a.old - b.old), not = rep.filter(r => r.dev == null);
    h += `<h2>Where to work</h2>${rated.length ? `<div class="list">${rated.map(r => fold('m:' + r.muscle, `<span class="row between"><span>${cap(r.muscle)}</span><span class="tag ${r.status}">${STATUS[r.status]}</span></span>${ideaNames(r)}`, muscleWhy(r) + ideaList(r))).join('')}</div>` : ''}${not.length ? `<details class="card" data-keep="unrated"${opened.has('unrated') ? ' open' : ''}><summary>${pl(not.length, 'muscle')} not rated</summary><p class="soft small">These need a weighted set of an exercise with a standard, such as a calf raise, shrug, crunch machine or curl. Checked-off sets have no weight.</p>${not.map(r => `<p class="row between" style="margin:0 0 6px"><span>${cap(r.muscle)}</span><span class="soft small">${setsWhy(r)}</span></p>`).join('')}</details>` : ''}`;

    }
    if (stat === 'training') {
    h += `<div class="card nums thirds">${tiles([[Charts.compact(tot.sets), 'sets'], [big(tot.vol), `${unit()} lifted`], [mins.length ? Math.round(C.median(mins)) : '–', 'min, typical']])}</div>` + pieCard(S, from, t);
    // Weekly sets per muscle
    const hw = wks.slice(-(w < 500 ? 12 : 20)), lv = v => v <= 0 ? 0 : v < 4 ? 1 : v < 8 ? 2 : v < 12 ? 3 : v < 18 ? 4 : 5;
    h += `<h2>Sets per muscle each week</h2><p class="soft small">${[['0', 0], ['under 4', 1], ['4–8', 2], ['8–12', 3], ['12–18', 4], ['18+', 5]].map(([a, q]) => `<span class="key" style="background:var(--q${q})"></span>${a}`).join(' &nbsp;')}</p><div class="card chart">${Charts.heat(EX.MUSCLES.map(m => ({ label: cap(m), cells: hw.map(k => ({ level: lv(wd[k].muscles[m] || 0), tip: `${cap(m)}, week of ${date(k)}\n${pl(wd[k].muscles[m] || 0, 'set')}` })) })), hw.map(k => date(k)), w, 'Weekly sets per muscle')}${more('heat', table(['Muscle', ...hw.map(k => date(k))], EX.MUSCLES.map(m => [cap(m), ...hw.map(k => n1(wd[k].muscles[m] || 0))])), 'Table')}</div>`;

    // Weekly load, grouped by month when there are too many weeks to draw
    let bins = wks.map(k => ({ label: date(k), name: `Week of ${date(k)}${k === C.weekOf(now, S.settings.weekStart) ? ', so far' : ''}`, sets: wd[k].sets, vol: wd[k].vol, days: wd[k].days }));
    const monthly = wks.length > 60; if (monthly) { const m = {}; for (const x of S.workouts) { const d = x.start.slice(0, 10); if (d < from || d > t) continue; const k = d.slice(0, 7), o = m[k] = m[k] || { sets: 0, vol: 0, days: 0 }; o.days++; for (const e of x.ex) { o.sets += C.hardSets(e.name, e.sets, S.exercises); o.vol += C.volumeOf(e.sets); } } bins = []; for (let d = C.parseDay(from < first ? first : from), k; (k = C.dayKey(new Date(d.getFullYear(), d.getMonth(), 1)).slice(0, 7)) <= t.slice(0, 7); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) { const l = date(k + '-01', { month: 'short', year: '2-digit' }); bins.push({ label: l, name: l, ...(m[k] || { sets: 0, vol: 0, days: 0 }) }); } }
    const per = monthly ? 'month' : 'week', btip = b => `${b.name}\n${pl(b.sets, 'set')} in ${pl(b.days, 'workout')}\n${big(b.vol)} ${unit()}`;
    h += `<h2>Working sets per ${per}</h2><div class="card chart">${Charts.columns(bins.map(b => ({ label: b.label, value: b.sets, tip: btip(b) })), w, `Working sets per ${per}`)}</div><h2>Weight lifted per ${per}, ${unit()}</h2><div class="card chart">${Charts.columns(bins.map(b => ({ label: b.label, value: unit() === 'lb' ? b.vol / C.LB : b.vol, tip: btip(b) })), w, `Weight lifted per ${per}`)}${more('load', note("Weight counts only sets with weights typed in, not checked-off ones.") + table([cap(per), 'Workouts', 'Sets', unit()], [...bins].reverse().map(b => [b.name, b.days, b.sets, big(b.vol)])))}</div>`;

    // Rep ranges
    const rb = [['1–3', 1, 3], ['4–6', 4, 6], ['7–10', 7, 10], ['11–15', 11, 15], ['16+', 16, 999]].map(([label, a, b]) => ({ label, n: C.sum(inR.map(x => C.sum(x.ex.map(e => e.sets.filter(s => C.isWork(s) && s.r >= a && s.r <= b).length)))) })), all = C.sum(rb.map(b => b.n)) || 1;
    h += `<h2>Rep ranges</h2><div class="card chart">${Charts.columns(rb.map(b => ({ label: b.label, value: b.n, tip: `${b.label} reps\n${pl(b.n, 'set')}, ${Math.round(100 * b.n / all)}%` })), w, 'Sets by rep range')}${more('reps', table(['Reps', 'Sets', 'Share'], rb.map(b => [b.label, b.n, Math.round(100 * b.n / all) + '%'])), 'Table')}</div>`;

    // Calendar
    const cw = Math.min(w < 500 ? 20 : 34, 53), cs = Array.from({ length: cw }, (_, i) => C.dayKey(C.addDays(C.parseDay(C.weekOf(t, S.settings.weekStart)), -7 * (cw - 1 - i)))), byDay = {};
    for (const x of S.workouts) { const d = x.start.slice(0, 10); byDay[d] = (byDay[d] || 0) + C.sum(x.ex.map(e => C.hardSets(e.name, e.sets, S.exercises))); }
    h += `<h2>Training days</h2><p class="soft small">${[['rest', 0], ['1–7 sets', 2], ['8–14', 3], ['15–21', 4], ['22+', 5]].map(([a, q]) => `<span class="key" style="background:var(--q${q})"></span>${a}`).join(' &nbsp;')}</p><div class="card chart">${Charts.heat(Array.from({ length: 7 }, (_, d) => ({ label: C.addDays(C.parseDay(cs[0]), d).toLocaleDateString(undefined, { weekday: 'short' }), cells: cs.map(k => { const x = C.dayKey(C.addDays(C.parseDay(k), d)), n = byDay[x]; return x > t ? null : { level: n == null ? 0 : n < 8 ? 2 : n < 15 ? 3 : n < 22 ? 4 : 5, tip: `${date(x)}\n${n == null ? 'Rest' : n ? pl(n, 'set') : 'Trained, no sets logged'}` }; }) })), cs.map(k => date(k)), w, 'Training days', 44)}</div>`;

    }
    if (stat === 'progress') {
    const pls = C.plateaus(S, t), recent = [...rr].reverse(), rec = r => `<button class="link" data-act="see" data-v="${esc(r.name)}"><span class="row between"><span>${esc(r.name)}<span class="soft small" style="display:block;font-weight:400">${date(r.date)}</span></span><b class="big">${esc(setText(r.set))}</b></span></button>`;
    h += prCard(S, first, from, t, w) + `<h2>Latest PRs</h2>${rr.length ? `<div class="list">${recent.slice(0, 5).map(rec).join('')}</div>${recent.length > 5 ? more('records', `<div class="list">${recent.slice(5, 30).map(rec).join('')}</div>`, 'More PRs') : ''}` : '<p class="soft">None in this period.</p>'}`;
    if (pls.length) h += more('stalled', note('Four or more sessions in six weeks without beating the earlier best.') + `<div class="list">${pls.slice(0, 12).map(p => `<button class="link" data-act="see" data-v="${esc(p.name)}">${esc(p.name)}<span class="soft small" style="display:block;font-weight:400">${est(p.now)} now, best ${est(p.best)} on ${date(p.since)}</span></button>`).join('')}</div>`, pl(pls.length, 'stalled lift'));
    h += weightCard(S, w);
    // One exercise
    const used = C.useCounts(S), names = Object.keys(used).filter(n => used[n]).sort((a, b) => used[b] - used[a]); if (!names.includes(picked)) picked = names[0];
    h += `<h2 id="one">One exercise</h2><select aria-label="Exercise" data-in="picked" style="background:var(--card)">${names.map(n => `<option${n === picked ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${oneExercise(picked, from, w)}`;

    // Plateaus and records
    }
    return h + method();
  }
  const rate = t => `${t.slope > 0 ? '+' : t.slope < 0 ? '−' : ''}${Math.abs(t.slope).toFixed(1)} ± ${t.se.toFixed(1)}% a month`;
  const about = t => t.dir === 'flat' ? 'no clear change' : t.dir === 'up' ? 'improving' : 'declining';
  const peers = () => { const { bodyweight: b, age: a } = S.settings; return b && a ? ' your weight and age' : b ? ' your weight' : a ? ' your age' : ''; };
  // ---------- the bell curve
  function bellCard(S, bal, body, w) {
    const T = bal.total, lifts = T.lifts.filter(l => C.liftCurve(S, l)), gs = body.groups.filter(g => g.score), who = S.settings.reference;
    const opts = [['total', 'Total strength'], ...gs.map(g => ['g:' + g.id, g.label]), ...lifts.map(l => ['l:' + l.id, l.label])]; if (!opts.some(o => o[0] === bellOf)) bellOf = 'total';
    const lift = bellOf[0] === 'l' && lifts.find(l => 'l:' + l.id === bellOf), g = gs.find(g => 'g:' + g.id === bellOf), score = g ? g.score : T.score, c = lift ? C.liftCurve(S, lift) : C.scoreCurve(S, score), f = v => lift ? String(Math.round(C.fromKg(v, unit()))) : String(Math.round(v));
    const mine = lift ? est(lift.e1) : String(Math.round(score)), name = opts.find(o => o[0] === bellOf)[1];
    return `<h2>Where you sit</h2><div class="card"><select aria-label="Show on the curve" data-in="bell">${opts.map(([v, n]) => `<option value="${v}"${v === bellOf ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <p style="margin:12px 0 0"><b>${mine}</b> beats about <b>${c.pct}%</b> of ${who === 'men' ? 'men' : 'women'}${peers()} who log workouts.</p>
      <div class="chart">${Charts.bell(c.z, c.marks.map((m, i) => ({ z: m.z, label: f(m.v), sub: ['5%', '20%', '50%', '80%', '95%'][i] })), w, `${name}: ahead of about ${c.pct}%`, `${name}\n${mine}, ahead of about ${c.pct}%`)}</div>
      ${more('bell', note(`${lift ? `Estimated 1RM in ${unit()}, with the share of lifters below each mark.` : 'Score, with the share of lifters below each mark. The width is borrowed from single lifts, so this percentile is an estimate.'} People who log workouts are stronger than the general public.${S.settings.bodyweight ? '' : ' Add your bodyweight above to compare with people your size and to see single lifts.'}`))}</div>`;
  }
  // Who "average" is, with the boxes still missing.
  function avgNote(S) {
    const { reference: sx, bodyweight: b, age: a } = S.settings; if (sx === 'both') return '<p>Choose men\'s or women\'s medians under Total strength first.</p>';
    return `${more('avg', `<p class="soft small">Each muscle against the median ${sx === 'men' ? 'man' : 'woman'}${peers()} who logs workouts${b || a ? ` (${[b ? wt(b) : '', a ? 'age ' + a : ''].filter(Boolean).join(', ')})` : ''}.${a >= 23 && a <= 40 ? ' From 23 to 40, age makes no difference to what\'s expected.' : ''}</p>`, 'Who this compares with')}${b && a ? '' : `<div class="two">${b ? '' : `<label><span>Bodyweight, ${unit()}</span><input inputmode="none" data-num="decimal" data-set="bodyweight"></label>`}${a ? '' : '<label><span>Age</span><input inputmode="none" data-num="numeric" data-set="age"></label>'}</div>`}`;
  }
  // ---------- the body
  function bodyCard(S, B, w) {
    const str = bodyMode !== 'improve', avg = bodyMode === 'average', M = B.muscles, sc = v => Math.round(v), bin = (v, a, b) => v <= -b ? 'n2' : v <= -a ? 'n1' : v < a ? 'z0' : v < b ? 'p1' : 'p2';
    const cls = m => { const x = M[m]; return str ? (x.dev == null ? 'na' : bin(avg ? x.score / 100 - 1 : x.dev, 0.1, 0.2)) : !x.trend ? 'na' : x.trend.dir !== 'flat' ? (x.trend.slope > 0 ? 'p2' : 'n2') : Math.abs(x.trend.slope) < 0.2 ? 'z0' : x.trend.slope > 0 ? 'p1' : 'n1'; };
    const say = m => { const x = M[m]; return avg && x.score ? `Score ${sc(x.score)}, ${sc(x.score) === 100 ? 'level with' : `${Math.abs(sc(x.score) - 100)}% ${x.score > 100 ? 'above' : 'below'}`} average, ahead of about ${C.scoreCurve(S, x.score).pct}%${x.old ? ' (old data)' : ''}` : str ? (x.score ? `Score ${sc(x.score)}, ${whole(x.dev)} against your overall strength${x.old ? ' (old data)' : ''}` : 'Not rated: no weighted lift with a standard in three years') : x.trend ? `${rate(x.trend)}, ${about(x.trend)}` : 'Not enough logged weights in this period'; };
    const info = m => ({ cls: avg && S.settings.reference === 'both' ? 'na' : cls(m), tip: `${cap(m)}\n${say(m)}` }), x = muscle && M[muscle];
    const key = avg ? [['n2', '20%+ below'], ['n1', '10–20% below'], ['z0', 'About average'], ['p1', '10–20% above'], ['p2', '20%+ above'], ['na', 'Not rated']] : str ? [['n2', '20%+ weaker'], ['n1', '10–20% weaker'], ['z0', 'In line'], ['p1', '10–20% stronger'], ['p2', '20%+ stronger'], ['na', 'Not rated']] : [['p2', 'Clear gain'], ['n2', 'Clear loss'], ['p1', 'Up, may be noise'], ['n1', 'Down, may be noise'], ['z0', 'Flat'], ['na', 'Too little data']];
    let h = `<h2>Your body</h2>${segs([['strength', 'Vs yourself'], ['average', 'Vs average'], ['improve', 'Improvement']], bodyMode, 'bodyMode')}<div class="card">${avg ? avgNote(S) : str ? '' : `${segs([[182, '6 mo'], [365, '1 yr'], [100000, 'All']], bodyDays, 'bodyDays')}`}
      ${Body(info, muscle)}<p class="small keys">${key.map(([c, t]) => `<span><i class="sw ${c}"></i>${t}</span>`).join('')}</p>`;
    h += x ? `<div class="picked"><h3>${cap(muscle)}</h3><p class="small" style="margin:0">${say(muscle)}</p>${more('picked', `<p class="small" style="margin:0">${str ? (x.lifts.length ? `From ${x.lifts.map(l => liftText(l, ` (${sc(l.score)})`)).join(', ')}.${roughWhy(x)}` : '') : x.from.length ? `From ${[...x.from].sort((a, b) => b.n - a.n).slice(0, 5).map(t => `${esc(t.name)} ${t.slope > 0 ? '+' : t.slope < 0 ? '−' : ''}${Math.abs(t.slope).toFixed(1)}%`).join(', ')}${x.from.length > 5 ? ` and ${x.from.length - 5} more` : ''}.` : ''}</p>`, 'Lifts behind this')}</div>` : '<p class="soft small" style="margin:0">Tap a muscle.</p>';
    h += more('muscles', note(str ? (avg ? '100 is average.' : 'Colors compare each muscle with your own overall strength.') : "A change is clear when it's more than twice its error.") + table(['Muscle', 'Score', 'Against overall', 'Change a month'], EX.MUSCLES.map(m => [cap(m), M[m].score ? sc(M[m].score) : '–', M[m].dev == null ? '–' : whole(M[m].dev), M[m].trend ? rate(M[m].trend).replace(' a month', '') : '–']))) + '</div>';
    const G = B.groups, over = B.total;
    h += `<h2>Strength by body part</h2><div class="card chart">${Charts.bars(G.map(g => ({ label: g.label, value: g.score, note: 'Not rated', tip: g.score ? `${g.label}: ${sc(g.score)}\n${whole(g.dev)} against your overall ${sc(over)}\nFrom ${g.rated.join(', ')}` : `${g.label}\nNo lift with a standard in three years` })), w, 'Strength score by body part', over < 100 ? [{ value: over, label: `You ${sc(over)}`, end: true }, { value: 100, label: 'Median' }] : [{ value: 100, label: 'Median', end: true }, { value: over, label: `You ${sc(over)}` }])}
      ${more('parts', `<table class="data" style="margin-top:12px"><tr><th>Part</th><th class="n">Score</th><th class="n">vs you</th><th class="n">Monthly</th></tr>${G.map(g => `<tr><td>${g.label}</td><td class="n">${g.score ? sc(g.score) : '–'}</td><td class="n">${g.dev == null ? '–' : whole(g.dev)}</td><td class="n">${g.trend ? rate(g.trend).replace(' a month', '') : '–'}</td></tr>`).join('')}</table>
      <p class="soft small" style="margin:10px 0 0">Each score averages the rated muscles in that part, and roughly rated ones count less. “vs you” compares with your overall score. Monthly is the change in 1RM a month over ${bodyDays === 182 ? 'the last 6 months' : bodyDays === 365 ? 'the last year' : 'your whole log'}; pick the period under Improvement.${G.some(g => g.score && g.missing.length) ? ` Not included, because they have no lift with a standard in three years: ${G.filter(g => g.score).flatMap(g => g.missing).join(', ')}.` : ''}</p>`)}</div>`;
    return h;
  }
  // ---------- how often records come
  function prCard(S, first, from, t, w) {
    const all = C.prEvents(S), kinds = [['e1', '1RM'], ['w', 'Weight'], ['vol', 'Volume']], ev = all.filter(e => e.kind === prKind), start = from < first ? first : from, days = C.daysBetween(start, t) + 1, n = C.countIn(ev, start, t);
    const per = (n, d) => `${n1(n * 30 / d)} ± ${n1(Math.sqrt(n) * 30 / d)}`, b1 = C.dayKey(C.addDays(C.parseDay(start), -1)), b0 = C.dayKey(C.addDays(C.parseDay(start), -days)), had = range && b0 >= first, m = had ? C.countIn(ev, b0, b1) : 0, gap = n - m, clear = Math.abs(gap) > 2 * Math.sqrt(n + m);
    const pts = C.prRate(ev, first, start, t, prWin), what = { e1: 'a best estimated 1RM', w: 'a heaviest set', vol: 'the most weight × reps in one session' }[prKind];
    return `<h2>PR rate</h2>${segs(kinds, prKind, 'prKind')}<div class="card"><p class="total"><b>${n1(n * 30 / days)}</b><span>PRs a month${had ? `<br><b class="word ${clear ? gap > 0 ? 'up' : 'down' : ''}">${clear ? gap > 0 ? 'Faster than before' : 'Slower than before' : 'About the same as before'}</b>` : ''}</span></p>
      ${pts.length > 1 ? `<div class="chart">${Charts.line(pts.map(p => ({ t: Math.round(C.parseDay(p.date) / 864e5), y: p.rate, label: date(p.date), tip: `${date(p.date)}\n${n1(p.rate)} a month\n${pl(p.n, 'PR')} in the ${prWin === 182 ? '6 months' : prWin / 7 + ' weeks'} before` })), w, 'PRs a month, running rate')}</div>` : '<p class="soft">Your log is shorter than this window. Pick a shorter one.</p>'}
      ${more('rate', `<p>${n} in ${pl(days, 'day')}.</p>${had ? `<p>${clear ? (gap > 0 ? '<b class="up">Faster</b> than' : '<b class="down">Slower</b> than') : 'No clear difference from'} the ${pl(days, 'day')} before: ${per(n, days)} now, ${per(m, days)} then.</p>` : ''}
      <label><span>Running rate over the last</span><select data-in="prWin">${[[28, '4 weeks'], [56, '8 weeks'], [84, '12 weeks'], [182, '6 months']].map(([v, x]) => `<option value="${v}"${v === prWin ? ' selected' : ''}>${x}</option>`).join('')}</select></label><p class="soft small" style="margin:10px 0 0">A PR here is ${what} for an exercise, counted from its fourth session. The rate also falls when you train less, log fewer weights, or have trained an exercise for years.</p>${pts.length > 1 ? table(['Date', 'A month', 'In window'], [...pts].reverse().filter((_, i) => i % Math.ceil(pts.length / 12) === 0).map(p => [date(p.date), n1(p.rate), p.n])) : ''}`)}</div>`;
  }
  // ---------- bodyweight
  function weightCard(S, w) {
    const all = C.dailyBody(S), now = today(); if (!all.length) return `<h2>Bodyweight</h2><div class="card"><p class="soft" style="margin:0">Import your scale readings or add a weigh-in under Data to see your weight over time.</p></div>`;
    const kinds = [['kg', 'Weight'], ...(all.some(b => b.fat) ? [['fat', 'Body fat']] : []), ...(all.some(b => b.mus) ? [['mus', 'Muscle']] : [])], k = kinds.some(x => x[0] === bodyOf) ? bodyOf : 'kg', from = range ? C.dayKey(C.addDays(C.parseDay(now), 1 - range)) : '0000';
    const val = b => k === 'fat' ? b.fat : C.fromKg(b[k], unit()), u = k === 'fat' ? '%' : ' ' + unit(), f = v => v.toFixed(1) + u, pts = all.filter(b => b.date >= from && b[k]).map(b => ({ date: b.date, e1: val(b) })), last = all.filter(b => b[k]).pop();
    const tr = pts.length > 3 ? C.trendOf(pts) : null, m = C.mean(pts.map(p => p.e1)), sl = tr && tr.slope * m / 100, se = tr && tr.se * m / 100, big3 = C.totalStrength(S, C.statsDay(S, now)).big3, day = p => Math.round(C.parseDay(p.date) / 864e5);
    return `<h2>Bodyweight</h2>${segs(kinds, k, 'bodyOf')}<div class="card"><p class="total"><b>${val(last).toFixed(1)}</b><span>${k === 'fat' ? '% body fat' : unit() + (k === 'mus' ? ' of skeletal muscle' : '')}${tr && tr.dir !== 'flat' ? `<br>${sl > 0 ? '+' : '−'}${Math.abs(sl).toFixed(1)}${u} a month` : ''}</span></p>
      ${pts.length > 1 ? `<div class="chart">${Charts.line(pts.map(p => ({ t: day(p), y: p.e1, label: date(p.date), tip: `${date(p.date)}\n${f(p.e1)}` })), w, kinds.find(x => x[0] === k)[1] + ' over time')}</div>` : '<p class="soft">Fewer than two weigh-ins in this period. Pick a longer one above.</p>'}
      ${more('weight', `${tr ? `<p style="margin-top:12px">Trend: <b>${sl > 0 ? '+' : sl < 0 ? '−' : ''}${Math.abs(sl).toFixed(2)} ± ${se.toFixed(2)}${u} a month</b>, ${tr.dir === 'flat' ? 'no clear change' : tr.dir === 'up' ? 'rising' : 'falling'} (${pl(pts.length, 'day')} weighed).</p>` : ''}
      ${k === 'kg' && big3 ? `<p>Your bench, squat and deadlift add up to <b>${(big3 / last.kg).toFixed(2)} times</b> your bodyweight.</p>` : ''}
      <p class="soft small" style="margin:10px 0 0">${k === 'kg' ? 'Weight can swing a few pounds within a day with food and water, so weigh in at the same time of day.' : 'Home scales work this out mostly from your weight, height and age. It is an estimate, and it can\'t show whether you gained muscle or fat.'}</p>`)}</div>`;
  }
  // ---------- what you train
  function pieCard(S, from, t) {
    const B = C.bodyShare(S, from, t), G = B.groups, days = range || 0, P = days ? C.bodyShare(S, C.dayKey(C.addDays(C.parseDay(from), -days)), C.dayKey(C.addDays(C.parseDay(from), -1))) : null; if (!B.total) return '<h2>What you train</h2><p class="soft">No sets in this period.</p>';
    const p = v => v > 0 && v < 0.005 ? '<1%' : Math.round(v * 100) + '%', many = G.filter(g => g.muscles.length > 1), sel = many.find(g => g.id === pieOf) || [...many].sort((a, b) => b.sets - a.sets)[0];
    const key = (c, name, share) => `<div class="row between"><span><i class="sw ${c}"></i>${name}</span><span><b>${esc(p(share))}</b></span></div>`;
    return `<h2>What you train</h2><div class="card pies">${Charts.pie(G.map((g, i) => ({ value: g.sets, cls: 'c' + (i + 1), tip: `${g.label}: ${p(g.share)}\n${pl(g.sets, 'set')} on ${pl(g.days, 'day')}` })), 170, 'Share of sets by body part')}<div class="keylist">${G.map((g, i) => key('c' + (i + 1), g.label, g.share, g.sets, g.days)).join('')}</div></div>
      <h3 style="margin-top:20px">Within one part</h3>${segs(many.map(g => [g.id, g.label]), sel.id, 'pieOf')}<div class="card pies">${sel.sets ? Charts.pie(sel.muscles.map((m, i) => ({ value: m.sets, cls: 'k' + (i + 1), tip: `${cap(m.muscle)}: ${p(m.share)}\n${pl(m.sets, 'set')}` })), 170, `Share of ${sel.label} sets by muscle`) : ''}<div class="keylist">${sel.muscles.map((m, i) => key('k' + (i + 1), cap(m.muscle), m.share, m.sets, m.days)).join('')}</div></div>
      ${more('pies', note('Share of your sets. A helping muscle counts half.') + table(['Part', 'Sets', 'Days', ...(P && P.total ? ['Share', 'Before'] : [])], G.flatMap((g, i) => [[g.label, n1(g.sets), g.days, ...(P && P.total ? [p(g.share), p(P.groups[i].share)] : [])], ...(g.muscles.length > 1 ? g.muscles.map(m => ['\u2003' + cap(m.muscle), n1(m.sets), m.days, ...(P && P.total ? ['', ''] : [])]) : [])])))}`;
  }
  function oneExercise(name, from, w) {
    const today = () => C.statsDay(S, C.dayKey(new Date()));
    const h = C.historyOf(S, name), inR = h.filter(p => p.date >= from && p.date <= today()), e1 = inR.filter(p => p.e1), m = C.musclesOf(name, S.exercises);
    const tr = C.trendOf(C.recent(h, today(), 56)), conv = v => unit() === 'lb' ? v / C.LB : v, top = h.filter(p => p.e1).sort((a, b) => b.e1 - a.e1)[0], day = p => Math.round(C.parseDay(p.date) / 864e5);
    const B = C.bests(S, name), kind = !/assist/i.test(name) && B.w; let o = `<div class="card">${B.reps ? `<div class="nums thirds" style="margin-bottom:14px">${tiles([...(kind ? [[esc(setText(B.w.s)), 'heaviest set']] : [[B.reps.v, 'most reps']]), ...(B.e1 ? [[Math.round(est1(B.e1.v)), `best 1RM, ${unit()}`]] : []), ...(kind && B.vol ? [[big(B.vol.v), `best volume, ${unit()}`]] : [])])}</div>` : ''}`;
    if (m.cardio) {
      const b = C.cardioBests(S, name), byD = inR.filter(p => p.sets.some(s => s.dist)).length > 1, val = p => C.sum(p.sets.map(s => (byD ? s.dist : s.sec) || 0)) / (byD ? DU().k : 60), pts = inR.filter(p => val(p) > 0);
      o = `<div class="card"><div class="nums thirds" style="margin-bottom:14px">${tiles([[b.dist ? dist2(b.dist.v) : '–', `farthest, ${DU().u}`], [b.sec ? clock(b.sec.v) : '–', 'longest'], [b.speed ? n1(b.speed.v * 3600 / DU().k) : '–', `fastest, ${DU().v}`]])}</div>`;
      o += pts.length > 1 ? `<h3>${byD ? `Distance per session, ${DU().u}` : 'Minutes per session'}</h3><div class="chart">${Charts.line(pts.map(p => ({ t: day(p), y: val(p), label: date(p.date), tip: `${date(p.date)}\n${p.sets.map(setText).join('\n')}` })), w, `${name} per session`)}</div>` : '<p class="soft">Log two sessions with a distance or time to see a chart.</p>';
    } else if (e1.length) {
      const day8 = C.recent(h, today(), 56), fit = tr && day8[0].date >= e1[0].date ? { t0: day(day8[0]), t1: day(day8[day8.length - 1]), y0: conv(tr.line(day8[0].date)), y1: conv(tr.line(day8[day8.length - 1].date)) } : null;
      o += `<h3>Estimated 1RM, ${unit()}</h3><div class="chart">${Charts.line(e1.map(p => ({ t: day(p), y: conv(p.e1), label: date(p.date), tip: `${date(p.date)}\n${est(p.e1)} estimated 1RM\nfrom ${setText(p.best)}` })), w, `Estimated 1RM for ${name}`, fit)}</div>`;
    } else if (inR.length > 1 && inR.some(p => p.reps || p.sec)) {
      const byRep = inR.some(p => p.reps), pts = inR.filter(p => byRep ? p.reps : p.sec);
      o += `<h3>${byRep ? 'Most reps in a set' : 'Longest set, seconds'}</h3><div class="chart">${Charts.line(pts.map(p => ({ t: day(p), y: byRep ? p.reps : p.sec, label: date(p.date), tip: `${date(p.date)}\n${byRep ? pl(p.reps, 'rep') : p.sec + ' s'}` })), w, `Best set for ${name}`)}</div>${/pull|chin|dip/i.test(name) && !S.settings.bodyweight ? '<p class="soft">Set your bodyweight under Data to estimate a 1RM.</p>' : ''}`;
    } else o += `<p class="soft">${h.some(p => p.e1) ? 'Nothing in this period.' : /pull|chin|dip/i.test(name) ? 'Set your bodyweight under Data to estimate a 1RM for this exercise.' : 'No sets of 10 or fewer reps with weight, so there is no 1RM estimate.'}</p>`;
    let d = '';
    if (!m.cardio) d += `<p style="margin-top:12px">${tr ? `8-week trend: <b class="${tr.dir === 'flat' ? '' : tr.dir}">${pct(tr.slope)} ± ${tr.se.toFixed(1)}% a month</b>, ${tr.dir === 'flat' ? 'consistent with no change' : tr.dir === 'up' ? 'improving' : 'declining'} (n = ${tr.n}).` : '<span class="soft">The trend needs four sessions over two weeks, within the last eight.</span>'}</p>`;
    if (top) { const rep = {}; for (const p of h) for (const s of p.sets) if (C.isWork(s) && s.w && s.r <= 15 && (!rep[s.r] || s.w > rep[s.r].w)) rep[s.r] = { w: s.w, d: p.date }; d += `<p>Best estimate: <b>${est(top.e1)}</b> on ${date(top.date)}, from ${esc(setText(top.best))}.</p><details><summary>Best weight at each rep count</summary><table class="data"><tr><th>Reps</th><th class="n">Weight</th><th class="n">Date</th></tr>${Object.keys(rep).map(r => `<tr><td>${r}</td><td class="n">${wt(rep[r].w)}</td><td class="n">${date(rep[r].d)}</td></tr>`).join('')}</table></details>`; }
    d += `<details><summary>All ${pl(h.length, 'session')}</summary><table class="data">${[...h].reverse().slice(0, 200).map(p => `<tr><td>${date(p.date)}</td><td>${esc(p.sets.map(s => (s.tag ? s.tag + ' ' : '') + setText(s)).join(', '))}</td><td class="n">${p.e1 ? est(p.e1) : ''}</td></tr>`).join('')}</table></details>`;
    return o + more('one', d + `<p class="soft small" style="margin:10px 0 0">${m.p.length ? `Trains ${m.p.join(', ')}${m.s.length ? `; partly ${m.s.join(', ')}` : ''}.` : m.cardio ? 'Counted as cardio.' : m.small ? 'Trains smaller muscles that aren\'t tracked separately.' : 'No muscles set, so it is missing from muscle stats.'} <button class="plain" style="min-height:0;padding:0 4px;font-size:15px" data-act="muscles" data-v="${esc(name)}">Change muscles</button></p>`) + '</div>';
  }
  const method = () => `<h2>How these are worked out</h2><details class="card" style="margin-top:10px"><summary>Assumptions and sources</summary>
    <p><b>Estimated 1RM.</b> Epley: weight × (1 + reps / 30), for sets of 1 to 10 reps. Longer sets are left out because the error grows quickly.</p>
    <p><b>Pull-ups and dips</b> add your bodyweight. With weigh-ins, that is your weight on the day, read off a straight line between the two nearest readings; before the first or after the last it is that reading. Without them, your current weight is used for every session.</p>
    <p><b>Weigh-ins.</b> One reading counts per day. If a day has several, the one closest to the days around it is used, which drops misreadings.</p>
    <p><b>Sets per muscle.</b> Primary muscles count 1, secondary muscles 0.5, warm-ups 0. The <a href="https://sportrxiv.org/index.php/server/preprint/view/460" target="_blank" rel="noopener">Pelland et al. meta-regression</a> (a preprint) found this weighting had the strongest support of the three it compared. Which muscles are secondary is my assignment, and you can change it per exercise.</p>
    <p><b>Total strength.</b> Each lift's best of the last 12 months is divided by a reference median, so 100 is the median lifter. Lifts are averaged (geometric mean) within five movements, then the five count equally, so doing many chest exercises doesn't raise the score. The history steps back month by month using only lifts present at both ends of each step. Because it looks back a year, it is slow to show a loss.</p>
    <p><b>References.</b> Barbell lifts use <a href="https://gravitus.com/strength-standards/" target="_blank" rel="noopener">Gravitus strength standards</a> (CC BY, accessed December 26, 2026), measured from people who log workouts there. Following their method, these scores use the Brzycki formula, weight × 36 / (37 − reps), with reps capped at 10 and reps in reserve added from RPE. Lifts marked ≈ use ratios from the <a href="https://fitnessvolt.com/strength-standards/" target="_blank" rel="noopener">FitnessVolt model</a>, (CC BY, accessed December 28, 2026), which is an editorial estimate and not measured data, so they count half.</p>
    <p><b>Machines</b> count a quarter, because 100 on one stack isn't 100 on another. A muscle rated only on machines or old lifts must be 20% off your overall strength, not 10%, to be called weak or strong. If nothing in the last year rates a muscle, its last lifts from up to three years ago are used, dated and labeled “Old data”. The weights and cutoffs are my judgment. None of these lifts change your total strength.</p>
    <p><b>Weight and age.</b> Your weight picks the row of the reference table. Age uses the powerlifting coefficients of Foster (14 to 22) and McCulloch (41 and up), as listed by <a href="https://gitlab.com/openpowerlifting/opl-data/-/blob/main/crates/coefficients/src/mcculloch.rs" target="_blank" rel="noopener">OpenPowerlifting</a>; from 23 to 40 there is no adjustment. They were made for whole competition totals, so using them for single muscles is an approximation, and it assumes the reference lifters are mostly 23 to 40. “Average” means the median. Your current weight and age are applied to past scores too.</p>
    <p><b>Bell curve.</b> Single lifts use the measured 5th, 20th, 50th, 80th and 95th percentiles. No one has measured the spread of this combined score, so it uses the average log-spread of the eight measured lifts. People aren't equally strong at everything, so a combined score really varies less than one lift, and your true percentile is probably further from 50% than shown.</p>
    <p><b>Body parts.</b> A muscle's score averages its compared lifts, and a body part averages its rated muscles, with roughly rated ones counting less. The body-part groupings are mine: traps and lower back count as back.</p>
    <p><b>Improvement.</b> The slope of estimated 1RM for each exercise with four or more sessions over at least six weeks, averaged with weight by number of sessions. It counts as a change only beyond two standard errors. If you only log weights on PR days, it will read high.</p>
    <p><b>PR rate.</b> The ± is √n counting error. PRs also get rarer the longer you train, even while you improve, and day-to-day noise produces a few on its own.</p>
    <p><b>Where to work.</b> A muscle's strength comes from the compared lifts that train it directly. 10% below your overall strength is "needs work" and 10% above is "overly strong". That cut-off is a judgement. Limb length and technique shift these ratios, and light training sets read low, so a heavy set of 3 to 6 is the best way to check a surprising result.</p>
    <p><b>Suggested sessions</b> use your plan first, then weight 75% on strength and 25% on missing sets. That split is a heuristic.</p>
    <p><b>Trend.</b> Ordinary least squares on each session's best 1RM. It counts as rising or falling only when the slope exceeds two standard errors. Sessions are treated as independent, which makes the error a little too small.</p>
    <p><b>Dumbbell weights</b> are counted as entered. If you log one dumbbell, weight lifted counts one, so compare totals only with your own past.</p>
    <p><b>Old logs.</b> If your last workout was three or more weeks ago, everything is measured from that day.</p>
    <p><b>Stats start from what you log.</b> A 1RM from an easy set reads low, so effort and strength can't be fully separated without RPE.</p></details>`;
  function editMuscles(name) {
    const m = C.musclesOf(name, S.exercises);
    open(`<h2>${esc(name)}</h2><div class="list">${EX.MUSCLES.map(k => `<div class="row between"><span>${cap(k)}</span><select style="width:auto" data-m="${k}" aria-label="${cap(k)}"><option value="0">Not trained</option><option value="p"${m.p.includes(k) ? ' selected' : ''}>Primary (1 set)</option><option value="s"${m.s.includes(k) ? ' selected' : ''}>Secondary (½ set)</option></select></div>`).join('')}</div><div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="ok">Save</button></div>`, { ok() { const o = { p: [], s: [] }; sheet.querySelectorAll('[data-m]').forEach(x => { if (x.value !== '0') o[x.value].push(x.dataset.m); }); undoable(() => { S.exercises[name] = o; save(); close(); draw(); return `Muscles saved for ${name}`; }); } });
  }

  // ---------- Data
  function vData() {
    const s = S.settings, sel = (k, opts) => `<select data-set="${k}">${opts.map(([v, t]) => `<option value="${v}"${String(s[k]) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`, inp = (k, v = s[k]) => `<input inputmode="none" data-num="decimal" data-set="${k}" value="${v ?? ''}">`;
    const full = S.workouts.length, imp = `<h2>Import</h2><div class="card"><h3>From Strong</h3><label class="file${full ? '' : ' main'}">Choose Strong CSV<input type="file" data-file="strong" accept=".csv,text/csv,text/plain"></label>${more('hs', note('In Strong, open Settings and export your data, then choose the CSV here. Workouts you already have are skipped.'), 'How')}</div>
      <div class="card"><h3>From a RENPHO scale</h3><label class="file">Choose RENPHO CSV<input type="file" data-file="renpho" accept=".csv,text/csv,text/plain"></label><label><span>Or add today's weight, ${unit()}</span><span class="row"><input id="weigh" inputmode="none" data-num="decimal" aria-label="Today's weight"><button data-act="weigh">Add</button></span></label>${more('hr', note(`Export your data from RENPHO Health as a CSV, then choose it here. Readings you already have are skipped.${S.body.length ? ` You have ${pl(S.body.length, 'weigh-in')}.` : ''}`), 'How')}</div>
      <div class="card"><h3>From a Carryover backup</h3><label class="file">Choose backup file<input type="file" data-file="backup" accept=".json,application/json"></label></div>
      <div class="card"><h3>From a pasted list</h3><button data-act="paste">Paste exercise list</button></div>`, exp = `<h2>Back up and export</h2><div class="card"><p class="soft">Your log is only in this browser, so save a backup now and then.</p><div class="row wrap"><button class="${full ? 'main' : ''}" data-act="backup">Save full backup</button><button data-act="csv">Export workouts as CSV</button><button data-act="copyPlan">Copy plan as text</button></div></div>`;
    return `<h1>Data</h1>${full ? exp + imp : imp + exp}
      <details class="card" data-keep="settings"${opened.has('settings') ? ' open' : ''}><summary>Settings</summary><div class="two"><label><span>Weights in</span>${sel('unit', [['lb', 'Pounds'], ['kg', 'Kilograms']])}</label><label><span>Week starts</span>${sel('weekStart', [[1, 'Monday'], [0, 'Sunday']])}</label><label><span>Most that carries over, % of target</span>${inp('carryCap')}</label><label><span>Rest timer, seconds</span>${inp('rest')}</label><label><span>Sets in a suggested session</span>${inp('sessionSets')}</label><label><span>Weekly sets per muscle, if not in plan</span>${inp('defaultSets')}</label><label><span>Fewest reps to aim for</span>${inp('repLow')}</label><label><span>Most reps to aim for</span>${inp('repHigh')}</label><label><span>Bodyweight, ${s.unit}</span>${inp('bodyweight', s.bodyweight ? C.fromKg(s.bodyweight, s.unit) : '')}</label><label><span>Compare strength with</span>${sel('reference', [['both', 'Men and women, averaged'], ['men', "Men's medians"], ['women', "Women's medians"]])}</label></div></details>
      <button class="plain danger" data-act="wipe">Delete everything</button>`;
  }
  async function importStrong(file) {
    const text = await file.text(); let u = unit(), r = C.readStrong(text, u); if (!r.workouts.length) return toast('No workouts found in that file');
    const paint = () => { const m = C.mergeWorkouts(S.workouts, r.workouts), names = new Set(r.workouts.flatMap(w => w.ex.map(e => e.name))), un = [...names].filter(n => { const x = C.musclesOf(n, S.exercises); return !x.p.length && !x.cardio; }); let top = null; for (const w of r.workouts) for (const e of w.ex) for (const s of e.sets) if (s.w && !/leg press|calf|machine|assist/i.test(e.name) && (!top || s.w > top.s.w)) top = { e, s };
      open(`<h2>Import from Strong</h2><p>${pl(r.workouts.length, 'workout')}, ${pl(r.sets, 'set')}, ${pl(names.size, 'exercise')}, from ${date(r.workouts.map(w => w.start).sort()[0], { year: 'numeric', month: 'short', day: 'numeric' })}.</p>${r.needsUnit ? `<label><span>This file doesn't say its unit. Strong was set to</span><select data-in="u"><option value="lb"${u === 'lb' ? ' selected' : ''}>Pounds</option><option value="kg"${u === 'kg' ? ' selected' : ''}>Kilograms</option></select></label>` : ''}${top ? `<p class="soft">Check: heaviest set is ${esc(top.e.name)}, ${wt(top.s.w)}.</p>` : ''}${m.skipped ? `<p>${pl(m.skipped, 'workout')} already here will be skipped.</p>` : ''}${r.bad ? `<p class="err">${pl(r.bad, 'row')} had no date or exercise and can't be read.</p>` : ''}${un.length ? `<p class="soft">No muscles known for: ${esc(un.join(', '))}. You can set them after importing.</p>` : ''}<div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="ok">Import ${pl(m.added, 'workout')}</button></div>`, { u(v) { u = v; r = C.readStrong(text, u); paint(); }, ok() { undoable(() => { S.workouts = C.mergeWorkouts(S.workouts, r.workouts).workouts; save(); close(); tab = 'log'; sub = C.checkData(S).length ? 'exercises' : 'history'; checkOpen = true; draw(true); return `Imported ${pl(m.added, 'workout')}`; }); } }); };
    paint();
  }
  // Once there are weigh-ins, the current bodyweight is always the latest one.
  function addWeight(kg) { const d = today(); S.body = C.mergeBody(S.body.filter(b => b.t.slice(0, 10) !== d), [{ t: C.stamp(new Date()), kg }]).body; S.settings.bodyweight = C.latestWeight(S); }
  async function importRenpho(file) {
    const r = C.readRenpho(await file.text()); if (!r.body.length) return toast('No weigh-ins found in that file');
    const m = C.mergeBody(S.body, r.body), days = new Set(r.body.map(b => b.t.slice(0, 10))).size, last = r.body[r.body.length - 1];
    open(`<h2>Import from RENPHO</h2><p>${pl(r.body.length, 'weigh-in')} on ${pl(days, 'day')}, from ${date(r.body[0].t, { year: 'numeric', month: 'short', day: 'numeric' })}. The latest is ${wt(last.kg)} on ${date(last.t)}.</p>${m.skipped ? `<p>${pl(m.skipped, 'weigh-in')} already here will be skipped.</p>` : ''}${r.bad ? `<p class="err">${pl(r.bad, 'row')} can't be read.</p>` : ''}<p class="soft">Your latest weight becomes your bodyweight for strength scores, and pull-ups and dips use your weight on the day.</p><div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="ok">Import ${pl(m.added, 'weigh-in')}</button></div>`, {
      ok() { undoable(() => { S.body = m.body; S.settings.bodyweight = C.latestWeight(S); save(); close(); tab = 'stats'; stat = 'progress'; range = 0; draw(true); return `Added ${pl(m.added, 'weigh-in')}`; }); },
    });
  }
  async function importBackup(file) {
    let raw; try { raw = JSON.parse(await file.text()); } catch (e) { throw new Error("This file isn't a Carryover backup."); }
    const inc = C.cleanState(raw), m = C.mergeState(S, inc);
    open(`<h2>Import backup</h2><p>${pl(inc.workouts.length, 'workout')}, ${pl(inc.plan.filter(p => !p.end).length, 'plan item')}, ${pl(inc.routines.length, 'template')}.</p><p><b>Merge</b> adds the ${pl(m.added, 'workout')} you don't have and keeps your settings.<br><b>Replace</b> deletes what's here now and uses the backup instead.</p><div class="foot"><button class="danger" data-act="rep">Replace</button><button class="main" data-act="mer">Merge</button></div><button class="plain wide" data-act="close">Cancel</button>`, {
      mer() { undoable(() => { S = m.state; save(); close(); draw(); return `Added ${pl(m.added, 'workout')}`; }); },
      rep() { confirmSheet('Replace everything?', `The ${pl(S.workouts.length, 'workout')} here now will be deleted. You can undo this for 10 seconds afterwards.`, 'Replace', () => undoable(() => { S = inc; save(); draw(); return 'Backup restored'; })); },
    });
  }
  const setSetting = { unit: v => v, reference: v => v, weekStart: v => +v };
  const LIMITS = { carryCap: [0, 100], rest: [0, 900], sessionSets: [3, 60], defaultSets: [1, 40], repLow: [1, 30], repHigh: [1, 30] };

  // ---------- drawing and events
  const TABS = [['today', 'Today', '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4"/>'], ['log', 'Workout', '<path d="M3 12h18M6 7v10M9 5v14M15 5v14M18 7v10"/>'], ['week', 'Week', '<path d="M4 6l1.5 1.5L8 5M11 6h9M4 12l1.5 1.5L8 11M11 12h9M4 18l1.5 1.5L8 17M11 18h9"/>'], ['stats', 'Stats', '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>'], ['data', 'Data', '<path d="M8 4v13M4 8l4-4 4 4M16 20V7M12 16l4 4 4-4"/>']];
  const FOCUS = 'button, summary, select', idOf = e => e.matches('summary') ? 'keep ' + e.parentNode.dataset.keep : ['act', 'in', 'set', 'v', 'id', 'e', 's'].map(k => e.dataset[k]).join('|');
  function draw(top) {
    const was = document.activeElement, focus = was && view.contains(was) && was.matches(FOCUS) ? idOf(was) : null;
    view.querySelectorAll('details[data-keep]').forEach(d => d.open ? opened.add(d.dataset.keep) : opened.delete(d.dataset.keep));
    view.innerHTML = { today: vToday, log: vLog, week: vWeek, stats: vStats, data: vData }[tab](); if (padFor && !padFor.isConnected) closePad(); tickTimer();
    $('#tabs').innerHTML = TABS.map(([k, t, p]) => `<button data-act="tab" data-v="${k}"${k === tab ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>${t}</button>`).join('');
    const mini = $('#mini'); mini.hidden = !A || (tab === 'log' && sub === 'start'); if (!mini.hidden) mini.innerHTML = `<button data-act="resume"><b>${esc(A.name)}</b><span>${pl(C.sum(A.ex.map(e => e.sets.filter(x => x.done).length)), 'set')} done. Tap to return</span></button>`;
    if (focus != null) ([...view.querySelectorAll(FOCUS)].find(e => idOf(e) === focus) || view).focus({ preventScroll: true });
    if (top) scrollTo(0, 0); hideTip(); if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab);
  }
  const doc = b => A.ex[b.dataset.e];
  const acts = {
    close, undo() { const u = undoTo; if (!u) return; close(); S = u.S; A = u.A; if (!A) stopTimer(); save(); saveA(); draw(); toast('Undone'); }, resume() { tab = 'log'; sub = 'start'; draw(true); }, paste: b => pasteSheet(b.dataset.v), start: () => begin(defaultName(), []), item: b => editItem(b.dataset.id), workout: b => showWorkout(b.dataset.id), muscles: b => editMuscles(b.dataset.v), finish: () => finish(),
    tab(b) { tab = b.dataset.v; week = null; shown = 2; sub = 'start'; draw(true); view.focus({ preventScroll: true }); },
    startSug() { const g = C.suggest(S, today()); if (!g.length) return toast('Nothing is behind. Start an empty workout instead.'); begin(defaultName(), g.map(s => ({ name: s.name, notes: '', sets: newSets(s.sets, { aimW: s.load.w, aimR: s.load.lo === s.load.hi ? String(s.load.lo) : `${s.load.lo}-${s.load.hi}` }) }))); },
    startRoutine(b) { const r = S.routines.find(x => x.id === b.dataset.id); begin(r.name, r.ex.map(e => { const l = C.nextLoad(S, e.name, e.reps, today()); return { name: e.name, notes: '', sets: newSets(e.sets, { aimW: l.w, aimR: e.reps || `${l.lo}-${l.hi}` }) }; })); },
    delRoutine(b) { const r = S.routines.find(x => x.id === b.dataset.id); confirmSheet('Delete this template?', `${r.name}. Workouts you did with it stay.`, 'Delete template', () => undoable(() => { S.routines = S.routines.filter(x => x !== r); save(); draw(); return 'Template deleted'; })); },
    more() { shown += 3; draw(); },
    addEx() { pickExercise('Add exercises', n => { const l = C.nextLoad(S, n, '', today()); A.ex.push({ name: n, notes: '', sets: newSets(C.usualSets(S, n), { aimW: l.w, aimR: `${l.lo}-${l.hi}` }) }); }, true); },
    addSet(b) { const e = doc(b), l = e.sets[e.sets.length - 1]; e.sets.push(l ? { tag: l.tag === 'W' ? '' : l.tag || '', aimW: l.w ?? l.aimW, aimR: l.r ?? l.aimR } : { tag: '' }); saveA(); draw(); }, popSet(b) { doc(b).sets.pop(); saveA(); draw(); }, full(b) { doc(b).full = true; saveA(); draw(); },
    checkEx(b) { const e = doc(b); if (e.sets.length && e.sets.every(s => s.done)) for (const s of e.sets) { s.done = false; delete s.ok; } else C.checkOff(A, e.name, e.sets.filter(s => !s.done).length, true); saveA(); draw(); },
    prs(b) { prView(doc(b).name); },
    tickSet(b) { const s = doc(b).sets[b.dataset.s]; if (s.done) { s.done = false; delete s.ok; } else { s.done = true; if (!s.r && !s.sec && !s.dist) s.ok = true; if (!A.edit && !isCardio(doc(b).name)) startTimer(S.settings.rest); } saveA(); draw(); },
    box(b) { b.getAttribute('aria-pressed') === 'true' ? backOne(b.dataset.v) : oneSet(b.dataset.v, +b.dataset.n); },
    weekBox(b) {
      const p = S.plan.find(x => x.id === b.dataset.id), on = b.getAttribute('aria-pressed') === 'true';
      if (p.kind === 'exercise') return on ? backOne(planName(p)) : oneSet(planName(p), 0);
      if (!on) S.ticks.push({ item: p.id, date: today() }); else { const wk = C.weekOf(today(), S.settings.weekStart), i = S.ticks.findLastIndex(t => t.item === p.id && t.date >= wk); if (i >= 0) S.ticks.splice(i, 1); }
      save(); draw();
    },
    addIdea(b) { undoable(() => { const n = b.dataset.v; S.plan.push({ id: C.uid(), name: n, kind: 'exercise', muscles: [], unit: 'sets', reps: /^\d+-\d+$/.test(b.dataset.id) ? b.dataset.id : '', targets: [{ from: C.weekOf(today(), S.settings.weekStart), n: +b.dataset.n }], end: null }); if (!EX.NAMES.includes(n) && !S.exercises[n]) S.exercises[n] = {}; save(); draw(); return `${n} added to your week`; }); },
    checkMany() { if (A && A.edit) return host(); pickExercise('Check off exercises', n => check(n, null, true), 'Check off', (f, n) => undoable(() => { f(); return `${pl(n, 'exercise')} checked off`; })); }, checkOne: b => check(b.dataset.v, +b.dataset.n), more1: b => check(b.dataset.v, 1, true), less: b => fewer(b.dataset.v), pr() { pickExercise('Which exercise?', prSheet); },
    tag(b) {
      const e = doc(b), i = +b.dataset.s, s = e.sets[i];
      open(`<h2>Set ${i + 1}</h2><div class="list">${[['', 'Normal set'], ['W', 'Warm-up, left out of stats'], ['D', 'Drop set'], ['F', 'Taken to failure']].map(([v, t]) => `<button class="link" data-act="type" data-v="${v}">${t}${(s.tag || '') === v ? ' ✓' : ''}</button>`).join('')}</div><div class="foot"><button data-act="close">Cancel</button><button class="danger" data-act="rmSet">Delete set</button></div>`, {
        type(x) { s.tag = x.dataset.v; saveA(); close(); draw(); }, rmSet() { undoable(() => { e.sets.splice(i, 1); saveA(); close(); draw(); return 'Set deleted'; }); },
      });
    },
    copyPrev(b) { const e = doc(b), s = e.sets[b.dataset.s], p = prevFor(e, +b.dataset.s); if (p) { for (const k of ['w', 'r', 'sec', 'dist', 'inc', 'lvl']) if (p[k] != null) s[k] = p[k]; saveA(); draw(); } },
    sub(b) { sub = b.dataset.v; shown = 2; checkOpen = false; draw(true); }, exercise: b => exerciseSheet(b.dataset.v), merge: b => mergeInto(b.dataset.v, b.dataset.into),
    halve() { const d = C.checkData(S).filter(x => x.type === 'double'); confirmSheet('Halve these dumbbell weights?', `${pl(C.sum(d.map(x => x.sessions)), 'session')} across ${pl(d.length, 'exercise')}. Save a backup first if you might want the old numbers.`, 'Halve them', () => undoable(() => { for (const x of d) C.halve(S, x.name, x.date, x.before); save(); draw(); return 'Dumbbell weights corrected'; })); },
    uncopy() { const n = C.findCopies(S).length; confirmSheet('Remove the copies?', `${pl(n, 'workout')} will be deleted, leaving ${pl(S.workouts.length - n, 'workout')}. The version you had first is kept, with any corrections. Save a backup under Data first if you want a way back.`, 'Remove copies', () => undoable(() => { C.removeCopies(S); save(); draw(true); return `${pl(n, 'copy').replace('copys', 'copies')} removed. ${pl(S.workouts.length, 'workout')} left`; })); },
    unswap(b) { undoable(() => { C.fixSwapped(S, b.dataset.v); save(); draw(); return 'Weight and reps swapped back'; }); },
    check() { tab = 'log'; sub = 'exercises'; checkOpen = true; exq = ''; draw(true); },
    repeat(b) { const w = S.workouts.find(x => x.id === b.dataset.id); again(w); },
    asRoutine(b) { const w = S.workouts.find(x => x.id === b.dataset.id); toRoutine(w); draw(); toast('Saved as a template'); },
    done(b) {
      const e = doc(b), i = +b.dataset.s, s = e.sets[i], cardio = isCardio(e.name), at = k => view.querySelector(`[data-in=${k}][data-e="${b.dataset.e}"][data-s="${i}"]`);
      if (s.done) { s.done = false; delete s.ok; } else {
        // Ticking an empty row accepts the grey numbers shown in it.
        const p = prevFor(e, i) || {};
        if (cardio) { if (!s.dist && !s.sec) { s.dist = p.dist; s.sec = p.sec; } for (const k of ['inc', 'lvl']) s[k] = s[k] ?? p[k]; if (!s.dist && !s.sec) return need(at('dist'), 'Enter a distance or time first'); }
        else if (C.isTimed(e.name)) { if (s.w == null) s.w = p.w ?? null; s.sec = s.sec || p.sec; if (!s.sec) return need(at('held'), 'Enter the seconds first'); }
        else { if (s.w == null) s.w = s.aimW ?? p.w ?? null; if (!s.r) s.r = p.r || (/^\d+$/.test(s.aimR) ? +s.aimR : null); if (!s.r) return need(at('r'), 'Enter the reps first'); }
        s.done = true; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (x) { /* no sound */ } if (!A.edit && !cardio) startTimer(S.settings.rest);
      }
      saveA(); draw();
    },
    exMenu(b) {
      const i = +b.dataset.e, e = A.ex[i], move = d => { A.ex.splice(i, 1); A.ex.splice(i + d, 0, e); saveA(); close(); draw(); };
      open(`<h2>${esc(e.name)}</h2><label><span>Notes</span><textarea id="note" style="min-height:70px">${esc(e.notes || '')}</textarea></label><div class="row wrap">${i ? '<button data-act="upp">Move up</button>' : ''}${i < A.ex.length - 1 ? '<button data-act="dn">Move down</button>' : ''}<button data-act="swap">Swap exercise</button><button data-act="pop">Remove last set</button><button class="danger" data-act="rm">Remove exercise</button></div><div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="ok">Save</button></div>`, {
        upp: () => move(-1), dn: () => move(1), ok() { e.notes = $('#note').value.trim(); saveA(); close(); draw(); }, pop() { undoable(() => { e.sets.pop(); saveA(); close(); draw(); return 'Last set removed'; }); }, rm() { undoable(() => { A.ex.splice(i, 1); saveA(); close(); draw(); return `${e.name} removed`; }); },
        swap() { pickExercise('Swap for', n => { const l = C.nextLoad(S, n, '', today()); e.name = n; e.sets.forEach(s => { if (!s.done) { s.aimW = l.w; s.aimR = `${l.lo}-${l.hi}`; } }); saveA(); draw(); }); },
      });
    },
    discard() { if (A.edit) { A = null; saveA(); return draw(true); } confirmSheet('Discard this workout?', `The sets you logged in it will be deleted. You can undo this for 10 seconds afterwards.`, 'Discard workout', () => undoable(() => { A = null; stopTimer(); saveA(); draw(true); return 'Workout discarded'; })); },
    rest(b) { const v = +b.dataset.v; if (!v) stopTimer(); else { timerEnd += v * 1000; tickTimer(); } },
    week(b) { const now = C.weekOf(today(), S.settings.weekStart), k = C.dayKey(C.addDays(C.parseDay(week || now), 7 * b.dataset.v)); week = k >= now ? null : k; draw(); },
    tick(b) { const p = S.plan.find(x => x.id === b.dataset.id); if (p.kind === 'exercise') { const l = C.planWeek(live(), today()).find(x => x.item === p), n = Object.keys(C.useCounts(live())).find(n => C.norm(n) === C.norm(p.name)) || p.name; return check(n, p.unit === 'sets' && l ? Math.max(1, Math.min(C.usualSets(S, n), Math.ceil(l.left))) : null); } undoable(() => { S.ticks.push({ item: p.id, date: today() }); save(); draw(); return `Added one to ${p.name}`; }); },
    addItem() { open(`<h2>Add one item</h2><label><span>Exercise, muscle or anything else</span><input id="one1" placeholder="Bench press 4x8"></label><div class="foot"><button data-act="close">Cancel</button><button class="main" data-act="ok">Next</button></div>`, { ok() { const v = $('#one1').value, r = C.readList(v, S); if (!r.items.length) return need($('#one1'), 'Type a name first'); previewList(r, 'plan', v); } }); },
    async copyPlan() { const wk = C.weekOf(today(), S.settings.weekStart), t = C.writeList(S.plan.filter(p => !p.end).map(p => ({ ...p, n: C.targetAt(p, wk) }))); if (!t) return toast('Your plan is empty'); try { await navigator.clipboard.writeText(t); toast('Plan copied'); } catch (e) { open(`<h2>Your plan</h2><textarea readonly>${esc(t)}</textarea><div class="foot"><button class="main" data-act="close">Close</button></div>`); } },
    range(b) { range = +b.dataset.v; draw(); }, stat(b) { stat = b.dataset.v; draw(); }, bodyOf(b) { bodyOf = b.dataset.v; draw(); }, weigh() { const v = C.num($('#weigh').value), k = v > 0 ? C.toKg(v, unit()) : 0; if (!(k >= 20 && k <= 400)) return need($('#weigh'), 'Enter your weight first'); undoable(() => { addWeight(k); save(); draw(); return 'Weigh-in added'; }); }, bodyMode(b) { bodyMode = b.dataset.v; draw(); }, bodyDays(b) { bodyDays = +b.dataset.v; draw(); }, muscle(b) { muscle = muscle === b.dataset.v ? null : b.dataset.v; draw(); }, prKind(b) { prKind = b.dataset.v; draw(); }, pieOf(b) { pieOf = b.dataset.v; draw(); },
    see(b) { stat = 'progress'; picked = b.dataset.v; draw(); $('#one').scrollIntoView(); },
    backup() { download(`carryover-backup-${today()}.json`, JSON.stringify({ app: 'carryover', exported: C.stamp(new Date()), ...S }), 'application/json'); toast('Backup saved'); },
    csv() { download(`carryover-workouts-${today()}.csv`, C.writeCSV(S), 'text/csv'); toast('CSV exported'); },
    wipe() { confirmSheet('Delete everything?', `All ${pl(S.workouts.length, 'workout')}, your plan, templates and settings. Save a backup first if you might want them. You can undo this for 10 seconds afterwards.`, 'Delete everything', () => undoable(() => { S = C.blankState(); A = null; stopTimer(); save(); saveA(); draw(true); return 'Everything deleted'; })); },
  };
  // Swipe left to delete, by touch. The same things can be deleted with buttons.
  let sw = null, swiped = false; const bin = $('#bin');
  const swEnd = go => { const x = sw; sw = null; if (!x) return; bin.hidden = true; if (x.on) { swiped = true; setTimeout(() => { swiped = false; }, 350); } if (go && x.on && x.dx < -x.need && x.el.isConnected) return undoable(() => swipes[x.el.dataset.swipe](x.el.dataset)); x.el.style.transition = 'transform .15s'; x.el.style.transform = ''; setTimeout(() => { x.el.style.transition = ''; }, 160); };
  view.addEventListener('pointerdown', e => { const el = e.pointerType !== 'mouse' && e.isPrimary && e.target.closest('[data-swipe]'); swiped = false; if (sw) swEnd(false); if (el) sw = { el, x: e.clientX, y: e.clientY, dx: 0, on: false, need: Math.min(130, el.offsetWidth * 0.35) }; });
  view.addEventListener('pointermove', e => {
    if (!sw || !e.isPrimary) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) { if (Math.abs(dy) > 10 || dx > 10) { sw = null; return; } if (dx > -12) return; sw.on = true; closePad(); try { view.setPointerCapture(e.pointerId); } catch (x) { /* already lifted */ } }
    sw.dx = Math.min(0, dx); sw.el.style.transform = `translateX(${sw.dx}px)`;
    const b = sw.el.getBoundingClientRect(); bin.hidden = false; bin.classList.toggle('go', sw.dx < -sw.need); bin.style.cssText = `top:${b.top}px;height:${b.height}px;left:${b.right}px;width:${-sw.dx}px`;
  });
  view.addEventListener('pointerup', () => swEnd(true)); view.addEventListener('pointercancel', () => swEnd(false));
  document.addEventListener('click', e => { if (swiped) { swiped = false; e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) { if (e.target === sheet) close(); return; }
    const f = (sheet.contains(b) && sheetActs[b.dataset.act]) || acts[b.dataset.act]; if (f) f(b);
  });
  // Muscles on the figure are SVG groups, which don't react to the keyboard by themselves.
  document.addEventListener('keydown', e => { const g = e.target.closest && e.target.closest('g[role=button]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const v = g.dataset.v, i = [...document.querySelectorAll('.muscle')].indexOf(g); acts.muscle(g); const n = document.querySelectorAll('.muscle')[i]; if (n && n.dataset.v === v) n.focus(); } });
  // Closing the exercise picker inside the paste preview returns to the preview.
  sheet.addEventListener('close', () => { if (sheet.open) return; if (padFor && !view.contains(padFor)) closePad(); document.body.append($('#toast'), tipEl); const f = sheetActs.cancelled; sheetActs = {}; if (f) f(); });
  document.addEventListener('input', e => {
    const b = e.target, k = b.dataset.in; b.removeAttribute('aria-invalid'); if (e.isTrusted) { padFresh = false; b.classList.remove('fresh'); } if (!k || b.tagName === 'SELECT') return;
    if (k === 'exq') { exq = b.value; $('#exlist').innerHTML = exList(); return; }
    if (sheet.contains(b)) return sheetActs[k] && sheetActs[k](b.value, b);
    if (!A) return;
    if (b.dataset.s != null) { const s = doc(b).sets[b.dataset.s], v = C.num(b.value), ok = v != null && v >= 0; if (k === 'sec') s.sec = C.toSec(b.value); else s[k === 'held' ? 'sec' : k] = !ok ? null : k === 'w' ? C.toKg(v, unit()) : k === 'dist' ? v * DU().k : k === 'held' ? v : k === 'r' ? Math.round(v) || null : v; }
    else if (k === 'start') { if (b.value) A.start = b.value.slice(0, 16) + ':00'; } else A[k] = k === 'min' ? C.num(b.value) : b.value;
    saveA();
  });
  document.addEventListener('change', async e => {
    const b = e.target;
    if (b.dataset.file) { const f = b.files[0]; b.value = ''; if (!f) return; try { await ({ strong: importStrong, renpho: importRenpho }[b.dataset.file] || importBackup)(f); } catch (x) { open(`<h2>Can't import this file</h2><p>${esc(x.message)}</p><div class="foot"><button class="main" data-act="close">Close</button></div>`); } return; }
    if (b.tagName === 'SELECT' && b.dataset.in) { if (sheet.contains(b)) { const f = sheetActs[b.dataset.in]; if (f) f(b.value, b); } else if (['picked', 'bell', 'prWin'].includes(b.dataset.in)) { if (b.dataset.in === 'picked') picked = b.value; else if (b.dataset.in === 'bell') bellOf = b.value; else prWin = +b.value; const y = scrollY; draw(); scrollTo(0, y); } return; }
    const k = b.dataset.set; if (!k) return; const s = S.settings;
    if (setSetting[k]) s[k] = setSetting[k](b.value); else if (k === 'age') { const v = C.num(b.value); s.age = v > 0 ? C.clamp(Math.round(v), 14, 100) : null; } else if (k === 'bodyweight') { const v = C.num(b.value), k = v > 0 ? C.toKg(v, s.unit) : null; if (k && S.body.length) addWeight(k); else if (!S.body.length) s.bodyweight = k; }
    else { const v = C.num(b.value); if (v != null) s[k] = C.clamp(Math.round(v), ...LIMITS[k]); if (s.repHigh < s.repLow) { if (k === 'repLow') s.repHigh = s.repLow; else s.repLow = s.repHigh; } }
    save(); const y = scrollY; draw(); scrollTo(0, y); toast('Setting saved');
  });
  const tipEl = $('#tip'), hideTip = () => { tipEl.hidden = true; };
  document.addEventListener('pointermove', showTip); document.addEventListener('pointerdown', showTip); addEventListener('scroll', hideTip, { passive: true });
  function showTip(e) { const m = e.target.closest && e.target.closest('[data-tip]'); if (!m) return hideTip(); (sheet.open ? sheet : document.body).append(tipEl); tipEl.textContent = m.dataset.tip; tipEl.hidden = false; const r = tipEl.getBoundingClientRect(); tipEl.style.left = C.clamp(e.clientX - r.width / 2, 8, innerWidth - r.width - 8) + 'px'; tipEl.style.top = (e.clientY - r.height - 16 < 8 ? e.clientY + 20 : e.clientY - r.height - 16) + 'px'; }
  let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; if (tab === 'stats') draw(); } });
  // A phone can keep the app open overnight, so redraw when the date changes.
  let lastDay = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { lastDay = today(); if (!sheet.open) draw(); } });

  const load = async () => { const m = await Store.get('main'); S = m ? C.cleanState(m) : C.blankState(); A = (await Store.get('active')) || null; };
  try { await Store.init(); await load(); } catch (e) { view.innerHTML = "<h1>Carryover can't open its storage</h1><p>This browser is blocking saved data, which happens in some private windows. Open the page in a normal window.</p>"; return; }
  Store.onOther(async () => { await load(); dropUndo(); if (!sheet.open) draw(); });
  if (TABS.some(t => t[0] === location.hash.slice(1))) tab = location.hash.slice(1); else if (A) tab = 'log';
  draw();
  // A new version takes over by reloading once; the workout in progress is already saved.
  if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!sheet.open) location.reload(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
