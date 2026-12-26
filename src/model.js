// Pure data helpers: no React, no storage.
import { addDays, weekday, today } from './dates.js';

export const GROUPS = ['Chest', 'Back', 'Shoulder', 'Biceps', 'Triceps', 'Leg', 'Core', 'Forearm'];
export const groupsOf = exercises => [...new Set([...exercises.map(e => e.group), ...GROUPS])];
/** Import is offered only while there is nothing of yours yet. */
export const canImport = d => (d.sample ? !d.touched : !d.log.length && !d.weights.length);
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
export const key = s => clean(s).toLowerCase();
export const fmt = n => Number(n.toFixed(2)).toLocaleString('en-IN');
export const setText = s => (s.w ? `${fmt(s.w)} kg × ${s.r}` : `${s.r} reps`);
/** "35 kg · 8, 8, 9 reps" when the weight stays the same, otherwise each set. */
export function summary(sets) {
  if (!sets.length) return '';
  const w = sets[0].w, reps = sets.map(s => s.r).join(', ');
  if (sets.every(s => s.w === w)) return w ? `${fmt(w)} kg · ${reps} reps` : `${reps} reps`;
  return sets.map(s => `${fmt(s.w)}×${s.r}`).join(' · ') + ' kg';
}
export const volume = e => e.sets.reduce((a, s) => a + s.w * s.r, 0);
export const topWeight = e => Math.max(0, ...e.sets.map(s => s.w));
export const totalReps = e => e.sets.reduce((a, s) => a + s.r, 0);

export function byDate(log) {
  const m = new Map();
  for (const e of log) { if (!m.has(e.date)) m.set(e.date, []); m.get(e.date).push(e); }
  return m;
}
/** Sessions of one exercise, newest first: [{date, sets, ids}] (two rows on one day are one session). */
export function sessions(log, exId) {
  const m = new Map();
  for (const e of log) if (e.exId === exId) {
    if (!m.has(e.date)) m.set(e.date, { date: e.date, sets: [], ids: [] });
    const s = m.get(e.date); s.sets.push(...e.sets); s.ids.push(e.id);
  }
  return [...m.values()].sort((a, b) => b.date.localeCompare(a.date));
}
export const isTrainingDay = (planHistory, date) => {
  let days = planHistory[0]?.days;
  for (const p of planHistory) if (p.from <= date) days = p.days;
  return !!days?.[weekday(date)];
};
/** done | missed | today | rest | future | none (before you started) */
export function dayStatus(data, dates, first, date) {
  if (dates.has(date)) return 'done';
  const t = today();
  if (!first || date < first) return 'none';
  if (!isTrainingDay(data.planHistory, date)) return 'rest';
  return date < t ? 'missed' : date === t ? 'today' : 'future';
}
/** Training days completed in a row (rest days don't break it). */
export function streak(data, dates, first) {
  let n = 0, d = today();
  if (!dates.has(d)) d = addDays(d, -1);
  while (first && d >= first) {
    if (dates.has(d)) n++; else if (isTrainingDay(data.planHistory, d) || !data.planHistory.some(p => p.days.some(Boolean))) break;
    d = addDays(d, -1);
  }
  return n;
}
/** The routine shown for a date: your pick, else the one matching what you logged, else the weekly plan. */
export function routineFor(data, date, dayEntries) {
  const byId = id => data.routines.find(r => r.id === id);
  if (data.override[date] !== undefined) return byId(data.override[date]);
  const planned = byId(data.week[weekday(date)]);
  if (!dayEntries?.length) return planned;
  const done = new Set(dayEntries.map(e => e.exId));
  const score = r => r ? r.exercises.filter(x => done.has(x)).length : 0;
  return data.routines.reduce((best, r) => (score(r) > score(best) ? r : best), planned);
}
