import { useEffect, useMemo, useState } from 'react';
import { useData, useSync, startDemo, signIn, signOut, sync, hasSaveFailed } from './store.js';
import { InstallButton } from './install.jsx';
import { byDate, streak, canImport } from './model.js';
import { Icon, Logo } from './ui.jsx';
import Today from './views/Today.jsx';
import Plan from './views/Plan.jsx';
import History from './views/History.jsx';
import Progress from './views/Progress.jsx';
import Weight from './views/Weight.jsx';
import Settings from './views/Settings.jsx';

const TABS = [['today', 'Today', Today], ['plan', 'Plan', Plan], ['history', 'History', History], ['progress', 'Progress', Progress], ['weight', 'Weight', Weight]];

export default function App() {
  const data = useData(), google = useSync();
  const [route, setRoute] = useState(location.hash.slice(2));
  useEffect(() => {
    const on = () => { setRoute(location.hash.slice(2)); scrollTo(0, 0); };
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on);
  }, []);
  const exById = useMemo(() => new Map((data?.exercises || []).map(e => [e.id, e])), [data?.exercises]);
  const signedIn = google.mode === 'google';
  if (!data && signedIn) return <Connecting google={google} />;
  if (!data || route === 'welcome') return <Welcome returning={!!data} google={google} />;
  const logged = byDate(data.log), run = streak(data, logged, [...logged.keys()].sort()[0]);
  const View = route === 'settings' ? Settings : (TABS.find(t => t[0] === route) || TABS[0])[2];
  return (
    <>
      <header className="top">
        <a href="#/today" className="logo"><Logo />RepForge</a>
        <div className="top-actions">
          <a href="#/history" className={'streak' + (run ? ' on' : '')} aria-label={`Streak: ${run} days`} title="Workout streak"><Icon n="flame" />{run}</a>
          {signedIn && <button className={'sync ' + google.state} onClick={() => (google.state === 'auth' ? signIn() : sync())}>{SYNC[google.state] || 'Sync'}</button>}
          <a href="#/settings" className="icon-btn" aria-label="Settings"><Icon n="gear" /></a>
        </div>
      </header>
      <main>
        {google.state === 'auth' && <div className="demo-bar"><span className="grow">Signed out of Google. Changes stay on this device until you reconnect.</span><button className="btn primary small" onClick={signIn}>Reconnect</button></div>}
        {google.state === 'error' && <div className="demo-bar bad" role="alert"><span className="grow">{google.error}</span><button className="btn small" onClick={sync}>Retry</button></div>}
        {signedIn && canImport(data) && <div className="demo-bar"><span className="grow">Your sheet is empty. Add your own routines in Plan, or import past data.</span><a className="btn primary small" href="#/settings">Import</a></div>}
        {data.sample && <div className="demo-bar"><span className="grow">You’re exploring the demo with sample data.</span>{canImport(data) && <a className="btn primary small" href="#/settings">Import</a>}</div>}
        {hasSaveFailed() && <div className="demo-bar bad">This browser could not save. Download your data from Settings.</div>}
        <View data={data} exById={exById} />
      </main>
      <nav className="bottom-nav">
        {TABS.map(([id, label]) => <a key={id} href={'#/' + id} className={View === (TABS.find(t => t[0] === id)[2]) ? 'on' : ''}><Icon n={id} />{label}</a>)}
      </nav>
    </>
  );
}

const SYNC = { busy: 'Saving…', ok: 'Saved', offline: 'Offline', auth: 'Reconnect', error: 'Not saved' };

function Connecting({ google }) {
  const busy = google.state === 'busy' || google.state === 'idle';
  return (
    <div className="connecting" role="status">
      <img src="./icons/icon.svg" alt="" />
      <h1>{busy ? 'Opening your sheet…' : 'Could not open your sheet'}</h1>
      {!busy && <p className="muted">{google.state === 'offline' ? 'You are offline.' : google.error || 'Sign in again to continue.'}</p>}
      {!busy && <button className="btn primary" onClick={google.state === 'auth' ? signIn : sync}>{google.state === 'auth' ? 'Sign in with Google' : 'Try again'}</button>}
      <button className="btn" onClick={signOut}>Cancel and sign out</button>
    </div>
  );
}

const FEATURES = [
  ['today', 'Today’s workout', 'Your routine for the day, with last time’s weights beside every exercise.'],
  ['plan', 'Any split', 'Build push/pull/legs, a bro split or your own routines, on the days you choose.'],
  ['progress', 'Progress', 'Top weight, reps and volume for each exercise, plus a completion calendar.'],
  ['download', 'Your data', 'Import an Excel file, search any date range and export it again.'],
];
const TRUST = [['check', 'Free, with no ads and no trackers'], ['check', 'Signed in, your data is saved to a sheet in your own Google Drive'], ['check', 'Works on phone and desktop, and installs like an app']];

function Welcome({ returning, google }) {
  const signedIn = google.mode === 'google';
  return (
    <div className="land">
      <section className="land-hero">
        <div className="land-brand"><img src="./icons/icon.svg" alt="" /><span>RepForge</span></div>
        <h1>Every set,<br />on record.</h1>
        <p className="land-sub">Plan your split, log your workouts and watch your strength and body weight over time.</p>
        <div className="land-cta">
          {signedIn
            ? <a className="btn primary" href="#/today">Continue to the app</a>
            : <>
                <button className="btn primary" onClick={signIn}><b className="g">G</b> Sign in with Google</button>
                <button className="btn" onClick={() => { startDemo(); location.hash = '#/today'; }}>{returning ? 'Continue the demo' : 'Try the demo with sample data'}</button>
              </>}
          <InstallButton className="btn" />
        </div>
        {google.state === 'failed' && <p className="neg small" role="alert">{google.error}</p>}
        <ul className="land-trust">{TRUST.map(([i, t]) => <li key={t}><Icon n={i} />{t}</li>)}</ul>
      </section>
      <section className="land-feat" aria-label="Features">
        {FEATURES.map(([i, t, d]) => <div className="land-f" key={t}><span className="land-fi"><Icon n={i} /></span><b>{t}</b><p>{d}</p></div>)}
      </section>
    </div>
  );
}
