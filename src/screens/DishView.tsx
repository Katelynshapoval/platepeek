import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Button, CoverBackButton } from '../components/Button';
import { Flower, Wave } from '../components/Decoration';
import { Ingredients } from '../components/Ingredients';
import { MyThings } from '../components/MyThings';
import { Actions, Band, Page, SideBySide } from '../components/Page';
import { PhotoStrip } from '../components/PhotoStrip';
import { Reviews, ReviewsLink } from '../components/Reviews';
import { db, type Dish } from '../data/db';
import { toggleFavourite } from '../lib/favourites';
import { beat } from '../lib/motion';
import { goBack, useOnline } from '../lib/navigation';
import { usePhotoSource } from '../lib/photo-source';
import { wantPhotos } from '../lib/photos';
import { ExtraCharge } from '../components/ExtraCharge';
import { priceLabel } from '../lib/text';
import { t } from '../lib/i18n';

// One dish from a menu, with its photos, price and note.
export function DishView({ dish }: { dish: Dish }) {
  const online = useOnline();
  const waiting = dish.photoState === 'waiting' && online;
  // Asks for photos if the dish was opened before the list could do it.
  useEffect(() => {
    if (waiting) wantPhotos(dish.id);
  }, [waiting, dish.id]);

  // The line about the photo follows the one on the screen.
  const [at, setAt] = useState(0);
  const photo = usePhotoSource(dish.photoIds[Math.min(at, dish.photoIds.length - 1)]);

  const set = useLiveQuery(() => (dish.setId ? db.sets.get(dish.setId) : undefined), [dish.setId]);

  const back = dish.setId
    ? `/set/${dish.setId}`
    : dish.menuId
      ? `/menu/${dish.menuId}`
      : '/favourites';
  // In a set menu, the price is only an extra charge, which stands next to the fixed price.
  const price = dish.setId ? '' : priceLabel(dish);
  // For example "€8.50 at Café Marlow", or only the part that is known.
  const where = [price, dish.cafe && t(price ? 'at {cafe}' : 'At {cafe}', { cafe: dish.cafe })]
    .filter(Boolean)
    .join(' ');
  const reviews = dish.reviews ?? [];
  // Three parts in three colours: the dish, what guests say, and what only the owner sees.
  return (
    <Page title={dish.name} tone="cream" top="sage">
      <div className="relative">
        <PhotoStrip dish={dish} waiting={waiting} at={at} onAt={setAt} source={photo?.label} />
        <Wave tone="sage" shape={1} />
        <CoverBackButton onClick={() => goBack(back)} />
        <Flower color="cream" className="absolute right-6 bottom-0" />
      </div>
      <Band tone="sage" next={reviews.length ? 'peach' : 'cream'} className="px-5 pt-2">
        <h1 className="script text-title wrap-break-word">{dish.name}</h1>
        {where && <p className="mt-1.5 text-price font-extrabold tabular-nums">{where}</p>}
        {set && (
          <p className="mt-1.5">
            {t('Part of')} <strong>{set.name}</strong>
            {set.price && `, ${set.price}`}
          </p>
        )}
        {dish.setId && dish.price && <ExtraCharge price={dish.price} />}
        <ReviewsLink reviews={reviews} />
        {dish.description && <p className="mt-3 wrap-break-word">{dish.description}</p>}
        {/* Ingredients that are not on the menu are marked as a guess */}
        <Ingredients
          title={dish.printed ? t('Made with') : t('Usually made with')}
          text={dish.ingredients}
        />
        {photo?.note && <p className="mt-5 text-sm">{photo.note}</p>}
      </Band>
      {!!reviews.length && (
        <Band tone="peach" next="cream" shape={1}>
          <Reviews reviews={reviews} />
        </Band>
      )}
      <MyThings dish={dish} />
      {/* Edit and heart always stay in reach of the thumb */}
      <Actions tone="cream">
        <SideBySide>
          <Button icon="edit" to={`/dish/${dish.id}/edit`}>
            {t('Edit')}
          </Button>
          <Button
            look="main"
            icon="heart"
            iconFilled={dish.saved === 1}
            aria-pressed={dish.saved === 1}
            onClick={(event) => {
              if (!dish.saved) beat(event.currentTarget);
              void toggleFavourite(dish);
            }}
          >
            {dish.saved ? t('Saved') : t('Save')}
          </Button>
        </SideBySide>
      </Actions>
    </Page>
  );
}
