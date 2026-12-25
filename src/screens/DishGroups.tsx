import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button } from '../components/Button';
import { DishPicture } from '../components/DishPicture';
import { Field, Form } from '../components/Form';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import type { Dish } from '../data/db';
import { addGroup, allGroups, setInGroup } from '../data/groups';
import { goBack } from '../lib/navigation';
import { saveWithToast } from '../lib/toast';
import { t } from '../lib/i18n';

// Puts one dish into own sections of Favourites. Every tap counts at once.
export function DishGroups({ dish }: { dish: Dish }) {
  const groups = useLiveQuery(allGroups);
  const [name, setName] = useState('');
  const back = `/dish/${dish.id}`;
  if (!groups) return null;

  const create = async () => {
    const wanted = name.trim();
    if (!wanted) return;
    const add = async () => setInGroup(dish.id, await addGroup(wanted), true);
    if (await saveWithToast(add, t('Added to {name}', { name: wanted }))) setName('');
  };

  return (
    <Page title={t('My sections')} tone="cream" top="peach">
      <Band tone="peach" next="cream" shape={1}>
        <PageTitle title={t('My sections')} tone="peach" back={back} />
        <div className="flex items-center gap-3.5 px-5">
          <DishPicture dish={dish} className="h-15 w-18 shrink-0 rounded-field text-xs" />
          <div className="min-w-0 font-extrabold wrap-break-word">{dish.name}</div>
        </div>
      </Band>
      <div className="flex flex-col gap-2 px-5 pt-4 pb-4">
        {groups.map((group) => {
          const inside = dish.groupIds.includes(group.id);
          return (
            <button
              key={group.id}
              type="button"
              aria-pressed={inside}
              onClick={() => void setInGroup(dish.id, group.id, !inside)}
              className={`flex min-h-14 press-color items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left font-extrabold ${inside ? 'bg-green text-milk' : 'bg-leaf'}`}
            >
              <span className="min-w-0 wrap-break-word">{group.name}</span>
              <Icon name={inside ? 'check' : 'plus'} />
            </button>
          );
        })}
        <Form className="mt-2.5 flex flex-col gap-2.5" onSubmit={() => void create()}>
          <Field
            label={t('New section')}
            hint={t('For example Breakfast, or Try again soon.')}
            value={name}
            maxLength={40}
            onValue={setName}
          />
          <div className="flex">
            <Button type="submit" icon="plus" disabled={!name.trim()}>
              {t('Make this section')}
            </Button>
          </div>
        </Form>
      </div>
      <Actions tone="cream">
        <Button look="main" onClick={() => goBack(back)}>
          {t('Done')}
        </Button>
      </Actions>
    </Page>
  );
}
