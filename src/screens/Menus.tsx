import { useLiveQuery } from 'dexie-react-hooks';
import { Flower } from '../components/Decoration';
import { FileButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Message } from '../components/Message';
import { BottomMenu, Page } from '../components/Page';
import { Photo } from '../components/Photo';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { BACKGROUND, type Tone } from '../components/tones';
import { db, type Dish, type Menu } from '../data/db';
import { go } from '../lib/navigation';
import { discardMenu } from '../lib/scan';
import { appName, count, menuName } from '../lib/text';
import { deleteWithToast } from '../lib/toast';
import { useNewMenu } from '../lib/use-new-menu';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

// The cards take turns in these colours.
const TONES: Tone[] = ['sage', 'peach', 'leaf'];

// The cards further down are off the screen, so nobody waits for them.
const delay = (index: number) => `${Math.min(index, 4) * 40}ms`;

// Loads every menu with its dishes, the newest first.
async function loadMenus() {
  const [menus, dishes, sets, unfinished] = await Promise.all([
    db.menus.orderBy('createdAt').reverse().toArray(),
    db.dishes.where('menuId').notEqual('').toArray(),
    db.sets.toArray(),
    db.pages.filter(({ status }) => status !== 'done').toArray(),
  ]);
  return menus.map((menu) => ({
    menu,
    dishes: dishes.filter(({ menuId }) => menuId === menu.id).sort((a, b) => a.order - b.order),
    sets: sets.filter(({ menuId }) => menuId === menu.id).length,
    unfinished: unfinished.some(({ menuId }) => menuId === menu.id),
  }));
}

// All saved menus.
export function Menus() {
  const menus = useLiveQuery(loadMenus);
  const { start, busy, problem, clear } = useNewMenu();
  if (problem) return <Problem problem={problem} back="/menus" onRetry={clear} />;
  if (!menus) return null;

  // Before the first scan there is nothing to list yet.
  if (!menus.length)
    return (
      <Message
        tone="sage"
        art="menu"
        title={t('No menus yet')}
        tab="/menus"
        actions={
          <>
            <FileButton look="main" icon="camera" camera disabled={busy} onFiles={start}>
              {t('Photograph a menu')}
            </FileButton>
            <FileButton several disabled={busy} onFiles={start}>
              {t('Upload')}
            </FileButton>
          </>
        }
      >
        <p>{t('Photograph a menu and it stays here, so you never scan it twice.')}</p>
      </Message>
    );

  return (
    <Page title={t('My menus')} tone="cream">
      <div className="relative flex-1 px-4 pt-5.5 pb-6">
        <h1 className="mx-1 mb-4 script text-title text-green">{t('My menus')}</h1>
        <Flower color="peach" className="absolute top-6.5 right-6.5" />
        <button
          type="button"
          onClick={() => go('/search')}
          className="mb-3.5 flex h-13.5 w-full press items-center gap-2.5 rounded-field border-2 border-green bg-milk px-3.5"
        >
          <Icon name="search" />
          {t('Search all my menus')}
        </button>
        <div className="flex flex-col gap-3">
          {menus.map((entry, index) => (
            // The first cards come in one after the other
            <div key={entry.menu.id} className="rise-in" style={{ transitionDelay: delay(index) }}>
              <MenuCard {...entry} tone={TONES[index % TONES.length]!} />
            </div>
          ))}
        </div>
      </div>
      <BottomMenu current="/menus" />
    </Page>
  );
}

type CardProps = { menu: Menu; dishes: Dish[]; sets: number; unfinished: boolean; tone: Tone };

// One menu, with its first three photos and a few facts.
function MenuCard({ menu, dishes, sets, unfinished, tone }: CardProps) {
  const photos = dishes.flatMap(({ photoIds }) => photoIds.slice(0, 1)).slice(0, 3);
  const saved = dishes.filter((dish) => dish.saved).length;
  const facts = [
    // An upload that failed says what it is, instead of looking like an empty menu.
    dishes.length || !unfinished
      ? count(dishes.length, 'dish')
      : t('Not read yet, tap to try again'),
    sets > 0 && count(sets, 'set menu'),
    saved > 0 && t('{n} saved', { n: saved }),
    appName(menu.source) && t('from {app}', { app: appName(menu.source) }),
    unfinished && dishes.length > 0 && t('not finished reading'),
  ].filter(Boolean);
  return (
    <SwipeToDelete
      name={menuName(menu)}
      className="rounded-photo"
      onDelete={() =>
        void deleteWithToast(
          () => discardMenu(menu.id),
          // Swiping asks nothing first, so the message says that favourites went too.
          saved
            ? t('Menu and {favourites} deleted', { favourites: count(saved, 'favourite') })
            : t('Menu deleted'),
        )
      }
    >
      <button
        type="button"
        // A menu that was not read to the end opens on the reading screen again.
        onClick={() => go(unfinished ? `/scan/${menu.id}` : `/menu/${menu.id}`)}
        className={`block w-full press rounded-photo px-2 pt-2 pb-3.5 text-left ${BACKGROUND[tone]}`}
      >
        {photos.length > 0 && (
          <span className="mb-2.5 flex gap-1 overflow-hidden rounded-2xl">
            {photos.map((id) => (
              <Photo key={id} id={id} alt="" className="h-28 w-0 min-w-0 flex-1" />
            ))}
          </span>
        )}
        <span className="mx-1.5 mt-1 mb-0.5 block text-[1.4375rem] leading-[1.15] sign wrap-break-word">
          {menuName(menu)}
        </span>
        <span className="mx-1.5 block">{facts.join(', ')}</span>
      </button>
    </SwipeToDelete>
  );
}
