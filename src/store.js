// All app data. Demo mode keeps it in this browser; the Google Sheet backend will plug in here (load/save).
import { useSyncExternalStore } from 'react';
import { seed } from './seed.js';
import { today } from './dates.js';

const KEY = 'rf_demo_v1';
const local = {
  load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch {} },
};

let data = local.load();
const subs = new Set();
const emit = () => subs.forEach(f => f());
export let saveFailed = false;
addEventListener('storage', e => { if (e.key === KEY) { data = local.load(); emit(); } });

export const useData = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => data);
export function update(change) {
  data = { ...data, ...(typeof change === 'function' ? change(data) : change) };
  saveFailed = !local.save(data);
  emit();
}
export function startDemo() { data = local.load() || seed(); local.save(data); emit(); }
export function resetAll() { local.clear(); data = null; emit(); }

/** Save the weekly plan; past calendar days keep the training days they had at the time. */
export function setWeek(week, routines) {
  update(d => {
    const days = week.map(Boolean), t = today();
    const last = d.planHistory.at(-1);
    let planHistory = d.planHistory;
    if (String(last?.days) !== String(days)) planHistory = [...d.planHistory.filter(p => p.from !== t), { from: t, days }];
    return { week, planHistory, ...(routines ? { routines } : {}) };
  });
}
