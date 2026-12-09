import { useRef, useEffect, useState } from 'react';
import Media, { isVideo } from '../components/Media';
import { useNavigate } from 'react-router-dom';
import type { Ad, AdSet, Campaign, Metrics, Status } from '../../shared/types';
import DataTable, { type Column } from '../components/DataTable';
import Icon from '../components/Icon';
import PIcon from '../components/PreviewIcons';
import MetaAiIcon from '../components/MetaAiIcon';
import CreateModal from '../components/CreateModal';
import { money, num, refresh, send, useFetch } from '../api';
import DateRange from '../components/DateRange';
import StatsChart from '../components/StatsChart';
import { compute, useRange } from '../dates';
import EntityModal, { type Kind } from '../components/EntityModal';
import { useSelection } from '../selection';
import { useAccount } from '../account';
import AccountModal from '../components/AccountModal';
import CreateViewPanel, { type ViewDraft } from '../components/CreateViewPanel';
import { editorPath } from '../editorRoutes';
import { fileToAvatar, useProfiles, useTopAvatar } from '../profiles';

type Level = Kind;

interface View { label: string; icon: string; dot?: boolean; status?: string; delivery?: boolean; search?: string; custom?: boolean; description?: string }
const views: View[] = [
  { label: 'All ads', icon: 'folder' },
  { label: 'Had delivery', icon: 'delivery', delivery: true },
  { label: 'Actions', icon: 'actionsUp' },
  { label: 'Active ads', icon: 'plane', status: 'ACTIVE' },
];
const names: Record<Level, string> = { campaigns: 'Campaigns', adsets: 'Ad sets', ads: 'Ads' };
const loadViews = (): View[] => { try { return JSON.parse(localStorage.getItem('customViews') ?? '[]'); } catch { return []; } };
const metricChoices = [
  { key: 'delivery', label: 'Delivery', group: 'Performance' },
  { key: 'actions', label: 'Actions', group: 'Performance' },
  { key: 'attr', label: 'Attribution setting', group: 'Performance' },
  { key: 'results', label: 'Results', group: 'Performance' },
  { key: 'reach', label: 'Reach', group: 'Performance' },
  { key: 'freq', label: 'Frequency', group: 'Performance' },
  { key: 'cpr', label: 'Cost per result', group: 'Performance' },
  { key: 'leads', label: 'Leads', group: 'Performance' },
  { key: 'cpl', label: 'Cost per lead', group: 'Performance' },
  { key: 'reg', label: 'Registrations completed', group: 'Performance' },
  { key: 'cpreg', label: 'Cost per registration', group: 'Performance' },
  { key: 'ctr', label: 'CTR (all)', group: 'Performance' },
  { key: 'cpm', label: 'CPM', group: 'Performance' },
  { key: 'cpc', label: 'CPC (all)', group: 'Performance' },
  { key: 'budget', label: 'Budget', group: 'Budget' },
  { key: 'spent', label: 'Amount spent', group: 'Budget' },
  { key: 'impr', label: 'Impressions', group: 'Performance' },
  { key: 'clicks', label: 'Clicks (all)', group: 'Performance' },
];
const loadHiddenColumns = (level: Level): string[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(`hiddenMetricColumns:${level}`) ?? '[]');
    return Array.isArray(saved) && saved.every((x) => typeof x === 'string') ? saved : [];
  } catch { return []; }
};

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
  return { key: 'status', title: 'Off / On', width: 92, value: (r) => r.status, render: (r) => <Toggle kind={kind} row={r} /> };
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
          <RowActions r={r} onEdit={onEdit} />
        </div>
      ),
    },
    {
      key: 'delivery', title: 'Delivery', width: 110, value: (r) => r.status,
      render: (r) => <span className="deliv"><i className={'dot ' + (r.status === 'ACTIVE' ? 'g' : '')} />{r.status === 'ACTIVE' ? 'Active' : r.status === 'IN_REVIEW' ? 'In review' : r.status === 'REJECTED' ? 'Rejected' : 'Off'}</span>,
    },
    { key: 'actions', title: 'Actions', width: 90, sortable: false, value: () => '', render: () => '—' },
    {
      key: 'attr', title: 'Attribution setting', width: 130, sortable: false, value: () => '',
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

const RowActions = <T,>({ r, onEdit }: { r: T; onEdit: (r: T) => void }) => (
  <div className="rowact">
    <button><Icon name="chart" size={12} /> Charts</button>
    <button onClick={() => onEdit(r)}><Icon name="pencil" size={12} /> Edit</button>
    <button><Icon name="duplicate" size={12} /> Duplicate</button>
    <button><Icon name="compare" size={12} /> Compare</button>
    <button aria-label="More"><Icon name="dots" size={12} /></button>
  </div>
);

function AdThumb<T extends { imageUrl?: string; name: string; settings?: Record<string, unknown> }>({ r, onOpen }: { r: T; onOpen: (r: T) => void }) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const timer = useRef<number>();
  const s = r.settings ?? {};
  const page = String(s.page ?? 'Gate of Olympus');
  const cta = String(s.cta || 'Download');
  const profiles = useProfiles();
  const pageIcon = profiles.find((p) => p.name === page)?.icon || String(s.pageProfileIcon || s.adIcon || '');
  const show = (el: HTMLElement) => {
    window.clearTimeout(timer.current);
    const b = el.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(b.right + 8, window.innerWidth - 268)), top: Math.max(8, Math.min(b.top - 24, window.innerHeight - 500)) });
  };
  const hide = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setPos(null), 120); };
  return (
    <span className="thumb-wrap" onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={hide}>
      {r.imageUrl ? <Media className="thumb" src={r.imageUrl} /> : <span className="thumb empty"><Icon name="preview" size={20} /></span>}
      <span className="thumb-zoom"><Icon name="search" size={10} /></span>
      {pos && (
        <div className="ad-pop" style={{ left: pos.left, top: pos.top }} onMouseEnter={() => window.clearTimeout(timer.current)} onMouseLeave={hide} onClick={(e) => e.stopPropagation()}>
          <div className="ad-pop-h"><span className="ad-pop-av">{pageIcon ? <img src={pageIcon} alt="" /> : page[0]}</span><div><b>{page}</b><small>Sponsored</small></div><span>···</span></div>
          {s.primaryText ? <div className="ad-pop-t">{String(s.primaryText)}</div> : null}
          <div className="ad-pop-m">{r.imageUrl ? <Media src={r.imageUrl} /> : <div className="ad-pop-empty">No creative</div>}</div>
          <div className="ad-pop-c"><b>{isVideo(r.imageUrl) ? page : String(s.headline || r.name)}</b><span>{cta}</span></div>
          <div className="ad-pop-r"><span><PIcon n="like" s={14} /> Like</span><span><PIcon n="comment" s={14} /> Comment</span><span><PIcon n="share" s={14} /> Share</span></div>
          <button className="ad-pop-b" onClick={() => onOpen(r)}><Icon name="preview" size={16} /> Open ad preview</button>
        </div>
      )}
    </span>
  );
}

