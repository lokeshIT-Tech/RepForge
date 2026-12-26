// All app data. Demo mode keeps it in this browser. Signed in, the browser keeps a copy and syncs it with your Google Sheet.
import { useSyncExternalStore } from 'react';
import { seed, starter, dropDefaults } from './seed.js';
import * as google from './google.js';
import { TABS, toRows, fromRows, merge3, stable } from './sheet.js';

const DEMO = 'rf_demo_v1', MODE = 'rf_mode', CACHE = 'rf_google_v1';
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const drop = k => { try { localStorage.removeItem(k); } catch {} };

let mode = get(MODE) === 'google' ? 'google' : 'demo';
let cache = get(CACHE) || {};                 // { user, sheetId, data, base }
let data = mode === 'google' ? cache.data || null : get(DEMO);
let status = { mode, state: 'idle', error: '', user: cache.user, sheetId: cache.sheetId };
let saveFailed = false;

const subs = new Set();
const emit = () => subs.forEach(f => f());
const subscribe = f => (subs.add(f), () => subs.delete(f));
export const useData = () => useSyncExternalStore(subscribe, () => data);
export const useSync = () => useSyncExternalStore(subscribe, () => status);
export const hasSaveFailed = () => saveFailed;
const setStatus = s => { status = { ...status, mode, user: cache.user, sheetId: cache.sheetId, ...s }; emit(); };

const persist = () => {
  saveFailed = !(mode === 'google' ? put(CACHE, { ...cache, data }) : put(DEMO, data));
  if (mode === 'google') cache.data = data;
};
const unsynced = () => mode === 'google' && data && stable(data) !== stable(cache.base);

addEventListener('storage', e => {
  if (e.key !== (mode === 'google' ? CACHE : DEMO) && e.key !== MODE) return;
  if (e.key === MODE) return location.reload();
  if (mode === 'google') { cache = get(CACHE) || {}; data = cache.data || null; } else data = get(DEMO);
  emit();
});

export function update(change) {
  const before = data;
  data = { ...data, ...(typeof change === 'function' ? change(data) : change) };
  if (data.sample && (data.log !== before.log || data.weights !== before.weights)) data = { ...data, touched: true };
  persist(); emit();
  if (mode === 'google') later();
}

let timer;
const later = () => { clearTimeout(timer); timer = setTimeout(sync, 1200); };

let running = null, checked = null;           // the token whose account has been confirmed
/** Read the sheet, merge it with what changed here, write back the tabs that differ. */
export function sync() {
  if (mode !== 'google') return Promise.resolve();
  clearTimeout(timer);
  return (running ||= run().finally(() => { running = null; if (status.state === 'ok' && unsynced()) later(); }));
}

async function run() {
  if (!navigator.onLine) return setStatus({ state: 'offline', error: '' });
  setStatus({ state: 'busy', error: '' });
  let me = cache;                                       // if you sign out meanwhile, this run stops
  const gone = () => me !== cache || mode !== 'google';
  try {
    const t = google.token();
    if (!me.user || t !== checked) {
      const user = await google.userInfo();
      if (gone()) return;
      // Another account on this browser must never receive the previous account's data.
      if (me.user && me.user.email !== user.email) { me = cache = {}; data = null; drop(CACHE); emit(); }
      me.user = user; checked = t; persist(); setStatus({});
    }
    const sheetId = await google.openSheet(me.sheetId);
    if (gone()) return;
    if (sheetId !== me.sheetId) { me.sheetId = sheetId; me.base = null; persist(); }
    const { ids, rows } = await google.readSheet(sheetId);
    if (gone()) return;

    const known = me.base ? toRows(me.base) : null;
    const filled = Object.fromEntries(Object.keys(TABS).map(t => [t, rows[t]?.length ? rows[t] : known?.[t] || [TABS[t]]]));
    const remote = fromRows(filled);
    const start = data;
    let next, check = false;
    if (!remote.initialised && !me.base) {              // a brand-new sheet
      next = start || firstData();
      check = true;
    } else if (!start) next = remote.data;
    else next = me.base ? merge3(me.base, start, remote.data) : remote.data;

    next = dropDefaults(next);
    const want = toRows(next);
    const write = {};
    for (const t of Object.keys(TABS)) {
      const full = [...want[t], ...(remote.loose[t] || [])];
      const same = rows[t]?.length && stable(trim(rows[t])) === stable(trim(full));
      if (!same) write[t] = full;
    }
    await google.writeSheet(sheetId, ids, write);
    if (gone()) return;

    const agreed = fromRows({ ...want }).data;          // exactly as the sheet will read back
    data = data === start || check && !start ? agreed : merge3(start, data, agreed);   // keep edits made while saving
    me.base = agreed; persist();
    setStatus({ state: 'ok', error: '', at: Date.now() });
  } catch (e) {
    if (gone()) return;
    setStatus({ state: e.auth ? 'auth' : 'error', error: e.message || 'Could not reach Google.' });
  }
}
const trim = rows => rows.map(r => { let n = r.length; while (n && (r[n - 1] === '' || r[n - 1] == null)) n--; return r.slice(0, n); }).filter(r => r.length);

/** A new sheet starts with your imported data if this browser already has it, otherwise a starter plan. */
function firstData() {
  const local = get(DEMO);
  if (local && !local.sample && confirm('Copy the workouts you imported in this browser into your new Google Sheet?')) return { ...local, sample: false };
  return starter();
}

export function startDemo() {
  mode = 'demo'; put(MODE, mode); data = get(DEMO) || seed(); put(DEMO, data); setStatus({ state: 'idle', error: '' });
}
export function resetDemo() { drop(DEMO); data = null; emit(); }

export const signIn = () => google.signIn({ email: cache.user?.email });

export function signOut() {
  if (unsynced() && !confirm('Some changes are not in your Google Sheet yet and will be lost. Sign out anyway?')) return false;
  google.forget(); drop(CACHE); drop(MODE); cache = {}; mode = 'demo'; data = null;
  setStatus({ state: 'idle', error: '' });
  return true;
}

/** Called once at start-up. */
export function boot() {
  const back = google.handleRedirect();
  if (back?.ok) {
    if (mode !== 'google') { mode = 'google'; put(MODE, mode); data = cache.data || null; }
    sync();
  } else if (back?.error) {
    setStatus({ state: mode === 'google' ? 'auth' : 'failed', error: back.error });
  } else if (mode === 'google') {
    if (google.token()) sync();
    else if (navigator.onLine && Date.now() - (get('rf_silent') || 0) > 10 * 60e3) { put('rf_silent', Date.now()); google.signIn({ silent: true, email: cache.user?.email }); }
    else setStatus({ state: 'auth', error: '' });
  }
  addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' || unsynced()) sync(); });
}
