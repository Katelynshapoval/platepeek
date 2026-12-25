import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button } from '../components/Button';
import { Chips, Field, Form } from '../components/Form';
import { Gone } from '../components/Gone';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import { PriceField } from '../components/PriceField';
import { courseName, coursesOf } from '../components/SetCourses';
import type { SetMenu } from '../data/db';
import { useSet } from '../data/hooks';
import { deleteSet, editSet, menuDishes, setChoose } from '../data/menus';
import { goBack, replaceWith } from '../lib/navigation';
import { deleteWithToast, saveWithToast } from '../lib/toast';
import { named, t } from '../lib/i18n';

const SERVED = [
  ['one', 'Pick one'],
  ['all', 'All included'],
] as const;

export function EditSet({ id }: { id: string }) {
  const set = useSet(id);
  if (set === null) return <Gone to="/menus" />;
  return set ? <SetForm set={set} /> : null;
}

// Corrects the price and the rules of a set menu, or deletes it.
function SetForm({ set }: { set: SetMenu }) {
  const [name, setName] = useState(set.name);
  const [price, setPrice] = useState(set.price);
  const [includes, setIncludes] = useState(set.includes);
  const [notes, setNotes] = useState(set.notes);
  const dishes = useLiveQuery(
    async () => (await menuDishes(set.menuId)).filter((dish) => dish.setId === set.id),
    [set.menuId, set.id],
  );
  const back = `/set/${set.id}`;

  const save = async () => {
    const values = {
      name: name.trim() || set.name,
      price: price.trim(),
      includes: includes.trim(),
      notes: notes.trim(),
    };
    if (await saveWithToast(() => editSet(set.id, values), t('Changes saved'))) goBack(back);
  };

  return (
    <Page title={t('Edit set menu')} tone="cream" top="sage">
      <Form onSubmit={() => void save()} className="flex flex-1 flex-col">
        <Band tone="sage" next="cream" shape={1}>
          <PageTitle title={t('Edit set menu')} tone="sage" back={back} />
          <div className="flex flex-wrap gap-2.5 px-5">
            <Field
              label={t('Name')}
              value={name}
              onValue={setName}
              maxLength={80}
              className="flex-1"
            />
            <PriceField label={t('Price')} value={price} onValue={setPrice} className="w-2/5" />
          </div>
        </Band>
        <div className="flex flex-col gap-3.5 px-5 pt-4 pb-4">
          <Field label={t('Included')} value={includes} onValue={setIncludes} maxLength={200} />
          <Field label={t('Good to know')} value={notes} onValue={setNotes} maxLength={300} />
          {/* Changes here count at once */}
          {coursesOf(dishes ?? []).map(([course, list], index) => (
            <Chips
              key={course}
              label={courseName(list, index)}
              options={named(SERVED)}
              value={list.some((dish) => dish.choose) ? 'one' : 'all'}
              onValue={(value) => void setChoose(set.id, set.menuId, course, value === 'one')}
            />
          ))}
        </div>
        <Actions tone="cream">
          <SideBySide>
            <Button
              onClick={async () => {
                await replaceWith(`/menu/${set.menuId}`);
                await deleteWithToast(() => deleteSet(set.id), t('Set menu deleted'));
              }}
            >
              {t('Delete set menu')}
            </Button>
            <Button look="main" type="submit">
              {t('Save changes')}
            </Button>
          </SideBySide>
        </Actions>
      </Form>
    </Page>
  );
}
