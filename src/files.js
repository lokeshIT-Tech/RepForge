// Read your Excel sheets (same layout as your Google Sheet) and write exports.
import { uid, clean, key } from './model.js';
import { iso } from './dates.js';
import { starter } from './seed.js';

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

/** Returns { exercises, log, weights, skipped[] } from .xlsx files. */
export async function readFiles(files) {
  const out = { exercises: [], log: [], weights: [], skipped: [] };
  const ex = new Map();
  const exercise = (name, group) => {
    name = ALIAS[key(name)] || clean(name);
    let x = ex.get(key(name));
    if (!x) { x = { id: uid(), name, group: clean(group) || 'Other' }; ex.set(key(name), x); out.exercises.push(x); }
    return x;
  };
  for (const file of files) {
    if (!/\.xlsx$/i.test(file.name)) throw new Error(`${file.name} is not an Excel (.xlsx) file.`);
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
          const filled = v => v !== null && v !== undefined && clean(v) !== '';
          const sets = [];
          let bad = 0;
          for (const [w, rp] of pairs) {
            if (!filled(r[w]) && !filled(r[rp])) continue;
            const kg = filled(r[w]) ? num(r[w]) : 0, reps = num(r[rp]);
            if (kg === null || kg < 0 || reps === null || reps < 1) { bad++; continue; }
            sets.push({ w: kg, r: Math.floor(reps) });            // full reps only
          }
          if (bad && date && exName) out.skipped.push(`${name} row ${hi + i + 2}: ${bad} set without a valid weight and reps`);
          if (date && exName && sets.length) out.log.push({ id: uid(), date, exId: exercise(exName, r[col('muscle group')]).id, sets });
          else if (!(bad && date && exName) && r.some(c => c !== null && c !== '' && c !== false)) out.skipped.push(`${name} row ${hi + i + 2}: ${r.filter(c => c !== null && c !== false).join(' ')}`);
        });
      } else if (head.includes('weight')) {
        rows.slice(hi + 1).forEach((r, i) => {
          if (!r.some(c => c !== null && c !== '')) return;
          const date = excelDate(r[col('date')]), kg = num(r[col('weight')]);
          const person = (col('person') >= 0 && clean(r[col('person')])) || (/^weight$/i.test(clean(name)) ? 'Me' : clean(name));
          if (date && kg !== null && kg > 0) out.weights.push({ person, date, kg });
          else out.skipped.push(`${name} row ${hi + i + 2}: needs a date and a weight`);
        });
      }
    }
    // Exercises you listed but haven't logged yet
    const lib = wb.Sheets['Exercise List'];
    if (lib) X.utils.sheet_to_json(lib, { header: 1, defval: null }).slice(1).forEach(([group, ...names]) => names.forEach(n => group && clean(n) && exercise(n, group)));
  }
  return out;
}

/** Add what was read to your data. The demo's sample data is thrown away first. Routines are never created for you. */
export function merged(data, read) {
  if (!read.log.length && !read.weights.length) return data;
  const current = data.sample ? starter() : data;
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

/** Everything you have, in the same layout the import reads. */
export async function exportAll(data, name) {
  const X = await XLSX(), wb = X.utils.book_new();
  const ws = X.utils.aoa_to_sheet(rowsFor(data.log, new Map(data.exercises.map(e => [e.id, e]))));
  ws['!cols'] = [{ wch: 11 }, { wch: 13 }, { wch: 32 }];
  X.utils.book_append_sheet(wb, ws, 'Workouts');
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Date', 'Weight', 'Person'], ...[...data.weights].sort((a, b) => a.date.localeCompare(b.date)).map(w => [w.date, w.kg, w.person])]), 'Weight');
  X.writeFile(wb, name + '.xlsx');
}
