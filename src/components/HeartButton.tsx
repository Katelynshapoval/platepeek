import type { Dish } from '../data/db';
import { toggleFavourite } from '../lib/favourites';
import { isCalm } from '../lib/motion';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

// One happy beat when something is saved. Taking a heart away stays quiet.
export function beat(button: HTMLElement) {
  if (isCalm()) return;
  button
    .querySelector('svg')
    ?.animate(
      { transform: ['scale(1)', 'scale(1.3)', 'scale(0.92)', 'scale(1)'] },
      { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
}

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
