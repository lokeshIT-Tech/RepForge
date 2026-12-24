import { useState } from 'react';
import { Chart, Seg, Icon, Sheet } from '../ui.jsx';
import { update } from '../store.js';
import { clean } from '../model.js';
import { today, addMonths, nice, short } from '../dates.js';

export default function Weight({ data }) {
  const people = [...new Set(data.weights.map(w => w.person))];
  const [picked, setPicked] = useState(''), [range, setRange] = useState(6), [edit, setEdit] = useState(null), [limit, setLimit] = useState(20);
  const person = people.includes(picked) ? picked : people[0] || 'Me';
  const all = data.weights.filter(w => w.person === person).sort((a, b) => a.date.localeCompare(b.date));
  const from = range ? addMonths(today(), -range) : '';
  const shown = all.filter(w => w.date >= from);
  const last = all.at(-1);
  const change = shown.length > 1 ? shown.at(-1).kg - shown[0].kg : 0;
  const kg = n => n.toFixed(2);

  return (
    <>
      <div className="page-head">
        <div><h1>Body weight</h1><p className="sub">Weight monitor</p></div>
        <button className="btn primary small" onClick={() => setEdit({ person, date: today(), kg: '' })}><Icon n="plus" /> Add</button>
      </div>
      {people.length > 1 && <Seg value={person} onChange={setPicked} options={people.map(p => [p, p])} />}
      <div className="dash">
        <section>
          <div className="card">
            {last ? <>
              <p className="eyebrow">Latest · {nice(last.date)}</p>
              <p className="big">{kg(last.kg)}<small> kg</small></p>
              {shown.length > 1 && <p className="small muted">{change >= 0 ? '▲' : '▼'} {kg(Math.abs(change))} kg over this range</p>}
            </> : <p className="muted">No weight entries yet.</p>}
          </div>
          <Seg value={range} onChange={setRange} options={[[1, '1M'], [3, '3M'], [6, '6M'], [12, '1Y'], [0, 'All']]} />
          <div className="card"><Chart unit="kg" points={shown.map(w => ({ label: short(w.date), value: w.kg }))} height={220} /></div>
        </section>
        <aside>
          <div className="card">
            <h2>Entries <span className="count">{all.length}</span></h2>
            {[...all].reverse().slice(0, limit).map((w, i) => (
              <button className="kv" key={w.date + w.kg + i} onClick={() => setEdit({ ...w, kg: String(w.kg), old: w })}><span>{nice(w.date)}</span><b>{kg(w.kg)} kg</b></button>
            ))}
            {all.length > limit && <button className="btn full" onClick={() => setLimit(limit + 100)}>Show more</button>}
          </div>
        </aside>
      </div>
      {edit && <WeightSheet entry={edit} onSaved={setPicked} onClose={() => setEdit(null)} />}
    </>
  );
}

function WeightSheet({ entry, onSaved, onClose }) {
  const [form, setForm] = useState(entry), [error, setError] = useState('');
  const set = f => e => { setForm({ ...form, [f]: e.target.value }); setError(''); };
  const without = d => d.weights.filter(w => w !== entry.old);
  return (
    <Sheet title={entry.old ? 'Edit weight' : 'Add weight'} onClose={onClose}>
      {close => (
        <>
          <label className="lbl">Person<input className="field" value={form.person} onChange={set('person')} /></label>
          <label className="lbl">Date<input type="date" className="field" value={form.date} max={today()} onChange={set('date')} /></label>
          <label className="lbl">Weight (kg)<input className="field" inputMode="decimal" value={form.kg} onChange={set('kg')} autoFocus /></label>
          {error && <p className="neg small">{error}</p>}
          <div className="row gap mt">
            {entry.old && <button className="btn danger" aria-label="Delete" onClick={() => { if (confirm('Delete this entry?')) { update(d => ({ weights: without(d) })); close(); } }}><Icon n="trash" /></button>}
            <button className="btn primary full" onClick={() => {
              const v = +String(form.kg).replace(',', '.'), person = clean(form.person);
              if (!person || !form.date || !(v > 0 && v < 500)) return setError('Enter a name, date and a weight in kg.');
              update(d => ({ weights: [...without(d).filter(w => entry.old || w.person !== person || w.date !== form.date), { person, date: form.date, kg: v }] })); onSaved(person); close();
            }}>Save</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
