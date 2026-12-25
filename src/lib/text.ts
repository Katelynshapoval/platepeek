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
const CAPITALS = /^(BBQ|BLT|DO|DOP|IGP|IPA|AOVE|II|III|IV|VIP|XL|XXL)$/;

// True for text printed in capitals. "4 QUESOS" is, and "Tartar COLETTE con pan" is not.
function isShouted(text: string) {
  const letters = text.match(/\p{L}/gu) ?? [];
  const large = letters.filter((letter) => letter !== letter.toLowerCase());
  return letters.length > 2 && large.length / letters.length > 0.7;
}

const upperFirst = (text: string) =>
  text.replace(/^[^\p{L}\p{N}]*\p{L}/u, (start) => start.toUpperCase());

// Writes printed text the normal way: "CRÊPES SALADAS" becomes "Crêpes saladas".
export function calmText(text: string) {
  const calm = isShouted(text)
    ? text.replace(/\p{L}+/gu, (word) => (CAPITALS.test(word) ? word : word.toLowerCase()))
    : text;
  return upperFirst(calm.trim());
}

const SMALL_WORDS = /^(a|al|and|con|d|da|de|del|di|du|e|el|en|et|l|la|las|le|les|los|of|the|y)$/i;

// The name of a café keeps a capital on every word: "RESTAURANTE LA CASA" becomes "Restaurante la Casa".
export const calmName = (name: string) =>
  isShouted(name)
    ? upperFirst(
        name
          .toLowerCase()
          .replace(/\p{L}+/gu, (word) =>
            SMALL_WORDS.test(word) ? word : word[0]!.toUpperCase() + word.slice(1),
          ),
      )
    : name.trim();

// Writes one ingredient neatly: "JAMÓN IBÉRICO" and "jamón ibérico" both start with one capital.
function neat(item: string) {
  const text = item
    .trim()
    // A dash or a number in front comes from a copied list.
    .replace(/^(?:[-–—*·]\s*|\d+[.)]\s+)/, '')
    .replace(/\s+/g, ' ')
    .replace(/\.$/, '');
  const shouted = text === text.toUpperCase();
  const calm = text.replace(/\p{L}+/gu, (word) =>
    !CAPITALS.test(word) && (shouted || (word.length > 3 && word === word.toUpperCase()))
      ? word.toLowerCase()
      : word,
  );
  // After an amount, as in "200 g de arroz", no capital is needed.
  return upperFirst(calm);
}

// Splits ingredients into neat items, without repeats. A comma in "1,5 %" or in brackets stays.
export function ingredientList(text: string) {
  const items = new Map<string, string>();
  // In "leche,2 huevos" the comma stands between two items, although a number follows.
  const spaced = text.replace(/(\D),(?=\d)/g, '$1, ');
  for (const part of spaced.split(/(?:,(?!\d)|[;\n•]|\s\+\s)(?![^(]*\))/)) {
    const item = neat(part);
    const key = toKey(item);
    if (/\p{L}/u.test(item) && !items.has(key)) items.set(key, item);
  }
  return [...items.values()];
}

// Writes typed ingredients as one neat line. A list often ends in "tomate y cebolla", which are two.
export function tidyIngredients(text: string) {
  const items = ingredientList(text);
  const last = items.at(-1) ?? '';
  // "Pan con tomate y queso" is one thing.
  if (!/\(|\s(con|with)\s/i.test(last)) items.splice(-1, 1, ...last.split(/\s(?:y|e|and)\s/i));
  return ingredientList(items.join('\n')).join(', ');
}

// No ingredient has a longer name, so a longer one is a list without commas.
const LONGEST = 60;

// Says what is wrong with typed ingredients, or nothing if they are fine.
export function ingredientsProblem(text: string) {
  const items = ingredientList(text);
  if (text.trim() && !items.length) return t('Write it in words, for example eggs, tomato.');
  if (items.some((item) => item.length > LONGEST)) return t('Put a comma between the ingredients.');
  return '';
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

// Delivery apps keep their menus away from other apps, so a link to them is of no use.
export const isDelivery = (link: string) =>
  /(^|\.)(glovoapp\.com|glovo\.go\.link|ubereats\.com)$/i.test(new URL(link).hostname);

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
  review: ['{n} review', '{n} reviews'],
  search: ['{n} search', '{n} searches'],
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
