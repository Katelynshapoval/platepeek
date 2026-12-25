import Dexie from 'dexie';
import {
  addCost,
  addPages,
  addReadDish,
  addReadSet,
  createMenu,
  deleteMenu,
  deletePage,
  describeMenu,
  finishOld,
  markOld,
  menuPages,
  type NewPage,
} from '../data/menus';
import { db, type MenuPage, type PageProblem, type Source } from '../data/db';
import { problemOf, readMenu } from './api';
import { prepareMenuPicture } from './image';

export const MAX_PAGES = 20;

// Below this much free space, a new menu with its photos may not fit.
const NEEDED_SPACE = 40_000_000;

export class FullError extends Error {}

// Browsers report a full phone in different ways.
const isFull = (error: unknown) =>
  error instanceof FullError ||
  (error instanceof Dexie.DexieError && error.inner instanceof Dexie.QuotaExceededError) ||
  (error instanceof Error && error.name === 'QuotaExceededError');

// Checks before saving, because a half-saved menu would be useless.
async function checkSpace() {
  const { quota, usage } = (await navigator.storage?.estimate?.()) ?? {};
  if (quota && quota - (usage ?? 0) < NEEDED_SPACE) throw new FullError();
}

// Shrinks the pictures and cuts long screenshots into pieces.
async function preparePages(files: File[]): Promise<NewPage[]> {
  await checkSpace();
  const pages: NewPage[] = [];
  for (const file of files) {
    const pieces = await prepareMenuPicture(file);
    pages.push(...pieces.map((picture, index) => ({ picture, continues: index > 0 })));
  }
  return pages;
}

// Turns every kind of "phone is full" into the same error.
async function guardSpace<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    throw isFull(error) ? new FullError() : error;
  }
}

// Saves chosen pictures as a new menu, ready for reading.
export const startMenu = (files: File[], source: Source = 'photo', cafe = '') =>
  guardSpace(async () => createMenu(source, cafe, (await preparePages(files)).slice(0, MAX_PAGES)));

// Saves a web address as a new menu, ready for reading.
export const startLink = (link: string) =>
  guardSpace(async () => {
    await checkSpace();
    return createMenu('web', '', [{ link, continues: false }], link);
  });

// Adds pictures to a menu, up to the limit.
export const addToMenu = (menuId: string, files: File[]) =>
  guardSpace(async () => {
    const pages = await preparePages(files);
    const free = MAX_PAGES - (await db.pages.where({ menuId }).count());
    await addPages(menuId, pages.slice(0, Math.max(0, free)));
  });

// Menus that are being read right now, with a way to stop them.
const running = new Map<string, AbortController>();

// Reads one page and saves each dish as it arrives. Gives back what went wrong, or null.
async function readPage(page: MenuPage, signal: AbortSignal): Promise<PageProblem | null> {
  let found = 0;
  let finished = false;
  let problem: PageProblem | null = null;
  try {
    // What is known about the café by now helps to understand the next page.
    const hint = (await db.menus.get(page.menuId))?.food ?? '';
    for await (const event of readMenu(page, hint, signal)) {
      if (event.type === 'dish') {
        found++;
        await addReadDish(
          { menuId: page.menuId, pageId: page.id, continues: page.continues },
          event.dish,
        );
      } else if (event.type === 'set') {
        await addReadSet(page.menuId, event.set);
      } else if (event.type === 'cafe') {
        const { name, town = '', food = '' } = event;
        await describeMenu(page.menuId, { name, town, food });
      } else if (event.type === 'done') {
        finished = true;
        await addCost(page.menuId, event.cost);
      } else if (event.type === 'problem') problem = event.code;
    }
    if (problem && !(problem === 'unreadable' && found)) return problem;
    if (!finished) return 'busy';
    return found ? null : 'unreadable';
  } catch (error) {
    return isFull(error) ? 'busy' : problemOf(error);
  }
}

// Reads all waiting pages of a menu, one after the other so the dishes stay in order.
export async function readWaitingPages(menuId: string) {
  if (running.has(menuId)) return;
  const stop = new AbortController();
  running.set(menuId, stop);
  try {
    // A page marked as reading was interrupted, for example because the app was closed.
    await db.pages
      .where({ menuId })
      .filter((page) => page.status === 'reading')
      .modify({ status: 'waiting' });
    for (;;) {
      const page = (await menuPages(menuId)).find(({ status }) => status === 'waiting');
      if (stop.signal.aborted) return;
      if (!page) {
        const failed = await db.pages
          .where({ menuId })
          .filter(({ status }) => status === 'failed')
          .count();
        await finishOld(menuId, !failed);
        break;
      }
      await db.pages.update(page.id, { status: 'reading', problem: undefined });
      const problem = await readPage(page, stop.signal);
      if (stop.signal.aborted) return;
      await db.pages.update(page.id, problem ? { status: 'failed', problem } : { status: 'done' });
      // The next page would fail for the same reason.
      if (problem && problem !== 'unreadable') {
        await db.pages
          .where({ menuId })
          .filter(({ status }) => status === 'waiting')
          .modify({ status: 'failed', problem });
        return await finishOld(menuId, false);
      }
    }
  } finally {
    if (running.get(menuId) === stop) running.delete(menuId);
  }
  // A page added in the very last moment would otherwise wait for ever.
  if ((await menuPages(menuId)).some(({ status }) => status === 'waiting'))
    await readWaitingPages(menuId);
}

// Reads the failed pages once more. Dishes already found are not added twice.
export async function tryAgain(menuId: string) {
  await db.pages
    .where({ menuId })
    .filter(({ status }) => status === 'failed')
    .modify({ status: 'waiting' });
  await readWaitingPages(menuId);
}

// Reads the whole menu once more, for example after the app has learned something new.
export async function readAgain(menuId: string) {
  await markOld(menuId);
  await readWaitingPages(menuId);
}

function cancel(menuId: string) {
  running.get(menuId)?.abort();
  // Pages added right after stopping can be read at once.
  running.delete(menuId);
}

// Ends reading and keeps the dishes found so far.
export async function stopReading(menuId: string) {
  cancel(menuId);
  await db.pages.where({ menuId }).modify({ status: 'done' });
  await finishOld(menuId, false);
}

// Stops reading and takes new pages out again, with their dishes. Gives back a way to undo it.
export async function discardPages(menuId: string, pageIds: string[]) {
  await stopReading(menuId);
  const undo: (() => Promise<void>)[] = [];
  for (const id of pageIds) undo.unshift(await deletePage(id));
  return async () => {
    for (const bringBack of undo) await bringBack();
  };
}

// Stops reading and deletes the menu. Gives back a way to undo it.
export async function discardMenu(menuId: string) {
  cancel(menuId);
  return deleteMenu(menuId);
}
