import { useSyncExternalStore } from 'react';

export type Layout = 'list' | 'grid';

const KEY = 'platepeek-layout';
const listeners = new Set<() => void>();

// The choice counts for all menus and is still there the next time.
export function chooseLayout(layout: Layout) {
  localStorage.setItem(KEY, layout);
  listeners.forEach((update) => update());
}

function listen(update: () => void) {
  listeners.add(update);
  return () => void listeners.delete(update);
}

const saved = (): Layout => (localStorage.getItem(KEY) === 'grid' ? 'grid' : 'list');

// How dishes are shown: line by line, or as large photos next to each other.
export const useLayout = () => useSyncExternalStore(listen, saved);
