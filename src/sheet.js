// How app data is laid out in the Google Sheet, and how two copies are merged. No network, no storage.
import { clean, key } from './model.js';
import { iso, DAY_NAMES } from './dates.js';

export const TABS = {
  'Workout Log': ['Date', 'Muscle Group', 'Exercise Name', 'Sets', 'Entry ID', 'Exercise ID'],   // + Weight n / Rep n
  Weight: ['Person', 'Date', 'Weight'],
  Exercises: ['ID', 'Muscle Group', 'Exercise Name', 'Old Names'],
  Routines: ['ID', 'Routine', 'Exercise IDs', 'Exercises'],
  Week: ['Day', 'Routine', 'Routine ID'],
  App: ['Key', 'Value'],
};

const day = v => {
  if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10);
  const s = clean(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const p = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  return p ? iso(new Date(+p[3], +p[2] - 1, +p[1], 12)) : null;
};
const num = v => (v === '' || v == null || isNaN(+v) ? null : +v);

export function toRows(d) {
  const ex = new Map(d.exercises.map(e => [e.id, e])), rt = new Map(d.routines.map(r => [r.id, r]));
  const n = d.log.reduce((m, e) => Math.max(m, e.sets.length), 3), seq = [...Array(n).keys()];
  return {
    'Workout Log': [[...TABS['Workout Log'], ...seq.flatMap(i => [`Weight ${i + 1}`, `Rep ${i + 1}`])],
      ...[...d.log].sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, ex.get(e.exId)?.group || '', ex.get(e.exId)?.name || '', e.sets.length, e.id, e.exId,
        ...seq.flatMap(i => [e.sets[i]?.w ?? '', e.sets[i]?.r ?? ''])])],
    Weight: [TABS.Weight, ...[...d.weights].sort((a, b) => a.date.localeCompare(b.date)).map(w => [w.person, w.date, w.kg])],
    Exercises: [TABS.Exercises, ...d.exercises.map(e => [e.id, e.group, e.name, (e.aka || []).join(' | ')])],
    Routines: [TABS.Routines, ...d.routines.map(r => [r.id, r.name, r.exercises.join(','), r.exercises.map(i => ex.get(i)?.name).join(', ')])],
    Week: [TABS.Week, ...DAY_NAMES.map((name, i) => [name, rt.get(d.week[i])?.name || 'Rest', d.week[i] || ''])],
    App: [TABS.App, ['version', 1], ['fresh', d.fresh ? 1 : 0], ['planHistory', JSON.stringify(d.planHistory)],
      ['override', JSON.stringify(d.override || {})], ['extra', JSON.stringify(d.extra || {})]],
  };
}

