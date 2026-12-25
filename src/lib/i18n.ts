import { useSyncExternalStore } from 'react';
import { es } from './es';

// Every text of the app in English, exactly as it is written in the Spanish list.
export type Text = keyof typeof es;
export type Language = 'en' | 'es';

export const LANGUAGES = [
  ['en', 'English'],
  ['es', 'Español'],
] as const;

const KEY = 'platepeek-language';
const listeners = new Set<() => void>();

// Nothing until someone has chosen, so the app knows that it has to ask.
export function chosenLanguage(): Language | null {
  const saved = localStorage.getItem(KEY);
  return saved === 'en' || saved === 'es' ? saved : null;
}

let current: Language | null = null;
// Read only when it is needed, because the unit tests have no storage while loading.
const language = () => (current ??= chosenLanguage());

export function setLanguage(chosen: Language) {
  localStorage.setItem(KEY, chosen);
  current = chosen;
  markPage();
  listeners.forEach((update) => update());
}

// Tells screen readers which language the page is in.
export function markPage() {
  document.documentElement.lang = language() ?? 'en';
}

function listen(update: () => void) {
  listeners.add(update);
  return () => void listeners.delete(update);
}

export const useLanguage = () => useSyncExternalStore(listen, language);

// How dates and numbers are written.
export const locale = () => (language() === 'es' ? 'es-ES' : 'en-GB');

// Gives a text in the chosen language, and fills in places such as {name}.
export function t(text: Text, values: Record<string, string | number> = {}) {
  const words: string = language() === 'es' ? es[text] : text;
  return words.replace(/\{(\w+)\}/g, (place, name: string) => String(values[name] ?? place));
}

// Translates the names of a list of choices.
export const named = <K extends string>(options: readonly (readonly [K, Text])[]) =>
  options.map(([id, name]) => [id, t(name)] as const);
