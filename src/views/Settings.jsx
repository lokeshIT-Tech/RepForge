import { useState } from 'react';
import { Icon, Seg } from '../ui.jsx';
import { update, resetDemo, useSync, signIn, signOut, sync } from '../store.js';
import { sheetUrl } from '../google.js';
import { InstallButton } from '../install.jsx';
import { readFiles, merged, save } from '../files.js';
import { fmt } from '../model.js';
import { today, nice } from '../dates.js';

export default function Settings({ data }) {
  const google = useSync(), signedIn = google.mode === 'google';
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const [size, setSize] = useState(document.documentElement.style.fontSize || '16px');
  const chooseSize = v => { setSize(v); document.documentElement.style.fontSize = v; try { localStorage.setItem('rf_text', v); } catch {} };
  const [busy, setBusy] = useState(false), [report, setReport] = useState(null), [error, setError] = useState('');
  const chooseTheme = v => { setTheme(v); document.documentElement.dataset.theme = v; try { localStorage.setItem('rf_theme', v); } catch {} };

  const importFiles = async e => {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    setError(''); setReport(null); setBusy(true);
    try {
      const read = await readFiles(files);
      if (!read.backup && !read.log.length && !read.weights.length) throw new Error('No workout or weight rows found in that file.');
      const parts = read.backup ? ['the backup'] : [read.log.length && `${fmt(read.log.length)} workout entries`, read.weights.length && `${fmt(read.weights.length)} weight entries`].filter(Boolean);
      if (!data.sample && !(data.fresh && !data.log.length) && !confirm(read.backup ? 'Restore this backup? It replaces everything in the app.' : `Import ${parts.join(' and ')}? Rows for the same day are updated; everything else you logged is kept.`)) return;
      const next = merged(data, read);
      update(next);
      setReport({ log: next.log.length, days: new Set(next.log.map(x => x.date)).size, sets: next.log.reduce((a, x) => a + x.sets.length, 0),
        first: next.log.reduce((a, x) => (!a || x.date < a ? x.date : a), ''), weights: next.weights.length, skipped: read.skipped });
    } catch (err) { setError(err.message || 'Could not read that file.'); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p className="sub">Data, backup and appearance</p></div></div>
      <div className="cards">
        <div className="card">
          <h2>Import your sheets</h2>
          <p className="muted small">In Google Sheets choose File → Download → Microsoft Excel. Select both files together (workout tracker and weight monitor). {signedIn ? ' They are read on this device, then saved to your RepForge sheet.' : ' They are read on this device and not uploaded anywhere.'}</p>
          <label className={'btn primary full' + (busy ? ' busy' : '')}><Icon n="upload" /> {busy ? 'Reading…' : 'Choose .xlsx files'}
            <input type="file" accept=".xlsx,.json" multiple hidden onChange={importFiles} disabled={busy} />
          </label>
          {error && <p className="neg small" role="alert">{error}</p>}
          {report && (
            <div className="result" role="status">
              <b>Imported.</b> {fmt(report.log)} workout entries ({fmt(report.sets)} sets) on {report.days} days{report.first && ` since ${nice(report.first)}`}, and {fmt(report.weights)} weight entries.
              {report.skipped.length > 0 && <p className="small muted">Skipped (not a workout): {report.skipped.join('; ')}</p>}
              <a href="#/today">Open today →</a>
            </div>
          )}
        </div>
        <div className="card">
          <h2>Backup</h2>
          <p className="muted small">{signedIn ? 'Your data is in your Google Sheet. You can also download a copy.' : 'Demo data lives only in this browser. Download a backup now and then; import it on another device to carry everything over.'}</p>
          <button className="btn full" onClick={() => save(`repforge_backup_${today()}.json`, new Blob([JSON.stringify(data)], { type: 'application/json' }))}><Icon n="download" /> Download backup</button>
        </div>
        <div className="card">
          <h2>Appearance</h2>
          <Seg value={theme} onChange={chooseTheme} options={[['light', 'Light'], ['dark', 'Dark']]} />
          <h2>Text size</h2>
          <Seg value={size} onChange={chooseSize} options={[['14.5px', 'Small'], ['16px', 'Normal'], ['18px', 'Large']]} />
          <p><a href="#/welcome">View welcome page →</a></p>
          <h2>App</h2>
          <InstallButton />
        </div>
        <div className="card">
          <h2>Google account</h2>
          {signedIn ? <>
            <p className="muted small">Signed in as {google.user?.email || '…'}. {google.state === 'ok' ? 'All changes are saved.' : google.state === 'busy' ? 'Saving…' : google.error}</p>
            {google.sheetId && <a className="btn full" href={sheetUrl(google.sheetId)} target="_blank" rel="noreferrer">Open my Google Sheet</a>}
            <button className="btn full" onClick={google.state === 'auth' ? signIn : sync}>{google.state === 'auth' ? 'Reconnect' : 'Sync now'}</button>
            <button className="btn danger full" onClick={() => { if (signOut()) location.hash = ''; }}>Sign out</button>
          </> : <>
            <p className="muted small">Save your workouts to a sheet in your own Google Drive and use them on any device.</p>
            <button className="btn primary full" onClick={signIn}><b className="g">G</b> Sign in with Google</button>
            <button className="btn danger full" onClick={() => { if (confirm('Remove everything stored by this demo in this browser?')) { location.hash = ''; resetDemo(); } }}>Clear data and leave demo</button>
          </>}
        </div>
      </div>
    </>
  );
}
