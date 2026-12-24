import { useState } from 'react';
import { Icon, Tabs, Sheet } from '../ui.jsx';
import { update, setWeek } from '../store.js';
import { TEMPLATES, applyTemplate, planFromHistory } from '../plans.js';
import { uid, clean, key } from '../model.js';
import { DAY_NAMES } from '../dates.js';
import Picker from './Picker.jsx';

export default function Plan({ data, exById }) {
  const [tab, setTab] = useState('week'), [picking, setPicking] = useState(null), [editing, setEditing] = useState(null);
  const change = (id, fn) => update(d => ({ routines: d.routines.map(r => (r.id === id ? fn(r) : r)) }));
  const move = (r, i, by) => change(r.id, x => { const a = [...x.exercises]; [a[i], a[i + by]] = [a[i + by], a[i]]; return { ...x, exercises: a }; });
  const applyPlan = plan => { update({ exercises: plan.exercises || data.exercises, override: {} }); setWeek(plan.week, plan.routines); setTab('week'); };
  const groups = [...new Set(data.exercises.map(e => e.group))];

  return (
    <>
      <div className="page-head"><div><h1>Plan</h1><p className="sub">Your split, routines and exercises</p></div></div>
      <Tabs value={tab} onChange={setTab} options={[['week', 'Week'], ['routines', 'Routines'], ['exercises', 'Exercises'], ['splits', 'Splits']]} />

      {tab === 'week' && (
        <div className="card">
          <h2>Which routine on which day</h2>
          {DAY_NAMES.map((name, i) => {
            const r = data.routines.find(x => x.id === data.week[i]);
            return (
              <div className="week-row" key={name}>
                <b>{name}</b>
                <select className="field" value={r?.id || ''} aria-label={name} onChange={e => setWeek(data.week.map((v, j) => (j === i ? e.target.value || null : v)))}>
                  <option value="">Rest</option>
                  {data.routines.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <span className="muted small truncate">{r ? r.exercises.map(id => exById.get(id)?.name).filter(Boolean).join(', ') : 'No workout'}</span>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'routines' && (
        <>
          <div className="cards">
            {data.routines.map(r => (
              <div className="card" key={r.id}>
                <div className="row gap">
                  <input className="title-input" defaultValue={r.name} key={r.name} aria-label="Routine name" onBlur={e => { const v = clean(e.target.value); if (v) change(r.id, x => ({ ...x, name: v })); else e.target.value = r.name; }} />
                  <button className="icon-btn" aria-label={`Delete ${r.name}`} onClick={() => confirm(`Delete “${r.name}”? Logged workouts are kept.`) && setWeek(data.week.map(v => (v === r.id ? null : v)), data.routines.filter(x => x.id !== r.id))}><Icon n="trash" /></button>
                </div>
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
          <button className="btn primary full" onClick={() => update(d => ({ routines: [...d.routines, { id: uid(), name: 'New routine', exercises: [] }] }))}><Icon n="plus" /> New routine</button>
        </>
      )}

      {tab === 'exercises' && (
        <>
          <button className="btn primary full" onClick={() => setEditing({ id: null, name: '', group: groups[0] || 'Chest' })}><Icon n="plus" /> New exercise</button>
          <div className="cards">
            {groups.map(g => (
              <div className="card" key={g}>
                <h2>{g} <span className="count">{data.exercises.filter(e => e.group === g).length}</span></h2>
                {data.exercises.filter(e => e.group === g).map(e => (
                  <div className="ex-line" key={e.id}><span className="grow">{e.name}</span><button className="icon-btn" onClick={() => setEditing(e)} aria-label={`Edit ${e.name}`}><Icon n="edit" /></button></div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'splits' && (
        <div className="cards">
          {Object.entries(TEMPLATES).map(([id, tpl]) => (
            <div className="card" key={id}>
              <h2>{tpl.label}</h2><p className="muted small">{tpl.hint}</p>
              <button className="btn full" onClick={() => confirm(`Replace your routines and week with ${tpl.label}? Logged workouts are kept.`) && applyPlan(applyTemplate(tpl, data.exercises))}>Use this split</button>
            </div>
          ))}
          <div className="card">
            <h2>From my history</h2><p className="muted small">Rebuilds the week from what you actually did recently.</p>
            <button className="btn full" onClick={() => {
              const plan = planFromHistory(data.exercises, data.log);
              if (!plan.routines.length) return alert('Not enough history yet: log a few weeks first.');
              if (confirm('Replace your routines and week with the ones found in your history?')) applyPlan(plan);
            }}>Rebuild</button>
          </div>
        </div>
      )}

      {picking && <Picker data={data} exclude={data.routines.find(r => r.id === picking)?.exercises} onPick={id => change(picking, r => ({ ...r, exercises: [...r.exercises, id] }))} onClose={() => setPicking(null)} />}
      {editing && <EditExercise data={data} ex={editing} groups={groups} onClose={() => setEditing(null)} />}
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
              update(d => ({ exercises: d.exercises.filter(e => e.id !== ex.id), routines: d.routines.map(r => ({ ...r, exercises: r.exercises.filter(v => v !== ex.id) })) })); close();
            }}><Icon n="trash" /></button>}
            <button className="btn primary full" onClick={() => {
              if (!clean(name) || !clean(group)) return setError('Enter a name and a muscle group.');
              if (data.exercises.some(e => e.id !== ex.id && key(e.name) === key(name))) return setError('An exercise with this name already exists.');
              const x = { id: ex.id || uid(), name: clean(name), group: clean(group) };
              update(d => ({ exercises: ex.id ? d.exercises.map(e => (e.id === ex.id ? x : e)) : [...d.exercises, x] })); close();
            }}>Save</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
