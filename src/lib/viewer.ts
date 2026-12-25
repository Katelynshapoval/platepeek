import { useSyncExternalStore } from 'react';

// A saved photo by its id, or a picture such as a menu page.
export type ViewerPicture = { id?: string; picture?: Blob; alt: string };

type ViewerAction = { name: string; danger?: boolean; run: (index: number) => unknown };
type Viewer = { pictures: ViewerPicture[]; start: number; actions: ViewerAction[] };

let current: Viewer | null = null;
const listeners = new Set<() => void>();

function set(viewer: Viewer | null) {
  current = viewer;
  listeners.forEach((update) => update());
}

// Shows pictures on the full screen, to swipe through and to zoom into.
export const openViewer = (pictures: ViewerPicture[], start = 0, actions: ViewerAction[] = []) =>
  set({ pictures, start, actions });

export const closeViewer = () => set(null);

function listen(update: () => void) {
  listeners.add(update);
  return () => void listeners.delete(update);
}

export const useViewer = () => useSyncExternalStore(listen, () => current);
