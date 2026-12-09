import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import MetaAiIcon from './MetaAiIcon';
import ProfilesSettings from './ProfilesSettings';

const flyout = [
  { icon: 'gauge', label: 'Account Overview', to: '' },
  { icon: 'table', label: 'Campaigns', to: '/campaigns' },
  { icon: 'reporting', label: 'Ads Reporting', to: '' },
  { icon: 'audiences', label: 'Audiences', to: '' },
  { icon: 'adsettings', label: 'Advertising settings', to: '' },
  { icon: 'billing', label: 'Billing & payments', to: '' },
  { icon: 'events', label: 'Events Manager', to: '' },
  { icon: 'menu', label: 'All tools', to: '' },
];
const bottom = ['help', 'gear', 'search', 'bug'];

export default function Layout({ children }: { children: ReactNode }) {
  const [banner, setBanner] = useState(false);
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const nav = useNavigate();
  const pathname = useLocation().pathname;
  const editor = pathname.startsWith('/edit/') || pathname.startsWith('/manage/');

  return (
    <div className={'app' + (editor ? ' editor-layout' : '')}>
      <nav className="rail-left">
        <img className="meta" src="/meta.svg" alt="Meta" width={26} height={26} onClick={() => setOpen(!open)} />
        <button className="bell" title="Notifications"><Icon name="bell" size={22} /><span className="notif">29</span></button>
        <hr />
        {flyout.map((f) => (
          <button
            key={f.icon}
            title={f.label}
            className={'rail-btn' + (f.to === pathname ? ' active' : '')}
            onClick={() => f.to && nav(f.to)}
          >
            <Icon name={f.icon} size={22} />
          </button>
        ))}
        <div className="spacer" />
        <hr />
        {bottom.map((i) => (
          <button key={i} className="rail-btn sm" title={i === 'gear' ? 'Settings' : undefined} onClick={() => { if (i === 'gear') setSettings(true); }}><Icon name={i} size={20} /></button>
        ))}
      </nav>

      {settings && <ProfilesSettings onClose={() => setSettings(false)} />}

      {open && (
        <>
          <div className="scrim" onClick={() => setOpen(false)} />
          <aside className="flyout">
            <div className="fo-brand"><img src="/meta.svg" alt="" height={14} /> Meta</div>
            <div className="fo-title">Ads Manager</div>
            <button className="fo-item"><Icon name="bell" size={24} /><span>Notifications</span><span className="notif inl">29</span></button>
            <hr />
            {flyout.map((f) => (
              <button
                key={f.label}
                className={'fo-item' + (f.to === pathname ? ' active' : '')}
                onClick={() => { if (f.to) nav(f.to); setOpen(false); }}
              >
                <Icon name={f.icon} size={24} /><span>{f.label}</span>
              </button>
            ))}
            <hr />
            <button className="fo-item"><Icon name="help" size={20} /><span>Help</span></button>
            <div className="fo-row"><button type="button" className="fo-gear" title="Settings" onClick={() => { setSettings(true); setOpen(false); }}><Icon name="gear" size={20} /></button><Icon name="search" size={20} /><Icon name="bug" size={20} /></div>
          </aside>
        </>
      )}

      <div className="main">
        {banner && !editor && (
          <div className="banner blue">
            <Icon name="info" size={24} />
            <div>
              <div className="b-title">Add your contact information to get important updates about your account</div>
            </div>
            <div className="spacer" />
            <button className="fbtn">Add contact information</button>
            <button className="b-x" onClick={() => setBanner(false)}><Icon name="close" size={20} /></button>
          </div>
        )}
        <main className="content">{children}</main>
      </div>

      {!editor && (
        <button type="button" className="meta-ai-fab" title="Meta AI" aria-label="Meta AI">
          <MetaAiIcon size={26} />
        </button>
      )}
      {!editor && (
      <nav className="rail-right">
        <NavLink to="/campaigns" title="Ads Manager" className={() => 'rr-btn'}><Icon name="chart" size={20} /></NavLink>
        <span className="rr-btn" title="Edits"><Icon name="pencil" size={20} /></span>
        <NavLink to="/history" title="Account history" className={({ isActive }) => 'rr-btn' + (isActive ? ' active' : '')}><Icon name="clock" size={20} /></NavLink>
      </nav>
      )}
    </div>
  );
}
