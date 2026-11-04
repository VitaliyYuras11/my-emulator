import { useEffect, useState } from 'react';
import Media, { MEDIA_ACCEPT, MEDIA_MAX } from './Media';
import { money, send } from '../api';
import { useRange } from '../dates';

export type Kind = 'campaigns' | 'adsets' | 'ads';

interface Props {
  kind: Kind;
  initial?: Record<string, any>;
  onClose: () => void;
  onSaved?: (saved: { id: string; campaignId?: string; adSetId?: string }) => void;
  presetObjective?: string;
}

const titles: Record<Kind, string> = { campaigns: 'campaign', adsets: 'ad set', ads: 'ad' };
const objectives = ['Awareness', 'Traffic', 'Engagement', 'Leads', 'App promotion', 'Sales'];
const formats = ['Single image', 'Video', 'Carousel', 'Collection'];
const statuses = ['ACTIVE', 'PAUSED', 'IN_REVIEW', 'REJECTED', 'ARCHIVED'];
// [form/API key, label, key on the row returned by the list API]
const statFields: [string, string, string][] = [
  ['spend', 'Amount spent', 'spent'], ['impressions', 'Impressions', 'impressions'], ['clicks', 'Clicks (all)', 'clicks'],
  ['reach', 'Reach', 'reach'], ['leads', 'Leads', 'leads'], ['registrations', 'Registrations completed', 'registrations'],
  ['results', 'Results', 'results'],
];

