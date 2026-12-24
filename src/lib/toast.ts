import { useSyncExternalStore } from 'react';

type ToastMessage = { id: number; text: string; failed: boolean; undo?: () => unknown };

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

export function hideToast() {
  clearTimeout(timer);
  set(null);
}

function show(text: string, failed: boolean, undo?: () => unknown) {
  clearTimeout(timer);
  set({ id: ++nextId, text, failed, undo });
  timer = setTimeout(hideToast, failed || undo ? LONG : SHORT);
}

// Shows a short message at the bottom. A new one replaces the old one, so they never pile up.
export const toast = (text: string, undo?: () => unknown) => show(text, false, undo);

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
    failToast('That couldn’t be saved. Your phone may be full.');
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
