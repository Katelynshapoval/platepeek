import type { Dish, Menu, Source } from '../data/db';
import { locale, t, type Text } from './i18n';

// Removes accents, capitals and punctuation, so "Té Verde!" and "te verde" are the same.
export function toKey(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Short forms that are always written in capitals.
const CAPITALS = /^(BBQ|DO|DOP|IGP|AOVE)$/;

// Writes one ingredient neatly: "JAMÓN IBÉRICO" and "jamón ibérico" both start with one capital.
function neat(item: string) {
  const text = item.trim().replace(/\s+/g, ' ').replace(/\.$/, '');
  const shouted = text === text.toUpperCase();
  const calm = text.replace(/\p{L}+/gu, (word) =>
    !CAPITALS.test(word) && (shouted || (word.length > 3 && word === word.toUpperCase()))
      ? word.toLowerCase()
      : word,
  );
  return calm.replace(/\p{L}/u, (letter) => letter.toUpperCase());
}

// Splits ingredients into neat items, without repeats. A comma in "1,5 %" or in brackets stays.
export function ingredientList(text: string) {
  const items = new Map<string, string>();
  for (const part of text.split(/(?:,(?!\d)|[;\n•])(?![^(]*\))/)) {
    const key = toKey(part);
    if (key && !items.has(key)) items.set(key, neat(part));
  }
  return [...items.values()];
}

// The words that find a photo of a dish. "Duo" means nothing without "crêpe" in front of it.
export function lookFor(food: string, dish: Pick<Dish, 'name' | 'ingredients' | 'printed'>) {
  if (!food) return '';
  const main = dish.printed ? dish.ingredients.split(', ').slice(0, 2).join(' ') : '';
  const name = toKey(dish.name).includes(toKey(food)) ? dish.name : `${food} ${dish.name}`;
  return `${name} ${main}`.trim().slice(0, 120);
}

// Dishes with the same words share one photo search.
export const searchKey = (dish: Pick<Dish, 'name' | 'look'>) => toKey(dish.look || dish.name);

const APP_NAMES: Record<Source, string> = {
  photo: '',
  web: '',
  glovo: 'Glovo',
  ubereats: 'Uber Eats',
};

export const appName = (source: Source) => APP_NAMES[source];

// Prices from a delivery app always say so, because the café can charge less.
export function priceLabel(dish: { price: string; source: Source }) {
  if (!dish.price) return '';
  return appName(dish.source)
    ? t('{price} on {app}', { price: dish.price, app: appName(dish.source) })
    : dish.price;
}

export const longDate = (time: number) =>
  new Date(time).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });

// Says "Today" or "Yesterday" where possible.
export function dayName(time: number) {
  const day = (value: number) => new Date(value).toDateString();
  if (day(time) === day(Date.now())) return t('Today');
  if (day(time) === day(Date.now() - 86_400_000)) return t('Yesterday');
  return longDate(time);
}

// A menu without a café name is named after its day.
export const menuName = (menu: Pick<Menu, 'cafe' | 'createdAt'>) =>
  menu.cafe || t('Menu from {date}', { date: longDate(menu.createdAt) });

const COUNTED = {
  dish: ['{n} dish', '{n} dishes'],
  menu: ['{n} menu', '{n} menus'],
  'set menu': ['{n} set menu', '{n} set menus'],
  page: ['{n} page', '{n} pages'],
  note: ['{n} note', '{n} notes'],
  favourite: ['{n} favourite', '{n} favourites'],
  'guest photo': ['{n} guest photo', '{n} guest photos'],
} as const satisfies Record<string, readonly [Text, Text]>;

// Writes an amount with the right word, such as "1 dish" or "3 dishes".
export const count = (n: number, thing: keyof typeof COUNTED) =>
  t(COUNTED[thing][n === 1 ? 0 : 1], { n });

// Accepts only normal web addresses. Anything else, such as "javascript:", is refused.
export function safeLink(text: string) {
  const value = text.trim();
  if (!value) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    const isWeb = url.protocol === 'https:' || url.protocol === 'http:';
    return isWeb && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

// A Google image search for a dish, for when no photo was found.
export const googleImages = (dish: string) =>
  `https://www.google.com/search?udm=2&q=${encodeURIComponent(dish)}`;
