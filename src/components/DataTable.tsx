import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Icon from './Icon';

export interface Column<T> {
  key: string;
  title: string;
  width?: number;
  align?: 'left' | 'right';
  sortable?: boolean;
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
  storageKey?: string;
}

const learn = 'https://www.facebook.com/business/help';
const metricHelp: Record<string, { title?: string; label?: string; text: string; note?: boolean; events?: boolean }> = {
  results: { text: 'The number of times your ad achieved an outcome, based on the objective and settings you selected.', note: true, events: true },
  cpr: { text: 'The average cost per result from your ads.', note: true },
  reach: { text: 'The number of Accounts Center accounts that saw your ads at least once. Reach is different from impressions, which may include multiple views of your ads by the same Accounts Center accounts.' },
  freq: { text: 'The average number of times each Accounts Center account saw your ad.' },
  spent: { text: "The approximate total amount of money you've spent on your campaign, ad set or ad during its schedule." },
  impr: { text: 'The number of times your ads were on screen.' },
  clicks: { text: 'The number of clicks on your ads.' },
  ctr: { text: 'The percentage of impressions where a click (all) occurred out of the total number of impressions.' },
  cpm: { title: 'CPM', label: 'CPM (cost per 1,000 impressions)', text: 'The average cost for 1,000 impressions.' },
  cpc: { text: 'The average cost for each click (all).' },
  leads: { text: 'The number of leads attributed to your ads, based on information received from one or more of your connected Meta Business Tools, or that occur directly on Meta technologies. This metric may include leads that made a purchase within messaging conversations.', note: true },
  cpl: { text: 'The average cost of each lead.', note: true },
  reg: { text: 'The number of complete registration events attributed to your ads, based on information received from one or more of your connected Meta Business Tools.', note: true },
  cpreg: { title: 'Cost per registration completed', label: 'Cost per registration completed', text: 'The average cost of each registration completed.', note: true },
  budget: { text: 'The amount you set to spend on your campaign or ad set during its schedule.' },
  delivery: { text: 'The current status of your campaign, ad set or ad.' },
  actions: { text: 'The number of actions people took that are attributed to your ads.' },
  attr: { text: 'The conversion window and attribution model used to report results for your ads.' },
};
const noteText = ['In some cases, this metric may be ', 'estimated', ' and ', 'reported by a third party API', '.'];

