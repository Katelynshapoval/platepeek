import { useSyncExternalStore } from 'react';

// Whether new menus get suggested photos. The last choice is remembered.
const KEY = 'platepeek-no-photos';
const listeners = new Set<() => void>();

export const wantsPhotos = () => !localStorage.getItem(KEY);

export function chooseWantsPhotos(wanted: boolean) {
  if (wanted) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, '1');
  listeners.forEach((update) => update());
}

function listen(update: () => void) {
  listeners.add(update);
  return () => void listeners.delete(update);
}

export const useWantsPhotos = () => useSyncExternalStore(listen, wantsPhotos);