export default function EntityModal({ kind, initial, onClose, onSaved, presetObjective }: Props) {
  const editing = !!initial;
  const [f, setF] = useState<Record<string, any>>(
    initial ?? { name: '', status: 'PAUSED', objective: presetObjective ?? 'Sales', budget: 20, budgetType: 'Daily', audience: 'Broad 18-45', format: 'Single image' },
  );
  const [parents, setParents] = useState<{ id: string; name: string }[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [upl, setUpl] = useState(false);
  const { range } = useRange();
  const hasRange = !!range.from && !!range.to;
  const [st, setSt] = useState<Record<string, string>>(() =>
    Object.fromEntries(statFields.map(([k, , src]) => [k, String(initial?.[src] ?? 0)])),
  );
  const n = (k: string) => Number(st[k]) || 0;
  const preview = {
    ctr: n('impressions') ? (n('clicks') / n('impressions')) * 100 : 0,
    cpm: n('impressions') ? (n('spend') / n('impressions')) * 1000 : 0,
    cpc: n('clicks') ? n('spend') / n('clicks') : 0,
    cpl: n('leads') ? n('spend') / n('leads') : 0,
    cpr: n('results') ? n('spend') / n('results') : 0,
  };
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));

  const parentKind = kind === 'adsets' ? 'campaigns' : kind === 'ads' ? 'adsets' : null;
  const parentKey = kind === 'adsets' ? 'campaignId' : 'adSetId';

  useEffect(() => {
    if (!parentKind || editing) return;
    fetch(`/api/${parentKind}`).then((r) => r.json()).then((d) => {
      setParents(d);
      if (d[0]) setF((p) => (p[parentKey] ? p : { ...p, [parentKey]: d[0].id }));
    });
  }, [parentKind, editing, parentKey]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MEDIA_MAX) return setErr('File must be under 100 MB');
    setUpl(true);
    try {
      const r = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Upload failed');
      set('imageUrl', (await r.json()).url);
      setErr('');
    } catch (ex) {
      setErr((ex as Error).message);
    }
    setUpl(false);
  };

  const save = async () => {
    if (!String(f.name ?? '').trim()) return setErr('Name is required');
    const nums = statFields.map(([k]) => Number(st[k]));
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) return setErr('Statistics must be non-negative numbers');
    if (st.clicks !== '' && Number(st.clicks) > Number(st.impressions)) return setErr('Clicks cannot exceed impressions');
    setBusy(true);
    try {
      const saved = editing
        ? await send<{ id: string; campaignId?: string; adSetId?: string }>('PATCH', `/api/${kind}/${initial!.id}`, f)
        : await send<{ id: string; campaignId?: string; adSetId?: string }>('POST', `/api/${kind}`, f);
      const changed = editing
        ? statFields.some(([k, , src]) => Number(st[k]) !== Number(initial![src] ?? 0))
        : nums.some((n) => n > 0);
      if (hasRange && changed) {
        const values = Object.fromEntries(statFields.map(([k]) => [k, Number(st[k])]));
        await send('PUT', '/api/stats', { level: kind, id: saved.id, from: range.from, to: range.to, values });
      }
      onClose();
      if (!editing) onSaved?.(saved);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal ent" onClick={(e) => e.stopPropagation()}>
        <div className="m-tabs">
          <div className="m-tab on">{editing ? 'Edit' : 'Create'} {titles[kind]}</div>
          <div className="spacer" />
          <button className="m-x" onClick={onClose}>✕</button>
        </div>
        <div className="m-body ent-body">
          {!editing && parentKind && (
            <label className="fld">
              <span>{kind === 'adsets' ? 'Campaign' : 'Ad set'}</span>
              <select value={f[parentKey] ?? ''} onChange={(e) => set(parentKey, e.target.value)}>
                {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
          <label className="fld wide">
            <span>Name</span>
            <input autoFocus value={f.name ?? ''} onChange={(e) => { set('name', e.target.value); setErr(''); }} />
          </label>
          <label className="fld">
            <span>Status</span>
            <select value={f.status} onChange={(e) => set('status', e.target.value)}>
              {statuses.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {kind === 'campaigns' && (
            <label className="fld">
              <span>Objective</span>
              <select value={f.objective} onChange={(e) => set('objective', e.target.value)}>
                {objectives.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          )}
          {kind === 'adsets' && (
            <label className="fld">
              <span>Audience</span>
              <input value={f.audience ?? ''} onChange={(e) => set('audience', e.target.value)} />
            </label>
          )}
          {kind === 'ads' && (
            <label className="fld">
              <span>Format</span>
              <select value={f.format} onChange={(e) => set('format', e.target.value)}>
                {formats.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          )}
          {kind === 'ads' && (
            <div className="fld wide">
              <span>Ad image or video</span>
              <div className="imgup">
                {f.imageUrl ? <Media className="thumb" src={f.imageUrl} /> : <span className="thumb empty">No media</span>}
                <label className="m-cancel upl">
                  {upl ? 'Uploading…' : f.imageUrl ? 'Replace media' : 'Upload image / video'}
                  <input type="file" accept={MEDIA_ACCEPT} hidden onChange={onFile} />
                </label>
              </div>
            </div>
          )}
          {kind !== 'ads' && (
            <>
              <label className="fld">
                <span>Budget</span>
                <input type="number" min={0} value={f.budget ?? 0} onChange={(e) => set('budget', e.target.value)} />
              </label>
              <label className="fld">
                <span>Budget type</span>
                <select value={f.budgetType} onChange={(e) => set('budgetType', e.target.value)}>
                  <option>Daily</option><option>Lifetime</option>
                </select>
              </label>
            </>
          )}
          {(editing || kind === 'ads') && (
            <>
              <div className="m-h wide">Statistics · {range.label}</div>
              {!hasRange ? (
                <div className="hint wide">Pick a specific period (not “Maximum”) in the date range to set statistics.</div>
              ) : (
                <>
                  {statFields.map(([k, label]) => (
                    <label className="fld" key={k}>
                      <span>{label}</span>
                      <input type="number" min={0} step={k === 'spend' ? '0.01' : '1'} value={st[k]} onChange={(e) => { setSt((p) => ({ ...p, [k]: e.target.value })); setErr(''); }} />
                    </label>
                  ))}
                  <div className="derived wide">
                    CTR {preview.ctr.toFixed(2)}% · CPM {money(preview.cpm)} · CPC {money(preview.cpc)} · Cost per lead {money(preview.cpl)} · Cost per result {money(preview.cpr)}
                  </div>
                  <div className="hint wide">
                    These totals are set for the selected period and spread across its days
                    {kind !== 'ads' ? ' and across the ads inside' : ''}. Ratios are calculated automatically.
                  </div>
                </>
              )}
            </>
          )}
          {err && <div className="error wide">{err}</div>}
        </div>
        <div className="m-foot">
          <div className="spacer" />
          <button className="m-cancel" onClick={onClose}>Cancel</button>
          <button className="m-cont" disabled={busy} onClick={save}>{editing ? 'Save' : 'Create'}</button>
        </div>
      </div>
    </div>
  );
}
