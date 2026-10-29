import { useState } from 'react';
import { useAccount } from '../account';

export default function AccountModal({ onClose }: { onClose: () => void }) {
  const { account, save } = useAccount();
  const [f, setF] = useState(account);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async () => {
    try { await save(f); onClose(); } catch (e) { setErr((e as Error).message); }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal ent" onClick={(e) => e.stopPropagation()}>
        <div className="m-tabs"><div className="m-tab on">Ad account settings</div><div className="spacer" /><button className="m-x" onClick={onClose}>✕</button></div>
        <div className="m-body ent-body">
          <label className="fld"><span>Account name</span><input value={f.name} onChange={set('name')} /></label>
          <label className="fld"><span>Account ID</span><input value={f.accountId} onChange={set('accountId')} /></label>
          <label className="fld"><span>Currency code</span><input value={f.currency} onChange={set('currency')} /></label>
          <label className="fld"><span>Currency symbol (e.g. $, Rs, €)</span><input value={f.symbol} onChange={set('symbol')} /></label>
          {err && <div className="error wide">{err}</div>}
        </div>
        <div className="m-foot">
          <div className="spacer" />
          <button className="m-cancel" onClick={onClose}>Cancel</button>
          <button className="m-cont" onClick={submit}>Save</button>
        </div>
      </div>
    </div>
  );
}
