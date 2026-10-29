import { useState } from 'react';
import Icon from './Icon';

const S = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function BrandIcon({ name }: { name: string }) {
  if (name.startsWith('Instagram')) {
    return <svg {...S}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r=".6" fill="currentColor" /></svg>;
  }
  if (name.startsWith('Messenger')) {
    return <svg {...S}><path d="M12 3C7 3 3 6.8 3 11.5c0 2.6 1.2 4.8 3.1 6.3V21l2.9-1.6c.9.2 1.9.4 3 .4 5 0 9-3.8 9-8.5S17 3 12 3z" /><path d="M7.5 13.5l3.3-3.5 2.4 2 3.3-3" /></svg>;
  }
  if (name.startsWith('WhatsApp')) {
    return <svg {...S}><path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3z" /><path d="M9 8.5c0 3 3.5 6.5 6.5 6.5l1-1.5-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z" /></svg>;
  }
  if (name.startsWith('Threads')) {
    return <svg {...S}><path d="M16.5 8.5C15.8 6.3 14.1 5 12 5c-3 0-5 2.3-5 7s2 7 5 7c2.6 0 4.5-1.5 4.5-3.6 0-2.300-2-3.400-4.500-3.400-1.600 0-2.700.7-2.700 1.800s1 1.700 2.200 1.700c2 0 3.200-1.600 3.200-4.200" /></svg>;
  }
  if (name === 'Audience Network') {
    return <svg {...S}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><circle cx="16.5" cy="16.5" r="3.5" /></svg>;
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-1.56 19.88v-7.02H7.9V12h2.54V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.86h-2.34v7.02A10 10 0 0 0 12 2z" />
    </svg>
  );
}

export function GroupIcon({ title }: { title: string }) {
  if (title.startsWith('Feeds')) return <svg {...S}><rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="M4 8.5h16M7.5 12.5h9M7.5 16h6" /></svg>;
  if (title.startsWith('Stories')) return <svg {...S}><rect x="4" y="3.5" width="16" height="17" rx="3" /><path d="M10.5 9l4 3-4 3z" /></svg>;
  if (title.startsWith('In-stream')) return <svg {...S}><path d="M8 5.5l11 6.5-11 6.5z" /></svg>;
  if (title.startsWith('Search')) return <svg {...S}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>;
  return <svg {...S}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>;
}

const Eye = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const Info = () => <span className="pc-i">i</span>;

export const placementGroups: { title: string; items: string[] }[] = [
  { title: 'Feeds', items: ['Facebook Feed', 'Facebook profile feed', 'Instagram feed', 'Instagram profile feed', 'Facebook Marketplace', 'Facebook right column', 'Instagram Explore home', 'Facebook Business Explore', 'Threads feed', 'Facebook Notifications'] },
  { title: 'Stories, Status, Reels', items: ['Instagram Stories', 'Facebook Stories', 'Messenger Stories', 'Instagram Reels', 'Facebook Reels', 'WhatsApp Status'] },
  { title: 'In-stream ads for reels', items: ['Facebook in-stream reels'] },
  { title: 'Search results', items: ['Facebook search results'] },
  { title: 'Apps and sites', items: ['Audience Network'] },
];
export const defaultPlacements = ['Facebook Feed', 'Facebook profile feed', 'Instagram feed', 'Instagram profile feed', 'Instagram Stories', 'Facebook Stories', 'Instagram Reels', 'Facebook Reels'];

// Messenger placements exist only when the Messenger platform is selected
export const visibleGroups = (platforms: string) =>
  placementGroups.map((g) => ({ ...g, items: g.items.filter((i) => platforms.includes('Messenger') || !i.startsWith('Messenger')) }));

interface Props {
  g: (k: string, d: string) => string;
  gb: (k: string, d: boolean) => boolean;
  ss: (k: string, v: string | boolean | string[]) => void;
  value: string[];
}

