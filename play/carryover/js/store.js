// Saves to IndexedDB on this device. "main" is the whole log; "active" is the workout in progress, saved on every change.
(function () {
  let db = null; const chan = 'BroadcastChannel' in window ? new BroadcastChannel('carryover') : null;
  const open = () => new Promise((ok, no) => { const r = indexedDB.open('carryover', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = (mode, f) => new Promise((ok, no) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
  window.Store = {
    async init() { db = await open(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); },
    get: k => run('readonly', s => s.get(k)),
    async set(k, v) { await run('readwrite', s => s.put(v, k)); if (chan) chan.postMessage(k); },
    onOther(f) { if (chan) chan.onmessage = e => f(e.data); },
  };
})();