const nameCol = <T extends { name: string; imageUrl?: string; settings?: Record<string, unknown> }>(title: string, onEdit: (r: T) => void, thumb = false, sub?: (r: T) => string): Column<T> => ({
  key: 'name', title, width: 280, value: (r) => r.name,
  render: (r) => (
    <div className="namecell">
      {thumb && <AdThumb r={r} onOpen={onEdit} />}
      <div>
        <span className="nm">{r.name}</span>
        {sub && <div className="sub l">{sub(r)}</div>}
        <RowActions r={r} onEdit={onEdit} />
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
  const [topAvatar, setTopAvatar] = useTopAvatar();
  const avatarInput = useRef<HTMLInputElement>(null);
  const pickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { setTopAvatar(await fileToAvatar(file, 128)); } catch { /* unsupported image */ }
  };
  const { range } = useRange();
  const [showChart, setShowChart] = useState(false);
  const [adsSel, setAdsSel] = useState<string[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [newKind, setNewKind] = useState<{ kind: Kind; objective?: string } | null>(null);
  const [acctOpen, setAcctOpen] = useState(false);
  const [viewPanel, setViewPanel] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>(() => loadHiddenColumns(level));
  const [lastUpdated, setLastUpdated] = useState(() => Date.now());
  useEffect(() => {
    setHiddenColumns(loadHiddenColumns(level));
    setColumnsOpen(false);
  }, [level]);
  const allViews = more ? [...views, ...custom] : [...views.slice(0, 4), ...custom.slice(0, 1)];
  const hidden = more ? 0 : Math.max(0, custom.length - 1);
  const cur = allViews[view] ?? views[0];

  const q = search || cur.search || '';
  const makeUrl = (target: Level) => {
    const params = new URLSearchParams();
    if (q) params.set('search', q);
    if (cur.status) params.set('status', cur.status);
    if (cur.delivery) params.set('delivery', '1');
    if (target !== 'campaigns' && sel.campaigns.length) params.set('campaignIds', sel.campaigns.join(','));
    if (target === 'ads' && sel.adsets.length) params.set('adSetIds', sel.adsets.join(','));
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
    return `/api/${target}?${params}`;
  };
  const campaignUrl = makeUrl('campaigns');
  const adSetUrl = makeUrl('adsets');
  const adUrl = makeUrl('ads');
  const filterParams = new URLSearchParams();
  if (q) filterParams.set('search', q);
  if (cur.status) filterParams.set('status', cur.status);
  if (cur.delivery) filterParams.set('delivery', '1');
  const filterQs = filterParams.toString();

  const nc = sel.campaigns.length;
  const ns = sel.adsets.length;
  const campaignCountLabel = (n: number) => `${n} ${n === 1 ? 'campaign' : 'campaigns'}`;
  const adSetCountLabel = (n: number) => `${n} ${n === 1 ? 'ad set' : 'ad sets'}`;
  const tabLabel = (l: Level) => {
    if (l === 'adsets') return nc > 0 ? `Ad sets for ${campaignCountLabel(nc)}` : 'Ad sets';
    if (l === 'ads') return ns > 0 ? `Ads for ${adSetCountLabel(ns)}` : nc > 0 ? `Ads for ${campaignCountLabel(nc)}` : 'Ads';
    return 'Campaigns';
  };
  const selCount = (l: Level) => (l === 'campaigns' ? nc : l === 'adsets' ? ns : adsSel.length);
  const selected = level === 'campaigns' ? sel.campaigns : level === 'adsets' ? sel.adsets : adsSel;
  const setSelected = level === 'campaigns' ? sel.setCampaigns : level === 'adsets' ? sel.setAdsets : setAdsSel;
  const hasSel = selected.length > 0;
  const campaignsFetch = useFetch<any>(campaignUrl);
  const adSetsFetch = useFetch<any>(adSetUrl);
  const adsFetch = useFetch<any>(adUrl);
  const activeFetch = level === 'campaigns' ? campaignsFetch : level === 'adsets' ? adSetsFetch : adsFetch;
  const { data, error } = activeFetch;
  const loading = campaignsFetch.loading || adSetsFetch.loading || adsFetch.loading;
  const refreshError = !!(campaignsFetch.error || adSetsFetch.error || adsFetch.error);
  useEffect(() => {
    if (!loading && !refreshError) setLastUpdated(Date.now());
  }, [loading, refreshError, campaignsFetch.data, adSetsFetch.data, adsFetch.data]);
  const updatedLabel = loading
    ? 'Updating…'
    : refreshError
      ? 'Update failed'
      : Date.now() - lastUpdated < 60_000
        ? 'Updated just now'
        : `Updated ${Math.floor((Date.now() - lastUpdated) / 60_000)} min ago`;
  const selRows = data.filter((r) => selected.includes(r.id));

  const duplicate = async () => {
    for (const r of selRows) {
      const body: Record<string, unknown> = { name: r.name + ' - Copy', status: 'PAUSED', budget: r.budget, budgetType: r.budgetType };
      if (level === 'campaigns') body.objective = r.objective;
      if (level === 'adsets') Object.assign(body, { campaignId: r.campaignId, audience: r.audience });
      if (level === 'ads') Object.assign(body, { adSetId: r.adSetId, format: r.format, imageUrl: r.imageUrl, creativeId: r.creativeId });
      await send('POST', `/api/${level}`, body);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete ${selRows.length} selected item(s)? Child items will be deleted too.`)) return;
    for (const r of selRows) await send('DELETE', `/api/${level}/${r.id}`);
    setSelected([]);
  };
  const editFirst = () => selRows[0] && goEdit(selRows[0]);
  const goEdit = (r: { id: string; campaignId?: string; adSetId?: string }) => {
    const selection = {
      campaignId: level === 'campaigns' ? r.id : r.campaignId,
      adSetId: level === 'adsets' ? r.id : r.adSetId,
      adId: level === 'ads' ? r.id : undefined,
    };
    nav(editorPath(level, r.id, account.accountId, selection), { state: { initialDoc: r } });
  };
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
  const toggleColumn = (key: string) => {
    const next = hiddenColumns.includes(key) ? hiddenColumns.filter((k) => k !== key) : [...hiddenColumns, key];
    setHiddenColumns(next);
    localStorage.setItem(`hiddenMetricColumns:${level}`, JSON.stringify(next));
  };
  const availableMetricChoices = metricChoices.filter((choice) => level === 'ads'
    ? !['delivery', 'actions', 'attr', 'budget'].includes(choice.key)
    : !['leads', 'cpl', 'reg', 'cpreg'].includes(choice.key));
  const [dragKey, setDragKey] = useState('');
  const [, setOrderTick] = useState(0);
  const storedOrder = (): string[] => {
    const read = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k + level) ?? '[]'); } catch { return []; } };
    const o = read('colOrder:');
    return [...o, ...read('colShown:').filter((k) => !o.includes(k))];
  };
  const order0 = storedOrder();
  const rank0 = (k: string) => { const i = order0.indexOf(k); return i < 0 ? 1e6 : i; };
  const orderedChoices = availableMetricChoices.map((c, i) => ({ c, i })).sort((a, b) => rank0(a.c.key) - rank0(b.c.key) || a.i - b.i).map((x) => x.c);
  const moveColumn = (to: string) => {
    if (!dragKey || dragKey === to) { setDragKey(''); return; }
    const keys = orderedChoices.map((c) => c.key);
    keys.splice(keys.indexOf(dragKey), 1);
    keys.splice(keys.indexOf(to), 0, dragKey);
    localStorage.setItem('colOrder:' + level, JSON.stringify(keys));
    window.dispatchEvent(new Event('colorder'));
    setDragKey('');
    setOrderTick((n) => n + 1);
  };
  const props = { data, loading, error, selected, onSelect: setSelected, onEdit: goEdit, hiddenColumns };

  return (
    <div className={'mgr' + (viewPanel ? ' with-panel' : '')}>
      <div className="head">
        <h1>{names[level]}</h1>
        <div className="acctbox">
          <button className="acct" onClick={() => setAcctOpen(true)}>
            <span className="ic"><Icon name="account" size={16} /></span>
            <span className="acid">{account.name} ({account.accountId})</span>
            <Icon name="caret" size={14} />
          </button>
          <button className="opp"><Icon name="ring" size={26} /><span className="oppt"><b>Opportunity score</b><small>Add suggestions to improve</small></span><Icon name="caret" size={14} /></button>
        </div>
        <div className="spacer" />
        <span className="upd" aria-live="polite">{updatedLabel}</span>
        <button type="button" className={'sq' + (loading ? ' refreshing' : '')} title="Refresh campaigns, ad sets, and ads" aria-label="Refresh campaigns, ad sets, and ads" disabled={loading} onClick={refresh}><Icon name="refresh" size={20} /></button>
        <button className="tbtn dis wide">Review and publish</button>
        <button className="sq" title="More"><Icon name="dots" size={16} /></button>
        <div className="pfp" role="button" tabIndex={0} title="Change profile picture" aria-label="Change profile picture" style={topAvatar ? { backgroundImage: `url(${topAvatar})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} onClick={() => avatarInput.current?.click()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') avatarInput.current?.click(); }}>
          <span className="pbadge"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.6 15V8.7h2.1l.3-2.4H9.6V4.8c0-.7.2-1.2 1.2-1.2h1.3V1.5c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.1-3.2 3.2v1.7H4.9v2.4H7V15z" fill="currentColor" /></svg></span>
          <input ref={avatarInput} type="file" hidden accept="image/*" onChange={pickAvatar} />
          {topAvatar && <button type="button" className="pfp-x" title="Reset picture" aria-label="Reset picture" onClick={(e) => { e.stopPropagation(); setTopAvatar(''); }}>✕</button>}
        </div>
      </div>

      <div className="workspace-frame">
        <div className="views">
          {allViews.map((v, i) => (
            <button key={v.label} className={'vbtn' + (view === i ? ' on' : '')} onClick={() => setView(i)}>
              {v.dot && <i className="vdot" />}<Icon name={v.icon} size={20} />{v.label}
            </button>
          ))}
          {!more && <button className="vbtn plain" onClick={() => setMore(true)}><Icon name="plus" size={16} /> {hidden ? `${hidden} more` : 'See more'}</button>}
          <div className="spacer" />
          <button className="blue" onClick={() => setViewPanel(true)}>Create a view</button>
          <button className="sq" title="Settings" aria-label="Settings"><Icon name="sliders" size={20} /></button>
        </div>

        <div className="searchbar">
          <Icon name="searchFilter" size={20} />
          <input placeholder="Search to filter by: name, ID or metrics" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <div className="levels">
          {(['campaigns', 'adsets', 'ads'] as Level[]).map((l) => (
            <div key={l} data-level={l} className={'level' + (level === l ? ' on' : '')} onClick={() => nav('/' + l)}>
              <Icon name={l === 'campaigns' ? 'tabCampaign' : l === 'adsets' ? 'tabAdset' : 'tabAd'} size={16} />
              <span className="lt">{tabLabel(l)}</span>
              {selCount(l) > 0 && (
                <span className="chip" onClick={(e) => {
                  e.stopPropagation();
                  if (l === 'campaigns') sel.setCampaigns([]);
                  else if (l === 'adsets') sel.setAdsets([]);
                  else setAdsSel([]);
                }}>
                  {selCount(l)} selected <b style={{fontSize:14,lineHeight:1}}>×</b>
                </span>
              )}
            </div>
          ))}
          <div className="spacer" />
          <DateRange />
        </div>

        <div className="actions">
          <button className={'create' + (hasSel ? ' has-selection' : '')} onClick={() => setCreating(true)}><Icon name="plus" size={16} /><span>Create</span></button>
          <div className="split">
            <button className="tbtn" disabled={!hasSel} onClick={duplicate}><Icon name="duplicate" size={20} /> Duplicate</button>
            <button className="tbtn" disabled={!hasSel}><Icon name="caret" size={14} /></button>
          </div>
          <div className="split">
            <button className="tbtn" disabled={!hasSel} onClick={editFirst}><Icon name="pencil" size={20} /> Edit</button>
            <button className="tbtn" disabled={!hasSel}><Icon name="caret" size={14} /></button>
          </div>
          {level === 'ads' && hasSel && <button className="tbtn sqb" onClick={remove}><Icon name="trash" size={20} /></button>}
          <i className="vsep" />
          <button className="tbtn"><MetaAiIcon /> Analysis</button>
          <button className="tbtn"><Icon name="flask" size={14} /> A/B test</button>
          <button className="tbtn plain">More <Icon name="caret" size={14} /></button>
          <div className="spacer" />
          <button className="tbtn"><Icon name="filter" size={16} /> Filter <Icon name="caret" size={14} /></button>
          <div className="column-picker">
            <button className="tbtn" aria-expanded={columnsOpen} onClick={() => setColumnsOpen(!columnsOpen)}><Icon name="columns" size={20} /> Columns: {hiddenColumns.length ? 'Customized' : 'Copy of Performance'} <Icon name="caret" size={14} /></button>
            {columnsOpen && (
              <div className="column-menu">
                <div className="column-menu-head"><b>Customize columns</b><button aria-label="Close" onClick={() => setColumnsOpen(false)}>×</button></div>
                <p>Select the metrics to show. Click a metric cell to edit; calculated metrics may require impressions or spend first.</p>
                <button className="column-reset" onClick={() => { setHiddenColumns([]); localStorage.removeItem(`hiddenMetricColumns:${level}`); }}>Reset to default</button>
                {['Performance', 'Budget'].map((group) => (
                  <fieldset key={group}>
                    <legend>{group}</legend>
                    {orderedChoices.filter((choice) => choice.group === group).map((choice) => (
                      <label key={choice.key} className={'col-item' + (dragKey === choice.key ? ' dragging' : '')} draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', choice.key); setDragKey(choice.key); }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); moveColumn(choice.key); }} onDragEnd={() => setDragKey('')}>
                        <input type="checkbox" checked={!hiddenColumns.includes(choice.key)} onChange={() => toggleColumn(choice.key)} />
                        {choice.label}
                      </label>
                    ))}
                  </fieldset>
                ))}
              </div>
            )}
          </div>
          <button className="tbtn"><Icon name="breakdown" size={20} /> Breakdown <Icon name="caret" size={14} /></button>
          <button className="tbtn"><Icon name="reports" size={20} /> <Icon name="caret" size={14} /></button>
          <div className="split">
            <button className="tbtn sqb"><Icon name="download" size={20} /></button>
            <button className="tbtn sqb"><Icon name="caret" size={14} /></button>
          </div>
          <button className={'tbtn sqb' + (showChart ? ' on' : '')} aria-label="Charts" title="Charts" onClick={() => setShowChart(!showChart)}><Icon name="chartSquare" size={20} /></button>
        </div>

        {showChart && (
          <StatsChart
            url={`/api/stats/daily?${new URLSearchParams({ level, ids: selected.join(','), ...(range.from && { from: range.from }), ...(range.to && { to: range.to }) })}&${filterQs}`}
          />
        )}
        {level === 'campaigns' && <Campaigns {...props} />}
        {level === 'adsets' && <AdSets {...props} />}
        {level === 'ads' && <Ads {...props} />}
      </div>

      {creating && (
        <CreateModal
          onClose={() => setCreating(false)}
          onPick={(kind, objective) => { setCreating(false); setNewKind({ kind, objective }); }}
        />
      )}
      {newKind && <EntityModal kind={newKind.kind} presetObjective={newKind.objective} onClose={() => setNewKind(null)} onSaved={(r) => nav(editorPath(newKind.kind, r.id, account.accountId, {
        campaignId: newKind.kind === 'campaigns' ? r.id : r.campaignId,
        adSetId: newKind.kind === 'adsets' ? r.id : r.adSetId,
        adId: newKind.kind === 'ads' ? r.id : undefined,
      }))} />}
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
  hiddenColumns: string[];
}

function Campaigns({ data, loading, error, selected, onSelect, onEdit, hiddenColumns }: ListProps<Campaign>) {
  const { range } = useRange();
  const cols = withEdit(campaignCols<Campaign>('campaigns', onEdit, 'Campaign', (r) => r.objective, (r) => `${money(r.budget)} ${r.budgetType}`), 'campaigns', range).filter((c) => c.key === 'status' || c.key === 'name' || !hiddenColumns.includes(c.key));
  return (<><Err msg={error} /><DataTable rows={data} columns={cols} rowId={(r) => r.id} selected={selected} onSelect={onSelect} loading={loading} footerLabel="campaigns" storageKey="campaigns" /></>);
}

function AdSets({ data, loading, error, selected, onSelect, onEdit, hiddenColumns }: ListProps<AdSet>) {
  const { range } = useRange();
  const cols = withEdit(campaignCols<AdSet>('adsets', onEdit, 'Ad set', () => 'Sales', (r) => `${money(r.budget)} ${r.budgetType}`, (r) => r.campaignName), 'adsets', range).filter((c) => c.key === 'status' || c.key === 'name' || !hiddenColumns.includes(c.key));
  return (<><Err msg={error} /><DataTable rows={data} columns={cols} rowId={(r) => r.id} selected={selected} onSelect={onSelect} loading={loading} footerLabel="ad sets" storageKey="adsets" /></>);
}

function Ads({ data, loading, error, selected, onSelect, onEdit, hiddenColumns }: ListProps<Ad>) {
  const { range } = useRange();
  const cols = withEdit<Ad>([offOn<Ad>('ads'), nameCol<Ad>('Ad', onEdit, true), ...metricCols<Ad>()], 'ads', range).filter((c) => c.key === 'status' || c.key === 'name' || !hiddenColumns.includes(c.key));
  return (<><Err msg={error} /><DataTable rows={data} columns={cols} rowId={(r) => r.id} selected={selected} onSelect={onSelect} loading={loading} footerLabel="ads" storageKey="ads" /></>);
}
