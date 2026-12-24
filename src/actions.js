// Every change that touches linked data lives here, so Week, Routines, Exercises and Today can't drift apart.
// Each function takes the current data and returns the parts that change.
import { clean, key, uid } from './model.js';
import { today, weekday, DAY_NAMES } from './dates.js';

const without = (obj = {}, drop) => Object.fromEntries(Object.entries(obj).filter(([d, v]) => !drop(d, v)));

/** Change the weekly plan (and optionally the routines). Past calendar days keep the training days they had. */
export function setWeek(d, week, routines = d.routines) {
  const ids = new Set(routines.map(r => r.id)), t = today();
  week = week.map(id => (ids.has(id) ? id : null));
  const days = week.map(Boolean);
  let planHistory = d.planHistory;
  if (String(planHistory.at(-1)?.days) !== String(days)) planHistory = [...planHistory.filter(p => p.from !== t), { from: t, days }];
  // A routine picked by hand for today or later is dropped if that weekday was re-planned or the routine is gone.
  const override = without(d.override, (date, id) => (id && !ids.has(id)) || (date >= t && week[weekday(date)] !== d.week[weekday(date)]));
  return { week, routines, planHistory, override };
}

/** A name not already taken: "New routine", "New routine 2", … */
export function freeName(list, name, selfId) {
  const taken = new Set(list.filter(x => x.id !== selfId).map(x => key(x.name)));
  let n = clean(name), i = 2;
  while (taken.has(key(n))) n = `${clean(name)} ${i++}`;
  return n;
}
export const addRoutine = d => ({ routines: [...d.routines, { id: uid(), name: freeName(d.routines, 'New routine'), exercises: [] }] });
export const changeRoutine = (d, id, fn) => ({ routines: d.routines.map(r => (r.id === id ? fn(r) : r)) });
export const renameRoutine = (d, id, name) => changeRoutine(d, id, r => ({ ...r, name: freeName(d.routines, name, id) }));
export const deleteRoutine = (d, id) => setWeek(d, d.week, d.routines.filter(r => r.id !== id));

/** Add or edit an exercise. Logs, routines and charts follow it by id; old names are remembered for re-imports. */
export function saveExercise(d, ex) {
  const old = d.exercises.find(e => e.id === ex.id);
  const group = d.exercises.find(e => key(e.group) === key(ex.group) && e.id !== ex.id)?.group || clean(ex.group);
  const name = clean(ex.name);
  const aka = [...new Set([...(old?.aka || []), ...(old && key(old.name) !== key(name) ? [old.name] : [])])].filter(n => key(n) !== key(name));
  const next = { id: ex.id || uid(), name, group, ...(aka.length ? { aka } : {}) };
  return { exercises: old ? d.exercises.map(e => (e.id === next.id ? next : e)) : [...d.exercises, next] };
}
export const deleteExercise = (d, id) => ({
  exercises: d.exercises.filter(e => e.id !== id),
  routines: d.routines.map(r => ({ ...r, exercises: r.exercises.filter(x => x !== id) })),
  extra: Object.fromEntries(Object.entries(d.extra || {}).map(([date, ids]) => [date, ids.filter(x => x !== id)])),
});

/** Replace routines and week with a ready-made or rebuilt split. Logged workouts are untouched. */
export function applySplit(d, plan) {
  const next = { ...d, exercises: plan.exercises || d.exercises, override: {} };
  return { ...setWeek(next, plan.week, plan.routines), exercises: next.exercises, extra: {} };
}

/** Where things are used, to show on screen. */
export const daysOf = (d, routineId) => DAY_NAMES.filter((_, i) => d.week[i] === routineId);
export const routinesWith = (d, exId) => d.routines.filter(r => r.exercises.includes(exId)).map(r => r.name);
