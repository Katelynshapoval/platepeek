import Dexie, { type EntityTable } from 'dexie';
import type { FoundPhoto, ProblemCode, ReadDish } from '../../shared/types';

export type Source = 'photo' | 'glovo' | 'ubereats';
export type Kind = ReadDish['kind'] | 'home';

// A scanned menu.
export type Menu = {
  id: string;
  cafe: string;
  source: Source;
  createdAt: number;
};

// One picture of a menu. It is saved before reading, so nothing is lost if reading stops.
export type MenuPage = {
  id: string;
  menuId: string;
  order: number;
  picture: Blob;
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
  ingredients: string;
  printed: boolean;
  kind: Kind | '';
  note: string;
  recipe: string;
  // Dexie cannot search by true or false, so these are 1 or 0.
  saved: 0 | 1;
  own: 0 | 1;
  savedAt: number;
  photoIds: string[];
  photoState: 'waiting' | 'ready' | 'none' | 'failed';
};

// A photo of a dish, shared by all dishes with the same name.
export type Photo = {
  id: string;
  picture: Blob;
  own: boolean;
  // Where a found photo came from.
  url: string;
};

// Found photo addresses for one dish name, so the same dish never costs a second search.
export type Search = { key: string; photos: FoundPhoto[] };

// What reading one menu has cost.
export type Cost = { menuId: string; cafe: string; at: number; pages: number; cost: number };

// Everything is saved in the browser on this phone and nowhere else.
export const db = new Dexie('platepeek') as Dexie & {
  menus: EntityTable<Menu, 'id'>;
  pages: EntityTable<MenuPage, 'id'>;
  dishes: EntityTable<Dish, 'id'>;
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
