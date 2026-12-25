import { useLiveQuery } from 'dexie-react-hooks';
import type { Dish, SetMenu } from '../data/db';
import { menuDishes, menuSets } from '../data/menus';
import { t } from '../lib/i18n';
import { Chips } from './Form';

export type SetPlace = Pick<Dish, 'setId' | 'course' | 'section'>;

// Two set menus can have the same name, so the price tells them apart.
const label = ({ name, price }: SetMenu) =>
  price && !name.includes(price) ? `${name} · ${price}` : name;

type SetChoiceProps = {
  menuId: string;
  // The dish that is being changed, which does not count as a neighbour of itself.
  dish?: Dish;
  place: SetPlace;
  onPlace: (place: SetPlace) => void;
};

// Says if a dish is sold on its own or belongs to a set menu, and to which course.
export function SetChoice({ menuId, dish, place, onPlace }: SetChoiceProps) {
  const sets = useLiveQuery(() => (menuId ? menuSets(menuId) : []), [menuId]);
  const all = useLiveQuery(() => (menuId ? menuDishes(menuId) : []), [menuId]);
  // Only a menu with set menus asks where the dish belongs.
  if (!sets?.length || !all) return null;

  const matesIn = (setId: string) =>
    all.filter((other) => other.setId === setId && other.id !== dish?.id);
  // The courses that exist already, and one more.
  const coursesIn = (setId: string) =>
    Math.max(0, ...matesIn(setId).map((mate) => mate.course)) + 1;

  // The dish takes over the printed heading of the course it moves to.
  const move = (setId: string, wanted: number) => {
    if (!setId)
      return onPlace({ setId, course: 0, section: dish?.setId === '' ? dish.section : '' });
    const course = Math.min(Math.max(1, wanted), coursesIn(setId));
    const mate = matesIn(setId).find((other) => other.course === course && other.section);
    onPlace({ setId, course, section: mate?.section ?? '' });
  };

  const amount = Math.max(coursesIn(place.setId), place.course);
  const courses = Array.from({ length: amount }, (_, index) => {
    const number = String(index + 1);
    return [number, number] as const;
  });
  return (
    <>
      <Chips
        label={t('Belongs to')}
        options={[
          ['', t('Normal menu')] as const,
          ...sets.map((set) => [set.id, label(set)] as const),
        ]}
        value={place.setId}
        onValue={(setId) => setId !== place.setId && move(setId, place.course)}
      />
      {place.setId && (
        <Chips
          label={t('Course')}
          options={courses}
          value={String(place.course)}
          onValue={(course) => move(place.setId, Number(course))}
        />
      )}
    </>
  );
}
