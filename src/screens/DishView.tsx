import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Button, FileButton, PILL, CoverBackButton } from '../components/Button';
import { Flower, Wave } from '../components/Decoration';
import { GroupCard } from '../components/GroupCard';
import { Ingredients } from '../components/Ingredients';
import { NoteCard } from '../components/NoteCard';
import { Actions, Page, SideBySide } from '../components/Page';
import { PhotoStrip } from '../components/PhotoStrip';
import { Reviews, ReviewsLink } from '../components/Reviews';
import { db, type Dish } from '../data/db';
import { toggleFavourite } from '../lib/favourites';
import { beat } from '../lib/motion';
import { goBack, useOnline } from '../lib/navigation';
import { addOwnPhoto, wantPhotos } from '../lib/photos';
import { ExtraCharge } from '../components/ExtraCharge';
import { priceLabel } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { toast } from '../lib/toast';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

// One dish from a menu, with its photos, price and note.
export function DishView({ dish }: { dish: Dish }) {
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const online = useOnline();
  const waiting = dish.photoState === 'waiting' && online;
  // Asks for photos if the dish was opened before the list could do it.
  useEffect(() => {
    if (waiting) wantPhotos(dish.id);
  }, [waiting, dish.id]);

  const addPhoto = async ([file]: File[]) => {
    try {
      if (!file) return;
      await addOwnPhoto(dish.id, file);
      toast(t('Photo added'));
    } catch (error) {
      setProblem(fileProblem(error));
    }
  };

  const set = useLiveQuery(() => (dish.setId ? db.sets.get(dish.setId) : undefined), [dish.setId]);

  const back = dish.setId
    ? `/set/${dish.setId}`
    : dish.menuId
      ? `/menu/${dish.menuId}`
      : '/favourites';
  if (problem)
    return <Problem problem={problem} back={`/dish/${dish.id}`} onRetry={() => setProblem(null)} />;

  // In a set menu, the price is only an extra charge, which stands next to the fixed price.
  const price = dish.setId ? '' : priceLabel(dish);
  // For example "€8.50 at Café Marlow", or only the part that is known.
  const where = [price, dish.cafe && t(price ? 'at {cafe}' : 'At {cafe}', { cafe: dish.cafe })]
    .filter(Boolean)
    .join(' ');
  return (
    <Page title={dish.name} tone="sage">
      <div className="relative">
        <PhotoStrip dish={dish} waiting={waiting} />
        <Wave tone="sage" shape={1} />
        <CoverBackButton onClick={() => goBack(back)} />
        <FileButton
          icon="camera"
          className={`${PILL} absolute! top-4 right-3.5`}
          onFiles={(files) => void addPhoto(files)}
        >
          {t('Add my photo')}
        </FileButton>
        <Flower color="cream" className="absolute right-6 bottom-0" />
      </div>
      <div className="px-5 pt-2 pb-16">
        <h1 className="script text-title wrap-break-word">{dish.name}</h1>
        {where && <p className="mt-1.5 text-price font-extrabold tabular-nums">{where}</p>}
        {set && (
          <p className="mt-1.5">
            {t('Part of')} <strong>{set.name}</strong>
            {set.price && `, ${set.price}`}
          </p>
        )}
        {dish.setId && dish.price && <ExtraCharge price={dish.price} />}
        <ReviewsLink reviews={dish.reviews ?? []} />
        {dish.description && <p className="mt-3 wrap-break-word">{dish.description}</p>}
        {/* Ingredients that are not on the menu are marked as a guess */}
        <Ingredients
          title={dish.printed ? t('Made with') : t('Usually made with')}
          text={dish.ingredients}
        />
        <NoteCard dish={dish} />
        <GroupCard dish={dish} />
        <Reviews reviews={dish.reviews ?? []} />
      </div>
      {/* Edit and heart always stay in reach of the thumb */}
      <Actions tone="cream" icing>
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
