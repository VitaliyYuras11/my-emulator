import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Media, { MEDIA_ACCEPT, MEDIA_MAX } from '../components/Media';
import { useNavigate, useParams } from 'react-router-dom';
import type { Settings } from '../../shared/types';
import Icon from '../components/Icon';
import { money, send } from '../api';
import { useAccount } from '../account';
import {
  AdvancedPreview, Badge, Card, Chk, Collapsible, Field, FeedPreview, Note, Radios, Sel, Switch, Txt,
} from '../components/EditorParts';
import PlacementsCard, { BrandIcon, defaultPlacements } from '../components/PlacementsCard';

const previewSections: { name: string; ratio: 'square' | 'tall' }[] = [
  { name: 'Facebook Feed', ratio: 'square' }, { name: 'Instagram feed', ratio: 'square' },
  { name: 'Instagram Stories', ratio: 'tall' }, { name: 'Facebook Stories', ratio: 'tall' }, { name: 'Instagram Reels', ratio: 'tall' },
];

type Level = 'campaigns' | 'adsets' | 'ads';
type Doc = { id: string; name: string; status: string; settings?: Settings; [k: string]: any };
interface Tree {
  campaign: { id: string; name: string; status: string };
  adsets: { id: string; name: string; status: string; campaignId: string }[];
  ads: { id: string; name: string; status: string; adSetId: string; imageUrl?: string }[];
}
interface Draft { name: string; status: string; imageUrl: string; objective: string; budget: number; budgetType: string; audience: string; s: Settings }

const labels: Record<Level, string> = { campaigns: 'Campaign', adsets: 'Ad set', ads: 'Ad' };
const toDraft = (d: Doc): Draft => ({
  name: d.name, status: d.status, imageUrl: d.imageUrl ?? '', objective: d.objective ?? '', budget: d.budget ?? 0,
  budgetType: d.budgetType ?? 'Daily', audience: d.audience ?? '', s: { ...(d.settings ?? {}) },
});

