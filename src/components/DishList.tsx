import type { Dish } from '../data/db';
import { go } from '../lib/navigation';
import { useLayout } from '../lib/layout';
import { priceLabel } from '../lib/text';
import { usePhotosInView } from '../lib/use-photos-in-view';
import { DishPicture } from './DishPicture';
import { DishRow } from './DishRow';
import { ExtraCharge } from './ExtraCharge';
import { HeartButton } from './HeartButton';
import { StarLine } from './Reviews';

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
