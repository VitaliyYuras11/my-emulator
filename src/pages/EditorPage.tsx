import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Media, { MEDIA_ACCEPT, MEDIA_MAX } from '../components/Media';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Settings } from '../../shared/types';
import Icon from '../components/Icon';
import { money, send } from '../api';
import { useAccount } from '../account';
import {
  AdvancedPreview, Badge, CCard, Card, Chk, Collapsible, InfoRow, SideNote, Field, InfoTip, Note, Radios, Sel, Switch, Txt, renderPlacement,
} from '../components/EditorParts';
import PlacementsCard, { BrandIcon, defaultPlacements } from '../components/PlacementsCard';
import PIcon from '../components/PreviewIcons';
import { useProfiles } from '../profiles';
import { editorIdFromSearch, editorLevelFromPath, editorPath } from '../editorRoutes';
import { restoreDemoMedia, storeDemoMedia } from '../demoApi';

const previewSections = [
  { name: 'Facebook Feed', group: 'feeds' },
  { name: 'Instagram feed', group: 'feeds' },
  { name: 'Instagram Stories', group: 'stories' },
  { name: 'Facebook Stories', group: 'stories' },
  { name: 'Instagram Reels', group: 'stories' },
];
const defaultPreviewNames = previewSections.map(({ name }) => name);
const advEnhancements = ['Text improvements', 'Video touch-ups', 'Relevant comments', 'Enhance CTA', 'Add video effects'];
type AdTemplate = { id: string; name: string; settings: Settings; imageUrl: string };
const isAdTemplate = (value: unknown): value is AdTemplate => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<AdTemplate>;
  return typeof item.id === 'string' && typeof item.name === 'string' &&
    typeof item.imageUrl === 'string' && !!item.settings && typeof item.settings === 'object' &&
    !Array.isArray(item.settings);
};

type Level = 'campaigns' | 'adsets' | 'ads';
type Doc = { id: string; name: string; status: string; settings?: Settings; published?: boolean; [k: string]: any };
const isDoc = (value: unknown): value is Doc => {
  if (!value || typeof value !== 'object') return false;
  const doc = value as Record<string, unknown>;
  return typeof doc.id === 'string' && typeof doc.name === 'string' && typeof doc.status === 'string';
};
interface Tree {
  campaign: { id: string; name: string; status: string };
  adsets: { id: string; name: string; status: string; campaignId: string }[];
  ads: { id: string; name: string; status: string; adSetId: string; imageUrl?: string }[];
}
interface Draft { name: string; status: string; imageUrl: string; creativeId?: string; objective: string; budget: number; budgetType: string; audience: string; s: Settings }

const labels: Record<Level, string> = { campaigns: 'Campaign', adsets: 'Ad set', ads: 'Ad' };
const toDraft = (d: Doc): Draft => ({
  name: d.name, status: d.status, imageUrl: d.imageUrl ?? '', creativeId: d.creativeId ?? '', objective: d.objective ?? '', budget: d.budget ?? 0,
  budgetType: d.budgetType ?? 'Daily', audience: d.audience ?? '', s: { ...(d.settings ?? {}) },
});

