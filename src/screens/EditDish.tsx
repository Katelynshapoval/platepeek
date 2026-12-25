import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button, PILL } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { DishPicture } from '../components/DishPicture';
import { Chips, Field, Form, TextArea } from '../components/Form';
import { Icon } from '../components/Icon';
import { IngredientsField } from '../components/IngredientsField';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import { PriceField } from '../components/PriceField';
import type { Dish } from '../data/db';
import { deleteDish, editDish, menuDishes, menuSets } from '../data/menus';
import { DISH_CATEGORIES } from '../lib/categories';
import { go, goBack, replaceWith } from '../lib/navigation';
import { openDishPhotos } from '../lib/dish-photos';
import { ingredientList, ingredientsProblem, tidyIngredients } from '../lib/text';
import { deleteWithToast, saveWithToast } from '../lib/toast';
import { named, t } from '../lib/i18n';

// Corrects what the AI read, or removes the dish.
export function EditDish({ dish }: { dish: Dish }) {
  const [name, setName] = useState(dish.name);
  const [price, setPrice] = useState(dish.price);
  const neatIngredients = ingredientList(dish.ingredients).join(', ');
  const [ingredients, setIngredients] = useState(neatIngredients);
  const [description, setDescription] = useState(dish.description);
  const [section, setSection] = useState(dish.section);
  const [setId, setSetId] = useState(dish.setId);
  const [course, setCourse] = useState(String(dish.course || 1));
  // Only a menu with set menus asks where the dish belongs.
  const sets = useLiveQuery(() => (dish.menuId ? menuSets(dish.menuId) : []), [dish.menuId]);
  const mates = useLiveQuery(
    async () =>
      setId ? (await menuDishes(dish.menuId)).filter((other) => other.setId === setId) : [],
    [dish.menuId, setId],
  );
  const [kind, setKind] = useState(dish.kind);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [asking, setAsking] = useState(false);
  const back = `/dish/${dish.id}`;

  // The courses that exist already, and one more.
  const last = Math.max(0, ...(mates ?? []).map((mate) => mate.course));
  const courses = Array.from({ length: last + 1 }, (_, index) => {
    const number = String(index + 1);
    return [number, number] as const;
  });

  // Everything in the form, with the old name if the field is empty.
  const changes = () => ({
    name: name.trim() || dish.name,
    price: price.trim(),
    ingredients: ingredients === neatIngredients ? ingredients : tidyIngredients(ingredients),
    description: description.trim(),
    section: section.trim(),
    setId,
    course: setId ? Number(course) : 0,
    kind,
    // Ingredients typed by hand are no longer a guess.
    printed: dish.printed || ingredients !== neatIngredients,
  });

  const save = async () => {
    const wrong = ingredients === neatIngredients ? '' : ingredientsProblem(ingredients);
    setListError(wrong);
    setError(name.trim() ? '' : t('The dish needs a name.'));
    if (!name.trim() || wrong) return;
    if (await saveWithToast(() => editDish(dish.id, changes()), t('Changes saved'))) goBack(back);
  };

  return (
    <Page title={t('Edit this dish')} tone="cream" top="peach">
      <Form onSubmit={() => void save()} className="flex flex-1 flex-col">
        <Band tone="peach" next="cream" shape={1}>
          <PageTitle title={t('Edit this dish')} tone="peach" back={back} />
          <div className="relative mx-5">
            <button
              type="button"
              aria-label={t('Open the photo')}
              disabled={!dish.photoIds.length}
              className="block w-full"
              onClick={() => openDishPhotos(dish)}
            >
              <DishPicture dish={dish} className="h-47.5 w-full rounded-photo" />
            </button>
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
              {dish.photoIds.length ? t('Change photo') : t('Find a photo')}
            </button>
          </div>
        </Band>
        <div className="flex flex-col gap-3.5 px-5 pt-4 pb-4">
          {/* Name and price share a line */}
          <div className="flex flex-wrap gap-2.5">
            <Field
              label={t('Name')}
              value={name}
              onValue={setName}
              error={error}
              className="flex-1"
            />
            <PriceField label={t('Price')} value={price} onValue={setPrice} className="w-3/10" />
          </div>
          <TextArea
            label={t('Description')}
            placeholder={t('Ham and cheese crêpe')}
            small
            value={description}
            onValue={setDescription}
          />
          <IngredientsField
            label={t('Made with')}
            value={ingredients}
            onValue={setIngredients}
            error={listError}
          />
          {dish.menuId && (
            <Field
              label={t('Section')}
              placeholder={t('Starters')}
              value={section}
              maxLength={80}
              onValue={setSection}
            />
          )}
          {!!sets?.length && (
            <Chips
              label={t('Belongs to')}
              options={[
                ['', t('Normal menu')] as const,
                ...sets.map((set) => [set.id, set.name] as const),
              ]}
              value={setId}
              onValue={setSetId}
            />
          )}
          {setId && (
            <Chips label={t('Course')} options={courses} value={course} onValue={setCourse} />
          )}
          <Chips
            label={t('Category')}
            options={named(DISH_CATEGORIES)}
            value={kind === 'home' ? '' : kind}
            onValue={setKind}
          />
        </div>
        {/* Removing asks first, in the place of the buttons */}
        <Actions tone="cream">
          {asking ? (
            <Confirm
              question={t('Remove this dish?')}
              yes={t('Remove')}
              onNo={() => setAsking(false)}
              onYes={async () => {
                await replaceWith(dish.menuId ? `/menu/${dish.menuId}` : '/favourites');
                await deleteWithToast(() => deleteDish(dish.id), t('Dish removed'));
              }}
            >
              {dish.note
                ? t('Your note about it is deleted too.')
                : t('It disappears from this menu and from Favourites.')}
            </Confirm>
          ) : (
            <SideBySide>
              <Button onClick={() => setAsking(true)}>{t('Remove dish')}</Button>
              <Button look="main" type="submit">
                {t('Save changes')}
              </Button>
            </SideBySide>
          )}
        </Actions>
      </Form>
    </Page>
  );
}
