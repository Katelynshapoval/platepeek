import { useState } from 'react';
import { Button, CoverBackButton, WebButton } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { Flower, Wave } from '../components/Decoration';
import { Actions, Page, SideBySide } from '../components/Page';
import { GroupCard } from '../components/GroupCard';
import { NoteCard } from '../components/NoteCard';
import { Photo, PhotoLabel } from '../components/Photo';
import type { Dish } from '../data/db';
import { deleteDish } from '../data/menus';
import { goBack, replaceWith } from '../lib/navigation';
import { safeLink } from '../lib/text';
import { openDishPhotos } from '../lib/dish-photos';
import { deleteWithToast } from '../lib/toast';
import { t } from '../lib/i18n';

// A meal that was added by hand, with its recipe link.
export function OwnMeal({ meal }: { meal: Dish }) {
  const [asking, setAsking] = useState(false);
  const [photo] = meal.photoIds;
  // The link is checked again here, because it becomes something to tap.
  const recipe = safeLink(meal.recipe);
  const where = [meal.price, meal.cafe].filter(Boolean).join(', ');
  return (
    <Page title={meal.name} tone="sage">
      <div className="relative">
        {photo ? (
          <button
            type="button"
            aria-label={t('Open the photo')}
            className="block w-full"
            onClick={() => openDishPhotos(meal)}
          >
            <Photo
              id={photo}
              alt={meal.name}
              dish={meal.id}
              className="h-110 max-h-[50dvh] w-full"
            />
          </button>
        ) : (
          <div className="flex h-60 items-center justify-center bg-leaf">{t('No photo yet')}</div>
        )}
        {photo && <PhotoLabel className="absolute bottom-14 left-5">{t('My photo')}</PhotoLabel>}
        <Wave tone="sage" shape={1} />
        <CoverBackButton onClick={() => goBack('/favourites')} />
        <Flower color="cream" className="absolute right-6 bottom-0" />
      </div>
      <div className="px-5 pt-2 pb-16">
        <h1 className="script text-title wrap-break-word">{meal.name}</h1>
        {where && <p className="mt-1.5 text-price font-extrabold wrap-break-word">{where}</p>}
        {meal.ingredients && (
          <div className="mt-3">
            <h2 className="font-extrabold">{t('Made with')}</h2>
            <p className="wrap-break-word">{meal.ingredients}</p>
          </div>
        )}
        {recipe && (
          <div className="mt-4 flex">
            <WebButton look="milk" icon="link" href={recipe}>
              {t('Open recipe')}
            </WebButton>
          </div>
        )}
        {/* The same note card as on a dish from a menu */}
        <NoteCard dish={meal} />
        <GroupCard dish={meal} />
      </div>
      {/* Deleting asks first, in the place of the buttons */}
      <Actions tone="cream" icing>
        {asking ? (
          <Confirm
            question={t('Delete this meal?')}
            yes={t('Delete')}
            onNo={() => setAsking(false)}
            onYes={async () => {
              await replaceWith('/favourites');
              await deleteWithToast(() => deleteDish(meal.id), t('Meal deleted'));
            }}
          >
            {t('Your photo is deleted from PlatePeek too.')}
          </Confirm>
        ) : (
          <SideBySide>
            <Button onClick={() => setAsking(true)}>{t('Delete')}</Button>
            <Button look="main" icon="edit" to={`/dish/${meal.id}/edit`}>
              {t('Edit')}
            </Button>
          </SideBySide>
        )}
      </Actions>
    </Page>
  );
}
