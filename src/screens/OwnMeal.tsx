import { useState } from 'react';
import { Button, RoundButton, WebButton } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { Flower, Wave } from '../components/Decoration';
import { Actions, Page, SideBySide } from '../components/Page';
import { Photo } from '../components/Photo';
import type { Dish } from '../data/db';
import { deleteDish } from '../data/menus';
import { goBack, replaceWith } from '../lib/navigation';
import { safeLink } from '../lib/text';
import { NoteCard } from './DishView';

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
          <Photo id={photo} alt={meal.name} className="h-110 w-full" />
        ) : (
          <div className="flex h-60 items-center justify-center bg-leaf">No photo yet</div>
        )}
        {photo && (
          <span className="absolute bottom-14 left-5 rounded-full bg-milk px-3 py-1.5 text-sm font-extrabold">
            My photo
          </span>
        )}
        <Wave tone="sage" shape={1} />
        <RoundButton
          icon="back"
          label="Back"
          plain
          className="absolute top-4 left-3.5 bg-cream"
          onClick={() => goBack('/favourites')}
        />
        <Flower color="cream" className="absolute right-6 bottom-0" />
      </div>
      <div className="px-5 pt-2 pb-6">
        <h1 className="script text-title wrap-break-word">{meal.name}</h1>
        {where && <p className="mt-1.5 text-price font-extrabold wrap-break-word">{where}</p>}
        {meal.ingredients && (
          <div className="mt-3">
            <h2 className="font-extrabold">Made with</h2>
            <p className="wrap-break-word">{meal.ingredients}</p>
          </div>
        )}
        {recipe && (
          <div className="mt-4 flex">
            <WebButton look="milk" icon="link" href={recipe}>
              Open recipe
            </WebButton>
          </div>
        )}
        <NoteCard dish={meal} />
      </div>
      <div className="relative mt-auto h-11">
        <Wave tone="cream" />
      </div>
      <Actions tone="cream">
        {asking ? (
          <Confirm
            question="Delete this meal?"
            yes="Delete"
            onNo={() => setAsking(false)}
            onYes={() => {
              replaceWith('/favourites');
              void deleteDish(meal.id);
            }}
          >
            Your photo is deleted from PlatePeek too. You can’t undo this.
          </Confirm>
        ) : (
          <SideBySide>
            <Button onClick={() => setAsking(true)}>Delete</Button>
            <Button look="main" icon="edit" to={`/dish/${meal.id}/edit`}>
              Edit
            </Button>
          </SideBySide>
        )}
      </Actions>
    </Page>
  );
}
