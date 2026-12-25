import { useState } from 'react';
import { Button, FileButton } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { DishPicture } from '../components/DishPicture';
import { Chips, Field, Form, TextArea } from '../components/Form';
import { IngredientsField } from '../components/IngredientsField';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import { PriceField } from '../components/PriceField';
import { SetChoice, type SetPlace } from '../components/SetChoice';
import type { Dish } from '../data/db';
import { deleteDish, editDish } from '../data/menus';
import { DISH_CATEGORIES } from '../lib/categories';
import { go, goBack, replaceWith } from '../lib/navigation';
import { openDishPhotos } from '../lib/dish-photos';
import { ingredientList, ingredientsProblem, tidyIngredients } from '../lib/text';
import { addOwnPhoto } from '../lib/photos';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { deleteWithToast, saveWithToast, toast } from '../lib/toast';
import { Problem } from './Problem';
import { named, t } from '../lib/i18n';

// Corrects what the AI read, or removes the dish.
export function EditDish({ dish }: { dish: Dish }) {
  const [name, setName] = useState(dish.name);
  const [price, setPrice] = useState(dish.price);
  const neatIngredients = ingredientList(dish.ingredients).join(', ');
  const [ingredients, setIngredients] = useState(neatIngredients);
  const [description, setDescription] = useState(dish.description);
  const [place, setPlace] = useState<SetPlace>(dish);
  const [kind, setKind] = useState(dish.kind);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const back = `/dish/${dish.id}`;

  // An own photo is saved at once. What was typed in the form stays there.
  const addPhoto = async ([file]: File[]) => {
    try {
      if (!file) return;
      await addOwnPhoto(dish.id, file);
      toast(t('Photo added'));
    } catch (error) {
      setProblem(fileProblem(error));
    }
  };

  // The price of a dish is not the extra charge it has in a set menu, so it is not taken along.
  const movePlace = (next: SetPlace) => {
    if (!next.setId !== !place.setId) setPrice(!next.setId === !dish.setId ? dish.price : '');
    setPlace(next);
  };

  // Everything in the form, with the old name if the field is empty.
  const changes = () => ({
    name: name.trim() || dish.name,
    price: price.trim(),
    ingredients: ingredients === neatIngredients ? ingredients : tidyIngredients(ingredients),
    description: description.trim(),
    section: place.section.trim(),
    setId: place.setId,
    course: place.course,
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

  if (problem)
    return <Problem problem={problem} back={`${back}/edit`} onRetry={() => setProblem(null)} />;

  return (
    <Page title={t('Edit this dish')} tone="cream" top="peach">
      <Form onSubmit={() => void save()} className="flex flex-1 flex-col">
        <Band tone="peach" next="cream" shape={1}>
          <PageTitle title={t('Edit this dish')} tone="peach" back={back} />
          <div className="mx-5 flex flex-col gap-2.5">
            <button
              type="button"
              aria-label={t('Open the photo')}
              disabled={!dish.photoIds.length}
              className="block w-full"
              onClick={() => openDishPhotos(dish)}
            >
              <DishPicture dish={dish} className="h-47.5 w-full rounded-photo" />
            </button>
            <SideBySide>
              <Button
                look="milk"
                icon="search"
                onClick={async () => {
                  // Keeps what was typed so far.
                  await editDish(dish.id, changes());
                  go(`/dish/${dish.id}/photos`);
                }}
              >
                {dish.photoIds.length ? t('Change photo') : t('Find a photo')}
              </Button>
              <FileButton look="milk" icon="camera" onFiles={(files) => void addPhoto(files)}>
                {t('Add my photo')}
              </FileButton>
            </SideBySide>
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
            <PriceField
              key={place.setId ? 'extra' : 'price'}
              label={place.setId ? t('Extra charge') : t('Price')}
              value={price}
              onValue={setPrice}
              className="w-3/10"
            />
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
              value={place.section}
              maxLength={80}
              onValue={(section) => setPlace({ ...place, section })}
            />
          )}
          <SetChoice menuId={dish.menuId} dish={dish} place={place} onPlace={movePlace} />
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
