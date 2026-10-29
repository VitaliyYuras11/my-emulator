import { useState, type ReactNode } from 'react';
import Media from './Media';
import Icon from './Icon';
import PIcon from './PreviewIcons';
import { BrandIcon } from './PlacementsCard';

export const Card = ({ title, children, extra }: { title?: string; extra?: ReactNode; children: ReactNode }) => (
  <section className="ecard">
    {title && <div className="ecard-h"><h3>{title}</h3>{extra}</div>}
    {children}
  </section>
);

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="efld">
    <span className="el">{label}</span>
    {children}
    {hint && <span className="ehint">{hint}</span>}
  </label>
);

export const Txt = ({ value, onChange, placeholder, type = 'text', suffix }: { value: string | number; onChange: (v: string) => void; placeholder?: string; type?: string; suffix?: ReactNode }) => (
  <div className="einput">
    <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    {suffix}
  </div>
);

export const Sel = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) => (
  <select className="esel" value={value} onChange={(e) => onChange(e.target.value)}>
    {!options.includes(value) && <option value={value}>{value}</option>}
    {options.map((o) => <option key={o}>{o}</option>)}
  </select>
);

export const Chk = ({ checked, onChange, label, sub }: { checked: boolean; onChange: (v: boolean) => void; label: string; sub?: string }) => (
  <label className="echk">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}{sub && <small>{sub}</small>}</span>
  </label>
);

export const Radios = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { v: string; label: string; sub?: string }[] }) => (
  <div className="eradios">
    {options.map((o) => (
      <label key={o.v} className="erad">
        <input type="radio" checked={value === o.v} onChange={() => onChange(o.v)} />
        <span>{o.label}{o.sub && <small>{o.sub}</small>}</span>
      </label>
    ))}
  </div>
);

