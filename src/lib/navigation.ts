import { useLayoutEffect, useSyncExternalStore } from 'react';
import { navigate } from 'wouter/use-browser-location';

// Marks pages opened from inside the app, so Back never leaves it by accident.
const INSIDE = { inside: true };

const scrollPositions = new Map<string, number>();
let cameBack = false;

export function setUpNavigation() {
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', () => (cameBack = true));
  window.addEventListener('scroll', () => scrollPositions.set(location.pathname, scrollY), {
    passive: true,
  });
}

export function go(path: string) {
  cameBack = false;
  navigate(path, { state: INSIDE });
}

// Opens a page without a way back to the current one, for example after deleting something.
export function replaceWith(path: string) {
  cameBack = false;
  navigate(path, { replace: true, state: history.state });
}

export function goBack(fallback: string) {
  if ((history.state as typeof INSIDE | null)?.inside) history.back();
  else replaceWith(fallback);
}

// Starts a new page at the top, and returns to the old place after going back.
export function useScrollPlace() {
  useLayoutEffect(() => {
    window.scrollTo(0, cameBack ? (scrollPositions.get(location.pathname) ?? 0) : 0);
  }, []);
}

function watchConnection(update: () => void) {
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
  };
}

export const useOnline = () => useSyncExternalStore(watchConnection, () => navigator.onLine);
