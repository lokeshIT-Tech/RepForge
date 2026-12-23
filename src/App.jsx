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
  if (!data) return <Welcome />;
  const View = route === 'settings' ? Settings : (TABS.find(t => t[0] === route) || TABS[0])[2];
  return (
    <>
      <header className="top">
        <a href="#/today" className="logo"><Logo />RepForge</a>
        <a href="#/settings" className="icon-btn" aria-label="Settings"><Icon n="gear" /></a>
      </header>
      <main>
        {data.sample && <a className="demo-bar" href="#/settings">You’re viewing made-up demo data. <b>Import your sheets →</b></a>}
        {saveFailed && <div className="demo-bar bad">This browser could not save. Download a backup from Settings.</div>}
        <View data={data} exById={exById} />
      </main>
      <nav className="bottom-nav">
        {TABS.map(([id, label]) => <a key={id} href={'#/' + id} className={View === (TABS.find(t => t[0] === id)[2]) ? 'on' : ''}><Icon n={id} />{label}</a>)}
      </nav>
    </>
  );
}

function Welcome() {
  return (
    <div className="login">
      <div className="login-card">
        <img className="logo-mark" src="./icons/icon.svg" alt="" />
        <h1>RepForge</h1>
        <p className="muted">Plan your split, log every set, and see what you lifted last time.</p>
        <button className="btn primary full" onClick={() => { location.hash = '#/today'; startDemo(); }}>Try the demo</button>
        <button className="btn full" disabled><b className="g">G</b> Sign in with Google · coming next</button>
        <p className="muted xs">In the demo, everything stays in this browser.</p>
      </div>
    </div>
  );
}
