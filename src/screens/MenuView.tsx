import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { EditPill, PILL, RoundButton } from '../components/Button';
import { Flower } from '../components/Decoration';
import { DishesHead, DishList } from '../components/DishList';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Band, Page } from '../components/Page';
import { Photo } from '../components/Photo';
import { AddToSet, SetCourses, SetFacts } from '../components/SetCourses';
import { SwipeToDelete } from '../components/SwipeToDelete';
import type { Tone } from '../components/tones';
import type { Dish, SetMenu } from '../data/db';
import { useMenu } from '../data/hooks';
import { deleteSet, menuDishes, menuPages, menuSets, setPhotos } from '../data/menus';
import { findCafePhotos, useCafeStep } from '../lib/cafe-photos';
import { go, goBack, useOnline } from '../lib/navigation';
import { appName, count, longDate, menuName } from '../lib/text';
import { deleteWithToast } from '../lib/toast';
import { t, type Text } from '../lib/i18n';

// The sections take turns in these colours.
const TONES: Tone[] = ['sage', 'peach', 'cream'];

// What the app is doing for the menu right now, step by step.
const STEPS: Record<NonNullable<ReturnType<typeof useCafeStep>>, Text> = {
  start: 'Looking for the café’s own photos first',
  website: 'Looking on their website',
  reviews: 'Reading the reviews on Google',
  guests: 'Matching photos and reviews with the dishes',
};

// Keeps the sections in the order in which they are printed.
function groupBySection(dishes: Dish[]) {
  const sections = new Map<string, Dish[]>();
  for (const dish of dishes)
    sections.set(dish.section, [...(sections.get(dish.section) ?? []), dish]);
  return [...sections];
}

// A whole menu. Every section has its own icing colour.
export function MenuView({ id }: { id: string }) {
  const menu = useMenu(id);
  const dishes = useLiveQuery(() => menuDishes(id), [id]);
  const sets = useLiveQuery(() => menuSets(id), [id]);
  const pages = useLiveQuery(() => menuPages(id), [id]);
  const step = useCafeStep(id);
  const online = useOnline();
  // The café's own photos come before any search.
  useEffect(() => {
    if (menu?.photoLink && online) void findCafePhotos(menu);
  }, [menu, online]);
  if (menu === null) return <Gone to="/menus" />;
  if (!menu || !dishes || !sets || !pages) return null;

  // Dishes of a set menu have no price of their own, so they stay out of the normal list.
  const sections = groupBySection(dishes.filter((dish) => !dish.setId));
  const only = sets.length === 1 && !sections.length ? sets[0] : undefined;
  const toneOf = (index: number) => TONES[index % TONES.length]!;
  const lastTone = toneOf(Math.max(0, sections.length - 1));

  // The header is part of the first section, so it shares its colour.
  const header = (
    <>
      <header className="mb-2.5 -ml-2.5 flex items-center">
        <RoundButton icon="back" label={t('Back')} plain onClick={() => goBack('/menus')} />
        <h1 className="min-w-0 flex-1 script text-[2.375rem] leading-[1.08] wrap-break-word">
          {menuName(menu)}
        </h1>
        <EditPill label={t('Edit menu')} onClick={() => go(`/menu/${id}/edit`)} />
      </header>
      {appName(menu.source) && (
        <div className="mb-3 rounded-2xl bg-milk px-3.5 py-3">
          <div className="font-extrabold">
            {t('Prices from {app}', { app: appName(menu.source) })}
          </div>
          {t('Saved on {date}. They can be different at the café.', {
            date: longDate(menu.createdAt),
          })}
        </div>
      )}
      {/* A page that was added but never read would otherwise be forgotten */}
      {pages.some(({ status }) => status !== 'done') && (
        <button
          type="button"
          onClick={() => go(`/scan/${id}`)}
          className="mb-3 flex min-h-14 w-full press items-center gap-3 rounded-2xl bg-milk px-3.5 py-2.5 text-left font-extrabold"
        >
          <span className="min-w-0 flex-1">{t('Some pages are not read yet. Read them now')}</span>
          <Icon name="next" />
        </button>
      )}
      {menu.photoLink && online && (
        <p className="mb-3 flex items-center gap-2.5 rounded-2xl bg-milk px-3.5 py-3" role="status">
          <Flower color="peach" className="size-6! shrink-0 flower-turn" />
          {t(STEPS[step ?? 'start'])}
        </p>
      )}
      {menu.noPhotos && dishes.length > 0 && (
        <button type="button" className={`${PILL} mb-4`} onClick={() => void setPhotos(id, true)}>
          {t('Find photos for all dishes')}
        </button>
      )}
      {!only && sets.length > 0 && <SetList sets={sets} dishes={dishes} />}
      {(only || sections.length > 0) && (
        <DishesHead amount={only ? dishes.length : dishes.filter((dish) => !dish.setId).length} />
      )}
    </>
  );

  // More photos are looked up only on request, because guests cost searches and websites cost AI credit.
  const morePhotos = dishes.length > 0 && (
    <div className="mt-5 flex flex-wrap gap-2.5">
      {menu.source !== 'glovo' && menu.source !== 'ubereats' && (
        <button type="button" className={PILL} onClick={() => go(`/menu/${id}/place`)}>
          <Icon name="pin" className="size-5" />
          {menu.place ? t('Photos from Google Maps') : t('Find photos on Google Maps')}
        </button>
      )}
      <button type="button" className={PILL} onClick={() => go(`/menu/${id}/website`)}>
        <Icon name="link" className="size-5" />
        {t('Use photos from their website')}
      </button>
    </div>
  );

  // A menu that is one set menu opens it directly.
  if (only)
    return (
      <Page title={menuName(menu)} tone="sage">
        <div className="px-4 pt-3.5 pb-7">
          {header}
          <p className="mb-2.5 text-price font-extrabold wrap-break-word">{only.name}</p>
          <SetFacts set={only} />
          <SetCourses dishes={dishes} />
          <AddToSet set={only} />
          {morePhotos}
        </div>
      </Page>
    );

  // Every dish can be removed, so a menu can end up empty.
  if (!sections.length)
    return (
      <Page title={menuName(menu)} tone="sage">
        <div className="px-4 pt-3.5 pb-7">
          {header}
          {!sets.length && (
            <p>{t('There are no dishes in this menu. You can add one with Edit.')}</p>
          )}
          {morePhotos}
        </div>
      </Page>
    );

  return (
    <Page title={menuName(menu)} tone={lastTone} top="sage">
      {sections.map(([name, list], index) => {
        const isLast = index === sections.length - 1;
        const tone = toneOf(index);
        return (
          <Band
            key={name}
            tone={tone}
            next={isLast ? undefined : toneOf(index + 1)}
            shape={index % 2 ? 1 : 0}
            className={`px-4 ${index ? 'pt-2.5' : 'pt-3.5'} ${isLast ? 'pb-7' : ''}`}
          >
            {index === 0 && header}
            {index > 0 && (
              <Flower
                color={tone === 'peach' ? 'cream' : 'peach'}
                className="absolute top-2 right-7"
              />
            )}
            {(name || sections.length > 1) && (
              <h2 className="mr-12 mb-2.5 script text-section wrap-break-word">
                {name || t('More dishes')}
              </h2>
            )}
            <DishList dishes={list} />
            {isLast && morePhotos}
          </Band>
        );
      })}
    </Page>
  );
}

