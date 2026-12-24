import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReadEvent } from '../../shared/types';
import { db } from '../../src/data/db';
import { deleteMenu, menuDishes, menuPages, renameMenu } from '../../src/data/menus';
import { PictureError, prepareMenuPicture } from '../../src/lib/image';
import { fileProblem } from '../../src/lib/problems';
import * as scan from '../../src/lib/scan';
import { useBrowser } from './browser';

vi.mock('../../src/lib/image', async (original) => ({
  ...(await original<typeof import('../../src/lib/image')>()),
  prepareMenuPicture: vi.fn(async (file: Blob) => [file]),
}));

const server = vi.fn<typeof fetch>();
const file = () => new File(['x'], 'menu.jpg');
let device: ReturnType<typeof useBrowser>['device'];

beforeEach(async () => {
  ({ device } = useBrowser());
  vi.stubGlobal('fetch', server);
  await Promise.all(db.tables.map((table) => table.clear()));
});
afterEach(() => {
  server.mockReset();
  vi.unstubAllGlobals();
});

const dish = (name: string): ReadEvent => ({
  type: 'dish',
  dish: { name, price: '€5', section: null, ingredients: [], printed: true, kind: 'savoury' },
});
const done: ReadEvent = { type: 'done', cost: 0.004 };
const answer = (...events: ReadEvent[]) =>
  new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(''));
const states = async (id: string) =>
  (await menuPages(id)).map(({ status, problem }) => problem ?? status);
const names = async (id: string) => (await menuDishes(id)).map(({ name }) => name);

describe('reading pages', () => {
  it('reads every page in order, adds up the cost and names the café', async () => {
    const id = await scan.startMenu([file(), file()]);
    server.mockResolvedValueOnce(answer({ type: 'cafe', name: 'Marlow' }, dish('A'), done));
    server.mockResolvedValueOnce(answer({ type: 'cafe', name: 'Other' }, dish('B'), done));
    await scan.readWaitingPages(id);
    expect(await names(id)).toEqual(['A', 'B']);
    expect(await states(id)).toEqual(['done', 'done']);
    expect(await db.menus.get(id)).toMatchObject({ cafe: 'Marlow' });
    expect(await db.costs.get(id)).toMatchObject({ pages: 2, cost: 0.008 });
  });

  it('never replaces a name that was typed in', async () => {
    const id = await scan.startMenu([file()]);
    await renameMenu(id, 'Mine');
    server.mockResolvedValueOnce(answer({ type: 'cafe', name: 'Printed' }, dish('A'), done));
    await scan.readWaitingPages(id);
    expect(await db.menus.get(id)).toMatchObject({ cafe: 'Mine' });
  });

  it('puts lines together that arrive in pieces, also in the middle of a letter', async () => {
    const id = await scan.startMenu([file()]);
    const bytes = new TextEncoder().encode(
      `${JSON.stringify(dish('Té'))}\n${JSON.stringify(done)}\n`,
    );
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(new Uint8Array([byte]));
        controller.close();
      },
    });
    server.mockResolvedValueOnce(new Response(body));
    await scan.readWaitingPages(id);
    expect(await names(id)).toEqual(['Té']);
  });

  it('goes on after an unreadable page', async () => {
    const id = await scan.startMenu([file(), file()]);
    server.mockResolvedValueOnce(answer({ type: 'problem', code: 'unreadable' }, done));
    server.mockResolvedValueOnce(answer(dish('B'), done));
    await scan.readWaitingPages(id);
    expect(await states(id)).toEqual(['unreadable', 'done']);
  });

  it('stops asking after a limit, and does not pay for the other pages', async () => {
    const id = await scan.startMenu([file(), file(), file()]);
    server.mockResolvedValue(answer({ type: 'problem', code: 'limit' }));
    await scan.readWaitingPages(id);
    expect(await states(id)).toEqual(['limit', 'limit', 'limit']);
    expect(server).toHaveBeenCalledTimes(1);
  });

  it('keeps the dishes when an answer is cut off, and repeats nothing on the next try', async () => {
    const id = await scan.startMenu([file()]);
    server.mockResolvedValueOnce(answer(dish('A')));
    await scan.readWaitingPages(id);
    expect(await states(id)).toEqual(['busy']);
    server.mockResolvedValueOnce(answer(dish('A'), dish('B'), done));
    await scan.tryAgain(id);
    expect(await names(id)).toEqual(['A', 'B']);
    expect(await states(id)).toEqual(['done']);
  });

  it('explains nonsense, an empty answer, no connection and a missing link', async () => {
    const read = async (prepare: () => void) => {
      const id = await scan.startMenu([file()]);
      prepare();
      await scan.readWaitingPages(id);
      return (await states(id))[0];
    };
    expect(await read(() => server.mockResolvedValueOnce(new Response('<html>\n')))).toBe('busy');
    expect(await read(() => server.mockResolvedValueOnce(answer(done)))).toBe('unreadable');
    expect(await read(() => server.mockRejectedValueOnce(new TypeError('x')))).toBe('busy');
    expect(await read(() => (device.onLine = false))).toBe('offline');
    device.onLine = true;
    expect(await read(() => localStorage.setItem('platepeek-code', ''))).toBe('no-access');
  });

  it('carries on with a page that was interrupted when the app closed', async () => {
    const id = await scan.startMenu([file()]);
    await db.pages.where({ menuId: id }).modify({ status: 'reading' });
    server.mockResolvedValueOnce(answer(dish('A'), done));
    await scan.readWaitingPages(id);
    expect(await states(id)).toEqual(['done']);
  });

  it('never reads the same page twice at the same time', async () => {
    const id = await scan.startMenu([file()]);
    server.mockImplementation(async () => answer(dish('A'), done));
    await Promise.all([scan.readWaitingPages(id), scan.readWaitingPages(id)]);
    expect(server).toHaveBeenCalledTimes(1);
  });
});

