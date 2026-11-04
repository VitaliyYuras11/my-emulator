import { useRef, useState } from 'react';
import Icon from './Icon';
import { fileToAvatar, saveProfiles, useProfiles, type FbProfile } from '../profiles';

export default function ProfilesSettings({ onClose }: { onClose: () => void }) {
  const profiles = useProfiles();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('');
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const [editId, setEditId] = useState('');

  const pick = async (file: File | undefined, apply: (icon: string) => void) => {
    if (!file) return;
    try { apply(await fileToAvatar(file)); setErr(''); } catch { setErr('Choose a valid image (JPG, PNG, WEBP or GIF).'); }
  };

  const add = () => {
    const n = name.trim();
    if (!n) return setErr('Enter a profile name.');
    saveProfiles([...profiles, { id: 'p' + Date.now(), name: n, icon }]);
    setName('');
    setIcon('');
    setErr('');
  };
  const patch = (id: string, next: Partial<FbProfile>) => saveProfiles(profiles.map((p) => (p.id === id ? { ...p, ...next } : p)));
  const remove = (id: string) => saveProfiles(profiles.filter((p) => p.id !== id));

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal ent profiles-dlg" role="dialog" aria-label="Settings" onClick={(e) => e.stopPropagation()}>
        <div className="ps-head"><h2>Settings</h2><button className="m-x" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="m-body ps-body">
          <h3 className="ps-title">Facebook profiles</h3>
          <p className="muted">These profiles appear in the Facebook Page list when you edit an ad. The picture is used as the profile icon in ad previews.</p>
          <ul className="ps-list">
            {profiles.map((p) => (
              <li key={p.id}>
                <button type="button" className="ps-av" title="Change picture" onClick={() => { setEditId(p.id); editRef.current?.click(); }}>
                  {p.icon ? <img src={p.icon} alt="" /> : (p.name[0] || 'P')}
                </button>
                <input className="ps-name" value={p.name} onChange={(e) => patch(p.id, { name: e.target.value })} />
                {p.icon && <button type="button" className="link-btn" onClick={() => patch(p.id, { icon: '' })}>Remove picture</button>}
                <button type="button" className="sq" title="Delete profile" aria-label="Delete profile" onClick={() => remove(p.id)}><Icon name="trash" size={16} /></button>
              </li>
            ))}
            {!profiles.length && <li className="muted">No profiles yet.</li>}
          </ul>
          <input ref={editRef} type="file" hidden accept="image/*" onChange={(e) => { void pick(e.target.files?.[0], (v) => patch(editId, { icon: v })); e.target.value = ''; }} />

          <h3 className="ps-title">Add profile</h3>
          <div className="ps-add">
            <button type="button" className="ps-av" title="Choose picture" onClick={() => fileRef.current?.click()}>
              {icon ? <img src={icon} alt="" /> : <Icon name="plus" size={16} />}
            </button>
            <input ref={fileRef} type="file" hidden accept="image/*" onChange={(e) => { void pick(e.target.files?.[0], setIcon); e.target.value = ''; }} />
            <input className="ps-name" placeholder="Profile name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
            <button type="button" className="blue" onClick={add}>Add</button>
          </div>
          {err && <div className="error">{err}</div>}
        </div>
        <div className="m-foot"><button className="blue" onClick={onClose}>Done</button></div>
      </div>
    </div>
  );
}
