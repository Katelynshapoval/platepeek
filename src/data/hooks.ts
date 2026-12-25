import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';

// These give undefined while loading, and null if the item does not exist (any more).
export const useDish = (id: string) =>
  useLiveQuery(async () => (await db.dishes.get(id)) ?? null, [id]);

export const useMenu = (id: string) =>
  useLiveQuery(async () => (await db.menus.get(id)) ?? null, [id]);

export const useSet = (id: string) =>
  useLiveQuery(async () => (await db.sets.get(id)) ?? null, [id]);
