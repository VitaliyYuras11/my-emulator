import { useState, type ReactNode } from 'react';
import type { Kind } from './EntityModal';

const svg = (d: ReactNode) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#080809" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const objectives: { name: string; icon: ReactNode }[] = [
  { name: 'Awareness', icon: svg(<><path d="M3 11v3a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z" /><path d="M16.5 9a4 4 0 0 1 0 6" /></>) },
  { name: 'Traffic', icon: svg(<path d="M5 3l14 8-6 2-2 6z" />) },
  { name: 'Engagement', icon: svg(<><path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4z" /><path d="M19 9h1a1 1 0 0 1 1 1v8l-3-2h-5" /></>) },
  { name: 'Leads', icon: svg(<path d="M4 4h16l-6 8v7l-4-2v-5z" />) },
  { name: 'App promotion', icon: svg(<><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 19c0-3 3-5 6-5s6 2 6 5" /><path d="M16 14c3 0 5 1.5 5 4" /></>) },
  { name: 'Sales', icon: svg(<><path d="M5 8h14l-1 12H6z" /><path d="M9 8a3 3 0 0 1 6 0" /></>) },
];

const Illustration = () => (
  <svg width="170" height="120" viewBox="0 0 170 120" aria-hidden>
    <rect x="6" y="10" width="140" height="95" rx="4" fill="#eaeef3" stroke="#c6ced8" />
    <path d="M30 40q20-14 40 0t40 0" stroke="#9fb0c3" fill="none" strokeDasharray="4 4" />
    <rect x="22" y="22" width="22" height="22" fill="#3a9b94" opacity=".9" />
    <circle cx="118" cy="82" r="22" fill="#fff" stroke="#3b4a56" strokeWidth="3" />
    <path d="M118 82l10-14" stroke="#3b4a56" strokeWidth="3" />
  </svg>
);

export default function CreateModal({ onClose, onPick }: { onClose: () => void; onPick: (kind: Kind, objective?: string) => void }) {
  const [obj, setObj] = useState('');
  const [tab, setTab] = useState(0);
  const [sub, setSub] = useState<Kind>('adsets');
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal create-dlg" onClick={(e) => e.stopPropagation()}>
        <div className="m-tabs">
          <button className={'m-tab' + (tab === 0 ? ' on' : '')} onClick={() => setTab(0)}>Create new campaign</button>
          <button className={'m-tab' + (tab === 1 ? ' on' : '')} onClick={() => setTab(1)}>New ad set or ad</button>
          <div className="spacer" />
          <button className="m-x" onClick={onClose}>✕</button>
        </div>
        <div className="m-body">
          {tab === 0 ? (
            <>
              <div className="m-h">Choose a buying type</div>
              <select className="m-select"><option>Auction</option><option>Reservation</option></select>
              <div className="m-h big">Choose a campaign objective</div>
              <div className="m-split">
                <div className="m-list">
                  {objectives.map((o) => (
                    <label key={o.name} className="m-opt">
                      <input type="radio" name="obj" checked={obj === o.name} onChange={() => setObj(o.name)} />
                      <span className="m-ico">{o.icon}</span>
                      <span>{o.name}</span>
                    </label>
                  ))}
                </div>
                <div className="m-hint">
                  <Illustration />
                  <p>Your campaign objective is the business goal you hope to achieve by running your ads. Hover over each one for more information.</p>
                </div>
              </div>
            </>
          ) : (
            <div className="m-list">
              <label className="m-opt"><input type="radio" name="sub" checked={sub === 'adsets'} onChange={() => setSub('adsets')} /><span>New ad set</span></label>
              <label className="m-opt"><input type="radio" name="sub" checked={sub === 'ads'} onChange={() => setSub('ads')} /><span>New ad</span></label>
            </div>
          )}
        </div>
        <div className="m-foot">
          <a className="m-link">About campaign objectives</a>
          <div className="spacer" />
          <button className="m-cancel" onClick={onClose}>Cancel</button>
          <button className="m-cont" disabled={tab === 0 && !obj} onClick={() => (tab === 0 ? onPick('campaigns', obj) : onPick(sub))}>Continue</button>
        </div>
      </div>
    </div>
  );
}
