import { useState } from 'react';
import Media from '../components/Media';
import { useNavigate } from 'react-router-dom';
import type { Ad, AdSet, Campaign, Metrics, Status } from '../../shared/types';
import DataTable, { type Column } from '../components/DataTable';
import Icon from '../components/Icon';
import CreateModal from '../components/CreateModal';
import { money, num, send, useFetch } from '../api';
import DateRange from '../components/DateRange';
import StatsChart from '../components/StatsChart';
import { compute, useRange } from '../dates';
import EntityModal, { type Kind } from '../components/EntityModal';
import { useSelection } from '../selection';
import { useAccount } from '../account';
import AccountModal from '../components/AccountModal';
import CreateViewPanel, { type ViewDraft } from '../components/CreateViewPanel';

type Level = Kind;

interface View { label: string; icon: string; dot?: boolean; status?: string; delivery?: boolean; search?: string; custom?: boolean; description?: string }
const views: View[] = [
  { label: 'All ads', icon: 'folder' },
  { label: 'Active ads', icon: 'plane', dot: true, status: 'ACTIVE' },
  { label: 'Had delivery', icon: 'delivery', delivery: true },
];
const names: Record<Level, string> = { campaigns: 'Campaigns', adsets: 'Ad sets', ads: 'Ads' };
const loadViews = (): View[] => { try { return JSON.parse(localStorage.getItem('customViews') ?? '[]'); } catch { return []; } };

function Toggle({ kind, row }: { kind: Kind; row: { id: string; status: Status } }) {
  const ok = row.status === 'ACTIVE' || row.status === 'PAUSED';
  const on = row.status === 'ACTIVE';
  return (
    <button
      className={'tg' + (on ? ' on' : '')}
      disabled={!ok}
      onClick={() => send('PATCH', `/api/${kind}/${row.id}`, { status: on ? 'PAUSED' : 'ACTIVE' })}
      aria-label="On/Off"
    />
  );
}

const dash = (n: number, f: (n: number) => string) => (n ? f(n) : '—');

function tot(rows: Metrics[]): Metrics {
  const s = (k: keyof Metrics) => rows.reduce((a, r) => a + r[k], 0);
  const spent = s('spent'), impressions = s('impressions'), clicks = s('clicks'), reach = s('reach');
  const leads = s('leads'), registrations = s('registrations'), results = s('results');
  const per = (n: number) => (n ? spent / n : 0);
  return {
    spent, impressions, clicks, reach, leads, registrations, results,
    ctr: impressions ? (clicks / impressions) * 100 : 0,
    cpm: impressions ? (spent / impressions) * 1000 : 0,
    cpc: per(clicks), frequency: reach ? impressions / reach : 0,
    cpl: per(leads), cpReg: per(registrations), cpr: per(results),
  };
}

