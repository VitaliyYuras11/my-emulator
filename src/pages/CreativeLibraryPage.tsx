import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccount } from '../account';
import { send } from '../api';
import Icon from '../components/Icon';
import Media, { MEDIA_ACCEPT, MEDIA_MAX } from '../components/Media';
import { editorPath } from '../editorRoutes';

interface Creative {
  id: string;
  name: string;
  mediaUrl: string;
  mediaType: string;
  adCount: number;
  updatedAt: string;
}

interface CampaignResult { campaignId: string; adSetId: string; adIds: string[] }

export default function CreativeLibraryPage() {
  const nav = useNavigate();
  const { account } = useAccount();
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [replaceId, setReplaceId] = useState('');
  const [editing, setEditing] = useState<Creative | null>(null);
  const [editName, setEditName] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [creating, setCreating] = useState<Creative[]>([]);
  const [campaignName, setCampaignName] = useState('');
  const [objective, setObjective] = useState('Sales');

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/creatives');
      if (!response.ok) throw new Error('Could not load the creative library');
      setCreatives(await response.json() as Creative[]);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => creatives.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase())), [creatives, query]);

  const uploadMedia = async (file: File) => {
    if (file.size > MEDIA_MAX) throw new Error('File must be under 100 MB');
    const response = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? 'Upload failed');
    return (await response.json() as { url: string }).url;
  };

  const addCreative = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const mediaUrl = await uploadMedia(file);
      await send('POST', '/api/creatives', {
        name: file.name.replace(/\.[^.]+$/, ''),
        mediaUrl,
        mediaType: file.type,
      });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const replaceCreativeMedia = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || !replaceId) return;
    const id = replaceId;
    setReplaceId('');
    setBusy(true);
    setError('');
    try {
      const mediaUrl = await uploadMedia(file);
      await send('PATCH', `/api/creatives/${id}`, { mediaUrl, mediaType: file.type });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveRename = async () => {
    if (!editing) return;
    setBusy(true);
    setError('');
    try {
      await send('PATCH', `/api/creatives/${editing.id}`, { name: editName });
      setEditing(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const removeCreative = async (creative: Creative) => {
    if (!window.confirm(`Delete "${creative.name}" from the creative library?`)) return;
    setBusy(true);
    setError('');
    try {
      await send('DELETE', `/api/creatives/${creative.id}`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const createCampaign = async () => {
    if (!creating || !campaignName.trim()) return;
    setBusy(true);
    setError('');
    try {
      const result = await send<CampaignResult>('POST', '/api/creatives/create-campaign', { name: campaignName.trim(), objective, creativeIds: creating.map((item) => item.id) });
      setCreating([]);
      setSelectedIds([]);
      nav(editorPath('campaigns', result.campaignId, account.accountId, { campaignId: result.campaignId, adSetId: result.adSetId, adId: result.adIds[0] }));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <section className="creative-library">
      <header className="creative-library-head">
        <div><h1>Creative library</h1><p className="muted">Store and reuse images and videos in your ads.</p></div>
        <button type="button" className="m-cont" disabled={busy || !selectedIds.length} onClick={() => {
          const chosen = creatives.filter((item) => selectedIds.includes(item.id));
          setCreating(chosen);
          setCampaignName(`${chosen.length === 1 ? chosen[0].name : `${chosen.length} creatives`} campaign`);
          setObjective('Sales');
        }}>Create campaign from selected</button>
        <button type="button" className="blue" disabled={busy} onClick={() => fileRef.current?.click()}><Icon name="plus" size={16} /> Add creative</button>
        <input ref={fileRef} type="file" hidden accept={MEDIA_ACCEPT} onChange={(event) => void addCreative(event)} />
        <input ref={replaceRef} type="file" hidden accept={MEDIA_ACCEPT} onChange={(event) => void replaceCreativeMedia(event)} />
      </header>
      <div className="creative-library-tools">
        <label className="searchbar"><Icon name="search" size={18} /><input placeholder="Search creatives" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <span className="muted">{creatives.length} {creatives.length === 1 ? 'creative' : 'creatives'}</span>
      </div>
      {error && <div className="error">{error}</div>}
      {loading ? <p className="muted">Loading creatives…</p> : filtered.length ? (
        <div className="creative-grid">
          {filtered.map((creative) => <article className="creative-card" key={creative.id}>
            <div className="creative-media"><Media src={creative.mediaUrl} /></div>
            <div className="creative-card-content">
              <label className="creative-select"><input type="checkbox" checked={selectedIds.includes(creative.id)} onChange={(event) => setSelectedIds((ids) => event.target.checked ? [...ids, creative.id] : ids.filter((id) => id !== creative.id))} /> Select creative</label>
              <b title={creative.name}>{creative.name}</b>
              <span className="muted">{creative.mediaType.startsWith('video/') ? 'Video' : 'Image'} · Used in {creative.adCount} {creative.adCount === 1 ? 'ad' : 'ads'}</span>
              <div className="creative-actions">
                <button type="button" className="ghost" disabled={busy} onClick={() => { setEditing(creative); setEditName(creative.name); }}>Edit name</button>
                <button type="button" className="ghost" disabled={busy} onClick={() => { setReplaceId(creative.id); replaceRef.current?.click(); }}>Replace media</button>
                <button type="button" className="ghost" disabled={busy} onClick={() => { setSelectedIds([creative.id]); setCreating([creative]); setCampaignName(`${creative.name} campaign`); setObjective('Sales'); }}>Create campaign</button>
                <button type="button" className="sq" disabled={busy} title="Delete creative" aria-label={`Delete ${creative.name}`} onClick={() => void removeCreative(creative)}><Icon name="trash" size={16} /></button>
              </div>
            </div>
          </article>)}
        </div>
      ) : <div className="creative-empty"><Icon name="preview" size={34} /><b>{query ? 'No matching creatives' : 'No creatives yet'}</b><span className="muted">Add an image or video to reuse it across your ads.</span></div>}

      {editing && <div className="overlay" onClick={() => setEditing(null)}>
        <div className="modal creative-dialog" role="dialog" aria-modal="true" aria-labelledby="creative-edit-title" onClick={(event) => event.stopPropagation()}>
          <div className="m-head"><h3 id="creative-edit-title">Edit creative</h3><button type="button" className="m-x" aria-label="Close" onClick={() => setEditing(null)}>✕</button></div>
          <div className="m-body"><label className="fld"><span>Name</span><input autoFocus maxLength={120} value={editName} onChange={(event) => setEditName(event.target.value)} /></label></div>
          <div className="m-foot"><div className="spacer" /><button type="button" className="m-cancel" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="m-cont" disabled={busy || !editName.trim()} onClick={() => void saveRename()}>Save</button></div>
        </div>
      </div>}

      {!!creating.length && <div className="overlay" onClick={() => setCreating([])}>
        <div className="modal creative-dialog" role="dialog" aria-modal="true" aria-labelledby="creative-campaign-title" onClick={(event) => event.stopPropagation()}>
          <div className="m-head"><h3 id="creative-campaign-title">Create campaign from {creating.length === 1 ? 'creative' : 'creatives'}</h3><button type="button" className="m-x" aria-label="Close" onClick={() => setCreating([])}>✕</button></div>
          <div className="m-body creative-create-body">
            <div className="creative-mini-list">{creating.map((item) => <div className="creative-mini" key={item.id}><Media src={item.mediaUrl} /><b>{item.name}</b></div>)}</div>
            <label className="fld"><span>Campaign name</span><input autoFocus maxLength={120} value={campaignName} onChange={(event) => setCampaignName(event.target.value)} /></label>
            <label className="fld"><span>Objective</span><select value={objective} onChange={(event) => setObjective(event.target.value)}>{['Awareness', 'Traffic', 'Engagement', 'Leads', 'App promotion', 'Sales'].map((value) => <option key={value}>{value}</option>)}</select></label>
            <p className="muted">This creates a paused campaign, an ad set and an ad linked to this saved creative. You can edit budget, audience and ad details before publishing.</p>
          </div>
          <div className="m-foot"><div className="spacer" /><button type="button" className="m-cancel" onClick={() => setCreating([])}>Cancel</button><button type="button" className="m-cont" disabled={busy || !campaignName.trim()} onClick={() => void createCampaign()}>{busy ? 'Creating…' : 'Create campaign'}</button></div>
        </div>
      </div>}
    </section>
  );
}
