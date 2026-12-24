import type { Dish } from '../data/db';
import { saveDish } from '../data/menus';
import { Icon } from './Icon';

export function HeartButton({ dish }: { dish: Dish }) {
  return (
    <button
      type="button"
      aria-label={`Save ${dish.name}`}
      aria-pressed={dish.saved === 1}
      onClick={() => void saveDish(dish.id, !dish.saved)}
      className={`flex size-11.5 shrink-0 press items-center justify-center ${dish.saved ? 'text-tomato' : ''}`}
    >
      <Icon name="heart" filled={dish.saved === 1} />
    </button>
  );
}