function metricCols<T extends Metrics>(): Column<T>[] {
  return [
    { key: 'ctr', title: 'CTR (all)', width: 110, align: 'right', value: (r) => r.ctr, render: (r) => r.ctr.toFixed(2) + '%', total: (rows) => tot(rows).ctr.toFixed(2) + '%', sub: 'Per Impressions' },
    { key: 'cpm', title: 'CPM (cost per 1,000...', width: 140, align: 'right', value: (r) => r.cpm, render: (r) => money(r.cpm), total: (rows) => money(tot(rows).cpm), sub: 'Per 1,000 Impressions' },
    { key: 'leads', title: 'Leads', width: 110, align: 'right', value: (r) => r.leads, render: (r) => dash(r.leads, String), total: (rows) => String(tot(rows).leads), sub: 'Total' },
    { key: 'cpl', title: 'Cost per lead', width: 120, align: 'right', value: (r) => r.cpl, render: (r) => dash(r.cpl, money), total: (rows) => money(tot(rows).cpl), sub: 'Per Action' },
    { key: 'reg', title: 'Registrations completed', width: 140, align: 'right', value: (r) => r.registrations, render: (r) => dash(r.registrations, String), total: (rows) => String(tot(rows).registrations), sub: 'Total' },
    { key: 'cpreg', title: 'Cost per registration...', width: 150, align: 'right', value: (r) => r.cpReg, render: (r) => dash(r.cpReg, money), total: (rows) => money(tot(rows).cpReg), sub: 'Per Action' },
    {
      key: 'results', title: 'Results', width: 120, align: 'right', value: (r) => r.results,
      render: (r) => (<div>{r.results ? <u>{r.results}</u> : '—'}<div className="sub">Website Purchase</div></div>),
      total: (rows) => String(tot(rows).results), sub: 'Website Purchase',
    },
    {
      key: 'cpr', title: 'Cost per result', width: 130, align: 'right', value: (r) => r.cpr,
      render: (r) => (<div>{r.cpr ? <u>{money(r.cpr)}</u> : '—'}<div className="sub">Per Purchase</div></div>),
      total: (rows) => money(tot(rows).cpr), sub: 'Per Purchase',
    },
    { key: 'spent', title: 'Amount spent', width: 130, align: 'right', value: (r) => r.spent, render: (r) => money(r.spent), total: (rows) => money(tot(rows).spent), sub: 'Total spent' },
    { key: 'impr', title: 'Impressions', width: 120, align: 'right', value: (r) => r.impressions, render: (r) => dash(r.impressions, num), total: (rows) => num(tot(rows).impressions), sub: 'Total' },
    { key: 'clicks', title: 'Clicks (all)', width: 110, align: 'right', value: (r) => r.clicks, render: (r) => dash(r.clicks, num), total: (rows) => num(tot(rows).clicks), sub: 'Total' },
    { key: 'cpc', title: 'CPC (all)', width: 110, align: 'right', value: (r) => r.cpc, render: (r) => dash(r.cpc, money), total: (rows) => money(tot(rows).cpc), sub: 'Per Click' },
    { key: 'reach', title: 'Reach', width: 110, align: 'right', value: (r) => r.reach, render: (r) => dash(r.reach, num), total: (rows) => num(tot(rows).reach), sub: 'Accounts Center accounts' },
    { key: 'freq', title: 'Frequency', width: 100, align: 'right', value: (r) => r.frequency, render: (r) => dash(r.frequency, (n) => n.toFixed(2)), total: (rows) => tot(rows).frequency.toFixed(2), sub: 'Per Accounts Center account' },
  ];
}

function offOn<T extends { id: string; status: Status }>(kind: Kind): Column<T> {
  return { key: 'status', title: 'Off / On', width: 70, value: (r) => r.status, render: (r) => <Toggle kind={kind} row={r} /> };
}

type StatVals = Partial<Record<'spend' | 'impressions' | 'clicks' | 'reach' | 'leads' | 'registrations' | 'results', number>>;
const need = (ok: boolean, msg: string) => { if (!ok) throw new Error(msg); };