export default function DataTable<T>({ rows, columns: baseColumns, rowId, selected, onSelect, pageSize = 20, loading, footerLabel, storageKey }: Props<T>) {
  const orderKey = storageKey ? `colOrder:${storageKey}` : '';
  const widthKey = storageKey ? `colWidths:${storageKey}` : '';
  const [order, setOrder] = useState<string[]>(() => { try { return orderKey ? JSON.parse(localStorage.getItem(orderKey) ?? '[]') : []; } catch { return []; } });
  const [widths, setWidths] = useState<Record<string, number>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(widthKey) ?? '{}') as Record<string, unknown>;
      return Object.fromEntries(Object.entries(saved).filter(([, width]) => typeof width === 'number' && Number.isFinite(width) && width >= 60 && width <= 800)) as Record<string, number>;
    } catch { return {}; }
  });
  const [resizing, setResizing] = useState<string | null>(null);
  const [resizeGuideX, setResizeGuideX] = useState<number | null>(null);
  const resizeStart = useRef<{ key: string; x: number; width: number } | null>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: string; over: string } | null>(null);
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const start = resizeStart.current;
      if (!start) return;
      setWidths((current) => ({ ...current, [start.key]: Math.max(60, Math.min(800, start.width + event.clientX - start.x)) }));
      const scroll = tableScrollRef.current;
      if (scroll) setResizeGuideX(event.clientX - scroll.getBoundingClientRect().left + scroll.scrollLeft);
    };
    const end = () => {
      if (!resizeStart.current) return;
      resizeStart.current = null;
      setResizing(null);
      setResizeGuideX(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, []);
  useEffect(() => {
    if (widthKey) localStorage.setItem(widthKey, JSON.stringify(widths));
  }, [widthKey, widths]);
  useEffect(() => {
    if (!orderKey) return;
    const sync = () => { try { setOrder(JSON.parse(localStorage.getItem(orderKey) ?? '[]')); } catch { setOrder([]); } };
    window.addEventListener('colorder', sync);
    return () => window.removeEventListener('colorder', sync);
  }, [orderKey]);
  const pinned = (k: string) => k === 'status' || k === 'name';
  const columns = useMemo(() => {
    const fixed = baseColumns.filter((c) => pinned(c.key));
    const rest = baseColumns.filter((c) => !pinned(c.key));
    const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? 1e6 : i; };
    return [...fixed, ...rest.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c.key) - rank(b.c.key) || a.i - b.i).map((x) => x.c)];
  }, [baseColumns, order]);
  useEffect(() => { if (storageKey) localStorage.setItem('colShown:' + storageKey, JSON.stringify(columns.map((c) => c.key).filter((k) => !pinned(k)))); }, [columns, storageKey]);
  const drop = (to: string) => {
    if (!drag || drag.from === to || pinned(to)) { setDrag(null); return; }
    const keys = columns.map((c) => c.key).filter((k) => !pinned(k));
    keys.splice(keys.indexOf(drag.from), 1);
    keys.splice(keys.indexOf(to), 0, drag.from);
    setOrder(keys);
    if (orderKey) { localStorage.setItem(orderKey, JSON.stringify(keys)); window.dispatchEvent(new Event('colorder')); }
    setDrag(null);
  };
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(() =>
    baseColumns.some((column) => column.key === 'delivery') ? { key: 'delivery', dir: -1 } : null,
  );
  const [tip, setTip] = useState<{ key: string; title: string; left: number; top: number; bottom: number; short: boolean } | null>(null);
  const tipTimer = useRef<number>();
  const showTip = (key: string, title: string, el: HTMLElement) => {
    window.clearTimeout(tipTimer.current);
    const b = el.getBoundingClientRect();
    setTip({ key, title, left: Math.max(8, Math.min(b.left, window.innerWidth - 328)), top: b.top, bottom: b.bottom, short: !!metricHelp[key]?.label });
  };
  const hideTip = () => { window.clearTimeout(tipTimer.current); tipTimer.current = window.setTimeout(() => setTip(null), 120); };
  const tipHelp = tip ? metricHelp[tip.key] : undefined;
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
    <div className={'table-wrap' + (loading ? ' is-refreshing' : '')}>
      {loading && <div className="table-refresh-progress" role="progressbar" aria-label="Refreshing campaigns"><span /></div>}
      {tip && tipHelp && (
        <>
          {tipHelp.label && <div className="th-label" style={{ left: tip.left, top: tip.top - 40 }}>{tipHelp.label}</div>}
          <div className="th-pop" style={{ left: tip.left, top: tip.bottom + 6 }} onMouseEnter={() => window.clearTimeout(tipTimer.current)} onMouseLeave={hideTip}>
            <b>{tipHelp.title ?? tip.title}</b>
            <p>{tipHelp.text}</p>
            {tipHelp.note && <p className="th-note"><Icon name="info" size={12} /> {noteText[0]}<a href={learn} target="_blank" rel="noreferrer">{noteText[1]}</a>{noteText[2]}<a href={learn} target="_blank" rel="noreferrer">{noteText[3]}</a>{noteText[4]}</p>}
            <a href={learn} target="_blank" rel="noreferrer">Learn more</a>
            {tipHelp.events && <div className="th-box"><Icon name="info" size={16} /><div>This only includes conversions that are attributed. To see all unattributed conversion events, go to Data Sources in Events Manager.<br /><a href={learn} target="_blank" rel="noreferrer">Go to Events Manager</a></div></div>}
          </div>
        </>
      )}
      <div className="table-scroll" ref={tableScrollRef}>
        <table className="grid">
          <colgroup>
            {selectable && <col style={{ width: 42 }} />}
            {columns.map((c) => <col key={c.key} style={{ width: widths[c.key] ?? c.width ?? 120 }} />)}
          </colgroup>
          <thead>
            <tr>
              {selectable && (
                <th className="chk"><input type="checkbox" checked={allChecked} onChange={toggleAll} /></th>
              )}
              {columns.map((c) => (
                <th
                  key={c.key}
                  style={{ width: widths[c.key] ?? c.width }}
                  className={[
                    c.align === 'right' ? 'r' : '',
                    drag?.over === c.key && drag.from !== c.key ? 'drop' : '',
                    drag?.from === c.key ? 'dragging' : '',
                    c.sortable !== false && sort?.key === c.key ? 'sort-active' : '',
                  ].filter(Boolean).join(' ')}
                  aria-sort={c.sortable !== false && sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                  draggable={!pinned(c.key)}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.key); setDrag({ from: c.key, over: c.key }); setTip(null); }}
                  onDragOver={(e) => { if (drag && !pinned(c.key)) { e.preventDefault(); if (drag.over !== c.key) setDrag({ ...drag, over: c.key }); } }}
                  onDrop={(e) => { e.preventDefault(); drop(c.key); }}
                  onDragEnd={() => setDrag(null)}
                  onMouseEnter={metricHelp[c.key] ? (e) => showTip(c.key, c.title, e.currentTarget) : undefined}
                  onMouseLeave={hideTip}
                  onClick={c.sortable === false ? undefined : () => setSort((s) => (s?.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: 1 }))}
                >
                  <span className="th-in">
                    <span>{c.title}</span>
                    {c.sortable !== false && (
                      <span className="sort">
                        {sort?.key === c.key
                          ? <svg className="svg sort-arrow" width="12" height="12" viewBox="0 0 16 16" aria-hidden><path d={sort.dir === 1 ? 'M8 13V3m0 0L4.5 6.5M8 3l3.5 3.5' : 'M8 3v10m0 0 3.5-3.5M8 13 4.5 9.5'} /></svg>
                          : <Icon name="sort" size={12} />}
                      </span>
                    )}
                    <span className="caret"><Icon name="caret" size={10} /></span>
                  </span>
                  <span
                    className={'col-resizer' + (resizing === c.key ? ' active' : '')}
                    role="separator"
                    aria-label={`Resize ${c.title} column`}
                    aria-orientation="vertical"
                    tabIndex={0}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const th = e.currentTarget.parentElement;
                      if (!th) return;
                      resizeStart.current = { key: c.key, x: e.clientX, width: widths[c.key] ?? th.getBoundingClientRect().width };
                      const scroll = tableScrollRef.current;
                      if (scroll) setResizeGuideX(th.getBoundingClientRect().right - scroll.getBoundingClientRect().left + scroll.scrollLeft);
                      setResizing(c.key);
                      setTip(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                      e.preventDefault();
                      const current = widths[c.key] ?? e.currentTarget.parentElement?.getBoundingClientRect().width ?? c.width ?? 120;
                      const next = Math.max(60, Math.min(800, current + (e.key === 'ArrowRight' ? 16 : -16)));
                      setWidths((value) => ({ ...value, [c.key]: next }));
                    }}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && view.length === 0 && <tr><td colSpan={columns.length + 1} className="empty">Loading…</td></tr>}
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
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commit(c, r);
                              if (e.key === 'Escape') {
                                closing.current = true;
                                setEditing(null);
                              }
                            }}
                          />
                        ) : c.render ? c.render(r) : c.value(r)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          {hasTotals && (view.length > 0 || !loading) && (
            <tfoot>
              <tr>
                {selectable && <td />}
                {columns.map((c) => (
                  <td key={c.key} className={c.align === 'right' ? 'r' : ''}>
                    {c.total ? <div>{c.total(sorted)}<div className="sub">{c.sub}</div></div> : c.key === 'name' ? <>Results from {sorted.length} {footerLabel ?? 'rows'} <svg className="summary-info" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill="#080809" /><rect x="5.2" y="5" width="1.6" height="4" rx=".6" fill="#fff" /><circle cx="6" cy="3.2" r=".95" fill="#fff" /></svg></> : ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
        {resizeGuideX !== null && <span className="column-resize-guide" style={{ left: resizeGuideX }} aria-hidden="true" />}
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
