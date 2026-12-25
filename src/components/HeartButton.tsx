import type { Dish } from '../data/db';
import { toggleFavourite } from '../lib/favourites';
import { beat } from '../lib/motion';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

// The heart that puts a dish into Favourites or takes it out.
export function HeartButton({ dish }: { dish: Dish }) {
  return (
    <button
      type="button"
      aria-label={t('Save {name}', { name: dish.name })}
      aria-pressed={dish.saved === 1}
      onClick={(event) => {
        if (!dish.saved) beat(event.currentTarget);
        void toggleFavourite(dish);
      }}
      className={`flex size-11.5 shrink-0 press items-center justify-center ${dish.saved ? 'text-tomato' : ''}`}
    >
      <Icon name="heart" filled={dish.saved === 1} />
    </button>
  );
}
