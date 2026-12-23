import { useState } from 'react';
import { Icon, Seg } from '../ui.jsx';
import { byDate, setText, volume, fmt, sessions } from '../model.js';
import { today, addMonths, nice } from '../dates.js';
import { exportLog } from '../files.js';
import ExerciseSheet from './ExerciseSheet.jsx';

export default function History({ data, exById }) {
  const t = today();
  const first = data.log.reduce((a, e) => (e.date < a ? e.date : a), t);
  const [tab, setTab] = useState('log'), [from, setFrom] = useState(addMonths(t, -1)), [to, setTo] = useState(t);
  const [group, setGroup] = useState(''), [exId, setExId] = useState(''), [limit, setLimit] = useState(15), [open, setOpen] = useState(null);
  const groups = [...new Set(data.exercises.map(e => e.group))];
  const found = data.log.filter(e => e.date >= from && e.date <= to && (!group || exById.get(e.exId)?.group === group) && (!exId || e.exId === exId));
  const days = [...byDate(found)].sort((a, b) => b[0].localeCompare(a[0]));
  const quick = [['1M', 1], ['3M', 3], ['6M', 6], ['1Y', 12], ['All', 0]];
  const name = `repforge_${from}_to_${to}`;

  return (
    <>
      <div className="page-head"><div><p className="eyebrow">Everything you’ve lifted</p><h1>History</h1></div></div>
      <Seg value={tab} onChange={setTab} options={[['log', 'Search by date'], ['last', 'Last by muscle']]} />

      {tab === 'log' && (
        <>
          <div className="card">
            <div className="filter-chips">
              {quick.map(([l, n]) => {
                const f = n ? addMonths(t, -n) : first;
                return <button key={l} className={from === f && to === t ? 'on' : ''} onClick={() => { setFrom(f); setTo(t); setLimit(15); }}>{l}</button>;
              })}
            </div>
            <div className="filters">
              <label className="lbl">From<input type="date" className="field" value={from} max={to} onChange={e => e.target.value && setFrom(e.target.value)} /></label>
              <label className="lbl">To<input type="date" className="field" value={to} min={from} onChange={e => e.target.value && setTo(e.target.value)} /></label>
              <label className="lbl">Muscle group<select className="field" value={group} onChange={e => { setGroup(e.target.value); setExId(''); }}><option value="">All</option>{groups.map(g => <option key={g}>{g}</option>)}</select></label>
              <label className="lbl">Exercise<select className="field" value={exId} onChange={e => setExId(e.target.value)}><option value="">All</option>{data.exercises.filter(e => !group || e.group === group).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
            </div>
          </div>
          <div className="stats four">
            <div className="card"><p className="eyebrow">Workouts</p><p className="mid">{days.length}</p></div>
            <div className="card"><p className="eyebrow">Entries</p><p className="mid">{fmt(found.length)}</p></div>
            <div className="card"><p className="eyebrow">Sets</p><p className="mid">{fmt(found.reduce((a, e) => a + e.sets.length, 0))}</p></div>
            <div className="card"><p className="eyebrow">Volume</p><p className="mid">{fmt(Math.round(found.reduce((a, e) => a + volume(e), 0)))}<small> kg</small></p></div>
          </div>
          <div className="row gap">
            <button className="btn full" disabled={!found.length} onClick={() => exportLog(found, exById, name, 'xlsx')}><Icon n="download" /> Excel</button>
            <button className="btn full" disabled={!found.length} onClick={() => exportLog(found, exById, name, 'csv')}><Icon n="download" /> CSV</button>
          </div>
          <div className="cards mt">
            {days.slice(0, limit).map(([d, list]) => (
              <div className="card" key={d}>
                <div className="row between"><h2>{nice(d)}</h2><span className="tag">{[...new Set(list.map(e => exById.get(e.exId)?.group))].slice(0, 3).join(' · ')}</span></div>
                {list.map(e => (
                  <button className="hist" key={e.id} onClick={() => setOpen({ id: e.exId, date: d })}>
                    <span>{exById.get(e.exId)?.name}</span>
                    <span className="chips">{e.sets.map((s, i) => <span key={i}>{setText(s)}</span>)}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          {!days.length && <p className="empty">No workouts between these dates.</p>}
          {days.length > limit && <button className="btn full" onClick={() => setLimit(limit + 30)}>Show more ({days.length - limit} days left)</button>}
        </>
      )}

      {tab === 'last' && (
        <div className="cards">
          {groups.map(g => {
            const mine = data.log.filter(e => exById.get(e.exId)?.group === g);
            if (!mine.length) return null;
            const d = mine.reduce((a, e) => (e.date > a ? e.date : a), '');
            return (
              <div className="card" key={g}>
                <div className="row between"><h2>{g}</h2><span className="muted small">{nice(d)}</span></div>
                {[...new Set(mine.filter(e => e.date === d).map(e => e.exId))].map(id => (
                  <button className="hist" key={id} onClick={() => setOpen({ id, date: d })}>
                    <span>{exById.get(id)?.name}</span>
                    <span className="chips">{sessions(mine, id)[0].sets.map((s, i) => <span key={i}>{setText(s)}</span>)}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}
      {open && <ExerciseSheet data={data} ex={exById.get(open.id)} date={open.date} onClose={() => setOpen(null)} />}
    </>
  );
}
