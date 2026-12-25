import { db } from './db';

// The own sections of Favourites, in the order they were made.
export const allGroups = () => db.groups.orderBy('order').toArray();

export async function addGroup(name: string) {
  const id = crypto.randomUUID();
  const last = await db.groups.orderBy('order').last();
  await db.groups.add({ id, name: name.trim(), order: (last?.order ?? -1) + 1 });
  return id;
}

export const renameGroup = (id: string, name: string) =>
  db.groups.update(id, { name: name.trim() });

// Deletes a section but none of its dishes. Gives back a way to undo it.
export async function deleteGroup(id: string) {
  const isIn = (groupIds: string[]) => groupIds.includes(id);
  const before = await db.transaction('rw', db.groups, db.dishes, async () => {
    const group = await db.groups.get(id);
    const dishes = await db.dishes.filter((dish) => isIn(dish.groupIds)).primaryKeys();
    await db.dishes
      .filter((dish) => isIn(dish.groupIds))
      .modify((dish) => void (dish.groupIds = dish.groupIds.filter((other) => other !== id)));
    await db.groups.delete(id);
    return { group, dishes };
  });
  return async () => {
    if (!before.group) return;
    await db.groups.put(before.group);
    await db.dishes
      .where('id')
      .anyOf(before.dishes)
      .modify((dish) => void dish.groupIds.push(id));
  };
}

// Puts a dish into a section or takes it out. A dish in a section is always a favourite.
export const setInGroup = (dishId: string, groupId: string, inside: boolean) =>
  db.dishes.where({ id: dishId }).modify((dish) => {
    dish.groupIds = dish.groupIds.filter((id) => id !== groupId);
    if (!inside) return;
    dish.groupIds.push(groupId);
    if (dish.saved) return;
    dish.saved = 1;
    dish.savedAt = Date.now();
  });
