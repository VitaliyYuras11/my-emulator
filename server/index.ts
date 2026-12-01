import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { MongoClient, type Collection } from 'mongodb';
import type { Ad, AdSet, Campaign, HistoryItem, Metrics, StatValues, Status } from '../shared/types';

let seed = 42;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
const statuses: Status[] = ['ACTIVE', 'ACTIVE', 'ACTIVE', 'PAUSED', 'IN_REVIEW', 'REJECTED', 'ARCHIVED'];

const metrics = (): Metrics => {
  const spent = +(50 + rnd() * 1500).toFixed(2);
  const leads = Math.floor(rnd() * 160);
  const registrations = Math.floor(leads * rnd() * 0.5);
  const results = Math.floor(registrations * rnd() * 0.4);
  const reach = Math.floor(1000 + rnd() * 300000);
  const cpm = +(5 + rnd() * 15).toFixed(2);
  const ctr = +(0.5 + rnd() * 3).toFixed(2);
  const impressions = Math.round((spent / cpm) * 1000);
  const clicks = Math.round((impressions * ctr) / 100);
  return {
    impressions,
    clicks,
    cpc: clicks ? +(spent / clicks).toFixed(2) : 0,
    reach,
    frequency: +(1 + rnd() * 2.5).toFixed(2),
    ctr,
    cpm,
    leads,
    cpl: leads ? +(spent / leads).toFixed(2) : 0,
    registrations,
    cpReg: registrations ? +(spent / registrations).toFixed(2) : 0,
    results,
    cpr: results ? +(spent / results).toFixed(2) : 0,
    spent,
  };
};

const objectives = ['Sales', 'Leads', 'Traffic', 'Engagement', 'Awareness', 'App promotion'];
const audiences = ['Lookalike 1% UA', 'Retargeting 30d', 'Interests: Fitness', 'Broad 18-45', 'Custom list: Customers'];
const formats = ['Single image', 'Video', 'Carousel', 'Collection'];
const actors = ['Олена Коваль', 'Андрій Мельник', 'Марія Шевченко', 'Facebook System'];

const campaigns: Campaign[] = Array.from({ length: 24 }, (_, i) => {
  const objective = pick(objectives);
  return {
    id: `12010${1000 + i}`,
    name: `${objective} — Campaign ${i + 1}`,
    status: pick(statuses),
    objective,
    budget: pick([10, 20, 50, 100, 500]),
    budgetType: pick(['Daily', 'Lifetime'] as const),
    createdAt: new Date(Date.now() - rnd() * 90 * 864e5).toISOString(),
    ...metrics(),
  };
});

const adSets: AdSet[] = campaigns.flatMap((c, ci) =>
  Array.from({ length: 1 + (ci % 3) }, (_, j) => {
    const audience = pick(audiences);
    return {
      id: `${c.id}-s${j + 1}`,
      campaignId: c.id,
      campaignName: c.name,
      name: `Ad set ${j + 1} · ${audience}`,
      status: pick(statuses),
      budget: pick([5, 10, 25, 50]),
      budgetType: 'Daily' as const,
      audience,
      schedule: 'Ongoing',
      ...metrics(),
    };
  }),
);

const ads: Ad[] = adSets.flatMap((s) =>
  Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, k) => ({
    id: `${s.id}-a${k + 1}`,
    adSetId: s.id,
    adSetName: s.name,
    campaignId: s.campaignId,
    campaignName: s.campaignName,
    name: ['slots pl', 'catch pl', 'spin pl'][Math.floor(rnd() * 3)] + (k % 2 ? ' - Copy' : ''),
    status: pick(statuses),
    format: pick(formats),
    ...metrics(),
  })),
);

const kinds = [
  ['Campaign', 'Status', 'Paused', 'Active', 'Campaign status updated'],
  ['Campaign', 'Daily budget', '$20.00', '$50.00', 'Budget updated'],
  ['Ad set', 'Audience', 'Broad 18-45', 'Lookalike 1% UA', 'Targeting updated'],
  ['Ad', 'Creative', 'Image v1', 'Image v2', 'Ad creative edited'],
  ['Ad', 'Status', 'In review', 'Active', 'Ad approved'],
  ['Account', 'Spending limit', '$1,000', '$2,500', 'Account spending limit changed'],
] as const;

