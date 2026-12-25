import { useSyncExternalStore } from 'react';
import { t } from './i18n';

type ToastAction = { name: string; run: () => unknown };
type ToastMessage = {
  id: number;
  text: string;
  failed: boolean;
  action?: ToastAction;
  leaving?: boolean;
};

const SHORT = 3000;
// Longer when there is something to read or to tap.
const LONG = 6000;

let current: ToastMessage | null = null;
let nextId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(message: ToastMessage | null) {
  current = message;
  listeners.forEach((update) => update());
}

// The message moves out first, and is removed after that.
const LEAVING = 160;
export function hideToast() {
  clearTimeout(timer);
  if (!current) return;
  set({ ...current, action: undefined, leaving: true });
  timer = setTimeout(() => set(null), LEAVING);
}

function show(text: string, failed: boolean, action?: ToastAction) {
  clearTimeout(timer);
  set({ id: ++nextId, text, failed, action });
  timer = setTimeout(hideToast, failed || action ? LONG : SHORT);
}

// Shows a short message at the bottom. A new one replaces the old one, so they never pile up.
export const toast = (text: string, undo?: () => unknown) =>
  show(text, false, undo && { name: t('Undo'), run: undo });

// Shows a message with a button of its own.
export const askToast = (text: string, name: string, run: () => unknown) =>
  show(text, false, { name, run });

export const failToast = (text: string) => show(text, true);

const running = new Set<string>();

// Saves something and says how it went. Returns false if it could not be saved, or on a double tap.
export async function saveWithToast(work: () => Promise<unknown>, done: string) {
  if (running.has(done)) return false;
  running.add(done);
  try {
    await work();
  } catch (error) {
    console.error(error);
    failToast(t('That couldn’t be saved. Your phone may be full.'));
    return false;
  } finally {
    running.delete(done);
  }
  toast(done);
  return true;
}

function listen(update: () => void) {
  listeners.add(update);
  return () => void listeners.delete(update);
}

export const useToast = () => useSyncExternalStore(listen, () => current);

// Deletes something and offers to undo it. The work gives back the function that undoes it.
export async function deleteWithToast(work: () => Promise<() => unknown>, done: string) {
  try {
    toast(done, await work());
    return true;
  } catch (error) {
    console.error(error);
    failToast(t('That couldn’t be deleted. Please try again.'));
    return false;
  }
}
