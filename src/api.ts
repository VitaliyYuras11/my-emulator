import { useEffect, useState } from 'react';

const listeners = new Set<() => void>();
export const refresh = () => listeners.forEach((l) => l());

export async function send<T = unknown>(method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Error ${r.status}`);
  const data = r.status === 204 ? undefined : await r.json().catch(() => undefined);
  refresh();
  return data as T;
}

export function useFetch<T>(url: string) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const l = () => {
      setLoading(true);
      setTick((t) => t + 1);
    };
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(url, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: T[]) => { setData(d); setError(''); setLoading(false); })
        .catch((e) => { if (e.name !== 'AbortError') { setError('Failed to load data'); setLoading(false); } });
    }, 200);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [url, tick]);

  return { data, loading, error };
}

export const num = (n: number) => n.toLocaleString('en-US');
let symbol = '$';
export const setSymbol = (s: string) => { symbol = s; };
export const money = (n: number) => symbol + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
