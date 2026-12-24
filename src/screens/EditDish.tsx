import { useState } from 'react';
import { Button, PILL } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { DishPicture } from '../components/DishPicture';
import { Chips, Field, Form } from '../components/Form';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import type { Dish } from '../data/db';
import { deleteDish, editDish } from '../data/menus';
import { DISH_CATEGORIES } from '../lib/categories';
import { go, goBack, replaceWith } from '../lib/navigation';
import { saveWithToast } from '../lib/toast';

// Corrects what the AI read, or removes the dish.
export function EditDish({ dish }: { dish: Dish }) {
  const [name, setName] = useState(dish.name);
  const [price, setPrice] = useState(dish.price);
  const [ingredients, setIngredients] = useState(dish.ingredients);
  const [kind, setKind] = useState(dish.kind);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const back = `/dish/${dish.id}`;

  // Everything in the form, with the old name if the field is empty.
  const changes = () => ({
    name: name.trim() || dish.name,
    price: price.trim(),
    ingredients: ingredients.trim(),
    kind,
    // Ingredients typed by hand are no longer a guess.
    printed: dish.printed || ingredients.trim() !== dish.ingredients,
  });

  const save = async () => {
    if (!name.trim()) {
      setError('The dish needs a name.');
      return;
    }
    if (await saveWithToast(() => editDish(dish.id, changes()), 'Changes saved')) goBack(back);
  };

  return (
    <Page title="Edit this dish" tone="cream" top="peach">
      <Form onSubmit={() => void save()} className="flex flex-1 flex-col">
        <Band tone="peach" next="cream" shape={1}>
          <PageTitle title="Edit this dish" tone="peach" back={back} />
          <div className="relative mx-5">
            <DishPicture dish={dish} className="h-47.5 w-full rounded-photo" />
            <button
              type="button"
              className={`${PILL} absolute right-3 bottom-3`}
              onClick={async () => {
                // Keeps what was typed so far.
                await editDish(dish.id, changes());
                go(`/dish/${dish.id}/photos`);
              }}
            >
              <Icon name="camera" />
              {dish.photoIds.length ? 'Change photo' : 'Find a photo'}
            </button>
          </div>
        </Band>
        <div className="flex flex-col gap-3.5 px-5 pt-4 pb-4">
          {/* Name and price share a line */}
          <div className="flex gap-2.5">
            <Field label="Name" value={name} onValue={setName} error={error} className="flex-1" />
            <Field
              label="Price"
              value={price}
              onValue={setPrice}
              maxLength={40}
              className="w-3/10"
            />
          </div>
          <Field label="Made with" value={ingredients} maxLength={400} onValue={setIngredients} />
          <Chips
            label="Category"
            options={DISH_CATEGORIES}
            value={kind === 'home' ? '' : kind}
            onValue={setKind}
          />
        </div>
        {/* Removing asks first, in the place of the buttons */}
        <Actions tone="cream">
          {asking ? (
            <Confirm
              question="Remove this dish?"
              yes="Remove"
              onNo={() => setAsking(false)}
              onYes={() => {
                replaceWith(dish.menuId ? `/menu/${dish.menuId}` : '/favourites');
                void saveWithToast(() => deleteDish(dish.id), 'Dish removed');
              }}
            >
              {dish.note && 'Your note about it is deleted too. '}You can’t undo this.
            </Confirm>
          ) : (
            <SideBySide>
              <Button onClick={() => setAsking(true)}>Remove dish</Button>
              <Button look="main" type="submit">
                Save changes
              </Button>
            </SideBySide>
          )}
        </Actions>
      </Form>
    </Page>
  );
}
