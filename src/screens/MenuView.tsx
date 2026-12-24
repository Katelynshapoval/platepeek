import { useLiveQuery } from 'dexie-react-hooks';
import { RoundButton } from '../components/Button';
import { Flower } from '../components/Decoration';
import { DishRow } from '../components/DishRow';
import { Gone } from '../components/Gone';
import { Band, Page } from '../components/Page';
import type { Tone } from '../components/tones';
import type { Dish } from '../data/db';
import { useMenu } from '../data/hooks';
import { menuDishes } from '../data/menus';
import { go, goBack } from '../lib/navigation';
import { appName, longDate, menuName } from '../lib/text';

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
  if (menu === null) return <Gone to="/menus" />;
  if (!menu || !dishes) return null;

  const sections = groupBySection(dishes);
  const toneOf = (index: number) => TONES[index % TONES.length]!;
  const lastTone = toneOf(Math.max(0, sections.length - 1));

  // The header is part of the first section, so it shares its colour.
  const header = (
    <>
      <header className="mb-2.5 -ml-2.5 flex items-center">
        <RoundButton icon="back" label="Back" plain onClick={() => goBack('/menus')} />
        <h1 className="min-w-0 flex-1 script text-[2.375rem] leading-[1.08] wrap-break-word">
          {menuName(menu)}
        </h1>
        <RoundButton icon="edit" label="Edit menu" onClick={() => go(`/menu/${id}/edit`)} />
      </header>
      {menu.source !== 'photo' && (
        <div className="mb-3 rounded-2xl bg-milk px-3.5 py-3">
          <div className="font-extrabold">Prices from {appName(menu.source)}</div>
          Saved on {longDate(menu.createdAt)}. They can be different at the café.
        </div>
      )}
    </>
  );

  // Every dish can be removed, so a menu can end up empty.
  if (!sections.length)
    return (
      <Page title={menuName(menu)} tone="sage">
        <div className="px-4 pt-3.5">
          {header}
          <p>There are no dishes left in this menu.</p>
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
                {name || 'More dishes'}
              </h2>
            )}
            <div className="flex flex-col gap-2.5">
              {list.map((dish) => (
                <DishRow key={dish.id} dish={dish} />
              ))}
            </div>
          </Band>
        );
      })}
    </Page>
  );
}
