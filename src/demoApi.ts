type Row = Record<string, any>;
type Kind = 'campaigns' | 'adsets' | 'ads';
type State = { account: Row; campaigns: Row[]; adsets: Row[]; ads: Row[]; creatives: Row[]; history: Row[]; stats: Row[]; uploads: Record<string, Blob> };

const defaultAccount = { name: 'GoldTraffic 03 - 136', accountId: '1150328374', currency: 'USD', symbol: '$', business: 'My Business' };
const statKeys = ['spend', 'impressions', 'clicks', 'reach', 'leads', 'registrations', 'results'] as const;
const kinds: Kind[] = ['campaigns', 'adsets', 'ads'];
const labels = { campaigns: 'Campaign', adsets: 'Ad set', ads: 'Ad' };
const fields = { campaigns: 'campaignId', adsets: 'adSetId', ads: 'adId' };
const mediaTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];
const urls = new Map<string, string>();
const videoUrls = new Set<string>();
export const isDemoVideo = (url: string) => videoUrls.has(url);
const id = () => `${Date.now()}${Math.floor(Math.random() * 1000000)}`;
const emptyState = (): State => ({ account: { ...defaultAccount }, campaigns: [], adsets: [], ads: [], creatives: [], history: [], stats: [], uploads: {} });

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ads-emulator-demo', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('data');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadState(): Promise<State> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('data').objectStore('data').get('state');
      request.onsuccess = () => resolve(request.result ?? emptyState());
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

async function saveState(state: State): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('data', 'readwrite');
      transaction.objectStore('data').put(state, 'state');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

function translate(value: any, state: State, outgoing: boolean): any {
  if (typeof value === 'string') {
    if (outgoing && state.uploads[value]) {
      if (!urls.has(value)) {
        const url = URL.createObjectURL(state.uploads[value]);
        urls.set(value, url);
        if (state.uploads[value].type.startsWith('video/')) videoUrls.add(url);
      }
      return urls.get(value);
    }
    if (!outgoing) for (const [path, url] of urls) if (value === url) return path;
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => translate(item, state, outgoing));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translate(item, state, outgoing)]));
  return value;
}

export function storeDemoMedia<T>(value: T): T {
  return import.meta.env.MODE === 'demo' ? translate(value, emptyState(), false) : value;
}

export async function restoreDemoMedia<T>(value: T): Promise<T> {
  return import.meta.env.MODE === 'demo' ? translate(value, await loadState(), true) : value;
}

function metrics(rows: Row[]) {
  const sum = Object.fromEntries(statKeys.map((key) => [key, rows.reduce((total, row) => total + (Number(row[key]) || 0), 0)]));
  const round = (value: number) => Math.round(value * 100) / 100;
  const ratio = (value: number) => value ? round(sum.spend / value) : 0;
  return { impressions: sum.impressions, clicks: sum.clicks, reach: sum.reach, leads: sum.leads, registrations: sum.registrations, results: sum.results,
    spent: round(sum.spend), ctr: sum.impressions ? round(sum.clicks / sum.impressions * 100) : 0,
    cpm: sum.impressions ? round(sum.spend / sum.impressions * 1000) : 0, cpc: ratio(sum.clicks),
    frequency: sum.reach ? round(sum.impressions / sum.reach) : 0, cpl: ratio(sum.leads), cpReg: ratio(sum.registrations), cpr: ratio(sum.results) };
}

function dates(from: string, to: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return [];
  const start = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end - start > 731 * 86400000) return [];
  return Array.from({ length: Math.floor((end - start) / 86400000) + 1 }, (_, index) => new Date(start + index * 86400000).toISOString().slice(0, 10));
}

function history(state: State, kind: Kind, name: string, activity: string, field = '', oldValue = '', newValue = '') {
  state.history.unshift({ id: `h${id()}`, date: new Date().toISOString(), actor: 'Admin', objectType: labels[kind], objectName: name, activity, field, oldValue, newValue });
}

function filtered(state: State, kind: Kind, query: URLSearchParams) {
  const search = (query.get('search') ?? '').toLowerCase(), status = query.get('status');
  const campaignIds = (query.get('campaignIds') ?? '').split(',').filter(Boolean);
  const adSetIds = (query.get('adSetIds') ?? '').split(',').filter(Boolean);
  return state[kind].filter((row) => (!search || `${row.name} ${row.id}`.toLowerCase().includes(search)) && (!status || row.status === status)
    && (kind === 'campaigns' || !campaignIds.length || campaignIds.includes(row.campaignId))
    && (kind !== 'ads' || !adSetIds.length || adSetIds.includes(row.adSetId)));
}

