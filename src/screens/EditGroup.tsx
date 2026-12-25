import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button } from '../components/Button';
import { DishPicture } from '../components/DishPicture';
import { Field, Form } from '../components/Form';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import { db } from '../data/db';
import { addGroup, deleteGroup, renameGroup, setInGroup } from '../data/groups';
import { goBack, replaceWith } from '../lib/navigation';
import { deleteWithToast, saveWithToast } from '../lib/toast';
import { t } from '../lib/i18n';

// Makes an own section of Favourites, or changes one: its name and the dishes in it.
export function EditGroup({ id }: { id?: string }) {
  const group = useLiveQuery(
    async () => (id ? ((await db.groups.get(id)) ?? null) : undefined),
    [id],
  );
  const dishes = useLiveQuery(async () =>
    (await db.dishes.where({ saved: 1 }).toArray()).sort((a, b) => b.savedAt - a.savedAt),
  );
  const [typed, setTyped] = useState<string | null>(null);
  // Null means that nothing was changed yet.
  const [chosen, setChosen] = useState<Set<string> | null>(null);
  const [error, setError] = useState('');
  if (id && group === null) return <Gone to="/favourites" />;
  if ((id && !group) || !dishes) return null;

  const name = typed ?? group?.name ?? '';
  const inside =
    chosen ??
    new Set(dishes.filter((dish) => id && dish.groupIds.includes(id)).map((dish) => dish.id));
  const title = id ? t('Edit section') : t('New section');

  const save = async () => {
    if (!name.trim()) return setError(t('The section needs a name.'));
    const work = async () => {
      const groupId = id ?? (await addGroup(name));
      if (id) await renameGroup(id, name);
      for (const dish of dishes)
        if (dish.groupIds.includes(groupId) !== inside.has(dish.id))
          await setInGroup(dish.id, groupId, inside.has(dish.id));
    };
    if (await saveWithToast(work, id ? t('Changes saved') : t('Section made')))
      goBack('/favourites');
  };

  return (
    <Page title={title} tone="cream" top="peach">
      <Form className="flex flex-1 flex-col" onSubmit={() => void save()}>
        <Band tone="peach" next="cream" shape={1}>
          <PageTitle title={title} tone="peach" back="/favourites" />
          <div className="px-5">
            <Field
              label={t('Name')}
              placeholder={t('Breakfast')}
              value={name}
              maxLength={40}
              onValue={setTyped}
              error={error}
            />
          </div>
        </Band>
        <div className="px-4 pt-4 pb-4">
          <h2 className="mx-1 mb-3 script text-section text-green">{t('What belongs here?')}</h2>
          {!dishes.length && (
            <p className="mx-1">{t('Save a dish first, and then add it here.')}</p>
          )}
          <div className="grid grid-cols-3 gap-2.5">
            {dishes.map((dish) => {
              const isIn = inside.has(dish.id);
              return (
                <button
                  key={dish.id}
                  type="button"
                  aria-pressed={isIn}
                  className="min-w-0 press text-left"
                  onClick={() => {
                    const next = new Set(inside);
                    if (isIn) next.delete(dish.id);
                    else next.add(dish.id);
                    setChosen(next);
                  }}
                >
                  <span className="relative block">
                    <DishPicture dish={dish} className="h-24 w-full rounded-button" />
                    {isIn && (
                      <span className="absolute right-1.5 bottom-1.5 flex size-8 items-center justify-center rounded-full bg-coral">
                        <Icon name="check" className="size-5" />
                      </span>
                    )}
                  </span>
                  <span className="mt-1 line-clamp-2 text-sm wrap-break-word">{dish.name}</span>
                </button>
              );
            })}
          </div>
        </div>
        <Actions tone="cream">
          <SideBySide>
            {id && (
              <Button
                onClick={async () => {
                  await replaceWith('/favourites');
                  await deleteWithToast(() => deleteGroup(id), t('Section deleted'));
                }}
              >
                {t('Delete section')}
              </Button>
            )}
            <Button look="main" type="submit">
              {t('Save')}
            </Button>
          </SideBySide>
        </Actions>
      </Form>
    </Page>
  );
}
