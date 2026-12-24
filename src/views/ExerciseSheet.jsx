import { useState } from 'react';
import { Sheet, Icon, Chart } from '../ui.jsx';
import { update } from '../store.js';
import { sessions, uid, summary, volume, topWeight, fmt } from '../model.js';
import { nice, short, today } from '../dates.js';

/** Log one exercise on one date, with the previous sessions underneath. */
export default function ExerciseSheet({ data, ex, date, onClose }) {
  const all = sessions(data.log, ex.id);
  const current = all.find(s => s.date === date);
  const past = all.filter(s => s.date < date);
  const last = past[0];
  const best = all.reduce((m, s) => Math.max(m, topWeight(s)), 0);
  const blank = () => ({ w: '', r: '' });
  const [sets, setSets] = useState(() => current ? current.sets.map(s => ({ w: String(s.w), r: String(s.r) }))
    : Array.from({ length: last?.sets.length || 3 }, (_, i) => ({ w: last?.sets[i] ? String(last.sets[i].w) : '', r: '' })));
  const [error, setError] = useState('');
  const edit = (i, f, v) => { setError(''); setSets(sets.map((s, j) => (j === i ? { ...s, [f]: v.replace(',', '.') } : s))); };
  const others = d => d.log.filter(e => !(e.exId === ex.id && e.date === date));

  const save = close => {
    if (sets.some(s => s.r === '' && s.w !== '' && current)) return setError('Enter reps for every set, or remove the empty one with ✕.');
    const out = sets.filter(s => s.r !== '').map(s => ({ w: +s.w || 0, r: +s.r }));
    if (!out.length) return setError('Enter the reps for at least one set.');
    if (out.some(s => !(s.r >= 0 && s.w >= 0))) return setError('Weight and reps must be numbers, 0 or more.');
    update(d => ({ log: [...others(d), { id: current?.ids[0] || uid(), date, exId: ex.id, sets: out }] }));
    close();
  };

  return (
    <Sheet title={ex.name} sub={`${ex.group} · ${date === today() ? 'Today' : nice(date)}`} onClose={onClose}>
      {close => (
        <>
          <div className="sets">
            <div className="set-row head"><span>Set</span><span>Weight (kg)</span><span>Reps</span><span /></div>
            {sets.map((s, i) => (
              <div className="set-row" key={i}>
                <span className="set-n">{i + 1}</span>
                <input inputMode="decimal" aria-label={`Set ${i + 1} weight`} value={s.w} placeholder={last?.sets[i] ? String(last.sets[i].w) : '0'} onChange={e => edit(i, 'w', e.target.value)} />
                <input inputMode="numeric" aria-label={`Set ${i + 1} reps`} value={s.r} placeholder={last?.sets[i] ? String(last.sets[i].r) : '0'} onChange={e => edit(i, 'r', e.target.value)} />
                <button className="icon-btn" aria-label={`Remove set ${i + 1}`} disabled={sets.length === 1} onClick={() => setSets(sets.filter((_, j) => j !== i))}><Icon n="x" /></button>
              </div>
            ))}
          </div>
          <div className="row between gap set-actions">
            <button className="btn small" onClick={() => setSets([...sets, { w: sets.at(-1).w, r: '' }])}><Icon n="plus" /> Add set</button>
            {last && !current && <button className="btn small" onClick={() => setSets(last.sets.map(s => ({ w: String(s.w), r: String(s.r) })))}>Same as last time</button>}
          </div>
          {error && <p className="neg small" role="alert">{error}</p>}
          <div className="row gap mt">
            {current && <button className="btn danger" onClick={() => { if (confirm('Delete this entry?')) { update(d => ({ log: others(d) })); close(); } }}><Icon n="trash" /></button>}
            <button className="btn primary full" onClick={() => save(close)}>Save</button>
          </div>

          <h3 className="eyebrow">Previous 3 workouts</h3>
          {!past.length && <p className="muted small">First time logging this exercise.</p>}
          {past.slice(0, 3).map((s, i) => {
            const prev = past[i + 1], diff = prev ? volume(s) - volume(prev) : 0;
            return (
              <div className="prev" key={s.date}>
                <div className="row between"><b>{nice(s.date)}</b>{diff !== 0 && <span className={'small ' + (diff > 0 ? 'pos' : 'neg')}>{diff > 0 ? '▲' : '▼'} {fmt(Math.abs(diff))} kg volume</span>}</div>
                <p className="muted">{summary(s.sets)}</p>
              </div>
            );
          })}
          {all.length > 1 && <>
            <h3 className="eyebrow">Top weight per workout{best ? ` · best ${fmt(best)} kg` : ''}</h3>
            <Chart unit="kg" height={130} points={all.slice(0, 20).reverse().map(s => ({ label: short(s.date), value: topWeight(s) }))} />
          </>}
        </>
      )}
    </Sheet>
  );
}
