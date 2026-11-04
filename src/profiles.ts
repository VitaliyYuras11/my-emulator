import { useEffect, useState } from 'react';

export type FbProfile = { id: string; name: string; icon: string };

const KEY = 'fbe.profiles';
const EVENT = 'fbe-profiles';
const defaults: FbProfile[] = [{ id: 'default-1', name: 'Gate of Olympus', icon: '' }];

export const loadProfiles = (): FbProfile[] => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults;
    const list = JSON.parse(raw) as FbProfile[];
    return Array.isArray(list) ? list : defaults;
  } catch {
    return defaults;
  }
};

export const saveProfiles = (list: FbProfile[]) => {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
};

export function useProfiles() {
  const [list, setList] = useState(loadProfiles);
  useEffect(() => {
    const sync = () => setList(loadProfiles());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  return list;
}

// shrinks the picked image to a small square avatar so it fits in localStorage
export const fileToAvatar =  (file: File, size = 96): Promise<string> => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) { URL.revokeObjectURL(url); reject(new Error('Canvas unavailable')); return; }
    const side = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    URL.revokeObjectURL(url);
    resolve(canvas.toDataURL('image/jpeg', 0.85));
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Unsupported image')); };
  img.src = url;
});

const TOP_KEY = 'fbe.topAvatar';
const TOP_EVENT = 'fbe-top-avatar';

export function useTopAvatar(): [string, (v: string) => void] {
  const read = () => { try { return localStorage.getItem(TOP_KEY) || ''; } catch { return ''; } };
  const [icon, setIcon] = useState(read);
  useEffect(() => {
    const sync = () => setIcon(read());
    window.addEventListener(TOP_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(TOP_EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  const save = (v: string) => {
    if (v) localStorage.setItem(TOP_KEY, v); else localStorage.removeItem(TOP_KEY);
    window.dispatchEvent(new Event(TOP_EVENT));
  };
  return [icon, save];
}