export default function EditorPage() {
  const { level: lv, id = '' } = useParams();
  const level = (['campaigns', 'adsets', 'ads'].includes(lv ?? '') ? lv : 'campaigns') as Level;
  const nav = useNavigate();
  const { account } = useAccount();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tree, setTree] = useState<Tree | null>(null);
  const [tab, setTab] = useState<'edit' | 'review'>('edit');
  const [panel, setPanel] = useState(true);
  const [search, setSearch] = useState('');
  const [menu, setMenu] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [adv, setAdv] = useState(false);
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [defs, setDefs] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/${level}/${id}`);
    if (!r.ok) return setNotFound(true);
    const d: Doc = await r.json();
    setDoc(d);
    setDraft(toDraft(d));
    const t = await fetch(`/api/tree/${level === 'campaigns' ? d.id : d.campaignId}`);
    if (t.ok) setTree(await t.json());
  }, [level, id]);

  useEffect(() => { setDoc(null); setDraft(null); setNotFound(false); setTab('edit'); setErr(''); setSaved(false); load(); }, [load]);

  const dirty = !!doc && !!draft && JSON.stringify(draft) !== JSON.stringify(toDraft(doc));
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (notFound) return <div className="editor-empty">This {labels[level].toLowerCase()} no longer exists. <a className="lnk" onClick={() => nav('/' + level)}>Back to Ads Manager</a></div>;
  if (!doc || !draft) return <div className="editor-empty">Loading…</div>;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v });
  const s = draft.s;
  const g = (k: string, d: string) => (typeof s[k] === 'string' ? (s[k] as string) : d);
  const gb = (k: string, d: boolean) => (typeof s[k] === 'boolean' ? (s[k] as boolean) : d);
  const ga = (k: string, d: string[]) => (Array.isArray(s[k]) ? (s[k] as string[]) : d);
  const ss = (k: string, v: string | boolean | string[]) => setDraft({ ...draft, s: { ...s, [k]: v } });

  const go = (to: string) => {
    if (dirty && !window.confirm('You have unsaved changes. Discard them and leave?')) return;
    nav(to);
  };
  const close = () => go('/' + level);

  const publish = async () => {
    if (!draft.name.trim()) return setErr('Name is required');
    setBusy(true);
    try {
      const body: Record<string, unknown> = { name: draft.name.trim(), status: draft.status, settings: s };
      if (level === 'ads') body.imageUrl = draft.imageUrl;
      if (level !== 'ads') Object.assign(body, { budget: Number(draft.budget) || 0, budgetType: draft.budgetType });
      if (level === 'campaigns') body.objective = draft.objective;
      if (level === 'adsets') body.audience = draft.audience;
      await send('PATCH', `/api/${level}/${id}`, body);
      await load();
      setErr('');
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MEDIA_MAX) return setErr('File must be under 100 MB');
    try {
      const r = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Upload failed');
      set('imageUrl', (await r.json()).url);
      setErr('');
    } catch (ex) {
      setErr((ex as Error).message);
    }
  };

  const treeAction = async (kind: Level, nodeId: string, name: string, action: 'dup' | 'del' | 'addAdset' | 'addAd') => {
    setMenu('');
    try {
      if (action === 'del') {
        if (!window.confirm(`Delete "${name}"? Child items will be deleted too.`)) return;
        await send('DELETE', `/api/${kind}/${nodeId}`);
        if (nodeId === id || kind === 'campaigns' || (kind === 'adsets' && level === 'ads' && doc.adSetId === nodeId)) nav('/' + level, { replace: true });
        else await load();
        return;
      }
      const row = await (await fetch(`/api/${kind}/${nodeId}`)).json();
      let created: Doc;
      if (action === 'addAdset') created = await send<Doc>('POST', '/api/adsets', { name: 'New ad set', campaignId: nodeId });
      else if (action === 'addAd') created = await send<Doc>('POST', '/api/ads', { name: 'New ad', adSetId: nodeId });
      else {
        const body: Record<string, unknown> = { name: name + ' - Copy', status: 'PAUSED', budget: row.budget, budgetType: row.budgetType, settings: row.settings };
        if (kind === 'campaigns') body.objective = row.objective;
        if (kind === 'adsets') Object.assign(body, { campaignId: row.campaignId, audience: row.audience });
        if (kind === 'ads') Object.assign(body, { adSetId: row.adSetId, format: row.format, imageUrl: row.imageUrl });
        created = await send<Doc>('POST', `/api/${kind}`, body);
      }
      const dest = action === 'addAdset' ? 'adsets' : action === 'addAd' ? 'ads' : kind;
      go(`/edit/${dest}/${created.id}`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const q = search.trim().toLowerCase();
  const hit = (n: string) => !q || n.toLowerCase().includes(q);
  const campaignName = tree?.campaign.name ?? doc.campaignName ?? doc.name;
  const adSetName = level === 'adsets' ? doc.name : doc.adSetName;
  const adsHere = tree && level !== 'campaigns' ? tree.ads.filter((a) => a.adSetId === (level === 'ads' ? doc.adSetId : doc.id)) : [];
  const crumbs = [
    { t: campaignName, to: tree ? `/edit/campaigns/${tree.campaign.id}` : '' },
    ...(level !== 'campaigns' ? [{ t: adSetName, to: level === 'ads' ? `/edit/adsets/${doc.adSetId}` : '' }] : []),
    ...(level === 'ads' ? [{ t: draft.name, to: '' }] : level === 'adsets' ? [{ t: `${adsHere.length} Ad${adsHere.length === 1 ? '' : 's'}`, to: '' }] : []),
  ];
  const parentStatus = level === 'ads' ? tree?.adsets.find((a) => a.id === doc.adSetId)?.status : undefined;

  const Node = ({ kind, nodeId, name, status, depth, children }: { kind: Level; nodeId: string; name: string; status: string; depth: number; children?: ReactNode }) => (
    <div>
      <div className={'tn' + (nodeId === id ? ' on' : '') + (status !== 'ACTIVE' ? ' off' : '')} style={{ paddingLeft: 10 + depth * 18 }}>
        <span className="tn-ic"><Icon name={kind === 'campaigns' ? 'folder' : kind === 'adsets' ? 'tabAdset' : 'tabAd'} size={18} /></span>
        <a title={name} onClick={() => go(`/edit/${kind}/${nodeId}`)}>{name}</a>
        <button className="tn-m" onClick={() => setMenu(menu === nodeId ? '' : nodeId)}><Icon name="dots" size={14} /></button>
        {menu === nodeId && (
          <div className="tn-menu" onMouseLeave={() => setMenu('')}>
            <button onClick={() => treeAction(kind, nodeId, name, 'dup')}>Duplicate</button>
            {kind === 'campaigns' && <button onClick={() => treeAction(kind, nodeId, name, 'addAdset')}>Add ad set</button>}
            {kind === 'adsets' && <button onClick={() => treeAction(kind, nodeId, name, 'addAd')}>Add ad</button>}
            <button onClick={() => treeAction(kind, nodeId, name, 'del')}>Delete</button>
          </div>
        )}
      </div>
      {children}
    </div>
  );

  const imageSrc = draft.imageUrl || undefined;
  const prev = {
    page: g('page', 'Your Page'), text: g('primaryText', ''), headline: g('headline', draft.name), cta: g('cta', 'Learn more'),
    image: imageSrc, url: g('url', ''),
  };

  return (
    <div className="editor">
      <div className="e-rail">
        <button onClick={close} title="Close"><Icon name="close" size={20} /></button>
        <button className="on" title="Edit"><Icon name="pencil" size={20} /></button>
        <button onClick={() => go('/' + level)} title="Ads Manager"><Icon name="chart" size={20} /></button>
        <button onClick={() => go('/history')} title="History"><Icon name="clock" size={20} /></button>
      </div>

      {panel && (
        <aside className="e-tree">
          <div className="et-search"><Icon name="search" size={16} /><input placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="et-list">
            {tree && (
              <Node kind="campaigns" nodeId={tree.campaign.id} name={tree.campaign.name} status={tree.campaign.status} depth={0}>
                {tree.adsets.filter((a) => hit(a.name) || tree.ads.some((x) => x.adSetId === a.id && hit(x.name))).map((a) => (
                  <Node key={a.id} kind="adsets" nodeId={a.id} name={a.name} status={a.status} depth={1}>
                    {tree.ads.filter((x) => x.adSetId === a.id && (hit(x.name) || hit(a.name))).map((x) => (
                      <Node key={x.id} kind="ads" nodeId={x.id} name={x.name} status={x.status} depth={2} />
                    ))}
                  </Node>
                ))}
              </Node>
            )}
          </div>
        </aside>
      )}

      <div className="e-main">
        <header className="e-top">
          <button className="sq" onClick={() => setPanel(!panel)} title="Toggle panel"><Icon name="menu" size={20} /></button>
          <div className="crumbs">
            {crumbs.map((c, i) => (
              <span key={i}>{i > 0 && <i className="sep">›</i>}{c.to ? <a onClick={() => go(c.to)}>{c.t}</a> : <b>{c.t}</b>}</span>
            ))}
          </div>
          <div className="e-tabs">
            <button className={tab === 'edit' ? 'on' : ''} onClick={() => setTab('edit')}><Icon name="pencil" size={16} /> Edit</button>
            <button className={tab === 'review' ? 'on' : ''} onClick={() => setTab('review')}><Icon name="preview" size={16} /> Review</button>
          </div>
          <div className="spacer" />
          {level === 'ads' && parentStatus && <span className="muted">Ad set {parentStatus === 'ACTIVE' ? 'on' : 'off'}</span>}
          <Switch on={draft.status === 'ACTIVE'} onChange={(v) => set('status', v ? 'ACTIVE' : 'PAUSED')} disabled={draft.status !== 'ACTIVE' && draft.status !== 'PAUSED'} />
          <button className="sq" title="More"><Icon name="dots" size={16} /></button>
        </header>

        <div className="e-body">
          <div className="e-center">
            {tab === 'review' ? (
              <Review level={level} draft={draft} account={account.symbol} />
            ) : (
              <>
                <Card>
                  <Field label={`${labels[level]} name`}>
                    <Txt value={draft.name} onChange={(v) => set('name', v)} suffix={<button type="button" className="link-btn">Create template</button>} />
                  </Field>
                </Card>
                {level === 'campaigns' && <CampaignForm {...{ draft, set, g, gb, ss }} />}
                {level === 'adsets' && <AdSetForm {...{ draft, set, g, gb, ga, ss, symbol: account.symbol }} />}
                {level === 'ads' && <AdForm {...{ draft, set, g, gb, ss, fileRef, setAdv, upload }} />}
              </>
            )}
            {err && <div className="error">{err}</div>}
          </div>

          <aside className="e-right">
            {level === 'ads' && (
              <>
                <div className="rec-bar"><span className="rec-ic">✦</span><div><b>Campaign recommendations</b><div className="muted">Your campaign has room to improve.</div></div><Icon name="caret" size={14} /></div>
                <div className="pv-card">
                <div className="pv-top">
                  <Switch on={gb('previewOn', true)} onChange={(v) => ss('previewOn', v)} />
                  <b>Ad preview</b>
                  <div className="spacer" />
                  <button className="ghost" onClick={() => setDefs((v) => !v)}>Review defaults <span className="pv-cnt">3</span></button>
                  <button className="sq" title="Advanced preview" aria-label="Advanced preview" onClick={() => setAdv(true)}>⤢</button>
                  <button className="sq" title="Copy preview link" aria-label="Share" onClick={() => { void navigator.clipboard?.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? '✓' : '↗'} <Icon name="caret" size={12} /></button>
                </div>
                {defs && (
                  <ul className="pv-defs">
                    <li>Advantage+ creative enhancements are on</li>
                    <li>Standard enhancements are applied</li>
                    <li>Advantage+ placements are used</li>
                  </ul>
                )}
                {gb('previewOn', true) && (
                  <>
                    <div className="er-devs"><span className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</span><span className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</span></div>
                    <div className="pv-note"><Icon name="info" size={16} /> Now you can see more variations of your ad in previews <Icon name="caret" size={14} /></div>
                    {previewSections.map((s) => (
                      <div key={s.name} className="pv-sec">
                        <div className="pv-h"><span className="pv-b"><BrandIcon name={s.name} /> {s.name}</span><button className="pv-d" aria-label="More">···</button></div>
                        <div className={device === 'desktop' ? 'pv-grid one' : 'pv-grid'}>
                          <FeedPreview {...prev} ratio={s.ratio} />
                          {device === 'mobile' && <FeedPreview {...prev} ratio={s.ratio} />}
                        </div>
                      </div>
                    ))}
                  </>
                )}
                </div>
              </>
            )}
            {level === 'adsets' && (
              <>
                <Card title="Campaign recommendations">
                  <div className="er-row"><span>✦ Advantage+ sales campaign <span className="pc-i">i</span></span><span className="er-off">Off ▾</span></div>
                  <p className="pc-sm">Advantage+ placements is {gb('advPlacements', false) ? 'on' : 'off'}.</p>
                  <div className="rec">
                    <b>You could get 3% lower cost per result with 6 more Advantage+ creative enhancements for 3 ads</b>
                    <p>We'll deliver different creative variations of your ad when we predict it could help improve performance with:</p>
                    <ul><li>Video touch-ups</li><li>Text improvements</li></ul>
                    <div className="er-btns"><button className="m-cont">Apply now</button><button className="ghost">Preview</button></div>
                  </div>
                  <button className="link-btn">Show more (1) ▾</button>
                </Card>
                <Card>
                  <div className="er-row"><b>Performance may be impacted</b></div>
                  <p className="pc-sm">Evolving changes within the ads ecosystem may affect your performance or reporting.</p>
                  <div className="er-row pc-sm"><b>Ad sets that include the European Region</b><Icon name="caret" size={14} /></div>
                </Card>
                <Card title="Audience definition">
                  <p className="pc-t"><b>Your audience is broad.</b></p>
                  <p className="pc-sm">Broad audiences can improve performance and reach more people likely to respond.</p>
                  <div className="meter3"><i /><i /><i /></div>
                  <div className="meter-l"><span>Narrow</span><span>Broad</span></div>
                  <button className="link-btn">Show estimated audience size ▾</button>
                </Card>
              </>
            )}
            {level === 'campaigns' && (
              <Card title="Campaign recommendations">
                <div className="er-row"><b>Advantage+ sales campaign</b><span className="er-off">Off</span></div>
                <p className="muted">Advantage+ placements is off.</p>
                <button className="link-btn">Show more (1) ▾</button>
              </Card>
            )}
          </aside>
        </div>

        <footer className="e-foot">
          <span className="muted">By clicking Publish, you acknowledge that your use of Meta's ad tools is subject to our <a className="lnk">Terms and Conditions</a>.{saved && <b className="ok"> Saved.</b>}</span>
          <div className="spacer" />
          <button className="m-cancel" onClick={close}>Close</button>
          <button className="m-cancel" disabled={!dirty} onClick={() => setDraft(toDraft(doc))}>Discard draft</button>
          <button className="m-cont" disabled={!dirty || busy} onClick={publish}>Publish</button>
        </footer>
      </div>
      {adv && <AdvancedPreview {...prev} onClose={() => setAdv(false)} />}
    </div>
  );
}

interface FP {
  draft: Draft;
  set: <K extends keyof Draft>(k: K, v: Draft[K]) => void;
  g: (k: string, d: string) => string;
  gb: (k: string, d: boolean) => boolean;
  ss: (k: string, v: string | boolean | string[]) => void;
}

function CampaignForm({ draft, set, g, gb, ss }: FP) {
  return (
    <>
      <Card title="Campaign details">
        <Field label="Buying type"><Sel value={g('buyingType', 'Auction')} onChange={(v) => ss('buyingType', v)} options={['Auction', 'Reservation']} /></Field>
        <Field label="Campaign objective"><Sel value={draft.objective} onChange={(v) => set('objective', v)} options={['Awareness', 'Traffic', 'Engagement', 'Leads', 'App promotion', 'Sales']} /></Field>
        <Field label="Special ad categories" hint="Declare if your ads are related to credit, employment, housing or social issues, elections or politics.">
          <Sel value={g('specialCategory', 'None')} onChange={(v) => ss('specialCategory', v)} options={['None', 'Credit', 'Employment', 'Housing', 'Social issues, elections or politics']} />
        </Field>
      </Card>
      <Card title="Campaign budget">
        <div className="bs-panel">
          <div className="bs-head"><b>Budget strategy</b><span className="bs-badge">Advantage+ {gb('advantageBudget', false) ? 'on' : 'off'}</span></div>
          <div className="bs-body">
            <label className="bs-opt"><input type="radio" checked={gb('advantageBudget', false)} onChange={() => ss('advantageBudget', true)} /><span><b>Campaign budget</b><br /><span className="muted">Automatically distribute your budget to the best opportunities across your campaign.</span></span></label>
            <label className="bs-opt"><input type="radio" checked={!gb('advantageBudget', false)} onChange={() => ss('advantageBudget', false)} /><span><b>Ad set budget</b><br /><span className="muted">Set different bid strategies or budget schedules for each ad set.</span></span></label>
          </div>
        </div>
        {gb('advantageBudget', false) && (
          <>
            <Field label="Budget type"><Sel value={draft.budgetType} onChange={(v) => set('budgetType', v)} options={['Daily', 'Lifetime']} /></Field>
            <Field label="Budget"><Txt type="number" value={draft.budget} onChange={(v) => set('budget', Number(v))} /></Field>
            <Field label="Campaign bid strategy"><Sel value={g('bidStrategy', 'Highest volume')} onChange={(v) => ss('bidStrategy', v)} options={['Highest volume', 'Cost per result goal', 'Bid cap', 'ROAS goal']} /></Field>
          </>
        )}
      </Card>
    </>
  );
}

function AdSetForm({ draft, set, g, gb, ga, ss, symbol }: FP & { ga: (k: string, d: string[]) => string[]; symbol: string }) {
  const placements = ga('placements', defaultPlacements);
  const manual = !gb('advPlacements', false);
  const noEvent = !g('conversionEvent', 'Purchase');
  return (
    <>
      <Card title="Customer lifecycle">
        <Field label="Customer lifecycle strategy"><Sel value={g('lifecycle', 'Standard')} onChange={(v) => ss('lifecycle', v)} options={['Standard', 'Reach new customers', 'Re-engage existing customers']} /></Field>
      </Card>
      <Card title="Conversion">
        <Field label="Conversion location"><Sel value={g('convLocation', 'Website')} onChange={(v) => ss('convLocation', v)} options={['Website', 'App', 'Messaging apps', 'Instant forms', 'Calls']} /></Field>
        <Field label="Performance goal"><Sel value={g('perfGoal', 'Maximize number of conversions')} onChange={(v) => ss('perfGoal', v)} options={['Maximize number of conversions', 'Maximize number of landing page views', 'Maximize value of conversions']} /></Field>
        <Field label="Dataset"><Sel value={g('dataset', 'Golden 03')} onChange={(v) => ss('dataset', v)} options={['Golden 03', 'Main dataset']} /></Field>
        <Field label="Conversion event"><Sel value={g('conversionEvent', 'Purchase')} onChange={(v) => ss('conversionEvent', v)} options={['Purchase', 'Lead', 'Complete registration', 'Add to cart', 'Initiate checkout']} /></Field>
        {noEvent && <Note kind="warn" action={<button className="ghost">Set up conversion event</button>}>Set up a conversion event to optimize delivery.</Note>}
        <Field label="Attribution model"><Sel value={g('attribution', 'Standard')} onChange={(v) => ss('attribution', v)} options={['Standard', 'Incremental attribution']} /></Field>
        <Field label="Cost per result goal"><Txt value={g('costGoal', '')} placeholder="None" onChange={(v) => ss('costGoal', v)} /></Field>
        <Field label="Value rules"><span className="muted">Enabled: {gb('valueRules', false) ? 'Yes' : 'No'}</span><Switch on={gb('valueRules', false)} onChange={(v) => ss('valueRules', v)} /></Field>
        <Collapsible title="Show more settings">
          <Chk checked={gb('dynamicCreative', false)} onChange={(v) => ss('dynamicCreative', v)} label="Dynamic creative" sub="Automatically combine your creative elements." />
          <Chk checked={gb('liveVideo', false)} onChange={(v) => ss('liveVideo', v)} label="Live video ad" />
        </Collapsible>
      </Card>
      <Card title="Budget & schedule">
        <p className="muted">Your budget strategy uses the ad set budget of {symbol}{Number(draft.budget).toLocaleString('en-US', { minimumFractionDigits: 2 })}.</p>
        <Field label="Budget type"><Sel value={draft.budgetType} onChange={(v) => set('budgetType', v)} options={['Daily', 'Lifetime']} /></Field>
        <Field label="Budget"><Txt type="number" value={draft.budget} onChange={(v) => set('budget', Number(v))} /></Field>
        <Field label="Ad set spending limits"><span className="muted">None added</span></Field>
        <div className="two">
          <Field label="Start date"><Txt type="date" value={g('startDate', new Date().toISOString().slice(0, 10))} onChange={(v) => ss('startDate', v)} /></Field>
          <Field label="Start time"><Txt type="time" value={g('startTime', '13:33')} onChange={(v) => ss('startTime', v)} /></Field>
        </div>
        <Chk checked={gb('hasEnd', false)} onChange={(v) => ss('hasEnd', v)} label="Set an end date" />
        {gb('hasEnd', false) && <Field label="End date"><Txt type="date" value={g('endDate', '')} onChange={(v) => ss('endDate', v)} /></Field>}
      </Card>
      <Card title="Audience" extra={<Badge on={gb('advAudience', true)} label={gb('advAudience', true) ? 'Advantage+ on' : 'Advantage+ off'} />}>
        <Switch on={gb('advAudience', true)} onChange={(v) => ss('advAudience', v)} label="Advantage+ audience" />
        <Field label="Saved audience"><Sel value={g('savedAudience', 'Use a saved audience')} onChange={(v) => ss('savedAudience', v)} options={['Use a saved audience', 'Lookalike 1%', 'Website visitors 30d']} /></Field>
        <Field label="Locations"><Txt value={g('locations', 'Spain')} onChange={(v) => ss('locations', v)} placeholder="Inclusion: Spain" /></Field>
        <div className="two">
          <Field label="Minimum age"><Sel value={g('ageMin', '18')} onChange={(v) => ss('ageMin', v)} options={Array.from({ length: 48 }, (_, i) => String(18 + i))} /></Field>
          <Field label="Maximum age"><Sel value={g('ageMax', '65+')} onChange={(v) => ss('ageMax', v)} options={[...Array.from({ length: 47 }, (_, i) => String(19 + i)), '65+']} /></Field>
        </div>
        <Field label="Gender"><Radios value={g('gender', 'All')} onChange={(v) => ss('gender', v)} options={[{ v: 'All', label: 'All' }, { v: 'Men', label: 'Men' }, { v: 'Women', label: 'Women' }]} /></Field>
        <Field label="Languages"><Txt value={g('languages', 'All languages')} onChange={(v) => ss('languages', v)} /></Field>
        <Field label="Detailed targeting"><Txt value={g('detailed', '')} onChange={(v) => ss('detailed', v)} placeholder="Add demographics, interests or behaviors" /></Field>
        <Field label="Custom audiences"><Txt value={g('customAud', '')} onChange={(v) => ss('customAud', v)} placeholder="Include custom audiences" /></Field>
        <Collapsible title="Further limit the reach of your ads"><Chk checked={gb('limitReach', false)} onChange={(v) => ss('limitReach', v)} label="Limit reach to people who match all criteria" /></Collapsible>
      </Card>
      <Card title="Advertiser and payer details required for ads in the EU">
        <Field label="Advertiser"><Txt value={g('advertiser', 'GoodBoy')} onChange={(v) => ss('advertiser', v)} /></Field>
        <Switch on={gb('payerDiff', false)} onChange={(v) => ss('payerDiff', v)} label="The advertiser and payer are different" />
        {gb('payerDiff', false) && <Field label="Payer"><Txt value={g('payer', '')} onChange={(v) => ss('payer', v)} /></Field>}
      </Card>
      <Card title="Ad transparency"><p className="muted">Verify who's behind your ads to keep them running.</p><button className="ghost">Verify now</button></Card>
      <PlacementsCard g={g} gb={gb} ss={ss} value={placements} />
    </>
  );
}

function AdForm({ draft, set, g, gb, ss, fileRef, setAdv, upload }: FP & { fileRef: React.RefObject<HTMLInputElement>; setAdv: (v: boolean) => void; upload: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <>
      <Card title="Partnership ad"><Switch on={gb('partnership', false)} onChange={(v) => ss('partnership', v)} label="Use a partnership ad" /></Card>
      <Card title="Identity">
        <Field label="Facebook Page"><Sel value={g('page', 'Gate of Olympus')} onChange={(v) => ss('page', v)} options={['Gate of Olympus', 'Main Page']} /></Field>
        <Field label="Instagram profile"><Sel value={g('igProfile', 'Use Facebook Page')} onChange={(v) => ss('igProfile', v)} options={['Use Facebook Page', 'Connected profile']} /><button className="link-btn">Connect profile</button></Field>
      </Card>
      <Card title="Ad setup">
        <Field label="Create ad"><Sel value={g('createAd', 'Create new ad')} onChange={(v) => ss('createAd', v)} options={['Create new ad', 'Use existing post']} /></Field>
        {!gb('hidePromo', false) && (
          <Note action={<><button className="ghost" onClick={() => ss('hidePromo', true)}>Add products</button><button className="link-btn" onClick={() => ss('hidePromo', true)}>Remind me later</button></>}>Turn ads into a shopping experience.</Note>
        )}
        <Field label="Creative source"><Radios value={g('source', 'manual')} onChange={(v) => ss('source', v)} options={[{ v: 'manual', label: 'Manual upload' }, { v: 'product', label: 'Product media' }]} /></Field>
        <Field label="Format"><Radios value={g('format', 'single')} onChange={(v) => ss('format', v)} options={[{ v: 'single', label: 'Single image or video' }, { v: 'carousel', label: 'Carousel' }]} /></Field>
        <Chk checked={gb('multiAdv', true)} onChange={(v) => ss('multiAdv', v)} label="Multi-advertiser ads" />
        <Collapsible title="Show more settings"><Chk checked={gb('enhance', false)} onChange={(v) => ss('enhance', v)} label="Advantage+ creative enhancements" /></Collapsible>
      </Card>
      <Card title="Destination">
        <Field label="Destination"><Sel value={g('destination', 'Website')} onChange={(v) => ss('destination', v)} options={['Website', 'App', 'Messenger', 'Instagram profile']} /></Field>
        <Field label="Website URL"><Txt value={g('url', '')} placeholder="http://www.example.com/page" onChange={(v) => ss('url', v)} suffix={g('url', '') ? <a className="link-btn" href={/^https?:\/\//.test(g('url', '')) ? g('url', '') : undefined} target="_blank" rel="noreferrer noopener">Open</a> : undefined} /></Field>
        <Note>You can add URL parameters to track traffic from your ad.</Note>
        <Chk checked={gb('useDisplayLink', false)} onChange={(v) => ss('useDisplayLink', v)} label="Use a display link" />
        {gb('useDisplayLink', false) && <Field label="Display link"><Txt value={g('displayLink', '')} onChange={(v) => ss('displayLink', v)} /></Field>}
        <Field label="Personalized destinations"><span className="muted">{gb('personalized', false) ? 'On' : 'Off'}</span><Switch on={gb('personalized', false)} onChange={(v) => ss('personalized', v)} /></Field>
      </Card>
      <Card title="Ad creative">
        <Field label="Primary text"><Txt value={g('primaryText', '')} onChange={(v) => ss('primaryText', v)} placeholder="Tell people what your ad is about" /></Field>
        <Field label="Headline"><Txt value={g('headline', '')} onChange={(v) => ss('headline', v)} placeholder="Write a short headline" /></Field>
        <Field label="Call to action"><Sel value={g('cta', 'Learn more')} onChange={(v) => ss('cta', v)} options={['Learn more', 'Download', 'Shop now', 'Sign up', 'Install now', 'Play game', 'Contact us', 'Book now']} /></Field>
        <div className="ec-media">
          <div className="ec-thumb">{draft.imageUrl ? <Media src={draft.imageUrl} /> : <Icon name="preview" size={28} />}</div>
          <div>
            <b>Media</b>
            <div className="ec-btns">
              <button className="ghost" onClick={() => fileRef.current?.click()}>{draft.imageUrl ? 'Edit media' : 'Add media'}</button>
              <button className="sq" disabled={!draft.imageUrl} title="Remove" onClick={() => set('imageUrl', '')}><Icon name="trash" size={16} /></button>
            </div>
            <input ref={fileRef} type="file" hidden accept={MEDIA_ACCEPT} onChange={upload} />
          </div>
        </div>
        <Note kind="warn" action={<button className="link-btn">See how</button>}>Images with more than 20% text may reduce delivery.</Note>
        <div className="ec-placements">
          {['Feeds', 'Stories, Status, Reels'].map((p) => (
            <div key={p} className="ec-row"><span className="ec-thumb sm">{draft.imageUrl && <Media src={draft.imageUrl} />}</span><span>{p}</span><button className="link-btn" onClick={() => setAdv(true)}>Preview</button></div>
          ))}
        </div>
      </Card>
    </>
  );
}

function Review({ level, draft, account }: { level: Level; draft: Draft; account: string }) {
  const rows: [string, string][] = [['Name', draft.name], ['Status', draft.status === 'ACTIVE' ? 'On' : draft.status]];
  if (level !== 'ads') rows.push(['Budget', `${account}${Number(draft.budget).toFixed(2)} ${draft.budgetType}`]);
  if (level === 'campaigns') rows.push(['Objective', draft.objective]);
  for (const [k, v] of Object.entries(draft.s)) rows.push([k, Array.isArray(v) ? v.join(', ') : String(v)]);
  return (
    <Card title={`${labels[level]} summary`}>
      <table className="rev"><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
      <p className="muted">Total budget shown in {money(0).replace(/[\d.,]+$/, '')}</p>
    </Card>
  );
}