// every editable column maps the typed number to underlying counters (derived metrics are recalculated from them)
const statSpecs: Record<string, { get: (r: Metrics) => number; vals: (r: Metrics, v: number) => StatVals }> = {
  spent: { get: (r) => r.spent, vals: (_r, v) => ({ spend: v }) },
  impr: { get: (r) => r.impressions, vals: (_r, v) => ({ impressions: v }) },
  clicks: { get: (r) => r.clicks, vals: (_r, v) => ({ clicks: v }) },
  reach: { get: (r) => r.reach, vals: (_r, v) => ({ reach: v }) },
  leads: { get: (r) => r.leads, vals: (_r, v) => ({ leads: v }) },
  reg: { get: (r) => r.registrations, vals: (_r, v) => ({ registrations: v }) },
  results: { get: (r) => r.results, vals: (_r, v) => ({ results: v }) },
  ctr: { get: (r) => r.ctr, vals: (r, v) => { need(r.impressions > 0, 'Set Impressions first'); return { clicks: Math.round((r.impressions * v) / 100) }; } },
  cpm: { get: (r) => r.cpm, vals: (r, v) => { need(r.spent > 0 && v > 0, 'Set Amount spent first (CPM must be above 0)'); return { impressions: Math.round((r.spent / v) * 1000) }; } },
  cpc: { get: (r) => r.cpc, vals: (r, v) => { need(r.spent > 0 && v > 0, 'Set Amount spent first (CPC must be above 0)'); return { clicks: Math.round(r.spent / v) }; } },
  cpl: { get: (r) => r.cpl, vals: (r, v) => { need(r.spent > 0 && v > 0, 'Set Amount spent first (cost must be above 0)'); return { leads: Math.round(r.spent / v) }; } },
  cpreg: { get: (r) => r.cpReg, vals: (r, v) => { need(r.spent > 0 && v > 0, 'Set Amount spent first (cost must be above 0)'); return { registrations: Math.round(r.spent / v) }; } },
  cpr: { get: (r) => r.cpr, vals: (r, v) => { need(r.spent > 0 && v > 0, 'Set Amount spent first (cost must be above 0)'); return { results: Math.round(r.spent / v) }; } },
  freq: { get: (r) => r.frequency, vals: (r, v) => { need(r.impressions > 0 && v > 0, 'Set Impressions first (frequency must be above 0)'); return { reach: Math.round(r.impressions / v) }; } },
};

function withEdit<T extends Metrics & { id: string; budget?: number }>(cols: Column<T>[], kind: Kind, period: { from: string; to: string }): Column<T>[] {
  const { from, to } = period.from && period.to ? period : compute('last30', '', '');
  return cols.map((c) => {
    if (c.key === 'budget') {
      return { ...c, edit: { initial: (r) => r.budget ?? 0, save: (r, v) => send('PATCH', `/api/${kind}/${r.id}`, { budget: v }) } };
    }
    const s = statSpecs[c.key];
    if (!s) return c;
    return { ...c, edit: { initial: s.get, save: (r, v) => send('PUT', '/api/stats', { level: kind, id: r.id, from, to, values: s.vals(r, v) }) } };
  });
}

const resultLabel: Record<string, string> = {
  Sales: 'Multiple conversions', Traffic: 'Landing page views', Leads: 'Messaging conversat...',
  Engagement: 'Post engagements', Awareness: 'Reach', 'App promotion': 'App installs',
};