const history: HistoryItem[] = Array.from({ length: 80 }, (_, i) => {
  const c = pick(campaigns);
  const k = pick(kinds);
  return {
    id: `h${i}`,
    date: new Date(Date.now() - i * 3.5 * 36e5 - rnd() * 36e5).toISOString(),
    actor: pick(actors),
    objectType: k[0],
    field: k[1],
    oldValue: k[2],
    newValue: k[3],
    activity: k[4],
    objectName: k[0] === 'Account' ? 'Ad account 4021' : c.name,
  };
});

const MONGO_URL = process.env.MONGO_URL ?? 'mongodb://127.0.0.1:27017';
const client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 5000 });
const db = client.db(process.env.MONGO_DB ?? 'ads_manager');
const col = {
  campaigns: db.collection<Campaign>('campaigns'),
  adsets: db.collection<AdSet>('adsets'),
  ads: db.collection<Ad>('ads'),
  creatives: db.collection<CreativeDoc>('creatives'),
  history: db.collection<HistoryItem>('history'),
  stats: db.collection<StatDoc>('stats'),
};
interface CreativeDoc {
  id: string;
  name: string;
  mediaUrl: string;
  mediaType: string;
  createdAt: string;
  updatedAt: string;
}
interface StatDoc extends StatValues {
  adId: string;
  adSetId: string;
  campaignId: string;
  date: string;
}
type Kind = 'campaigns' | 'adsets' | 'ads';
const kindInfo: Record<Kind, { label: HistoryItem['objectType'] }> = {
  campaigns: { label: 'Campaign' },
  adsets: { label: 'Ad set' },
  ads: { label: 'Ad' },
};
const noId = { projection: { _id: 0 } } as const;
const actor = 'Admin';

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const money2 = (v: number) => +v.toFixed(2);

const statKeys = ['spend', 'impressions', 'clicks', 'reach', 'leads', 'registrations', 'results'] as const;
const intKeys = new Set<string>(['impressions', 'clicks', 'reach', 'leads', 'registrations', 'results']);
const levelField: Record<Kind, 'campaignId' | 'adSetId' | 'adId'> = { campaigns: 'campaignId', adsets: 'adSetId', ads: 'adId' };

// all derived ratios come from the summed raw counters so every table/chart agrees
function toMetrics(s: Partial<StatValues>): Metrics {
  const spend = s.spend ?? 0, impressions = s.impressions ?? 0, clicks = s.clicks ?? 0, reach = s.reach ?? 0;
  const leads = s.leads ?? 0, registrations = s.registrations ?? 0, results = s.results ?? 0;
  const per = (n: number) => (n ? money2(spend / n) : 0);
  return {
    impressions, clicks, reach, leads, registrations, results,
    spent: money2(spend),
    ctr: impressions ? +((clicks / impressions) * 100).toFixed(2) : 0,
    cpm: impressions ? money2((spend / impressions) * 1000) : 0,
    cpc: per(clicks),
    frequency: reach ? +(impressions / reach).toFixed(2) : 0,
    cpl: per(leads), cpReg: per(registrations), cpr: per(results),
  };
}
const groupSums = Object.fromEntries(statKeys.map((k) => [k, { $sum: `$${k}` }]));

const validDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const dateMatch = (from: unknown, to: unknown) => {
  const d: Record<string, string> = {};
  if (validDate(from)) d.$gte = from;
  if (validDate(to)) d.$lte = to;
  return Object.keys(d).length ? { date: d } : {};
};
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
};

const allStatuses: Status[] = ['ACTIVE', 'PAUSED', 'ARCHIVED', 'IN_REVIEW', 'REJECTED'];

async function logChange(kind: Kind, name: string, activity: string, field = '', oldValue = '', newValue = '') {
  await col.history.insertOne({
    id: `h${Date.now()}${Math.floor(Math.random() * 1000)}`,
    date: new Date().toISOString(),
    actor,
    objectType: kindInfo[kind].label,
    objectName: name,
    activity,
    field,
    oldValue,
    newValue,
  });
}

const jitter = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return 0.6 + (((h >>> 0) % 1000) / 1000) * 0.8;
};

// splits total across weights so the parts sum to the total exactly (largest remainder)
function distribute(total: number, weights: number[], decimals: 0 | 2): number[] {
  if (!weights.length) return [];
  const f = decimals ? 100 : 1;
  const units = Math.round(Math.max(0, total) * f);
  const sum = weights.reduce((a, b) => a + b, 0);
  const w = sum > 0 ? weights : weights.map(() => 1);
  const ws = sum > 0 ? sum : w.length;
  const raw = w.map((x) => (units * x) / ws);
  const out = raw.map(Math.floor);
  let left = units - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
  return out.map((x) => x / f);
}