export default function EditorPage() {
  const routeLocation = useLocation();
  const routeLevel = editorLevelFromPath(routeLocation.pathname);
  const level = routeLevel ?? 'campaigns';
  const id = editorIdFromSearch(level, routeLocation.search);
  const routeDoc = isDoc(routeLocation.state?.initialDoc) ? routeLocation.state.initialDoc : null;
  const nav = useNavigate();
  const { account } = useAccount();
  const [doc, setDoc] = useState<Doc | null>(() => routeDoc?.id === id ? routeDoc : null);
  const [draft, setDraft] = useState<Draft | null>(() => routeDoc?.id === id ? toDraft(routeDoc) : null);
  const [tree, setTree] = useState<Tree | null>(null);
  const [tab, setTab] = useState<'edit' | 'review'>('edit');
  const [panel, setPanel] = useState(true);
  const [search, setSearch] = useState('');
  const [menu, setMenu] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [adv, setAdv] = useState(false);
  const [previewTab, setPreviewTab] = useState<'ad' | 'destination'>('ad');
  const profilesList = useProfiles();
  const [previewPlacement, setPreviewPlacement] = useState(3);
  const [defs, setDefs] = useState(false);
  const [rdEdit, setRdEdit] = useState('');
  const [copied, setCopied] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const carouselRef = useRef<HTMLInputElement>(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templates, setTemplates] = useState<AdTemplate[]>([]);

  const load = useCallback(async (initial?: Doc | null) => {
    if (!id) {
      setNotFound(true);
      return;
    }
    try {
      let d: Doc;
      if (initial?.id === id) {
        d = initial;
      } else {
        const r = await fetch(`/api/${level}/${id}`);
        if (r.status === 404) {
          setNotFound(true);
          return;
        }
        if (!r.ok) throw new Error(`Failed to load ${labels[level].toLowerCase()} (HTTP ${r.status})`);
        d = await r.json();
      }
      setDoc(d);
      setDraft(toDraft(d));
      setNotFound(false);
      const treeUrl = `/api/tree/${level === 'campaigns' ? d.id : d.campaignId}`;
      void fetch(treeUrl)
        .then(async (response) => {
          if (!response.ok) throw new Error(`Failed to load editor navigation (HTTP ${response.status})`);
          setTree(await response.json());
        })
        .catch((error: unknown) => setErr(error instanceof Error ? error.message : 'Failed to load editor navigation'));
    } catch (error) {
      setErr(error instanceof Error ? error.message : `Failed to load ${labels[level].toLowerCase()}`);
    }
  }, [level, id]);

  useEffect(() => {
    const initial = routeDoc?.id === id ? routeDoc : null;
    setDoc(initial);
    setDraft(initial ? toDraft(initial) : null);
    setTree(null);
    setNotFound(false);
    setTab('edit');
    setErr('');
    setSaved(false);
    void load(initial);
  }, [load, routeDoc, id]);

  const dirty = !!doc && !!draft && JSON.stringify(draft) !== JSON.stringify(toDraft(doc));
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (!routeLevel) return <div className="editor-empty">Invalid editor URL. <a className="lnk" onClick={() => nav('/campaigns')}>Back to Ads Manager</a></div>;
  if (notFound) return <div className="editor-empty">This {labels[level].toLowerCase()} no longer exists. <a className="lnk" onClick={() => nav('/' + level)}>Back to Ads Manager</a></div>;
  if (!doc || !draft) return <div className="editor-loading" role="status" aria-label="Loading editor"><span className="editor-loader" /></div>;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((current) => current ? { ...current, [k]: v } : current);
  const s = draft.s;
  const g = (k: string, d: string) => (typeof s[k] === 'string' ? (s[k] as string) : d);
  const gb = (k: string, d: boolean) => (typeof s[k] === 'boolean' ? (s[k] as boolean) : d);
  const ga = (k: string, d: string[]) => (Array.isArray(s[k]) ? (s[k] as string[]) : d);
  const ss = (k: string, v: string | boolean | string[]) => setDraft((current) => current ? { ...current, s: { ...current.s, [k]: v } } : current);
  const mergeSettings = (values: Settings) => setDraft((current) => current ? { ...current, s: { ...current.s, ...values } } : current);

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
      if (level === 'ads') Object.assign(body, { imageUrl: draft.imageUrl, creativeId: draft.creativeId ?? '', published: true });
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

  const upload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'image' | 'carousel') => {
    const files = Array.from(e.currentTarget.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    if (files.some((file) => file.size > MEDIA_MAX)) return setErr('Each file must be under 100 MB');
    try {
      const urls: string[] = [];
      for (const file of files) {
        const r = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Upload failed');
        urls.push((await r.json() as { url: string }).url);
      }
      if (target === 'image') {
        const creative = await send<{ id: string }>('POST', '/api/creatives', {
          name: files[0].name.replace(/\.[^.]+$/, ''),
          mediaUrl: urls[0],
          mediaType: files[0].type,
        });
        set('imageUrl', urls[0]);
        set('creativeId', creative.id);
      }
      else ss('carouselMedia', [...ga('carouselMedia', []), ...urls]);
      setErr('');
    } catch (ex) {
      setErr((ex as Error).message);
    }
  };

  const openTemplates = async () => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem('adTemplates') ?? '[]');
      if (!Array.isArray(parsed)) throw new Error('Saved templates are not a list');
      setTemplates(await restoreDemoMedia(parsed.filter(isAdTemplate)));
      setTemplateName(draft.name);
      setTemplateOpen(true);
      setErr('');
    } catch (e) {
      setErr(`Could not load ad templates: ${(e as Error).message}`);
    }
  };
  const saveTemplate = () => {
    const name = templateName.trim();
    if (!name) return setErr('Enter a name for the template');
    const next = [...templates.filter((item) => item.name.toLowerCase() !== name.toLowerCase()), {
      id: `${Date.now()}`, name, settings: { ...draft.s }, imageUrl: draft.imageUrl,
    }];
    try {
      localStorage.setItem('adTemplates', JSON.stringify(storeDemoMedia(next)));
      setTemplates(next);
      setErr('');
    } catch (e) {
      setErr(`Could not save ad template: ${(e as Error).message}`);
    }
  };
  const applyTemplate = (template: AdTemplate) => {
    setDraft((current) => current ? { ...current, s: { ...template.settings }, imageUrl: template.imageUrl } : current);
    setTemplateOpen(false);
  };
  const deleteTemplate = (id: string) => {
    const next = templates.filter((item) => item.id !== id);
    try {
      localStorage.setItem('adTemplates', JSON.stringify(storeDemoMedia(next)));
      setTemplates(next);
      setErr('');
    } catch (e) {
      setErr(`Could not delete ad template: ${(e as Error).message}`);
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
        if (kind === 'ads') Object.assign(body, { adSetId: row.adSetId, format: row.format, imageUrl: row.imageUrl, creativeId: row.creativeId });
        created = await send<Doc>('POST', `/api/${kind}`, body);
      }
      const dest = action === 'addAdset' ? 'adsets' : action === 'addAd' ? 'ads' : kind;
      go(editorPath(dest, created.id, account.accountId, {
        campaignId: dest === 'campaigns' ? created.id : created.campaignId ?? tree?.campaign.id,
        adSetId: dest === 'adsets' ? created.id : created.adSetId,
        adId: dest === 'ads' ? created.id : undefined,
      }));
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const q = search.trim().toLowerCase();
  const hit = (n: string) => !q || n.toLowerCase().includes(q);
  const campaignName = tree?.campaign.name ?? doc.campaignName ?? doc.name;
  const adSetName = level === 'adsets' ? doc.name : doc.adSetName;
  const adsHere = tree && level !== 'campaigns' ? tree.ads.filter((a) => a.adSetId === (level === 'ads' ? doc.adSetId : doc.id)) : [];
  const editorTo = (target: Level, nodeId: string) => {
    const campaignId = target === 'campaigns' ? nodeId : tree?.campaign.id;
    const adSetId = target === 'adsets'
      ? nodeId
      : target === 'ads'
        ? tree?.ads.find((ad) => ad.id === nodeId)?.adSetId
        : tree?.adsets[0]?.id;
    const adId = target === 'ads'
      ? nodeId
      : adSetId
        ? tree?.ads.find((ad) => ad.adSetId === adSetId)?.id
        : undefined;
    return editorPath(target, nodeId, account.accountId, { campaignId, adSetId, adId });
  };
  const crumbs = [
    { t: campaignName, to: tree ? editorTo('campaigns', tree.campaign.id) : '' },
    ...(level !== 'campaigns' ? [{ t: adSetName, to: level === 'ads' ? editorTo('adsets', doc.adSetId) : '' }] : []),
    ...(level === 'ads' ? [{ t: draft.name, to: '' }] : level === 'adsets' ? [{ t: `${adsHere.length} Ad${adsHere.length === 1 ? '' : 's'}`, to: '' }] : []),
  ];
  const parentStatus = level === 'ads' ? tree?.adsets.find((a) => a.id === doc.adSetId)?.status : undefined;

  const Node = ({ kind, nodeId, name, status, depth, children }: { kind: Level; nodeId: string; name: string; status: string; depth: number; children?: ReactNode }) => (
    <div>
      <div
        className={'tn' + (nodeId === id ? ' on' : '') + (status !== 'ACTIVE' ? ' off' : '')}
        style={{ paddingLeft: 10 + depth * 18 }}
        onClick={() => go(editorTo(kind, nodeId))}
      >
        <span className="tn-ic">{kind === 'adsets' ? <svg className="svg" width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="1.7" y="1.7" width="5" height="5" rx="1" /><rect x="9.3" y="1.7" width="5" height="5" rx="1" /><rect x="1.7" y="9.3" width="5" height="5" rx="1" /><rect x="9.3" y="9.3" width="5" height="5" rx="1" /></svg> : kind === 'campaigns' ? <svg className="svg" width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="M1.7 3.6c0-.5.4-.9.9-.9h3.1l1.4 1.6h5.3c.5 0 .9.4.9.9v6.3c0 .5-.4.9-.9.9H2.6c-.5 0-.9-.4-.9-.9z" /></svg> : nodeId === id ? <Icon name="tabAd" size={18} /> : <svg className="svg" width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"><rect x="1.65" y="1.65" width="12.7" height="12.7" rx="1.8" /><circle cx="4.6" cy="4.6" r=".6" fill="currentColor" /><path d="M7.6 4.6h4.6" /></svg>}</span>
        <a title={name} onClick={(event) => { event.preventDefault(); event.stopPropagation(); go(editorTo(kind, nodeId)); }}>{name}</a>
        {kind === 'adsets' && <button type="button" className="tn-add" title="Create ad in this ad set" aria-label="Create ad" onClick={(event) => { event.stopPropagation(); void treeAction(kind, nodeId, name, 'addAd'); }}><Icon name="plus" size={16} /></button>}
        <button className="tn-m" onClick={(event) => { event.stopPropagation(); setMenu(menu === nodeId ? '' : nodeId); }}><Icon name="dots" size={14} /></button>
        {menu === nodeId && (
          <div className="tn-menu" onClick={(event) => event.stopPropagation()} onMouseLeave={() => setMenu('')}>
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

  const imageSrc = g('format', 'single') === 'carousel'
    ? ga('carouselMedia', [])[0] || draft.imageUrl || undefined
    : draft.imageUrl || undefined;
  const prev = {
    page: g('page', 'Gate of Olympus'), pageIcon: profilesList.find((p) => p.name === g('page', 'Gate of Olympus'))?.icon || g('pageProfileIcon', g('adIcon', '')), igIcon: g('igProfileIcon', ''), text: g('primaryText', ''), headline: g('headline', draft.name), cta: g('cta', 'Download'),
    image: imageSrc, url: g('url', ''),
  };

  return (
    <div className={`editor editor-${level}`}>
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
          <div className="e-top-row">
            <button className="sq e-toggle" onClick={() => setPanel(!panel)} title="Toggle panel" aria-label="Toggle panel">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" /><rect x="3.5" y="5" width="3" height="6" rx=".6" fill="currentColor" /><rect x="8" y="5" width="4.5" height="1.6" rx=".6" fill="currentColor" opacity=".55" /></svg>
            </button>
            <div className="crumbs">
              {crumbs.map((c, i) => {
                const ic = i === 0 ? 'folder' : i === 1 ? 'tabAdset' : 'tabAd';
                const last = i === crumbs.length - 1 && level === 'ads';
                const inner = <>{i === 1 ? <svg className="svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="1.7" y="1.7" width="5" height="5" rx="1" /><rect x="9.3" y="1.7" width="5" height="5" rx="1" /><rect x="1.7" y="9.3" width="5" height="5" rx="1" /><rect x="9.3" y="9.3" width="5" height="5" rx="1" /></svg> : <Icon name={ic} size={16} />}<span>{c.t}</span></>;
                return (
                  <span key={i} className="crumb-w">{i > 0 && <i className="sep">›</i>}
                    {c.to ? <a className="crumb" onClick={() => go(c.to)}>{inner}</a> : <b className={'crumb' + (last ? ' cur' : '')}>{inner}</b>}
                  </span>
                );
              })}
            </div>
            <div className="spacer" />
            {level === 'ads' && parentStatus && <span className="muted">Ad set {parentStatus === 'ACTIVE' ? 'on' : 'off'}</span>}
            <Switch on={draft.status === 'ACTIVE'} onChange={(v) => set('status', v ? 'ACTIVE' : 'PAUSED')} disabled={draft.status !== 'ACTIVE' && draft.status !== 'PAUSED'} />
            <button className="sq e-more" title="More"><Icon name="dots" size={16} /></button>
          </div>
          <div className="e-tabs">
            <button className={tab === 'edit' ? 'on' : ''} onClick={() => setTab('edit')}><Icon name="pencil" size={14} /> Edit</button>
            <button className={tab === 'review' ? 'on' : ''} onClick={() => setTab('review')}><Icon name="preview" size={14} /> Review</button>
          </div>
        </header>

        <div className="e-body">
          <div className="e-center">
            {tab === 'review' ? (
              <Review level={level} draft={draft} account={account.symbol} />
            ) : (
              <>
                <Card title={<><span className="card-ok inline">✓</span> {labels[level]} name</>}>
                  <div className="name-row">
                    <Txt value={draft.name} onChange={(v) => set('name', v)} />
                    <button type="button" className="ghost" onClick={openTemplates}>Create template</button>
                  </div>
                </Card>
                {level === 'campaigns' && <CampaignForm {...{ draft, set, g, gb, ss }} />}
                {level === 'adsets' && <AdSetForm {...{ draft, set, g, gb, ga, ss, symbol: account.symbol }} />}
                {level === 'ads' && <AdForm {...{ draft, set, g, gb, ga, ss, mergeSettings, fileRef, carouselRef, setAdv, upload }} published={doc.published === true || doc.status !== 'PAUSED'} />}
              </>
            )}
            {err && <div className="error">{err}</div>}
          </div>

          <aside className="e-right">
            {level === 'adsets' && (
              <div className="ecard score-card">
                <span className="score-ring">100</span>
                <div>
                  <b>Campaign score</b>
                  <div className="muted">You are using the recommended setup.</div>
                </div>
              </div>
            )}
            {level === 'ads' && (
              <>
                <div className="rec-bar"><span className="rec-ic"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11.5 8 8l-0.5-3.5 4.5 -.5" /><circle cx="3.6" cy="11.8" r="1.3" fill="currentColor" /><circle cx="12.4" cy="4" r="1.3" fill="currentColor" /></svg></span><div><b>Campaign recommendations</b><div className="muted">Your campaign has room to improve.</div></div><Icon name="caret" size={14} /></div>
                <div className="pv-card">
                <div className="pv-top">
                  <Switch on={gb('previewOn', true)} onChange={(v) => ss('previewOn', v)} />
                  <b>Ad preview</b>
                  <div className="spacer" />
                  <button className={'ghost' + (defs ? ' on' : '')} onClick={() => setDefs((v) => !v)}>Review defaults <span className="pv-cnt">{ga('previewPlacements', defaultPreviewNames).length}</span></button>
                  <button className="sq" title="Advanced preview" aria-label="Advanced preview" onClick={() => setAdv(true)}>⤢</button>
                  <button className="sq" title="Copy preview link" aria-label="Share" onClick={() => { void navigator.clipboard?.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? '✓' : '↗'} <Icon name="caret" size={12} /></button>
                </div>
                {defs && (
                  <div className="rd-page">
                    <h4>Review defaults</h4>
                    <p>These settings unlock more creative possibilities for your ad, allowing each person to see a version tailored just for them. You can turn off settings to meet your business needs.</p>
                    <div className="rd-row"><b>Personalized destinations <span className="rd-i">i</span></b><button type="button" onClick={() => setRdEdit(rdEdit === 'dest' ? '' : 'dest')}>Edit</button></div>
                    {rdEdit === 'dest'
                      ? <label className="rd-chk"><input type="checkbox" checked={gb('personalizedDest', true)} onChange={(e) => ss('personalizedDest', e.target.checked)} />Optimize website destination</label>
                      : <ul>{gb('personalizedDest', true) && <li>Optimize website destination</li>}</ul>}
                    <div className="rd-row"><b>Advantage+ creative enhancements <span className="rd-i">i</span></b><button type="button" onClick={() => setRdEdit(rdEdit === 'enh' ? '' : 'enh')}>Edit</button></div>
                    {rdEdit === 'enh'
                      ? advEnhancements.map((name) => {
                        const on = ga('enhancements', advEnhancements).includes(name);
                        return <label key={name} className="rd-chk"><input type="checkbox" checked={on} onChange={() => ss('enhancements', on ? ga('enhancements', advEnhancements).filter((x) => x !== name) : [...ga('enhancements', advEnhancements), name])} />{name}</label>;
                      })
                      : <ul>{ga('enhancements', advEnhancements).map((name) => <li key={name}>{name}</li>)}</ul>}
                  </div>
                )}
                {!defs && gb('previewOn', true) && (
                  <>
                    <div className="pv-tools">
                      <div className="pv-devices" aria-label="Preview device">
                        {(['desktop', 'phone', 'screen'] as const).map((d, i) => <button key={d} title={['Feeds', 'Instagram feed', 'Stories and Reels'][i]} aria-label={['Feed previews', 'Instagram feed preview', 'Stories and Reels previews'][i]} className={previewPlacement === i ? 'on' : ''} onClick={() => setPreviewPlacement(i)}><PIcon n={d} s={15} /></button>)}
                      </div>
                      <button title="All placements" aria-label="All placements" className={'pv-check' + (previewPlacement === 3 ? ' on' : '')} onClick={() => setPreviewPlacement(3)}><PIcon n="check" s={14} /></button>
                      <div className="spacer" />
                    </div>
                    {previewTab === 'destination' ? (
                      <div className="pv-destination">
                        <b>{g('destination', 'Website')} destination</b>
                        <span>{g('url', '') || 'Add a destination URL in the Destination section.'}</span>
                      </div>
                    ) : (
                      <>
                        <div className="pv-scroll">
                        <div className="pv-grid pv-grid-target">
                          {previewSections.filter((item) => ga('previewPlacements', defaultPreviewNames).includes(item.name))
                            .filter((item) => previewPlacement === 3 || (previewPlacement === 0 && item.group === 'feeds') || (previewPlacement === 1 && item.name === 'Instagram feed') || (previewPlacement === 2 && item.group === 'stories'))
                            .map((item) => (
                            <div key={item.name} className="pv-sec">
                              <div className="pv-h"><span className="pv-b"><BrandIcon name={item.name} /> {item.name}</span><button className="pv-d" aria-label={`More options for ${item.name}`}>···</button></div>
                              {renderPlacement(item.name, prev)}
                            </div>
                          ))}
                        </div>
                        </div>
                        <p className="pv-footnote">Ad rendering and interaction may vary based on device, format and other factors. <Icon name="info" size={12} /></p>
                      </>
                    )}
                  </>
                )}
                </div>
              </>
            )}
            {level === 'adsets' && <AdSetAside name={draft.name} status={draft.status} placements={gb('advPlacements', false)} />}
            {level === 'campaigns' && <AdSetAside campaign name={draft.name} status={draft.status} placements={gb('advPlacements', false)} />}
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
      {templateOpen && <div className="overlay" onClick={() => setTemplateOpen(false)}>
        <div className="modal template-modal" role="dialog" aria-modal="true" aria-labelledby="template-title" onClick={(event) => event.stopPropagation()}>
          <div className="m-head"><h3 id="template-title">Ad templates</h3><button className="m-x" aria-label="Close" onClick={() => setTemplateOpen(false)}>✕</button></div>
          <div className="m-body">
            <Field label="Template name"><Txt value={templateName} onChange={setTemplateName} placeholder="Name this ad template" /></Field>
            <button type="button" className="m-cont" onClick={saveTemplate}>Save current ad as template</button>
            {err && <div className="error">{err}</div>}
            <div className="template-list">
              {templates.length ? templates.map((template) => <div className="template-item" key={template.id}>
                <span>{template.name}</span>
                <button type="button" className="link-btn" onClick={() => applyTemplate(template)}>Use</button>
                <button type="button" className="link-btn" onClick={() => deleteTemplate(template.id)}>Delete</button>
              </div>) : <p className="muted">No saved ad templates yet.</p>}
            </div>
          </div>
        </div>
      </div>}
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
  const [moreDet, setMoreDet] = useState(false);
  const [stratOpen, setStratOpen] = useState(true);
  const adv = gb('advantageBudget', false);
  return (
    <>
      <Card title={<><span className="card-ok inline">✓</span> Campaign name</>}>
        <div className="url-row"><Txt value={draft.name} onChange={(v) => set('name', v)} /><button type="button" className="ghost">Create template</button></div>
      </Card>
      <CCard title="Campaign details">
        <div className="kv"><b>Buying type</b><span>{g('buyingType', 'Auction')}</span></div>
        <div className="kv"><b>Campaign objective <InfoTip>The business goal you want your ads to achieve.</InfoTip></b><span>{draft.objective}</span></div>
        <div className="kv"><b>Product data <InfoTip>Catalog used for product ads.</InfoTip></b><span>No catalog available</span></div>
        <button type="button" className="more-link" onClick={() => setMoreDet(!moreDet)}>{moreDet ? 'Hide settings' : 'Show more settings'} <span className={moreDet ? 'up' : ''}>▾</span></button>
        {moreDet && <>
          <Field label="Campaign objective"><Sel value={draft.objective} onChange={(v) => set('objective', v)} options={['Awareness', 'Traffic', 'Engagement', 'Leads', 'App promotion', 'Sales']} /></Field>
          <Field label="Buying type"><Sel value={g('buyingType', 'Auction')} onChange={(v) => ss('buyingType', v)} options={['Auction', 'Reservation']} /></Field>
        </>}
      </CCard>
      <CCard title={<>Budget <button type="button" className="ghost opt-b" onClick={(e) => { e.stopPropagation(); ss('advantageBudget', !adv); }}>✦ Optimize budget</button></>} extra={<Badge on={adv} label="✦ Advantage+ on" />}>
        <div className="pc-blue">
          <button className="pc-bh" onClick={() => setStratOpen(!stratOpen)}>Budget strategy <InfoTip>How your budget is distributed.</InfoTip><span className={'pc-ch' + (stratOpen ? ' up' : '')}><Icon name="caret" size={14} /></span></button>
          {stratOpen && <div className="pc-bb bs-in">
            <label className="bs-opt"><input type="radio" checked={adv} onChange={() => ss('advantageBudget', true)} /><span><b>Campaign budget</b><br /><span className="muted">Automatically distribute your budget to the best opportunities across your campaign. Also known as Advantage+ campaign budget. <a className="lnk">About campaign budget</a></span></span></label>
            <label className="bs-opt"><input type="radio" checked={!adv} onChange={() => ss('advantageBudget', false)} /><span><b>Ad set budget</b><br /><span className="muted">Set different bid strategies or budget schedules for each ad set.</span></span></label>
          </div>}
        </div>
        {adv && <>
          <Field label="Budget type"><Sel value={draft.budgetType} onChange={(v) => set('budgetType', v)} options={['Daily', 'Lifetime']} /></Field>
          <Field label="Budget"><Txt type="number" value={draft.budget} onChange={(v) => set('budget', Number(v))} /></Field>
          <Field label="Campaign bid strategy"><Sel value={g('bidStrategy', 'Highest volume')} onChange={(v) => ss('bidStrategy', v)} options={['Highest volume', 'Cost per result goal', 'Bid cap', 'ROAS goal']} /></Field>
        </>}
        {!adv && <Chk checked={gb('shareBudget', false)} onChange={(v) => ss('shareBudget', v)} label="Share up to 20% of your budget with other ad sets" sub={<>We'll share up to 20% of your ad set budget with other ad sets within this campaign when it's likely to improve performance. <a className="lnk">About ad set budget sharing</a></>} />}
        <div className="kv"><b>Eligibility</b><span className="elig"><span className="rc-ok ghost-ok">✓</span> This campaign meets all eligibility requirements.</span></div>
      </CCard>
      <Card title="A/B test" extra={<span className="eswitch off-sw"><span>{gb('abTest', false) ? 'On' : 'Off'}</span><Switch on={gb('abTest', false)} onChange={(v) => ss('abTest', v)} /></span>}>
        <p className="muted dark">Help improve ad performance by comparing versions to see what works best. For accuracy, each one will be shown to separate groups of your audience. <a className="lnk">About A/B tests</a></p>
      </Card>
      <CCard title="Audience segment reporting" open={false}>
        <p className="muted dark">Define your ad account's <a className="lnk">audience segments</a> in Advertiser settings to receive reporting breakdowns between your new audience, engaged audience and existing customers. <a className="lnk">About audience segment reporting</a></p>
        <div className="lc-row seg"><b>Engaged audience</b><span>Not defined</span></div>
        <div className="lc-row seg"><b>Existing customers</b><span>Not defined</span></div>
      </CCard>
      <Card title={<><span className="card-ok inline">✓</span> Special Ad Categories</>}>
        <p className="muted dark">Declare if your ads are related to financial products and services, employment, housing, social issues, elections or politics to help prevent ad rejections. Requirements differ by country. <a className="lnk">About Special Ad Categories</a></p>
        <Field label="Categories" hint="Select the categories that best describe what this campaign will advertise."><Sel value={g('specialCategory', 'Declare category if applicable')} onChange={(v) => ss('specialCategory', v)} options={['Declare category if applicable', 'Financial products and services', 'Employment', 'Housing', 'Social issues, elections or politics']} /></Field>
      </Card>
    </>
  );
}

function AdSetForm({ draft, set, g, gb, ga, ss, symbol }: FP & { ga: (k: string, d: string[]) => string[]; symbol: string }) {
  const placements = ga('placements', defaultPlacements);
  const conversionLocation = g('convLocation', 'Website');
  const { account } = useAccount();
  const [moreConv, setMoreConv] = useState(false);
  const [attrOpen, setAttrOpen] = useState(false);
  const [moreOpts, setMoreOpts] = useState(true);
  const [moreCtl, setMoreCtl] = useState(false);
  const [showSug, setShowSug] = useState(false);
  const [locOpen, setLocOpen] = useState(true);
  const [savedOpen, setSavedOpen] = useState(false);
  const [lcOpen, setLcOpen] = useState(true);
  const money2 = Number(draft.budget).toLocaleString('en-US', { minimumFractionDigits: 2 });
  const roas = !gb('hideRoas', false);
  const dsetOpts = ['Pixel GoldTraffic 05 - 1', 'Golden 03', 'Main dataset'];
  const dset = g('dataset', 'Pixel GoldTraffic 05 - 1');
  const lbl = (text: string, tip?: ReactNode) => <span className="lbl-info"><b>{text}</b> {tip && <InfoTip>{tip}</InfoTip>}</span>;
  return (
    <>
      <Card title={<><span className="card-ok inline">✓</span> Customer lifecycle strategy</>} extra={<button type="button" className="cc-btn" aria-label="Toggle" onClick={() => setLcOpen(!lcOpen)}><span className={'cc-caret' + (lcOpen ? ' up' : '')}><Icon name="caret" size={14} /></span></button>}>
        <p className="muted">Prioritize conversions from people that create most value for your business.</p>
        {lcOpen && <div className="lc-row"><b>Lifecycle strategy</b><span>{g('lifecycle', 'Get conversions from all audiences')}</span></div>}
      </Card>
      <CCard title="Conversion">
        <Field label={lbl('Conversion location', 'Choose where you want to drive conversions.')}><Sel value={conversionLocation} onChange={(v) => ss('convLocation', v)} options={['Website', 'App', 'Messaging apps', 'Instant forms', 'Calls']} /></Field>
        {conversionLocation === 'Website' && <>
          <Field label={lbl('Performance goal', 'The result you want your ad set to optimize for.')} hint="Set your goal, such as maximizing conversions or conversion value."><Sel value={g('perfGoal', 'Maximize number of conversions')} onChange={(v) => ss('perfGoal', v)} options={['Maximize number of conversions', 'Maximize number of landing page views', 'Maximize value of conversions']} /></Field>
          <Field label={<span className="lbl-info"><b>* Dataset</b> <InfoTip>The dataset that tracks actions people take on your website.</InfoTip></span>} hint="Track actions that people take on your website."><Sel value={dset} onChange={(v) => ss('dataset', v)} options={dsetOpts} /></Field>
          <Field label={<span className="lbl-info"><b>* Conversion event</b></span>} hint="The action you want people to take when they see your ads."><Sel value={g('conversionEvent', 'Purchase')} onChange={(v) => ss('conversionEvent', v)} options={['Purchase', 'Lead', 'Complete registration', 'Add to cart', 'Initiate checkout']} /></Field>
          <div className="oc-note"><div className="oc-h"><Icon name="info" size={16} /><b>Set up conversion event</b></div>
            <p>The dataset that you've selected doesn't have any conversion events set up. Set up a conversion event to help you get better results. <a className="lnk">Learn how to set up a conversion event</a></p>
            <hr /><button type="button" className="ghost">Set up conversion event</button></div>
        </>}
        {conversionLocation === 'App' && <>
          <Field label="Mobile app"><Sel value={g('mobileApp', 'Select an app')} onChange={(v) => ss('mobileApp', v)} options={['Select an app', 'Google Play app', 'iOS app']} /></Field>
          <Field label="Performance goal"><Sel value={g('appPerfGoal', 'Maximize number of app events')} onChange={(v) => ss('appPerfGoal', v)} options={['Maximize number of app events', 'Maximize number of link clicks']} /></Field>
          <Field label="App event"><Sel value={g('appEvent', 'Purchase')} onChange={(v) => ss('appEvent', v)} options={['Purchase', 'Complete registration', 'Add to cart', 'Install']} /></Field>
        </>}
        {conversionLocation === 'Messaging apps' && <>
          <Field label="Messaging apps"><Sel value={g('messagingApp', 'Messenger')} onChange={(v) => ss('messagingApp', v)} options={['Messenger', 'Instagram Direct', 'WhatsApp']} /></Field>
          <Field label="Performance goal"><Sel value={g('messagePerfGoal', 'Maximize number of conversations')} onChange={(v) => ss('messagePerfGoal', v)} options={['Maximize number of conversations', 'Maximize reach']} /></Field>
        </>}
        {conversionLocation === 'Instant forms' && <>
          <Field label="Performance goal"><Sel value={g('leadPerfGoal', 'Maximize number of leads')} onChange={(v) => ss('leadPerfGoal', v)} options={['Maximize number of leads', 'Maximize conversion leads']} /></Field>
          <Field label="Form type"><Sel value={g('formType', 'More volume')} onChange={(v) => ss('formType', v)} options={['More volume', 'Higher intent', 'Rich creative']} /></Field>
        </>}
        {conversionLocation === 'Calls' && <>
          <Field label="Phone number"><Txt value={g('callPhone', '')} onChange={(v) => ss('callPhone', v)} placeholder="Add a business phone number" /></Field>
          <Field label="Performance goal"><Sel value={g('callPerfGoal', 'Maximize number of calls')} onChange={(v) => ss('callPerfGoal', v)} options={['Maximize number of calls', 'Maximize reach']} /></Field>
        </>}
        <Field label={lbl('Attribution model', 'How conversions are credited to your ads.')}><Sel value={g('attribution', 'Standard')} onChange={(v) => ss('attribution', v)} options={['Standard', 'Incremental attribution']} /></Field>
        <div className="efld">
          <span className="el">{lbl('Bid Strategy', 'Controls how Meta bids for your results.')}</span>
          <div className="bid-row"><select className="esel" value={g('bidStrategy', 'Highest volume')} onChange={(e) => ss('bidStrategy', e.target.value)}>{['Highest volume', 'Cost per result goal', 'ROAS goal'].map((o) => <option key={o}>{o}</option>)}</select>
            <div className="einput dis"><input disabled placeholder="X.XX" /><span className="cur">{account.currency}</span></div></div>
          <span className="ehint">Meta will aim to spend your entire budget and get the most purchases using the highest volume bid strategy.</span>
        </div>
        {roas && <SideNote tone="gray" title="ROAS goal is now available for Maximize number of conversions" onClose={() => ss('hideRoas', true)}>ROAS goal is now available for this campaign type, alongside <b>Cost per result goal</b> and <b>Highest volume</b>. <a className="lnk">About bidding strategies</a></SideNote>}
        <InfoRow label="Value rules" tip="Adjust bids for audiences that matter most." value={`Enabled: ${gb('valueRules', false) ? 'Yes' : 'No'}`} />
        <hr className="sep-line" />
        <button type="button" className="more-link" onClick={() => setMoreConv(!moreConv)}>{moreConv ? 'Hide settings' : 'Show more settings'} <span className={moreConv ? 'up' : ''}>▾</span></button>
        {moreConv && <>
          <div className="disc" onClick={() => setAttrOpen(!attrOpen)}><Icon name="info" size={16} /><b>Introducing engage-through attribution</b><span className={'cc-caret' + (attrOpen ? ' up' : '')}><Icon name="caret" size={14} /></span></div>
          {attrOpen && <p className="muted">Engage-through attribution credits ads when people engage with them, such as liking or sharing.</p>}
          <div className="kv"><b>Attribution settings</b><span>7-day click, 1-day engagement, 1-day view</span></div>
          <div className="kv"><b>Conversion count</b><span>All conversions</span></div>
          <div className="kv"><b>Delivery type</b><span>Standard</span></div>
        </>}
      </CCard>
      <Card title="Dynamic creative">
        <SideNote tone="gray" title="Dynamic creative will soon be unavailable">Soon, selecting up to 10 media in a Single image or video ad will be the only way to create a variety of media and text combinations. This can give your ad the flexibility to show the best creative to people who see it.<hr /><a className="lnk">Go to ad creative setup</a></SideNote>
      </Card>
      <Card title="Live video ad" extra={<span className="eswitch off-sw"><span>{gb('liveVideo', false) ? 'On' : 'Off'}</span><Switch on={gb('liveVideo', false)} onChange={(v) => ss('liveVideo', v)} /></span>}>
        <p className="muted">Use settings that are suggested for a live video ad. This will adjust your budget and schedule to more efficiently deliver your ads and drive engagement.</p>
      </Card>
      <CCard title="Budget & schedule">
        <div className="efld">
          <span className="el">{lbl('Daily budget', 'The average amount you want to spend each day.')}</span>
          <div className="bid-row"><select className="esel dis-sel" value={draft.budgetType} onChange={(e) => set('budgetType', e.target.value)}><option value="Daily">Daily budget</option><option value="Lifetime">Lifetime budget</option></select>
            <div className="einput"><span className="cur-l">{symbol}</span><input type="number" value={draft.budget} onChange={(e) => set('budget', Number(e.target.value))} /><span className="cur">{account.currency}</span></div></div>
          <span className="ehint">We'll spend around {symbol}{money2} per day. Your maximum daily spend is {symbol}{(Number(draft.budget) * 1.75).toLocaleString('en-US', { minimumFractionDigits: 2 })} and your maximum weekly spend is {symbol}{(Number(draft.budget) * 7).toLocaleString('en-US', { minimumFractionDigits: 2 })}. <a className="lnk">About daily budget</a></span>
          <span className="ehint">Spending may be higher some days and lower on others.</span>
        </div>
        <b className="ac-lbl">Schedule</b>
        <div className="efld"><span className="el">Start date</span>
          <div className="two dt-row"><Txt type="date" value={g('startDate', new Date().toISOString().slice(0, 10))} onChange={(v) => ss('startDate', v)} /><Txt type="time" value={g('startTime', '05:24')} onChange={(v) => ss('startTime', v)} /></div></div>
        <div className="efld"><span className="el">End date</span>
          {gb('hasEnd', false)
            ? <div className="two dt-row"><Txt type="date" value={g('endDate', '')} onChange={(v) => ss('endDate', v)} /><Txt type="time" value={g('endTime', '23:59')} onChange={(v) => ss('endTime', v)} /></div>
            : <span className="muted dark">None</span>}
          <button type="button" className="link-btn" onClick={() => ss('hasEnd', !gb('hasEnd', false))}>{gb('hasEnd', false) ? 'Remove end date' : 'Set an end date'}</button></div>
        <hr className="sep-line" />
        <button type="button" className="more-link" onClick={() => setMoreOpts(!moreOpts)}>{moreOpts ? 'Hide options' : 'Show options'} <span className={moreOpts ? 'up' : ''}>▾</span></button>
        {moreOpts && <InfoRow label="Budget scheduling" tip="Plan budget increases for high-demand dates." value="None selected" />}
      </CCard>
      <CCard title="Audience" extra={<Badge on={gb('advAudience', true)} label={gb('advAudience', true) ? '✦ Advantage+ on' : 'Advantage+ off'} />}>
        <p className="muted dark">Set up your audience using controls and suggestions. <a className="lnk">About audiences</a></p>
        <div className="sa-wrap"><button type="button" className="sa-btn" onClick={() => setSavedOpen(!savedOpen)}>{g('savedAudience', 'Use a saved audience')} <span className="tri">▾</span></button>
          {savedOpen && <div className="sa-pop"><div className="sa-search"><Icon name="breakdown" size={14} /><input autoFocus placeholder="Search" /></div></div>}</div>
        <hr className="sep-line" />
        <div><b>Controls</b> <InfoTip>Settings that limit who can see your ads.</InfoTip><p className="muted dark">We won't reach people beyond these settings, even with Advantage+ on.</p><span className="chip">No advertising settings set</span></div>
        <div className={'loc-box' + (locOpen ? ' open' : '')}>
          <div className="loc-h" onClick={() => setLocOpen(!locOpen)}><div><b>Locations</b> <InfoTip>Where your ads can be shown.</InfoTip>{!locOpen && <small>Inclusion: {g('locations', 'Italy')}</small>}</div><span className={'cc-caret' + (locOpen ? ' up' : '')}><Icon name="caret" size={14} /></span></div>
          {locOpen && <div className="loc-b">
            <b>{g('locations', 'Italy')}</b>
            <div className="loc-item"><span className="loc-pin">◉</span>{g('locations', 'Italy')}</div>
            <div className="loc-ctl"><select className="esel"><option>Include</option><option>Exclude</option></select><div className="einput"><input value={g('locations', 'Italy')} onChange={(e) => ss('locations', e.target.value)} placeholder="Search locations" /></div><select className="esel"><option>Browse</option></select></div>
            <a className="lnk">Add locations in bulk</a></div>}
        </div>
        <button type="button" className="more-link" onClick={() => setMoreCtl(!moreCtl)}>{moreCtl ? 'Hide controls' : 'Show more controls'} <span className={moreCtl ? 'up' : ''}>▾</span></button>
        {moreCtl && <>
          <div className="kv"><b>Minimum age <InfoTip>The youngest people who can see your ad.</InfoTip></b><span>{g('ageMin', '18')}</span></div>
          <div className="kv"><b>Legal and operational custom audience exclusions <InfoTip>Audiences you must exclude.</InfoTip></b><span>None</span></div>
          <div className="kv"><b>App install status <InfoTip>Target by app install status.</InfoTip></b><span>Any</span></div>
          <div className="kv"><b>Languages <InfoTip>Languages of the people you want to reach.</InfoTip></b><span>{g('languages', 'All languages')}</span></div>
        </>}
        <hr className="sep-line" />
        <div><b>Suggest an audience</b> <InfoTip>Let Meta find people beyond your selections.</InfoTip><p className="muted dark">We'll also reach people beyond any <b>custom audience, age, gender</b> and <b>detailed targeting</b> settings you apply when it's likely to improve performance.</p></div>
        <button type="button" className="more-link" onClick={() => setShowSug(!showSug)}>{showSug ? 'Hide settings' : 'Show settings'} <span className={showSug ? 'up' : ''}>▾</span></button>
        {showSug && <>
          <InfoRow label="Include these custom audiences" tip="Audiences you want to include." value={g('customAud', '') || 'None'} />
          <div className="kv"><b>Age <InfoTip>Age range of your audience.</InfoTip></b><span>{g('ageMin', '18')} - {g('ageMax', '65+')}</span></div>
          <div className="kv"><b>Gender</b><span>{g('gender', 'All') === 'All' ? 'All genders' : g('gender', 'All')}</span></div>
          <div className="kv"><b>Detailed targeting</b><span>{g('detailed', '') || 'All demographics, interests and behaviors'}</span></div>
        </>}
        <hr className="sep-line" />
        <div className="er-row"><span className="gear">⚙ Further limit the reach of your ads</span><button type="button" className="ghost">Save audience</button></div>
      </CCard>
      <Card title={<><span className="card-ok inline">✓</span> Advertiser and payer details required for ads in the EU</>}>
        <p className="muted dark">Provide the name of the advertiser and payer to deliver ads to audiences in the European Union. These details will be publicly available in <a className="lnk">Meta's Ad Library</a> for a year but not on the ad itself. <a className="lnk">About requirements for ads targeting the European Union</a></p>
        <Field label={<span className="lbl-info"><b>* Advertiser</b> <InfoTip>The business or person behind the ads.</InfoTip></span>}><Sel value={g('advertiser', 'Mazda Repuestos')} onChange={(v) => ss('advertiser', v)} options={['Mazda Repuestos', 'GoodBoy']} /></Field>
        <Switch on={gb('payerDiff', false)} onChange={(v) => ss('payerDiff', v)} label="The advertiser and payer are different" />
        {gb('payerDiff', false) && <Field label="Payer"><Txt value={g('payer', '')} onChange={(v) => ss('payer', v)} /></Field>}
      </Card>
      <Card title={<><span className="card-ok inline">✓</span> Ad transparency</>}>
        <p className="muted dark">Increase transparency for your audience by providing details about the advertiser and payer. Their name, location, and credentials will be displayed publicly in <a className="lnk">Meta's Ad Library</a> when the ads are running or longer in some cases. <a className="lnk">About ad transparency</a></p>
        <SideNote tone="purple" title={<>☆ Verify who's behind your ads before it's required</>}>Get ahead of required verification so your ads never pause. It's free and takes a few minutes.<div style={{ marginTop: 8 }}><button type="button" className="ghost">Verify now</button></div></SideNote>
      </Card>
      <PlacementsCard g={g} gb={gb} ss={ss} value={placements} />
    </>
  );
}

function AdSetAside({ name, status, placements, campaign }: { name: string; status: string; placements: boolean; campaign?: boolean }) {
  const [recOpen, setRecOpen] = useState(true);
  const [advOpen, setAdvOpen] = useState(true);
  const [perfOpen, setPerfOpen] = useState(false);
  const [dash, setDash] = useState(false);
  const adv = (t: string) => <div className="rc-chk"><span className="rc-ok">✓</span><div><b>{t}</b></div></div>;
  return (
    <>
      <Card>
        <div className="as-sum"><span className="as-ic"><Icon name={campaign ? 'folder' : 'tabAdset'} size={16} /></span><div><b>{name}</b><small>● {status === 'ACTIVE' ? 'On' : 'Off'} • Today</small></div></div>
        <div className="as-met">
          <div><small>Website Purchase <span className="pc-i">i</span></small><b>—</b></div>
          <div className="as-r"><div><small>Cost per result <span className="pc-i">i</span></small><b>—</b></div><div><small>Amount spent <span className="pc-i">i</span></small><b>—</b></div></div>
        </div>
      </Card>
      <Card title={<><span className="rc-n">N</span> Campaign recommendations</>}>
        <div className="er-row"><b>✦ Advantage+ sales campaign <span className="pc-i">i</span></b><span className="er-off" onClick={() => setAdvOpen(!advOpen)}>Off {advOpen ? '⌃' : '⌄'}</span></div>
        {advOpen ? <>
          <div className="rc-list">
            <div className="rc-chk"><span className="rc-ok">✓</span><div><b>Budget</b><small>You're using <b>Campaign budget</b> (or have a single ad set).</small></div></div>
            <div className="rc-chk"><span className="rc-ok">✓</span><div><b>Audience</b><small>You're either using the recommended setup or your settings are suggestions, in at least one ad set.</small></div></div>
            <div className="rc-chk"><span className="rc-no" /><div><b>Placements</b><small>Include all available placements for all ad sets.</small></div></div>
          </div>
        </> : <p className="pc-sm">Advantage+ placements is {placements ? 'on' : 'off'}.</p>}
        {!dash && <div className="rec green-l">
          <div className="er-row"><b><span className="rc-n">N</span> Including all available placements could improve performance for 1 ad set</b><span onClick={() => setRecOpen(!recOpen)}>{recOpen ? '⌃' : '⌄'}</span></div>
          {recOpen && <><p>The more placements you include, the more chances you'll have to reach your target audience. Including all available placements will turn Advantage+ on for placements for 1 ad set.</p>
            <div className="er-btns"><button type="button" className="ghost">View in ad set</button><button type="button" className="rc-dots" onClick={() => setDash(true)} aria-label="Dismiss">···</button></div></>}
        </div>}
      </Card>
      {!campaign && <>
      <Card>
        <div className="er-row"><b><span className="rc-n">N</span> Performance may be impacted</b></div>
        <p className="pc-sm">Evolving changes within the ads ecosystem may affect your performance or reporting.</p>
        <div className={'pm-box' + (perfOpen ? ' open' : '')}>
          <button type="button" className="pm-h" onClick={() => setPerfOpen(!perfOpen)}><b>Ad sets that include the European Region</b><Icon name="caret" size={14} /></button>
          {perfOpen && <p>As people in the European Region use our privacy controls, you may see changes to performance or reporting. <a className="lnk">Learn more</a></p>}
        </div>
      </Card>
      <Card>
        <div className="er-row"><b>Estimated audience size <span className="pc-i">i</span></b></div>
        <b className="eas">37,400,000 - 44,000,000</b>
        <p className="pc-sm"><span className="rc-n">N</span> Estimates don't include Advantage+ audience options and may vary significantly over time.</p>
        <div className="eas-note"><b>ⓘ Potential impact to Estimated Audience Size</b><p>As people in the European Region make choices about their ad experience on our Products, you may see a decline in this ad set's estimated audience size.</p><a className="lnk">About ad preferences in the European Region</a></div>
      </Card>
      </>}
    </>
  );
}

const InfoDot = () => <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="#080809" /><rect x="5.2" y="5" width="1.6" height="4" rx=".6" fill="#fff" /><circle cx="6" cy="3.2" r=".95" fill="#fff" /></svg>;

function AdForm({ draft, set, g, gb, ga, ss, mergeSettings, fileRef, carouselRef, setAdv, upload, published }: FP & { mergeSettings: (values: Settings) => void; ga: (k: string, d: string[]) => string[]; fileRef: React.RefObject<HTMLInputElement>; carouselRef: React.RefObject<HTMLInputElement>; setAdv: (v: boolean) => void; upload: (e: React.ChangeEvent<HTMLInputElement>, target: 'image' | 'carousel') => void; published: boolean }) {
  const profiles = useProfiles();
  const pageIcon = profiles.find((p) => p.name === g('page', 'Gate of Olympus'))?.icon || g('pageProfileIcon', g('adIcon', ''));
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectName, setConnectName] = useState(g('igUsername', ''));
  const connectedProfile = g('igUsername', '') || (g('igProfile', 'Use Facebook Page') === 'Use Facebook Page' ? '' : g('igProfile', ''));

  const connectProfile = () => {
    const username = connectName.trim().replace(/^@/, '');
    if (!username) return;
    mergeSettings({ igUsername: `@${username}`, igProfile: `@${username}` });
    setConnectOpen(false);
  };
  return (
    <>
      <Card title="Partnership ad" extra={<span className="eswitch off-sw"><span>{gb('partnership', false) ? 'On' : 'Off'}</span><Switch on={gb('partnership', false)} onChange={(v) => ss('partnership', v)} /></span>}>
        <p className="muted dark">Run ads with creators, brands and other businesses to improve campaign performance. <a className="lnk">Go to Creator Marketing Hub to view creator content</a></p>
      </Card>
      <Card title={<><span className="card-ok inline">✓</span> Identity</>}>
        <p className="muted dark">The profiles that will be used in your ad.</p>
        <div className="efld">
          <span className="el lbl-info">* Facebook Page <InfoDot /></span>
          <div className="identity-picker pg-picker">
            <span className="identity-avatar" aria-hidden="true">
              {pageIcon ? <Media src={pageIcon} /> : (g('page', 'Gate of Olympus')[0] || 'P')}
            </span>
            <Sel value={g('page', 'Gate of Olympus')} onChange={(v) => ss('page', v)} options={profiles.length ? profiles.map((p) => p.name) : ['Gate of Olympus']} disabled={published} />
          </div>
        </div>
        <Note>Any messages started from your ad will go to {g('page', 'Gate of Olympus')}.</Note>
        <div className="efld">
          <span className="el lbl-info">Instagram profile <InfoDot /></span>
          <div className="identity-picker ig-picker">
            <span className="ig-sel">
              {g('igProfileIcon', '') ? <span className="identity-avatar" aria-hidden="true"><Media src={g('igProfileIcon', '')} /></span> : <svg className="ig-flag" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1v10M2.5 1.5h7l-1.8 2.4 1.8 2.4h-7z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /></svg>}
              <Sel value={g('igProfile', 'Use Facebook Page')} onChange={(v) => ss('igProfile', v)} options={['Use Facebook Page', ...(connectedProfile ? [connectedProfile] : [])]} />
            </span>
            <span className="or-txt">or</span>
            <button type="button" className="ghost connect-profile" onClick={() => { setConnectName(connectedProfile); setConnectOpen(true); }}>Connect profile</button>
          </div>
        </div>
      </Card>
      <Card title={<><span className="card-ok inline">✓</span> Ad setup</>}>
        <Field label="Create ad"><Sel value={g('createAd', 'Create new ad')} onChange={(v) => ss('createAd', v)} options={['Create new ad', 'Use existing post']} /></Field>
        {g('createAd', 'Create new ad') === 'Use existing post' && <Field label="Post ID"><Txt value={g('postId', '')} onChange={(v) => ss('postId', v)} placeholder="Enter the ID of an existing post" /></Field>}
        {!gb('hidePromo', false) && (
          <div className="promo-card">
            <b><span className="promo-star">☆</span> Turn ads into a shopping experience</b>
            <p>Drive sales using your product information by showing relevant products to the right people. <a className="lnk">About showing products in ads</a></p>
            <div className="promo-actions"><button type="button" className="ghost" onClick={() => ss('productConfig', true)}>Add products</button><button type="button" className="link-btn" onClick={() => ss('hidePromo', true)}>Remind me later</button></div>
          </div>
        )}
        <div className="efld">
          <span className="el">Creative source</span>
          <div className="eradios">
            <label className="erad"><input type="radio" checked={g('source', 'manual') === 'manual'} onChange={() => ss('source', 'manual')} /><span>Manual upload</span></label>
            <label className="erad disabled"><input type="radio" disabled checked={g('source', 'manual') === 'product'} readOnly /><span>Product media<small>Show relevant images and videos from your catalog. <a className="lnk">About showing product media</a></small></span></label>
          </div>
        </div>
        {(g('source', 'manual') === 'product' || gb('productConfig', false)) && <>
          <Field label="Catalog"><Sel value={g('catalog', 'Select a catalog')} onChange={(v) => ss('catalog', v)} options={['Select a catalog', 'Business catalog']} /></Field>
          <Field label="Product set"><Txt value={g('productSet', '')} onChange={(v) => ss('productSet', v)} placeholder="All products or enter a product set" /></Field>
        </>}
        <Field label={<span className="lbl-info">Format <InfoDot /></span>} hint="Choose an ad creative layout."><Radios value={g('format', 'single')} onChange={(v) => ss('format', v)} options={[{ v: 'single', label: 'Single image or video' }, { v: 'carousel', label: 'Carousel' }]} /></Field>
        <Chk checked={gb('multiAdv', true)} onChange={(v) => ss('multiAdv', v)} label="Multi-advertiser ads" sub={<>Your ad can appear with others in the same ad unit to help promote discoverability. Your creative may be resized or cropped. <a className="lnk">About multi-advertiser ads</a></>} />
        <button type="button" className="more-link" onClick={() => ss('showMoreAd', !gb('showMoreAd', false))}>Show more settings <span className={gb('showMoreAd', false) ? 'up' : ''}>▾</span></button>
        {gb('showMoreAd', false) && <Chk checked={gb('enhance', false)} onChange={(v) => ss('enhance', v)} label="Advantage+ creative enhancements" />}
      </Card>
      <Card title={<><span className="card-ok inline">✓</span> Destination</>}>
        <p className="muted">Where you send people after they click your ad. <a className="lnk">About destinations</a></p>
        {([['Website', 'Send people to your website.'], ['Instant Experience', 'Send people to a fast-loading, mobile-optimized experience.'], ['Facebook event', 'Send people to an event on your Facebook Page.']] as const).map(([name, hint]) => {
          const on = g('destination', 'Website') === name;
          return (
            <div key={name} className={'dest-opt' + (on ? ' on' : '')}>
              <label className="dest-radio">
                <input type="radio" name="destination" checked={on} onChange={() => ss('destination', name)} />
                <span className="dest-dot" />
                <span className="dest-ic">{name === 'Website' ? <PIcon n="link" s={14} /> : <Icon name={name === 'Facebook event' ? 'calendar' : 'tabAd'} size={14} />}</span>
                <span><b>{name}</b><small>{hint}</small></span>
              </label>
              {on && name === 'Website' && (
                <div className="dest-body">
        <Field label={<span className="lbl-info"><b>Website URL</b> <span className="muted">&bull; Required</span> <InfoTip>Where people go after clicking your ad. Some people will go to other destinations. You can edit these in Personalized destinations.</InfoTip></span>}><div className="url-row"><Txt value={g('url', '')} placeholder="http://www.example.com/page" onChange={(v) => ss('url', v)} /><a className="sq url-open" title="Preview URL" aria-label="Preview URL" href={g('url', '').trim() ? (/^https?:\/\//i.test(g('url', '').trim()) ? g('url', '').trim() : 'https://' + g('url', '').trim()) : undefined} target="_blank" rel="noreferrer noopener"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11.5 8v2.5a1.5 1.5 0 0 1-1.5 1.5H3.5A1.5 1.5 0 0 1 2 10.5V4a1.5 1.5 0 0 1 1.5-1.5H6" /><path d="M8.5 1.8h3.7v3.7M12.2 1.8 6.8 7.2" /></svg></a></div></Field>
                  <div className="url-note">
                    <Icon name="info" size={14} />
                    <div>URL parameters have been moved to <b>Tracking</b> so you can manage them in one place.
                      <button type="button" className="link-btn" onClick={() => document.getElementById('editor-tracking')?.scrollIntoView({ behavior: 'smooth' })}>Go to Tracking</button></div>
                  </div>
                  <label className="dl-check"><input type="checkbox" checked={gb('useDisplayLink', !!g('displayLink', ''))} onChange={(e) => ss('useDisplayLink', e.target.checked)} /> Use a display link</label>
                  {gb('useDisplayLink', !!g('displayLink', '')) && <Field label="Display link"><div className="dl-wrap"><Txt value={g('displayLink', '')} placeholder="Enter the link to show on your ad" onChange={(v) => ss('displayLink', v.slice(0, 250))} /><span className="dl-cnt">{g('displayLink', '').length}/250</span></div></Field>}
                </div>
              )}
              {on && name === 'Instant Experience' && <div className="dest-body"><Field label="Instant Experience ID"><Txt value={g('instantExperience', '')} onChange={(v) => ss('instantExperience', v)} placeholder="Enter Instant Experience ID" /></Field></div>}
              {on && name === 'Facebook event' && <div className="dest-body"><Field label="Event URL"><Txt value={g('eventUrl', '')} onChange={(v) => ss('eventUrl', v)} placeholder="Link to your Facebook event" /></Field></div>}
            </div>
          );
        })}        <div className="personalized-summary">
          <div><b>Personalized destinations</b><span>Send people to the experience most likely to result in a conversion after they click your ad.</span>
            <small>Turned off: {['Shop', 'Product browsing', 'Browser add-ons'].filter((_, i) => !gb(['personalizedShop', 'personalizedBrowsing', 'personalizedBrowser', 'personalizedWebsite'][i], false)).join(', ') || 'None'}<br />
              Turned on: {gb('personalizedWebsite', true) ? 'Optimize website destination' : 'None'}</small>
          </div>
          <button type="button" className="ghost" onClick={() => ss('personalizedEdit', !gb('personalizedEdit', false))}>{gb('personalizedEdit', false) ? 'Done' : 'Edit'}</button>
        </div>
        {gb('personalizedEdit', false) && <div className="personalized-options">
          <Chk checked={gb('personalizedShop', false)} onChange={(v) => ss('personalizedShop', v)} label="Shop" />
          <Chk checked={gb('personalizedBrowsing', false)} onChange={(v) => ss('personalizedBrowsing', v)} label="Product browsing" />
          <Chk checked={gb('personalizedBrowser', false)} onChange={(v) => ss('personalizedBrowser', v)} label="Browser add-ons" />
          <Chk checked={gb('personalizedWebsite', true)} onChange={(v) => ss('personalizedWebsite', v)} label="Optimize website destination" />
        </div>}
      </Card>
      <Card title={<><span className="card-ok inline">✓</span> Ad creative <button type="button" className="ghost ac-analyze">✦ Analyze creative engagement</button></>}>
        <p className="muted">Select and optimize your ad text, media and enhancements.</p>
        <div className="ac-row"><div><b>Creative setup (0/2)</b><small>Turned off: Site links, Website highlights</small></div><button type="button" className="ghost">Edit</button></div>
        <div className="el ac-lbl"><b>Media</b> <span className="muted">&bull; Required</span> <InfoTip>The image or video shown in your ad.</InfoTip></div>
        <div className="ec-media">
          <div className="ec-thumb">{draft.imageUrl ? <Media src={draft.imageUrl} /> : <Icon name="preview" size={28} />}</div>
          <div>
            <div className="ec-btns">
              <button type="button" className="ghost" onClick={() => fileRef.current?.click()}>{draft.imageUrl ? 'Edit media ▾' : 'Add media ▾'}</button>
              <button type="button" className="sq" disabled={!draft.imageUrl} title="Remove" onClick={() => { set('imageUrl', ''); set('creativeId', ''); }}><Icon name="trash" size={16} /></button>
            </div>
            {draft.creativeId && <small className="muted">Using a saved library creative</small>}
            <input ref={fileRef} type="file" hidden accept={MEDIA_ACCEPT} onChange={(e) => upload(e, 'image')} />
          </div>
        </div>
        <Note kind="warn" action={<button className="link-btn">See how</button>}>Text on your video may be covered by your profile icon or call-to-action button.</Note>
        {['Feeds', 'Stories, Status, Reels'].map((n) => <details key={n} className="ac-place"><summary>{n}</summary><div className="ec-thumb sm">{draft.imageUrl ? <Media src={draft.imageUrl} /> : null}</div></details>)}
        <div className="el ac-lbl"><b>Related media</b> <InfoTip link="Learn more">Test related media in an A/B experiment to see which versions perform best for your audience.</InfoTip></div>
        <p className="muted">0 media being used in this ad.</p>
        {!gb('hideRelated', false) && <div className="ac-card green"><span>You could get a <b>12.9% higher conversion rate</b> by adding related media.</span><button type="button" className="ghost">Apply now</button><button type="button" className="m-x" aria-label="Dismiss" onClick={() => ss('hideRelated', true)}>✕</button></div>}
        <div className="ec-thumb sel"><button type="button" className="ghost" onClick={() => fileRef.current?.click()}>Select</button></div>
        <div className="el ac-lbl"><b>Format display options</b> <InfoTip>Choose how your media can be displayed across placements.</InfoTip></div>
        <p className="muted">Display media in more ways to reach more people.</p>
        {!gb('hideProducts', false) && <div className="ac-card gray"><span>Add products or site links to show more ways to display your ad.</span><button type="button" className="ghost">Go to Creative setup</button><button type="button" className="m-x" aria-label="Dismiss" onClick={() => ss('hideProducts', true)}>✕</button></div>}
        <div className="ac-row"><div><small>Turned on: Single media</small></div><button type="button" className="ghost">Edit</button></div>
        <Chk checked={gb('aiMedia', false)} onChange={(v) => ss('aiMedia', v)} label="Ad includes media created or edited with AI" sub={<>Checking this box may add an AI info label to your ad. <a className="lnk">About AI transparency</a></>} />
        <Field label={<span className="lbl-info"><b>Primary text</b> <InfoTip>The main text of your ad, shown above the media.</InfoTip></span>}><Txt value={g('primaryText', '')} onChange={(v) => ss('primaryText', v)} placeholder="Tell people what your ad is about" /></Field>
        <Field label={<span className="lbl-info"><b>Headline</b> <InfoTip>Add up to 5 short headlines to let people know what your ad is about. Each headline can have a maximum of 255 characters. Headlines won't appear in all placements.</InfoTip></span>}><Txt value={g('headline', '')} onChange={(v) => ss('headline', v)} placeholder="Write a short headline" /></Field>
        <Field label={<span className="lbl-info"><b>Description</b> <InfoTip>The description will show in your ad if it's likely to resonate with the person seeing it. It will only appear in some placements, and its position will vary.</InfoTip></span>}><Txt value={g('description', '')} onChange={(v) => ss('description', v)} placeholder="Include additional details" /></Field>
        <div className="ac-row"><div><b>Optimize text per person</b><small>Enabled</small></div></div>
        <Field label={<span className="lbl-info"><b>Call to action</b> <InfoTip link="About calls to action">Add a button or link telling people to take action. Go to Advanced Preview to see it in different placements.</InfoTip></span>}><Sel value={g('cta', 'Download')} onChange={(v) => ss('cta', v)} options={['Learn more', 'Download', 'Shop now', 'Sign up', 'Install now', 'Play game', 'Contact us', 'Book now']} /></Field>
        <Note kind="warn">"See details" is the default call to action text for some placements.</Note>
        {g('format', 'single') === 'carousel' && <div className="ec-carousel">
          <div className="ec-btns">
            <b>Carousel cards ({ga('carouselMedia', []).length})</b>
            <button type="button" className="ghost" onClick={() => carouselRef.current?.click()}>Add cards</button>
            <input ref={carouselRef} type="file" hidden multiple accept={MEDIA_ACCEPT} onChange={(e) => upload(e, 'carousel')} />
          </div>
          <div className="ec-carousel-items">
            {ga('carouselMedia', []).map((src, index) => <div className="ec-carousel-item" key={`${src}-${index}`}>
              <span className="ec-thumb sm"><Media src={src} /></span>
              <span>Card {index + 1}</span>
              <button type="button" className="sq" aria-label={`Remove card ${index + 1}`} onClick={() => ss('carouselMedia', ga('carouselMedia', []).filter((_, i) => i !== index))}><Icon name="trash" size={14} /></button>
            </div>)}
          </div>
        </div>}
      </Card>
      <Card title={<>Highlight your promotions <InfoTip>Show promotions alongside your ad.</InfoTip></>}>
        <Chk checked={gb('promoCodes', false)} onChange={(v) => ss('promoCodes', v)} label="Promo codes" sub={<a className="lnk">Manage promo codes</a>} />
        <Chk checked={gb('emailOffers', false)} onChange={(v) => ss('emailOffers', v)} label="Email sign-up offers" />
      </Card>
      <Card title={<>Advantage+ creative enhancements (2/5) <InfoTip>Automatically improve your creative for each person.</InfoTip></>} extra={<button type="button" className="ghost">Edit</button>}>
        <small className="muted">Turned off: Create sticker CTA, Add subtitles, Add details to ad layout<br />Turned on: Video touch-ups, Text improvements</small>
        <div className="ac-row"><div><b>Essential enhancements (3/3)</b> <InfoTip>Enhancements that are always applied.</InfoTip><small>Turned on: Relevant comments, Enhance CTA, Add video effects</small></div></div>
      </Card>
      <Card title={<>Creative testing <InfoTip>Test different versions of your creative.</InfoTip></>}>
        <p className="muted">Compare up to 7 different versions of your ad to see which performs best. <a className="lnk">About creative testing</a></p>
        <button type="button" className="ghost">Set up test</button>
      </Card>
      <Card title={<><span className="card-ok inline">✓</span> Event details <span className="muted">&bull; Optional</span></>}>
        <Note kind="warn">For the Identity of your ad, you must select an Instagram profile to include event details.</Note>
      </Card>
      <Card title="Languages">
        <span className="eswitch off-sw"><span>{gb('langOn', false) ? 'On' : 'Off'}</span><Switch on={gb('langOn', false)} onChange={(v) => ss('langOn', v)} /> <a className="lnk">Learn more</a></span>
      </Card>
      <Card id="editor-tracking" title={<><span className="card-ok inline">✓</span> Tracking</>}>
        <p className="muted">Choose the events and URL parameters to track the results of your ad.</p>
        <b className="ac-lbl">Website events</b>
        <label className="echk"><input type="checkbox" checked disabled readOnly /><span>Track website events from your Meta Pixel</span></label>
        <div className="ac-card gray pix"><span className="pix-dot" /><span><b>Pixel GoldTraffic 05 - 1</b><small>Pixel ID: 2020487072210271</small></span></div>
        {!gb('hidePixelWarn', false) && <div className="ac-card warn"><span>Your Meta Pixel is not active. <a className="lnk">Learn more</a></span><button type="button" className="ghost">Go to Events Manager</button><button type="button" className="m-x" aria-label="Dismiss" onClick={() => ss('hidePixelWarn', true)}>✕</button></div>}
        <div className="ac-row"><div><b>App events</b> <InfoTip>Track actions people take in your app.</InfoTip></div><button type="button" className="ghost">Set up</button></div>
        <Chk checked={gb('offlineEvents', false)} onChange={(v) => ss('offlineEvents', v)} label="Offline events" />
        <a className="lnk">Edit tracked offline event sets</a>
        <Field label={<span className="lbl-info"><b>URL parameters</b> <InfoTip>Add parameters to the end of your website URL to track traffic.</InfoTip></span>}><Txt value={g('urlParameters', '')} onChange={(v) => ss('urlParameters', v)} placeholder="key1=value1&key2=value2" /></Field>
        <a className="lnk">Build a URL parameter</a>
        <div className="ac-row"><div><b>Third-party reporting</b><small>Track performance with partners. <a className="lnk">Learn more</a></small></div><button type="button" className="ghost">Connect</button></div>
      </Card>
      {connectOpen && <div className="overlay" onClick={() => setConnectOpen(false)}>
        <div className="modal connect-modal" role="dialog" aria-modal="true" aria-labelledby="connect-profile-title" onClick={(event) => event.stopPropagation()}>
          <div className="m-head"><h3 id="connect-profile-title">Connect Instagram profile</h3><button type="button" className="m-x" aria-label="Close" onClick={() => setConnectOpen(false)}>✕</button></div>
          <div className="m-body">
            <p className="muted">Choose the profile identity that will appear in your ad preview.</p>
            <Field label="Instagram username"><Txt value={connectName} onChange={setConnectName} placeholder="@yourbusiness" /></Field>
          </div>
          <div className="m-foot"><div className="spacer" /><button type="button" className="m-cancel" onClick={() => setConnectOpen(false)}>Cancel</button><button type="button" className="m-cont" disabled={!connectName.trim()} onClick={connectProfile}>Connect</button></div>
        </div>
      </div>}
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
