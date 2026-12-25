import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { dishSchema } from '../../shared/types';
import { accessCode, saveLink } from '../../src/lib/access';
import { dayName, googleImages, ingredientList, menuName } from '../../src/lib/text';
import { hideToast, saveWithToast, toast } from '../../src/lib/toast';
import { useBrowser } from './browser';

beforeEach(() => void useBrowser());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('private link on the phone', () => {
  it('takes the code from a whole link or on its own', () => {
    const code = `a-_${'Z9'.repeat(20)}`;
    for (const text of [code, ` https://x.app/#${code} `, `#${code}`]) {
      localStorage.setItem('platepeek-code', '');
      expect(saveLink(text)).toBe(true);
      expect(accessCode()).toBe(code);
    }
  });

  it('keeps the old code when something else is pasted', () => {
    const before = accessCode();
    for (const text of ['', 'hello', 'https://x.app/', `#${'x'.repeat(10)}`, `${'x'.repeat(40)} y`])
      expect(saveLink(text), text).toBe(false);
    expect(accessCode()).toBe(before);
  });
});

describe('dates and names', () => {
  it('names days the short way', () => {
    vi.useFakeTimers({ now: new Date(2026, 0, 1, 0, 30) });
    expect(dayName(new Date(2026, 0, 1, 0, 1).getTime())).toBe('Today');
    expect(dayName(new Date(2025, 11, 31, 23, 0).getTime())).toBe('Yesterday');
    expect(dayName(new Date(2025, 11, 30).getTime())).toBe('30 December');
  });

  it('names a menu without a café after its day', () => {
    const createdAt = new Date(2026, 4, 3).getTime();
    expect(menuName({ cafe: '', createdAt })).toBe('Menu from 3 May');
    expect(menuName({ cafe: 'Fern', createdAt })).toBe('Fern');
  });

  it('keeps special letters in a Google link', () => {
    expect(new URL(googleImages('Té & café #1')).searchParams.get('q')).toBe('Té & café #1');
  });
});

describe('dishes from the AI', () => {
  it('keeps a dish when only one detail is odd', () => {
    expect(dishSchema.parse({ name: 'Té', price: 3.5 }).price).toBe('3.5');
    expect(dishSchema.parse({ name: 'Té', price: { eur: 3 } }).price).toBeNull();
    expect(dishSchema.parse({ name: 'Té', section: 'x'.repeat(500) }).section).toBeNull();
    const ingredients = ['menta', '', 5, null, ...Array(20).fill('té')];
    expect(dishSchema.parse({ name: 'Té', ingredients }).ingredients).toHaveLength(12);
    expect(dishSchema.parse({ name: 'Té', ingredients: 'menta' }).ingredients).toEqual([]);
  });

  it('drops a dish without a usable name', () => {
    for (const name of ['', '   ', null, 5, 'x'.repeat(161)])
      expect(dishSchema.safeParse({ name }).success).toBe(false);
  });
});

describe('toasts', () => {
  it('says when saving worked and when it did not', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await saveWithToast(async () => {}, 'Saved')).toBe(true);
    expect(await saveWithToast(() => Promise.reject(new Error('full')), 'Saved')).toBe(false);
    hideToast();
  });

  it('leaves no timer behind when a new one replaces the old one', () => {
    vi.useFakeTimers();
    toast('One');
    toast('Two');
    expect(vi.getTimerCount()).toBe(1);
    vi.runAllTimers();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('making private links', () => {
  const folder = mkdtempSync(join(tmpdir(), 'platepeek-'));
  const run = (name?: string) =>
    spawnSync(
      process.execPath,
      [
        resolve('node_modules/tsx/dist/cli.mjs'),
        resolve('scripts/make-link.ts'),
        ...(name ? [name] : []),
      ],
      { cwd: folder },
    );
  const read = (key: string) =>
    readFileSync(join(folder, '.env.local'), 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))![1]!;

  it('adds people, replaces a link and keeps the signing secret', () => {
    copyFileSync('.env.example', join(folder, '.env.example'));
    run();
    run('Anna');
    const [me, anna] = read('ACCESS_CODES').split(',');
    const secret = read('SIGNING_SECRET');
    expect(me).toMatch(/^me:[\w-]{43}$/);
    expect(anna).toMatch(/^anna:[\w-]{43}$/);
    expect(secret).toHaveLength(43);
    run('anna');
    const [meAfter, annaAfter] = read('ACCESS_CODES').split(',');
    expect(meAfter).toBe(me);
    expect(annaAfter).not.toBe(anna);
    expect(read('SIGNING_SECRET')).toBe(secret);
    expect(run('no spaces').status).toBe(1);
    rmSync(folder, { recursive: true });
  }, 20_000);
});

it('writes ingredients neatly', () => {
  const neat = (text: string) => ingredientList(text);
  expect(neat('arroz, BOGAVANTE,  Caldo de pescado., arroz')).toEqual([
    'Arroz',
    'Bogavante',
    'Caldo de pescado',
  ]);
  expect(neat('TOMATE Y QUESO, salsa BBQ, queso Grana Padano')).toEqual([
    'Tomate y queso',
    'Salsa BBQ',
    'Queso Grana Padano',
  ]);
  expect(neat('ñoquis\nleche 1,5 %; frutos secos (nuez, almendra)')).toEqual([
    'Ñoquis',
    'Leche 1,5 %',
    'Frutos secos (nuez, almendra)',
  ]);
  expect(neat(' , ')).toEqual([]);
});
