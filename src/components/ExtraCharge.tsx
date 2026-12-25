import { extraCharge } from '../lib/price';
import { t } from '../lib/i18n';

// What a dish costs on top of the fixed price of its set menu.
export const ExtraCharge = ({ price }: { price: string }) => (
  <span className="mt-1.5 inline-block rounded-full bg-peach px-2.5 py-0.5 text-sm font-extrabold tabular-nums">
    {t('{price} extra', { price: extraCharge(price) })}
  </span>
);
