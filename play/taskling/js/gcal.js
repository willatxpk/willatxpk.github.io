'use strict';
/* ============ Google Calendar (read-only OAuth) + .ics import ============ */

const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
let gToken = null, gTokenExp = 0;
// Google's per-event color ids → hex (calendar default colors come from the calendar list)
const GCAL_EVENT_COLORS = { 1: '#7986cb', 2: '#33b679', 3: '#8e24aa', 4: '#e67c73', 5: '#f6bf26', 6: '#f4511e', 7: '#039be5', 8: '#616161', 9: '#3f51b5', 10: '#0b8043', 11: '#d50000' };

// Google event notes can contain HTML; keep plain text only
function cleanDesc(html) {
  return String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, 1200);
}
const icsText = v => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');

function loadGis() {
  return new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => res(); s.onerror = () => rej(new Error('Could not load Google sign-in (offline?)'));
    document.head.appendChild(s);
  });
}

function getGoogleToken() {
  if (gToken && Date.now() < gTokenExp - 60000) return Promise.resolve(gToken);
  return loadGis().then(() => new Promise((res, rej) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: state.settings.gClientId.trim(),
      scope: GCAL_SCOPE,
      callback: r => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        gToken = r.access_token; gTokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        res(gToken);
      },
      error_callback: e => rej(new Error(e.message || e.type || 'Sign-in was closed')),
    });
    client.requestAccessToken({ prompt: state.external.googleSyncedAt ? '' : 'consent' });
  }));
}

async function gFetch(url, token) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Error(`Google API ${r.status}: ${(await r.text()).slice(0, 160)}`);
  return r.json();
}

