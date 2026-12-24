import type { Kind } from '../data/db';

type Category<K extends Kind> = readonly [K, string];

// The categories a dish from a menu can have.
export const DISH_CATEGORIES = [
  ['savoury', 'Savoury'],
  ['sweet', 'Sweet'],
  ['drink', 'Drinks'],
] as const satisfies readonly Category<Kind>[];

// Own meals can also be home made.
export const MEAL_CATEGORIES = [
  ['home', 'Home made'],
  ...DISH_CATEGORIES,
] as const satisfies readonly Category<Kind>[];
