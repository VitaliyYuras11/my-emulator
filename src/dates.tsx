import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type Preset = 'today' | 'yesterday' | 'todayYesterday' | 'last7' | 'last14' | 'last28' | 'last30' | 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'maximum' | 'custom';

export const presets: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'todayYesterday', label: 'Today and yesterday' },
  { id: 'last7', label: 'Last 7 days' },
  { id: 'last14', label: 'Last 14 days' },
  { id: 'last28', label: 'Last 28 days' },
  { id: 'last30', label: 'Last 30 days' },
  { id: 'thisWeek', label: 'This week' },
  { id: 'lastWeek', label: 'Last week' },
  { id: 'thisMonth', label: 'This month' },
  { id: 'lastMonth', label: 'Last month' },
  { id: 'maximum', label: 'Maximum' },
  { id: 'custom', label: 'Custom' },
];

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const fmtDate = (s: string) =>
  new Date(s + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export interface Range { preset: Preset; from: string; to: string; label: string }

export function compute(preset: Preset, cFrom: string, cTo: string): Range {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let from = '', to = '';
  switch (preset) {
    case 'today': from = to = ymd(today); break;
    case 'yesterday': from = to = ymd(addDays(today, -1)); break;
    case 'todayYesterday': from = ymd(addDays(today, -1)); to = ymd(today); break;
    case 'last7': from = ymd(addDays(today, -6)); to = ymd(today); break;
    case 'last14': from = ymd(addDays(today, -13)); to = ymd(today); break;
    case 'last28': from = ymd(addDays(today, -27)); to = ymd(today); break;
    case 'last30': from = ymd(addDays(today, -29)); to = ymd(today); break;
    case 'thisWeek': from = ymd(addDays(today, -today.getDay())); to = ymd(today); break;
    case 'lastWeek': from = ymd(addDays(today, -today.getDay() - 7)); to = ymd(addDays(today, -today.getDay() - 1)); break;
    case 'thisMonth': from = ymd(new Date(today.getFullYear(), today.getMonth(), 1)); to = ymd(today); break;
    case 'lastMonth':
      from = ymd(new Date(today.getFullYear(), today.getMonth() - 1, 1));
      to = ymd(new Date(today.getFullYear(), today.getMonth(), 0));
      break;
    case 'custom': from = cFrom; to = cTo; break;
  }
  const name = presets.find((p) => p.id === preset)!.label;
  const label = preset === 'maximum' ? 'Maximum' : preset === 'custom' ? `${fmtDate(from)} – ${fmtDate(to)}` : `${name}: ${from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`}`;
  return { preset, from, to, label };
}

interface Ctx { range: Range; setPreset: (p: Preset) => void; setCustom: (from: string, to: string) => void }
const C = createContext<Ctx>(null!);
export const useRange = () => useContext(C);

const KEY = 'ads-range-v2';

export function RangeProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<{ preset: Preset; cFrom: string; cTo: string }>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '');
      if (presets.some((p) => p.id === v.preset)) return v;
    } catch { /* default */ }
    return { preset: 'today', cFrom: '', cTo: '' };
  });
  const save = (n: typeof s) => { setS(n); localStorage.setItem(KEY, JSON.stringify(n)); };
  const range = useMemo(() => compute(s.preset, s.cFrom, s.cTo), [s]);
  return (
    <C.Provider
      value={{
        range,
        setPreset: (preset) => save({ ...s, preset }),
        setCustom: (cFrom, cTo) => save({ preset: 'custom', cFrom, cTo }),
      }}
    >
      {children}
    </C.Provider>
  );
}