async function syncGoogle() {
  if (!state.settings.gClientId.trim()) {
    toast('Add your Google OAuth Client ID in Settings first', 'warn');
    setView('settings');
    return;
  }
  try {
    toast('Connecting to Google Calendar…');
    const token = await getGoogleToken();
    const timeMin = new Date(addDays(weekStart(Date.now()), -7)).toISOString();
    const timeMax = new Date(addDays(weekStart(Date.now()), 35)).toISOString();
    const list = await gFetch('https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader', token);
    const cals = (list.items || []).filter(c => c.selected || c.primary);
    const events = [];
    for (const c of cals) {
      let pageToken = '';
      do {
        const q = new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
        if (pageToken) q.set('pageToken', pageToken);
        const data = await gFetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(c.id)}/events?${q}`, token);
        for (const e of data.items || []) {
          if (e.status === 'cancelled') continue;
          if ((e.attendees || []).some(a => a.self && a.responseStatus === 'declined')) continue;
          const allDay = !!e.start?.date;
          const start = allDay ? parseYmd(e.start.date) : Date.parse(e.start.dateTime);
          const end = allDay ? parseYmd(e.end.date) : Date.parse(e.end.dateTime);
          events.push({ id: 'g_' + e.id, title: e.summary || '(busy)', start, end, allDay, free: e.transparency === 'transparent', color: e.colorId && GCAL_EVENT_COLORS[e.colorId] || c.backgroundColor || '#4285f4', src: 'google',
            cal: c.summaryOverride || c.summary || '', location: e.location || '', link: e.htmlLink || '',
            desc: cleanDesc(e.description) });
        }
        pageToken = data.nextPageToken || '';
      } while (pageToken);
    }
    state.external.events = state.external.events.filter(e => e.src !== 'google').concat(events);
    state.external.googleSyncedAt = Date.now();
    save(); render();
    toast(`Synced ${events.length} events from ${cals.length} calendar${cals.length === 1 ? '' : 's'}`, 'earn');
  } catch (err) {
    console.error(err);
    toast('Google sync failed: ' + esc(err.message), 'warn', 8000);
  }
}

/* ---------- .ics import (fallback, also works for Outlook/Apple exports) ---------- */
function parseIcsDate(val, params) {
  if (/VALUE=DATE(?!-)/.test(params) || /^\d{8}$/.test(val)) {
    return { t: new Date(+val.slice(0, 4), +val.slice(4, 6) - 1, +val.slice(6, 8)).getTime(), allDay: true };
  }
  const m = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return null;
  const a = m.slice(1, 7).map(Number);
  const t = m[7] ? Date.UTC(a[0], a[1] - 1, a[2], a[3], a[4], a[5]) : new Date(a[0], a[1] - 1, a[2], a[3], a[4], a[5]).getTime();
  return { t, allDay: false };
}

function parseIcs(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const out = []; let ev = null;
  const winStart = addDays(Date.now(), -30), winEnd = addDays(Date.now(), 90);
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { ev = { ex: [] }; continue; }
    if (line === 'END:VEVENT') { if (ev?.start) expandIcs(ev, out, winStart, winEnd); ev = null; continue; }
    if (!ev) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const head = line.slice(0, i), val = line.slice(i + 1);
    const [name, ...params] = head.split(';'); const p = params.join(';');
    if (name === 'SUMMARY') ev.title = val.replace(/\\,/g, ',').replace(/\\n/g, ' ').replace(/\\;/g, ';');
    else if (name === 'DTSTART') { const d = parseIcsDate(val, p); if (d) { ev.start = d.t; ev.allDay = d.allDay; } }
    else if (name === 'DTEND') { const d = parseIcsDate(val, p); if (d) ev.end = d.t; }
    else if (name === 'DURATION') { const m = val.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/); if (m) ev.dur = ((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 60000; }
    else if (name === 'RRULE') ev.rrule = Object.fromEntries(val.split(';').map(kv => kv.split('=')));
    else if (name === 'EXDATE') val.split(',').forEach(v => { const d = parseIcsDate(v, p); if (d) ev.ex.push(d.t); });
    else if (name === 'TRANSP') ev.free = val === 'TRANSPARENT';
    else if (name === 'UID') ev.uid = val;
    else if (name === 'LOCATION') ev.location = icsText(val).replace(/\n/g, ' ');
    else if (name === 'DESCRIPTION') ev.desc = icsText(val).slice(0, 1200);
  }
  return out;
}

function expandIcs(ev, out, winStart, winEnd) {
  const len = ev.end ? ev.end - ev.start : ev.dur || (ev.allDay ? 86400000 : 3600000);
  const push = s => {
    if (ev.ex.includes(s)) return;
    if (s + len < winStart || s > winEnd) return;
    out.push({ id: 'i_' + (ev.uid || uid()) + '_' + s, title: ev.title || '(busy)', start: s, end: s + len, allDay: !!ev.allDay, free: !!ev.free, color: '#0ea5e9', src: 'ics', location: ev.location || '', desc: ev.desc || '' });
  };
  const r = ev.rrule;
  if (!r || !['DAILY', 'WEEKLY'].includes(r.FREQ)) { push(ev.start); return; }
  const interval = +r.INTERVAL || 1;
  const until = r.UNTIL ? (parseIcsDate(r.UNTIL, '')?.t ?? winEnd) : winEnd;
  const count = +r.COUNT || Infinity;
  const byday = r.BYDAY ? r.BYDAY.split(',').map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(d.slice(-2))) : null;
  let n = 0;
  const base = new Date(ev.start);
  for (let i = 0; i < 800 && n < count; i++) {
    const d = new Date(base); d.setDate(base.getDate() + i);
    const s = d.getTime();
    if (s > until || s > winEnd) break;
    const daysFrom = i;
    if (r.FREQ === 'DAILY') { if (daysFrom % interval) continue; }
    else {
      const wk = Math.floor((sod(s) - weekStart(ev.start)) / (7 * 86400000));
      if (wk % interval) continue;
      if (byday ? !byday.includes(d.getDay()) : d.getDay() !== base.getDay()) continue;
    }
    n++; push(s);
  }
}

function importIcsFile(file) {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const evs = parseIcs(String(fr.result));
      state.external.events = state.external.events.filter(e => e.src !== 'ics').concat(evs);
      state.external.icsName = file.name;
      save(); render();
      toast(`Imported ${evs.length} events from ${esc(file.name)}`, 'earn');
    } catch (e) { toast('Could not read that .ics file', 'warn'); }
  };
  fr.readAsText(file);
}
