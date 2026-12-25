import type { Dish, SetMenu } from '../data/db';
import { pickDish } from '../data/menus';
import { DishRow } from './DishRow';
import { beat } from './HeartButton';
import { Icon } from './Icon';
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
  dishes[0]?.section || (ORDER[index] ? t(ORDER[index]) : t('Course {n}', { n: index + 1 }));

// The courses of a set menu. Where guests choose, each dish can be picked.
export function SetCourses({ set, dishes }: { set: SetMenu; dishes: Dish[] }) {
  return (
    <div className="flex flex-col gap-6">
      {coursesOf(dishes).map(([course, list], index) => {
        const choose = list.length > 1 && list.some((dish) => dish.choose);
        return (
          <section key={course}>
            <h2 className="script text-section wrap-break-word">{courseName(list, index)}</h2>
            <p className="mb-2.5">{choose ? t('Pick one') : t('Included')}</p>
            <div className="flex flex-col gap-2.5">
              {list.map((dish) => (
                <DishRow
                  key={dish.id}
                  dish={dish}
                  action={
                    choose ? (
                      <PickButton dish={dish} picked={set.picks[course] === dish.id} />
                    ) : undefined
                  }
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function PickButton({ dish, picked }: { dish: Dish; picked: boolean }) {
  return (
    <button
      type="button"
      aria-label={t('Pick {name}', { name: dish.name })}
      aria-pressed={picked}
      onClick={(event) => {
        if (!picked) beat(event.currentTarget);
        void pickDish(dish);
      }}
      className="flex size-11.5 shrink-0 press items-center justify-center"
    >
      <span
        className={`flex size-7.5 items-center justify-center rounded-full border-2 border-green ${picked ? 'bg-green text-milk' : ''}`}
      >
        {picked && <Icon name="check" className="size-5" />}
      </span>
    </button>
  );
}

// The fixed price with everything that belongs to it.
export function SetFacts({ set }: { set: SetMenu }) {
  if (!set.price && !set.includes && !set.notes) return null;
  return (
    <div className="mb-5 rounded-2xl bg-milk px-3.5 py-3">
      {set.price && <p className="text-price font-extrabold tabular-nums">{set.price}</p>}
      {set.includes && (
        <p className="wrap-break-word">
          <strong>{t('Included:')}</strong> {set.includes}
        </p>
      )}
      {set.notes && <p className="wrap-break-word">{set.notes}</p>}
    </div>
  );
}
