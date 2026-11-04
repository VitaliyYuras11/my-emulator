export type Status = 'ACTIVE' | 'PAUSED' | 'ARCHIVED' | 'IN_REVIEW' | 'REJECTED';

export interface Metrics {
  impressions: number;
  clicks: number;
  cpc: number;
  reach: number;
  frequency: number;
  ctr: number;
  cpm: number;
  leads: number;
  cpl: number;
  registrations: number;
  cpReg: number;
  results: number;
  cpr: number;
  spent: number;
}

export type Settings = Record<string, string | number | boolean | string[]>;

export interface Account {
  name: string;
  accountId: string;
  currency: string;
  symbol: string;
  business: string;
}

export interface Campaign extends Metrics {
  settings?: Settings;
  id: string;
  name: string;
  status: Status;
  objective: string;
  budget: number;
  budgetType: 'Daily' | 'Lifetime';
  createdAt: string;
}

export interface AdSet extends Metrics {
  settings?: Settings;
  id: string;
  campaignId: string;
  campaignName: string;
  name: string;
  status: Status;
  budget: number;
  budgetType: 'Daily' | 'Lifetime';
  audience: string;
  schedule: string;
}

export interface Ad extends Metrics {
  settings?: Settings;
  id: string;
  adSetId: string;
  adSetName: string;
  campaignId: string;
  campaignName: string;
  name: string;
  status: Status;
  format: string;
  imageUrl?: string;
  creativeId?: string;
}

export interface DailyPoint extends Metrics {
  date: string;
}

export interface StatValues {
  spend: number;
  impressions: number;
  clicks: number;
  reach: number;
  leads: number;
  registrations: number;
  results: number;
}

export interface HistoryItem {
  id: string;
  date: string;
  actor: string;
  activity: string;
  field: string;
  oldValue: string;
  newValue: string;
  objectType: 'Campaign' | 'Ad set' | 'Ad' | 'Account';
  objectName: string;
}
