import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { Button, PILL } from '../components/Button';
import { DishPicture } from '../components/DishPicture';
import { HeartButton } from '../components/HeartButton';
import { PhotoLabel } from '../components/Photo';
import { Chips } from '../components/Form';
import { Icon } from '../components/Icon';
import { Message } from '../components/Message';
import { BottomMenu, Page } from '../components/Page';
import { db, type Dish } from '../data/db';
import { allGroups } from '../data/groups';
import { MEAL_CATEGORIES } from '../lib/categories';
import { go } from '../lib/navigation';
import { usePhotosInView } from '../lib/use-photos-in-view';
import { named, t } from '../lib/i18n';

// The choice is remembered, so it is still there after looking at a dish.
let lastFilter = 'all';

// Saved dishes and own meals, the newest first.
export function Favourites() {
  const [chosen, setChosen] = useState(lastFilter);
  const groups = useLiveQuery(allGroups);
  // Dishes seen on this visit stay visible, so taking a heart away by accident can be undone.
  const seen = useRef(new Set<string>());
  const dishes = useLiveQuery(async () => {
    const saved = await db.dishes.where({ saved: 1 }).toArray();
    saved.forEach(({ id }) => seen.current.add(id));
    const removed = (await db.dishes.bulkGet([...seen.current])).filter(
      (dish) => dish?.saved === 0,
    );
    return [...saved, ...(removed as Dish[])];
  });
  // The order is fixed on the first look, because a heart given back has a new date.
  const order = useRef(new Map<string, number>());
  if (!dishes || !groups) return null;
  for (const dish of dishes)
    if (!order.current.has(dish.id)) order.current.set(dish.id, dish.savedAt);

  // Before anything is saved, the page explains how to start.
  if (!dishes.length)
    return (
      <Message
        tone="peach"
        art="empty"
        title={t('Nothing saved yet')}
        tab="/favourites"
        actions={
          <>
            <Button look="main" to="/menus">
              {t('Look at my menus')}
            </Button>
            <Button icon="plus" to="/add">
              {t('Add a meal')}
            </Button>
          </>
        }
      >
        <p>{t('Tap the heart on any dish, or add a meal of your own.')}</p>
      </Message>
    );

  // "All" comes first, then the own sections, then the categories.
  const filters = [
    ['all', t('All')] as const,
    ...groups.map(({ id, name }) => [id, name] as const),
    ...named(MEAL_CATEGORIES),
  ];
  // A section can be deleted while it is chosen.
  const filter = filters.some(([id]) => id === chosen) ? chosen : 'all';
  const group = groups.find(({ id }) => id === filter);
  const shown = dishes
    .filter((dish) =>
      group ? dish.groupIds.includes(group.id) : filter === 'all' || dish.kind === filter,
    )
    .sort((a, b) => order.current.get(b.id)! - order.current.get(a.id)!);

  return (
    <Page title={t('Favourites')} tone="peach">
      <div className="flex-1 px-4 pt-5.5 pb-6">
        <header className="mb-3.5 ml-1 flex flex-wrap items-center justify-between gap-2">
          <h1 className="script text-title">{t('Favourites')}</h1>
          <button type="button" className={PILL} onClick={() => go('/add')}>
            <Icon name="plus" className="size-5" />
            {t('Add a meal')}
          </button>
        </header>
        <Chips
          label={t('Show')}
          hideLabel
          options={filters}
          value={filter}
          onValue={(value) => {
            lastFilter = value;
            setChosen(value);
          }}
          className="-mx-4 mb-2 no-scrollbar overflow-x-auto px-4 py-1"
        />
        <button
          type="button"
          className="mb-2 ml-1 flex min-h-11 press items-center gap-1.5 font-extrabold underline underline-offset-3"
          onClick={() => go(group ? `/section/${group.id}` : '/section/new')}
        >
          <Icon name={group ? 'edit' : 'plus'} className="size-5" />
          {group ? t('Edit this section') : t('New section')}
        </button>
        {shown.length ? (
          <div className="grid grid-cols-2 gap-x-2.5 gap-y-4">
            {shown.map((dish) => (
              <Tile key={dish.id} dish={dish} />
            ))}
          </div>
        ) : (
          <p className="mx-1">{t('Nothing saved here yet.')}</p>
        )}
      </div>
      <BottomMenu current="/favourites" />
    </Page>
  );
}

// One saved dish. Own meals have a label instead of a heart, since they are deleted, not unsaved.
function Tile({ dish }: { dish: Dish }) {
  const ref = usePhotosInView(dish);
  const open = () => go(`/dish/${dish.id}`);
  return (
    <div ref={ref} className="min-w-0">
      <div className="relative">
        <button type="button" aria-label={dish.name} onClick={open} className="block w-full press">
          <DishPicture dish={dish} className="h-41 w-full rounded-card" />
        </button>
        {dish.own ? (
          <PhotoLabel className="absolute bottom-2 left-2">
            {dish.photoIds.length ? t('My photo') : t('My meal')}
          </PhotoLabel>
        ) : (
          <div className="absolute top-2 right-2 rounded-full bg-milk">
            <HeartButton dish={dish} />
          </div>
        )}
      </div>
      <h2 className="mx-1 mt-2 font-extrabold wrap-break-word">{dish.name}</h2>
      <p className="mx-1 wrap-break-word">{dish.cafe}</p>
    </div>
  );
}
