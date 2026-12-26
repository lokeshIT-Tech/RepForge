// Read your Excel sheets (same layout as your Google Sheet) and write exports.
import { uid, clean, key } from './model.js';
import { iso, weekday, today } from './dates.js';
import { planFromHistory } from './plans.js';

let loading;
const XLSX = () => (loading ||= new Promise((ok, bad) => {
  const s = document.createElement('script');
  s.src = './vendor/xlsx.full.min.js'; s.onload = () => ok(window.XLSX); s.onerror = () => { loading = null; bad(new Error('Could not load the Excel reader')); };
  document.head.appendChild(s);
}));

// Same exercise written two ways in the sheet → one name
const ALIAS = { 'dumbbell read delt fly': 'Dumbbell Rear Delt Fly', 'dumbbell real delt fly': 'Dumbbell Rear Delt Fly', 'flat barbell press': 'Flat Barbell Press' };
const excelDate = v => {
  if (typeof v === 'number') { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return d.toISOString().slice(0, 10); }
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(clean(v));
  if (m) return m[1];
  const p = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(clean(v));
  return p ? iso(new Date(+p[3], +p[2] - 1, +p[1], 12)) : null;
};
const num = v => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);

/** Returns { exercises, log, weights, skipped[] } from one or more .xlsx / .json files. */
export async function readFiles(files) {
  const out = { exercises: [], log: [], weights: [], skipped: [], backup: null };
  const ex = new Map();
  const exercise = (name, group) => {
    name = ALIAS[key(name)] || clean(name);
    let x = ex.get(key(name));
    if (!x) { x = { id: uid(), name, group: clean(group) || 'Other' }; ex.set(key(name), x); out.exercises.push(x); }
    return x;
  };
  for (const file of files) {
    if (file.name.endsWith('.json')) {
      const b = JSON.parse(await file.text());
      if (![b.log, b.exercises, b.weights, b.routines, b.week, b.planHistory].every(Array.isArray)) throw new Error(`${file.name} is not a RepForge backup`);
      out.backup = b; continue;
    }
    const X = await XLSX();
    const wb = X.read(await file.arrayBuffer());
    for (const name of wb.SheetNames) {
      const rows = X.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null });
      const hi = rows.slice(0, 5).findIndex(r => r.some(c => key(c) === 'date'));
      if (hi < 0) continue;
      const head = rows[hi].map(key), col = h => head.indexOf(h);
      if (col('muscle group') >= 0 && col('exercise name') >= 0) {
        if (key(name) === 'entry form') continue;                 // the typing form, not data
        const pairs = head.map((h, i) => (/^weight \d+$/.test(h) ? [i, col('rep ' + h.split(' ')[1])] : null)).filter(Boolean);
        rows.slice(hi + 1).forEach((r, i) => {
          const date = excelDate(r[col('date')]), exName = clean(r[col('exercise name')]);
          const sets = pairs.map(([w, rp]) => ({ w: num(r[w]), r: num(r[rp]) })).filter(s => s.r !== null).map(s => ({ w: s.w ?? 0, r: s.r }));
          if (date && exName && sets.length) out.log.push({ id: uid(), date, exId: exercise(exName, r[col('muscle group')]).id, sets });
          else if (r.some(c => c !== null && c !== '' && c !== false)) out.skipped.push(`${name} row ${hi + i + 2}: ${r.filter(c => c !== null && c !== false).join(' ')}`);
        });
      } else if (head.includes('weight')) {
        rows.slice(hi + 1).forEach(r => {
          const date = excelDate(r[col('date')]), kg = num(r[col('weight')]);
          if (date && kg !== null) out.weights.push({ person: clean(name), date, kg });
        });
      }
    }
    // Exercises you listed but haven't logged yet
    const lib = wb.Sheets['Exercise List'];
    if (lib) X.utils.sheet_to_json(lib, { header: 1, defval: null }).slice(1).forEach(([group, ...names]) => names.forEach(n => group && clean(n) && exercise(n, group)));
  }
  return out;
}

/**
 * Turn what was read into the new app data. A first import replaces the demo data. Later imports add the file's rows
 * and keep anything you logged in the app that the file doesn't have, plus your plan.
 */
export function merged(current, read) {
  if (read.backup) return { ...read.backup, sample: false };
  if (!read.log.length && !read.weights.length) return current;
  if (current.sample || (current.fresh && !current.log.length && !current.weights.length)) {
    let next = { ...current, fresh: false, log: [], weights: read.weights, override: {}, planHistory: [{ from: today(), days: current.week.map(Boolean) }], sample: false };
    if (read.log.length) {
      const plan = planFromHistory(read.exercises, read.log);
      const first = read.log.reduce((a, e) => (e.date < a ? e.date : a), today());
      next = { ...next, exercises: read.exercises, log: read.log, ...plan, planHistory: [{ from: first, days: plan.week.map(Boolean) }] };
    }
    return next;
  }
  const exercises = [...current.exercises], byName = new Map(), ids = new Map();
  for (const e of exercises) for (const n of [...(e.aka || []), e.name]) byName.set(key(n), e.id);
  for (const e of read.exercises) {
    if (!byName.has(key(e.name))) { exercises.push(e); byName.set(key(e.name), e.id); }
    ids.set(e.id, byName.get(key(e.name)));
  }
  const rows = read.log.map(e => ({ ...e, exId: ids.get(e.exId) }));
  const inFile = new Set(rows.map(e => e.date + e.exId)), weighed = new Set(read.weights.map(w => key(w.person) + w.date));
  return {
    ...current, exercises,
    log: [...current.log.filter(e => !inFile.has(e.date + e.exId)), ...rows],
    weights: [...current.weights.filter(w => !weighed.has(key(w.person) + w.date)), ...read.weights],
  };
}

const rowsFor = (entries, exById) => {
  const n = Math.max(3, ...entries.map(e => e.sets.length)), seq = [...Array(n).keys()];
  const head = ['Date', 'Muscle Group', 'Exercise Name', 'Sets', ...seq.map(i => `Weight ${i + 1}`), ...seq.map(i => `Rep ${i + 1}`)];
  return [head, ...[...entries].sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, exById.get(e.exId)?.group, exById.get(e.exId)?.name, e.sets.length,
    ...seq.map(i => e.sets[i]?.w ?? ''), ...seq.map(i => e.sets[i]?.r ?? '')])];
};
export function save(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export async function exportLog(entries, exById, name, type) {
  const X = await XLSX(), wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet(rowsFor(entries, exById));
  if (type === 'csv') return save(name + '.csv', new Blob(['\ufeff' + X.utils.sheet_to_csv(ws)], { type: 'text/csv' }));
  ws['!cols'] = [{ wch: 11 }, { wch: 13 }, { wch: 32 }];
  X.utils.book_append_sheet(wb, ws, 'Data Log');
  X.writeFile(wb, name + '.xlsx');
}
