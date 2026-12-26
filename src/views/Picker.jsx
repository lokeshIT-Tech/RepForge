import { useState } from 'react';
import { Sheet, Icon } from '../ui.jsx';
import { update } from '../store.js';
import { uid, clean, key, groupsOf } from '../model.js';

/** Choose an exercise from your list (by muscle group), or add a new one. */
export default function Picker({ data, exclude = [], onPick, onClose }) {
  const groups = [...new Set(data.exercises.map(e => e.group))];
  const [q, setQ] = useState(''), [group, setGroup] = useState(''), [newGroup, setNewGroup] = useState(groups[0] || 'Chest'), all = groupsOf(data.exercises);
  const list = data.exercises.filter(e => !exclude.includes(e.id) && (!group || e.group === group) && key(e.name).includes(key(q)));
  const exists = data.exercises.some(e => key(e.name) === key(q));
  return (
    <Sheet title="Add exercise" onClose={onClose}>
      {close => (
        <>
          <input className="field" placeholder="Search or type a new name" value={q} onChange={e => setQ(e.target.value)} />
          <div className="filter-chips">
            {['', ...groups].map(g => <button key={g} className={g === group ? 'on' : ''} onClick={() => setGroup(g)}>{g || 'All'}</button>)}
          </div>
          {clean(q) && !exists && (
            <div className="row gap">
              <select className="field" value={newGroup} onChange={e => setNewGroup(e.target.value)} aria-label="Muscle group">{all.map(g => <option key={g}>{g}</option>)}</select>
              <button className="btn primary" onClick={() => {
                const x = { id: uid(), name: clean(q), group: newGroup };
                update(d => ({ exercises: [...d.exercises, x] })); onPick(x.id); close();
              }}>Create</button>
            </div>
          )}
          {!data.exercises.length && !clean(q) && <p className="muted small">Type the exercise name above to create your first one.</p>}
          <ul className="list">
            {list.map(e => <li key={e.id}><button onClick={() => { onPick(e.id); close(); }}><span className="grow">{e.name}<small>{e.group}</small></span><Icon n="plus" /></button></li>)}
          </ul>
        </>
      )}
    </Sheet>
  );
}
