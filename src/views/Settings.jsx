import { useState } from 'react';
import { Icon, Seg } from '../ui.jsx';
import { update, resetAll } from '../store.js';
import { readFiles, merged, save } from '../files.js';
import { fmt } from '../model.js';
import { today, nice } from '../dates.js';

export default function Settings({ data }) {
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
      if (!data.sample && !confirm(read.backup ? 'Restore this backup? It replaces everything in the app.' : `Import ${parts.join(' and ')}? Rows for the same day are updated; everything else you logged is kept.`)) return;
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
          <p className="muted small">In Google Sheets choose File → Download → Microsoft Excel. Select both files together (workout tracker and weight monitor). They are read on this device and not uploaded anywhere.</p>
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
          <p className="muted small">Demo data lives only in this browser. Download a backup now and then; import it on another device to carry everything over.</p>
          <button className="btn full" onClick={() => save(`repforge_backup_${today()}.json`, new Blob([JSON.stringify(data)], { type: 'application/json' }))}><Icon n="download" /> Download backup</button>
        </div>
        <div className="card">
          <h2>Appearance</h2>
          <Seg value={theme} onChange={chooseTheme} options={[['light', 'Light'], ['dark', 'Dark']]} />
          <h2>Text size</h2>
          <Seg value={size} onChange={chooseSize} options={[['14.5px', 'Small'], ['16px', 'Normal'], ['18px', 'Large']]} />
          <p><a href="#/welcome">View welcome page →</a></p>
          <h2>Google Sheet sync</h2>
          <p className="muted small">Coming next, once the Google client ID is added.</p>
          <button className="btn danger full" onClick={() => { if (confirm('Remove everything stored by this demo in this browser?')) { location.hash = ''; resetAll(); } }}>Clear data and leave demo</button>
        </div>
      </div>
    </>
  );
}
