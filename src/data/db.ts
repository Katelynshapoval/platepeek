import Dexie, { type EntityTable } from 'dexie';
import type {
  FoundPhoto,
  GuestPhoto,
  Place,
  ProblemCode,
  ReadDish,
  Review,
} from '../../shared/types';
import { calmName, calmText } from '../lib/text';

export type Source = 'photo' | 'glovo' | 'ubereats' | 'web';
export type Kind = ReadDish['kind'] | 'home';

// A scanned menu.
export type Menu = {
  id: string;
  cafe: string;
  source: Source;
  createdAt: number;
  // What the café serves, such as "crêpes". It decides which photos are searched.
  food: string;
  // True once the person typed it, so the AI no longer changes it.
  foodByHand: boolean;
  town: string;
  // True if the person wants the menu without suggested photos.
  noPhotos?: boolean;
  // A website or Google Maps link to look for photos at before any search. Empty once that is done.
  photoLink?: string;
  // The same link for later, so new dishes and pages can use it again.
  cafeLink?: string;
  // The café on Google Maps, with the photos and reviews of its guests, and when they were fetched.
  place?: Place & { photos: GuestPhoto[]; reviews?: Review[]; at?: number };
};

// A menu with one fixed price, such as a "menú del día". Its dishes point to it.
export type SetMenu = {
  id: string;
  menuId: string;
  order: number;
  name: string;
  price: string;
  includes: string;
  notes: string;
  old: 0 | 1;
};

// A section of Favourites that the person made.
export type Group = { id: string; name: string; order: number };

// One picture or web address of a menu. It is saved before reading, so nothing is lost if reading stops.
export type MenuPage = {
  id: string;
  menuId: string;
  order: number;
  picture?: Blob;
  link?: string;
  // True for the next piece of a long screenshot, which can start in the middle of a section.
  continues: boolean;
  status: 'waiting' | 'reading' | 'done' | 'failed';
  problem?: PageProblem;
};

export type PageProblem = ProblemCode | 'offline';

// A dish from a menu, a dish typed in, or an own meal.
export type Dish = {
  id: string;
  // Empty for own meals, typed dishes, and saved dishes whose menu was deleted.
  menuId: string;
  pageId: string;
  cafe: string;
  source: Source;
  order: number;
  name: string;
  // The name without accents and capitals, for searching and for finding repeats.
  key: string;
  price: string;
  section: string;
  // The printed text about the dish.
  description: string;
  ingredients: string;
  printed: boolean;
  kind: Kind | '';
  note: string;
  recipe: string;
  // The words that find its photos. Empty means that the name is enough.
  look: string;
  // A photo from the café's own website, which needs no search.
  webPhoto?: FoundPhoto;
  // Only for dishes of a set menu: which one, and which course.
  setId: string;
  course: number;
  // The own sections of Favourites it belongs to.
  groupIds: string[];
  // 1 while the menu is read again and this dish was not found again yet.
  old: 0 | 1;
  // Dexie cannot search by true or false, so these are 1 or 0.
  saved: 0 | 1;
  own: 0 | 1;
  savedAt: number;
  photoIds: string[];
  // The photo that the person put first. It stays there when better ones are looked for.
  picked?: string;
  // Addresses of deleted photos, so no search brings them back.
  dropped?: string[];
  // What guests wrote about this dish on Google Maps.
  reviews?: Review[];
  // Off means that no photo is wanted until the person asks for one.
  photoState: 'waiting' | 'ready' | 'none' | 'failed' | 'off';
};

// A photo of a dish, shared by all dishes with the same name.
export type Photo = {
  id: string;
  picture: Blob;
  own: boolean;
  // The address of a found photo.
  url: string;
  // How it was found, and on which website. Photos from older versions do not have these.
  from?: 'search' | 'website' | 'review';
  site?: string;
};

// Found photo addresses for one dish name, so the same dish never costs a second search.
export type Search = { key: string; photos: FoundPhoto[] };

// What reading one menu has cost, and how many searches its photos and reviews used up.
export type Cost = {
  menuId: string;
  cafe: string;
  at: number;
  pages: number;
  cost: number;
  // Missing for menus from before this was counted.
  searches?: number;
};

// Everything is saved in the browser on this phone and nowhere else.
export const db = new Dexie('platepeek') as Dexie & {
  menus: EntityTable<Menu, 'id'>;
  pages: EntityTable<MenuPage, 'id'>;
  sets: EntityTable<SetMenu, 'id'>;
  dishes: EntityTable<Dish, 'id'>;
  groups: EntityTable<Group, 'id'>;
  photos: EntityTable<Photo, 'id'>;
  searches: EntityTable<Search, 'key'>;
  costs: EntityTable<Cost, 'menuId'>;
};

// The names listed here can be searched. Other fields need no entry.
db.version(1).stores({
  menus: 'id, createdAt',
  pages: 'id, menuId',
  dishes: 'id, menuId, saved, own, key',
  photos: 'id, url',
  searches: 'key',
  costs: 'menuId, at',
});

// Version 2 adds set menus and own sections, and gives everything saved before the new fields.
db.version(2)
  .stores({ sets: 'id, menuId', groups: 'id, order' })
  .upgrade(async (saved) => {
    await saved.table('menus').toCollection().modify({ food: '', foodByHand: false, town: '' });
    await saved.table('dishes').toCollection().modify({
      description: '',
      look: '',
      setId: '',
      course: 0,
      groupIds: [],
      old: 0,
    });
    // Uploads from before the phone had its private link left empty menus behind.
    for (const id of (await saved.table('menus').toCollection().primaryKeys()) as string[]) {
      const pages = (await saved.table('pages').where({ menuId: id }).toArray()) as MenuPage[];
      const refused = pages.every(({ problem }) => problem === 'no-access');
      if (!refused || (await saved.table('dishes').where({ menuId: id }).count())) continue;
      await saved.table('pages').where({ menuId: id }).delete();
      await saved.table('menus').delete(id);
    }
  });

type Old<T> = T & Record<string, unknown>;

// Version 3 writes names without shouting capitals, and forgets searches whose photos nobody checked.
db.version(3).upgrade(async (saved) => {
  await saved.table('searches').clear();
  await saved
    .table('menus')
    .toCollection()
    .modify((menu: Old<Menu>) => {
      menu.cafe = calmName(menu.cafe ?? '');
    });
  await saved
    .table('sets')
    .toCollection()
    .modify((set: Old<SetMenu>) => {
      set.name = calmText(set.name);
    });
  await saved
    .table('dishes')
    .toCollection()
    .modify((dish: Old<Dish>) => {
      dish.cafe = calmName(dish.cafe ?? '');
      // What the person typed stays as it is.
      if (!dish.pageId) return;
      for (const field of ['name', 'section', 'description'] as const)
        dish[field] = calmText(dish[field] ?? '');
    });
  // Costs of menus that were deleted long ago were still listed in Settings.
  const menus = new Set(await saved.table('menus').toCollection().primaryKeys());
  await saved
    .table('costs')
    .filter(({ menuId }: Cost) => !menus.has(menuId))
    .delete();
});
