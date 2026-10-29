import { useState } from 'react';
import type { HistoryItem } from '../../shared/types';
import DataTable, { type Column } from '../components/DataTable';
import { useFetch } from '../api';

const cols: Column<HistoryItem>[] = [
  { key: 'date', title: 'Date and time', width: 170, value: (r) => r.date, render: (r) => new Date(r.date).toLocaleString('uk-UA') },
  { key: 'activity', title: 'Activity', width: 240, value: (r) => r.activity },
  { key: 'object', title: 'Item changed', width: 260, value: (r) => r.objectName, render: (r) => <span><span className="tag">{r.objectType}</span> {r.objectName}</span> },
  { key: 'field', title: 'Field', value: (r) => r.field },
  { key: 'old', title: 'Old value', value: (r) => r.oldValue },
  { key: 'new', title: 'New value', value: (r) => r.newValue },
  { key: 'actor', title: 'Changed by', value: (r) => r.actor },
];

export default function HistoryPage() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const p = new URLSearchParams();
  if (search) p.set('search', search);
  if (type) p.set('type', type);
  const { data, loading, error } = useFetch<HistoryItem>(`/api/history?${p}`);

  return (
    <div className="hist">
      <h1>Account history</h1>
      <div className="searchbar">
        <input placeholder="Search by item, user or activity" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All item types</option>
          {['Campaign', 'Ad set', 'Ad', 'Account'].map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      {error && <div className="error">{error}</div>}
      <DataTable rows={data} columns={cols} rowId={(r) => r.id} loading={loading} pageSize={20} />
    </div>
  );
}
