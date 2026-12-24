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
import { MEAL_CATEGORIES } from '../lib/categories';
import { go } from '../lib/navigation';
import { usePhotosInView } from '../lib/use-photos-in-view';

// "All" comes first, followed by every category.
const FILTERS = [['all', 'All'], ...MEAL_CATEGORIES] as const;

type Filter = (typeof FILTERS)[number][0];

// Saved dishes and own meals, the newest first.
export function Favourites() {
  const [filter, setFilter] = useState<Filter>('all');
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
  if (!dishes) return null;
  for (const dish of dishes)
    if (!order.current.has(dish.id)) order.current.set(dish.id, dish.savedAt);

  // Before anything is saved, the page explains how to start.
  if (!dishes.length)
    return (
      <Message
        tone="peach"
        art="empty"
        title="Nothing saved yet"
        tab="/favourites"
        actions={
          <>
            <Button look="main" to="/menus">
              Look at my menus
            </Button>
            <Button icon="plus" to="/add">
              Add a meal
            </Button>
          </>
        }
      >
        <p>Tap the heart on any dish, or add a meal of your own.</p>
      </Message>
    );

  const shown = dishes
    .filter((dish) => filter === 'all' || dish.kind === filter)
    .sort((a, b) => order.current.get(b.id)! - order.current.get(a.id)!);

  return (
    <Page title="Favourites" tone="peach">
      <div className="flex-1 px-4 pt-5.5 pb-6">
        <header className="mb-3.5 ml-1 flex flex-wrap items-center justify-between gap-2">
          <h1 className="script text-title">Favourites</h1>
          <button type="button" className={PILL} onClick={() => go('/add')}>
            <Icon name="plus" className="size-5" />
            Add a meal
          </button>
        </header>
        <Chips
          label="Show"
          hideLabel
          options={FILTERS}
          value={filter}
          onValue={setFilter}
          className="-mx-4 mb-4 no-scrollbar overflow-x-auto px-4 py-1"
        />
        {shown.length ? (
          <div className="grid grid-cols-2 gap-x-2.5 gap-y-4">
            {shown.map((dish) => (
              <Tile key={dish.id} dish={dish} />
            ))}
          </div>
        ) : (
          <p className="mx-1">Nothing saved here yet.</p>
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
          <PhotoLabel className="bottom-2 left-2">
            {dish.photoIds.length ? 'My photo' : 'My meal'}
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
