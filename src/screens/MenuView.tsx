import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { PILL } from '../components/Button';
import { Flower } from '../components/Decoration';
import { DishList } from '../components/DishList';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { MenuHeader } from '../components/MenuHeader';
import { Band, Page } from '../components/Page';
import { AddToSet, SetCourses, SetFacts } from '../components/SetCourses';
import type { Tone } from '../components/tones';
import type { Dish, SetMenu } from '../data/db';
import { useMenu } from '../data/hooks';
import { menuDishes, menuPages, menuSets, setPhotos } from '../data/menus';
import { findCafePhotos, useCafeStep } from '../lib/cafe-photos';
import { go, useOnline } from '../lib/navigation';
import { appName, longDate, menuName } from '../lib/text';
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
      <MenuHeader
        title={menuName(menu)}
        back="/menus"
        edit={t('Edit menu')}
        onEdit={() => go(`/menu/${id}/edit`)}
        empty={!only && !sections.length}
      />
      {appName(menu.source) && (
        <p className="-mt-2 mb-4 text-sm">
          {t('Prices from {app}, saved on {date}', {
            app: appName(menu.source),
            date: longDate(menu.createdAt),
          })}
        </p>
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
        <p className="-mt-1.5 mb-4 flex items-center gap-2 text-sm" role="status">
          <Flower color="peach" className="size-5! shrink-0 flower-turn" />
          {t(STEPS[step ?? 'start'])}
        </p>
      )}
      {menu.noPhotos && dishes.length > 0 && (
        <button type="button" className={`${PILL} mb-4`} onClick={() => void setPhotos(id, true)}>
          {t('Find photos for all dishes')}
        </button>
      )}
      {!only && sets.length > 0 && <SetRow sets={sets} />}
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

// All set menus in one line to swipe through, so the dishes are never far away. One or two fill the line.
function SetRow({ sets }: { sets: SetMenu[] }) {
  return (
    <section className="mb-5">
      <h2 className="sr-only">{sets.length > 1 ? t('Set menus') : t('Set menu')}</h2>
      <div className="-mx-4 no-scrollbar flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1">
        {sets.map((set) => (
          <button
            key={set.id}
            type="button"
            onClick={() => go(`/set/${set.id}`)}
            className="flex min-h-16 flex-1 shrink-0 basis-34 press snap-start flex-col justify-between gap-0.5 rounded-2xl bg-milk px-3.5 py-2.5 text-left"
          >
            <span className="line-clamp-2 leading-5 font-extrabold wrap-break-word">
              {set.name}
            </span>
            <span className="text-sm tabular-nums">{set.price}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
