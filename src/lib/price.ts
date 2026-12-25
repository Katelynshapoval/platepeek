// One amount inside a printed price, such as 8.50, 8,50 or 31'00.
const AMOUNT = /\d+(?:[.,'’´]\d{1,2}(?!\d))?/g;

// A price taken apart: "18 € + IVA" has the amount 18, with nothing before it and " € + IVA" after it.
export type PriceParts = { amounts: string[]; around: string[] };

export function splitPrice(price: string): PriceParts {
  const amounts = price.match(AMOUNT)?.slice(0, 3) ?? [];
  const around: string[] = [];
  let rest = price;
  for (const amount of amounts) {
    const at = rest.indexOf(amount);
    around.push(rest.slice(0, at));
    rest = rest.slice(at + amount.length);
  }
  // A menu that prints only the number gets a euro sign.
  const last = !rest.trim() && !around.some((text) => text.trim()) ? ' €' : rest;
  return {
    amounts: amounts.length ? amounts : [''],
    around: [...(amounts.length ? around : ['']), last],
  };
}

// Puts a price back together. Without any amount there is no price.
export function joinPrice({ amounts, around }: PriceParts) {
  const filled = amounts.filter(Boolean);
  if (!filled.length) return '';
  // With one of two sizes gone, the signs between them mean nothing any more.
  if (filled.length < amounts.length) return filled.map((amount) => `${amount} €`).join(' / ');
  return amounts.map((amount, index) => around[index]! + amount).join('') + around.at(-1)!;
}

// Keeps only what can be an amount: up to five digits, one comma or point, and two digits after it.
export function cleanAmount(typed: string) {
  const text = typed.replace(/['’´]/g, ',').replace(/[^\d.,]/g, '');
  // In "1.234,50" only the last sign separates the cents.
  const both = text.includes('.') && text.includes(',');
  const last = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','));
  const at = both ? last : text.search(/[.,]/);
  if (at < 0) return text.slice(0, 5);
  const whole = text.slice(0, at).replace(/\D/g, '').slice(0, 5);
  return `${whole || '0'}${text[at]}${text
    .slice(at + 1)
    .replace(/\D/g, '')
    .slice(0, 2)}`;
}

// "8," was not finished, so it becomes "8".
export const finishAmount = (amount: string) => amount.replace(/[.,]$/, '');

// The sign to show in the field. Menus from other countries keep theirs.
export const currencyOf = (price: string) => /[$£¥₴]|zł|CHF/.exec(price)?.[0] ?? '€';

// The extra charge of a dish in a set menu, always written the same way: "Supl. 4 €" becomes "+4 €".
export function extraCharge(price: string) {
  const { amounts } = splitPrice(price);
  const amount = amounts[0];
  if (!amount || amounts.length > 1) return price;
  const sign = currencyOf(price);
  const before = price.includes(sign) && price.indexOf(sign) < price.indexOf(amount);
  return before ? `+${sign}${amount}` : `+${amount} ${sign}`;
}