interface AdRef { id: string; adSetId: string; campaignId: string }

async function writeStats(targets: AdRef[], dates: string[], values: Partial<StatValues>, adWeights: number[]) {
  const given = statKeys.filter((k) => values[k] !== undefined);
  const cells = targets.flatMap((a, ai) => dates.map((d) => ({ a, d, ai })));
  const parts = Object.fromEntries(
    given.map((k) => [k, distribute(values[k]!, cells.map((c) => adWeights[c.ai] * jitter(`${c.a.id}${c.d}${k}`)), intKeys.has(k) ? 0 : 2)]),
  );
  const zeros = Object.fromEntries(statKeys.filter((k) => !given.includes(k)).map((k) => [k, 0]));
  await col.stats.bulkWrite(
    cells.map((c, i) => ({
      updateOne: {
        filter: { adId: c.a.id, date: c.d },
        update: {
          $set: { adSetId: c.a.adSetId, campaignId: c.a.campaignId, ...Object.fromEntries(given.map((k) => [k, parts[k][i]])) },
          ...(Object.keys(zeros).length ? { $setOnInsert: zeros } : {}),
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

const legacyKeys = ['impressions', 'clicks', 'cpc', 'reach', 'frequency', 'ctr', 'cpm', 'leads', 'cpl', 'registrations', 'cpReg', 'results', 'cpr', 'spent'];

// first run (or DB from before daily stats existed): spread each ad's old totals over the last 30 days
async function seedStats() {
  if (await col.stats.estimatedDocumentCount()) return;
  const legacy = await col.ads.find({}, { projection: { _id: 0 } }).toArray() as any[];
  const end = new Date();
  const dates = daysBetween(ymd(new Date(end.getTime() - 29 * 864e5)), ymd(end));
  for (const a of legacy) {
    if (a.spent === undefined) continue;
    const impressions = a.impressions ?? Math.round((a.spent / (a.cpm || 10)) * 1000);
    const clicks = a.clicks ?? Math.round((impressions * (a.ctr ?? 1)) / 100);
    await writeStats(
      [a],
      dates,
      { spend: a.spent, impressions, clicks, reach: Math.round(impressions / (a.frequency || 1.5)), leads: a.leads ?? 0, registrations: a.registrations ?? 0, results: a.results ?? 0 },
      [1],
    );
  }
  const unset = Object.fromEntries(legacyKeys.map((k) => [k, '']));
  for (const k of ['campaigns', 'adsets', 'ads'] as Kind[]) await coll(k).updateMany({}, { $unset: unset });
  console.log('Daily statistics seeded');
}

async function seedIfEmpty() {
  // demo seeding disabled: the database starts empty
  await col.stats.createIndex({ adId: 1, date: 1 }, { unique: true });
  await col.stats.createIndex({ campaignId: 1, date: 1 });
  await col.stats.createIndex({ adSetId: 1, date: 1 });
  await col.creatives.createIndex({ id: 1 }, { unique: true });
}

const app = express();
app.use(cors());
app.use(express.json());

const uploadDir = path.resolve('uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir, { maxAge: '7d' }));
const imageExt: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
};

const ids = (v: unknown) => String(v ?? '').split(',').filter(Boolean);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wrap =
  (fn: (req: express.Request, res: express.Response) => Promise<unknown>): express.RequestHandler =>
  (req, res) => fn(req, res).catch((e) => { console.error(e); res.status(500).json({ error: 'Server error' }); });

app.post('/api/upload', express.raw({ type: Object.keys(imageExt), limit: '100mb' }), wrap(async (req, res) => {
  const ext = imageExt[String(req.headers['content-type']).split(';')[0]];
  if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) return void res.status(400).json({ error: 'Unsupported file' });
  const file = `${Date.now()}-${Math.floor(Math.random() * 1e6)}.${ext}`;
  await fs.promises.writeFile(path.join(uploadDir, file), req.body);
  res.status(201).json({ url: `/uploads/${file}` });
}));

const baseFilter = (req: express.Request) => {
  const f: Record<string, any> = {};
  const search = String(req.query.search ?? '');
  const status = String(req.query.status ?? '');
  if (search) {
    const r = { $regex: esc(search), $options: 'i' };
    f.$or = [{ name: r }, { id: r }];
  }
  if (status) f.status = status;
  return f;
};

const accountDoc = db.collection<any>('account');
const defaultAccount = { name: 'GoldTraffic 03 - 136', accountId: '1150328374', currency: 'USD', symbol: '$', business: 'My Business' };
const getAccount = async () => {
  const { _id, ...rest } = ((await accountDoc.findOne({ _id: 'main' })) ?? {}) as Record<string, any>;
  return { ...defaultAccount, ...rest };
};
app.get('/api/account', wrap(async (_req, res) => res.json(await getAccount())));
app.put('/api/account', wrap(async (req, res) => {
  const b = req.body ?? {};
  const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
  const next = {
    name: str(b.name, 80) || defaultAccount.name,
    accountId: str(b.accountId, 30).replace(/[^\d]/g, '') || defaultAccount.accountId,
    currency: str(b.currency, 5).toUpperCase() || defaultAccount.currency,
    symbol: str(b.symbol, 5) || defaultAccount.symbol,
    business: str(b.business, 80) || defaultAccount.business,
  };
  await accountDoc.updateOne({ _id: 'main' }, { $set: next }, { upsert: true });
  res.json(next);
}));

// keeps only plain, bounded values so arbitrary documents can't be stored through `settings`
function cleanSettings(v: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 120)) {
    if (!/^[a-zA-Z]\w{0,39}$/.test(k)) continue;
    if (typeof val === 'string') out[k] = val.slice(0, 2000);
    else if (typeof val === 'number' && Number.isFinite(val)) out[k] = val;
    else if (typeof val === 'boolean') out[k] = val;
    else if (Array.isArray(val) && val.every((x) => typeof x === 'string')) out[k] = val.slice(0, 60).map((x) => x.slice(0, 200));
  }
  return out;
}

app.get('/api/history', wrap(async (req, res) => {
  const search = String(req.query.search ?? '');
  const type = String(req.query.type ?? '');
  const f: Record<string, unknown> = {};
  if (type) f.objectType = type;
  if (search) {
    const r = { $regex: esc(search), $options: 'i' };
    f.$or = [{ objectName: r }, { actor: r }, { activity: r }];
  }
  res.json(await col.history.find(f, noId).sort({ date: -1 }).toArray());
}));

const parseKind = (v: string): Kind | null => (v === 'campaigns' || v === 'adsets' || v === 'ads' ? v : null);
// loosely-typed view of any entity collection
const coll = (k: Kind) => col[k] as unknown as Collection<Record<string, any>>;

async function findEntities(kind: Kind, req: express.Request) {
  const f = baseFilter(req);
  const cid = ids(req.query.campaignIds);
  const sid = ids(req.query.adSetIds);
  if (kind !== 'campaigns' && cid.length) f.campaignId = { $in: cid };
  if (kind === 'ads' && sid.length) f.adSetId = { $in: sid };
  const cur = coll(kind).find(f, noId);
  return (kind === 'campaigns' ? cur.sort({ createdAt: -1 }) : cur).toArray();
}

// entity rows with metrics aggregated from daily stats for the requested period
async function withMetrics(kind: Kind, req: express.Request) {
  const rows = await findEntities(kind, req);
  const field = levelField[kind];
  const agg = await col.stats
    .aggregate([
      { $match: { ...dateMatch(req.query.from, req.query.to), [field]: { $in: rows.map((r) => r.id) } } },
      { $group: { _id: `$${field}`, ...groupSums } },
    ])
    .toArray();
  const sums = new Map(agg.map((s) => [s._id as string, s]));
  const out = rows.map((r) => ({ ...r, ...toMetrics(sums.get(r.id) ?? {}) }));
  return req.query.delivery === '1' ? out.filter((r) => r.spent > 0) : out;
}

app.get('/api/campaigns', wrap(async (req, res) => res.json(await withMetrics('campaigns', req))));
app.get('/api/adsets', wrap(async (req, res) => res.json(await withMetrics('adsets', req))));
app.get('/api/ads', wrap(async (req, res) => res.json(await withMetrics('ads', req))));

app.get('/api/stats/daily', wrap(async (req, res) => {
  const kind = parseKind(String(req.query.level));
  if (!kind) return void res.status(400).json({ error: 'Invalid level' });
  let rows = await findEntities(kind, req);
  const only = ids(req.query.ids);
  if (only.length) rows = rows.filter((r) => only.includes(r.id));
  const { from, to } = req.query;
  const agg = await col.stats
    .aggregate([
      { $match: { ...dateMatch(from, to), [levelField[kind]]: { $in: rows.map((r) => r.id) } } },
      { $group: { _id: '$date', ...groupSums } },
      { $sort: { _id: 1 } },
    ])
    .toArray();
  const byDate = new Map(agg.map((a) => [a._id as string, a]));
  const bounded = validDate(from) && validDate(to) && from <= to && daysBetween(from, to).length <= 732;
  const dates = bounded ? daysBetween(from as string, to as string) : agg.map((a) => a._id as string);
  res.json(dates.map((d) => ({ date: d, ...toMetrics(byDate.get(d) ?? {}) })));
}));

// sets exact totals for a period; they are spread over the days (and over child ads) so all levels stay consistent
app.put('/api/stats', wrap(async (req, res) => {
  const { level, id, from, to, values } = req.body ?? {};
  const kind = parseKind(String(level));
  if (!kind || !validDate(from) || !validDate(to) || from > to) return void res.status(400).json({ error: 'Invalid period' });
  const dates = daysBetween(from, to);
  if (dates.length > 732) return void res.status(400).json({ error: 'Period is too long' });
  const cur = await coll(kind).findOne({ id: String(id) }, noId);
  if (!cur) return void res.status(404).json({ error: 'Not found' });
  const targets = (await col.ads
    .find({ [kind === 'ads' ? 'id' : levelField[kind]]: cur.id }, { projection: { _id: 0, id: 1, adSetId: 1, campaignId: 1 } })
    .toArray()) as AdRef[];
  if (!targets.length) return void res.status(400).json({ error: 'Add at least one ad first: statistics are stored on ads' });
  const v: Partial<StatValues> = {};
  for (const k of statKeys) if (values?.[k] !== undefined && values[k] !== '') v[k] = Math.max(0, num(values[k]));
  if (!Object.keys(v).length) return void res.status(400).json({ error: 'No values' });

  const before = await col.stats
    .aggregate([{ $match: { ...dateMatch(from, to), adId: { $in: targets.map((t) => t.id) } } }, { $group: { _id: '$adId', ...groupSums } }])
    .toArray();
  const bm = new Map(before.map((b) => [b._id as string, b]));
  const weights = targets.map((t) => bm.get(t.id)?.spend ?? 0);
  const oldTotal = toMetrics(before.reduce((a: any, b: any) => Object.fromEntries(statKeys.map((k) => [k, (a[k] ?? 0) + b[k]])), {}));
  await writeStats(targets, dates, v, weights.some((w) => w > 0) ? weights : weights.map(() => 1));

  const label = { spend: 'spent', impressions: 'impressions', clicks: 'clicks', reach: 'reach', leads: 'leads', registrations: 'registrations', results: 'results' } as const;
  const old = (k: (typeof statKeys)[number]) => (k === 'spend' ? oldTotal.spent : oldTotal[k]);
  const given = statKeys.filter((k) => v[k] !== undefined);
  await logChange(kind, cur.name, `${kindInfo[kind].label} statistics updated`, `${from} – ${to}`,
    given.map((k) => `${label[k]} ${old(k)}`).join(', '), given.map((k) => `${label[k]} ${v[k]}`).join(', '));
  res.json({ ok: true });
}));

function pickFields(kind: Kind, b: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  if (typeof b.name === 'string' && b.name.trim()) out.name = b.name.trim();
  if (allStatuses.includes(b.status as Status)) out.status = b.status;
  if (kind !== 'ads') {
    if (b.budget !== undefined && b.budget !== '') out.budget = Math.max(0, num(b.budget));
    if (b.budgetType === 'Daily' || b.budgetType === 'Lifetime') out.budgetType = b.budgetType;
  }
  if (kind === 'campaigns' && typeof b.objective === 'string') out.objective = b.objective;
  if (kind === 'adsets' && typeof b.audience === 'string') out.audience = b.audience;
  if (kind === 'ads' && typeof b.format === 'string') out.format = b.format;
  if (kind === 'ads' && typeof b.imageUrl === 'string' && (b.imageUrl === '' || /^\/uploads\/[\w.-]+$/.test(b.imageUrl))) out.imageUrl = b.imageUrl;
  if (kind === 'ads' && typeof b.creativeId === 'string' && (b.creativeId === '' || /^[\w-]{1,80}$/.test(b.creativeId))) out.creativeId = b.creativeId;
  if (kind === 'ads' && b.published === true) out.published = true;
  if (b.settings !== undefined) out.settings = cleanSettings(b.settings);
  return out;
}

app.get('/api/creatives', wrap(async (_req, res) => {
  const [creatives, counts] = await Promise.all([
    col.creatives.find({}, noId).sort({ updatedAt: -1 }).toArray(),
    col.ads.aggregate<{ _id: string; count: number }>([
      { $match: { creativeId: { $type: 'string', $ne: '' } } },
      { $group: { _id: '$creativeId', count: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const usage = new Map(counts.map((row) => [row._id, row.count]));
  res.json(creatives.map((creative) => ({ ...creative, adCount: usage.get(creative.id) ?? 0 })));
}));

app.post('/api/creatives', wrap(async (req, res) => {
  const body = req.body ?? {};
  const name = String(body.name ?? '').trim().slice(0, 120);
  const mediaUrl = String(body.mediaUrl ?? '');
  const mediaType = String(body.mediaType ?? '');
  if (!name) return void res.status(400).json({ error: 'Creative name is required' });
  if (!/^\/uploads\/[\w.-]+$/.test(mediaUrl)) return void res.status(400).json({ error: 'A valid uploaded media file is required' });
  if (!Object.prototype.hasOwnProperty.call(imageExt, mediaType)) return void res.status(400).json({ error: 'Unsupported creative media type' });
  const now = new Date().toISOString();
  const creative: CreativeDoc = { id: `${Date.now()}${Math.floor(Math.random() * 1000)}`, name, mediaUrl, mediaType, createdAt: now, updatedAt: now };
  await col.creatives.insertOne(creative);
  res.status(201).json({ ...creative, adCount: 0 });
}));

app.patch('/api/creatives/:id', wrap(async (req, res) => {
  const creative = await col.creatives.findOne({ id: req.params.id }, noId);
  if (!creative) return void res.status(404).json({ error: 'Creative not found' });
  const body = req.body ?? {};
  const patch: Partial<CreativeDoc> = {};
  if (typeof body.name === 'string') {
    const name = body.name.trim().slice(0, 120);
    if (!name) return void res.status(400).json({ error: 'Creative name is required' });
    patch.name = name;
  }
  if (typeof body.mediaUrl === 'string') {
    if (!/^\/uploads\/[\w.-]+$/.test(body.mediaUrl)) return void res.status(400).json({ error: 'A valid uploaded media file is required' });
    if (typeof body.mediaType !== 'string' || !Object.prototype.hasOwnProperty.call(imageExt, body.mediaType)) return void res.status(400).json({ error: 'Unsupported creative media type' });
    patch.mediaUrl = body.mediaUrl;
    patch.mediaType = body.mediaType;
  }
  if (!Object.keys(patch).length) return void res.status(400).json({ error: 'No creative changes provided' });
  patch.updatedAt = new Date().toISOString();
  await col.creatives.updateOne({ id: creative.id }, { $set: patch });
  if (patch.mediaUrl) await col.ads.updateMany({ creativeId: creative.id }, { $set: { imageUrl: patch.mediaUrl, format: patch.mediaType?.startsWith('video/') ? 'Video' : 'Single image' } });
  res.json({ ...creative, ...patch });
}));

app.delete('/api/creatives/:id', wrap(async (req, res) => {
  const creative = await col.creatives.findOne({ id: req.params.id }, noId);
  if (!creative) return void res.status(404).json({ error: 'Creative not found' });
  const ad = await col.ads.findOne({ creativeId: creative.id }, { projection: { _id: 0, id: 1 } });
  if (ad) return void res.status(409).json({ error: 'This creative is used by ads. Remove it from those ads before deleting it.' });
  await col.creatives.deleteOne({ id: creative.id });
  res.status(204).end();
}));

app.post('/api/creatives/create-campaign', wrap(async (req, res) => {
  const body = req.body ?? {};
  const campaignName = String(body.name ?? '').trim().slice(0, 120);
  const objective = ['Awareness', 'Traffic', 'Engagement', 'Leads', 'App promotion', 'Sales'].includes(body.objective) ? body.objective : '';
  const creativeIds = Array.isArray(body.creativeIds) ? [...new Set(body.creativeIds.filter((value: unknown) => typeof value === 'string'))] as string[] : [];
  if (!campaignName) return void res.status(400).json({ error: 'Campaign name is required' });
  if (!objective) return void res.status(400).json({ error: 'A valid campaign objective is required' });
  if (!creativeIds.length || creativeIds.length > 20) return void res.status(400).json({ error: 'Choose between 1 and 20 creatives' });
  const creatives = await col.creatives.find({ id: { $in: creativeIds } }, noId).toArray();
  if (creatives.length !== creativeIds.length) return void res.status(404).json({ error: 'One or more creatives were not found' });

  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const campaignId = `c${suffix}`;
  const adSetId = `${campaignId}-s1`;
  const campaign: Campaign = {
    ...metrics(), id: campaignId, name: campaignName, status: 'PAUSED', objective, budget: 20, budgetType: 'Daily',
    createdAt: new Date().toISOString(),
  };
  const adSet: AdSet = {
    ...metrics(),
    id: adSetId, campaignId, campaignName, name: `${campaignName} - Ad set`, status: 'PAUSED',
    budget: 10, budgetType: 'Daily', audience: 'Broad 18-45', schedule: 'Ongoing',
  };
  const ads: Ad[] = creatives.map((creative, index) => ({
    ...metrics(),
    id: `${adSetId}-a${index + 1}`, campaignId, campaignName, adSetId, adSetName: adSet.name,
    name: `${creative.name} - Ad`, status: 'PAUSED',
    format: creative.mediaType.startsWith('video/') ? 'Video' : 'Single image',
    imageUrl: creative.mediaUrl, creativeId: creative.id,
  }));

  try {
    await col.campaigns.insertOne(campaign);
    await col.adsets.insertOne(adSet);
    await col.ads.insertMany(ads);
  } catch (error) {
    await col.ads.deleteMany({ id: { $in: ads.map((ad) => ad.id) } });
    await col.adsets.deleteOne({ id: adSetId });
    await col.campaigns.deleteOne({ id: campaignId });
    throw error;
  }
  await logChange('campaigns', campaign.name, 'Campaign created from creative');
  for (const ad of ads) await logChange('ads', ad.name, 'Ad created from saved creative');
  res.status(201).json({ campaignId, adSetId, adIds: ads.map((ad) => ad.id) });
}));

// campaign with all its ad sets and ads (names/status only) for the editor's left tree
app.get('/api/tree/:campaignId', wrap(async (req, res) => {
  const campaign = await col.campaigns.findOne({ id: req.params.campaignId }, { projection: { _id: 0, id: 1, name: 1, status: 1 } });
  if (!campaign) return void res.status(404).json({ error: 'Not found' });
  const p = { projection: { _id: 0, id: 1, name: 1, status: 1, campaignId: 1, adSetId: 1, imageUrl: 1 } };
  const adsets = await col.adsets.find({ campaignId: campaign.id }, p).toArray();
  const ads = await col.ads.find({ campaignId: campaign.id }, p).toArray();
  res.json({ campaign, adsets, ads });
}));

app.get('/api/:kind/:id', wrap(async (req, res) => {
  const kind = parseKind(req.params.kind);
  if (!kind) return void res.status(404).end();
  const cur = await coll(kind).findOne({ id: req.params.id }, noId);
  if (!cur) return void res.status(404).json({ error: 'Not found' });
  res.json(cur);
}));

app.post('/api/:kind', wrap(async (req, res) => {
  const kind = parseKind(req.params.kind);
  if (!kind) return void res.status(404).end();
  const b = req.body ?? {};
  const f = pickFields(kind, b);
  if (!f.name) return void res.status(400).json({ error: 'Name is required' });
  if (kind === 'ads' && typeof f.creativeId === 'string' && f.creativeId && !(await col.creatives.findOne({ id: f.creativeId }, { projection: { _id: 0, id: 1 } }))) {
    return void res.status(400).json({ error: 'Creative not found' });
  }
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  let doc: Record<string, any> = { status: 'PAUSED', ...f, id };
  if (kind === 'campaigns') {
    doc = { objective: 'Sales', budget: 20, budgetType: 'Daily', createdAt: new Date().toISOString(), ...doc };
  } else if (kind === 'adsets') {
    const parent = await col.campaigns.findOne({ id: String(b.campaignId) });
    if (!parent) return void res.status(400).json({ error: 'Campaign not found' });
    doc = { budget: 10, budgetType: 'Daily', audience: 'Broad 18-45', schedule: 'Ongoing', ...doc, id: `${parent.id}-s${id}`, campaignId: parent.id, campaignName: parent.name };
  } else {
    const parent = await col.adsets.findOne({ id: String(b.adSetId) });
    if (!parent) return void res.status(400).json({ error: 'Ad set not found' });
    doc = { format: 'Single image', ...doc, id: `${parent.id}-a${id}`, adSetId: parent.id, adSetName: parent.name, campaignId: parent.campaignId, campaignName: parent.campaignName };
  }
  await coll(kind).insertOne({ ...doc });
  await logChange(kind, doc.name, `${kindInfo[kind].label} created`);
  res.status(201).json(doc);
}));

app.patch('/api/:kind/:id', wrap(async (req, res) => {
  const kind = parseKind(req.params.kind);
  if (!kind) return void res.status(404).end();
  const c = coll(kind);
  const cur = await c.findOne({ id: req.params.id }, noId);
  if (!cur) return void res.status(404).json({ error: 'Not found' });
  const patch = pickFields(kind, req.body ?? {});
  if (kind === 'ads' && typeof patch.creativeId === 'string' && patch.creativeId && !(await col.creatives.findOne({ id: patch.creativeId }, { projection: { _id: 0, id: 1 } }))) {
    return void res.status(400).json({ error: 'Creative not found' });
  }
  if (kind === 'ads' && patch.imageUrl !== undefined && patch.imageUrl !== cur.imageUrl && patch.creativeId === undefined) patch.creativeId = '';
  const next = { ...cur, ...patch } as Record<string, any>;
  if (patch.settings) next.settings = { ...(cur.settings ?? {}), ...(patch.settings as object) };
  await c.updateOne({ id: req.params.id }, { $set: next });

  // keep denormalised names in sync
  if (patch.name && patch.name !== cur.name) {
    if (kind === 'campaigns') {
      await col.adsets.updateMany({ campaignId: cur.id }, { $set: { campaignName: next.name } });
      await col.ads.updateMany({ campaignId: cur.id }, { $set: { campaignName: next.name } });
    } else if (kind === 'adsets') {
      await col.ads.updateMany({ adSetId: cur.id }, { $set: { adSetName: next.name } });
    }
  }
  const label = kindInfo[kind].label;
  const changed = Object.keys(patch).filter((k) => k !== 'settings' && String(cur[k]) !== String(next[k]));
  for (const k of changed) {
    const activity = k === 'status' ? `${label} status updated` : k === 'name' ? `${label} renamed` : `${label} ${k} updated`;
    await logChange(kind, next.name, activity, k, String(cur[k] ?? ''), String(next[k]));
  }
  if (patch.settings) {
    const was = cur.settings ?? {};
    const keys = Object.keys(patch.settings as object).filter((k) => JSON.stringify(was[k] ?? '') !== JSON.stringify(next.settings[k] ?? ''));
    for (const k of keys.slice(0, 12)) {
      await logChange(kind, next.name, `${label} setting updated`, k, JSON.stringify(was[k] ?? ''), JSON.stringify(next.settings[k]));
    }
    if (keys.length > 12) await logChange(kind, next.name, `${label} settings updated`, `${keys.length - 12} more`);
  }
  res.json(next);
}));

app.delete('/api/:kind/:id', wrap(async (req, res) => {
  const kind = parseKind(req.params.kind);
  if (!kind) return void res.status(404).end();
  const cur = await coll(kind).findOne({ id: req.params.id }, noId);
  if (!cur) return void res.status(404).json({ error: 'Not found' });
  const id = req.params.id;
  const removed = kind === 'ads' ? [id] : (await col.ads.find({ [levelField[kind]]: id }, { projection: { id: 1 } }).toArray()).map((a) => a.id);
  await col.stats.deleteMany({ adId: { $in: removed } });
  if (kind === 'campaigns') {
    await col.ads.deleteMany({ campaignId: id });
    await col.adsets.deleteMany({ campaignId: id });
  } else if (kind === 'adsets') {
    await col.ads.deleteMany({ adSetId: id });
  }
  await coll(kind).deleteOne({ id });
  await logChange(kind, cur.name, `${kindInfo[kind].label} deleted`);
  res.status(204).end();
}));

const distDir = path.resolve('dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

client
  .connect()
  .then(seedIfEmpty)
  .then(() => app.listen(4000, () => console.log(`API on http://localhost:4000 (MongoDB: ${MONGO_URL})`)))
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
