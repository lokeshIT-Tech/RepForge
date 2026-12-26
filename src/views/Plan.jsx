import { useState } from 'react';
import { Icon, Tabs, Sheet } from '../ui.jsx';
import { update } from '../store.js';
import * as act from '../actions.js';
import { planFromHistory } from '../plans.js';
import { clean, key, groupsOf } from '../model.js';
import { DAY_NAMES } from '../dates.js';
import Picker from './Picker.jsx';

export default function Plan({ data, exById }) {
  const [tab, setTab] = useState('week'), [picking, setPicking] = useState(null), [editing, setEditing] = useState(null);
  const change = (id, fn) => update(d => act.changeRoutine(d, id, fn));
  const move = (r, i, by) => change(r.id, x => { const a = [...x.exercises]; [a[i], a[i + by]] = [a[i + by], a[i]]; return { ...x, exercises: a }; });
  const applyPlan = plan => { update(d => act.applySplit(d, plan)); setTab('week'); };
  const groups = [...new Set(data.exercises.map(e => e.group))];
  const rebuild = () => {
    const plan = planFromHistory(data.exercises, data.log);
    if (!plan.routines.length) return alert('Not enough history yet: log a few weeks first.');
    if (confirm(data.routines.length ? 'Replace your routines and week with the ones found in your history?' : 'Create routines and a week from your logged history?')) applyPlan(plan);
  };

  return (
    <>
      <div className="page-head"><div><h1>Plan</h1><p className="sub">Your week, routines and exercises</p></div></div>
      <Tabs value={tab} onChange={setTab} options={[['week', 'Week'], ['routines', 'Routines'], ['exercises', 'Exercises']]} />

      {tab === 'week' && (
        <div className="card">
          <h2>Which routine on which day</h2>
          {!data.routines.length && <p className="muted small">No routines yet. <button className="link" onClick={() => setTab('routines')}>Create one</button>, then pick its days here.</p>}
          {DAY_NAMES.map((name, i) => {
            const r = data.routines.find(x => x.id === data.week[i]);
            return (
              <div className="week-row" key={name}>
                <b>{name}</b>
                <select className="field" value={r?.id || ''} aria-label={name} onChange={e => update(d => act.setWeek(d, d.week.map((v, j) => (j === i ? e.target.value || null : v))))}>
                  <option value="">Rest</option>
                  {data.routines.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <span className="muted small truncate">{r ? r.exercises.map(id => exById.get(id)?.name).filter(Boolean).join(', ') : 'No workout'}</span>
              </div>
            );
          })}
          {data.log.length > 0 && <button className="btn full mt" onClick={rebuild}>Build from my history</button>}
        </div>
      )}

      {tab === 'routines' && (
        <>
          {!data.routines.length && <p className="empty">No routines yet. Create your first one, for example “Push” or “Chest day”.</p>}
          <div className="cards">
            {data.routines.map(r => (
              <div className="card" key={r.id}>
                <div className="row gap">
                  <input className="title-input" defaultValue={r.name} key={r.name} aria-label="Routine name" onBlur={e => { const v = clean(e.target.value); if (v && v !== r.name) update(d => act.renameRoutine(d, r.id, v)); else e.target.value = r.name; }} />
                  <button className="icon-btn" aria-label={`Delete ${r.name}`} onClick={() => confirm(`Delete “${r.name}”? Logged workouts are kept.`) && update(d => act.deleteRoutine(d, r.id))}><Icon n="trash" /></button>
                </div>
                <p className="used">{act.daysOf(data, r.id).join(', ') || 'Not on any day yet: assign it in Week'}</p>
                {r.exercises.map((id, i) => (
                  <div className="ex-line" key={id}>
                    <span className="grow">{exById.get(id)?.name}<small>{exById.get(id)?.group}</small></span>
                    <button className="icon-btn" disabled={i === 0} onClick={() => move(r, i, -1)} aria-label="Move up"><Icon n="up" /></button>
                    <button className="icon-btn" disabled={i === r.exercises.length - 1} onClick={() => move(r, i, 1)} aria-label="Move down"><Icon n="down" /></button>
                    <button className="icon-btn" onClick={() => change(r.id, x => ({ ...x, exercises: x.exercises.filter(v => v !== id) }))} aria-label="Remove"><Icon n="x" /></button>
                  </div>
                ))}
                <button className="btn full dashed" onClick={() => setPicking(r.id)}><Icon n="plus" /> Add exercise</button>
              </div>
            ))}
          </div>
          <button className="btn primary full" onClick={() => update(act.addRoutine)}><Icon n="plus" /> New routine</button>
        </>
      )}

      {tab === 'exercises' && (
        <>
          <button className="btn primary full" onClick={() => setEditing({ id: null, name: '', group: '' })}><Icon n="plus" /> New exercise</button>
          {!data.exercises.length && <p className="empty">No exercises yet. Add the ones you do.</p>}
          <div className="cards">
            {groups.map(g => (
              <div className="card" key={g}>
                <h2>{g} <span className="count">{data.exercises.filter(e => e.group === g).length}</span></h2>
                {data.exercises.filter(e => e.group === g).map(e => (
                  <div className="ex-line" key={e.id}><span className="grow">{e.name}<small>{act.routinesWith(data, e.id).join(' · ') || 'Not in a routine'}</small></span><button className="icon-btn" onClick={() => setEditing(e)} aria-label={`Edit ${e.name}`}><Icon n="edit" /></button></div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}

      {picking && <Picker data={data} exclude={data.routines.find(r => r.id === picking)?.exercises} onPick={id => change(picking, r => ({ ...r, exercises: [...r.exercises, id] }))} onClose={() => setPicking(null)} />}
      {editing && <EditExercise data={data} ex={editing} groups={groupsOf(data.exercises)} onClose={() => setEditing(null)} />}
    </>
  );
}

function EditExercise({ data, ex, groups, onClose }) {
  const [name, setName] = useState(ex.name), [group, setGroup] = useState(ex.group), [error, setError] = useState('');
  const used = data.log.filter(e => e.exId === ex.id).length;
  return (
    <Sheet title={ex.id ? 'Edit exercise' : 'New exercise'} onClose={onClose}>
      {close => (
        <>
          <label className="lbl">Name<input className="field" value={name} onChange={e => { setName(e.target.value); setError(''); }} /></label>
          <label className="lbl">Muscle group<input className="field" list="groups" value={group} onChange={e => setGroup(e.target.value)} /></label>
          <datalist id="groups">{groups.map(g => <option key={g} value={g} />)}</datalist>
          {error && <p className="neg small">{error}</p>}
          <div className="row gap mt">
            {ex.id && <button className="btn danger" aria-label="Delete exercise" onClick={() => {
              if (used) return setError(`It has ${used} logged entries, so it can’t be deleted. Rename it instead.`);
              update(d => act.deleteExercise(d, ex.id)); close();
            }}><Icon n="trash" /></button>}
            <button className="btn primary full" onClick={() => {
              if (!clean(name) || !clean(group)) return setError('Enter a name and a muscle group.');
              if (data.exercises.some(e => e.id !== ex.id && key(e.name) === key(name))) return setError('An exercise with this name already exists.');
              update(d => act.saveExercise(d, { id: ex.id, name, group })); close();
            }}>Save</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
