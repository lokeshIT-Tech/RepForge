import { useEffect, useMemo, useState } from 'react';
import { useData, startDemo, saveFailed } from './store.js';
import { Icon, Logo } from './ui.jsx';
import Today from './views/Today.jsx';
import Plan from './views/Plan.jsx';
import History from './views/History.jsx';
import Progress from './views/Progress.jsx';
import Weight from './views/Weight.jsx';
import Settings from './views/Settings.jsx';

const TABS = [['today', 'Today', Today], ['plan', 'Plan', Plan], ['history', 'History', History], ['progress', 'Progress', Progress], ['weight', 'Weight', Weight]];

export default function App() {
  const data = useData();
  const [route, setRoute] = useState(location.hash.slice(2));
  useEffect(() => {
    const on = () => { setRoute(location.hash.slice(2)); scrollTo(0, 0); };
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on);
  }, []);
  const exById = useMemo(() => new Map((data?.exercises || []).map(e => [e.id, e])), [data?.exercises]);
  if (!data || route === 'welcome') return <Welcome returning={!!data} />;
  const View = route === 'settings' ? Settings : (TABS.find(t => t[0] === route) || TABS[0])[2];
  return (
    <>
      <header className="top">
        <a href="#/today" className="logo"><Logo />RepForge</a>
        <a href="#/settings" className="icon-btn" aria-label="Settings"><Icon n="gear" /></a>
      </header>
      <main>
        {data.sample && <div className="demo-bar"><span className="grow">You’re exploring the demo with sample data.</span><a className="btn primary small" href="#/settings">Import sheets</a></div>}
        {saveFailed && <div className="demo-bar bad">This browser could not save. Download a backup from Settings.</div>}
        <View data={data} exById={exById} />
      </main>
      <nav className="bottom-nav">
        {TABS.map(([id, label]) => <a key={id} href={'#/' + id} className={View === (TABS.find(t => t[0] === id)[2]) ? 'on' : ''}><Icon n={id} />{label}</a>)}
      </nav>
    </>
  );
}

const FEATURES = [
  ['today', 'Today’s workout', 'Your routine for the day, with last time’s weights beside every exercise.'],
  ['plan', 'Any split', 'Push/pull/legs, bro split, upper/lower or your own, on the days you choose.'],
  ['progress', 'Progress', 'Top weight, reps and volume for each exercise, plus a completion calendar.'],
  ['download', 'Your data', 'Import your Excel sheets, search any date range and export it again.'],
];
const TRUST = [['check', 'Free, with no ads and no trackers'], ['check', 'In the demo, your data stays in this browser'], ['check', 'Works on phone and desktop, and installs like an app']];

function Welcome({ returning }) {
  return (
    <div className="land">
      <section className="land-hero">
        <div className="land-brand"><img src="./icons/icon.svg" alt="" /><span>RepForge</span></div>
        <h1>Every set,<br />on record.</h1>
        <p className="land-sub">Plan your split, log your workouts and watch your strength and body weight over time.</p>
        <div className="land-cta">
          <button className="btn primary" onClick={() => { startDemo(); location.hash = '#/today'; }}>{returning ? 'Continue to the app' : 'Try the demo with sample data'}</button>
          <button className="btn" disabled><b className="g">G</b> Sign in with Google (coming next)</button>
        </div>
        <ul className="land-trust">{TRUST.map(([i, t]) => <li key={t}><Icon n={i} />{t}</li>)}</ul>
      </section>
      <section className="land-feat" aria-label="Features">
        {FEATURES.map(([i, t, d]) => <div className="land-f" key={t}><span className="land-fi"><Icon n={i} /></span><b>{t}</b><p>{d}</p></div>)}
      </section>
    </div>
  );
}
