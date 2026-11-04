import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Ad, AdSet, Campaign, HistoryItem } from '../../shared/types';
import Icon from '../components/Icon';
import { useFetch } from '../api';

type Node = { id: string; name: string; type: 'campaign' | 'adset' | 'ad'; parent?: string };

const when = (iso: string) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} at ${time}`;
};

const nodeIcon = (t: Node['type']) => (t === 'campaign' ? 'folder' : t === 'adset' ? 'tabAdset' : 'tabAd');

export default function HistoryPage() {
  const nav = useNavigate();
  const [search, setSearch] = useState('');
  const [activity, setActivity] = useState('');
  const [actor, setActor] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const { data, loading, error } = useFetch<HistoryItem>('/api/history');
  const campaigns = useFetch<Campaign>('/api/campaigns').data;
  const adsets = useFetch<AdSet>('/api/adsets').data;
  const ads = useFetch<Ad>('/api/ads').data;

  const nodes = useMemo<Node[]>(() => [
    ...campaigns.map((c) => ({ id: c.id, name: c.name, type: 'campaign' as const })),
    ...adsets.map((a) => ({ id: a.id, name: a.name, type: 'adset' as const, parent: a.campaignId })),
    ...ads.map((a) => ({ id: a.id, name: a.name, type: 'ad' as const, parent: a.adSetId })),
  ], [campaigns, adsets, ads]);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const children = (id: string) => nodes.filter((n) => n.parent === id);
  const q = search.trim().toLowerCase();
  const matches = (n: Node): boolean => !q || n.name.toLowerCase().includes(q) || children(n.id).some(matches);

  const selected = sel ? byId.get(sel) : undefined;
  const crumbs: Node[] = [];
  for (let n = selected; n; n = n.parent ? byId.get(n.parent) : undefined) crumbs.unshift(n);

  const scope = useMemo(() => {
    if (!selected) return null;
    const names = new Set<string>();
    const walk = (n: Node) => { names.add(n.name); nodes.filter((c) => c.parent === n.id).forEach(walk); };
    walk(selected);
    return names;
  }, [selected, nodes]);

  const activities = [...new Set(data.map((h) => h.activity))].sort();
  const actors = [...new Set(data.map((h) => h.actor))].sort();
  const rows = data.filter((h) => (!scope || scope.has(h.objectName)) && (!activity || h.activity === activity) && (!actor || h.actor === actor));
  const itemId = (h: HistoryItem) => nodes.find((n) => n.name === h.objectName)?.id ?? h.id.replace(/\D/g, '').padStart(15, '1');

  const renderNode = (n: Node, depth: number) => (
    <div key={n.id}>
      <button className={'ht-node' + (sel === n.id ? ' on' : '')} style={{ paddingLeft: 12 + depth * 18 }} onClick={() => setSel(n.id)}>
        <Icon name={nodeIcon(n.type)} size={16} /><span>{n.name}</span>
      </button>
      {n.type !== 'ad' && children(n.id).filter(matches).map((c) => renderNode(c, depth + 1))}
    </div>
  );

  return (
    <div className="hist2">
      <aside className="ht-side">
        <label className="ht-search"><Icon name="search" size={16} /><input placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="ht-tree">
          {nodes.filter((n) => n.type === 'campaign' && matches(n)).map((n) => renderNode(n, 0))}
        </div>
      </aside>
      <section className="ht-main">
        <div className="ht-top">
          <span className="ht-crumbs">
            {crumbs.length ? crumbs.map((c, i) => (
              <span key={c.id} className={'ht-crumb' + (i === crumbs.length - 1 ? ' last' : '')} onClick={() => setSel(c.id)}>
                {i > 0 && <i>›</i>}<Icon name={nodeIcon(c.type)} size={14} />{c.name}
              </span>
            )) : <span className="ht-crumb last">All campaigns</span>}
          </span>
        </div>
        <button className="ht-back" onClick={() => nav('/campaigns')}>← Performance overview</button>
        <div className="ht-filters">
          <select value={activity} onChange={(e) => setActivity(e.target.value)}>
            <option value="">Activity history: All</option>
            {activities.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={actor} onChange={(e) => setActor(e.target.value)}>
            <option value="">Changed by: Anyone</option>
            {actors.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        {error && <div className="error">{error}</div>}
        <table className="ht-table">
          <thead><tr><th>Activity</th><th>Activity details</th><th>Item changed</th><th>Changed by</th><th>Date and time</th><th>Outcome</th></tr></thead>
          <tbody>
            {loading && rows.length === 0 && <tr><td colSpan={6} className="empty">Loading…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={6} className="empty">No activity to show</td></tr>}
            {rows.map((h) => (
              <tr key={h.id}>
                <td>{h.activity}</td>
                <td>{h.oldValue || h.newValue ? <>From <b>{h.oldValue || '—'}</b> to <b>{h.newValue || '—'}</b></> : '—'}</td>
                <td><a className="lnk">{h.objectName}</a><div className="sub l">{h.objectType} ID: {itemId(h)}</div></td>
                <td>{h.actor}</td>
                <td>{when(h.date)}</td>
                <td>—</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
