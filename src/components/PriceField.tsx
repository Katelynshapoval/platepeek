import { useState } from 'react';
import { cleanAmount, currencyOf, finishAmount, joinPrice, splitPrice } from '../lib/price';
import { INPUT, LABEL } from './Form';
import { t } from '../lib/i18n';

type Props = {
  label: string;
  value: string;
  onValue: (price: string) => void;
  className?: string;
};

// A price with the number pad of the phone. Only the amounts can be changed, so a printed
// "+ IVA" or "per person" is never lost.
export function PriceField({ label, value, onValue, className = '' }: Props) {
  // The words around the amounts stay as they were when the page opened.
  const [parts, setParts] = useState(() => splitPrice(value));
  const sign = currencyOf(value);
  const extra = parts.around
    .join(' ')
    .replaceAll(sign, '')
    .replace(/[\s/|]+/g, ' ')
    .trim();

  const change = (index: number, amount: string) => {
    const amounts = parts.amounts.map((old, place) => (place === index ? amount : old));
    setParts({ ...parts, amounts });
    onValue(joinPrice({ ...parts, amounts: amounts.map(finishAmount) }));
  };

  return (
    <div className={`min-w-0 ${parts.amounts.length > 1 ? 'w-full' : className}`}>
      <div className="flex gap-2.5">
        {parts.amounts.map((amount, index) => (
          <label key={index} className="block min-w-0 flex-1">
            <span className={LABEL}>{index ? `${label} ${index + 1}` : label}</span>
            <span className="relative block">
              <input
                inputMode="decimal"
                autoComplete="off"
                placeholder={t('9.50')}
                value={amount}
                onChange={(event) => change(index, cleanAmount(event.target.value))}
                className={`${INPUT} h-13.5 pr-9 tabular-nums`}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center font-extrabold text-green"
              >
                {sign}
              </span>
            </span>
          </label>
        ))}
      </div>
      {extra && <span className="mt-1.5 block text-sm">{extra}</span>}
    </div>
  );
}
