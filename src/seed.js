// Made-up sample data for Try Demo. No real data is ever shipped in the app.
import { TEMPLATES, LIBRARY, applyTemplate } from './plans.js';
import { uid } from './model.js';
import { today, addDays, weekday } from './dates.js';

export function seed() {
  const exercises = Object.entries(LIBRARY).flatMap(([group, names]) => names.map(name => ({ id: uid(), name, group })));
  const plan = applyTemplate(TEMPLATES.ppl, exercises);
  const log = [], weights = [], start = addDays(today(), -84);
  let n = 7; const rnd = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 84; i++) {
    const date = addDays(start, i), r = plan.routines.find(x => x.id === plan.week[weekday(date)]);
    if (i % 3 === 0) weights.push({ person: 'Me', date, kg: Math.round((68 + i * 0.025 + rnd() * 0.6) * 100) / 100 });
    if (!r || (i && rnd() < 0.09)) continue;
    r.exercises.forEach((exId, j) => {
      const w = 5 + ((j * 5) % 20) + Math.floor(i / 28) * 2.5;
      log.push({ id: uid(), date, exId, sets: [0, 1, 2].map(k => ({ w, r: 10 + Math.floor(rnd() * 5) - k })) });
    });
  }
  return { ...plan, log, weights, override: {}, planHistory: [{ from: start, days: plan.week.map(Boolean) }], sample: true };
}

/** A new account starts empty: you create your own exercises and routines. */
export const starter = () => ({ exercises: [], log: [], weights: [], routines: [], week: Array(7).fill(null), planHistory: [], override: {}, extra: {}, sample: false });

/** Earlier builds filled new accounts with a default plan (marked `fresh`). Take it out, keeping anything you logged or added. */
export function dropDefaults(d) {
  if (!d.fresh) return d;
  const { fresh, ...rest } = d;
  const library = new Set(Object.values(LIBRARY).flat()), defaults = new Set(TEMPLATES.ppl.routines.map(r => r[0]));
  const used = new Set(d.log.map(e => e.exId));
  const routines = d.routines.filter(r => !defaults.has(r.name));
  const inRoutine = new Set(routines.flatMap(r => r.exercises));
  const exercises = d.exercises.filter(e => used.has(e.id) || inRoutine.has(e.id) || !library.has(e.name));
  const week = d.week.map(id => (routines.some(r => r.id === id) ? id : null));
  return { ...rest, exercises, routines, week, override: {}, planHistory: week.some(Boolean) ? d.planHistory : [] };
}
