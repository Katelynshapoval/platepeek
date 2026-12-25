import { useState } from 'react';
import { Button } from '../components/Button';
import { Chips, Field, Form } from '../components/Form';
import { IngredientsField } from '../components/IngredientsField';
import { Gone } from '../components/Gone';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { PriceField } from '../components/PriceField';
import { SetChoice, type SetPlace } from '../components/SetChoice';
import { useMenu } from '../data/hooks';
import { addDish, lookAtCafeAgain } from '../data/menus';
import { DISH_CATEGORIES } from '../lib/categories';
import { goBack } from '../lib/navigation';
import { ingredientsProblem, tidyIngredients } from '../lib/text';
import { saveWithToast } from '../lib/toast';
import { named, t } from '../lib/i18n';

// Adds a dish that the AI missed. Its photo is found like any other.
export function AddDish({ id }: { id: string }) {
  const menu = useMenu(id);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  // A set menu can ask for a dish of its own.
  const [place, setPlace] = useState<SetPlace>(() => {
    const setId = new URLSearchParams(location.search).get('set') ?? '';
    return { setId, course: setId ? 1 : 0, section: '' };
  });
  const [ingredients, setIngredients] = useState('');
  const [kind, setKind] = useState<(typeof DISH_CATEGORIES)[number][0]>('savoury');
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  if (menu === null) return <Gone to="/menus" />;
  if (!menu) return null;
  const back = `/menu/${id}/edit`;

  const save = async () => {
    const wrong = ingredientsProblem(ingredients);
    setListError(wrong);
    setError(name.trim() ? '' : t('The dish needs a name.'));
    if (!name.trim() || wrong) return;
    const values = {
      name: name.trim(),
      price: price.trim(),
      ...place,
      section: place.section.trim(),
      ingredients: tidyIngredients(ingredients),
      kind,
    };
    const add = async () => {
      await addDish(menu, values);
      // The café's link from before is used again for the new dish.
      await lookAtCafeAgain(id);
    };
    if (await saveWithToast(add, t('Dish added'))) goBack(back);
  };

  return (
    <Page title={t('Add a dish')} tone="cream" top="peach">
      <Form onSubmit={() => void save()} className="flex flex-1 flex-col">
        <Band tone="peach" next="cream" shape={1}>
          <PageTitle title={t('Add a dish')} tone="peach" back={back} />
          <div className="flex flex-wrap gap-2.5 px-5">
            <Field
              label={t('Name')}
              placeholder={t('Spanish omelette')}
              value={name}
              onValue={setName}
              error={error}
              className="flex-1"
            />
            <PriceField
              label={place.setId ? t('Extra charge') : t('Price')}
              value={price}
              onValue={setPrice}
              className="w-3/10"
            />
          </div>
        </Band>
        <div className="flex flex-col gap-3.5 px-5 pt-4 pb-4">
          <Field
            label={t('Section')}
            placeholder={t('Starters')}
            value={place.section}
            onValue={(section) => setPlace({ ...place, section })}
            maxLength={80}
          />
          <SetChoice menuId={id} place={place} onPlace={setPlace} />
          <IngredientsField
            label={t('Made with')}
            value={ingredients}
            onValue={setIngredients}
            error={listError}
          />
          <Chips
            label={t('Category')}
            options={named(DISH_CATEGORIES)}
            value={kind}
            onValue={setKind}
          />
        </div>
        <Actions tone="cream">
          <Button look="main" type="submit">
            {t('Add to the menu')}
          </Button>
        </Actions>
      </Form>
    </Page>
  );
}
