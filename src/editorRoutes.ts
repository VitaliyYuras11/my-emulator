export type EditorLevel = 'campaigns' | 'adsets' | 'ads';

export interface EditorSelection {
  campaignId?: string;
  adSetId?: string;
  adId?: string;
}

export function editorLevelFromPath(pathname: string): EditorLevel | null {
  const match = /^\/manage\/(campaigns|adsets|ads)\/edit(?:\/|$)/.exec(pathname);
  return match ? match[1] as EditorLevel : null;
}

const selectionKey: Record<EditorLevel, string> = {
  campaigns: 'selected_campaign_ids',
  adsets: 'selected_adset_ids',
  ads: 'selected_ad_ids',
};

const columns = 'name,delivery,recommendations_guidance,attribution_setting,results,cost_per_result,budget,spend,impressions,reach';

export function editorPath(level: EditorLevel, id: string, accountId: string, selection: EditorSelection = {}): string {
  const selected: EditorSelection = { ...selection };
  if (level === 'campaigns') selected.campaignId = id;
  if (level === 'adsets') selected.adSetId = id;
  if (level === 'ads') selected.adId = id;

  const params = new URLSearchParams({
    act: accountId,
    attribution_windows: 'default',
    columns,
    current_step: '1',
    nav_source: 'fb4b',
    package_config_id: '339813201880042',
  });
  if (selected.adId) params.set('selected_ad_ids', selected.adId);
  if (selected.adSetId) params.set('selected_adset_ids', selected.adSetId);
  if (selected.campaignId) params.set('selected_campaign_ids', selected.campaignId);
  params.set('treenav', 'true');

  return `/manage/${level}/edit/standalone?${params.toString()}`;
}

export function editorIdFromSearch(level: EditorLevel, search: string): string {
  const value = new URLSearchParams(search).get(selectionKey[level]);
  return value?.split(',')[0]?.trim() ?? '';
}