function campaignCols<T extends Metrics & { id: string; status: Status; name: string }>(
  kind: Kind, onEdit: (r: T) => void,
  title: string, objective: (r: T) => string, budget: (r: T) => string, sub?: (r: T) => string,
): Column<T>[] {
  return [
    offOn<T>(kind),
    {
      key: 'name', title, width: 260, value: (r) => r.name,
      render: (r) => (
        <div>
          <a className="lnk" onClick={() => onEdit(r)}>{r.name}</a>
          {sub && <div className="sub l">{sub(r)}</div>}
        </div>
      ),
    },
    {
      key: 'delivery', title: 'Delivery ↓', width: 110, value: (r) => r.status,
      render: (r) => <span className="deliv"><i className={'dot ' + (r.status === 'ACTIVE' ? 'g' : '')} />{r.status === 'ACTIVE' ? 'Active' : r.status === 'IN_REVIEW' ? 'In review' : r.status === 'REJECTED' ? 'Rejected' : 'Off'}</span>,
    },
    { key: 'actions', title: 'Actions', width: 90, value: () => '', render: () => '—' },
    {
      key: 'attr', title: 'Attribution setting', width: 130, value: () => '',
      render: (r) => (r.status === 'ACTIVE' || r.results ? <div>7-day click or ...<div className="sub">All conversions</div></div> : '—'),
    },
    {
      key: 'results', title: 'Results', width: 130, align: 'right', value: (r) => r.results,
      render: (r) => (r.results ? <div><u>{r.results}</u><div className="sub">{resultLabel[objective(r)] ?? 'Results'}</div></div> : '—'),
      total: (rows) => String(tot(rows).results), sub: 'Total',
    },
    { key: 'reach', title: 'Reach', width: 110, align: 'right', value: (r) => r.reach, render: (r) => dash(r.reach, num), total: (rows) => num(tot(rows).reach), sub: 'Accounts Center accounts' },
    { key: 'freq', title: 'Frequency', width: 100, align: 'right', value: (r) => r.frequency, render: (r) => dash(r.frequency, (n) => n.toFixed(2)), total: (rows) => tot(rows).frequency.toFixed(2), sub: 'Per Accounts Center account' },
    {
      key: 'cpr', title: 'Cost per result', width: 130, align: 'right', value: (r) => r.cpr,
      render: (r) => (r.cpr ? <div><u>{money(r.cpr)}</u><div className="sub">Per Conversion</div></div> : '—'),
      total: (rows) => money(tot(rows).cpr), sub: 'Per Conversion',
    },
    { key: 'budget', title: 'Budget', width: 120, align: 'right', value: (r) => r.spent, render: (r) => budget(r) },
    { key: 'spent', title: 'Amount spent', width: 130, align: 'right', value: (r) => r.spent, render: (r) => money(r.spent), total: (rows) => money(tot(rows).spent), sub: 'Total spent' },
    { key: 'impr', title: 'Impressions', width: 120, align: 'right', value: (r) => r.impressions, render: (r) => dash(r.impressions, num), total: (rows) => num(tot(rows).impressions), sub: 'Total' },
    { key: 'clicks', title: 'Clicks (all)', width: 110, align: 'right', value: (r) => r.clicks, render: (r) => dash(r.clicks, num), total: (rows) => num(tot(rows).clicks), sub: 'Total' },
    { key: 'ctr', title: 'CTR (all)', width: 100, align: 'right', value: (r) => r.ctr, render: (r) => r.ctr.toFixed(2) + '%', total: (rows) => tot(rows).ctr.toFixed(2) + '%', sub: 'Per Impressions' },
    { key: 'cpm', title: 'CPM (cost per 1,000...', width: 140, align: 'right', value: (r) => r.cpm, render: (r) => money(r.cpm), total: (rows) => money(tot(rows).cpm), sub: 'Per 1,000 Impressions' },
    { key: 'cpc', title: 'CPC (all)', width: 100, align: 'right', value: (r) => r.cpc, render: (r) => dash(r.cpc, money), total: (rows) => money(tot(rows).cpc), sub: 'Per Click' },
  ];
}

const nameCol = <T extends { name: string; imageUrl?: string }>(title: string, onEdit: (r: T) => void, thumb = false, sub?: (r: T) => string): Column<T> => ({
  key: 'name', title, width: 280, value: (r) => r.name,
  render: (r) => (
    <div className="namecell">
      {thumb && (r.imageUrl ? <Media className="thumb" src={r.imageUrl} /> : <span className="thumb empty"><Icon name="preview" size={20} /></span>)}
      <div>
        <span className="nm">{r.name}</span>
        {sub && <div className="sub l">{sub(r)}</div>}
        <div className="rowact"><button><Icon name="chart" size={12} /> Charts</button><button onClick={() => onEdit(r)}><Icon name="pencil" size={12} /> Edit</button><button><Icon name="duplicate" size={12} /> Duplicate</button><button><Icon name="dots" size={12} /></button></div>
      </div>
    </div>
  ),
});

