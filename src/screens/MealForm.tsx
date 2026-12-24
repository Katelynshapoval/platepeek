import { useEffect, useState } from 'react';
import { Button, FileButton, PILL } from '../components/Button';
import { Chips, Field, Form } from '../components/Form';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { Photo } from '../components/Photo';
import type { Dish, Kind } from '../data/db';
import { addFavourite, addPhoto, editDish, usePhoto as setMainPhoto } from '../data/menus';
import { preparePhoto } from '../lib/image';
import { goBack, replaceWith } from '../lib/navigation';
import { safeLink } from '../lib/text';
import { fileProblem } from '../lib/use-new-menu';
import { Problem, type AnyProblem } from './Problem';

const CATEGORIES = [
  ['home', 'Home made'],
  ['savoury', 'Savoury'],
  ['sweet', 'Sweet'],
  ['drink', 'Drinks'],
] as const satisfies readonly (readonly [Kind, string])[];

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
  const [preview, setPreview] = useState('');
  const [errors, setErrors] = useState<{ name?: string; recipe?: string }>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  useEffect(() => {
    if (!picture) return;
    const url = URL.createObjectURL(picture);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [picture]);

  const back = meal ? `/dish/${meal.id}` : '/favourites';
  if (problem) return <Problem problem={problem} back={back} onRetry={() => setProblem(null)} />;

  const choosePicture = async ([file]: File[]) => {
    try {
      if (file) setPicture(await preparePhoto(file));
    } catch (error) {
      setProblem(fileProblem(error));
    }
  };

  const save = async () => {
    const link = safeLink(recipe);
    const found = {
      name: name.trim() ? undefined : 'Give your meal a name.',
      recipe: link === null ? 'This link doesn’t work. It should start with https://' : undefined,
    };
    setErrors(found);
    if (found.name || link === null) return;
    const values = {
      name: name.trim(),
      kind,
      cafe: cafe.trim(),
      price: price.trim(),
      ingredients: ingredients.trim(),
      recipe: link,
    };
    setSaving(true);
    try {
      const photo = picture ? await addPhoto(picture, true) : null;
      if (meal) {
        await editDish(meal.id, values);
        if (photo) await setMainPhoto(meal.id, photo);
        goBack(back);
      } else {
        await addFavourite({ ...values, own: 1, photoIds: photo ? [photo] : [] });
        replaceWith('/favourites');
      }
    } catch {
      setProblem('full');
      setSaving(false);
    }
  };

  const title = meal ? 'Edit my meal' : 'Add a meal';
  const [oldPhoto] = meal?.photoIds ?? [];
  const hasPhoto = preview || oldPhoto;
  return (
    <Page title={title} tone="cream" top="peach">
      <Form onSubmit={() => void save()} className="flex flex-1 flex-col">
        <Band tone="peach" next="cream" shape={1}>
          <PageTitle title={title} tone="peach" back={back} />
          <div className="relative mx-5">
            {preview ? (
              <img src={preview} alt="Your meal" className={`object-cover ${PHOTO}`} />
            ) : oldPhoto ? (
              <Photo id={oldPhoto} alt="Your meal" className={PHOTO} />
            ) : (
              <div className={`bg-leaf ${PHOTO}`} />
            )}
            <FileButton
              icon="camera"
              onFiles={(files) => void choosePicture(files)}
              className={`${PILL} absolute! ${hasPhoto ? 'right-3 bottom-3' : 'top-1/2 left-1/2 w-max -translate-1/2'}`}
            >
              {hasPhoto ? 'Change photo' : 'Add a photo'}
            </FileButton>
          </div>
        </Band>
        <div className="flex flex-col gap-3.5 px-5 pt-3 pb-4">
          <Field label="Name" value={name} onValue={setName} error={errors.name} />
          <Chips label="Category" options={CATEGORIES} value={kind} onValue={setKind} narrow />
          <div className="flex gap-2.5">
            <Field label="Where (optional)" value={cafe} onValue={setCafe} className="flex-1" />
            <Field
              label="Price (optional)"
              value={price}
              onValue={setPrice}
              maxLength={40}
              className="w-2/5"
            />
          </div>
          <Field
            label="Made with (optional)"
            value={ingredients}
            maxLength={400}
            onValue={setIngredients}
          />
          <Field
            label="Recipe link (optional)"
            type="url"
            inputMode="url"
            maxLength={1000}
            value={recipe}
            onValue={setRecipe}
            error={errors.recipe}
          />
        </div>
        <Actions tone="cream">
          <Button look="main" type="submit" icon={meal ? undefined : 'heart'} disabled={saving}>
            {meal ? 'Save changes' : 'Save to Favourites'}
          </Button>
        </Actions>
      </Form>
    </Page>
  );
}
