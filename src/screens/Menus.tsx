import { useLiveQuery } from 'dexie-react-hooks';
import { Flower } from '../components/Decoration';
import { FileButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Message } from '../components/Message';
import { BottomMenu, Page } from '../components/Page';
import { Photo } from '../components/Photo';
import { BACKGROUND, type Tone } from '../components/tones';
import { db, type Dish, type Menu } from '../data/db';
import { go } from '../lib/navigation';
import { appName, count, menuName } from '../lib/text';
import { useNewMenu } from '../lib/use-new-menu';
import { Problem } from './Problem';

// The cards take turns in these colours.
const TONES: Tone[] = ['sage', 'peach', 'leaf'];

// Loads every menu with its dishes, the newest first.
async function loadMenus() {
  const [menus, dishes, unfinished] = await Promise.all([
    db.menus.orderBy('createdAt').reverse().toArray(),
    db.dishes.where('menuId').notEqual('').toArray(),
    db.pages.filter(({ status }) => status !== 'done').toArray(),
  ]);
  return menus.map((menu) => ({
    menu,
    dishes: dishes.filter(({ menuId }) => menuId === menu.id).sort((a, b) => a.order - b.order),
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
        title="No menus yet"
        tab="/menus"
        actions={
          <>
            <FileButton look="main" icon="camera" camera disabled={busy} onFiles={start}>
              Photograph a menu
            </FileButton>
            <FileButton several disabled={busy} onFiles={start}>
              Upload
            </FileButton>
          </>
        }
      >
        <p>Photograph a menu and it stays here, so you never scan it twice.</p>
      </Message>
    );

  return (
    <Page title="My menus" tone="cream">
      <div className="relative flex-1 px-4 pt-5.5 pb-6">
        <h1 className="mx-1 mb-4 script text-title text-green">My menus</h1>
        <Flower color="peach" className="absolute top-6.5 right-6.5" />
        <button
          type="button"
          onClick={() => go('/search')}
          className="mb-3.5 flex h-13.5 w-full press items-center gap-2.5 rounded-field border-2 border-green bg-milk px-3.5"
        >
          <Icon name="search" />
          Search all my menus
        </button>
        <div className="flex flex-col gap-3">
          {menus.map((entry, index) => (
            <MenuCard key={entry.menu.id} {...entry} tone={TONES[index % TONES.length]!} />
          ))}
        </div>
      </div>
      <BottomMenu current="/menus" />
    </Page>
  );
}

type CardProps = { menu: Menu; dishes: Dish[]; unfinished: boolean; tone: Tone };

// One menu, with its first three photos and a few facts.
function MenuCard({ menu, dishes, unfinished, tone }: CardProps) {
  const photos = dishes.flatMap(({ photoIds }) => photoIds.slice(0, 1)).slice(0, 3);
  const saved = dishes.filter((dish) => dish.saved).length;
  const facts = [
    count(dishes.length, 'dish'),
    saved > 0 && `${saved} saved`,
    menu.source !== 'photo' && `from ${appName(menu.source)}`,
    unfinished && 'not finished reading',
  ].filter(Boolean);
  return (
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
      <span className="mx-1.5 mt-1 mb-0.5 block script text-card wrap-break-word">
        {menuName(menu)}
      </span>
      <span className="mx-1.5 block">{facts.join(', ')}</span>
    </button>
  );
}
