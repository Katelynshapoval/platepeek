import type { ReactNode } from 'react';
import type { Dish } from '../data/db';
import { go, useOnline } from '../lib/navigation';
import { priceLabel } from '../lib/text';
import { usePhotosInView } from '../lib/use-photos-in-view';
import { DishPicture } from './DishPicture';
import { HeartButton } from './HeartButton';

type Props = { dish: Dish; detail?: ReactNode };

// One dish in a list, with its photo, price and heart.
export function DishRow({ dish, detail }: Props) {
  const ref = usePhotosInView(dish);
  const online = useOnline();
  const searching = dish.photoState === 'waiting' && online;
  const hasPhoto = dish.photoIds.length > 0;
  // No photo, and none on its way.
  const missing = !hasPhoto && !searching;
  return (
    <div ref={ref} className="flex items-center gap-3.5 rounded-card bg-milk py-2 pr-1.5 pl-2">
      <button
        type="button"
        onClick={() => go(missing ? `/dish/${dish.id}/photos` : `/dish/${dish.id}`)}
        className="flex min-w-0 flex-1 press items-center gap-3.5 text-left"
      >
        <DishPicture dish={dish} className="h-[96px] w-[116px] shrink-0 rounded-button" />
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold wrap-break-word">{dish.name}</span>
          {detail && <span className="block">{detail}</span>}
          <span className="block tabular-nums">{priceLabel(dish)}</span>
          {!hasPhoto && searching && <span className="block">Finding a photo</span>}
          {missing && (
            <span className="mt-1 block font-extrabold underline underline-offset-3">
              Find a photo
            </span>
          )}
        </span>
      </button>
      {/* Outside the big button, so a tap on the heart does not open the dish */}
      <HeartButton dish={dish} />
    </div>
  );
}