export const Switch = ({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) => (
  <span className="eswitch">
    <button type="button" disabled={disabled} className={'tg' + (on ? ' on' : '')} onClick={() => onChange(!on)} />
    {label && <span>{label}</span>}
  </span>
);

export const Collapsible = ({ title, children, open: o = false }: { title: string; children: ReactNode; open?: boolean }) => {
  const [open, setOpen] = useState(o);
  return (
    <div className="ecoll">
      <button type="button" className="ecoll-h" onClick={() => setOpen(!open)}>{title}<span className={open ? 'up' : ''}><Icon name="caret" size={14} /></span></button>
      {open && <div className="ecoll-b">{children}</div>}
    </div>
  );
};

export const Badge = ({ on, label }: { on: boolean; label: string }) => <span className={'ebadge' + (on ? ' on' : '')}>{label}</span>;

export const Note = ({ kind = 'info', children, action }: { kind?: 'info' | 'warn'; children: ReactNode; action?: ReactNode }) => (
  <div className={'enote ' + kind}><Icon name="info" size={18} /><div>{children}</div>{action}</div>
);

interface PreviewProps { page: string; text: string; headline: string; cta: string; image?: string; url: string; ratio?: 'wide' | 'square' | 'tall' }

export function FeedPreview({ page, text, headline, cta, image, url, ratio = 'square' }: PreviewProps) {
  const host = url.replace(/^https?:\/\//, '').split('/')[0].toUpperCase();
  return (
    <div className="fprev">
      <div className="fp-head">
        <span className="fp-av">{(page || 'P')[0]}</span>
        <div><b>{page || 'Your Page'}</b><small>Sponsored · <Icon name="info" size={10} /></small></div>
        <span className="spacer" /><Icon name="dots" size={16} />
      </div>
      <p className="fp-text">{text || 'Primary text appears here'}</p>
      <div className={'fp-img ' + ratio}>{image ? <Media src={image} /> : <span><Icon name="preview" size={36} /></span>}</div>
      <div className="fp-cta">
        <div><small>{host || 'WEBSITE.COM'}</small><b>{headline || 'Headline'}</b></div>
        <button type="button">{cta}</button>
      </div>
      <div className="fp-react"><span><PIcon n="like" s={14} /> Like</span><span><PIcon n="comment" s={14} /> Comment</span><span><PIcon n="share" s={14} /> Share</span></div>
    </div>
  );
}

const Controls = ({ side }: { side?: boolean }) => (
  <div className={'sp-ctl' + (side ? ' side' : '')}>
    <div className="sp-bar2"><i /></div>
    <div className="sp-row"><PIcon n="play" s={12} fill /><span>0:00 / 0:29</span><span className="spacer" /><PIcon n="volume" s={14} /><PIcon n="fullscreen" s={14} /><PIcon n="vdots" s={14} /></div>
  </div>
);

export function StoryPreview({ page, cta, image, kind }: PreviewProps & { kind: 'story' | 'reel' }) {
  const av = <span className="fp-av">{(page || 'P')[0]}</span>;
  return (
    <div className={'sprev ' + kind}>
      {kind === 'reel' && <div className="sp-reels"><b>Reels</b><PIcon n="camera" s={18} /></div>}
      {kind === 'story' && (
        <div className="sp-top"><span className="sp-bar" /><div className="sp-who">{av}<b>{page || 'Your Page'}</b><small>Sponsored</small><span className="spacer" /><PIcon n="more" s={16} /></div></div>
      )}
      <div className="sp-media">{image ? <Media src={image} /> : <span><Icon name="preview" size={36} /></span>}</div>
      {image && <Controls />}
      {kind === 'story' ? (
        <div className="sp-bot">
          <PIcon n="up" s={16} />
          <span className="sp-cta"><PIcon n="link" s={16} /> {cta}</span>
          <div className="sp-msg"><span>Send Message...</span><PIcon n="heart" s={16} /><PIcon n="send" s={16} /><small>Ad</small></div>
        </div>
      ) : (
        <>
          <div className="sp-side"><PIcon n="heart" s={20} /><PIcon n="comment" s={20} /><PIcon n="send" s={20} /><PIcon n="more" s={20} /></div>
          <div className="sp-bot">
            <span className="sp-cta wide">{cta} <PIcon n="chevron" s={14} /></span>
            <div className="sp-who">{av}<b>{page || 'Your Page'}</b><span className="sp-follow">Follow</span></div>
          </div>
        </>
      )}
    </div>
  );
}

export function IgFeedPreview({ page, text, cta, image }: PreviewProps) {
  return (
    <div className="fprev igp">
      <div className="fp-head"><span className="fp-av">{(page || 'P')[0]}</span><div><b>{page || 'Your Page'}</b><small>Sponsored</small></div><span className="spacer" /><PIcon n="more" s={18} /></div>
      <div className="fp-img square">{image ? <Media src={image} /> : <span><Icon name="preview" size={36} /></span>}{image && <Controls />}</div>
      <div className="igp-cta"><span>{cta}</span><PIcon n="chevron" s={16} /></div>
      <div className="igp-act"><span><PIcon n="heart" s={22} /><PIcon n="comment" s={22} /><PIcon n="repost" s={22} /><PIcon n="send" s={22} /></span><PIcon n="bookmark" s={22} /></div>
      {text && <p className="fp-text">{text}</p>}
    </div>
  );
}
const placementTitles = ['Facebook Feed', 'Instagram feed', 'Instagram Stories', 'Facebook Stories', 'Instagram Reels', 'Instagram profile feed', 'Facebook Reels', 'Facebook profile feed'];
const placementGroup = (t: string) => (/Stories|Reels/.test(t) ? 'stories' : 'feeds');
const renderPlacement = (t: string, p: PreviewProps) =>
  /Reels/.test(t) ? <StoryPreview {...p} kind="reel" />
  : /Stories/.test(t) ? <StoryPreview {...p} kind="story" />
  : /Instagram/.test(t) ? <IgFeedPreview {...p} />
  : <FeedPreview {...p} ratio="square" />;

export function AdvancedPreview({ onClose, ...p }: PreviewProps & { onClose: () => void }) {
  const [tab, setTab] = useState<'placements' | 'creative'>('placements');
  const [filter, setFilter] = useState<'all' | 'feeds' | 'stories'>('all');
  const [copied, setCopied] = useState(false);
  const list = placementTitles.filter((t) => filter === 'all' || placementGroup(t) === filter);
  const share = () => { void navigator.clipboard?.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal adv" onClick={(e) => e.stopPropagation()}>
        <div className="adv-head">
          <div>
            <h3>Advanced preview</h3>
            <p>You can review how your ad will show up on different placements as well as how it might be adapted with Advantage+ creative. We will show variations of your ad based on what we predict will help improve performance the most.</p>
          </div>
          <button className="m-x" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="adv-tabs">
          <button className={tab === 'placements' ? 'on' : ''} onClick={() => setTab('placements')}><Icon name="preview" size={16} /> Placements</button>
          <button className={tab === 'creative' ? 'on' : ''} onClick={() => setTab('creative')}>✦ Advantage+ creative</button>
        </div>
        <div className="adv-filters">
          {(['all', 'feeds', 'stories'] as const).map((f) => (
            <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'feeds' ? 'Feeds' : 'Stories, Status, Reels'}</button>
          ))}
          <div className="spacer" />
          <button className="adv-share" onClick={share}>{copied ? 'Copied' : 'Share'} <Icon name="caret" size={12} /></button>
        </div>
        <div className="adv-body">
          {tab === 'creative' ? (
            <p className="muted">No Advantage+ creative enhancements are turned on for this ad.</p>
          ) : (
            <>
              <h4>Ways your ad will be seen</h4>
              <p className="adv-sub">We'll show variations of your ad we predict will resonate with different people to improve performance and prevent creative fatigue. <a className="lnk">Learn more</a></p>
              <div className="adv-grid">
                {list.slice(0, 5).map((t) => (
                  <div key={t} className="adv-card">
                    <div className="adv-ch"><span><BrandIcon name={t} /> {t}</span><span>···</span></div>
                    {renderPlacement(t, p)}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="m-foot"><div className="spacer" /><button className="m-cancel" onClick={onClose}>Cancel</button><button className="m-cont" onClick={onClose}>Save</button></div>
      </div>
    </div>
  );
}

