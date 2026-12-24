import { useState } from 'react';
import { Chart, Seg } from '../ui.jsx';
import { sessions, topWeight, totalReps, volume, fmt } from '../model.js';
import { today, addMonths, short, nice, iso, parse } from '../dates.js';

export default function Progress({ data }) {
  const counts = {};
  data.log.forEach(e => (counts[e.exId] = (counts[e.exId] || 0) + 1));
  const logged = data.exercises.filter(e => counts[e.id]).sort((a, b) => counts[b.id] - counts[a.id]);
  const [picked, setPicked] = useState(''), [range, setRange] = useState(6), [metric, setMetric] = useState('weight');
  const exId = counts[picked] ? picked : logged[0]?.id;
  const from = range ? addMonths(today(), -range) : '';
  const all = sessions(data.log, exId).reverse();
  const mine = all.filter(s => s.date >= from);
  const value = { weight: topWeight, reps: totalReps, volume }[metric];
  const best = all.reduce((b, s) => (!b || topWeight(s) > topWeight(b) ? s : b), null);
  const months = Array.from({ length: 12 }, (_, i) => { const d = parse(today()); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); return iso(d).slice(0, 7); });
  const perMonth = months.map(m => ({ label: nice(m + '-01', { month: 'short', year: '2-digit' }), value: new Set(data.log.filter(e => e.date.startsWith(m)).map(e => e.date)).size }));

  return (
    <>
      <div className="page-head"><div><h1>Progress</h1><p className="sub">Strength and consistency over time</p></div></div>
      <Seg value={range} onChange={setRange} options={[[1, '1M'], [3, '3M'], [6, '6M'], [12, '1Y'], [0, 'All']]} />
      {!logged.length ? <p className="empty">Log a workout to see your progress here.</p> : (
        <div className="cards wide">
          <div className="card">
            <select className="field" value={exId} onChange={e => setPicked(e.target.value)} aria-label="Exercise">
              {logged.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <Seg value={metric} onChange={setMetric} options={[['weight', 'Top weight'], ['reps', 'Total reps'], ['volume', 'Volume']]} />
            <Chart unit={metric === 'reps' ? 'reps' : 'kg'} points={mine.map(s => ({ label: short(s.date), value: value(s) }))} height={200} />
            {best && <p className="small muted">Heaviest: <b>{fmt(topWeight(best))} kg</b> on {nice(best.date)} · {all.length} workouts in total</p>}
          </div>
          <div className="card">
            <h2>Workouts per month</h2>
            <Chart bars unit="workouts" digits={0} points={perMonth} height={200} />
          </div>
        </div>
      )}
    </>
  );
}