function periodStats(state: State, query: URLSearchParams) {
  const from = query.get('from'), to = query.get('to');
  return state.stats.filter((row) => (!from || row.date >= from) && (!to || row.date <= to));
}

function json(data: unknown, status = 200) { return Response.json(data, { status }); }
function error(message: string, status = 400) { return json({ error: message }, status); }

async function handle(request: Request, state: State): Promise<Response> {
  const url = new URL(request.url), query = url.searchParams, parts = url.pathname.split('/').filter(Boolean);
  const method = request.method, resource = parts[1], itemId = parts[2];
  const body: Row = method !== 'GET' && method !== 'DELETE' && resource !== 'upload' ? translate(await request.json(), state, false) : {};
  if (resource === 'account') {
    if (method === 'PUT') state.account = { ...defaultAccount, ...body };
    return json(state.account);
  }
  if (resource === 'upload' && method === 'POST') {
    const blob = await request.blob();
    if (!mediaTypes.includes(blob.type) || !blob.size || blob.size > 100 * 1024 * 1024) return error('Unsupported file');
    const path = `/uploads/${id()}`;
    state.uploads[path] = blob;
    return json({ url: translate(path, state, true) }, 201);
  }
  if (resource === 'history' && method === 'GET') {
    const search = (query.get('search') ?? '').toLowerCase(), type = query.get('type');
    return json(state.history.filter((row) => (!type || row.objectType === type) && (!search || `${row.objectName} ${row.actor} ${row.activity}`.toLowerCase().includes(search))));
  }
  if (resource === 'tree' && method === 'GET') {
    const campaign = state.campaigns.find((row) => row.id === itemId);
    return campaign ? json(translate({ campaign, adsets: state.adsets.filter((row) => row.campaignId === itemId), ads: state.ads.filter((row) => row.campaignId === itemId) }, state, true)) : error('Not found', 404);
  }
  if (resource === 'stats' && itemId === 'daily' && method === 'GET') {
    const kind = query.get('level') as Kind;
    if (!kinds.includes(kind)) return error('Invalid level');
    const only = (query.get('ids') ?? '').split(',').filter(Boolean);
    const selected = filtered(state, kind, query).filter((row) => !only.length || only.includes(row.id)).map((row) => row.id);
    const stats = periodStats(state, query).filter((row) => selected.includes(row[fields[kind]]));
    const allDates = dates(query.get('from') ?? '', query.get('to') ?? '');
    const days = allDates.length ? allDates : [...new Set(stats.map((row) => row.date as string))].sort();
    return json(days.map((date) => ({ date, ...metrics(stats.filter((row) => row.date === date)) })));
  }
  if (resource === 'stats' && method === 'PUT') {
    const kind = body.level as Kind, days = dates(body.from, body.to);
    if (!kinds.includes(kind) || !days.length) return error('Invalid period');
    const current = state[kind].find((row) => row.id === body.id);
    if (!current) return error('Not found', 404);
    const ads = state.ads.filter((row) => kind === 'ads' ? row.id === current.id : row[fields[kind]] === current.id);
    if (!ads.length) return error('Add at least one ad first: statistics are stored on ads');
    const given = statKeys.filter((key) => body.values?.[key] !== undefined && body.values[key] !== '');
    if (!given.length) return error('No values');
    const cells = ads.flatMap((ad) => days.map((date) => ({ ad, date })));
    cells.forEach(({ ad, date }, index) => {
      let row = state.stats.find((stat) => stat.adId === ad.id && stat.date === date);
      if (!row) { row = { adId: ad.id, adSetId: ad.adSetId, campaignId: ad.campaignId, date }; state.stats.push(row); }
      for (const key of given) {
        const scale = key === 'spend' ? 100 : 1;
        const total = Math.round(Math.max(0, Number(body.values[key]) || 0) * scale);
        row[key] = (Math.floor(total / cells.length) + (index < total % cells.length ? 1 : 0)) / scale;
      }
    });
    history(state, kind, current.name, `${labels[kind]} statistics updated`, `${body.from} – ${body.to}`);
    return json({ ok: true });
  }
  if (resource === 'creatives') {
    if (method === 'GET' && !itemId) return json(translate(state.creatives.map((creative): Row => ({ ...creative, adCount: state.ads.filter((ad) => ad.creativeId === creative.id).length })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), state, true));
    if (method === 'POST' && itemId === 'create-campaign') {
      const creativeIds: string[] = Array.isArray(body.creativeIds) ? [...new Set<string>(body.creativeIds)] : [];
      const creatives = creativeIds.map((creativeId) => state.creatives.find((creative) => creative.id === creativeId));
      if (!String(body.name ?? '').trim() || !['Awareness', 'Traffic', 'Engagement', 'Leads', 'App promotion', 'Sales'].includes(body.objective) || !creativeIds.length || creativeIds.length > 20) return error('Invalid campaign details');
      if (creatives.some((creative) => !creative)) return error('One or more creatives were not found', 404);
      const campaignId = `c${id()}`, adSetId = `${campaignId}-s1`, name = body.name.trim();
      state.campaigns.push({ id: campaignId, name, status: 'PAUSED', objective: body.objective, budget: 20, budgetType: 'Daily', createdAt: new Date().toISOString() });
      state.adsets.push({ id: adSetId, campaignId, campaignName: name, name: `${name} - Ad set`, status: 'PAUSED', budget: 10, budgetType: 'Daily', audience: 'Broad 18-45', schedule: 'Ongoing' });
      const ads = creatives.map((creative, index) => ({ id: `${adSetId}-a${index + 1}`, campaignId, campaignName: name, adSetId, adSetName: `${name} - Ad set`, name: `${creative!.name} - Ad`, status: 'PAUSED', format: creative!.mediaType.startsWith('video/') ? 'Video' : 'Single image', imageUrl: creative!.mediaUrl, creativeId: creative!.id }));
      state.ads.push(...ads); history(state, 'campaigns', name, 'Campaign created from creative');
      return json({ campaignId, adSetId, adIds: ads.map((ad) => ad.id) }, 201);
    }
    if (method === 'POST' && !itemId) {
      if (!String(body.name ?? '').trim() || !state.uploads[body.mediaUrl] || !mediaTypes.includes(body.mediaType)) return error('Invalid creative');
      const now = new Date().toISOString(), creative = { id: id(), name: body.name.trim().slice(0, 120), mediaUrl: body.mediaUrl, mediaType: body.mediaType, createdAt: now, updatedAt: now };
      state.creatives.push(creative); return json(translate({ ...creative, adCount: 0 }, state, true), 201);
    }
    const creative = state.creatives.find((row) => row.id === itemId);
    if (!creative) return error('Creative not found', 404);
    if (method === 'PATCH') {
      if (body.name !== undefined && !String(body.name).trim()) return error('Creative name is required');
      if (body.mediaUrl !== undefined && (!state.uploads[body.mediaUrl] || !mediaTypes.includes(body.mediaType))) return error('Invalid media');
      if (body.name !== undefined) creative.name = String(body.name).trim().slice(0, 120);
      if (body.mediaUrl !== undefined) {
        creative.mediaUrl = body.mediaUrl; creative.mediaType = body.mediaType;
        state.ads.filter((ad) => ad.creativeId === itemId).forEach((ad) => { ad.imageUrl = body.mediaUrl; ad.format = body.mediaType.startsWith('video/') ? 'Video' : 'Single image'; });
      }
      creative.updatedAt = new Date().toISOString(); return json(translate(creative, state, true));
    }
    if (method === 'DELETE') {
      if (state.ads.some((ad) => ad.creativeId === itemId)) return error('This creative is used by ads. Remove it from those ads before deleting it.', 409);
      state.creatives = state.creatives.filter((row) => row.id !== itemId); return new Response(null, { status: 204 });
    }
  }
  if (kinds.includes(resource as Kind)) {
    const kind = resource as Kind, rows = state[kind], current = rows.find((row) => row.id === itemId);
    if (method === 'GET' && itemId) return current ? json(translate(current, state, true)) : error('Not found', 404);
    if (method === 'GET') {
      const stats = periodStats(state, query);
      const result = filtered(state, kind, query).map((row): Row => ({ ...row, ...metrics(stats.filter((stat) => stat[fields[kind]] === row.id)) }));
      if (kind === 'campaigns') result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return json(translate(query.get('delivery') === '1' ? result.filter((row) => row.spent > 0) : result, state, true));
    }
    if (method === 'POST' && !itemId) {
      if (!String(body.name ?? '').trim()) return error('Name is required');
      if (kind === 'ads' && body.creativeId && !state.creatives.some((row) => row.id === body.creativeId)) return error('Creative not found');
      let row: Row = { status: 'PAUSED', ...body, id: id(), name: body.name.trim() };
      if (kind === 'campaigns') row = { objective: 'Sales', budget: 20, budgetType: 'Daily', createdAt: new Date().toISOString(), ...row };
      if (kind === 'adsets') {
        const parent = state.campaigns.find((entry) => entry.id === body.campaignId);
        if (!parent) return error('Campaign not found');
        row = { budget: 10, budgetType: 'Daily', audience: 'Broad 18-45', schedule: 'Ongoing', ...row, id: `${parent.id}-s${row.id}`, campaignId: parent.id, campaignName: parent.name };
      }
      if (kind === 'ads') {
        const parent = state.adsets.find((entry) => entry.id === body.adSetId);
        if (!parent) return error('Ad set not found');
        row = { format: 'Single image', ...row, id: `${parent.id}-a${row.id}`, adSetId: parent.id, adSetName: parent.name, campaignId: parent.campaignId, campaignName: parent.campaignName };
      }
      rows.push(row); history(state, kind, row.name, `${labels[kind]} created`); return json(translate(row, state, true), 201);
    }
    if (!current) return error('Not found', 404);
    if (method === 'PATCH') {
      if (kind === 'ads' && body.creativeId && !state.creatives.some((row) => row.id === body.creativeId)) return error('Creative not found');
      if (kind === 'ads' && body.imageUrl !== undefined && body.imageUrl !== current.imageUrl && body.creativeId === undefined) body.creativeId = '';
      const old = { ...current };
      Object.assign(current, body, { id: current.id, ...(body.settings ? { settings: { ...current.settings, ...body.settings } } : {}) });
      if (body.name && body.name !== old.name) {
        if (kind === 'campaigns') { state.adsets.filter((row) => row.campaignId === itemId).forEach((row) => { row.campaignName = body.name; }); state.ads.filter((row) => row.campaignId === itemId).forEach((row) => { row.campaignName = body.name; }); }
        if (kind === 'adsets') state.ads.filter((row) => row.adSetId === itemId).forEach((row) => { row.adSetName = body.name; });
      }
      for (const key of Object.keys(body)) if (JSON.stringify(old[key]) !== JSON.stringify(current[key])) history(state, kind, current.name, `${labels[kind]} ${key} updated`, key, String(old[key] ?? ''), String(current[key] ?? ''));
      return json(translate(current, state, true));
    }
    if (method === 'DELETE') {
      const removed = state.ads.filter((ad) => kind === 'ads' ? ad.id === itemId : ad[fields[kind]] === itemId).map((ad) => ad.id);
      state.stats = state.stats.filter((row) => !removed.includes(row.adId));
      if (kind === 'campaigns') { state.adsets = state.adsets.filter((row) => row.campaignId !== itemId); state.ads = state.ads.filter((row) => row.campaignId !== itemId); }
      if (kind === 'adsets') state.ads = state.ads.filter((row) => row.adSetId !== itemId);
      state[kind] = state[kind].filter((row) => row.id !== itemId);
      history(state, kind, current.name, `${labels[kind]} deleted`); return new Response(null, { status: 204 });
    }
  }
  return error('Not found', 404);
}

export function installDemoApi() {
  const originalFetch = window.fetch.bind(window);
  let queue: Promise<unknown> = Promise.resolve();
  window.fetch = (input, init) => {
    const request = new Request(input, init), url = new URL(request.url);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return originalFetch(request);
    const run = async () => {
      try {
        const state = await loadState();
        const response = await handle(request, state);
        if (request.method !== 'GET' && response.ok) await saveState(state);
        return response;
      } catch (exception) {
        console.error('Demo storage error:', exception);
        return error('Unable to access browser storage. Check browser permissions and available space.', 500);
      }
    };
    const operation = queue.then(async () => navigator.locks ? await navigator.locks.request('ads-emulator-demo', run) : await run());
    queue = operation.catch(() => undefined);
    return operation;
  };
}