import { useEffect, useRef, useState } from 'react';

const P = {
  today: 'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12',
  plan: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  progress: 'M4 19h16M5 15l5-5 3 3 6-7',
  weight: 'M5 4h14l2 16H3zM12 9a3 3 0 0 0-3 3h6a3 3 0 0 0-3-3zM12 12l1.5-2',
  gear: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  flame: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
  up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', trash: 'M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16', download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
};
export const Icon = ({ n, c = '' }) => <svg className={'ic ' + c} viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
export const Logo = () => <img src="./icons/icon.svg" alt="" />;

/** Slides up from the bottom (a centred card on wide screens). Close with ✕, Esc, backdrop or swipe down. */
export function Sheet({ title, sub, onClose, children }) {
  const [open, setOpen] = useState(false), ref = useRef(null), drag = useRef(null);
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; setOpen(false); setTimeout(onClose, 200); };
  const close = () => { if (history.state?.rfSheet) history.back(); else finish(); };
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), 10);
    const esc = e => e.key === 'Escape' && close();
    if (!history.state?.rfSheet) history.pushState({ rfSheet: true }, '');
    addEventListener('popstate', finish);
    addEventListener('keydown', esc); document.body.classList.add('no-scroll');
    return () => { clearTimeout(t); removeEventListener('keydown', esc); removeEventListener('popstate', finish); document.body.classList.remove('no-scroll'); };
  }, []);
  const move = e => {
    if (drag.current === null) return;
    const dy = Math.max(0, e.touches[0].clientY - drag.current);
    ref.current.style.transform = `translateY(${dy}px)`;
  };
  const end = e => {
    if (drag.current === null) return;
    const dy = e.changedTouches[0].clientY - drag.current; drag.current = null; ref.current.style.transform = '';
    if (dy > 90) close();
  };
  return (
    <div className={'sheet-wrap' + (open ? ' open' : '')} onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="sheet-head" onTouchStart={e => (drag.current = e.touches[0].clientY)} onTouchMove={move} onTouchEnd={end}>
          <span className="grab" />
          <div className="grow"><h2>{title}</h2>{sub && <p className="muted small">{sub}</p>}</div>
          <button className="icon-btn" onClick={close} aria-label="Close"><Icon n="x" /></button>
        </div>
        {typeof children === 'function' ? children(close) : children}
      </div>
    </div>
  );
}

/** One-series chart (line or bars) with a hover / tap readout. points: [{label, value}] */
export function Chart({ points, unit = '', bars = false, height = 170, digits = 1 }) {
  const [hover, setHover] = useState(null), box = useRef(null), [W, setW] = useState(320);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    ro.observe(box.current); return () => ro.disconnect();
  }, []);
  const H = height, L = 40, R = 8, T = 10, B = 20, vals = points.map(p => p.value);
  let lo = bars ? 0 : Math.min(...vals), hi = Math.max(...vals);
  if (!vals.length) { lo = 0; hi = 1; }
  if (lo === hi) { hi += 1; if (!bars) lo -= 1; }
  if (!bars) { const pad = (hi - lo) * 0.1; lo -= pad; hi += pad; }
  const n = points.length, step = (W - L - R) / Math.max(1, n);
  const x = i => (bars ? L + step * (i + 0.5) : L + (n < 2 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1)));
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const f = v => Number(v.toFixed(digits)).toLocaleString('en-IN');
  const pick = e => {
    const px = e.clientX - box.current.getBoundingClientRect().left;
    setHover(points.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0));
  };
  const h = hover !== null && points[hover];
  return (
    <div className="chart" ref={box}>
      <p className="readout">{h ? <><b>{f(h.value)} {unit}</b> · {h.label}</> : n ? <span className="muted">Latest <b>{f(points[n - 1].value)} {unit}</b></span> : <span className="muted">No data in this range</span>}</p>
      <svg width={W} height={H} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)} role="img" aria-label={`Chart of ${unit}`}>
        {n > 0 && [0, 0.5, 1].map(t => { const v = lo + (hi - lo) * t; return <g key={t}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 3} textAnchor="end">{f(v)}</text></g>; })}
        {bars ? points.map((p, i) => { const w = Math.max(2, Math.min(28, step - 3)), top = y(p.value), r = Math.min(4, w / 2, H - B - top); return p.value > 0 && <path key={i} className={'bar' + (hover === i ? ' on' : '')} d={`M${x(i) - w / 2} ${H - B}V${top + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${H - B}z`} />; })
          : <><path className="line" d={points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')} />
            {points.map((p, i) => (n <= 25 || i === n - 1 || i === hover) && <circle key={i} cx={x(i)} cy={y(p.value)} r={i === hover ? 5 : 3.5} className="pt" />)}</>}
        {h && !bars && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="cross" />}
        {n > 0 && <><text x={L} y={H - 5}>{points[0].label}</text>{n > 1 && <text x={W - R} y={H - 5} textAnchor="end">{points[n - 1].label}</text>}</>}
      </svg>
    </div>
  );
}

export const Seg = ({ value, options, onChange }) => (
  <div className="seg">{options.map(([v, l]) => <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div>
);

/** Underlined page tabs. */
export const Tabs = ({ value, options, onChange }) => (
  <div className="tabs" role="tablist">{options.map(([v, l]) => <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div>
);