// A request that only ends when it is stopped.
const hang: typeof fetch = (_url, init) =>
  new Promise((_done, fail) =>
    init!.signal!.addEventListener('abort', () => fail(new DOMException('Stopped', 'AbortError'))),
  );

describe('stopping', () => {
  it('keeps what was found, and can read a page added right after', async () => {
    const id = await scan.startMenu([file(), file()]);
    server.mockResolvedValueOnce(answer(dish('A'), done)).mockImplementationOnce(hang);
    const reading = scan.readWaitingPages(id);
    await vi.waitFor(() => expect(server).toHaveBeenCalledTimes(2));
    await scan.stopReading(id);
    await scan.addToMenu(id, [file()]);
    server.mockResolvedValueOnce(answer(dish('C'), done));
    await scan.readWaitingPages(id);
    await reading;
    expect(await names(id)).toEqual(['A', 'C']);
    expect(await states(id)).toEqual(['done', 'done', 'done']);
  });

  it('leaves nothing behind when the menu is deleted while reading', async () => {
    const id = await scan.startMenu([file()]);
    server.mockImplementationOnce(hang);
    const reading = scan.readWaitingPages(id);
    await vi.waitFor(() => expect(server).toHaveBeenCalled());
    await scan.stopReading(id);
    await deleteMenu(id);
    await reading;
    expect([await db.menus.count(), await db.pages.count(), await db.dishes.count()]).toEqual([
      0, 0, 0,
    ]);
  });
});

describe('choosing pictures', () => {
  it('keeps at most 20 pages, also when adding later', async () => {
    const id = await scan.startMenu(Array.from({ length: 18 }, file));
    await scan.addToMenu(id, Array.from({ length: 5 }, file));
    expect(await menuPages(id)).toHaveLength(scan.MAX_PAGES);
    await scan.addToMenu(id, [file()]);
    expect(await menuPages(id)).toHaveLength(scan.MAX_PAGES);
  });

  it('keeps the order after a page in the middle was deleted', async () => {
    const id = await scan.startMenu([file(), file(), file()]);
    await db.pages.delete((await menuPages(id))[0]!.id);
    await scan.addToMenu(id, [file()]);
    expect((await menuPages(id)).map(({ order }) => order)).toEqual([1, 2, 3]);
  });

  it('marks the pieces of a long screenshot', async () => {
    vi.mocked(prepareMenuPicture).mockResolvedValueOnce([file(), file()]);
    const id = await scan.startMenu([file(), file()], 'glovo', ' Fern ');
    expect((await menuPages(id)).map((page) => page.continues)).toEqual([false, true, false]);
    expect(await db.menus.get(id)).toMatchObject({ cafe: 'Fern', source: 'glovo' });
  });

  it('saves nothing when a picture is broken or the phone is full', async () => {
    vi.mocked(prepareMenuPicture).mockRejectedValueOnce(new PictureError());
    const broken = await scan.startMenu([file()]).catch(fileProblem);
    device.storage.estimate = async () => ({ quota: 1e9, usage: 1e9 });
    const full = await scan.startMenu([file()]).catch(fileProblem);
    device.storage.estimate = async () => ({ quota: 1e9, usage: 0 });
    const quota = Object.assign(new Error(), { name: 'QuotaExceededError' });
    vi.mocked(prepareMenuPicture).mockRejectedValueOnce(quota);
    const suddenlyFull = await scan.startMenu([file()]).catch(fileProblem);
    expect([broken, full, suddenlyFull]).toEqual(['picture', 'full', 'full']);
    expect(fileProblem(new Error('other'))).toBe('busy');
    expect(await db.menus.count()).toBe(0);
  });
});
