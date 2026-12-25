import { useLayoutEffect, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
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

type Direction = 'forward' | 'back' | 'fade';

// A page that waits for saved data appears a moment later. The transition waits for it, but not long.
const LONGEST_WAIT = 250;
let pageShown: (() => void) | undefined;
let latest: ViewTransition | undefined;

const wait = (time: number) => new Promise<void>((done) => setTimeout(done, time));
const here = () => location.pathname + location.search;
const dishIn = (path: string) => /^\/dish\/([^/?]+)/.exec(path)?.[1];

// The picture of a dish on the current page, if it can be seen.
function pictureOf(dish?: string) {
  const picture = dish && document.querySelector<HTMLElement>(`[data-photo="${CSS.escape(dish)}"]`);
  if (!picture) return null;
  const { top, bottom, height } = picture.getBoundingClientRect();
  return height > 0 && bottom > 0 && top < innerHeight ? picture : null;
}

// Changes the page with a short movement. The photo of a dish glides from the old place to the new one.
function move(direction: Direction, dish: string | undefined, change: () => void | Promise<void>) {
  // Older phones simply change the page.
  if (!document.startViewTransition) return Promise.resolve(change());
  const from = pictureOf(dish);
  let to: HTMLElement | null = null;
  if (from) from.style.viewTransitionName = 'dish-photo';
  document.documentElement.dataset.move = direction;
  const transition = document.startViewTransition(async () => {
    const shown = new Promise<void>((done) => (pageShown = done));
    await change();
    await Promise.race([shown, wait(LONGEST_WAIT)]);
    if (from) from.style.viewTransitionName = '';
    to = from && pictureOf(dish);
    if (to) to.style.viewTransitionName = 'dish-photo';
  });
  latest = transition;
  // A quick second tap skips the first movement, which is fine.
  transition.ready.catch(() => {});
  void transition.finished.finally(() => {
    if (latest !== transition) return;
    if (to) to.style.viewTransitionName = '';
    delete document.documentElement.dataset.move;
  });
  return transition.updateCallbackDone;
}

// React has to finish the new page before the phone takes its picture.
const show = (path: string, options: Parameters<typeof navigate>[1]) =>
  'startViewTransition' in document
    ? flushSync(() => navigate(path, options))
    : navigate(path, options);

// The page that is about to open.
let opening = '';

// Opens a page of the app.
export function go(path: string, direction: Direction = 'forward') {
  // A double tap must not open the same page twice.
  if (path === (opening || here())) return;
  opening = path;
  void move(direction, dishIn(path) ?? dishIn(here()), () => {
    opening = '';
    cameBack = false;
    show(path, { state: INSIDE });
  });
}

// Opens a page without a way back to the current one, for example after deleting something.
// Waiting for it makes sure that the old page is gone.
export function replaceWith(path: string) {
  opening = path;
  return move('fade', dishIn(path), () => {
    opening = '';
    cameBack = false;
    show(path, { replace: true, state: history.state });
  });
}

// Goes to the page before, or to the fallback if the app was opened right here.
export function goBack(fallback: string) {
  if (!(history.state as typeof INSIDE | null)?.inside) return void replaceWith(fallback);
  if (Date.now() - leavingSince < LEAVING_TIME) return;
  leavingSince = Date.now();
  void move('back', dishIn(here()), () => {
    const arrived = new Promise<void>((done) =>
      window.addEventListener('popstate', () => done(), { once: true }),
    );
    history.back();
    return Promise.race([arrived, wait(LEAVING_TIME)]);
  });
}

// Starts a new page at the top, and returns to the old place after going back.
export function useScrollPlace() {
  useLayoutEffect(() => {
    window.scrollTo(0, cameBack ? (scrollPositions.get(location.pathname) ?? 0) : 0);
    pageShown?.();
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
