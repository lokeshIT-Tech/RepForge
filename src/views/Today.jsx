import { useEffect, useState } from 'react';
import { Icon, Sheet } from '../ui.jsx';
import { update } from '../store.js';
import { byDate, routineFor, sessions, dayStatus, streak, summary, volume, fmt } from '../model.js';
import { today, addDays, weekday, nice, short, iso, monthLabel, DAYS } from '../dates.js';
import ExerciseSheet from './ExerciseSheet.jsx';
import Picker from './Picker.jsx';

export default function Today({ data, exById }) {
  const t = today();
  const [picked, setDate] = useState(null), [open, setOpen] = useState(null), [picking, setPicking] = useState(false), [day, setDay] = useState(null);
  const date = picked || t;
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(n => n + 1); addEventListener('focus', f); document.addEventListener('visibilitychange', f); return () => { removeEventListener('focus', f); document.removeEventListener('visibilitychange', f); }; }, []);
  const days = byDate(data.log);
  const entries = days.get(date) || [];
  const routine = routineFor(data, date, entries);
  const ids = [...new Set([...(routine?.exercises || []), ...entries.map(e => e.exId), ...(data.extra?.[date] || [])])].filter(id => exById.has(id));
  const doneCount = ids.filter(id => entries.some(e => e.exId === id)).length;
  const first = data.log.reduce((a, e) => (!a || e.date < a ? e.date : a), null);

  const todays = ids.flatMap(id => entries.filter(e => e.exId === id));
  const setCount = todays.reduce((a, e) => a + e.sets.length, 0);
  const vol = Math.round(todays.reduce((a, e) => a + volume(e), 0));

  return (
    <>
      <div className="dash">
        <section>
          <div className="card hero">
            <div className="row between">
              <p className="eyebrow">{date === t ? 'Today’s workout' : 'Workout'}</p>
              <span className="small muted">{nice(date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </div>
            <p className="hero-title">{routine?.name || (entries.length ? 'Workout' : 'Rest day')}</p>
            <div className="figures">
              <div><p className="eyebrow">Exercises</p><p className="mid">{doneCount}<small> / {ids.length}</small></p></div>
              <div><p className="eyebrow">Sets</p><p className="mid">{setCount}</p></div>
              <div><p className="eyebrow">Volume</p><p className="mid">{fmt(vol)}<small> kg</small></p></div>
            </div>
            <div className="progress"><span style={{ width: ids.length ? (doneCount / ids.length) * 100 + '%' : 0 }} /></div>
            <div className="row between gap">
              <select className="pick" aria-label="Change routine" value={routine?.id || ''} onChange={e => update(d => ({ override: { ...d.override, [date]: e.target.value } }))}>
                <option value="">Rest / free workout</option>
                {data.routines.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              {date !== t ? <button className="link" onClick={() => setDate(null)}>Back to today</button> : <a className="link" href="#/progress">Progress →</a>}
            </div>
          </div>

          <div className="quick">
            <button onClick={() => setPicking(true)}><span className="qi"><Icon n="plus" /></span>Exercise</button>
            <a href="#/weight"><span className="qi g"><Icon n="weight" /></span>Weight</a>
            <a href="#/history"><span className="qi a"><Icon n="history" /></span>History</a>
            <a href="#/plan"><span className="qi r"><Icon n="plan" /></span>Plan</a>
          </div>

          <p className="eyebrow section-head">Exercises</p>
          <div className="card flush">
            {ids.map(id => {
              const ex = exById.get(id), mine = entries.filter(e => e.exId === id).flatMap(e => e.sets);
              const last = sessions(data.log, id).find(s => s.date < date);
              return (
                <button className={'ex' + (mine.length ? ' done' : '')} key={id} onClick={() => setOpen(id)}>
                  <span className="tick">{mine.length ? <Icon n="check" /> : null}</span>
                  <span className="grow">
                    <b>{ex.name}</b>
                    <small>{mine.length ? summary(mine) : last ? `Last ${short(last.date)}: ${summary(last.sets)}` : 'Not logged yet'}</small>
                  </span>
                  <Icon n="right" c="chev" />
                </button>
              );
            })}
            {!ids.length && <p className="empty">No workout planned. Choose a routine or add an exercise.</p>}
          </div>
          <button className="btn full dashed" onClick={() => setPicking(true)}><Icon n="plus" /> Add exercise</button>
        </section>

        <aside>
          <Calendar data={data} days={days} first={first} selected={date} onPick={d => (d === t ? setDate(null) : setDay(d))} />
          <WeekCard data={data} days={days} first={first} exById={exById} />
        </aside>
      </div>

      {open && exById.has(open) && <ExerciseSheet data={data} ex={exById.get(open)} date={date} onClose={() => setOpen(null)} />}
      {picking && <Picker data={data} exclude={ids} onPick={id => update(d => ({ extra: { ...d.extra, [date]: [...(d.extra?.[date] || []), id] } }))} onClose={() => setPicking(false)} />}
      {day && (
        <Sheet title={nice(day)} sub={days.has(day) ? `${days.get(day).length} exercises logged` : dayStatus(data, days, first, day) === 'missed' ? 'Missed: nothing logged' : 'Nothing logged'} onClose={() => setDay(null)}>
          {close => (
            <>
              <ul className="list">
                {(days.get(day) || []).map(e => <li key={e.id}><div><span className="grow">{exById.get(e.exId)?.name}<small>{summary(e.sets)}</small></span></div></li>)}
              </ul>
              <button className="btn primary full" onClick={() => { setDate(day); close(); scrollTo(0, 0); }}>{days.has(day) ? 'Edit this day' : 'Log a workout for this day'}</button>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}

function Calendar({ data, days, first, selected, onPick }) {
  const t = today();
  const [ym, setYm] = useState(t.slice(0, 7));
  const [y, m] = ym.split('-').map(Number);
  const length = new Date(y, m, 0).getDate();
  const cells = Array.from({ length }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
  const status = cells.map(d => dayStatus(data, days, first, d));
  const count = s => status.filter(x => x === s).length;
  const shift = n => setYm(iso(new Date(y, m - 1 + n, 1, 12)).slice(0, 7));
  return (
    <div className="card">
      <div className="row between">
        <h2>{monthLabel(ym)}</h2>
        <div className="row">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><Icon n="left" /></button>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month" disabled={ym >= t.slice(0, 7)}><Icon n="right" /></button>
        </div>
      </div>
      <div className="cal">
        {DAYS.map(d => <span className="dow" key={d}>{d[0]}</span>)}
        {Array.from({ length: weekday(ym + '-01') }, (_, i) => <span key={'b' + i} />)}
        {cells.map((d, i) => (
          <button key={d} className={`day ${status[i]}${d === t ? ' is-today' : ''}${d === selected ? ' sel' : ''}`} disabled={d > t} onClick={() => onPick(d)} aria-label={`${nice(d)}: ${status[i]}`}>
            {i + 1}<i>{status[i] === 'done' ? '✓' : status[i] === 'missed' ? '✕' : ''}</i>
          </button>
        ))}
      </div>
      <div className="legend">
        <span><em className="done" />Completed <b>{count('done')}</b></span>
        <span><em className="missed" />Missed <b>{count('missed')}</b></span>
        <span><em className="rest" />Rest</span>
      </div>
    </div>
  );
}

function WeekCard({ data, days, first, exById }) {
  const t = today(), monday = addDays(t, -weekday(t));
  const week = data.log.filter(e => e.date >= monday && e.date <= t);
  const bySet = {};
  data.log.filter(e => e.date > addDays(t, -7)).forEach(e => { const g = exById.get(e.exId)?.group; bySet[g] = (bySet[g] || 0) + e.sets.length; });
  const groups = Object.entries(bySet).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...groups.map(g => g[1]));
  return (
    <>
      <div className="stats two">
        <div className="card"><p className="eyebrow">Streak</p><p className="mid">{streak(data, days, first)}<small> days</small></p></div>
        <div className="card"><p className="eyebrow">This week</p><p className="mid">{new Set(week.map(e => e.date)).size}<small> workouts</small></p></div>
        <div className="card"><p className="eyebrow">Week volume</p><p className="mid">{fmt(Math.round(week.reduce((a, e) => a + volume(e), 0)))}<small> kg</small></p></div>
        <div className="card"><p className="eyebrow">All time</p><p className="mid">{days.size}<small> workouts</small></p></div>
      </div>
      <div className="card">
        <h2>Sets per muscle · last 7 days</h2>
        {groups.map(([g, n]) => <div className="hbar" key={g}><span>{g}</span><i><u style={{ width: (n / max) * 100 + '%' }} /></i><b>{n}</b></div>)}
        {!groups.length && <p className="muted small">Nothing logged in the last 7 days.</p>}
      </div>
    </>
  );
}