export default function PlacementsCard({ g, gb, ss, value }: Props) {
  const [notice, setNotice] = useState(true);
  const [rules, setRules] = useState(true);
  const [more, setMore] = useState(false);
  const [controls, setControls] = useState(true);
  const [brand, setBrand] = useState(false);
  const [openG, setOpenG] = useState<Record<string, boolean>>({ 'Stories, Status, Reels': true });

  const manual = !gb('advPlacements', false);
  const platforms = g('platforms', 'Facebook and Instagram');
  const groups = visibleGroups(platforms);
  const all = groups.flatMap((x) => x.items);
  const on = manual ? value.filter((v) => all.includes(v)) : all;
  const excluded = all.length - on.length;
  const toggle = (i: string) => ss('placements', value.includes(i) ? value.filter((x) => x !== i) : [...value, i]);
  const devices = g('devices', 'Mobile');

  return (
    <section className="ecard pc">
      <div className="ecard-h">
        <h3>Placements</h3>
        <span className={'ebadge' + (!manual ? ' on' : '')}>{manual ? 'Advantage+ off' : 'Advantage+ on'}</span>
      </div>
      <p className="pc-t">We'll automatically show ads in the places where people are likely to respond. <a className="lnk">About placements</a></p>

      {notice && (
        <div className="pc-note">
          <Icon name="info" size={18} />
          <div><b>Value rule creation is changing</b><br />You can now add rules closer to where you select your ad set's placements.</div>
          <button className="pc-x" aria-label="Close" onClick={() => setNotice(false)}>✕</button>
        </div>
      )}

      <div className="pc-blue">
        <button className="pc-bh" onClick={() => setRules(!rules)}>Placement value rules <Info /><span className={'pc-ch' + (rules ? ' up' : '')}><Icon name="caret" size={14} /></span></button>
        {rules && (
          <div className="pc-bb">
            <p>Prioritize the placements that matter most to your business by adjusting bids for them. <a className="lnk">About value rules</a></p>
            <button className="ghost">⊕ Create a rule set</button>
          </div>
        )}
      </div>

      <div className="pc-ac">
        <div className="pc-lb">Account controls <Info /></div>
        <div className="pc-sm">Excluded placements: {excluded ? excluded : 'None'}</div>
        <label className="echk pc-lim">
          <input type="checkbox" checked={gb('limitedSpend', false)} onChange={(e) => ss('limitedSpend', e.target.checked)} />
          <span>Allow limited spending to excluded placements<small>We'll aim to spend around 5% of your budget for each excluded placement when it's likely to improve performance. <a className="lnk">About limited spending on placements</a></small></span>
        </label>
        <button className="ghost" disabled={!gb('limitedSpend', false)}>Manage excluded placements</button>
      </div>

      <button className="pc-more" onClick={() => setMore(!more)}>{more ? 'Hide settings ▴' : 'Show more settings ▾'}</button>

      {more && (
        <div className="pc-set">
          <div>
            <div className="pc-lb">Devices and operating systems <Info /></div>
            <select className="esel" value={devices} onChange={(e) => ss('devices', e.target.value)}>
              {['All devices', 'Mobile', 'Desktop'].map((o) => <option key={o}>{o}</option>)}
            </select>
            <div className="pc-sm">{devices === 'Mobile' ? 'Only mobile devices and all operating systems' : devices === 'Desktop' ? 'Only desktop devices' : 'All devices and operating systems'}</div>
          </div>
          <div>
            <div className="pc-lb">Platforms <Info /></div>
            <select className="esel" value={platforms} onChange={(e) => ss('platforms', e.target.value)}>
              {['Facebook and Instagram', 'Facebook, Instagram and Messenger', 'Facebook', 'Instagram'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <label className="echk"><input type="checkbox" checked={gb('wifiOnly', false)} onChange={(e) => ss('wifiOnly', e.target.checked)} /><span>Only when connected to Wi-Fi</span></label>
        </div>
      )}

      <div className="pc-adv">
        <button type="button" className={'tg' + (!manual ? ' on' : '')} onClick={() => { ss('advPlacements', manual); if (manual) ss('placements', defaultPlacements); }} />
        <span>Advantage+ placements</span>
      </div>
      <p className="pc-sm">Included: {on.length} · Allowed with limited spending: 0 · Excluded: {excluded}</p>

      <div className="pc-blue">
        <button className="pc-bh" onClick={() => setControls(!controls)}>Placement controls <Info /><span className={'pc-ch' + (controls ? ' up' : '')}><Icon name="caret" size={14} /></span></button>
        {controls && manual && (
          <div className="pc-groups">
            {groups.map((grp) => {
              const sel = grp.items.filter((i) => on.includes(i));
              const full = sel.length === grp.items.length;
              const open = !!openG[grp.title];
              return (
                <div key={grp.title} className="pc-g">
                  <div className="pc-gh" onClick={() => setOpenG({ ...openG, [grp.title]: !open })}>
                    <input
                      type="checkbox" checked={full} onClick={(e) => e.stopPropagation()}
                      ref={(el) => { if (el) el.indeterminate = sel.length > 0 && !full; }}
                      onChange={() => ss('placements', full ? value.filter((x) => !grp.items.includes(x)) : [...new Set([...value, ...grp.items])])}
                    />
                    <span className="pc-gi"><GroupIcon title={grp.title} /></span>
                    <span className="pc-gt">{grp.title} <Info /></span>
                    <span className={'pc-ch' + (open ? ' up' : '')}><Icon name="caret" size={14} /></span>
                  </div>
                  {open && (
                    <div className="pc-items">
                      {grp.items.map((i) => (
                        <label key={i} className="pc-it">
                          <input type="checkbox" checked={on.includes(i)} onChange={() => toggle(i)} />
                          <span className="pc-bi"><BrandIcon name={i} /></span>
                          <span className="pc-n">{i}</span>
                          <span className="pc-eye"><Eye /></span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {controls && !manual && <div className="pc-bb"><p>Advantage+ placements is on: ads can appear in all available placements.</p></div>}
      </div>

      <div className="ecoll">
        <button type="button" className="ecoll-h" onClick={() => setBrand(!brand)}>Brand safety and suitability<span className={brand ? 'up' : ''}><Icon name="caret" size={14} /></span></button>
        {brand && (
          <div className="ecoll-b">
            <p className="pc-t"><b>Brand safety:</b> Meta applies brand safety to all ads through our <a className="lnk">Community Standards</a> and <a className="lnk">Monetization Policies</a>, keeping your ads away from objectionable content.</p>
            <select className="esel" value={g('brandSafety', 'Standard inventory')} onChange={(e) => ss('brandSafety', e.target.value)}>
              {['Expanded inventory', 'Standard inventory', 'Limited inventory'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
        )}
      </div>
    </section>
  );
}
