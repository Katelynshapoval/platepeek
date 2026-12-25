import { beforeEach, describe, expect, it } from 'vitest';
import { setLanguage, t } from '../../src/lib/i18n';
import {
  cleanAmount,
  currencyOf,
  extraCharge,
  finishAmount,
  joinPrice,
  splitPrice,
} from '../../src/lib/price';
import { count, longDate, menuName } from '../../src/lib/text';
import { useBrowser } from './browser';

beforeEach(() => {
  useBrowser();
  setGlobalPage();
  setLanguage('en');
});

// The language is also written on the page, which does not exist here.
const setGlobalPage = () =>
  Object.assign(globalThis, { document: { documentElement: { lang: '' } } });

// Changes the first amount of a price, as the number pad does.
const change = (price: string, amount: string, index = 0) => {
  const parts = splitPrice(price);
  parts.amounts[index] = amount;
  return joinPrice(parts);
};

describe('prices', () => {
  it('gives back every printed price unchanged', () => {
    for (const price of [
      '€8.50',
      '18 € + IVA',
      '6.00/12.00 €',
      '4,00 | 20,00 €',
      "31'00 €",
      '1200 €',
      '12 € por persona',
    ])
      expect(joinPrice(splitPrice(price)), price).toBe(price);
  });

  it('changes only the amount', () => {
    expect(change('18 € + IVA', '19,50')).toBe('19,50 € + IVA');
    expect(change('6.00/12.00 €', '13', 1)).toBe('6.00/13 €');
    expect(change('€8.50', '9')).toBe('€9');
  });

  it('adds the euro sign to a bare number, and nothing to an empty field', () => {
    expect(change('', '7,5')).toBe('7,5 €');
    expect(change('7.50', '8')).toBe('8 €');
    expect(change('18 € + IVA', '')).toBe('');
    expect(change('6/12 €', '')).toBe('12 €');
  });

  it('accepts only what can be an amount', () => {
    for (const [typed, kept] of [
      ['abc', ''],
      ['12a', '12'],
      ['€1', '1'],
      ['8,505', '8,50'],
      ['8.5.0', '8.50'],
      [',5', '0,5'],
      ['-3', '3'],
      ['1.234,50', '1234,50'],
      ['1234567', '12345'],
    ])
      expect(cleanAmount(typed!), typed).toBe(kept);
    expect(finishAmount('8,')).toBe('8');
  });

  it('shows the sign that is printed, and otherwise a euro', () => {
    expect([currencyOf(''), currencyOf('£5'), currencyOf('5 zł')]).toEqual(['€', '£', 'zł']);
  });
});

describe('languages', () => {
  it('writes texts, amounts and dates in Spanish', () => {
    const createdAt = new Date(2026, 4, 3).getTime();
    setLanguage('es');
    expect(t('Save {name}', { name: 'Paella' })).toBe('Guardar Paella');
    expect([count(1, 'dish'), count(3, 'dish')]).toEqual(['1 plato', '3 platos']);
    expect(longDate(createdAt)).toBe('3 de mayo');
    expect(menuName({ cafe: '', createdAt })).toBe('Carta del 3 de mayo');
    setLanguage('en');
    expect(menuName({ cafe: '', createdAt })).toBe('Menu from 3 May');
  });

  it('leaves names with special signs as they are', () => {
    expect(t('Save {name}', { name: '$& {name} $1' })).toBe('Save $& {name} $1');
  });
});

describe('extra charges in set menus', () => {
  it('writes all of them the same way', () => {
    for (const price of ['+4 €', '(+4€)', 'Supl. 4 €', 'suplemento +4 €', '4 €', '4'])
      expect(extraCharge(price)).toBe('+4 €');
    expect(extraCharge('+€2.50')).toBe('+€2.50');
    expect(extraCharge('+3,50 €')).toBe('+3,50 €');
    expect(extraCharge('según peso')).toBe('según peso');
  });
});
