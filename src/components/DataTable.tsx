import { useMemo, useRef, useState, type ReactNode } from 'react';
import Icon from './Icon';

export interface Column<T> {
  key: string;
  title: string;
  width?: number;
  align?: 'left' | 'right';
  value: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  total?: (rows: T[]) => ReactNode;
  sub?: string;
  edit?: { initial: (row: T) => number; save: (row: T, value: number) => Promise<unknown> };
}

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  rowId: (row: T) => string;
  selected?: string[];
  onSelect?: (ids: string[]) => void;
  pageSize?: number;
  loading?: boolean;
  footerLabel?: string;
}

export default function DataTable<T>({ rows, columns, rowId, selected, onSelect, pageSize = 20, loading, footerLabel }: Props<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<{ id: string; key: string; text: string } | null>(null);
  const closing = useRef(false);

  const commit = async (c: Column<T>, r: T) => {
    const e = editing;
    if (!e || closing.current) return;
    closing.current = true;
    setEditing(null);
    if (!c.edit) return;
    const v = Number(e.text.replace(',', '.'));
    if (e.text.trim() === '' || !Number.isFinite(v) || v < 0 || v === c.edit.initial(r)) return;
    try { await c.edit.save(r, v); } catch (err) { alert((err as Error).message); }
  };

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    return [...rows].sort((a, b) => {
      const x = col.value(a);
      const y = col.value(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [rows, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const view = sorted.slice(cur * pageSize, (cur + 1) * pageSize);
  const selectable = !!onSelect;
  const allChecked = view.length > 0 && view.every((r) => selected?.includes(rowId(r)));

  const toggle = (id: string) =>
    onSelect?.(selected?.includes(id) ? selected.filter((s) => s !== id) : [...(selected ?? []), id]);
  const toggleAll = () => {
    const ids = view.map(rowId);
    onSelect?.(allChecked ? (selected ?? []).filter((s) => !ids.includes(s)) : [...new Set([...(selected ?? []), ...ids])]);
  };
  const hasTotals = columns.some((c) => c.total);

  return (
    <div className="table-wrap">
      <div className="table-scroll">
        <table className="grid">
          <thead>
            <tr>
              {selectable && (
                <th className="chk"><input type="checkbox" checked={allChecked} onChange={toggleAll} /></th>
              )}
              {columns.map((c) => (
                <th
                  key={c.key}
                  style={{ minWidth: c.width }}
                  className={c.align === 'right' ? 'r' : ''}
                  onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: 1 }))}
                >
                  <span className="th-in">
                    <span>{c.title}</span>
                    <span className="sort"><Icon name="sort" size={16} /></span>
                    <span className="caret"><Icon name="caret" size={14} /></span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={columns.length + 1} className="empty">Loading…</td></tr>}
            {!loading && view.length === 0 && <tr><td colSpan={columns.length + 1} className="empty">No results match your filters</td></tr>}
            {view.map((r) => {
              const id = rowId(r);
              const on = selected?.includes(id);
              return (
                <tr key={id} className={on ? 'sel' : ''}>
                  {selectable && <td className="chk"><input type="checkbox" checked={!!on} onChange={() => toggle(id)} /></td>}
                  {columns.map((c) => {
                    const isEd = !!c.edit && editing?.id === id && editing.key === c.key;
                    return (
                      <td
                        key={c.key}
                        className={(c.align === 'right' ? 'r' : '') + (c.edit ? ' editable' : '')}
                        title={c.edit ? 'Click to edit' : undefined}
                        onClick={() => { if (c.edit && !isEd) { closing.current = false; setEditing({ id, key: c.key, text: String(Math.round(c.edit.initial(r) * 100) / 100) }); } }}
                      >
                        {isEd ? (
                          <input
                            className="cell-in"
                            autoFocus
                            inputMode="decimal"
                            value={editing.text}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                            onBlur={() => commit(c, r)}
                            onKeyDown={(e) => { if (e.key === 'Enter') commit(c, r); if (e.key === 'Escape') setEditing(null); }}
                          />
                        ) : c.render ? c.render(r) : c.value(r)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          {hasTotals && !loading && (
            <tfoot>
              <tr>
                {selectable && <td />}
                {columns.map((c, i) => (
                  <td key={c.key} className={c.align === 'right' ? 'r' : ''}>
                    {c.total ? <div>{c.total(sorted)}<div className="sub">{c.sub}</div></div> : i === 0 ? `Results from ${sorted.length} ${footerLabel ?? 'rows'} ⓘ` : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {pages > 1 && (
        <div className="pager">
          <span className="muted">{cur * pageSize + 1}–{Math.min((cur + 1) * pageSize, sorted.length)} of {sorted.length}</span>
          <button className="tbtn" disabled={cur === 0} onClick={() => setPage(cur - 1)}>‹</button>
          <button className="tbtn" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>›</button>
        </div>
      )}
    </div>
  );
}
