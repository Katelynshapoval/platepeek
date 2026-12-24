import { useLayoutEffect, useSyncExternalStore } from 'react';
import { navigate } from 'wouter/use-browser-location';

// Marks pages opened from inside the app, so Back never leaves it by accident.
const INSIDE = { inside: true };

const scrollPositions = new Map<string, number>();
let cameBack = false;

// Until the earlier page is shown, a second tap on Back or Save is ignored.
let leavingSince = 0;
const LEAVING_TIME = 500;

// Remembers where each page was scrolled to.
export function setUpNavigation() {
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', () => {
    cameBack = true;
    leavingSince = 0;
  });
  window.addEventListener('scroll', () => scrollPositions.set(location.pathname, scrollY), {
    passive: true,
  });
}

// Opens a page of the app.
export function go(path: string) {
  // A double tap must not open the same page twice.
  if (path === location.pathname + location.search) return;
  cameBack = false;
  navigate(path, { state: INSIDE });
}

// Opens a page without a way back to the current one, for example after deleting something.
export function replaceWith(path: string) {
  cameBack = false;
  navigate(path, { replace: true, state: history.state });
}

// Goes to the page before, or to the fallback if the app was opened right here.
export function goBack(fallback: string) {
  if (!(history.state as typeof INSIDE | null)?.inside) return replaceWith(fallback);
  if (Date.now() - leavingSince < LEAVING_TIME) return;
  leavingSince = Date.now();
  history.back();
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

// True while the phone has a connection.
export const useOnline = () => useSyncExternalStore(watchConnection, () => navigator.onLine);
