import type { ReactNode } from 'react';
import type { Dish } from '../data/db';
import { deleteDish } from '../data/menus';
import { go, useOnline } from '../lib/navigation';
import { ingredientList, priceLabel } from '../lib/text';
import { deleteWithToast } from '../lib/toast';
import { usePhotosInView } from '../lib/use-photos-in-view';
import { DishPicture } from './DishPicture';
import { ExtraCharge } from './ExtraCharge';
import { HeartButton } from './HeartButton';
import { StarLine } from './Reviews';
import { SwipeToDelete } from './SwipeToDelete';
import { t } from '../lib/i18n';

type Props = {
  dish: Dish;
  detail?: ReactNode;
};

// One dish in a list, with its photo, price and heart.
export function DishRow({ dish, detail }: Props) {
  const ref = usePhotosInView(dish);
  const online = useOnline();
  const searching = dish.photoState === 'waiting' && online;
  const hasPhoto = dish.photoIds.length > 0;
  // Without a picture on purpose. The photo search is one tap further, on the page of the dish.
  const plain = !hasPhoto && dish.photoState === 'off';
  // No photo, and none on its way.
  const missing = !hasPhoto && !searching && !plain;
  // One short line about what it is, because a name like "Duo" says nothing.
  const about =
    dish.description || (dish.printed ? ingredientList(dish.ingredients).join(', ') : '');
  return (
    <SwipeToDelete
      name={dish.name}
      className="rounded-card"
      onDelete={() => void deleteWithToast(() => deleteDish(dish.id), t('Dish deleted'))}
    >
      <div ref={ref} className="flex items-center gap-3.5 rounded-card bg-milk py-2 pr-1.5 pl-2">
        <button
          type="button"
          onClick={() => go(missing ? `/dish/${dish.id}/photos` : `/dish/${dish.id}`)}
          className="flex min-w-0 flex-1 press items-center gap-3.5 text-left"
        >
          {!plain && (
            <DishPicture dish={dish} className="h-[96px] w-[116px] shrink-0 rounded-button" />
          )}
          <span className={`min-w-0 flex-1 ${plain ? 'py-1.5 pl-2' : ''}`}>
            <span className="block font-extrabold wrap-break-word">{dish.name}</span>
            {detail && <span className="block">{detail}</span>}
            {!detail && about && <span className="line-clamp-2 text-sm">{about}</span>}
            {dish.setId && dish.price ? (
              <ExtraCharge price={dish.price} />
            ) : (
              <span className="block tabular-nums">{priceLabel(dish)}</span>
            )}
            {!!dish.reviews?.length && <StarLine reviews={dish.reviews} />}
            {/* The turning flower shows it, and an extra line would make the list jump later */}
            {!hasPhoto && searching && <span className="sr-only">{t('Finding a photo')}</span>}
            {missing && (
              <span className="mt-1 block font-extrabold underline underline-offset-3">
                {t('Find a photo')}
              </span>
            )}
          </span>
        </button>
        {/* Outside the big button, so a tap on the heart does not open the dish */}
        <HeartButton dish={dish} />
      </div>
    </SwipeToDelete>
  );
}