// Up to this many set menus get a large card. More become short lines, and only some show at first.
const LARGE = 2;
const SHORT = 4;

// All set menus of a menu, short enough that the normal dishes are never far away.
function SetList({ sets, dishes }: { sets: SetMenu[]; dishes: Dish[] }) {
  const [all, setAll] = useState(false);
  // One hidden line would save no space.
  const foldable = sets.length > SHORT + 1;
  const shown = foldable && !all ? sets.slice(0, SHORT) : sets;
  return (
    <div className="mb-6">
      <h2 className="mb-2.5 script text-section">
        {sets.length > 1 ? t('Set menus') : t('Set menu')}
      </h2>
      <div className={`flex flex-col ${sets.length > LARGE ? 'gap-2' : 'gap-2.5'}`}>
        {shown.map((set) => (
          <SetCard
            key={set.id}
            set={set}
            dishes={dishes.filter((dish) => dish.setId === set.id)}
            small={sets.length > LARGE}
          />
        ))}
      </div>
      {foldable && (
        <button
          type="button"
          aria-expanded={all}
          className="mx-1 mt-1 min-h-11 press font-extrabold underline underline-offset-3"
          onClick={() => setAll(!all)}
        >
          {all ? t('Show fewer') : t('Show all {n}', { n: sets.length })}
        </button>
      )}
    </div>
  );
}

type SetCardProps = { set: SetMenu; dishes: Dish[]; small: boolean };

// A set menu in the list, with its price and its first photos.
function SetCard({ set, dishes, small }: SetCardProps) {
  const photos = dishes.flatMap(({ photoIds }) => photoIds.slice(0, 1)).slice(0, 3);
  const saved = dishes.filter((dish) => dish.saved).length;
  const facts = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span
          className={`min-w-0 wrap-break-word ${small ? 'line-clamp-2 font-extrabold' : 'script text-card'}`}
        >
          {set.name}
        </span>
        <span className="shrink-0 font-extrabold tabular-nums">{set.price}</span>
      </span>
      <span className="block">{count(dishes.length, 'dish')}</span>
    </>
  );
  return (
    <SwipeToDelete
      name={set.name}
      className="rounded-card"
      onDelete={() =>
        void deleteWithToast(
          () => deleteSet(set.id),
          // Swiping asks nothing first, so the message says that favourites went too.
          saved
            ? t('Set menu and {favourites} deleted', { favourites: count(saved, 'favourite') })
            : t('Set menu deleted'),
        )
      }
    >
      <button
        type="button"
        onClick={() => go(`/set/${set.id}`)}
        className={`w-full press rounded-card bg-milk p-2 text-left ${small ? 'flex min-h-16 items-center gap-3 pr-3.5' : 'block pb-3'}`}
      >
        {small && photos[0] && (
          <Photo id={photos[0]} alt="" className="size-13 shrink-0 rounded-button" />
        )}
        {!small && photos.length > 0 && (
          <span className="mb-2 flex gap-1 overflow-hidden rounded-button">
            {photos.map((id) => (
              <Photo key={id} id={id} alt="" className="h-22 w-0 min-w-0 flex-1" />
            ))}
          </span>
        )}
        <span className="block min-w-0 flex-1 px-1.5">{facts}</span>
      </button>
    </SwipeToDelete>
  );
}