/** Rows → app data. `loose` keeps rows we can't read (your own notes), so a rewrite never deletes them. */
export function fromRows(tabs) {
  const loose = {};
  const read = (name, fn) => {
    const [head = [], ...rows] = tabs[name];
    const at = head.map(key);
    const missing = TABS[name].filter(c => !at.includes(key(c)) && !/ID$|Old Names|^Sets$|^Exercises$/.test(c));
    if (missing.length) throw new Error(`The “${name}” tab is missing the column “${missing[0]}”. Restore the first row of that tab, then sync again.`);
    for (const r of rows) {
      if (!r.some(c => c !== '' && c != null)) continue;
      const get = c => { const i = at.indexOf(key(c)); return i < 0 ? '' : r[i] ?? ''; };
      if (fn(get) === false) (loose[name] ||= []).push(r);
    }
  };
  const app = {};
  read('App', g => { app[g('Key')] = g('Value'); });
  const json = (v, fallback) => { try { return JSON.parse(v) ?? fallback; } catch { return fallback; } };

  const exercises = [], byId = new Map(), byName = new Map();
  const addEx = (id, name, group, aka) => {
    const x = { id, name, group: group || 'Other', ...(aka?.length ? { aka } : {}) };
    exercises.push(x); byId.set(id, x); byName.set(key(name), x); return x;
  };
  read('Exercises', g => {
    const name = clean(g('Exercise Name'));
    if (!name) return false;
    addEx(clean(g('ID')) || 'x-' + key(name), name, clean(g('Muscle Group')), String(g('Old Names')).split('|').map(clean).filter(Boolean));
  });

  const log = [], seen = new Set();
  read('Workout Log', g => {
    const date = day(g('Date')), name = clean(g('Exercise Name'));
    const sets = [];
    for (let i = 1; i <= 30; i++) { const r = num(g(`Rep ${i}`)); if (r !== null) sets.push({ w: num(g(`Weight ${i}`)) ?? 0, r }); }
    if (!date || !name || !sets.length) return false;
    const x = byId.get(clean(g('Exercise ID'))) || byName.get(key(name)) || addEx(clean(g('Exercise ID')) || 'x-' + key(name), name, clean(g('Muscle Group')));
    let id = clean(g('Entry ID')) || `r-${date}-${x.id}`;
    while (seen.has(id)) id += '+';                                   // a row copied by hand keeps its own id
    seen.add(id); log.push({ id, date, exId: x.id, sets });
  });

  const weights = [];
  read('Weight', g => {
    const date = day(g('Date')), kg = num(g('Weight'));
    if (!date || kg === null) return false;
    weights.push({ person: clean(g('Person')) || 'Me', date, kg });
  });
  const routines = [];
  read('Routines', g => {
    const id = clean(g('ID')), name = clean(g('Routine'));
    if (!id || !name) return false;
    routines.push({ id, name, exercises: String(g('Exercise IDs')).split(',').map(clean).filter(i => byId.has(i)) });
  });
  const week = Array(7).fill(null);
  read('Week', g => { const i = DAY_NAMES.indexOf(clean(g('Day'))); if (i >= 0) week[i] = routines.find(r => r.id === g('Routine ID'))?.id || null; });

  return {
    data: { exercises, log, weights, routines, week, planHistory: json(app.planHistory, []), override: json(app.override, {}), extra: json(app.extra, {}),
      sample: false, ...(Number(app.fresh) ? { fresh: true } : {}) },
    initialised: !!app.version, loose,
  };
}

/** Stable text of any value, so equal things compare equal whatever their key order. */
export const stable = v => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x)) ?? '';

/**
 * Three-way merge. `base` is what this device and the sheet last agreed on. Anything changed here since then wins;
 * everything else follows the sheet (edits and deletes made on another device or in Google Sheets).
 */
export function merge3(base, mine, theirs) {
  const pick = (b, m, t) => (stable(m) === stable(b) ? t : m);
  const list = (f, id) => {
    const map = a => new Map((a || []).map(x => [id(x), x]));
    const b = map(base[f]), m = map(mine[f]), t = map(theirs[f]);
    return [...new Set([...m.keys(), ...t.keys()])].map(k => pick(b.get(k), m.get(k), t.get(k))).filter(x => x !== undefined);
  };
  const obj = f => Object.fromEntries([...new Set([...Object.keys(mine[f] || {}), ...Object.keys(theirs[f] || {})])]
    .map(k => [k, pick(base[f]?.[k], mine[f]?.[k], theirs[f]?.[k])]).filter(([, v]) => v !== undefined));
  const exercises = list('exercises', x => x.id), have = new Set(exercises.map(e => e.id));
  // An exercise deleted on one device but logged on another must stay, or the log row would lose its name.
  const log = list('log', x => x.id);
  for (const e of log) if (!have.has(e.exId)) {
    const x = [...(mine.exercises || []), ...(theirs.exercises || [])].find(y => y.id === e.exId);
    if (x) { exercises.push(x); have.add(x.id); }
  }
  const fresh = pick(base.fresh, mine.fresh, theirs.fresh);
  return {
    exercises, log,
    weights: list('weights', w => w.person + '|' + w.date),
    routines: list('routines', r => r.id),
    week: pick(base.week, mine.week, theirs.week),
    planHistory: pick(base.planHistory, mine.planHistory, theirs.planHistory),
    override: obj('override'), extra: obj('extra'),
    sample: false, ...(fresh ? { fresh: true } : {}),
  };
}
