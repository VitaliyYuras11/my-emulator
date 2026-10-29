import { useState } from 'react';
import Icon from './Icon';
import { Switch } from './EditorParts';

export interface ViewDraft { name: string; description: string; access: string; filters: boolean }

export default function CreateViewPanel({ onClose, onSave, filterSummary }: {
  onClose: () => void; onSave: (v: ViewDraft) => void; filterSummary: string;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [access, setAccess] = useState('Only you');
  const [on, setOn] = useState({ filters: true, columns: true, breakdowns: true, grouping: true, attribution: true });
  const tg = (k: keyof typeof on) => <Switch on={on[k]} onChange={(v) => setOn({ ...on, [k]: v })} />;

  return (
    <aside className="cv-panel">
      <div className="cv-h"><b>Create view</b><button className="m-x" onClick={onClose} aria-label="Close">✕</button></div>
      <div className="cv-body">
        <label className="cv-f"><span>Name</span>
          <div className="cv-in"><input maxLength={100} placeholder="Enter a name for this view" value={name} onChange={(e) => setName(e.target.value)} /><small>{name.length}/100</small></div>
        </label>
        <label className="cv-f"><span>Description</span>
          <div className="cv-in"><input maxLength={350} placeholder="Describe what this view is about" value={description} onChange={(e) => setDescription(e.target.value)} /><small>{description.length}/350</small></div>
        </label>
        <label className="cv-f"><span>Access</span>
          <select className="esel" value={access} onChange={(e) => setAccess(e.target.value)}><option>Only you</option><option>Everyone with access to the account</option></select>
        </label>

        <div className="cv-sec">Settings</div>
        <p className="muted">Turn on the settings to apply them when you open this quick view.</p>
        <div className="cv-row"><b>Filters</b>{tg('filters')}</div>
        {on.filters && <p className="muted cv-sum">{filterSummary || 'No filters applied'}</p>}
        <div className="cv-row"><b>Columns</b>{tg('columns')}</div>
        <button className="cv-sel"><Icon name="columns" size={14} /> Columns: Copy of Performance <Icon name="caret" size={12} /></button>
        <button className="cv-sel"><Icon name="sort" size={14} /> Sorting: Delivery <Icon name="caret" size={12} /></button>
        <div className="cv-row"><b>Breakdowns</b>{tg('breakdowns')}</div>
        <button className="cv-sel"><Icon name="breakdown" size={14} /> Breakdowns: None selected <Icon name="caret" size={12} /></button>
        <div className="cv-row"><b>Grouping</b>{tg('grouping')}</div>
        <button className="cv-sel">Grouping <Icon name="caret" size={12} /></button>
        <div className="cv-row"><b>Attribution settings</b>{tg('attribution')}</div>
        <button className="link-btn"><Icon name="plus" size={14} /> Add comparison</button>
      </div>
      <div className="cv-foot">
        <button className="m-cancel" onClick={onClose}>Cancel</button>
        <button className="m-cont" disabled={!name.trim()} onClick={() => onSave({ name: name.trim(), description, access, filters: on.filters })}>Save</button>
      </div>
    </aside>
  );
}
