import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { compute, fmtDate, presets, useRange, ymd, type Preset } from '../dates';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Month({ y, m, from, to, today, onPick, onNav }: {
  y: number; m: number; from: string; to: string; today: string;
  onPick: (d: string) => void; onNav: (dm: number) => void;
}) {
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => ymd(new Date(y, m, i + 1)))];
  return (
    <div className="cal">
      <div className="cal-h">
        <button onClick={() => onNav(-1)} aria-label="Previous month">‹</button>
        <b>{MONTHS[m]} {y}</b>
        <button onClick={() => onNav(1)} aria-label="Next month">›</button>
      </div>
      <div className="cal-g">
        {DOW.map((d) => <span key={d} className="dw">{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const inR = !!from && !!to && d >= from && d <= to;
          const edge = d === from || d === to;
          return (
            <button key={d} className={'cd' + (inR ? ' in' : '') + (edge ? ' edge' : '') + (d === today ? ' today' : '') + (d > today ? ' fut' : '')} onClick={() => onPick(d)}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function DateRange() {
  const { range, setPreset, setCustom } = useRange();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Preset>(range.preset);
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const [anchor, setAnchor] = useState('');
  const [view, setView] = useState({ y: 0, m: 0 });
  const [compare, setCompare] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const today = ymd(new Date());

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  // left calendar shows the month before the range end, like Ads Manager
  const showMonth = (d: string) => {
    const dt = new Date((d || today) + 'T00:00:00');
    dt.setDate(1);
    dt.setMonth(dt.getMonth() - 1);
    setView({ y: dt.getFullYear(), m: dt.getMonth() });
  };

  const toggle = () => {
    if (!open) {
      setPick(range.preset); setFrom(range.from); setTo(range.to); setAnchor(''); setCompare(false);
      showMonth(range.to || today);
    }
    setOpen(!open);
  };

  const choosePreset = (p: Preset) => {
    setPick(p);
    setAnchor('');
    if (p !== 'custom') {
      const r = compute(p, '', '');
      setFrom(r.from); setTo(r.to);
      if (r.to) showMonth(r.to);
    }
  };

  const pickDay = (d: string) => {
    if (d > today) return;
    setPick('custom');
    if (!anchor) { setAnchor(d); setFrom(d); setTo(d); }
    else { setFrom(d < anchor ? d : anchor); setTo(d < anchor ? anchor : d); setAnchor(''); }
  };

  const nav = (dm: number) => {
    const dt = new Date(view.y, view.m + dm, 1);
    setView({ y: dt.getFullYear(), m: dt.getMonth() });
  };
  const right = new Date(view.y, view.m + 1, 1);

  const typed = (which: 'from' | 'to') => (e: React.ChangeEvent<HTMLInputElement>) => {
    setPick('custom');
    (which === 'from' ? setFrom : setTo)(e.target.value);
  };

  const valid = pick !== 'custom' ? true : !!from && !!to && from <= to;
  const apply = () => {
    if (pick === 'custom') setCustom(from, to); else setPreset(pick);
    setOpen(false);
  };

  return (
    <div className="daterange" ref={ref}>
      <button className="date" onClick={toggle}><Icon name="calendar" size={20} /> {range.label} <Icon name="caret" size={14} /></button>
      {open && (
        <div className="dr-pop wide">
          <div className="dr-list">
            {presets.map((p) => (
              <label key={p.id} className="dr-opt">
                <input type="radio" name="preset" checked={pick === p.id} onChange={() => choosePreset(p.id)} />
                {p.label}
              </label>
            ))}
          </div>
          <div className="dr-main">
            <div className="cals">
              <Month y={view.y} m={view.m} from={from} to={to} today={today} onPick={pickDay} onNav={nav} />
              <Month y={right.getFullYear()} m={right.getMonth()} from={from} to={to} today={today} onPick={pickDay} onNav={nav} />
            </div>
            <label className="echk"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> Compare</label>
            <div className="dr-inputs">
              <span className="dr-sel">{presets.find((p) => p.id === pick)?.label}</span>
              <input type="date" value={from} max={today} onChange={typed('from')} aria-label="From" />
              <span>-</span>
              <input type="date" value={to} max={today} onChange={typed('to')} aria-label="To" />
            </div>
            {pick === 'custom' && from && to && <small className="muted">{fmtDate(from)} – {fmtDate(to)}</small>}
            <div className="dr-foot">
              <small className="muted">Dates are shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
              <div className="spacer" />
              <button className="m-cancel" onClick={() => setOpen(false)}>Cancel</button>
              <button className="m-cont" disabled={!valid} onClick={apply}>Update</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
