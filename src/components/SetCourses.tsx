import type { Dish, SetMenu } from '../data/db';
import { PILL } from './Button';
import { DishRow } from './DishRow';
import { Icon } from './Icon';
import { go } from '../lib/navigation';
import { t, type Text } from '../lib/i18n';

// Puts the dishes of a set menu into their courses.
export function coursesOf(dishes: Dish[]) {
  const courses = new Map<number, Dish[]>();
  for (const dish of dishes) courses.set(dish.course, [...(courses.get(dish.course) ?? []), dish]);
  return [...courses].sort(([a], [b]) => a - b);
}

const ORDER: Text[] = [
  'First course',
  'Second course',
  'Third course',
  'Fourth course',
  'Fifth course',
];

// The printed heading, or the number of the course if the menu has no headings.
export const courseName = (dishes: Dish[], index: number) =>
  dishes.find(({ section }) => section)?.section ||
  (ORDER[index] ? t(ORDER[index]) : t('Course {n}', { n: index + 1 }));

// The dishes of a set menu, course by course.
export function SetCourses({ dishes }: { dishes: Dish[] }) {
  return (
    <div className="flex flex-col gap-6">
      {coursesOf(dishes).map(([course, list], index) => (
        <section key={course}>
          <h2 className="mb-2.5 script text-section wrap-break-word">{courseName(list, index)}</h2>
          <div className="flex flex-col gap-2.5">
            {list.map((dish) => (
              <DishRow key={dish.id} dish={dish} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// Adds a dish straight to a set menu.
export const AddToSet = ({ set }: { set: SetMenu }) => (
  <button
    type="button"
    className={`${PILL} mt-5`}
    onClick={() => go(`/menu/${set.menuId}/add?set=${set.id}`)}
  >
    <Icon name="plus" className="size-5" />
    {t('Add a dish')}
  </button>
);

// The fixed price with everything that belongs to it.
export function SetFacts({ set }: { set: SetMenu }) {
  if (!set.price && !set.includes && !set.notes) return null;
  return (
    <div className="mb-5 rounded-2xl bg-milk px-3.5 py-3">
      {set.price && <p className="text-price font-extrabold tabular-nums">{set.price}</p>}
      {set.includes && (
        <p className="wrap-break-word">
          <strong>{t('Comes with:')}</strong> {set.includes}
        </p>
      )}
      {set.notes && <p className="wrap-break-word">{set.notes}</p>}
    </div>
  );
}
