import type { Dish } from '../data/db';
import { go } from '../lib/navigation';
import { chooseLayout, useLayout } from '../lib/layout';
import { count, priceLabel } from '../lib/text';
import { usePhotosInView } from '../lib/use-photos-in-view';
import { DishPicture } from './DishPicture';
import { DishRow } from './DishRow';
import { ExtraCharge } from './ExtraCharge';
import { HeartButton } from './HeartButton';
import { Icon } from './Icon';
import { StarLine } from './Reviews';
import { t } from '../lib/i18n';

// Dishes line by line or in a grid, whatever the person chose last.
export function DishList({ dishes }: { dishes: Dish[] }) {
  const layout = useLayout();
  if (layout === 'list')
    return (
      <div className="flex flex-col gap-2.5">
        {dishes.map((dish) => (
          <DishRow key={dish.id} dish={dish} />
        ))}
      </div>
    );
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {dishes.map((dish) => (
        <DishTile key={dish.id} dish={dish} />
      ))}
    </div>
  );
}

// One dish in the grid, with a large photo.
function DishTile({ dish }: { dish: Dish }) {
  const ref = usePhotosInView(dish);
  // Without a picture on purpose, so there is no empty space for one either.
  const plain = !dish.photoIds.length && dish.photoState === 'off';
  return (
    <div ref={ref} className="relative min-w-0 pop-in rounded-card bg-milk">
      <button
        type="button"
        onClick={() => go(`/dish/${dish.id}`)}
        className="flex size-full press flex-col p-2 text-left"
      >
        {!plain && <DishPicture dish={dish} className="h-32 w-full shrink-0 rounded-button" />}
        <span
          className={`mx-1 mt-2 line-clamp-3 font-extrabold wrap-break-word ${plain ? 'pr-10' : ''}`}
        >
          {dish.name}
        </span>
        <span className="mx-1 mb-1 block tabular-nums">
          {dish.setId && dish.price ? <ExtraCharge price={dish.price} /> : priceLabel(dish)}
          {!!dish.reviews?.length && <StarLine reviews={dish.reviews} />}
        </span>
      </button>
      {/* Outside the big button, so a tap on the heart does not open the dish */}
      <div className="absolute top-3 right-3 rounded-full bg-milk">
        <HeartButton dish={dish} />
      </div>
    </div>
  );
}

// How many dishes there are, and how to look at them.
export const DishesHead = ({ amount }: { amount: number }) => (
  <div className="mb-4 flex items-center justify-between gap-3">
    <p className="font-extrabold">{count(amount, 'dish')}</p>
    <LayoutSwitch />
  </div>
);

const CHOICES = [
  ['list', 'As a list'],
  ['grid', 'As a grid'],
] as const;

// Switches between the list and the grid. The green dot slides to the choice.
function LayoutSwitch() {
  const layout = useLayout();
  return (
    <div
      role="group"
      aria-label={t('Show dishes')}
      className="relative flex shrink-0 rounded-full bg-milk p-1"
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 left-1 h-11 w-12 rounded-full bg-green transition-transform duration-200 ease-out motion-reduce:transition-none ${layout === 'grid' ? 'translate-x-12' : ''}`}
      />
      {CHOICES.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-label={t(name)}
          aria-pressed={layout === id}
          onClick={() => chooseLayout(id)}
          className={`relative flex h-11 w-12 items-center justify-center rounded-full transition-colors duration-200 ${layout === id ? 'text-milk' : ''}`}
        >
          <Icon name={id} />
        </button>
      ))}
    </div>
  );
}
