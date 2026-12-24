import type { Menu, Source } from '../data/db';

// Removes accents, capitals and punctuation, so "Té Verde!" and "te verde" are the same.
export function toKey(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const APP_NAMES: Record<Source, string> = { photo: '', glovo: 'Glovo', ubereats: 'Uber Eats' };

export const appName = (source: Source) => APP_NAMES[source];

// Prices from a delivery app always say so, because the café can charge less.
export function priceLabel(dish: { price: string; source: Source }) {
  if (!dish.price) return '';
  return dish.source === 'photo' ? dish.price : `${dish.price} on ${appName(dish.source)}`;
}

export const longDate = (time: number) =>
  new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

// Says "Today" or "Yesterday" where possible.
export function dayName(time: number) {
  const day = (value: number) => new Date(value).toDateString();
  if (day(time) === day(Date.now())) return 'Today';
  if (day(time) === day(Date.now() - 86_400_000)) return 'Yesterday';
  return longDate(time);
}

// A menu without a café name is named after its day.
export const menuName = (menu: Pick<Menu, 'cafe' | 'createdAt'>) =>
  menu.cafe || `Menu from ${longDate(menu.createdAt)}`;

// Writes an amount with the right word, such as "1 dish" or "3 dishes".
export const count = (
  amount: number,
  one: string,
  many = `${one}${one.endsWith('sh') ? 'es' : 's'}`,
) => `${amount} ${amount === 1 ? one : many}`;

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
