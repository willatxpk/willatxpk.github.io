'use strict';
/* ============ Natural-language quick add ============
   "read this paper by next wednesday, urgent"  → due Wed (next week), P1
   "review grant for Sarah on fri at 2pm 1h #Reviews" → work on Fri, 2pm block, 1h, Reviews list
   by/due/before X → due date      on/@ X, today, tomorrow, or a date at the end → day you'll work on it
*/

const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const WDAY_RE = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)';
const DATE_RE = [
  'today', 'tonight', 'tomorrow', 'tmrw?', 'tmr',
  `(?:this\\s+|next\\s+|coming\\s+)?${WDAY_RE}`,
  'next\\s+week', 'end\\s+of\\s+(?:the\\s+)?week', 'eow', 'end\\s+of\\s+(?:the\\s+)?month', 'eom',
  'in\\s+(?:\\d+|a|an|one|two|three)\\s+(?:days?|weeks?)',
  '\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?', '\\d{4}-\\d{2}-\\d{2}',
  `${MONTH_RE}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?`, `\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}`,
].join('|');

const WD_IDX = w => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w.slice(0, 3).toLowerCase());
const MON_IDX = m => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m.slice(0, 3).toLowerCase());
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3 };

function resolveDate(phrase, now = Date.now()) {
  const p = phrase.toLowerCase().replace(/\s+/g, ' ').trim();
  const today = sod(now);
  const futureMD = (mo, d, y) => {
    let t = new Date(y ?? new Date(today).getFullYear(), mo, d).getTime();
    if (y == null && t < today) t = new Date(new Date(today).getFullYear() + 1, mo, d).getTime();
    return ymd(t);
  };
  if (p === 'today' || p === 'tonight') return ymd(today);
  if (/^(tomorrow|tmrw?|tmr)$/.test(p)) return ymd(addDays(today, 1));
  if (p === 'next week') return ymd(addDays(weekStart(today), 7));
  if (/^(end of (the )?week|eow)$/.test(p)) { const fri = addDays(weekStart(today), 4); return ymd(fri >= today ? fri : addDays(fri, 7)); }
  if (/^(end of (the )?month|eom)$/.test(p)) { const d = new Date(today); return ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
  let m = p.match(/^in (\d+|a|an|one|two|three) (days?|weeks?)$/);
  if (m) { const n = NUMW[m[1]] ?? +m[1]; return ymd(addDays(today, m[2].startsWith('week') ? n * 7 : n)); }
  m = p.match(new RegExp(`^(this |next |coming )?${WDAY_RE}$`));
  if (m) {
    const wd = WD_IDX(m[2]), mod = (m[1] || '').trim();
    if (mod === 'next') { // "next wednesday" = the Wednesday of next week
      return ymd(addDays(weekStart(today), 7 + ((wd + 6) % 7)));
    }
    let diff = (wd - new Date(today).getDay() + 7) % 7;
    if (diff === 0 && mod !== 'this') diff = 7;
    return ymd(addDays(today, diff));
  }
  m = p.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (m) { let y = m[3] ? +m[3] : null; if (y != null && y < 100) y += 2000; return futureMD(+m[1] - 1, +m[2], y); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
  m = p.match(new RegExp(`^${MONTH_RE}\\.? (\\d{1,2})(?:st|nd|rd|th)?$`));
  if (m) return futureMD(MON_IDX(m[1]), +m[2]);
  m = p.match(new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH_RE}$`));
  if (m) return futureMD(MON_IDX(m[2]), +m[1]);
  return null;
}

function parseQuick(text, defaults = {}) {
  const r = { ...defaults };
  let s = ' ' + text.trim() + ' ';
  const take = (re, fn) => {
    let hit = false;
    s = s.replace(re, (...m) => { if (hit) return m[0]; const ok = fn(...m); if (ok === false) return m[0]; hit = true; return ' '; });
    return hit;
  };
  const B = '(?=[\\s,.;!]|$)'; // word boundary that also allows trailing punctuation

  // list: #name, or "in/to/under <existing list name> (list)"
  take(/\s#([\w-]+)/, (_, n) => { const l = findListByName(n); if (l) r.list = l.id; else r.newList = n; });
  if (state.lists.length) {
    const names = state.lists.map(l => l.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    take(new RegExp(`[\\s,]+(?:in|to|under|for)\\s+(?:the\\s+|my\\s+)?(${names})\\s+list${B}`, 'i'), (_, n) => { r.list = findListByName(n).id; }) ||
    take(new RegExp(`[\\s,]+(?:in|to|under)\\s+(?:the\\s+|my\\s+)?(${names})${B}`, 'i'), (_, n) => { r.list = findListByName(n).id; });
  }

  // repeat: "every monday and thursday", "every 2 weeks", "every other day", "weekdays", "monthly", "… after done"
  take(/[\s,]+(?:after|from)\s+(?:done|completion|completing|finishing)(?=[\s,.;!]|$)/i, () => { r._fromDone = true; });
  const UNIT = { day: 'day', days: 'day', week: 'week', weeks: 'week', month: 'month', months: 'month', year: 'year', years: 'year' };
  take(/[\s,]+(?:every|each|on)\s+(?:week\s?day|work\s?day)s?(?=[\s,.;!]|$)/i, () => { r.repeat = { every: 1, unit: 'week', days: [1, 2, 3, 4, 5] }; }) ||
  take(new RegExp(`[\\s,]+(?:every|each)\\s+(other\\s+|\\d+\\s+)?(${WDAY_RE}s?(?:\\s*(?:,|and|&|\\/)\\s*${WDAY_RE}s?)*)(?=[\\s,.;!]|$)`, 'i'), (_, n, days) => {
    const list = [...new Set(days.split(/\s*(?:,|and|&|\/)\s*/).map(w => WD_IDX(w.replace(/s$/i, ''))).filter(i => i >= 0))];
    if (!list.length) return false;
    r.repeat = { every: n ? (/other/i.test(n) ? 2 : parseInt(n)) : 1, unit: 'week', days: list };
  }) ||
  take(/[\s,]+(?:every|each)\s+(other\s+|\d+\s+)?(days?|weeks?|months?|years?)(?=[\s,.;!]|$)/i, (_, n, u) => {
    r.repeat = { every: n ? (/other/i.test(n) ? 2 : parseInt(n)) : 1, unit: UNIT[u.toLowerCase()] };
  }) ||
  take(/[\s,]+(daily|weekly|monthly|yearly|annually|biweekly|bi-weekly|fortnightly)(?=[\s,.;!]|$)/i, (_, w) => {
    w = w.toLowerCase();
    r.repeat = /bi|fort/.test(w) ? { every: 2, unit: 'week' } : { every: 1, unit: { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year', annually: 'year' }[w] };
  });
  if (r.repeat && r._fromDone) r.repeat.from = 'done';
  delete r._fromDone;

  // priority
  take(/\s!([1-4])(?=\s)/, (_, p) => { r.priority = +p; }) ||
  take(/[\s,]+p([1-4])(?=[\s,.;!]|$)/i, (_, p) => { r.priority = +p; }) ||
  take(/[\s,]+(?:super\s+|very\s+)?(urgent|asap|top\s+priority)(?=[\s,.;!]|$)/i, () => { r.priority = 1; }) ||
  take(/[\s,]+(?:high|important)[\s-]?(?:priority|prio)(?=[\s,.;!]|$)/i, () => { r.priority = 2; }) ||
  take(/[\s,]+(?:normal|medium)[\s-]?(?:priority|prio)(?=[\s,.;!]|$)/i, () => { r.priority = 3; }) ||
  take(/[\s,]+(?:low[\s-]?(?:priority|prio)|someday|whenever)(?=[\s,.;!]|$)/i, () => { r.priority = 4; });

  // due date: "by X", "due X", "before X", "deadline X"
  take(new RegExp(`[\\s,]+(?:by|due(?:\\s+(?:on|by))?|before|deadline:?|due:)\\s*(${DATE_RE})${B}`, 'i'), (_, d) => { const v = resolveDate(d); if (!v) return false; r.due = v; });

  // time of day
  take(/[\s,]+(?:at|@)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?=[\s,.;!]|$)/i, (_, h, mi, ap) => {
    h = +h; mi = +(mi || 0);
    if (h > 23 || mi > 59) return false;
    if (ap) { const pm = ap[0].toLowerCase() === 'p'; if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
    else if (h >= 1 && h <= 7) h += 12; // "at 3" → 3pm
    r.time = h * 60 + mi;
  }) ||
  take(/[\s,]+(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=[\s,.;!]|$)/i, (_, h, mi, ap) => {
    h = +h; mi = +(mi || 0); const pm = ap.toLowerCase() === 'pm';
    if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12;
    r.time = h * 60 + mi;
  });

  // duration / estimate: "2h", "1.5 hours", "90 min", "for 1h 30m"
  let est = 0;
  take(/[\s,]+(?:for\s+|takes?\s+|~)?(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)(?=[\s,.;!]|$)/i, (_, h) => { est += Math.round(parseFloat(h) * 60); });
  take(/[\s,]+(?:for\s+|takes?\s+|~)?(\d+)\s*(?:m|min|mins|minutes)(?=[\s,.;!]|$)/i, (_, m) => { est += +m; });
  if (est) r.estimate = est;

  // do-date ("on fri", "@tomorrow", "today", or a date phrase at the very end)
  take(new RegExp(`[\\s,]+(?:on|@)\\s*(${DATE_RE})${B}`, 'i'), (_, d) => { const v = resolveDate(d); if (!v) return false; r.doDate = v; }) ||
  take(/[\s,]+(today|tonight|tomorrow|tmrw?)(?=[\s,.;!]|$)/i, (_, d) => { r.doDate = resolveDate(d); }) ||
  take(new RegExp(`[\\s,]+(?:for\\s+)?(${DATE_RE})[\\s,.;!]*$`, 'i'), (_, d) => { const v = resolveDate(d); if (!v) return false; r.doDate = v; });

  if (r.repeat && !r.doDate && !r.due) r.doDate = firstOccurrence(r.repeat);
  if (r.time != null && !r.doDate) {
    const now = new Date();
    r.doDate = r.time > now.getHours() * 60 + now.getMinutes() ? todayStr() : ymd(addDays(Date.now(), 1));
  }

  r.title = s.replace(/\s+/g, ' ').replace(/^[\s,;:-]+|[\s,;:-]+$/g, '').replace(/\s+([,.;])/g, '$1').trim();
  if (r.title) r.title = r.title[0].toUpperCase() + r.title.slice(1);
  return r;
}

/* chips describing what was understood */
function parsePreview(r) {
  const chips = [];
  if (r.doDate) chips.push(`📌 Work on ${dayLabel(r.doDate)}${r.time != null ? ' ' + fmtT(atMin(parseYmd(r.doDate), r.time)) : ''}`);
  else if (r.time != null) chips.push(`⏰ ${fmtT(atMin(Date.now(), r.time))}`);
  if (r.due) { const l = dayLabel(r.due); chips.push(`⏳ Due ${l}${/\d/.test(l) ? '' : ` <span class="muted">(${new Date(parseYmd(r.due)).toLocaleDateString([], { month: 'short', day: 'numeric' })})</span>`}`); }
  if (r.priority && r.priority !== 3) chips.push(`<span style="color:${PRIO[r.priority].color}">●</span> ${PRIO[r.priority].label}`);
  if (r.list) { const l = getList(r.list); if (l) chips.push(`${l.emoji} ${esc(l.name)}`); }
  if (r.newList) chips.push(`📁 new list “${esc(r.newList)}”`);
  if (r.estimate) chips.push(`⏱ ${fmtDur(r.estimate)}`);
  if (r.repeat) chips.push(`🔁 ${repeatLabel(r.repeat)}`);
  return chips;
}

/* create the task (+ new list, + time block) from a parse result */
function createFromParse(r) {
  if (r.newList) {
    const l = makeList(r.newList[0].toUpperCase() + r.newList.slice(1));
    state.lists.push(l); r.list = l.id;
  }
  const { time, newList, ...fields } = r;
  const t = addTask(fields);
  if (time != null && t.doDate) {
    const start = atMin(parseYmd(t.doDate), time);
    state.blocks.push({ id: uid(), taskId: t.id, start, end: start + (t.estimate || 60) * 60000, source: 'manual' });
    save();
  }
  return t;
}
