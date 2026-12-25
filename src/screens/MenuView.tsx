import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { PILL, RoundButton } from '../components/Button';
import { Flower } from '../components/Decoration';
import { DishRow } from '../components/DishRow';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Band, Page } from '../components/Page';
import { Photo } from '../components/Photo';
import { AddToSet, SetCourses, SetFacts } from '../components/SetCourses';
import { SwipeToDelete } from '../components/SwipeToDelete';
import type { Tone } from '../components/tones';
import type { Dish, SetMenu } from '../data/db';
import { useMenu } from '../data/hooks';
import { deleteSet, menuDishes, menuSets, setPhotos } from '../data/menus';
import { findCafePhotos } from '../lib/cafe-photos';
import { go, goBack, useOnline } from '../lib/navigation';
import { appName, count, longDate, menuName } from '../lib/text';
import { deleteWithToast } from '../lib/toast';
import { t } from '../lib/i18n';

// The sections take turns in these colours.
const TONES: Tone[] = ['sage', 'peach', 'cream'];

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
  const online = useOnline();
  // The café's own photos come before any search.
  useEffect(() => {
    if (menu?.photoLink && online) void findCafePhotos(menu);
  }, [menu, online]);
  if (menu === null) return <Gone to="/menus" />;
  if (!menu || !dishes || !sets) return null;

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
        <RoundButton icon="edit" label={t('Edit menu')} onClick={() => go(`/menu/${id}/edit`)} />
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
      {menu.photoLink && (
        <p className="mb-3" role="status">
          {t('Looking for the café’s own photos first')}
        </p>
      )}
      {menu.noPhotos && dishes.length > 0 && (
        <button type="button" className={`${PILL} mb-4`} onClick={() => void setPhotos(id, true)}>
          {t('Find photos for all dishes')}
        </button>
      )}
      {!only && sets.length > 0 && (
        <div className="mb-6">
          <h2 className="mb-2.5 script text-section">
            {sets.length > 1 ? t('Set menus') : t('Set menu')}
          </h2>
          <div className="flex flex-col gap-2.5">
            {sets.map((set) => (
              <SetCard
                key={set.id}
                set={set}
                dishes={dishes.filter((dish) => dish.setId === set.id)}
              />
            ))}
          </div>
        </div>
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
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="min-w-0 text-price font-extrabold wrap-break-word">{only.name}</p>
            <button type="button" className={PILL} onClick={() => go(`/set/${only.id}/edit`)}>
              {t('Edit')}
            </button>
          </div>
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
            <div className="flex flex-col gap-2.5">
              {list.map((dish) => (
                <DishRow key={dish.id} dish={dish} />
              ))}
            </div>
            {isLast && morePhotos}
          </Band>
        );
      })}
    </Page>
  );
}

// A set menu in the list, with its price and its first photos.
function SetCard({ set, dishes }: { set: SetMenu; dishes: Dish[] }) {
  const photos = dishes.flatMap(({ photoIds }) => photoIds.slice(0, 1)).slice(0, 3);
  return (
    <SwipeToDelete
      name={set.name}
      className="rounded-card"
      onDelete={() => void deleteWithToast(() => deleteSet(set.id), t('Set menu deleted'))}
    >
      <button
        type="button"
        onClick={() => go(`/set/${set.id}`)}
        className="block w-full press rounded-card bg-milk p-2 pb-3 text-left"
      >
        {photos.length > 0 && (
          <span className="mb-2 flex gap-1 overflow-hidden rounded-button">
            {photos.map((id) => (
              <Photo key={id} id={id} alt="" className="h-22 w-0 min-w-0 flex-1" />
            ))}
          </span>
        )}
        <span className="flex items-baseline justify-between gap-3 px-1.5">
          <span className="min-w-0 script text-card wrap-break-word">{set.name}</span>
          <span className="shrink-0 font-extrabold tabular-nums">{set.price}</span>
        </span>
        <span className="block px-1.5">{count(dishes.length, 'dish')}</span>
      </button>
    </SwipeToDelete>
  );
}
