import { useState } from 'react';
import { Button, FileButton, PILL } from '../components/Button';
import { CafeField } from '../components/CafeField';
import { Chips, Field, Form } from '../components/Form';
import { IngredientsField } from '../components/IngredientsField';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { PriceField } from '../components/PriceField';
import { Photo } from '../components/Photo';
import type { Dish, Kind } from '../data/db';
import { addFavourite, addPhoto, editDish, setMainPhoto } from '../data/menus';
import { preparePhoto } from '../lib/image';
import { goBack, replaceWith } from '../lib/navigation';
import { MEAL_CATEGORIES } from '../lib/categories';
import { ingredientsProblem, safeLink, tidyIngredients } from '../lib/text';
import { usePictureAddress } from '../lib/use-picture-address';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { toast } from '../lib/toast';
import { Problem } from './Problem';
import { named, t } from '../lib/i18n';

const PHOTO = 'rounded-photo h-40 w-full';

// Adds an own meal, or changes one that exists.
export function MealForm({ meal }: { meal?: Dish }) {
  const [name, setName] = useState(meal?.name ?? '');
  const [kind, setKind] = useState<Kind>(meal?.kind || 'home');
  const [cafe, setCafe] = useState(meal?.cafe ?? '');
  const [price, setPrice] = useState(meal?.price ?? '');
  const [ingredients, setIngredients] = useState(meal?.ingredients ?? '');
  const [recipe, setRecipe] = useState(meal?.recipe ?? '');
  const [picture, setPicture] = useState<Blob | null>(null);
  const preview = usePictureAddress(picture);
  const [errors, setErrors] = useState<{ name?: string; ingredients?: string; recipe?: string }>(
    {},
  );
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  const back = meal ? `/dish/${meal.id}` : '/favourites';
  if (problem) return <Problem problem={problem} back={back} onRetry={() => setProblem(null)} />;

  // Shows the photo at once, but only stores it when the meal is saved.
  const choosePicture = async ([file]: File[]) => {
    try {
      if (file) setPicture(await preparePhoto(file));
    } catch (error) {
      setProblem(fileProblem(error));
    }
  };

  // Checks the form, then adds the meal or changes the old one.
  const save = async () => {
    // Null means that the link is not a normal web address.
    const link = safeLink(recipe);
    const found = {
      name: name.trim() ? undefined : t('Give your meal a name.'),
      ingredients: ingredients === meal?.ingredients ? '' : ingredientsProblem(ingredients),
      recipe:
        link === null ? t('This link doesn’t work. It should start with https://') : undefined,
    };
    setErrors(found);
    if (found.name || found.ingredients || link === null) return;
    const values = {
      name: name.trim(),
      kind,
      // A home made meal has no café, also if one was typed before.
      cafe: kind === 'home' ? '' : cafe.trim(),
      price: price.trim(),
      ingredients: ingredients === meal?.ingredients ? ingredients : tidyIngredients(ingredients),
      recipe: link,
    };
    setSaving(true);
    try {
      const photo = picture ? await addPhoto(picture, true) : null;
      if (meal) {
        await editDish(meal.id, values);
        if (photo) await setMainPhoto(meal.id, photo);
        toast(t('Changes saved'));
        goBack(back);
      } else {
        await addFavourite({ ...values, own: 1, photoIds: photo ? [photo] : [] });
        toast(t('Saved to Favourites'));
        void replaceWith('/favourites');
      }
    } catch {
      setProblem('full');
      setSaving(false);
    }
  };

  // The same form is used for a new meal and for an old one.
  const title = meal ? t('Edit my meal') : t('Add a meal');
  const [oldPhoto] = meal?.photoIds ?? [];
  const hasPhoto = preview || oldPhoto;
  return (
    <Page title={title} tone="cream" top="peach">
      <Form onSubmit={() => void save()} className="flex flex-1 flex-col">
        <Band tone="peach" next="cream" shape={1}>
          <PageTitle title={title} tone="peach" back={back} />
          {/* Ordered food can be read from screenshots instead of typing it */}
          {!meal && (
            <div className="mx-5 mb-3 flex">
              <Button icon="plus" to="/delivery">
                {t('Uber Eats or Glovo')}
              </Button>
            </div>
          )}
          <div className="relative mx-5">
            {preview ? (
              <img src={preview} alt={t('Your meal')} className={`object-cover ${PHOTO}`} />
            ) : oldPhoto ? (
              <Photo id={oldPhoto} alt={t('Your meal')} className={PHOTO} />
            ) : (
              <div className={`bg-leaf ${PHOTO}`} />
            )}
            <FileButton
              icon="camera"
              onFiles={(files) => void choosePicture(files)}
              className={`${PILL} absolute! ${hasPhoto ? 'right-3 bottom-3' : 'top-1/2 left-1/2 w-max -translate-1/2'}`}
            >
              {hasPhoto ? t('Change photo') : t('Add a photo')}
            </FileButton>
          </div>
        </Band>
        <div className="flex flex-col gap-3.5 px-5 pt-3 pb-4">
          {/* Only the name is needed */}
          <Field
            label={t('Name')}
            placeholder={t('Spanish omelette')}
            value={name}
            onValue={setName}
            error={errors.name}
          />
          <Chips
            label={t('Category')}
            options={named(MEAL_CATEGORIES)}
            value={kind}
            onValue={setKind}
            narrow
          />
          {/* Home made food was eaten at home, so nobody has to say where */}
          {kind !== 'home' && (
            <CafeField
              label={t('Where did you eat it?')}
              hint={t('Pick a saved place, or type a new one.')}
              canAdd
              value={cafe}
              onValue={setCafe}
              className="z-10 pop-in"
            />
          )}
          <PriceField
            label={t('Price (optional)')}
            value={price}
            onValue={setPrice}
            className="w-2/5"
          />
          <IngredientsField
            label={t('Made with (optional)')}
            value={ingredients}
            onValue={setIngredients}
            error={errors.ingredients}
          />
          <Field
            label={t('Recipe link (optional)')}
            placeholder={t('recipes.com/omelette')}
            type="url"
            inputMode="url"
            maxLength={1000}
            value={recipe}
            onValue={setRecipe}
            error={errors.recipe}
          />
        </div>
        {/* The button is blocked while saving, so a double tap adds one meal */}
        <Actions tone="cream">
          <Button look="main" type="submit" icon={meal ? undefined : 'heart'} disabled={saving}>
            {meal ? t('Save changes') : t('Save to Favourites')}
          </Button>
        </Actions>
      </Form>
    </Page>
  );
}
