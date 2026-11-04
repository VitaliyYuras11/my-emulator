import { useMemo, useState } from 'react';
import type { DailyPoint } from '../../shared/types';
import { money, num, useFetch } from '../api';

const metrics: { key: keyof DailyPoint; label: string; fmt: (n: number) => string }[] = [
  { key: 'spent', label: 'Amount spent', fmt: money },
  { key: 'impressions', label: 'Impressions', fmt: num },
  { key: 'clicks', label: 'Clicks (all)', fmt: num },
  { key: 'ctr', label: 'CTR (all)', fmt: (n) => n.toFixed(2) + '%' },
  { key: 'cpm', label: 'CPM', fmt: money },
  { key: 'cpc', label: 'CPC', fmt: money },
  { key: 'reach', label: 'Reach', fmt: num },
  { key: 'leads', label: 'Leads', fmt: num },
  { key: 'cpl', label: 'Cost per lead', fmt: money },
  { key: 'registrations', label: 'Registrations completed', fmt: num },
  { key: 'results', label: 'Results', fmt: num },
  { key: 'cpr', label: 'Cost per result', fmt: money },
];

const W = 1000, H = 200, PL = 56, PR = 12, PT = 12, PB = 26;

export default function StatsChart({ url }: { url: string }) {
  const [key, setKey] = useState<keyof DailyPoint>('spent');
  const [hover, setHover] = useState<number | null>(null);
  const { data, loading } = useFetch<DailyPoint>(url);
  const m = metrics.find((x) => x.key === key)!;
  const ratio = ['ctr', 'cpm', 'cpc', 'cpl', 'cpr'].includes(key);

  const view = useMemo(() => {
    const vals = data.map((d) => Number(d[key]));
    const max = Math.max(...vals, 0) || 1;
    const step = (W - PL - PR) / Math.max(data.length, 1);
    return { vals, max, step };
  }, [data, key]);

  const y = (v: number) => PT + (H - PT - PB) * (1 - v / view.max);
  const x = (i: number) => PL + view.step * (i + 0.5);
  const total = data.reduce((a, d) => a + Number(d[key]), 0);
  const headline = ratio ? (data.length ? m.fmt(view.vals.reduce((a, b) => a + b, 0) / data.length) + ' avg' : m.fmt(0)) : m.fmt(total);
  const ticks = [0, 0.5, 1];
  const labelEvery = Math.max(1, Math.ceil(data.length / 10));
  const hp = hover !== null ? data[hover] : null;

  return (
    <div className="chart">
      <div className="chart-head">
        <select value={key} onChange={(e) => setKey(e.target.value as keyof DailyPoint)}>
          {metrics.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <b>{headline}</b>
        <span className="muted">{data.length} day{data.length === 1 ? '' : 's'}</span>
      </div>
      {loading && !data.length ? <div className="empty">Loading…</div> : !data.length ? <div className="empty">No data for this period</div> : (
        <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PL} x2={W - PR} y1={y(view.max * t)} y2={y(view.max * t)} stroke="#e4e6ea" />
              <text x={PL - 6} y={y(view.max * t) + 4} textAnchor="end" fontSize="11" fill="#65686c">{m.fmt(view.max * t)}</text>
            </g>
          ))}
          {ratio ? (
            <polyline fill="none" stroke="#0a6fbf" strokeWidth="2" points={view.vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
          ) : (
            view.vals.map((v, i) => (
              <rect key={i} x={x(i) - Math.max(view.step * 0.35, 1)} width={Math.max(view.step * 0.7, 2)} y={y(v)} height={H - PB - y(v)} fill={hover === i ? '#0a5aa0' : '#4a9be0'} />
            ))
          )}
          {data.map((d, i) => (
            <g key={d.date}>
              {i % labelEvery === 0 && <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#65686c">{d.date.slice(5)}</text>}
              <rect x={PL + view.step * i} y={PT} width={view.step} height={H - PT - PB} fill="transparent" onMouseEnter={() => setHover(i)} />
            </g>
          ))}
        </svg>
      )}
      {hp && <div className="chart-tip">{hp.date}: <b>{m.fmt(Number(hp[key]))}</b></div>}
    </div>
  );
}
