import { vi } from 'vitest';

// The few things from a browser that the logic needs, for tests that run without one.
export function useBrowser() {
  const stored = new Map<string, string>();
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => void stored.delete(key),
    setItem: (key: string, value: string) => void stored.set(key, value),
  };
  const device = { onLine: true, storage: { estimate: async () => ({ quota: 1e9, usage: 0 }) } };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('navigator', device);
  storage.setItem('platepeek-code', 'c'.repeat(43));
  return { device, stored };
}