export default function ManagerPage({ level }: { level: Level }) {
  const sel = useSelection();
  const nav = useNavigate();
  const [search, setSearch] = useState('');
  const [view, setView] = useState(0);
  const [creating, setCreating] = useState(false);
  const [more, setMore] = useState(false);
  const [custom, setCustom] = useState<View[]>(loadViews);
  const { account } = useAccount();
  const { range } = useRange();
  const [showChart, setShowChart] = useState(false);
  const [adsSel, setAdsSel] = useState<string[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [newKind, setNewKind] = useState<{ kind: Kind; objective?: string } | null>(null);
  const [acctOpen, setAcctOpen] = useState(false);
  const [viewPanel, setViewPanel] = useState(false);
  const allViews = more ? [...views, ...custom] : [...views.slice(0, 3), ...custom.slice(0, 1)];
  const hidden = more ? 0 : Math.max(0, custom.length - 1);
  const cur = allViews[view] ?? views[0];

  const p = new URLSearchParams();
  const q = search || cur.search || '';
  if (q) p.set('search', q);
  if (cur.status) p.set('status', cur.status);
  if (cur.delivery) p.set('delivery', '1');
  if (level !== 'campaigns' && sel.campaigns.length) p.set('campaignIds', sel.campaigns.join(','));
  if (level === 'ads' && sel.adsets.length) p.set('adSetIds', sel.adsets.join(','));
  const filterQs = p.toString();
  if (range.from) p.set('from', range.from);
  if (range.to) p.set('to', range.to);
  const url = `/api/${level}?${p}`;

  const nc = sel.campaigns.length;
  const ns = sel.adsets.length;
  const tabLabel = (l: Level) => {
    if (l === 'adsets') return nc ? `Ad sets for ${nc} Campaign${nc > 1 ? 's' : ''}` : 'Ad sets';
    if (l === 'ads') return ns ? `Ads for ${ns} Ad set${ns > 1 ? 's' : ''}` : nc ? `Ads for ${nc} Campaign${nc > 1 ? 's' : ''}` : 'Ads';
    return 'Campaigns';
  };
  const selCount = (l: Level) => (l === 'campaigns' ? nc : l === 'adsets' ? ns : 0);
  const selected = level === 'campaigns' ? sel.campaigns : level === 'adsets' ? sel.adsets : adsSel;
  const setSelected = level === 'campaigns' ? sel.setCampaigns : level === 'adsets' ? sel.setAdsets : setAdsSel;
  const hasSel = selected.length > 0;
  const { data, loading, error } = useFetch<any>(url);
  const selRows = data.filter((r) => selected.includes(r.id));

  const duplicate = async () => {
    for (const r of selRows) {
      const body: Record<string, unknown> = { name: r.name + ' - Copy', status: 'PAUSED', budget: r.budget, budgetType: r.budgetType };
      if (level === 'campaigns') body.objective = r.objective;
      if (level === 'adsets') Object.assign(body, { campaignId: r.campaignId, audience: r.audience });
      if (level === 'ads') Object.assign(body, { adSetId: r.adSetId, format: r.format, imageUrl: r.imageUrl });
      await send('POST', `/api/${level}`, body);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete ${selRows.length} selected item(s)? Child items will be deleted too.`)) return;
    for (const r of selRows) await send('DELETE', `/api/${level}/${r.id}`);
    setSelected([]);
  };
  const editFirst = () => selRows[0] && goEdit(selRows[0]);
  const goEdit = (r: { id: string }) => nav(`/edit/${level}/${r.id}`);
  const saveView = ({ name, description, filters }: ViewDraft) => {
    const v: View = {
      label: name.slice(0, 40), icon: 'folder', custom: true, description,
      status: filters ? cur.status : undefined, delivery: filters ? cur.delivery : undefined, search: filters ? q || undefined : undefined,
    };
    const next = [...custom, v];
    setCustom(next);
    localStorage.setItem('customViews', JSON.stringify(next));
    setMore(true);
    setView(views.length + next.length - 1);
    setViewPanel(false);
  };
  const filterSummary = [q && `Search: ${q}`, cur.status && `Status: ${cur.status}`, cur.delivery && 'Had delivery'].filter(Boolean).join(' · ');
  const props = { data, loading, error, selected, onSelect: setSelected, onEdit: goEdit };

  return (
    <div className={'mgr' + (viewPanel ? ' with-panel' : '')}>
      <div className="head">
        <h1>{names[level]}</h1>
        <div className="acctbox">
          <button className="acct" onClick={() => setAcctOpen(true)}>
            <span className="bx">B</span>
            <span className="ic"><Icon name="account" size={16} /></span>
            <span className="acid">{account.name} ({account.accountId})</span>
            <Icon name="caret" size={14} />
          </button>
          <button className="opp"><Icon name="ring" size={26} /><span className="oppt"><b>Opportunity score</b><small>Add suggestions to improve</small></span><Icon name="caret" size={14} /></button>
        </div>
        <div className="spacer" />
        <span className="upd">Updated just now</span>
        <button className="sq" title="Refresh"><Icon name="refresh" size={20} /></button>
        <button className="tbtn dis wide">Review and publish</button>
        <button className="sq" title="More"><Icon name="dots" size={16} /></button>
        <div className="pfp"><span className="pbadge">f</span></div>
      </div>

      <div className="views">
        {allViews.map((v, i) => (
          <button key={v.label} className={'vbtn' + (view === i ? ' on' : '')} onClick={() => setView(i)}>
            {v.dot && <i className="vdot" />}<Icon name={v.icon} size={20} />{v.label}
          </button>
        ))}
        {!more && <button className="vbtn plain" onClick={() => setMore(true)}><Icon name="plus" size={16} /> {hidden ? `${hidden} more` : 'See more'}</button>}
        <div className="spacer" />
        <button className="blue" onClick={() => setViewPanel(true)}>Create a view</button>
        <button className="sq" title="Settings"><Icon name="sliders" size={20} /></button>
      </div>

      <div className="searchbar">
        <Icon name="search" size={20} />
        <input placeholder="Search to filter by: name, ID or metrics" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="levels">
        {(['campaigns', 'adsets', 'ads'] as Level[]).map((l) => (
          <div key={l} className={'level' + (level === l ? ' on' : '')} onClick={() => nav('/' + l)}>
            <Icon name={l === 'campaigns' ? 'tabCampaign' : l === 'adsets' ? 'tabAdset' : 'tabAd'} size={24} />
            <span className="lt">{tabLabel(l)}</span>
            {selCount(l) > 0 && l !== 'ads' && (
              <span className="chip" onClick={(e) => { e.stopPropagation(); (l === 'campaigns' ? sel.setCampaigns : sel.setAdsets)([]); }}>
                {selCount(l)} selected <Icon name="closeS" size={12} />
              </span>
            )}
          </div>
        ))}
        <div className="spacer" />
        <DateRange />
      </div>

      <div className="actions">
        <button className="create" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> Create</button>
        <div className="split">
          <button className="tbtn" disabled={!hasSel} onClick={duplicate}><Icon name="duplicate" size={20} /> Duplicate</button>
          <button className="tbtn" disabled={!hasSel}><Icon name="caret" size={14} /></button>
        </div>
        <div className="split">
          <button className="tbtn" disabled={!hasSel} onClick={editFirst}><Icon name="pencil" size={20} /> Edit</button>
          <button className="tbtn" disabled={!hasSel}><Icon name="caret" size={14} /></button>
        </div>
        <button className="tbtn sqb" disabled={!hasSel} onClick={remove}><Icon name="trash" size={20} /></button>
        <i className="vsep" />
        <button className="tbtn"><Icon name="flask" size={20} /> A/B test</button>
        <button className="tbtn sqb"><Icon name="preview" size={20} /></button>
        <button className="tbtn plain">More <Icon name="caret" size={14} /></button>
        <div className="spacer" />
        <button className={'tbtn' + (showChart ? ' on' : '')} onClick={() => setShowChart(!showChart)}><Icon name="chart" size={20} /> Charts</button>
        <button className="tbtn"><Icon name="columns" size={20} /> Columns: Copy of Performance <Icon name="caret" size={14} /></button>
        <button className="tbtn"><Icon name="breakdown" size={20} /> Breakdown <Icon name="caret" size={14} /></button>
        <button className="tbtn"><Icon name="reports" size={20} /> <Icon name="caret" size={14} /></button>
        <div className="split">
          <button className="tbtn sqb"><Icon name="download" size={20} /></button>
          <button className="tbtn sqb"><Icon name="caret" size={14} /></button>
        </div>
        <button className="tbtn sqb"><Icon name="sliders" size={20} /></button>
      </div>

      {showChart && (
        <StatsChart
          url={`/api/stats/daily?${new URLSearchParams({ level, ids: selected.join(','), ...(range.from && { from: range.from }), ...(range.to && { to: range.to }) })}&${filterQs}`}
        />
      )}
      {level === 'campaigns' && <Campaigns {...props} />}
      {level === 'adsets' && <AdSets {...props} />}
      {level === 'ads' && <Ads {...props} />}
      {creating && (
        <CreateModal
          onClose={() => setCreating(false)}
          onPick={(kind, objective) => { setCreating(false); setNewKind({ kind, objective }); }}
        />
      )}
      {newKind && <EntityModal kind={newKind.kind} presetObjective={newKind.objective} onClose={() => setNewKind(null)} onSaved={(r) => nav(`/edit/${newKind.kind}/${r.id}`)} />}
      {editing && <EntityModal kind={level} initial={editing} onClose={() => setEditing(null)} />}
      {acctOpen && <AccountModal onClose={() => setAcctOpen(false)} />}
      {viewPanel && <CreateViewPanel onClose={() => setViewPanel(false)} onSave={saveView} filterSummary={filterSummary} />}
    </div>
  );
}

function Err({ msg }: { msg: string }) {
  return msg ? <div className="error">{msg}</div> : null;
}

interface ListProps<T> {
  data: T[]; loading: boolean; error: string;
  selected: string[]; onSelect: (ids: string[]) => void; onEdit: (r: T) => void;
}

function Campaigns({ data, loading, error, selected, onSelect, onEdit }: ListProps<Campaign>) {
  const { range } = useRange();
  const cols = withEdit(campaignCols<Campaign>('campaigns', onEdit, 'Campaign', (r) => r.objective, (r) => `${money(r.budget)} ${r.budgetType}`), 'campaigns', range);
  return (<><Err msg={error} /><DataTable rows={data} columns={cols} rowId={(r) => r.id} selected={selected} onSelect={onSelect} loading={loading} footerLabel="campaigns" /></>);
}

function AdSets({ data, loading, error, selected, onSelect, onEdit }: ListProps<AdSet>) {
  const { range } = useRange();
  const cols = withEdit(campaignCols<AdSet>('adsets', onEdit, 'Ad set', () => 'Sales', (r) => `${money(r.budget)} ${r.budgetType}`, (r) => r.campaignName), 'adsets', range);
  return (<><Err msg={error} /><DataTable rows={data} columns={cols} rowId={(r) => r.id} selected={selected} onSelect={onSelect} loading={loading} footerLabel="ad sets" /></>);
}

function Ads({ data, loading, error, selected, onSelect, onEdit }: ListProps<Ad>) {
  const { range } = useRange();
  const cols = withEdit<Ad>([offOn<Ad>('ads'), nameCol<Ad>('Ad', onEdit, true), ...metricCols<Ad>()], 'ads', range);
  return (<><Err msg={error} /><DataTable rows={data} columns={cols} rowId={(r) => r.id} selected={selected} onSelect={onSelect} loading={loading} footerLabel="ads" /></>);
}

